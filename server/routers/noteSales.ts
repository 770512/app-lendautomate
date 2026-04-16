/**
 * Priority 3b — Note Sale Workflow Router
 * Manages the full lifecycle of a note sale:
 *   draft → due_diligence → loi_signed → purchase_agreement → closed
 *   (any stage can transition to cancelled)
 */
import { z } from "zod";
import { eq, and, desc, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { noteSales, noteSaleLoans, loans } from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";

// ─── Status machine ───────────────────────────────────────────────────────────
const NOTE_SALE_STATUSES = [
  "draft",
  "due_diligence",
  "loi_signed",
  "purchase_agreement",
  "closed",
  "cancelled",
] as const;
type NoteSaleStatus = (typeof NOTE_SALE_STATUSES)[number];

const VALID_TRANSITIONS: Record<NoteSaleStatus, NoteSaleStatus[]> = {
  draft: ["due_diligence", "cancelled"],
  due_diligence: ["loi_signed", "cancelled"],
  loi_signed: ["purchase_agreement", "cancelled"],
  purchase_agreement: ["closed", "cancelled"],
  closed: [],
  cancelled: [],
};

function assertTransition(from: NoteSaleStatus, to: NoteSaleStatus) {
  if (!VALID_TRANSITIONS[from]?.includes(to)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Cannot transition note sale from '${from}' to '${to}'`,
    });
  }
}

function generateReferenceNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(Math.random() * 90000) + 10000;
  return `NS-${year}-${rand}`;
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const noteSalesRouter = router({
  list: protectedProcedure
    .input(z.object({
      status: z.enum(NOTE_SALE_STATUSES).optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const conditions = [eq(noteSales.tenantId, Number(ctx.user.tenantId!))];
      if (input.status) conditions.push(eq(noteSales.status, input.status));
      return db
        .select()
        .from(noteSales)
        .where(and(...conditions))
        .orderBy(desc(noteSales.createdAt))
        .limit(input.limit)
        .offset(input.offset);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.id), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      const saleLoans = await db
        .select()
        .from(noteSaleLoans)
        .where(eq(noteSaleLoans.noteSaleId, input.id));
      return { ...sale, loans: saleLoans };
    }),

  create: protectedProcedure
    .input(z.object({
      buyerName: z.string().max(255).optional(),
      buyerEmail: z.string().email().max(255).optional(),
      buyerPhone: z.string().max(64).optional(),
      askingPrice: z.string().optional(),
      notes: z.string().optional(),
      loanIds: z.array(z.number().int()).min(1).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const referenceNumber = generateReferenceNumber();
      const [result] = await db.insert(noteSales).values({
        tenantId: ctx.user.tenantId!,
        referenceNumber,
        status: "draft",
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail,
        buyerPhone: input.buyerPhone,
        askingPrice: input.askingPrice,
        notes: input.notes,
        createdByUserId: ctx.user.id,
      });
      const noteSaleId = (result as { insertId: number }).insertId;
      if (input.loanIds.length > 0) {
        const loanRows = await db
          .select({ id: loans.id, currentPrincipal: loans.currentPrincipal })
          .from(loans)
          .where(and(inArray(loans.id, input.loanIds), eq(loans.tenantId, Number(ctx.user.tenantId!))));
        if (loanRows.length > 0) {
          await db.insert(noteSaleLoans).values(
            loanRows.map(l => ({
              noteSaleId,
              loanId: l.id,
              tenantId: ctx.user.tenantId!,
              currentUpb: l.currentPrincipal,
            }))
          );
        }
      }
      await notifyOwner({
        title: `Note Sale Created: ${referenceNumber}`,
        content: `A new note sale package (${input.loanIds.length} loans) has been created by ${ctx.user.name ?? "a user"}.`,
      });
      return { id: noteSaleId, referenceNumber };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      buyerName: z.string().max(255).optional(),
      buyerEmail: z.string().email().max(255).optional(),
      buyerPhone: z.string().max(64).optional(),
      askingPrice: z.string().optional(),
      agreedPrice: z.string().optional(),
      closingDate: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const { id, ...fields } = input;
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, id), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      if (sale.status === "closed" || sale.status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot update a closed or cancelled note sale" });
      }
      await db.update(noteSales).set({
        ...fields,
        closingDate: fields.closingDate ? new Date(fields.closingDate) : undefined,
      }).where(eq(noteSales.id, id));
      return { success: true };
    }),

  advanceStatus: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      toStatus: z.enum(NOTE_SALE_STATUSES),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.id), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      assertTransition(sale.status as NoteSaleStatus, input.toStatus);
      const now = new Date();
      const timestampFields: Record<string, Date | null> = {};
      if (input.toStatus === "loi_signed") timestampFields.loiSignedAt = now;
      if (input.toStatus === "purchase_agreement") timestampFields.purchaseAgreementSignedAt = now;
      if (input.toStatus === "closed") timestampFields.closedAt = now;
      await db.update(noteSales)
        .set({ status: input.toStatus, ...timestampFields })
        .where(eq(noteSales.id, input.id));
      if (input.toStatus === "closed") {
        await notifyOwner({
          title: `Note Sale Closed: ${sale.referenceNumber}`,
          content: `Note sale ${sale.referenceNumber} has been closed. Agreed price: ${sale.agreedPrice ?? "N/A"}.`,
        });
      }
      return { success: true, newStatus: input.toStatus };
    }),

  addLoans: protectedProcedure
    .input(z.object({
      noteSaleId: z.number().int(),
      loanIds: z.array(z.number().int()).min(1).max(200),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.noteSaleId), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      if (sale.status === "closed" || sale.status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot add loans to a closed or cancelled note sale" });
      }
      const loanRows = await db
        .select({ id: loans.id, currentPrincipal: loans.currentPrincipal })
        .from(loans)
        .where(and(inArray(loans.id, input.loanIds), eq(loans.tenantId, Number(ctx.user.tenantId!))));
      if (loanRows.length > 0) {
        await db.insert(noteSaleLoans).values(
          loanRows.map(l => ({
            noteSaleId: input.noteSaleId,
            loanId: l.id,
            tenantId: ctx.user.tenantId!,
            currentUpb: l.currentPrincipal,
          }))
        );
      }
      return { added: loanRows.length };
    }),

  removeLoan: protectedProcedure
    .input(z.object({
      noteSaleId: z.number().int(),
      loanId: z.number().int(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.noteSaleId), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      if (sale.status === "closed" || sale.status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot remove loans from a closed or cancelled note sale" });
      }
      await db.delete(noteSaleLoans).where(
        and(eq(noteSaleLoans.noteSaleId, input.noteSaleId), eq(noteSaleLoans.loanId, input.loanId))
      );
      return { success: true };
    }),

  generatePackageTape: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.id), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      const saleLoans = await db
        .select()
        .from(noteSaleLoans)
        .where(eq(noteSaleLoans.noteSaleId, input.id));
      if (!saleLoans.length) return { csv: "", loanCount: 0 };
      const loanIds = saleLoans.map(sl => sl.loanId);
      const loanRows = await db
        .select()
        .from(loans)
        .where(and(inArray(loans.id, loanIds), eq(loans.tenantId, Number(ctx.user.tenantId!))));
      const { buildLoanTapeRow, rowsToCsv } = await import("../services/loanTapeService");
      const rows = loanRows.map(l => buildLoanTapeRow(l));
      return { csv: rowsToCsv(rows), loanCount: loanRows.length };
    }),

  getValidTransitions: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const [sale] = await db
        .select()
        .from(noteSales)
        .where(and(eq(noteSales.id, input.id), eq(noteSales.tenantId, Number(ctx.user.tenantId!))));
      if (!sale) throw new TRPCError({ code: "NOT_FOUND", message: "Note sale not found" });
      return VALID_TRANSITIONS[sale.status as NoteSaleStatus] ?? [];
    }),
});
