import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";
import { protectedProcedure, router } from "../_core/trpc";
import { notifyOwner } from "../_core/notification";
import { sendEmail } from "../_core/email";
import { getDb } from "../db";
import { storagePut } from "../storage";
import { loans, brokers, brokerDealSubmissions, drawAttachments, drawScheduleTemplates, constructionDraws, deals, users, drawStatusHistory, tenantSettings, drawComments, drawCommentReactions } from "../../drizzle/schema";
import { eq, and, desc, asc, sql, inArray } from "drizzle-orm";
import {
  createDraw,
  getDrawById,
  listDrawsByLoan,
  updateDraw,
  getDrawStats,
  getNextDrawNumber,
} from "../constructionDraws.db";
import {
  getLoanById,
  createTransaction,
  createLedgerEntry,
  updateLoan,
} from "../servicing.db";

// ─── Construction product types that support draws ────────────────────────────
const CONSTRUCTION_PRODUCT_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];

function parseDecimal(val: string | null | undefined): number {
  return parseFloat(val ?? "0") || 0;
}

// ─── Draw status notification helper ────────────────────────────────────────
async function sendDrawStatusNotification(opts: {
  loanId: number;
  tenantId: number;
  drawNumber: number;
  requestedAmount: string | null;
  newStatus: string;
  borrowerName: string;
  loanNumber: string;
  notes?: string | null;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  // Look up deal for this loan to get assignedLO and assignedUW
  const loanRows = await db
    .select({ dealId: loans.dealId })
    .from(loans)
    .where(eq(loans.id, opts.loanId))
    .limit(1);
  const dealId = loanRows[0]?.dealId;
  if (!dealId) return;
  const dealRows = await db
    .select({ assignedLO: deals.assignedLO, assignedUW: deals.assignedUW })
    .from(deals)
    .where(eq(deals.id, dealId))
    .limit(1);
  const deal = dealRows[0];
  if (!deal) return;
  const assigneeIds = [deal.assignedLO, deal.assignedUW].filter((id): id is number => !!id);
  if (!assigneeIds.length) return;
  const assignees = await db
    .select({ id: users.id, name: users.name, email: users.email, drawEmailNotificationsEnabled: users.drawEmailNotificationsEnabled })
    .from(users)
    .where(inArray(users.id, assigneeIds));
  const STATUS_LABELS: Record<string, string> = {
    submitted: "Submitted for Review",
    under_review: "Under Review",
    approved: "Approved",
    disbursed: "Disbursed",
    rejected: "Rejected",
  };
  const statusLabel = STATUS_LABELS[opts.newStatus] ?? opts.newStatus;
  const amount = parseDecimal(opts.requestedAmount);
  const amountStr = amount.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const subject = `Draw #${opts.drawNumber} — ${statusLabel} | Loan ${opts.loanNumber}`;
  const notesHtml = opts.notes ? `<p style="color:#374151;margin:12px 0 0;"><strong>Notes:</strong> ${opts.notes}</p>` : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:0;">
  <div style="max-width:600px;margin:32px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08);">
    <div style="background:#1e3a5f;padding:20px 28px;">
      <h1 style="color:#fff;margin:0;font-size:18px;">🏗️ Construction Draw Update</h1>
    </div>
    <div style="padding:24px 28px;">
      <p style="color:#374151;margin:0 0 16px;">A construction draw has been updated:</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
        <tr><td style="padding:7px 12px;background:#f3f4f6;font-weight:600;width:40%;">Draw</td><td style="padding:7px 12px;border-bottom:1px solid #e5e7eb;">#${opts.drawNumber}</td></tr>
        <tr><td style="padding:7px 12px;background:#f3f4f6;font-weight:600;">Loan</td><td style="padding:7px 12px;border-bottom:1px solid #e5e7eb;">${opts.loanNumber}</td></tr>
        <tr><td style="padding:7px 12px;background:#f3f4f6;font-weight:600;">Borrower</td><td style="padding:7px 12px;border-bottom:1px solid #e5e7eb;">${opts.borrowerName}</td></tr>
        <tr><td style="padding:7px 12px;background:#f3f4f6;font-weight:600;">Amount</td><td style="padding:7px 12px;border-bottom:1px solid #e5e7eb;">${amountStr}</td></tr>
        <tr><td style="padding:7px 12px;background:#f3f4f6;font-weight:600;">New Status</td><td style="padding:7px 12px;"><strong style="color:#1e3a5f;">${statusLabel}</strong></td></tr>
      </table>
      ${notesHtml}
    </div>
    <div style="background:#f9fafb;padding:14px 28px;border-top:1px solid #e5e7eb;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">LendAutomate — Private Lending Platform. Log in to review the draw.</p>
    </div>
  </div>
</body></html>`;
  for (const assignee of assignees) {
    if (assignee.email && assignee.drawEmailNotificationsEnabled !== false) {
      await sendEmail({ to: assignee.email, subject, html });
    }
  }
}
// ─── Record a status-history entry ───────────────────────────────────────────
async function recordStatusHistory(opts: {
  drawId: number;
  loanId: number;
  tenantId: number;
  fromStatus: string | null;
  toStatus: string;
  changedBy: number | null;
  changedByName: string | null;
  notes?: string | null;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(drawStatusHistory).values({
    drawId: opts.drawId,
    loanId: opts.loanId,
    tenantId: opts.tenantId,
    fromStatus: opts.fromStatus,
    toStatus: opts.toStatus,
    changedBy: opts.changedBy,
    changedByName: opts.changedByName,
    notes: opts.notes ?? null,
    changedAt: new Date(),
  });
}

function isConstructionLoan(productType: string | null | undefined): boolean {
  return CONSTRUCTION_PRODUCT_TYPES.includes(productType ?? "");
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const drawsRouter = router({

  // ── List draws + stats for a loan ──────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      const [draws, stats] = await Promise.all([
        listDrawsByLoan(input.loanId, tenantId),
        getDrawStats(input.loanId, tenantId),
      ]);
      return { draws, stats, isConstructionLoan: isConstructionLoan(loan.productType) };
    }),

  // ── Get stats only ─────────────────────────────────────────────────────────
  getStats: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return getDrawStats(input.loanId, tenantId);
    }),

  // ── Create a new draw request ───────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      requestedAmount: z.number().positive(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // Validate construction loan
      if (!isConstructionLoan(loan.productType)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Draw requests are only available for construction/rehab loans" });
      }

      const stats = await getDrawStats(input.loanId, tenantId);

      // Validate holdback balance
      if (stats.holdbackBalance <= 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No holdback balance remaining" });
      }
      if (input.requestedAmount > stats.holdbackBalance) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Requested amount ($${input.requestedAmount.toFixed(2)}) exceeds remaining holdback ($${stats.holdbackBalance.toFixed(2)})`,
        });
      }

      // Validate draw count limit
      if (stats.maxDraws !== null && stats.drawCount >= stats.maxDraws) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maximum number of draws (${stats.maxDraws}) already reached`,
        });
      }

      const drawNumber = await getNextDrawNumber(input.loanId, tenantId);
      const drawId = await createDraw({
        loanId: input.loanId,
        dealId: loan.dealId!,
        tenantId,
        drawNumber,
        requestedAmount: String(input.requestedAmount),
        status: "draft",
        requestedDate: new Date(),
        notes: input.notes ?? null,
      });

      // Notify owner
      await notifyOwner({
        title: "New Draw Request Created",
        content: `Draw #${drawNumber} for $${input.requestedAmount.toLocaleString()} created on loan ${loan.loanNumber}.`,
      });

      return { drawId, drawNumber };
    }),

  // ── Submit draw for review ──────────────────────────────────────────────────
  submitForReview: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (draw.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot submit a draw in '${draw.status}' status` });
      }
       await updateDraw(input.drawId, tenantId, { status: "submitted" });
      await recordStatusHistory({ drawId: input.drawId, loanId: draw.loanId, tenantId, fromStatus: draw.status, toStatus: "submitted", changedBy: ctx.user.id, changedByName: ctx.user.name ?? null });
      // Notify lender/admin
      await notifyOwner({
        title: "Draw Submitted for Review",
        content: `Draw #${draw.drawNumber} ($${parseDecimal(draw.requestedAmount).toLocaleString()}) has been submitted for review.`,
      });
      // Notify assigned LO/UW
      const submitLoan = await getLoanById(draw.loanId, tenantId);
      if (submitLoan) {
        await sendDrawStatusNotification({
          loanId: draw.loanId, tenantId, drawNumber: draw.drawNumber,
          requestedAmount: draw.requestedAmount, newStatus: "submitted",
          borrowerName: `${submitLoan.borrowerFirstName} ${submitLoan.borrowerLastName}`,
          loanNumber: submitLoan.loanNumber,
        });
      }
      return { success: true };
    }),
  // ── Record inspectionon ───────────────────────────────────────────────────────
  updateInspection: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      inspectionDate: z.string().datetime(),
      inspectorName: z.string().max(200),
      inspectorReport: z.string().max(5000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot record inspection on a draw in '${draw.status}' status` });
      }
       await updateDraw(input.drawId, tenantId, {
        inspectionDate: new Date(input.inspectionDate),
        inspectorName: input.inspectorName,
        inspectorReport: input.inspectorReport ?? null,
        status: "under_review",
      });
      await recordStatusHistory({ drawId: input.drawId, loanId: draw.loanId, tenantId, fromStatus: draw.status, toStatus: "under_review", changedBy: ctx.user.id, changedByName: ctx.user.name ?? null, notes: input.inspectorReport });
      // Notify assigned LO/UW
      const inspLoan = await getLoanById(draw.loanId, tenantId);
      if (inspLoan) {
        await sendDrawStatusNotification({
          loanId: draw.loanId, tenantId, drawNumber: draw.drawNumber,
          requestedAmount: draw.requestedAmount, newStatus: "under_review",
          borrowerName: `${inspLoan.borrowerFirstName} ${inspLoan.borrowerLastName}`,
          loanNumber: inspLoan.loanNumber,
          notes: input.inspectorReport,
        });
      }
      return { success: true };
    }),
  // ── Approve draw ────────────────────────────────────────────────────────────
  approve: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      approvedAmount: z.number().positive(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot approve a draw in '${draw.status}' status` });
      }
      const requested = parseDecimal(draw.requestedAmount);
      if (input.approvedAmount > requested) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Approved amount ($${input.approvedAmount.toFixed(2)}) cannot exceed requested amount ($${requested.toFixed(2)})`,
        });
      }
      await updateDraw(input.drawId, tenantId, {
        status: "approved",
        approvedAmount: String(input.approvedAmount),
        approvedBy: ctx.user.id,
        approvedDate: new Date(),
        notes: input.notes ?? draw.notes,
      });

      // Notify broker if deal has one
      const db = await getDb();
      if (db) {
        const loanRows = await db.select({ dealId: loans.dealId }).from(loans)
          .where(eq(loans.id, draw.loanId)).limit(1);
        const dealId = loanRows[0]?.dealId;
        if (dealId) {
          const subRows = await db.select({ brokerId: brokerDealSubmissions.brokerId }).from(brokerDealSubmissions)
            .where(eq(brokerDealSubmissions.dealId, dealId)).limit(1);
          const sub = subRows[0];
          if (sub?.brokerId) {
            const brokerRows = await db.select({ email: brokers.email, firstName: brokers.firstName }).from(brokers)
              .where(eq(brokers.id, sub.brokerId)).limit(1);
            const broker = brokerRows[0];
            if (broker?.email) {
              await sendEmail({
                to: broker.email,
                subject: `Draw #${draw.drawNumber} Approved`,
                html: `<p>Hi ${broker.firstName ?? ""},</p><p>Draw #${draw.drawNumber} for <strong>$${input.approvedAmount.toLocaleString()}</strong> has been approved and is ready for disbursement.</p>`,
              });
            }
          }
        }
        }
      // Notify assigned LO/UW on approval
      const approveLoan = await getLoanById(draw.loanId, tenantId);
      if (approveLoan) {
        await sendDrawStatusNotification({
          loanId: draw.loanId, tenantId, drawNumber: draw.drawNumber,
          requestedAmount: String(input.approvedAmount), newStatus: "approved",
          borrowerName: `${approveLoan.borrowerFirstName} ${approveLoan.borrowerLastName}`,
          loanNumber: approveLoan.loanNumber,
          notes: input.notes,
        });
      }
      return { success: true };
    }),
  // ── Disburse draw ───────────────────────────────────────────────────────────
  disburse: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      disbursedAmount: z.number().positive(),
      disbursementMethod: z.enum(["wire", "check", "ach", "internal"]),
      referenceNumber: z.string().max(100).optional(),
      disbursedDate: z.string().datetime(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (draw.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot disburse a draw in '${draw.status}' status — must be 'approved'` });
      }

      const loan = await getLoanById(draw.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const approved = parseDecimal(draw.approvedAmount);
      if (input.disbursedAmount > approved) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Disbursed amount ($${input.disbursedAmount.toFixed(2)}) cannot exceed approved amount ($${approved.toFixed(2)})`,
        });
      }

      // Guard: holdback balance check (concurrent safety)
      const stats = await getDrawStats(draw.loanId, tenantId);
      if (input.disbursedAmount > stats.holdbackBalance) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Disbursed amount exceeds remaining holdback ($${stats.holdbackBalance.toFixed(2)})`,
        });
      }

      const disbursedDate = new Date(input.disbursedDate);

      // Post advance transaction to paymentTransactions
      const txId = await createTransaction({
        loanId: draw.loanId,
        tenantId,
        transactionType: "advance",
        amount: String(input.disbursedAmount),
        paymentDate: disbursedDate,
        effectiveDate: disbursedDate,
        paymentMethod: input.disbursementMethod === "ach" ? "ach" : input.disbursementMethod === "wire" ? "wire" : input.disbursementMethod === "check" ? "check" : "internal",
        referenceNumber: input.referenceNumber ?? null,
        notes: `Construction Draw #${draw.drawNumber}`,
        status: "posted",
      });

      // Post ledger entry
      const newBalance = parseDecimal(loan.currentPrincipal) + input.disbursedAmount;
      await createLedgerEntry({
        loanId: draw.loanId,
        tenantId,
        entryType: "advance",
        debit: String(input.disbursedAmount),
        credit: "0.00",
        runningBalance: String(newBalance),
        description: `Construction Draw #${draw.drawNumber} disbursed`,
        entryDate: disbursedDate,
      });

      // Update loan: currentPrincipal += disbursedAmount, holdbackBalance -= disbursedAmount
      const newHoldback = Math.max(0, stats.holdbackBalance - input.disbursedAmount);
      await updateLoan(draw.loanId, tenantId, {
        currentPrincipal: String(newBalance),
        holdbackBalance: String(newHoldback),
      });

      // Update draw record
      await updateDraw(input.drawId, tenantId, {
        status: "disbursed",
        disbursedAmount: String(input.disbursedAmount),
        disbursedDate,
        disbursementMethod: input.disbursementMethod,
        referenceNumber: input.referenceNumber ?? null,
        transactionId: txId,
      });

      // Notify borrower if email on file
      if (loan.borrowerEmail) {
        await sendEmail({
          to: loan.borrowerEmail,
          subject: `Construction Draw #${draw.drawNumber} Disbursed`,
          html: `<p>Hi ${loan.borrowerFirstName ?? ""},</p><p>Construction Draw #${draw.drawNumber} of <strong>$${input.disbursedAmount.toLocaleString()}</strong> has been disbursed to your account via ${input.disbursementMethod}.</p>`,
        });
      }

      await notifyOwner({
        title: "Draw Disbursed",
        content: `Draw #${draw.drawNumber} ($${input.disbursedAmount.toLocaleString()}) disbursed on loan ${loan.loanNumber}.`,
      });
      // Notify assigned LO/UW on disbursement
      await sendDrawStatusNotification({
        loanId: draw.loanId, tenantId, drawNumber: draw.drawNumber,
        requestedAmount: String(input.disbursedAmount), newStatus: "disbursed",
        borrowerName: `${loan.borrowerFirstName} ${loan.borrowerLastName}`,
        loanNumber: loan.loanNumber,
      });

      return { success: true, transactionId: txId };
    }),

  // ── Upload attachment to a draw ────────────────────────────────────────────
  uploadAttachment: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      loanId: z.number().int().positive(),
      fileName: z.string().max(255),
      mimeType: z.string().max(100),
      fileSize: z.number().int().positive().max(20 * 1024 * 1024), // 20 MB cap
      fileDataBase64: z.string(),
      category: z.enum(["inspection_report", "draw_request", "invoice", "photo", "other"]).default("other"),
      notes: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      const ext = input.fileName.split(".").pop() ?? "bin";
      const suffix = Math.random().toString(36).slice(2, 8);
      const fileKey = `draw-attachments/${tenantId}/${input.drawId}/${suffix}.${ext}`;
      const fileBuffer = Buffer.from(input.fileDataBase64, "base64");
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.insert(drawAttachments).values({
        drawId: input.drawId,
        loanId: input.loanId,
        tenantId,
        uploadedBy: ctx.user.id,
        fileName: input.fileName,
        fileKey,
        fileUrl: url,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        category: input.category,
        notes: input.notes ?? null,
      });
      return { url, fileKey, fileName: input.fileName };
    }),

  // ── List attachments for a draw ─────────────────────────────────────────────
  listAttachments: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return db.select().from(drawAttachments)
        .where(and(eq(drawAttachments.drawId, input.drawId), eq(drawAttachments.tenantId, tenantId)))
        .orderBy(desc(drawAttachments.uploadedAt));
    }),

  // ── Delete attachment ───────────────────────────────────────────────────────
  deleteAttachment: protectedProcedure
    .input(z.object({ attachmentId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.delete(drawAttachments)
        .where(and(eq(drawAttachments.id, input.attachmentId), eq(drawAttachments.tenantId, tenantId)));
      return { success: true };
    }),

  // ── Draw Schedule Templates ─────────────────────────────────────────────────
  listScheduleTemplates: protectedProcedure
    .input(z.object({ loanProductId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return db.select().from(drawScheduleTemplates)
        .where(and(eq(drawScheduleTemplates.loanProductId, input.loanProductId), eq(drawScheduleTemplates.tenantId, tenantId)))
        .orderBy(asc(drawScheduleTemplates.drawNumber));
    }),

  saveScheduleTemplates: protectedProcedure
    .input(z.object({
      loanProductId: z.number().int().positive(),
      templates: z.array(z.object({
        drawNumber: z.number().int().positive(),
        label: z.string().max(100).optional(),
        percentageOfBudget: z.number().min(0.01).max(100),
        notes: z.string().max(500).optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Validate total <= 100%
      const total = input.templates.reduce((s, t) => s + t.percentageOfBudget, 0);
      if (total > 100.01) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Total percentage (${total.toFixed(2)}%) exceeds 100%` });
      }
      // Replace all templates for this product
      await db.delete(drawScheduleTemplates)
        .where(and(eq(drawScheduleTemplates.loanProductId, input.loanProductId), eq(drawScheduleTemplates.tenantId, tenantId)));
      if (input.templates.length > 0) {
        await db.insert(drawScheduleTemplates).values(
          input.templates.map(t => ({
            tenantId,
            loanProductId: input.loanProductId,
            drawNumber: t.drawNumber,
            label: t.label ?? null,
            percentageOfBudget: String(t.percentageOfBudget),
            notes: t.notes ?? null,
          }))
        );
      }
      return { success: true };
    }),

  // ── Get suggested draw amount from schedule template ─────────────────────────
  getSuggestedDrawAmount: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { suggestedAmount: null, templateLabel: null, drawNumber: null };
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      // Find loan product by productType code
      const { loanProducts: loanProductsTable } = await import("../../drizzle/schema");
      const productRows = await db.select({ id: loanProductsTable.id })
        .from(loanProductsTable)
        .where(and(eq(loanProductsTable.tenantId, tenantId), eq(loanProductsTable.code, loan.productType ?? "")))
        .limit(1);
      const product = productRows[0];
      if (!product) return { suggestedAmount: null, templateLabel: null, drawNumber: null };
      const stats = await getDrawStats(input.loanId, tenantId);
      const nextDrawNumber = stats.drawCount + 1;
      const templateRows = await db.select().from(drawScheduleTemplates)
        .where(and(
          eq(drawScheduleTemplates.loanProductId, product.id),
          eq(drawScheduleTemplates.tenantId, tenantId),
          eq(drawScheduleTemplates.drawNumber, nextDrawNumber)
        ))
        .limit(1);
      const template = templateRows[0];
      if (!template) return { suggestedAmount: null, templateLabel: null, drawNumber: nextDrawNumber };
      const budget = parseDecimal(loan.constructionBudget);
      const pct = parseDecimal(template.percentageOfBudget);
      const suggestedAmount = budget > 0 ? Math.round(budget * pct / 100 * 100) / 100 : null;
      return { suggestedAmount, templateLabel: template.label ?? null, drawNumber: nextDrawNumber, percentageOfBudget: pct };
    }),

  // ── Reject draw ─────────────────────────────────────────────────────────────
  reject: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      rejectionReason: z.string().max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review", "approved"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot reject a draw in '${draw.status}' status` });
      }
      await updateDraw(input.drawId, tenantId, {
        status: "rejected",
        rejectionReason: input.rejectionReason,
      });

      // Notify broker if deal has one
      const db = await getDb();
      if (db) {
        const loanRows = await db.select({ dealId: loans.dealId, loanNumber: loans.loanNumber }).from(loans)
          .where(eq(loans.id, draw.loanId)).limit(1);
        const loanRow = loanRows[0];
        if (loanRow?.dealId) {
          const subRows = await db.select({ brokerId: brokerDealSubmissions.brokerId }).from(brokerDealSubmissions)
            .where(eq(brokerDealSubmissions.dealId, loanRow.dealId)).limit(1);
          const sub = subRows[0];
          if (sub?.brokerId) {
            const brokerRows = await db.select({ email: brokers.email, firstName: brokers.firstName }).from(brokers)
              .where(eq(brokers.id, sub.brokerId)).limit(1);
            const broker = brokerRows[0];
            if (broker?.email) {
              await sendEmail({
                to: broker.email,
                subject: `Draw #${draw.drawNumber} Rejected — ${loanRow.loanNumber ?? ""}`,
                html: `<p>Hi ${broker.firstName ?? ""},</p><p>Draw #${draw.drawNumber} has been rejected.</p><p><strong>Reason:</strong> ${input.rejectionReason}</p>`,
              });
            }
          }
        }
      }

       await notifyOwner({
        title: "Draw Rejected",
        content: `Draw #${draw.drawNumber} has been rejected. Reason: ${input.rejectionReason}`,
      });
      // Notify assigned LO/UW on rejection
      const rejectLoan = await getLoanById(draw.loanId, tenantId);
      if (rejectLoan) {
        await sendDrawStatusNotification({
          loanId: draw.loanId, tenantId, drawNumber: draw.drawNumber,
          requestedAmount: draw.requestedAmount, newStatus: "rejected",
          borrowerName: `${rejectLoan.borrowerFirstName} ${rejectLoan.borrowerLastName}`,
          loanNumber: rejectLoan.loanNumber,
          notes: input.rejectionReason,
        });
      }
      return { success: true };
    }),
  // ── Portfolio Disbursement Reportt ───────────────────────────────────────────
  disbursementReport: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      const empty = { loans: [], summary: { totalBudget: 0, totalDisbursed: 0, totalHoldback: 0, totalApproved: 0, activeLoanCount: 0, disbursedCount: 0 } };
      if (!db) return empty;

      const CONSTRUCTION_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];
      const loanRows = await db
        .select({
          id: loans.id,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          productType: loans.productType,
          constructionBudget: loans.constructionBudget,
          holdbackBalance: loans.holdbackBalance,
          numberOfDraws: loans.numberOfDraws,
          status: loans.status,
        })
        .from(loans)
        .where(and(
          eq(loans.tenantId, tenantId),
          inArray(loans.productType, CONSTRUCTION_TYPES)
        ))
        .orderBy(desc(loans.id));

      if (!loanRows.length) return empty;

      const loanIds = loanRows.map(l => l.id);

      const drawAgg = await db
        .select({
          loanId: constructionDraws.loanId,
          totalDisbursed: sql<string>`COALESCE(SUM(CASE WHEN ${constructionDraws.status} = 'disbursed' THEN ${constructionDraws.disbursedAmount} ELSE 0 END), 0)`,
          totalApproved: sql<string>`COALESCE(SUM(CASE WHEN ${constructionDraws.status} = 'approved' THEN ${constructionDraws.approvedAmount} ELSE 0 END), 0)`,
          drawCount: sql<number>`COUNT(*)`,
          disbursedCount: sql<number>`SUM(CASE WHEN ${constructionDraws.status} = 'disbursed' THEN 1 ELSE 0 END)`,
          pendingCount: sql<number>`SUM(CASE WHEN ${constructionDraws.status} IN ('submitted', 'under_review', 'approved') THEN 1 ELSE 0 END)`,
          lastDisbursedDate: sql<string | null>`MAX(CASE WHEN ${constructionDraws.status} = 'disbursed' THEN ${constructionDraws.disbursedDate} END)`,
        })
        .from(constructionDraws)
        .where(and(
          eq(constructionDraws.tenantId, tenantId),
          inArray(constructionDraws.loanId, loanIds)
        ))
        .groupBy(constructionDraws.loanId);

      const aggByLoan = new Map(drawAgg.map(a => [a.loanId, a]));

      const loanData = loanRows.map(l => {
        const agg = aggByLoan.get(l.id);
        const budget = parseFloat(l.constructionBudget ?? "0");
        const holdback = parseFloat(l.holdbackBalance ?? "0");
        const disbursed = parseFloat(agg?.totalDisbursed ?? "0");
        const approved = parseFloat(agg?.totalApproved ?? "0");
        const pctDisbursed = budget > 0 ? Math.round((disbursed / budget) * 100) : 0;
        return {
          loanId: l.id,
          loanNumber: l.loanNumber,
          borrowerName: `${l.borrowerFirstName} ${l.borrowerLastName}`,
          productType: l.productType,
          loanStatus: l.status,
          constructionBudget: budget,
          holdbackBalance: holdback,
          totalDisbursed: disbursed,
          totalApproved: approved,
          pctDisbursed,
          drawCount: Number(agg?.drawCount ?? 0),
          disbursedCount: Number(agg?.disbursedCount ?? 0),
          pendingCount: Number(agg?.pendingCount ?? 0),
          maxDraws: l.numberOfDraws ?? null,
          lastDisbursedDate: agg?.lastDisbursedDate ?? null,
        };
      });

      const summary = {
        totalBudget: loanData.reduce((s, l) => s + l.constructionBudget, 0),
        totalDisbursed: loanData.reduce((s, l) => s + l.totalDisbursed, 0),
        totalHoldback: loanData.reduce((s, l) => s + l.holdbackBalance, 0),
        totalApproved: loanData.reduce((s, l) => s + l.totalApproved, 0),
        activeLoanCount: loanData.length,
        disbursedCount: loanData.reduce((s, l) => s + l.disbursedCount, 0),
      };

      return { loans: loanData, summary };
    }),

  // ── Aging Draws (for dashboard widget) ─────────────────────────────────────────
  getAgingDraws: protectedProcedure
    .input(z.object({ thresholdDays: z.number().min(1).max(365).default(5) }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - input.thresholdDays);

      const rows = await db
        .select({
          drawId: constructionDraws.id,
          drawNumber: constructionDraws.drawNumber,
          status: constructionDraws.status,
          requestedDate: constructionDraws.requestedDate,
          requestedAmount: constructionDraws.requestedAmount,
          loanId: constructionDraws.loanId,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
        })
        .from(constructionDraws)
        .innerJoin(loans, eq(constructionDraws.loanId, loans.id))
        .where(and(
          eq(constructionDraws.tenantId, tenantId),
          inArray(constructionDraws.status, ["submitted", "under_review"]),
          sql`${constructionDraws.requestedDate} <= ${cutoff.toISOString().slice(0, 19).replace("T", " ")}`
        ))
        .orderBy(asc(constructionDraws.requestedDate))
        .limit(50);

      return rows.map(r => {
        const ageMs = Date.now() - new Date(r.requestedDate).getTime();
        const ageDays = Math.floor(ageMs / 86400000);
        return {
          drawId: r.drawId,
          drawNumber: r.drawNumber,
          status: r.status,
          requestedDate: r.requestedDate,
          requestedAmount: parseFloat(r.requestedAmount ?? "0"),
          ageDays,
          loanId: r.loanId,
          loanNumber: r.loanNumber,
          borrowerName: `${r.borrowerFirstName} ${r.borrowerLastName}`,
        };
      });
    }),

  // ── Budget variance alerts ──────────────────────────────────────────────────
  getBudgetVarianceAlerts: protectedProcedure
    .input(z.object({ thresholdPct: z.number().min(1).max(100).optional() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      // Use tenant-configured threshold if not overridden by caller
      let effectiveThreshold = input.thresholdPct ?? 90;
      const settingsRows = await db.select({ drawBudgetVarianceThreshold: tenantSettings.drawBudgetVarianceThreshold })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      if (settingsRows[0]?.drawBudgetVarianceThreshold != null && input.thresholdPct === undefined) {
        effectiveThreshold = parseDecimal(settingsRows[0].drawBudgetVarianceThreshold);
      }
      const CONSTRUCTION_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];
      const rows = await db
        .select({
          loanId: loans.id,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          constructionBudget: loans.constructionBudget,
          holdbackBalance: loans.holdbackBalance,
        })
        .from(loans)
        .where(and(
          eq(loans.tenantId, tenantId),
          inArray(loans.productType, CONSTRUCTION_TYPES),
          eq(loans.status, "active")
        ));
      return rows
        .filter(r => {
          const budget = parseDecimal(r.constructionBudget);
          const holdback = parseDecimal(r.holdbackBalance);
          if (budget <= 0) return false;
          const disbursed = budget - holdback;
          return (disbursed / budget) * 100 >= effectiveThreshold;
        })
        .map(r => {
          const budget = parseDecimal(r.constructionBudget);
          const holdback = parseDecimal(r.holdbackBalance);
          const disbursed = budget - holdback;
          const pct = Math.round((disbursed / budget) * 100);
          return { loanId: r.loanId, loanNumber: r.loanNumber, borrowerName: `${r.borrowerFirstName} ${r.borrowerLastName}`, budget, disbursed, holdback, pct };
        })
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 20);
    }),
  // ── Get status history for a draw ──────────────────────────────────────────
  getStatusHistory: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select()
        .from(drawStatusHistory)
        .where(and(eq(drawStatusHistory.drawId, input.drawId), eq(drawStatusHistory.tenantId, tenantId)))
        .orderBy(asc(drawStatusHistory.changedAt));
      return rows;
    }),
  // ── Draw Comments ────────────────────────────────────────────────────────────
  getMentionableUsers: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      return db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(and(eq(users.tenantId, tenantId), eq(users.status, "active")))
        .orderBy(asc(users.name));
    }),
  listComments: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(drawComments)
        .where(and(eq(drawComments.drawId, input.drawId), eq(drawComments.tenantId, tenantId)))
        .orderBy(asc(drawComments.createdAt));
    }),
  addComment: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      loanId: z.number().int().positive(),
      body: z.string().min(1).max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const commenterName = ctx.user.name ?? ctx.user.email ?? "A colleague";
      await db.insert(drawComments).values({
        drawId: input.drawId,
        loanId: input.loanId,
        tenantId,
        userId: ctx.user.id,
        userName: commenterName,
        body: input.body,
      });
      // Parse @mentions and notify mentioned users via email
      const mentionMatches = input.body.match(/@([A-Za-z0-9 ._-]+)/g);
      if (mentionMatches && mentionMatches.length > 0) {
        const mentionedNames = mentionMatches.map(m => m.slice(1).trim().toLowerCase());
        // Fetch all active users for this tenant
        const teamMembers = await db
          .select({ id: users.id, name: users.name, email: users.email, drawEmailNotificationsEnabled: users.drawEmailNotificationsEnabled })
          .from(users)
          .where(and(eq(users.tenantId, tenantId), eq(users.status, "active")));
        for (const member of teamMembers) {
          if (!member.email || member.drawEmailNotificationsEnabled === false) continue;
          const memberNameLower = (member.name ?? "").toLowerCase();
          const isMentioned = mentionedNames.some(m => memberNameLower.includes(m) || m.includes(memberNameLower.split(" ")[0]));
          if (!isMentioned) continue;
          // Get loan number for context
          const [loanRow] = await db.select({ loanNumber: loans.loanNumber }).from(loans).where(eq(loans.id, input.loanId));
          const loanNumber = loanRow?.loanNumber ?? `Loan #${input.loanId}`;
          const html = `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto">
              <div style="background:#1e3a5f;padding:16px 24px;border-radius:8px 8px 0 0">
                <h2 style="color:#fff;margin:0;font-size:18px">You were mentioned in a draw comment</h2>
              </div>
              <div style="padding:20px 24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
                <p style="margin:0 0 12px"><strong>${commenterName}</strong> mentioned you in a comment on <strong>Draw #${input.drawId}</strong> (${loanNumber}):</p>
                <blockquote style="margin:0 0 16px;padding:10px 14px;background:#f9fafb;border-left:3px solid #1e3a5f;border-radius:4px;font-style:italic">${input.body.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</blockquote>
                <p style="margin:0;color:#6b7280;font-size:13px">Log in to reply or view the full draw thread.</p>
              </div>
            </div>`;
          try {
            await sendEmail({ to: member.email, subject: `${commenterName} mentioned you on Draw #${input.drawId} — ${loanNumber}`, html });
          } catch (_) { /* non-fatal */ }
        }
      }
      return { success: true };
    }),
  deleteComment: protectedProcedure
    .input(z.object({ commentId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Only allow deleting own comments (or admin)
      const [comment] = await db.select().from(drawComments).where(and(eq(drawComments.id, input.commentId), eq(drawComments.tenantId, tenantId)));
      if (!comment) throw new TRPCError({ code: "NOT_FOUND" });
      if (comment.userId !== ctx.user.id && ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Can only delete your own comments" });
      await db.delete(drawComments).where(eq(drawComments.id, input.commentId));
      return { success: true };
    }),
  // ── Disbursement report with full status history (for bulk export) ──────────
  disbursementReportWithHistory: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      const CONSTRUCTION_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];
      // Get all construction draws with their loan info
      const drawRows = await db
        .select({
          drawId: constructionDraws.id,
          drawNumber: constructionDraws.drawNumber,
          loanId: constructionDraws.loanId,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          productType: loans.productType,
          drawStatus: constructionDraws.status,
          requestedAmount: constructionDraws.requestedAmount,
          approvedAmount: constructionDraws.approvedAmount,
          disbursedAmount: constructionDraws.disbursedAmount,
          requestedDate: constructionDraws.requestedDate,
          approvedDate: constructionDraws.approvedDate,
          disbursedDate: constructionDraws.disbursedDate,
          notes: constructionDraws.notes,
          rejectionReason: constructionDraws.rejectionReason,
        })
        .from(constructionDraws)
        .innerJoin(loans, eq(constructionDraws.loanId, loans.id))
        .where(and(
          eq(constructionDraws.tenantId, tenantId),
          inArray(loans.productType, CONSTRUCTION_TYPES)
        ))
        .orderBy(asc(loans.loanNumber), asc(constructionDraws.drawNumber));
      if (!drawRows.length) return [];
      const drawIds = drawRows.map(d => d.drawId);
      // Get all status history for these draws
      const historyRows = await db
        .select()
        .from(drawStatusHistory)
        .where(and(eq(drawStatusHistory.tenantId, tenantId), inArray(drawStatusHistory.drawId, drawIds)))
        .orderBy(asc(drawStatusHistory.changedAt));
      const historyByDraw = new Map<number, typeof historyRows>();
      for (const h of historyRows) {
        if (!historyByDraw.has(h.drawId)) historyByDraw.set(h.drawId, []);
        historyByDraw.get(h.drawId)!.push(h);
      }
      // Get all comments for these draws
      const commentRows = await db
        .select({ drawId: drawComments.drawId, userName: drawComments.userName, body: drawComments.body, createdAt: drawComments.createdAt })
        .from(drawComments)
        .where(and(eq(drawComments.tenantId, tenantId), inArray(drawComments.drawId, drawIds)))
        .orderBy(asc(drawComments.createdAt));
      const commentsByDraw = new Map<number, typeof commentRows>();
      for (const c of commentRows) {
        if (!commentsByDraw.has(c.drawId)) commentsByDraw.set(c.drawId, []);
        commentsByDraw.get(c.drawId)!.push(c);
      }
      return drawRows.map(d => ({
        ...d,
        borrowerName: `${d.borrowerFirstName} ${d.borrowerLastName}`,
        statusHistory: (historyByDraw.get(d.drawId) ?? []).map(h => ({
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          changedBy: h.changedByName ?? "System",
          changedAt: h.changedAt,
          notes: h.notes,
        })),
        comments: (commentsByDraw.get(d.drawId) ?? []).map(c => ({
          userName: c.userName,
          body: c.body,
          createdAt: c.createdAt,
        })),
      }));
    }),
  // ── Disbursement trend (monthly cumulative per loan) ──────────────────────
  disbursementTrend: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      const CONSTRUCTION_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];
      // Get all disbursed draws with their date and loan info
      const rows = await db
        .select({
          loanId: constructionDraws.loanId,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          disbursedAmount: constructionDraws.disbursedAmount,
          disbursedDate: constructionDraws.disbursedDate,
        })
        .from(constructionDraws)
        .innerJoin(loans, eq(constructionDraws.loanId, loans.id))
        .where(and(
          eq(constructionDraws.tenantId, tenantId),
          eq(constructionDraws.status, "disbursed"),
          inArray(loans.productType, CONSTRUCTION_TYPES)
        ))
        .orderBy(asc(constructionDraws.disbursedDate));
      if (!rows.length) return [];
      // Group by loan, then by month, build cumulative series
      type LoanSeries = { loanId: number; loanLabel: string; points: { month: string; cumulative: number }[] };
      const loanMap = new Map<number, { label: string; monthly: Map<string, number> }>();
      for (const r of rows) {
        if (!r.disbursedDate) continue;
        const d = new Date(r.disbursedDate);
        const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const amount = parseFloat(r.disbursedAmount ?? "0");
        if (!loanMap.has(r.loanId)) {
          loanMap.set(r.loanId, { label: `${r.loanNumber} (${r.borrowerFirstName} ${r.borrowerLastName})`, monthly: new Map() });
        }
        const entry = loanMap.get(r.loanId)!;
        entry.monthly.set(month, (entry.monthly.get(month) ?? 0) + amount);
      }
      // Collect all months across all loans
      const allMonths = Array.from(new Set(rows.filter(r => r.disbursedDate).map(r => {
        const d = new Date(r.disbursedDate!);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }))).sort();
      const result: LoanSeries[] = [];
      for (const [loanId, entry] of Array.from(loanMap.entries())) {
        let cumulative = 0;
        const points = allMonths.map(month => {
          cumulative += entry.monthly.get(month) ?? 0;
          return { month, cumulative };
        });
        result.push({ loanId, loanLabel: entry.label, points });
      }
      return result;
    }),
  // ── Update per-user draw notification preference ────────────────────────────
  updateNotificationPrefs: protectedProcedure
    .input(z.object({ drawEmailNotificationsEnabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(users)
        .set({ drawEmailNotificationsEnabled: input.drawEmailNotificationsEnabled })
        .where(eq(users.id, ctx.user.id));
      return { success: true };
    }),
  // ── Add emoji reaction to a comment ────────────────────────────────────────
  addReaction: protectedProcedure
    .input(z.object({ commentId: z.number().int().positive(), drawId: z.number().int().positive(), emoji: z.string().max(10) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Upsert: remove existing reaction with same emoji from same user, then insert
      await db.delete(drawCommentReactions).where(
        and(
          eq(drawCommentReactions.commentId, input.commentId),
          eq(drawCommentReactions.userId, Number(ctx.user.id)),
          eq(drawCommentReactions.emoji, input.emoji),
        )
      );
      await db.insert(drawCommentReactions).values({
        commentId: input.commentId,
        drawId: input.drawId,
        tenantId,
        userId: ctx.user.id,
        emoji: input.emoji,
      });
      return { success: true };
    }),

  // ── Remove emoji reaction from a comment ────────────────────────────────────
  removeReaction: protectedProcedure
    .input(z.object({ commentId: z.number().int().positive(), emoji: z.string().max(10) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.delete(drawCommentReactions).where(
        and(
          eq(drawCommentReactions.commentId, input.commentId),
          eq(drawCommentReactions.userId, Number(ctx.user.id)),
          eq(drawCommentReactions.emoji, input.emoji),
        )
      );
      return { success: true };
    }),

  // ── List reactions for a draw's comments ────────────────────────────────────
  listReactions: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select({
          id: drawCommentReactions.id,
          commentId: drawCommentReactions.commentId,
          userId: drawCommentReactions.userId,
          emoji: drawCommentReactions.emoji,
          userName: users.name,
        })
        .from(drawCommentReactions)
        .leftJoin(users, eq(drawCommentReactions.userId, users.id))
        .where(and(eq(drawCommentReactions.drawId, input.drawId), eq(drawCommentReactions.tenantId, tenantId)));
      return rows;
    }),


});