import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { leadsRouter } from "./routers/leads";
import { fundsRouter } from "./routers/funds";
import { dealsRouter } from "./routers/deals";
import { servicingRouter } from "./routers/servicing";
import { borrowerRouter } from "./routers/borrower";
import { reportsRouter } from "./routers/reports";
import { automationRouter } from "./routers/automation";
import { integrationsRouter } from "./routers/integrations";
import { esignRouter } from "./routers/esign";
import { creditBureauRouter } from "./routers/creditBureau";
import { docTemplatesRouter } from "./routers/docTemplates";
import { taxFormsRouter } from "./routers/taxForms";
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
import { kycRouter } from "./routers/kyc";
import { plaidRouter } from "./routers/plaid";
import { syndicationRouter } from "./routers/syndication";
import { drawsRouter } from "./routers/draws";
import { superAdminRouter } from "./routers/superAdmin";
import { emailDeliveryRouter } from "./routers/emailDelivery";
import { emailAnalyticsRouter } from "./routers/emailAnalytics";
import { performanceAnalyticsDashboardRouter } from "./routers/performanceAnalyticsDashboard";
import { dealStructuringRouter } from "./routers/dealStructuring";
import { auditTrailRouter } from "./routers/auditTrail";

import { mentorshipProgramRouter } from "./routers/mentorshipProgram";
import { bonusPayoutAutomationRouter } from "./routers/bonusPayoutAutomation";
import { getLoanStats } from "./servicing.db";
import { getDb } from "./db";
import { eSignEnvelopes, dealDocuments, deals, tenantProducts, tenants, users, platformConfig, tenantSubscriptions, subscriptionPlans, tenantSettings, brokerDealSubmissions, feeReceiptLog, feeReminderLog, onboardingStats, loans } from "../drizzle/schema";
import { randomBytes, createHash } from "crypto";
import { sendEmail, buildUserInviteEmail, buildInviteReminderEmail, type EmailAttachment } from "./_core/email";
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
import { emailDigestRouter } from "./routers/emailDigest";
import { emailDigestRouter as newEmailDigestRouter } from "./routers/emailDigestRouter";
import { notificationHistoryRouter } from "./routers/notificationHistory";
import { adminMetricsRouter } from "./routers/adminMetrics";
import { helpAnalyticsRouter } from "./routers/helpAnalytics";
import { copilotRouter } from "./routers/copilot";
import { promptLibraryRouter } from "./routers/promptLibrary";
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
    if (ctx.user.tenantId) return { tenantId: ctx.user.tenantId, created: false };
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
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant context" });
      return listUsers(ctx.user.tenantId, input);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId && user.tenantId !== ctx.user.tenantId)) {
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
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant context" });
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
        tenantId: ctx.user.tenantId,
        status: "active",
        lastSignedIn: new Date(),
      });

      const newUser = await getUserByEmail(input.email);
      if (!newUser) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      if (input.roleId) {
        await assignRoleToUser(newUser.id, input.roleId, ctx.user.tenantId);
      }

      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(newUser.id), action: "created", after: { name: input.name, email: input.email } });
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
      if (!user || (ctx.user.tenantId && user.tenantId !== ctx.user.tenantId)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await updateUser(id, data);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(id), action: "updated", before: { name: user.name, status: user.status }, after: data });
      return { success: true };
    }),

  disable: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId && user.tenantId !== ctx.user.tenantId)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (input.id === ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot disable yourself" });
      await updateUser(input.id, { status: "inactive" });
      await revokeAllUserRefreshTokens(input.id);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(input.id), action: "disabled" });
      return { success: true };
    }),
  changeRole: protectedProcedure
    .input(z.object({ id: z.number(), role: z.enum(["admin", "user"]) }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can change roles" });
      const user = await getUserById(input.id);
      if (!user || (ctx.user.tenantId && user.tenantId !== ctx.user.tenantId)) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (input.id === ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot change your own role" });
      await updateUser(input.id, { role: input.role });
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(input.id), action: "updated", before: { role: user.role }, after: { role: input.role } });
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
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return getUserRoles(input.userId, ctx.user.tenantId);
    }),

  assignRole: protectedProcedure
    .input(z.object({ userId: z.number(), roleId: z.number(), scopeType: z.enum(["global", "team", "branch", "fund"]).default("global"), scopeId: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await assignRoleToUser(input.userId, input.roleId, ctx.user.tenantId, input.scopeType, input.scopeId);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user_role", entityId: String(input.userId), action: "role_assigned", after: { roleId: input.roleId, scopeType: input.scopeType } });
      return { success: true };
    }),

  removeRole: protectedProcedure
    .input(z.object({ userId: z.number(), roleId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await removeRoleFromUser(input.userId, input.roleId, ctx.user.tenantId);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user_role", entityId: String(input.userId), action: "role_removed", after: { roleId: input.roleId } });
      return { success: true };
    }),

  getPermissions: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input, ctx }) => {
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return getUserPermissions(input.userId, ctx.user.tenantId);
    }),
  updateNotificationPrefs: protectedProcedure
    .input(z.object({ drawEmailNotificationsEnabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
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
      return listRoles(input?.tenantId ?? ctx.user.tenantId ?? undefined);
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
      if (!ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const id = await createRole({ ...input, tenantId: ctx.user.tenantId, isSystem: false });
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(id), action: "created", after: input });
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
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(id), action: "updated", after: data });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const role = await getRoleById(input.id);
      if (!role) throw new TRPCError({ code: "NOT_FOUND" });
      if (role.isSystem) throw new TRPCError({ code: "FORBIDDEN", message: "Cannot delete system roles" });
      await deleteRole(input.id);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role", entityId: String(input.id), action: "deleted" });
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
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role_permissions", entityId: String(input.roleId), action: "permissions_assigned", after: { permissionIds: input.permissionIds } });
      return { success: true };
    }),

  removePermissions: protectedProcedure
    .input(z.object({ roleId: z.number(), permissionIds: z.array(z.number()) }))
    .mutation(async ({ input, ctx }) => {
      await removePermissionsFromRole(input.roleId, input.permissionIds);
      await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "role_permissions", entityId: String(input.roleId), action: "permissions_removed", after: { permissionIds: input.permissionIds } });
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
    }))
    .mutation(async ({ input, ctx }) => {
      const { tenantId, eligMaxLtv, eligMaxLoanAmount, eligMinLoanAmount, eligMinDscr, eligMaxExposurePerBorrower, drawBudgetVarianceThreshold, drawAgingThresholdDays, esignOverdueDays, esignAutoReminderEnabled, esignAutoReminderHour, esignMinReminderIntervalHours, esignEscalationEnabled, esignEscalationAfterReminders, esignEscalationSubject, esignEscalationBody, feePendingAlertDays, feePendingAlertEnabled, feeReminderDays, feeReminderEnabled, feeReminderIntervalDays, ...rest } = input;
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
      };
      await upsertTenantSettings(tenantId, data);
      await logAudit({ tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "tenant_settings", entityId: String(tenantId), action: "updated", after: data });
      return { success: true };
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
    const db = await getDb();
    if (!db || !ctx.user.tenantId) return null;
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
      .where(eq(tenantSubscriptions.tenantId, ctx.user.tenantId))
      .orderBy(desc(tenantSubscriptions.createdAt))
      .limit(1);
    return sub ?? null;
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
      page: z.number().default(1),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const { tenantId, ...opts } = input;
      return listAuditLogs(tenantId, opts);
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
const dashboardRouter = router({
  getRecentActivity: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getRecentActivity(ctx.user.tenantId, input?.limit ?? 15);
    }),
  getLOWorkload: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    // Fetch all open (non-terminal) deals for this tenant
    const openStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const dealsResult = await listDeals(tenantId, { limit: 500 });
    const openDeals = dealsResult.data.filter((d: { stage?: string | null }) => openStages.includes(d.stage ?? ""));
    // Get all users for name resolution
    const usersResult = await listUsers(tenantId, { limit: 500 });
    const userMap: Record<number, string> = {};
    usersResult.data.forEach((u: { id?: number | null; name?: string | null; email?: string | null }) => { if (u.id) userMap[u.id] = u.name ?? u.email ?? `User #${u.id}`; });
    // Aggregate per LO
    const loMap: Record<string, { loId: number | null; loName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of openDeals) {
      const key = deal.assignedLO != null ? String(deal.assignedLO) : "unassigned";
      if (!loMap[key]) {
        loMap[key] = {
          loId: deal.assignedLO ?? null,
          loName: deal.assignedLO != null ? (userMap[deal.assignedLO] ?? `User #${deal.assignedLO}`) : "Unassigned",
          openDeals: 0,
          pipelineVolume: 0,
        };
      }
      loMap[key].openDeals += 1;
      loMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    return Object.values(loMap).sort((a, b) => b.pipelineVolume - a.pipelineVolume);
  }),
  getUWWorkload: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    const openStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const dealsResult = await listDeals(tenantId, { limit: 500 });
    const openDeals = dealsResult.data.filter((d: { stage?: string | null }) => openStages.includes(d.stage ?? ""));
    const usersResult = await listUsers(tenantId, { limit: 500 });
    const userMap: Record<number, string> = {};
    usersResult.data.forEach((u: { id?: number | null; name?: string | null; email?: string | null }) => { if (u.id) userMap[u.id] = u.name ?? u.email ?? `User #${u.id}`; });
    // Aggregate per UW
    const uwMap: Record<string, { uwId: number | null; uwName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of openDeals) {
      const key = (deal as any).assignedUW != null ? String((deal as any).assignedUW) : "unassigned";
      if (!uwMap[key]) {
        uwMap[key] = {
          uwId: (deal as any).assignedUW ?? null,
          uwName: (deal as any).assignedUW != null ? (userMap[(deal as any).assignedUW] ?? `User #${(deal as any).assignedUW}`) : "Unassigned",
          openDeals: 0,
          pipelineVolume: 0,
        };
      }
      uwMap[key].openDeals += 1;
      uwMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    return Object.values(uwMap).sort((a, b) => b.pipelineVolume - a.pipelineVolume);
  }),
  getPendingSignatures: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    const db = await getDb();
    if (!db) return [];
    // Get sent/delivered envelopes (awaiting signature)
    const envelopes = await db
      .select()
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"])
        )
      )
      .orderBy(asc(eSignEnvelopes.createdAt))
      .limit(10);
    // Enrich with deal borrower name
    const dealIds = envelopes.map(e => e.dealId).filter((id): id is number => id != null);
    const dealMap: Record<number, { borrowerFirstName: string; borrowerLastName: string; loanNumber: string }> = {};
    if (dealIds.length > 0) {
      const dealRows = await db
        .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName, loanNumber: deals.loanNumber })
        .from(deals)
        .where(drizzleInArray(deals.id, dealIds));
      for (const d of dealRows) dealMap[d.id] = d;
    }
    const now = Date.now();
    return envelopes.map(e => {
      const deal = e.dealId ? dealMap[e.dealId] : null;
      const signers: Array<{ name: string; email: string; role: string; order: number; status: string; signedAt?: string }> = (e.signers as any) ?? [];
      const pendingSigners = signers.filter(s => s.status !== "signed" && s.status !== "completed");
      const daysSinceSent = Math.floor((now - new Date(e.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: e.id,
        subject: e.subject,
        status: e.status,
        dealId: e.dealId ?? null,
        loanId: e.loanId ?? null,
        loanNumber: deal?.loanNumber ?? null,
        borrowerName: deal ? `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim() : null,
        totalSigners: signers.length,
        pendingSigners: pendingSigners.length,
        pendingSignerNames: pendingSigners.map(s => s.name),
        daysSinceSent,
        createdAt: e.createdAt,
      };
    });
  }),

  getPendingSignaturesCount: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    const db = await getDb();
    if (!db) return { count: 0 };
    const rows = await db
      .select({ id: eSignEnvelopes.id })
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"])
        )
      );
    return { count: rows.length };
  }),
  getESignQueue: protectedProcedure
    .input(z.object({
      status: z.enum(["sent", "delivered", "completed", "declined", "voided", "all"]).optional().default("all"),
      search: z.string().optional(),
      minDaysOld: z.number().optional(),
      page: z.number().default(1),
      pageSize: z.number().default(50),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId;
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      // Fetch tenant esignOverdueDays setting
      const [tSettings] = await db.select({ esignOverdueDays: tenantSettings.esignOverdueDays }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const overdueDays = tSettings?.esignOverdueDays ?? 7;
      const conditions: any[] = [eq(eSignEnvelopes.tenantId, tenantId)];
      if (input.status && input.status !== "all") {
        conditions.push(eq(eSignEnvelopes.status, input.status as any));
      }
      if (input.search && input.search.trim()) {
        const term = `%${input.search.trim()}%`;
        conditions.push(drizzleSql`${eSignEnvelopes.subject} LIKE ${term}`);
      }
      if (input.minDaysOld && input.minDaysOld > 0) {
        const cutoff = new Date(Date.now() - input.minDaysOld * 24 * 60 * 60 * 1000);
        conditions.push(drizzleSql`${eSignEnvelopes.createdAt} <= ${cutoff}`);
      }
      const offset = (input.page - 1) * input.pageSize;
      const [rows, countRows] = await Promise.all([
        db.select()
          .from(eSignEnvelopes)
          .where(and(...conditions))
          .orderBy(desc(eSignEnvelopes.createdAt))
          .limit(input.pageSize)
          .offset(offset),
        db.select({ cnt: drizzleSql<number>`COUNT(*)` })
          .from(eSignEnvelopes)
          .where(and(...conditions)),
      ]);
      const dealIds = rows.map(e => e.dealId).filter((id): id is number => id != null);
      const dealMap: Record<number, { borrowerFirstName: string; borrowerLastName: string; loanNumber: string; stage: string }> = {};
      if (dealIds.length > 0) {
        const dealRows = await db
          .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName, loanNumber: deals.loanNumber, stage: deals.stage })
          .from(deals)
          .where(drizzleInArray(deals.id, dealIds));
        for (const d of dealRows) dealMap[d.id] = d;
      }
      const now = Date.now();
      const items = rows.map(e => {
        const deal = e.dealId ? dealMap[e.dealId] : null;
        const signers: Array<{ name: string; email: string; role: string; order: number; status: string; signedAt?: string }> = (e.signers as any) ?? [];
        const pendingSigners = signers.filter(s => s.status !== "signed" && s.status !== "completed");
        const signedSigners = signers.filter(s => s.status === "signed" || s.status === "completed");
        const daysSinceSent = Math.floor((now - new Date(e.createdAt).getTime()) / (1000 * 60 * 60 * 24));
        return {
          id: e.id,
          subject: e.subject,
          status: e.status,
          provider: e.provider,
          dealId: e.dealId ?? null,
          loanId: e.loanId ?? null,
          loanNumber: deal?.loanNumber ?? null,
          borrowerName: deal ? `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim() : null,
          dealStage: deal?.stage ?? null,
          totalSigners: signers.length,
          pendingSigners: pendingSigners.length,
          signedSigners: signedSigners.length,
          pendingSignerNames: pendingSigners.map(s => s.name),
          allSignerNames: signers.map(s => ({ name: s.name, email: s.email, status: s.status, signedAt: s.signedAt ?? null })),
          daysSinceSent,
          isOverdue: daysSinceSent >= overdueDays && (e.status === "sent" || e.status === "delivered"),
          completedAt: e.completedAt ? e.completedAt.toISOString() : null,
          voidedAt: e.voidedAt ? e.voidedAt.toISOString() : null,
          voidReason: e.voidReason ?? null,
          snoozedUntil: e.snoozedUntil ? e.snoozedUntil.toISOString() : null,
          isSnoozed: e.snoozedUntil != null && new Date(e.snoozedUntil) > new Date(),
          createdAt: e.createdAt,
          reminderCount: e.reminderCount ?? 0,
          escalationSentAt: e.escalationSentAt ? e.escalationSentAt.toISOString() : null,
        };
      });
      return { items, total: Number((countRows[0] as any)?.cnt ?? 0) };
    }),
    listAllDocuments: protectedProcedure
    .input(z.object({
      status: z.enum(["required", "pending", "received", "approved", "rejected", "waived", "all"]).optional().default("all"),
      category: z.string().optional(),
      dealId: z.number().optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(200).optional().default(100),
      offset: z.number().int().min(0).optional().default(0),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId;
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      const conditions: any[] = [eq(dealDocuments.tenantId, tenantId)];
      if (input.status && input.status !== "all") {
        conditions.push(eq(dealDocuments.status, input.status as any));
      }
      if (input.category) conditions.push(eq(dealDocuments.category, input.category));
      if (input.dealId) conditions.push(eq(dealDocuments.dealId, input.dealId));
      if (input.search) {
        conditions.push(
          or(
            like(dealDocuments.name, `%${input.search}%`),
            like(dealDocuments.documentType, `%${input.search}%`)
          )
        );
      }
      const whereClause = and(...conditions);
      const [rows, countRows] = await Promise.all([
        db.select({
          id: dealDocuments.id,
          dealId: dealDocuments.dealId,
          name: dealDocuments.name,
          documentType: dealDocuments.documentType,
          category: dealDocuments.category,
          status: dealDocuments.status,
          isRequired: dealDocuments.isRequired,
          fileUrl: dealDocuments.fileUrl,
          fileName: dealDocuments.fileName,
          uploadedAt: dealDocuments.uploadedAt,
          reviewedAt: dealDocuments.reviewedAt,
          rejectionReason: dealDocuments.rejectionReason,
          expiresAt: dealDocuments.expiresAt,
          notes: dealDocuments.notes,
          createdAt: dealDocuments.createdAt,
          updatedAt: dealDocuments.updatedAt,
          // Deal fields
          dealLoanNumber: deals.loanNumber,
          dealBorrowerFirst: deals.borrowerFirstName,
          dealBorrowerLast: deals.borrowerLastName,
          dealStage: deals.stage,
        })
        .from(dealDocuments)
        .leftJoin(deals, eq(dealDocuments.dealId, deals.id))
        .where(whereClause)
        .orderBy(desc(dealDocuments.updatedAt))
        .limit(input.limit)
        .offset(input.offset),
        db.select({ total: drizzleSql<number>`count(*)` })
        .from(dealDocuments)
        .where(whereClause),
      ]);
      return {
        items: rows.map(r => ({
          ...r,
          borrowerName: r.dealBorrowerFirst && r.dealBorrowerLast
            ? `${r.dealBorrowerFirst} ${r.dealBorrowerLast}`.trim()
            : null,
        })),
        total: Number(countRows[0]?.total ?? 0),
      };
    }),

  updateDocumentStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["required", "pending", "received", "approved", "rejected", "waived"]),
      rejectionReason: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [existing] = await db.select().from(dealDocuments)
        .where(and(eq(dealDocuments.id, input.id), eq(dealDocuments.tenantId, tenantId)))
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      const updateData: any = {
        status: input.status,
        updatedAt: new Date(),
      };
      if (input.rejectionReason !== undefined) updateData.rejectionReason = input.rejectionReason;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.status === "approved" || input.status === "rejected") {
        updateData.reviewedBy = ctx.user.id;
        updateData.reviewedAt = new Date();
      }
      await db.update(dealDocuments).set(updateData)
        .where(and(eq(dealDocuments.id, input.id), eq(dealDocuments.tenantId, tenantId)));
      return { success: true };
    }),

  getDocumentStats: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    const db = await getDb();
    if (!db) return { total: 0, required: 0, pending: 0, received: 0, approved: 0, rejected: 0, waived: 0 };
    const rows = await db
      .select({ status: dealDocuments.status, count: drizzleSql<number>`count(*)` })
      .from(dealDocuments)
      .where(eq(dealDocuments.tenantId, tenantId))
      .groupBy(dealDocuments.status);
    const stats: Record<string, number> = {};
    let total = 0;
    for (const r of rows) {
      stats[r.status] = Number(r.count);
      total += Number(r.count);
    }
    return {
      total,
      required: stats["required"] ?? 0,
      pending: stats["pending"] ?? 0,
      received: stats["received"] ?? 0,
      approved: stats["approved"] ?? 0,
      rejected: stats["rejected"] ?? 0,
      waived: stats["waived"] ?? 0,
    };
  }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId;
    const [loanStats, fundStats, dealStageCounts] = await Promise.all([
      getLoanStats(tenantId),
      getFundStats(tenantId),
      countDealsByStage(tenantId),
    ]);
    // Pipeline value = sum of loanAmount for non-terminal deals
    const pipelineStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const pipelineCount = dealStageCounts
      .filter((d) => pipelineStages.includes(d.stage))
      .reduce((s, d) => s + Number(d.count), 0);
    const fundedCount = dealStageCounts.find((d) => d.stage === "funded")?.count ?? "0";
    return {
      loans: {
        total: Number(loanStats?.totalLoans ?? 0),
        active: Number(loanStats?.activeLoans ?? 0),
        delinquent: Number(loanStats?.delinquentLoans ?? 0),
        totalPortfolio: Number(loanStats?.totalPortfolio ?? 0),
        totalAccruedInterest: Number(loanStats?.totalAccruedInterest ?? 0),
      },
      funds: {
        total: fundStats.totalFunds,
        active: fundStats.activeFunds,
        totalAUM: fundStats.totalAUM,
        totalCommitted: fundStats.totalCommitted,
        totalInvestors: fundStats.totalInvestors,
      },
      deals: {
        stageCounts: dealStageCounts,
        pipelineCount,
        fundedCount: Number(fundedCount),
      },
    };
  }),
  getPendingSubmissions: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) return { count: 0 };
    const [row] = await db
      .select({ total: drizzleSql<number>`count(*)` })
      .from(brokerDealSubmissions)
      .where(
        and(
          eq(brokerDealSubmissions.tenantId, tenantId),
          drizzleInArray(brokerDealSubmissions.status, ["submitted", "under_review"])
        )
      );
    return { count: Number(row?.total ?? 0) };
  }),

  getHighResistanceEnvelopes: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const tenantId = ctx.user.tenantId;
    const db = await getDb();
    if (!db) return { envelopes: [], escalationEnabled: false, threshold: 3 };
    const [tSettings] = await db
      .select({
        esignEscalationEnabled: tenantSettings.esignEscalationEnabled,
        esignEscalationAfterReminders: tenantSettings.esignEscalationAfterReminders,
      })
      .from(tenantSettings)
      .where(eq(tenantSettings.tenantId, tenantId))
      .limit(1);
    const threshold = tSettings?.esignEscalationAfterReminders ?? 3;
    // Find envelopes where reminderCount >= threshold AND escalationSentAt is null AND status is active
    const rows = await db
      .select({
        id: eSignEnvelopes.id,
        subject: eSignEnvelopes.subject,
        reminderCount: eSignEnvelopes.reminderCount,
        createdAt: eSignEnvelopes.createdAt,
        status: eSignEnvelopes.status,
      })
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"]),
          drizzleSql`${eSignEnvelopes.reminderCount} >= ${threshold}`,
          drizzleSql`${eSignEnvelopes.escalationSentAt} IS NULL`
        )
      )
      .orderBy(desc(eSignEnvelopes.reminderCount))
      .limit(10);
    return {
      envelopes: rows.map(r => ({
        id: r.id,
        subject: r.subject ?? "",
        reminderCount: r.reminderCount ?? 0,
        daysSinceSent: Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 86400000),
        status: r.status,
      })),
      escalationEnabled: tSettings?.esignEscalationEnabled ?? false,
      threshold,
    };
  }),
});
// ─────────────────────────────────────────────
// PRODUCT FEE DEFAULTS ROUTER
// ─────────────────────────────────────────────
const productFeeDefaultsRouter = router({
  list: protectedProcedure
    .input(z.object({ productCode: z.string() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return listProductFeeDefaults(tenantId, input.productCode);
    }),
  create: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      feeName: z.string().min(1),
      feeType: z.enum(["percent", "flat"]),
      feeValue: z.string(),
      feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).default("other"),
      isRequired: z.boolean().optional().default(true),
      sortOrder: z.number().int().optional().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return createProductFeeDefault({ tenantId, ...input });
    }),
  update: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      feeName: z.string().min(1).optional(),
      feeType: z.enum(["percent", "flat"]).optional(),
      feeValue: z.string().optional(),
      feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).optional(),
      isRequired: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const { id, ...data } = input;
      await updateProductFeeDefault(id, tenantId, { ...data, updatedByUserId: ctx.user.id } as any);
    }),
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await deleteProductFeeDefault(input.id, tenantId);
    }),
  reorder: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      orderedIds: z.array(z.number().int().positive()),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await Promise.all(
        input.orderedIds.map((id, idx) =>
          updateProductFeeDefault(id, tenantId, { sortOrder: idx })
        )
      );
    }),
  bulkImport: protectedProcedure
    .input(z.object({
      productCode: z.string(),
      rows: z.array(z.object({
        feeName: z.string().min(1),
        feeType: z.enum(["percent", "flat"]).default("flat"),
        feeValue: z.string(),
        feeCategory: z.enum(["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).default("other"),
        isRequired: z.boolean().default(true),
        notes: z.string().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const existing = await listProductFeeDefaults(tenantId, input.productCode);
      const baseOrder = existing.length > 0 ? Math.max(...existing.map(e => e.sortOrder ?? 0)) + 1 : 0;
      let count = 0;
      input.rows.forEach(async (row, i) => {
        await createProductFeeDefault({ tenantId, productCode: input.productCode, ...row, sortOrder: baseOrder + i });
        count++;
      });
      return { success: true, count };
    }),
  exportCsv: protectedProcedure
    .input(z.object({ productCode: z.string() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const rows = await listProductFeeDefaults(tenantId, input.productCode);
      const header = "feeName,feeType,feeValue,feeCategory,isRequired,notes";
      const lines = rows.map(r =>
        [
          `"${(r.feeName ?? "").replace(/"/g, '""')}"`,
          r.feeType,
          r.feeValue,
          r.feeCategory,
          r.isRequired ? "true" : "false",
          `"${(r.notes ?? "").replace(/"/g, '""')}"`,
        ].join(",")
      );
      return { csv: [header, ...lines].join("\n"), filename: `fee-defaults-${input.productCode}.csv` };
    }),
  copyFrom: protectedProcedure
    .input(z.object({ sourceCode: z.string(), targetCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const sourceFees = await listProductFeeDefaults(tenantId, input.sourceCode);
      if (sourceFees.length === 0) return { success: true, count: 0 };
      let count = 0;
      await Promise.all(sourceFees.map(async (fd, i) => {
        await createProductFeeDefault({
          tenantId,
          productCode: input.targetCode,
          feeName: fd.feeName,
          feeType: fd.feeType,
          feeValue: String(fd.feeValue),
          feeCategory: fd.feeCategory,
          isRequired: fd.isRequired,
          sortOrder: i,
          notes: fd.notes ?? undefined,
        });
        count++;
      }));
      return { success: true, count };
    }),
  updateDealFeeStatus: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      feeName: z.string(),
      status: z.enum(["pending", "collected", "waived"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const existing = await db.select({ dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      const current: Array<{ feeName: string; status: string; collectedAt?: number }> = (existing[0] as any)?.dealFeeStatuses ?? [];
      const updated = current.filter((f: any) => f.feeName !== input.feeName);
      const entry: { feeName: string; status: string; collectedAt?: number } = { feeName: input.feeName, status: input.status };
      if (input.status === "collected") entry.collectedAt = Date.now();
      updated.push(entry);
      await db.update(deals).set({ dealFeeStatuses: updated } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { success: true };
    }),
  markAllFeesCollected: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const row = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!row[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const fees: Array<{ name: string }> = (row[0] as any).otherFees ?? [];
      const existing: Array<{ feeName: string; status: string; collectedAt?: number }> = (row[0] as any).dealFeeStatuses ?? [];
      const now = Date.now();
      const updated = fees.map(f => {
        const prev = existing.find(s => s.feeName === f.name);
        if (prev?.status === "collected") return prev; // keep existing collectedAt
        return { feeName: f.name, status: "collected", collectedAt: now };
      });
      await db.update(deals).set({ dealFeeStatuses: updated } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { collected: updated.length };
    }),
  setFeeReminderOptOut: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      optOut: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const existing = await db.select({ id: deals.id })
        .from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!existing[0]) throw new TRPCError({ code: "NOT_FOUND" });
      await db.update(deals).set({ feeReminderOptOut: input.optOut } as any)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      return { success: true, optOut: input.optOut };
    }),
  getFeeCollectionSummary: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(), // ISO date string YYYY-MM-DD
      endDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch all active deals with fees for this tenant
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        feeReminderOptOut: (deals as any).feeReminderOptOut,
        createdAt: deals.createdAt,
      }).from(deals).where(eq(deals.tenantId, tenantId));

      let totalBilled = 0;
      let totalCollected = 0;
      let totalWaived = 0;
      let totalPending = 0;
      let feeCount = 0;
      const byCategory: Record<string, { billed: number; collected: number; waived: number; pending: number }> = {};

      for (const row of rows) {
        const fees: Array<{ name: string; amount: number; isPercent: boolean }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          const st = statuses.find(s => s.feeName === fee.name)?.status ?? "pending";
          totalBilled += amt;
          feeCount++;
          if (st === "collected") totalCollected += amt;
          else if (st === "waived") totalWaived += amt;
          else totalPending += amt;
          const cat = "other"; // simplified — could join with product_fee_defaults for category
          if (!byCategory[cat]) byCategory[cat] = { billed: 0, collected: 0, waived: 0, pending: 0 };
          byCategory[cat].billed += amt;
          if (st === "collected") byCategory[cat].collected += amt;
          else if (st === "waived") byCategory[cat].waived += amt;
          else byCategory[cat].pending += amt;
        }
      }

      // Top 5 deals by outstanding fees
      const dealSummaries = rows
        .map(row => {
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const outstanding = fees
            .filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending")
            .reduce((s, f) => s + Number(f.amount), 0);
          const collected = fees
            .filter(f => statuses.find(s => s.feeName === f.name)?.status === "collected")
            .reduce((s, f) => s + Number(f.amount), 0);
          return {
            dealId: row.id,
            loanNumber: row.loanNumber,
            borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
            borrowerEmail: row.borrowerEmail ?? null,
            productType: row.productType,
            totalFees: fees.reduce((s, f) => s + Number(f.amount), 0),
            collected,
            outstanding,
            remindersSuppressed: !!(row as any).feeReminderOptOut,
          };
        })
        .filter(d => d.totalFees > 0)
        .sort((a, b) => b.outstanding - a.outstanding)
        .slice(0, 10);

      return {
        totalBilled,
        totalCollected,
        totalWaived,
        totalPending,
        feeCount,
        collectionRate: totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 0,
        dealSummaries,
      };
    }),

  // ── Get deals with fees pending beyond threshold ─────────────────────────
  getPendingFeeAlerts: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Get tenant settings for threshold
      const settingsRows = await db.select({
        feePendingAlertDays: tenantSettings.feePendingAlertDays,
        feePendingAlertEnabled: tenantSettings.feePendingAlertEnabled,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = settingsRows[0];
      if (!settings?.feePendingAlertEnabled) return { alerts: [], thresholdDays: 30, enabled: false };
      const thresholdDays = settings.feePendingAlertDays ?? 30;
      const cutoff = new Date(Date.now() - thresholdDays * 24 * 60 * 60 * 1000);
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.tenantId, tenantId)));

      const alerts = rows
        .filter(row => {
          if (!row.createdAt || new Date(row.createdAt) > cutoff) return false;
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const hasPending = fees.some(f => {
            const st = statuses.find(s => s.feeName === f.name)?.status ?? "pending";
            return st === "pending";
          });
          return hasPending && fees.length > 0;
        })
        .map(row => {
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          const pendingAmount = fees
            .filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending")
            .reduce((s, f) => s + Number(f.amount), 0);
          const daysPending = Math.floor((Date.now() - new Date(row.createdAt!).getTime()) / (1000 * 60 * 60 * 24));
          return {
            dealId: row.id,
            loanNumber: row.loanNumber,
            borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
            productType: row.productType,
            pendingAmount,
            daysPending,
          };
        })
        .sort((a, b) => b.daysPending - a.daysPending)
        .slice(0, 20);

      return { alerts, thresholdDays, enabled: true };
    }),

  // ── Get individual fee line items for a deal (drill-down) ─────────────────
  getDealFeeDetails: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const row = rows[0];
      const fees: Array<{ name: string; amount: number; isPercent?: boolean }> = (row as any).otherFees ?? [];
      const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
      const lineItems = fees.map(f => {
        const st = statuses.find(s => s.feeName === f.name);
        return {
          name: f.name,
          amount: Number(f.amount),
          isPercent: f.isPercent ?? false,
          status: st?.status ?? "pending",
          collectedAt: st?.collectedAt ? new Date(st.collectedAt).toISOString() : null,
        };
      });
      return {
        dealId: row.id,
        loanNumber: row.loanNumber,
        borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
        productType: row.productType,
        lineItems,
      };
    }),

  // ── Send fee collection receipt email to borrower ─────────────────────────
  sendFeeCollectionReceipt: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch deal
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId))).limit(1);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const row = rows[0];
      if (!row.borrowerEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No borrower email on file for this deal." });

      const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
      const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
      const collectedFees = fees
        .map(f => {
          const st = statuses.find(s => s.feeName === f.name);
          return { name: f.name, amount: Number(f.amount), status: st?.status ?? "pending", collectedAt: st?.collectedAt };
        })
        .filter(f => f.status === "collected");

      if (collectedFees.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "No collected fees to receipt." });

      const total = collectedFees.reduce((s, f) => s + f.amount, 0);
      const borrowerName = `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim();
      const receiptDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

      // Fetch tenant settings for branding
      const tsRows = await db.select({ emailFromName: tenantSettings.emailFromName, emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const ts = tsRows[0];

      // Generate PDF using PDFKit
      const PDFDocument = (await import("pdfkit")).default;
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: "LETTER" });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        // Header
        const navy = "#1e3a5f";
        doc.rect(0, 0, doc.page.width, 70).fill(navy);
        doc.fillColor("white").fontSize(20).font("Helvetica-Bold").text("Fee Collection Receipt", 50, 22);
        doc.fillColor("white").fontSize(10).font("Helvetica").text(receiptDate, 50, 48);
        doc.moveDown(3);
        // Deal info
        doc.fillColor("#1e3a5f").fontSize(12).font("Helvetica-Bold").text("Deal Information", 50);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        doc.fillColor("#374151").fontSize(10).font("Helvetica");
        doc.text(`Loan Number: ${row.loanNumber}`, 50);
        doc.text(`Borrower: ${borrowerName}`, 50);
        doc.text(`Product Type: ${(row.productType ?? "").replace(/_/g, " ")}`, 50);
        doc.moveDown(1);
        // Fee table header
        doc.fillColor("#1e3a5f").fontSize(12).font("Helvetica-Bold").text("Collected Fees", 50);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        // Column headers
        doc.fillColor("#6b7280").fontSize(9).font("Helvetica-Bold");
        doc.text("Fee Name", 50, doc.y, { width: 260 });
        doc.text("Amount", 310, doc.y - doc.currentLineHeight(), { width: 120, align: "right" });
        doc.text("Collected At", 440, doc.y - doc.currentLineHeight(), { width: 110, align: "right" });
        doc.moveDown(0.2);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e2e8f0").stroke();
        doc.moveDown(0.3);
        // Fee rows
        doc.fillColor("#374151").fontSize(10).font("Helvetica");
        for (const fee of collectedFees) {
          const y = doc.y;
          const collectedStr = fee.collectedAt
            ? new Date(fee.collectedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
            : "—";
          doc.text(fee.name, 50, y, { width: 260 });
          doc.text(`$${fee.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 310, y, { width: 120, align: "right" });
          doc.text(collectedStr, 440, y, { width: 110, align: "right" });
          doc.moveDown(0.5);
        }
        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#1e3a5f").stroke();
        doc.moveDown(0.3);
        // Total
        doc.fillColor("#1e3a5f").fontSize(11).font("Helvetica-Bold");
        doc.text("Total Collected", 50, doc.y, { width: 380 });
        doc.text(`$${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 310, doc.y - doc.currentLineHeight(), { width: 120, align: "right" });
        doc.moveDown(2);
        doc.fillColor("#6b7280").fontSize(8).font("Helvetica").text("This is an official receipt for fees collected. Please retain for your records.", 50, doc.y, { align: "center", width: doc.page.width - 100 });
        doc.end();
      });

      // Upload PDF to S3
      const { storagePut } = await import("./storage");
      const fileKey = `fee-receipts/${tenantId}/${row.loanNumber}-receipt-${Date.now()}.pdf`;
      const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      // Send email with PDF attachment link
      const fromName = ts?.emailFromName || "LendAutomate";
      const fromAddress = ts?.emailFromAddress || "noreply@lendautomate.com";
      const feeRows = collectedFees.map(f =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${f.name}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right;color:#6b7280">${f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—"}</td></tr>`
      ).join("");
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0">
            <h1 style="color:white;margin:0;font-size:22px">Fee Collection Receipt</h1>
            <p style="color:#93c5fd;margin:4px 0 0">${receiptDate}</p>
          </div>
          <div style="background:#f8fafc;padding:24px 32px">
            <p style="color:#374151;margin:0 0 4px">Dear ${borrowerName},</p>
            <p style="color:#374151;margin:0 0 16px">This confirms that the following fees have been collected for loan <strong>${row.loanNumber}</strong>.</p>
            <table style="width:100%;border-collapse:collapse;background:white;border-radius:6px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
              <thead><tr style="background:#1e3a5f"><th style="padding:8px;color:white;text-align:left;font-size:12px">Fee</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Amount</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Collected</th></tr></thead>
              <tbody>${feeRows}</tbody>
              <tfoot><tr style="background:#f1f5f9"><td style="padding:8px;font-weight:bold">Total</td><td style="padding:8px;font-weight:bold;text-align:right">$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td></td></tr></tfoot>
            </table>
            <p style="margin:16px 0 0"><a href="${pdfUrl}" style="background:#1e3a5f;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">Download PDF Receipt</a></p>
          </div>
          <div style="background:#e2e8f0;padding:12px 32px;border-radius:0 0 8px 8px;text-align:center">
            <p style="color:#6b7280;font-size:11px;margin:0">This is an automated receipt. Please retain for your records.</p>
          </div>
        </div>`;

      const pdfAttachment: EmailAttachment = {
        filename: `fee-receipt-${row.loanNumber}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
        encoding: "binary",
      };

      const result = await sendEmail({
        to: row.borrowerEmail,
        subject: `Fee Collection Receipt — Loan ${row.loanNumber}`,
        html,
        attachments: [pdfAttachment],
      });

      // Log the dispatch to fee_receipt_log
      await db.insert(feeReceiptLog).values({
        tenantId,
        dealId: input.dealId,
        loanNumber: row.loanNumber ?? null,
        recipientEmail: row.borrowerEmail,
        recipientName: borrowerName || null,
        triggeredBy: "manual",
        actorId: (ctx.user as any).id ?? null,
        actorName: (ctx.user as any).name ?? null,
        sent: result.sent,
        errorMessage: result.error ?? null,
        pdfUrl,
      });

      return { sent: result.sent, pdfUrl, error: result.error };
    }),

  // ── Bulk receipt send ─────────────────────────────────────────────────────
  sendBulkFeeReceipts: protectedProcedure
    .input(z.object({ dealIds: z.array(z.number().int().positive()).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Fetch all requested deals in one query
      const rows = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(and(drizzleInArray(deals.id, input.dealIds), eq(deals.tenantId, tenantId)));

      const tsRows = await db.select({ emailFromName: tenantSettings.emailFromName, emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const ts = tsRows[0];

      const PDFDocument = (await import("pdfkit")).default;
      const { storagePut } = await import("./storage");

      const results: Array<{ dealId: number; loanNumber: string; borrowerEmail: string; sent: boolean; error?: string }> = [];

      for (const row of rows) {
        if (!row.borrowerEmail) {
          results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: "", sent: false, error: "No borrower email" });
          continue;
        }
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string; collectedAt?: number }> = (row as any).dealFeeStatuses ?? [];
        const collectedFees = fees
          .map(f => { const st = statuses.find(s => s.feeName === f.name); return { name: f.name, amount: Number(f.amount), status: st?.status ?? "pending", collectedAt: st?.collectedAt }; })
          .filter(f => f.status === "collected");
        if (collectedFees.length === 0) {
          results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: row.borrowerEmail, sent: false, error: "No collected fees" });
          continue;
        }
        const total = collectedFees.reduce((s, f) => s + f.amount, 0);
        const borrowerName = `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim();
        const receiptDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

        // Generate PDF
        const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
          const doc = new PDFDocument({ margin: 50, size: "LETTER" });
          const chunks: Buffer[] = [];
          doc.on("data", (c: Buffer) => chunks.push(c));
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.on("error", reject);
          const navy = "#1e3a5f";
          doc.rect(0, 0, doc.page.width, 70).fill(navy);
          doc.fillColor("white").fontSize(20).font("Helvetica-Bold").text("Fee Collection Receipt", 50, 22);
          doc.fillColor("white").fontSize(10).font("Helvetica").text(receiptDate, 50, 48);
          doc.fillColor("#1e293b").fontSize(12).font("Helvetica").text(`Dear ${borrowerName},`, 50, 90);
          doc.text(`This confirms fees collected for loan ${row.loanNumber}.`, 50, 110);
          let y = 145;
          doc.font("Helvetica-Bold").text("Fee", 50, y).text("Amount", 380, y).text("Collected", 460, y);
          doc.moveTo(50, y + 16).lineTo(560, y + 16).strokeColor("#e2e8f0").stroke();
          y += 24;
          for (const f of collectedFees) {
            doc.font("Helvetica").fontSize(10).fillColor("#374151");
            doc.text(f.name, 50, y).text(`$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 380, y).text(f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—", 460, y);
            y += 20;
          }
          doc.moveTo(50, y + 4).lineTo(560, y + 4).strokeColor("#cbd5e1").stroke();
          y += 12;
          doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a");
          doc.text("Total", 50, y).text(`$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 380, y);
          doc.end();
        });

        const fileKey = `fee-receipts/${tenantId}/${row.loanNumber}-receipt-${Date.now()}.pdf`;
        const { url: pdfUrl } = await storagePut(fileKey, pdfBuffer, "application/pdf");

        const feeRows = collectedFees.map(f =>
          `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${f.name}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right;color:#6b7280">${f.collectedAt ? new Date(f.collectedAt).toLocaleDateString() : "—"}</td></tr>`
        ).join("");
        const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="color:white;margin:0;font-size:22px">Fee Collection Receipt</h1><p style="color:#93c5fd;margin:4px 0 0">${receiptDate}</p></div><div style="background:#f8fafc;padding:24px 32px"><p style="color:#374151;margin:0 0 4px">Dear ${borrowerName},</p><p style="color:#374151;margin:0 0 16px">Fees collected for loan <strong>${row.loanNumber}</strong>.</p><table style="width:100%;border-collapse:collapse;background:white;border-radius:6px;overflow:hidden"><thead><tr style="background:#1e3a5f"><th style="padding:8px;color:white;text-align:left;font-size:12px">Fee</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Amount</th><th style="padding:8px;color:white;text-align:right;font-size:12px">Collected</th></tr></thead><tbody>${feeRows}</tbody><tfoot><tr style="background:#f1f5f9"><td style="padding:8px;font-weight:bold">Total</td><td style="padding:8px;font-weight:bold;text-align:right">$${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td></td></tr></tfoot></table><p style="margin:16px 0 0"><a href="${pdfUrl}" style="background:#1e3a5f;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">Download PDF Receipt</a></p></div></div>`;

        const pdfAttachment: EmailAttachment = { filename: `fee-receipt-${row.loanNumber}.pdf`, content: pdfBuffer, contentType: "application/pdf", encoding: "binary" };
        const emailResult = await sendEmail({ to: row.borrowerEmail, subject: `Fee Collection Receipt — Loan ${row.loanNumber}`, html, attachments: [pdfAttachment] });
        results.push({ dealId: row.id, loanNumber: row.loanNumber ?? "", borrowerEmail: row.borrowerEmail, sent: emailResult.sent, error: emailResult.error });
        // Log to fee_receipt_log
        await db.insert(feeReceiptLog).values({
          tenantId,
          dealId: row.id,
          loanNumber: row.loanNumber ?? null,
          recipientEmail: row.borrowerEmail,
          recipientName: borrowerName || null,
          triggeredBy: "bulk",
          actorId: (ctx.user as any).id ?? null,
          actorName: (ctx.user as any).name ?? null,
          sent: emailResult.sent,
          errorMessage: emailResult.error ?? null,
          pdfUrl,
        });
      }

      const sentCount = results.filter(r => r.sent).length;
      const failedCount = results.filter(r => !r.sent).length;
      return { results, sentCount, failedCount };
    }),

  // ── Receipt history ───────────────────────────────────────────────────────
  getFeeReceiptLog: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      search: z.string().optional(),
      statusFilter: z.enum(["all", "sent", "failed"]).default("all"),
      dateFrom: z.string().optional(), // ISO date string YYYY-MM-DD
      dateTo: z.string().optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions: any[] = [eq(feeReceiptLog.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(feeReceiptLog.dealId, input.dealId));
      if (input.statusFilter === "sent") conditions.push(eq(feeReceiptLog.sent, true));
      if (input.statusFilter === "failed") conditions.push(eq(feeReceiptLog.sent, false));
      if (input.search && input.search.trim() !== "") {
        const q = `%${input.search.trim()}%`;
        conditions.push(or(
          like(feeReceiptLog.loanNumber, q),
          like(feeReceiptLog.recipientName, q),
          like(feeReceiptLog.recipientEmail, q),
        ));
      }
      if (input.dateFrom) {
        const from = new Date(input.dateFrom);
        from.setHours(0, 0, 0, 0);
        conditions.push(gte(feeReceiptLog.sentAt, from));
      }
      if (input.dateTo) {
        const to = new Date(input.dateTo);
        to.setHours(23, 59, 59, 999);
        conditions.push(lte(feeReceiptLog.sentAt, to));
      }
      const rows = await db
        .select()
        .from(feeReceiptLog)
        .where(and(...conditions))
        .orderBy(desc(feeReceiptLog.sentAt))
        .limit(input.limit)
        .offset(input.offset);
      return rows;
    }),

  // ── Retry a failed receipt ────────────────────────────────────────────────
  retryFeeReceipt: protectedProcedure
    .input(z.object({ logId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [logRow] = await db
        .select()
        .from(feeReceiptLog)
        .where(and(eq(feeReceiptLog.id, input.logId), eq(feeReceiptLog.tenantId, tenantId)))
        .limit(1);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Log entry not found" });
      if (logRow.sent) return { sent: true, message: "Already sent" };
      // Re-trigger via sendFeeCollectionReceipt logic (simplified: re-send email only)
      const result = await sendEmail({
        to: logRow.recipientEmail,
        subject: `Fee Collection Receipt — Loan ${logRow.loanNumber ?? ""}`,
        html: `<p>Please find your fee collection receipt attached. This is a resend of a previous receipt.</p><p><a href="${logRow.pdfUrl}">Download PDF Receipt</a></p>`,
        attachments: logRow.pdfUrl ? [{
          filename: `fee-receipt-${logRow.loanNumber ?? logRow.dealId}.pdf`,
          content: logRow.pdfUrl,
          contentType: "application/pdf",
          encoding: "binary" as const,
        }] : [],
      });
      // Insert a new log entry for the retry
      await db.insert(feeReceiptLog).values({
        tenantId,
        dealId: logRow.dealId,
        loanNumber: logRow.loanNumber,
        recipientEmail: logRow.recipientEmail,
        recipientName: logRow.recipientName,
        triggeredBy: "manual",
        actorId: (ctx.user as any).id ?? null,
        actorName: (ctx.user as any).name ?? null,
        sent: result.sent,
        errorMessage: result.error ?? null,
        pdfUrl: logRow.pdfUrl,
      });
      return { sent: result.sent, error: result.error };
    }),

  // ── Fee reminder scheduled job ────────────────────────────────────────────
  runFeeReminderJob: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Load tenant settings
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      if (!settings?.feeReminderEnabled) return { skipped: true, reason: "Reminders disabled", sent: 0 };
      const alertDays = settings.feePendingAlertDays ?? 30;
      const reminderDays = settings.feeReminderDays ?? 7;
      const reminderThreshold = alertDays - reminderDays; // e.g. 30 - 7 = 23 days
      if (reminderThreshold <= 0) return { skipped: true, reason: "Invalid threshold config", sent: 0 };
      // Find deals with pending fees older than reminderThreshold days (inline)
      const cutoffReminder = new Date(Date.now() - reminderThreshold * 24 * 60 * 60 * 1000);
      const dealRowsReminder = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      }).from(deals).where(and(eq(deals.tenantId, tenantId)));
      const pendingDeals = dealRowsReminder
        .filter(row => {
          if (!row.createdAt || new Date(row.createdAt) > cutoffReminder) return false;
          const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
          const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
          return fees.some(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending");
        })
        .map(row => ({
          id: row.id,
          loanNumber: row.loanNumber,
          borrowerEmail: row.borrowerEmail,
          borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(),
          pendingAmount: ((row as any).otherFees ?? []).filter((f: any) => ((row as any).dealFeeStatuses ?? []).find((s: any) => s.feeName === f.name)?.status !== "collected" && ((row as any).dealFeeStatuses ?? []).find((s: any) => s.feeName === f.name)?.status !== "waived").reduce((s: number, f: any) => s + Number(f.amount), 0),
        }));
      if (!pendingDeals || pendingDeals.length === 0) return { skipped: false, sent: 0, deals: [] };
      let sent = 0;
      const results: { dealId: number; loanNumber: string; sent: boolean; error?: string }[] = [];
      for (const deal of pendingDeals) {
        if (!deal.borrowerEmail) { results.push({ dealId: deal.id, loanNumber: deal.loanNumber ?? "", sent: false, error: "No borrower email" }); continue; }
        const emailResult = await sendEmail({
          to: deal.borrowerEmail,
          subject: `Reminder: Outstanding Fees — Loan ${deal.loanNumber}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="color:white;margin:0;font-size:22px">Fee Payment Reminder</h1></div><div style="background:#f8fafc;padding:24px 32px"><p>Dear ${deal.borrowerName ?? "Borrower"},</p><p>This is a reminder that you have outstanding fees totalling <strong>$${(deal.pendingAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong> on loan <strong>${deal.loanNumber}</strong>.</p><p>Please contact your lender to arrange payment at your earliest convenience.</p></div></div>`,
        });
        if (emailResult.sent) sent++;
        results.push({ dealId: deal.id, loanNumber: deal.loanNumber ?? "", sent: emailResult.sent, error: emailResult.error });
        await db.insert(feeReceiptLog).values({
          tenantId,
          dealId: deal.id,
          loanNumber: deal.loanNumber ?? null,
          recipientEmail: deal.borrowerEmail,
          recipientName: deal.borrowerName ?? null,
          triggeredBy: "reminder",
          actorId: null,
          actorName: "Auto-Scheduler",
          sent: emailResult.sent,
          errorMessage: emailResult.error ?? null,
          pdfUrl: null,
        });
      }
      return { skipped: false, sent, deals: results };
    }),

  // ── Export Fee Analytics PDF ──────────────────────────────────────────────
  exportFeeAnalyticsPdf: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { storagePut: storagePutPdf } = await import("./storage");
      // Inline fee collection summary
      const allDeals = await db.select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        productType: deals.productType,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
      }).from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0, totalCollected = 0, totalWaived = 0, totalPending = 0;
      const dealSummaries = allDeals.map(row => {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        let collected = 0, outstanding = 0, waived = 0;
        fees.forEach(f => {
          const amt = Number(f.amount) || 0;
          const st = statuses.find(s => s.feeName === f.name)?.status ?? "pending";
          totalBilled += amt;
          if (st === "collected") { totalCollected += amt; collected += amt; }
          else if (st === "waived") { totalWaived += amt; waived += amt; }
          else { totalPending += amt; outstanding += amt; }
        });
        return { dealId: row.id, loanNumber: row.loanNumber, borrowerName: `${row.borrowerFirstName ?? ''} ${row.borrowerLastName ?? ''}`.trim(), productType: row.productType, totalFees: fees.reduce((s, f) => s + Number(f.amount), 0), collected, outstanding };
      }).filter(d => d.totalFees > 0).sort((a, b) => b.outstanding - a.outstanding);
      const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;
      const summary = { totalBilled, totalCollected, totalWaived, totalPending, collectionRate, dealSummaries };
      const dateRange = input.startDate && input.endDate
        ? `${new Date(input.startDate).toLocaleDateString()} – ${new Date(input.endDate).toLocaleDateString()}`
        : "All Time";
      const dealRows = (summary.dealSummaries ?? []).map((d: any) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${d.loanNumber ?? "—"}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${d.borrowerName ?? "—"}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.totalFees ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.collected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">$${(d.outstanding ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>`
      ).join("");
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Fee Analytics Report</title><style>body{font-family:Arial,sans-serif;color:#1e293b;margin:0;padding:32px}h1{color:#1e3a5f;margin:0 0 4px}p.subtitle{color:#64748b;margin:0 0 24px}table{width:100%;border-collapse:collapse}th{background:#1e3a5f;color:white;padding:8px;text-align:left;font-size:12px}td{font-size:13px}.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}.stat{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px}.stat-label{font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.05em}.stat-value{font-size:24px;font-weight:700;color:#1e3a5f;margin-top:4px}</style></head><body><h1>Fee Collection Report</h1><p class="subtitle">${dateRange}</p><div class="stat-grid"><div class="stat"><div class="stat-label">Total Billed</div><div class="stat-value">$${(summary.totalBilled ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Collected</div><div class="stat-value">$${(summary.totalCollected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Outstanding</div><div class="stat-value">$${(summary.totalPending ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div></div><div class="stat"><div class="stat-label">Collection Rate</div><div class="stat-value">${summary.collectionRate ?? 0}%</div></div></div><table><thead><tr><th>Loan #</th><th>Borrower</th><th>Total Billed</th><th>Collected</th><th>Outstanding</th></tr></thead><tbody>${dealRows}</tbody></table><p style="margin-top:24px;font-size:11px;color:#94a3b8">Generated ${new Date().toLocaleString()} · Mortgage Automator</p></body></html>`;
      const { default: PDFDocument } = await import("pdfkit");
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: "A4" });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        doc.fontSize(20).fillColor("#1e3a5f").text("Fee Collection Report", { align: "left" });
        doc.fontSize(11).fillColor("#64748b").text(dateRange, { align: "left" });
        doc.moveDown();
        doc.fontSize(11).fillColor("#1e293b");
        doc.text(`Total Billed: $${(summary.totalBilled ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Collected: $${(summary.totalCollected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Outstanding: $${(summary.totalPending ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}   Rate: ${summary.collectionRate ?? 0}%`);
        doc.moveDown();
        const headers = ["Loan #", "Borrower", "Total Billed", "Collected", "Outstanding"];
        const colWidths = [80, 140, 90, 90, 90];
        let x = 40; const y = doc.y;
        doc.fontSize(9).fillColor("white");
        headers.forEach((h, i) => { doc.rect(x, y, colWidths[i], 18).fill("#1e3a5f"); doc.fillColor("white").text(h, x + 4, y + 4, { width: colWidths[i] - 8 }); x += colWidths[i]; });
        doc.moveDown(0.2);
        (summary.dealSummaries ?? []).forEach((d: any, ri: number) => {
          const rowY = doc.y;
          if (rowY > 760) { doc.addPage(); }
          const bg = ri % 2 === 0 ? "#f8fafc" : "white";
          let rx = 40;
          const cells = [d.loanNumber ?? "—", d.borrowerName ?? "—", `$${(d.totalFees ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, `$${(d.collected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, `$${(d.outstanding ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`];
          cells.forEach((cell, i) => { doc.rect(rx, doc.y, colWidths[i], 16).fill(bg); doc.fillColor("#1e293b").fontSize(8).text(cell, rx + 4, doc.y + 2, { width: colWidths[i] - 8 }); rx += colWidths[i]; });
          doc.moveDown(0.1);
        });
        doc.end();
      });
      const fileKey = `${tenantId}/fee-analytics-${Date.now()}.pdf`;
      const { url } = await storagePutPdf(fileKey, pdfBuffer, "application/pdf");
      return { url };
    }),

  // ── Bulk Opt-out from Automated Fee Reminders ──────────────────────────────
  bulkSetFeeReminderOptOut: protectedProcedure
    .input(z.object({
      dealIds: z.array(z.number()).min(1).max(50),
      optOut: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      let updated = 0;
      for (const dealId of input.dealIds) {
        const [deal] = await db.select({ id: deals.id }).from(deals)
          .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)))
          .limit(1);
        if (!deal) continue;
        await db.update(deals).set({ feeReminderOptOut: input.optOut } as any)
          .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)));
        updated++;
      }
      return { updated };
    }),

  getFeeReminderLog: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      search: z.string().optional(),
      statusFilter: z.enum(["all", "sent", "failed"]).default("all"),
      dateFrom: z.string().optional(), // ISO date string YYYY-MM-DD
      dateTo: z.string().optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions: any[] = [eq(feeReminderLog.tenantId, tenantId)];
      if (input.dealId !== undefined) conditions.push(eq(feeReminderLog.dealId, input.dealId));
      if (input.statusFilter === "sent") conditions.push(eq(feeReminderLog.sent, true));
      if (input.statusFilter === "failed") conditions.push(eq(feeReminderLog.sent, false));
      if (input.search && input.search.trim() !== "") {
        const q = `%${input.search.trim()}%`;
        conditions.push(or(
          like(feeReminderLog.loanNumber, q),
          like(feeReminderLog.recipientName, q),
          like(feeReminderLog.recipientEmail, q),
        ));
      }
      if (input.dateFrom) {
        const from = new Date(input.dateFrom);
        from.setHours(0, 0, 0, 0);
        conditions.push(gte(feeReminderLog.sentAt, from));
      }
      if (input.dateTo) {
        const to = new Date(input.dateTo);
        to.setHours(23, 59, 59, 999);
        conditions.push(lte(feeReminderLog.sentAt, to));
      }
      const rows = await db
        .select()
        .from(feeReminderLog)
        .where(and(...conditions))
        .orderBy(drizzleSql`${feeReminderLog.sentAt} DESC`)
        .limit(input.limit)
        .offset(input.offset);
      return rows;
    }),

  retryFeeReminder: protectedProcedure
    .input(z.object({ logId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Fetch the original log row
      const [logRow] = await db
        .select()
        .from(feeReminderLog)
        .where(and(eq(feeReminderLog.id, input.logId), eq(feeReminderLog.tenantId, tenantId)))
        .limit(1);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Reminder log entry not found" });
      if (logRow.sent) throw new TRPCError({ code: "BAD_REQUEST", message: "This reminder was already sent successfully" });
      // Fetch tenant settings for email template
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      const subject = (settings as any)?.feeReminderEmailSubject || `Reminder: Outstanding Fees — Loan ${logRow.loanNumber ?? ""}`;
      const defaultBody = `<p>Dear ${logRow.recipientName ?? "Borrower"},</p><p>This is a reminder that you have outstanding fees on loan <strong>${logRow.loanNumber ?? ""}</strong>. Please contact us to resolve them.</p>`;
      const rawBody = (settings as any)?.feeReminderEmailBody || defaultBody;
      const body = rawBody
        .replace(/\{\{borrowerName\}\}/g, logRow.recipientName ?? "Borrower")
        .replace(/\{\{loanNumber\}\}/g, logRow.loanNumber ?? "")
        .replace(/\{\{amount\}\}/g, "")
        .replace(/\{\{daysOverdue\}\}/g, "");
      let sent = false;
      let errorMessage: string | null = null;
      try {
        await sendEmail({ to: logRow.recipientEmail, subject, html: body });
        sent = true;
      } catch (err: any) {
        errorMessage = err?.message ?? "Unknown error";
      }
      // Insert a new log row for the retry
      await db.insert(feeReminderLog).values({
        tenantId,
        dealId: logRow.dealId,
        loanNumber: logRow.loanNumber,
        recipientEmail: logRow.recipientEmail,
        recipientName: logRow.recipientName,
        triggeredBy: "manual",
        sent,
        errorMessage,
      });
      if (!sent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: errorMessage ?? "Failed to send reminder" });
      return { success: true };
    }),

  // ── Email Activity Trend (6-month rolling bar chart) ────────────────────────
  getEmailActivityTrend: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const now = new Date();
      const months: Array<{ label: string; receipts: number; reminders: number; failures: number }> = [];

      for (let i = 5; i >= 0; i--) {
        const year = now.getMonth() - i < 0 ? now.getFullYear() - 1 : now.getFullYear();
        const month = ((now.getMonth() - i) % 12 + 12) % 12;
        const start = new Date(year, month, 1);
        const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
        const label = start.toLocaleString("default", { month: "short", year: "2-digit" });

        const receiptRows = await db
          .select({ sent: feeReceiptLog.sent })
          .from(feeReceiptLog)
          .where(and(
            eq(feeReceiptLog.tenantId, tenantId),
            gte(feeReceiptLog.sentAt, start),
            lte(feeReceiptLog.sentAt, end)
          ));

        const reminderRows = await db
          .select({ sent: feeReminderLog.sent })
          .from(feeReminderLog)
          .where(and(
            eq(feeReminderLog.tenantId, tenantId),
            gte(feeReminderLog.sentAt, start),
            lte(feeReminderLog.sentAt, end)
          ));

        const receipts = receiptRows.filter((r: { sent: boolean }) => r.sent).length;
        const reminders = reminderRows.filter((r: { sent: boolean }) => r.sent).length;
        const failures =
          receiptRows.filter((r: { sent: boolean }) => !r.sent).length +
          reminderRows.filter((r: { sent: boolean }) => !r.sent).length;

        months.push({ label, receipts, reminders, failures });
      }

      return { months };
    }),

  // ── Email Activity Stats (for summary tab stat card) ──────────────────────
  getEmailActivityStats: protectedProcedure
    .input(z.object({
      month: z.string().optional(), // "YYYY-MM", defaults to current month
    }))
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      // Count receipts this month
      const receiptRows = await db
        .select({ sent: feeReceiptLog.sent })
        .from(feeReceiptLog)
        .where(
          and(
            eq(feeReceiptLog.tenantId, tenantId),
            gte(feeReceiptLog.sentAt, monthStart),
            lte(feeReceiptLog.sentAt, monthEnd)
          )
        );

      // Count reminders this month
      const reminderRows = await db
        .select({ sent: feeReminderLog.sent })
        .from(feeReminderLog)
        .where(
          and(
            eq(feeReminderLog.tenantId, tenantId),
            gte(feeReminderLog.sentAt, monthStart),
            lte(feeReminderLog.sentAt, monthEnd)
          )
        );

      const receiptsSent = receiptRows.filter((r: { sent: boolean }) => r.sent).length;
      const receiptsFailed = receiptRows.filter((r: { sent: boolean }) => !r.sent).length;
      const remindersSent = reminderRows.filter((r: { sent: boolean }) => r.sent).length;
      const remindersFailed = reminderRows.filter((r: { sent: boolean }) => !r.sent).length;
      const totalEmails = receiptsSent + remindersSent;

      return {
        receiptsSent,
        receiptsFailed,
        remindersSent,
        remindersFailed,
        totalEmails,
        monthLabel: monthStart.toLocaleString("default", { month: "long", year: "numeric" }),
      };
    }),

  // ── Fee Collection Rate Alert ─────────────────────────────────────────────
  getFeeCollectionAlertThreshold: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      return {
        threshold: typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70,
        enabled: settings.feeCollectionAlertEnabled !== false,
        lastAlertedAt: typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : null,
        lastAlertedRate: typeof settings.feeCollectionAlertLastRate === "number" ? settings.feeCollectionAlertLastRate : null,
      };
    }),

  setFeeCollectionAlertThreshold: protectedProcedure
    .input(z.object({ threshold: z.number().min(0).max(100), enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const existing = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const updated = { ...existing, feeCollectionAlertThreshold: input.threshold, feeCollectionAlertEnabled: input.enabled };
      if (rows[0]) {
        await db.update(tenantSettings).set({ settings: updated }).where(eq(tenantSettings.tenantId, tenantId));
      } else {
        await db.insert(tenantSettings).values({ tenantId, settings: updated } as any);
      }
      return { success: true, threshold: input.threshold, enabled: input.enabled };
    }),

  checkAndAlertCollectionRate: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const threshold = typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70;
      if (settings.feeCollectionAlertEnabled === false) return { alerted: false, reason: "alerts_disabled", collectionRate: 0, threshold };
      const dealRows = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0; let totalCollected = 0;
      for (const row of dealRows) {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          totalBilled += amt;
          if ((statuses.find(s => s.feeName === fee.name)?.status ?? "pending") === "collected") totalCollected += amt;
        }
      }
      const collectionRate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
      const rate = Math.round(collectionRate * 10) / 10;
      if (collectionRate >= threshold) return { alerted: false, reason: "above_threshold", collectionRate: rate, threshold };
      const lastAt = typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : 0;
      if ((Date.now() - lastAt) < 24 * 60 * 60 * 1000) return { alerted: false, reason: "rate_limited", collectionRate: rate, threshold };
      const fmt = (n: number) => n >= 1_000_000 ? `$${(n/1_000_000).toFixed(2)}M` : n >= 1_000 ? `$${(n/1_000).toFixed(1)}K` : `$${n.toFixed(0)}`;
      await notifyOwner({
        title: `⚠️ Fee Collection Rate Alert: ${Math.round(collectionRate)}% (below ${threshold}% threshold)`,
        content: `Portfolio fee collection rate has dropped to **${rate}%**, below the configured threshold of **${threshold}%**.\n\n- Total billed: ${fmt(totalBilled)}\n- Total collected: ${fmt(totalCollected)}\n- Outstanding: ${fmt(totalBilled - totalCollected)}\n\nReview the [Fee Analytics](/fee-analytics) page for deal-level details.`,
      });
      await db.update(tenantSettings).set({ settings: { ...settings, feeCollectionAlertLastAt: Date.now(), feeCollectionAlertLastRate: rate } }).where(eq(tenantSettings.tenantId, tenantId));
      return { alerted: true, reason: "below_threshold", collectionRate: rate, threshold };
    }),

  // Dry-run: compute collection rate and preview alert without firing notifyOwner or updating lastAlertedAt.
  // Bypasses the 24h rate-limit — useful for testing the alert before the 08:00 AM cron fires.
  checkFeeCollectionRateNow: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select({ settings: tenantSettings.settings })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const settings = (rows[0]?.settings ?? {}) as Record<string, unknown>;
      const threshold = typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70;
      const alertEnabled = settings.feeCollectionAlertEnabled !== false;
      const lastAt = typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : null;
      const dealRows = await db.select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
        .from(deals).where(eq(deals.tenantId, tenantId));
      let totalBilled = 0; let totalCollected = 0;
      for (const row of dealRows) {
        const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
        const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
        for (const fee of fees) {
          const amt = Number(fee.amount) || 0;
          totalBilled += amt;
          if ((statuses.find(s => s.feeName === fee.name)?.status ?? "pending") === "collected") totalCollected += amt;
        }
      }
      const collectionRate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
      const rate = Math.round(collectionRate * 10) / 10;
      const wouldAlert = alertEnabled && rate < threshold;
      const fmt = (n: number) => n >= 1_000_000 ? `$${(n/1_000_000).toFixed(2)}M` : n >= 1_000 ? `$${(n/1_000).toFixed(1)}K` : `$${n.toFixed(0)}`;
      return {
        dryRun: true,
        collectionRate: rate,
        threshold,
        alertEnabled,
        wouldAlert,
        totalBilled: fmt(totalBilled),
        totalCollected: fmt(totalCollected),
        outstanding: fmt(totalBilled - totalCollected),
        lastAlertedAt: lastAt ? new Date(lastAt).toISOString() : null,
        reason: !alertEnabled ? "alerts_disabled" : rate >= threshold ? "above_threshold" : "would_alert",
      };
    }),
});
// ─────────────────────────────────────────────
// APP ROUTER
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
  creditBureau: creditBureauRouter,
  docTemplates: docTemplatesRouter,
  taxForms: taxFormsRouter,
  scheduledReports: scheduledReportsRouter,
  collections: collectionsRouter,
  creditDecisioning: creditDecisioningRouter,
  ach: achRouter,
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
  helpAnalytics: helpAnalyticsRouter,
  promptLibrary: promptLibraryRouter,
  copilot: copilotRouter,
  loans: router({
    getById: protectedProcedure
      .input(z.object({ loanId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const tenantId = ctx.user.tenantId;
        if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
        const db = await getDb();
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
  }),
  onboarding: router({
    getChecklistStatus: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db || !ctx.user.tenantId) return { steps: [], allDone: false };
      // Check 1: Tenant name configured (not default)
      const [tenant] = await db.select({ name: tenants.name })
        .from(tenants).where(eq(tenants.id, ctx.user.tenantId)).limit(1);
      const tenantNameSet = !!(tenant?.name && tenant.name !== "New Tenant" && !tenant.name.endsWith("'s Organization") && tenant.name.length > 2);
      // Check 2: At least one non-owner user invited
      const userRows = await db.select({ id: users.id })
        .from(users).where(eq(users.tenantId, ctx.user.tenantId));
      const hasInvitedUser = userRows.length > 1;
      // Check 3: Modules configured (tenantProducts row exists)
      const [products] = await db.select({ id: tenantProducts.id })
        .from(tenantProducts).where(eq(tenantProducts.tenantId, ctx.user.tenantId)).limit(1);
      const modulesConfigured = !!products;
      // Check 4: Email configured (platform has email provider set AND tenant has emailFromAddress)
      const emailRows = await db.select({ configValue: platformConfig.configValue })
        .from(platformConfig).where(eq(platformConfig.configKey, "email_provider")).limit(1);
      const platformEmailReady = emailRows.length > 0 && emailRows[0].configValue !== "none" && emailRows[0].configValue !== "";
      const [tenantSettingsRow] = await db.select({ emailFromAddress: tenantSettings.emailFromAddress })
        .from(tenantSettings).where(eq(tenantSettings.tenantId, ctx.user.tenantId)).limit(1);
      const emailConfigured = platformEmailReady && !!(tenantSettingsRow?.emailFromAddress && tenantSettingsRow.emailFromAddress.includes("@"));
      // Check 5: Subscription plan assigned
      const [sub] = await db.select({ id: tenantSubscriptions.id })
        .from(tenantSubscriptions).where(eq(tenantSubscriptions.tenantId, ctx.user.tenantId)).limit(1);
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
      const db = await getDb();
      if (!db || !ctx.user.tenantId) return { complete: true };
      const [tenant] = await db.select({ onboardingComplete: tenants.onboardingComplete, name: tenants.name })
        .from(tenants).where(eq(tenants.id, ctx.user.tenantId)).limit(1);
      return { complete: tenant?.onboardingComplete ?? true, tenantName: tenant?.name };
    }),
    complete: protectedProcedure
      .input(z.object({ tenantName: z.string().min(2).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db || !ctx.user.tenantId) return { success: false };
        if (input.tenantName) {
          await db.update(tenants).set({ onboardingComplete: true, name: input.tenantName }).where(eq(tenants.id, ctx.user.tenantId));
        } else {
          await db.update(tenants).set({ onboardingComplete: true }).where(eq(tenants.id, ctx.user.tenantId));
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
        const db = await getDb();
        if (!db || !ctx.user.tenantId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
        if (existing.length > 0) throw new TRPCError({ code: "CONFLICT", message: "User with this email already exists" });
        const openId = `onboard_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const inviteToken = randomBytes(32).toString("hex");
        const inviteTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
        await db.insert(users).values({
          name: input.name, email: input.email, role: input.role,
          tenantId: ctx.user.tenantId, openId, status: "pending",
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
        const db = await getDb();
        if (!db) return { success: false };
        // Upsert: update existing row for this tenant+user+tourName, or insert new
        const existing = await db.select({ id: onboardingStats.id })
          .from(onboardingStats)
          .where(and(
            ctx.user.tenantId ? eq(onboardingStats.tenantId, ctx.user.tenantId) : drizzleSql`1=1`,
            eq(onboardingStats.userId, ctx.user.id),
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
            tenantId: ctx.user.tenantId ?? null,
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
      const db = await getDb();
      if (!db || !ctx.user.tenantId) return { rows: [] };
      const rows = await db.select()
        .from(onboardingStats)
        .where(eq(onboardingStats.tenantId, ctx.user.tenantId))
        .orderBy(desc(onboardingStats.createdAt))
        .limit(100);
      return { rows };
    }),
    resendInvite: protectedProcedure
      .input(z.object({ userId: z.number(), origin: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db || !ctx.user.tenantId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select().from(users)
          .where(eq(users.id, input.userId))
          .limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        if (user.tenantId !== ctx.user.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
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
        const db = await getDb();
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
        const db = await getDb();
        if (!db || !ctx.user.tenantId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await db.select().from(users)
          .where(and(eq(users.id, input.userId), eq(users.tenantId, ctx.user.tenantId!)))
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
        await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", entityId: String(user.id), action: "send_reminder", after: { targetEmail: user.email, emailSent: result.sent } });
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
        const db = await getDb();
        if (!db || !ctx.user.tenantId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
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
        await logAudit({ tenantId: ctx.user.tenantId, userId: ctx.user.id, userEmail: ctx.user.email, entityType: "user", action: "bulk_invite", after: { sent, skipped } });
        return { results, sent, skipped };
      }),

    activateAccount: publicProcedure
      .input(z.object({ token: z.string(), password: z.string().min(8) }))
      .mutation(async ({ input }) => {
        const db = await getDb();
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
        const db = await getDb();
        if (!db) return { success: false };
        await db.update(users)
          .set({ onboardingRole: input.role })
          .where(eq(users.id, ctx.user.id));
        return { success: true };
      }),
    getMyRole: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return { onboardingRole: null };
      const [row] = await db
        .select({ onboardingRole: users.onboardingRole })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);
      return { onboardingRole: row?.onboardingRole ?? null };
    }),
  }),
  myProducts: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db || !ctx.user.tenantId) {
        return { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: true, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true };
      }
      const rows = await db.select().from(tenantProducts).where(eq(tenantProducts.tenantId, ctx.user.tenantId)).limit(1);
      if (rows.length === 0) {
        return { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: true, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true };
      }
      return rows[0];
    }),
  }),
});

export type AppRouter = typeof appRouter;
