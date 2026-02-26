/**
 * Investor Portal Router — Sprint IP-1
 * Mirrors the borrower portal router pattern exactly.
 * Uses a separate session model (investor_sessions + investor_otp_codes).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  createInvestorOtp,
  verifyInvestorOtp,
  validateInvestorToken,
  deleteInvestorSession,
  getInvestorByEmail,
  getInvestorSessionProfile,
  getInvestorPortalBranding,
  logInvestorAccess,
} from "../investorPortal.db";
import { getInvestorPortalData } from "../funds.db";
import { getDb } from "../db";
import { tenants, tenantSettings, investorSessions } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import { sendEmail } from "../_core/email";
import { notifyOwner } from "../_core/notification";
import crypto from "crypto";

// ─── Session guard (mirrors requireBorrowerSession) ───────────────────────────

async function requireInvestorSession(token: string) {
  const session = await validateInvestorToken(token);
  if (!session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Session expired. Please log in again.",
    });
  }
  return session;
}

// ─── OTP email builder ────────────────────────────────────────────────────────

function buildInvestorOtpEmail(params: {
  investorName: string;
  code: string;
  brandColor: string;
  brandName: string;
  supportEmail?: string | null;
}): string {
  const { investorName, code, brandColor, brandName, supportEmail } = params;
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;background:#ffffff">
      <div style="background:${brandColor};padding:24px 32px;border-radius:8px 8px 0 0">
        <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:700">${brandName}</h1>
        <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:13px">Investor Portal</p>
      </div>
      <div style="padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <h2 style="color:#111827;margin:0 0 16px">Your Login Code</h2>
        <p style="color:#374151;margin:0 0 8px">Hi ${investorName},</p>
        <p style="color:#374151;margin:0 0 24px">Use the code below to access your investor portal. It expires in <strong>10 minutes</strong>.</p>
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
  `;
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const investorPortalRouter = router({
  /**
   * Public — returns default tenant info so the login page can load branding
   * without knowing the tenantId upfront.
   */
  getDefaultTenant: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return null;
    const [tenant] = await db
      .select({ id: tenants.id, name: tenants.name, logoUrl: tenants.logoUrl, primaryColor: tenants.primaryColor })
      .from(tenants)
      .limit(1);
    if (!tenant) return null;
    const [settings] = await db
      .select({ investorPortalEnabled: tenantSettings.investorPortalEnabled })
      .from(tenantSettings)
      .where(eq(tenantSettings.tenantId, tenant.id))
      .limit(1);
    return { ...tenant, investorPortalEnabled: settings?.investorPortalEnabled ?? false };
  }),

  /**
   * Public — returns investor portal branding for a given tenantId (or default tenant).
   */
  getBranding: publicProcedure
    .input(z.object({ tenantId: z.number().int().positive().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      let tenantId = input.tenantId;
      if (!tenantId) {
        const [t] = await db.select({ id: tenants.id }).from(tenants).limit(1);
        tenantId = t?.id;
      }
      if (!tenantId) return null;
      return getInvestorPortalBranding(tenantId);
    }),

  /**
   * Public — request an OTP for an investor email.
   * Validates the email against the investors table for this tenant.
   */
  requestOtp: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        tenantId: z.number().int().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Resolve tenantId
      let tenantId = input.tenantId;
      if (!tenantId) {
        const [t] = await db.select({ id: tenants.id }).from(tenants).limit(1);
        tenantId = t?.id;
      }
      if (!tenantId) throw new TRPCError({ code: "NOT_FOUND", message: "Portal not found." });

      // Check portal enabled
      const [settings] = await db
        .select({ investorPortalEnabled: tenantSettings.investorPortalEnabled })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      if (settings && settings.investorPortalEnabled === false) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "The investor portal is currently disabled. Please contact your fund manager.",
        });
      }

      // Validate investor email — always return success to avoid email enumeration
      const investor = await getInvestorByEmail(input.email, tenantId);
      if (!investor) {
        // Return success silently — do not reveal whether email exists
        return { success: true };
      }

      // Get branding for the email
      const branding = await getInvestorPortalBranding(tenantId);
      const brandColor = branding?.primaryColor ?? "#1e3a5f";
      const brandName = branding?.companyName ?? "Investor Portal";
      const supportEmail = branding?.supportEmail ?? null;

      // Create OTP (rate-limited)
      const code = await createInvestorOtp(investor.id, tenantId, input.email);
      if (!code) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many code requests. Please wait 10 minutes before requesting another.",
        });
      }

      // Send email
      const html = buildInvestorOtpEmail({
        investorName: investor.name ?? "Investor",
        code,
        brandColor,
        brandName,
        supportEmail,
      });
      await sendEmail({
        to: input.email,
        subject: `${brandName} — Your Login Code`,
        html,
      });

      return { success: true };
    }),

  /**
   * Public — verify OTP and create a session.
   * Returns session token on success.
   * Throws TOO_MANY_REQUESTS with lockedUntilMs in cause when locked.
   */
  verifyOtp: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        code: z.string().length(6),
        rememberMe: z.boolean().optional().default(false),
        ipAddress: z.string().max(45).optional(),
        userAgent: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const result = await verifyInvestorOtp(input.email, input.code);

      // Lockout response
      if (result && typeof result === "object" && "locked" in result) {
        const lockedUntilMs =
          result.lockedUntil instanceof Date
            ? result.lockedUntil.getTime()
            : Number(result.lockedUntil);
        const remainingMs = lockedUntilMs - Date.now();
        const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many failed attempts. Your account has been temporarily locked. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`,
          cause: { lockedUntilMs },
        });
      }

      if (!result) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid or expired code. Please request a new one.",
        });
      }

      // Create session
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const token = crypto.randomBytes(48).toString("hex");
      const ttlMs = input.rememberMe
        ? 30 * 24 * 60 * 60 * 1000 // 30 days
        : 24 * 60 * 60 * 1000; // 24 hours
      const expiresAt = new Date(Date.now() + ttlMs);

      await db.insert(investorSessions).values({
        investorId: result.investorId,
        tenantId: result.tenantId,
        token,
        expiresAt,
      });

      // Get investor profile for access log
      const investor = await getInvestorSessionProfile(result.investorId, result.tenantId);

      // Write access log
      await logInvestorAccess({
        tenantId: result.tenantId,
        investorId: result.investorId,
        investorEmail: input.email,
        investorName: investor?.name ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        sessionToken: token.slice(0, 16) + "...",
      });

      return {
        token,
        investorId: result.investorId,
        tenantId: result.tenantId,
        investorName: investor?.name ?? null,
      };
    }),

  /**
   * Public (token-authenticated) — returns the investor's own profile.
   */
  getMe: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireInvestorSession(input.token);
      const investor = await getInvestorSessionProfile(session.investorId, session.tenantId);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        id: investor.id,
        name: investor.name,
        email: investor.email,
        phone: investor.phone,
        tenantId: investor.tenantId,
        investorType: investor.investorType,
        status: investor.status,
      };
    }),

  /**
   * Public (token-authenticated) — returns full capital account data.
   * Calls the existing getInvestorPortalData helper.
   */
  getPortalData: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireInvestorSession(input.token);
      const data = await getInvestorPortalData(session.investorId, session.tenantId);
      if (!data) throw new TRPCError({ code: "NOT_FOUND", message: "Investor account not found." });
      return data;
    }),

  /**
   * Public (token-authenticated) — logout.
   */
  logout: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      await deleteInvestorSession(input.token);
      return { success: true };
    }),

  // ── LENDER-SIDE — branding management ────────────────────────────────────

  /**
   * Protected — lender updates investor portal branding.
   */
  updateBranding: protectedProcedure
    .input(
      z.object({
        investorPortalLogoUrl: z.string().url().nullable().optional(),
        investorPortalPrimaryColor: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .nullable()
          .optional(),
        investorPortalAccentColor: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .nullable()
          .optional(),
        investorPortalCompanyName: z.string().max(200).nullable().optional(),
        investorPortalWelcomeMessage: z.string().max(1000).nullable().optional(),
        investorPortalSupportEmail: z.string().email().nullable().optional(),
        investorPortalFooterText: z.string().max(500).nullable().optional(),
        investorPortalEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const update: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(input)) {
        if (v !== undefined) update[k] = v;
      }
      await db
        .update(tenantSettings)
        .set(update)
        .where(eq(tenantSettings.tenantId, tenantId));
      return { success: true };
    }),
});
