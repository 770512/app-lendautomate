/**
 * Investor Portal DB helpers — Sprint IP-1
 * Mirrors borrower.db.ts pattern exactly.
 * All queries are scoped to investorId + tenantId.
 */
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  investors,
  investorSessions,
  investorOtpCodes,
  investorAccessLog,
  tenants,
  tenantSettings,
} from "../../drizzle/schema";
import crypto from "crypto";

// ─── Session helpers ──────────────────────────────────────────────────────────

/**
 * Validate an investor session token.
 * Returns { investorId, tenantId } on success, null if expired/invalid.
 */
export async function validateInvestorToken(
  token: string
): Promise<{ investorId: number; tenantId: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const now = new Date();
  const [session] = await db
    .select({ investorId: investorSessions.investorId, tenantId: investorSessions.tenantId })
    .from(investorSessions)
    .where(and(eq(investorSessions.token, token), gte(investorSessions.expiresAt, now)))
    .limit(1);
  return session ?? null;
}

/**
 * Delete an investor session (logout).
 */
export async function deleteInvestorSession(token: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(investorSessions).where(eq(investorSessions.token, token));
}

// ─── OTP helpers ─────────────────────────────────────────────────────────────

/**
 * Create an OTP for an investor.
 * Rate-limited: max 3 OTPs per email in 10 minutes.
 * Returns the 6-digit code on success, null if rate-limited.
 */
export async function createInvestorOtp(
  investorId: number,
  tenantId: number,
  email: string
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;

  // Rate-limit: no more than 3 OTPs per email in the last 10 minutes
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const recentCodes = await db
    .select({ id: investorOtpCodes.id })
    .from(investorOtpCodes)
    .where(
      and(
        eq(investorOtpCodes.email, email.toLowerCase()),
        gte(investorOtpCodes.createdAt, tenMinutesAgo)
      )
    );
  if (recentCodes.length >= 3) return null;

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await db.insert(investorOtpCodes).values({
    investorId,
    tenantId,
    email: email.toLowerCase(),
    code,
    expiresAt,
  });
  return code;
}

/**
 * Verify an investor OTP.
 * Returns { investorId, tenantId } on success.
 * Returns { locked: true, lockedUntil } if brute-force locked.
 * Returns null on invalid/expired code.
 * Increments attempt counter; locks after 5 failed attempts (30 min).
 */
export async function verifyInvestorOtp(
  email: string,
  code: string
): Promise<
  | { investorId: number; tenantId: number }
  | { locked: true; lockedUntil: Date }
  | null
> {
  const db = await getDb();
  if (!db) return null;
  const now = new Date();

  const [otp] = await db
    .select()
    .from(investorOtpCodes)
    .where(
      and(
        eq(investorOtpCodes.email, email.toLowerCase()),
        gte(investorOtpCodes.expiresAt, now),
        sql`${investorOtpCodes.usedAt} IS NULL`,
        sql`${investorOtpCodes.attempts} < 5`
      )
    )
    .orderBy(sql`${investorOtpCodes.createdAt} DESC`)
    .limit(1);

  if (!otp) {
    // Check for active lockout
    const [lockedOtp] = await db
      .select({ lockedUntil: investorOtpCodes.lockedUntil })
      .from(investorOtpCodes)
      .where(
        and(
          eq(investorOtpCodes.email, email.toLowerCase()),
          sql`${investorOtpCodes.lockedUntil} IS NOT NULL`,
          gte(investorOtpCodes.lockedUntil, now)
        )
      )
      .orderBy(sql`${investorOtpCodes.createdAt} DESC`)
      .limit(1);
    if (lockedOtp) return { locked: true, lockedUntil: lockedOtp.lockedUntil as Date };
    return null;
  }

  if (otp.code !== code) {
    const newAttempts = otp.attempts + 1;
    const lockout =
      newAttempts >= 5
        ? { attempts: newAttempts, lockedUntil: new Date(Date.now() + 30 * 60 * 1000) }
        : { attempts: newAttempts };
    await db
      .update(investorOtpCodes)
      .set(lockout)
      .where(eq(investorOtpCodes.id, otp.id));
    return null;
  }

  // Mark as used
  await db
    .update(investorOtpCodes)
    .set({ usedAt: now })
    .where(eq(investorOtpCodes.id, otp.id));

  return { investorId: otp.investorId, tenantId: otp.tenantId };
}

// ─── Investor lookup ──────────────────────────────────────────────────────────

/**
 * Look up an investor by email within a tenant.
 * Used by requestOtp to validate the email before sending a code.
 */
export async function getInvestorByEmail(
  email: string,
  tenantId?: number
): Promise<{ id: number; tenantId: number; name: string; email: string } | null> {
  const db = await getDb();
  if (!db) return null;

  const conditions = [
    sql`LOWER(${investors.email}) = LOWER(${email.trim()})`,
    ...(tenantId ? [eq(investors.tenantId, tenantId)] : []),
  ];

  const [investor] = await db
    .select({
      id: investors.id,
      tenantId: investors.tenantId,
      name: investors.name,
      email: investors.email,
    })
    .from(investors)
    .where(and(...conditions))
    .limit(1);

  return investor ?? null;
}

/**
 * Get the full investor record by ID, scoped to tenant.
 */
export async function getInvestorSessionProfile(
  investorId: number,
  tenantId: number
) {
  const db = await getDb();
  if (!db) return null;
  const [investor] = await db
    .select()
    .from(investors)
    .where(and(eq(investors.id, investorId), eq(investors.tenantId, tenantId)))
    .limit(1);
  return investor ?? null;
}

// ─── Branding ─────────────────────────────────────────────────────────────────

/**
 * Returns investor portal branding for a tenant, falling back to tenant defaults.
 */
export async function getInvestorPortalBranding(tenantId: number) {
  const db = await getDb();
  if (!db) return null;

  const [tenant] = await db
    .select({
      name: tenants.name,
      logoUrl: tenants.logoUrl,
      primaryColor: tenants.primaryColor,
      secondaryColor: tenants.secondaryColor,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  const [settings] = await db
    .select({
      investorPortalEnabled: tenantSettings.investorPortalEnabled,
      investorPortalLogoUrl: tenantSettings.investorPortalLogoUrl,
      investorPortalPrimaryColor: tenantSettings.investorPortalPrimaryColor,
      investorPortalAccentColor: tenantSettings.investorPortalAccentColor,
      investorPortalCompanyName: tenantSettings.investorPortalCompanyName,
      investorPortalWelcomeMessage: tenantSettings.investorPortalWelcomeMessage,
      investorPortalSupportEmail: tenantSettings.investorPortalSupportEmail,
      investorPortalFooterText: tenantSettings.investorPortalFooterText,
      investorPortalCustomDomain: tenantSettings.investorPortalCustomDomain,
      investorPortalCustomDomainVerified: tenantSettings.investorPortalCustomDomainVerified,
      investorPortalCustomDomainTxtRecord: tenantSettings.investorPortalCustomDomainTxtRecord,
    })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);

  return {
    tenantId,
    logoUrl: settings?.investorPortalLogoUrl ?? tenant?.logoUrl ?? null,
    primaryColor: settings?.investorPortalPrimaryColor ?? tenant?.primaryColor ?? "#1e3a5f",
    accentColor:
      settings?.investorPortalAccentColor ??
      (tenant as { secondaryColor?: string | null } | undefined)?.secondaryColor ??
      "#0d9488",
    companyName:
      settings?.investorPortalCompanyName ?? tenant?.name ?? "Investor Portal",
    welcomeMessage: settings?.investorPortalWelcomeMessage ?? null,
    supportEmail: settings?.investorPortalSupportEmail ?? null,
    footerText: settings?.investorPortalFooterText ?? null,
    investorPortalEnabled: settings?.investorPortalEnabled ?? false,
    customDomain: settings?.investorPortalCustomDomain ?? null,
    customDomainVerified: settings?.investorPortalCustomDomainVerified ?? false,
    customDomainTxtRecord: settings?.investorPortalCustomDomainTxtRecord ?? null,
  };
}

/**
 * Resolve a tenant by its investor portal custom domain.
 * Used by getBranding when the frontend passes window.location.hostname.
 * Returns the tenantId if a verified custom domain matches, otherwise null.
 */
export async function resolveInvestorTenantByDomain(
  domain: string
): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select({ tenantId: tenantSettings.tenantId })
    .from(tenantSettings)
    .where(
      and(
        sql`LOWER(${tenantSettings.investorPortalCustomDomain}) = LOWER(${domain.trim()})`,
        eq(tenantSettings.investorPortalCustomDomainVerified, true)
      )
    )
    .limit(1);
  return row?.tenantId ?? null;
}

// ─── Access log ───────────────────────────────────────────────────────────────

export async function logInvestorAccess(params: {
  tenantId: number;
  investorId: number;
  investorEmail: string;
  investorName?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionToken?: string | null;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(investorAccessLog).values({
    tenantId: params.tenantId,
    investorId: params.investorId,
    investorEmail: params.investorEmail,
    investorName: params.investorName ?? null,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent ?? null,
    sessionToken: params.sessionToken ?? null,
    loggedInAt: Date.now(),
  });
}
