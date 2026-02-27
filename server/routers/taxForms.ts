import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { taxForms, loans, paymentTransactions, tenantSettings, deals } from "../../drizzle/schema";
import { eq, and, desc, sql } from "drizzle-orm";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(amount: number): string {
  return amount.toFixed(2);
}

function currentTaxYear(): number {
  return new Date().getFullYear() - 1; // Default to previous year
}

// ─── Compute interest/principal paid for a loan in a given tax year ───────────
async function computeLoanTaxSummary(
  db: Awaited<ReturnType<typeof getDb>>,
  loanId: number,
  taxYear: number
) {
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

  const yearStart = new Date(`${taxYear}-01-01T00:00:00.000Z`);
  const yearEnd = new Date(`${taxYear}-12-31T23:59:59.999Z`);

  // Get all completed payments in the tax year
  const payments = await db
    .select()
    .from(paymentTransactions)
    .where(
      and(
        eq(paymentTransactions.loanId, loanId),
        eq(paymentTransactions.status, "posted"),
        sql`${paymentTransactions.paymentDate} >= ${yearStart}`,
        sql`${paymentTransactions.paymentDate} <= ${yearEnd}`
      )
    );

  let totalInterest = 0;
  let totalPrincipal = 0;
  let totalFees = 0;

  for (const p of payments) {
    totalInterest += parseFloat(String(p.allocatedInterest ?? 0));
    totalPrincipal += parseFloat(String(p.allocatedPrincipal ?? 0));
    totalFees += parseFloat(String(p.allocatedFees ?? 0));
  }

  return {
    totalInterest,
    totalPrincipal,
    totalFees,
    paymentCount: payments.length,
  };
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const taxFormsRouter = router({
  // List all tax forms for the tenant (filterable by year and type)
  list: protectedProcedure
    .input(z.object({
      taxYear: z.number().optional(),
      formType: z.enum(["1098", "1099-INT", "T5"]).optional(),
      status: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const conditions = [eq(taxForms.tenantId, tenantId)];
      if (input.taxYear) conditions.push(eq(taxForms.taxYear, input.taxYear));
      if (input.formType) conditions.push(eq(taxForms.formType, input.formType));
      if (input.status) conditions.push(eq(taxForms.status, input.status));

      const forms = await db
        .select()
        .from(taxForms)
        .where(and(...conditions))
        .orderBy(desc(taxForms.createdAt));

      return forms;
    }),

  // Get a single tax form
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [form] = await db
        .select()
        .from(taxForms)
        .where(and(eq(taxForms.id, input.id), eq(taxForms.tenantId, tenantId)));

      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      return form;
    }),

  // Preview computed values for a loan before generating the form
  preview: protectedProcedure
    .input(z.object({ loanId: z.number(), taxYear: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Verify loan belongs to tenant
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const summary = await computeLoanTaxSummary(db, input.loanId, input.taxYear);
      return { loan, summary };
    }),

  // Generate a 1098 form for a loan
  generate1098: protectedProcedure
    .input(z.object({
      loanId: z.number(),
      taxYear: z.number(),
      borrowerTin: z.string().optional(),
      lenderTin: z.string().optional(),
      pointsPaid: z.string().optional(),
      mortgageInsurancePremiums: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Get loan + deal info
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // Get deal for borrower address
      const [deal] = loan.dealId
        ? await db.select().from(deals).where(eq(deals.id, loan.dealId))
        : [null];

      // Get tenant settings for lender name
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId));
      const lenderName = (settings?.settings as any)?.companyName ?? "Private Lender";
      const lenderAddress = (settings?.settings as any)?.address ?? "";

      // Compute interest paid
      const summary = await computeLoanTaxSummary(db, input.loanId, input.taxYear);

      // Check for duplicate
      const [existing] = await db
        .select()
        .from(taxForms)
        .where(and(
          eq(taxForms.loanId, input.loanId),
          eq(taxForms.taxYear, input.taxYear),
          eq(taxForms.formType, "1098"),
          eq(taxForms.tenantId, tenantId)
        ));
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "A 1098 for this loan and tax year already exists. Delete it first to regenerate." });

      const borrowerName = `${(deal as any)?.borrowerFirstName ?? ""} ${(deal as any)?.borrowerLastName ?? ""}`.trim() || loan.loanNumber;
      const borrowerAddress = deal
        ? [
            (deal as any).propertyAddress,
            (deal as any).propertyCity,
            (deal as any).propertyState,
            (deal as any).propertyZip,
          ].filter(Boolean).join(", ")
        : "";

      const [inserted] = await db.insert(taxForms).values({
        tenantId,
        loanId: input.loanId,
        taxYear: input.taxYear,
        formType: "1098",
        borrowerName,
        borrowerTin: input.borrowerTin ? `***-**-${input.borrowerTin.slice(-4)}` : undefined,
        borrowerAddress,
        lenderName,
        lenderTin: input.lenderTin ? `**-***${input.lenderTin.slice(-4)}` : undefined,
        lenderAddress,
        mortgageInterestReceived: fmt(summary.totalInterest),
        outstandingPrincipal: fmt(parseFloat(String(loan.currentPrincipal ?? loan.originalPrincipal ?? 0))),
        originationDate: loan.fundedDate ? new Date(loan.fundedDate).toISOString().slice(0, 10) : undefined,
        pointsPaid: input.pointsPaid ?? "0.00",
        mortgageInsurancePremiums: input.mortgageInsurancePremiums ?? "0.00",
        propertyAddress: borrowerAddress,
        totalInterestPaid: fmt(summary.totalInterest),
        totalPrincipalPaid: fmt(summary.totalPrincipal),
        paymentCount: summary.paymentCount,
        generatedBy: ctx.user.id,
        status: "ready",
      });

      const newId = (inserted as any).insertId;
      const [form] = await db.select().from(taxForms).where(eq(taxForms.id, newId));
      return form;
    }),

  // Generate a 1099-INT form for a loan
  generate1099: protectedProcedure
    .input(z.object({
      loanId: z.number(),
      taxYear: z.number(),
      payerTin: z.string().optional(),
      recipientTin: z.string().optional(),
      federalTaxWithheld: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const [deal] = loan.dealId
        ? await db.select().from(deals).where(eq(deals.id, loan.dealId))
        : [null];

      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId));
      const lenderName = (settings?.settings as any)?.companyName ?? "Private Lender";

      const summary = await computeLoanTaxSummary(db, input.loanId, input.taxYear);

      const [existing] = await db
        .select()
        .from(taxForms)
        .where(and(
          eq(taxForms.loanId, input.loanId),
          eq(taxForms.taxYear, input.taxYear),
          eq(taxForms.formType, "1099-INT"),
          eq(taxForms.tenantId, tenantId)
        ));
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "A 1099-INT for this loan and tax year already exists." });

      const borrowerName = `${(deal as any)?.borrowerFirstName ?? ""} ${(deal as any)?.borrowerLastName ?? ""}`.trim() || loan.loanNumber;

      const [inserted] = await db.insert(taxForms).values({
        tenantId,
        loanId: input.loanId,
        taxYear: input.taxYear,
        formType: "1099-INT",
        borrowerName,
        borrowerTin: input.recipientTin ? `***-**-${input.recipientTin.slice(-4)}` : undefined,
        lenderName,
        lenderTin: input.payerTin ? `**-***${input.payerTin.slice(-4)}` : undefined,
        interestIncome: fmt(summary.totalInterest),
        federalIncomeTaxWithheld: input.federalTaxWithheld ?? "0.00",
        totalInterestPaid: fmt(summary.totalInterest),
        totalPrincipalPaid: fmt(summary.totalPrincipal),
        paymentCount: summary.paymentCount,
        generatedBy: ctx.user.id,
        status: "ready",
      });

      const newId = (inserted as any).insertId;
      const [form] = await db.select().from(taxForms).where(eq(taxForms.id, newId));
      return form;
    }),

  // Mark a form as filed
  markFiled: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      await db
        .update(taxForms)
        .set({ status: "filed", filedAt: new Date(), filedBy: ctx.user.id })
        .where(and(eq(taxForms.id, input.id), eq(taxForms.tenantId, tenantId)));

      return { success: true };
    }),

  // Delete a draft form
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [form] = await db
        .select()
        .from(taxForms)
        .where(and(eq(taxForms.id, input.id), eq(taxForms.tenantId, tenantId)));
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      if (form.status === "filed") throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot delete a filed form." });

      await db.delete(taxForms).where(eq(taxForms.id, input.id));
      return { success: true };
    }),

  // Batch generate 1098s for all active loans in a tax year
  batchGenerate1098: protectedProcedure
    .input(z.object({ taxYear: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Get all loans for this tenant
      const allLoans = await db
        .select()
        .from(loans)
        .where(eq(loans.tenantId, tenantId));

      // Get tenant settings
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId));
      const lenderName = (settings?.settings as any)?.companyName ?? "Private Lender";
      const lenderAddress = (settings?.settings as any)?.address ?? "";

      let generated = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const loan of allLoans) {
        try {
          // Check if form already exists
          const [existing] = await db
            .select()
            .from(taxForms)
            .where(and(
              eq(taxForms.loanId, loan.id),
              eq(taxForms.taxYear, input.taxYear),
              eq(taxForms.formType, "1098"),
              eq(taxForms.tenantId, tenantId)
            ));
          if (existing) { skipped++; continue; }

          const summary = await computeLoanTaxSummary(db, loan.id, input.taxYear);
          if (summary.paymentCount === 0) { skipped++; continue; }

          const [deal] = loan.dealId
            ? await db.select().from(deals).where(eq(deals.id, loan.dealId))
            : [null];

          const borrowerName = `${(deal as any)?.borrowerFirstName ?? ""} ${(deal as any)?.borrowerLastName ?? ""}`.trim() || loan.loanNumber;
          const borrowerAddress = deal
            ? [(deal as any).propertyAddress, (deal as any).propertyCity, (deal as any).propertyState].filter(Boolean).join(", ")
            : "";

          await db.insert(taxForms).values({
            tenantId,
            loanId: loan.id,
            taxYear: input.taxYear,
            formType: "1098",
            borrowerName,
            borrowerAddress,
            lenderName,
            lenderAddress,
            mortgageInterestReceived: fmt(summary.totalInterest),
            outstandingPrincipal: fmt(parseFloat(String(loan.currentPrincipal ?? loan.originalPrincipal ?? 0))),
            originationDate: loan.fundedDate ? new Date(loan.fundedDate).toISOString().slice(0, 10) : undefined,
            propertyAddress: borrowerAddress,
            totalInterestPaid: fmt(summary.totalInterest),
            totalPrincipalPaid: fmt(summary.totalPrincipal),
            paymentCount: summary.paymentCount,
            generatedBy: ctx.user.id,
            status: "ready",
          });
          generated++;
        } catch (e: any) {
          errors.push(`Loan ${loan.loanNumber}: ${e.message}`);
        }
      }

      return { generated, skipped, errors };
    }),

  // ── Get Loan Tax Summary (for LoanDetail widget) ─────────────────────────
  getLoanTaxSummary: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      taxYear: z.number().int().min(2000).max(2100).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const year = input.taxYear ?? new Date().getFullYear();
      const summary = await computeLoanTaxSummary(db, input.loanId, year);
      // Check if a 1098 has been generated for this loan/year
      const [existingForm] = await db
        .select({ id: taxForms.id, status: taxForms.status, createdAt: taxForms.createdAt })
        .from(taxForms)
        .where(and(
          eq(taxForms.loanId, input.loanId),
          eq(taxForms.tenantId, tenantId),
          eq(taxForms.taxYear, year),
          eq(taxForms.formType, "1098"),
        ))
        .limit(1);
      return {
        taxYear: year,
        totalInterest: summary.totalInterest,
        totalPrincipal: summary.totalPrincipal,
        paymentCount: summary.paymentCount,
        form1098: existingForm ?? null,
      };
    }),

  // ── Generate T5 (Canadian Statement of Investment Income) ─────────────────────────
  generateT5: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      taxYear: z.number().int().min(2000).max(2100),
      recipientSin: z.string().max(20).optional(),
      payerBn: z.string().max(20).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      const [deal] = loan.dealId
        ? await db.select().from(deals).where(eq(deals.id, loan.dealId))
        : [null];
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId));
      const lenderName = (settings?.settings as any)?.companyName ?? "Private Lender";
      const summary = await computeLoanTaxSummary(db, input.loanId, input.taxYear);
      const [existing] = await db
        .select()
        .from(taxForms)
        .where(and(
          eq(taxForms.loanId, input.loanId),
          eq(taxForms.taxYear, input.taxYear),
          eq(taxForms.formType, "T5"),
          eq(taxForms.tenantId, tenantId)
        ));
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "A T5 for this loan and tax year already exists." });
      const borrowerName = `${(deal as any)?.borrowerFirstName ?? ""} ${(deal as any)?.borrowerLastName ?? ""}`.trim() || loan.loanNumber;
      const [inserted] = await db.insert(taxForms).values({
        tenantId,
        loanId: input.loanId,
        taxYear: input.taxYear,
        formType: "T5",
        borrowerName,
        // T5 Box 13: Interest from Canadian sources
        interestIncome: fmt(summary.totalInterest),
        lenderName,
        lenderTin: input.payerBn ? `**-***${input.payerBn.slice(-4)}` : undefined,
        borrowerTin: input.recipientSin ? `***-***-${input.recipientSin.slice(-3)}` : undefined,
        totalInterestPaid: fmt(summary.totalInterest),
        totalPrincipalPaid: fmt(summary.totalPrincipal),
        paymentCount: summary.paymentCount,
        generatedBy: ctx.user.id,
        status: "ready",
      });
      const newId = (inserted as any).insertId;
      const [form] = await db.select().from(taxForms).where(eq(taxForms.id, newId));
      return form;
    }),

  // ── Batch Generate T5s (Canadian — all loans with interest payments) ─────────
  batchGenerateT5: protectedProcedure
    .input(z.object({ taxYear: z.number().int().min(2000).max(2100) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const allLoans = await db
        .select()
        .from(loans)
        .where(eq(loans.tenantId, tenantId));
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId));
      const lenderName = (settings?.settings as any)?.companyName ?? "Private Lender";
      let generated = 0;
      let skipped = 0;
      const errors: string[] = [];
      for (const loan of allLoans) {
        try {
          const [existing] = await db
            .select({ id: taxForms.id })
            .from(taxForms)
            .where(and(
              eq(taxForms.loanId, loan.id),
              eq(taxForms.taxYear, input.taxYear),
              eq(taxForms.formType, "T5"),
              eq(taxForms.tenantId, tenantId)
            ));
          if (existing) { skipped++; continue; }
          const summary = await computeLoanTaxSummary(db, loan.id, input.taxYear);
          if (summary.paymentCount === 0) { skipped++; continue; }
          const [deal] = loan.dealId
            ? await db.select().from(deals).where(eq(deals.id, loan.dealId))
            : [null];
          const borrowerName = `${(deal as any)?.borrowerFirstName ?? ""} ${(deal as any)?.borrowerLastName ?? ""}`.trim() || loan.loanNumber;
          await db.insert(taxForms).values({
            tenantId,
            loanId: loan.id,
            taxYear: input.taxYear,
            formType: "T5",
            borrowerName,
            interestIncome: fmt(summary.totalInterest),
            lenderName,
            totalInterestPaid: fmt(summary.totalInterest),
            totalPrincipalPaid: fmt(summary.totalPrincipal),
            paymentCount: summary.paymentCount,
            generatedBy: ctx.user.id,
            status: "ready",
          });
          generated++;
        } catch (e: any) {
          errors.push(`Loan ${loan.loanNumber}: ${e.message}`);
        }
      }
      return { generated, skipped, errors };
    }),
});
