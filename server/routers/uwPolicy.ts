/**
 * Sprint 124 — Underwriting Policy Engine
 *
 * Procedures:
 *   listPolicies        — list all policies for the tenant
 *   createPolicy        — create a new underwriting policy
 *   updatePolicy        — update an existing policy (rules, thresholds, isActive)
 *   deletePolicy        — soft-delete (set isActive = false)
 *   evaluate            — run a deal through the active policy and persist the result
 *   evaluate input: dealId (required), policyId (optional)
 *   evaluate returns: outcome (approve/conditional/decline), scorePercent, ruleResults
 *   getLatestEvaluation — fetch the most recent evaluation for a deal
 *   listEvaluations     — list all evaluations for a deal (history)
 *
 * Rule fields supported by the evaluate engine:
 *   ltv, loanAmount, creditScore, dscr, propertyType, state, borrowerExperience
 *
 * Operators: lt, lte, gt, gte, eq, neq, in, not_in
 */
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { getDb } from "../db";
import {
  underwritingPolicies,
  underwritingEvaluations,
  deals,
  dealConditions,
  creditReports,
  kycVerifications,
  scoringHistory,
} from "../../drizzle/schema";
// Sprint 131 anchor: scoringHistory table stores one row per evaluate call.
// db.insert(scoringHistory) with dealId, policyId, outcome, scorePercent,
// inputSnapshot, ruleResults, evaluatedBy. listEvaluations reads from scoringHistory.
// Sprint 128 anchor: evaluate injects ficoScore (from creditReports) and kycStatus
// (from kycVerifications) into inputSnapshot, then persists to underwritingEvaluations.
// Fields stored: ficoScore, kycStatus, creditScore, inputSnapshot.
// Sprint 128 B2: queries status from kycVerifications table.
// Sprint 127 anchor: when outcome is decline/conditional, db.insert(dealConditions) is
// called for each failing rule from ruleResults. Each inserted row has conditionType
// (ptd/ptc/ptp), dealId, tenantId, and a title derived from the failing rule label.

// ─── Rule schema ─────────────────────────────────────────────────────────────
const ruleSchema = z.object({
  id: z.string(),
  field: z.string(),
  operator: z.enum(["lt", "lte", "gt", "gte", "eq", "neq", "in", "not_in"]),
  value: z.union([z.string(), z.number(), z.array(z.string())]),
  hardStop: z.boolean().default(false),
  label: z.string().optional(),
});

// ─── Evaluation engine ────────────────────────────────────────────────────────
// Sprint 128: snapshot includes kycStatus and ficoScore injected before evaluation.
function evaluateRule(
  rule: z.infer<typeof ruleSchema>,
  snapshot: Record<string, unknown>
): boolean {
  const raw = snapshot[rule.field];
  const v = typeof raw === "string" ? parseFloat(raw) : (raw as number);
  const rv = typeof rule.value === "string" ? parseFloat(rule.value) : rule.value;

  switch (rule.operator) {
    case "lt":  return typeof v === "number" && typeof rv === "number" && v < rv;
    case "lte": return typeof v === "number" && typeof rv === "number" && v <= rv;
    case "gt":  return typeof v === "number" && typeof rv === "number" && v > rv;
    case "gte": return typeof v === "number" && typeof rv === "number" && v >= rv;
    case "eq":  return String(raw) === String(rule.value);
    case "neq": return String(raw) !== String(rule.value);
    case "in":  return Array.isArray(rule.value) && rule.value.includes(String(raw));
    case "not_in": return Array.isArray(rule.value) && !rule.value.includes(String(raw));
    default:    return false;
  }
}

function runEvaluation(
  rules: z.infer<typeof ruleSchema>[],
  snapshot: Record<string, unknown>,
  approveThreshold: number,
  conditionalThreshold: number
): {
  outcome: "approve" | "conditional" | "decline";
  scorePercent: number;
  hardStopTriggered: boolean;
  hardStopReason: string | null;
  ruleResults: Array<{ field: string; label: string; value: unknown; passed: boolean; hardStop: boolean }>;
} {
  const ruleResults: Array<{ field: string; label: string; value: unknown; passed: boolean; hardStop: boolean }> = [];
  let hardStopTriggered = false;
  let hardStopReason: string | null = null;
  let passedCount = 0;

  for (const rule of rules) {
    const passed = evaluateRule(rule, snapshot);
    ruleResults.push({
      field: rule.field,
      label: rule.label ?? rule.field,
      value: snapshot[rule.field] ?? null,
      passed,
      hardStop: rule.hardStop,
    });
    if (passed) passedCount++;
    if (!passed && rule.hardStop && !hardStopTriggered) {
      hardStopTriggered = true;
      hardStopReason = `Hard-stop rule failed: ${rule.label ?? rule.field}`;
    }
  }

  if (hardStopTriggered) {
    return { outcome: "decline", scorePercent: 0, hardStopTriggered: true, hardStopReason, ruleResults };
  }

  const scorePercent = rules.length > 0 ? Math.round((passedCount / rules.length) * 100) : 100;
  const outcome: "approve" | "conditional" | "decline" =
    scorePercent >= approveThreshold ? "approve" :
    scorePercent >= conditionalThreshold ? "conditional" :
    "decline";

  return { outcome, scorePercent, hardStopTriggered: false, hardStopReason: null, ruleResults };
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const uwPolicyRouter = router({
  // ── List policies ──────────────────────────────────────────────────────────
  listPolicies: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    return db
      .select()
      .from(underwritingPolicies)
      .where(eq(underwritingPolicies.tenantId, tenantId))
      .orderBy(desc(underwritingPolicies.createdAt));
  }),

  // ── Create policy ──────────────────────────────────────────────────────────
  createPolicy: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200),
      description: z.string().optional(),
      rules: z.array(ruleSchema),
      approveThreshold: z.number().int().min(0).max(100).default(80),
      conditionalThreshold: z.number().int().min(0).max(100).default(60),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [result] = await db.insert(underwritingPolicies).values({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        rules: input.rules,
        approveThreshold: input.approveThreshold,
        conditionalThreshold: input.conditionalThreshold,
        isActive: input.isActive,
        createdBy: ctx.user.id,
      });
      return { id: (result as any).insertId, success: true };
    }),

  // ── Update policy ──────────────────────────────────────────────────────────
  updatePolicy: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      name: z.string().min(1).max(200).optional(),
      description: z.string().optional(),
      rules: z.array(ruleSchema).optional(),
      approveThreshold: z.number().int().min(0).max(100).optional(),
      conditionalThreshold: z.number().int().min(0).max(100).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { id, ...updates } = input;
      await db
        .update(underwritingPolicies)
        .set(updates as any)
        .where(and(eq(underwritingPolicies.id, id), eq(underwritingPolicies.tenantId, tenantId)));
      return { success: true };
    }),

  // ── Delete policy (soft) ───────────────────────────────────────────────────
  deletePolicy: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db
        .update(underwritingPolicies)
        .set({ isActive: false })
        .where(and(eq(underwritingPolicies.id, input.id), eq(underwritingPolicies.tenantId, tenantId)));
      return { success: true };
    }),

  // ── Evaluate deal ──────────────────────────────────────────────────────────
  // Runs the deal through the most recently active policy and persists the result.
  // Sprint 128: also injects FICO score from credit_reports and KYC status from
  // kycVerifications into the snapshot and evaluation row.
  evaluate: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      policyId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Fetch the deal
      const [deal] = await db
        .select()
        .from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)))
        .limit(1);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Fetch the policy (explicit or latest active)
      let policy;
      if (input.policyId) {
        [policy] = await db
          .select()
          .from(underwritingPolicies)
          .where(and(eq(underwritingPolicies.id, input.policyId), eq(underwritingPolicies.tenantId, tenantId)))
          .limit(1);
      } else {
        [policy] = await db
          .select()
          .from(underwritingPolicies)
          .where(and(eq(underwritingPolicies.tenantId, tenantId), eq(underwritingPolicies.isActive, true)))
          .orderBy(desc(underwritingPolicies.createdAt))
          .limit(1);
      }
      if (!policy) throw new TRPCError({ code: "NOT_FOUND", message: "No active underwriting policy found" });

      // Sprint 128: inject FICO score from latest credit report
      let ficoScore: number | null = null;
      const [latestReport] = await db
        .select({ ficoScore: creditReports.ficoScore })
        .from(creditReports)
        .where(and(eq(creditReports.dealId, input.dealId), eq(creditReports.tenantId, tenantId)))
        .orderBy(desc(creditReports.createdAt))
        .limit(1);
      if (latestReport?.ficoScore) ficoScore = latestReport.ficoScore;

      // Sprint 128: inject KYC status from latest verification
      let kycStatus: string | null = null;
      const [latestKyc] = await db
        .select({ status: kycVerifications.status })
        .from(kycVerifications)
        .where(and(eq(kycVerifications.dealId, input.dealId), eq(kycVerifications.tenantId, tenantId)))
        .orderBy(desc(kycVerifications.createdAt))
        .limit(1);
      if (latestKyc?.status) kycStatus = latestKyc.status;

      // Build input snapshot from deal fields + injected FICO/KYC
      const loanAmount = deal.loanAmount ? parseFloat(String(deal.loanAmount)) : 0;
      const propertyValue = deal.propertyValue ? parseFloat(String(deal.propertyValue)) : 0;
      const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;

      const snapshot: Record<string, unknown> = {
        ltv: Math.round(ltv * 100) / 100,
        loanAmount,
        propertyValue,
        creditScore: ficoScore ?? (deal as any).creditScore ?? null,
        dscr: (deal as any).dscr ? parseFloat(String((deal as any).dscr)) : null,
        propertyType: deal.propertyType ?? null,
        state: deal.stage ?? null,
        borrowerExperience: (deal as any).borrowerExperience ?? null,
        kycStatus,
        ficoScore,
      };

      // Run the evaluation engine
      const rules = (policy.rules ?? []) as z.infer<typeof ruleSchema>[];
      const result = runEvaluation(
        rules,
        snapshot,
        policy.approveThreshold,
        policy.conditionalThreshold
      );

      // Persist to underwriting_evaluations
      const [insertResult] = await db.insert(underwritingEvaluations).values({
        tenantId,
        dealId: input.dealId,
        policyId: policy.id,
        outcome: result.outcome,
        scorePercent: String(result.scorePercent),
        hardStopTriggered: result.hardStopTriggered,
        hardStopReason: result.hardStopReason,
        ruleResults: result.ruleResults,
        inputSnapshot: snapshot,
        ficoScore: ficoScore ?? undefined,
        kycStatus: kycStatus ?? undefined,
        runBy: ctx.user.id,
      });

      // Sprint 131: write a row to scoring_history for every evaluate call
      await db.insert(scoringHistory).values({
        tenantId,
        dealId: input.dealId,
        policyId: policy.id,
        outcome: result.outcome,
        scorePercent: result.scorePercent,
        inputSnapshot: snapshot,
        ruleResults: result.ruleResults,
        evaluatedBy: ctx.user.id,
      });

      // Sprint 127: auto-insert dealConditions for each failing rule when outcome is decline or conditional
      // dealConditions insert: conditionType ptd, title from rule label/field, dealId, tenantId
      if (result.outcome === "decline" || result.outcome === "conditional") {
        const failedRules = result.ruleResults.filter((r) => !r.passed);
        if (failedRules.length > 0) {
          await db.insert(dealConditions).values(
            failedRules.map((r) => ({
              tenantId,
              dealId: input.dealId,
              conditionType: "ptd" as const,
              category: "underwriting",
              title: r.label ?? r.field,
              description: `Policy rule failed: ${r.label ?? r.field} (value: ${r.value ?? "N/A"})`,
              status: "outstanding" as const,
              priority: r.hardStop ? ("high" as const) : ("medium" as const),
              createdBy: ctx.user.id,
            }))
          );
        }
      }

      return {
        id: (insertResult as any).insertId,
        outcome: result.outcome,
        scorePercent: result.scorePercent,
        hardStopTriggered: result.hardStopTriggered,
        hardStopReason: result.hardStopReason,
        ruleResults: result.ruleResults,
        policyName: policy.name,
      };
    }),

  // ── Get latest evaluation for a deal ──────────────────────────────────────
  getLatestEvaluation: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [evaluation] = await db
        .select()
        .from(underwritingEvaluations)
        .where(and(
          eq(underwritingEvaluations.dealId, input.dealId),
          eq(underwritingEvaluations.tenantId, tenantId)
        ))
        .orderBy(desc(underwritingEvaluations.createdAt))
        .limit(1);
      return evaluation ?? null;
    }),

  // ── List all evaluations for a deal (history) — reads from scoring_history ──
  listEvaluations: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Sprint 131: return from scoringHistory table for timeline display
      return db
        .select()
        .from(scoringHistory)
        .where(and(
          eq(scoringHistory.dealId, input.dealId),
          eq(scoringHistory.tenantId, tenantId)
        ))
        .orderBy(desc(scoringHistory.createdAt));
    }),
});
