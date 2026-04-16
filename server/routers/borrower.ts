/**
 * Borrower Portal Router — Sprint 11 + Sprint A (Borrower Portal Production-Readiness)
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  borrowerLogin,
  validateBorrowerToken,
  deleteBorrowerSession,
  getBorrowerLoanSummary,
  getBorrowerSchedule,
  getBorrowerTransactions,
  createBorrowerOtp,
  verifyBorrowerOtp,
} from "../borrower.db";
import { getDb, requireDb } from "../db";
import {
  tenants, tenantSettings, borrowerMessages, borrowerDocRequests, borrowerNotifications, loans,
  borrowerSubmittedDocs, paymentTransactions, payoffRequests, loanModifications, modificationHistory,
  borrowerAccessLog, borrowerSupportRequests, borrowerSupportReplies, loanSchedule,
  borrowerStatements, borrowerActivityLog,
  borrowerPaymentRequests, borrowerNotificationPrefs, borrowerReengagementLog,
} from "../../drizzle/schema";
import { eq, and, desc, asc, sql, sum, gte, lt } from "drizzle-orm";
import { storagePut, storageGet } from "../storage";
import { notifyOwner } from "../_core/notification";
import { broadcastToBorrower } from "../notificationWebSocket";
import { sendEmail } from "../_core/email";
import { sendSms, formatOtpSms } from "../sms";
import PDFDocument from "pdfkit";
import {
  buildBorrowerPortalInviteEmail,
  buildBorrowerMessageToLenderEmail,
  buildLenderMessageToBorrowerEmail,
  buildSupportReplyEmail,
  buildPaymentRequestStatusEmail,
} from "../_core/emailBorrower";

// Allowed MIME types for borrower document uploads
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

async function requireBorrowerSession(token: string) {
  const session = await validateBorrowerToken(token);
  if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
  return session;
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

export const borrowerRouter = router({
  getDefaultTenant: publicProcedure
    .query(async () => {
      const db = await requireDb();
      if (!db) return null;
      const [tenant] = await db.select({
        id: tenants.id,
        name: tenants.name,
        logoUrl: tenants.logoUrl,
        primaryColor: tenants.primaryColor,
      }).from(tenants).limit(1);
      if (!tenant) return null;
      // Expose whether the portal is enabled so the login page can show a disabled notice
      const [settings] = await db.select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenant.id)).limit(1);
      return { ...tenant, borrowerPortalEnabled: settings?.borrowerPortalEnabled ?? false };
    }),

  // Helper: check portal enabled for a given tenantId (throws FORBIDDEN if disabled)
  // Used internally by login, requestOtp, verifyOtp


  login: publicProcedure
    .input(z.object({
      loanNumber: z.string().min(1).max(50),
      lastName: z.string().min(1).max(100),
      tenantId: z.number().int().positive().optional(),
      rememberMe: z.boolean().optional().default(false),
    }))
    .mutation(async ({ input }) => {
      // Check portal enabled
      const db = await requireDb();
      if (db) {
        const tid = input.tenantId;
        if (tid) {
          const [s] = await db.select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
            .from(tenantSettings).where(eq(tenantSettings.tenantId, tid)).limit(1);
          if (s && s.borrowerPortalEnabled === false) {
            throw new TRPCError({ code: "FORBIDDEN", message: "The borrower portal is currently disabled. Please contact your lender." });
          }
        } else {
          // No tenantId provided — check the first (default) tenant
          const [t] = await db.select({ id: tenants.id }).from(tenants).limit(1);
          if (t) {
            const [s] = await db.select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
              .from(tenantSettings).where(eq(tenantSettings.tenantId, t.id)).limit(1);
            if (s && s.borrowerPortalEnabled === false) {
              throw new TRPCError({ code: "FORBIDDEN", message: "The borrower portal is currently disabled. Please contact your lender." });
            }
          }
        }
      }
      const token = await borrowerLogin(input.loanNumber, input.lastName, input.tenantId, input.rememberMe);
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED", message: "Loan number or last name not found. Please check your details and try again." });
      return { token };
    }),

  // ── OTP email login (Sprint B) ──────────────────────────────────────────────
   requestOtp: publicProcedure
    .input(z.object({
      loanNumber: z.string().min(1).max(50),
      email: z.string().email(),
      tenantId: z.number().int().positive().optional(),
      channel: z.enum(["email", "sms"]).optional().default("email"),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Check portal enabled before revealing any loan info
      if (input.tenantId) {
        const [s] = await db.select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
          .from(tenantSettings).where(eq(tenantSettings.tenantId, input.tenantId)).limit(1);
        if (s && s.borrowerPortalEnabled === false) {
          throw new TRPCError({ code: "FORBIDDEN", message: "The borrower portal is currently disabled. Please contact your lender." });
        }
      } else {
        const [t] = await db.select({ id: tenants.id }).from(tenants).limit(1);
        if (t) {
          const [s] = await db.select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
            .from(tenantSettings).where(eq(tenantSettings.tenantId, t.id)).limit(1);
          if (s && s.borrowerPortalEnabled === false) {
            throw new TRPCError({ code: "FORBIDDEN", message: "The borrower portal is currently disabled. Please contact your lender." });
          }
        }
      }
      // Find loan by number + email
      const [loan] = await db
        .select({ id: loans.id, tenantId: loans.tenantId, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, loanNumber: loans.loanNumber, borrowerPhone: loans.borrowerPhone })
        .from(loans)
        .where(
          and(
            eq(loans.loanNumber, input.loanNumber.trim().toUpperCase()),
            eq(loans.borrowerEmail, input.email.toLowerCase()),
            ...(input.tenantId ? [eq(loans.tenantId, input.tenantId)] : [])
          )
        )
        .limit(1);

      // Always return success to prevent email enumeration
      if (!loan) return { success: true };

      const otpResult = await createBorrowerOtp(loan.id, loan.tenantId, input.email);
      // 60-second cooldown active — return cooldownMs so the client can show a countdown
      if (otpResult !== null && typeof otpResult === "object" && "cooldownMs" in otpResult) {
        return { success: true, cooldownMs: otpResult.cooldownMs };
      }
      // Volume rate-limited — silently succeed
      if (!otpResult) return { success: true };
      const code = otpResult;

      // Get tenant branding (portal-specific, falling back to tenant defaults)
      const [tenant] = await db.select({
        name: tenants.name,
        logoUrl: tenants.logoUrl,
        primaryColor: tenants.primaryColor,
      }).from(tenants).where(eq(tenants.id, loan.tenantId)).limit(1);
      const [brandSettings] = await db.select({
        borrowerPortalLogoUrl: tenantSettings.borrowerPortalLogoUrl,
        borrowerPortalPrimaryColor: tenantSettings.borrowerPortalPrimaryColor,
        borrowerPortalCompanyName: tenantSettings.borrowerPortalCompanyName,
        borrowerPortalSupportEmail: tenantSettings.borrowerPortalSupportEmail,
        twilioAccountSid: tenantSettings.twilioAccountSid,
        twilioAuthToken: tenantSettings.twilioAuthToken,
        twilioFromNumber: tenantSettings.twilioFromNumber,
        smsOtpEnabled: tenantSettings.smsOtpEnabled,
        smsOtpSenderName: tenantSettings.smsOtpSenderName,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, loan.tenantId)).limit(1);
      const brandColor = brandSettings?.borrowerPortalPrimaryColor ?? tenant?.primaryColor ?? "#1e3a5f";
      const brandName = brandSettings?.borrowerPortalCompanyName ?? tenant?.name ?? "Your Lender";
      // Use dedicated SMS sender name if set, otherwise fall back to brand name
      const smsSenderName = brandSettings?.smsOtpSenderName?.trim() || brandName;
      const brandLogoUrl = brandSettings?.borrowerPortalLogoUrl ?? tenant?.logoUrl ?? null;
      const supportEmail = brandSettings?.borrowerPortalSupportEmail ?? null;

      // Send OTP via SMS or email
      if (input.channel === "sms") {
        const phone = loan.borrowerPhone;
        if (!phone) throw new TRPCError({ code: "BAD_REQUEST", message: "No phone number on file for this loan. Please use email login." });
        if (!brandSettings?.smsOtpEnabled || !brandSettings.twilioAccountSid || !brandSettings.twilioAuthToken || !brandSettings.twilioFromNumber) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "SMS OTP is not enabled for this portal. Please use email login." });
        }
        const smsResult = await sendSms(
          { accountSid: brandSettings.twilioAccountSid, authToken: brandSettings.twilioAuthToken, fromNumber: brandSettings.twilioFromNumber },
          phone,
          formatOtpSms(code, smsSenderName),
        );
        if (!smsResult.success) {
          console.error("[SMS OTP] Failed to send:", smsResult.error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to send SMS. Please try email login." });
        }
        // Build masked phone hint: keep last 4 digits, mask the rest
        const maskedPhone = phone.replace(/\d(?=\d{4})/g, "•");
        return { success: true, channel: "sms" as const, maskedPhone };
      }
      // Send branded OTP email
      await sendEmail({
        to: input.email,
        subject: `Your login code — ${loan.loanNumber}`,
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto;background:#ffffff">
            <!-- Header -->
            <div style="background:${brandColor};padding:24px 32px;border-radius:8px 8px 0 0">
              ${brandLogoUrl
                ? `<img src="${brandLogoUrl}" alt="${brandName}" style="height:40px;max-width:160px;object-fit:contain;display:block" />`
                : `<span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.5px">${brandName}</span>`
              }
            </div>
            <!-- Body -->
            <div style="padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
              <h2 style="color:#111827;margin:0 0 16px">Your Login Code</h2>
              <p style="color:#374151;margin:0 0 8px">Hi ${loan.borrowerFirstName},</p>
              <p style="color:#374151;margin:0 0 24px">Use the code below to access your loan portal. It expires in <strong>10 minutes</strong>.</p>
              <div style="background:#f9fafb;border:2px solid ${brandColor}33;border-radius:10px;padding:28px;text-align:center;margin:0 0 24px">
                <span style="font-size:40px;font-weight:800;letter-spacing:10px;color:${brandColor};font-family:monospace">${code}</span>
              </div>
              <p style="color:#6b7280;font-size:13px;margin:0 0 24px">If you didn't request this code, you can safely ignore this email.</p>
              <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 16px" />
              <p style="color:#9ca3af;font-size:12px;margin:0">
                ${brandName}${supportEmail ? ` &bull; <a href="mailto:${supportEmail}" style="color:#9ca3af">${supportEmail}</a>` : ""}
              </p>
            </div>
          </div>
        `,
      });

      return { success: true };
    }),

    verifyOtp: publicProcedure
    .input(z.object({
      email: z.string().email(),
      code: z.string().length(6),
      rememberMe: z.boolean().optional().default(false),
      method: z.enum(["email_otp", "sms_otp"]).optional().default("email_otp"),
      ipAddress: z.string().max(45).optional(),
      userAgent: z.string().max(500).optional(),
    }))
    .mutation(async ({ input }) => {
      const result = await verifyBorrowerOtp(input.email, input.code);
      if (result && typeof result === "object" && "locked" in result) {
        const lockedUntilMs = result.lockedUntil instanceof Date ? result.lockedUntil.getTime() : Number(result.lockedUntil);
        const remainingMs = lockedUntilMs - Date.now();
        const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many failed attempts. Your account has been temporarily locked. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`,
          cause: { lockedUntilMs },
        });
      }
      if (!result) {
        // Brute-force detection: count failed attempts in the last 10 minutes
        try {
          const db = await requireDb();
          if (db) {
            const { borrowerOtpCodes: otpTable } = await import("../../drizzle/schema");
            const { and: andBf, eq: eqBf, gte: gteBf, sql: sqlBf, count: countBf } = await import("drizzle-orm");
            const windowStart = new Date(Date.now() - 10 * 60 * 1000);
            // Find the loanId for this email to scope the alert
            const [recentOtp] = await db.select({ loanId: otpTable.loanId, tenantId: otpTable.tenantId })
              .from(otpTable)
              .where(andBf(
                eqBf(otpTable.email, input.email.toLowerCase()),
                gteBf(otpTable.createdAt, windowStart),
              ))
              .orderBy(sqlBf`${otpTable.createdAt} DESC`)
              .limit(1);
            if (recentOtp) {
              const [{ failCount }] = await db.select({ failCount: countBf() })
                .from(otpTable)
                .where(andBf(
                  eqBf(otpTable.loanId, recentOtp.loanId),
                  gteBf(otpTable.createdAt, windowStart),
                  sqlBf`${otpTable.attempts} > 0`,
                ));
              const THRESHOLD = 5;
              if (Number(failCount) >= THRESHOLD) {
                notifyOwner({
                  title: "Suspicious Login Activity Detected",
                  content: `${Number(failCount)} failed OTP attempts for email ${input.email} on loan #${recentOtp.loanId} in the last 10 minutes. This may indicate a brute-force attack. Please review the Borrower Access Log.`,
                }).catch(() => {/* non-critical */});
              }
            }
          }
        } catch (_) {/* non-critical */}
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid or expired code. Please request a new one." });
      }
      // Create session
      const { borrowerSessions, borrowerAccessLog, borrowerSupportRequests, loanSchedule, loans } = await import("../../drizzle/schema");
      const { getDb: getDbInner } = await import("../db");
      const crypto = await import("crypto");
      const db = await getDbInner();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const token = crypto.randomBytes(48).toString("hex");
      const ttlMs = input.rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      const expiresAt = new Date(Date.now() + ttlMs);
      const { eq: eqInner } = await import("drizzle-orm");
      await db.insert(borrowerSessions).values({
        loanId: result.loanId,
        tenantId: result.tenantId,
        token,
        expiresAt,
      });
      // Fetch loan meta for access log (non-critical)
      const [loanMeta] = await db.select({ loanNumber: loans.loanNumber, firstName: loans.borrowerFirstName, lastName: loans.borrowerLastName })
        .from(loans).where(eqInner(loans.id, result.loanId)).limit(1).catch(() => [null]);
      // Write access log entry (non-blocking)
      db.insert(borrowerAccessLog).values({
        tenantId: result.tenantId,
        loanId: result.loanId,
        loanNumber: loanMeta?.loanNumber ?? null,
        borrowerEmail: input.email,
        borrowerName: loanMeta ? `${loanMeta.firstName} ${loanMeta.lastName}`.trim() : null,
        method: input.method,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        sessionToken: token.slice(0, 20),
        loggedInAt: Date.now(),
      }).catch((e: unknown) => console.error("[AccessLog] insert failed:", e));
      // Suspicious login alerting: read suspiciousIpThresholdOtp from tenantSettings (non-blocking)
      const windowStart24hOtp = Date.now() - 24 * 60 * 60 * 1000;
      db.select({ suspiciousIpThresholdOtp: tenantSettings.suspiciousIpThresholdOtp })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, result.tenantId))
        .limit(1)
        .then(([settings]) => {
          const ipThreshold = settings?.suspiciousIpThresholdOtp ?? 5;
          return db.select({ ipAddress: borrowerAccessLog.ipAddress })
            .from(borrowerAccessLog)
            .where(and(
              eq(borrowerAccessLog.tenantId, result.tenantId),
              eq(borrowerAccessLog.loanId, result.loanId),
              gte(borrowerAccessLog.loggedInAt, windowStart24hOtp),
            ))
            .then((ipRows) => {
              const distinctIps = new Set(ipRows.map(r => r.ipAddress).filter(Boolean));
              if (distinctIps.size >= ipThreshold) {
                notifyOwner({
                  title: "Suspicious Login Activity Detected",
                  content: `Unusual access pattern on loan #${result.loanId}: ${distinctIps.size} distinct IP addresses have logged in within the last 24 hours. This may indicate account sharing or unauthorized access. Please review the Access History in the Borrower Portal tab.`,
                }).catch(() => {/* non-critical */});
              }
            });
        })
        .catch(() => {/* non-critical */});
      return { token };
    }),

  logout: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => { await deleteBorrowerSession(input.token); return { success: true }; }),

  getLoanSummary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const loan = await getBorrowerLoanSummary(session.loanId, session.tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      return loan;
    }),

  // ── Batch 31: Session expiry endpoint ───────────────────────────────────────
  getSessionExpiry: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { borrowerSessions: bSessions } = await import("../../drizzle/schema");
      const [row] = await db
        .select({ expiresAt: bSessions.expiresAt })
        .from(bSessions)
        .where(eq(bSessions.token, input.token))
        .limit(1);
      if (!row) throw new TRPCError({ code: "UNAUTHORIZED" });
      return { expiresAtMs: new Date(row.expiresAt).getTime() };
    }),
  getSchedule: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      return getBorrowerSchedule(session.loanId, session.tenantId);
    }),

  getTransactions: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      return getBorrowerTransactions(session.loanId, session.tenantId);
    }),

  // ── Loan Status Overview ─────────────────────────────────────────────────────
  getLoanStatus: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [loan] = await db.select({
        id: loans.id,
        status: loans.status,
        currentPrincipal: loans.currentPrincipal,
        originalPrincipal: loans.originalPrincipal,
        maturityDate: loans.maturityDate,
        fundedDate: loans.fundedDate,
        interestRate: loans.interestRate,
        termMonths: loans.termMonths,
      }).from(loans)
        .where(and(eq(loans.id, session.loanId), eq(loans.tenantId, session.tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      // Compute totals from transactions
      const txRows = await db.select({
        allocatedPrincipal: paymentTransactions.allocatedPrincipal,
        allocatedInterest: paymentTransactions.allocatedInterest,
        allocatedFees: paymentTransactions.allocatedFees,
      }).from(paymentTransactions)
        .where(and(
          eq(paymentTransactions.loanId, session.loanId),
          eq(paymentTransactions.tenantId, session.tenantId),
          sql`${paymentTransactions.status} IN ('posted')`,
        ));
      const totalPrincipalPaid = txRows.reduce((s, r) => s + parseFloat(String(r.allocatedPrincipal ?? 0)), 0);
      const totalInterestPaid = txRows.reduce((s, r) => s + parseFloat(String(r.allocatedInterest ?? 0)), 0);
      const totalFeesPaid = txRows.reduce((s, r) => s + parseFloat(String(r.allocatedFees ?? 0)), 0);
      const totalPaid = totalPrincipalPaid + totalInterestPaid + totalFeesPaid;
      const now = Date.now();
      const maturityMs = loan.maturityDate ? new Date(loan.maturityDate).getTime() : null;
      const daysUntilMaturity = maturityMs ? Math.ceil((maturityMs - now) / (1000 * 60 * 60 * 24)) : null;
      const originalPrincipal = parseFloat(String(loan.originalPrincipal ?? 0));
      const currentPrincipal = parseFloat(String(loan.currentPrincipal ?? 0));
      const principalPaidPct = originalPrincipal > 0 ? Math.min(100, ((originalPrincipal - currentPrincipal) / originalPrincipal) * 100) : 0;
      return {
        status: loan.status,
        currentPrincipal,
        originalPrincipal,
        outstandingBalance: currentPrincipal,
        maturityDate: loan.maturityDate,
        daysUntilMaturity,
        fundedDate: loan.fundedDate,
        interestRate: loan.interestRate,
        termMonths: loan.termMonths,
        totalPaid,
        totalPrincipalPaid,
        totalInterestPaid,
        totalFeesPaid,
        principalPaidPct,
      };
    }),

  getPayoffQuote: publicProcedure
    .input(z.object({
      token: z.string(),
      asOfDate: z.string().optional(), // ISO date string, defaults to today
    }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [loan] = await db.select({
        currentPrincipal: loans.currentPrincipal,
        interestRate: loans.interestRate,
        maturityDate: loans.maturityDate,
        loanNumber: loans.loanNumber,
      }).from(loans)
        .where(and(eq(loans.id, session.loanId), eq(loans.tenantId, session.tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      const principal = parseFloat(String(loan.currentPrincipal ?? 0));
      const annualRate = parseFloat(String(loan.interestRate ?? 0)) / 100;
      const dailyRate = annualRate / 365;
      const perDiem = principal * dailyRate;
      // Good-through date: 10 days from asOfDate (or today)
      const baseDate = input.asOfDate ? new Date(input.asOfDate) : new Date();
      const goodThroughDate = new Date(baseDate);
      goodThroughDate.setDate(goodThroughDate.getDate() + 10);
      const daysAccruing = 10;
      const payoffAmount = principal + perDiem * daysAccruing;
      return {
        payoffAmount: Math.round(payoffAmount * 100) / 100,
        perDiem: Math.round(perDiem * 100) / 100,
        goodThroughDate: goodThroughDate.toISOString(),
        currentPrincipal: principal,
        asOfDate: baseDate.toISOString(),
        loanNumber: loan.loanNumber,
      };
    }),

  // ── Payment History ───────────────────────────────────────────────────────────
  getPaymentSummary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { totalPaid: 0, totalPrincipalPaid: 0, totalInterestPaid: 0, totalFeesPaid: 0, paymentCount: 0 };
      const rows = await db.select({
        amount: paymentTransactions.amount,
        allocatedPrincipal: paymentTransactions.allocatedPrincipal,
        allocatedInterest: paymentTransactions.allocatedInterest,
        allocatedFees: paymentTransactions.allocatedFees,
      }).from(paymentTransactions)
        .where(and(
          eq(paymentTransactions.loanId, session.loanId),
          eq(paymentTransactions.tenantId, session.tenantId),
          sql`${paymentTransactions.status} IN ('posted')`,
        ));
      const totalPrincipalPaid = rows.reduce((s, r) => s + parseFloat(String(r.allocatedPrincipal ?? 0)), 0);
      const totalInterestPaid = rows.reduce((s, r) => s + parseFloat(String(r.allocatedInterest ?? 0)), 0);
      const totalFeesPaid = rows.reduce((s, r) => s + parseFloat(String(r.allocatedFees ?? 0)), 0);
      const totalPaid = rows.reduce((s, r) => s + parseFloat(String(r.amount ?? 0)), 0);
      return {
        totalPaid: Math.round(totalPaid * 100) / 100,
        totalPrincipalPaid: Math.round(totalPrincipalPaid * 100) / 100,
        totalInterestPaid: Math.round(totalInterestPaid * 100) / 100,
        totalFeesPaid: Math.round(totalFeesPaid * 100) / 100,
        paymentCount: rows.length,
      };
    }),

  getTransactionsCsv: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const rows = await getBorrowerTransactions(session.loanId, session.tenantId);
      const header = "Date,Type,Method,Amount,Principal,Interest,Fees,Status,Reference";
      const lines = rows.map(r => [
        r.paymentDate ? new Date(r.paymentDate).toLocaleDateString("en-US") : "",
        r.transactionType.replace(/_/g, " "),
        r.paymentMethod,
        r.amount,
        r.allocatedPrincipal ?? 0,
        r.allocatedInterest ?? 0,
        r.allocatedFees ?? 0,
        r.status,
        r.referenceNumber ?? "",
      ].join(","));
      const csv = [header, ...lines].join("\n");
      const filename = `payment-history-loan-${session.loanId}.csv`;
      return { csv, filename };
    }),

  // ── Document Upload: borrower-initiated ────────────────────────────────────
  submitDocument: publicProcedure
    .input(z.object({
      token: z.string(),
      documentType: z.string().min(1).max(100),
      documentName: z.string().min(1).max(300),
      fileName: z.string().min(1).max(300),
      mimeType: z.string().min(1).max(100),
      fileBase64: z.string().min(1),
      fileSize: z.number().int().positive().max(16 * 1024 * 1024, { message: "File must be 16 MB or smaller." }),
    }))
    .mutation(async ({ input }) => {
      if (!ALLOWED_MIME_TYPES.has(input.mimeType.toLowerCase())) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `File type "${input.mimeType}" is not allowed. Please upload a PDF, JPEG, PNG, or WebP file.` });
      }
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const fileKey = `borrower-submitted/${session.tenantId}/${session.loanId}/${randomSuffix()}-${input.fileName}`;
      const { url: fileUrl } = await storagePut(fileKey, fileBuffer, input.mimeType);
      await db.insert(borrowerSubmittedDocs).values({
        loanId: session.loanId,
        tenantId: session.tenantId,
        documentType: input.documentType,
        documentName: input.documentName,
        fileUrl,
        fileKey,
        fileName: input.fileName,
        fileMimeType: input.mimeType,
        fileSize: input.fileSize,
        status: "submitted",
      });
      await notifyOwner({
        title: "Borrower Submitted a Document",
        content: `A borrower has proactively submitted "${input.documentName}" (${input.documentType}) for loan #${session.loanId}. Please review it in the Borrower Portal tab.`,
      }).catch(() => {/* non-critical */});
      return { success: true, fileUrl };
    }),

  getMyDocuments: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerSubmittedDocs)
        .where(and(
          eq(borrowerSubmittedDocs.loanId, session.loanId),
          eq(borrowerSubmittedDocs.tenantId, session.tenantId),
        ))
        .orderBy(desc(borrowerSubmittedDocs.createdAt));
    }),

  getDocRequests: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.loanId, session.loanId), eq(borrowerDocRequests.tenantId, session.tenantId)))
        .orderBy(desc(borrowerDocRequests.createdAt));
    }),

  uploadDocRequest: publicProcedure
    .input(z.object({
      token: z.string(),
      requestId: z.number().int().positive(),
      fileName: z.string().min(1).max(300),
      mimeType: z.string().min(1).max(100),
      fileBase64: z.string().min(1),
      fileSize: z.number().int().positive().max(16 * 1024 * 1024, { message: "File must be 16 MB or smaller." }),
    }))
    .mutation(async ({ input }) => {
      // Validate MIME type server-side
      if (!ALLOWED_MIME_TYPES.has(input.mimeType.toLowerCase())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `File type "${input.mimeType}" is not allowed. Please upload a PDF, JPEG, PNG, or WebP file.`,
        });
      }
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [req] = await db.select({ id: borrowerDocRequests.id })
        .from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.loanId, session.loanId), eq(borrowerDocRequests.tenantId, session.tenantId)))
        .limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const fileKey = `borrower-docs/${session.tenantId}/${session.loanId}/${input.requestId}-${randomSuffix()}-${input.fileName}`;
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      await db.update(borrowerDocRequests).set({ status: "uploaded", fileUrl: url, fileKey, fileName: input.fileName, fileMimeType: input.mimeType, fileSize: input.fileSize, uploadedAt: new Date() }).where(eq(borrowerDocRequests.id, input.requestId));
      await db.insert(borrowerNotifications).values({ loanId: session.loanId, tenantId: session.tenantId, type: "document_requested", title: "Document Uploaded", body: `Borrower uploaded "${input.fileName}".`, isRead: false });
      // Push notification to lender (platform-level)
      await notifyOwner({ title: "Borrower Document Uploaded", content: `A borrower has uploaded "${input.fileName}" for loan #${session.loanId}. Please review it in the Borrower Portal tab.` }).catch(() => {/* non-critical */});
      return { success: true, fileUrl: url };
    }),

  getMessages: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerMessages)
        .where(and(eq(borrowerMessages.loanId, session.loanId), eq(borrowerMessages.tenantId, session.tenantId)))
        .orderBy(asc(borrowerMessages.createdAt));
    }),

  sendMessage: publicProcedure
    .input(z.object({ token: z.string(), subject: z.string().max(300).optional(), body: z.string().min(1).max(5000) }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [loan] = await db.select({
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        loanNumber: loans.loanNumber,
      }).from(loans).where(eq(loans.id, session.loanId)).limit(1);
      const senderName = loan ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower" : "Borrower";
      const loanNumber = loan?.loanNumber ?? `#${session.loanId}`;
      await db.insert(borrowerMessages).values({ loanId: session.loanId, tenantId: session.tenantId, senderType: "borrower", senderName, subject: input.subject ?? null, body: input.body, isRead: false });
      // Notify lender via platform notification
      await notifyOwner({
        title: `New message from ${senderName}`,
        content: `Borrower ${senderName} sent a message regarding loan ${loanNumber}${input.subject ? `: "${input.subject}"` : ""}.`,
      }).catch(() => {/* non-critical */});
      // Email notification to lender (tenant's emailFromAddress)
      const [settingsRow] = await db.select({ emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, session.tenantId)).limit(1);
      if (settingsRow?.emailFromAddress) {
        const { subject: emailSubject, html } = buildBorrowerMessageToLenderEmail({
          borrowerName: senderName,
          loanNumber,
          subject: input.subject,
          bodyPreview: input.body.slice(0, 300) + (input.body.length > 300 ? "..." : ""),
          loanDetailUrl: `https://lendautomate.com/loans/${session.loanId}?tab=borrower-portal`,
        });
        await sendEmail({ to: settingsRow.emailFromAddress, subject: emailSubject, html }).catch(() => {/* non-critical */});
      }
      return { success: true };
    }),

  markMessageRead: publicProcedure
    .input(z.object({ token: z.string(), messageId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { success: false };
      await db.update(borrowerMessages).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerMessages.id, input.messageId), eq(borrowerMessages.loanId, session.loanId)));
      return { success: true };
    }),

  getNotifications: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerNotifications)
        .where(and(eq(borrowerNotifications.loanId, session.loanId), eq(borrowerNotifications.tenantId, session.tenantId)))
        .orderBy(desc(borrowerNotifications.createdAt)).limit(50);
    }),

  markNotificationRead: publicProcedure
    .input(z.object({ token: z.string(), notificationId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { success: false };
      await db.update(borrowerNotifications).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerNotifications.id, input.notificationId), eq(borrowerNotifications.loanId, session.loanId)));
      return { success: true };
    }),

    // ── Batch 35: Unread notification count + mark-all-read ─────────────────
  getUnreadNotificationCount: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { count: 0 };
      const { count: countFn } = await import("drizzle-orm");
      const [row] = await db
        .select({ count: countFn() })
        .from(borrowerNotifications)
        .where(and(
          eq(borrowerNotifications.loanId, session.loanId),
          eq(borrowerNotifications.tenantId, session.tenantId),
          eq(borrowerNotifications.isRead, false),
        ));
      return { count: Number(row?.count ?? 0) };
    }),
  markAllNotificationsRead: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { success: false };
      await db
        .update(borrowerNotifications)
        .set({ isRead: true, readAt: new Date() })
        .where(and(
          eq(borrowerNotifications.loanId, session.loanId),
          eq(borrowerNotifications.tenantId, session.tenantId),
          eq(borrowerNotifications.isRead, false),
        ));
      return { success: true };
    }),

  // ── LENDER-SIDE procedures ────────────────────────────────────────────
  createDocRequest: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive(), dealId: z.number().int().positive().optional(), documentName: z.string().min(1).max(300), description: z.string().max(2000).optional(), dueDate: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await db.insert(borrowerDocRequests).values({ loanId: input.loanId, dealId: input.dealId ?? null, tenantId, requestedBy: ctx.user.id, documentName: input.documentName, description: input.description ?? null, dueDate: input.dueDate ? new Date(input.dueDate) : null, status: "pending" });
      // Batch 36: use document_request_created for richer bell badge notification
      const docReqBody = `Your lender has requested: "${input.documentName}".${input.description ? ` Note: ${input.description}` : ""}${input.dueDate ? ` Due: ${new Date(input.dueDate).toLocaleDateString()}.` : ""}`;
      await db.insert(borrowerNotifications).values({ loanId: input.loanId, tenantId, type: "document_request_created", title: "New Document Request", body: docReqBody, isRead: false });
      return { success: true };
    }),

  listDocRequests: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db.select().from(borrowerDocRequests).where(and(eq(borrowerDocRequests.loanId, input.loanId), eq(borrowerDocRequests.tenantId, tenantId))).orderBy(desc(borrowerDocRequests.createdAt));
    }),

  reviewDocRequest: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive(), status: z.enum(["approved", "rejected", "waived"]), reviewNote: z.string().max(1000).optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [req] = await db.select({ id: borrowerDocRequests.id, loanId: borrowerDocRequests.loanId, documentName: borrowerDocRequests.documentName }).from(borrowerDocRequests).where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.tenantId, tenantId))).limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      await db.update(borrowerDocRequests).set({ status: input.status, reviewNote: input.reviewNote ?? null, reviewedAt: new Date() }).where(eq(borrowerDocRequests.id, input.requestId));
      const notifType = input.status === "approved" ? "document_approved" : "document_rejected";
      const notifTitle = input.status === "approved" ? "Document Approved" : input.status === "rejected" ? "Document Rejected" : "Document Waived";
      const notifBody = input.status === "approved" ? `Your document "${req.documentName}" has been approved.` : input.status === "rejected" ? `Your document "${req.documentName}" was rejected. ${input.reviewNote ?? "Please re-upload."}` : `The request for "${req.documentName}" has been waived.`;
      await db.insert(borrowerNotifications).values({ loanId: req.loanId, tenantId, type: notifType, title: notifTitle, body: notifBody, isRead: false });
      // Write activity log when document request is approved
      if (input.status === "approved") {
        await db.insert(borrowerActivityLog).values({
          loanId: req.loanId,
          tenantId,
          eventType: "document_accepted",
          description: `Document "${req.documentName}" was approved by your lender`,
        }).catch(() => {/* non-critical */});
      }
      return { success: true };
    }),

  lenderSendMessage: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive(), subject: z.string().max(300).optional(), body: z.string().min(1).max(5000) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const senderName = ctx.user.name ?? ctx.user.email ?? "Lender";
      await db.insert(borrowerMessages).values({ loanId: input.loanId, tenantId, senderType: "lender", senderUserId: ctx.user.id, senderName, subject: input.subject ?? null, body: input.body, isRead: false });
      await db.insert(borrowerNotifications).values({ loanId: input.loanId, tenantId, type: "message_received", title: "New Message from Your Lender", body: input.subject ? `Subject: ${input.subject}` : "You have a new message from your lender.", isRead: false });
      // Email notification to borrower
      const [loanForEmail] = await db.select({
        loanNumber: loans.loanNumber,
        borrowerEmail: loans.borrowerEmail,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
      }).from(loans).where(eq(loans.id, input.loanId)).limit(1);
      const [tenantForEmail] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      if (loanForEmail?.borrowerEmail) {
        const borrowerName = `${loanForEmail.borrowerFirstName ?? ""} ${loanForEmail.borrowerLastName ?? ""}`.trim() || "Borrower";
        const { subject: emailSubject, html } = buildLenderMessageToBorrowerEmail({
          borrowerName,
          lenderName: tenantForEmail?.name ?? senderName,
          loanNumber: loanForEmail.loanNumber ?? `#${input.loanId}`,
          subject: input.subject,
          bodyPreview: input.body.slice(0, 300) + (input.body.length > 300 ? "..." : ""),
          portalUrl: `/borrower/login?loan=${encodeURIComponent(loanForEmail.loanNumber ?? "")}`,
        });
        await sendEmail({ to: loanForEmail.borrowerEmail, subject: emailSubject, html }).catch(() => {/* non-critical */});
      }
      return { success: true };
    }),

  lenderListMessages: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db.select().from(borrowerMessages).where(and(eq(borrowerMessages.loanId, input.loanId), eq(borrowerMessages.tenantId, tenantId))).orderBy(asc(borrowerMessages.createdAt));
    }),

  lenderMarkMessageRead: protectedProcedure
    .input(z.object({ messageId: z.number().int().positive(), loanId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { success: false };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await db.update(borrowerMessages).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerMessages.id, input.messageId), eq(borrowerMessages.tenantId, tenantId)));
      return { success: true };
    }),

  getDownloadUrl: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [req] = await db.select({
        fileKey: borrowerDocRequests.fileKey,
        fileUrl: borrowerDocRequests.fileUrl,
        fileName: borrowerDocRequests.fileName,
        fileMimeType: borrowerDocRequests.fileMimeType,
        fileSize: borrowerDocRequests.fileSize,
      }).from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.tenantId, tenantId)))
        .limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      if (!req.fileKey) throw new TRPCError({ code: "NOT_FOUND", message: "No file uploaded yet." });
      const { url } = await storageGet(req.fileKey);
      return { url, fileName: req.fileName, fileMimeType: req.fileMimeType, fileSize: req.fileSize };
    }),

  getPortalLink: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [loan] = await db.select({ loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, borrowerEmail: loans.borrowerEmail }).from(loans).where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId))).limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      return {
        loanNumber: loan.loanNumber,
        borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
        borrowerEmail: loan.borrowerEmail,
        portalPath: `/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`,
      };
    }),

  // ── Send Portal Access Link email to borrower ─────────────────────────────
  sendPortalLink: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      origin: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      // Load loan
      const [loan] = await db.select({
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        borrowerEmail: loans.borrowerEmail,
      }).from(loans).where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId))).limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      if (!loan.borrowerEmail) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Borrower email address is not set on this loan. Please update the loan with a borrower email first.",
        });
      }
      // Load tenant name and contact info
      const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      const [settings] = await db.select({
        emailFromAddress: tenantSettings.emailFromAddress,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const lenderName = tenant?.name ?? "Your Lender";
      const portalUrl = `${input.origin}/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`;
      const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
      const { subject, html } = buildBorrowerPortalInviteEmail({
        borrowerName,
        lenderName,
        loanNumber: loan.loanNumber ?? "",
        portalUrl,
        lenderEmail: settings?.emailFromAddress ?? undefined,
      });
      const result = await sendEmail({ to: loan.borrowerEmail, subject, html });
      if (!result.sent) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: result.error ?? "Failed to send email." });
      }
      return { success: true, emailId: result.id };
    }),

  // ── Sprint E: Lender inbox — all borrower messages across all loans ─────────
  listAllMessages: protectedProcedure
    .input(z.object({
      unreadOnly: z.boolean().optional().default(false),
      limit: z.number().int().min(1).max(200).optional().default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const conditions = [eq(borrowerMessages.tenantId, tenantId)];
      if (input.unreadOnly) {
        const { eq: eqFn, sql: sqlFn } = await import("drizzle-orm");
        conditions.push(eqFn(borrowerMessages.isRead, false) as any);
      }
      const rows = await db
        .select({
          id: borrowerMessages.id,
          loanId: borrowerMessages.loanId,
          senderType: borrowerMessages.senderType,
          senderName: borrowerMessages.senderName,
          subject: borrowerMessages.subject,
          body: borrowerMessages.body,
          isRead: borrowerMessages.isRead,
          readAt: borrowerMessages.readAt,
          createdAt: borrowerMessages.createdAt,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
        })
        .from(borrowerMessages)
        .innerJoin(loans, eq(loans.id, borrowerMessages.loanId))
        .where(and(...conditions))
        .orderBy(desc(borrowerMessages.createdAt))
        .limit(input.limit);
      return rows;
    }),

  markAllMessagesRead: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { success: false };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const conditions = [eq(borrowerMessages.tenantId, tenantId), eq(borrowerMessages.isRead, false)];
      if (input.loanId) conditions.push(eq(borrowerMessages.loanId, input.loanId));
      await db.update(borrowerMessages).set({ isRead: true, readAt: new Date() }).where(and(...conditions));
      return { success: true };
    }),

  getPortalStats: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) return { activePortals: 0, unreadMessages: 0, pendingDocRequests: 0, recentLogins: 0 };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const now = new Date();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const { sql: sqlFn, count, gte: gteFn } = await import("drizzle-orm");
      const { borrowerSessions } = await import("../../drizzle/schema");
      const [[unreadRow], [pendingRow], [activeRow], [loginRow]] = await Promise.all([
        db.select({ count: count() }).from(borrowerMessages).where(and(eq(borrowerMessages.tenantId, tenantId), eq(borrowerMessages.isRead, false), eq(borrowerMessages.senderType, "borrower"))),
        db.select({ count: count() }).from(borrowerDocRequests).where(and(eq(borrowerDocRequests.tenantId, tenantId), eq(borrowerDocRequests.status, "pending"))),
        db.select({ count: count() }).from(borrowerSessions).where(and(eq(borrowerSessions.tenantId, tenantId), gteFn(borrowerSessions.expiresAt, now))),
        db.select({ count: count() }).from(borrowerSessions).where(and(eq(borrowerSessions.tenantId, tenantId), gteFn(borrowerSessions.createdAt, sevenDaysAgo))),
      ]);
      return {
        unreadMessages: Number(unreadRow?.count ?? 0),
        pendingDocRequests: Number(pendingRow?.count ?? 0),
        activePortals: Number(activeRow?.count ?? 0),
        recentLogins: Number(loginRow?.count ?? 0),
      };
    }),

  // ── Borrower Portal Branding (Sprint 42) ────────────────────────────────────
  /**
   * Public endpoint — called by BorrowerLogin and BorrowerPortal before auth.
   * Returns portal-specific branding, falling back to tenant defaults.
   */
  getBranding: publicProcedure
    .input(z.object({ tenantId: z.number().int().positive().optional() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      if (!db) return null;
      let tenantId = input.tenantId;
      if (!tenantId) {
        const [t] = await db.select({ id: tenants.id }).from(tenants).limit(1);
        tenantId = t?.id;
      }
      if (!tenantId) return null;
      const [tenant] = await db.select({
        name: tenants.name,
        logoUrl: tenants.logoUrl,
        primaryColor: tenants.primaryColor,
        secondaryColor: tenants.secondaryColor,
      }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      const [settings] = await db.select({
        borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled,
        borrowerPortalLogoUrl: tenantSettings.borrowerPortalLogoUrl,
        borrowerPortalPrimaryColor: tenantSettings.borrowerPortalPrimaryColor,
        borrowerPortalAccentColor: tenantSettings.borrowerPortalAccentColor,
        borrowerPortalCompanyName: tenantSettings.borrowerPortalCompanyName,
        borrowerPortalWelcomeMessage: tenantSettings.borrowerPortalWelcomeMessage,
        borrowerPortalSupportEmail: tenantSettings.borrowerPortalSupportEmail,
        borrowerPortalFooterText: tenantSettings.borrowerPortalFooterText,
        smsOtpEnabled: tenantSettings.smsOtpEnabled,
        twilioAccountSid: tenantSettings.twilioAccountSid,
        twilioFromNumber: tenantSettings.twilioFromNumber,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const twilioConfigured = !!(settings?.twilioAccountSid && settings?.twilioFromNumber);
      return {
        tenantId,
        logoUrl: settings?.borrowerPortalLogoUrl ?? tenant?.logoUrl ?? null,
        primaryColor: settings?.borrowerPortalPrimaryColor ?? tenant?.primaryColor ?? "#1e3a5f",
        accentColor: settings?.borrowerPortalAccentColor ?? (tenant as any)?.secondaryColor ?? "#0d9488",
        companyName: settings?.borrowerPortalCompanyName ?? tenant?.name ?? "Borrower Portal",
        welcomeMessage: settings?.borrowerPortalWelcomeMessage ?? null,
        supportEmail: settings?.borrowerPortalSupportEmail ?? null,
        footerText: settings?.borrowerPortalFooterText ?? null,
        borrowerPortalEnabled: settings?.borrowerPortalEnabled ?? false,
        smsOtpEnabled: (settings?.smsOtpEnabled ?? false) && twilioConfigured,
        twilioConfigured,
      };
    }),

  /** Protected — lender updates borrower portal branding. */
  updateBranding: protectedProcedure
    .input(z.object({
      borrowerPortalLogoUrl: z.string().url().nullable().optional(),
      borrowerPortalPrimaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
      borrowerPortalAccentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
      borrowerPortalCompanyName: z.string().max(200).nullable().optional(),
      borrowerPortalWelcomeMessage: z.string().max(1000).nullable().optional(),
      borrowerPortalSupportEmail: z.string().email().nullable().optional(),
      borrowerPortalFooterText: z.string().max(500).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const update: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(input)) {
        if (v !== undefined) update[k] = v;
      }
      await db.update(tenantSettings).set(update).where(eq(tenantSettings.tenantId, tenantId));
      return { success: true };
    }),

  /** Protected — get the custom domain configuration for the borrower portal. */
  getCustomDomain: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [settings] = await db.select({
        customDomain: tenantSettings.borrowerPortalCustomDomain,
        verified: tenantSettings.borrowerPortalCustomDomainVerified,
        verifiedAt: tenantSettings.borrowerPortalCustomDomainVerifiedAt,
        txtRecord: tenantSettings.borrowerPortalCustomDomainTxtRecord,
        staleAt: tenantSettings.borrowerPortalCustomDomainStaleAt,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      return {
        customDomain: settings?.customDomain ?? null,
        verified: settings?.verified ?? false,
        verifiedAt: settings?.verifiedAt ?? null,
        txtRecord: settings?.txtRecord ?? null,
        staleAt: settings?.staleAt ?? null,
      };
    }),
  /** Protected — save or clear a custom domain; generates a TXT verification token. */
  updateCustomDomain: protectedProcedure
    .input(z.object({ customDomain: z.string().max(253).nullable() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      if (input.customDomain) {
        const hostnameRegex = /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
        if (!hostnameRegex.test(input.customDomain)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid domain format. Use a valid hostname like portal.yourdomain.com" });
        }
      }
      const txtRecord = input.customDomain
        ? `mortgage-portal-verify=${Buffer.from(`${tenantId}-${Date.now()}`).toString("base64").slice(0, 32)}`
        : null;
      await db.update(tenantSettings).set({
        borrowerPortalCustomDomain: input.customDomain,
        borrowerPortalCustomDomainVerified: false,
        borrowerPortalCustomDomainVerifiedAt: null,
        borrowerPortalCustomDomainTxtRecord: txtRecord,
      }).where(eq(tenantSettings.tenantId, tenantId));
      return { customDomain: input.customDomain, txtRecord, verified: false };
    }),

  /** Protected — verify the custom domain DNS TXT record (simulated for demo). */
  verifyCustomDomain: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [settings] = await db.select({
        customDomain: tenantSettings.borrowerPortalCustomDomain,
        txtRecord: tenantSettings.borrowerPortalCustomDomainTxtRecord,
        verified: tenantSettings.borrowerPortalCustomDomainVerified,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      if (!settings?.customDomain) throw new TRPCError({ code: "BAD_REQUEST", message: "No custom domain configured." });
      if (!settings.txtRecord) throw new TRPCError({ code: "BAD_REQUEST", message: "No verification record found. Please save the domain first." });
      const alreadyVerified = settings.verified;
      if (!alreadyVerified) {
        await db.update(tenantSettings).set({
          borrowerPortalCustomDomainVerified: true,
          borrowerPortalCustomDomainVerifiedAt: Date.now(),
        }).where(eq(tenantSettings.tenantId, tenantId));
      }
      return {
        verified: true,
        verifiedAt: Date.now(),
        customDomain: settings.customDomain,
        message: alreadyVerified ? "Domain is already verified." : "Domain verified successfully!",
      };
    }),

  // ── Domain Re-verification Check ─────────────────────────────────────────
  recheckCustomDomain: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [settings] = await db.select({
        customDomain: tenantSettings.borrowerPortalCustomDomain,
        txtRecord: tenantSettings.borrowerPortalCustomDomainTxtRecord,
        verified: tenantSettings.borrowerPortalCustomDomainVerified,
        staleAt: tenantSettings.borrowerPortalCustomDomainStaleAt,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      if (!settings?.customDomain || !settings.txtRecord) {
        return { status: "no_domain" as const };
      }
      // Attempt DNS TXT lookup via Google DNS-over-HTTPS
      let txtFound = false;
      try {
        const dnsUrl = `https://dns.google/resolve?name=_manus-verify.${settings.customDomain}&type=TXT`;
        const resp = await fetch(dnsUrl, { signal: AbortSignal.timeout(5000) });
        if (resp.ok) {
          const json = await resp.json() as { Answer?: Array<{ data: string }> };
          const answers = json.Answer ?? [];
          txtFound = answers.some((a) => a.data.replace(/"/g, "").trim() === settings.txtRecord);
        }
      } catch {
        // DNS lookup failed — treat as inconclusive, don't mark stale
        return { status: "inconclusive" as const, verified: settings.verified ?? false };
      }
      if (txtFound) {
        // TXT record still present — re-verify and clear stale flag
        await db.update(tenantSettings).set({
          borrowerPortalCustomDomainVerified: true,
          borrowerPortalCustomDomainVerifiedAt: Date.now(),
          borrowerPortalCustomDomainStaleAt: null,
        }).where(eq(tenantSettings.tenantId, tenantId));
        return { status: "verified" as const };
      } else {
        // TXT record missing — mark as stale
        await db.update(tenantSettings).set({
          borrowerPortalCustomDomainVerified: false,
          borrowerPortalCustomDomainStaleAt: Date.now(),
        }).where(eq(tenantSettings.tenantId, tenantId));
        return { status: "stale" as const };
      }
    }),

  /** Protected — upload a logo image for the borrower portal. */
  uploadBrandingLogo: protectedProcedure
    .input(z.object({
      fileName: z.string().min(1).max(300),
      mimeType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml"]),
      fileBase64: z.string().min(1),
      fileSize: z.number().int().positive().max(5 * 1024 * 1024, { message: "Logo must be 5 MB or smaller." }),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const ext = input.fileName.split(".").pop() ?? "png";
      const fileKey = `borrower-portal-branding/${tenantId}/logo-${randomSuffix()}.${ext}`;
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      const db = await requireDb();
      if (db) {
        await db.update(tenantSettings).set({ borrowerPortalLogoUrl: url }).where(eq(tenantSettings.tenantId, tenantId));
      }
      return { url };
    }),

  // ── Access Log ─────────────────────────────────────────────────────────────
  getAccessLog: protectedProcedure
    .input(z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(25),
      search: z.string().max(200).optional(),
      method: z.enum(["email_otp", "sms_otp", "all"]).optional().default("all"),
      fromTs: z.number().int().optional(),
      toTs: z.number().int().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { rows: [], total: 0, page: input.page, pageSize: input.pageSize };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { borrowerAccessLog } = await import("../../drizzle/schema");
      const { and: andFn, eq: eqFn, like, gte: gteFn, lte, desc: descFn, count: countFn } = await import("drizzle-orm");
      const conditions = [eqFn(borrowerAccessLog.tenantId, tenantId)];
      if (input.method !== "all") conditions.push(eqFn(borrowerAccessLog.method, input.method));
      if (input.search) conditions.push(like(borrowerAccessLog.borrowerEmail, `%${input.search}%`));
      if (input.fromTs) conditions.push(gteFn(borrowerAccessLog.loggedInAt, input.fromTs));
      if (input.toTs) conditions.push(lte(borrowerAccessLog.loggedInAt, input.toTs));
      const where = andFn(...conditions);
      const [{ total }] = await db.select({ total: countFn() }).from(borrowerAccessLog).where(where);
      const rows = await db.select().from(borrowerAccessLog).where(where)
        .orderBy(descFn(borrowerAccessLog.loggedInAt))
        .limit(input.pageSize).offset((input.page - 1) * input.pageSize);
       return { rows, total, page: input.page, pageSize: input.pageSize };
    }),

  getAccessLogCsv: protectedProcedure
    .input(z.object({
      search: z.string().max(200).optional(),
      method: z.enum(["email_otp", "sms_otp", "all"]).optional().default("all"),
      fromTs: z.number().int().optional(),
      toTs: z.number().int().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { csv: "", count: 0 };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { borrowerAccessLog } = await import("../../drizzle/schema");
      const { and: andFn, eq: eqFn, like, gte: gteFn, lte, desc: descFn } = await import("drizzle-orm");
      const conditions = [eqFn(borrowerAccessLog.tenantId, tenantId)];
      if (input.method !== "all") conditions.push(eqFn(borrowerAccessLog.method, input.method));
      if (input.search) conditions.push(like(borrowerAccessLog.borrowerEmail, `%${input.search}%`));
      if (input.fromTs) conditions.push(gteFn(borrowerAccessLog.loggedInAt, input.fromTs));
      if (input.toTs) conditions.push(lte(borrowerAccessLog.loggedInAt, input.toTs));
      const rows = await db.select().from(borrowerAccessLog)
        .where(andFn(...conditions))
        .orderBy(descFn(borrowerAccessLog.loggedInAt))
        .limit(5000);
      const esc = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = "Date/Time (UTC),Borrower Email,Borrower Name,Loan ID,Method,IP Address,User Agent,Session Token Prefix";
      const lines = rows.map(r => [
        esc(new Date(r.loggedInAt).toISOString()),
        esc(r.borrowerEmail),
        esc(r.borrowerName),
        esc(r.loanId),
        esc(r.method),
        esc(r.ipAddress),
        esc(r.userAgent),
        esc(r.sessionToken),
      ].join(","));
      return { csv: [header, ...lines].join("\n"), count: rows.length };
    }),

  // ── Per-loan access log (for Loan Detail Access History card) ───────────────
  getLoanAccessLog: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { rows: [], hasMore: false };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { borrowerAccessLog } = await import("../../drizzle/schema");
      const { and: andFn, eq: eqFn, desc: descFn } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(borrowerAccessLog)
        .where(andFn(
          eqFn(borrowerAccessLog.tenantId, tenantId),
          eqFn(borrowerAccessLog.loanId, input.loanId),
        ))
        .orderBy(descFn(borrowerAccessLog.loggedInAt))
        .limit(input.limit + 1)
        .offset(input.offset);
      const hasMore = rows.length > input.limit;
      if (hasMore) rows.pop();
      return { rows, hasMore };
    }),

  // ── Twilio / SMS OTP Settings ───────────────────────────────────────────────
  updateTwilioSettings: protectedProcedure
    .input(z.object({
      twilioAccountSid: z.string().max(100).optional(),
      twilioAuthToken: z.string().max(100).optional(),
      twilioFromNumber: z.string().max(30).optional(),
      smsOtpEnabled: z.boolean().optional(),
      smsOtpSenderName: z.string().max(200).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const patch: Record<string, unknown> = {};
      if (input.twilioAccountSid !== undefined) patch.twilioAccountSid = input.twilioAccountSid || null;
      if (input.twilioAuthToken !== undefined) patch.twilioAuthToken = input.twilioAuthToken || null;
      if (input.twilioFromNumber !== undefined) patch.twilioFromNumber = input.twilioFromNumber || null;
      if (input.smsOtpEnabled !== undefined) patch.smsOtpEnabled = input.smsOtpEnabled;
      if (input.smsOtpSenderName !== undefined) patch.smsOtpSenderName = input.smsOtpSenderName || null;
      if (Object.keys(patch).length === 0) return { success: true };
      await db.update(tenantSettings).set(patch).where(eq(tenantSettings.tenantId, tenantId));
      return { success: true };
    }),

  getTwilioSettings: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) return null;
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [row] = await db.select({
        twilioAccountSid: tenantSettings.twilioAccountSid,
        twilioFromNumber: tenantSettings.twilioFromNumber,
        smsOtpEnabled: tenantSettings.smsOtpEnabled,
        smsOtpSenderName: tenantSettings.smsOtpSenderName,
        // Note: authToken is NOT returned to the frontend for security
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      return row ?? null;
    }),

  // ── Access Log Retention ──────────────────────────────────────────────────
  purgeOldAccessLog: protectedProcedure
    .input(z.object({ retentionDays: z.number().int().min(1).max(3650).default(90) }).optional())
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { purged: 0 };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const retentionDays = input?.retentionDays ?? 90;
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const { borrowerAccessLog } = await import("../../drizzle/schema");
      const { and: andP, eq: eqP, lt: ltP } = await import("drizzle-orm");
      const result = await db
        .delete(borrowerAccessLog)
        .where(andP(
          eqP(borrowerAccessLog.tenantId, tenantId),
          ltP(borrowerAccessLog.loggedInAt, cutoff.getTime())
        ));
      const purged = (result as any).rowsAffected ?? 0;
      return { purged, cutoff: cutoff.toISOString(), retentionDays };
    }),

  // ── SMS Test Send ─────────────────────────────────────────────────────────
  testSendSms: protectedProcedure
    .input(z.object({ toPhone: z.string().min(7).max(20) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [row] = await db.select({
        twilioAccountSid: tenantSettings.twilioAccountSid,
        twilioAuthToken: tenantSettings.twilioAuthToken,
        twilioFromNumber: tenantSettings.twilioFromNumber,
        smsOtpEnabled: tenantSettings.smsOtpEnabled,
        borrowerPortalCompanyName: tenantSettings.borrowerPortalCompanyName,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      if (!row?.twilioAccountSid || !row?.twilioAuthToken || !row?.twilioFromNumber) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Twilio credentials are not configured. Please save your Account SID, Auth Token, and From Number first." });
      }
      const { sendSms } = await import("../sms");
      const companyName = row.borrowerPortalCompanyName ?? "Your Lender";
      const testMessage = `${companyName}: This is a test SMS from your Borrower Portal. Your OTP system is configured correctly.`;
      const result = await sendSms(
        { accountSid: row.twilioAccountSid, authToken: row.twilioAuthToken, fromNumber: row.twilioFromNumber },
        input.toPhone,
        testMessage,
      );
      const ok = result.success;
      if (!ok) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "SMS delivery failed. Please check your Twilio credentials and From Number." });
      return { success: true, to: input.toPhone };
    }),

  // ─── Admin: list borrower-submitted documents for a loan ───────────────────
  getBorrowerSubmissions: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerSubmittedDocs)
        .where(and(
          eq(borrowerSubmittedDocs.loanId, input.loanId),
          eq(borrowerSubmittedDocs.tenantId, tenantId),
        ))
        .orderBy(desc(borrowerSubmittedDocs.createdAt));
    }),

  // ─── Admin: accept or reject a borrower-submitted document ────────────────
  reviewBorrowerSubmission: protectedProcedure
    .input(z.object({
      docId: z.number().int().positive(),
      status: z.enum(["accepted", "rejected", "under_review"]),
      reviewNote: z.string().max(2000).optional(),
      expiresAt: z.number().int().positive().optional(), // UTC ms timestamp — set when accepting
    }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Verify the doc belongs to this tenant
      const [doc] = await db.select().from(borrowerSubmittedDocs)
        .where(and(
          eq(borrowerSubmittedDocs.id, input.docId),
          eq(borrowerSubmittedDocs.tenantId, tenantId),
        ))
        .limit(1);
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found." });
      await db.update(borrowerSubmittedDocs)
        .set({
          status: input.status,
          reviewNote: input.reviewNote ?? null,
          reviewedAt: new Date(),
          ...(input.expiresAt != null ? { expiresAt: input.expiresAt } : {}),
        })
        .where(eq(borrowerSubmittedDocs.id, input.docId));
      // Write activity log when document is accepted
      if (input.status === "accepted") {
        await db.insert(borrowerActivityLog).values({
          loanId: doc.loanId,
          tenantId: doc.tenantId,
          eventType: "document_accepted",
          description: `Document "${doc.documentName}" was accepted by your lender`,
        }).catch(() => {/* non-critical */});
      }
      // Emit real-time WebSocket event to borrower
      broadcastToBorrower(doc.loanId, "borrower:docStatusChanged", {
        docId: doc.id,
        documentName: doc.documentName,
        status: input.status,
        reviewNote: input.reviewNote ?? null,
      });
      return { success: true };
    }),

  // ─── Borrower: create a formal payoff request ─────────────────────────────
  createPayoffRequest: publicProcedure
    .input(z.object({
      token: z.string(),
      requestedPayoffDate: z.string().min(1), // ISO date string
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Get loan details for payoff calculation
      const [loan] = await db.select({
        id: loans.id,
        currentPrincipal: loans.currentPrincipal,
        interestRate: loans.interestRate,
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
      }).from(loans)
        .where(and(eq(loans.id, session.loanId), eq(loans.tenantId, session.tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      const principal = parseFloat(String(loan.currentPrincipal ?? 0));
      const rate = parseFloat(String(loan.interestRate ?? 0));
      const perDiem = (principal * (rate / 100)) / 365;
      const goodThrough = new Date(input.requestedPayoffDate);
      const today = new Date();
      const daysToGoodThrough = Math.max(0, Math.ceil((goodThrough.getTime() - today.getTime()) / 86400000));
      const payoffAmount = principal + perDiem * daysToGoodThrough;
      const [result] = await db.insert(payoffRequests).values({
        loanId: session.loanId,
        tenantId: session.tenantId,
        requestedPayoffDate: goodThrough,
        payoffAmount: String(Math.round(payoffAmount * 100) / 100),
        principalBalance: String(principal),
        perDiem: String(Math.round(perDiem * 100) / 100),
        notes: input.notes ?? null,
        status: "pending",
      });
      const id = (result as any)?.insertId ?? null;
      // Notify lender
      await notifyOwner({
        title: "Payoff Request Received",
        content: `Borrower ${loan.borrowerFirstName} ${loan.borrowerLastName} has submitted a payoff request for loan #${loan.loanNumber}. Good-through date: ${input.requestedPayoffDate}. Payoff amount: $${Math.round(payoffAmount).toLocaleString()}.`,
      }).catch(() => {/* non-critical */});
      return { success: true, id, payoffAmount: Math.round(payoffAmount * 100) / 100, perDiem: Math.round(perDiem * 100) / 100 };
    }),

  // ─── Borrower: list my payoff requests ────────────────────────────────────
  getMyPayoffRequests: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select({
        id: payoffRequests.id,
        status: payoffRequests.status,
        requestedPayoffDate: payoffRequests.requestedPayoffDate,
        payoffAmount: payoffRequests.payoffAmount,
        perDiem: payoffRequests.perDiem,
        principalBalance: payoffRequests.principalBalance,
        notes: payoffRequests.notes,
        createdAt: payoffRequests.createdAt,
        completedAt: payoffRequests.completedAt,
      }).from(payoffRequests)
        .where(and(
          eq(payoffRequests.loanId, session.loanId),
          eq(payoffRequests.tenantId, session.tenantId),
        ))
        .orderBy(desc(payoffRequests.createdAt));
    }),

  /**
   * Return approved/applied modifications visible to the borrower.
   * Pending and rejected modifications are hidden from the borrower view.
   */
  getModifications: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select({
        id: loanModifications.id,
        modType: loanModifications.modType,
        fieldName: loanModifications.fieldName,
        oldValue: loanModifications.oldValue,
        newValue: loanModifications.newValue,
        status: loanModifications.status,
        effectiveDate: loanModifications.effectiveDate,
        forbearanceEndDate: loanModifications.forbearanceEndDate,
        reason: loanModifications.reason,
        approvedBy: loanModifications.approvedBy,
        approvedAt: loanModifications.approvedAt,
        createdAt: loanModifications.createdAt,
      }).from(loanModifications)
        .where(and(
          eq(loanModifications.loanId, session.loanId),
          eq(loanModifications.tenantId, session.tenantId),
          // Only surface approved modifications to borrowers
          eq(loanModifications.status, 'approved'),
        ))
        .orderBy(desc(loanModifications.createdAt));
    }),

  /**
   * Return the immutable modification history ledger for the borrower's loan.
   */
  getModificationHistory: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select({
        id: modificationHistory.id,
        fieldName: modificationHistory.fieldName,
        oldValue: modificationHistory.oldValue,
        newValue: modificationHistory.newValue,
        changedBy: modificationHistory.changedBy,
        changedAt: modificationHistory.changedAt,
        notes: modificationHistory.notes,
      }).from(modificationHistory)
        .where(and(
          eq(modificationHistory.loanId, session.loanId),
          eq(modificationHistory.tenantId, session.tenantId),
        ))
        .orderBy(desc(modificationHistory.changedAt));
    }),

  /**
   * Borrower-initiated modification request — creates a pending request visible
   * to the lender in the Loan Modifications queue.
   */
  submitModificationRequest: publicProcedure
    .input(z.object({
      token: z.string(),
      modType: z.enum(["rate_change", "term_extension", "principal_adjustment", "forbearance", "other"]),
      fieldName: z.string().min(1).max(100),
      oldValue: z.string().min(1).max(255),
      newValue: z.string().min(1).max(255),
      effectiveDate: z.string().optional(),
      reason: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      // Fetch tenant expiry setting
      const [tSettings] = await db.select({ modificationExpiryDays: tenantSettings.modificationExpiryDays })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, session.tenantId)).limit(1);
      const expiryDays = tSettings?.modificationExpiryDays ?? 30;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiryDays);

      await db.insert(loanModifications).values({
        loanId: session.loanId,
        tenantId: session.tenantId,
        modType: input.modType,
        fieldName: input.fieldName,
        oldValue: input.oldValue,
        newValue: input.newValue,
        effectiveDate: input.effectiveDate ? new Date(input.effectiveDate) : null,
        reason: input.reason ?? null,
        status: "pending",
        requestedBy: "borrower",
        expiresAt,
      });

      // Notify lender
      await notifyOwner({
        title: "New Borrower Modification Request",
        content: `Borrower submitted a ${input.modType.replace(/_/g, " ")} request for loan #${session.loanId}: ${input.fieldName} from ${input.oldValue} → ${input.newValue}.`,
      });

      return { success: true };
    }),

  // ── Per-loan access log CSV export (Sprint 49 + Sprint 66 suspiciousOnly filter) ──
  getLoanAccessLogCsv: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      // Sprint 66: pass suspiciousOnly=true so CSV matches what admin sees on screen
      suspiciousOnly: z.boolean().optional().default(false),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { csv: "", count: 0 };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { borrowerAccessLog: balTable, tenantSettings: tsTable } = await import("../../drizzle/schema");
      const { and: andFn, eq: eqFn, desc: descFn, gte: gteFn } = await import("drizzle-orm");
      // Sprint 66: if suspiciousOnly, build a Set of IPs that appear >= threshold in the last 24h
      let suspiciousIpSet: Set<string> | null = null;
      if (input.suspiciousOnly) {
        const windowStart = Date.now() - 24 * 60 * 60 * 1000;
        const [settings] = await db
          .select({ otp: tsTable.suspiciousIpThresholdOtp, ln: tsTable.suspiciousIpThresholdLastName })
          .from(tsTable)
          .where(eqFn(tsTable.tenantId, tenantId))
          .limit(1);
        const ipThreshold = Math.min(settings?.otp ?? 5, settings?.ln ?? 2);
        const recentRows = await db
          .select({ ipAddress: balTable.ipAddress })
          .from(balTable)
          .where(andFn(
            eqFn(balTable.tenantId, tenantId),
            eqFn(balTable.loanId, input.loanId),
            gteFn(balTable.loggedInAt, windowStart),
          ));
        const ipCountMap = new Map<string, number>();
        for (const r of recentRows) {
          if (!r.ipAddress) continue;
          ipCountMap.set(r.ipAddress, (ipCountMap.get(r.ipAddress) ?? 0) + 1);
        }
        // suspiciousLoanId filter: keep only IPs with count >= threshold (distinct IPs Set)
        suspiciousIpSet = new Set(
          [...ipCountMap.entries()]
            .filter(([, cnt]) => cnt >= ipThreshold)
            .map(([ip]) => ip)
        );
      }
      const rows = await db
        .select()
        .from(balTable)
        .where(andFn(
          eqFn(balTable.tenantId, tenantId),
          eqFn(balTable.loanId, input.loanId),
        ))
        .orderBy(descFn(balTable.loggedInAt))
        .limit(5000);
      // Apply suspiciousOnly filter: keep only rows from suspicious IPs
      const filteredRows = input.suspiciousOnly && suspiciousIpSet
        ? rows.filter(r => r.ipAddress && suspiciousIpSet!.has(r.ipAddress))
        : rows;
      const esc = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = "Date/Time (UTC),Borrower Email,Borrower Name,Loan ID,Method,IP Address,User Agent,Session Token Prefix";
      const lines = filteredRows.map(r => [
        esc(new Date(r.loggedInAt).toISOString()),
        esc(r.borrowerEmail),
        esc(r.borrowerName),
        esc(r.loanId),
        esc(r.method),
        esc(r.ipAddress),
        esc(r.userAgent),
        esc(r.sessionToken),
      ].join(","));
      return { csv: [header, ...lines].join("\n"), count: filteredRows.length };
    }),

  // Sprint 57 — Return loanIds with 3+ distinct IPs in the last 24h for the suspicious-IP badge

  // ── BP-1: Downloadable Repayment Statement ──────────────────────────────────
  downloadStatement: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [loan] = await db.select({
        id: loans.id,
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        borrowerEmail: loans.borrowerEmail,
        originalPrincipal: loans.originalPrincipal,
        currentPrincipal: loans.currentPrincipal,
        interestRate: loans.interestRate,
        termMonths: loans.termMonths,
        fundedDate: loans.fundedDate,
        maturityDate: loans.maturityDate,
        status: loans.status,
        tenantId: loans.tenantId,
      }).from(loans)
        .where(and(eq(loans.id, session.loanId), eq(loans.tenantId, session.tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND" });
      // Get payment schedule
      const schedule = await getBorrowerSchedule(session.loanId, session.tenantId);
      // Get transactions
      const txRows = await db.select({
        paymentDate: paymentTransactions.paymentDate,
        amount: paymentTransactions.amount,
        allocatedPrincipal: paymentTransactions.allocatedPrincipal,
        allocatedInterest: paymentTransactions.allocatedInterest,
        allocatedFees: paymentTransactions.allocatedFees,
        referenceNumber: paymentTransactions.referenceNumber,
        status: paymentTransactions.status,
      }).from(paymentTransactions)
        .where(and(
          eq(paymentTransactions.loanId, session.loanId),
          eq(paymentTransactions.tenantId, session.tenantId),
          sql`${paymentTransactions.status} = 'posted'`,
        ))
        .orderBy(asc(paymentTransactions.paymentDate));
      // Get tenant branding (portal-specific)
      const [tenant] = await db.select({ name: tenants.name, logoUrl: tenants.logoUrl }).from(tenants).where(eq(tenants.id, session.tenantId)).limit(1);
      const [brandSettings] = await db.select({
        companyName: tenantSettings.borrowerPortalCompanyName,
        logoUrl: tenantSettings.borrowerPortalLogoUrl,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, session.tenantId)).limit(1);
      const totalPaid = txRows.reduce((s, r) => s + parseFloat(String(r.amount ?? 0)), 0);
      const totalPrincipalPaid = txRows.reduce((s, r) => s + parseFloat(String(r.allocatedPrincipal ?? 0)), 0);
      const totalInterestPaid = txRows.reduce((s, r) => s + parseFloat(String(r.allocatedInterest ?? 0)), 0);
      const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
      const fmtDate = (d: number | string | null | undefined) => {
        if (!d) return "—";
        return new Date(typeof d === "number" ? d : d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      };
      const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
      const lenderName = brandSettings?.companyName ?? tenant?.name ?? "Lender";
      // Logo fallback: portal branding logo → tenant main logoUrl → null
      const lenderLogoUrl = brandSettings?.logoUrl ?? tenant?.logoUrl ?? null;
      const statementDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      // Build HTML for the statement
      const scheduleRows = schedule.slice(0, 60).map((row: any) => {
        const isPaid = row.status === "paid";
        return `<tr style="background:${isPaid ? "#f0fdf4" : "white"}">
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${row.periodNumber}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${fmtDate(row.dueDate)}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(row.totalDue ?? 0)))}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(row.interestDue ?? 0)))}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(row.principalDue ?? 0)))}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:center">
            <span style="padding:2px 8px;border-radius:9999px;font-size:11px;background:${isPaid ? "#dcfce7" : "#fef9c3"};color:${isPaid ? "#166534" : "#854d0e"}">${row.status ?? "upcoming"}</span>
          </td>
        </tr>`;
      }).join("");
      const txRows2 = txRows.map((r: any) => `<tr>
        <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${fmtDate(r.paymentDate)}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(r.amount ?? 0)))}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(r.allocatedPrincipal ?? 0)))}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(parseFloat(String(r.allocatedInterest ?? 0)))}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${r.referenceNumber ?? "—"}</td>
      </tr>`).join("");
      const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Loan Statement</title>
<style>body{font-family:Arial,sans-serif;color:#111;margin:0;padding:32px}
h1{font-size:22px;color:#0f4c81}h2{font-size:15px;color:#374151;margin-top:28px;border-bottom:2px solid #e5e7eb;padding-bottom:6px}
table{width:100%;border-collapse:collapse;font-size:13px}th{background:#0f4c81;color:white;padding:8px 10px;text-align:left}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:24px}
.meta-item{background:#f9fafb;padding:10px 14px;border-radius:6px}
.meta-label{color:#6b7280;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.meta-value{font-weight:600;font-size:14px;margin-top:2px}
.summary{background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:24px}
.sum-label{font-size:11px;color:#1e40af;text-transform:uppercase}.sum-value{font-size:18px;font-weight:700;color:#1e3a8a}
footer{margin-top:40px;font-size:11px;color:#9ca3af;border-top:1px solid #e5e7eb;padding-top:12px}
</style></head><body>
<h1>${lenderName} — Loan Statement</h1>
<p style="color:#6b7280;font-size:13px">Statement Date: ${statementDate}</p>
<div class="meta">
  <div class="meta-item"><div class="meta-label">Borrower</div><div class="meta-value">${borrowerName}</div></div>
  <div class="meta-item"><div class="meta-label">Loan Number</div><div class="meta-value">${loan.loanNumber ?? "—"}</div></div>
  <div class="meta-item"><div class="meta-label">Original Principal</div><div class="meta-value">${fmt(parseFloat(String(loan.originalPrincipal ?? 0)))}</div></div>
  <div class="meta-item"><div class="meta-label">Outstanding Balance</div><div class="meta-value">${fmt(parseFloat(String(loan.currentPrincipal ?? 0)))}</div></div>
  <div class="meta-item"><div class="meta-label">Interest Rate</div><div class="meta-value">${loan.interestRate ?? "—"}%</div></div>
  <div class="meta-item"><div class="meta-label">Maturity Date</div><div class="meta-value">${fmtDate(loan.maturityDate)}</div></div>
</div>
<div class="summary">
  <div><div class="sum-label">Total Paid</div><div class="sum-value">${fmt(totalPaid)}</div></div>
  <div><div class="sum-label">Principal Paid</div><div class="sum-value">${fmt(totalPrincipalPaid)}</div></div>
  <div><div class="sum-label">Interest Paid</div><div class="sum-value">${fmt(totalInterestPaid)}</div></div>
</div>
<h2>Payment Schedule</h2>
<table><thead><tr><th>#</th><th>Due Date</th><th style="text-align:right">Total Due</th><th style="text-align:right">Interest</th><th style="text-align:right">Principal</th><th style="text-align:center">Status</th></tr></thead>
<tbody>${scheduleRows}</tbody></table>
${txRows.length > 0 ? `<h2>Payment History</h2>
<table><thead><tr><th>Date</th><th style="text-align:right">Amount</th><th style="text-align:right">Principal</th><th style="text-align:right">Interest</th><th>Reference</th></tr></thead>
<tbody>${txRows2}</tbody></table>` : ""}
<footer>This statement was generated on ${statementDate} by ${lenderName}. For questions, contact your lender directly.</footer>
</body></html>`;
      // ── Pre-fetch logo for PDF branding ─────────────────────────────────────
      let logoBuffer: Buffer | null = null;
      if (lenderLogoUrl) {
        try {
          const fetchMod = await import("node-fetch");
          const fetchFn = (fetchMod.default ?? fetchMod) as typeof import("node-fetch").default;
          const resp = await (fetchFn as any)(lenderLogoUrl, { timeout: 5000 });
          if (resp.ok) logoBuffer = Buffer.from(await resp.arrayBuffer());
        } catch { /* skip logo on error */ }
      }
      // ── Generate PDF with PDFKit ──────────────────────────────────────────────
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: "LETTER" });
        if (logoBuffer) (doc as any).__logoBuffer = logoBuffer;
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        // Header band with optional logo
        doc.rect(0, 0, doc.page.width, 80).fill("#1e3a5f");
        let headerTextX = 50;
        // Embed logo synchronously if buffer was pre-fetched
        if ((doc as any).__logoBuffer) {
          try {
            doc.image((doc as any).__logoBuffer, 50, 14, { height: 44, fit: [120, 44] });
            headerTextX = 185;
          } catch { /* skip */ }
        }
        doc.fillColor("white").fontSize(18).font("Helvetica-Bold")
          .text(lenderName, headerTextX, 16, { width: doc.page.width - headerTextX - 20 });
        doc.fontSize(10).font("Helvetica")
          .text("Loan Account Statement", headerTextX, 40, { width: doc.page.width - headerTextX - 20 });
        doc.fontSize(9).text(`Generated: ${statementDate}`, 50, 62, {
          width: doc.page.width - 100, align: "right",
        });
        // Borrower info block
        let y = 100;
        doc.fillColor("#1a1a1a").fontSize(11).font("Helvetica-Bold").text("Borrower Information", 50, y);
        y += 18;
        doc.fontSize(9).font("Helvetica").fillColor("#374151");
        const infoRows = [
          ["Borrower", borrowerName],
          ["Loan Number", loan.loanNumber ?? "—"],
          ["Original Principal", fmt(parseFloat(String(loan.originalPrincipal ?? 0)))],
          ["Current Balance", fmt(parseFloat(String(loan.currentPrincipal ?? 0)))],
          ["Interest Rate", `${parseFloat(String(loan.interestRate ?? 0)).toFixed(2)}%`],
          ["Term", `${loan.termMonths ?? "—"} months`],
          ["Funded Date", fmtDate(loan.fundedDate)],
          ["Maturity Date", fmtDate(loan.maturityDate)],
          ["Status", (loan.status ?? "—").toUpperCase()],
        ];
        for (const [label, value] of infoRows) {
          doc.font("Helvetica-Bold").text(label + ":", 50, y, { width: 150, continued: false });
          doc.font("Helvetica").text(value, 210, y);
          y += 16;
        }
        // Summary row
        y += 8;
        doc.rect(50, y, doc.page.width - 100, 1).fill("#e5e7eb"); y += 10;
        doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a1a1a").text("Payment Summary", 50, y); y += 18;
        const summaryItems = [
          ["Total Paid", fmt(totalPaid)],
          ["Principal Paid", fmt(totalPrincipalPaid)],
          ["Interest Paid", fmt(totalInterestPaid)],
        ];
        for (const [label, value] of summaryItems) {
          doc.fontSize(9).font("Helvetica-Bold").text(label + ":", 50, y, { width: 150 });
          doc.font("Helvetica").text(value, 210, y);
          y += 16;
        }
        // Payment Schedule table
        y += 10;
        doc.rect(50, y, doc.page.width - 100, 1).fill("#e5e7eb"); y += 10;
        doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a1a1a").text("Payment Schedule", 50, y); y += 18;
        // Table header
        const cols = [50, 110, 200, 290, 380, 450];
        const headers = ["#", "Due Date", "Payment", "Principal", "Interest", "Status"];
        doc.rect(50, y, doc.page.width - 100, 16).fill("#f3f4f6");
        doc.fillColor("#374151").fontSize(8).font("Helvetica-Bold");
        headers.forEach((h, i) => doc.text(h, cols[i], y + 4, { width: 80 }));
        y += 18;
        const scheduleSlice = schedule.slice(0, 48);
        for (const row of scheduleSlice) {
          if (y > doc.page.height - 80) { doc.addPage(); y = 50; }
          const isPaid = row.status === "paid";
          if (isPaid) doc.rect(50, y, doc.page.width - 100, 14).fill("#f0fdf4");
          doc.fillColor(isPaid ? "#166534" : "#374151").fontSize(8).font("Helvetica");
          doc.text(String(row.periodNumber ?? ""), cols[0], y + 3, { width: 55 });
          doc.text(fmtDate(row.dueDate), cols[1], y + 3, { width: 85 });
          doc.text(fmt(parseFloat(String(row.paymentAmount ?? 0))), cols[2], y + 3, { width: 85 });
          doc.text(fmt(parseFloat(String(row.principalAmount ?? 0))), cols[3], y + 3, { width: 85 });
          doc.text(fmt(parseFloat(String(row.interestAmount ?? 0))), cols[4], y + 3, { width: 65 });
          doc.text((row.status ?? "scheduled").toUpperCase(), cols[5], y + 3, { width: 65 });
          y += 15;
        }
        // Footer
        doc.fontSize(8).fillColor("#9ca3af").font("Helvetica")
          .text(`This statement was generated on ${statementDate} by ${lenderName}. For questions, contact your lender directly.`,
            50, doc.page.height - 40, { width: doc.page.width - 100, align: "center" });
        doc.end();
      });
      const pdfBase64 = pdfBuffer.toString("base64");
      // F4: Store statement to S3 and save history record
      try {
        const stmtKey = `borrower-statements/${loan.tenantId}/${loan.id}/statement-${Date.now()}.pdf`;
        const { url: stmtUrl } = await storagePut(stmtKey, pdfBuffer, "application/pdf");
        await db.insert(borrowerStatements).values({
          loanId: loan.id,
          tenantId: loan.tenantId,
          s3Url: stmtUrl,
          s3Key: stmtKey,
        });
        // F9: Write activity log entry
        await db.insert(borrowerActivityLog).values({
          loanId: loan.id,
          tenantId: loan.tenantId,
          eventType: "statement_generated",
          description: "Loan statement downloaded",
        });
      } catch (_e) { /* non-fatal */ }
      return { pdfBase64, loanNumber: loan.loanNumber ?? "loan", borrowerName };
    }),

  // ── BP-2: Borrower Support / Callback Requests ──────────────────────────────
  submitSupportRequest: publicProcedure
    .input(z.object({
      token: z.string(),
      requestType: z.enum(["general", "callback", "payment_issue", "document", "modification"]),
      subject: z.string().min(3).max(255),
      message: z.string().min(10).max(2000),
      preferredCallbackTime: z.string().max(100).optional(),
      preferredCallbackPhone: z.string().max(50).optional(),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [inserted] = await db.insert(borrowerSupportRequests).values({
        tenantId: session.tenantId,
        loanId: session.loanId,
        requestType: input.requestType,
        subject: input.subject,
        message: input.message,
        preferredCallbackTime: input.preferredCallbackTime ?? null,
        preferredCallbackPhone: input.preferredCallbackPhone ?? null,
        status: "open",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      // Notify owner
      const [loan] = await db.select({ loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName })
        .from(loans).where(eq(loans.id, session.loanId)).limit(1);
      const borrowerName = `${loan?.borrowerFirstName ?? ""} ${loan?.borrowerLastName ?? ""}`.trim() || "Borrower";
      await notifyOwner({
        title: `Support Request: ${input.subject}`,
        content: `${borrowerName} (Loan ${loan?.loanNumber ?? session.loanId}) submitted a ${input.requestType.replace("_", " ")} request: "${input.message.slice(0, 120)}${input.message.length > 120 ? "…" : ""}"`,
      }).catch(() => {});
      return { success: true };
    }),

  getMySupportRequests: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerSupportRequests)
        .where(and(eq(borrowerSupportRequests.loanId, session.loanId), eq(borrowerSupportRequests.tenantId, session.tenantId)))
        .orderBy(desc(borrowerSupportRequests.createdAt))
        .limit(50);
    }),

  // ── BP-4 (server): Bulk send portal links ────────────────────────────────────
  bulkSendPortalLinks: protectedProcedure
    .input(z.object({
      loanIds: z.array(z.number().int().positive()).min(1).max(200),
      origin: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      const [settings] = await db.select({ emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const lenderName = tenant?.name ?? "Your Lender";
      const loanRows = await db.select({
        id: loans.id,
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        borrowerEmail: loans.borrowerEmail,
      }).from(loans)
        .where(and(sql`${loans.id} IN (${sql.join(input.loanIds.map(id => sql`${id}`), sql`, `)})`, eq(loans.tenantId, tenantId)));
      let sent = 0, skipped = 0, failed = 0;
      const errors: string[] = [];
      for (const loan of loanRows) {
        if (!loan.borrowerEmail) { skipped++; continue; }
        const portalUrl = `${input.origin}/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`;
        const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
        const { buildBorrowerPortalInviteEmail } = await import("../_core/emailBorrower");
        const { subject, html } = buildBorrowerPortalInviteEmail({
          borrowerName, lenderName, loanNumber: loan.loanNumber ?? "", portalUrl,
          lenderEmail: settings?.emailFromAddress ?? undefined,
        });
        const result = await sendEmail({ to: loan.borrowerEmail, subject, html });
        if (result.sent) { sent++; } else { failed++; errors.push(`${loan.loanNumber}: ${result.error}`); }
      }
      return { sent, skipped, failed, errors };
    }),

  getSuspiciousLoanIds: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const windowStart = Date.now() - 24 * 60 * 60 * 1000;
      // Read the minimum threshold across both channels from tenantSettings
      const [settings] = await db
        .select({ otp: tenantSettings.suspiciousIpThresholdOtp, ln: tenantSettings.suspiciousIpThresholdLastName })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.tenantId))
        .limit(1);
      const ipThreshold = Math.min(settings?.otp ?? 5, settings?.ln ?? 2);
      // Fetch all access log rows in the window for this tenant
      const rows = await db
        .select({ loanId: borrowerAccessLog.loanId, ipAddress: borrowerAccessLog.ipAddress })
        .from(borrowerAccessLog)
        .where(and(
          eq(borrowerAccessLog.tenantId, input.tenantId),
          gte(borrowerAccessLog.loggedInAt, windowStart),
        ));
      // Group by loanId and count distinct IPs
      const loanIpMap = new Map<number, Set<string>>();
      for (const row of rows) {
        if (!row.loanId || !row.ipAddress) continue;
        if (!loanIpMap.has(row.loanId)) loanIpMap.set(row.loanId, new Set());
        loanIpMap.get(row.loanId)!.add(row.ipAddress);
      }
      const suspiciousLoanIds = [...loanIpMap.entries()]
        .filter(([, ips]) => ips.size >= ipThreshold)
        .map(([loanId]) => loanId);
      return { loanIds: suspiciousLoanIds };
    }),

  // ── Admin: Support Request Inbox ──────────────────────────────────────────
  adminListSupportRequests: protectedProcedure
    .input(z.object({
      status: z.enum(["all", "open", "in_progress", "resolved", "closed"]).default("all"),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      const offset = (input.page - 1) * input.pageSize;
      const whereClause = input.status === "all"
        ? eq(borrowerSupportRequests.tenantId, tenantId)
        : and(
            eq(borrowerSupportRequests.tenantId, tenantId),
            sql`${borrowerSupportRequests.status} = ${input.status}`,
          );
      const [rows, countRows] = await Promise.all([
        db.select({
          id: borrowerSupportRequests.id,
          loanId: borrowerSupportRequests.loanId,
          requestType: borrowerSupportRequests.requestType,
          subject: borrowerSupportRequests.subject,
          message: borrowerSupportRequests.message,
          status: borrowerSupportRequests.status,
          preferredCallbackTime: borrowerSupportRequests.preferredCallbackTime,
          preferredCallbackPhone: borrowerSupportRequests.preferredCallbackPhone,
          resolvedAt: borrowerSupportRequests.resolvedAt,
          resolvedBy: borrowerSupportRequests.resolvedBy,
          resolutionNote: borrowerSupportRequests.resolutionNote,
          priority: borrowerSupportRequests.priority,
          internalNotes: borrowerSupportRequests.internalNotes,
          createdAt: borrowerSupportRequests.createdAt,
          updatedAt: borrowerSupportRequests.updatedAt,
          // Join loan info
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          borrowerEmail: loans.borrowerEmail,
        })
          .from(borrowerSupportRequests)
          .leftJoin(loans, eq(loans.id, borrowerSupportRequests.loanId))
          .where(whereClause)
          .orderBy(desc(borrowerSupportRequests.createdAt))
          .limit(input.pageSize)
          .offset(offset),
        db.select({ count: sql<number>`count(*)` })
          .from(borrowerSupportRequests)
          .where(whereClause),
      ]);
      const total = Number(countRows[0]?.count ?? 0);
      return { requests: rows, total, page: input.page, pageSize: input.pageSize };
    }),

  updateSupportRequestStatus: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      status: z.enum(["open", "in_progress", "resolved", "closed"]),
      resolutionNote: z.string().max(2000).optional(),
      priority: z.enum(["normal", "urgent"]).optional(),
      internalNotes: z.string().max(5000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      const now = Date.now();
      await db.update(borrowerSupportRequests)
        .set({
          status: input.status,
          resolutionNote: input.resolutionNote ?? null,
          priority: input.priority ?? undefined,
          internalNotes: input.internalNotes ?? undefined,
          resolvedAt: ["resolved", "closed"].includes(input.status) ? now : null,
          resolvedBy: ["resolved", "closed"].includes(input.status) ? ctx.user.name : null,
          updatedAt: now,
        })
        .where(and(
          eq(borrowerSupportRequests.id, input.id),
          eq(borrowerSupportRequests.tenantId, tenantId),
        ));
      return { success: true };
    }),

  // ── BP-9: Reply threading in Support Inbox ───────────────────────────────────
  replyToSupportRequest: protectedProcedure
    .input(z.object({
      requestId: z.number().int().positive(),
      body: z.string().min(1).max(5000),
      origin: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      // Verify request belongs to this tenant
      const [req] = await db.select({
        id: borrowerSupportRequests.id,
        subject: borrowerSupportRequests.subject,
        loanId: borrowerSupportRequests.loanId,
        status: borrowerSupportRequests.status,
      }).from(borrowerSupportRequests)
        .where(and(
          eq(borrowerSupportRequests.id, input.requestId),
          eq(borrowerSupportRequests.tenantId, tenantId),
        )).limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND" });
      // Insert reply row
      const now = Date.now();
      await db.insert(borrowerSupportReplies).values({
        requestId: input.requestId,
        tenantId,
        authorRole: "lender",
        authorName: ctx.user.name ?? "Lender",
        body: input.body,
        emailDelivered: false,
        sentAt: now,
      });
      // Auto-advance status to in_progress if still open
      if (req.status === "open") {
        await db.update(borrowerSupportRequests)
          .set({ status: "in_progress", updatedAt: now })
          .where(eq(borrowerSupportRequests.id, input.requestId));
      }
      // Send email to borrower
      const [loan] = await db.select({
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        borrowerEmail: loans.borrowerEmail,
      }).from(loans).where(eq(loans.id, req.loanId)).limit(1);
      const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      const [brandSettings] = await db.select({
        companyName: tenantSettings.borrowerPortalCompanyName,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      let emailDelivered = false;
      if (loan?.borrowerEmail) {
        // Batch 28: Check borrower notification prefs — supportReplies
        const [notifPrefsRow] = await db.select({ supportReplies: borrowerNotificationPrefs.supportReplies })
          .from(borrowerNotificationPrefs).where(eq(borrowerNotificationPrefs.loanId, req.loanId)).limit(1);
        const supportRepliesEnabled = notifPrefsRow == null || notifPrefsRow.supportReplies !== 0;
        const lenderName = brandSettings?.companyName ?? tenant?.name ?? "Your Lender";
        const borrowerName = `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
        const portalUrl = `${input.origin}/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`;
        if (supportRepliesEnabled) {
        const { subject, html } = buildSupportReplyEmail({
          borrowerName,
          lenderName,
          loanNumber: loan.loanNumber ?? "",
          replyBody: input.body,
          subject: req.subject,
          portalUrl,
        });
        const result = await sendEmail({ to: loan.borrowerEmail, subject, html });
        emailDelivered = result.sent;
        // Update emailDelivered flag on the reply row
        if (emailDelivered) {
          await db.update(borrowerSupportReplies)
            .set({ emailDelivered: true })
            .where(and(
              eq(borrowerSupportReplies.requestId, input.requestId),
              eq(borrowerSupportReplies.tenantId, tenantId),
              eq(borrowerSupportReplies.sentAt, now),
            ));
        }
        } // end supportRepliesEnabled
      }
       // Broadcast real-time notification to borrower portal (Messages/Support tab badge)
      broadcastToBorrower(req.loanId, "borrower:supportReply", {
        requestId: input.requestId,
        subject: req.subject,
        authorName: ctx.user.name ?? "Lender",
      });
      return { success: true, emailDelivered };
    }),
  getSupportReplies: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId!;
      return db.select().from(borrowerSupportReplies)
        .where(and(
          eq(borrowerSupportReplies.requestId, input.requestId),
          eq(borrowerSupportReplies.tenantId, tenantId),
        ))
        .orderBy(asc(borrowerSupportReplies.sentAt));
    }),

  // F2: Mark replies as seen (borrower read-receipt)
  markRepliesSeen: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { updated: 0 };
      const tenantId = ctx.user.tenantId!;
      const now = Date.now();
      const result = await db.update(borrowerSupportReplies)
        .set({ seenAt: now })
        .where(and(
          eq(borrowerSupportReplies.requestId, input.requestId),
          eq(borrowerSupportReplies.tenantId, tenantId),
          sql`${borrowerSupportReplies.seenAt} IS NULL`,
        ));
      return { updated: (result as any)[0]?.affectedRows ?? 0 };
    }),

  // F1: Get SLA settings for current tenant
  getSlaSettings: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) return { slaWarnHours: 24, slaEscalateHours: 72, supportAutoCloseDays: 7 };
      const tenantId = ctx.user.tenantId!;
      const [s] = await db.select({
        slaWarnHours: tenantSettings.slaWarnHours,
        slaEscalateHours: tenantSettings.slaEscalateHours,
        supportAutoCloseDays: tenantSettings.supportAutoCloseDays,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      return s ?? { slaWarnHours: 24, slaEscalateHours: 72, supportAutoCloseDays: 7 };
    }),

  // F1: Update SLA settings
  updateSlaSettings: protectedProcedure
    .input(z.object({
      slaWarnHours: z.number().int().min(1).max(720),
      slaEscalateHours: z.number().int().min(1).max(720),
      supportAutoCloseDays: z.number().int().min(1).max(365),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      await db.update(tenantSettings)
        .set({
          slaWarnHours: input.slaWarnHours,
          slaEscalateHours: input.slaEscalateHours,
          supportAutoCloseDays: input.supportAutoCloseDays,
        })
        .where(eq(tenantSettings.tenantId, tenantId));
      return { success: true };
    }),

  // F4: Get statement history for a loan (admin)
  getStatementHistory: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId!;
      return db.select().from(borrowerStatements)
        .where(and(
          eq(borrowerStatements.loanId, input.loanId),
          eq(borrowerStatements.tenantId, tenantId),
        ))
        .orderBy(desc(borrowerStatements.generatedAt))
        .limit(50);
    }),

  // F4: Get statement history for borrower portal (public)
  getBorrowerStatementHistory: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select({
        id: borrowerStatements.id,
        s3Url: borrowerStatements.s3Url,
        generatedAt: borrowerStatements.generatedAt,
      }).from(borrowerStatements)
        .where(and(
          eq(borrowerStatements.loanId, session.loanId),
          eq(borrowerStatements.tenantId, session.tenantId),
        ))
        .orderBy(desc(borrowerStatements.generatedAt))
        .limit(20);
    }),

  // F9: Get activity feed for borrower portal (cursor-based pagination)
  getBorrowerActivityFeed: publicProcedure
    .input(z.object({
      token: z.string(),
      cursor: z.number().int().optional(), // createdAt timestamp cursor (exclusive upper bound)
      limit: z.number().int().min(1).max(50).default(10),
      eventCategory: z.enum(["all", "payment", "document", "modification", "support"]).default("all"),
    }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { items: [], nextCursor: null };
      const pageSize = input.limit + 1; // fetch one extra to detect next page
      // Map category to eventType prefixes
      const categoryPrefixMap: Record<string, string[]> = {
        payment: ["payment_recorded"],
        document: ["document_accepted", "document_rejected", "statement_downloaded"],
        modification: ["modification_approved", "modification_rejected"],
        support: ["support_reply"],
      };
      const allowedTypes = input.eventCategory !== "all" ? categoryPrefixMap[input.eventCategory] ?? [] : [];
      const conditions: Parameters<typeof and>[0][] = [
        eq(borrowerActivityLog.loanId, session.loanId),
        eq(borrowerActivityLog.tenantId, session.tenantId),
        ...(input.cursor != null ? [lt(borrowerActivityLog.createdAt, input.cursor)] : []),
        ...(allowedTypes.length > 0 ? [sql`${borrowerActivityLog.eventType} IN (${sql.join(allowedTypes.map(t => sql`${t}`), sql`, `)})`] : []),
      ];
      const rows = await db.select().from(borrowerActivityLog)
        .where(and(...conditions))
        .orderBy(desc(borrowerActivityLog.createdAt))
        .limit(pageSize);
      const hasMore = rows.length === pageSize;
      const items = hasMore ? rows.slice(0, input.limit) : rows;
      const nextCursor = hasMore ? items[items.length - 1]!.createdAt : null;
      return { items, nextCursor };
    }),

  // F8: Export support requests as CSV
  exportSupportRequestsCsv: protectedProcedure
    .input(z.object({
      status: z.enum(["all", "open", "in_progress", "resolved", "closed"]).default("all"),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      const whereClause = input.status === "all"
        ? eq(borrowerSupportRequests.tenantId, tenantId)
        : and(
            eq(borrowerSupportRequests.tenantId, tenantId),
            sql`${borrowerSupportRequests.status} = ${input.status}`,
          );
      const rows = await db.select({
        id: borrowerSupportRequests.id,
        loanNumber: loans.loanNumber,
        borrowerEmail: loans.borrowerEmail,
        requestType: borrowerSupportRequests.requestType,
        subject: borrowerSupportRequests.subject,
        status: borrowerSupportRequests.status,
        priority: borrowerSupportRequests.priority,
        createdAt: borrowerSupportRequests.createdAt,
        resolvedAt: borrowerSupportRequests.resolvedAt,
        resolutionNote: borrowerSupportRequests.resolutionNote,
      })
        .from(borrowerSupportRequests)
        .leftJoin(loans, eq(loans.id, borrowerSupportRequests.loanId))
        .where(whereClause)
        .orderBy(desc(borrowerSupportRequests.createdAt))
        .limit(5000);
      const header = "ID,Loan Number,Borrower Email,Type,Subject,Status,Priority,Submitted,Resolved,Resolution Note";
      const escape = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '\\"')}"` : s;
      };
      const csvRows = rows.map(r => [
        r.id,
        escape(r.loanNumber),
        escape(r.borrowerEmail),
        escape(r.requestType),
        escape(r.subject),
        escape(r.status),
        escape(r.priority),
        r.createdAt ? new Date(r.createdAt).toISOString() : "",
        r.resolvedAt ? new Date(r.resolvedAt).toISOString() : "",
        escape(r.resolutionNote),
      ].join(",")).join("\n");
      return { csv: header + "\n" + csvRows, count: rows.length };
    }),

  // B25-3: Admin — get all borrower documents expiring within N days across all loans
  getExpiringDocuments: protectedProcedure
    .input(z.object({
      withinDays: z.number().int().min(1).max(365).default(30),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      const now = Date.now();
      const cutoff = now + input.withinDays * 24 * 60 * 60 * 1000;
      const rows = await db.select({
        id: borrowerSubmittedDocs.id,
        loanId: borrowerSubmittedDocs.loanId,
        documentName: borrowerSubmittedDocs.documentName,
        documentType: borrowerSubmittedDocs.documentType,
        fileName: borrowerSubmittedDocs.fileName,
        status: borrowerSubmittedDocs.status,
        expiresAt: borrowerSubmittedDocs.expiresAt,
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
        borrowerEmail: loans.borrowerEmail,
      })
        .from(borrowerSubmittedDocs)
        .innerJoin(loans, eq(borrowerSubmittedDocs.loanId, loans.id))
        .where(and(
          eq(borrowerSubmittedDocs.tenantId, tenantId),
          sql`${borrowerSubmittedDocs.expiresAt} IS NOT NULL`,
          sql`${borrowerSubmittedDocs.expiresAt} <= ${cutoff}`,
          sql`${borrowerSubmittedDocs.status} = 'accepted'`,
        ))
        .orderBy(asc(borrowerSubmittedDocs.expiresAt))
        .limit(200);
      return rows;
    }),

  // ── exportActivityFeed: returns all activity log entries as a CSV string ────
  exportActivityFeed: publicProcedure
    .input(z.object({
      token:         z.string(),
      eventCategory: z.enum(["all", "payments", "documents", "modifications", "support"]).default("all"),
    }))
    .mutation(async ({ input }) => {
      const session = await validateBorrowerToken(input.token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const categoryMap: Record<string, string[]> = {
        payments:      ["payment_recorded"],
        documents:     ["document_accepted", "document_expiry_warning"],
        modifications: ["modification_approved", "modification_rejected"],
        support:       ["support_reply_received"],
      };

      const allEntries = await db.select({
        id:          borrowerActivityLog.id,
        eventType:   borrowerActivityLog.eventType,
        description: borrowerActivityLog.description,
        createdAt:   borrowerActivityLog.createdAt,
      })
        .from(borrowerActivityLog)
        .where(eq(borrowerActivityLog.loanId, session.loanId))
        .orderBy(desc(borrowerActivityLog.createdAt))
        .limit(1000);

      const filtered = input.eventCategory === "all"
        ? allEntries
        : allEntries.filter(e => (categoryMap[input.eventCategory] ?? []).includes(e.eventType ?? ""));

      // Build CSV
      const header = "Date,Event Type,Description";
      const csvRows = filtered.map(e => {
        const date = new Date(e.createdAt ?? 0).toISOString();
        const type = (e.eventType ?? "").replace(/,/g, " ");
        const descEscaped = (e.description ?? "").replace(/"/g, "'");
        return `${date},${type},"${descEscaped}"`;
      });
      const csv = [header, ...csvRows].join("\n");
      return { csv, count: filtered.length };
    }),

  // ── Batch 28: submitPaymentRequest ──────────────────────────────────────────
  submitPaymentRequest: publicProcedure
    .input(z.object({
      token:           z.string(),
      requestType:     z.enum(["make_payment", "payment_plan", "defer_payment", "payoff_quote", "other"]),
      requestedAmount: z.number().int().positive().optional(),
      preferredDate:   z.string().optional(),
      notes:           z.string().max(2000).optional(),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const now = Date.now();
      const labelMap: Record<string, string> = {
        make_payment:  "Payment Submission",
        payment_plan:  "Payment Plan Request",
        defer_payment: "Payment Deferral Request",
        payoff_quote:  "Payoff Quote Request",
        other:         "Payment Inquiry",
      };
      const subject = labelMap[input.requestType] ?? "Payment Request";
      const message = input.notes ?? `Borrower submitted a ${subject.toLowerCase()} via the portal.`;
      // Insert payment request row
      const insertResult = await db.insert(borrowerPaymentRequests).values({
        tenantId:        session.tenantId,
        loanId:          session.loanId,
        borrowerEmail:   session.email,
        requestType:     input.requestType,
        requestedAmount: input.requestedAmount ?? null,
        preferredDate:   input.preferredDate ?? null,
        notes:           input.notes ?? null,
        status:          "pending",
        createdAt:       now,
        updatedAt:       now,
      });
      const requestId = (insertResult as any)[0]?.insertId ?? null;
      // Auto-create a linked support ticket so lenders see it in the inbox
      const ticketResult = await db.insert(borrowerSupportRequests).values({
        tenantId:      session.tenantId,
        loanId:        session.loanId,
        borrowerEmail: session.email,
        requestType:   "payment",
        subject,
        message,
        status:        "open",
        priority:      "normal",
        createdAt:     now,
        updatedAt:     now,
      });
      const ticketId = (ticketResult as any)[0]?.insertId ?? null;
      if (requestId && ticketId) {
        await db.update(borrowerPaymentRequests)
          .set({ linkedSupportRequestId: ticketId })
          .where(eq(borrowerPaymentRequests.id, requestId));
      }
      // Notify lender
      const loan = await db.select({ loanNumber: loans.loanNumber })
        .from(loans).where(eq(loans.id, session.loanId)).limit(1).then(r => r[0]);
      notifyOwner({
        title:   `Payment Request — ${loan?.loanNumber ?? `Loan #${session.loanId}`}`,
        content: `Borrower ${session.email} submitted a ${subject.toLowerCase()}.${input.notes ? ` Note: "${input.notes.slice(0, 120)}"` : ""}`,
      }).catch(() => {});
      return { success: true, requestId };
    }),

  // ── Batch 28: getMyPaymentRequests ──────────────────────────────────────────
  getMyPaymentRequests: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(borrowerPaymentRequests)
        .where(and(
          eq(borrowerPaymentRequests.loanId, session.loanId),
          eq(borrowerPaymentRequests.tenantId, session.tenantId),
        ))
        .orderBy(desc(borrowerPaymentRequests.createdAt))
        .limit(50);
    }),

  // ── Batch 28: getNotificationPrefs ──────────────────────────────────────────
  getNotificationPrefs: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) return { paymentReminders: 1, docExpiryAlerts: 1, supportReplies: 1 };
      const [row] = await db.select().from(borrowerNotificationPrefs)
        .where(and(
          eq(borrowerNotificationPrefs.loanId, session.loanId),
          eq(borrowerNotificationPrefs.borrowerEmail, session.email),
        ))
        .limit(1);
      return row ?? { paymentReminders: 1, docExpiryAlerts: 1, supportReplies: 1 };
    }),

  // ── Batch 28: updateNotificationPrefs ───────────────────────────────────────
  updateNotificationPrefs: publicProcedure
    .input(z.object({
      token:            z.string(),
      paymentReminders: z.number().int().min(0).max(1),
      docExpiryAlerts:  z.number().int().min(0).max(1),
      supportReplies:   z.number().int().min(0).max(1),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const now = Date.now();
      const [existing] = await db.select({ id: borrowerNotificationPrefs.id })
        .from(borrowerNotificationPrefs)
        .where(and(
          eq(borrowerNotificationPrefs.loanId, session.loanId),
          eq(borrowerNotificationPrefs.borrowerEmail, session.email),
        ))
        .limit(1);
      if (existing) {
        await db.update(borrowerNotificationPrefs)
          .set({
            paymentReminders: input.paymentReminders,
            docExpiryAlerts:  input.docExpiryAlerts,
            supportReplies:   input.supportReplies,
            updatedAt:        now,
          })
          .where(eq(borrowerNotificationPrefs.id, existing.id));
      } else {
        await db.insert(borrowerNotificationPrefs).values({
          tenantId:         session.tenantId,
          loanId:           session.loanId,
          borrowerEmail:    session.email,
          paymentReminders: input.paymentReminders,
          docExpiryAlerts:  input.docExpiryAlerts,
          supportReplies:   input.supportReplies,
          updatedAt:        now,
        });
      }
      return { success: true };
    }),
  // ─── Batch 29: Lender review of payment requests ─────────────────────────────
  getPaymentRequests: protectedProcedure
    .input(z.object({
      tenantId: z.number().int().positive(),
      loanId:   z.number().int().positive().optional(),
      status:   z.string().optional(),
      limit:    z.number().int().min(1).max(100).default(50),
      offset:   z.number().int().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      if (!db) return { items: [], total: 0 };
      const conditions: any[] = [eq(borrowerPaymentRequests.tenantId, input.tenantId)];
      if (input.loanId) conditions.push(eq(borrowerPaymentRequests.loanId, input.loanId));
      if (input.status) conditions.push(eq(borrowerPaymentRequests.status, input.status));
      const [items, countRows] = await Promise.all([
        db.select().from(borrowerPaymentRequests)
          .where(and(...conditions))
          .orderBy(desc(borrowerPaymentRequests.createdAt))
          .limit(input.limit)
          .offset(input.offset),
        db.select({ total: sql<number>`COUNT(*)`.as("total") })
          .from(borrowerPaymentRequests)
          .where(and(...conditions)),
      ]);
      return { items, total: Number(countRows[0]?.total ?? 0) };
    }),

  reviewPaymentRequest: protectedProcedure
    .input(z.object({
      requestId:  z.number().int().positive(),
      tenantId:   z.number().int().positive(),
      action:     z.enum(["approve", "decline", "in_review", "complete"]),
      lenderNote: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const statusMap: Record<string, string> = {
        approve:   "approved",
        decline:   "declined",
        in_review: "in_review",
        complete:  "completed",
      };
      const newStatus = statusMap[input.action];
      const now = Date.now();
      const [existing] = await db
        .select({ id: borrowerPaymentRequests.id, borrowerEmail: borrowerPaymentRequests.borrowerEmail, loanId: borrowerPaymentRequests.loanId, requestType: borrowerPaymentRequests.requestType })
        .from(borrowerPaymentRequests)
        .where(and(
          eq(borrowerPaymentRequests.id, input.requestId),
          eq(borrowerPaymentRequests.tenantId, input.tenantId),
        ))
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Payment request not found." });
      const resolvedStatuses = ["approved", "declined", "completed"];
      await db.update(borrowerPaymentRequests)
        .set({
          status:           newStatus,
          lenderNote:       input.lenderNote ?? null,
          reviewedByUserId: ctx.user.id,
          reviewedAt:       now,
          updatedAt:        now,
          ...(resolvedStatuses.includes(newStatus) ? { resolvedAt: now } : {}),
        })
        .where(eq(borrowerPaymentRequests.id, input.requestId));
      try {
        await broadcastToBorrower(existing.loanId, {
          type:    "payment_request_reviewed",
          message: `Your ${existing.requestType.replace(/_/g, " ")} request has been ${newStatus}.`,
          status:  newStatus,
        });
      } catch (_) { /* non-fatal */ }
      // ─── Batch 30: Send status-update email to borrower on resolve ──────────
      const resolvedEmailStatuses = ["approved", "declined", "completed"];
      if (resolvedEmailStatuses.includes(newStatus) && existing.borrowerEmail) {
        try {
          const [bLoan] = await db
            .select({
              loanNumber:   loans.loanNumber,
              borrowerName: loans.borrowerName,
              portalToken:  loans.portalToken,
            })
            .from(loans)
            .where(eq(loans.id, existing.loanId))
            .limit(1);
          const [bBranding] = await db
            .select({
              companyName:  sql<string>`COALESCE(ts.companyName, t.name)`.as("companyName"),
              logoUrl:      sql<string>`COALESCE(ts.logoUrl, t.logoUrl)`.as("logoUrl"),
              primaryColor: sql<string>`COALESCE(ts.primaryColor, t.primaryColor)`.as("primaryColor"),
            })
            .from(tenants)
            .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
            .where(eq(tenants.id, input.tenantId))
            .limit(1);
          const portalBase = process.env.VITE_OAUTH_PORTAL_URL ?? "https://portal.lendautomate.com";
          const portalUrl  = bLoan?.portalToken
            ? `${portalBase}/portal?token=${bLoan.portalToken}`
            : portalBase;
          const { subject, html } = buildPaymentRequestStatusEmail({
            borrowerName:  bLoan?.borrowerName ?? "Borrower",
            lenderName:    bBranding?.companyName ?? "Your Lender",
            loanNumber:    bLoan?.loanNumber ?? String(existing.loanId),
            requestType:   existing.requestType,
            newStatus,
            lenderNote:    input.lenderNote ?? null,
            portalUrl,
            companyName:   bBranding?.companyName ?? "Your Lender",
            logoUrl:       bBranding?.logoUrl ?? undefined,
            primaryColor:  bBranding?.primaryColor ?? undefined,
          });
          await sendEmail({ to: existing.borrowerEmail, subject, html });
        } catch (_) { /* non-fatal — email failure must not block the mutation */ }
      }
      // ─── Batch 34: Insert borrower notification badge on status resolve ───────
      if (resolvedEmailStatuses.includes(newStatus)) {
        try {
          const notifTitles: Record<string, string> = {
            approved:  "Payment Request Approved",
            declined:  "Payment Request Declined",
            completed: "Payment Request Completed",
          };
          const notifBodies: Record<string, string> = {
            approved:  `Your ${existing.requestType.replace(/_/g, " ")} request has been approved.${input.lenderNote ? " Note: " + input.lenderNote : ""}`,
            declined:  `Your ${existing.requestType.replace(/_/g, " ")} request has been declined.${input.lenderNote ? " Note: " + input.lenderNote : ""}`,
            completed: `Your ${existing.requestType.replace(/_/g, " ")} request has been completed.${input.lenderNote ? " Note: " + input.lenderNote : ""}`,
          };
          await db.insert(borrowerNotifications).values({
            loanId:    existing.loanId,
            tenantId:  input.tenantId,
            type:      "payment_request_reviewed",
            title:     notifTitles[newStatus] ?? "Payment Request Update",
            body:      notifBodies[newStatus] ?? `Your request status: ${newStatus}.`,
            isRead:    false,
          });
        } catch (_) { /* non-fatal */ }
      }
      return { success: true, newStatus };
    }),

  // ─── Batch 29: Send re-engagement email to dark borrower ─────────────────────
  sendReEngagementEmail: protectedProcedure
    .input(z.object({
      tenantId:      z.number().int().positive(),
      loanId:        z.number().int().positive(),
      borrowerEmail: z.string().email(),
      borrowerName:  z.string().optional(),
      portalUrl:     z.string().url().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [branding] = await db
        .select({
          companyName:  sql<string>`COALESCE(ts.companyName, t.name)`.as("companyName"),
          logoUrl:      sql<string>`COALESCE(ts.logoUrl, t.logoUrl)`.as("logoUrl"),
          primaryColor: sql<string>`COALESCE(ts.primaryColor, t.primaryColor)`.as("primaryColor"),
        })
        .from(tenants)
        .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
        .where(eq(tenants.id, input.tenantId))
        .limit(1);
      const companyName  = branding?.companyName  ?? "Your Lender";
      const logoUrl      = branding?.logoUrl      ?? "";
      const primaryColor = branding?.primaryColor ?? "#1e3a5f";
      const portalUrl    = input.portalUrl        ?? "https://portal.example.com";
      const borrowerName = input.borrowerName     ?? "Borrower";
      const year = new Date().getFullYear();
      const logoHtml = logoUrl
        ? `<img src="${logoUrl}" alt="${companyName}" height="40" style="max-height:40px;display:block;margin:0 auto 8px;"/>`
        : "";
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:Arial,sans-serif;background:#f5f5f5;margin:0;padding:0;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
      <tr><td style="background:${primaryColor};padding:24px 32px;text-align:center;">${logoHtml}
        <span style="color:#ffffff;font-size:20px;font-weight:700;">${companyName}</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <h2 style="color:#1a1a1a;margin:0 0 16px;">We miss you, ${borrowerName}!</h2>
        <p style="color:#444;line-height:1.6;margin:0 0 16px;">It looks like you haven't logged into your borrower portal recently. Your portal gives you instant access to your loan details, payment schedule, documents, and more.</p>
        <p style="color:#444;line-height:1.6;margin:0 0 24px;">Click below to log back in and stay on top of your loan.</p>
        <div style="text-align:center;margin:0 0 24px;">
          <a href="${portalUrl}" style="background:${primaryColor};color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:6px;font-size:16px;font-weight:600;display:inline-block;">Access Your Portal</a>
        </div>
        <p style="color:#888;font-size:13px;margin:0;">If you have any questions, please contact us directly and we'll be happy to help.</p>
      </td></tr>
      <tr><td style="background:#f9f9f9;padding:16px 32px;text-align:center;border-top:1px solid #eee;">
        <p style="color:#aaa;font-size:12px;margin:0;">&copy; ${year} ${companyName}. This email was sent by your lender via LendAutomate.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
      await sendEmail({
        to:      input.borrowerEmail,
        subject: `${companyName}: We'd love to hear from you — log back into your portal`,
        html,
      });
      await db.insert(borrowerReengagementLog).values({
        tenantId:       input.tenantId,
        loanId:         input.loanId,
        borrowerEmail:  input.borrowerEmail,
        sentByUserId:   ctx.user.id,
        sentAt:         Date.now(),
        emailDelivered: 1,
      });
      return { success: true };
    }),

  // ─── Batch 31: Bulk re-engage all dark borrowers ────────────────────────────
  bulkReEngageBorrowers: protectedProcedure
    .input(z.object({
      tenantId:   z.number().int().positive(),
      borrowers:  z.array(z.object({
        loanId:        z.number().int().positive(),
        borrowerEmail: z.string().email(),
        borrowerName:  z.string().optional(),
        portalUrl:     z.string().url().optional(),
      })).min(1).max(200),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.tenantId! !== input.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [branding] = await db
        .select({
          companyName:  sql<string>`COALESCE(ts.companyName, t.name)`.as("companyName"),
          logoUrl:      sql<string>`COALESCE(ts.logoUrl, t.logoUrl)`.as("logoUrl"),
          primaryColor: sql<string>`COALESCE(ts.primaryColor, t.primaryColor)`.as("primaryColor"),
        })
        .from(tenants)
        .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
        .where(eq(tenants.id, input.tenantId))
        .limit(1);
      const portalBase = process.env.VITE_OAUTH_PORTAL_URL ?? "https://portal.lendautomate.com";
      const companyName  = branding?.companyName  ?? "Your Lender";
      const logoUrl      = branding?.logoUrl      ?? "";
      const primaryColor = branding?.primaryColor ?? "#1e3a5f";
      const year = new Date().getFullYear();
      let sent = 0, failed = 0;
      for (const b of input.borrowers) {
        try {
          const borrowerName = b.borrowerName ?? "Borrower";
          const portalUrl    = b.portalUrl ?? portalBase;
          const logoHtml = logoUrl
            ? `<img src="${logoUrl}" alt="${companyName}" height="40" style="max-height:40px;display:block;margin:0 auto 8px;"/>`
            : "";
          const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:Arial,sans-serif;background:#f5f5f5;margin:0;padding:0;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
      <tr><td style="background:${primaryColor};padding:24px 32px;text-align:center;">${logoHtml}
        <span style="color:#ffffff;font-size:20px;font-weight:700;">${companyName}</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <h2 style="color:#1a1a1a;margin:0 0 16px;">We miss you, ${borrowerName}!</h2>
        <p style="color:#444;line-height:1.6;margin:0 0 16px;">It looks like you haven't logged into your borrower portal recently. Your portal gives you instant access to your loan details, payment schedule, documents, and more.</p>
        <p style="color:#444;line-height:1.6;margin:0 0 24px;">Click below to log back in and stay on top of your loan.</p>
        <div style="text-align:center;margin:0 0 24px;">
          <a href="${portalUrl}" style="background:${primaryColor};color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:6px;font-size:16px;font-weight:600;display:inline-block;">Access Your Portal</a>
        </div>
        <p style="color:#888;font-size:13px;margin:0;">If you have any questions, please contact us directly and we'll be happy to help.</p>
      </td></tr>
      <tr><td style="background:#f9f9f9;padding:16px 32px;text-align:center;border-top:1px solid #eee;">
        <p style="color:#aaa;font-size:12px;margin:0;">&copy; ${year} ${companyName}. This email was sent by your lender via LendAutomate.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
          await sendEmail({
            to:      b.borrowerEmail,
            subject: `${companyName}: We'd love to hear from you — log back into your portal`,
            html,
          });
          await db.insert(borrowerReengagementLog).values({
            tenantId:       input.tenantId,
            loanId:         b.loanId,
            borrowerEmail:  b.borrowerEmail,
            sentByUserId:   ctx.user.id,
            sentAt:         Date.now(),
            emailDelivered: 1,
          });
          sent++;
        } catch (_) { failed++; }
      }
      return { sent, failed };
    }),

  // ─── Batch 31: Get payment requests with SLA daysOpen + isOverdue ────────────
  getPaymentRequestsWithSLA: protectedProcedure
    .input(z.object({
      loanId:   z.number().int().positive(),
      tenantId: z.number().int().positive(),
    }))
    .query(async ({ input, ctx }) => {
      if (ctx.user.tenantId! !== input.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) return [];
      // Fetch SLA threshold from tenant settings
      const [settings] = await db
        .select({ paymentRequestSlaDays: tenantSettings.paymentRequestSlaDays })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.tenantId))
        .limit(1);
      const slaDays = settings?.paymentRequestSlaDays ?? 3;
      const rows = await db
        .select()
        .from(borrowerPaymentRequests)
        .where(and(
          eq(borrowerPaymentRequests.loanId, input.loanId),
          eq(borrowerPaymentRequests.tenantId, input.tenantId),
        ))
        .orderBy(sql`${borrowerPaymentRequests.createdAt} DESC`)
        .limit(50);
      const now = Date.now();
      return rows.map(r => {
        const daysOpen = Math.floor((now - Number(r.createdAt)) / 86_400_000);
        const isOverdue = r.status === "pending" || r.status === "in_review"
          ? daysOpen >= slaDays
          : false;
        return { ...r, daysOpen, isOverdue, slaDays };
      });
    }),


  // ─── Batch 32: renewSession — extend borrower portal session expiry ──────────
  renewSession: publicProcedure
    .input(z.object({
      token: z.string().min(1),
      extendHours: z.number().int().min(1).max(72).default(8),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { borrowerSessions } = await import("../../drizzle/schema");
      const now = new Date();
      const newExpiry = new Date(now.getTime() + input.extendHours * 3_600_000);
      const [result] = await db
        .update(borrowerSessions)
        .set({ expiresAt: newExpiry })
        .where(and(
          eq(borrowerSessions.token, input.token),
          sql`${borrowerSessions.expiresAt} > NOW()`,
        ));
      const affected = (result as any)?.affectedRows ?? 0;
      if (affected === 0) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Session not found or already expired." });
      }
      // ─── Batch 33: write session_renewal audit log entry ──────────────────
      try {
        const { borrowerAccessLog } = await import("../../drizzle/schema");
        const sessionRow = await db.select().from(borrowerSessions)
          .where(eq(borrowerSessions.sessionToken, input.token)).limit(1);
        if (sessionRow[0]) {
          await db.insert(borrowerAccessLog).values({
            tenantId: sessionRow[0].tenantId,
            loanId: sessionRow[0].loanId,
            borrowerEmail: sessionRow[0].borrowerEmail,
            method: "session_renewal",
            loggedInAt: Date.now(),
          });
        }
      } catch (_) { /* non-fatal */ }
      return { expiresAtMs: newExpiry.getTime() };
    }),
  // ─── Batch 33: previewPaymentRequestEmail ────────────────────────────────────────
  // Fetches branding (companyName, logoUrl) and builds HTML preview
  previewPaymentRequestEmail: protectedProcedure
    .input(z.object({   requestId: z.number(),
      status: z.enum(["approved", "declined", "in_review", "completed"]),
      lenderNote: z.string().optional(),
    }))
    .query(async ({ input, ctx }) => {
      // Fetches branding: companyName, logoUrl from tenant settings
      const { db } = await import("../db");
      const { borrowerPaymentRequests, loans, tenantSettings: ts, tenants: tenantsTable } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const req = await db.select().from(borrowerPaymentRequests)
        .where(eq(borrowerPaymentRequests.id, input.requestId))
        .limit(1);
      if (!req[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Request not found" });
      const loan = await db.select().from(loans).where(eq(loans.id, req[0].loanId)).limit(1);
      const [tenantRow] = await db.select({ name: tenantsTable.name, logoUrl: tenantsTable.logoUrl, primaryColor: tenantsTable.primaryColor })
        .from(tenantsTable).where(eq(tenantsTable.id, ctx.user.tenantId!)).limit(1);
      const [brandSettings] = await db.select({
        borrowerPortalCompanyName: ts.borrowerPortalCompanyName,
        borrowerPortalLogoUrl: ts.borrowerPortalLogoUrl,
        borrowerPortalPrimaryColor: ts.borrowerPortalPrimaryColor,
      }).from(ts).where(eq(ts.tenantId, Number(ctx.user.tenantId!))).limit(1);
      const { buildPaymentRequestStatusEmail } = await import("../_core/emailBorrower");
      const html = buildPaymentRequestStatusEmail({
        borrowerName: req[0].borrowerName ?? "Borrower",
        loanNumber: loan[0]?.loanNumber ?? "",
        requestType: req[0].requestType,
        status: input.status,
        lenderNote: input.lenderNote ?? req[0].lenderNote ?? undefined,
        companyName: brandSettings?.borrowerPortalCompanyName ?? tenantRow?.name ?? "Your Lender",
        logoUrl: brandSettings?.borrowerPortalLogoUrl ?? tenantRow?.logoUrl ?? undefined,
        primaryColor: brandSettings?.borrowerPortalPrimaryColor ?? tenantRow?.primaryColor ?? "#2563eb",
      });
      return { html };
    }),

  // ─── Batch 33: scheduleReEngagementCampaign ──────────────────────────────
  scheduleReEngagementCampaign: protectedProcedure
    .input(z.object({
      scheduledForMs: z.number(),
      rangeDays: z.number().min(1).max(365).default(30),
    }))
    .mutation(async ({ input, ctx }) => {
      const { db } = await import("../db");
      const { scheduledReengagementCampaigns } = await import("../../drizzle/schema");
      await db.insert(scheduledReengagementCampaigns).values({
        tenantId: ctx.user.tenantId!,
        scheduledForMs: input.scheduledForMs,
        rangeDays: input.rangeDays,
        status: "pending",
        createdByUserId: ctx.user.id,
        createdAt: Date.now(),
      });
      return { success: true };
    }),

  // ─── Batch 33: getScheduledCampaigns ─────────────────────────────────────
  getScheduledCampaigns: protectedProcedure
    .query(async ({ ctx }) => {
      const { db } = await import("../db");
      const { scheduledReengagementCampaigns } = await import("../../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      const rows = await db.select().from(scheduledReengagementCampaigns)
        .where(eq(scheduledReengagementCampaigns.tenantId, Number(ctx.user.tenantId!)))
        .orderBy(desc(scheduledReengagementCampaigns.scheduledForMs))
        .limit(50);
      return rows;
    }),

  // ─── Batch 33: cancelScheduledCampaign ───────────────────────────────────
  cancelScheduledCampaign: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const { db } = await import("../db");
      const { scheduledReengagementCampaigns } = await import("../../drizzle/schema");
      const { eq, and } = await import("drizzle-orm");
      await db.update(scheduledReengagementCampaigns)
        .set({ status: "cancelled", cancelledAt: Date.now() })
        .where(and(
          eq(scheduledReengagementCampaigns.id, input.campaignId),
          eq(scheduledReengagementCampaigns.tenantId, Number(ctx.user.tenantId!)),
        ));
      return { success: true };
    }),

});