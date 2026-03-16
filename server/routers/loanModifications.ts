/**
 * Loan Modification Workflow Router
 *
 * Procedures:
 *  - listModifications     – list all modifications for a tenant (filterable by loan, type, status)
 *  - createModification    – submit a new modification request
 *  - updateModificationStatus – approve / reject / withdraw a modification
 *  - applyModification     – apply an approved modification to the loans table
 *  - getModificationHistory – fetch the immutable history ledger for a loan
 *  - generateModificationPdf – generate and store a PDF modification agreement
 */
import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { loanModifications, modificationHistory, loans } from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { storagePut } from "../storage";

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const modTypeEnum = z.enum([
  "rate_change",
  "term_extension",
  "principal_adjustment",
  "forbearance",
  "other",
]);

const modStatusEnum = z.enum(["pending", "approved", "rejected", "withdrawn"]);

// ─── PDF generation helper ────────────────────────────────────────────────────

async function generateModificationPdfBuffer(mod: {
  id: number;
  modType: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  effectiveDate?: Date | null;
  forbearanceEndDate?: Date | null;
  reason?: string | null;
  requestedBy: string;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  loanNumber?: string;
  borrowerName?: string;
  tenantName?: string;
}): Promise<Buffer> {
  const PDFDocument = (await import("pdfkit")).default;
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({ margin: 50, size: "LETTER" });
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    doc
      .fontSize(20)
      .font("Helvetica-Bold")
      .text("LOAN MODIFICATION AGREEMENT", { align: "center" });
    doc.moveDown(0.5);
    doc
      .fontSize(12)
      .font("Helvetica")
      .text(`Agreement Date: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`, { align: "center" });
    doc.moveDown(1.5);

    // Modification type label
    const typeLabels: Record<string, string> = {
      rate_change: "Interest Rate Change",
      term_extension: "Term Extension",
      principal_adjustment: "Principal Balance Adjustment",
      forbearance: "Forbearance Agreement",
      other: "Loan Modification",
    };
    const typeLabel = typeLabels[mod.modType] ?? "Loan Modification";

    doc.fontSize(14).font("Helvetica-Bold").text(`Modification Type: ${typeLabel}`);
    doc.moveDown(0.5);

    if (mod.loanNumber) {
      doc.fontSize(12).font("Helvetica").text(`Loan Number: ${mod.loanNumber}`);
    }
    if (mod.borrowerName) {
      doc.fontSize(12).font("Helvetica").text(`Borrower: ${mod.borrowerName}`);
    }
    if (mod.tenantName) {
      doc.fontSize(12).font("Helvetica").text(`Lender: ${mod.tenantName}`);
    }
    doc.moveDown(1);

    // Modification details
    doc.fontSize(13).font("Helvetica-Bold").text("Modification Details");
    doc.moveDown(0.3);
    doc
      .fontSize(11)
      .font("Helvetica")
      .text(`Field Modified: ${mod.fieldName}`)
      .text(`Previous Value: ${mod.oldValue}`)
      .text(`New Value: ${mod.newValue}`);

    if (mod.modType === "rate_change") {
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").text("Rate Change Summary:");
      doc.font("Helvetica").text(`  • Old Interest Rate: ${mod.oldValue}`);
      doc.text(`  • New Interest Rate: ${mod.newValue}`);
    } else if (mod.modType === "term_extension") {
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").text("Term Extension Summary:");
      doc.font("Helvetica").text(`  • Original Term: ${mod.oldValue}`);
      doc.text(`  • Extended Term: ${mod.newValue}`);
    } else if (mod.modType === "principal_adjustment") {
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").text("Principal Adjustment Summary:");
      doc.font("Helvetica").text(`  • Current Principal: ${mod.oldValue}`);
      doc.text(`  • Adjusted Principal: ${mod.newValue}`);
    } else if (mod.modType === "forbearance") {
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").text("Forbearance Agreement Summary:");
      doc.font("Helvetica").text(`  • Forbearance Start: ${mod.effectiveDate ? new Date(mod.effectiveDate).toLocaleDateString() : "Effective immediately"}`);
      if (mod.forbearanceEndDate) {
        doc.text(`  • Forbearance End: ${new Date(mod.forbearanceEndDate).toLocaleDateString()}`);
      }
      doc.text("  • During the forbearance period, regular payment obligations are suspended.");
    }

    if (mod.effectiveDate) {
      doc.moveDown(0.3);
      doc.font("Helvetica").text(`Effective Date: ${new Date(mod.effectiveDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`);
    }

    if (mod.reason) {
      doc.moveDown(0.5);
      doc.fontSize(13).font("Helvetica-Bold").text("Reason for Modification");
      doc.moveDown(0.3);
      doc.fontSize(11).font("Helvetica").text(mod.reason);
    }

    doc.moveDown(1);

    // Approval section
    doc.fontSize(13).font("Helvetica-Bold").text("Approval Information");
    doc.moveDown(0.3);
    doc
      .fontSize(11)
      .font("Helvetica")
      .text(`Requested By: ${mod.requestedBy}`)
      .text(`Approved By: ${mod.approvedBy ?? "—"}`)
      .text(`Approved At: ${mod.approvedAt ? new Date(mod.approvedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—"}`);

    doc.moveDown(2);

    // Signature lines
    doc.fontSize(13).font("Helvetica-Bold").text("Signatures");
    doc.moveDown(0.5);
    doc.fontSize(11).font("Helvetica");
    doc.text("Lender Authorized Signature: _______________________________   Date: ____________");
    doc.moveDown(1);
    doc.text("Borrower Signature: _______________________________   Date: ____________");
    doc.moveDown(1);
    doc.text("Co-Borrower Signature (if applicable): _______________________________   Date: ____________");

    doc.moveDown(2);
    doc
      .fontSize(9)
      .fillColor("#666666")
      .text(
        "This Loan Modification Agreement is legally binding once signed by all parties. " +
        "Please retain a copy for your records. This document supersedes any prior verbal or written agreements " +
        "regarding the modified terms.",
        { align: "center" }
      );

    doc.end();
  });
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const loanModificationsRouter = router({
  /**
   * List all modifications for the authenticated tenant.
   * Optionally filter by loanId, modType, and/or status.
   */
  listModifications: protectedProcedure
    .input(
      z.object({
        loanId: z.number().optional(),
        modType: modTypeEnum.optional(),
        status: modStatusEnum.optional(),
        limit: z.number().min(1).max(200).default(50),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const conditions = [eq(loanModifications.tenantId, tenantId)];
      if (input.loanId !== undefined) {
        conditions.push(eq(loanModifications.loanId, input.loanId));
      }
      if (input.modType) {
        conditions.push(eq(loanModifications.modType, input.modType));
      }
      if (input.status) {
        conditions.push(eq(loanModifications.status, input.status));
      }

      const rows = await db
        .select()
        .from(loanModifications)
        .where(and(...conditions))
        .orderBy(desc(loanModifications.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return rows;
    }),

  /**
   * Submit a new modification request.
   */
  createModification: protectedProcedure
    .input(
      z.object({
        loanId: z.number(),
        modType: modTypeEnum,
        fieldName: z.string().min(1).max(100),
        oldValue: z.string().min(1),
        newValue: z.string().min(1),
        effectiveDate: z.string().optional(), // ISO date string
        forbearanceEndDate: z.string().optional(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      // Verify the loan belongs to this tenant
      const [loan] = await db
        .select({ id: loans.id })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const [result] = await db.insert(loanModifications).values({
        loanId: input.loanId,
        tenantId,
        modType: input.modType,
        status: "pending",
        fieldName: input.fieldName,
        oldValue: input.oldValue,
        newValue: input.newValue,
        effectiveDate: input.effectiveDate ? new Date(input.effectiveDate) : null,
        forbearanceEndDate: input.forbearanceEndDate ? new Date(input.forbearanceEndDate) : null,
        reason: input.reason ?? null,
        requestedBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
      });

      const insertId = (result as any).insertId as number;
      const [created] = await db
        .select()
        .from(loanModifications)
        .where(eq(loanModifications.id, insertId))
        .limit(1);

      return created;
    }),

  /**
   * Update the status of a modification (approve / reject / withdraw).
   */
  updateModificationStatus: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["approved", "rejected", "withdrawn"]),
        rejectionReason: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantId)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });
      if (mod.status !== "pending") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only pending modifications can be updated" });
      }

      await db
        .update(loanModifications)
        .set({
          status: input.status,
          approvedBy: input.status === "approved" ? (ctx.user.name ?? ctx.user.email ?? "Unknown") : null,
          approvedAt: input.status === "approved" ? new Date() : null,
          rejectionReason: input.status === "rejected" ? (input.rejectionReason ?? null) : null,
        })
        .where(eq(loanModifications.id, input.id));

      const [updated] = await db
        .select()
        .from(loanModifications)
        .where(eq(loanModifications.id, input.id))
        .limit(1);

      return updated;
    }),

  /**
   * Apply an approved modification to the loans table and write a history entry.
   */
  applyModification: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantId)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });
      if (mod.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only approved modifications can be applied" });
      }

      // Map fieldName to the loans table column
      const fieldMap: Record<string, keyof typeof loans.$inferSelect> = {
        interestRate: "interestRate",
        termMonths: "termMonths",
        currentPrincipal: "currentPrincipal",
        maturityDate: "maturityDate",
        originalPrincipal: "originalPrincipal",
      };

      const loanField = fieldMap[mod.fieldName];
      if (loanField) {
        // Build a type-safe update payload using a switch on the known fields
        const numericValue = parseFloat(mod.newValue);
        const safeNum = isNaN(numericValue) ? 0 : numericValue;
        switch (loanField) {
          case "interestRate":
            await db.update(loans).set({ interestRate: String(mod.newValue) }).where(and(eq(loans.id, mod.loanId), eq(loans.tenantId, tenantId)));
            break;
          case "termMonths":
            await db.update(loans).set({ termMonths: safeNum }).where(and(eq(loans.id, mod.loanId), eq(loans.tenantId, tenantId)));
            break;
          case "currentPrincipal":
            await db.update(loans).set({ currentPrincipal: String(mod.newValue) }).where(and(eq(loans.id, mod.loanId), eq(loans.tenantId, tenantId)));
            break;
          case "originalPrincipal":
            await db.update(loans).set({ originalPrincipal: String(mod.newValue) }).where(and(eq(loans.id, mod.loanId), eq(loans.tenantId, tenantId)));
            break;
          case "maturityDate":
            await db.update(loans).set({ maturityDate: new Date(mod.newValue) }).where(and(eq(loans.id, mod.loanId), eq(loans.tenantId, tenantId)));
            break;
          default:
            break;
        }
      }

      // Write immutable history entry
      await db.insert(modificationHistory).values({
        loanId: mod.loanId,
        modificationId: mod.id,
        tenantId,
        fieldName: mod.fieldName,
        oldValue: mod.oldValue,
        newValue: mod.newValue,
        changedBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
        notes: mod.reason ?? null,
      });

      return { success: true, loanId: mod.loanId };
    }),

  /**
   * Get the modification history ledger for a specific loan.
   */
  getModificationHistory: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const rows = await db
        .select()
        .from(modificationHistory)
        .where(
          and(
            eq(modificationHistory.loanId, input.loanId),
            eq(modificationHistory.tenantId, tenantId)
          )
        )
        .orderBy(desc(modificationHistory.changedAt));

      return rows;
    }),

  /**
   * Generate a PDF modification agreement for a given modification.
   * Stores the PDF in S3 and updates the pdfUrl on the record.
   */
  generateModificationPdf: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantId)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });

      // Fetch loan info for the PDF
      const [loan] = await db
        .select({ loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName })
        .from(loans)
        .where(eq(loans.id, mod.loanId))
        .limit(1);

      const pdfBuffer = await generateModificationPdfBuffer({
        id: mod.id,
        modType: mod.modType,
        fieldName: mod.fieldName,
        oldValue: mod.oldValue,
        newValue: mod.newValue,
        effectiveDate: mod.effectiveDate,
        forbearanceEndDate: mod.forbearanceEndDate,
        reason: mod.reason,
        requestedBy: mod.requestedBy,
        approvedBy: mod.approvedBy,
        approvedAt: mod.approvedAt,
        loanNumber: loan?.loanNumber ?? undefined,
        borrowerName: loan ? `${loan.borrowerFirstName} ${loan.borrowerLastName}` : undefined,
      });

      const fileKey = `loan-modifications/${tenantId}/${mod.loanId}-mod-${mod.id}-${Date.now()}.pdf`;
      const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      await db
        .update(loanModifications)
        .set({ pdfUrl, pdfGeneratedAt: new Date() })
        .where(eq(loanModifications.id, mod.id));

      return { pdfUrl };
    }),
});
