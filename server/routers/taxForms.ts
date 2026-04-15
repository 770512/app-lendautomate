import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { taxForms, loans, paymentTransactions, tenantSettings, deals, fireSubmissions } from "../../drizzle/schema";
import { eq, and, desc, sql, inArray, ne } from "drizzle-orm";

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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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
      const tenantId = ctx.user.tenantId!;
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

  // ── Correct a filed form ────────────────────────────────────────────────────
  // Creates a new 'corrected' form linked to the original, re-computing amounts
  // from current payment history. The original form is marked 'corrected'.
  correct: protectedProcedure
    .input(z.object({
      originalFormId: z.number().int().positive(),
      correctionReason: z.string().min(10, "Please provide a reason (min 10 characters)"),
      // Optional overrides — if not provided, re-computed from payment history
      borrowerTin: z.string().optional(),
      lenderTin: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Load the original form
      const [original] = await db
        .select()
        .from(taxForms)
        .where(and(eq(taxForms.id, input.originalFormId), eq(taxForms.tenantId, tenantId)));
      if (!original) throw new TRPCError({ code: "NOT_FOUND", message: "Original form not found" });
      if (original.status !== "filed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only filed forms can be corrected. File the original form first." });
      }

      // Check no correction already exists for this original
      const [existingCorrection] = await db
        .select({ id: taxForms.id })
        .from(taxForms)
        .where(and(
          eq(taxForms.correctedFormId, input.originalFormId),
          eq(taxForms.tenantId, tenantId)
        ))
        .limit(1);
      if (existingCorrection) {
        throw new TRPCError({ code: "CONFLICT", message: "A correction for this form already exists." });
      }

      // Re-compute amounts from current payment history
      const summary = await computeLoanTaxSummary(db, original.loanId, original.taxYear);

      // Build the corrected form values — copy original, override with fresh computation
      const correctedValues: any = {
        tenantId,
        loanId: original.loanId,
        taxYear: original.taxYear,
        formType: original.formType,
        borrowerName: original.borrowerName,
        borrowerTin: input.borrowerTin
          ? `***-**-${input.borrowerTin.slice(-4)}`
          : original.borrowerTin,
        borrowerAddress: original.borrowerAddress,
        lenderName: original.lenderName,
        lenderTin: input.lenderTin
          ? `**-***${input.lenderTin.slice(-4)}`
          : original.lenderTin,
        lenderAddress: original.lenderAddress,
        propertyAddress: original.propertyAddress,
        // Re-computed amounts
        totalInterestPaid: fmt(summary.totalInterest),
        totalPrincipalPaid: fmt(summary.totalPrincipal),
        paymentCount: summary.paymentCount,
        generatedBy: ctx.user.id,
        status: "ready",
        correctedFormId: original.id,
        correctionReason: input.correctionReason,
      };

      // Map amounts to form-type-specific fields
      if (original.formType === "1098") {
        correctedValues.mortgageInterestReceived = fmt(summary.totalInterest);
        correctedValues.outstandingPrincipal = original.outstandingPrincipal;
        correctedValues.originationDate = original.originationDate;
        correctedValues.pointsPaid = original.pointsPaid;
        correctedValues.mortgageInsurancePremiums = original.mortgageInsurancePremiums;
      } else if (original.formType === "1099-INT" || original.formType === "T5") {
        correctedValues.interestIncome = fmt(summary.totalInterest);
        correctedValues.federalIncomeTaxWithheld = original.federalIncomeTaxWithheld ?? "0.00";
      }

      // Insert the corrected form
      const [inserted] = await db.insert(taxForms).values(correctedValues);
      const newId = (inserted as any).insertId;

      // Mark the original form as 'corrected'
      await db.update(taxForms)
        .set({ status: "corrected", updatedAt: new Date() })
        .where(eq(taxForms.id, original.id));

      const [correctedForm] = await db.select().from(taxForms).where(eq(taxForms.id, newId));
      return correctedForm;
    }),

  // ── Get correction diff: compare corrected form vs original ─────────────────
  getCorrectionDiff: protectedProcedure
    .input(z.object({ correctedFormId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [corrected] = await db
        .select()
        .from(taxForms)
        .where(and(eq(taxForms.id, input.correctedFormId), eq(taxForms.tenantId, tenantId)));
      if (!corrected) throw new TRPCError({ code: "NOT_FOUND", message: "Corrected form not found" });
      if (!corrected.correctedFormId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This form is not a correction" });
      }

      const [original] = await db
        .select()
        .from(taxForms)
        .where(and(eq(taxForms.id, corrected.correctedFormId), eq(taxForms.tenantId, tenantId)));
      if (!original) throw new TRPCError({ code: "NOT_FOUND", message: "Original form not found" });

      // Build a diff of changed fields
      const TRACKED_FIELDS = [
        "mortgageInterestReceived", "outstandingPrincipal", "originationDate",
        "pointsPaid", "mortgageInsurancePremiums", "refundOfOverpaidInterest",
        "interestIncome", "federalIncomeTaxWithheld",
        "totalInterestPaid", "totalPrincipalPaid", "paymentCount",
        "borrowerName", "borrowerTin", "lenderName", "lenderTin",
        "borrowerAddress", "lenderAddress", "propertyAddress",
      ] as const;

      const diff: { field: string; original: string | null; corrected: string | null }[] = [];
      for (const field of TRACKED_FIELDS) {
        const origVal = String((original as any)[field] ?? "");
        const corrVal = String((corrected as any)[field] ?? "");
        if (origVal !== corrVal) {
          diff.push({ field, original: origVal || null, corrected: corrVal || null });
        }
      }

      return {
        original,
        corrected,
        diff,
        correctionReason: corrected.correctionReason,
      };
    }),

  // ── Export to IRS FIRE (Publication 1220 fixed-width format) ────────────────
  // Returns a .txt file content string ready for upload to the IRS FIRE system.
  // Supports 1098 (form type A) and 1099-INT (form type B).
  exportToIRS: protectedProcedure
    .input(z.object({
      taxYear: z.number().int().min(2000).max(2100),
      formType: z.enum(["1098", "1099-INT"]),
      // Transmitter info (required by IRS Pub 1220)
      transmitterTin: z.string().min(9).max(9),
      transmitterName: z.string().max(80),
      transmitterCity: z.string().max(40).optional(),
      transmitterState: z.string().max(2).optional(),
      transmitterZip: z.string().max(9).optional(),
      contactName: z.string().max(40).optional(),
      contactPhone: z.string().max(15).optional(),
      contactEmail: z.string().max(50).optional(),
      // Test or production submission
      isTest: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Load all filed/ready forms for the year and type
      const forms = await db
        .select()
        .from(taxForms)
        .where(and(
          eq(taxForms.tenantId, tenantId),
          eq(taxForms.taxYear, input.taxYear),
          eq(taxForms.formType, input.formType),
        ))
        .orderBy(taxForms.id);

      if (forms.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: `No ${input.formType} forms found for ${input.taxYear}` });
      }

      // ── IRS Publication 1220 Fixed-Width Format ──────────────────────────────
      // Record types: T (Transmitter), A (Payer), B (Payee), C (End of Payer), F (End of File)
      // All records are exactly 750 characters wide.

      const pad = (s: string | null | undefined, len: number, right = false): string => {
        const str = (s ?? "").replace(/[^\x20-\x7E]/g, " ").substring(0, len);
        return right ? str.padStart(len, " ") : str.padEnd(len, " ");
      };
      const padNum = (n: string | null | undefined, len: number): string => {
        const digits = (n ?? "0").replace(/[^0-9]/g, "").substring(0, len);
        return digits.padStart(len, "0");
      };
      const fmtAmount = (s: string | null | undefined): string => {
        // IRS format: 12-digit cents, no decimal point
        const dollars = parseFloat(s ?? "0");
        const cents = Math.round(dollars * 100);
        return String(cents).padStart(12, "0");
      };
      const yearStr = String(input.taxYear);
      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

      const lines: string[] = [];

      // ── T Record (Transmitter) ───────────────────────────────────────────────
      const tRecord = [
        "T",                                          // pos 1: record type
        yearStr,                                       // pos 2-5: tax year
        input.isTest ? "T" : " ",                     // pos 6: test file indicator
        padNum(input.transmitterTin, 9),              // pos 7-15: transmitter TIN
        pad("0001", 4),                               // pos 16-19: transmitter control code
        pad(" ", 7),                                  // pos 20-26: blank
        input.isTest ? "T" : " ",                     // pos 27: prior year indicator
        pad(input.transmitterName, 80),               // pos 28-107: transmitter name
        pad(input.transmitterCity ?? "", 40),         // pos 108-147: city
        pad(input.transmitterState ?? "  ", 2),       // pos 148-149: state
        padNum(input.transmitterZip ?? "0", 9),       // pos 150-158: ZIP
        pad(" ", 15),                                 // pos 159-173: blank
        padNum(String(forms.length), 8),              // pos 174-181: total payee records
        pad(input.contactName ?? "", 40),             // pos 182-221: contact name
        pad(input.contactPhone ?? "", 15),            // pos 222-236: contact phone
        pad(input.contactEmail ?? "", 50),            // pos 237-286: contact email
        pad(" ", 91),                                 // pos 287-377: blank
        pad("0001", 4),                               // pos 378-381: sequence number
        pad(" ", 10),                                 // pos 382-391: blank
        pad("IRSTAX", 6),                             // pos 392-397: vendor indicator
        pad(" ", 353),                                // pos 398-750: blank
      ].join("");
      lines.push(tRecord.substring(0, 750));

      // ── A Record (Payer) — one per unique payer (lender) ────────────────────
      // Group forms by lender TIN
      const payerGroups = new Map<string, typeof forms>();
      for (const f of forms) {
        const key = f.lenderTin ?? "UNKNOWN";
        if (!payerGroups.has(key)) payerGroups.set(key, []);
        payerGroups.get(key)!.push(f);
      }

      let totalBRecords = 0;
      let totalPaymentAmount = 0;

      for (const [, groupForms] of Array.from(payerGroups)) {
        const payer = groupForms[0];
        const amountCode = input.formType === "1098" ? "1" : "1"; // Box 1 for both
        const typeCode = input.formType === "1098" ? "08" : "06"; // IRS form type codes

        const aRecord = [
          "A",                                         // pos 1: record type
          yearStr,                                      // pos 2-5: tax year
          pad(" ", 1),                                  // pos 6: blank
          padNum((payer.lenderTin ?? "").replace(/[^0-9]/g, ""), 9), // pos 7-15: payer TIN
          pad("0001", 4),                               // pos 16-19: payer name control
          pad(" ", 1),                                  // pos 20: last filing indicator
          typeCode,                                     // pos 21-22: type of return
          amountCode.padEnd(16, "0"),                   // pos 23-38: amount codes
          pad(" ", 8),                                  // pos 39-46: blank
          input.isTest ? "1" : "0",                    // pos 47: foreign entity indicator
          pad(payer.lenderName, 80),                   // pos 48-127: first payer name line
          pad(" ", 40),                                // pos 128-167: second payer name line
          pad(payer.lenderAddress ?? "", 40),          // pos 168-207: payer address
          pad(" ", 40),                                // pos 208-247: payer city
          pad(" ", 2),                                 // pos 248-249: payer state
          padNum("0", 9),                              // pos 250-258: payer ZIP
          pad(" ", 1),                                 // pos 259: blank
          padNum(String(groupForms.length), 8),        // pos 260-267: number of payees
          pad(" ", 36),                                // pos 268-303: blank
          pad(" ", 447),                               // pos 304-750: blank
        ].join("");
        lines.push(aRecord.substring(0, 750));

        // ── B Records (Payee) — one per form ──────────────────────────────────
        let seqNum = 1;
        let groupTotal = 0;
        for (const form of groupForms) {
          const amount = input.formType === "1098"
            ? parseFloat(form.mortgageInterestReceived ?? "0")
            : parseFloat(form.interestIncome ?? "0");
          groupTotal += amount;
          totalPaymentAmount += amount;

          const bRecord = [
            "B",                                       // pos 1: record type
            yearStr,                                    // pos 2-5: tax year
            pad(" ", 1),                               // pos 6: correction indicator (blank = original, G = corrected)
            pad(" ", 2),                               // pos 7-8: blank
            padNum((form.borrowerTin ?? "").replace(/[^0-9]/g, ""), 9), // pos 9-17: payee TIN
            pad(String(form.id), 20),                  // pos 18-37: payer account number
            pad(" ", 4),                               // pos 38-41: payee name control
            pad(" ", 1),                               // pos 42: type of TIN
            fmtAmount(input.formType === "1098" ? form.mortgageInterestReceived : form.interestIncome), // pos 43-54: payment amount 1
            fmtAmount("0"),                            // pos 55-66: payment amount 2
            fmtAmount("0"),                            // pos 67-78: payment amount 3
            fmtAmount("0"),                            // pos 79-90: payment amount 4
            fmtAmount(input.formType === "1099-INT" ? (form.federalIncomeTaxWithheld ?? "0") : "0"), // pos 91-102: amount 5 (withholding)
            fmtAmount("0"),                            // pos 103-114: amount 6
            fmtAmount("0"),                            // pos 115-126: amount 7
            fmtAmount("0"),                            // pos 127-138: amount 8
            fmtAmount("0"),                            // pos 139-150: amount 9
            fmtAmount("0"),                            // pos 151-162: amount A
            fmtAmount("0"),                            // pos 163-174: amount B
            fmtAmount("0"),                            // pos 175-186: amount C
            fmtAmount("0"),                            // pos 187-198: amount D
            fmtAmount("0"),                            // pos 199-210: amount E
            fmtAmount("0"),                            // pos 211-222: amount F
            fmtAmount("0"),                            // pos 223-234: amount G
            pad(" ", 1),                               // pos 235: foreign country indicator
            pad(form.borrowerName, 40),               // pos 236-275: first payee name
            pad(" ", 40),                              // pos 276-315: second payee name
            pad(" ", 40),                              // pos 316-355: blank
            pad(form.borrowerAddress ?? "", 40),      // pos 356-395: payee address
            pad(" ", 40),                              // pos 396-435: blank city
            pad(" ", 2),                               // pos 436-437: payee state
            padNum("0", 9),                            // pos 438-446: payee ZIP
            pad(" ", 1),                               // pos 447: blank
            padNum(String(seqNum++), 8),               // pos 448-455: sequence number
            pad(" ", 36),                              // pos 456-491: blank
            // 1098-specific fields (pos 492+)
            input.formType === "1098" ? fmtAmount(form.outstandingPrincipal ?? "0") : fmtAmount("0"), // outstanding principal
            pad(form.originationDate ?? "", 8),        // origination date
            pad(" ", 243),                             // remaining blank to 750
          ].join("");
          lines.push(bRecord.substring(0, 750));
          totalBRecords++;
        }

        // ── C Record (End of Payer) ────────────────────────────────────────────
        const cRecord = [
          "C",                                         // pos 1: record type
          padNum(String(groupForms.length), 8),        // pos 2-9: number of payees
          pad(" ", 6),                                 // pos 10-15: blank
          fmtAmount(fmt(groupTotal)),                  // pos 16-27: control total 1
          fmtAmount("0"),                              // pos 28-39: control total 2
          fmtAmount("0"),                              // pos 40-51: control total 3
          fmtAmount("0"),                              // pos 52-63: control total 4
          fmtAmount("0"),                              // pos 64-75: control total 5
          fmtAmount("0"),                              // pos 76-87: control total 6
          fmtAmount("0"),                              // pos 88-99: control total 7
          fmtAmount("0"),                              // pos 100-111: control total 8
          fmtAmount("0"),                              // pos 112-123: control total 9
          fmtAmount("0"),                              // pos 124-135: control total A
          fmtAmount("0"),                              // pos 136-147: control total B
          fmtAmount("0"),                              // pos 148-159: control total C
          fmtAmount("0"),                              // pos 160-171: control total D
          fmtAmount("0"),                              // pos 172-183: control total E
          fmtAmount("0"),                              // pos 184-195: control total F
          fmtAmount("0"),                              // pos 196-207: control total G
          pad(" ", 196),                               // pos 208-403: blank
          padNum(String(seqNum), 8),                   // pos 404-411: sequence number
          pad(" ", 339),                               // pos 412-750: blank
        ].join("");
        lines.push(cRecord.substring(0, 750));
      }

      // ── F Record (End of File) ────────────────────────────────────────────────
      const fRecord = [
        "F",                                           // pos 1: record type
        padNum(String(payerGroups.size), 8),           // pos 2-9: number of A records
        padNum("0", 21),                               // pos 10-30: zero
        pad(" ", 19),                                  // pos 31-49: blank
        padNum(String(totalBRecords), 8),              // pos 50-57: total B records
        pad(" ", 693),                                 // pos 58-750: blank
      ].join("");
      lines.push(fRecord.substring(0, 750));

      const fileContent = lines.join("\r\n");
      const filename = `IRS_FIRE_${input.formType.replace("-", "_")}_${input.taxYear}_${input.isTest ? "TEST" : "PROD"}.txt`;

      // Mark forms as exported
      await db.update(taxForms)
        .set({ exportedAt: new Date(), exportFormat: "pub1220", updatedAt: new Date() })
        .where(and(
          eq(taxForms.tenantId, tenantId),
          eq(taxForms.taxYear, input.taxYear),
          eq(taxForms.formType, input.formType),
        ));

      // Auto-create a FIRE submission tracking record
      const [subResult] = await db.insert(fireSubmissions).values({
        tenantId,
        taxYear:         input.taxYear,
        formType:        input.formType,
        recordCount:     totalBRecords,
        isTest:          input.isTest,
        transmitterTin:  input.transmitterTin,
        transmitterName: input.transmitterName,
        filename,
        exportedBy:      ctx.user.id,
        status:          "pending",
      });
      const submissionId = (subResult as any).insertId as number;

      return {
        filename,
        content: fileContent,
        recordCount: totalBRecords,
        totalAmount: totalPaymentAmount,
        formCount: forms.length,
        formIds: forms.map(f => f.id),
        isTest: input.isTest,
        exportedAt: new Date().toISOString(),
        submissionId,
      };
    }),

  // ── Batch mark a list of forms as filed in one call ────────────────────────
  batchMarkFiled: protectedProcedure
    .input(z.object({ ids: z.array(z.number().int().positive()).min(1).max(500) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Only update forms belonging to this tenant that are not already filed
      const updatable = await db
        .select({ id: taxForms.id })
        .from(taxForms)
        .where(and(
          eq(taxForms.tenantId, tenantId),
          inArray(taxForms.id, input.ids),
          ne(taxForms.status, "filed"),
        ));
      if (updatable.length === 0) return { updated: 0, skipped: input.ids.length };
      const updatableIds = updatable.map(r => r.id);
      await db
        .update(taxForms)
        .set({ status: "filed", filedAt: new Date(), filedBy: ctx.user.id })
        .where(and(
          eq(taxForms.tenantId, tenantId),
          inArray(taxForms.id, updatableIds),
        ));
      return { updated: updatableIds.length, skipped: input.ids.length - updatableIds.length };
    }),

  // ── Get year-over-year tax history for a loan ────────────────────────────────
  getLoanTaxHistory: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      yearsBack: z.number().int().min(1).max(10).default(5),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      // Verify loan belongs to tenant
      const [loan] = await db
        .select({ id: loans.id, loanNumber: loans.loanNumber, fundedDate: loans.fundedDate })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const currentYear = new Date().getFullYear();
      const years = Array.from({ length: input.yearsBack }, (_, i) => currentYear - i);

      // Compute summary for each year in parallel
      const yearSummaries = await Promise.all(
        years.map(async (year) => {
          const summary = await computeLoanTaxSummary(db, input.loanId, year);
          // Check for existing forms
          const existingForms = await db
            .select({ id: taxForms.id, formType: taxForms.formType, status: taxForms.status, createdAt: taxForms.createdAt, correctedFormId: taxForms.correctedFormId })
            .from(taxForms)
            .where(and(
              eq(taxForms.loanId, input.loanId),
              eq(taxForms.tenantId, tenantId),
              eq(taxForms.taxYear, year),
            ));
          return {
            taxYear: year,
            totalInterest: summary.totalInterest,
            totalPrincipal: summary.totalPrincipal,
            totalFees: summary.totalFees,
            paymentCount: summary.paymentCount,
            forms: existingForms,
          };
        })
      );

      return yearSummaries;
    }),
});
