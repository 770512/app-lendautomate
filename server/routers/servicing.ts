import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";
import { protectedProcedure, router } from "../_core/trpc";
import { getDealById } from "../deals.db";
import {
  allocatePayment,
  calcAccruedInterest,
  calcPayoffAmount,
  generateSchedule,
} from "../loan-schedule.engine";
import { notifyOwner } from "../_core/notification";
import { broadcastToBorrower } from "../notificationWebSocket";
import { sendEmail } from "../_core/email";
import { storagePut } from "../storage";
import { notifyInvestorsOfLoanEvent } from "./investorPortal";
import { triggerDripEnrollments } from "../dripTrigger";
import { sendPushToLenderUsers } from "../lenderPush";
import { getDb, requireDb, stampTenantActivity } from "../db";
import { getTenantSettings } from "../db";
import { payoffRequests, loans, users, tenants, tenantSettings, borrowerNotifications, delinquencyNotices, paymentTransactions, deals, loanRiskHistory, lenderNotifications } from "../../drizzle/schema";
import { inArray, gte } from "drizzle-orm";
import { eq, and, desc, sql, SQL } from "drizzle-orm";
import {
  bulkInsertSchedule,
  createLedgerEntry,
  createLoan,
  createLoanFee,
  createTransaction,
  extendLoan,
  getDelinquentScheduleItems,
  getLedgerByLoan,
  getLoanById,
  getLoanByDealId,
  getLoanFeeById,
  getLoanStats,
  getLoanStatusBreakdown,
  getMaturityAlerts,
  getNextDueSchedulePeriod,
  getOutstandingFeesTotal,
  getScheduleByLoan,
  getTransactionById,
  listLoanFees,
  listLoans,
  listTransactions,
  updateLoan,
  updateLoanFee,
  updateSchedulePeriod,
  updateTransaction,
} from "../servicing.db";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function ensureTenant(userTenantId: number | null | undefined, resourceTenantId: number) {
  if (!userTenantId || userTenantId !== resourceTenantId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
  }
}

function parseDecimal(val: string | null | undefined): number {
  return val ? parseFloat(val) : 0;
}

// ─────────────────────────────────────────────
// ROUTER
// ─────────────────────────────────────────────

export const servicingRouter = router({

  // ── Activate Loan from Funded Deal ──────────────────────────────────────
  activateLoan: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      fundedDate: z.string().datetime(),
      firstPaymentDate: z.string().datetime(),
      assignedSV: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const dealResult = await getDealById(input.dealId, tenantId);
      if (!dealResult) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      const deal = dealResult.deal;
      if (deal.stage !== "funded") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Deal must be in funded stage to activate loan" });
      }

      // Check if loan already exists
      const existing = await getLoanByDealId(input.dealId, tenantId);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Loan already activated for this deal" });

      const fundedDate = new Date(input.fundedDate);
      const firstPaymentDate = new Date(input.firstPaymentDate);
      const principal = parseDecimal(deal.loanAmount);
      const annualRate = parseDecimal(deal.interestRate) / 100;
      const termMonths = deal.termMonths ?? 12;
      const paymentType = (deal.paymentType ?? "interest_only") as "interest_only" | "amortizing" | "balloon";
      const amortMonths = deal.amortizationMonths ?? undefined;

      // Calculate maturity date
      const maturityDate = new Date(firstPaymentDate);
      maturityDate.setMonth(maturityDate.getMonth() + termMonths - 1);

      // Generate schedule
      const schedule = generateSchedule({
        principal,
        annualRate,
        termMonths,
        amortizationMonths: amortMonths,
        paymentType,
        frequency: "monthly",
        fundedDate,
        firstPaymentDate,
      });

      const nextPaymentAmount = schedule.periods[0]?.totalDue ?? 0;

      // Create loan record
      const loanId = await createLoan({
        dealId: input.dealId,
        tenantId,
        loanNumber: deal.loanNumber ?? `LN-${Date.now()}`,
        borrowerFirstName: deal.borrowerFirstName,
        borrowerLastName: deal.borrowerLastName,
        borrowerEmail: deal.borrowerEmail ?? undefined,
        borrowerPhone: deal.borrowerPhone ?? undefined,
        productType: deal.productType,
        paymentType,
        originalPrincipal: String(principal),
        currentPrincipal: String(principal),
        interestRate: String(annualRate * 100), // store as percentage
        termMonths,
        amortizationMonths: amortMonths,
        paymentFrequency: "monthly",
        currency: deal.currency ?? "USD",
        jurisdiction: deal.jurisdiction ?? undefined,
        fundedDate,
        firstPaymentDate,
        maturityDate,
        nextPaymentDate: firstPaymentDate,
        nextPaymentAmount: String(nextPaymentAmount),
        prepaymentPenalty: deal.prepaymentPenalty ?? false,
        prepaymentMonths: deal.prepaymentMonths ?? undefined,
        assignedSV: input.assignedSV,
        // Construction fields — seed from deal
        constructionBudget: deal.constructionBudget ?? undefined,
        numberOfDraws: deal.numberOfDraws ?? undefined,
        holdbackBalance: deal.constructionBudget ?? undefined, // starts equal to total budget
      });

      // Bulk insert schedule
      await bulkInsertSchedule(schedule.periods.map((p) => ({
        loanId,
        tenantId,
        periodNumber: p.periodNumber,
        dueDate: p.dueDate,
        openingBalance: String(p.openingBalance),
        principalDue: String(p.principalDue),
        interestDue: String(p.interestDue),
        totalDue: String(p.totalDue),
        closingBalance: String(p.closingBalance),
        status: "upcoming" as const,
      })));

      // Opening ledger entry
      await createLedgerEntry({
        loanId,
        tenantId,
        entryType: "advance",
        debit: String(principal),
        credit: "0.00",
        runningBalance: String(principal),
        description: `Loan funded — ${deal.loanNumber ?? deal.id}`,
        entryDate: fundedDate,
      });

      // Notify investors of loan funded event (fire-and-forget)
      notifyInvestorsOfLoanEvent({
        loanId,
        tenantId,
        eventType: "loan_funded",
        loanNumber: deal.loanNumber ?? `LN-${loanId}`,
        borrowerName: `${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim(),
        loanAmount: principal,
      }).catch(() => {});
      // ── Drip campaign auto-enrollment: loan_funded ─────────────────────────────
      triggerDripEnrollments({
        tenantId,
        triggerType: "loan_funded",
        entityType: "loan",
        entityId: loanId,
      }).catch((err: any) => console.error(`[DripTrigger] loan_funded error:`, err?.message));
      // Stamp tenant activity (fire-and-forget)
      stampTenantActivity(tenantId).catch(() => {});
      return { loanId, loanNumber: deal.loanNumber, schedule };
    }),

  // ── Get Loan by Deal ID ─────────────────────────────────────────────────
  getByDealId: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const loan = await getLoanByDealId(input.dealId, tenantId);
      return { loan: loan ?? null };
    }),

  // ── List Loans ───────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      assignedSV: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
      maturingSoon: z.boolean().optional(),
      maturingSoonDays: z.number().int().min(1).max(365).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return listLoans(tenantId, input);
    }),

  // ── Get Loan Detail ──────────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.id, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const [schedule, fees] = await Promise.all([
        getScheduleByLoan(input.id, tenantId),
        listLoanFees(input.id, tenantId),
      ]);

      const outstandingFees = await getOutstandingFeesTotal(input.id);

      return { loan, schedule, fees, outstandingFees };
    }),

  // ── Get Loan Schedule ────────────────────────────────────────────────────
  getSchedule: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      return getScheduleByLoan(input.loanId, tenantId);
    }),

  // ── Post Payment ─────────────────────────────────────────────────────────
  postPayment: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      amount: z.number().positive(),
      paymentDate: z.string().datetime(),
      effectiveDate: z.string().datetime(),
      paymentMethod: z.enum(["ach", "check", "wire", "card", "cash", "internal"]),
      transactionType: z.enum(["payment", "extra_principal", "fee_payment", "payoff"]).default("payment"),
      referenceNumber: z.string().max(100).optional(),
      checkNumber: z.string().max(50).optional(),
      bankAccount: z.string().max(50).optional(),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      ensureTenant(tenantId, loan.tenantId);

      if (loan.status === "paid_off") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Loan is already paid off" });
      }

      const paymentDate = new Date(input.paymentDate);
      const effectiveDate = new Date(input.effectiveDate);
      const currentPrincipal = parseDecimal(loan.currentPrincipal);
      const annualRate = parseDecimal(loan.interestRate) / 100;

      // Get outstanding fees
      const outstandingFees = await getOutstandingFeesTotal(input.loanId);

      // Get next due period
      const nextPeriod = await getNextDueSchedulePeriod(input.loanId);
      const interestDue = nextPeriod ? parseDecimal(nextPeriod.interestDue) : 0;
      const principalDue = nextPeriod ? parseDecimal(nextPeriod.principalDue) : 0;

      // Allocate payment
      const allocation = allocatePayment({
        paymentAmount: input.amount,
        outstandingFees,
        interestDue,
        principalDue,
      });

      // Create transaction record
      const txId = await createTransaction({
        loanId: input.loanId,
        tenantId,
        transactionType: input.transactionType,
        paymentMethod: input.paymentMethod,
        amount: String(input.amount),
        paymentDate,
        effectiveDate,
        allocatedPrincipal: String(allocation.allocatedPrincipal),
        allocatedInterest: String(allocation.allocatedInterest),
        allocatedFees: String(allocation.allocatedFees),
        allocatedEscrow: String(allocation.allocatedEscrow),
        unallocated: String(allocation.unallocated),
        status: "posted",
        referenceNumber: input.referenceNumber,
        checkNumber: input.checkNumber,
        bankAccount: input.bankAccount,
        notes: input.notes,
        postedBy: ctx.user.id,
        scheduleId: nextPeriod?.id,
      });

      // Update loan balances
      const newPrincipal = Math.max(0, currentPrincipal - allocation.allocatedPrincipal);
      const newTotalInterestPaid = parseDecimal(loan.totalInterestPaid) + allocation.allocatedInterest;
      const newTotalPrincipalPaid = parseDecimal(loan.totalPrincipalPaid) + allocation.allocatedPrincipal;
      const newTotalFeesPaid = parseDecimal(loan.totalFeesPaid) + allocation.allocatedFees;

      // Determine next payment date
      let nextPaymentDate: Date | undefined;
      let nextPaymentAmount: number | undefined;
      let newStatus: "active" | "delinquent" | "default" | "foreclosure" | "charged_off" = (loan.status ?? "active") as "active" | "delinquent" | "default" | "foreclosure" | "charged_off";
      let isPaidOff = false;

      if (input.transactionType === "payoff" || newPrincipal <= 0.01) {
        isPaidOff = true;
      } else if (nextPeriod) {
        // Find next upcoming period
        const allPeriods = await getScheduleByLoan(input.loanId, tenantId);
        const nextUpcoming = allPeriods.find(
          (p) => p.periodNumber > nextPeriod.periodNumber &&
            ["upcoming", "due"].includes(p.status)
        );
        if (nextUpcoming) {
          nextPaymentDate = nextUpcoming.dueDate;
          nextPaymentAmount = parseDecimal(nextUpcoming.totalDue);
        }
      }

      await updateLoan(input.loanId, tenantId, {
        currentPrincipal: String(newPrincipal),
        totalInterestPaid: String(newTotalInterestPaid),
        totalPrincipalPaid: String(newTotalPrincipalPaid),
        totalFeesPaid: String(newTotalFeesPaid),
        lastPaymentAmount: String(input.amount),
        lastPaymentDate: paymentDate,
        nextPaymentDate,
        nextPaymentAmount: nextPaymentAmount ? String(nextPaymentAmount) : undefined,
        status: newStatus,
        paidOffDate: isPaidOff ? paymentDate : undefined,
        daysDelinquent: 0,
      });

      // Update schedule period
      if (nextPeriod) {
        const totalPaid = parseDecimal(nextPeriod.paidAmount ?? "0") + input.amount;
        const isPaidInFull = totalPaid >= parseDecimal(nextPeriod.totalDue) - 0.01;
        await updateSchedulePeriod(nextPeriod.id, {
          status: isPaidInFull ? "paid" : "partial",
          paidDate: isPaidInFull ? paymentDate : undefined,
          paidAmount: String(totalPaid),
          paidPrincipal: String(allocation.allocatedPrincipal),
          paidInterest: String(allocation.allocatedInterest),
        });
      }

      // Write ledger entries
      if (allocation.allocatedInterest > 0) {
        await createLedgerEntry({
          loanId: input.loanId,
          tenantId,
          transactionId: txId,
          entryType: "payment_received",
          debit: "0.00",
          credit: String(allocation.allocatedInterest),
          runningBalance: String(newPrincipal),
          description: `Interest payment — ${input.paymentMethod.toUpperCase()} ${input.referenceNumber ?? ""}`.trim(),
          entryDate: effectiveDate,
        });
      }

      if (allocation.allocatedPrincipal > 0) {
        await createLedgerEntry({
          loanId: input.loanId,
          tenantId,
          transactionId: txId,
          entryType: "principal_reduction",
          debit: "0.00",
          credit: String(allocation.allocatedPrincipal),
          runningBalance: String(newPrincipal),
          description: `Principal reduction — ${input.paymentMethod.toUpperCase()}`,
          entryDate: effectiveDate,
        });
      }

      // Notify investors when loan is paid off (fire-and-forget)
      if (isPaidOff) {
        notifyInvestorsOfLoanEvent({
          loanId: input.loanId,
          tenantId,
          eventType: "loan_paid_off",
          loanNumber: loan.loanNumber ?? `LN-${input.loanId}`,
          borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
          loanAmount: parseFloat(loan.originalPrincipal ?? "0"),
        }).catch(() => {});
      }
      // Stamp tenant activity (fire-and-forget)
      stampTenantActivity(tenantId).catch(() => {});
      return {
        transactionId: txId,
        allocation,
        newPrincipalBalance: newPrincipal,
        loanStatus: newStatus,
      };
    }),

  // ── Reverse Transaction ──────────────────────────────────────────────────
  reverseTransaction: protectedProcedure
    .input(z.object({
      transactionId: z.number().int().positive(),
      reason: z.string().min(5).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const tx = await getTransactionById(input.transactionId, tenantId);
      if (!tx) throw new TRPCError({ code: "NOT_FOUND", message: "Transaction not found" });
      if (tx.status !== "posted") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only posted transactions can be reversed" });
      }

      const loan = await getLoanById(tx.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      const now = new Date();
      const reversalAmount = parseDecimal(tx.amount);
      const allocPrincipal = parseDecimal(tx.allocatedPrincipal);
      const allocInterest = parseDecimal(tx.allocatedInterest);

      // Create reversal transaction
      const reversalTxId = await createTransaction({
        loanId: tx.loanId,
        tenantId,
        transactionType: "reversal",
        paymentMethod: tx.paymentMethod,
        amount: String(-reversalAmount),
        paymentDate: now,
        effectiveDate: now,
        allocatedPrincipal: String(-allocPrincipal),
        allocatedInterest: String(-allocInterest),
        allocatedFees: String(-parseDecimal(tx.allocatedFees)),
        allocatedEscrow: "0.00",
        unallocated: "0.00",
        status: "posted",
        reversedById: tx.id,
        reversalReason: input.reason,
        notes: `Reversal of transaction #${tx.id}`,
        postedBy: ctx.user.id,
      });

      // Mark original as reversed
      await updateTransaction(tx.id, tenantId, {
        status: "reversed",
        reversedById: reversalTxId,
        reversalReason: input.reason,
        reversedAt: now,
      });

      // Restore loan balances
      const newPrincipal = parseDecimal(loan.currentPrincipal) + allocPrincipal;
      await updateLoan(tx.loanId, tenantId, {
        currentPrincipal: String(newPrincipal),
        totalInterestPaid: String(Math.max(0, parseDecimal(loan.totalInterestPaid) - allocInterest)),
        totalPrincipalPaid: String(Math.max(0, parseDecimal(loan.totalPrincipalPaid) - allocPrincipal)),
        status: "active",
        paidOffDate: undefined,
      });

      // Ledger reversal entry
      await createLedgerEntry({
        loanId: tx.loanId,
        tenantId,
        transactionId: reversalTxId,
        entryType: "reversal",
        debit: String(reversalAmount),
        credit: "0.00",
        runningBalance: String(newPrincipal),
        description: `Reversal of transaction #${tx.id} — ${input.reason}`,
        entryDate: now,
      });

      return { reversalTransactionId: reversalTxId };
    }),

  // ── Mark NSF Return ──────────────────────────────────────────────────────
  markNSF: protectedProcedure
    .input(z.object({
      transactionId: z.number().int().positive(),
      nsfFeeAmount: z.number().positive().default(35),
      returnDate: z.string().datetime(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const tx = await getTransactionById(input.transactionId, tenantId);
      if (!tx) throw new TRPCError({ code: "NOT_FOUND" });
      if (tx.status !== "posted") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only posted transactions can be marked NSF" });
      }

      const loan = await getLoanById(tx.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      const returnDate = new Date(input.returnDate);
      const reversalAmount = parseDecimal(tx.amount);
      const allocPrincipal = parseDecimal(tx.allocatedPrincipal);
      const allocInterest = parseDecimal(tx.allocatedInterest);

      // Mark transaction as returned
      await updateTransaction(tx.id, tenantId, {
        status: "returned",
        nsfFeeAssessed: String(input.nsfFeeAmount),
        nsfReturnDate: returnDate,
      });

      // Restore loan balances
      const newPrincipal = parseDecimal(loan.currentPrincipal) + allocPrincipal;
      await updateLoan(tx.loanId, tenantId, {
        currentPrincipal: String(newPrincipal),
        totalInterestPaid: String(Math.max(0, parseDecimal(loan.totalInterestPaid) - allocInterest)),
        totalPrincipalPaid: String(Math.max(0, parseDecimal(loan.totalPrincipalPaid) - allocPrincipal)),
        status: "delinquent",
        paidOffDate: undefined,
      });

      // Assess NSF fee
      const feeId = await createLoanFee({
        loanId: tx.loanId,
        tenantId,
        feeType: "nsf_fee",
        description: `NSF fee — returned payment #${tx.id}`,
        amount: String(input.nsfFeeAmount),
        assessedDate: returnDate,
        status: "outstanding",
        assessedBy: ctx.user.id,
      });

      // Ledger entries
      await createLedgerEntry({
        loanId: tx.loanId,
        tenantId,
        transactionId: tx.id,
        entryType: "reversal",
        debit: String(reversalAmount),
        credit: "0.00",
        runningBalance: String(newPrincipal),
        description: `NSF return — payment #${tx.id} reversed`,
        entryDate: returnDate,
      });

      await createLedgerEntry({
        loanId: tx.loanId,
        tenantId,
        entryType: "nsf_fee",
        debit: String(input.nsfFeeAmount),
        credit: "0.00",
        runningBalance: String(newPrincipal),
        description: `NSF fee assessed — $${input.nsfFeeAmount}`,
        entryDate: returnDate,
      });

      return { nsfFeeId: feeId, newPrincipalBalance: newPrincipal };
    }),

  // ── Assess Late Fee ──────────────────────────────────────────────────────
  assessLateFee: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      amount: z.number().positive(),
      description: z.string().max(255).default("Late fee"),
      dueDate: z.string().datetime().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      const now = new Date();
      const feeId = await createLoanFee({
        loanId: input.loanId,
        tenantId,
        feeType: "late_fee",
        description: input.description,
        amount: String(input.amount),
        assessedDate: now,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        status: "outstanding",
        assessedBy: ctx.user.id,
      });

      await createLedgerEntry({
        loanId: input.loanId,
        tenantId,
        entryType: "late_fee",
        debit: String(input.amount),
        credit: "0.00",
        runningBalance: String(parseDecimal(loan.currentPrincipal)),
        description: input.description,
        entryDate: now,
      });

      return { feeId };
    }),

  // ── Waive Fee ────────────────────────────────────────────────────────────
  waiveFee: protectedProcedure
    .input(z.object({
      feeId: z.number().int().positive(),
      reason: z.string().min(3).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const fee = await getLoanFeeById(input.feeId, tenantId);
      if (!fee) throw new TRPCError({ code: "NOT_FOUND", message: "Fee not found" });
      if (fee.status === "paid") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot waive a paid fee" });
      }

      const now = new Date();
      const remainingAmount = parseDecimal(fee.amount) - parseDecimal(fee.paidAmount ?? "0");

      await updateLoanFee(input.feeId, tenantId, {
        status: "waived",
        waivedAmount: String(remainingAmount),
        waivedDate: now,
        waivedBy: ctx.user.id,
        waivedReason: input.reason,
      });

      await createLedgerEntry({
        loanId: fee.loanId,
        tenantId,
        entryType: "fee_waived",
        debit: "0.00",
        credit: String(remainingAmount),
        runningBalance: String(0), // balance unchanged
        description: `Fee waived — ${fee.description}: ${input.reason}`,
        entryDate: now,
      });

      return { success: true };
    }),

  // ── Get Ledger ───────────────────────────────────────────────────────────
  getLedger: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      limit: z.number().int().min(1).max(200).default(100),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      return getLedgerByLoan(input.loanId, tenantId, { limit: input.limit, offset: input.offset });
    }),

  // ── Get Transactions ─────────────────────────────────────────────────────
  getTransactions: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
      fromDate: z.string().datetime().optional(),
      toDate: z.string().datetime().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      return listTransactions(input.loanId, tenantId, {
        limit: input.limit,
        offset: input.offset,
        fromDate: input.fromDate ? new Date(input.fromDate) : undefined,
        toDate: input.toDate ? new Date(input.toDate) : undefined,
      });
    }),

  // ── Calculate Payoff ─────────────────────────────────────────────────────
  calcPayoff: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      asOfDate: z.string().datetime(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });

      const asOfDate = new Date(input.asOfDate);
      const currentPrincipal = parseDecimal(loan.currentPrincipal);
      const annualRate = parseDecimal(loan.interestRate) / 100;

      // Accrue interest from last payment date to as-of date
      const fromDate = loan.lastPaymentDate ?? loan.fundedDate;
      const accruedInterest = calcAccruedInterest(currentPrincipal, annualRate, fromDate, asOfDate);

      const outstandingFees = await getOutstandingFeesTotal(input.loanId);

      // Prepayment penalty
      let prepaymentPenalty = 0;
      if (loan.prepaymentPenalty && loan.prepaymentMonths) {
        const monthsRemaining = Math.max(0,
          Math.round((loan.maturityDate.getTime() - asOfDate.getTime()) / (1000 * 60 * 60 * 24 * 30))
        );
        if (monthsRemaining > 0) {
          const monthlyInterest = currentPrincipal * (annualRate / 12);
          prepaymentPenalty = Math.min(loan.prepaymentMonths, monthsRemaining) * monthlyInterest;
        }
      }

      const totalPayoff = calcPayoffAmount(currentPrincipal, accruedInterest, outstandingFees, prepaymentPenalty);

      return {
        asOfDate,
        currentPrincipal,
        accruedInterest: Math.round(accruedInterest * 100) / 100,
        outstandingFees,
        prepaymentPenalty: Math.round(prepaymentPenalty * 100) / 100,
        totalPayoff: Math.round(totalPayoff * 100) / 100,
      };
    }),

  // ── Get Portfolio Stats ──────────────────────────────────────────────────
  getStats: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return getLoanStats(tenantId);
    }),

  // ── Preview Schedule (no DB save) ───────────────────────────────────────
  previewSchedule: protectedProcedure
    .input(z.object({
      principal: z.number().positive(),
      annualRate: z.number().positive().max(100),
      termMonths: z.number().int().min(1).max(360),
      amortizationMonths: z.number().int().min(1).max(480).optional(),
      paymentType: z.enum(["interest_only", "amortizing", "balloon"]),
      firstPaymentDate: z.string().datetime(),
    }))
    .query(async ({ input }) => {
      const firstPaymentDate = new Date(input.firstPaymentDate);
      const fundedDate = new Date(firstPaymentDate);
      fundedDate.setMonth(fundedDate.getMonth() - 1);

      return generateSchedule({
        principal: input.principal,
        annualRate: input.annualRate / 100,
        termMonths: input.termMonths,
        amortizationMonths: input.amortizationMonths,
        paymentType: input.paymentType,
        frequency: "monthly",
        fundedDate,
        firstPaymentDate,
      });
    }),

  // ── Delinquency Drill-Down ───────────────────────────────────────────────
  getDelinquentItems: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const [items, settings] = await Promise.all([
        getDelinquentScheduleItems(tenantId),
        getTenantSettings(tenantId),
      ]);
      const overdueThresholdDays = settings?.overdueThresholdDays ?? 1;
      return { items, overdueThresholdDays };
    }),

  sendDelinquencyReminder: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      loanNumber: z.string(),
      borrowerName: z.string(),
      borrowerEmail: z.string().nullable().optional(),
      outstanding: z.number(),
      daysPastDue: z.number(),
      workoutPlan: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      // Verify loan belongs to tenant
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      // Log the notice to the audit table
      await db.insert(delinquencyNotices).values({
        tenantId,
        loanId: input.loanId,
        loanNumber: input.loanNumber,
        borrowerName: input.borrowerName,
        borrowerEmail: input.borrowerEmail ?? null,
        outstanding: String(input.outstanding),
        daysPastDue: input.daysPastDue,
        sentBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
        notes: `Delinquency notice sent via Loan Servicing — ${input.daysPastDue} days past due, $${input.outstanding.toLocaleString("en-US", { minimumFractionDigits: 2 })} outstanding.`,
        workoutPlan: input.workoutPlan ?? null,
      });
      await notifyOwner({
        title: `Delinquency Reminder Sent — Loan ${input.loanNumber}`,
        content: `Reminder sent for ${input.borrowerName} (Loan ${input.loanNumber}). Outstanding: $${input.outstanding.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${input.daysPastDue} days past due.${
          input.borrowerEmail ? ` Borrower email: ${input.borrowerEmail}` : " No borrower email on file."
        }`,
      });
      return { sent: true };
    }),

  // ── Delinquency Notice Log (audit trail) ────────────────────────────────────
  getDelinquencyNotices: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const notices = await db
        .select()
        .from(delinquencyNotices)
        .where(and(eq(delinquencyNotices.loanId, input.loanId), eq(delinquencyNotices.tenantId, tenantId)))
        .orderBy(desc(delinquencyNotices.sentAt));
      return { notices };
    }),

  // ── Bulk Delinquency Reminders ───────────────────────────────────────────────
  bulkSendDelinquencyReminders: protectedProcedure
    .input(z.object({
      loans: z.array(z.object({
        loanId: z.number().int().positive(),
        loanNumber: z.string(),
        borrowerName: z.string(),
        borrowerEmail: z.string().nullable().optional(),
        outstanding: z.number(),
        daysPastDue: z.number(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      let sent = 0;
      for (const item of input.loans) {
        const loan = await getLoanById(item.loanId, tenantId);
        if (!loan) continue;
        await notifyOwner({
          title: `Delinquency Reminder Sent — Loan ${item.loanNumber}`,
          content: `Reminder sent for ${item.borrowerName} (Loan ${item.loanNumber}). Outstanding: $${item.outstanding.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${item.daysPastDue} days past due.${
            item.borrowerEmail ? ` Borrower email: ${item.borrowerEmail}` : " No borrower email on file."
          }`,
        });
        sent++;
      }
      return { sent };
    }),

  // ── Maturity Alerts (loans maturing within N days) ──────────────────────────
  getMaturityAlerts: protectedProcedure
    .input(z.object({ daysAhead: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      return getMaturityAlerts(tenantId, input.daysAhead);
    }),

  // ── Extend Loan Maturity ─────────────────────────────────────────────────
  extendLoan: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      extensionMonths: z.number().int().min(1).max(120),
      reason: z.string().min(5).max(1000),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });

      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      if (loan.status === "paid_off") throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot extend a paid-off loan" });

      const currentPrincipal = parseDecimal(loan.currentPrincipal);
      const annualRate = parseDecimal(loan.interestRate) / 100;
      const newTermMonths = (loan.termMonths ?? 12) + input.extensionMonths;
      const newMaturityDate = new Date(loan.maturityDate);
      newMaturityDate.setMonth(newMaturityDate.getMonth() + input.extensionMonths);

      // Find the last paid period to know where the new tail starts
      const existingSchedule = await getScheduleByLoan(input.loanId, tenantId);
      const lastPaidPeriod = existingSchedule
        .filter((p) => ["paid", "partial"].includes(p.status))
        .reduce((max, p) => Math.max(max, p.periodNumber), 0);
      const startPeriodNumber = lastPaidPeriod + 1;

      // Regenerate the tail of the schedule from the current principal
      const paymentType = (loan.paymentType ?? "interest_only") as "interest_only" | "amortizing" | "balloon";
      const remainingPeriods = newTermMonths - lastPaidPeriod;

      // Build first payment date for the new tail (next period after last paid)
      const lastPaidEntry = existingSchedule.find((p) => p.periodNumber === lastPaidPeriod);
      const tailStartDate = lastPaidEntry
        ? new Date(lastPaidEntry.dueDate)
        : new Date(loan.firstPaymentDate);
      tailStartDate.setMonth(tailStartDate.getMonth() + 1);

      const tailSchedule = generateSchedule({
        principal: currentPrincipal,
        annualRate,
        termMonths: remainingPeriods,
        amortizationMonths: loan.amortizationMonths ?? undefined,
        paymentType,
        frequency: (loan.paymentFrequency ?? "monthly") as "monthly" | "quarterly" | "semi_annual" | "annual",
        fundedDate: new Date(loan.fundedDate),
        firstPaymentDate: tailStartDate,
      });

      const newPeriods = tailSchedule.periods.map((p, idx) => ({
        loanId: input.loanId,
        tenantId,
        periodNumber: startPeriodNumber + idx,
        dueDate: p.dueDate,
        openingBalance: String(p.openingBalance),
        principalDue: String(p.principalDue),
        interestDue: String(p.interestDue),
        totalDue: String(p.totalDue),
        closingBalance: String(p.closingBalance),
        status: "upcoming" as const,
      }));

      await extendLoan({
        loanId: input.loanId,
        tenantId,
        newMaturityDate,
        reason: input.reason,
        extensionMonths: input.extensionMonths,
        performedBy: ctx.user.id,
        generateSchedulePeriods: newPeriods,
      });

      return { success: true, newMaturityDate, newTermMonths, periodsAdded: newPeriods.length };
    }),

  // Lightweight delinquent count for sidebar badge
  getDelinquentCount: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) return { count: 0 };
    const stats = await getLoanStats(tenantId);
    return { count: Number(stats?.delinquentLoans ?? 0) };
  }),

  // Loans maturing within N days (tenant-configured) — amber badge on Loans sidebar link
  getMaturityCount: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) return { count: 0 };
    const settings = await getTenantSettings(tenantId);
    const maturityAlertDays = settings?.maturityAlertDays ?? 30;
    const alerts = await getMaturityAlerts(tenantId, maturityAlertDays);
    return { count: alerts.length };
  }),

  // Maturing loans for Dashboard amber banner — uses tenant's maturityAlertDays setting
  getMaturingLoansForBanner: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) return { loans: [], maturityAlertDays: 30 };
    const settings = await getTenantSettings(tenantId);
    const maturityAlertDays = settings?.maturityAlertDays ?? 30;
    const loans = await getMaturityAlerts(tenantId, maturityAlertDays);
    return { loans, maturityAlertDays };
  }),

  // Portfolio status breakdown for the dashboard chart
  portfolioBreakdown: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });
    const rows = await getLoanStatusBreakdown(tenantId);
    return rows.map((r) => ({
      status: r.status,
      count: Number(r.count),
      totalPrincipal: parseFloat(String(r.totalPrincipal ?? '0')),
    }));
  }),

  // ── Request Payoff ───────────────────────────────────────────────────────
  requestPayoff: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      requestedPayoffDate: z.string().datetime(),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
      ensureTenant(tenantId, loan.tenantId);

      const asOfDate = new Date(input.requestedPayoffDate);
      const currentPrincipal = parseDecimal(loan.currentPrincipal);
      const annualRate = parseDecimal(loan.interestRate) / 100;
      const fromDate = loan.lastPaymentDate ?? loan.fundedDate;
      const accruedInterest = calcAccruedInterest(currentPrincipal, annualRate, fromDate, asOfDate);
      const outstandingFees = await getOutstandingFeesTotal(input.loanId);
      const perDiem = (currentPrincipal * annualRate) / 365;
      const totalPayoff = calcPayoffAmount(currentPrincipal, accruedInterest, outstandingFees, 0);

      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const [result] = await db.insert(payoffRequests).values({
        tenantId,
        loanId: input.loanId,
        requestedBy: ctx.user.id,
        status: 'pending',
        requestedPayoffDate: asOfDate,
        payoffAmount: String(Math.round(totalPayoff * 100) / 100),
        principalBalance: String(Math.round(currentPrincipal * 100) / 100),
        accruedInterest: String(Math.round(accruedInterest * 100) / 100),
        outstandingFees: String(Math.round(outstandingFees * 100) / 100),
        perDiem: String(Math.round(perDiem * 10000) / 10000),
        notes: input.notes,
      });

      const insertId = (result as any).insertId as number;

      await notifyOwner({
        title: `Payoff Request — ${loan.loanNumber}`,
        content: `A payoff request has been submitted for loan ${loan.loanNumber} (${loan.borrowerFirstName} ${loan.borrowerLastName}).\n\nRequested payoff date: ${asOfDate.toLocaleDateString()}\nPayoff amount: $${Math.round(totalPayoff * 100) / 100}\nPer diem: $${Math.round(perDiem * 100) / 100}/day\n\nPlease review and respond to the borrower.`,
      });

      return { id: insertId, payoffAmount: Math.round(totalPayoff * 100) / 100, perDiem: Math.round(perDiem * 100) / 100 };
    }),

  // ── List Payoff Requests ─────────────────────────────────────────────────
  listPayoffRequests: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const rows = await db
        .select()
        .from(payoffRequests)
        .where(and(eq(payoffRequests.loanId, input.loanId), eq(payoffRequests.tenantId, tenantId)))
        .orderBy(desc(payoffRequests.createdAt));
      return rows;
    }),

  // ── List All Payoff Requests (tenant-wide) ───────────────────────────────
  listAllPayoffRequests: protectedProcedure
    .input(z.object({
      status: z.enum(["pending", "quoted", "accepted", "cancelled", "completed"]).optional(),
      search: z.string().max(100).optional(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const conditions: SQL[] = [eq(payoffRequests.tenantId, tenantId)];
      if (input.status) conditions.push(eq(payoffRequests.status, input.status));
      const rows = await db
        .select({
          id: payoffRequests.id,
          loanId: payoffRequests.loanId,
          status: payoffRequests.status,
          requestedPayoffDate: payoffRequests.requestedPayoffDate,
          payoffAmount: payoffRequests.payoffAmount,
          principalBalance: payoffRequests.principalBalance,
          accruedInterest: payoffRequests.accruedInterest,
          outstandingFees: payoffRequests.outstandingFees,
          perDiem: payoffRequests.perDiem,
          notes: payoffRequests.notes,
          completedAt: payoffRequests.completedAt,
          createdAt: payoffRequests.createdAt,
          updatedAt: payoffRequests.updatedAt,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          borrowerEmail: loans.borrowerEmail,
          interestRate: loans.interestRate,
          requestedByName: users.name,
        })
        .from(payoffRequests)
        .leftJoin(loans, eq(payoffRequests.loanId, loans.id))
        .leftJoin(users, eq(payoffRequests.requestedBy, users.id))
        .where(and(...conditions))
        .orderBy(desc(payoffRequests.createdAt))
        .limit(input.limit)
        .offset(input.offset);
      // Apply search filter in JS (loan number or borrower name)
      const filtered = input.search
        ? rows.filter(r => {
            const q = input.search!.toLowerCase();
            return (
              r.loanNumber?.toLowerCase().includes(q) ||
              `${r.borrowerFirstName} ${r.borrowerLastName}`.toLowerCase().includes(q)
            );
          })
        : rows;
      const total = await db
        .select({ count: sql<number>`count(*)` })
        .from(payoffRequests)
        .where(and(...conditions))
        .then(r => Number(r[0]?.count ?? 0));
      return { rows: filtered, total };
    }),

  // ── Update Payoff Request Status ─────────────────────────────────────────
  updatePayoffStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["pending", "quoted", "accepted", "denied", "cancelled", "completed"]),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const [existing] = await db
        .select()
        .from(payoffRequests)
        .where(and(eq(payoffRequests.id, input.id), eq(payoffRequests.tenantId, tenantId)));
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Payoff request not found' });
      await db
        .update(payoffRequests)
        .set({
          status: input.status,
          notes: input.notes ?? existing.notes,
          completedAt: input.status === 'completed' ? new Date() : existing.completedAt,
        })
        .where(eq(payoffRequests.id, input.id));
      // Notify borrower when payoff is quoted, accepted, or completed
      if (["quoted", "accepted", "completed"].includes(input.status)) {
        const statusMessages: Record<string, string> = {
          quoted: "Your payoff request has been reviewed and a payoff quote is ready. Please contact your lender for details.",
          accepted: "Your payoff request has been approved. Please proceed with the payoff payment as instructed.",
          completed: "Your payoff has been received and your loan is now fully paid off. Congratulations!",
        };
        await db.insert(borrowerNotifications).values({
          loanId: existing.loanId,
          tenantId,
          type: "loan_status_change",
          title: `Payoff Request ${input.status.charAt(0).toUpperCase() + input.status.slice(1)}`,
          body: statusMessages[input.status] ?? `Your payoff request status has been updated to: ${input.status}.`,
          isRead: false,
        }).catch(() => { /* non-fatal */ });
      }
      // Broadcast real-time payoffStatusChanged event to borrower via WebSocket
      broadcastToBorrower(existing.loanId, "payoffStatusChanged", {
        requestId: input.id,
        status: input.status,
        message: input.status === "accepted"
          ? "Your payoff request has been approved."
          : input.status === "denied"
          ? "Your payoff request has been denied. Please contact your lender."
          : input.status === "completed"
          ? "Your payoff has been received. Your loan is now fully paid off."
          : `Your payoff request status has been updated to: ${input.status}.`,
      }).catch(() => { /* non-fatal */ });
      // ── Auto-generate and email payoff letter PDF when accepted ──────────────
      if (input.status === "accepted") {
        (async () => {
          try {
            const db2 = await getDb();
            if (!db2) return;
            const loan = await getLoanById(existing.loanId, tenantId);
            if (!loan || !loan.borrowerEmail) return;
            const [tenant] = await db2.select().from(tenants).where(eq(tenants.id, tenantId));
            const loanNumber = loan.loanNumber ?? `LN-${existing.loanId}`;
            const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
            const payoffAmt = existing.payoffAmount ? parseFloat(existing.payoffAmount).toLocaleString("en-US", { style: "currency", currency: "USD" }) : "(see details)";
            const perDiem = existing.perDiem ? `$${parseFloat(existing.perDiem).toFixed(2)}/day` : "N/A";
            const goodThrough = existing.requestedPayoffDate
              ? new Date(existing.requestedPayoffDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
              : "(see details)";
            const lenderName = tenant?.name ?? "Your Lender";
            // Fetch wire instructions from tenantSettings
            const [settings] = await db2.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId));
            // Generate PDF using pdfkit
            const PDFDocument = (await import("pdfkit")).default;
            const pdfBuffer: Buffer = await new Promise((resolve, reject) => {
              const chunks: Buffer[] = [];
              const doc = new PDFDocument({ margin: 50, size: "LETTER" });
              doc.on("data", (c: Buffer) => chunks.push(c));
              doc.on("end", () => resolve(Buffer.concat(chunks)));
              doc.on("error", reject);
              doc.rect(0, 0, doc.page.width, 60).fill("#1e3a5f");
              doc.fillColor("#ffffff").fontSize(18).font("Helvetica-Bold").text(lenderName, 50, 18);
              doc.fillColor("#93c5fd").fontSize(9).font("Helvetica").text("Payoff Letter", 50, 42);
              doc.fillColor("#ffffff").fontSize(11).font("Helvetica-Bold")
                .text(new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }), doc.page.width - 230, 26, { width: 180, align: "right" });
              doc.moveDown(4);
              doc.fillColor("#111827").fontSize(10).font("Helvetica");
              doc.text(`Dear ${borrowerName},`, { lineGap: 2 }).moveDown(0.5);
              doc.text(`This letter confirms that your payoff request for Loan ${loanNumber} has been approved.`, { lineGap: 2 }).moveDown(0.5);
              doc.moveDown(0.5).fontSize(11).font("Helvetica-Bold").fillColor("#1e3a5f").text("Payoff Details").moveDown(0.3);
              doc.fontSize(10).font("Helvetica").fillColor("#111827");
              doc.text(`Loan Number: ${loanNumber}`, { lineGap: 2 });
              doc.text(`Payoff Amount: ${payoffAmt}`, { lineGap: 2 });
              doc.text(`Per Diem Interest: ${perDiem}`, { lineGap: 2 });
              doc.text(`Good Through Date: ${goodThrough}`, { lineGap: 2 });
              doc.moveDown(1);
              // Wire Instructions section
              doc.fontSize(11).font("Helvetica-Bold").fillColor("#1e3a5f").text("Wire Instructions").moveDown(0.3);
              doc.fontSize(10).font("Helvetica").fillColor("#111827");
              if (settings?.wireBank) {
                doc.text(`Bank Name: ${settings.wireBank}`, { lineGap: 2 });
                if (settings.wireAccountName) doc.text(`Account Name: ${settings.wireAccountName}`, { lineGap: 2 });
                if (settings.wireRoutingNumber) doc.text(`ABA Routing #: ${settings.wireRoutingNumber}`, { lineGap: 2 });
                if (settings.wireAccountNumber) doc.text(`Account #: ${settings.wireAccountNumber}`, { lineGap: 2 });
                if (settings.wireSwiftCode) doc.text(`SWIFT / BIC: ${settings.wireSwiftCode}`, { lineGap: 2 });
                if (settings.wireReference) doc.text(`Reference / Memo: ${settings.wireReference}`, { lineGap: 2 });
              } else {
                doc.text("Please contact us for wire instructions and to confirm receipt of funds.", { lineGap: 2 });
              }
              doc.moveDown(1);
              doc.text(`Sincerely,`, { lineGap: 2 });
              doc.text(lenderName, { lineGap: 2 });
              doc.fontSize(8).fillColor("#9ca3af")
                .text(`Generated by LendAutomate on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
                  50, doc.page.height - 40, { align: "center", width: doc.page.width - 100 });
              doc.end();
            });
            // Upload PDF to S3
            const fileKey = `payoff-letters/${tenantId}/${loanNumber}-payoff-${Date.now()}.pdf`;
            const { url: letterUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");
            // Update payoff request with letter URL and email timestamp
            await db2.update(payoffRequests).set({ letterUrl, letterEmailedAt: new Date() }).where(eq(payoffRequests.id, input.id));
            // Email the payoff letter PDF to the borrower
            const emailHtml = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
              <h2 style="color:#1e3a5f;margin-bottom:8px">Payoff Letter — Loan ${loanNumber}</h2>
              <p>Dear ${borrowerName},</p>
              <p>Your payoff request for Loan <strong>${loanNumber}</strong> has been approved. Please find your payoff letter attached.</p>
              <p><strong>Payoff Amount:</strong> ${payoffAmt}<br/><strong>Good Through:</strong> ${goodThrough}<br/><strong>Per Diem:</strong> ${perDiem}</p>
              <p>Please contact us for wire instructions and to confirm receipt of funds.</p>
              <p style="margin-top:24px;font-size:12px;color:#6b7280">This is an automated notification from ${lenderName}.</p>
            </div>`;
            await sendEmail({
              to: loan.borrowerEmail,
              subject: `Payoff Letter — Loan ${loanNumber}`,
              html: emailHtml,
              attachments: [{ filename: `Payoff-Letter-${loanNumber}.pdf`, content: pdfBuffer, contentType: "application/pdf" }],
            });
          } catch (e: any) {
            console.error("[updatePayoffStatus] Auto-email payoff letter failed (non-fatal):", e?.message);
          }
        })();
      }
      return { success: true };
    }),
  // ── Mark Loan Default / Foreclosure / Charged-Off ───────────────────────────
  markLoanDefault: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      status: z.enum(["default", "foreclosure", "charged_off"]),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      await updateLoan(input.loanId, tenantId, { status: input.status });
      // Notify investors (fire-and-forget)
      notifyInvestorsOfLoanEvent({
        loanId: input.loanId,
        tenantId,
        eventType: "loan_default",
        loanNumber: loan.loanNumber ?? `LN-${input.loanId}`,
        borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
        loanAmount: parseFloat(loan.originalPrincipal ?? "0"),
      }).catch(() => {});
      return { success: true };
    }),
  // ── Preview Payoff Letter Email ─────────────────────────────────────────────
  previewPayoffLetterEmail: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const [req] = await db
        .select()
        .from(payoffRequests)
        .where(and(eq(payoffRequests.id, input.id), eq(payoffRequests.tenantId, tenantId)));
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Payoff request not found" });
      const loan = await getLoanById(req.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId));
      const loanNumber = loan.loanNumber ?? `LN-${req.loanId}`;
      const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
      const toEmail = loan.borrowerEmail ?? "(no email on file)";
      const payoffAmt = req.payoffAmount
        ? parseFloat(req.payoffAmount).toLocaleString("en-US", { style: "currency", currency: "USD" })
        : "(see details)";
      const perDiem = req.perDiem ? `$${parseFloat(req.perDiem).toFixed(2)}/day` : "N/A";
      const goodThrough = req.requestedPayoffDate
        ? new Date(req.requestedPayoffDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
        : "(see details)";
      const lenderName = tenant?.name ?? "Your Lender";
      const subject = `Payoff Letter — Loan ${loanNumber}`;
      const emailHtml = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
        <div style="background:#1e3a5f;padding:16px 24px;border-radius:6px 6px 0 0;margin:-24px -24px 24px">
          <h1 style="color:#fff;font-size:20px;margin:0">${lenderName}</h1>
          <p style="color:#93c5fd;font-size:12px;margin:4px 0 0">Payoff Letter</p>
        </div>
        <h2 style="color:#1e3a5f;margin-bottom:8px">Payoff Letter — Loan ${loanNumber}</h2>
        <p style="color:#374151">Dear ${borrowerName},</p>
        <p style="color:#374151">Your payoff request for Loan <strong>${loanNumber}</strong> has been approved. Please find your payoff letter attached.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#f9fafb;border-radius:6px">
          <tr><td style="padding:8px 12px;color:#6b7280;font-size:13px">Payoff Amount</td><td style="padding:8px 12px;font-weight:600;color:#111827">${payoffAmt}</td></tr>
          <tr><td style="padding:8px 12px;color:#6b7280;font-size:13px">Good Through</td><td style="padding:8px 12px;font-weight:600;color:#111827">${goodThrough}</td></tr>
          <tr><td style="padding:8px 12px;color:#6b7280;font-size:13px">Per Diem</td><td style="padding:8px 12px;font-weight:600;color:#111827">${perDiem}</td></tr>
        </table>
        <p style="color:#374151">Please contact us for wire instructions and to confirm receipt of funds.</p>
        <p style="color:#374151;margin-top:24px">Sincerely,<br/><strong>${lenderName}</strong></p>
        <p style="margin-top:24px;font-size:11px;color:#9ca3af">This is an automated notification from ${lenderName} via LendAutomate.</p>
      </div>`;
      const letterUrl = req.letterUrl ?? null;
      return { emailHtml, subject, toEmail, loanNumber, borrowerName, payoffAmt, goodThrough, perDiem, lenderName, letterUrl };
    }),

  // ── Generate Payoff Letter Dataa ──────────────────────────────────────────
  getPayoffLetterData: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' });
      const [req] = await db
        .select()
        .from(payoffRequests)
        .where(and(eq(payoffRequests.id, input.id), eq(payoffRequests.tenantId, tenantId)));
      if (!req) throw new TRPCError({ code: 'NOT_FOUND', message: 'Payoff request not found' });
      const loan = await getLoanById(req.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId));
      const [settings] = await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId));
      return { request: req, loan, tenant, settings };
    }),

  // ─── On-demand Risk Re-score ─────────────────────────────────────────────
  rescoreLoan: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();

      const [loan] = await db
        .select({
          id: loans.id,
          status: loans.status,
          daysDelinquent: loans.daysDelinquent,
          fundedDate: loans.fundedDate,
          dealId: loans.dealId,
        })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });

      const [deal] = loan.dealId
        ? await db.select({ ltv: deals.ltv, arvLtv: deals.arvLtv }).from(deals).where(eq(deals.id, loan.dealId))
        : [{ ltv: null, arvLtv: null }];

      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      const recentPayments = await db
        .select({ type: paymentTransactions.type, createdAt: paymentTransactions.createdAt })
        .from(paymentTransactions)
        .where(and(eq(paymentTransactions.loanId, loan.id), gte(paymentTransactions.createdAt, sixMonthsAgo)));

      let score = 1;
      if (['default', 'foreclosure', 'charged_off'].includes(loan.status ?? '')) score += 3;
      else if (loan.status === 'delinquent') score += 2;
      const dpd = loan.daysDelinquent ?? 0;
      if (dpd >= 90) score += 3;
      else if (dpd >= 60) score += 2;
      else if (dpd >= 30) score += 1;
      else if (dpd >= 15) score += 0.5;
      const badPayments = recentPayments.filter(p => p.type === 'nsf' || p.type === 'reversal').length;
      if (badPayments >= 3) score += 2;
      else if (badPayments >= 1) score += 1;
      const ltvRaw = parseFloat(String(deal?.ltv ?? deal?.arvLtv ?? 0));
      if (ltvRaw >= 85) score += 1.5;
      else if (ltvRaw >= 75) score += 1;
      else if (ltvRaw >= 65) score += 0.5;
      if (loan.fundedDate) {
        const ageMonths = (Date.now() - new Date(loan.fundedDate).getTime()) / (1000 * 60 * 60 * 24 * 30);
        if (ageMonths < 3) score += 0.5;
      }
      const finalScore = Math.min(10, Math.round(score * 10) / 10);
      const now = new Date();
      await db.update(loans).set({ riskScore: finalScore, riskScoredAt: now }).where(eq(loans.id, loan.id));
      // Record history entry for sparkline
      await db.insert(loanRiskHistory).values({
        loanId: loan.id,
        tenantId,
        riskScore: Math.round(finalScore),
        scoredAt: now,
      }).catch(() => { /* non-fatal */ });
      // Threshold alert: notify assigned SV if risk score crosses per-tenant threshold
      const settings = await getTenantSettings(tenantId);
      const riskThreshold = settings?.loanRiskScoreAlertThreshold ?? 7;
      if (Math.round(finalScore) >= riskThreshold) {
        // Get the loan's assigned SV and loanNumber
        const [loanFull] = await db
          .select({ assignedSV: loans.assignedSV, loanNumber: loans.loanNumber })
          .from(loans)
          .where(eq(loans.id, loan.id));
        if (loanFull?.assignedSV) {
          await db.insert(lenderNotifications).values({
            tenantId,
            userId: loanFull.assignedSV,
            type: 'loan_risk_score_alert',
            title: `Elevated Risk Score: Loan ${loanFull.loanNumber}`,
            body: `Loan ${loanFull.loanNumber} has a risk score of ${Math.round(finalScore)}/10, which meets or exceeds your alert threshold of ${riskThreshold}. Immediate review is recommended.`,
            url: `/loans/${loan.id}`,
            priority: Math.round(finalScore) >= 9 ? 'high' : 'normal',
          }).catch(() => { /* non-fatal */ });
          // Also send email to assigned servicing specialist
          const [sv] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, loanFull.assignedSV)).limit(1);
          if (sv?.email) {
            await sendEmail({
              to: sv.email,
              subject: `🚨 Elevated Risk Alert: Loan ${loanFull.loanNumber} (${Math.round(finalScore)}/10)`,
              html: `<p>Hi ${sv.name ?? 'there'},</p><p>Loan <strong>${loanFull.loanNumber}</strong> has an AI risk score of <strong>${Math.round(finalScore)}/10</strong>, which meets or exceeds your alert threshold of ${riskThreshold}.</p><p><a href="${process.env.VITE_FRONTEND_FORGE_API_URL ?? ''}/loans/${loan.id}">Review this loan →</a></p><p style="color:#888;font-size:12px">This alert was sent by LendAutomate AI Risk Scoring Engine.</p>`,
            }).catch(() => { /* non-fatal */ });
          }
        }
      }
      return { riskScore: finalScore, riskScoredAt: now };
    }),

  // ─── Bulk Update Loans ───────────────────────────────────────────────────────
  bulkUpdateLoans: protectedProcedure
    .input(z.object({
      loanIds: z.array(z.number().int()).min(1).max(200),
      action: z.enum(["set_status", "assign_sv"]),
      status: z.enum(["active", "delinquent", "default", "paid_off", "foreclosure", "charged_off"]).optional(),
      assignedSV: z.number().int().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { loanIds, action } = input;
      const owned = await db
        .select({ id: loans.id })
        .from(loans)
        .where(and(inArray(loans.id, loanIds), eq(loans.tenantId, tenantId)));
      const ownedIds = owned.map((r) => r.id);
      if (ownedIds.length === 0) return { affected: 0 };
      if (action === "set_status" && input.status) {
        await db
          .update(loans)
          .set({ status: input.status })
          .where(and(inArray(loans.id, ownedIds), eq(loans.tenantId, tenantId)));
      } else if (action === "assign_sv" && input.assignedSV !== undefined) {
        await db
          .update(loans)
          .set({ assignedSV: input.assignedSV })
          .where(and(inArray(loans.id, ownedIds), eq(loans.tenantId, tenantId)));
      }
      return { affected: ownedIds.length };
    }),
});
