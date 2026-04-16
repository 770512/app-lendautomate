import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  brokers, brokerages, brokerPortalSessions, brokerDealSubmissions,
  brokerCommissions, dealBrokerAssignments, deals, tenants, tenantSettings,
  brokerActivityLog, brokerSubmissionAttachments, brokerPortalNotifications,
  commissionDisputes,
} from "../../drizzle/schema";
import { storagePut } from "../storage";
import { eq, and, or, desc, count, sum, sql, gte, lte, inArray, ne } from "drizzle-orm";
import { randomBytes } from "crypto";
import { sendEmail, getSiteUrl } from "../_core/email";
import { createDeal, generateLoanNumber } from "../deals.db";
import { logBrokerActivity } from "../broker-activity";

const SESSION_TTL_HOURS = 24;
// ─── Shared: send broker submission status email ──────────────────────────────
async function sendBrokerSubmissionEmail(opts: {
  broker: { email: string; firstName: string; statusEmailsOptOut?: boolean | null };
  tenant: { name?: string | null; logoUrl?: string | null; primaryColor?: string | null } | null;
  submission: { borrowerFirstName: string; borrowerLastName: string; loanAmount?: string | null };
  status: string;
  lenderNotes?: string | null;
  tenantSettings?: { brokerSubmissionEmailsEnabled?: boolean | null } | null;
}) {
  const { broker, tenant, submission, status, lenderNotes, tenantSettings } = opts;
  // Respect opt-out toggle (default enabled)
  if (tenantSettings?.brokerSubmissionEmailsEnabled === false) return;
  // Per-broker opt-out
  if (opts.broker.statusEmailsOptOut) return;
  const statusLabels: Record<string, string> = {
    under_review: "Under Review",
    approved: "Approved ✓",
    declined: "Declined",
    converted: "Converted to Loan",
    submitted: "Submitted",
  };
  const statusColors: Record<string, string> = {
    under_review: "#f59e0b",
    approved: "#16a34a",
    declined: "#dc2626",
    converted: "#7c3aed",
    submitted: "#3b82f6",
  };
  const label = statusLabels[status] ?? status;
  const color = statusColors[status] ?? "#1e3a5f";
  const tenantName = tenant?.name ?? "LendAutomate";
  const tenantColor = (tenant as any)?.primaryColor ?? "#1e3a5f";
  try {
    await sendEmail({
      to: broker.email,
      subject: `Deal Submission Update: ${label} — ${tenantName}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
          <div style="text-align:center;margin-bottom:24px">
            ${(tenant as any)?.logoUrl ? `<img src="${(tenant as any).logoUrl}" alt="${tenantName}" style="height:40px;object-fit:contain" />` : `<h2 style="color:${tenantColor};margin:0">${tenantName}</h2>`}
          </div>
          <h1 style="font-size:20px;font-weight:700;color:#111;margin-bottom:8px">Deal Submission Update</h1>
          <p style="color:#555;margin-bottom:16px">Hi ${broker.firstName}, your deal submission for <strong>${submission.borrowerFirstName} ${submission.borrowerLastName}</strong> has been updated.</p>
          <div style="background:#f8fafc;border-left:4px solid ${color};padding:16px 20px;border-radius:4px;margin-bottom:20px">
            <p style="margin:0;font-size:15px">Status: <strong style="color:${color}">${label}</strong></p>
            ${submission.loanAmount ? `<p style="margin:4px 0 0;color:#666;font-size:13px">Loan Amount: $${Number(submission.loanAmount).toLocaleString()}</p>` : ""}
            ${lenderNotes ? `<p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Lender Notes:</strong> ${lenderNotes}</p>` : ""}
          </div>
          <p style="color:#888;font-size:12px">Log in to your broker portal to view full details.</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
          <p style="color:#aaa;font-size:11px;text-align:center">${tenantName} · Broker Portal</p>
        </div>`,
    });
  } catch (e) {
    console.error("[BrokerPortal] Failed to send status update email:", e);
  }
}



// ─── Middleware: validate broker portal session ───────────────────────────────
async function validateBrokerSession(token: string) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
  const [session] = await db
    .select()
    .from(brokerPortalSessions)
    .where(eq(brokerPortalSessions.token, token))
    .limit(1);
  if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid session" });
  if (new Date(session.expiresAt) < new Date()) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
  }
  const [broker] = await db.select().from(brokers).where(eq(brokers.id, session.brokerId)).limit(1);
  if (!broker || broker.status !== "active") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Broker account is inactive." });
  }
  return { session, broker };
}

export const brokerPortalRouter = router({
  // ─── Auth: request magic-link login email ────────────────────────────────
  requestLogin: publicProcedure
    .input(z.object({ email: z.string().email(), tenantSubdomain: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [broker] = await db
        .select()
        .from(brokers)
        .where(eq(brokers.email, input.email.toLowerCase()))
        .limit(1);
      // Always return success to prevent email enumeration
      if (!broker || broker.status !== "active") return { sent: true };
      // Check portal is enabled for tenant
      const [settings] = await db
        .select({ borrowerPortalEnabled: tenantSettings.borrowerPortalEnabled })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, broker.tenantId))
        .limit(1);
      // Generate magic-link token
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
      await db.insert(brokerPortalSessions).values({
        brokerId: broker.id,
        tenantId: broker.tenantId,
        token,
        expiresAt,
      });
      // Get tenant branding
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, broker.tenantId)).limit(1);
      const siteUrl = await getSiteUrl();
      const loginUrl = `${siteUrl}/broker-portal/login?token=${token}`;
      // Send magic-link email
      try {
        await sendEmail({
          to: broker.email,
          subject: `Your login link — ${tenant?.name ?? "LendAutomate"}`,
          html: `
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
              <div style="text-align:center;margin-bottom:24px">
                ${tenant?.logoUrl ? `<img src="${tenant.logoUrl}" alt="${tenant.name}" style="height:40px;object-fit:contain" />` : `<h2 style="color:${tenant?.primaryColor ?? '#1e3a5f'};margin:0">${tenant?.name ?? 'LendAutomate'}</h2>`}
              </div>
              <h1 style="font-size:20px;font-weight:700;color:#111;margin-bottom:8px">Your Broker Portal Login Link</h1>
              <p style="color:#555;margin-bottom:24px">Hi ${broker.firstName}, click the button below to log in to your broker portal. This link expires in ${SESSION_TTL_HOURS} hours.</p>
              <div style="text-align:center;margin-bottom:24px">
                <a href="${loginUrl}" style="background:${tenant?.primaryColor ?? '#1e3a5f'};color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;font-size:15px">Log In to Broker Portal</a>
              </div>
              <p style="color:#888;font-size:12px">If you didn't request this, you can safely ignore this email.</p>
              <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
              <p style="color:#aaa;font-size:11px;text-align:center">${tenant?.name ?? 'LendAutomate'} · Broker Portal</p>
            </div>`,
        });
      } catch (e) {
        console.error("[BrokerPortal] Failed to send login email:", e);
      }
      return { sent: true };
    }),

  // ─── Auth: validate token (used after clicking magic link) ───────────────
  validateToken: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [brokerage] = broker.brokerageId
        ? await db.select().from(brokerages).where(eq(brokerages.id, broker.brokerageId)).limit(1)
        : [null];
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, broker.tenantId)).limit(1);
      return {
        broker: {
          id: broker.id,
          firstName: broker.firstName,
          lastName: broker.lastName,
          email: broker.email,
          nmlsId: broker.nmlsId,
          licenseNumber: broker.licenseNumber,
          licenseExpiryDate: broker.licenseExpiryDate,
          stateProvince: broker.stateProvince,
          brokerage: brokerage ? { id: brokerage.id, name: brokerage.name } : null,
        },
        tenant: {
          name: tenant?.name,
          logoUrl: tenant?.logoUrl,
          primaryColor: tenant?.primaryColor,
        },
      };
    }),

  // ─── Auth: logout ─────────────────────────────────────────────────────────
  logout: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) return { ok: true };
      await db.delete(brokerPortalSessions).where(eq(brokerPortalSessions.token, input.token));
      return { ok: true };
    }),

  // ─── Dashboard summary ────────────────────────────────────────────────────
  getDashboard: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [submissionStats] = await db
        .select({
          total: count(),
          submitted: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'submitted' THEN 1 ELSE 0 END)`,
          approved: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'approved' THEN 1 ELSE 0 END)`,
          converted: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'converted' THEN 1 ELSE 0 END)`,
        })
        .from(brokerDealSubmissions)
        .where(eq(brokerDealSubmissions.brokerId, broker.id));
      const [commissionStats] = await db
        .select({
          totalPaid: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)) ELSE 0 END)`,
          totalPending: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)) ELSE 0 END)`,
        })
        .from(brokerCommissions)
        .where(eq(brokerCommissions.brokerId, broker.id));
      const recentSubmissions = await db
        .select()
        .from(brokerDealSubmissions)
        .where(eq(brokerDealSubmissions.brokerId, broker.id))
        .orderBy(desc(brokerDealSubmissions.createdAt))
        .limit(5);
      return {
        submissions: {
          total: Number(submissionStats?.total ?? 0),
          submitted: Number(submissionStats?.submitted ?? 0),
          approved: Number(submissionStats?.approved ?? 0),
          converted: Number(submissionStats?.converted ?? 0),
        },
        commissions: {
          totalPaid: Number(commissionStats?.totalPaid ?? 0),
          totalPending: Number(commissionStats?.totalPending ?? 0),
        },
        recentSubmissions,
      };
    }),

  // ─── Deal Submissions: list ───────────────────────────────────────────────
  listSubmissions: publicProcedure
    .input(z.object({ token: z.string(), status: z.string().optional(), page: z.number().default(1) }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const limit = 20;
      const offset = (input.page - 1) * limit;
      const conditions = [eq(brokerDealSubmissions.brokerId, broker.id)];
      if (input.status && input.status !== "all") {
        conditions.push(eq(brokerDealSubmissions.status, input.status as any));
      } else if (!input.status) {
        // By default, exclude drafts (they have their own tab)
        conditions.push(ne(brokerDealSubmissions.status, "draft"));
      }
      const rows = await db
        .select()
        .from(brokerDealSubmissions)
        .where(and(...conditions))
        .orderBy(desc(brokerDealSubmissions.createdAt))
        .limit(limit)
        .offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(brokerDealSubmissions).where(and(...conditions));
      return { data: rows, total: Number(total), page: input.page, limit };
    }),

  // ─── Deal Submissions: create ─────────────────────────────────────────────
  createSubmission: publicProcedure
    .input(z.object({
      token: z.string(),
      draftId: z.number().optional(),
      borrowerFirstName: z.string().min(1),
      borrowerLastName: z.string().min(1),
      borrowerEmail: z.string().email().optional(),
      borrowerPhone: z.string().optional(),
      propertyAddress: z.string().optional(),
      propertyCity: z.string().optional(),
      propertyState: z.string().optional(),
      propertyZip: z.string().optional(),
      propertyType: z.string().optional(),
      loanAmount: z.number().positive().optional(),
      loanPurpose: z.string().optional(),
      productType: z.string().optional(),
      ltv: z.number().min(0).max(100).optional(),
      creditScore: z.number().min(300).max(850).optional(),
      brokerNotes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { token, draftId, ...data } = input;
      const { broker } = await validateBrokerSession(token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const values = {
        tenantId: broker.tenantId,
        brokerId: broker.id,
        status: "submitted" as const,
        borrowerFirstName: data.borrowerFirstName,
        borrowerLastName: data.borrowerLastName,
        borrowerEmail: data.borrowerEmail,
        borrowerPhone: data.borrowerPhone,
        propertyAddress: data.propertyAddress,
        propertyCity: data.propertyCity,
        propertyState: data.propertyState,
        propertyZip: data.propertyZip,
        propertyType: data.propertyType,
        loanAmount: data.loanAmount ? String(data.loanAmount) : undefined,
        loanPurpose: data.loanPurpose,
        productType: data.productType,
        ltv: data.ltv ? String(data.ltv) : undefined,
        creditScore: data.creditScore,
        brokerNotes: data.brokerNotes,
      };
      // If we have a draftId, update that record instead of inserting a new one
      if (draftId) {
        const [existing] = await db.select({ id: brokerDealSubmissions.id })
          .from(brokerDealSubmissions)
          .where(and(eq(brokerDealSubmissions.id, draftId), eq(brokerDealSubmissions.brokerId, broker.id)));
        if (existing) {
          await db.update(brokerDealSubmissions).set(values).where(eq(brokerDealSubmissions.id, draftId));
          return { id: draftId, success: true };
        }
      }
      const [result] = await db.insert(brokerDealSubmissions).values(values);
      return { id: (result as any).insertId, success: true };
    }),

  // ─── Deal Submissions: save draft ─────────────────────────────────────────
  saveDraft: publicProcedure
    .input(z.object({
      token: z.string(),
      draftId: z.number().optional(),
      borrowerFirstName: z.string().min(1),
      borrowerLastName: z.string().min(1),
      borrowerEmail: z.string().email().optional(),
      borrowerPhone: z.string().optional(),
      propertyAddress: z.string().optional(),
      propertyCity: z.string().optional(),
      propertyState: z.string().optional(),
      propertyZip: z.string().optional(),
      propertyType: z.string().optional(),
      loanAmount: z.number().positive().optional(),
      loanPurpose: z.string().optional(),
      productType: z.string().optional(),
      ltv: z.number().min(0).max(100).optional(),
      creditScore: z.number().min(300).max(850).optional(),
      brokerNotes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { token, draftId, ...data } = input;
      const { broker } = await validateBrokerSession(token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const values = {
        tenantId: broker.tenantId,
        brokerId: broker.id,
        status: "draft" as const,
        borrowerFirstName: data.borrowerFirstName,
        borrowerLastName: data.borrowerLastName,
        borrowerEmail: data.borrowerEmail,
        borrowerPhone: data.borrowerPhone,
        propertyAddress: data.propertyAddress,
        propertyCity: data.propertyCity,
        propertyState: data.propertyState,
        propertyZip: data.propertyZip,
        propertyType: data.propertyType,
        loanAmount: data.loanAmount ? String(data.loanAmount) : undefined,
        loanPurpose: data.loanPurpose,
        productType: data.productType,
        ltv: data.ltv ? String(data.ltv) : undefined,
        creditScore: data.creditScore,
        brokerNotes: data.brokerNotes,
      };
      // If we have a draftId, update that record instead of inserting a new one
      if (draftId) {
        const [existing] = await db.select({ id: brokerDealSubmissions.id })
          .from(brokerDealSubmissions)
          .where(and(eq(brokerDealSubmissions.id, draftId), eq(brokerDealSubmissions.brokerId, broker.id), eq(brokerDealSubmissions.status, "draft")));
        if (existing) {
          await db.update(brokerDealSubmissions).set(values).where(eq(brokerDealSubmissions.id, draftId));
          return { id: draftId, success: true };
        }
      }
      const [result] = await db.insert(brokerDealSubmissions).values(values);
      return { id: (result as any).insertId, success: true };
    }),

  // ─── Commissions: list ────────────────────────────────────────────────────
  listCommissions: publicProcedure
    .input(z.object({ token: z.string(), page: z.number().default(1) }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const limit = 20;
      const offset = (input.page - 1) * limit;
      const rows = await db
        .select({
          id: brokerCommissions.id,
          amount: brokerCommissions.commissionAmount,
          status: brokerCommissions.status,
          commissionType: brokerCommissions.commissionType,
          rateValue: brokerCommissions.commissionRateValue,
          paidAt: brokerCommissions.paidAt,
          createdAt: brokerCommissions.createdAt,
          loanNumber: deals.loanNumber,
          borrowerFirst: deals.borrowerFirstName,
          borrowerLast: deals.borrowerLastName,
          loanAmount: deals.loanAmount,
        })
        .from(brokerCommissions)
        .leftJoin(deals, eq(brokerCommissions.dealId, deals.id))
        .where(eq(brokerCommissions.brokerId, broker.id))
        .orderBy(desc(brokerCommissions.createdAt))
        .limit(limit)
        .offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(brokerCommissions).where(eq(brokerCommissions.brokerId, broker.id));
      return { data: rows, total: Number(total), page: input.page, limit };
    }),

  // ─── Leaderboard ──────────────────────────────────────────────────────────
  getLeaderboard: publicProcedure
    .input(z.object({ token: z.string(), period: z.enum(["ytd", "mtd", "all"]).default("ytd") }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const now = new Date();
      let since: Date | null = null;
      if (input.period === "ytd") since = new Date(now.getFullYear(), 0, 1);
      else if (input.period === "mtd") since = new Date(now.getFullYear(), now.getMonth(), 1);
      const conditions = [eq(brokerCommissions.tenantId, broker.tenantId), eq(brokerCommissions.status, "PAID")];
      if (since) conditions.push(gte(brokerCommissions.paidAt, since));
      const rows = await db
        .select({
          brokerId: brokerCommissions.brokerId,
          firstName: brokers.firstName,
          lastName: brokers.lastName,
          brokerageName: brokerages.name,
          totalPaid: sql<number>`SUM(CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)))`,
          dealCount: count(),
        })
        .from(brokerCommissions)
        .leftJoin(brokers, eq(brokerCommissions.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .groupBy(brokerCommissions.brokerId, brokers.firstName, brokers.lastName, brokerages.name)
        .orderBy(desc(sql`SUM(CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)))`))
        .limit(20);
      return rows.map((r, i) => ({
        rank: i + 1,
        brokerId: r.brokerId,
        name: `${r.firstName} ${r.lastName}`,
        brokerageName: r.brokerageName,
        totalPaid: Number(r.totalPaid ?? 0),
        dealCount: Number(r.dealCount ?? 0),
        isCurrentBroker: r.brokerId === broker.id,
      }));
    }),

  // ─── Lender-side: list all submissions for review ─────────────────────────
  listAllSubmissions: protectedProcedure
    .input(z.object({ status: z.string().optional(), page: z.number().default(1), search: z.string().optional(), emailOptOut: z.enum(["enabled", "disabled"]).optional() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const limit = 25;
      const offset = (input.page - 1) * limit;
      const conditions = [
        eq(brokerDealSubmissions.tenantId, tenantId),
        // Never show broker drafts to admins — only submitted/reviewed/etc.
        sql`${brokerDealSubmissions.status} != 'draft'`,
      ];
      if (input.status && input.status !== "all") {
        conditions.push(eq(brokerDealSubmissions.status, input.status as any));
      }
      if (input.search && input.search.trim()) {
        const term = `%${input.search.trim()}%`;
        conditions.push(
          or(
            sql`${brokerDealSubmissions.borrowerFirstName} LIKE ${term}`,
            sql`${brokerDealSubmissions.borrowerLastName} LIKE ${term}`,
            sql`CONCAT(${brokerDealSubmissions.borrowerFirstName}, ' ', ${brokerDealSubmissions.borrowerLastName}) LIKE ${term}`,
            sql`${brokerDealSubmissions.propertyAddress} LIKE ${term}`,
            sql`${brokers.firstName} LIKE ${term}`,
            sql`${brokers.lastName} LIKE ${term}`,
            sql`CONCAT(${brokers.firstName}, ' ', ${brokers.lastName}) LIKE ${term}`,
          )!
        );
      }
      if (input.emailOptOut === "enabled") conditions.push(eq(brokers.statusEmailsOptOut, false));
      if (input.emailOptOut === "disabled") conditions.push(eq(brokers.statusEmailsOptOut, true));
      const rows = await db
        .select({
          id: brokerDealSubmissions.id,
          status: brokerDealSubmissions.status,
          dealId: brokerDealSubmissions.dealId,
          brokerId: brokerDealSubmissions.brokerId,
          borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
          borrowerLastName: brokerDealSubmissions.borrowerLastName,
          borrowerEmail: brokerDealSubmissions.borrowerEmail,
          loanAmount: brokerDealSubmissions.loanAmount,
          propertyAddress: brokerDealSubmissions.propertyAddress,
          propertyCity: brokerDealSubmissions.propertyCity,
          propertyState: brokerDealSubmissions.propertyState,
          productType: brokerDealSubmissions.productType,
          ltv: brokerDealSubmissions.ltv,
          createdAt: brokerDealSubmissions.createdAt,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          brokerageName: brokerages.name,
          brokerStatusEmailsOptOut: brokers.statusEmailsOptOut,
        })
        .from(brokerDealSubmissions)
        .leftJoin(brokers, eq(brokerDealSubmissions.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .orderBy(desc(brokerDealSubmissions.createdAt))
        .limit(limit)
        .offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(brokerDealSubmissions).where(and(...conditions));
      return { data: rows, total: Number(total), page: input.page, limit };
    }),

    // ─── Lender-side: export all matching submissions as CSV data ──────────────
  exportSubmissions: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      search: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions = [
        eq(brokerDealSubmissions.tenantId, tenantId),
        sql`${brokerDealSubmissions.status} != 'draft'`,
      ];
      if (input.status && input.status !== "all") {
        conditions.push(eq(brokerDealSubmissions.status, input.status as any));
      }
      if (input.search && input.search.trim()) {
        const term = `%${input.search.trim()}%`;
        conditions.push(
          or(
            sql`${brokerDealSubmissions.borrowerFirstName} LIKE ${term}`,
            sql`${brokerDealSubmissions.borrowerLastName} LIKE ${term}`,
            sql`CONCAT(${brokerDealSubmissions.borrowerFirstName}, ' ', ${brokerDealSubmissions.borrowerLastName}) LIKE ${term}`,
            sql`${brokerDealSubmissions.propertyAddress} LIKE ${term}`,
            sql`${brokers.firstName} LIKE ${term}`,
            sql`${brokers.lastName} LIKE ${term}`,
            sql`CONCAT(${brokers.firstName}, ' ', ${brokers.lastName}) LIKE ${term}`,
          )!
        );
      }
      const rows = await db
        .select({
          id: brokerDealSubmissions.id,
          status: brokerDealSubmissions.status,
          borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
          borrowerLastName: brokerDealSubmissions.borrowerLastName,
          borrowerEmail: brokerDealSubmissions.borrowerEmail,
          borrowerPhone: brokerDealSubmissions.borrowerPhone,
          loanAmount: brokerDealSubmissions.loanAmount,
          productType: brokerDealSubmissions.productType,
          propertyAddress: brokerDealSubmissions.propertyAddress,
          propertyCity: brokerDealSubmissions.propertyCity,
          propertyState: brokerDealSubmissions.propertyState,
          ltv: brokerDealSubmissions.ltv,
          lenderNotes: brokerDealSubmissions.lenderNotes,
          createdAt: brokerDealSubmissions.createdAt,
          reviewedAt: brokerDealSubmissions.reviewedAt,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          brokerageName: brokerages.name,
        })
        .from(brokerDealSubmissions)
        .leftJoin(brokers, eq(brokerDealSubmissions.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .orderBy(desc(brokerDealSubmissions.createdAt))
        .limit(5000);
      return rows;
    }),
  // ─── Lender-side: get single submission detail ───────────────────────
  getSubmissionDetail: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [row] = await db
        .select()
        .from(brokerDealSubmissions)
        .where(and(eq(brokerDealSubmissions.id, input.id), eq(brokerDealSubmissions.tenantId, tenantId)))
        .limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      const [broker] = await db.select().from(brokers).where(eq(brokers.id, row.brokerId)).limit(1);
      return { ...row, broker };
    }),
  // ─── Lender-side: update submission status + email notification ──────────
  updateSubmissionStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["under_review", "approved", "declined", "converted"]),
      lenderNotes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch submission + broker for email
      const [submission] = await db
        .select()
        .from(brokerDealSubmissions)
        .where(and(eq(brokerDealSubmissions.id, input.id), eq(brokerDealSubmissions.tenantId, tenantId)))
        .limit(1);
      if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
      const [broker] = await db.select().from(brokers).where(eq(brokers.id, submission.brokerId)).limit(1);
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      // Update status
      await db
        .update(brokerDealSubmissions)
        .set({ status: input.status, lenderNotes: input.lenderNotes, reviewedByUserId: ctx.user.id, reviewedAt: new Date() })
        .where(and(eq(brokerDealSubmissions.id, input.id), eq(brokerDealSubmissions.tenantId, tenantId)));
      // Auto-create Deal when converting, if not already linked
      if (input.status === "converted" && !submission.dealId) {
        try {
          const loanNumber = generateLoanNumber(tenantId);
          const dealId = await createDeal({
            tenantId,
            loanNumber,
            borrowerFirstName: submission.borrowerFirstName,
            borrowerLastName: submission.borrowerLastName,
            borrowerEmail: submission.borrowerEmail ?? null,
            borrowerPhone: submission.borrowerPhone ?? null,
            borrowerCompany: null,
            coBorrowerName: null,
            propertyAddress: submission.propertyAddress ?? null,
            propertyCity: submission.propertyCity ?? null,
            propertyState: submission.propertyState ?? null,
            propertyZip: submission.propertyZip ?? null,
            propertyType: submission.propertyType ?? null,
            propertyValue: null,
            productType: submission.productType ?? "bridge",
            loanPurpose: submission.loanPurpose ?? null,
            loanAmount: String(submission.loanAmount ?? "0"),
            interestRate: null,
            termMonths: null,
            amortizationMonths: null,
            ltv: submission.ltv ? String(submission.ltv) : null,
            arv: null,
            arvLtv: null,
            originationFee: null,
            originationFeePercent: null,
            processingFee: null,
            paymentType: null,
            prepaymentPenalty: null,
            prepaymentMonths: null,
            jurisdiction: null,
            currency: "USD",
            constructionBudget: null,
            numberOfDraws: null,
            rehabBudget: null,
            creditScore: submission.creditScore ?? null,
            targetCloseDate: null,
            stage: "application",
            assignedLO: null,
            assignedUW: null,
            leadId: null,
          });
          // Link the deal back to the submission
          await db
            .update(brokerDealSubmissions)
            .set({ dealId })
            .where(eq(brokerDealSubmissions.id, input.id));
          // Assign broker to the new deal
          await db.insert(dealBrokerAssignments).values({
            tenantId,
            dealId,
            brokerId: submission.brokerId,
            feeType: "PERCENT",
            feeValue: "0",
            overrideFlag: false,
          });
        } catch (e) {
          console.error("[BrokerPortal] Failed to auto-create deal from submission:", e);
        }
      }
      // Send email notification to broker
      if (broker?.email) {
        const [settings] = await db.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
          .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
        await sendBrokerSubmissionEmail({ broker, tenant, submission, status: input.status, lenderNotes: input.lenderNotes, tenantSettings: settings });
      }
      // Log activity
      try {
        const statusDescriptions: Record<string, string> = {
          under_review: "Submission moved to Under Review",
          approved: "Submission approved by lender",
          declined: "Submission declined by lender",
          converted: "Submission converted to a Deal",
        };
        await logBrokerActivity({
          tenantId,
          brokerId: submission.brokerId,
          eventType: "status_changed",
          description: `${statusDescriptions[input.status] ?? `Status changed to ${input.status}`} — ${submission.borrowerFirstName} ${submission.borrowerLastName}${input.lenderNotes ? ` (Note: ${input.lenderNotes})` : ""}`,
          actorType: "lender",
          actorId: ctx.user.id,
          actorName: (ctx.user as any).name ?? (ctx.user as any).email,
          metadata: { submissionId: input.id, newStatus: input.status },
        });
      } catch (e) {
        console.error("[BrokerPortal] Failed to log activity:", e);
      }
      // Create in-app notification for broker
      try {
        const notifTitles: Record<string, string> = {
          under_review: "Your submission is under review",
          approved: "Your submission has been approved!",
          declined: "Your submission has been declined",
          converted: "Your submission has been converted to a deal!",
        };
        await db.insert(brokerPortalNotifications).values({
          brokerId: submission.brokerId,
          tenantId,
          submissionId: input.id,
          type: "status_update",
          title: notifTitles[input.status] ?? `Status updated to ${input.status}`,
          body: `Your deal submission for ${submission.borrowerFirstName} ${submission.borrowerLastName} has been updated.${input.lenderNotes ? ` Lender note: ${input.lenderNotes}` : ""}`,
        });
      } catch (e) {
        console.error("[BrokerPortal] Failed to create notification:", e);
      }
      return { success: true };
    }),
  // ─── Broker portal: commission statement data for PDF export ─────────────
  getCommissionStatementData: publicProcedure
    .input(z.object({
      token: z.string(),
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions: ReturnType<typeof eq>[] = [
        eq(brokerCommissions.brokerId, broker.id),
        eq(brokerCommissions.status, "PAID"),
      ];
      if (input.fromDate) conditions.push(gte(brokerCommissions.createdAt, new Date(input.fromDate)));
      const rows = await db
        .select({
          id: brokerCommissions.id,
          amount: brokerCommissions.commissionAmount,
          commissionType: brokerCommissions.commissionType,
          status: brokerCommissions.status,
          paidAt: brokerCommissions.paidAt,
          createdAt: brokerCommissions.createdAt,
          loanNumber: deals.loanNumber,
          borrowerFirst: deals.borrowerFirstName,
          borrowerLast: deals.borrowerLastName,
        })
        .from(brokerCommissions)
        .leftJoin(deals, eq(brokerCommissions.dealId, deals.id))
        .where(and(...conditions))
        .orderBy(desc(brokerCommissions.paidAt));
      const [brokerage] = broker.brokerageId
        ? await db.select().from(brokerages).where(eq(brokerages.id, broker.brokerageId)).limit(1)
        : [null];
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, broker.tenantId)).limit(1);
      const total = rows.reduce((s, r) => s + Number(r.amount ?? 0), 0);
      return {
        broker: { firstName: broker.firstName, lastName: broker.lastName, email: broker.email, nmlsId: broker.nmlsId },
        brokerage: brokerage ? { name: brokerage.name } : null,
        tenant: { name: tenant?.name, logoUrl: (tenant as any)?.logoUrl, primaryColor: (tenant as any)?.primaryColor },
        commissions: rows,
        total,
        generatedAt: new Date().toISOString(),
        fromDate: input.fromDate,
        toDate: input.toDate,
      };
    }),

  // ─── Admin: revoke all portal sessions for a broker ──────────────────────────────────
  revokePortalAccess: protectedProcedure
    .input(z.object({ brokerId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Verify broker belongs to this tenant
      const [broker] = await db
        .select({ id: brokers.id, email: brokers.email, firstName: brokers.firstName, lastName: brokers.lastName })
        .from(brokers)
        .where(and(eq(brokers.id, input.brokerId), eq(brokers.tenantId, tenantId)))
        .limit(1);
      if (!broker) throw new TRPCError({ code: "NOT_FOUND", message: "Broker not found" });
      // Delete all active sessions for this broker
      const result = await db
        .delete(brokerPortalSessions)
        .where(eq(brokerPortalSessions.brokerId, input.brokerId));
      const deletedCount = (result as any).affectedRows ?? 0;
      // Notify broker by email
      try {
        await sendEmail({
          to: broker.email,
          subject: "Your broker portal access has been revoked",
          html: `
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
              <h1 style="font-size:18px;font-weight:700;color:#111;margin-bottom:8px">Portal Access Revoked</h1>
              <p style="color:#555;margin-bottom:16px">Hi ${broker.firstName}, your access to the broker portal has been revoked by your lender. All active sessions have been invalidated.</p>
              <p style="color:#555">If you believe this is an error, please contact your lender directly.</p>
            </div>`,
        });
      } catch (e) {
        console.error("[BrokerPortal] Failed to send revocation email:", e);
      }
      return { success: true, sessionsRevoked: deletedCount };
    }),

  // ─── Admin: get active session count for a broker ─────────────────────────────────────
  getActiveSessionCount: protectedProcedure
    .input(z.object({ brokerId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [{ total }] = await db
        .select({ total: count() })
        .from(brokerPortalSessions)
        .where(
          and(
            eq(brokerPortalSessions.brokerId, input.brokerId),
            sql`${brokerPortalSessions.expiresAt} > NOW()`
          )
        );
      return { count: Number(total) };
    }),

  // ─── Admin: get activity log for a broker ─────────────────────────────────
  getActivityLog: protectedProcedure
    .input(z.object({
      brokerId: z.number().int().positive(),
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(100).default(50),
      eventType: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const offset = (input.page - 1) * input.limit;
      const baseConditions = [
        eq(brokerActivityLog.tenantId, tenantId),
        eq(brokerActivityLog.brokerId, input.brokerId),
        ...(input.eventType ? [eq(brokerActivityLog.eventType, input.eventType as any)] : []),
      ];
      const [rows, [{ total }]] = await Promise.all([
        db.select()
          .from(brokerActivityLog)
          .where(and(...baseConditions))
          .orderBy(desc(brokerActivityLog.createdAt))
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() })
          .from(brokerActivityLog)
          .where(and(...baseConditions)),
      ]);
      return { data: rows, total: Number(total), page: input.page, limit: input.limit };
    }),

  // ─── Admin: bulk update submission statuses ──────────────────────────────

  // ─── Activity log counts per event type ──────────────────────────────────
  getActivityLogCounts: protectedProcedure
    .input(z.object({ brokerId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select({ eventType: brokerActivityLog.eventType, cnt: count() })
        .from(brokerActivityLog)
        .where(and(
          eq(brokerActivityLog.tenantId, tenantId),
          eq(brokerActivityLog.brokerId, input.brokerId),
        ))
        .groupBy(brokerActivityLog.eventType);
      const counts: Record<string, number> = {};
      let total = 0;
      for (const r of rows) {
        counts[r.eventType] = Number(r.cnt);
        total += Number(r.cnt);
      }
      return { counts, total };
    }),

  bulkUpdateSubmissionStatus: protectedProcedure
    .input(z.object({
      ids: z.array(z.number().int().positive()).min(1).max(100),
      status: z.enum(["under_review", "approved", "declined"]),
      lenderNotes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const user = ctx.user as any;
      const tenantId = user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const existing = await db.select({
        id: brokerDealSubmissions.id,
        brokerId: brokerDealSubmissions.brokerId,
      })
        .from(brokerDealSubmissions)
        .where(and(
          eq(brokerDealSubmissions.tenantId, tenantId),
          inArray(brokerDealSubmissions.id, input.ids),
        ));
      if (existing.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
      const validIds = existing.map((r) => r.id);
      await db.update(brokerDealSubmissions)
        .set({
          status: input.status,
          lenderNotes: input.lenderNotes ?? null,
          reviewedByUserId: user.id,
          reviewedAt: new Date(),
        })
        .where(inArray(brokerDealSubmissions.id, validIds));
      const uniqueBrokerIds = Array.from(new Set(existing.map((r) => r.brokerId)));
      await Promise.all(uniqueBrokerIds.map((brokerId) => {
        const affected = existing.filter((r) => r.brokerId === brokerId).length;
        return logBrokerActivity({
          tenantId,
          brokerId,
          eventType: "status_changed",
          description: `Bulk status update: ${affected} submission${affected !== 1 ? 's' : ''} → ${input.status.replace('_', ' ')}`,
          metadata: { ids: validIds, newStatus: input.status, actorId: user.id },
          actorType: "lender",
          actorId: user.id,
          actorName: user.name ?? user.email,
        });
      }));
      // Send email notifications to each affected broker
      try {
        const [settings] = await db.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
          .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
        if (settings?.brokerSubmissionEmailsEnabled !== false) {
          const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
          const affectedSubs = await db
            .select({
              borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
              borrowerLastName: brokerDealSubmissions.borrowerLastName,
              loanAmount: brokerDealSubmissions.loanAmount,
              brokerEmail: brokers.email,
              brokerFirstName: brokers.firstName,
              brokerStatusEmailsOptOut: brokers.statusEmailsOptOut,
            })
            .from(brokerDealSubmissions)
            .innerJoin(brokers, eq(brokers.id, brokerDealSubmissions.brokerId))
            .where(inArray(brokerDealSubmissions.id, validIds));
          await Promise.all(affectedSubs.map((sub) =>
            sendBrokerSubmissionEmail({
              broker: { email: sub.brokerEmail, firstName: sub.brokerFirstName, statusEmailsOptOut: sub.brokerStatusEmailsOptOut },
              tenant: tenant ? { name: tenant.name, logoUrl: null, primaryColor: null } : null,
              submission: { borrowerFirstName: sub.borrowerFirstName, borrowerLastName: sub.borrowerLastName, loanAmount: sub.loanAmount },
              status: input.status,
              lenderNotes: input.lenderNotes,
              tenantSettings: settings,
            })
          ));
        }
      } catch (e) {
        console.error("[BrokerPortal] Failed to send bulk status update emails:", e);
      }
      return { updated: validIds.length };
    }),

  // ── Re-open a declined submission ─────────────────────────────────────────
  reopenSubmission: protectedProcedure
    .input(z.object({ submissionId: z.number(), note: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      const [sub] = await db.select().from(brokerDealSubmissions)
        .where(and(eq(brokerDealSubmissions.id, input.submissionId), eq(brokerDealSubmissions.tenantId, tenantId)));
      if (!sub) throw new TRPCError({ code: "NOT_FOUND" });
      if (sub.status !== "declined") throw new TRPCError({ code: "BAD_REQUEST", message: "Only declined submissions can be re-opened." });
      await db.update(brokerDealSubmissions)
        .set({ status: "under_review", lenderNotes: input.note ?? sub.lenderNotes ?? undefined, reviewedByUserId: ctx.user.id, reviewedAt: new Date() })
        .where(eq(brokerDealSubmissions.id, input.submissionId));
      await db.insert(brokerPortalNotifications).values({
        brokerId: sub.brokerId, tenantId, submissionId: sub.id,
        type: "status_update",
        title: "Your submission has been re-opened",
        body: `Your deal submission for ${sub.borrowerFirstName} ${sub.borrowerLastName} has been re-opened and is now under review.${input.note ? ` Note: ${input.note}` : ""}`,
      });
      await logBrokerActivity({
        tenantId, brokerId: sub.brokerId, eventType: "status_changed",
        description: `Submission #${sub.id} re-opened → under_review${input.note ? `: ${input.note}` : ""}`,
        metadata: { submissionId: sub.id, newStatus: "under_review", actorId: ctx.user.id },
        actorType: "lender", actorId: ctx.user.id, actorName: (ctx.user as any).name ?? ctx.user.email,
      });
      // Send email to broker
      try {
        const [settings] = await db.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
          .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
        const [broker] = await db.select({ email: brokers.email, firstName: brokers.firstName, statusEmailsOptOut: brokers.statusEmailsOptOut })
          .from(brokers).where(eq(brokers.id, sub.brokerId)).limit(1);
        const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
        if (broker?.email) {
          await sendBrokerSubmissionEmail({
            broker,
            tenant: tenant ? { name: tenant.name, logoUrl: null, primaryColor: null } : null,
            submission: { borrowerFirstName: sub.borrowerFirstName, borrowerLastName: sub.borrowerLastName, loanAmount: sub.loanAmount },
            status: "under_review",
            lenderNotes: input.note ?? sub.lenderNotes,
            tenantSettings: settings,
          });
        }
      } catch (e) {
        console.error("[BrokerPortal] Failed to send reopen email:", e);
      }
      return { success: true };
    }),
  // ── Upload attachmentt (broker portal) ─────────────────────────────────────
  uploadAttachment: publicProcedure
    .input(z.object({
      token: z.string(),
      submissionId: z.number(),
      fileName: z.string(),
      mimeType: z.string(),
      fileSize: z.number(),
      fileDataBase64: z.string(),
    }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [sub] = await db.select().from(brokerDealSubmissions)
        .where(and(eq(brokerDealSubmissions.id, input.submissionId), eq(brokerDealSubmissions.brokerId, broker.id)));
      if (!sub) throw new TRPCError({ code: "NOT_FOUND" });
      const ext = input.fileName.split(".").pop() ?? "bin";
      const suffix = Math.random().toString(36).slice(2, 8);
      const fileKey = `broker-submissions/${sub.tenantId}/${sub.id}/${suffix}.${ext}`;
      const fileBuffer = Buffer.from(input.fileDataBase64, "base64");
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      await db.insert(brokerSubmissionAttachments).values({
        submissionId: sub.id, tenantId: sub.tenantId, brokerId: broker.id,
        fileName: input.fileName, fileKey, fileUrl: url,
        mimeType: input.mimeType, fileSize: input.fileSize,
      });
      const [inserted] = await db.select({ id: brokerSubmissionAttachments.id })
        .from(brokerSubmissionAttachments)
        .where(eq(brokerSubmissionAttachments.fileKey, fileKey))
        .limit(1);
      return { url, fileKey, fileName: input.fileName, attachmentId: inserted?.id ?? null };
    }),

  // ── Get attachments for a submission (lender view) ────────────────────────
  getSubmissionAttachments: protectedProcedure
    .input(z.object({ submissionId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      return db.select().from(brokerSubmissionAttachments)
        .where(and(eq(brokerSubmissionAttachments.submissionId, input.submissionId), eq(brokerSubmissionAttachments.tenantId, tenantId)))
        .orderBy(desc(brokerSubmissionAttachments.uploadedAt));
    }),

  // ── Get attachments for a submission (broker portal view) ─────────────────
  getMyAttachments: publicProcedure
    .input(z.object({ token: z.string(), submissionId: z.number() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return db.select().from(brokerSubmissionAttachments)
        .where(and(eq(brokerSubmissionAttachments.submissionId, input.submissionId), eq(brokerSubmissionAttachments.brokerId, broker.id)))
        .orderBy(desc(brokerSubmissionAttachments.uploadedAt));
    }),

  // ── Broker portal notifications ───────────────────────────────────────────
  getNotifications: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const notifications = await db.select().from(brokerPortalNotifications)
        .where(eq(brokerPortalNotifications.brokerId, broker.id))
        .orderBy(desc(brokerPortalNotifications.createdAt))
        .limit(30);
      const unreadCount = notifications.filter(n => !n.isRead).length;
      return { notifications, unreadCount };
    }),

  markNotificationsRead: publicProcedure
    .input(z.object({ token: z.string(), ids: z.array(z.number()).optional() }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      if (input.ids && input.ids.length > 0) {
        await db.update(brokerPortalNotifications)
          .set({ isRead: true })
          .where(and(eq(brokerPortalNotifications.brokerId, broker.id), inArray(brokerPortalNotifications.id, input.ids)));
      } else {
        await db.update(brokerPortalNotifications)
          .set({ isRead: true })
          .where(eq(brokerPortalNotifications.brokerId, broker.id));
      }
      return { success: true };
    }),

  // ── Attachment deletion (broker-side, pre-review only) ────────────────────
  deleteAttachment: publicProcedure
    .input(z.object({ token: z.string(), attachmentId: z.number() }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [attachment] = await db
        .select()
        .from(brokerSubmissionAttachments)
        .where(and(
          eq(brokerSubmissionAttachments.id, input.attachmentId),
          eq(brokerSubmissionAttachments.brokerId, broker.id),
        ))
        .limit(1);
      if (!attachment) throw new TRPCError({ code: "NOT_FOUND", message: "Attachment not found" });
      const [submission] = await db
        .select({ status: brokerDealSubmissions.status })
        .from(brokerDealSubmissions)
        .where(eq(brokerDealSubmissions.id, attachment.submissionId))
        .limit(1);
      if (submission && !['draft', 'submitted'].includes(submission.status)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot delete attachments after review has started" });
      }
      await db.delete(brokerSubmissionAttachments)
        .where(eq(brokerSubmissionAttachments.id, input.attachmentId));
      return { success: true };
    }),

  // ── Admin: delete attachment ──────────────────────────────────────────────
  adminDeleteAttachment: protectedProcedure
    .input(z.object({ attachmentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [attachment] = await db
        .select()
        .from(brokerSubmissionAttachments)
        .where(and(
          eq(brokerSubmissionAttachments.id, input.attachmentId),
          eq(brokerSubmissionAttachments.tenantId, Number(ctx.user.tenantId!)),
        ))
        .limit(1);
      if (!attachment) throw new TRPCError({ code: "NOT_FOUND" });
      await db.delete(brokerSubmissionAttachments)
        .where(eq(brokerSubmissionAttachments.id, input.attachmentId));
      return { success: true };
    }),

  // ── Commission dispute: flag ──────────────────────────────────────────────
  flagCommissionDispute: publicProcedure
    .input(z.object({
      token: z.string(),
      commissionId: z.number(),
      reason: z.string().min(10, "Please provide a reason of at least 10 characters"),
      brokerNotes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { broker, session } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [commission] = await db
        .select()
        .from(brokerCommissions)
        .where(and(
          eq(brokerCommissions.id, input.commissionId),
          eq(brokerCommissions.brokerId, broker.id),
        ))
        .limit(1);
      if (!commission) throw new TRPCError({ code: "NOT_FOUND", message: "Commission not found" });
      const [existing] = await db
        .select({ id: commissionDisputes.id })
        .from(commissionDisputes)
        .where(and(
          eq(commissionDisputes.commissionId, input.commissionId),
          inArray(commissionDisputes.status, ['open', 'under_review']),
        ))
        .limit(1);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "A dispute is already open for this commission" });
      await db.insert(commissionDisputes).values({
        commissionId: input.commissionId,
        brokerId: broker.id,
        tenantId: session.tenantId,
        reason: input.reason,
        brokerNotes: input.brokerNotes ?? null,
        status: 'open',
      });
      try {
        const { notifyOwner } = await import('../_core/notification');
        await notifyOwner({
          title: `Commission Dispute Filed — ${broker.firstName} ${broker.lastName}`,
          content: `Broker ${broker.firstName} ${broker.lastName} has filed a dispute on commission #${input.commissionId}.\n\nReason: ${input.reason}${input.brokerNotes ? `\n\nNotes: ${input.brokerNotes}` : ''}`,
        });
      } catch { /* non-blocking */ }
      await logBrokerActivity({ brokerId: broker.id, tenantId: session.tenantId, eventType: 'commission_dispute', description: `Filed dispute on commission #${input.commissionId}: ${input.reason}`, actorType: 'broker', actorId: broker.id, actorName: `${broker.firstName} ${broker.lastName}` });
      return { success: true };
    }),

  // ── Commission dispute: get status ────────────────────────────────────────
  getCommissionDispute: publicProcedure
    .input(z.object({ token: z.string(), commissionId: z.number() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [dispute] = await db
        .select()
        .from(commissionDisputes)
        .where(and(
          eq(commissionDisputes.commissionId, input.commissionId),
          eq(commissionDisputes.brokerId, broker.id),
        ))
        .orderBy(desc(commissionDisputes.createdAt))
        .limit(1);
      return dispute ?? null;
    }),

  // ── Admin: list all disputes ──────────────────────────────────────────────
  listCommissionDisputes: protectedProcedure
    .input(z.object({ status: z.enum(['open', 'under_review', 'resolved', 'rejected', 'all']).optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select({
          dispute: commissionDisputes,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          commissionAmount: brokerCommissions.commissionAmount,
          commissionStatus: brokerCommissions.status,
        })
        .from(commissionDisputes)
        .innerJoin(brokers, eq(commissionDisputes.brokerId, brokers.id))
        .innerJoin(brokerCommissions, eq(commissionDisputes.commissionId, brokerCommissions.id))
        .where(and(
          eq(commissionDisputes.tenantId, Number(ctx.user.tenantId!)),
          input.status && input.status !== 'all'
            ? eq(commissionDisputes.status, input.status as 'open' | 'under_review' | 'resolved' | 'rejected')
            : undefined,
        ))
        .orderBy(desc(commissionDisputes.createdAt));
      return rows;
    }),

  // ── Admin: update dispute status ──────────────────────────────────────────
  updateDisputeStatus: protectedProcedure
    .input(z.object({
      disputeId: z.number(),
      status: z.enum(['under_review', 'resolved', 'rejected']),
      adminNotes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch dispute + broker info before updating for email notification
      const [dispute] = await db.select({
        id: commissionDisputes.id,
        brokerId: commissionDisputes.brokerId,
        reason: commissionDisputes.reason,
      }).from(commissionDisputes).where(eq(commissionDisputes.id, input.disputeId)).limit(1);
      await db.update(commissionDisputes)
        .set({
          status: input.status,
          adminNotes: input.adminNotes ?? null,
          resolvedAt: ['resolved', 'rejected'].includes(input.status) ? new Date() : null,
        })
        .where(and(
          eq(commissionDisputes.id, input.disputeId),
          eq(commissionDisputes.tenantId, Number(ctx.user.tenantId!)),
        ));
      // Send email notification to broker on resolve/reject
      if (dispute && ['resolved', 'rejected'].includes(input.status)) {
        try {
          const [broker] = await db.select({ email: brokers.email, firstName: brokers.firstName, lastName: brokers.lastName })
            .from(brokers).where(eq(brokers.id, dispute.brokerId)).limit(1);
          const [tenant] = await db.select({ name: tenants.name })
            .from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
          if (broker?.email) {
            const statusLabel = input.status === 'resolved' ? 'Resolved ✅' : 'Rejected ❌';
            const siteUrl = await getSiteUrl();
            await sendEmail({
              to: broker.email,
              subject: `Commission Dispute ${statusLabel} — ${tenant?.name ?? 'LendAutomate'}`,
              html: `<div style="font-family:sans-serif;max-width:560px;margin:40px auto;padding:32px;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;">
                <h2 style="color:#0f172a;margin:0 0 12px;">Commission Dispute ${statusLabel}</h2>
                <p style="color:#475569;margin:0 0 8px;">Hi <strong>${broker.firstName}</strong>,</p>
                <p style="color:#475569;margin:0 0 8px;">Your commission dispute has been <strong>${input.status}</strong> by ${tenant?.name ?? 'the lender'}.</p>
                ${input.adminNotes ? `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;"><p style="margin:0;color:#374151;font-size:14px;"><strong>Lender note:</strong> ${input.adminNotes}</p></div>` : ''}
                <a href="${siteUrl}/broker-portal" style="display:inline-block;margin-top:16px;background:#1e3a5f;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;">View in Portal</a>
              </div>`,
            });
          }
        } catch { /* non-blocking */ }
      }
      return { success: true };
    }),

  // ── Track attachment download (admin marks as viewed) ─────────────────────
  trackAttachmentDownload: protectedProcedure
    .input(z.object({ attachmentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Only set viewedAt on first download
      const [existing] = await db.select({ id: brokerSubmissionAttachments.id, viewedAt: brokerSubmissionAttachments.viewedAt, fileName: brokerSubmissionAttachments.fileName, brokerId: brokerSubmissionAttachments.brokerId, tenantId: brokerSubmissionAttachments.tenantId })
        .from(brokerSubmissionAttachments)
        .where(and(
          eq(brokerSubmissionAttachments.id, input.attachmentId),
          eq(brokerSubmissionAttachments.tenantId, Number(ctx.user.tenantId!)),
        )).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      const isFirstView = !existing.viewedAt;
      await db.update(brokerSubmissionAttachments)
        .set({ viewedAt: new Date(), viewedByUserId: ctx.user.id })
        .where(eq(brokerSubmissionAttachments.id, input.attachmentId));
      // Send portal notification to broker on first view
      if (isFirstView) {
        try {
          await db.insert(brokerPortalNotifications).values({
            brokerId: existing.brokerId,
            tenantId: existing.tenantId,
            type: "document_viewed",
            title: "Document Reviewed",
            body: `Your document "${existing.fileName}" was reviewed by the lender.`,
            isRead: false,
          });
        } catch { /* non-blocking */ }
      }
      return { success: true };
    }),

  // ── Broker portal: submission trend (last 6 months) ───────────────────────
  getSubmissionTrend: publicProcedure
    .input(z.object({ token: z.string(), months: z.number().default(6) }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const periodMonths = input.months;
      // Build last N months labels
      const months: { year: number; month: number; label: string }[] = [];
      const now = new Date();
      for (let i = periodMonths - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
          year: d.getFullYear(),
          month: d.getMonth() + 1,
          label: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
        });
      }
      const rows = await db
        .select({
          yr: sql<number>`YEAR(${brokerDealSubmissions.createdAt})`,
          mo: sql<number>`MONTH(${brokerDealSubmissions.createdAt})`,
          total: count(),
          converted: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'converted' THEN 1 ELSE 0 END)`,
          approved: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'approved' THEN 1 ELSE 0 END)`,
        })
        .from(brokerDealSubmissions)
        .where(and(
          eq(brokerDealSubmissions.brokerId, broker.id),
          gte(brokerDealSubmissions.createdAt, new Date(now.getFullYear(), now.getMonth() - (periodMonths - 1), 1)),
        ))
        .groupBy(sql`YEAR(${brokerDealSubmissions.createdAt})`, sql`MONTH(${brokerDealSubmissions.createdAt})`);
      const rowMapFixed: Map<string, typeof rows[0]> = new Map();
      for (const r of rows) rowMapFixed.set(`${r.yr}-${r.mo}`, r);
      return months.map(m => {
        const r = rowMapFixed.get(`${m.year}-${m.month}`);
        return {
          label: m.label,
          total: Number(r?.total ?? 0),
          converted: Number(r?.converted ?? 0),
          approved: Number(r?.approved ?? 0),
        };
      });
    }),
  // ─── Broker Drafts: list ─────────────────────────────────────────────────
  listDrafts: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select()
        .from(brokerDealSubmissions)
        .where(and(
          eq(brokerDealSubmissions.brokerId, broker.id),
          eq(brokerDealSubmissions.status, "draft")
        ))
        .orderBy(desc(brokerDealSubmissions.updatedAt));
      return rows;
    }),

  // ─── Broker Drafts: delete ───────────────────────────────────────────────
  deleteDraft: publicProcedure
    .input(z.object({ token: z.string(), draftId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [draft] = await db
        .select({ id: brokerDealSubmissions.id })
        .from(brokerDealSubmissions)
        .where(and(
          eq(brokerDealSubmissions.id, input.draftId),
          eq(brokerDealSubmissions.brokerId, broker.id),
          eq(brokerDealSubmissions.status, "draft")
        ))
        .limit(1);
      if (!draft) throw new TRPCError({ code: "NOT_FOUND", message: "Draft not found" });
        await db.delete(brokerDealSubmissions).where(eq(brokerDealSubmissions.id, input.draftId));
      return { success: true };
    }),

  // ─── Broker self-service profile update ───────────────────────────────────
  getProfile: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [brokerage] = broker.brokerageId
        ? await db.select({ id: brokerages.id, name: brokerages.name }).from(brokerages).where(eq(brokerages.id, broker.brokerageId)).limit(1)
        : [null];
      return {
        id: broker.id,
        firstName: broker.firstName,
        lastName: broker.lastName,
        email: broker.email,
        phone: broker.phone ?? null,
        country: broker.country ?? "US",
        stateProvince: broker.stateProvince ?? null,
        nmlsId: broker.nmlsId ?? null,
        licenseNumber: broker.licenseNumber ?? null,
         licenseExpiryDate: broker.licenseExpiryDate ?? null,
        profilePictureUrl: broker.profilePictureUrl ?? null,
        statusEmailsOptOut: broker.statusEmailsOptOut ?? false,
        brokerage: brokerage ?? null,
      };
    }),
  updateProfile: publicProcedure
    .input(z.object({
      token: z.string(),
      firstName: z.string().min(1).max(100),
      lastName: z.string().min(1).max(100),
      phone: z.string().max(30).optional(),
      stateProvince: z.string().max(50).optional(),
      country: z.enum(["US", "CA"]).optional(),
      nmlsId: z.string().max(50).optional(),
      licenseNumber: z.string().max(100).optional(),
      licenseExpiryDate: z.string().optional(),
      statusEmailsOptOut: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(brokers).set({
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        stateProvince: input.stateProvince ?? null,
        country: (input.country ?? broker.country ?? "US") as "US" | "CA",
        nmlsId: input.nmlsId ?? null,
        licenseNumber: input.licenseNumber ?? null,
        licenseExpiryDate: input.licenseExpiryDate ? new Date(input.licenseExpiryDate) : null,
        ...(input.statusEmailsOptOut !== undefined ? { statusEmailsOptOut: input.statusEmailsOptOut } : {}),
      }).where(eq(brokers.id, broker.id));
      // ── Audit: log email preference change ───────────────────────────────────
      if (input.statusEmailsOptOut !== undefined && input.statusEmailsOptOut !== (broker.statusEmailsOptOut ?? false)) {
        await logBrokerActivity({
          tenantId: broker.tenantId,
          brokerId: broker.id,
          eventType: "email_pref_changed",
          description: input.statusEmailsOptOut
            ? "Broker opted out of status update emails via portal profile."
            : "Broker opted back in to status update emails via portal profile.",
          metadata: { previousValue: broker.statusEmailsOptOut ?? false, newValue: input.statusEmailsOptOut },
          actorType: "broker",
          actorId: broker.id,
          actorName: `${broker.firstName} ${broker.lastName}`,
        });
      }
      return { success: true };
    }),

  uploadProfilePicture: publicProcedure
    .input(z.object({
      token: z.string(),
      fileName: z.string(),
      mimeType: z.string().refine(v => v.startsWith("image/"), { message: "Only image files are allowed" }),
      fileSize: z.number().max(5 * 1024 * 1024, { message: "File must be under 5MB" }),
      fileDataBase64: z.string(),
    }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const ext = input.fileName.split(".").pop()?.toLowerCase() ?? "jpg";
      const suffix = Math.random().toString(36).slice(2, 10);
      const fileKey = `broker-profiles/${broker.tenantId}/${broker.id}/avatar-${suffix}.${ext}`;
      const fileBuffer = Buffer.from(input.fileDataBase64, "base64");
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      await db.update(brokers)
        .set({ profilePictureUrl: url })
        .where(eq(brokers.id, broker.id));
      return { url };
    }),


  // ─── Lender: send test broker submission email ───────────────────────────
  sendTestBrokerEmail: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      // Send to the current user (tenant owner / admin)
      const recipientEmail = ctx.user.email ?? "";
      const recipientName = (ctx.user as any).name ?? ctx.user.email;
      const tenantName = tenant?.name ?? "LendAutomate";
      const tenantColor = "#1e3a5f";
      const statusLabel = "Approved ✓";
      const statusColor = "#16a34a";
      const result = await sendEmail({
        to: recipientEmail,
        subject: `[Test] Deal Submission Update: ${statusLabel} — ${tenantName}`,
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
            <div style="text-align:center;margin-bottom:24px">
              <h2 style="color:${tenantColor};margin:0;font-size:22px">${tenantName}</h2>
              <p style="color:#888;font-size:12px;margin:4px 0 0">Broker Portal Notification</p>
            </div>
            <div style="background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:10px 16px;margin-bottom:20px;font-size:13px;color:#856404">
              <strong>⚠ This is a test email</strong> — no real submission was changed.
            </div>
            <h1 style="font-size:20px;font-weight:700;color:#111;margin-bottom:8px">Deal Submission Update</h1>
            <p style="color:#555;margin-bottom:16px">Hi ${recipientName}, this is a preview of the broker notification email your brokers will receive when a submission status changes.</p>
            <div style="background:#f8fafc;border-left:4px solid ${statusColor};padding:16px 20px;border-radius:4px;margin-bottom:20px">
              <p style="margin:0;font-size:15px">New Status: <strong style="color:${statusColor}">${statusLabel}</strong></p>
              <p style="margin:4px 0 0;color:#666;font-size:13px">Borrower: <strong>Jane Sample</strong></p>
              <p style="margin:4px 0 0;color:#666;font-size:13px">Loan Amount: <strong>$500,000</strong></p>
              <p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Note:</strong> Congratulations! Your submission has been approved. We will be in touch shortly.</p>
            </div>
            <p style="color:#888;font-size:12px">Your brokers will see a link to log in to the broker portal here.</p>
            <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
            <p style="color:#aaa;font-size:11px;text-align:center">${tenantName} · Broker Portal</p>
          </div>`,
      });
      if (!result.sent) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: result.error ?? "Failed to send test email" });
      }
      return { sent: true, to: recipientEmail };
    }),
  removeProfilePicture: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      const { broker } = await validateBrokerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(brokers)
        .set({ profilePictureUrl: null })
        .where(eq(brokers.id, broker.id));
      return { success: true };
    }),
});
