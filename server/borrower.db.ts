/**
 * Borrower Portal DB helpers
 * All queries are read-only except for session creation/deletion.
 * No tenant-level data is exposed — only the specific loan the borrower authenticated against.
 */
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  borrowerSessions,
  loans,
  loanSchedule,
  paymentTransactions,
} from "../drizzle/schema";
import crypto from "crypto";

// ─── Session helpers ──────────────────────────────────────────────────────────

/**
 * Verify loan number + borrower last name, create a 24-hour session token.
 * Returns the token on success, null on failure.
 */
export async function borrowerLogin(
  loanNumber: string,
  lastName: string,
  tenantId?: number
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;

  // Look up loan by number + last name; optionally scoped to a specific tenant
  const whereConditions = [
    eq(loans.loanNumber, loanNumber.trim().toUpperCase()),
    sql`LOWER(${loans.borrowerLastName}) = LOWER(${lastName.trim()})`,
    ...(tenantId ? [eq(loans.tenantId, tenantId)] : []),
  ];

  const [loan] = await db
    .select({ id: loans.id, tenantId: loans.tenantId, borrowerLastName: loans.borrowerLastName })
    .from(loans)
    .where(and(...whereConditions))
    .limit(1);

  if (!loan) return null;

  const token = crypto.randomBytes(48).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await db.insert(borrowerSessions).values({
    loanId: loan.id,
    tenantId: loan.tenantId,
    token,
    expiresAt,
  });

  return token;
}

/**
 * Validate a borrower session token. Returns { loanId, tenantId } or null if expired/invalid.
 */
export async function validateBorrowerToken(
  token: string
): Promise<{ loanId: number; tenantId: number } | null> {
  const db = await getDb();
  if (!db) return null;

  const [session] = await db
    .select({ loanId: borrowerSessions.loanId, tenantId: borrowerSessions.tenantId, expiresAt: borrowerSessions.expiresAt })
    .from(borrowerSessions)
    .where(eq(borrowerSessions.token, token))
    .limit(1);

  if (!session) return null;
  if (new Date(session.expiresAt) < new Date()) return null;

  return { loanId: session.loanId, tenantId: session.tenantId };
}

/**
 * Delete a borrower session (logout).
 */
export async function deleteBorrowerSession(token: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(borrowerSessions).where(eq(borrowerSessions.token, token));
}

// ─── Read-only loan data ──────────────────────────────────────────────────────

/**
 * Get the loan summary visible to the borrower (no sensitive lender/fund data).
 */
export async function getBorrowerLoanSummary(loanId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return null;

  const [loan] = await db
    .select({
      id: loans.id,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      borrowerEmail: loans.borrowerEmail,
      originalPrincipal: loans.originalPrincipal,
      currentPrincipal: loans.currentPrincipal,
      interestRate: loans.interestRate,
      paymentType: loans.paymentType,
      paymentFrequency: loans.paymentFrequency,
      productType: loans.productType,
      status: loans.status,
      fundedDate: loans.fundedDate,
      maturityDate: loans.maturityDate,
      firstPaymentDate: loans.firstPaymentDate,
      nextPaymentDate: loans.nextPaymentDate,
      nextPaymentAmount: loans.nextPaymentAmount,
      termMonths: loans.termMonths,

    })
    .from(loans)
    .where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)))
    .limit(1);

  return loan ?? null;
}

/**
 * Get the upcoming (unpaid) schedule periods for the borrower.
 */
export async function getBorrowerSchedule(loanId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      id: loanSchedule.id,
      periodNumber: loanSchedule.periodNumber,
      dueDate: loanSchedule.dueDate,
      openingBalance: loanSchedule.openingBalance,
      principalDue: loanSchedule.principalDue,
      interestDue: loanSchedule.interestDue,
      totalDue: loanSchedule.totalDue,
      closingBalance: loanSchedule.closingBalance,
      status: loanSchedule.status,
      paidDate: loanSchedule.paidDate,
      paidAmount: loanSchedule.paidAmount,
    })
    .from(loanSchedule)
    .where(and(eq(loanSchedule.loanId, loanId), eq(loanSchedule.tenantId, tenantId)))
    .orderBy(loanSchedule.periodNumber);
}

/**
 * Get posted payment transactions visible to the borrower (no internal notes).
 */
export async function getBorrowerTransactions(loanId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      id: paymentTransactions.id,
      amount: paymentTransactions.amount,
      paymentDate: paymentTransactions.paymentDate,
      effectiveDate: paymentTransactions.effectiveDate,
      paymentMethod: paymentTransactions.paymentMethod,
      transactionType: paymentTransactions.transactionType,
      status: paymentTransactions.status,
      allocatedPrincipal: paymentTransactions.allocatedPrincipal,
      allocatedInterest: paymentTransactions.allocatedInterest,
      allocatedFees: paymentTransactions.allocatedFees,
      referenceNumber: paymentTransactions.referenceNumber,
    })
    .from(paymentTransactions)
    .where(
      and(
        eq(paymentTransactions.loanId, loanId),
        eq(paymentTransactions.tenantId, tenantId),
        sql`${paymentTransactions.status} IN ('posted', 'pending')`
      )
    )
    .orderBy(sql`${paymentTransactions.paymentDate} DESC`);
}
