/**
 * Feature 4: Investor Replacement Mid-Deal — tRPC Router
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, desc } from "drizzle-orm";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  investorReplacements,
  investorReplacementAudit,
  syndicationParticipants,
  investorSubscriptions,
  investors,
} from "../../drizzle/schema";
import {
  validateInvestorReplacement,
  getNextReplacementStatuses,
  isTerminalStatus,
  calculateTransferPct,
  canApproveReplacement,
  formatReplacementAuditEntry,
  type ReplacementStatus,
} from "../services/investorReplacementService";

export const investorReplacementsRouter = router({
  // ── List all replacements for this tenant ──────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["pending_approval","approved","docs_sent","docs_signed","completed","rejected","cancelled"]).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const rows = await db
        .select()
        .from(investorReplacements)
        .where(
          and(
            eq(investorReplacements.tenantId, tenantId),
            ...(input?.status ? [eq(investorReplacements.status, input.status)] : [])
          )
        )
        .orderBy(desc(investorReplacements.createdAt));

      return rows;
    }),

  // ── Get single replacement with audit trail ────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [replacement] = await db
        .select()
        .from(investorReplacements)
        .where(and(eq(investorReplacements.id, input.id), eq(investorReplacements.tenantId, tenantId)));

      if (!replacement) throw new TRPCError({ code: "NOT_FOUND" });

      const audit = await db
        .select()
        .from(investorReplacementAudit)
        .where(eq(investorReplacementAudit.replacementId, input.id))
        .orderBy(desc(investorReplacementAudit.createdAt));

      return { ...replacement, audit };
    }),

  // ── Create a new replacement request ──────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      sourceType: z.enum(["syndication_participant", "fund_subscription"]),
      syndicationParticipantId: z.number().int().positive().optional(),
      investorSubscriptionId: z.number().int().positive().optional(),
      exitingInvestorId: z.number().int().positive().optional(),
      exitingInvestorName: z.string().min(1),
      incomingInvestorId: z.number().int().positive().optional(),
      incomingInvestorName: z.string().min(1),
      transferAmount: z.number().positive(),
      totalPositionAmount: z.number().positive(),
      effectiveDate: z.string(), // ISO date string
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Validate business rules
      const validation = validateInvestorReplacement({
        exitingInvestorId: input.exitingInvestorId ?? 0,
        incomingInvestorId: input.incomingInvestorId ?? 0,
        transferAmount: input.transferAmount,
        totalPositionAmount: input.totalPositionAmount,
        effectiveDate: new Date(input.effectiveDate),
      });
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.reason });
      }

      const transferPct = calculateTransferPct(input.transferAmount, input.totalPositionAmount);

      const [result] = await db.insert(investorReplacements).values({
        tenantId,
        sourceType: input.sourceType,
        syndicationParticipantId: input.syndicationParticipantId ?? null,
        investorSubscriptionId: input.investorSubscriptionId ?? null,
        exitingInvestorId: input.exitingInvestorId ?? null,
        exitingInvestorName: input.exitingInvestorName,
        incomingInvestorId: input.incomingInvestorId ?? null,
        incomingInvestorName: input.incomingInvestorName,
        transferAmount: String(input.transferAmount),
        transferPct: String(transferPct.toFixed(4)),
        effectiveDate: input.effectiveDate,
        status: "pending_approval",
        requestedBy: ctx.user.id,
        notes: input.notes ?? null,
      });

      // Audit entry
      await db.insert(investorReplacementAudit).values({
        tenantId,
        replacementId: (result as any).insertId,
        fromStatus: null,
        toStatus: "pending_approval",
        performedBy: ctx.user.id,
        notes: "Replacement request created",
      });

      return { id: (result as any).insertId };
    }),

  // ── Advance status ─────────────────────────────────────────────────────────
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      newStatus: z.enum(["approved","docs_sent","docs_signed","completed","rejected","cancelled"]),
      notes: z.string().optional(),
      rejectionReason: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [existing] = await db
        .select()
        .from(investorReplacements)
        .where(and(eq(investorReplacements.id, input.id), eq(investorReplacements.tenantId, tenantId)));

      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      const currentStatus = existing.status as ReplacementStatus;
      if (isTerminalStatus(currentStatus)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot transition from terminal status: ${currentStatus}` });
      }

      const allowed = getNextReplacementStatuses(currentStatus);
      if (!allowed.includes(input.newStatus as ReplacementStatus)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from ${currentStatus} to ${input.newStatus}. Allowed: ${allowed.join(", ")}`,
        });
      }

      // Approval check
      if (input.newStatus === "approved") {
        const userRole = ctx.user.role as "user" | "admin" | "super_admin";
        if (!canApproveReplacement({ userRole, status: currentStatus })) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can approve investor replacements." });
        }
      }

      const updateData: Record<string, unknown> = {
        status: input.newStatus,
        updatedAt: new Date(),
      };
      if (input.newStatus === "approved") {
        updateData.approvedBy = ctx.user.id;
        updateData.approvedAt = new Date();
      }
      if (input.newStatus === "rejected" && input.rejectionReason) {
        updateData.rejectionReason = input.rejectionReason;
      }

      await db.update(investorReplacements).set(updateData).where(eq(investorReplacements.id, input.id));

      // Audit entry
      const auditEntry = formatReplacementAuditEntry({
        fromStatus: currentStatus,
        toStatus: input.newStatus,
        notes: input.notes ?? input.rejectionReason,
      });
      await db.insert(investorReplacementAudit).values({
        tenantId,
        replacementId: input.id,
        fromStatus: auditEntry.fromStatus ?? null,
        toStatus: auditEntry.toStatus,
        performedBy: ctx.user.id,
        notes: auditEntry.notes ?? null,
      });

      // If completed: update the underlying participant/subscription
      if (input.newStatus === "completed") {
        await _applyReplacementToSource(db, existing, tenantId);
      }

      return { success: true };
    }),

  // ── Get available next statuses for a replacement ──────────────────────────
  nextStatuses: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [existing] = await db
        .select({ status: investorReplacements.status })
        .from(investorReplacements)
        .where(and(eq(investorReplacements.id, input.id), eq(investorReplacements.tenantId, tenantId)));

      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      return getNextReplacementStatuses(existing.status as ReplacementStatus);
    }),
});

// ─── Internal: Apply completed replacement to source record ──────────────────

async function _applyReplacementToSource(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  replacement: typeof investorReplacements.$inferSelect,
  _tenantId: number
) {
  if (replacement.sourceType === "syndication_participant" && replacement.syndicationParticipantId) {
    // Update the syndication participant to point to the incoming investor
    await db
      .update(syndicationParticipants)
      .set({
        lenderName: replacement.incomingInvestorName,
        userId: replacement.incomingInvestorId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(syndicationParticipants.id, replacement.syndicationParticipantId));
  }
  // fund_subscription case: update investorSubscriptions
  if (replacement.sourceType === "fund_subscription" && replacement.investorSubscriptionId) {
    await db
      .update(investorSubscriptions)
      .set({
        investorId: replacement.incomingInvestorId ?? 0,
        updatedAt: new Date(),
      })
      .where(eq(investorSubscriptions.id, replacement.investorSubscriptionId));
  }
}
