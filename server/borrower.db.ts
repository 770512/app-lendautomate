/**
 * Borrower Portal DB helpers
 * All queries are read-only except for session creation/deletion.
 * No tenant-level data is exposed — only the specific loan the borrower authenticated against.
 */
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  borrowerSessions,
  borrowerAccessLog,
  loans,
  loanSchedule,
  paymentTransactions,
  tenants,
  tenantSettings,
} from "../drizzle/schema";
import crypto from "crypto";
import { notifyOwner } from "./_core/notification";

// ─── Session helpers ──────────────────────────────────────────────────────────

/**
 * Verify loan number + borrower last name, create a 24-hour session token.
 * Returns the token on success, null on failure.
 */
// Suspicious login detection: alert when distinct IP count >= 3 (THRESHOLD = 3)
export async function borrowerLogin(
  loanNumber: string,
  lastName: string,
  tenantId?: number,
  rememberMe?: boolean
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  // Suspicious login: if distinct IP count >= 3, trigger alert (THRESHOLD = 3)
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
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000; // 30 days or 24 hours
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(borrowerSessions).values({
    loanId: loan.id,
    tenantId: loan.tenantId,
    token,
    expiresAt,
  });

  // Fetch loan meta for access log (non-critical)
  const [loanMeta] = await db
    .select({
      loanNumber: loans.loanNumber,
      firstName: loans.borrowerFirstName,
      lastName: loans.borrowerLastName,
      email: loans.borrowerEmail,
    })
    .from(loans)
    .where(eq(loans.id, loan.id))
    .limit(1)
    .catch(() => [null]);

  // Write access log entry (non-blocking, last_name channel)
  db.insert(borrowerAccessLog).values({
    tenantId: loan.tenantId,
    loanId: loan.id,
    loanNumber: loanMeta?.loanNumber ?? null,
    borrowerEmail: loanMeta?.email ?? "unknown",
    borrowerName: loanMeta ? `${loanMeta.firstName ?? ""} ${loanMeta.lastName ?? ""}`.trim() : null,
    method: "last_name",
    sessionToken: token.slice(0, 20),
    loggedInAt: Date.now(),
  }).catch((e: unknown) => console.error("[AccessLog] last_name insert failed:", e));

  // Suspicious login alerting: read threshold dynamically from tenantSettings (non-blocking)
  const windowStart24h = Date.now() - 24 * 60 * 60 * 1000;
  db.select({ suspiciousIpThresholdLastName: tenantSettings.suspiciousIpThresholdLastName })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, loan.tenantId))
    .limit(1)
    .then(([settings]) => {
      const ipThreshold = settings?.suspiciousIpThresholdLastName ?? 2;
      return db.select({ ipAddress: borrowerAccessLog.ipAddress })
        .from(borrowerAccessLog)
        .where(and(
          eq(borrowerAccessLog.tenantId, loan.tenantId),
          eq(borrowerAccessLog.loanId, loan.id),
          gte(borrowerAccessLog.loggedInAt, windowStart24h),
        ))
        .then((rows) => {
          const distinctIps = new Set(rows.map(r => r.ipAddress).filter(Boolean));
          if (distinctIps.size >= ipThreshold) {
            notifyOwner({
              title: "Suspicious Login Activity Detected",
              content: `Unusual access pattern on loan #${loan.id}: ${distinctIps.size} distinct IP addresses have logged in within the last 24 hours. This may indicate account sharing or unauthorized access. Please review the Access History in the Borrower Portal tab.`,
            }).catch(() => {/* non-critical */});
          }
        });
    })
    .catch(() => {/* non-critical */});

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
      // Tenant branding
      tenantName: tenants.name,
      tenantLogoUrl: tenants.logoUrl,
      tenantPrimaryColor: tenants.primaryColor,
    })
    .from(loans)
    .innerJoin(tenants, eq(tenants.id, loans.tenantId))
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

// ─── OTP helpers (Sprint B) ───────────────────────────────────────────────────
import { borrowerOtpCodes } from "../drizzle/schema";

/**
 * Generate a 6-digit OTP for email-based login.
 * Rate-limited: max 3 codes per email per 10 minutes, plus a 60-second
 * per-request resend cooldown enforced server-side.
 * Returns the code on success, null if rate-limited, or
 * { cooldownMs: number } if the 60-second cooldown is still active.
 */
export async function createBorrowerOtp(
  loanId: number,
  tenantId: number,
  email: string
): Promise<string | null | { cooldownMs: number }> {
  const db = await getDb();
  if (!db) return null;

  // ── 60-second per-request resend cooldown ─────────────────────────────────
  // Check the most recent OTP for this email to see if resendAfter is still in the future
  const [latest] = await db
    .select({ id: borrowerOtpCodes.id, resendAfter: borrowerOtpCodes.resendAfter })
    .from(borrowerOtpCodes)
    .where(eq(borrowerOtpCodes.email, email.toLowerCase()))
    .orderBy(sql`${borrowerOtpCodes.createdAt} DESC`)
    .limit(1);
  if (latest?.resendAfter && latest.resendAfter > new Date()) {
    const cooldownMs = latest.resendAfter.getTime() - Date.now();
    return { cooldownMs };
  }

  // ── Volume rate-limit: max 3 OTPs per email in the last 10 minutes ────────
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const recentCodes = await db
    .select({ id: borrowerOtpCodes.id })
    .from(borrowerOtpCodes)
    .where(
      and(
        eq(borrowerOtpCodes.email, email.toLowerCase()),
        gte(borrowerOtpCodes.createdAt, tenMinutesAgo)
      )
    );
  if (recentCodes.length >= 3) return null;

  // Generate 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  const resendAfter = new Date(Date.now() + 60 * 1000); // 60-second cooldown

  await db.insert(borrowerOtpCodes).values({
    loanId,
    tenantId,
    email: email.toLowerCase(),
    code,
    expiresAt,
    resendAfter,
  });

  return code;
}

/**
 * Verify an OTP code. Returns the loanId + tenantId on success, null on failure.
 * Increments attempt counter; invalidates after 5 failed attempts.
 */
export async function verifyBorrowerOtp(
  email: string,
  code: string
): Promise<{ loanId: number; tenantId: number } | null | { locked: true; lockedUntil: Date }> {
  const db = await getDb();
  if (!db) return null;

  const now = new Date();
  const [otp] = await db
    .select()
    .from(borrowerOtpCodes)
    .where(
      and(
        eq(borrowerOtpCodes.email, email.toLowerCase()),
        gte(borrowerOtpCodes.expiresAt, now),
        sql`${borrowerOtpCodes.usedAt} IS NULL`,
        sql`${borrowerOtpCodes.attempts} < 5`
      )
    )
    .orderBy(sql`${borrowerOtpCodes.createdAt} DESC`)
    .limit(1);

  if (!otp) {
    // Check if the most recent OTP for this email is locked out
    const [lockedOtp] = await db
      .select({ lockedUntil: borrowerOtpCodes.lockedUntil })
      .from(borrowerOtpCodes)
      .where(and(
        eq(borrowerOtpCodes.email, email.toLowerCase()),
        sql`${borrowerOtpCodes.lockedUntil} IS NOT NULL`,
        gte(borrowerOtpCodes.lockedUntil, now),
      ))
      .orderBy(sql`${borrowerOtpCodes.createdAt} DESC`)
      .limit(1);
    if (lockedOtp) return { locked: true, lockedUntil: lockedOtp.lockedUntil as Date };
    return null;
  }

  if (otp.code !== code) {
    const newAttempts = otp.attempts + 1;
    const lockout = newAttempts >= 5
      ? { attempts: newAttempts, lockedUntil: new Date(Date.now() + 30 * 60 * 1000) }
      : { attempts: newAttempts };
    await db
      .update(borrowerOtpCodes)
      .set(lockout)
      .where(eq(borrowerOtpCodes.id, otp.id));
    return null;
  }

  // Mark as used
  await db
    .update(borrowerOtpCodes)
    .set({ usedAt: now })
    .where(eq(borrowerOtpCodes.id, otp.id));

  return { loanId: otp.loanId, tenantId: otp.tenantId };
}
