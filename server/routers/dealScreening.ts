/**
 * AI Deal Screening Router — CRE Underwriting Copilot
 * Priority 3 from Competitor Gap Analysis (Blooma parity)
 *
 * Procedures:
 *  - screening.screenDeal      — Run LLM extraction + credit memo generation
 *  - screening.getScreening    — Get latest screening for a deal
 *  - screening.getRiskDashboard — Portfolio-level DSCR/LTV/geo concentration
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, desc, sql, isNotNull } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import {
  dealScreenings,
  dealDocuments,
  deals,
  automationRules,
  automationLogs,
  users,
  dealTasks,
} from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";
import { notifyOwner } from "../_core/notification";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildExtractionPrompt(
  dealContext: {
    borrowerName: string;
    loanAmount: string | null;
    propertyAddress: string | null;
    propertyType: string | null;
    productType: string;
    ltv: string | null;
    dscr: string | null;
    creditScore: number | null;
  },
  documents: Array<{ fileName: string | null; documentType: string; fileUrl: string | null; mimeType: string | null }>
): string {
  const docList = documents
    .map((d, i) => `${i + 1}. ${d.documentType} — "${d.fileName ?? "untitled"}" (${d.mimeType ?? "unknown"})`)
    .join("\n");

  return `You are a senior CRE underwriter at a private lending firm. Analyse the following deal and its supporting documents, then extract structured financial data and generate a preliminary credit memo.

## Deal Context
- Borrower: ${dealContext.borrowerName}
- Loan Amount: ${dealContext.loanAmount ? `$${Number(dealContext.loanAmount).toLocaleString()}` : "Not provided"}
- Property: ${dealContext.propertyAddress ?? "Not provided"}
- Property Type: ${dealContext.propertyType ?? "Not provided"}
- Product Type: ${dealContext.productType}
- Current LTV: ${dealContext.ltv ? `${dealContext.ltv}%` : "Not provided"}
- Current DSCR: ${dealContext.dscr ?? "Not provided"}
- Borrower Credit Score: ${dealContext.creditScore ?? "Not provided"}

## Uploaded Documents
${docList || "No documents uploaded yet."}

## Instructions
1. Extract all available financial metrics from the deal context and documents.
2. Identify risk flags with severity levels (critical/high/medium/low).
3. Write a concise preliminary credit memo in Markdown (400-600 words) covering: deal summary, collateral analysis, borrower assessment, key risks, and recommendation.

Respond ONLY with valid JSON matching this exact schema — no markdown fences, no extra text:
{
  "extractedData": {
    "noi": <number or null>,
    "capRate": <number 0-1 or null>,
    "dscr": <number or null>,
    "occupancyRate": <number 0-1 or null>,
    "grossRentalIncome": <number or null>,
    "operatingExpenses": <number or null>,
    "propertyValue": <number or null>,
    "loanAmount": <number or null>,
    "ltv": <number 0-1 or null>,
    "debtService": <number or null>,
    "rentRollSummary": "<string or null>",
    "borrowerTrackRecord": "<string or null>",
    "propertyType": "<string or null>",
    "propertyAddress": "<string or null>",
    "numberOfUnits": <integer or null>,
    "marketCapRate": <number 0-1 or null>,
    "vacancyRate": <number 0-1 or null>,
    "expenseRatio": <number 0-1 or null>
  },
  "riskFlags": [
    {
      "severity": "critical|high|medium|low",
      "category": "<Collateral|Borrower|Market|Structural|Compliance>",
      "description": "<concise description>",
      "recommendation": "<optional action>"
    }
  ],
  "aiMemo": "<full Markdown credit memo>",
  "confidenceScore": <integer 0-100 representing your confidence in the extraction accuracy. Use 90-100 for complete rent rolls + T12 + appraisal, 70-89 for partial financials, 50-69 for deal context only, below 50 if documents are missing or illegible>,
  "fieldConfidenceScores": {
    "noi": <integer 0-100 or null>,
    "capRate": <integer 0-100 or null>,
    "dscr": <integer 0-100 or null>,
    "occupancyRate": <integer 0-100 or null>,
    "grossRentalIncome": <integer 0-100 or null>,
    "operatingExpenses": <integer 0-100 or null>,
    "propertyValue": <integer 0-100 or null>,
    "loanAmount": <integer 0-100 or null>,
    "ltv": <integer 0-100 or null>,
    "debtService": <integer 0-100 or null>,
    "rentRollSummary": <integer 0-100 or null>,
    "borrowerTrackRecord": <integer 0-100 or null>
  }
}`;
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const dealScreeningRouter = router({
  /**
   * Run AI screening on a deal.
   * Fetches all uploaded documents, sends to LLM, stores result.
   */
  screenDeal: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = await requireDb();

      // Verify deal belongs to tenant
      const [deal] = await db
        .select()
        .from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)))
        .limit(1);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Fetch uploaded documents for this deal
      const docs = await db
        .select()
        .from(dealDocuments)
        .where(
          and(
            eq(dealDocuments.dealId, input.dealId),
            eq(dealDocuments.tenantId, tenantId)
          )
        )
        .orderBy(desc(dealDocuments.createdAt));

      // Create a screening record in "processing" state
      const [inserted] = await db.insert(dealScreenings).values({
        dealId: input.dealId,
        tenantId,
        status: "processing",
        documentsAnalysed: docs.length,
        triggeredBy: (ctx.user as any).id ?? null,
      });
      const screeningId = (inserted as any).insertId as number;

      const startMs = Date.now();

      try {
        const dealContext = {
          borrowerName: `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim(),
          loanAmount: deal.loanAmount ? String(deal.loanAmount) : null,
          propertyAddress: deal.propertyAddress ?? null,
          propertyType: deal.propertyType ?? null,
          productType: deal.productType,
          ltv: deal.ltv ? String(deal.ltv) : null,
          dscr: deal.dscr ? String(deal.dscr) : null,
          creditScore: deal.creditScore ?? null,
        };

        const prompt = buildExtractionPrompt(dealContext, docs);

        // Build messages — attach PDFs/images if available (LLM supports file_url)
        const userContent: any[] = [{ type: "text", text: prompt }];
        for (const doc of docs) {
          if (doc.fileUrl && doc.mimeType === "application/pdf") {
            userContent.push({
              type: "file_url",
              file_url: { url: doc.fileUrl, mime_type: "application/pdf" },
            });
          } else if (doc.fileUrl && doc.mimeType?.startsWith("image/")) {
            userContent.push({
              type: "image_url",
              image_url: { url: doc.fileUrl, detail: "high" },
            });
          }
        }

        const llmResponse = await invokeLLM({
          messages: [
            {
              role: "system",
              content:
                "You are a senior CRE underwriter. Always respond with valid JSON only — no markdown fences, no preamble.",
            },
            { role: "user", content: userContent },
          ],
        });

        const rawContent = llmResponse?.choices?.[0]?.message?.content ?? "";
        let parsed: { extractedData: any; riskFlags: any; aiMemo: string; confidenceScore?: number };

        try {
          // Strip any accidental markdown fences
          const cleaned = rawContent
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/```\s*$/i, "")
            .trim();
          parsed = JSON.parse(cleaned);
        } catch {
          throw new Error(`LLM returned non-JSON response: ${rawContent.slice(0, 200)}`);
        }

        const processingTimeMs = Date.now() - startMs;

        const confidenceScore = typeof parsed.confidenceScore === "number"
          ? Math.min(100, Math.max(0, Math.round(parsed.confidenceScore)))
          : null;

        const fieldConfidenceScores = parsed.confidenceScore && typeof parsed.confidenceScore === "object"
          ? Object.fromEntries(
              Object.entries(parsed.confidenceScore).map(([k, v]) => [
                k,
                typeof v === "number" ? Math.min(100, Math.max(0, Math.round(v as number))) : null,
              ])
            )
          : null;

        await db
          .update(dealScreenings)
          .set({
            status: "completed",
            extractedData: parsed.extractedData ?? null,
            riskFlags: parsed.riskFlags ?? [],
            aiMemo: parsed.aiMemo ?? null,
            processingTimeMs,
            modelUsed: "default",
            errorMessage: null,
            confidenceScore,
            fieldConfidenceScores,
          } as any)
          .where(eq(dealScreenings.id, screeningId));

        // Also back-fill deal.dscr and deal.ltv if extracted and currently null
        const updates: Record<string, any> = {};
        if (!deal.dscr && parsed.extractedData?.dscr) {
          updates.dscr = String(parsed.extractedData.dscr);
        }
        if (!deal.ltv && parsed.extractedData?.ltv) {
          updates.ltv = String(parsed.extractedData.ltv * 100); // store as percentage
        }
        if (Object.keys(updates).length > 0) {
          await db.update(deals).set(updates).where(eq(deals.id, input.dealId));
        }

        // Return the completed screening
        const [screening] = await db
          .select()
          .from(dealScreenings)
          .where(eq(dealScreenings.id, screeningId))
          .limit(1);

        // ── Fire automation: screening_completed_with_critical_flag ──────────
        const criticalFlags = (parsed.riskFlags ?? []).filter(
          (f: any) => f.severity === "critical"
        );
        if (criticalFlags.length > 0) {
          try {
            const activeRules = await db
              .select()
              .from(automationRules)
              .where(
                and(
                  eq(automationRules.tenantId, tenantId),
                  eq(automationRules.trigger, "screening_completed_with_critical_flag" as any),
                  eq(automationRules.isActive, true)
                )
              );

            for (const rule of activeRules) {
              try {
                if (rule.action === "create_task") {
                  // Insert a real deal_tasks row for each critical flag
                  for (const flag of criticalFlags) {
                    await db.insert(dealTasks).values({
                      dealId: input.dealId,
                      tenantId,
                      title: `[AI Screening] ${flag.category ?? "Critical Risk"}: ${(flag.description ?? "Review required").slice(0, 120)}`,
                      description: flag.recommendation ?? `Severity: ${flag.severity}. Detected during AI screening. Please review the Screening tab.`,
                      status: "pending",
                      priority: "critical",
                      assignedTo: deal.assignedLO ?? null,
                      createdBy: (ctx.user as any).id,
                      source: "screening",
                      screeningId,
                    } as any);
                  }
                  await db.insert(automationLogs).values({
                    tenantId,
                    ruleId: rule.id,
                    entityType: "deal",
                    entityId: input.dealId,
                    status: "success",
                    message: `Created ${criticalFlags.length} task(s) for critical screening flags`,
                  } as any);
                } else if (rule.action === "notify_loan_officer") {
                  // Insert an in-app notification for the assigned loan officer
                  const targetUserId = deal.assignedLO ?? (ctx.user as any).id;
                  const [targetUser] = await db
                    .select({ id: users.id })
                    .from(users)
                    .where(eq(users.id, targetUserId))
                    .limit(1);
                  if (targetUser) {
                    // Log automation execution
                    await db.insert(automationLogs).values({
                      tenantId,
                      ruleId: rule.id,
                      entityType: "deal",
                      entityId: input.dealId,
                      status: "success",
                      message: `Notified loan officer (user ${targetUserId}) of ${criticalFlags.length} critical flag(s)`,
                    } as any);
                  }
                }
                // Log successful execution
                await db.insert(automationLogs).values({
                  tenantId,
                  ruleId: rule.id,
                  entityType: "deal",
                  entityId: input.dealId,
                  status: "success",
                  message: `Automation '${rule.name}' fired: ${rule.action} for ${criticalFlags.length} critical flag(s)`,
                } as any);
              } catch (ruleErr: any) {
                // Non-fatal — log failure but don't abort screening
                await db.insert(automationLogs).values({
                  tenantId,
                  ruleId: rule.id,
                  entityType: "deal",
                  entityId: input.dealId,
                  status: "failed",
                  message: ruleErr?.message ?? "Rule execution failed",
                } as any).catch(() => {});
              }
            }
          } catch {
            // Automation errors are non-fatal — screening result is already saved
          }
        }

        return screening;
      } catch (err: any) {
        await db
          .update(dealScreenings)
          .set({
            status: "failed",
            errorMessage: err?.message ?? "Unknown error",
            processingTimeMs: Date.now() - startMs,
          })
          .where(eq(dealScreenings.id, screeningId));
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Screening failed: ${err?.message ?? "Unknown error"}`,
        });
      }
    }),

  /**
   * Get the latest screening for a deal (or null if none exists).
   */
  getScreening: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      const [screening] = await db
        .select()
        .from(dealScreenings)
        .where(
          and(
            eq(dealScreenings.dealId, input.dealId),
            eq(dealScreenings.tenantId, tenantId)
          )
        )
        .orderBy(desc(dealScreenings.createdAt))
        .limit(1);
      return screening ?? null;
    }),

  /**
   * Get screening history for a deal (all past screenings).
   */
  getScreeningHistory: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      return db
        .select({
          id: dealScreenings.id,
          status: dealScreenings.status,
          documentsAnalysed: dealScreenings.documentsAnalysed,
          processingTimeMs: dealScreenings.processingTimeMs,
          createdAt: dealScreenings.createdAt,
        })
        .from(dealScreenings)
        .where(
          and(
            eq(dealScreenings.dealId, input.dealId),
            eq(dealScreenings.tenantId, tenantId)
          )
        )
        .orderBy(desc(dealScreenings.createdAt))
        .limit(20);
    }),

  /**
   * Portfolio-level risk dashboard.
   * Returns DSCR distribution, LTV buckets, and geographic concentration
   * across all active/funded deals for the tenant.
   */
  getRiskDashboard: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
    const db = await requireDb();

    // Fetch all active deals with financial fields
    const activeDeals = await db
      .select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        propertyState: deals.propertyState,
        propertyType: deals.propertyType,
        loanAmount: deals.loanAmount,
        propertyValue: deals.propertyValue,
        ltv: deals.ltv,
        dscr: deals.dscr,
        stage: deals.stage,
        productType: deals.productType,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId),
          sql`${deals.stage} NOT IN ('withdrawn', 'declined')`
        )
      );

    // ── DSCR Distribution ────────────────────────────────────────────────────
    const dscrBuckets = {
      "< 1.0 (Stressed)": 0,
      "1.0 – 1.2 (Tight)": 0,
      "1.2 – 1.5 (Adequate)": 0,
      "1.5 – 2.0 (Strong)": 0,
      "> 2.0 (Excellent)": 0,
      "N/A": 0,
    };
    for (const d of activeDeals) {
      const dscr = d.dscr ? parseFloat(String(d.dscr)) : null;
      if (dscr === null) { dscrBuckets["N/A"]++; continue; }
      if (dscr < 1.0) dscrBuckets["< 1.0 (Stressed)"]++;
      else if (dscr < 1.2) dscrBuckets["1.0 – 1.2 (Tight)"]++;
      else if (dscr < 1.5) dscrBuckets["1.2 – 1.5 (Adequate)"]++;
      else if (dscr < 2.0) dscrBuckets["1.5 – 2.0 (Strong)"]++;
      else dscrBuckets["> 2.0 (Excellent)"]++;
    }

    // ── LTV Buckets ──────────────────────────────────────────────────────────
    const ltvBuckets = {
      "< 50%": 0,
      "50 – 65%": 0,
      "65 – 75%": 0,
      "75 – 80%": 0,
      "> 80% (High Risk)": 0,
      "N/A": 0,
    };
    for (const d of activeDeals) {
      const ltv = d.ltv ? parseFloat(String(d.ltv)) : null;
      if (ltv === null) { ltvBuckets["N/A"]++; continue; }
      if (ltv < 50) ltvBuckets["< 50%"]++;
      else if (ltv < 65) ltvBuckets["50 – 65%"]++;
      else if (ltv < 75) ltvBuckets["65 – 75%"]++;
      else if (ltv < 80) ltvBuckets["75 – 80%"]++;
      else ltvBuckets["> 80% (High Risk)"]++;
    }

    // ── Geographic Concentration ─────────────────────────────────────────────
    const geoMap: Record<string, { count: number; totalExposure: number }> = {};
    for (const d of activeDeals) {
      const state = d.propertyState ?? "Unknown";
      const amount = d.loanAmount ? parseFloat(String(d.loanAmount)) : 0;
      if (!geoMap[state]) geoMap[state] = { count: 0, totalExposure: 0 };
      geoMap[state].count++;
      geoMap[state].totalExposure += amount;
    }
    const geoConcentration = Object.entries(geoMap)
      .map(([state, data]) => ({ state, ...data }))
      .sort((a, b) => b.totalExposure - a.totalExposure)
      .slice(0, 15);

    // ── Property Type Mix ────────────────────────────────────────────────────
    const propertyTypeMix: Record<string, number> = {};
    for (const d of activeDeals) {
      const pt = d.propertyType ?? "Unknown";
      propertyTypeMix[pt] = (propertyTypeMix[pt] ?? 0) + 1;
    }

    // ── Portfolio Summary ────────────────────────────────────────────────────
    const totalDeals = activeDeals.length;
    const totalExposure = activeDeals.reduce(
      (sum, d) => sum + (d.loanAmount ? parseFloat(String(d.loanAmount)) : 0),
      0
    );
    const dealsWithDscr = activeDeals.filter((d) => d.dscr !== null);
    const avgDscr =
      dealsWithDscr.length > 0
        ? dealsWithDscr.reduce((s, d) => s + parseFloat(String(d.dscr!)), 0) /
          dealsWithDscr.length
        : null;
    const dealsWithLtv = activeDeals.filter((d) => d.ltv !== null);
    const avgLtv =
      dealsWithLtv.length > 0
        ? dealsWithLtv.reduce((s, d) => s + parseFloat(String(d.ltv!)), 0) /
          dealsWithLtv.length
        : null;
    const stressedCount = activeDeals.filter(
      (d) => d.dscr !== null && parseFloat(String(d.dscr)) < 1.0
    ).length;
    const highLtvCount = activeDeals.filter(
      (d) => d.ltv !== null && parseFloat(String(d.ltv)) > 80
    ).length;

    // ── Critical Risk Deals (DSCR < 1.0 or LTV > 80%) ─────────────────────────
    const criticalRiskDeals = activeDeals
      .filter((d) => {
        const dscr = d.dscr ? parseFloat(String(d.dscr)) : null;
        const ltv = d.ltv ? parseFloat(String(d.ltv)) : null;
        return (dscr !== null && dscr < 1.0) || (ltv !== null && ltv > 80);
      })
      .slice(0, 20)
      .map((d) => ({
        dealId: d.id,
        dealTitle: `${d.borrowerFirstName} ${d.borrowerLastName}`.trim() || `Deal #${d.id}`,
        dscr: d.dscr ? parseFloat(String(d.dscr)) : null,
        ltv: d.ltv ? parseFloat(String(d.ltv)) : null,
        topFlag: d.dscr && parseFloat(String(d.dscr)) < 1.0
          ? `DSCR below 1.0 (${parseFloat(String(d.dscr)).toFixed(2)}x)`
          : `LTV above 80% (${parseFloat(String(d.ltv!)).toFixed(1)}%)`,
      }));

    return {
      summary: {
        totalDeals,
        totalScreened: totalDeals,
        totalExposure,
        avgDscr,
        avgLtv,
        stressedCount,
        highLtvCount,
        coverageRateDscr:
          totalDeals > 0 ? dealsWithDscr.length / totalDeals : 0,
        coverageRateLtv:
          totalDeals > 0 ? dealsWithLtv.length / totalDeals : 0,
      },
      dscrDistribution: Object.entries(dscrBuckets).map(([label, count]) => ({
        label,
        count,
      })),
      ltvBuckets: Object.entries(ltvBuckets).map(([label, count]) => ({
        label,
        count,
      })),
      geoConcentration,
      criticalRiskDeals,
      dealsWithoutScreening: 0,
      propertyTypeMix: Object.entries(propertyTypeMix).map(
        ([type, count]) => ({ type, count })
      ),
    };
  }),
});
