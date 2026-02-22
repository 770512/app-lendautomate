import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  dealSyndications,
  syndicationParticipants,
  syndicationActivity,
} from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function logActivity(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  data: {
    syndicationId: number;
    tenantId: number;
    participantId?: number;
    userId?: number;
    activityType: typeof syndicationActivity.$inferInsert["activityType"];
    description: string;
    metadata?: Record<string, unknown>;
  }
) {
  await db.insert(syndicationActivity).values({
    syndicationId: data.syndicationId,
    tenantId: data.tenantId,
    participantId: data.participantId ?? null,
    userId: data.userId ?? null,
    activityType: data.activityType,
    description: data.description,
    metadata: data.metadata ?? null,
  });
}

function fmtUsd(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const syndicationRouter = router({

  // ── 1. Create a syndication room for a deal ─────────────────────────────────
  createRoom: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      roomName: z.string().min(3).max(300),
      description: z.string().max(1000).optional(),
      totalLoanAmount: z.number().int().positive(), // cents
      leadLenderAmount: z.number().int().positive(), // cents
      targetSyndicatedAmount: z.number().int().positive(), // cents
      closingDeadline: z.string().optional(), // ISO date string
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Check no existing open room for this deal
      const existing = await db
        .select({ id: dealSyndications.id })
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.dealId, input.dealId),
          eq(dealSyndications.tenantId, tenantId),
          inArray(dealSyndications.status, ["open", "soft_closed"])
        ))
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({ code: "CONFLICT", message: "An active syndication room already exists for this deal." });
      }

      const [result] = await db.insert(dealSyndications).values({
        tenantId: tenantId,
        dealId: input.dealId,
        roomName: input.roomName,
        description: input.description ?? null,
        status: "open",
        totalLoanAmount: input.totalLoanAmount,
        leadLenderAmount: input.leadLenderAmount,
        syndicatedAmount: 0,
        targetSyndicatedAmount: input.targetSyndicatedAmount,
        closingDeadline: input.closingDeadline ? new Date(input.closingDeadline) : null,
        createdBy: ctx.user.id,
      });

      const syndicationId = (result as any).insertId;

      await logActivity(db, {
        syndicationId,
        tenantId: tenantId,
        userId: ctx.user.id,
        activityType: "room_created",
        description: `Syndication room "${input.roomName}" created. Target: ${fmtUsd(input.targetSyndicatedAmount)} of ${fmtUsd(input.totalLoanAmount)} total loan.`,
        metadata: { totalLoanAmount: input.totalLoanAmount, targetSyndicatedAmount: input.targetSyndicatedAmount },
      });

      return { success: true, syndicationId };
    }),

  // ── 2. Get full syndication room for a deal ─────────────────────────────────
  getRoom: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const rooms = await db
        .select()
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.dealId, input.dealId),
          eq(dealSyndications.tenantId, tenantId),
        ))
        .orderBy(desc(dealSyndications.createdAt))
        .limit(1);

      if (rooms.length === 0) return null;
      const room = rooms[0];

      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.syndicationId, room.id),
          eq(syndicationParticipants.tenantId, tenantId),
        ))
        .orderBy(desc(syndicationParticipants.createdAt));

      const activity = await db
        .select()
        .from(syndicationActivity)
        .where(and(
          eq(syndicationActivity.syndicationId, room.id),
          eq(syndicationActivity.tenantId, tenantId),
        ))
        .orderBy(desc(syndicationActivity.createdAt))
        .limit(50);

      // Compute live syndicatedAmount from committed/funded participants
      const syndicatedAmount = participants
        .filter((p) => ["committed", "funded"].includes(p.status))
        .reduce((sum: number, p) => sum + p.commitmentAmount, 0);

      const fundedAmount = participants
        .filter((p) => p.status === "funded")
        .reduce((sum: number, p) => sum + p.fundedAmount, 0);

      return {
        ...room,
        syndicatedAmount,
        fundedAmount,
        participants,
        activity,
        stats: {
          totalParticipants: participants.length,
          invited: participants.filter(p => p.status === "invited").length,
          reviewing: participants.filter(p => p.status === "reviewing").length,
          committed: participants.filter(p => p.status === "committed").length,
          funded: participants.filter(p => p.status === "funded").length,
          declined: participants.filter(p => p.status === "declined").length,
          withdrawn: participants.filter(p => p.status === "withdrawn").length,
          fillPct: room.targetSyndicatedAmount > 0
            ? Math.min(100, Math.round((syndicatedAmount / room.targetSyndicatedAmount) * 100))
            : 0,
        },
      };
    }),

  // ── 3. Invite a co-lender ───────────────────────────────────────────────────
  inviteParticipant: protectedProcedure
    .input(z.object({
      syndicationId: z.number().int().positive(),
      lenderName: z.string().min(2).max(300),
      lenderEmail: z.string().email().optional().or(z.literal("")),
      lenderPhone: z.string().max(50).optional(),
      lenderType: z.enum(["individual", "fund", "bank", "family_office", "other"]).default("individual"),
      participationPct: z.number().int().min(1).max(10000), // basis points
      commitmentAmount: z.number().int().positive(), // cents
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Verify room belongs to this tenant
      const rooms = await db
        .select()
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.id, input.syndicationId),
          eq(dealSyndications.tenantId, tenantId),
        ))
        .limit(1);

      if (rooms.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Syndication room not found." });
      if (rooms[0].status === "closed" || rooms[0].status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot invite to a closed or cancelled room." });
      }

      const [result] = await db.insert(syndicationParticipants).values({
        syndicationId: input.syndicationId,
        tenantId: tenantId,
        lenderName: input.lenderName,
        lenderEmail: input.lenderEmail || null,
        lenderPhone: input.lenderPhone || null,
        lenderType: input.lenderType,
        participationPct: input.participationPct,
        commitmentAmount: input.commitmentAmount,
        fundedAmount: 0,
        status: "invited",
        notes: input.notes || null,
        createdBy: ctx.user.id,
      });

      const participantId = (result as any).insertId;

      await logActivity(db, {
        syndicationId: input.syndicationId,
        tenantId: tenantId,
        participantId,
        userId: ctx.user.id,
        activityType: "participant_invited",
        description: `${input.lenderName} invited to participate — ${(input.participationPct / 100).toFixed(2)}% (${fmtUsd(input.commitmentAmount)}).`,
        metadata: { lenderName: input.lenderName, participationPct: input.participationPct, commitmentAmount: input.commitmentAmount },
      });

      return { success: true, participantId };
    }),

  // ── 4. Update participant status ────────────────────────────────────────────
  updateParticipant: protectedProcedure
    .input(z.object({
      participantId: z.number().int().positive(),
      status: z.enum(["invited", "reviewing", "committed", "funded", "declined", "withdrawn"]),
      fundedAmount: z.number().int().min(0).optional(), // cents — required when status=funded
      declineReason: z.string().max(500).optional(),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.id, input.participantId),
          eq(syndicationParticipants.tenantId, tenantId),
        ))
        .limit(1);

      if (participants.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Participant not found." });
      const participant = participants[0];
      const oldStatus = participant.status;

      const updateData: Partial<typeof syndicationParticipants.$inferInsert> = {
        status: input.status,
      };

      if (input.status === "committed") updateData.committedAt = new Date();
      if (input.status === "funded") {
        updateData.fundedAt = new Date();
        updateData.fundedAmount = input.fundedAmount ?? participant.commitmentAmount;
      }
      if (input.status === "declined") {
        updateData.declinedAt = new Date();
        updateData.declineReason = input.declineReason ?? null;
      }
      if (input.notes !== undefined) updateData.notes = input.notes;

      await db
        .update(syndicationParticipants)
        .set(updateData)
        .where(eq(syndicationParticipants.id, input.participantId));

      // Map status to activity type
      const activityTypeMap: Record<string, typeof syndicationActivity.$inferInsert["activityType"]> = {
        committed: "participant_committed",
        funded: "participant_funded",
        declined: "participant_declined",
        withdrawn: "participant_withdrawn",
      };
      const activityType = activityTypeMap[input.status] ?? "status_updated";

      const statusLabels: Record<string, string> = {
        invited: "Invited", reviewing: "Reviewing", committed: "Committed",
        funded: "Funded", declined: "Declined", withdrawn: "Withdrawn",
      };

      await logActivity(db, {
        syndicationId: participant.syndicationId,
        tenantId: tenantId,
        participantId: input.participantId,
        userId: ctx.user.id,
        activityType,
        description: `${participant.lenderName} status changed from ${statusLabels[oldStatus] ?? oldStatus} to ${statusLabels[input.status] ?? input.status}.${input.status === "funded" ? ` Funded: ${fmtUsd(updateData.fundedAmount ?? 0)}.` : ""}`,
        metadata: { oldStatus, newStatus: input.status, fundedAmount: updateData.fundedAmount },
      });

      return { success: true };
    }),

  // ── 5. Remove a participant ─────────────────────────────────────────────────
  removeParticipant: protectedProcedure
    .input(z.object({ participantId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.id, input.participantId),
          eq(syndicationParticipants.tenantId, tenantId),
        ))
        .limit(1);

      if (participants.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Participant not found." });
      const participant = participants[0];

      await db
        .delete(syndicationParticipants)
        .where(eq(syndicationParticipants.id, input.participantId));

      await logActivity(db, {
        syndicationId: participant.syndicationId,
        tenantId: tenantId,
        userId: ctx.user.id,
        activityType: "participant_removed",
        description: `${participant.lenderName} removed from the syndication room.`,
        metadata: { lenderName: participant.lenderName },
      });

      return { success: true };
    }),

  // ── 6. Post a note to the activity feed ────────────────────────────────────
  postNote: protectedProcedure
    .input(z.object({
      syndicationId: z.number().int().positive(),
      note: z.string().min(1).max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      await logActivity(db, {
        syndicationId: input.syndicationId,
        tenantId: tenantId,
        userId: ctx.user.id,
        activityType: "note_posted",
        description: input.note,
      });

      return { success: true };
    }),

  // ── 7. Update room status (soft close / close / cancel) ────────────────────
  updateRoomStatus: protectedProcedure
    .input(z.object({
      syndicationId: z.number().int().positive(),
      status: z.enum(["open", "soft_closed", "closed", "cancelled"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const rooms = await db
        .select()
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.id, input.syndicationId),
          eq(dealSyndications.tenantId, tenantId),
        ))
        .limit(1);

      if (rooms.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Syndication room not found." });

      const updateData: Partial<typeof dealSyndications.$inferInsert> = { status: input.status };
      if (input.status === "closed" || input.status === "cancelled") {
        updateData.closedAt = new Date();
      }

      await db
        .update(dealSyndications)
        .set(updateData)
        .where(eq(dealSyndications.id, input.syndicationId));

      const activityTypeMap: Record<string, typeof syndicationActivity.$inferInsert["activityType"]> = {
        closed: "room_closed",
        cancelled: "room_cancelled",
        open: "status_updated",
        soft_closed: "status_updated",
      };

      const statusLabels: Record<string, string> = {
        open: "Open", soft_closed: "Soft Closed", closed: "Closed", cancelled: "Cancelled",
      };

      await logActivity(db, {
        syndicationId: input.syndicationId,
        tenantId: tenantId,
        userId: ctx.user.id,
        activityType: activityTypeMap[input.status],
        description: `Syndication room status updated to ${statusLabels[input.status]}.`,
        metadata: { newStatus: input.status },
      });

      return { success: true };
    }),

  // ── 8. Get syndication stats for a deal (summary card) ─────────────────────
  getSyndicationStats: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const rooms = await db
        .select()
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.dealId, input.dealId),
          eq(dealSyndications.tenantId, tenantId),
        ))
        .orderBy(desc(dealSyndications.createdAt))
        .limit(1);

      if (rooms.length === 0) return null;
      const room = rooms[0];

      const participants = await db
        .select({
          status: syndicationParticipants.status,
          commitmentAmount: syndicationParticipants.commitmentAmount,
        })
        .from(syndicationParticipants)
        .where(eq(syndicationParticipants.syndicationId, room.id));

      const syndicatedAmount = participants
        .filter((p) => ["committed", "funded"].includes(p.status))
        .reduce((sum: number, p) => sum + p.commitmentAmount, 0);

      return {
        syndicationId: room.id,
        status: room.status,
        totalParticipants: participants.length,
        syndicatedAmount,
        targetSyndicatedAmount: room.targetSyndicatedAmount,
        fillPct: room.targetSyndicatedAmount > 0
          ? Math.min(100, Math.round((syndicatedAmount / room.targetSyndicatedAmount) * 100))
          : 0,
      };
    }),
});
