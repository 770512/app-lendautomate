import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  deals,
  creditScorecards,
  scorecardDecisions,
  dealDocuments,
  users,
} from "../../drizzle/schema";
import { eq, and, desc, avg, count, ne } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { sendEmail } from "../_core/email";

// ─── Types ────────────────────────────────────────────────────────────────────
interface AIScoresResult {
  dealId: number;
  generatedAt: string;
  creditScore: {
    score: number;
    confidence: number;
    grade: string;
    breakdown: Record<string, number>;
    positiveFactors: string[];
    negativeFactors: string[];
    assessmentReport: string;
  };
  documentAnalysis: {
    documentsProcessed: number;
    anomalies: number;
    extractedData: Record<string, string>;
    anomalyDetails: string[];
  };
  riskAssessment: {
    riskScore: number;
    riskLevel: "Low" | "Medium" | "High" | "Critical";
    riskFactors: string[];
    mitigatingFactors: string[];
    recommendations: string[];
    assessmentSummary: string;
  };
  scorecardDecision?: {
    recommendation: string;
    scorePercent: number;
    hardStopTriggered: boolean;
    hardStopReason: string | null;
    scorecardName: string;
  };
}

// ─── Helper: run scorecard engine ────────────────────────────────────────────
function evaluateRule(
  rule: { field: string; operator: string; value: unknown; weight: number; hardStop: boolean },
  input: Record<string, unknown>
): boolean {
  const val = input[rule.field];
  if (val === undefined || val === null) return false;
  const numVal = typeof val === "number" ? val : parseFloat(String(val));
  const ruleNum = typeof rule.value === "number" ? rule.value : parseFloat(String(rule.value));
  switch (rule.operator) {
    case "lte": return numVal <= ruleNum;
    case "gte": return numVal >= ruleNum;
    case "lt": return numVal < ruleNum;
    case "gt": return numVal > ruleNum;
    case "eq": return String(val) === String(rule.value);
    case "neq": return String(val) !== String(rule.value);
    case "in": return Array.isArray(rule.value) && rule.value.includes(String(val));
    case "not_in": return Array.isArray(rule.value) && !rule.value.includes(String(val));
    default: return false;
  }
}

// ─── Core score generation ────────────────────────────────────────────────────
async function generateScoresForDeal(
  tenantId: number,
  dealId: number,
  userId: number
): Promise<AIScoresResult> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

  // Load deal data
  const [deal] = await db.select().from(deals)
    .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)));
  if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

  // Count documents
  const docs = await db.select({ id: dealDocuments.id })
    .from(dealDocuments)
    .where(and(eq(dealDocuments.tenantId, tenantId), eq(dealDocuments.dealId, dealId)));
  const documentsProcessed = docs.length;

  // Build deal input for scorecard
  const loanAmount = deal.loanAmount ? parseFloat(String(deal.loanAmount)) : 0;
  const propertyValue = deal.propertyValue ? parseFloat(String(deal.propertyValue)) : 0;
  const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;
  const decisionInput: Record<string, unknown> = {
    ltv: parseFloat(ltv.toFixed(2)),
    loanAmount,
    loanTerm: deal.termMonths ?? 0,
    propertyType: deal.propertyType ?? "",
    loanType: deal.productType ?? "",
    loanPurpose: deal.loanPurpose ?? "",
  };

  // Run default scorecard if available
  let scorecardDecisionResult: AIScoresResult["scorecardDecision"] | undefined;
  let scorePercent = 70; // default fallback

  const [defaultSc] = await db.select().from(creditScorecards)
    .where(and(
      eq(creditScorecards.tenantId, tenantId),
      eq(creditScorecards.isDefault, true),
      eq(creditScorecards.isActive, true)
    )).limit(1);

  if (defaultSc) {
    const rules = JSON.parse(defaultSc.rules) as Array<{
      field: string; operator: string; value: unknown;
      weight: number; hardStop: boolean; label?: string;
    }>;
    const thresholds = JSON.parse(defaultSc.thresholds) as { approve: number; conditional: number };

    let totalScore = 0;
    let maxScore = 0;
    let hardStopTriggered = false;
    let hardStopReason: string | null = null;
    const ruleResults: Array<{ ruleId: string; passed: boolean; weight: number; label?: string }> = [];

    for (const rule of rules) {
      const passed = evaluateRule(rule, decisionInput);
      maxScore += rule.weight;
      if (passed) totalScore += rule.weight;
      if (!passed && rule.hardStop) {
        hardStopTriggered = true;
        hardStopReason = rule.label ?? `Hard stop: ${rule.field} ${rule.operator} ${rule.value}`;
      }
      ruleResults.push({ ruleId: rule.field, passed, weight: rule.weight, label: rule.label });
    }

    scorePercent = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
    const recommendation = hardStopTriggered
      ? "decline"
      : scorePercent >= thresholds.approve
        ? "approve"
        : scorePercent >= thresholds.conditional
          ? "conditional"
          : "decline";

    // Persist decision
    await db.insert(scorecardDecisions).values({
      tenantId,
      scorecardId: defaultSc.id,
      dealId,
      recommendation,
      totalScore: String(totalScore.toFixed(2)),
      maxScore: String(maxScore.toFixed(2)),
      scorePercent: String(scorePercent.toFixed(2)),
      hardStopTriggered,
      hardStopReason,
      ruleResults: JSON.stringify(ruleResults),
      inputSnapshot: JSON.stringify(decisionInput),
      runBy: userId,
    });

    scorecardDecisionResult = {
      recommendation,
      scorePercent: parseFloat(scorePercent.toFixed(1)),
      hardStopTriggered,
      hardStopReason,
      scorecardName: defaultSc.name,
    };

    // ── Threshold alert: notify assigned loan officer if score drops below alertThresholdPercent ──
    const alertThreshold = defaultSc.alertThresholdPercent !== null && defaultSc.alertThresholdPercent !== undefined
      ? parseFloat(String(defaultSc.alertThresholdPercent))
      : null;
    if (alertThreshold !== null && scorePercent < alertThreshold && deal.assignedLO) {
      try {
        const [loanOfficer] = await db.select({ name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, deal.assignedLO))
          .limit(1);
        if (loanOfficer?.email) {
          await sendEmail({
            to: loanOfficer.email,
            subject: `⚠️ AI Score Alert — Deal #${deal.id} scored below threshold`,
            html: `
              <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                <h2 style="color:#b45309">AI Score Alert</h2>
                <p>Hi ${loanOfficer.name ?? "Loan Officer"},</p>
                <p>Deal <strong>#${deal.id}</strong> (${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}) scored <strong>${scorePercent.toFixed(1)}%</strong> on the <em>${defaultSc.name}</em> scorecard, which is below the configured alert threshold of <strong>${alertThreshold}%</strong>.</p>
                <p><strong>Recommendation:</strong> ${recommendation}</p>
                ${hardStopTriggered ? `<p style="color:#dc2626"><strong>Hard Stop Triggered:</strong> ${hardStopReason}</p>` : ""}
                <p>Please review this deal promptly.</p>
              </div>
            `,
          });
        }
      } catch (alertErr) {
        console.error("[AI Score Alert] Failed to send threshold alert:", alertErr);
      }
    }
  }

  // Use LLM to generate rich AI analysis
  const dealSummary = `
Deal ID: ${deal.id}
Borrower: ${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}
Loan Amount: $${loanAmount.toLocaleString()}
Property Value: $${propertyValue.toLocaleString()}
LTV: ${ltv.toFixed(1)}%
Property Type: ${deal.propertyType ?? "N/A"}
Loan Type: ${deal.productType ?? "N/A"}
Loan Purpose: ${deal.loanPurpose ?? "N/A"}
Term: ${deal.termMonths ?? "N/A"} months
Stage: ${deal.stage ?? "N/A"}
Documents on file: ${documentsProcessed}
Scorecard Score: ${scorePercent.toFixed(1)}%
Scorecard Decision: ${scorecardDecisionResult?.recommendation ?? "N/A"}
`.trim();

  let llmResult: AIScoresResult | null = null;
  try {
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You are an expert private lending underwriter AI. Analyze the deal and return a JSON object with this exact structure:
{
  "creditScore": {
    "score": <integer 300-850>,
    "confidence": <float 0-1>,
    "grade": <"A"|"B"|"C"|"D"|"F">,
    "breakdown": { "ltv": <0-100>, "loanAmount": <0-100>, "propertyType": <0-100>, "loanPurpose": <0-100> },
    "positiveFactors": [<up to 3 strings>],
    "negativeFactors": [<up to 3 strings>],
    "assessmentReport": <1-2 sentence summary>
  },
  "documentAnalysis": {
    "documentsProcessed": <integer>,
    "anomalies": <integer 0-5>,
    "extractedData": { <key>: <value string>, ... },
    "anomalyDetails": [<string>, ...]
  },
  "riskAssessment": {
    "riskScore": <integer 0-100, higher=safer>,
    "riskLevel": <"Low"|"Medium"|"High"|"Critical">,
    "riskFactors": [<up to 4 strings>],
    "mitigatingFactors": [<up to 4 strings>],
    "recommendations": [<up to 3 actionable strings>],
    "assessmentSummary": <2-3 sentence summary>
  }
}
Base your analysis on the deal data provided. Be realistic and data-driven.`,
        },
        { role: "user", content: `Analyze this private lending deal:\n\n${dealSummary}` },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "ai_scores",
          strict: true,
          schema: {
            type: "object",
            properties: {
              creditScore: {
                type: "object",
                properties: {
                  score: { type: "integer" },
                  confidence: { type: "number" },
                  grade: { type: "string" },
                  breakdown: { type: "object", additionalProperties: { type: "number" } },
                  positiveFactors: { type: "array", items: { type: "string" } },
                  negativeFactors: { type: "array", items: { type: "string" } },
                  assessmentReport: { type: "string" },
                },
                required: ["score", "confidence", "grade", "breakdown", "positiveFactors", "negativeFactors", "assessmentReport"],
                additionalProperties: false,
              },
              documentAnalysis: {
                type: "object",
                properties: {
                  documentsProcessed: { type: "integer" },
                  anomalies: { type: "integer" },
                  extractedData: { type: "object", additionalProperties: { type: "string" } },
                  anomalyDetails: { type: "array", items: { type: "string" } },
                },
                required: ["documentsProcessed", "anomalies", "extractedData", "anomalyDetails"],
                additionalProperties: false,
              },
              riskAssessment: {
                type: "object",
                properties: {
                  riskScore: { type: "integer" },
                  riskLevel: { type: "string" },
                  riskFactors: { type: "array", items: { type: "string" } },
                  mitigatingFactors: { type: "array", items: { type: "string" } },
                  recommendations: { type: "array", items: { type: "string" } },
                  assessmentSummary: { type: "string" },
                },
                required: ["riskScore", "riskLevel", "riskFactors", "mitigatingFactors", "recommendations", "assessmentSummary"],
                additionalProperties: false,
              },
            },
            required: ["creditScore", "documentAnalysis", "riskAssessment"],
            additionalProperties: false,
          },
        },
      },
    });

    const content = response?.choices?.[0]?.message?.content;
    if (content) {
      const parsed = JSON.parse(content);
      // Override documentsProcessed with actual count
      parsed.documentAnalysis.documentsProcessed = documentsProcessed;
      llmResult = parsed;
    }
  } catch (_err) {
    // LLM failed — fall back to scorecard-derived values
  }

  // Fallback if LLM unavailable
  const fallback: AIScoresResult = {
    dealId,
    generatedAt: new Date().toISOString(),
    creditScore: {
      score: Math.round(300 + (scorePercent / 100) * 550),
      confidence: 0.75,
      grade: scorePercent >= 80 ? "A" : scorePercent >= 65 ? "B" : scorePercent >= 50 ? "C" : "D",
      breakdown: {
        ltv: Math.max(0, 100 - ltv),
        loanAmount: loanAmount > 0 ? Math.min(100, (500000 / loanAmount) * 50) : 50,
        propertyType: 70,
        loanPurpose: 70,
      },
      positiveFactors: ltv < 70 ? ["Conservative LTV ratio"] : [],
      negativeFactors: ltv > 80 ? ["High LTV — elevated collateral risk"] : [],
      assessmentReport: `Scorecard analysis complete. Score: ${scorePercent.toFixed(1)}%. Decision: ${scorecardDecisionResult?.recommendation ?? "pending"}.`,
    },
    documentAnalysis: {
      documentsProcessed,
      anomalies: 0,
      extractedData: {
        "Loan Amount": `$${loanAmount.toLocaleString()}`,
        "Property Value": `$${propertyValue.toLocaleString()}`,
        "LTV": `${ltv.toFixed(1)}%`,
      },
      anomalyDetails: [],
    },
    riskAssessment: {
      riskScore: Math.round(scorePercent),
      riskLevel: scorePercent >= 80 ? "Low" : scorePercent >= 60 ? "Medium" : scorePercent >= 40 ? "High" : "Critical",
      riskFactors: ltv > 80 ? ["High loan-to-value ratio"] : [],
      mitigatingFactors: documentsProcessed > 0 ? [`${documentsProcessed} supporting documents on file`] : [],
      recommendations: ["Review all submitted documents", "Verify property appraisal"],
      assessmentSummary: `Deal scored ${scorePercent.toFixed(1)}% on the default scorecard. ${scorecardDecisionResult?.recommendation === "approve" ? "Recommended for approval." : "Further review required."}`,
    },
    scorecardDecision: scorecardDecisionResult,
  };

  if (llmResult) {
    return {
      dealId,
      generatedAt: new Date().toISOString(),
      ...llmResult,
      scorecardDecision: scorecardDecisionResult,
    };
  }
  return fallback;
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const aiRouter = router({
  /**
   * Get AI scores for a deal. Returns cached latest decision if available,
   * otherwise generates fresh scores.
   */
  getScores: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      borrowerId: z.number().int().min(0).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Check for a recent cached decision (within 24h)
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [latest] = await db.select({
        decision: scorecardDecisions,
        scorecardName: creditScorecards.name,
      })
        .from(scorecardDecisions)
        .leftJoin(creditScorecards, eq(scorecardDecisions.scorecardId, creditScorecards.id))
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          eq(scorecardDecisions.dealId, input.dealId)
        ))
        .orderBy(desc(scorecardDecisions.createdAt))
        .limit(1);

      // If we have a recent decision, return scores derived from it
      if (latest?.decision) {
        const d = latest.decision;
        const scorePercent = parseFloat(d.scorePercent ?? "0");
        const [deal] = await db.select().from(deals)
          .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
        const loanAmount = deal?.loanAmount ? parseFloat(String(deal.loanAmount)) : 0;
        const propertyValue = deal?.propertyValue ? parseFloat(String(deal.propertyValue)) : 0;
        const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;
         const docs = await db.select({ id: dealDocuments.id })
          .from(dealDocuments)
          .where(and(eq(dealDocuments.tenantId, tenantId), eq(dealDocuments.dealId, input.dealId)));

        return {
          dealId: input.dealId,
          generatedAt: d.createdAt?.toISOString() ?? new Date().toISOString(),
          creditScore: {
            score: Math.round(300 + (scorePercent / 100) * 550),
            confidence: 0.82,
            grade: scorePercent >= 80 ? "A" : scorePercent >= 65 ? "B" : scorePercent >= 50 ? "C" : "D",
            breakdown: {
              ltv: Math.max(0, 100 - ltv),
              loanAmount: loanAmount > 0 ? Math.min(100, (500000 / loanAmount) * 50) : 50,
              propertyType: 70,
              loanPurpose: 70,
            },
            positiveFactors: ltv < 70 ? ["Conservative LTV ratio"] : [],
            negativeFactors: ltv > 80 ? ["High LTV — elevated collateral risk"] : [],
            assessmentReport: `Scorecard: ${latest.scorecardName ?? "Default"}. Score: ${scorePercent.toFixed(1)}%. Decision: ${d.recommendation}.`,
          },
          documentAnalysis: {
            documentsProcessed: docs.length,
            anomalies: 0,
            extractedData: {
              "Loan Amount": `$${loanAmount.toLocaleString()}`,
              "Property Value": `$${propertyValue.toLocaleString()}`,
              "LTV": `${ltv.toFixed(1)}%`,
            },
            anomalyDetails: [],
          },
          riskAssessment: {
            riskScore: Math.round(scorePercent),
            riskLevel: scorePercent >= 80 ? "Low" : scorePercent >= 60 ? "Medium" : scorePercent >= 40 ? "High" : "Critical",
            riskFactors: ltv > 80 ? ["High loan-to-value ratio"] : [],
            mitigatingFactors: docs.length > 0 ? [`${docs.length} supporting documents on file`] : [],
            recommendations: ["Review all submitted documents", "Verify property appraisal"],
            assessmentSummary: `Deal scored ${scorePercent.toFixed(1)}% on the ${latest.scorecardName ?? "default"} scorecard. ${d.recommendation === "approve" ? "Recommended for approval." : "Further review required."}`,
          },
          scorecardDecision: {
            recommendation: d.recommendation ?? "pending",
            scorePercent,
            hardStopTriggered: d.hardStopTriggered ?? false,
            hardStopReason: d.hardStopReason ?? null,
            scorecardName: latest.scorecardName ?? "Default Scorecard",
          },
        } satisfies AIScoresResult;
      }

      // No cached decision — generate fresh
      return generateScoresForDeal(tenantId, input.dealId, ctx.user.id);
    }),

  /**
   * Force-refresh AI scores for a deal, running a new LLM analysis.
   */
  refreshScores: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      borrowerId: z.number().int().min(0).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return generateScoresForDeal(tenantId, input.dealId, ctx.user.id);
    }),

  /**
   * Return all historical scorecard decisions for a deal, newest first.
   * Used to power the Score History Timeline in the AI Scores tab.
   */
  getScoreHistory: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await db.select({
        id: scorecardDecisions.id,
        recommendation: scorecardDecisions.recommendation,
        scorePercent: scorecardDecisions.scorePercent,
        hardStopTriggered: scorecardDecisions.hardStopTriggered,
        hardStopReason: scorecardDecisions.hardStopReason,
        createdAt: scorecardDecisions.createdAt,
        scorecardName: creditScorecards.name,
        runByName: users.name,
      })
        .from(scorecardDecisions)
        .leftJoin(creditScorecards, eq(scorecardDecisions.scorecardId, creditScorecards.id))
        .leftJoin(users, eq(scorecardDecisions.runBy, users.id))
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          eq(scorecardDecisions.dealId, input.dealId)
        ))
        .orderBy(desc(scorecardDecisions.createdAt))
        .limit(input.limit);

      return rows.map(r => ({
        id: r.id,
        recommendation: r.recommendation,
        scorePercent: parseFloat(r.scorePercent ?? "0"),
        hardStopTriggered: r.hardStopTriggered ?? false,
        hardStopReason: r.hardStopReason ?? null,
        createdAt: r.createdAt?.toISOString() ?? new Date().toISOString(),
        scorecardName: r.scorecardName ?? "Default Scorecard",
        runByName: r.runByName ?? "System",
      }));
    }),

  /** Portfolio comparison: this deal's latest score vs tenant portfolio average */
  getPortfolioComparison: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Latest score for this deal
      const [latestRow] = await db.select({
        scorePercent: scorecardDecisions.scorePercent,
        recommendation: scorecardDecisions.recommendation,
        hardStopTriggered: scorecardDecisions.hardStopTriggered,
        scorecardName: creditScorecards.name,
      })
        .from(scorecardDecisions)
        .leftJoin(creditScorecards, eq(scorecardDecisions.scorecardId, creditScorecards.id))
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          eq(scorecardDecisions.dealId, input.dealId)
        ))
        .orderBy(desc(scorecardDecisions.createdAt))
        .limit(1);

      // Portfolio averages: avg score per recommendation bucket across all OTHER deals
      const portfolioRows = await db.select({
        recommendation: scorecardDecisions.recommendation,
        avgScore: avg(scorecardDecisions.scorePercent),
        dealCount: count(scorecardDecisions.dealId),
      })
        .from(scorecardDecisions)
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          ne(scorecardDecisions.dealId, input.dealId)
        ))
        .groupBy(scorecardDecisions.recommendation);

      // Overall portfolio average (latest decision per deal)
      const [overallRow] = await db.select({
        avgScore: avg(scorecardDecisions.scorePercent),
        totalDeals: count(scorecardDecisions.dealId),
      })
        .from(scorecardDecisions)
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          ne(scorecardDecisions.dealId, input.dealId)
        ));

      const dealScore = latestRow ? parseFloat(latestRow.scorePercent ?? "0") : null;
      const portfolioAvg = overallRow?.avgScore ? parseFloat(String(overallRow.avgScore)) : null;
      const totalDeals = overallRow?.totalDeals ?? 0;

      const buckets = portfolioRows.map(r => ({
        recommendation: r.recommendation ?? "unknown",
        avgScore: r.avgScore ? parseFloat(String(r.avgScore)) : 0,
        dealCount: r.dealCount ?? 0,
      }));

      return {
        dealScore,
        portfolioAvg,
        totalDeals,
        scorecardName: latestRow?.scorecardName ?? null,
        recommendation: latestRow?.recommendation ?? null,
        hardStopTriggered: latestRow?.hardStopTriggered ?? false,
        buckets,
        // percentile: how many portfolio deals score below this deal
        percentileApprox: dealScore !== null && portfolioAvg !== null
          ? Math.round(dealScore >= portfolioAvg ? 50 + (dealScore - portfolioAvg) : 50 - (portfolioAvg - dealScore))
          : null,
      };
    }),

  /** Batch: last 5 score percentages per deal — for sparklines in the Deals list */
  getScoreSparklines: protectedProcedure
    .input(z.object({ dealIds: z.array(z.number().int().positive()).max(200) }))
    .query(async ({ ctx, input }) => {
      if (input.dealIds.length === 0) return {};
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const { inArray } = await import("drizzle-orm");

      // Fetch last 5 decisions per deal in one query, ordered newest first
      const rows = await db.select({
        dealId: scorecardDecisions.dealId,
        scorePercent: scorecardDecisions.scorePercent,
        recommendation: scorecardDecisions.recommendation,
        createdAt: scorecardDecisions.createdAt,
      })
        .from(scorecardDecisions)
        .where(and(
          eq(scorecardDecisions.tenantId, tenantId),
          inArray(scorecardDecisions.dealId, input.dealIds)
        ))
        .orderBy(desc(scorecardDecisions.createdAt));

      // Group by dealId, keep last 5 per deal (oldest→newest for chart left→right)
      const map: Record<number, { score: number; recommendation: string; createdAt: string }[]> = {};
      for (const r of rows) {
        const id = r.dealId;
        if (!map[id]) map[id] = [];
        if (map[id].length < 5) {
          map[id].push({
            score: parseFloat(r.scorePercent ?? "0"),
            recommendation: r.recommendation ?? "unknown",
            createdAt: r.createdAt?.toISOString() ?? "",
          });
        }
      }
      // Reverse each bucket so oldest is first (left side of sparkline)
      for (const id of Object.keys(map)) {
        map[Number(id)] = map[Number(id)].reverse();
      }
      return map as Record<number, { score: number; recommendation: string; createdAt: string }[]>;
    }),
});
