import { z } from "zod/v4";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  dealSyndications,
  syndicationParticipants,
  syndicationActivity,
  syndicationDocuments,
  syndicationMessages,
  deals,
  tenants,
} from "../../drizzle/schema";
import { eq, and, desc, asc, inArray, sql } from "drizzle-orm";
import { storagePut } from "../storage";
import { sendEmail } from "../_core/email";
import { notifyOwner } from "../_core/notification";
import { broadcastWebSocketMessage, WebSocketEventType } from "../_core/websocket";
import { requireModule } from "../_core/moduleGuard";

function centsToDisplay(cents: number | null | undefined): string {
  if (cents == null) return "N/A";
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function bpToDisplay(bp: number | null | undefined): string {
  if (bp == null) return "N/A";
  return `${(bp / 100).toFixed(2)}%`;
}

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

/**
 * Fetch all participants with email addresses for a syndication room.
 * Used to send bulk notifications to all co-lenders.
 */
async function getParticipantEmails(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  syndicationId: number,
  tenantId: number
): Promise<Array<{ lenderName: string; lenderEmail: string }>> {
  const participants = await db
    .select({
      lenderName: syndicationParticipants.lenderName,
      lenderEmail: syndicationParticipants.lenderEmail,
    })
    .from(syndicationParticipants)
    .where(and(
      eq(syndicationParticipants.syndicationId, syndicationId),
      eq(syndicationParticipants.tenantId, tenantId),
    ));

  return participants.filter(
    (p): p is { lenderName: string; lenderEmail: string } =>
      typeof p.lenderEmail === "string" && p.lenderEmail.length > 0
  );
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
      await requireModule(ctx, 'syndication');
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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
    .input(z.object({
      roomId: z.number().int().positive().optional(),
      dealId: z.number().int().positive().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      if (!input.roomId && !input.dealId) throw new TRPCError({ code: "BAD_REQUEST", message: "roomId or dealId required" });

      let rooms;
      if (input.roomId) {
        rooms = await db
          .select()
          .from(dealSyndications)
          .where(and(
            eq(dealSyndications.id, input.roomId),
            eq(dealSyndications.tenantId, tenantId),
          ))
          .limit(1);
      } else {
        rooms = await db
          .select()
          .from(dealSyndications)
          .where(and(
            eq(dealSyndications.dealId, input.dealId!),
            eq(dealSyndications.tenantId, tenantId),
          ))
          .orderBy(desc(dealSyndications.createdAt))
          .limit(1);
      }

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

      // Fetch documents for this room
      const documents = await db
        .select({
          id: syndicationDocuments.id,
          fileName: syndicationDocuments.fileName,
          fileUrl: syndicationDocuments.fileUrl,
          uploadedBy: syndicationDocuments.uploadedByUserId,
          fileSize: syndicationDocuments.fileSize,
          createdAt: syndicationDocuments.createdAt,
        })
        .from(syndicationDocuments)
        .where(and(
          eq(syndicationDocuments.syndicationId, room.id),
          eq(syndicationDocuments.tenantId, tenantId),
        ))
        .orderBy(desc(syndicationDocuments.createdAt));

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
        documents,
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
      syndicationId: z.number().int().positive().optional(),
      roomId: z.number().int().positive().optional(), // alias for syndicationId
      lenderName: z.string().min(2).max(300).optional(),
      lenderEmail: z.string().email().optional().or(z.literal("")),
      lenderPhone: z.string().max(50).optional(),
      lenderType: z.enum(["individual", "fund", "bank", "family_office", "other"]).default("individual"),
      participationPct: z.number().min(0).max(10000).optional(), // basis points or percentage
      commitmentAmount: z.number().min(0).optional(), // cents or dollars
      notes: z.string().max(1000).optional(),
      // Frontend field aliases
      participantName: z.string().min(1).max(300).optional(),
      participantEmail: z.string().email().optional().or(z.literal("")),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Resolve aliases
      const resolvedSyndicationId = input.syndicationId ?? input.roomId;
      if (!resolvedSyndicationId) throw new TRPCError({ code: "BAD_REQUEST", message: "syndicationId or roomId required" });
      const resolvedLenderName = input.lenderName ?? input.participantName;
      if (!resolvedLenderName || resolvedLenderName.length < 2) throw new TRPCError({ code: "BAD_REQUEST", message: "lenderName is required (min 2 chars)" });
      const resolvedLenderEmail = input.lenderEmail || input.participantEmail || null;
      // participationPct: if > 100 treat as basis points, else as percentage → convert to basis points
      const rawPct = input.participationPct ?? 0;
      const participationPctBp = rawPct > 100 ? Math.round(rawPct) : Math.round(rawPct * 100);
      // commitmentAmount: if > 10000 treat as cents, else as dollars → convert to cents
      const rawAmt = input.commitmentAmount ?? 0;
      const commitmentAmountCents = rawAmt > 10000 ? Math.round(rawAmt) : Math.round(rawAmt * 100);

      // Verify room belongs to this tenant
      const rooms = await db
        .select()
        .from(dealSyndications)
        .where(and(
          eq(dealSyndications.id, resolvedSyndicationId),
          eq(dealSyndications.tenantId, tenantId),
        ))
        .limit(1);

      if (rooms.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Syndication room not found." });
      if (rooms[0].status === "closed" || rooms[0].status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot invite to a closed or cancelled room." });
      }

      const room = rooms[0];

      // Fetch existing participants before inserting the new one (for notification)
      const existingParticipants = await getParticipantEmails(db, resolvedSyndicationId, tenantId);

      const [result] = await db.insert(syndicationParticipants).values({
        syndicationId: resolvedSyndicationId,
        tenantId: tenantId,
        lenderName: resolvedLenderName,
        lenderEmail: resolvedLenderEmail || null,
        lenderPhone: input.lenderPhone || null,
        lenderType: input.lenderType,
        participationPct: participationPctBp,
        commitmentAmount: commitmentAmountCents,
        fundedAmount: 0,
        status: "invited",
        notes: input.notes || null,
        createdBy: ctx.user.id,
      });

      const participantId = (result as any).insertId;

      await logActivity(db, {
        syndicationId: resolvedSyndicationId,
        tenantId: tenantId,
        participantId,
        userId: ctx.user.id,
        activityType: "participant_invited",
        description: `${resolvedLenderName} invited to participate — ${(participationPctBp / 100).toFixed(2)}% (${fmtUsd(commitmentAmountCents)}).`,
        metadata: { lenderName: resolvedLenderName, participationPct: participationPctBp, commitmentAmount: commitmentAmountCents },
      });

      // ── Email: notify the newly invited investor of their invitation ─────────
      if (resolvedLenderEmail) {
        const pctDisplay = (participationPctBp / 100).toFixed(2);
        try {
          await sendEmail({
            to: resolvedLenderEmail,
            subject: `You've been invited to participate in ${room.roomName}`,
            html: `
              <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a">
                <div style="background:#0f4c81;padding:24px 32px;border-radius:8px 8px 0 0">
                  <h1 style="color:#fff;margin:0;font-size:22px">Syndication Invitation</h1>
                </div>
                <div style="background:#f9fafb;padding:24px 32px;border-radius:0 0 8px 8px;border:1px solid #e5e7eb">
                  <p style="margin-top:0">Dear <strong>${resolvedLenderName}</strong>,</p>
                  <p>You have been invited to participate as a co-lender in the following syndication room:</p>
                  <table style="border-collapse:collapse;width:100%;margin:16px 0;background:#fff;border:1px solid #e5e7eb;border-radius:6px">
                    <tr style="background:#f3f4f6">
                      <td style="padding:10px 14px;font-weight:600;width:40%">Room</td>
                      <td style="padding:10px 14px">${room.roomName}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 14px;font-weight:600">Your Participation</td>
                      <td style="padding:10px 14px">${pctDisplay}%</td>
                    </tr>
                    <tr style="background:#f3f4f6">
                      <td style="padding:10px 14px;font-weight:600">Commitment Amount</td>
                      <td style="padding:10px 14px">${fmtUsd(commitmentAmountCents)}</td>
                    </tr>
                    ${room.targetSyndicatedAmount ? `<tr><td style="padding:10px 14px;font-weight:600">Target Raise</td><td style="padding:10px 14px">${fmtUsd(room.targetSyndicatedAmount)}</td></tr>` : ""}
                  </table>
                  <p>Please log in to the platform to review the deal details, documents, and communicate with the syndication team.</p>
                  <p style="color:#6b7280;font-size:13px;margin-bottom:0">If you have questions, please contact the deal team directly.</p>
                </div>
              </div>
            `,
          });
        } catch (emailErr) {
          console.error(`[Syndication] Failed to send invitation email to ${resolvedLenderEmail}:`, emailErr);
        }
      }

      // ── Email: notify existing participants that a new co-lender joined ──────
      if (existingParticipants.length > 0) {
        const pctDisplay = (participationPctBp / 100).toFixed(2);
        for (const ep of existingParticipants) {
          try {
            await sendEmail({
              to: ep.lenderEmail,
              subject: `New Participant Joined — ${room.roomName}`,
              html: `
                <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                  <h2 style="color:#0f4c81">New Co-Lender Invited</h2>
                  <p>Dear ${ep.lenderName},</p>
                  <p>A new participant has been invited to the syndication room <strong>${room.roomName}</strong>:</p>
                  <table style="border-collapse:collapse;width:100%;margin:12px 0">
                    <tr><td style="padding:6px;font-weight:bold">Name</td><td style="padding:6px">${resolvedLenderName}</td></tr>
                    <tr><td style="padding:6px;font-weight:bold">Participation</td><td style="padding:6px">${pctDisplay}%</td></tr>
                    <tr><td style="padding:6px;font-weight:bold">Commitment</td><td style="padding:6px">${fmtUsd(commitmentAmountCents)}</td></tr>
                  </table>
                  <p>Log in to the platform to view the updated capital stack.</p>
                </div>
              `,
            });
          } catch (emailErr) {
            console.error(`[Syndication] Failed to notify ${ep.lenderEmail} of new participant:`, emailErr);
          }
        }
      }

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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
      // ── WebSocket: broadcast commitment update immediately after DB write ──
      try {
        broadcastWebSocketMessage({
          type: WebSocketEventType.SYNDICATION_COMMITMENT_UPDATED,
          tenantId: tenantId,
          userId: ctx.user.id,
          data: {
            syndicationId: participant.syndicationId,
            participantId: input.participantId,
            participationPct: participant.participationPct,
            commitmentAmount: participant.commitmentAmount,
            newStatus: input.status,
            lenderName: participant.lenderName,
          },
          timestamp: Date.now(),
        });
      } catch (wsErr) {
        console.error("[Syndication] WebSocket broadcast failed:", wsErr);
      }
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

      return { success: true };;
    }),

  // ── 5. Remove a participant ─────────────────────────────────────────────────
  removeParticipant: protectedProcedure
    .input(z.object({ participantId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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
      const room = rooms[0];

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

      // ── Email: notify all participants of status change ───────────────────────
      const participantEmails = await getParticipantEmails(db, input.syndicationId, tenantId);
      if (participantEmails.length > 0) {
        const statusLabel = statusLabels[input.status] ?? input.status;
        for (const ep of participantEmails) {
          try {
            await sendEmail({
              to: ep.lenderEmail,
              subject: `Syndication Room Status Changed — ${room.roomName}`,
              html: `
                <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                  <h2 style="color:#0f4c81">Room Status Update</h2>
                  <p>Dear ${ep.lenderName},</p>
                  <p>The syndication room <strong>${room.roomName}</strong> has been updated to status: <strong>${statusLabel}</strong>.</p>
                  ${input.status === "closed" ? "<p>The room is now closed. All commitments have been finalised.</p>" : ""}
                  ${input.status === "cancelled" ? "<p>The room has been cancelled. Please contact the lead lender for further details.</p>" : ""}
                  <p>Log in to the platform to view the latest room details.</p>
                </div>
              `,
            });
          } catch (emailErr) {
            console.error(`[Syndication] Failed to notify ${ep.lenderEmail} of status change:`, emailErr);
          }
        }
      }

      return { success: true };
    }),

  // ── 8. Get syndication stats for a deal (summary card) ─────────────────────
  getSyndicationStats: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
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

  // ── 9. List all rooms for tenant ──────────────────────────────────────────
  listRooms: protectedProcedure
    .input(
      z.object({
        status: z.enum(["open", "soft_closed", "closed", "cancelled"]).optional(),
        dealId: z.number().int().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) return { rooms: [], total: 0 };

      const conditions = [eq(dealSyndications.tenantId, tenantId)];
      if (input?.status) conditions.push(eq(dealSyndications.status, input.status));
      if (input?.dealId) conditions.push(eq(dealSyndications.dealId, input.dealId));

      const offset = ((input?.page ?? 1) - 1) * (input?.pageSize ?? 20);

      const [rooms, countRows] = await Promise.all([
        db
          .select({
            id: dealSyndications.id,
            dealId: dealSyndications.dealId,
            roomName: dealSyndications.roomName,
            description: dealSyndications.description,
            status: dealSyndications.status,
            totalLoanAmount: dealSyndications.totalLoanAmount,
            targetSyndicatedAmount: dealSyndications.targetSyndicatedAmount,
            syndicatedAmount: dealSyndications.syndicatedAmount,
            closingDeadline: dealSyndications.closingDeadline,
            createdAt: dealSyndications.createdAt,
            dealName: sql<string>`CONCAT(${deals.borrowerFirstName}, ' ', ${deals.borrowerLastName})`,
          })
          .from(dealSyndications)
          .leftJoin(deals, eq(deals.id, dealSyndications.dealId))
          .where(and(...conditions))
          .orderBy(desc(dealSyndications.createdAt))
          .limit(input?.pageSize ?? 20)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(dealSyndications)
          .where(and(...conditions)),
      ]);

      return {
        rooms: rooms.map((r) => ({
          ...r,
          fundingProgress:
            r.targetSyndicatedAmount > 0
              ? Math.min(100, Math.round((r.syndicatedAmount / r.targetSyndicatedAmount) * 100))
              : 0,
        })),
        total: countRows[0]?.count ?? 0,
      };
    }),

  //  // ── 10. Post a message to the workspace chat ──────────────────────────
  postMessage: protectedProcedure
    .input(
      z.object({
        syndicationId: z.number().int().optional(),
        roomId: z.number().int().optional(), // alias for syndicationId
        body: z.string().min(1).max(5000).optional(),
        content: z.string().min(1).max(5000).optional(), // alias for body
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const resolvedSyndicationId = input.syndicationId ?? input.roomId;
      if (!resolvedSyndicationId) throw new TRPCError({ code: "BAD_REQUEST", message: "syndicationId or roomId required" });
      const resolvedBody = input.body ?? input.content;
      if (!resolvedBody) throw new TRPCError({ code: "BAD_REQUEST", message: "body or content required" });

      const [result] = await db.insert(syndicationMessages).values({
        syndicationId: resolvedSyndicationId,
        tenantId,
        senderUserId: ctx.user.id,
        senderName: ctx.user.name ?? "Team Member",
        body: resolvedBody,
        isSystem: false,
      });

      return { id: (result as { insertId: number }).insertId };
    }),

  // ── 11. Get paginated messages ────────────────────────────────────────────
  getMessages: protectedProcedure
    .input(
      z.object({
        syndicationId: z.number().int().optional(),
        roomId: z.number().int().optional(), // alias for syndicationId
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { messages: [], total: 0 };

      const resolvedSyndicationId = input.syndicationId ?? input.roomId ?? 0;
      const offset = (input.page - 1) * input.pageSize;

      const [messages, countRows] = await Promise.all([
        db
          .select()
          .from(syndicationMessages)
          .where(eq(syndicationMessages.syndicationId, resolvedSyndicationId))
          .orderBy(desc(syndicationMessages.createdAt))
          .limit(input.pageSize)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(syndicationMessages)
          .where(eq(syndicationMessages.syndicationId, resolvedSyndicationId)),
      ]);

      // Map body to content for frontend compatibility
      const mappedMessages = messages.map(m => ({
        ...m,
        content: m.body,
        senderName: m.senderName,
      }));

      return { messages: mappedMessages.reverse(), total: countRows[0]?.count ?? 0 };
    }),

  // ── 12. Upload / record a document ────────────────────────────────────────
  uploadDocument: protectedProcedure
    .input(
      z.object({
        syndicationId: z.number().int().optional(),
        roomId: z.number().int().optional(), // alias for syndicationId
        fileName: z.string().min(1).max(255),
        fileUrl: z.string().url().optional(),
        fileKey: z.string().min(1).max(500).optional(),
        fileData: z.string().optional(), // base64 encoded file data from frontend
        fileSize: z.number().int().optional(),
        mimeType: z.string().max(100).optional(),
        docType: z.enum(["agreement", "term_sheet", "due_diligence", "appraisal", "financial", "other"]).default("other"),
        visibleToAll: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const resolvedSyndicationId = input.syndicationId ?? input.roomId;
      if (!resolvedSyndicationId) throw new TRPCError({ code: "BAD_REQUEST", message: "syndicationId or roomId required" });

      // Handle base64 file upload from frontend
      let fileUrl = input.fileUrl ?? "";
      let fileKey = input.fileKey ?? "";
      if (input.fileData && !input.fileUrl) {
        const buf = Buffer.from(input.fileData, "base64");
        const ext = input.fileName.split(".").pop() ?? "bin";
        fileKey = `syndication-docs/${tenantId}/${resolvedSyndicationId}/${Date.now()}-${input.fileName}`;
        const { url } = await storagePut(fileKey, buf, input.mimeType ?? "application/octet-stream");
        fileUrl = url;
      }

      // Fetch room name for email subject
      const [roomRow] = await db
        .select({ roomName: dealSyndications.roomName })
        .from(dealSyndications)
        .where(and(eq(dealSyndications.id, resolvedSyndicationId), eq(dealSyndications.tenantId, tenantId)))
        .limit(1);

      const [result] = await db.insert(syndicationDocuments).values({
        syndicationId: resolvedSyndicationId,
        tenantId,
        uploadedByUserId: ctx.user.id,
        fileName: input.fileName,
        fileUrl,
        fileKey,
        fileSize: input.fileSize ?? null,
        mimeType: input.mimeType ?? null,
        docType: input.docType,
        visibleToAll: input.visibleToAll,
      });

      await logActivity(db, {
        syndicationId: resolvedSyndicationId,
        tenantId,
        userId: ctx.user.id,
        activityType: "document_shared",
        description: `Document "${input.fileName}" uploaded by ${ctx.user.name ?? "a team member"}.`,
        metadata: { fileName: input.fileName, docType: input.docType },
      });

      // ── Email: notify all participants of the new document ────────────────────
      const participantEmails = await getParticipantEmails(db, resolvedSyndicationId, tenantId);
      if (participantEmails.length > 0 && roomRow) {
        for (const ep of participantEmails) {
          try {
            await sendEmail({
              to: ep.lenderEmail,
              subject: `New Document Added — ${roomRow.roomName}`,
              html: `
                <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                  <h2 style="color:#0f4c81">New Document Available</h2>
                  <p>Dear ${ep.lenderName},</p>
                  <p>A new document has been uploaded to the syndication room <strong>${roomRow.roomName}</strong>:</p>
                  <table style="border-collapse:collapse;width:100%;margin:12px 0">
                    <tr><td style="padding:6px;font-weight:bold">File Name</td><td style="padding:6px">${input.fileName}</td></tr>
                    <tr><td style="padding:6px;font-weight:bold">Document Type</td><td style="padding:6px">${input.docType}</td></tr>
                    <tr><td style="padding:6px;font-weight:bold">Uploaded By</td><td style="padding:6px">${ctx.user.name ?? "A team member"}</td></tr>
                  </table>
                  <p>Log in to the platform to view and download the document.</p>
                </div>
              `,
            });
          } catch (emailErr) {
            console.error(`[Syndication] Failed to notify ${ep.lenderEmail} of new document:`, emailErr);
          }
        }
      }

      return { id: (result as { insertId: number }).insertId };
    }),

  // ── 13. Delete a document ───────────────────────────────────────────────────
  deleteDocument: protectedProcedure
    .input(z.object({ id: z.number().int(), syndicationId: z.number().int().optional(), roomId: z.number().int().optional() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await db
        .delete(syndicationDocuments)
        .where(
          and(
            eq(syndicationDocuments.id, input.id),
            eq(syndicationDocuments.tenantId, tenantId)
          )
        );

      return { success: true };
    }),

  // ── 14. Generate syndication agreement PDF ────────────────────────────────
  generateAgreement: protectedProcedure
    .input(z.object({ syndicationId: z.number().int().optional(), roomId: z.number().int().optional() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const resolvedSyndicationId = input.syndicationId ?? input.roomId;
      if (!resolvedSyndicationId) throw new TRPCError({ code: "BAD_REQUEST", message: "syndicationId or roomId required" });

      const [room] = await db
        .select({
          id: dealSyndications.id,
          roomName: dealSyndications.roomName,
          totalLoanAmount: dealSyndications.totalLoanAmount,
          leadLenderAmount: dealSyndications.leadLenderAmount,
          targetSyndicatedAmount: dealSyndications.targetSyndicatedAmount,
          syndicatedAmount: dealSyndications.syndicatedAmount,
          closingDeadline: dealSyndications.closingDeadline,
          dealName: deals.projectName,
        })
        .from(dealSyndications)
        .leftJoin(deals, eq(deals.id, dealSyndications.dealId))
        .where(and(eq(dealSyndications.id, resolvedSyndicationId), eq(dealSyndications.tenantId, tenantId)))
        .limit(1);

      if (!room) throw new TRPCError({ code: "NOT_FOUND" });

      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(eq(syndicationParticipants.syndicationId, resolvedSyndicationId), eq(syndicationParticipants.tenantId, tenantId)));

      const [tenantRow] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);

      const PDFDocument = (await import("pdfkit")).default;
      const chunks: Buffer[] = [];
      const doc = new PDFDocument({ margin: 50, size: "LETTER" });

      await new Promise<void>((resolve, reject) => {
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", resolve);
        doc.on("error", reject);

        const now = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

        doc.fontSize(20).font("Helvetica-Bold").text("SYNDICATION PARTICIPATION AGREEMENT", { align: "center" });
        doc.moveDown(0.5);
        doc.fontSize(11).font("Helvetica").text(`Date: ${now}`, { align: "center" });
        doc.moveDown(1.5);

        doc.fontSize(14).font("Helvetica-Bold").text("1. DEAL OVERVIEW");
        doc.moveDown(0.5);
        doc.fontSize(11).font("Helvetica");
        doc.text(`Lead Lender: ${tenantRow?.name ?? "N/A"}`);
        doc.text(`Room Name: ${room.roomName}`);
        if (room.dealName) doc.text(`Deal / Project: ${room.dealName}`);
        doc.text(`Total Loan Amount: ${centsToDisplay(room.totalLoanAmount)}`);
        doc.text(`Lead Lender Retention: ${centsToDisplay(room.leadLenderAmount)}`);
        doc.text(`Target Syndicated Amount: ${centsToDisplay(room.targetSyndicatedAmount)}`);
        doc.text(`Committed Syndicated Amount: ${centsToDisplay(room.syndicatedAmount)}`);
        if (room.closingDeadline) doc.text(`Closing Deadline: ${new Date(room.closingDeadline).toLocaleDateString()}`);
        doc.moveDown(1.5);

        doc.fontSize(14).font("Helvetica-Bold").text("2. PARTICIPATING CO-LENDERS");
        doc.moveDown(0.5);
        doc.fontSize(11).font("Helvetica");

        if (participants.length === 0) {
          doc.text("No participants have been invited yet.");
        } else {
          const colX = [50, 200, 310, 420];
          doc.font("Helvetica-Bold");
          const headerY = doc.y;
          doc.text("Name", colX[0], headerY, { continued: false });
          doc.text("Type", colX[1], headerY, { continued: false });
          doc.text("Participation", colX[2], headerY, { continued: false });
          doc.text("Commitment", colX[3], headerY, { continued: false });
          doc.moveDown(0.3);
          doc.moveTo(50, doc.y).lineTo(540, doc.y).stroke();
          doc.moveDown(0.3);
          doc.font("Helvetica");
          for (const p of participants) {
            const rowY = doc.y;
            doc.text(p.lenderName.substring(0, 25), colX[0], rowY, { continued: false });
            doc.text(p.lenderType, colX[1], rowY, { continued: false });
            doc.text(bpToDisplay(p.participationPct), colX[2], rowY, { continued: false });
            doc.text(centsToDisplay(p.commitmentAmount), colX[3], rowY, { continued: false });
            doc.moveDown(0.3);
          }
        }

        doc.moveDown(1.5);
        doc.fontSize(14).font("Helvetica-Bold").text("3. TERMS AND CONDITIONS");
        doc.moveDown(0.5);
        doc.fontSize(10).font("Helvetica").text(
          "Each co-lender agrees to fund their committed amount by the closing deadline. Participation percentages are fixed at signing. The lead lender retains all servicing rights and is responsible for loan administration. This agreement is governed by the laws of the applicable jurisdiction. All parties acknowledge that this document is generated for informational purposes and must be reviewed by qualified legal counsel before execution.",
          { align: "justify" }
        );
        doc.moveDown(1.5);

        doc.fontSize(14).font("Helvetica-Bold").text("4. SIGNATURES");
        doc.moveDown(0.5);
        doc.fontSize(11).font("Helvetica");
        doc.text(`Lead Lender: ${tenantRow?.name ?? "___________________________"}`);
        doc.moveDown(0.3);
        doc.text("Signature: ___________________________    Date: _______________");
        doc.moveDown(1);
        for (const p of participants.slice(0, 4)) {
          doc.text(`Co-Lender: ${p.lenderName}`);
          doc.moveDown(0.3);
          doc.text("Signature: ___________________________    Date: _______________");
          doc.moveDown(0.8);
        }
        doc.end();
      });

      const pdfBuffer = Buffer.concat(chunks);
      const fileKey = `syndication-agreements/${tenantId}/${resolvedSyndicationId}-agreement-${Date.now()}.pdf`;
      const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      await db.insert(syndicationDocuments).values({
        syndicationId: resolvedSyndicationId,
        tenantId,
        uploadedByUserId: ctx.user.id,
        fileName: `Syndication Agreement - ${room.roomName}.pdf`,
        fileUrl: pdfUrl,
        fileKey,
        mimeType: "application/pdf",
        docType: "agreement",
        visibleToAll: true,
      });

      await logActivity(db, {
        syndicationId: resolvedSyndicationId,
        tenantId,
        userId: ctx.user.id,
        activityType: "document_shared",
        description: `Syndication agreement PDF generated by ${ctx.user.name ?? "a team member"}.`,
        metadata: { docType: "agreement", pdfUrl },
      });

      return { url: pdfUrl, pdfUrl };
    }),

  /**
   * Bulk reset lastReminderSentAt for selected participants so the daily cron
   * will send them a reminder on its next run, bypassing the 24-hour de-duplication window.
   */
  resetReminderTimer: protectedProcedure
    .input(z.object({
      participantIds: z.array(z.number().int()).min(1).max(200),
      roomId: z.string().optional(),
      syndicationId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });

      await db
        .update(syndicationParticipants)
        .set({ lastReminderSentAt: null })
        .where(and(
          eq(syndicationParticipants.tenantId, String(tenantId)),
          inArray(syndicationParticipants.id, input.participantIds),
        ));

      return { reset: input.participantIds.length };
    }),


  /**
   * Bulk update participant status for multiple participants at once.
   * Supported target statuses: 'reviewing', 'declined', 'committed', 'funded', 'withdrawn'.
   * Logs an activity entry for each participant updated.
   */
  bulkUpdateParticipantStatus: protectedProcedure
    .input(z.object({
      participantIds: z.array(z.number().int().positive()).min(1).max(200),
      status: z.enum(["reviewing", "declined", "committed", "funded", "withdrawn"]),
      reason: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });

      // Verify all participants belong to this tenant
      const existing = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          inArray(syndicationParticipants.id, input.participantIds),
          eq(syndicationParticipants.tenantId, tenantId),
        ));

      if (existing.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'No matching participants found.' });
      }

      const updateData: Partial<typeof syndicationParticipants.$inferInsert> = {
        status: input.status,
      };
      if (input.status === 'declined') {
        updateData.declinedAt = new Date();
        if (input.reason) updateData.declineReason = input.reason;
      }
      if (input.status === 'committed') updateData.committedAt = new Date();
      if (input.status === 'funded') updateData.fundedAt = new Date();

      await db
        .update(syndicationParticipants)
        .set(updateData)
        .where(and(
          inArray(syndicationParticipants.id, input.participantIds),
          eq(syndicationParticipants.tenantId, tenantId),
        ));

      const statusLabels: Record<string, string> = {
        reviewing: 'Reviewing', declined: 'Declined', committed: 'Committed',
        funded: 'Funded', withdrawn: 'Withdrawn',
      };

      // Log activity for each affected participant
      for (const participant of existing) {
        const activityTypeMap: Record<string, typeof syndicationActivity.$inferInsert['activityType']> = {
          committed: 'participant_committed',
          funded: 'participant_funded',
          declined: 'participant_declined',
          withdrawn: 'participant_withdrawn',
        };
        const activityType = activityTypeMap[input.status] ?? 'status_updated';
        await logActivity(db, {
          syndicationId: participant.syndicationId,
          tenantId: tenantId,
          participantId: participant.id,
          userId: ctx.user.id,
          activityType,
          description: `${participant.lenderName ?? 'Participant'} bulk status updated to ${statusLabels[input.status] ?? input.status}.${input.reason ? ` Reason: ${input.reason}` : ''}`,
          metadata: { oldStatus: participant.status, newStatus: input.status, reason: input.reason, bulk: true },
        });
      }

      return { updated: existing.length };
    }),

  // ── exportParticipantsCSV ──────────────────────────────────────────────────
  exportParticipantsCSV: protectedProcedure
    .input(z.object({ roomId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [room] = await db
        .select({ id: dealSyndications.id, roomName: dealSyndications.roomName })
        .from(dealSyndications)
        .where(and(eq(dealSyndications.id, input.roomId), eq(dealSyndications.tenantId, tenantId)))
        .limit(1);
      if (!room) throw new TRPCError({ code: "NOT_FOUND", message: "Room not found" });

      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.syndicationId, input.roomId),
          eq(syndicationParticipants.tenantId, tenantId),
        ))
        .orderBy(syndicationParticipants.lenderName);

      const headers = ["Name","Email","Phone","Type","Role","Status","Participation %","Commitment ($)","Funded ($)","Invited At","Committed At","Funded At","Declined At","Decline Reason","Notes"];

      function csvEscape(v: unknown): string {
        if (v == null) return "";
        const s = String(v);
        if (s.includes(",") || s.includes('"') || s.includes("\n")) {
          return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
      }

      const rows = participants.map(p => [
        csvEscape(p.lenderName),
        csvEscape(p.lenderEmail ?? ""),
        csvEscape(p.lenderPhone ?? ""),
        csvEscape(p.lenderType),
        csvEscape(p.role),
        csvEscape(p.status),
        csvEscape(((p.participationPct ?? 0) / 100).toFixed(2)),
        csvEscape(((p.commitmentAmount ?? 0) / 100).toFixed(2)),
        csvEscape(((p.fundedAmount ?? 0) / 100).toFixed(2)),
        csvEscape(p.invitedAt ? new Date(p.invitedAt).toISOString().split("T")[0] : ""),
        csvEscape(p.committedAt ? new Date(p.committedAt).toISOString().split("T")[0] : ""),
        csvEscape(p.fundedAt ? new Date(p.fundedAt).toISOString().split("T")[0] : ""),
        csvEscape(p.declinedAt ? new Date(p.declinedAt).toISOString().split("T")[0] : ""),
        csvEscape(p.declineReason ?? ""),
        csvEscape(p.notes ?? ""),
      ].join(","));

      const csv = [headers.join(","), ...rows].join("\n");
      return { csv, filename: `${room.roomName.replace(/[^a-z0-9]/gi, "_")}_participants.csv`, count: participants.length };
    }),

  // ── emailBlastParticipants ─────────────────────────────────────────────────
  emailBlastParticipants: protectedProcedure
    .input(z.object({
      roomId: z.number().int().positive(),
      subject: z.string().min(1).max(200),
      body: z.string().min(1).max(4000),
      /** Which statuses to target — defaults to invited + reviewing */
      targetStatuses: z.array(z.string()).min(1).default(["invited", "reviewing"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const senderName = ctx.user.name ?? ctx.user.email ?? "Lending Team";
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [room] = await db
        .select({ id: dealSyndications.id, roomName: dealSyndications.roomName, dealId: dealSyndications.dealId })
        .from(dealSyndications)
        .where(and(eq(dealSyndications.id, input.roomId), eq(dealSyndications.tenantId, tenantId)))
        .limit(1);
      if (!room) throw new TRPCError({ code: "NOT_FOUND", message: "Room not found" });

      const participants = await db
        .select({
          id: syndicationParticipants.id,
          lenderName: syndicationParticipants.lenderName,
          lenderEmail: syndicationParticipants.lenderEmail,
          status: syndicationParticipants.status,
        })
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.syndicationId, input.roomId),
          eq(syndicationParticipants.tenantId, tenantId),
        ));

      const targets = participants.filter(p =>
        input.targetStatuses.includes(p.status) && p.lenderEmail
      );

      if (targets.length === 0) {
        return { sent: 0, skipped: participants.length, errors: 0 };
      }

      let sent = 0;
      let errors = 0;

      for (const p of targets) {
        try {
          const htmlBody = `
            <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
              <h2 style="color:#1e40af;">${room.roomName}</h2>
              <p>Dear ${p.lenderName},</p>
              <div style="white-space:pre-wrap;line-height:1.6;">${input.body.replace(/\n/g, "<br/>")}</div>
              <hr style="margin:24px 0;border:none;border-top:1px solid #e5e7eb;"/>
              <p style="color:#6b7280;font-size:12px;">Sent by ${senderName} via LendAutomate Syndication Platform.</p>
            </div>`;

          const result = await sendEmail({
            to: p.lenderEmail!,
            subject: input.subject,
            html: htmlBody,
            text: `${input.body}\n\n— ${senderName}`,
          });

          if (result.sent) {
            sent++;
          } else {
            errors++;
            console.warn(`[EmailBlast] Failed to send to ${p.lenderEmail}: ${result.error}`);
          }
        } catch (err) {
          errors++;
          console.error(`[EmailBlast] Error sending to ${p.lenderEmail}:`, err);
        }
      }

      // Log to activity feed
      await db.insert(syndicationActivity).values({
        syndicationId: input.roomId,
        tenantId,
        actorId: ctx.user.id,
        actorName: senderName,
        activityType: "email_blast",
        description: `Email blast sent to ${sent} participant(s): "${input.subject}"`,
        metadata: { subject: input.subject, sent, errors, targetStatuses: input.targetStatuses },
      });

      return { sent, skipped: participants.length - targets.length, errors };
    }),
});
