/**
 * Priority 3a — Loan Tape Export Service
 * Generates a standardised loan tape CSV/JSON for secondary market use.
 * Fields follow the Fannie Mae / MISMO 3.x field naming conventions
 * adapted for private lending.
 */

import type { Loan } from "../../drizzle/schema";

// ─── Field Definitions ────────────────────────────────────────────────────────

export const LOAN_TAPE_FIELDS = [
  "loan_id",
  "loan_number",
  "borrower_name",
  "borrower_email",
  "product_type",
  "payment_type",
  "original_principal",
  "current_principal",
  "interest_rate_pct",
  "term_months",
  "amortization_months",
  "payment_frequency",
  "currency",
  "jurisdiction",
  "funded_date",
  "first_payment_date",
  "maturity_date",
  "last_payment_date",
  "paid_off_date",
  "accrued_interest",
  "total_interest_paid",
  "total_principal_paid",
  "total_fees_paid",
  "reserve_balance",
  "status",
  "days_delinquent",
  "last_payment_amount",
  "next_payment_date",
  "next_payment_amount",
  "prepayment_penalty",
  "prepayment_months",
  "construction_budget",
  "holdback_balance",
  "auto_pay_enabled",
] as const;

export type LoanTapeField = (typeof LOAN_TAPE_FIELDS)[number];

// ─── Row Builder ──────────────────────────────────────────────────────────────

export function buildLoanTapeRow(loan: Loan): Record<LoanTapeField, string | number | boolean | null> {
  const fmt = (v: string | null | undefined) => (v != null ? parseFloat(v) : null);
  const fmtDate = (d: Date | null | undefined) =>
    d ? new Date(d).toISOString().slice(0, 10) : null;

  return {
    loan_id: loan.id,
    loan_number: loan.loanNumber,
    borrower_name: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
    borrower_email: loan.borrowerEmail ?? null,
    product_type: loan.productType,
    payment_type: loan.paymentType,
    original_principal: fmt(loan.originalPrincipal),
    current_principal: fmt(loan.currentPrincipal),
    interest_rate_pct: fmt(loan.interestRate),
    term_months: loan.termMonths,
    amortization_months: loan.amortizationMonths ?? null,
    payment_frequency: loan.paymentFrequency,
    currency: loan.currency,
    jurisdiction: loan.jurisdiction ?? null,
    funded_date: fmtDate(loan.fundedDate),
    first_payment_date: fmtDate(loan.firstPaymentDate),
    maturity_date: fmtDate(loan.maturityDate),
    last_payment_date: fmtDate(loan.lastPaymentDate),
    paid_off_date: fmtDate(loan.paidOffDate),
    accrued_interest: fmt(loan.accruedInterest),
    total_interest_paid: fmt(loan.totalInterestPaid),
    total_principal_paid: fmt(loan.totalPrincipalPaid),
    total_fees_paid: fmt(loan.totalFeesPaid),
    reserve_balance: fmt(loan.reserveBalance),
    status: loan.status,
    days_delinquent: loan.daysDelinquent,
    last_payment_amount: fmt(loan.lastPaymentAmount),
    next_payment_date: fmtDate(loan.nextPaymentDate),
    next_payment_amount: fmt(loan.nextPaymentAmount),
    prepayment_penalty: loan.prepaymentPenalty,
    prepayment_months: loan.prepaymentMonths ?? null,
    construction_budget: fmt(loan.constructionBudget),
    holdback_balance: fmt(loan.holdbackBalance),
    auto_pay_enabled: loan.autoPayEnabled,
  };
}

// ─── CSV Serialiser ───────────────────────────────────────────────────────────

export function rowsToCsv(rows: Record<string, string | number | boolean | null>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: string | number | boolean | null): string => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(","),
    ...rows.map(r => headers.map(h => escape(r[h] ?? null)).join(",")),
  ];
  return lines.join("\n");
}

// ─── Filter Helpers ───────────────────────────────────────────────────────────

export type LoanTapeFilter = {
  statuses?: string[];
  productTypes?: string[];
  minPrincipal?: number;
  maxPrincipal?: number;
  fundedAfter?: string;   // ISO date string
  fundedBefore?: string;
  maturingBefore?: string;
};

export function applyLoanTapeFilters(
  loans: Loan[],
  filter: LoanTapeFilter,
): Loan[] {
  return loans.filter(l => {
    if (filter.statuses?.length && !filter.statuses.includes(l.status)) return false;
    if (filter.productTypes?.length && !filter.productTypes.includes(l.productType)) return false;
    const principal = parseFloat(l.currentPrincipal ?? "0");
    if (filter.minPrincipal != null && principal < filter.minPrincipal) return false;
    if (filter.maxPrincipal != null && principal > filter.maxPrincipal) return false;
    if (filter.fundedAfter && l.fundedDate && new Date(l.fundedDate) < new Date(filter.fundedAfter)) return false;
    if (filter.fundedBefore && l.fundedDate && new Date(l.fundedDate) > new Date(filter.fundedBefore)) return false;
    if (filter.maturingBefore && l.maturityDate && new Date(l.maturityDate) > new Date(filter.maturingBefore)) return false;
    return true;
  });
}

// ─── Summary Stats ────────────────────────────────────────────────────────────

export type LoanTapeSummary = {
  totalLoans: number;
  totalUPB: number;         // Unpaid Principal Balance
  avgInterestRate: number;
  avgLtv: number | null;    // null if no LTV data
  statusBreakdown: Record<string, number>;
  productBreakdown: Record<string, number>;
  delinquencyRate: number;  // % of loans with daysDelinquent > 0
};

export function buildLoanTapeSummary(loans: Loan[]): LoanTapeSummary {
  if (!loans.length) {
    return {
      totalLoans: 0,
      totalUPB: 0,
      avgInterestRate: 0,
      avgLtv: null,
      statusBreakdown: {},
      productBreakdown: {},
      delinquencyRate: 0,
    };
  }

  const totalUPB = loans.reduce((s, l) => s + parseFloat(l.currentPrincipal ?? "0"), 0);
  const avgInterestRate =
    loans.reduce((s, l) => s + parseFloat(l.interestRate ?? "0"), 0) / loans.length;

  const statusBreakdown: Record<string, number> = {};
  const productBreakdown: Record<string, number> = {};
  let delinquentCount = 0;

  for (const l of loans) {
    statusBreakdown[l.status] = (statusBreakdown[l.status] ?? 0) + 1;
    productBreakdown[l.productType] = (productBreakdown[l.productType] ?? 0) + 1;
    if ((l.daysDelinquent ?? 0) > 0) delinquentCount++;
  }

  return {
    totalLoans: loans.length,
    totalUPB: Math.round(totalUPB * 100) / 100,
    avgInterestRate: Math.round(avgInterestRate * 10000) / 10000,
    avgLtv: null, // LTV not stored on loans table; computed from deal at funding
    statusBreakdown,
    productBreakdown,
    delinquencyRate: Math.round((delinquentCount / loans.length) * 10000) / 100,
  };
}
