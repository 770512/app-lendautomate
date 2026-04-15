import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, eq, gte, lte, desc, asc, or, like, sql, sql as drizzleSql, inArray as drizzleInArray } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  listProductFeeDefaults,
  createProductFeeDefault,
  updateProductFeeDefault,
  deleteProductFeeDefault,
} from "../db";
import {
  feeReceiptLog,
  feeReminderLog,
  tenantSettings,
  copilotExportLogs,
  users,
  deals,
} from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";
import { sendEmail, type EmailAttachment } from "../_core/email";
import { storagePut } from "../storage";

export const productFeeDefaultsRouter = router({
  list: protectedProcedure
    .input(z.object({ productCode: z.string() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return listProductFeeDefaults(tenantId, input.productCode);
    }),
  create: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      feeName: z.string().min(1),
      feeType: z.enum(["percent", "flat"]),
      feeValue: z.string(),
      feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).default("other"),
      isRequired: z.boolean().optional().default(true),
      sortOrder: z.number().int().optional().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return createProductFeeDefault({ tenantId, ...input });
    }),
  update: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      feeName: z.string().min(1).optional(),
      feeType: z.enum(["percent", "flat"]).optional(),
      feeValue: z.string().optional(),
      feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).optional(),
      isRequired: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const { id, ...data } = input;
      await updateProductFeeDefault(id, tenantId, { ...data, updatedByUserId: ctx.user.id } as any);
    }),
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await deleteProductFeeDefault(input.id, tenantId);
    }),
  reorder: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      orderedIds: z.array(z.number().int().positive()),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await Promise.all(
        input.orderedIds.map((id, idx) =>
          updateProductFeeDefault(id, tenantId, { sortOrder: idx })
        )
      );
    }),
  bulkImport: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      rows: z.array(z.object({
        feeName: z.string().min(1),
        feeType: z.enum(["percent", "flat"]).default("flat"),
        feeValue: z.string(),
        feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).default("other"),
        isRequired: z.boolean().default(true),
        notes: z.string().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const existing = await listProductFeeDefaults(tenantId, input.productCode);
      const baseOrder = existing.length > 0 ? Math.max(...existing.map(e => e.sortOrder ?? 0)) + 1 : 0;
      let count = 0;
      input.rows.forEach(async (row, i) => {
        await createProductFeeDefault({ tenantId, productCode: input.productCode, ...row, sortOrder: baseOrder + i });
        count++;
      });
      return { success: true, count };
    }),
  exportCsv: protectedProcedure
    .input(z.object({ productCode: z.string() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const rows = await listProductFeeDefaults(tenantId, input.productCode);
      const header = "feeName,feeType,feeValue,feeCategory,isRequired,notes";
      const lines = rows.map(r =>
        [
          `"${(r.feeName ?? "").replace(/"/g, '""')}"`,
          r.feeType,
          r.feeValue,
          r.feeCategory,
          r.isRequired ? "true" : "false",
          `"${(r.notes ?? "").replace(/"/g, '""')}"`,
        ].join(",")
      );
      return { csv: [header, ...lines].join("\n"), filename: `fee-defaults-${input.productCode}.csv` };
    }),
  copyFrom: protectedProcedure
    .input(z.object({ sourceCode: z.string(), targetCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const sourceFees = await listProductFeeDefaults(tenantId, input.sourceCode);
      if (sourceFees.length === 0) return { success: true, count: 0 };
      let count = 0;
      await Promise.all(sourceFees.map(async (fd, i) => {
        await createProductFeeDefault({
          tenantId,
          productCode: input.targetCode,
          feeName: fd.feeName,
          feeType: fd.feeType,
          feeValue: String(fd.feeValue),
          feeCategory: fd.feeCategory,
          isRequired: fd.isRequired,
          sortOrder: i,
          notes: fd.notes ?? undefined,
        });
        count++;
      }));
      return { success: true, count };
    }),
  updateDealFeeStatus: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      feeName: z.string(),
      status: z.enum(["pending", "collected", "waived"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const existing = await db.select({ dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      const current: Array<{ feeName: string; status: string; collectedAt?: number }> = (existing[0] as any)?.dealFeeStatuses ?? [];
      const updated = current.filter((f: any) => f.feeName !== input.feeName);
      const entry: { feeName: string; status: string; collectedAt?: number } = { feeName: input.feeName, status: input.status };
      if (input.status === "collected") entry.collectedAt = Date.now();
      updated.push(entry);
      await db.update(deals).set({ dealFeeStatuses: updated } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { success: true };
    }),
  markAllFeesCollected: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const row = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!row[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const fees: Array<{ name: string }> = (row[0] as any).otherFees ?? [];
      const existing: Array<{ feeName: string; status: string; collectedAt?: number }> = (row[0] as any).dealFeeStatuses ?? [];
      const now = Date.now();
      const updated = fees.map(f => {
        const prev = existing.find(s => s.feeName === f.name);
        if (prev?.status === "collected") return prev; // keep existing collectedAt
        return { feeName: f.name, status: "collected", collectedAt: now };
      });
      await db.update(deals).set({ dealFeeStatuses: updated } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { collected: updated.length };
    }),
  setFeeReminderOptOut: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      optOut: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const existing = await db.select({ id: deals.id })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!existing[0]) throw new TRPCError({ code: "NOT_FOUND" });
      await db.update(deals).set({ feeReminderOptOut: input.optOut } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { success: true, optOut: input.optOut };
    }),
  getFeeCollectionSummary: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(), // ISO date string YYYY-MM-DD
      endDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch all active deals with fees for this tenant
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        feeReminderOptOut: (deals as any).feeReminderOptOut,
        createdAt: deals.createdAt,
      }).from(deals).where(eq(deals.tenantId, tenantId));

      let totalBilled = 0;
      let totalCollected = 0;
      let totalWaived = 0;
      let totalPending = 0;
      let feeCount = 0;
      const byCategory: Record<string, { billed: number; collected: number; waived: number; pending: number }> = {};

      for (const row of rows) {
        const fees: Array<{ name: string; amount: number; isPercent: boolean }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          const st = statuses.find(s => s.feeName === fee.name)?.status ?? "pending";
          totalBilled += amt;
          feeCount++;
          if (st === "collected") totalCollected += amt;
          else if (st === "waived") totalWaived += amt;
          else totalPending += amt;
          const cat = "other"; // simplified — could join with product_fee_defaults for category
          if (!byCategory[cat]) byCategory[cat] = { billed: 0, collected: 0, waived: 0, pending: 0 };
          byCategory[cat].billed += amt;
          if (st === "collected") byCategory[cat].collected += amt;
          else if (st === "waived") byCategory[cat].waived += amt;
          else byCategory[cat].pending += amt;
        }
      }

      // Top 5 deals by outstanding fees
      const dealSummaries = rows
        .map(row => {
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const outstanding = fees
            .filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending")
            .reduce((s, f) => s + Number(f.amount), 0);
          const collected = fees
            .filter(f => statuses.find(s => s.feeName === f.name)?.status === "collected")
            .reduce((s, f) => s + Number(f.amount), 0);
          return {
            dealId: row.id,
            loanNumber: row.loanNumber,
            borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
            borrowerEmail: row.borrowerEmail ?? null,
            productType: row.productType,
            totalFees: fees.reduce((s, f) => s + Number(f.amount), 0),
            collected,
            outstanding,
            remindersSuppressed: !!(row as any).feeReminderOptOut,
          };
        })
        .filter(d => d.totalFees > 0)
        .sort((a, b) => b.outstanding - a.outstanding)
        .slice(0, 10);

      return {
        totalBilled,
        totalCollected,
        totalWaived,
        totalPending,
        feeCount,
        collectionRate: totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 0,
        dealSummaries,
      };
    }),

  // ── Get deals with fees pending beyond threshold ─────────────────────────
  getPendingFeeAlerts: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Get tenant settings for threshold
      const settingsRows = await db.select({
        feePendingAlertDays: tenantSettings.feePendingAlertDays,
        feePendingAlertEnabled: tenantSettings.feePendingAlertEnabled,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = settingsRows[0];
      if (!settings?.feePendingAlertEnabled) return { alerts: [], thresholdDays: 30, enabled: false };
      const thresholdDays = settings.feePendingAlertDays ?? 30;
      const cutoff = new Date(Date.now() - thresholdDays * 24 * 60 * 60 * 1000);
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.tenantId, tenantId)));

      const alerts = rows
        .filter(row => {
          if (!row.createdAt || new Date(row.createdAt) > cutoff) return false;
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const hasPending = fees.some(f => {
            const st = statuses.find(s => s.feeName === f.name)?.status ?? "pending";
            return st === "pending";
          });
          return hasPending && fees.length > 0;
        })
        .map(row => {
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const pendingAmount = fees
            .filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending")
            .reduce((s, f) => s + Number(f.amount), 0);
          const daysPending = Math.floor((Date.now() - new Date(row.createdAt!).getTime()) / (1000 * 60 * 60 * 24));
          return {
            dealId: row.id,
            loanNumber: row.loanNumber,
            borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
            productType: row.productType,
            pendingAmount,
            daysPending,
          };
        })
        .sort((a, b) => b.daysPending - a.daysPending)
        .slice(0, 20);

      return { alerts, thresholdDays, enabled: true };
    }),

  // ── Get individual fee line items for a deal (drill-down) ─────────────────
  getDealFeeDetails: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const row = rows[0];
      const fees: Array<{ name: string; amount: number; isPercent?: boolean }> = (row as any).otherFees ?? [];
      const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
      const lineItems = fees.map(f => {
        const st = statuses.find(s => s.feeName === f.name);
        return {
          name: f.name,
          amount: Number(f.amount),
          isPercent: f.isPercent ?? false,
          status: st?.status ?? "pending",
          collectedAt: st?.collectedAt ? new Date(st.collectedAt).toISOString() : null,
        };
      });
      return {
        dealId: row.id,
        loanNumber: row.loanNumber,
        borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
        productType: row.productType,
        lineItems,
      };
    }),

  // ── Send fee collection receipt email to borrower ─────────────────────────
  sendFeeCollectionReceipt: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch deal
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const row = rows[0];
      if (!row.borrowerEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No borrower email on file for this deal." });

      const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
      const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
      const collectedFees = fees
        .map(f => {
          const st = statuses.find(s => s.feeName === f.name);
          return { name: f.name, amount: Number(f.amount), status: st?.status ?? "pending", collectedAt: st?.collectedAt };
        })
        .filter(f => f.status === "collected");

      if (collectedFees.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "No collected fees to receipt." });

      const total = collectedFees.reduce((s, f) => s + f.amount, 0);
      const borrowerName = `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim();
      const receiptDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

      // Fetch tenant settings for branding
      const tsRows = await db.select({ emailFromName: tenantSettings.emailFromName, emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const ts = tsRows[0];

      // Generate PDF using PDFKit
      const PDFDocument = (await import("pdfkit")).default;
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: "LETTER" });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        // Header
        const navy = "#1e3a5f";
        doc.rect(0, 0, doc.page.width, 70).fill(navy);
        doc.fillColor("white").fontSize(20).font("Helvetica-Bold").text("Fee Collection Receipt", 50, 22);
        doc.fillColor("white").fontSize(10).font("Helvetica").text(receiptDate, 50, 48);
        doc.moveDown(3);
        // Deal info
        doc.fillColor("#1e3a5f").fontSize(12).font("Helvetica-Bold").text("Deal Information", 50);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        doc.fillColor("#374151").fontSize(10).font("Helvetica");
        doc.text(`Loan Number: ${row.loanNumber}`, 50);
        doc.text(`Borrower: ${borrowerName}`, 50);
        doc.text(`Product Type: ${(row.productType ?? "").replace(/_/g, " ")}`, 50);
        doc.moveDown(1);
        // Fee table header
        doc.fillColor("#1e3a5f").fontSize(12).font("Helvetica-Bold").text("Collected Fees", 50);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        // Column headers
        doc.fillColor("#6b7280").fontSize(9).font("Helvetica-Bold");
        doc.text("Fee Name", 50, doc.y, { width: 260 });
        doc.text("Amount", 310, doc.y - doc.currentLineHeight(), { width: 120, align: "right" });
        doc.text("Collected At", 440, doc.y - doc.currentLineHeight(), { width: 110, align: "right" });
        doc.moveDown(0.2);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        // Fee rows
        doc.fillColor("#374151").fontSize(10).font("Helvetica");
        for (const fee of collectedFees) {
          const y = doc.y;
          const collectedStr = fee.collectedAt
            ? new Date(fee.collectedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
            : "—";
          doc.text(fee.name, 50, y, { width: 260 });
          doc.text(`$${fee.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 310, y, { width: 120, align: "right" });
          doc.text(collectedStr, 440, y, { width: 110, align: "right" });
          doc.moveDown(0.5);
        }
        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#1e3a5f").stroke();
        doc.moveDown(0.3);
        // Total
        doc.fillColor("#1e3a5f").fontSize(11).font("Helvetica-Bold");
        doc.text("Total Collected", 50, doc.y, { width: 380 });
        doc.text(`$${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 310, doc.y - doc.currentLineHeight(), { width: 120, align: "right" });
        doc.moveDown(2);
        doc.fillColor("#6b7280").fontSize(8).font("Helvetica").text("This is an official receipt for fees collected. Please retain for your records.", 50, doc.y, { align: "center", width: doc.page.width - 100 });
        doc.end();
      });

      // Upload PDF to S3
      const { storagePut } = await import("../storage");
      const fileKey = `fee-receipts/${tenantId}/${row.loanNumber}-receipt-${Date.now()}.pdf`;
      const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      // Send email with PDF attachment link
      const fromName = ts?.emailFromName || "LendAutomate";
      const fromAddress = ts?.emailFromAddress || "noreply@lendautomate.com";
      const feeRows = collectedFees.map(f =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${f.name}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right;color:#6b7280">${f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—"}</td></tr>`
      ).join("");
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0">
            <h1 style="color:white;margin:0;font-size:22px">Fee Collection Receipt</h1>
            <p style="color:#93c5fd;margin:4px 0 0">${receiptDate}</p>
          </div>
          <div style="background:#f8fafc;padding:24px 32px">
            <p style="color:#374151;margin:0 0 4px">Dear ${borrowerName},</p>
            <p style="color:#374151;margin:0 0 16px">This confirms that the following fees have been collected for loan <strong>${row.loanNumber}</strong>.</p>
            <table style="width:100%;border-collapse:collapse;background:white;border-radius:6px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
              <thead><tr style="background:#1e3a5f"><th style="padding:8px;color:white;text-align:left;font-size:12px">Fee</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Amount</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Collected</th></tr></thead>
              <tbody>${feeRows}</tbody>
              <tfoot><tr style="background:#f1f5f9"><td style="padding:8px;font-weight:bold">Total</td><td style="padding:8px;font-weight:bold;text-align:right">$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td></td></tr></tfoot>
            </table>
            <p style="margin:16px 0 0"><a href="${pdfUrl}" style="background:#1e3a5f;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">Download PDF Receipt</a></p>
          </div>
          <div style="background:#e2e8f0;padding:12px 32px;border-radius:0 0 8px 8px;text-align:center">
            <p style="color:#6b7280;font-size:11px;margin:0">This is an automated receipt. Please retain for your records.</p>
          </div>
        </div>`;

      const pdfAttachment: EmailAttachment = {
        filename: `fee-receipt-${row.loanNumber}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
        encoding: "binary",
      };

      const result = await sendEmail({
        to: row.borrowerEmail,
        subject: `Fee Collection Receipt — Loan ${row.loanNumber}`,
        html,
        attachments: [pdfAttachment],
      });

      // Log the dispatch to fee_receipt_log
      await db.insert(feeReceiptLog).values({
        tenantId,
        dealId: input.dealId,
        loanNumber: row.loanNumber ?? null,
        recipientEmail: row.borrowerEmail,
        recipientName: borrowerName || null,
        triggeredBy: "manual",
        actorId: (ctx.user as any).id ?? null,
        actorName: (ctx.user as any).name ?? null,
        sent: result.sent,
        errorMessage: result.error ?? null,
        pdfUrl,
      });

      return { sent: result.sent, pdfUrl, error: result.error };
    }),

  // ── Bulk receipt send ─────────────────────────────────────────────────────
  sendBulkFeeReceipts: protectedProcedure
    .input(z.object({ dealIds: z.array(z.number().int().positive()).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Fetch all requested deals in one query
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(and(drizzleInArray(deals.id, input.dealIds), eq(deals.tenantId, tenantId)));

      const tsRows = await db.select({ emailFromName: tenantSettings.emailFromName, emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const ts = tsRows[0];

      const PDFDocument = (await import("pdfkit")).default;
      const { storagePut } = await import("../storage");

      const results: Array<{ dealId: number; loanNumber: string; borrowerEmail: string; sent: boolean; error?: string }> = [];

      for (const row of rows) {
        if (!row.borrowerEmail) {
          results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: "", sent: false, error: "No borrower email" });
          continue;
        }
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
        const collectedFees = fees
          .map(f => { const st = statuses.find(s => s.feeName === f.name); return { name: f.name, amount: Number(f.amount), status: st?.status ?? "pending", collectedAt: st?.collectedAt }; })
          .filter(f => f.status === "collected");
        if (collectedFees.length === 0) {
          results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: row.borrowerEmail, sent: false, error: "No collected fees" });
          continue;
        }
        const total = collectedFees.reduce((s, f) => s + f.amount, 0);
        const borrowerName = `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim();
        const receiptDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

        // Generate PDF
        const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
          const doc = new PDFDocument({ margin: 50, size: "LETTER" });
          const chunks: Buffer[] = [];
          doc.on("data", (c: Buffer) => chunks.push(c));
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.on("error", reject);
          const navy = "#1e3a5f";
          doc.rect(0, 0, doc.page.width, 70).fill(navy);
          doc.fillColor("white").fontSize(20).font("Helvetica-Bold").text("Fee Collection Receipt", 50, 22);
          doc.fillColor("white").fontSize(10).font("Helvetica").text(receiptDate, 50, 48);
          doc.fillColor("#1e293b").fontSize(12).font("Helvetica").text(`Dear ${borrowerName},`, 50, 90);
          doc.text(`This confirms fees collected for loan ${row.loanNumber}.`, 50, 110);
          let y = 145;
          doc.font("Helvetica-Bold").text("Fee", 50, y).text("Amount", 380, y).text("Collected", 460, y);
          doc.moveTo(50, y + 16).lineTo(560, y + 16).strokeColor("#e2e8f0").stroke();
          y += 24;
          for (const f of collectedFees) {
            doc.font("Helvetica").fontSize(10).fillColor("#374151");
            doc.text(f.name, 50, y).text(`$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 380, y).text(f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—", 460, y);
            y += 20;
          }
          doc.moveTo(50, y + 4).lineTo(560, y + 4).strokeColor("#cbd5e1").stroke();
          y += 12;
          doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a");
          doc.text("Total", 50, y).text(`$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 380, y);
          doc.end();
        });

        const fileKey = `fee-receipts/${tenantId}/${row.loanNumber}-receipt-${Date.now()}.pdf`;
        const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

        const feeRows = collectedFees.map(f =>
          `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${f.name}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right;color:#6b7280">${f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—"}</td></tr>`
        ).join("");
        const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="color:white;margin:0;font-size:22px">Fee Collection Receipt</h1><p style="color:#93c5fd;margin:4px 0 0">${receiptDate}</p></div><div style="background:#f8fafc;padding:24px 32px"><p style="color:#374151;margin:0 0 4px">Dear ${borrowerName},</p><p style="color:#374151;margin:0 0 16px">Fees collected for loan <strong>${row.loanNumber}</strong>.</p><table style="width:100%;border-collapse:collapse;background:white;border-radius:6px;overflow:hidden"><thead><tr style="background:#1e3a5f"><th style="padding:8px;color:white;text-align:left;font-size:12px">Fee</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Amount</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Collected</th></tr></thead><tbody>${feeRows}</tbody><tfoot><tr style="background:#f1f5f9"><td style="padding:8px;font-weight:bold">Total</td><td style="padding:8px;font-weight:bold;text-align:right">$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td></td></tr></tfoot></table><p style="margin:16px 0 0"><a href="${pdfUrl}" style="background:#1e3a5f;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">Download PDF Receipt</a></p></div></div>`;

        const pdfAttachment: EmailAttachment = { filename: `fee-receipt-${row.loanNumber}.pdf`, content: pdfBuffer, contentType: "application/pdf", encoding: "binary" };
        const emailResult = await sendEmail({ to: row.borrowerEmail, subject: `Fee Collection Receipt — Loan ${row.loanNumber}`, html, attachments: [pdfAttachment] });
        results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: row.borrowerEmail, sent: emailResult.sent, error: emailResult.error });
        // Log to fee_receipt_log
        await db.insert(feeReceiptLog).values({
          tenantId,
          dealId: row.id,
          loanNumber: row.loanNumber ?? null,
          recipientEmail: row.borrowerEmail,
          recipientName: borrowerName || null,
          triggeredBy: "bulk",
          actorId: (ctx.user as any).id ?? null,
          actorName: (ctx.user as any).name ?? null,
          sent: emailResult.sent,
          errorMessage: emailResult.error ?? null,
          pdfUrl,
        });
      }

      const sentCount = results.filter(r => r.sent).length;
      const failedCount = results.filter(r => !r.sent).length;
      return { results, sentCount, failedCount };
    }),

  // ── Receipt history ───────────────────────────────────────────────────────
  getFeeReceiptLog: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      search: z.string().optional(),
      statusFilter: z.enum(["all", "sent", "failed"]).default("all"),
      dateFrom: z.string().optional(), // ISO date string YYYY-MM-DD
      dateTo: z.string().optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions: any[] = [eq(feeReceiptLog.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(feeReceiptLog.dealId, input.dealId));
      if (input.statusFilter === "sent") conditions.push(eq(feeReceiptLog.sent, true));
      if (input.statusFilter === "failed") conditions.push(eq(feeReceiptLog.sent, false));
      if (input.search && input.search.trim() !== "") {
        const q = `%${input.search.trim()}%`;
        conditions.push(or(
          like(feeReceiptLog.loanNumber, q),
          like(feeReceiptLog.recipientName, q),
          like(feeReceiptLog.recipientEmail, q),
        ));
      }
      if (input.dateFrom) {
        const from = new Date(input.dateFrom);
        from.setHours(0, 0, 0, 0);
        conditions.push(gte(feeReceiptLog.sentAt, from));
      }
      if (input.dateTo) {
        const to = new Date(input.dateTo);
        to.setHours(23, 59, 59, 999);
        conditions.push(lte(feeReceiptLog.sentAt, to));
      }
      const rows = await db
        .select()
        .from(feeReceiptLog)
        .where(and(...conditions))
        .orderBy(desc(feeReceiptLog.sentAt))
        .limit(input.limit)
        .offset(input.offset);
      return rows;
    }),

  // ── Retry a failed receipt ────────────────────────────────────────────────
  retryFeeReceipt: protectedProcedure
    .input(z.object({ logId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [logRow] = await db
        .select()
        .from(feeReceiptLog)
        .where(and(eq(feeReceiptLog.id, input.logId), eq(feeReceiptLog.tenantId, tenantId)))
        .limit(1);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Log entry not found" });
      if (logRow.sent) return { sent: true, message: "Already sent" };
      // Re-trigger via sendFeeCollectionReceipt logic (simplified: re-send email only)
      const result = await sendEmail({
        to: logRow.recipientEmail,
        subject: `Fee Collection Receipt — Loan ${logRow.loanNumber ?? ""}`,
        html: `<p>Please find your fee collection receipt attached. This is a resend of a previous receipt.</p><p><a href="${logRow.pdfUrl}">Download PDF Receipt</a></p>`,
        attachments: logRow.pdfUrl ? [{
          filename: `fee-receipt-${logRow.loanNumber ?? logRow.dealId}.pdf`,
          content: logRow.pdfUrl,
          contentType: "application/pdf",
          encoding: "binary" as const,
        }] : [],
      });
      // Insert a new log entry for the retry
      await db.insert(feeReceiptLog).values({
        tenantId,
        dealId: logRow.dealId,
        loanNumber: logRow.loanNumber,
        recipientEmail: logRow.recipientEmail,
        recipientName: logRow.recipientName,
        triggeredBy: "manual",
        actorId: (ctx.user as any).id ?? null,
        actorName: (ctx.user as any).name ?? null,
        sent: result.sent,
        errorMessage: result.error ?? null,
        pdfUrl: logRow.pdfUrl,
      });
      return { sent: result.sent, error: result.error };
    }),

  // ── Fee reminder scheduled job ────────────────────────────────────────────
  runFeeReminderJob: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Load tenant settings
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      if (!settings?.feeReminderEnabled) return { skipped: true, reason: "Reminders disabled", sent: 0 };
      const alertDays = settings.feePendingAlertDays ?? 30;
      const reminderDays = settings.feeReminderDays ?? 7;
      const reminderThreshold = alertDays - reminderDays; // e.g. 30 - 7 = 23 days
      if (reminderThreshold <= 0) return { skipped: true, reason: "Invalid threshold config", sent: 0 };
      // Find deals with pending fees older than reminderThreshold days (inline)
      const cutoffReminder = new Date(Date.now() - reminderThreshold * 24 * 60 * 60 * 1000);
      const dealRowsReminder = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.tenantId, tenantId)));
      const pendingDeals = dealRowsReminder
        .filter(row => {
          if (!row.createdAt || new Date(row.createdAt) > cutoffReminder) return false;
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          return fees.some(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending");
        })
        .map(row => ({
          id: row.id,
          loanNumber: row.loanNumber,
          borrowerEmail: row.borrowerEmail,
          borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
          pendingAmount: ((row as any).otherFees ?? []).filter((f: any) => ((row as any).dealFeeStatuses ?? []).find((s: any) => s.feeName === f.name)?.status !== "collected" && ((row as any).dealFeeStatuses ?? []).find((s: any) => s.feeName === f.name)?.status !== "waived").reduce((s: number, f: any) => s + Number(f.amount), 0),
        }));
      if (!pendingDeals || pendingDeals.length === 0) return { skipped: false, sent: 0, deals: [] };
      let sent = 0;
      const results: { dealId: number; loanNumber: string; sent: boolean; error?: string }[] = [];
      for (const deal of pendingDeals) {
        if (!deal.borrowerEmail) { results.push({ dealId: deal.id, loanNumber: deal.loanNumber ?? "", sent: false, error: "No borrower email" }); continue; }
        const emailResult = await sendEmail({
          to: deal.borrowerEmail,
          subject: `Reminder: Outstanding Fees — Loan ${deal.loanNumber}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="color:white;margin:0;font-size:22px">Fee Payment Reminder</h1></div><div style="background:#f8fafc;padding:24px 32px"><p>Dear ${deal.borrowerName ?? "Borrower"},</p><p>This is a reminder that you have outstanding fees totalling <strong>$${(deal.pendingAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong> on loan <strong>${deal.loanNumber}</strong>.</p><p>Please contact your lender to arrange payment at your earliest convenience.</p></div></div>`,
        });
        if (emailResult.sent) sent++;
        results.push({ dealId: deal.id, loanNumber: deal.loanNumber ?? "", sent: emailResult.sent, error: emailResult.error });
        await db.insert(feeReceiptLog).values({
          tenantId,
          dealId: deal.id,
          loanNumber: deal.loanNumber ?? null,
          recipientEmail: deal.borrowerEmail,
          recipientName: deal.borrowerName ?? null,
          triggeredBy: "reminder",
          actorId: null,
          actorName: "Auto-Scheduler",
          sent: emailResult.sent,
          errorMessage: emailResult.error ?? null,
          pdfUrl: null,
        });
      }
      return { skipped: false, sent, deals: results };
    }),

  // ── Export Fee Analytics PDF ──────────────────────────────────────────────
  exportFeeAnalyticsPdf: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { storagePut: storagePutPdf } = await import("../storage");
      // Inline fee collection summary
      const allDeals = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0, totalCollected = 0, totalWaived = 0, totalPending = 0;
      const dealSummaries = allDeals.map(row => {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        let collected = 0, outstanding = 0, waived = 0;
        fees.forEach(f => {
          const amt = Number(f.amount) || 0;
          const st = statuses.find(s => s.feeName === f.name)?.status ?? "pending";
          totalBilled += amt;
          if (st === "collected") { totalCollected += amt; collected += amt; }
          else if (st === "waived") { totalWaived += amt; waived += amt; }
          else { totalPending += amt; outstanding += amt; }
        });
        return { dealId: row.id, loanNumber: row.loanNumber, borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(), productType: row.productType, totalFees: fees.reduce((s, f) => s + Number(f.amount), 0), collected, outstanding };
      }).filter(d => d.totalFees > 0).sort((a, b) => b.outstanding - a.outstanding);
      const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;
      const summary = { totalBilled, totalCollected, totalWaived, totalPending, collectionRate, dealSummaries };
      const dateRange = input.startDate && input.endDate
        ? `${new Date(input.startDate).toLocaleDateString()} – ${new Date(input.endDate).toLocaleDateString()}`
        : "All Time";
      const dealRows = (summary.dealSummaries ?? []).map((d: any) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${d.loanNumber ?? "—"}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${d.borrowerName ?? "—"}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.totalFees ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.collected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.outstanding ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>`
      ).join("");
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Fee Analytics Report</title><style>body{font-family:Arial,sans-serif;color:#1e293b;margin:0;padding:32px}h1{color:#1e3a5f;margin:0 0 4px}p.subtitle{color:#64748b;margin:0 0 24px}table{width:100%;border-collapse:collapse}th{background:#1e3a5f;color:white;padding:8px;text-align:left;font-size:12px}td{font-size:13px}.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}.stat{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px}.stat-label{font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.05em}.stat-value{font-size:24px;font-weight:700;color:#1e3a5f;margin-top:4px}</style></head><body><h1>Fee Collection Report</h1><p class="subtitle">${dateRange}</p><div class="stat-grid"><div class="stat"><div class="stat-label">Total Billed</div><div class="stat-value">$${(summary.totalBilled ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Collected</div><div class="stat-value">$${(summary.totalCollected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Outstanding</div><div class="stat-value">$${(summary.totalPending ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Collection Rate</div><div class="stat-value">${summary.collectionRate ?? 0}%</div></div></div><table><thead><tr><th>Loan #</th><th>Borrower</th><th>Total Billed</th><th>Collected</th><th>Outstanding</th></tr></thead><tbody>${dealRows}</tbody></table><p style="margin-top:24px;font-size:11px;color:#94a3b8">Generated ${new Date().toLocaleString()} · Mortgage Automator</p></body></html>`;
      const { default: PDFDocument } = await import("pdfkit");
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: "A4" });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        doc.fontSize(20).fillColor("#1e3a5f").text("Fee Collection Report", { align: "left" });
        doc.fontSize(11).fillColor("#64748b").text(dateRange, { align: "left" });
        doc.moveDown();
        doc.fontSize(11).fillColor("#1e293b");
        doc.text(`Total Billed: $${(summary.totalBilled ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Collected: $${(summary.totalCollected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Outstanding: $${(summary.totalPending ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Rate: ${summary.collectionRate ?? 0}%`);
        doc.moveDown();
        const headers = ["Loan #", "Borrower", "Total Billed", "Collected", "Outstanding"];
        const colWidths = [80, 140, 90, 90, 90];
        let x = 40; const y = doc.y;
        doc.fontSize(9).fillColor("white");
        headers.forEach((h, i) => { doc.rect(x, y, colWidths[i], 18).fill("#1e3a5f"); doc.fillColor("white").text(h, x + 4, y + 4, { width: colWidths[i] - 8 }); x += colWidths[i]; });
        doc.moveDown(0.2);
        (summary.dealSummaries ?? []).forEach((d: any, ri: number) => {
          const rowY = doc.y;
          if (rowY > 760) { doc.addPage(); }
          const bg = ri % 2 === 0 ? "#f8fafc" : "white";
          let rx = 40;
          const cells = [d.loanNumber ?? "—", d.borrowerName ?? "—", `$${(d.totalFees ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, `$${(d.collected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, `$${(d.outstanding ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`];
          cells.forEach((cell, i) => { doc.rect(rx, doc.y, colWidths[i], 16).fill(bg); doc.fillColor("#1e293b").fontSize(8).text(cell, rx + 4, doc.y + 2, { width: colWidths[i] - 8 }); rx += colWidths[i]; });
          doc.moveDown(0.1);
        });
        doc.end();
      });
      const fileKey = `${tenantId}/fee-analytics-${Date.now()}.pdf`;
      const { url } = await storagePutPdf(fileKey, pdfBuffer, "application/pdf");
      return { url };
    }),

  // ── Bulk Opt-out from Automated Fee Reminders ──────────────────────────────
  bulkSetFeeReminderOptOut: protectedProcedure
    .input(z.object({
      dealIds: z.array(z.number()).min(1).max(50),
      optOut: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      let updated = 0;
      for (const dealId of input.dealIds) {
        const [deal] = await db.select({ id: deals.id }).from(deals)
          .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)))
          .limit(1);
        if (!deal) continue;
        await db.update(deals).set({ feeReminderOptOut: input.optOut } as any)
          .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)));
        updated++;
      }
      return { updated };
    }),

  getFeeReminderLog: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      search: z.string().optional(),
      statusFilter: z.enum(["all", "sent", "failed"]).default("all"),
      dateFrom: z.string().optional(), // ISO date string YYYY-MM-DD
      dateTo: z.string().optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions: any[] = [eq(feeReminderLog.tenantId, tenantId)];
      if (input.dealId !== undefined) conditions.push(eq(feeReminderLog.dealId, input.dealId));
      if (input.statusFilter === "sent") conditions.push(eq(feeReminderLog.sent, true));
      if (input.statusFilter === "failed") conditions.push(eq(feeReminderLog.sent, false));
      if (input.search && input.search.trim() !== "") {
        const q = `%${input.search.trim()}%`;
        conditions.push(or(
          like(feeReminderLog.loanNumber, q),
          like(feeReminderLog.recipientName, q),
          like(feeReminderLog.recipientEmail, q),
        ));
      }
      if (input.dateFrom) {
        const from = new Date(input.dateFrom);
        from.setHours(0, 0, 0, 0);
        conditions.push(gte(feeReminderLog.sentAt, from));
      }
      if (input.dateTo) {
        const to = new Date(input.dateTo);
        to.setHours(23, 59, 59, 999);
        conditions.push(lte(feeReminderLog.sentAt, to));
      }
      const rows = await db
        .select()
        .from(feeReminderLog)
        .where(and(...conditions))
        .orderBy(drizzleSql`${feeReminderLog.sentAt} DESC`)
        .limit(input.limit)
        .offset(input.offset);
      return rows;
    }),

  retryFeeReminder: protectedProcedure
    .input(z.object({ logId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch the original log row
      const [logRow] = await db
        .select()
        .from(feeReminderLog)
        .where(and(eq(feeReminderLog.id, input.logId), eq(feeReminderLog.tenantId, tenantId)))
        .limit(1);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Reminder log entry not found" });
      if (logRow.sent) throw new TRPCError({ code: "BAD_REQUEST", message: "This reminder was already sent successfully" });
      // Fetch tenant settings for email template
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      const subject = (settings as any)?.feeReminderEmailSubject || `Reminder: Outstanding Fees — Loan ${logRow.loanNumber ?? ""}`;
      const defaultBody = `<p>Dear ${logRow.recipientName ?? "Borrower"},</p><p>This is a reminder that you have outstanding fees on loan <strong>${logRow.loanNumber ?? ""}</strong>. Please contact us to resolve them.</p>`;
      const rawBody = (settings as any)?.feeReminderEmailBody || defaultBody;
      const body = rawBody
        .replace(/\{\{borrowerName\}\}/g, logRow.recipientName ?? "Borrower")
        .replace(/\{\{loanNumber\}\}/g, logRow.loanNumber ?? "")
        .replace(/\{\{amount\}\}/g, "")
        .replace(/\{\{daysOverdue\}\}/g, "");
      let sent = false;
      let errorMessage: string | null = null;
      try {
        await sendEmail({ to: logRow.recipientEmail, subject, html: body });
        sent = true;
      } catch (err: any) {
        errorMessage = err?.message ?? "Unknown error";
      }
      // Insert a new log row for the retry
      await db.insert(feeReminderLog).values({
        tenantId,
        dealId: logRow.dealId,
        loanNumber: logRow.loanNumber,
        recipientEmail: logRow.recipientEmail,
        recipientName: logRow.recipientName,
        triggeredBy: "manual",
        sent,
        errorMessage,
      });
      if (!sent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: errorMessage ?? "Failed to send reminder" });
      return { success: true };
    }),

  // ── Email Activity Trend (6-month rolling bar chart) ────────────────────────
  getEmailActivityTrend: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const now = new Date();
      const months: Array<{ label: string; receipts: number; reminders: number; failures: number }> = [];

      for (let i = 5; i >= 0; i--) {
        const year = now.getMonth() - i < 0 ? now.getFullYear() - 1 : now.getFullYear();
        const month = ((now.getMonth() - i) % 12 + 12) % 12;
        const start = new Date(year, month, 1);
        const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
        const label = start.toLocaleString("default", { month: "short", year: "2-digit" });

        const receiptRows = await db
          .select({ sent: feeReceiptLog.sent })
          .from(feeReceiptLog)
          .where(and(
            eq(feeReceiptLog.tenantId, tenantId),
            gte(feeReceiptLog.sentAt, start),
            lte(feeReceiptLog.sentAt, end)
          ));

        const reminderRows = await db
          .select({ sent: feeReminderLog.sent })
          .from(feeReminderLog)
          .where(and(
            eq(feeReminderLog.tenantId, tenantId),
            gte(feeReminderLog.sentAt, start),
            lte(feeReminderLog.sentAt, end)
          ));

        const receipts = receiptRows.filter((r: { sent: boolean }) => r.sent).length;
        const reminders = reminderRows.filter((r: { sent: boolean }) => r.sent).length;
        const failures =
          receiptRows.filter((r: { sent: boolean }) => !r.sent).length +
          reminderRows.filter((r: { sent: boolean }) => !r.sent).length;

        months.push({ label, receipts, reminders, failures });
      }

      return { months };
    }),

  // ── Email Activity Stats (for summary tab stat card) ──────────────────────
  getEmailActivityStats: protectedProcedure
    .input(z.object({
      month: z.string().optional(), // "YYYY-MM", defaults to current month
    }))
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      // Count receipts this month
      const receiptRows = await db
        .select({ sent: feeReceiptLog.sent })
        .from(feeReceiptLog)
        .where(
          and(
            eq(feeReceiptLog.tenantId, tenantId),
            gte(feeReceiptLog.sentAt, monthStart),
            lte(feeReceiptLog.sentAt, monthEnd)
          )
        );

      // Count reminders this month
      const reminderRows = await db
        .select({ sent: feeReminderLog.sent })
        .from(feeReminderLog)
        .where(
          and(
            eq(feeReminderLog.tenantId, tenantId),
            gte(feeReminderLog.sentAt, monthStart),
            lte(feeReminderLog.sentAt, monthEnd)
          )
        );

      const receiptsSent = receiptRows.filter((r: { sent: boolean }) => r.sent).length;
      const receiptsFailed = receiptRows.filter((r: { sent: boolean }) => !r.sent).length;
      const remindersSent = reminderRows.filter((r: { sent: boolean }) => r.sent).length;
      const remindersFailed = reminderRows.filter((r: { sent: boolean }) => !r.sent).length;
      const totalEmails = receiptsSent + remindersSent;

      return {
        receiptsSent,
        receiptsFailed,
        remindersSent,
        remindersFailed,
        totalEmails,
        monthLabel: monthStart.toLocaleString("default", { month: "long", year: "numeric" }),
      };
    }),

  // ── Fee Collection Rate Alert ─────────────────────────────────────────────
  getFeeCollectionAlertThreshold: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      return {
        threshold: typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70,
        enabled: settings.feeCollectionAlertEnabled !== false,
        lastAlertedAt: typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : null,
        lastAlertedRate: typeof settings.feeCollectionAlertLastRate === "number" ? settings.feeCollectionAlertLastRate : null,
      };
    }),

  setFeeCollectionAlertThreshold: protectedProcedure
    .input(z.object({ threshold: z.number().min(0).max(100), enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const existing = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const updated = { ...existing, feeCollectionAlertThreshold: input.threshold, feeCollectionAlertEnabled: input.enabled };
      if (rows[0]) {
        await db.update(tenantSettings).set({ settings: updated }).where(eq(tenantSettings.tenantId, tenantId));
      } else {
        await db.insert(tenantSettings).values({ tenantId, settings: updated } as any);
      }
      return { success: true, threshold: input.threshold, enabled: input.enabled };
    }),

  checkAndAlertCollectionRate: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const threshold = typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70;
      if (settings.feeCollectionAlertEnabled === false) return { alerted: false, reason: "alerts_disabled", collectionRate: 0, threshold };
      const dealRows = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0; let totalCollected = 0;
      for (const row of dealRows) {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          totalBilled += amt;
          if ((statuses.find(s => s.feeName === fee.name)?.status ?? "pending") === "collected") totalCollected += amt;
        }
      }
      const collectionRate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
      const rate = Math.round(collectionRate * 10) / 10;
      if (collectionRate >= threshold) return { alerted: false, reason: "above_threshold", collectionRate: rate, threshold };
      const lastAt = typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : 0;
      if ((Date.now() - lastAt) < 24 * 60 * 60 * 1000) return { alerted: false, reason: "rate_limited", collectionRate: rate, threshold };
      const fmt = (n: number) => n >= 1_000_000 ? `$${(n/1_000_000).toFixed(2)}M` : n >= 1_000 ? `$${(n/1_000).toFixed(1)}K` : `$${n.toFixed(0)}`;
      await notifyOwner({
        title: `⚠️ Fee Collection Rate Alert: ${Math.round(collectionRate)}% (below ${threshold}% threshold)`,
        content: `Portfolio fee collection rate has dropped to **${rate}%**, below the configured threshold of **${threshold}%**.\n\n- Total billed: ${fmt(totalBilled)}\n- Total collected: ${fmt(totalCollected)}\n- Outstanding: ${fmt(totalBilled - totalCollected)}\n\nReview the [Fee Analytics](/fee-analytics) page for deal-level details.`,
      });
      await db.update(tenantSettings).set({ settings: { ...settings, feeCollectionAlertLastAt: Date.now(), feeCollectionAlertLastRate: rate } }).where(eq(tenantSettings.tenantId, tenantId));
      return { alerted: true, reason: "below_threshold", collectionRate: rate, threshold };
    }),

  // Dry-run: compute collection rate and preview alert without firing notifyOwner or updating lastAlertedAt.
  // Bypasses the 24h rate-limit — useful for testing the alert before the 08:00 AM cron fires.
  checkFeeCollectionRateNow: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const threshold = typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70;
      const alertEnabled = settings.feeCollectionAlertEnabled !== false;
      const lastAt = typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : null;
      const dealRows = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0; let totalCollected = 0;
      for (const row of dealRows) {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          totalBilled += amt;
          if ((statuses.find(s => s.feeName === fee.name)?.status ?? "pending") === "collected") totalCollected += amt;
        }
      }
      const collectionRate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
      const rate = Math.round(collectionRate * 10) / 10;
      const wouldAlert = alertEnabled && rate < threshold;
      const fmt = (n: number) => n >= 1_000_000 ? `$${(n/1_000_000).toFixed(2)}M` : n >= 1_000 ? `$${(n/1_000).toFixed(1)}K` : `$${n.toFixed(0)}`;
      return {
        dryRun: true,
        collectionRate: rate,
        threshold,
        alertEnabled,
        wouldAlert,
        totalBilled: fmt(totalBilled),
        totalCollected: fmt(totalCollected),
        outstanding: fmt(totalBilled - totalCollected),
        lastAlertedAt: lastAt ? new Date(lastAt).toISOString() : null,
        reason: !alertEnabled ? "alerts_disabled" : rate >= threshold ? "above_threshold" : "would_alert",
      };
    }),
});
// ─────────────────────────────────────────────
// APP ROUTER
