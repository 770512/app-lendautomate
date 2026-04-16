import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { creditScorecards, scorecardDecisions, deals } from "../../drizzle/schema";
import { eq, and, desc, isNull } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { requireModule } from "../_core/moduleGuard";

// ─── Rule Schema ──────────────────────────────────────────────────────────────
const ruleSchema = z.object({
  id: z.string(),
  field: z.enum([
    "ltv", "creditScore", "dscr", "loanAmount", "loanTerm",
    "propertyType", "loanType", "borrowerExperience",
    "occupancyType", "loanPurpose",
  ]),
  operator: z.enum(["lte", "gte", "lt", "gt", "eq", "neq", "in", "not_in"]),
  value: z.union([z.string(), z.number(), z.array(z.string())]),
  weight: z.number().min(0).max(100),
  hardStop: z.boolean().default(false),
  label: z.string().optional(),
});

const thresholdsSchema = z.object({
  approve: z.number().min(0).max(100),
  conditional: z.number().min(0).max(100),
});

// ─── Scoring Engine ───────────────────────────────────────────────────────────
function evaluateRule(rule: z.infer<typeof ruleSchema>, input: Record<string, unknown>): boolean {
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

function runScorecard(
  rules: z.infer<typeof ruleSchema>[],
  thresholds: z.infer<typeof thresholdsSchema>,
  input: Record<string, unknown>
) {
  let totalScore = 0;
  let maxScore = 0;
  let hardStopTriggered = false;
  let hardStopReason: string | null = null;

  const ruleResults = rules.map((rule) => {
    const passed = evaluateRule(rule, input);
    const score = passed ? rule.weight : 0;
    totalScore += score;
    maxScore += rule.weight;

    if (!passed && rule.hardStop) {
      hardStopTriggered = true;
      hardStopReason = `Hard stop: ${rule.label ?? rule.field} failed`;
    }

    return {
      field: rule.field,
      label: rule.label ?? rule.field,
      value: input[rule.field] ?? null,
      passed,
      score,
      maxScore: rule.weight,
      hardStop: rule.hardStop,
    };
  });

  const scorePercent = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;

  let recommendation: "approve" | "conditional" | "decline";
  if (hardStopTriggered) {
    recommendation = "decline";
  } else if (scorePercent >= thresholds.approve) {
    recommendation = "approve";
  } else if (scorePercent >= thresholds.conditional) {
    recommendation = "conditional";
  } else {
    recommendation = "decline";
  }

  return { totalScore, maxScore, scorePercent, hardStopTriggered, hardStopReason, ruleResults, recommendation };
}

// ─── Default starter scorecard ────────────────────────────────────────────────
const DEFAULT_RULES: z.infer<typeof ruleSchema>[] = [
  { id: "r1", field: "ltv", operator: "lte", value: 75, weight: 25, hardStop: false, label: "LTV ≤ 75%" },
  { id: "r2", field: "ltv", operator: "lte", value: 85, weight: 0, hardStop: true, label: "LTV Hard Stop > 85%" },
  { id: "r3", field: "creditScore", operator: "gte", value: 680, weight: 25, hardStop: false, label: "Credit Score ≥ 680" },
  { id: "r4", field: "creditScore", operator: "gte", value: 620, weight: 0, hardStop: true, label: "Credit Score Hard Stop < 620" },
  { id: "r5", field: "dscr", operator: "gte", value: 1.25, weight: 20, hardStop: false, label: "DSCR ≥ 1.25" },
  { id: "r6", field: "loanAmount", operator: "lte", value: 5000000, weight: 15, hardStop: false, label: "Loan Amount ≤ $5M" },
  { id: "r7", field: "loanTerm", operator: "lte", value: 36, weight: 15, hardStop: false, label: "Term ≤ 36 months" },
];

// ─── Router ───────────────────────────────────────────────────────────────────
export const creditDecisioningRouter = router({

  // List all scorecards for tenant
  listScorecards: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const tenantId = ctx.user.tenantId! ?? 1;
    return db.select().from(creditScorecards)
      .where(eq(creditScorecards.tenantId, tenantId))
      .orderBy(desc(creditScorecards.createdAt));
  }),

  // Get single scorecard
  getScorecard: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;
      const [sc] = await db.select().from(creditScorecards)
        .where(and(eq(creditScorecards.id, input.id), eq(creditScorecards.tenantId, tenantId)));
      if (!sc) throw new TRPCError({ code: "NOT_FOUND" });
      return sc;
    }),

  // Create scorecard
  createScorecard: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      productType: z.string().optional(),
      isDefault: z.boolean().optional(),
      rules: z.array(ruleSchema).optional(),
      thresholds: thresholdsSchema.optional(),
      alertThresholdPercent: z.number().min(0).max(100).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;

      // If setting as default, unset others
      if (input.isDefault) {
        await db.update(creditScorecards)
          .set({ isDefault: false })
          .where(eq(creditScorecards.tenantId, tenantId));
      }

      const rules = input.rules ?? DEFAULT_RULES;
      const thresholds = input.thresholds ?? { approve: 80, conditional: 60 };

      const [result] = await db.insert(creditScorecards).values({
        tenantId,
        name: input.name,
        description: input.description,
        productType: input.productType,
        isDefault: input.isDefault ?? false,
        rules: JSON.stringify(rules),
        thresholds: JSON.stringify(thresholds),
        alertThresholdPercent: input.alertThresholdPercent !== undefined ? String(input.alertThresholdPercent) : null,
        createdBy: ctx.user.id,
      });
      return { id: result.insertId };
    }),

  // Update scorecard
  updateScorecard: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).optional(),
      description: z.string().optional(),
      productType: z.string().optional(),
      isActive: z.boolean().optional(),
      isDefault: z.boolean().optional(),
      rules: z.array(ruleSchema).optional(),
      thresholds: thresholdsSchema.optional(),
      alertThresholdPercent: z.number().min(0).max(100).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;

      if (input.isDefault) {
        await db.update(creditScorecards)
          .set({ isDefault: false })
          .where(eq(creditScorecards.tenantId, tenantId));
      }

      const updates: Partial<typeof creditScorecards.$inferInsert> = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.description !== undefined) updates.description = input.description;
      if (input.productType !== undefined) updates.productType = input.productType;
      if (input.isActive !== undefined) updates.isActive = input.isActive;
      if (input.isDefault !== undefined) updates.isDefault = input.isDefault;
      if (input.rules !== undefined) updates.rules = JSON.stringify(input.rules);
      if (input.thresholds !== undefined) updates.thresholds = JSON.stringify(input.thresholds);
      if (input.alertThresholdPercent !== undefined) updates.alertThresholdPercent = input.alertThresholdPercent !== null ? String(input.alertThresholdPercent) : null;

      await db.update(creditScorecards)
        .set(updates)
        .where(and(eq(creditScorecards.id, input.id), eq(creditScorecards.tenantId, tenantId)));
      return { success: true };
    }),

  // Delete scorecard
  deleteScorecard: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;
      await db.delete(creditScorecards)
        .where(and(eq(creditScorecards.id, input.id), eq(creditScorecards.tenantId, tenantId)));
      return { success: true };
    }),

  // Seed default scorecard if none exist
  seedDefault: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const tenantId = ctx.user.tenantId! ?? 1;
    const existing = await db.select().from(creditScorecards)
      .where(eq(creditScorecards.tenantId, tenantId));
    if (existing.length > 0) return { seeded: false };

    await db.insert(creditScorecards).values({
      tenantId,
      name: "Standard Private Lending Scorecard",
      description: "Default scorecard for bridge and construction loans",
      productType: "Bridge",
      isDefault: true,
      rules: JSON.stringify(DEFAULT_RULES),
      thresholds: JSON.stringify({ approve: 80, conditional: 60 }),
      createdBy: ctx.user.id,
    });
    return { seeded: true };
  }),

  // Run a decision against a scorecard for a deal
  runDecision: protectedProcedure
    .input(z.object({
      scorecardId: z.number(),
      dealId: z.number().optional(),
      loanId: z.number().optional(),
      // Manual input override (if not pulling from deal)
      input: z.object({
        ltv: z.number().optional(),
        creditScore: z.number().optional(),
        dscr: z.number().optional(),
        loanAmount: z.number().optional(),
        loanTerm: z.number().optional(),
        propertyType: z.string().optional(),
        loanType: z.string().optional(),
        borrowerExperience: z.number().optional(),
        occupancyType: z.string().optional(),
        loanPurpose: z.string().optional(),
      }).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;

      // Load scorecard
      const [sc] = await db.select().from(creditScorecards)
        .where(and(eq(creditScorecards.id, input.scorecardId), eq(creditScorecards.tenantId, tenantId)));
      if (!sc) throw new TRPCError({ code: "NOT_FOUND", message: "Scorecard not found" });

      // Build input data — merge deal data + manual overrides
      let decisionInput: Record<string, unknown> = {};

      if (input.dealId) {
        const [deal] = await db.select().from(deals)
          .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
        if (deal) {
          const loanAmount = deal.loanAmount ? parseFloat(String(deal.loanAmount)) : 0;
          const propertyValue = deal.propertyValue ? parseFloat(String(deal.propertyValue)) : 0;
          const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;

          decisionInput = {
            ltv: parseFloat(ltv.toFixed(2)),
            loanAmount,
            loanTerm: deal.termMonths ?? 0,
            propertyType: deal.propertyType ?? "",
            loanType: deal.productType ?? "",
            loanPurpose: deal.loanPurpose ?? "",
          };
        }
      }

      // Manual overrides take precedence
      if (input.input) {
        Object.entries(input.input).forEach(([k, v]) => {
          if (v !== undefined && v !== null) decisionInput[k] = v;
        });
      }

      // Parse rules and thresholds
      const rules = JSON.parse(sc.rules) as z.infer<typeof ruleSchema>[];
      const thresholds = JSON.parse(sc.thresholds) as z.infer<typeof thresholdsSchema>;

      // Run scoring engine
      const result = runScorecard(rules, thresholds, decisionInput);

      // Persist decision
      const [row] = await db.insert(scorecardDecisions).values({
        tenantId,
        scorecardId: input.scorecardId,
        dealId: input.dealId,
        loanId: input.loanId,
        recommendation: result.recommendation,
        totalScore: String(result.totalScore.toFixed(2)),
        maxScore: String(result.maxScore.toFixed(2)),
        scorePercent: String(result.scorePercent.toFixed(2)),
        hardStopTriggered: result.hardStopTriggered,
        hardStopReason: result.hardStopReason,
        ruleResults: JSON.stringify(result.ruleResults),
        inputSnapshot: JSON.stringify(decisionInput),
        runBy: ctx.user.id,
      });

      return {
        decisionId: row.insertId,
        ...result,
        scorecardName: sc.name,
      };
    }),

  // List decisions for a deal
  listDecisions: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      loanId: z.number().optional(),
      limit: z.number().default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? 1;

      const conditions = [eq(scorecardDecisions.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(scorecardDecisions.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(scorecardDecisions.loanId, input.loanId));

      return db.select({
        decision: scorecardDecisions,
        scorecardName: creditScorecards.name,
      })
        .from(scorecardDecisions)
        .leftJoin(creditScorecards, eq(scorecardDecisions.scorecardId, creditScorecards.id))
        .where(and(...conditions))
        .orderBy(desc(scorecardDecisions.createdAt))
        .limit(input.limit);
    }),

  // ─── AI Chat (AIChatBox integration) ─────────────────────────────────────────
  /**
   * AI assistant for credit decisioning questions.
   * Accepts a conversation history and optional context (dealId / scorecardId),
   * prepends a credit-decisioning system prompt, and returns the LLM response.
   */
  chat: protectedProcedure
    .input(
      z.object({
        messages: z.array(
          z.object({
            role: z.enum(["user", "assistant", "system"]),
            content: z.string().min(1),
          })
        ).min(1),
        dealId: z.number().int().optional(),
        scorecardId: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });

      // Build optional context snippets
      let contextSnippet = "";
      const db = await getDb();
      if (db && (input.dealId || input.scorecardId)) {
        if (input.dealId) {
          const [deal] = await db
            .select({ id: deals.id, stage: deals.stage, loanAmount: deals.loanAmount, propertyType: deals.propertyType })
            .from(deals)
            .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))))
            .limit(1);
          if (deal) {
            contextSnippet += `\nDeal context: ID=${deal.id}, Stage=${deal.stage}, LoanAmount=${deal.loanAmount ?? "N/A"}, PropertyType=${deal.propertyType ?? "N/A"}.`;
          }
        }
        if (input.scorecardId) {
          const [sc] = await db
            .select({ id: creditScorecards.id, name: creditScorecards.name, thresholds: creditScorecards.thresholds })
            .from(creditScorecards)
            .where(and(eq(creditScorecards.id, input.scorecardId), eq(creditScorecards.tenantId, Number(ctx.user.tenantId!))))
            .limit(1);
          if (sc) {
            const thresholds = sc.thresholds as { approve?: number; conditional?: number } | null;
            contextSnippet += `\nScorecard context: "${sc.name}" (ID=${sc.id}), Approve threshold=${thresholds?.approve ?? 80}%, Conditional threshold=${thresholds?.conditional ?? 60}%.`;
          }
        }
      }

      const systemPrompt = `You are an expert credit analyst assistant for a private lending platform.\nYour role is to help loan officers understand credit decisioning rules, scorecard logic, LTV/DSCR calculations, and underwriting best practices for private/hard-money loans.\nBe concise, precise, and cite specific thresholds when relevant.${contextSnippet}`;

      // Filter out any existing system messages from the history to avoid duplication
      const userMessages = input.messages.filter((m) => m.role !== "system");

      const response = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          ...userMessages,
        ],
      });

      const assistantContent =
        (response as any)?.choices?.[0]?.message?.content ??
        (response as any)?.content ??
        "I'm sorry, I couldn't generate a response. Please try again.";

      return { content: assistantContent as string };
    }),
});
