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
import { loanModifications, modificationHistory, loans, tenants, tenantSettings, borrowerActivityLog } from "../../drizzle/schema";
import { eq, and, desc, inArray, sql } from "drizzle-orm";
import { storagePut } from "../storage";
import { sendEmail } from "../_core/email";
import { notifyOwner } from "../_core/notification";
import { randomUUID } from "crypto";

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const modTypeEnum = z.enum([
  "rate_change",
  "term_extension",
  "payment_modification",
  "forbearance",
  "deferment",
  "refinance",
  "restructure",
]);

const modStatusEnum = z.enum(["draft", "pending_approval", "approved", "rejected", "active", "completed", "cancelled"]);

// ─── PDF generation helper ────────────────────────────────────────────────────

async function generateModificationPdfBuffer(mod: {
  id: string;
  modType: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  effectiveDate?: string | null;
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
      payment_modification: "Payment Modification",
      forbearance: "Forbearance Agreement",
      deferment: "Deferment",
      refinance: "Refinance",
      restructure: "Restructure",
    };
    const typeLabel = typeLabels[mod.modType] ?? "Loan Modification";

    doc.fontSize(16).font("Helvetica-Bold").text(typeLabel);
    doc.moveDown(0.5);

    if (mod.loanNumber) {
      doc.fontSize(11).font("Helvetica").text(`Loan Number: ${mod.loanNumber}`);
    }
    if (mod.borrowerName) {
      doc.font("Helvetica").text(`Borrower: ${mod.borrowerName}`);
    }
    if (mod.tenantName) {
      doc.font("Helvetica").text(`Lender: ${mod.tenantName}`);
    }
    doc.moveDown(1);

    doc.fontSize(13).font("Helvetica-Bold").text("Modification Details");
    doc.moveDown(0.3);
    doc.fontSize(11).font("Helvetica");
    doc.text(`Field Modified: ${mod.fieldName}`);
    doc.text(`Previous Value: ${mod.oldValue ?? "—"}`);
    doc.text(`New Value: ${mod.newValue ?? "—"}`);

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

      const tenantIdStr = String(tenantId);
      const conditions = [eq(loanModifications.tenantId, tenantIdStr)];
      if (input.loanId !== undefined) {
        conditions.push(eq(loanModifications.loanId, String(input.loanId)));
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
   * Upload a supporting document for a modification request.
   * Accepts base64-encoded file content and stores it in S3.
   */
  uploadSupportingDoc: protectedProcedure
    .input(
      z.object({
        modificationId: z.string(),
        fileName: z.string().min(1).max(255),
        fileBase64: z.string().min(1),
        mimeType: z.string().default("application/octet-stream"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      // Verify modification belongs to this tenant
      const [mod] = await db
        .select({ id: loanModifications.id })
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.modificationId), eq(loanModifications.tenantId, String(tenantId))))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });
      // Upload to S3
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const ext = input.fileName.split(".").pop() ?? "bin";
      const fileKey = `mod-docs/${tenantId}/${input.modificationId}-${Date.now()}.${ext}`;
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      // Update the modification record
      await db
        .update(loanModifications)
        .set({ supportingDocUrl: url, supportingDocName: input.fileName })
        .where(eq(loanModifications.id, input.modificationId));
      return { url, fileName: input.fileName };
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
        effectiveDate: z.string(), // ISO date string - required
        forbearanceEndDate: z.string().optional(),
        reason: z.string().optional(),
        expiresInDays: z.number().int().min(1).max(365).optional(), // days until auto-reject
        expiresAt: z.string().optional(), // explicit ISO date string override
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const tenantIdStr = String(tenantId);
      const loanIdStr = String(input.loanId);

      // Verify the loan belongs to this tenant
      const [loan] = await db
        .select({
          id: loans.id,
          interestRate: loans.interestRate,
          termMonths: loans.termMonths,
          currentPrincipal: loans.currentPrincipal,
          propertyValue: loans.propertyValue,
        })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // ── Compliance checks ───────────────────────────────────────────────────
      if (input.modType === "rate_change" && input.fieldName === "interestRate") {
        const newRate = parseFloat(input.newValue);
        if (!isNaN(newRate)) {
          if (newRate > 30) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Proposed rate ${newRate}% exceeds the maximum allowable rate of 30%. Please review the modification.`,
            });
          }
          if (newRate < 0) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Interest rate cannot be negative." });
          }
        }
      }
      if (input.modType === "term_extension" && input.fieldName === "termMonths") {
        const newTerm = parseInt(input.newValue, 10);
        if (!isNaN(newTerm)) {
          if (newTerm > 360) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Proposed term of ${newTerm} months exceeds the maximum of 360 months (30 years).`,
            });
          }
          if (newTerm < 1) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Term must be at least 1 month." });
          }
        }
      }
      // LTV compliance check for principal adjustments
      if (input.fieldName === "currentPrincipal" && loan.propertyValue) {
        const newPrincipal = parseFloat(input.newValue);
        const propVal = parseFloat(String(loan.propertyValue));
        if (!isNaN(newPrincipal) && !isNaN(propVal) && propVal > 0) {
          const newLtv = (newPrincipal / propVal) * 100;
          if (newLtv > 90) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Proposed modification results in LTV of ${newLtv.toFixed(1)}%, which exceeds the maximum of 90%.`,
            });
          }
        }
      }

      // Compute expiresAt: explicit date > expiresInDays > tenant setting > global default 30 days
      let expiresAt: Date;
      if (input.expiresAt) {
        expiresAt = new Date(input.expiresAt);
      } else if (input.expiresInDays != null) {
        expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
      } else {
        // Fall back to per-type tenant setting, then global tenant setting, then 30 days
        const [tSettings] = await db
          .select({
            modificationExpiryDays: tenantSettings.modificationExpiryDays,
            modExpiryRateChange: tenantSettings.modExpiryRateChange,
            modExpiryTermExtension: tenantSettings.modExpiryTermExtension,
            modExpiryForbearance: tenantSettings.modExpiryForbearance,
          })
          .from(tenantSettings)
          .where(eq(tenantSettings.tenantId, tenantId))
          .limit(1);

        const perTypeMap: Record<string, number | null> = {
          rate_change: tSettings?.modExpiryRateChange ?? null,
          term_extension: tSettings?.modExpiryTermExtension ?? null,
          forbearance: tSettings?.modExpiryForbearance ?? null,
        };
        const days = perTypeMap[input.modType] ?? tSettings?.modificationExpiryDays ?? 30;
        expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      }

      const newId = randomUUID();
      await db.insert(loanModifications).values({
        id: newId,
        loanId: loanIdStr,
        tenantId: tenantIdStr,
        modType: input.modType,
        status: "pending_approval",
        fieldName: input.fieldName,
        oldValue: input.oldValue,
        newValue: input.newValue,
        effectiveDate: input.effectiveDate,
        forbearanceEndDate: input.forbearanceEndDate ? new Date(input.forbearanceEndDate) : null,
        reason: input.reason ?? null,
        requestedBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
        expiresAt,
      });

      const [created] = await db
        .select()
        .from(loanModifications)
        .where(eq(loanModifications.id, newId))
        .limit(1);

      return created;
    }),

  /**
   * Update the status of a modification (approve / reject / cancel).
   */
  updateModificationStatus: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.enum(["approved", "rejected", "cancelled"]),
        rejectionReason: z.string().optional(),
      }).superRefine((val, ctx) => {
        if (val.status === "rejected" && (!val.rejectionReason || val.rejectionReason.trim().length === 0)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Rejection reason is required when rejecting a modification.",
            path: ["rejectionReason"],
          });
        }
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const tenantIdStr = String(tenantId);
      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantIdStr)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });
      if (mod.status !== "pending_approval") {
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

      // ── Email notifications ──────────────────────────────────────────────
      try {
        const loanId = parseInt(mod.loanId, 10);
        const [loan] = await db
          .select()
          .from(loans)
          .where(eq(loans.id, loanId))
          .limit(1);
        const [tenant] = await db
          .select({ name: tenants.name })
          .from(tenants)
          .where(eq(tenants.id, tenantId))
          .limit(1);
        const lenderName = tenant?.name ?? "Your Lender";
        const borrowerName = loan ? `${loan.borrowerFirstName} ${loan.borrowerLastName}` : "Borrower";
        const statusLabel = input.status.charAt(0).toUpperCase() + input.status.slice(1);
        const typeLabel = {
          rate_change: "Interest Rate Change",
          term_extension: "Term Extension",
          payment_modification: "Payment Modification",
          forbearance: "Forbearance Agreement",
          deferment: "Deferment",
          refinance: "Refinance",
          restructure: "Restructure",
        }[mod.modType] ?? mod.modType;

        if (loan?.borrowerEmail) {
          await sendEmail({
            to: loan.borrowerEmail,
            subject: `Loan Modification ${statusLabel} — ${typeLabel}`,
            html: `
              <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                <h2 style="color:${input.status === 'approved' ? '#15803d' : input.status === 'rejected' ? '#b91c1c' : '#92400e'}">
                  Modification ${statusLabel}
                </h2>
                <p>Dear ${borrowerName},</p>
                <p>Your loan modification request (<strong>${typeLabel}</strong>) for loan <strong>#${mod.loanId}</strong> has been <strong>${input.status}</strong> by ${lenderName}.</p>
                ${input.status === 'rejected' && input.rejectionReason ? `<p><strong>Reason:</strong> ${input.rejectionReason}</p>` : ''}
                <p>Field: <strong>${mod.fieldName}</strong> &mdash; from <strong>${mod.oldValue}</strong> to <strong>${mod.newValue}</strong></p>
                <p>If you have questions, please contact ${lenderName} directly.</p>
              </div>
            `,
          });
        }

        await notifyOwner({
          title: `Modification #${mod.id} ${statusLabel}`,
          content: `${typeLabel} for Loan #${mod.loanId} (${borrowerName}) was ${input.status} by ${ctx.user.name ?? ctx.user.email ?? "a user"}.${input.status === 'rejected' && input.rejectionReason ? ` Reason: ${input.rejectionReason}` : ''}`,
        });
      } catch {
        // Notification failures are non-fatal
      }

      // Write activity log for the borrower portal
      if (input.status === "approved" || input.status === "rejected") {
        const loanIdNum = parseInt(mod.loanId, 10);
        if (!isNaN(loanIdNum)) {
          const typeLabel = {
            rate_change: "Interest Rate Change",
            term_extension: "Term Extension",
            payment_modification: "Payment Modification",
            forbearance: "Forbearance Agreement",
            deferment: "Deferment",
            refinance: "Refinance",
            restructure: "Restructure",
          }[mod.modType] ?? mod.modType;
          await db.insert(borrowerActivityLog).values({
            loanId: loanIdNum,
            tenantId: tenantId!,
            eventType: `modification_${input.status}`,
            description: `${typeLabel} — ${input.status === "approved" ? "Approved" : "Rejected"} by your lender`,
          }).catch(() => {/* non-critical */});
        }
      }

      return updated;
    }),

  /**
   * Apply an approved modification to the loans table and write a history entry.
   */
  applyModification: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const tenantIdStr = String(tenantId);
      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantIdStr)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });
      if (mod.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only approved modifications can be applied" });
      }

      const loanId = parseInt(mod.loanId, 10);

      // Map fieldName to the loans table column
      const fieldMap: Record<string, string> = {
        interestRate: "interestRate",
        termMonths: "termMonths",
        currentPrincipal: "currentPrincipal",
        maturityDate: "maturityDate",
        originalPrincipal: "originalPrincipal",
      };

      const loanField = fieldMap[mod.fieldName];
      if (loanField) {
        const numericValue = parseFloat(mod.newValue ?? "0");
        const safeNum = isNaN(numericValue) ? 0 : numericValue;
        switch (loanField) {
          case "interestRate": {
            // Strip % sign if present, then parse as decimal
            // DB stores as decimal(6,4) e.g. 0.0900 for 9%
            const rateStr = (mod.newValue ?? "0").replace(/%$/, "").trim();
            const rateNum = parseFloat(rateStr);
            const rateDecimal = isNaN(rateNum) ? 0 : rateNum;
            await db.update(loans).set({ interestRate: rateDecimal }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
            break;
          }
          case "termMonths":
            await db.update(loans).set({ termMonths: safeNum }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
            break;
          case "currentPrincipal":
            await db.update(loans).set({ currentPrincipal: safeNum }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
            break;
          case "originalPrincipal":
            await db.update(loans).set({ originalPrincipal: safeNum }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
            break;
          case "maturityDate":
            await db.update(loans).set({ maturityDate: new Date(mod.newValue ?? "") }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
            break;
          default:
            break;
        }
      }

      // Mark as completed
      await db.update(loanModifications).set({ status: "completed" }).where(eq(loanModifications.id, mod.id));

      // Write immutable history entry
      await db.insert(modificationHistory).values({
        loanId,
        modificationId: mod.id,
        tenantId,
        fieldName: mod.fieldName,
        oldValue: mod.oldValue ?? "",
        newValue: mod.newValue ?? "",
        changedBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
        notes: mod.reason ?? null,
      });

      return { success: true, loanId };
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
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const tenantIdStr = String(tenantId);
      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(eq(loanModifications.id, input.id), eq(loanModifications.tenantId, tenantIdStr)))
        .limit(1);
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Modification not found" });

      const loanId = parseInt(mod.loanId, 10);
      const [loan] = await db
        .select({ loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName })
        .from(loans)
        .where(eq(loans.id, loanId))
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

  /**
   * Return the count of pending modifications for the current tenant.
   * Used by the sidebar badge.
   */
  getPendingCount: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
    const tenantId = ctx.user.tenantId;
    if (!tenantId) return { count: 0 };
    const tenantIdStr = String(tenantId);
    const rows = await db
      .select({ id: loanModifications.id })
      .from(loanModifications)
      .where(and(eq(loanModifications.tenantId, tenantIdStr), eq(loanModifications.status, "pending_approval")));
    return { count: rows.length };
  }),

  /**
   * Bulk approve a list of pending modifications by ID.
   * Each approved modification is immediately applied to the loan.
   */
  bulkApproveModifications: protectedProcedure
    .input(z.object({ ids: z.array(z.string()).min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });
      const tenantIdStr = String(tenantId);
      const approverName = ctx.user.name ?? ctx.user.email ?? 'Unknown';
      const now = new Date();
      let applied = 0;
      let skipped = 0;

      const mods = await db
        .select()
        .from(loanModifications)
        .where(and(
          eq(loanModifications.tenantId, tenantIdStr),
          inArray(loanModifications.id, input.ids),
        ));

      for (const mod of mods) {
        if (mod.status !== 'pending_approval') { skipped++; continue; }
        try {
          await db.update(loanModifications).set({
            status: 'approved',
            approvedBy: approverName,
            approvedAt: now,
          }).where(eq(loanModifications.id, mod.id));

          const loanId = parseInt(mod.loanId, 10);
          const fieldMap: Record<string, string> = {
            interestRate: 'interestRate',
            termMonths: 'termMonths',
            currentPrincipal: 'currentPrincipal',
            maturityDate: 'maturityDate',
            originalPrincipal: 'originalPrincipal',
          };
          const loanField = fieldMap[mod.fieldName];
          if (loanField) {
            const numericValue = parseFloat(mod.newValue ?? "0");
            const safeNum = isNaN(numericValue) ? 0 : numericValue;
            switch (loanField) {
              case 'interestRate':
                await db.update(loans).set({ interestRate: String(mod.newValue) }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
                break;
              case 'termMonths':
                await db.update(loans).set({ termMonths: safeNum }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
                break;
              case 'currentPrincipal':
                await db.update(loans).set({ currentPrincipal: String(mod.newValue) }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
                break;
              case 'originalPrincipal':
                await db.update(loans).set({ originalPrincipal: String(mod.newValue) }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
                break;
              case 'maturityDate':
                await db.update(loans).set({ maturityDate: new Date(mod.newValue ?? "") }).where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));
                break;
            }
          }

          await db.update(loanModifications).set({ status: 'completed' }).where(eq(loanModifications.id, mod.id));

          await db.insert(modificationHistory).values({
            loanId,
            modificationId: mod.id,
            tenantId,
            fieldName: mod.fieldName,
            oldValue: mod.oldValue ?? "",
            newValue: mod.newValue ?? "",
            changedBy: approverName,
            notes: mod.reason ?? null,
          });

          applied++;
        } catch {
          skipped++;
        }
      }

      return { applied, skipped };
    }),

  /**
   * Bulk extend the expiresAt date for multiple pending_approval modifications.
   * Adds `extensionDays` (default 30) to the current expiresAt (or from now if null).
   */
  bulkExtendExpiry: protectedProcedure
    .input(z.object({
      ids: z.array(z.string()).min(1).max(100),
      extensionDays: z.number().int().min(1).max(365).default(30),
      notes: z.string().max(200).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });
      const tenantIdStr = String(tenantId);
      const extenderName = ctx.user.name ?? ctx.user.email ?? 'Unknown';
      const now = new Date();
      let extended = 0;
      let skipped = 0;

      const mods = await db
        .select()
        .from(loanModifications)
        .where(and(
          eq(loanModifications.tenantId, tenantIdStr),
          inArray(loanModifications.id, input.ids),
        ));

      for (const mod of mods) {
        if (mod.status !== 'pending_approval') { skipped++; continue; }
        try {
          // Extend from current expiresAt if set, otherwise from now
          const baseDate = mod.expiresAt ? new Date(mod.expiresAt) : now;
          const newExpiresAt = new Date(baseDate.getTime() + input.extensionDays * 24 * 60 * 60 * 1000);

          await db.update(loanModifications)
            .set({ expiresAt: newExpiresAt })
            .where(eq(loanModifications.id, mod.id));

          // Record history entry for audit trail
          await db.insert(modificationHistory).values({
            loanId: parseInt(mod.loanId, 10),
            modificationId: mod.id,
            tenantId,
            fieldName: 'expiresAt',
            oldValue: mod.expiresAt ? new Date(mod.expiresAt).toISOString() : null,
            newValue: newExpiresAt.toISOString(),
            changedBy: extenderName,
            changedAt: now,
            notes: input.notes
              ? `${input.notes} (extended by ${input.extensionDays}d)`
              : `Expiry extended by ${input.extensionDays} day(s).`,
          });

          // Notify borrower via email (fire-and-forget)
          try {
            const loanRow = await db
              .select({
                borrowerEmail: loans.borrowerEmail,
                borrowerFirstName: loans.borrowerFirstName,
                borrowerLastName: loans.borrowerLastName,
                loanNumber: loans.loanNumber,
              })
              .from(loans)
              .where(eq(loans.id, parseInt(mod.loanId, 10)))
              .limit(1)
              .then((r) => r[0] ?? null);

            if (loanRow?.borrowerEmail) {
              const borrowerName = `${loanRow.borrowerFirstName ?? ''} ${loanRow.borrowerLastName ?? ''}`.trim() || 'Borrower';
              const typeLabel = (mod.modificationType ?? 'Modification').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
              const newDeadline = newExpiresAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
              await sendEmail({
                to: loanRow.borrowerEmail,
                subject: `Your Loan Modification Request Deadline Has Been Extended`,
                html: `
                  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
                    <h2 style="color:#b45309;">Modification Deadline Extended</h2>
                    <p>Dear ${borrowerName},</p>
                    <p>Your <strong>${typeLabel}</strong> request for loan <strong>#${loanRow.loanNumber ?? mod.loanId}</strong> has had its review deadline extended.</p>
                    <table style="border-collapse:collapse;width:100%;margin:16px 0;">
                      <tr><td style="padding:8px;background:#fef3c7;font-weight:bold;">New Deadline</td><td style="padding:8px;background:#fef3c7;">${newDeadline}</td></tr>
                      <tr><td style="padding:8px;">Extended By</td><td style="padding:8px;">${input.extensionDays} day(s)</td></tr>
                      ${input.notes ? `<tr><td style="padding:8px;">Note</td><td style="padding:8px;">${input.notes}</td></tr>` : ''}
                    </table>
                    <p>Your request remains under review. You will be notified once a decision is made.</p>
                    <p style="color:#6b7280;font-size:12px;">This is an automated notification from your lender.</p>
                  </div>
                `,
              });
            }
          } catch {
            // Email failure should not block the extension
          }

          extended++;
        } catch {
          skipped++;
        }
      }

      return { extended, skipped };
    }),

  /**
   * Fetch the extension history for a specific modification.
   * Returns all modificationHistory rows where fieldName = 'expiresAt',
   * ordered newest-first, for display in the approval drawer's Extension History section.
   */
  getModificationExtensionHistory: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });

      const rows = await db
        .select()
        .from(modificationHistory)
        .where(
          and(
            eq(modificationHistory.modificationId, input.modificationId),
            eq(modificationHistory.tenantId, tenantId),
            eq(modificationHistory.fieldName, 'expiresAt'),
          )
        )
        .orderBy(desc(modificationHistory.changedAt));

      return rows;
    }),

  /**
   * Return a map of modificationId → extensionCount for a batch of IDs.
   * Used by the list view to show a "N extensions" chip on each row.
   */
  getExtensionCounts: protectedProcedure
    .input(z.object({ ids: z.array(z.string()).min(1).max(200) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });

      const rows = await db
        .select({
          modificationId: modificationHistory.modificationId,
          count: sql<number>`COUNT(*)`,
        })
        .from(modificationHistory)
        .where(
          and(
            eq(modificationHistory.tenantId, tenantId),
            inArray(modificationHistory.modificationId, input.ids),
            eq(modificationHistory.fieldName, 'expiresAt'),
          )
        )
        .groupBy(modificationHistory.modificationId);

      // Return as a plain object map: { [modificationId]: count }
      const result: Record<string, number> = {};
      for (const row of rows) {
        if (row.modificationId) result[row.modificationId] = Number(row.count);
      }
      return result;
    }),

  /**
   * Snooze (extend) a single modification's expiresAt by 7, 14, or 30 days.
   * Designed for the row-level action menu in the Loan Modifications table.
   */
  snoozeModificationExpiry: protectedProcedure
    .input(z.object({
      id: z.string().min(1),
      days: z.union([z.literal(7), z.literal(14), z.literal(30)]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });
      const tenantIdStr = String(tenantId);
      const actorName = ctx.user.name ?? ctx.user.email ?? 'Unknown';

      const [mod] = await db
        .select()
        .from(loanModifications)
        .where(and(
          eq(loanModifications.id, input.id),
          eq(loanModifications.tenantId, tenantIdStr),
        ))
        .limit(1);

      if (!mod) throw new TRPCError({ code: 'NOT_FOUND', message: 'Modification not found' });
      if (mod.status !== 'pending_approval') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Only pending_approval modifications can be snoozed' });
      }

      const now = new Date();
      const baseDate = mod.expiresAt ? new Date(mod.expiresAt) : now;
      const newExpiresAt = new Date(baseDate.getTime() + input.days * 24 * 60 * 60 * 1000);

      await db.update(loanModifications)
        .set({ expiresAt: newExpiresAt })
        .where(eq(loanModifications.id, mod.id));

      // Audit trail
      await db.insert(modificationHistory).values({
        loanId: parseInt(mod.loanId, 10),
        modificationId: mod.id,
        tenantId,
        fieldName: 'expiresAt',
        oldValue: mod.expiresAt ? new Date(mod.expiresAt).toISOString() : null,
        newValue: newExpiresAt.toISOString(),
        changedBy: actorName,
        changedAt: now,
        notes: `Expiry snoozed by ${input.days} day(s) via row action.`,
      });

      return {
        id: mod.id,
        newExpiresAt: newExpiresAt.toISOString(),
        snoozedDays: input.days,
      };
    }),
});
