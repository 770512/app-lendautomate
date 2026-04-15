import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { fireSubmissions, users } from "../../drizzle/schema";
import { and, eq, desc } from "drizzle-orm";

// ─── fireSubmissions Router ────────────────────────────────────────────────────
export const fireSubmissionsRouter = router({

  /**
   * List all FIRE submissions for the tenant, optionally filtered by taxYear / formType / status.
   */
  list: protectedProcedure
    .input(z.object({
      taxYear:  z.number().int().optional(),
      formType: z.enum(["1098", "1099-INT"]).optional(),
      status:   z.enum(["pending", "accepted", "rejected", "acknowledged"]).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      const conditions = [eq(fireSubmissions.tenantId, tenantId)];
      if (input.taxYear)  conditions.push(eq(fireSubmissions.taxYear, input.taxYear));
      if (input.formType) conditions.push(eq(fireSubmissions.formType, input.formType));
      if (input.status)   conditions.push(eq(fireSubmissions.status, input.status));

      const rows = await db
        .select({
          id:                 fireSubmissions.id,
          taxYear:            fireSubmissions.taxYear,
          formType:           fireSubmissions.formType,
          submittedAt:        fireSubmissions.submittedAt,
          status:             fireSubmissions.status,
          confirmationNumber: fireSubmissions.confirmationNumber,
          rejectionReason:    fireSubmissions.rejectionReason,
          acknowledgedAt:     fireSubmissions.acknowledgedAt,
          recordCount:        fireSubmissions.recordCount,
          isTest:             fireSubmissions.isTest,
          transmitterTin:     fireSubmissions.transmitterTin,
          transmitterName:    fireSubmissions.transmitterName,
          filename:           fireSubmissions.filename,
          notes:              fireSubmissions.notes,
          createdAt:          fireSubmissions.createdAt,
          updatedAt:          fireSubmissions.updatedAt,
          exportedByName:     users.name,
        })
        .from(fireSubmissions)
        .leftJoin(users, eq(fireSubmissions.exportedBy, users.id))
        .where(and(...conditions))
        .orderBy(desc(fireSubmissions.submittedAt));

      return rows;
    }),

  /**
   * Get a single FIRE submission by ID (tenant-scoped).
   */
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      const [row] = await db
        .select({
          id:                 fireSubmissions.id,
          taxYear:            fireSubmissions.taxYear,
          formType:           fireSubmissions.formType,
          submittedAt:        fireSubmissions.submittedAt,
          status:             fireSubmissions.status,
          confirmationNumber: fireSubmissions.confirmationNumber,
          rejectionReason:    fireSubmissions.rejectionReason,
          acknowledgedAt:     fireSubmissions.acknowledgedAt,
          recordCount:        fireSubmissions.recordCount,
          isTest:             fireSubmissions.isTest,
          transmitterTin:     fireSubmissions.transmitterTin,
          transmitterName:    fireSubmissions.transmitterName,
          filename:           fireSubmissions.filename,
          notes:              fireSubmissions.notes,
          createdAt:          fireSubmissions.createdAt,
          updatedAt:          fireSubmissions.updatedAt,
          exportedByName:     users.name,
        })
        .from(fireSubmissions)
        .leftJoin(users, eq(fireSubmissions.exportedBy, users.id))
        .where(and(
          eq(fireSubmissions.id, input.id),
          eq(fireSubmissions.tenantId, tenantId),
        ))
        .limit(1);

      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "FIRE submission not found" });
      return row;
    }),

  /**
   * Manually create a FIRE submission record (e.g. for submissions made outside the system).
   */
  create: protectedProcedure
    .input(z.object({
      taxYear:         z.number().int().min(2000).max(2100),
      formType:        z.enum(["1098", "1099-INT"]),
      recordCount:     z.number().int().min(1),
      isTest:          z.boolean().default(false),
      transmitterTin:  z.string().min(9).max(9),
      transmitterName: z.string().min(1).max(255),
      filename:        z.string().min(1).max(255),
      notes:           z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      const [result] = await db.insert(fireSubmissions).values({
        tenantId,
        taxYear:         input.taxYear,
        formType:        input.formType,
        recordCount:     input.recordCount,
        isTest:          input.isTest,
        transmitterTin:  input.transmitterTin,
        transmitterName: input.transmitterName,
        filename:        input.filename,
        notes:           input.notes ?? null,
        exportedBy:      ctx.user.id,
        status:          "pending",
      });

      return { id: (result as any).insertId as number };
    }),

  /**
   * Update the status of a FIRE submission (pending → accepted / rejected / acknowledged).
   * - accepted: requires confirmationNumber
   * - rejected: requires rejectionReason
   * - acknowledged: sets acknowledgedAt timestamp
   */
  updateStatus: protectedProcedure
    .input(z.object({
      id:                 z.number().int().positive(),
      status:             z.enum(["accepted", "rejected", "acknowledged"]),
      confirmationNumber: z.string().max(50).optional(),
      rejectionReason:    z.string().max(2000).optional(),
      notes:              z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      // Validate the submission exists and belongs to tenant
      const [existing] = await db
        .select({ id: fireSubmissions.id, status: fireSubmissions.status })
        .from(fireSubmissions)
        .where(and(
          eq(fireSubmissions.id, input.id),
          eq(fireSubmissions.tenantId, tenantId),
        ))
        .limit(1);

      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "FIRE submission not found" });

      // Business rule: cannot update an acknowledged submission
      if (existing.status === "acknowledged") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot update an acknowledged submission" });
      }

      // Validate required fields per status
      if (input.status === "accepted" && !input.confirmationNumber) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Confirmation number is required when accepting a submission" });
      }
      if (input.status === "rejected" && !input.rejectionReason) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Rejection reason is required when rejecting a submission" });
      }

      const updateData: Record<string, any> = { status: input.status };
      if (input.confirmationNumber) updateData.confirmationNumber = input.confirmationNumber;
      if (input.rejectionReason)    updateData.rejectionReason = input.rejectionReason;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.status === "acknowledged") updateData.acknowledgedAt = new Date();

      await db
        .update(fireSubmissions)
        .set(updateData)
        .where(and(
          eq(fireSubmissions.id, input.id),
          eq(fireSubmissions.tenantId, tenantId),
        ));

      return { success: true };
    }),

  /**
   * Delete a FIRE submission record (only allowed for pending submissions).
   */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      const [existing] = await db
        .select({ id: fireSubmissions.id, status: fireSubmissions.status })
        .from(fireSubmissions)
        .where(and(
          eq(fireSubmissions.id, input.id),
          eq(fireSubmissions.tenantId, tenantId),
        ))
        .limit(1);

      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "FIRE submission not found" });

      // Only allow deletion of pending submissions to preserve audit trail
      if (existing.status !== "pending") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only pending submissions can be deleted. Accepted and rejected submissions are part of the audit trail.",
        });
      }

      await db
        .delete(fireSubmissions)
        .where(and(
          eq(fireSubmissions.id, input.id),
          eq(fireSubmissions.tenantId, tenantId),
        ));

      return { success: true };
    }),

  /**
   * Get summary stats: counts by status for a given tax year.
   */
  getSummary: protectedProcedure
    .input(z.object({ taxYear: z.number().int().min(2000).max(2100) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED", message: "No tenant context" });

      const rows = await db
        .select({
          status:      fireSubmissions.status,
          formType:    fireSubmissions.formType,
          recordCount: fireSubmissions.recordCount,
          isTest:      fireSubmissions.isTest,
        })
        .from(fireSubmissions)
        .where(and(
          eq(fireSubmissions.tenantId, tenantId),
          eq(fireSubmissions.taxYear, input.taxYear),
        ));

      const summary = {
        total:        rows.length,
        pending:      rows.filter(r => r.status === "pending").length,
        accepted:     rows.filter(r => r.status === "accepted").length,
        rejected:     rows.filter(r => r.status === "rejected").length,
        acknowledged: rows.filter(r => r.status === "acknowledged").length,
        testCount:    rows.filter(r => r.isTest).length,
        liveCount:    rows.filter(r => !r.isTest).length,
        totalRecords: rows.reduce((s, r) => s + (r.recordCount ?? 0), 0),
        by1098:       rows.filter(r => r.formType === "1098").length,
        by1099Int:    rows.filter(r => r.formType === "1099-INT").length,
      };

      return summary;
    }),
});
