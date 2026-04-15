import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb, listUsers } from "../db";
import {
  listDealConditions,
  listDealDocuments,
  listDealNotes,
  listDealTimeline,
  getDealById,
  addDealNote,
  updateDealNote,
} from "../deals.db";

// ─── Input Schemas ────────────────────────────────────────────────────────────

const listDealsSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(50).default(20),
  status: z.enum(["pipeline", "underwriting", "approved", "funded", "closed"]).optional(),
  sortBy: z.enum(["createdAt", "loanAmount", "daysInPipeline"]).default("createdAt"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

const dealNoteSchema = z.object({
  dealId: z.number().int().positive(),
  content: z.string().min(1, "Note content is required"),
  photoUrls: z.array(z.string().url()).optional(),
});

const updateDealNoteSchema = z.object({
  noteId: z.number().int().positive(),
  content: z.string().min(1, "Note content is required"),
  photoUrls: z.array(z.string().url()).optional(),
});

// ─── Router ───────────────────────────────────────────────────────────────────

export const mobileDealsRouter = router({
  // ── Get Deals for Loan Officer ──────────────────────────────────────────────
  listForLoanOfficer: protectedProcedure
    .input(listDealsSchema)
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      if (!tenantId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      }

      const db = await requireDb();

      // Map status to stage for database query
      const stageMap: Record<string, string> = {
        pipeline: "application",
        underwriting: "underwriting",
        approved: "approved",
        funded: "funded",
        closed: "closed",
      };

      const stage = input.status ? stageMap[input.status] : undefined;

      // Query deals assigned to the current loan officer
      const query = db
        .selectDistinct({
          id: (db as any).raw("deals.id"),
          borrowerName: (db as any).raw("CONCAT(deals.borrower_first_name, ' ', deals.borrower_last_name)"),
          loanAmount: (db as any).raw("CAST(deals.loan_amount AS DECIMAL(15,2))"),
          status: (db as any).raw("deals.stage"),
          daysInPipeline: (db as any).raw(
            "DATEDIFF(NOW(), deals.created_at)"
          ),
          createdAt: (db as any).raw("deals.created_at"),
          assignedTo: (db as any).raw("deals.assigned_lo"),
        })
        .from((db as any).raw("deals"))
        .where(
          (db as any).raw(
            `deals.tenant_id = ? AND deals.assigned_lo = ? ${
              stage ? "AND deals.stage = ?" : ""
            }`,
            [tenantId, userId, ...(stage ? [stage] : [])]
          )
        )
        .orderBy(
          (db as any).raw(
            `deals.${
              input.sortBy === "daysInPipeline"
                ? "created_at"
                : input.sortBy === "loanAmount"
                  ? "loan_amount"
                  : "created_at"
            } ${input.sortDir === "asc" ? "ASC" : "DESC"}`
          )
        )
        .limit(input.limit)
        .offset((input.page - 1) * input.limit);

      const deals = await query.execute();

      // Get total count
      const countResult = await db
        .selectDistinct({
          count: (db as any).raw("COUNT(DISTINCT deals.id)"),
        })
        .from((db as any).raw("deals"))
        .where(
          (db as any).raw(
            `deals.tenant_id = ? AND deals.assigned_lo = ? ${
              stage ? "AND deals.stage = ?" : ""
            }`,
            [tenantId, userId, ...(stage ? [stage] : [])]
          )
        )
        .execute();

      const total = parseInt(countResult[0]?.count || "0");

      return {
        data: deals.map((deal) => ({
          id: deal.id,
          borrowerName: deal.borrowerName,
          loanAmount: deal.loanAmount,
          status: deal.status,
          daysInPipeline: deal.daysInPipeline,
          conditions: 0, // Will be fetched separately if needed
          assignedTo: "You",
          createdAt: deal.createdAt,
        })),
        total,
        page: input.page,
        limit: input.limit,
        pages: Math.ceil(total / input.limit),
      };
    }),

  // ── Get Deal Details ────────────────────────────────────────────────────────
  getById: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      if (!tenantId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      }

      const deal = await getDealById(input.id, tenantId);

      if (!deal) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      }

      // Verify the deal is assigned to the current user
      if (deal.assignedLO !== userId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have access to this deal",
        });
      }

      // Fetch related data in parallel
      const [conditions, documents, notes, timeline] = await Promise.all([
        listDealConditions(input.id, tenantId),
        listDealDocuments(input.id, tenantId),
        listDealNotes(input.id, tenantId),
        listDealTimeline(input.id, tenantId),
      ]);

      return {
        deal,
        conditions,
        documents,
        notes,
        timeline,
      };
    }),

  // ── Add Deal Note with Photos ───────────────────────────────────────────────
  addNote: protectedProcedure
    .input(dealNoteSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      if (!tenantId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      }

      // Verify deal exists and is assigned to user
      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      }

      if (deal.assignedLO !== userId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have access to this deal",
        });
      }

      // Add note with photo URLs
      const noteId = await addDealNote({
        dealId: input.dealId,
        tenantId,
        createdBy: userId,
        content: input.content,
        metadata: input.photoUrls ? { photoUrls: input.photoUrls } : undefined,
      });

      return { id: noteId, success: true };
    }),

  // ── Update Deal Note ────────────────────────────────────────────────────────
  updateNote: protectedProcedure
    .input(updateDealNoteSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      if (!tenantId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      }

      // Verify note exists and belongs to user
      const db = await requireDb();
      const note = await db
        .selectDistinct()
        .from((db as any).raw("deal_notes"))
        .where(
          (db as any).raw(
            "id = ? AND tenant_id = ? AND created_by = ?",
            [input.noteId, tenantId, userId]
          )
        )
        .execute();

      if (!note || note.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Note not found or you do not have permission to edit it",
        });
      }

      // Update note
      await updateDealNote(input.noteId, tenantId, {
        content: input.content,
        metadata: input.photoUrls ? { photoUrls: input.photoUrls } : undefined,
      });

      return { id: input.noteId, success: true };
    }),

  // ── Get Unresolved Conditions for Deal ──────────────────────────────────────
  getUnresolvedConditions: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      if (!tenantId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      }

      // Verify deal is assigned to user
      const deal = await getDealById(input.dealId, tenantId);
      if (!deal || deal.assignedLO !== userId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have access to this deal",
        });
      }

      const conditions = await listDealConditions(input.dealId, tenantId);
      return conditions.filter((c) => !c.satisfiedAt);
    }),
});
