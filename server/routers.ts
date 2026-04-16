import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { leadsRouter } from "./routers/leads";
import { fundsRouter } from "./routers/funds";
import { dealsRouter } from "./routers/deals";
import { servicingRouter } from "./routers/servicing";
import { loanModificationsRouter } from "./routers/loanModifications";
import { borrowerRouter } from "./routers/borrower";
import { reportsRouter } from "./routers/reports";
import { automationRouter } from "./routers/automation";
import { integrationsRouter } from "./routers/integrations";
import { esignRouter } from "./routers/esign";
import { creditBureauRouter } from "./routers/creditBureau";
import { docTemplatesRouter } from "./routers/docTemplates";
import { taxFormsRouter } from "./routers/taxForms";
import { fireSubmissionsRouter } from "./routers/fireSubmissions";
import { scheduledReportsRouter } from "./routers/scheduledReports";
import { collectionsRouter } from "./routers/collections";
import { creditDecisioningRouter } from "./routers/creditDecisioning";
import { brokerRouter } from "./routers/broker";
import { brokerPortalRouter } from "./routers/brokerPortal";
import { investorPortalRouter } from "./routers/investorPortal";
import { llmMonitoringRouter } from "./routers/llmMonitoring";
import { investorNotificationSoundRouter } from "./routers/investorPortal";
import { lenderPushRouter } from "./routers/lenderPush";
import { achRouter } from "./routers/ach";
import { nsfRouter } from "./routers/nsf";
import { kycRouter } from "./routers/kyc";
import { plaidRouter } from "./routers/plaid";
import { syndicationRouter } from "./routers/syndication";
import { nativeEsignRouter } from "./routers/nativeEsign";
import { intakeFormsRouter } from "./routers/intakeForms";
import { drawsRouter } from "./routers/draws";
import { superAdminRouter } from "./routers/superAdmin";
import { emailDeliveryRouter } from "./routers/emailDelivery";
import { emailAnalyticsRouter } from "./routers/emailAnalytics";
import { performanceAnalyticsDashboardRouter } from "./routers/performanceAnalyticsDashboard";
import { dealStructuringRouter } from "./routers/dealStructuring";
import { auditTrailRouter } from "./routers/auditTrail";
import { uwPolicyRouter } from "./routers/uwPolicy";
import { disclosuresRouter } from "./routers/disclosures";

import { mentorshipProgramRouter } from "./routers/mentorshipProgram";
import { bonusPayoutAutomationRouter } from "./routers/bonusPayoutAutomation";
import { globalSearchRouter } from "./routers/globalSearch";
import { rateLimitingRouter } from "./routers/rateLimiting";
import { filterPresetsRouter } from "./routers/filterPresets";
import { accessRequestsRouter } from "./routers/accessRequests";
import { errorFeedbackRouter } from "./routers/errorFeedback";
import { feedbackResponsesRouter } from "./routers/feedbackResponses";
import { patternApprovalRouter } from "./routers/patternApproval";
import { patternPerformanceRouter } from "./routers/patternPerformance";
import { patternRollbackRouter } from "./routers/patternRollback";
import { errorCorrelationRouter } from "./routers/errorCorrelation";
import { aggregationAlertsRouter } from "./routers/aggregationAlerts";
import { alertsRouter } from "./routers/alerts";
import { alertTemplatesRouter } from "./routers/alertTemplates";
import { mobileDealsRouter } from "./routers/mobileDeals";
import { getLoanStats } from "./servicing.db";
import { getDb, requireDb } from "./db";
import { eSignEnvelopes, dealDocuments, deals, tenantProducts, tenantAddonSubscriptions, tenants, users, platformConfig, tenantSubscriptions, subscriptionPlans, tenantSettings, brokerDealSubmissions, feeReceiptLog, feeReminderLog, onboardingStats, loans, auditLogExportRuns } from "../drizzle/schema";
import { createAddonCheckoutSession, cancelAddonAtPeriodEnd, reactivateAddonSubscription, createStripePortalSession, getAddonStripe, findOrCreateStripeCustomer, ADDON_LABELS, ADDON_PRICES_DISPLAY, type AddonKey } from "./services/addonBilling";
import { sendEmail, buildUserInviteEmail, buildInviteReminderEmail, type EmailAttachment } from "./_core/email";
import { randomBytes, createHash } from "crypto";
import { and, eq, inArray as drizzleInArray, desc, asc, or, like, gte, lte, sql as drizzleSql } from "drizzle-orm";
import { getFundStats } from "./funds.db";
import { countDealsByStage, listDeals, listDealDocuments } from "./deals.db";
import { getRecentActivity } from "./dashboard.db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { notifyOwner } from "./_core/notification";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { notificationCenterRouter } from "./routers/notificationCenter";
import { notificationSoundsRouter } from "./routers/notificationSounds";
import { notificationGroupingRouter } from "./routers/notificationGrouping";
import { notificationSnoozeRouter } from "./routers/notificationSnooze";
import { emailDigestRouter as newEmailDigestRouter } from "./routers/emailDigestRouter";
import { notificationHistoryRouter } from "./routers/notificationHistory";
import { adminMetricsRouter } from "./routers/adminMetrics";
import { borrowerPortalAnalyticsRouter } from "./routers/borrowerPortalAnalytics";
import { helpAnalyticsRouter } from "./routers/helpAnalytics";
import { helpPreferencesRouter } from "./routers/helpPreferences";
import { helpVideosRouter } from "./routers/helpVideos";
import { helpSearchAnalyticsRouter } from "./routers/helpSearchAnalytics";
import { copilotRouter } from "./routers/copilot";
import { aiRouter } from "./routers/ai";
import { promptLibraryRouter } from "./routers/promptLibrary";
import { auditLogRouter } from "./modules/notifications/routers/auditLogRouter";
// TODO: These routers have broken dependencies and need schema/module fixes before registration
// import { analyticsRouter } from "./modules/analytics/analyticsRouter";
// import { complianceReportRouter } from "./modules/notifications/routers/complianceReportRouter";
// import { modelComparisonRouter } from "./modules/ai/routers/modelComparisonRouter";
import { buildHtmlEmail, type SuspiciousLoan } from "./suspicious-login-digest-cron";
import { storagePut } from "./storage";
import {
  generateJti,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
  getRefreshTokenExpiry,
} from "./auth.utils";
import {
  assignPermissionsToRole,
  assignRoleToUser,
  countAllUsers,
  createAuditLog,
  createFeeConfig,
  createRole,
  createTenant,
  deleteFeeConfig,
  deleteRole,
  getRefreshToken,
  createRefreshToken,
  getRoleById,
  getRolePermissions,
  getTenantById,
  getTenantBySubdomain,
  getTenantSettings,
  getUserByEmail,
  getUserById,
  getUserPermissions,
  getUserRoles,
  listAuditLogs,
  listFeeConfigs,
  listPermissions,
  listLoanProducts,
  createLoanProduct,
  updateLoanProduct,
  deleteLoanProduct,
  getLoanProductById,
  listProductDocTemplates,
  createProductDocTemplate,
  deleteProductDocTemplate,
  reorderProductDocTemplates,
  listProductCondTemplates,
  createProductCondTemplate,
  deleteProductCondTemplate,
  reorderProductCondTemplates,
  bulkImportDocTemplates,
  bulkImportCondTemplates,
  copyTemplatesFromProduct,
  checkProductEligibilityViolations,
  getProductEligibilityRule,
  listProductEligibilityRules,
  upsertProductEligibilityRule,
  deleteProductEligibilityRule,
  getProductUsageStats,
  listProductFeeDefaults,
  createProductFeeDefault,
  updateProductFeeDefault,
  deleteProductFeeDefault,
  listProductConfigs,
  listRoles,
  listTenants,
  listUsers,
  removePermissionsFromRole,
  removeRoleFromUser,
  revokeAllUserRefreshTokens,
  revokeRefreshToken,
  seedSystemRolesAndPermissions,
  updateFeeConfig,
  updateRole,
  updateTenant,
  updateUser,
  upsertProductConfig,
  upsertTenantSettings,
  upsertUser,
} from "./db";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

async function logAudit(opts: {
  tenantId?: number | null;
  userId?: number | null;
  userEmail?: string | null;
  entityType: string;
  entityId?: string;
  action: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}) {
  await createAuditLog({
    tenantId: opts.tenantId ?? null,
    userId: opts.userId ?? null,
    userEmail: opts.userEmail ?? null,
    entityType: opts.entityType,
    entityId: opts.entityId ?? null,
    action: opts.action,
    before: opts.before ?? null,
    after: opts.after ?? null,
    ipAddress: opts.ipAddress ?? null,
    metadata: opts.metadata ?? null,
  });
}

function getIp(req: { headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) return (Array.isArray(forwarded) ? forwarded[0] : forwarded.split(",")[0]) ?? "";
  return "";
}

// ─────────────────────────────────────────────
// AUTH ROUTER
// ─────────────────────────────────────────────

const authRouter = router({
  me: publicProcedure.query((opts) => opts.ctx.user),

  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),

  // Email/password login — returns access + refresh tokens
  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const user = await getUserByEmail(input.email);
      if (!user || !user.passwordHash) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
      }
      if (!verifyPassword(input.password, user.passwordHash)) {
        await logAudit({ userId: user.id, userEmail: user.email, entityType: "user", entityId: String(user.id), action: "login_failed", ipAddress: getIp(ctx.req) });
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
      }
      if (user.status !== "active") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Account is not active" });
      }

      const accessToken = await signAccessToken({
        sub: String(user.id),
        email: user.email ?? "",
        tenantId: user.tenantId ?? null,
        role: user.role,
      });

      const jti = generateJti();
      const refreshToken = await signRefreshToken(String(user.id), jti);
      const tokenHash = hashRefreshToken(refreshToken);
      await createRefreshToken(user.id, tokenHash, getRefreshTokenExpiry(), getIp(ctx.req), ctx.req.headers["user-agent"] as string);
      await updateUser(user.id, { lastSignedIn: new Date() });
      await logAudit({ tenantId: user.tenantId, userId: user.id, userEmail: user.email, entityType: "user", entityId: String(user.id), action: "login", ipAddress: getIp(ctx.req) });

      return { accessToken, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId } };
    }),

  // Refresh access token using refresh token
  refreshToken: publicProcedure
    .input(z.object({ refreshToken: z.string() }))
    .mutation(async ({ input }) => {
      const payload = await verifyRefreshToken(input.refreshToken);
      if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid refresh token" });

      const tokenHash = hashRefreshToken(input.refreshToken);
      const stored = await getRefreshToken(tokenHash);
      if (!stored || stored.isRevoked || new Date() > stored.expiresAt) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Refresh token expired or revoked" });
      }

      // Rotate: revoke old, issue new
      await revokeRefreshToken(tokenHash);
      const user = await getUserById(Number(payload.sub));
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });

      const accessToken = await signAccessToken({
        sub: String(user.id),
        email: user.email ?? "",
        tenantId: user.tenantId ?? null,
        role: user.role,
      });
      const newJti = generateJti();
      const newRefreshToken = await signRefreshToken(String(user.id), newJti);
      const newHash = hashRefreshToken(newRefreshToken);
      await createRefreshToken(user.id, newHash, getRefreshTokenExpiry());

      return { accessToken, refreshToken: newRefreshToken };
    }),

  // Register a new user (admin only in production, public for initial setup)
  register: publicProcedure
    .input(z.object({
      name: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(8),
      tenantId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const existing = await getUserByEmail(input.email);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Email already registered" });

      // Seed system roles/permissions first
      await seedSystemRolesAndPermissions();

      // Check if this is the very first user — auto-promote to admin
      const totalUsers = await countAllUsers();
      const isFirstUser = totalUsers === 0;

      // Auto-create a default tenant for the first user if no tenantId provided
      let tenantId = input.tenantId ?? null;
      if (isFirstUser && !tenantId) {
        tenantId = await createTenant({
          name: `${input.name}'s Organization`,
          subdomain: input.email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9]/g, "-") ?? "default",
          country: "US",
          currency: "USD",
          status: "active",
        });
        // Seed default product configs for new tenant
        for (const productType of ["bridge", "construction", "rehab", "commercial"] as const) {
          await upsertProductConfig(tenantId, productType, {
            isEnabled: true,
            defaultRate: productType === "bridge" ? "9.000" : productType === "construction" ? "10.000" : productType === "rehab" ? "9.500" : "8.500",
            defaultTermMonths: productType === "bridge" ? 12 : productType === "construction" ? 18 : productType === "rehab" ? 12 : 60,
            maxLtv: productType === "bridge" ? "75.00" : productType === "construction" ? "70.00" : productType === "rehab" ? "70.00" : "65.00",
          });
        }
      }

      const passwordHash = hashPassword(input.password);
      await upsertUser({
        openId: `local:${input.email}`,
        name: input.name,
        email: input.email,
        passwordHash,
        loginMethod: "email",
        role: isFirstUser ? "admin" : "user",
        tenantId,
        status: "active",
        lastSignedIn: new Date(),
      });

      const user = await getUserByEmail(input.email);
      if (!user) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create user" });

      await logAudit({ tenantId, userId: user.id, userEmail: user.email, entityType: "user", entityId: String(user.id), action: isFirstUser ? "registered_as_admin" : "registered", ipAddress: getIp(ctx.req) });

      return { success: true, userId: user.id, isAdmin: isFirstUser, tenantId };
    }),

  revokeAllSessions: protectedProcedure.mutation(async ({ ctx }) => {
    await revokeAllUserRefreshTokens(ctx.user.id);
    await logAudit({ userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(ctx.user.id), action: "sessions_revoked" });
    return { success: true };
  }),
  /**
   * Backfill: provision a tenant for the current user if they have none.
   * Called automatically by the frontend when auth.me returns tenantId = null.
   */
  provisionTenant: protectedProcedure.mutation(async ({ ctx }) => {
    if (ctx.user.tenantId!) return { tenantId: ctx.user.tenantId!, created: false };
    await seedSystemRolesAndPermissions();
    const displayName = ctx.user.name || (ctx.user.email ? ctx.user.email.split("@")[0] : "User");
    const tenantName = `${displayName}'s Organization`;
    const baseSlug = (ctx.user.email ?? ctx.user.name ?? String(ctx.user.id))
      .toLowerCase()
      .replace(/@.*$/, "")
      .replace(/[^a-z0-9]/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "org";
    let candidate = baseSlug;
    let attempt = 0;
    while (await getTenantBySubdomain(candidate)) { attempt++; candidate = `${baseSlug}-${attempt}`; }
    const tenantId = await createTenant({ name: tenantName, subdomain: candidate, country: "US", currency: "USD", status: "active" });
    for (const productType of ["bridge", "construction", "rehab", "commercial"] as const) {
      await upsertProductConfig(tenantId, productType, {
        isEnabled: true,
        defaultRate: productType === "bridge" ? "9.000" : productType === "construction" ? "10.000" : productType === "rehab" ? "9.500" : "8.500",
        defaultTermMonths: productType === "bridge" ? 12 : productType === "construction" ? 18 : productType === "rehab" ? 12 : 60,
        maxLtv: productType === "bridge" ? "75.00" : productType === "construction" ? "70.00" : productType === "rehab" ? "70.00" : "65.00",
      });
    }
    await upsertUser({ openId: ctx.user.openId, tenantId, role: "admin", status: "active" });
    await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email ?? "", entityType: "tenant", entityId: String(tenantId), action: "auto_provisioned" });
    return { tenantId, created: true };
  }),
});

// ─────────────────────────────────────────────
// USERS ROUTER
// ─────────────────────────────────────────────

const usersRouter = router({
  list: protectedProcedure
    .input(z.object({ page: z.number().default(1), limit: z.number().default(20), search: z.string().optional(), status: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant context" });
      return listUsers(ctx.user.tenantId!, input);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId! && user.tenantId !== ctx.user.tenantId!)) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }
      return user;
    }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(8),
      phone: z.string().optional(),
      roleId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant context" });
      const existing = await getUserByEmail(input.email);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Email already registered" });

      const passwordHash = hashPassword(input.password);
      await upsertUser({
        openId: `local:${input.email}`,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        passwordHash,
        loginMethod: "email",
        tenantId: ctx.user.tenantId!,
        status: "active",
        lastSignedIn: new Date(),
      });

      const newUser = await getUserByEmail(input.email);
      if (!newUser) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      if (input.roleId) {
        await assignRoleToUser(newUser.id, input.roleId, ctx.user.tenantId!);
      }

      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(newUser.id), action: "created", after: { name: input.name, email: input.email } });
      return { success: true, userId: newUser.id };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      phone: z.string().optional(),
      status: z.enum(["active", "inactive", "pending"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const user = await getUserById(id);
      if (!user || (ctx.user.tenantId! && user.tenantId !== ctx.user.tenantId!)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await updateUser(id, data);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(id), action: "updated", before: { name: user.name, status: user.status }, after: data });
      return { success: true };
    }),

  disable: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId! && user.tenantId !== ctx.user.tenantId!)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (input.id === ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot disable yourself" });
      await updateUser(input.id, { status: "inactive" });
      await revokeAllUserRefreshTokens(input.id);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(input.id), action: "disabled" });
      return { success: true };
    }),
  changeRole: protectedProcedure
    .input(z.object({ id: z.number(), role: z.enum(["admin", "user"]) }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can change roles" });
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId! && user.tenantId !== ctx.user.tenantId!)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (input.id === ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot change your own role" });
      await updateUser(input.id, { role: input.role });
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(input.id), action: "updated", before: { role: user.role }, after: { role: input.role } });
      // Notify platform owner about the role change
      const action = input.role === "admin" ? "promoted to Admin" : "demoted to User";
      notifyOwner({
        title: `User Role Changed: ${user.name ?? user.email}`,
        content: `${user.name ?? user.email} (${user.email}) was ${action} by ${ctx.user.name ?? ctx.user.email}.`,
      }).catch(() => { /* non-critical — swallow notification errors */ });
      return { success: true };
    }),

  getRoles: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
      return getUserRoles(input.userId, ctx.user.tenantId!);
    }),

  assignRole: protectedProcedure
    .input(z.object({ userId: z.number(), roleId: z.number(), scopeType: z.enum(["global", "team", "branch", "fund"]).default("global"), scopeId: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
      await assignRoleToUser(input.userId, input.roleId, ctx.user.tenantId!, input.scopeType, input.scopeId);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user_role", entityId: String(input.userId), action: "role_assigned", after: { roleId: input.roleId, scopeType: input.scopeType } });
      return { success: true };
    }),

  removeRole: protectedProcedure
    .input(z.object({ userId: z.number(), roleId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
      await removeRoleFromUser(input.userId, input.roleId, ctx.user.tenantId!);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user_role", entityId: String(input.userId), action: "role_removed", after: { roleId: input.roleId } });
      return { success: true };
    }),

  getPermissions: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
      return getUserPermissions(input.userId, ctx.user.tenantId!);
    }),
  updateNotificationPrefs: protectedProcedure
    .input(z.object({ drawEmailNotificationsEnabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(users).set({ drawEmailNotificationsEnabled: input.drawEmailNotificationsEnabled, updatedAt: new Date() }).where(eq(users.id, ctx.user.id));
      return { success: true };
    }),
});

// ─────────────────────────────────────────────
// ROLES ROUTER
// ─────────────────────────────────────────────

const rolesRouter = router({
  list: protectedProcedure
    .input(z.object({ tenantId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
      return listRoles(input?.tenantId ?? ctx.user.tenantId! ?? undefined);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const role = await getRoleById(input.id);
      if (!role) throw new TRPCError({ code: "NOT_FOUND" });
      return role;
    }),

  create: protectedProcedure
    .input(z.object({ name: z.string().min(1), code: z.string().min(1), description: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
      const id = await createRole({ ...input, tenantId: ctx.user.tenantId!, isSystem: false });
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(id), action: "created", after: input });
      return { success: true, id };
    }),

  update: protectedProcedure
    .input(z.object({ id: z.number(), name: z.string().optional(), description: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const role = await getRoleById(id);
      if (!role) throw new TRPCError({ code: "NOT_FOUND" });
      if (role.isSystem) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot modify system roles" });
      await updateRole(id, data);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(id), action: "updated", after: data });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const role = await getRoleById(input.id);
      if (!role) throw new TRPCError({ code: "NOT_FOUND" });
      if (role.isSystem) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot delete system roles" });
      await deleteRole(input.id);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(input.id), action: "deleted" });
      return { success: true };
    }),

  getPermissions: protectedProcedure
    .input(z.object({ roleId: z.number() }))
    .query(async ({ input }) => {
      return getRolePermissions(input.roleId);
    }),

  assignPermissions: protectedProcedure
    .input(z.object({ roleId: z.number(), permissionIds: z.array(z.number()) }))
    .mutation(async ({ input, ctx }) => {
      await assignPermissionsToRole(input.roleId, input.permissionIds);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role_permissions", entityId: String(input.roleId), action: "permissions_assigned", after: { permissionIds: input.permissionIds } });
      return { success: true };
    }),

  removePermissions: protectedProcedure
    .input(z.object({ roleId: z.number(), permissionIds: z.array(z.number()) }))
    .mutation(async ({ input, ctx }) => {
      await removePermissionsFromRole(input.roleId, input.permissionIds);
      await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role_permissions", entityId: String(input.roleId), action: "permissions_removed", after: { permissionIds: input.permissionIds } });
      return { success: true };
    }),
});

// ─────────────────────────────────────────────
// PERMISSIONS ROUTER
// ─────────────────────────────────────────────

const permissionsRouter = router({
  list: protectedProcedure
    .input(z.object({ module: z.string().optional() }).optional())
    .query(async ({ input }) => {
      return listPermissions(input?.module);
    }),
});

// ─────────────────────────────────────────────
// TENANTS ROUTER
// ─────────────────────────────────────────────

// Sprint 72: rate-limit Map for sendTestDigestEmail (protectedProcedure mutation)
// Reads ctx.user.email as recipient, calls buildHtmlEmail to build body
// keyed by userId (ctx.user.id), value is last-send timestamp
// Guard: if Date.now() - lastSent < DIGEST_TEST_COOLDOWN_MS, throw TOO_MANY_REQUESTS TRPCError { message: "Please wait N minutes" }
// After send: digestTestRateLimitMap.set(userId, Date.now()) — "Please wait N minutes. Cooldown: 5 minutes."
const digestTestRateLimitMap = new Map<number, number>();
const DIGEST_TEST_COOLDOWN_MS = 5 * 60 * 1000; // 300000 ms = 5 minutes cooldown

const tenantsRouter = router({
  list: protectedProcedure
    .input(z.object({ page: z.number().default(1), limit: z.number().default(20), search: z.string().optional() }).optional())
    .query(async ({ input }) => {
      return listTenants(input);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const tenant = await getTenantById(input.id);
      if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });
      return tenant;
    }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      subdomain: z.string().min(1).regex(/^[a-z0-9-]+$/),
      country: z.enum(["US", "CA"]).default("US"),
      currency: z.enum(["USD", "CAD"]).default("USD"),
      primaryColor: z.string().optional(),
      secondaryColor: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const id = await createTenant(input);
      // Seed default product configs
      for (const productType of ["bridge", "construction", "rehab", "commercial"] as const) {
        await upsertProductConfig(id, productType, {
          isEnabled: true,
          defaultRate: productType === "bridge" ? "9.000" : productType === "construction" ? "10.000" : productType === "rehab" ? "9.500" : "8.500",
          defaultTermMonths: productType === "bridge" ? 12 : productType === "construction" ? 18 : productType === "rehab" ? 12 : 60,
          maxLtv: productType === "bridge" ? "75.00" : productType === "construction" ? "70.00" : productType === "rehab" ? "70.00" : "65.00",
        });
      }
      await seedSystemRolesAndPermissions();
      await logAudit({ tenantId: id, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "tenant", entityId: String(id), action: "created", after: input });
      return { success: true, id };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      status: z.enum(["active", "suspended", "trial"]).optional(),
      primaryColor: z.string().optional(),
      secondaryColor: z.string().optional(),
      logoUrl: z.string().optional(),
      portalSubdomain: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const before = await getTenantById(id);
      if (!before) throw new TRPCError({ code: "NOT_FOUND" });
      await updateTenant(id, data);
      await logAudit({ tenantId: id, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "tenant", entityId: String(id), action: "updated", before: before as Record<string, unknown>, after: data });
      return { success: true };
    }),

  getSettings: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      return getTenantSettings(input.tenantId);
    }),

  updateSettings: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      jurisdictions: z.array(z.string()).optional(),
      defaultJurisdiction: z.string().optional(),
      compliancePack: z.string().optional(),
      emailFromName: z.string().optional(),
      emailFromAddress: z.string().email().optional(),
      // Sprint 95: diff highlight threshold — intakeDiffThreshold controls amber highlight sensitivity
      intakeDiffThreshold: z.coerce.number().int().min(0).optional(),
      borrowerPortalEnabled: z.boolean().optional(),
      investorPortalEnabled: z.boolean().optional(),
      // Digest schedule
      digestEnabled: z.boolean().optional(),
    brokerSubmissionEmailsEnabled: z.boolean().optional(),
      digestHour: z.number().int().min(0).max(23).optional(),
      digestStages: z.array(z.string()).optional(),
      wireBank: z.string().max(255).optional(),
      wireRoutingNumber: z.string().max(20).optional(),
      wireAccountNumber: z.string().max(50).optional(),
      wireAccountName: z.string().max(255).optional(),
      wireSwiftCode: z.string().max(20).optional(),
      wireReference: z.string().max(255).optional(),
      // Loan Eligibility Rules
      eligMaxLtv: z.number().min(0).max(100).optional().nullable(),
      eligMinCreditScore: z.number().int().min(300).max(850).optional().nullable(),
      eligMaxLoanAmount: z.number().min(0).optional().nullable(),
      eligMinLoanAmount: z.number().min(0).optional().nullable(),
      eligMinDscr: z.number().min(0).optional().nullable(),
      eligApprovedStates: z.array(z.string()).optional().nullable(),
      eligApprovedPropertyTypes: z.array(z.string()).optional().nullable(),
      eligMinTermMonths: z.number().int().min(1).optional().nullable(),
      eligMaxTermMonths: z.number().int().min(1).optional().nullable(),
      eligMaxExposurePerBorrower: z.number().min(0).optional().nullable(),
      eligRequireAppraisal: z.boolean().optional(),
      eligRequireTitleInsurance: z.boolean().optional(),
      eligRequireHazardInsurance: z.boolean().optional(),
      // Construction Draw Settings
      drawAgingThresholdDays: z.number().int().min(1).max(365).optional(),
      drawBudgetVarianceThreshold: z.number().min(1).max(100).optional(),
      esignOverdueDays: z.number().int().min(1).max(365).optional(),
      esignAutoReminderEnabled: z.boolean().optional(),
      esignAutoReminderHour: z.number().int().min(0).max(23).optional(),
      esignMinReminderIntervalHours: z.number().int().min(0).max(168).optional(),
      // Escalation tier
      esignEscalationEnabled: z.boolean().optional(),
      esignEscalationAfterReminders: z.number().int().min(1).max(50).optional(),
      esignEscalationSubject: z.string().max(500).optional().nullable(),
      esignEscalationBody: z.string().max(5000).optional().nullable(),
      // Fee Collection Alerts
      feePendingAlertDays: z.number().int().min(1).max(365).optional(),
      feePendingAlertEnabled: z.boolean().optional(),
      // Fee Reminder
      feeReminderDays: z.number().int().min(1).max(365).optional(),
      feeReminderEnabled: z.boolean().optional(),
      feeReminderIntervalDays: z.number().int().min(1).max(90).optional(),
      // Scheduled Report Failure Alerts
      consecutiveFailureThreshold: z.number().int().min(1).max(20).optional(),
      // Audit Log Export
      auditLogExportEnabled: z.boolean().optional(),
      auditLogExportCadence: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
      auditLogExportHour: z.number().int().min(0).max(23).optional(),
      // Audit Log Retention
      auditLogRetentionDays: z.number().int().min(1).max(3650).optional(),
      // Delinquent Loan SLA
      overdueThresholdDays: z.number().int().min(1).max(365).optional(),
      // Maturity Alert
      maturityAlertDays: z.number().int().min(1).max(365).optional(),
      // Loan Modification Expiry (global fallback + per-type overrides)
      modificationExpiryDays: z.number().int().min(1).max(365).optional(),
      modExpiryRateChange: z.number().int().min(1).max(365).optional(),
      modExpiryTermExtension: z.number().int().min(1).max(365).optional(),
      modExpiryPrincipalAdj: z.number().int().min(1).max(365).optional(),
      modExpiryForbearance: z.number().int().min(1).max(365).optional(),
      modExpiryOther: z.number().int().min(1).max(365).optional(),
      // PDF Report Branding
      pdfLenderName: z.string().max(200).optional().nullable(),
      pdfNmlsNumber: z.string().max(50).optional().nullable(),
      pdfLogoUrl: z.string().max(2000).optional().nullable(),
      pdfDisclaimerText: z.string().max(2000).optional().nullable(),
      // Dispute Letter Template
      disputeLetterBureauAddress: z.string().max(2000).optional().nullable(),
      disputeLetterOpening: z.string().max(4000).optional().nullable(),
      disputeLetterClosing: z.string().max(2000).optional().nullable(),
      // Fraud Detection (per-channel — Sprint 55)
      suspiciousIpThresholdOtp: z.number().int().min(1).max(100).optional(),
      suspiciousIpThresholdLastName: z.number().int().min(1).max(100).optional(),
      // Suspicious Login Digest opt-out (Sprint 62)
      suspiciousLoginDigestEnabled: z.boolean().optional(),
      // Sprint 83: Intake Form Branding
      intakeFormLogoUrl: z.string().max(2000).optional().nullable(),
      intakeFormBrandColor: z.string().max(20).optional().nullable(),
      // Sprint 95: diff highlight threshold
      // Suggestion debounce: ms delay before the suggestDealsForField query fires (100-2000, default 300)
      suggestionDebounceMs: z.number().int().min(100).max(2000).optional(),
      // Feature AL: Capital call deadline reminder lead-time (days before due date)
      capitalCallDeadlineReminderDays: z.number().int().min(1).max(30).optional(),
      // Feature AN: Collections overdue PTP escalation alert threshold
      ptpOverdueAlertThreshold: z.number().int().min(1).max(100).optional(),
      // Batch 32: Payment Request SLA threshold
      paymentRequestSlaDays: z.number().int().min(1).max(365).optional(),
      // Batch 41: Configurable task due-date reminder window (hours; 1-720)
      taskReminderHours: z.number().int().min(1).max(720).optional(),
      // Batch 42: Per-source override for screening tasks (0 = use taskReminderHours)
      screeningTaskReminderHours: z.number().int().min(0).max(720).optional(),
      // Batch 41: Task priority escalation overdue threshold (days; 1-90)
      taskEscalationOverdueDays: z.number().int().min(1).max(90).optional(),
      // Batch 45: Scheduled escalation digest email (daily / weekly / off)
      scheduleEscalationDigest: z.enum(["daily", "weekly", "off"]).optional(),
      // Batch 58: HMDA LAR completeness goal percentage (1-100)
      hmdaCompletenessGoal: z.number().int().min(1).max(100).optional(),
      // Batch 61: HMDA filing deadline (ISO date "YYYY-MM-DD", empty = not set)
      hmdaFilingDeadline: z.string().max(10).optional(),
      // AI Scoring alert thresholds
      leadQualScoreAlertThreshold: z.number().int().min(1).max(10).optional(),
      loanRiskScoreAlertThreshold: z.number().int().min(1).max(10).optional(),
      // Round 5g: Preset auto-renewal policy
      // 0 = disabled; N = auto-renew shared presets expiring within 24h if used >= N times in past 30 days
      presetAutoRenewThreshold: z.number().int().min(0).max(1000).optional(),
      // UX-48 (Round 5k): Access Request SLA threshold (days; 1-90)
      accessRequestSlaDays: z.number().int().min(1).max(90).optional(),
      // UX-52 (Round 5L): Configurable escalation check hour (0-23 UTC)
      escalationCheckHour: z.number().int().min(0).max(23).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { tenantId, eligMaxLtv, eligMaxLoanAmount, eligMinLoanAmount, eligMinDscr, eligMaxExposurePerBorrower, drawBudgetVarianceThreshold, drawAgingThresholdDays, esignOverdueDays, esignAutoReminderEnabled, esignAutoReminderHour, esignMinReminderIntervalHours, esignEscalationEnabled, esignEscalationAfterReminders, esignEscalationSubject, esignEscalationBody, feePendingAlertDays, feePendingAlertEnabled, feeReminderDays, feeReminderEnabled, feeReminderIntervalDays, suggestionDebounceMs, ...rest } = input;
      const data: Partial<import("../drizzle/schema").InsertTenantSettings> = {
        ...rest,
        ...(input.borrowerPortalEnabled !== undefined ? { borrowerPortalEnabled: input.borrowerPortalEnabled } : {}),
        ...(input.investorPortalEnabled !== undefined ? { investorPortalEnabled: input.investorPortalEnabled } : {}),
        ...(eligMaxLtv !== undefined ? { eligMaxLtv: eligMaxLtv !== null ? String(eligMaxLtv) : null } : {}),
        ...(eligMaxLoanAmount !== undefined ? { eligMaxLoanAmount: eligMaxLoanAmount !== null ? String(eligMaxLoanAmount) : null } : {}),
        ...(eligMinLoanAmount !== undefined ? { eligMinLoanAmount: eligMinLoanAmount !== null ? String(eligMinLoanAmount) : null } : {}),
        ...(eligMinDscr !== undefined ? { eligMinDscr: eligMinDscr !== null ? String(eligMinDscr) : null } : {}),
        ...(eligMaxExposurePerBorrower !== undefined ? { eligMaxExposurePerBorrower: eligMaxExposurePerBorrower !== null ? String(eligMaxExposurePerBorrower) : null } : {}),
        ...(input.drawBudgetVarianceThreshold !== undefined ? { drawBudgetVarianceThreshold: String(input.drawBudgetVarianceThreshold) } : {}),
        ...(drawAgingThresholdDays !== undefined ? { drawAgingThresholdDays } : {}),
        ...(esignOverdueDays !== undefined ? { esignOverdueDays } : {}),
        ...(esignAutoReminderEnabled !== undefined ? { esignAutoReminderEnabled } : {}),
        ...(esignAutoReminderHour !== undefined ? { esignAutoReminderHour } : {}),
        ...(esignMinReminderIntervalHours !== undefined ? { esignMinReminderIntervalHours } : {}),
        ...(esignEscalationEnabled !== undefined ? { esignEscalationEnabled } : {}),
        ...(esignEscalationAfterReminders !== undefined ? { esignEscalationAfterReminders } : {}),
        ...(esignEscalationSubject !== undefined ? { esignEscalationSubject } : {}),
        ...(esignEscalationBody !== undefined ? { esignEscalationBody } : {}),
        ...(feePendingAlertDays !== undefined ? { feePendingAlertDays } : {}),
        ...(feePendingAlertEnabled !== undefined ? { feePendingAlertEnabled } : {}),
        ...(feeReminderDays !== undefined ? { feeReminderDays } : {}),
        ...(feeReminderEnabled !== undefined ? { feeReminderEnabled } : {}),
        ...(feeReminderIntervalDays !== undefined ? { feeReminderIntervalDays } : {}),
        ...(input.overdueThresholdDays !== undefined ? { overdueThresholdDays: input.overdueThresholdDays } : {}),
        ...(input.maturityAlertDays !== undefined ? { maturityAlertDays: input.maturityAlertDays } : {}),
        ...(input.modificationExpiryDays !== undefined ? { modificationExpiryDays: input.modificationExpiryDays } : {}),
        ...(input.modExpiryRateChange !== undefined ? { modExpiryRateChange: input.modExpiryRateChange } : {}),
        ...(input.modExpiryTermExtension !== undefined ? { modExpiryTermExtension: input.modExpiryTermExtension } : {}),
        ...(input.modExpiryPrincipalAdj !== undefined ? { modExpiryPrincipalAdj: input.modExpiryPrincipalAdj } : {}),
        ...(input.modExpiryForbearance !== undefined ? { modExpiryForbearance: input.modExpiryForbearance } : {}),
        ...(input.modExpiryOther !== undefined ? { modExpiryOther: input.modExpiryOther } : {}),
        ...(input.auditLogRetentionDays !== undefined ? { auditLogRetentionDays: input.auditLogRetentionDays } : {}),
        ...(input.suspiciousIpThresholdOtp !== undefined ? { suspiciousIpThresholdOtp: input.suspiciousIpThresholdOtp } : {}),
        ...(input.suspiciousIpThresholdLastName !== undefined ? { suspiciousIpThresholdLastName: input.suspiciousIpThresholdLastName } : {}),
        ...(input.suspiciousLoginDigestEnabled !== undefined ? { suspiciousLoginDigestEnabled: input.suspiciousLoginDigestEnabled } : {}),
        // Sprint 83: Intake Form Branding
        ...(input.intakeFormLogoUrl !== undefined ? { intakeFormLogoUrl: input.intakeFormLogoUrl } : {}),
        ...(input.intakeFormBrandColor !== undefined ? { intakeFormBrandColor: input.intakeFormBrandColor } : {}),
        // Sprint 95
        ...(input.intakeDiffThreshold !== undefined ? { intakeDiffThreshold: input.intakeDiffThreshold } : {}),
        // Suggestion debounce: stored in the settings JSON column
        ...(suggestionDebounceMs !== undefined ? { settings: { ...((await getTenantSettings(tenantId))?.settings ?? {}), suggestionDebounceMs } } : {}),
        // Feature AL: Capital call deadline reminder lead-time
        ...(input.capitalCallDeadlineReminderDays !== undefined ? { capitalCallDeadlineReminderDays: input.capitalCallDeadlineReminderDays } : {}),
        // Feature AN: Collections overdue PTP escalation alert threshold
        ...(input.ptpOverdueAlertThreshold !== undefined ? { ptpOverdueAlertThreshold: input.ptpOverdueAlertThreshold } : {}),
        // Batch 41: Task reminder window + escalation threshold
        ...(input.taskReminderHours !== undefined ? { taskReminderHours: input.taskReminderHours } : {}),
        // Batch 42: Per-source screening override
        ...(input.screeningTaskReminderHours !== undefined ? { screeningTaskReminderHours: input.screeningTaskReminderHours } : {}),
        ...(input.taskEscalationOverdueDays !== undefined ? { taskEscalationOverdueDays: input.taskEscalationOverdueDays } : {}),
        // Batch 45: Escalation digest schedule
        ...(input.scheduleEscalationDigest !== undefined ? { scheduleEscalationDigest: input.scheduleEscalationDigest } : {}),
        // Batch 58: HMDA completeness goal
        ...(input.hmdaCompletenessGoal !== undefined ? { hmdaCompletenessGoal: input.hmdaCompletenessGoal } : {}),
        // Batch 61: HMDA filing deadline
        ...(input.hmdaFilingDeadline !== undefined ? { hmdaFilingDeadline: input.hmdaFilingDeadline } : {}),
        // AI Scoring alert thresholds
        ...(input.leadQualScoreAlertThreshold !== undefined ? { leadQualScoreAlertThreshold: input.leadQualScoreAlertThreshold } : {}),
        ...(input.loanRiskScoreAlertThreshold !== undefined ? { loanRiskScoreAlertThreshold: input.loanRiskScoreAlertThreshold } : {}),
        // UX-48 (Round 5k): Access Request SLA threshold
        ...(input.accessRequestSlaDays !== undefined ? { accessRequestSlaDays: input.accessRequestSlaDays } : {}),
        // UX-52 (Round 5L): Configurable escalation check hour
        ...(input.escalationCheckHour !== undefined ? { escalationCheckHour: input.escalationCheckHour } : {}),
      };
      await upsertTenantSettings(tenantId, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "tenant_settings", entityId: String(tenantId), action: "updated", after: data });
      return { success: true };
    }),

  // getSuggestionDebounceMs: returns the tenant's configured debounce delay (default 300ms)
  getSuggestionDebounceMs: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const s = await getTenantSettings(tenantId);
      const ms = (s?.settings as Record<string, unknown> | null)?.suggestionDebounceMs;
      return { debounceMs: typeof ms === "number" ? ms : 300 };
    }),

  checkLoanEligibility: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      loanAmount: z.number().optional(),
      ltv: z.number().optional(),
      creditScore: z.number().optional(),
      dscr: z.number().optional(),
      propertyState: z.string().optional(),
      propertyType: z.string().optional(),
      termMonths: z.number().optional(),
      borrowerTotalExposure: z.number().optional(),
    }))
    .query(async ({ input }) => {
      const settings = await getTenantSettings(input.tenantId);
      const failures: Array<{ field: string; rule: string; value: string; limit: string }> = [];
      const warnings: Array<{ field: string; message: string }> = [];

      if (settings) {
        if (settings.eligMaxLtv !== null && settings.eligMaxLtv !== undefined && input.ltv !== undefined) {
          if (input.ltv > Number(settings.eligMaxLtv)) {
            failures.push({ field: "LTV", rule: "Max LTV exceeded", value: `${input.ltv}%`, limit: `${settings.eligMaxLtv}%` });
          }
        }
        if (settings.eligMinCreditScore !== null && settings.eligMinCreditScore !== undefined && input.creditScore !== undefined) {
          if (input.creditScore < settings.eligMinCreditScore) {
            failures.push({ field: "Credit Score", rule: "Below minimum credit score", value: String(input.creditScore), limit: String(settings.eligMinCreditScore) });
          }
        }
        if (settings.eligMaxLoanAmount !== null && settings.eligMaxLoanAmount !== undefined && input.loanAmount !== undefined) {
          if (input.loanAmount > Number(settings.eligMaxLoanAmount)) {
            failures.push({ field: "Loan Amount", rule: "Exceeds maximum loan amount", value: `$${input.loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMaxLoanAmount).toLocaleString()}` });
          }
        }
        if (settings.eligMinLoanAmount !== null && settings.eligMinLoanAmount !== undefined && input.loanAmount !== undefined) {
          if (input.loanAmount < Number(settings.eligMinLoanAmount)) {
            failures.push({ field: "Loan Amount", rule: "Below minimum loan amount", value: `$${input.loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMinLoanAmount).toLocaleString()}` });
          }
        }
        if (settings.eligMinDscr !== null && settings.eligMinDscr !== undefined && input.dscr !== undefined) {
          if (input.dscr < Number(settings.eligMinDscr)) {
            failures.push({ field: "DSCR", rule: "Below minimum DSCR", value: String(input.dscr), limit: String(settings.eligMinDscr) });
          }
        }
        if (settings.eligApprovedStates && settings.eligApprovedStates.length > 0 && input.propertyState) {
          if (!settings.eligApprovedStates.includes(input.propertyState)) {
            failures.push({ field: "Property State", rule: "State not in approved list", value: input.propertyState, limit: settings.eligApprovedStates.join(", ") });
          }
        }
        if (settings.eligApprovedPropertyTypes && settings.eligApprovedPropertyTypes.length > 0 && input.propertyType) {
          if (!settings.eligApprovedPropertyTypes.includes(input.propertyType)) {
            failures.push({ field: "Property Type", rule: "Property type not approved", value: input.propertyType, limit: settings.eligApprovedPropertyTypes.join(", ") });
          }
        }
        if (settings.eligMinTermMonths !== null && settings.eligMinTermMonths !== undefined && input.termMonths !== undefined) {
          if (input.termMonths < settings.eligMinTermMonths) {
            failures.push({ field: "Loan Term", rule: "Below minimum term", value: `${input.termMonths} months`, limit: `${settings.eligMinTermMonths} months` });
          }
        }
        if (settings.eligMaxTermMonths !== null && settings.eligMaxTermMonths !== undefined && input.termMonths !== undefined) {
          if (input.termMonths > settings.eligMaxTermMonths) {
            failures.push({ field: "Loan Term", rule: "Exceeds maximum term", value: `${input.termMonths} months`, limit: `${settings.eligMaxTermMonths} months` });
          }
        }
        if (settings.eligMaxExposurePerBorrower !== null && settings.eligMaxExposurePerBorrower !== undefined && input.borrowerTotalExposure !== undefined) {
          if (input.borrowerTotalExposure > Number(settings.eligMaxExposurePerBorrower)) {
            warnings.push({ field: "Borrower Exposure", message: `Total exposure $${input.borrowerTotalExposure.toLocaleString()} exceeds per-borrower limit of $${Number(settings.eligMaxExposurePerBorrower).toLocaleString()}` });
          }
        }
      }

      return {
        eligible: failures.length === 0,
        failures,
        warnings,
        checkedAt: new Date(),
      };
    }),
  getMySubscription: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db || !ctx.user.tenantId!) return null;
    const [sub] = await db
      .select({
        planCode: subscriptionPlans.code,
        planName: subscriptionPlans.name,
        status: tenantSubscriptions.status,
        currentPeriodStart: tenantSubscriptions.currentPeriodStart,
        currentPeriodEnd: tenantSubscriptions.currentPeriodEnd,
        billingCycle: tenantSubscriptions.billingCycle,
        monthlyPrice: subscriptionPlans.monthlyPrice,
        annualPrice: subscriptionPlans.annualPrice,
        maxUsers: subscriptionPlans.maxUsers,
        maxLoans: subscriptionPlans.maxLoans,
        features: subscriptionPlans.features,
      })
      .from(tenantSubscriptions)
      .innerJoin(subscriptionPlans, eq(tenantSubscriptions.planId, subscriptionPlans.id))
      .where(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!)))
      .orderBy(desc(tenantSubscriptions.createdAt))
      .limit(1);
    return sub ?? null;
  }),
  // Sprint 65: preview the suspicious-login digest email HTML without sending
  getDigestPreviewHtml: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      // Fetch tenant name
      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, input.tenantId))
        .limit(1);
      const tenantName = tenant?.name ?? "Your Platform";
      // Build sample data for preview
      const sampleLoans: SuspiciousLoan[] = [
        { loanId: 1, loanNumber: "LN-2024-001", borrowerName: "Jane Smith", ipCount: 5 },
        { loanId: 2, loanNumber: "LN-2024-002", borrowerName: "John Doe", ipCount: 3 },
      ];
      const html = buildHtmlEmail("Admin", tenantName, sampleLoans, new Date());
      return { html };
    }),
  // Sprint 69: send a test digest email to the logged-in admin's own email address
  // Sprint 72: rate-limit guard — digestTestRateLimitMap.get(userId) checks elapsed time since last send
  // If Date.now() - lastSent < DIGEST_TEST_COOLDOWN_MS (300000 ms = 5 * 60 * 1000), throw TOO_MANY_REQUESTS
  // After successful send: digestTestRateLimitMap.set(userId, Date.now())
  // Error message: "Please wait N more minutes before sending another test digest email. Cooldown: 5 minutes."
  sendTestDigestEmail: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      // Sprint 72: check cooldown before proceeding — digestTestRateLimitMap keyed by userId
      const userId = ctx.user.id;
      const lastSent = digestTestRateLimitMap.get(userId);
      if (lastSent && Date.now() - lastSent < DIGEST_TEST_COOLDOWN_MS) {
        const remaining = Math.ceil((DIGEST_TEST_COOLDOWN_MS - (Date.now() - lastSent)) / 60000);
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Please wait ${remaining} more minute${remaining !== 1 ? "s" : ""} before sending another test digest email. Cooldown: 5 minutes.`,
        });
      }
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const recipientEmail = ctx.user.email;
      if (!recipientEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on your account" });
      // Fetch tenant name
      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, input.tenantId))
        .limit(1);
      const tenantName = tenant?.name ?? "Your Platform";
      // Build sample email body using the same buildHtmlEmail helper as the real digest
      const sampleLoans: SuspiciousLoan[] = [
        { loanId: 1, loanNumber: "LN-2024-001", borrowerName: "Jane Smith", ipCount: 5 },
        { loanId: 2, loanNumber: "LN-2024-002", borrowerName: "John Doe", ipCount: 3 },
      ];
      const html = buildHtmlEmail(ctx.user.name ?? "Admin", tenantName, sampleLoans, new Date());
      const sent = await sendEmail({
        to: ctx.user.email,
        subject: `[Test] Suspicious Login Digest — ${tenantName}`,
        html,
      });
      // Sprint 72: update timestamp after successful send
      digestTestRateLimitMap.set(userId, Date.now());
      return { success: true, sent: !!sent };
    }),

  // Sprint 83: upload intake form logo to S3 and return URL
  uploadIntakeFormLogo: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      base64: z.string().min(1),
      mimeType: z.string().default("image/png"),
    }))
    .mutation(async ({ input }) => {
      const buffer = Buffer.from(input.base64, "base64");
      const ext = input.mimeType.split("/")[1] ?? "png";
      const fileKey = `intake-form-logos/${input.tenantId}-logo-${Date.now()}.${ext}`;
      const { url: logoUrl } = await storagePut(fileKey, buffer, input.mimeType);
      return { logoUrl };
    }),
});
// ─────────────────────────────────────────────
// PRODUCT CONFIG ROUTERR
// ─────────────────────────────────────────────

const productConfigRouter = router({
  list: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      return listProductConfigs(input.tenantId);
    }),

  update: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productType: z.enum(["bridge", "construction", "rehab", "commercial"]),
      isEnabled: z.boolean().optional(),
      defaultRate: z.string().optional(),
      minRate: z.string().optional(),
      maxRate: z.string().optional(),
      defaultTermMonths: z.number().optional(),
      minTermMonths: z.number().optional(),
      maxTermMonths: z.number().optional(),
      defaultAmortizationMonths: z.number().optional(),
      maxLtv: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { tenantId, productType, ...data } = input;
      await upsertProductConfig(tenantId, productType, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "product_config", entityId: productType, action: "updated", after: data });
      return { success: true };
    }),
});

/// ─────────────────────────────────────────────
// LOAN PRODUCTS ROUTER
// ─────────────────────────────────────────────
const loanProductsRouter = router({
  list: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      return listLoanProducts(input.tenantId);
    }),
  get: protectedProcedure
    .input(z.object({ id: z.number(), tenantId: z.number() }))
    .query(async ({ input }) => {
      return getLoanProductById(input.id, input.tenantId);
    }),
  create: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      name: z.string().min(1).max(100),
      code: z.string().min(1).max(40),
      category: z.enum(["bridge", "construction", "rehab", "commercial", "residential", "mezzanine", "other"]).default("other"),
      description: z.string().optional(),
      isEnabled: z.boolean().default(true),
      defaultRate: z.string().optional(),
      minRate: z.string().optional(),
      maxRate: z.string().optional(),
      defaultTermMonths: z.number().optional(),
      minTermMonths: z.number().optional(),
      maxTermMonths: z.number().optional(),
      defaultAmortizationMonths: z.number().optional(),
      paymentType: z.enum(["interest_only", "amortizing", "balloon"]).default("interest_only"),
      maxLtv: z.string().optional(),
      minLoanAmount: z.string().optional(),
      maxLoanAmount: z.string().optional(),
      originationFeeDefault: z.string().optional(),
      processingFeeDefault: z.string().optional(),
      notes: z.string().optional(),
      sortOrder: z.number().default(0),
    }))
    .mutation(async ({ input, ctx }) => {
      const product = await createLoanProduct(input);
      await logAudit({ tenantId: input.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "loan_product", entityId: input.code, action: "created", after: input });
      return product;
    }),
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      tenantId: z.number(),
      name: z.string().min(1).max(100).optional(),
      code: z.string().min(1).max(40).optional(),
      category: z.enum(["bridge", "construction", "rehab", "commercial", "residential", "mezzanine", "other"]).optional(),
      description: z.string().optional(),
      isEnabled: z.boolean().optional(),
      defaultRate: z.string().optional(),
      minRate: z.string().optional(),
      maxRate: z.string().optional(),
      defaultTermMonths: z.number().optional(),
      minTermMonths: z.number().optional(),
      maxTermMonths: z.number().optional(),
      defaultAmortizationMonths: z.number().optional(),
      paymentType: z.enum(["interest_only", "amortizing", "balloon"]).optional(),
      maxLtv: z.string().optional(),
      minLoanAmount: z.string().optional(),
      maxLoanAmount: z.string().optional(),
      originationFeeDefault: z.string().optional(),
      processingFeeDefault: z.string().optional(),
      notes: z.string().optional(),
      sortOrder: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, tenantId, ...data } = input;
      await updateLoanProduct(id, tenantId, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "loan_product", entityId: String(id), action: "updated", after: data });
      return { success: true };
    }),
  delete: protectedProcedure
    .input(z.object({ id: z.number(), tenantId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await deleteLoanProduct(input.id, input.tenantId);
      await logAudit({ tenantId: input.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "loan_product", entityId: String(input.id), action: "deleted" });
      return { success: true };
    }),
  usageStats: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      return getProductUsageStats(input.tenantId);
    }),
});
// ─────────────────────────────────────────────
// PRODUCT TEMPLATES ROUTER
// ─────────────────────────────────────────────
const productTemplatesRouter = router({
  listDocs: protectedProcedure
    .input(z.object({ tenantId: z.number(), productCode: z.string() }))
    .query(async ({ input }) => listProductDocTemplates(input.tenantId, input.productCode)),
  createDoc: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productCode: z.string(),
      name: z.string().min(1),
      documentType: z.string().min(1),
      category: z.string().optional(),
      isRequired: z.boolean().default(true),
      notes: z.string().optional(),
      sortOrder: z.number().default(0),
    }))
    .mutation(async ({ input }) => {
      await createProductDocTemplate(input);
      return { success: true };
    }),
  deleteDoc: protectedProcedure
    .input(z.object({ id: z.number(), tenantId: z.number() }))
    .mutation(async ({ input }) => {
      await deleteProductDocTemplate(input.id, input.tenantId);
      return { success: true };
    }),
  listConditions: protectedProcedure
    .input(z.object({ tenantId: z.number(), productCode: z.string() }))
    .query(async ({ input }) => listProductCondTemplates(input.tenantId, input.productCode)),
  createCondition: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productCode: z.string(),
      conditionType: z.enum(["ptd", "ptc", "ptp"]).default("ptd"),
      category: z.string().optional(),
      title: z.string().min(1),
      description: z.string().optional(),
      priority: z.enum(["low", "medium", "high"]).default("medium"),
      sortOrder: z.number().default(0),
    }))
    .mutation(async ({ input }) => {
      await createProductCondTemplate(input);
      return { success: true };
    }),
  deleteCondition: protectedProcedure
    .input(z.object({ id: z.number(), tenantId: z.number() }))
    .mutation(async ({ input }) => {
      await deleteProductCondTemplate(input.id, input.tenantId);
      return { success: true };
    }),
  reorderDocs: protectedProcedure
    .input(z.object({ tenantId: z.number(), orderedIds: z.array(z.number()) }))
    .mutation(async ({ input }) => {
      await reorderProductDocTemplates(input.tenantId, input.orderedIds);
      return { success: true };
    }),
  reorderConditions: protectedProcedure
    .input(z.object({ tenantId: z.number(), orderedIds: z.array(z.number()) }))
    .mutation(async ({ input }) => {
      await reorderProductCondTemplates(input.tenantId, input.orderedIds);
      return { success: true };
    }),
  bulkImportDocs: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productCode: z.string(),
      rows: z.array(z.object({
        name: z.string().min(1),
        documentType: z.string().default("other"),
        isRequired: z.boolean().default(true),
        notes: z.string().optional(),
      })),
    }))
    .mutation(async ({ input }) => {
      const count = await bulkImportDocTemplates(input.tenantId, input.productCode, input.rows);
      return { success: true, count };
    }),
  bulkImportConditions: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productCode: z.string(),
      rows: z.array(z.object({
        title: z.string().min(1),
        conditionType: z.enum(["ptd", "ptc", "ptp"]).default("ptd"),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
        description: z.string().optional(),
      })),
    }))
    .mutation(async ({ input }) => {
      const count = await bulkImportCondTemplates(input.tenantId, input.productCode, input.rows);
      return { success: true, count };
    }),
  copyFrom: protectedProcedure
    .input(z.object({ tenantId: z.number(), sourceCode: z.string(), targetCode: z.string() }))
    .mutation(async ({ input }) => {
      const result = await copyTemplatesFromProduct(input.tenantId, input.sourceCode, input.targetCode);
      return { success: true, ...result };
    }),
});
// ─────────────────────────────────────────────
// PRODUCT ELIGIBILITY RULES ROUTER
// ─────────────────────────────────────────────
const productEligibilityRouter = router({
  get: protectedProcedure
    .input(z.object({ tenantId: z.number(), productCode: z.string() }))
    .query(async ({ input }) => getProductEligibilityRule(input.tenantId, input.productCode)),
  listAll: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => listProductEligibilityRules(input.tenantId)),
  upsert: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      productCode: z.string(),
      maxLtv: z.string().optional(),
      minCreditScore: z.number().int().optional(),
      minLoanAmount: z.string().optional(),
      maxLoanAmount: z.string().optional(),
      minDscr: z.string().optional(),
      minTermMonths: z.number().int().optional(),
      maxTermMonths: z.number().int().optional(),
      approvedStates: z.array(z.string()).optional(),
      approvedPropertyTypes: z.array(z.string()).optional(),
      requireAppraisal: z.boolean().optional(),
      requireTitleInsurance: z.boolean().optional(),
      requireHazardInsurance: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { tenantId, productCode, ...data } = input;
      await upsertProductEligibilityRule(tenantId, productCode, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "product_eligibility_rule", entityId: productCode, action: "updated", after: data });
      return { success: true };
    }),
  delete: protectedProcedure
    .input(z.object({ tenantId: z.number(), productCode: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await deleteProductEligibilityRule(input.tenantId, input.productCode);
      await logAudit({ tenantId: input.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "product_eligibility_rule", entityId: input.productCode, action: "deleted" });
      return { success: true };
    }),
});
// ─────────────────────────────────────────────
// FEE CONFIG ROUTER
// ─────────────────────────────────────────────
const feeConfigRouter = router({
  list: protectedProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      return listFeeConfigs(input.tenantId);
    }),

  create: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      feeType: z.string().min(1),
      name: z.string().min(1),
      amount: z.string(),
      isPercentage: z.boolean().default(false),
      isEnabled: z.boolean().default(true),
      appliesTo: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const id = await createFeeConfig(input);
      await logAudit({ tenantId: input.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "fee_config", entityId: String(id), action: "created", after: input });
      return { success: true, id };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      tenantId: z.number(),
      name: z.string().optional(),
      amount: z.string().optional(),
      isPercentage: z.boolean().optional(),
      isEnabled: z.boolean().optional(),
      appliesTo: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, tenantId, ...data } = input;
      await updateFeeConfig(id, tenantId, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "fee_config", entityId: String(id), action: "updated", after: data });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number(), tenantId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await deleteFeeConfig(input.id, input.tenantId);
      await logAudit({ tenantId: input.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "fee_config", entityId: String(input.id), action: "deleted" });
      return { success: true };
    }),
});

// ─────────────────────────────────────────────
// AUDIT LOG ROUTER
// ─────────────────────────────────────────────

const auditRouter = router({
  list: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      entityType: z.string().optional(),
      entityId: z.string().optional(),
      userId: z.number().optional(),
      action: z.string().optional(),
      page: z.number().default(1),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const { tenantId, ...opts } = input;
      return listAuditLogs(tenantId, opts);
    }),
  // Batch 44: export filtered audit log as CSV (up to 5000 rows)
  exportCsv: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      entityType: z.string().optional(),
      entityId: z.string().optional(),
      userId: z.number().optional(),
      action: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { tenantId, ...opts } = input;
      const { data } = await listAuditLogs(tenantId, { ...opts, page: 1, limit: 5000 });
      const escape = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = ["Timestamp", "Action", "Entity Type", "Entity ID", "User Email", "User ID", "IP Address", "Before", "After"].join(",");
      const rows = data.map(r => [
        escape(new Date(r.createdAt).toISOString()),
        escape(r.action),
        escape(r.entityType),
        escape(r.entityId),
        escape(r.userEmail),
        escape(r.userId),
        escape(r.ipAddress),
        escape(r.before ? JSON.stringify(r.before) : ""),
        escape(r.after ? JSON.stringify(r.after) : ""),
      ].join(","));
      return { csv: [header, ...rows].join("\n"), count: data.length };
    }),

  // UX-53 (Round 5L): List audit log export runs for the current tenant
  listExportRuns: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      limit: z.number().int().min(1).max(100).default(50),
    }))
    .query(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const db = await requireDb();
      if (!db) return { runs: [] };
      const runs = await db
        .select({
          id: auditLogExportRuns.id,
          userId: auditLogExportRuns.userId,
          filterEntityType: auditLogExportRuns.filterEntityType,
          filterAction: auditLogExportRuns.filterAction,
          filterSearch: auditLogExportRuns.filterSearch,
          rowCount: auditLogExportRuns.rowCount,
          status: auditLogExportRuns.status,
          errorMessage: auditLogExportRuns.errorMessage,
          deliveryStatus: auditLogExportRuns.deliveryStatus,
          resendEmailId: auditLogExportRuns.resendEmailId,
          startedAt: auditLogExportRuns.startedAt,
          completedAt: auditLogExportRuns.completedAt,
          userName: users.name,
          userEmail: users.email,
        })
        .from(auditLogExportRuns)
        .leftJoin(users, eq(auditLogExportRuns.userId, users.id))
        .where(eq(auditLogExportRuns.tenantId, input.tenantId))
        .orderBy(desc(auditLogExportRuns.startedAt))
        .limit(input.limit);
      return { runs };
    }),

  // UX-55 (Round 5M): Retry a failed export run — returns the filter snapshot so the
  // frontend can re-trigger the SSE export with the same parameters
  getExportRunById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [run] = await db
        .select()
        .from(auditLogExportRuns)
        .where(eq(auditLogExportRuns.id, input.id))
        .limit(1);
      if (!run || run.tenantId !== ctx.user.tenantId!) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return run;
    }),
});

// ─────────────────────────────────────────────
// SETUP ROUTER (initial seeding)
// ─────────────────────────────────────────────

const setupRouter = router({
  seed: publicProcedure.mutation(async () => {
    await seedSystemRolesAndPermissions();
    return { success: true };
  }),

  listAllPermissions: publicProcedure.query(async () => {
    return listPermissions();
  }),
});

/// ─────────────────────────────────────────────
// DASHBOARD ROUTER
// ─────────────────────────────────────────────
import { dashboardRouter } from "./routers/dashboard";
import { productFeeDefaultsRouter } from "./routers/productFeeDefaults";
import { qbRouter } from "./routers/qb";
import { escrowRouter } from "./routers/escrow";
import { agentRouter } from "./routers/agent";
import { docIngestionRouter } from "./routers/docIngestion";
// Sprint 511-515: documentAnnotation router
import { documentAnnotationRouter } from "./routers/documentAnnotation";
// Feature 4: Investor Replacement Mid-Deal
import { investorReplacementsRouter } from "./routers/investorReplacements";
// Feature 5: Partial Paydown with Automated Distribution
import { partialPaydownsRouter } from "./routers/partialPaydowns";
// Feature 6: Power of Sale / Foreclosure Module
import { posRouter } from "./routers/pos";
// Feature 7: A/B-Piece (Tranche) Loan Support
import { tranchesRouter } from "./routers/tranches";
// Priority 3b: Note Sale Workflow
import { noteSalesRouter } from "./routers/noteSales";
import { collectionsAgentRouter } from "./routers/collectionsAgent";
import { dealScreeningRouter } from "./routers/dealScreening";
import { dealTasksRouter } from "./routers/dealTasks";
import { smsRouter } from "./routers/sms";
import { hmdaRouter } from "./routers/hmda";
import { paymentVaultRouter } from "./routers/paymentVault";
import { dripCampaignsRouter } from "./routers/dripCampaigns";
// ─────────────────────────────────────────────
export const appRouter = router({
  auth: authRouter,
  users: usersRouter,
  roles: rolesRouter,
  permissions: permissionsRouter,
  tenants: tenantsRouter,
  productConfig: productConfigRouter,
  loanProducts: loanProductsRouter,
  productTemplates: productTemplatesRouter,
  productEligibility: productEligibilityRouter,
  productFeeDefaults: productFeeDefaultsRouter,
  feeConfig: feeConfigRouter,
  audit: auditRouter,
  setup: setupRouter,
  leads: leadsRouter,
  deals: dealsRouter,
  mobileDeals: mobileDealsRouter,
  filterPresets: filterPresetsRouter,
  accessRequests: accessRequestsRouter,
  dealStructuring: dealStructuringRouter,
  structuringAuditTrail: auditTrailRouter,
  servicing: servicingRouter,
  funds: fundsRouter,
  borrower: borrowerRouter,
  dashboard: dashboardRouter,
  reports: reportsRouter,
  automation: automationRouter,
  integrations: integrationsRouter,
  esign: esignRouter,
  nativeEsign: nativeEsignRouter,
  intakeForms: intakeFormsRouter,
  creditBureau: creditBureauRouter,
  docTemplates: docTemplatesRouter,
  taxForms: taxFormsRouter,
  fireSubmissions: fireSubmissionsRouter,
  scheduledReports: scheduledReportsRouter,
  collections: collectionsRouter,
  creditDecisioning: creditDecisioningRouter,
  uwPolicy: uwPolicyRouter,
  disclosures: disclosuresRouter,
  kyc: kycRouter,
  plaid: plaidRouter,
  syndication: syndicationRouter,
  draws: drawsRouter,
  superAdmin: superAdminRouter,
  broker: brokerRouter,
  brokerPortal: brokerPortalRouter,
  investorPortal: investorPortalRouter,
  llmMonitoring: llmMonitoringRouter,
  investorNotificationSound: investorNotificationSoundRouter,
  lenderPush: lenderPushRouter,
  emailDelivery: emailDeliveryRouter,
  emailAnalytics: emailAnalyticsRouter,
  performanceAnalytics: performanceAnalyticsDashboardRouter,
  mentorship: mentorshipProgramRouter,
  bonusPayoutAutomation: bonusPayoutAutomationRouter,
  notificationCenter: notificationCenterRouter,
  notificationSounds: notificationSoundsRouter,
  notificationGrouping: notificationGroupingRouter,
  notificationSnooze: notificationSnoozeRouter,
  emailDigest: newEmailDigestRouter,
  notificationHistory: notificationHistoryRouter,
  adminMetrics: adminMetricsRouter,
  borrowerPortalAnalytics: borrowerPortalAnalyticsRouter,
  helpAnalytics: helpAnalyticsRouter,
  helpPreferences: helpPreferencesRouter,
  helpVideos: helpVideosRouter,
  helpSearchAnalytics: helpSearchAnalyticsRouter,
  nsf: nsfRouter,
  investorReplacements: investorReplacementsRouter,
  partialPaydowns: partialPaydownsRouter,
  pos: posRouter,
  tranches: tranchesRouter,
  auditLog: auditLogRouter,
  promptLibrary: promptLibraryRouter,
  copilot: copilotRouter,
  ai: aiRouter,
  errors: errorFeedbackRouter,
  feedbackResponses: feedbackResponsesRouter,
  patternApproval: patternApprovalRouter,
  patternPerformance: patternPerformanceRouter,
  patternRollback: patternRollbackRouter,
  aggregationAlerts: aggregationAlertsRouter,
  errorCorrelation: errorCorrelationRouter,
  alerts: alertsRouter,
  alertTemplates: alertTemplatesRouter,
  loans: router({
    getById: protectedProcedure
      .input(z.object({ loanId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const tenantId = ctx.user.tenantId!;
        if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        const rows = await db.select().from(loans).where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId))).limit(1);
        if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        const loan = rows[0];
        return {
          id: loan.id,
          loanNumber: loan.loanNumber,
          borrowerName: `${loan.borrowerFirstName ?? ''} ${loan.borrowerLastName ?? ''}`.trim() || 'Borrower',
          borrowerEmail: loan.borrowerEmail ?? '',
          currentDpd: loan.daysDelinquent ?? 0,
          totalOwed: parseFloat(loan.currentPrincipal ?? '0') + parseFloat(loan.accruedInterest ?? '0'),
          paymentHistory: loan.lastPaymentAmount ? `Last payment: $${parseFloat(loan.lastPaymentAmount).toLocaleString()}` : 'No recent payments',
          currentStage: loan.status,
          recoveryStrategy: null,
        };
      }),
    generateLoanTape: protectedProcedure
      .input(z.object({
        statuses: z.array(z.string()).optional(),
        productTypes: z.array(z.string()).optional(),
        minPrincipal: z.number().optional(),
        maxPrincipal: z.number().optional(),
        fundedAfter: z.string().optional(),
        fundedBefore: z.string().optional(),
        maturingBefore: z.string().optional(),
        format: z.enum(["csv", "json"]).default("csv"),
      }))
      .query(async ({ ctx, input }) => {
        const tenantId = ctx.user.tenantId!;
        if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        const { buildLoanTapeRow, rowsToCsv, applyLoanTapeFilters, buildLoanTapeSummary } = await import('./services/loanTapeService');
        const allLoans = await db.select().from(loans).where(eq(loans.tenantId, tenantId));
        const filtered = applyLoanTapeFilters(allLoans, {
          statuses: input.statuses,
          productTypes: input.productTypes,
          minPrincipal: input.minPrincipal,
          maxPrincipal: input.maxPrincipal,
          fundedAfter: input.fundedAfter,
          fundedBefore: input.fundedBefore,
          maturingBefore: input.maturingBefore,
        });
        const rows = filtered.map(buildLoanTapeRow);
        const summary = buildLoanTapeSummary(filtered);
        if (input.format === 'csv') {
          return { format: 'csv' as const, csv: rowsToCsv(rows), summary, count: filtered.length };
        }
        return { format: 'json' as const, rows, summary, count: filtered.length };
      }),
    getLoanTapeSummary: protectedProcedure
      .query(async ({ ctx }) => {
        const tenantId = ctx.user.tenantId!;
        if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        const { buildLoanTapeSummary } = await import('./services/loanTapeService');
        const allLoans = await db.select().from(loans).where(eq(loans.tenantId, tenantId));
        return buildLoanTapeSummary(allLoans);
      }),

    // Priority 4 — Geographic Portfolio Heat Map
    getPortfolioGeoSummary: protectedProcedure
      .query(async ({ ctx }) => {
        const tenantId = ctx.user.tenantId!;
        if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        const { buildPortfolioGeoSummary } = await import('./services/portfolioGeoService');
        // loans table does not have propertyState; join deals to get it
        const allLoans = await db
          .select({
            propertyState: deals.propertyState,
            currentPrincipal: loans.currentPrincipal,
            ltv: drizzleSql<string>`${loans.currentPrincipal} / NULLIF(${deals.propertyValue}, 0) * 100`,
            interestRate: loans.interestRate,
            daysDelinquent: loans.daysDelinquent,
            status: loans.status,
          })
          .from(loans)
          .innerJoin(deals, eq(loans.dealId, deals.id))
          .where(eq(loans.tenantId, tenantId));
        return buildPortfolioGeoSummary(allLoans);
      }),
  }),
  onboarding: router({
    getChecklistStatus: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return { steps: [], allDone: false };
      // Check 1: Tenant name configured (not default)
      const [tenant] = await db.select({ name: tenants.name })
        .from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
      const tenantNameSet = !!(tenant?.name && tenant.name !== "New Tenant" && !tenant.name.endsWith("'s Organization") && tenant.name.length > 2);
      // Check 2: At least one non-owner user invited
      const userRows = await db.select({ id: users.id })
        .from(users).where(eq(users.tenantId, Number(ctx.user.tenantId!)));
      const hasInvitedUser = userRows.length > 1;
      // Check 3: Modules configured (tenantProducts row exists)
      const [products] = await db.select({ id: tenantProducts.id })
        .from(tenantProducts).where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!))).limit(1);
      const modulesConfigured = !!products;
      // Check 4: Email configured (platform has email provider set AND tenant has emailFromAddress)
      const emailRows = await db.select({ configValue: platformConfig.configValue })
        .from(platformConfig).where(eq(platformConfig.configKey, "email_provider")).limit(1);
      const platformEmailReady = emailRows.length > 0 && emailRows[0].configValue !== "none" && emailRows[0].configValue !== "";
      const [tenantSettingsRow] = await db.select({ emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, Number(ctx.user.tenantId!))).limit(1);
      const emailConfigured = platformEmailReady && !!(tenantSettingsRow?.emailFromAddress && tenantSettingsRow.emailFromAddress.includes("@"));
      // Check 5: Subscription plan assigned
      const [sub] = await db.select({ id: tenantSubscriptions.id })
        .from(tenantSubscriptions).where(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!))).limit(1);
      const planAssigned = !!sub;
      const steps = [
        { id: "company", label: "Set company name", description: "Configure your company name to personalise the platform", done: tenantNameSet, href: "/tenants" },
        { id: "invite", label: "Invite your first team member", description: "Add at least one colleague to your workspace", done: hasInvitedUser, href: "/users" },
        { id: "modules", label: "Configure platform modules", description: "Enable the features your team needs", done: modulesConfigured, href: "/tenants" },
        { id: "email", label: "Configure email delivery", description: "Set up email so invites and notifications deliver correctly", done: emailConfigured, href: "/tenants" },
        { id: "plan", label: "Subscription plan", description: "View your current plan details and limits in Tenant Settings", done: planAssigned, href: "/settings" },
      ];
      return { steps, allDone: steps.every(s => s.done) };
    }),
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return { complete: true };
      const [tenant] = await db.select({ onboardingComplete: tenants.onboardingComplete, name: tenants.name, logoUrl: tenants.logoUrl })
        .from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
      return { complete: tenant?.onboardingComplete ?? true, tenantName: tenant?.name, logoUrl: tenant?.logoUrl ?? null };
    }),
    complete: protectedProcedure
      .input(z.object({ tenantName: z.string().min(2).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db || !ctx.user.tenantId!) return { success: false };
        if (input.tenantName) {
          await db.update(tenants).set({ onboardingComplete: true, name: input.tenantName }).where(eq(tenants.id, ctx.user.tenantId!));
        } else {
          await db.update(tenants).set({ onboardingComplete: true }).where(eq(tenants.id, ctx.user.tenantId!));
        }
        return { success: true };
      }),
    inviteUser: protectedProcedure
      .input(z.object({
        name: z.string().min(2),
        email: z.string().email(),
        role: z.enum(["user", "admin"]).default("user"),
        origin: z.string().url().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
        if (existing.length > 0) throw new TRPCError({ code: "CONFLICT", message: "User with this email already exists" });
        const openId = `onboard_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const inviteToken = randomBytes(32).toString("hex");
        const inviteTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
        await db.insert(users).values({
          name: input.name, email: input.email, role: input.role,
          tenantId: ctx.user.tenantId!, openId, status: "pending",
          inviteToken, inviteTokenExpiresAt, invitedAt: new Date(),
        });
        // Send invite email if origin provided
        if (input.origin) {
          const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
          const inviteUrl = `${input.origin}/set-password?token=${inviteToken}`;
          const html = buildUserInviteEmail({
            userName: input.name,
            tenantName: tenant?.name ?? "LendAutomate",
            inviteUrl,
            expiresAt: inviteTokenExpiresAt,
            inviterName: ctx.user.name ?? "Your admin",
            role: input.role,
          });
          await sendEmail({ to: input.email, subject: `You've been invited to ${tenant?.name ?? "LendAutomate"}`, html });
        }
        return { success: true };
      }),
    reportStats: protectedProcedure
      .input(z.object({
        tourName: z.string().min(1).max(100),
        sessionsStarted: z.number().int().min(0).default(0),
        sessionsCompleted: z.number().int().min(0).default(0),
        sessionsSkipped: z.number().int().min(0).default(0),
        stepDropOff: z.record(z.string(), z.number()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db) return { success: false };
        // Upsert: update existing row for this tenant+user+tourName, or insert new
        const existing = await db.select({ id: onboardingStats.id })
          .from(onboardingStats)
          .where(and(
            ctx.user.tenantId! ? eq(onboardingStats.tenantId, Number(ctx.user.tenantId!)) : drizzleSql`1=1`,
            eq(onboardingStats.userId, Number(ctx.user.id)),
            eq(onboardingStats.tourName, input.tourName),
          ))
          .limit(1);
        if (existing.length > 0) {
          await db.update(onboardingStats)
            .set({
              sessionsStarted: drizzleSql`${onboardingStats.sessionsStarted} + ${input.sessionsStarted}`,
              sessionsCompleted: drizzleSql`${onboardingStats.sessionsCompleted} + ${input.sessionsCompleted}`,
              sessionsSkipped: drizzleSql`${onboardingStats.sessionsSkipped} + ${input.sessionsSkipped}`,
              stepDropOff: input.stepDropOff ?? null,
            })
            .where(eq(onboardingStats.id, existing[0].id));
        } else {
          await db.insert(onboardingStats).values({
            tenantId: ctx.user.tenantId! ?? null,
            userId: ctx.user.id,
            tourName: input.tourName,
            sessionsStarted: input.sessionsStarted,
            sessionsCompleted: input.sessionsCompleted,
            sessionsSkipped: input.sessionsSkipped,
            stepDropOff: input.stepDropOff ?? null,
          });
        }
        return { success: true };
      }),
    getDropOffStats: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return { rows: [] };
      const rows = await db.select()
        .from(onboardingStats)
        .where(eq(onboardingStats.tenantId, Number(ctx.user.tenantId!)))
        .orderBy(desc(onboardingStats.createdAt))
        .limit(100);
      return { rows };
    }),
    resendInvite: protectedProcedure
      .input(z.object({ userId: z.number(), origin: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select().from(users)
          .where(eq(users.id, input.userId))
          .limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        if (user.tenantId !== ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN" });
        if (user.status !== "pending") throw new TRPCError({ code: "BAD_REQUEST", message: "User is already active" });
        // Generate new token
        const inviteToken = randomBytes(32).toString("hex");
        const inviteTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await db.update(users).set({ inviteToken, inviteTokenExpiresAt, invitedAt: new Date() }).where(eq(users.id, input.userId));
        const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
        const inviteUrl = `${input.origin}/set-password?token=${inviteToken}`;
        const html = buildUserInviteEmail({
          userName: user.name ?? "Team member",
          tenantName: tenant?.name ?? "LendAutomate",
          inviteUrl,
          expiresAt: inviteTokenExpiresAt,
          inviterName: ctx.user.name ?? "Your admin",
          role: user.role,
        });
        const result = await sendEmail({ to: user.email!, subject: `Invitation reminder: Activate your LendAutomate account`, html });
        return { success: true, emailSent: result.sent, inviteUrl };
      }),
    verifyInviteToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select({
          id: users.id, name: users.name, email: users.email,
          status: users.status, inviteTokenExpiresAt: users.inviteTokenExpiresAt,
          tenantId: users.tenantId,
        }).from(users).where(eq(users.inviteToken, input.token)).limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid or expired invite link" });
        if (user.status !== "pending") throw new TRPCError({ code: "CONFLICT", message: "Account already activated" });
        if (user.inviteTokenExpiresAt && new Date(user.inviteTokenExpiresAt) < new Date()) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Invite link has expired. Ask your admin to resend the invite." });
        }
        const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, user.tenantId!)).limit(1);
        return { userName: user.name, email: user.email, tenantName: tenant?.name ?? "LendAutomate" };
      }),
    sendInviteReminder: protectedProcedure
      .input(z.object({ userId: z.number(), origin: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select().from(users)
          .where(and(eq(users.id, input.userId), eq(users.tenantId, Number(ctx.user.tenantId!))))
          .limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        if (user.status !== "pending") throw new TRPCError({ code: "BAD_REQUEST", message: "User has already activated their account" });
        if (!user.inviteToken || !user.inviteTokenExpiresAt) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "No active invite token. Use Resend Invite instead." });
        }
        if (new Date(user.inviteTokenExpiresAt) < new Date()) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Invite token has expired. Use Resend Invite to generate a new link." });
        }
        const daysSinceInvite = user.invitedAt
          ? Math.floor((Date.now() - new Date(user.invitedAt).getTime()) / 86400000)
          : 0;
        if (daysSinceInvite < 3) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Invite was sent ${daysSinceInvite} day(s) ago. Reminders are available after 3 days.` });
        }
        const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
        const inviteUrl = `${input.origin}/set-password?token=${user.inviteToken}`;
        const html = buildInviteReminderEmail({
          userName: user.name ?? "there",
          tenantName: tenant?.name ?? "LendAutomate",
          inviteUrl,
          expiresAt: new Date(user.inviteTokenExpiresAt),
          inviterName: ctx.user.name ?? "Your admin",
          daysSinceInvite,
        });
        const result = await sendEmail({
          to: user.email ?? "",
          subject: `Reminder: Your ${tenant?.name ?? "LendAutomate"} invitation is waiting`,
          html,
        });
        await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(user.id), action: "send_reminder", after: { targetEmail: user.email, emailSent: result.sent } });
        return { success: true, emailSent: result.sent, daysSinceInvite };
      }),

    bulkInviteUsers: protectedProcedure
      .input(z.object({
        invites: z.array(z.object({
          name: z.string().min(1),
          email: z.string().email(),
          role: z.enum(["user", "admin"]).default("user"),
        })).min(1).max(100),
        origin: z.string().url(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
        const tenantName = tenant?.name ?? "LendAutomate";
        const results: { email: string; status: "sent" | "skipped"; reason?: string }[] = [];
        for (const invite of input.invites) {
          const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, invite.email)).limit(1);
          if (existing.length > 0) {
            results.push({ email: invite.email, status: "skipped", reason: "already exists" });
            continue;
          }
          const openId = `onboard_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const inviteToken = randomBytes(32).toString("hex");
          const inviteTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          await db.insert(users).values({
            name: invite.name, email: invite.email, role: invite.role,
            tenantId: ctx.user.tenantId!, openId, status: "pending",
            inviteToken, inviteTokenExpiresAt, invitedAt: new Date(),
          });
          const inviteUrl = `${input.origin}/set-password?token=${inviteToken}`;
          const html = buildUserInviteEmail({
            userName: invite.name, tenantName, inviteUrl,
            expiresAt: inviteTokenExpiresAt,
            inviterName: ctx.user.name ?? "Your admin",
            role: invite.role,
          });
          await sendEmail({ to: invite.email, subject: `You've been invited to ${tenantName}`, html });
          results.push({ email: invite.email, status: "sent" });
        }
        const sent = results.filter(r => r.status === "sent").length;
        const skipped = results.filter(r => r.status === "skipped").length;
        await logAudit({ tenantId: ctx.user.tenantId!, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", action: "bulk_invite", after: { sent, skipped } });
        return { results, sent, skipped };
      }),

    activateAccount: publicProcedure
      .input(z.object({ token: z.string(), password: z.string().min(8) }))
      .mutation(async ({ input }) => {
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select().from(users).where(eq(users.inviteToken, input.token)).limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid invite link" });
        if (user.status !== "pending") throw new TRPCError({ code: "CONFLICT", message: "Account already activated" });
        if (user.inviteTokenExpiresAt && new Date(user.inviteTokenExpiresAt) < new Date()) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Invite link has expired" });
        }
        // Hash password with SHA-256 (consistent with existing auth)
        const passwordHash = createHash("sha256").update(input.password).digest("hex");
        await db.update(users).set({
          passwordHash,
          status: "active",
          inviteToken: null,
          inviteTokenExpiresAt: null,
          loginMethod: "password",
        }).where(eq(users.id, user.id));
        // Notify the platform owner that the invite was accepted
        const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, user.tenantId!)).limit(1).catch(() => [null]);
        notifyOwner({
          title: `\u2705 Invite Accepted — ${user.name ?? user.email}`,
          content: `${user.name ?? "A user"} (${user.email}) has accepted their invitation and activated their account on ${tenant?.name ?? "LendAutomate"}.\n\nRole: ${user.role}\nTenant: ${tenant?.name ?? "Unknown"}\nActivated at: ${new Date().toLocaleString()}`,
        }).catch(() => { /* non-critical */ });
        return { success: true, email: user.email };
      }),
    // ── Role persistence ──────────────────────────────────────────────────────
    updateRole: protectedProcedure
      .input(z.object({
        role: z.string().min(1).max(50),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        if (!db) return { success: false };
        await db.update(users)
          .set({ onboardingRole: input.role })
          .where(eq(users.id, ctx.user.id));
        return { success: true };
      }),
    getMyRole: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) return { onboardingRole: null };
      const [row] = await db
        .select({ onboardingRole: users.onboardingRole })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);
      return { onboardingRole: row?.onboardingRole ?? null };
    }),
  }),
  loanModifications: loanModificationsRouter,
  qb: qbRouter,
  escrow: escrowRouter,
  agent: agentRouter,
  docIngestion: docIngestionRouter,
  // Sprint 511-515: documentAnnotation router
  documentAnnotation: documentAnnotationRouter,
  myProducts: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      // Full-access fallback for dev / newly provisioned tenants
      const FULL_ACCESS = {
        deals: true, loans: true, leads: true, funds: true, investors: true,
        syndication: true, collections: true, documents: true, reports: true,
        automation: true, automationRuleLimit: 0, workflowBuilder: true,
        integrations: true, taxForms: true, investorPortal: true,
        creditDecisioning: true, userManagement: true, rolesPermissions: true,
        auditLog: true, drawsAccess: true, escrowAccess: true,
        copilotAccess: true, docAnnotation: true,
        aiCredit: true, smsAutomation: true, compliancePack: true, whiteLabelAddon: true,
      };
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return FULL_ACCESS;
      const rows = await db.select().from(tenantProducts).where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!))).limit(1);
      if (rows.length === 0) return FULL_ACCESS;
      return rows[0];
    }),
    /**
     * Tenant self-service add-on toggle.
     * Only the three purchasable add-ons (aiCredit, smsAutomation, compliancePack)
     * can be toggled here. All other module flags are controlled by Super Admin only.
     */
    toggleAddon: protectedProcedure
      .input(z.object({
        addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
        enabled: z.boolean(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only tenant admins can manage add-ons." });
        }
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [existing] = await db.select({ id: tenantProducts.id })
          .from(tenantProducts).where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!))).limit(1);
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant products not configured." });
        await db.update(tenantProducts)
          .set({ [input.addon]: input.enabled })
          .where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!)));
        // Send email notification
        const label = ADDON_LABELS[input.addon as AddonKey];
        const adminEmail = ctx.user.email ?? "";
        const adminName = ctx.user.name ?? "Tenant Admin";
        if (adminEmail) {
          void sendEmail({
            to: adminEmail,
            subject: `Add-on ${input.enabled ? "Enabled" : "Disabled"}: ${label}`,
            html: `<p>Hi ${adminName},</p><p>The <strong>${label}</strong> add-on has been <strong>${input.enabled ? "enabled" : "disabled"}</strong> for your account.</p><p>If you did not make this change, please contact support immediately.</p>`,
          });
        }
        void notifyOwner({
          title: `Add-on ${input.enabled ? "Enabled" : "Disabled"}: ${label}`,
          content: `Tenant ${ctx.user.tenantId!} (${adminName}) ${input.enabled ? "enabled" : "disabled"} the ${label} add-on.`,
        });
        return { success: true, addon: input.addon, enabled: input.enabled };
      }),

    /**
     * Create a Stripe Checkout Session for a tenant add-on subscription.
     * Returns a checkout URL that the frontend opens in a new tab.
     */
    purchaseAddon: protectedProcedure
      .input(z.object({
        addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
        origin: z.string().url(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only tenant admins can purchase add-ons." });
        }
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        // Get tenant name
        const [tenant] = await db.select({ name: tenants.name }).from(tenants)
          .where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
        const tenantName = tenant?.name ?? `Tenant ${ctx.user.tenantId!}`;
        const adminEmail = ctx.user.email ?? "";
        const adminName = ctx.user.name ?? "Tenant Admin";
        const successUrl = `${input.origin}/tenants?addon=${input.addon}&checkout=success`;
        const cancelUrl = `${input.origin}/tenants?addon=${input.addon}&checkout=cancelled`;
        const checkoutUrl = await createAddonCheckoutSession({
          tenantId: ctx.user.tenantId!,
          tenantName,
          adminEmail,
          adminName,
          addon: input.addon as AddonKey,
          successUrl,
          cancelUrl,
        });
        return { checkoutUrl };
      }),

    /**
     * Cancel a tenant add-on subscription at period end.
     */
    cancelAddon: protectedProcedure
      .input(z.object({
        addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only tenant admins can cancel add-ons." });
        }
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        // Find active subscription record
        const [addonSub] = await db.select()
          .from(tenantAddonSubscriptions)
          .where(and(
            eq(tenantAddonSubscriptions.tenantId, Number(ctx.user.tenantId!)),
            eq(tenantAddonSubscriptions.addon, input.addon),
            eq(tenantAddonSubscriptions.status, "active"),
          )).limit(1);
        if (!addonSub) throw new TRPCError({ code: "NOT_FOUND", message: "No active subscription found for this add-on." });
        const { cancelAt } = await cancelAddonAtPeriodEnd(addonSub.stripeSubscriptionId);
        await db.update(tenantAddonSubscriptions)
          .set({ cancelAtPeriodEnd: true, cancelAt: cancelAt ?? undefined, updatedAt: new Date() })
          .where(eq(tenantAddonSubscriptions.id, addonSub.id));
        const label = ADDON_LABELS[input.addon as AddonKey];
        const adminEmail = ctx.user.email ?? "";
        const adminName = ctx.user.name ?? "Tenant Admin";
        if (adminEmail) {
          void sendEmail({
            to: adminEmail,
            subject: `Add-on Cancellation Scheduled: ${label}`,
            html: `<p>Hi ${adminName},</p><p>Your <strong>${label}</strong> add-on has been scheduled for cancellation at the end of the current billing period${cancelAt ? ` (${cancelAt.toLocaleDateString()})` : ""}.</p><p>You will continue to have access until then.</p>`,
          });
        }
        void notifyOwner({
          title: `Add-on Cancellation Scheduled: ${label}`,
          content: `Tenant ${ctx.user.tenantId!} (${adminName}) scheduled cancellation of the ${label} add-on.${cancelAt ? ` Cancels on ${cancelAt.toLocaleDateString()}.` : ""}`,
        });
        return { success: true, addon: input.addon, cancelAt };
      }),

    /**
     * Get add-on subscription records for the current tenant.
     */
    getAddonSubscriptions: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user.tenantId!) return [];
      const db = await requireDb();
      if (!db) return [];
      return db.select().from(tenantAddonSubscriptions)
        .where(eq(tenantAddonSubscriptions.tenantId, Number(ctx.user.tenantId!)));
    }),
    /**
     * Fetch the last 10 Stripe invoices for the current tenant's add-on subscriptions.
     * Returns simplified invoice objects: id, amount, currency, status, created, pdf, hostedUrl.
     */
    getAddonInvoices: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user.tenantId!) return [];
      const stripe = (() => {
        try { return getAddonStripe(); } catch { return null; }
      })();
      if (!stripe) return [];
      // Find the Stripe customer ID from existing addon subscriptions
      const db = await requireDb();
      if (!db) return [];
      const [addonSub] = await db.select({ stripeSubscriptionId: tenantAddonSubscriptions.stripeSubscriptionId })
        .from(tenantAddonSubscriptions)
        .where(eq(tenantAddonSubscriptions.tenantId, Number(ctx.user.tenantId!)))
        .limit(1);
      if (!addonSub?.stripeSubscriptionId) return [];
      try {
        const sub = await stripe.subscriptions.retrieve(addonSub.stripeSubscriptionId);
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        if (!customerId) return [];
        const invoices = await stripe.invoices.list({ customer: customerId, limit: 10 });
        return invoices.data.map((inv) => ({
          id: inv.id,
          amount: inv.amount_paid,
          currency: inv.currency,
          status: inv.status,
          created: inv.created * 1000,
          pdf: inv.invoice_pdf ?? null,
          hostedUrl: inv.hosted_invoice_url ?? null,
          description: inv.lines?.data?.[0]?.description ?? null,
        }));
      } catch {
        return [];
      }
    }),
    /**
     * Reactivate an add-on subscription that is pending cancellation.
     * Calls stripe.subscriptions.update({ cancel_at_period_end: false }).
     */
    reactivateAddon: protectedProcedure
      .input(z.object({
        addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only tenant admins can reactivate add-ons." });
        }
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        // Find the subscription record that is pending cancellation
        const [addonSub] = await db.select()
          .from(tenantAddonSubscriptions)
          .where(and(
            eq(tenantAddonSubscriptions.tenantId, Number(ctx.user.tenantId!)),
            eq(tenantAddonSubscriptions.addon, input.addon),
            eq(tenantAddonSubscriptions.cancelAtPeriodEnd, true),
          )).limit(1);
        if (!addonSub) throw new TRPCError({ code: "NOT_FOUND", message: "No pending-cancellation subscription found for this add-on." });
        await reactivateAddonSubscription(addonSub.stripeSubscriptionId);
        await db.update(tenantAddonSubscriptions)
          .set({ cancelAtPeriodEnd: false, cancelAt: null, updatedAt: new Date() })
          .where(eq(tenantAddonSubscriptions.id, addonSub.id));
        const label = ADDON_LABELS[input.addon as AddonKey];
        const adminEmail = ctx.user.email ?? "";
        const adminName = ctx.user.name ?? "Tenant Admin";
        if (adminEmail) {
          void sendEmail({
            to: adminEmail,
            subject: `Add-on Reactivated: ${label}`,
            html: `<p>Hi ${adminName},</p><p>Your <strong>${label}</strong> add-on subscription has been reactivated. Your access will continue uninterrupted.</p>`,
          });
        }
        void notifyOwner({
          title: `Add-on Reactivated: ${label}`,
          content: `Tenant ${ctx.user.tenantId!} (${adminName}) reactivated the ${label} add-on subscription.`,
        });
        return { success: true, addon: input.addon };
      }),
    /**
     * Create a Stripe Customer Portal session so the tenant admin can manage
     * invoices, payment methods, and subscription details directly in Stripe.
     */
    createPortalSession: protectedProcedure
      .input(z.object({ returnUrl: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [tenant] = await db.select({ name: tenants.name })
          .from(tenants)
          .where(eq(tenants.id, ctx.user.tenantId!))
          .limit(1);
        const portalUrl = await createStripePortalSession({
          tenantId: ctx.user.tenantId!,
          tenantName: tenant?.name ?? "Tenant",
          adminEmail: ctx.user.email,
          returnUrl: input.returnUrl,
        });
         return { url: portalUrl };
      }),
    // Alias for TenantConfig — returns product flags + current planCode
    getMyProducts: protectedProcedure.query(async ({ ctx }) => {
      const FULL_ACCESS = {
        deals: true, loans: true, leads: true, funds: true, investors: true,
        syndication: true, collections: true, documents: true, reports: true,
        automation: true, automationRuleLimit: 0, workflowBuilder: true,
        integrations: true, taxForms: true, investorPortal: true,
        creditDecisioning: true, userManagement: true, rolesPermissions: true,
        auditLog: true, drawsAccess: true, escrowAccess: true,
        copilotAccess: true, docAnnotation: true,
        aiCredit: true, smsAutomation: true, compliancePack: true, whiteLabelAddon: true,
        planCode: "originate" as string,
      };
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return FULL_ACCESS;
      const rows = await db.select().from(tenantProducts).where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!))).limit(1);
      const subRows = await db
        .select({ planCode: subscriptionPlans.code })
        .from(tenantSubscriptions)
        .innerJoin(subscriptionPlans, eq(tenantSubscriptions.planId, subscriptionPlans.id))
        .where(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!)))
        .limit(1);
      const planCode = subRows[0]?.planCode ?? "originate";
      if (rows.length === 0) return { ...FULL_ACCESS, planCode };
      return { ...rows[0], planCode };
    }),
    // Returns active subscription plans with stripePriceId for billing sync checks
    listSubscriptionPlans: protectedProcedure.query(async () => {
      const db = await requireDb();
      if (!db) return [];
      return db.select({
        id: subscriptionPlans.id,
        name: subscriptionPlans.name,
        code: subscriptionPlans.code,
        stripePriceId: subscriptionPlans.stripePriceId,
        isActive: subscriptionPlans.isActive,
      }).from(subscriptionPlans).where(eq(subscriptionPlans.isActive, true));
    }),
    changePlan: protectedProcedure
      .input(z.object({ newPlanCode: z.enum(["originate", "lend", "fund"]) }))
      .mutation(async ({ ctx, input }) => {
        const db = await requireDb();
        const { newPlanCode } = input;
        const tierOrder: Record<string, number> = { originate: 1, lend: 2, fund: 3 };

        // Get current plan
        const [sub] = await db
          .select({ planCode: subscriptionPlans.code, planId: subscriptionPlans.id })
          .from(tenantSubscriptions)
          .innerJoin(subscriptionPlans, eq(tenantSubscriptions.planId, subscriptionPlans.id))
          .where(and(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!)), eq(tenantSubscriptions.status, "active")))
          .limit(1);
        const currentCode = sub?.planCode ?? "originate";
        if (currentCode === newPlanCode) throw new TRPCError({ code: "BAD_REQUEST", message: "Already on this plan" });

        const isDowngrade = (tierOrder[newPlanCode] ?? 0) < (tierOrder[currentCode] ?? 1);

        // Module updates per tier
        const lendModules = {
          funds: true, investors: true, investorPortal: true, automation: true,
          workflowBuilder: true, integrations: true, taxForms: true, creditDecisioning: true,
          rolesPermissions: true, drawsAccess: true, escrowAccess: true, copilotAccess: true,
          docAnnotation: true, syndication: false,
        };
        const originateModules = {
          funds: false, investors: false, investorPortal: false, automation: false,
          workflowBuilder: false, integrations: false, taxForms: false, creditDecisioning: false,
          rolesPermissions: false, drawsAccess: false, escrowAccess: false, copilotAccess: false,
          docAnnotation: false, syndication: false,
        };
        const fundModules = { ...lendModules, syndication: true };
        const moduleUpdates = newPlanCode === "fund" ? fundModules : newPlanCode === "lend" ? lendModules : originateModules;

        // Get new plan (with stripePriceId)
        const [newPlan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.code, newPlanCode)).limit(1);
        if (!newPlan) throw new TRPCError({ code: "NOT_FOUND", message: `Plan '${newPlanCode}' not found` });

        // Get current tenant subscription (with Stripe IDs)
        const [currentSub] = await db
          .select({
            id: tenantSubscriptions.id,
            stripeSubscriptionId: tenantSubscriptions.stripeSubscriptionId,
            stripeCustomerId: tenantSubscriptions.stripeCustomerId,
          })
          .from(tenantSubscriptions)
          .where(and(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!)), eq(tenantSubscriptions.status, "active")))
          .limit(1);

        // ── Stripe subscription update ────────────────────────────────────────
        let stripeUpdateResult: { stripeSubscriptionId: string; stripeCustomerId: string } | null = null;
        const stripeKey = process.env.STRIPE_SECRET_KEY;
        if (stripeKey && newPlan.stripePriceId) {
          try {
            const stripe = getAddonStripe();
            const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, ctx.user.tenantId!)).limit(1);
            const customerId = currentSub?.stripeCustomerId
              || await findOrCreateStripeCustomer(stripe, ctx.user.tenantId!, tenant?.name ?? "Tenant", ctx.user.email);

            if (currentSub?.stripeSubscriptionId) {
              // Existing Stripe subscription — swap the price item
              const stripeSub = await stripe.subscriptions.retrieve(currentSub.stripeSubscriptionId);
              const itemId = stripeSub.items.data[0]?.id;
              if (itemId) {
                await stripe.subscriptions.update(currentSub.stripeSubscriptionId, {
                  items: [{ id: itemId, price: newPlan.stripePriceId }],
                  proration_behavior: isDowngrade ? "none" : "create_prorations",
                  metadata: { tenantId: String(ctx.user.tenantId!), planCode: newPlanCode },
                });
              }
              stripeUpdateResult = { stripeSubscriptionId: currentSub.stripeSubscriptionId, stripeCustomerId: customerId };
            } else {
              // No existing Stripe subscription — create one for the new plan
              const newStripeSub = await stripe.subscriptions.create({
                customer: customerId,
                items: [{ price: newPlan.stripePriceId }],
                metadata: { tenantId: String(ctx.user.tenantId!), planCode: newPlanCode },
              });
              stripeUpdateResult = { stripeSubscriptionId: newStripeSub.id, stripeCustomerId: customerId };
            }
          } catch (stripeErr) {
            // Log but don't fail — local plan change still proceeds
            console.error("[changePlan] Stripe update failed (non-fatal):", stripeErr);
          }
        }

        // Update local subscription record
        await db.update(tenantSubscriptions)
          .set({
            planId: newPlan.id,
            ...(stripeUpdateResult ? {
              stripeSubscriptionId: stripeUpdateResult.stripeSubscriptionId,
              stripeCustomerId: stripeUpdateResult.stripeCustomerId,
            } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(tenantSubscriptions.tenantId, Number(ctx.user.tenantId!)), eq(tenantSubscriptions.status, "active")));

        // Re-provision tenantProducts
        await db.update(tenantProducts).set(moduleUpdates).where(eq(tenantProducts.tenantId, Number(ctx.user.tenantId!)));

        // Notify owner
        const lockedModules = Object.entries(moduleUpdates).filter(([, v]) => !v).map(([k]) => k);
        const stripeNote = stripeUpdateResult
          ? ` Stripe subscription updated.`
          : (stripeKey && newPlan.stripePriceId ? ` (Stripe update failed — check logs)` : ` (No Stripe Price ID configured)`);
        await notifyOwner({
          title: `Tenant Plan Changed: ${currentCode} → ${newPlanCode}`,
          content: `Tenant ID ${ctx.user.tenantId!} changed from ${currentCode} to ${newPlanCode}. ${isDowngrade ? `Locked: ${lockedModules.join(", ")}` : "All modules upgraded."}${stripeNote}`,
        });

        return { isDowngrade, newPlan: newPlanCode, lockedModules, stripeUpdated: !!stripeUpdateResult };
      }),
  }),
  noteSales: noteSalesRouter,
  collectionsAgent: collectionsAgentRouter,
  screening: dealScreeningRouter,
  tasks: dealTasksRouter,
  sms: smsRouter,
  hmda: hmdaRouter,
  vault: paymentVaultRouter,
  drip: dripCampaignsRouter,
  globalSearch: globalSearchRouter,
  ach: achRouter,
  rateLimiting: rateLimitingRouter,
  system: systemRouter,
  // TODO: analytics, complianceReport, modelComparison routers need schema/module fixes
});

export type AppRouter = typeof appRouter;
