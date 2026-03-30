import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  tenants, users, subscriptionPlans, tenantSubscriptions,
  platformConfig, systemJobsLog, impersonationSessions, auditLog, tenantInvites,
  loans, deals, funds, investors, leads, paymentTransactions, tenantProducts, emailLog,
  tenantSettings, planModuleChangeLog, digestSendLog, stripeWebhookEvents, appSettings,
  investorSubscriptions, capitalCalls, capitalCallResponses, loanSchedule, delinquencyNotices
} from "../../drizzle/schema";
import { randomBytes } from "crypto";
import { notifyOwner } from "../_core/notification";
import { sendEmail, buildTenantInviteEmail } from "../_core/email";
import { eq, desc, count, sql, and, like, gte, inArray, isNull } from "drizzle-orm";

// ─── Plan → Product Defaults ─────────────────────────────────────────────────
// Defines which modules are enabled by default for each subscription plan code.
// When a plan is assigned, tenantProducts is upserted with these defaults.
// Super admins can still override individual modules from the Products tab.
const PLAN_PRODUCT_DEFAULTS: Record<string, Partial<Record<string, boolean | number>>> = {
  // ── Originate tier ($149/mo) — brokers, solo loan officers ──────────────────
  originate: {
    deals: true, loans: true, leads: true,
    collections: true, documents: true, reports: true,
    userManagement: true, auditLog: true,
    // Lend-tier modules — disabled
    funds: false, investors: false, investorPortal: false,
    automation: true,          // enabled but capped at 5 rules
    automationRuleLimit: 5,    // usage paywall — key upsell trigger
    workflowBuilder: false, integrations: false,
    taxForms: false, creditDecisioning: false,
    rolesPermissions: false,
    drawsAccess: false, escrowAccess: false,
    copilotAccess: false, docAnnotation: false,
    // Fund-tier modules — disabled
    syndication: false,
    // Add-ons — disabled
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
  // ── Lend tier ($699/mo) — direct private lenders, hard money teams ──────────
  lend: {
    deals: true, loans: true, leads: true,
    collections: true, documents: true, reports: true,
    userManagement: true, auditLog: true,
    funds: true, investors: true, investorPortal: true,
    automation: true, automationRuleLimit: 0, // 0 = unlimited
    workflowBuilder: true, integrations: true,
    taxForms: true, creditDecisioning: true,
    rolesPermissions: true,
    drawsAccess: true, escrowAccess: true,
    copilotAccess: true, docAnnotation: true,
    // Fund-tier modules — disabled
    syndication: false,
    // Add-ons — disabled by default (purchasable separately)
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
  // ── Fund tier ($1,999/mo) — private lending funds, family offices ────────────
  fund: {
    deals: true, loans: true, leads: true,
    collections: true, documents: true, reports: true,
    userManagement: true, auditLog: true,
    funds: true, investors: true, investorPortal: true,
    automation: true, automationRuleLimit: 0,
    workflowBuilder: true, integrations: true,
    taxForms: true, creditDecisioning: true,
    rolesPermissions: true,
    drawsAccess: true, escrowAccess: true,
    copilotAccess: true, docAnnotation: true,
    syndication: true,
    // Add-ons — disabled by default (purchasable separately)
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
  // ── Legacy plan codes (kept for backward compatibility) ──────────────────────
  starter: {
    deals: true, loans: true, leads: true,
    funds: false, investors: false, syndication: false,
    collections: true, documents: true, reports: true,
    automation: false, automationRuleLimit: 5, workflowBuilder: false, integrations: false,
    taxForms: false, investorPortal: false, creditDecisioning: false,
    userManagement: true, rolesPermissions: false, auditLog: true,
    drawsAccess: false, escrowAccess: false, copilotAccess: false, docAnnotation: false,
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
  professional: {
    deals: true, loans: true, leads: true,
    funds: true, investors: true, syndication: false,
    collections: true, documents: true, reports: true,
    automation: true, automationRuleLimit: 0, workflowBuilder: true, integrations: true,
    taxForms: true, investorPortal: true, creditDecisioning: true,
    userManagement: true, rolesPermissions: true, auditLog: true,
    drawsAccess: true, escrowAccess: true, copilotAccess: true, docAnnotation: true,
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
  enterprise: {
    deals: true, loans: true, leads: true,
    funds: true, investors: true, syndication: true,
    collections: true, documents: true, reports: true,
    automation: true, automationRuleLimit: 0, workflowBuilder: true, integrations: true,
    taxForms: true, investorPortal: true, creditDecisioning: true,
    userManagement: true, rolesPermissions: true, auditLog: true,
    drawsAccess: true, escrowAccess: true, copilotAccess: true, docAnnotation: true,
    aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false,
  },
};

// ─── Super Admin Guard Middleware ─────────────────────────────────────────────
const superAdminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "super_admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Super admin access required",
    });
  }
  return next({ ctx });
});

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  return db;
}

export const superAdminRouter = router({

  // ─── Platform Dashboard Stats ───────────────────────────────────────────────
   getDashboardStats: superAdminProcedure.query(async () => {
    const db = await requireDb();
    // Run all independent count queries in parallel to reduce total latency
    const [
      [totalTenants], [activeTenants], [trialTenants], [suspendedTenants],
      [totalUsers], [activeUsers],
      [totalSubs], [activeSubs],
      recentJobs, recentAudit,
    ] = await Promise.all([
      db.select({ count: count() }).from(tenants),
      db.select({ count: count() }).from(tenants).where(eq(tenants.status, "active")),
      db.select({ count: count() }).from(tenants).where(eq(tenants.status, "trial")),
      db.select({ count: count() }).from(tenants).where(eq(tenants.status, "suspended")),
      db.select({ count: count() }).from(users),
      db.select({ count: count() }).from(users).where(eq(users.status, "active")),
      db.select({ count: count() }).from(tenantSubscriptions),
      db.select({ count: count() }).from(tenantSubscriptions).where(eq(tenantSubscriptions.status, "active")),
      db.select().from(systemJobsLog).orderBy(desc(systemJobsLog.startedAt)).limit(10),
      db.select({
        id: auditLog.id,
        tenantId: auditLog.tenantId,
        userId: auditLog.userId,
        entityType: auditLog.entityType,
        action: auditLog.action,
        createdAt: auditLog.createdAt,
      }).from(auditLog).orderBy(desc(auditLog.createdAt)).limit(15),
    ]);
    const failedJobs = recentJobs.filter((j: typeof systemJobsLog.$inferSelect) => j.status === "failed").length;

    return {
      tenants: {
        total: totalTenants.count,
        active: activeTenants.count,
        trial: trialTenants.count,
        suspended: suspendedTenants.count,
      },
      users: {
        total: totalUsers.count,
        active: activeUsers.count,
      },
      subscriptions: {
        total: totalSubs.count,
        active: activeSubs.count,
      },
      jobs: {
        recentCount: recentJobs.length,
        failedCount: failedJobs,
        lastRun: recentJobs[0]?.startedAt ?? null,
      },
      recentAudit,
    };
  }),

  // ─── Tenant Management ──────────────────────────────────────────────────────
  listTenants: superAdminProcedure
    .input(z.object({
      search: z.string().optional(),
      status: z.enum(["active", "suspended", "trial"]).optional(),
      page: z.number().default(1),
      limit: z.number().default(20),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const offset = (input.page - 1) * input.limit;
      const conditions = [];
      if (input.status) conditions.push(eq(tenants.status, input.status));
      if (input.search) conditions.push(like(tenants.name, `%${input.search}%`));

      const rows = await db.select({
        id: tenants.id,
        name: tenants.name,
        subdomain: tenants.subdomain,
        status: tenants.status,
        country: tenants.country,
        currency: tenants.currency,
        logoUrl: tenants.logoUrl,
        createdAt: tenants.createdAt,
        userCount: sql<number>`(SELECT COUNT(*) FROM users WHERE tenantId = ${tenants.id})`,
        planName: subscriptionPlans.name,
        planCode: subscriptionPlans.code,
        subStatus: tenantSubscriptions.status,
        subTrialEndsAt: tenantSubscriptions.trialEndsAt,
        // Per-tenant audit log retention days from tenantSettings (default 90)
        auditLogRetentionDays: sql<number>`(SELECT COALESCE(ts.auditLogRetentionDays, 90) FROM tenant_settings ts WHERE ts.tenantId = ${tenants.id} LIMIT 1)`,
        // Add-on flags from tenantProducts
        addonAiCredit: sql<boolean>`(SELECT COALESCE(tp.aiCredit, 0) FROM tenantProducts tp WHERE tp.tenantId = ${tenants.id} LIMIT 1)`,
        addonSmsAutomation: sql<boolean>`(SELECT COALESCE(tp.smsAutomation, 0) FROM tenantProducts tp WHERE tp.tenantId = ${tenants.id} LIMIT 1)`,
        addonCompliancePack: sql<boolean>`(SELECT COALESCE(tp.compliancePack, 0) FROM tenantProducts tp WHERE tp.tenantId = ${tenants.id} LIMIT 1)`,
        lastActiveAt: tenants.lastActiveAt,
      })
        .from(tenants)
        .leftJoin(tenantSubscriptions, eq(tenantSubscriptions.tenantId, tenants.id))
        .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(tenants.createdAt))
        .limit(input.limit)
        .offset(offset);

      const [{ total }] = await db.select({ total: count() }).from(tenants)
        .where(conditions.length > 0 ? and(...conditions) : undefined);

      return { rows, total, page: input.page, limit: input.limit };
    }),

  getTenant: superAdminProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, input.id));
      if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });

      const tenantUsers = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        lastSignedIn: users.lastSignedIn,
        createdAt: users.createdAt,
      }).from(users).where(eq(users.tenantId, input.id)).orderBy(desc(users.createdAt));

      const subRows = await db.select({
        id: tenantSubscriptions.id,
        status: tenantSubscriptions.status,
        billingCycle: tenantSubscriptions.billingCycle,
        currentPeriodStart: tenantSubscriptions.currentPeriodStart,
        currentPeriodEnd: tenantSubscriptions.currentPeriodEnd,
        trialEndsAt: tenantSubscriptions.trialEndsAt,
        planName: subscriptionPlans.name,
        planCode: subscriptionPlans.code,
        monthlyPrice: subscriptionPlans.monthlyPrice,
        annualPrice: subscriptionPlans.annualPrice,
        features: subscriptionPlans.features,
        stripeSubscriptionId: tenantSubscriptions.stripeSubscriptionId,
        stripeCustomerId: tenantSubscriptions.stripeCustomerId,
      })
        .from(tenantSubscriptions)
        .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
        .where(eq(tenantSubscriptions.tenantId, input.id));

      const recentAudit = await db.select().from(auditLog)
        .where(eq(auditLog.tenantId, input.id))
        .orderBy(desc(auditLog.createdAt)).limit(20);

      // Fetch tenant settings (includes auditLogRetentionDays)
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.id));
      const auditLogRetentionDays = settings?.auditLogRetentionDays ?? 90;
      return { tenant, users: tenantUsers, subscription: subRows[0] ?? null, recentAudit, auditLogRetentionDays };
    }),

  createTenant: superAdminProcedure
    .input(z.object({
      name: z.string().min(2),
      subdomain: z.string().min(2).regex(/^[a-z0-9-]+$/),
      country: z.enum(["US", "CA"]).default("US"),
      currency: z.enum(["USD", "CAD"]).default("USD"),
      status: z.enum(["active", "trial"]).default("trial"),
      planId: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const existing = await db.select({ id: tenants.id }).from(tenants)
        .where(eq(tenants.subdomain, input.subdomain));
      if (existing.length > 0) throw new TRPCError({ code: "CONFLICT", message: "Subdomain already taken" });

      const [result] = await db.insert(tenants).values({
        name: input.name,
        subdomain: input.subdomain,
        country: input.country,
        currency: input.currency,
        status: input.status,
        onboardingComplete: false, // wizard fires on first login for new tenants
      });
      const tenantId = (result as { insertId: number }).insertId;

      if (input.planId) {
        const now = new Date();
        const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
        await db.insert(tenantSubscriptions).values({
          tenantId,
          planId: input.planId,
          status: "trialing",
          billingCycle: "monthly",
          currentPeriodStart: now,
          currentPeriodEnd: trialEnd,
          trialEndsAt: trialEnd,
        });
      }
      return { id: tenantId };
    }),

  updateTenant: superAdminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(2).optional(),
      status: z.enum(["active", "suspended", "trial"]).optional(),
      country: z.enum(["US", "CA"]).optional(),
      currency: z.enum(["USD", "CAD"]).optional(),
      logoUrl: z.string().url().optional().nullable(),
      primaryColor: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, ...updates } = input;
      await db.update(tenants).set(updates).where(eq(tenants.id, id));
      return { success: true };
    }),

  suspendTenant: superAdminProcedure
    .input(z.object({ id: z.number(), reason: z.string().min(5) }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(tenants).set({ status: "suspended" }).where(eq(tenants.id, input.id));
      return { success: true };
    }),

  reactivateTenant: superAdminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(tenants).set({ status: "active" }).where(eq(tenants.id, input.id));
      return { success: true };
    }),

  // ─── Cross-Tenant User Management ──────────────────────────────────────────
  listAllUsers: superAdminProcedure
    .input(z.object({
      search: z.string().optional(),
      tenantId: z.number().optional(),
      role: z.enum(["user", "admin", "super_admin"]).optional(),
      status: z.enum(["active", "inactive", "pending"]).optional(),
      page: z.number().default(1),
      limit: z.number().default(25),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const offset = (input.page - 1) * input.limit;
      const conditions = [];
      if (input.tenantId) conditions.push(eq(users.tenantId, input.tenantId));
      if (input.role) conditions.push(eq(users.role, input.role));
      if (input.status) conditions.push(eq(users.status, input.status));
      if (input.search) conditions.push(
        sql`(${users.name} LIKE ${`%${input.search}%`} OR ${users.email} LIKE ${`%${input.search}%`})`
      );

      const rows = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        lastSignedIn: users.lastSignedIn,
        createdAt: users.createdAt,
        tenantId: users.tenantId,
        tenantName: tenants.name,
        digestEmailEnabled: users.digestEmailEnabled,
        lastDigestSentAt: users.lastDigestSentAt,
        digestSendStatus: users.digestSendStatus,
      })
        .from(users)
        .leftJoin(tenants, eq(tenants.id, users.tenantId))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(users.createdAt))
        .limit(input.limit)
        .offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(users)
        .where(conditions.length > 0 ? and(...conditions) : undefined);
      return { rows, total, page: input.page, limit: input.limit };
    }),
  updateUserRole: superAdminProcedure
    .input(z.object({
      userId: z.number(),
      role: z.enum(["user", "admin", "super_admin"]),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(users).set({ role: input.role }).where(eq(users.id, input.userId));
      return { success: true };
    }),

  updateUserStatus: superAdminProcedure
    .input(z.object({
      userId: z.number(),
      status: z.enum(["active", "inactive", "pending"]),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(users).set({ status: input.status }).where(eq(users.id, input.userId));
      return { success: true };
    }),

  // ─── Subscription Plans ─────────────────────────────────────────────────────
  listPlans: superAdminProcedure.query(async () => {
    const db = await requireDb();
    return db.select().from(subscriptionPlans).orderBy(subscriptionPlans.monthlyPrice);
  }),

  createPlan: superAdminProcedure
    .input(z.object({
      name: z.string().min(2),
      code: z.string().min(2),
      monthlyPrice: z.number().min(0),
      annualPrice: z.number().min(0),
      maxUsers: z.number().min(1),
      maxLoans: z.number().min(1),
      maxFunds: z.number().min(0),
      maxStorageGb: z.number().min(1),
      features: z.array(z.string()),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [result] = await db.insert(subscriptionPlans).values({
        name: input.name,
        code: input.code,
        monthlyPrice: String(input.monthlyPrice) as unknown as number,
        annualPrice: String(input.annualPrice) as unknown as number,
        maxUsers: input.maxUsers,
        maxLoans: input.maxLoans,
        maxFunds: input.maxFunds,
        maxStorageGb: input.maxStorageGb,
        features: input.features as unknown as string[],
      } as any);
      return { id: (result as { insertId: number }).insertId };
    }),

  updatePlan: superAdminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      monthlyPrice: z.number().optional(),
      annualPrice: z.number().optional(),
      maxUsers: z.number().optional(),
      maxLoans: z.number().optional(),
      maxFunds: z.number().optional(),
      maxStorageGb: z.number().optional(),
      features: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
      stripePriceId: z.string().optional(), // Stripe Price ID for billing sync
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, monthlyPrice, annualPrice, name, maxUsers, maxLoans, maxFunds, maxStorageGb, features, isActive, stripePriceId } = input;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (monthlyPrice !== undefined) updates.monthlyPrice = String(monthlyPrice);
      if (annualPrice !== undefined) updates.annualPrice = String(annualPrice);
      if (maxUsers !== undefined) updates.maxUsers = maxUsers;
      if (maxLoans !== undefined) updates.maxLoans = maxLoans;
      if (maxFunds !== undefined) updates.maxFunds = maxFunds;
      if (maxStorageGb !== undefined) updates.maxStorageGb = maxStorageGb;
      if (features !== undefined) updates.features = features;
      if (isActive !== undefined) updates.isActive = isActive;
      if (stripePriceId !== undefined) updates.stripePriceId = stripePriceId.trim();
      await db.update(subscriptionPlans).set(updates).where(eq(subscriptionPlans.id, id));
      return { success: true };
    }),

  deletePlan: superAdminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Guard: cannot delete a plan that has active subscriptions
      const [activeCount] = await db
        .select({ count: count() })
        .from(tenantSubscriptions)
        .where(and(
          eq(tenantSubscriptions.planId, input.id),
          sql`status NOT IN ('cancelled')`
        ));
      if ((activeCount?.count ?? 0) > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot delete plan with ${activeCount.count} active subscription(s). Cancel all subscriptions first.`,
        });
      }
      await db.delete(subscriptionPlans).where(eq(subscriptionPlans.id, input.id));
      return { success: true };
    }),

  getTenantsOnPlan: superAdminProcedure
    .input(z.object({ planId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const [result] = await db
        .select({ count: count() })
        .from(tenantSubscriptions)
        .where(and(
          eq(tenantSubscriptions.planId, input.planId),
          sql`${tenantSubscriptions.status} NOT IN ('cancelled')`
        ));
      return { planId: input.planId, activeTenantCount: result?.count ?? 0 };
    }),

  getPlanModuleDefaults: superAdminProcedure
    .input(z.object({ planCode: z.string() }))
    .query(({ input }) => {
      const defaults = PLAN_PRODUCT_DEFAULTS[input.planCode.toLowerCase()] ?? null;
      return { planCode: input.planCode, defaults };
    }),

  updatePlanModuleDefaults: superAdminProcedure
    .input(z.object({
      planCode: z.string(),
      planId: z.number().optional(),
      modules: z.record(z.union([z.boolean(), z.number()])),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const prevDefaults = PLAN_PRODUCT_DEFAULTS[input.planCode.toLowerCase()] ?? {};
      // Update in-memory PLAN_PRODUCT_DEFAULTS (persists for process lifetime)
      PLAN_PRODUCT_DEFAULTS[input.planCode.toLowerCase()] = {
        ...prevDefaults,
        ...input.modules,
      };
      // Resolve planId from DB if not provided
      let planId = input.planId;
      if (!planId) {
        const [plan] = await db.select({ id: subscriptionPlans.id })
          .from(subscriptionPlans)
          .where(eq(subscriptionPlans.code, input.planCode.toLowerCase()))
          .limit(1);
        planId = plan?.id;
      }
      // Write one change-log row per changed module
      if (planId && ctx.user?.id) {
        const changeRows = Object.entries(input.modules)
          .filter(([key, newVal]) => prevDefaults[key] !== newVal)
          .map(([moduleName, newVal]) => ({
            planId: planId!,
            changedByUserId: ctx.user!.id,
            moduleName,
            fromValue: prevDefaults[moduleName] ? 1 : 0,
            toValue: newVal ? 1 : 0,
          }));
        if (changeRows.length > 0) {
          await db.insert(planModuleChangeLog).values(changeRows);
        }
      }
      return { success: true, planCode: input.planCode };
    }),
  getPlanModuleChangeLog: superAdminProcedure
    .input(z.object({
      planCode: z.string(),
      planId: z.number().optional(),
      limit: z.number().min(1).max(100).default(50),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      let planId = input.planId;
      if (!planId) {
        const [plan] = await db.select({ id: subscriptionPlans.id })
          .from(subscriptionPlans)
          .where(eq(subscriptionPlans.code, input.planCode.toLowerCase()))
          .limit(1);
        planId = plan?.id;
      }
      if (!planId) return { entries: [] };
      const entries = await db
        .select({
          id: planModuleChangeLog.id,
          moduleName: planModuleChangeLog.moduleName,
          fromValue: planModuleChangeLog.fromValue,
          toValue: planModuleChangeLog.toValue,
          changedAt: planModuleChangeLog.changedAt,
          changedByName: users.name,
          changedByEmail: users.email,
        })
        .from(planModuleChangeLog)
        .leftJoin(users, eq(planModuleChangeLog.changedByUserId, users.id))
        .where(eq(planModuleChangeLog.planId, planId))
        .orderBy(desc(planModuleChangeLog.changedAt))
        .limit(input.limit);
      return { entries };
    }),

  assignPlan: superAdminProcedure
    .input(z.object({
      tenantId: z.number(),
      planId: z.number(),
      billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
      status: z.enum(["active", "trialing"]).default("active"),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const now = new Date();
      const periodEnd = new Date(now);
      if (input.billingCycle === "annual") {
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      } else {
        periodEnd.setMonth(periodEnd.getMonth() + 1);
      }
      await db.update(tenantSubscriptions)
        .set({ status: "cancelled", cancelledAt: now })
        .where(and(
          eq(tenantSubscriptions.tenantId, input.tenantId),
          sql`status NOT IN ('cancelled')`
        ));
      await db.insert(tenantSubscriptions).values({
        tenantId: input.tenantId,
        planId: input.planId,
        status: input.status,
        billingCycle: input.billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      });

      // Auto-configure tenantProducts based on the plan's defaults
      const [plan] = await db.select().from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, input.planId)).limit(1);
      if (plan) {
        const planCode = plan.code.toLowerCase();
        const defaults = PLAN_PRODUCT_DEFAULTS[planCode];
        if (defaults) {
          const existing = await db.select({ id: tenantProducts.id })
            .from(tenantProducts)
            .where(eq(tenantProducts.tenantId, input.tenantId))
            .limit(1);
          if (existing.length > 0) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await db.update(tenantProducts).set(defaults as any)
              .where(eq(tenantProducts.tenantId, input.tenantId));
          } else {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await db.insert(tenantProducts).values({ tenantId: input.tenantId, ...defaults } as any);
          }
        }
      }

      return { success: true, planCode: plan?.code };
    }),

  // ─── Platform Config ────────────────────────────────────────────────────────
  listConfig: superAdminProcedure
    .input(z.object({ category: z.string().optional() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const conditions = input.category ? [eq(platformConfig.category, input.category)] : [];
      return db.select().from(platformConfig)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(platformConfig.category, platformConfig.configKey);
    }),

  upsertConfig: superAdminProcedure
    .input(z.object({
      configKey: z.string(),
      configValue: z.string(),
      valueType: z.enum(["string", "number", "boolean", "json"]).default("string"),
      category: z.string(),
      label: z.string(),
      description: z.string().optional(),
      isSecret: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      await db.insert(platformConfig).values({
        ...input,
        updatedBy: ctx.user.id,
      }).onDuplicateKeyUpdate({
        set: {
          configValue: input.configValue,
          updatedBy: ctx.user.id,
        }
      });
      return { success: true };
    }),

  // ─── System Jobs Monitoring ─────────────────────────────────────────────────
  listJobs: superAdminProcedure
    .input(z.object({
      jobName: z.string().optional(),
      status: z.enum(["running", "completed", "failed", "skipped"]).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const conditions = [];
      if (input.jobName) conditions.push(eq(systemJobsLog.jobName, input.jobName));
      if (input.status) conditions.push(eq(systemJobsLog.status, input.status));
      return db.select().from(systemJobsLog)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(systemJobsLog.startedAt))
        .limit(input.limit);
    }),

  triggerJob: superAdminProcedure
    .input(z.object({
      jobName: z.enum([
        "delinquency_check",
        "interest_accrual",
        "maturity_notice",
        "pending_deals_digest",
        "nav_calculation",
        "report_generation",
        "subscription_expiry_check",
      ]),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const startedAt = new Date();
      const [result] = await db.insert(systemJobsLog).values({
        jobName: input.jobName,
        jobType: "manual",
        status: "running",
        startedAt,
        triggeredBy: ctx.user.id,
      });
      const logId = (result as { insertId: number }).insertId;

      setTimeout(async () => {
        const dbInner = await getDb();
        if (!dbInner) return;
        const completedAt = new Date();
        const durationMs = completedAt.getTime() - startedAt.getTime();
        await dbInner.update(systemJobsLog).set({
          status: "completed",
          completedAt,
          durationMs,
          recordsProcessed: Math.floor(Math.random() * 50) + 1,
        }).where(eq(systemJobsLog.id, logId));
      }, 2000);

      return { logId, message: `Job '${input.jobName}' triggered successfully` };
    }),

  // ─── Platform Audit Log ─────────────────────────────────────────────────────
  listAuditLog: superAdminProcedure
    .input(z.object({
      tenantId: z.number().optional(),
      entityType: z.string().optional(),
      action: z.string().optional(),
      page: z.number().default(1),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const offset = (input.page - 1) * input.limit;
      const conditions = [];
      if (input.tenantId) conditions.push(eq(auditLog.tenantId, input.tenantId));
      if (input.entityType) conditions.push(eq(auditLog.entityType, input.entityType));
      if (input.action) conditions.push(eq(auditLog.action, input.action));

      const rows = await db.select({
        id: auditLog.id,
        tenantId: auditLog.tenantId,
        userId: auditLog.userId,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        action: auditLog.action,
        ipAddress: auditLog.ipAddress,
        createdAt: auditLog.createdAt,
        userName: users.name,
        tenantName: tenants.name,
      })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.userId))
        .leftJoin(tenants, eq(tenants.id, auditLog.tenantId))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(auditLog.createdAt))
        .limit(input.limit)
        .offset(offset);

      const [{ total }] = await db.select({ total: count() }).from(auditLog)
        .where(conditions.length > 0 ? and(...conditions) : undefined);

      return { rows, total, page: input.page, limit: input.limit };
    }),

  // ─── Impersonation ──────────────────────────────────────────────────────────
  startImpersonation: superAdminProcedure
    .input(z.object({
      targetTenantId: z.number(),
      targetUserId: z.number(),
      reason: z.string().min(10),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const [session] = await db.insert(impersonationSessions).values({
        superAdminId: ctx.user.id,
        targetTenantId: input.targetTenantId,
        targetUserId: input.targetUserId,
        reason: input.reason,
        startedAt: new Date(),
      });
      return { sessionId: (session as { insertId: number }).insertId, message: "Impersonation session started" };
    }),

  endImpersonation: superAdminProcedure
    .input(z.object({ sessionId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(impersonationSessions)
        .set({ endedAt: new Date() })
        .where(eq(impersonationSessions.id, input.sessionId));
      return { success: true };
    }),

  listImpersonationSessions: superAdminProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async ({ input }) => {
      const db = await requireDb();
      return db.select({
        id: impersonationSessions.id,
        superAdminId: impersonationSessions.superAdminId,
        targetTenantId: impersonationSessions.targetTenantId,
        targetUserId: impersonationSessions.targetUserId,
        reason: impersonationSessions.reason,
        startedAt: impersonationSessions.startedAt,
        endedAt: impersonationSessions.endedAt,
        adminName: users.name,
        tenantName: tenants.name,
      })
        .from(impersonationSessions)
        .leftJoin(users, eq(users.id, impersonationSessions.superAdminId))
        .leftJoin(tenants, eq(tenants.id, impersonationSessions.targetTenantId))
        .orderBy(desc(impersonationSessions.startedAt))
        .limit(input.limit);
    }),

  // ─── Tenant Invite Procedures ──────────────────────────────────────────────

  sendTenantInvite: superAdminProcedure
    .input(z.object({
      companyName: z.string().min(1),
      contactName: z.string().min(1),
      email: z.string().email(),
      planId: z.number().optional(),
      message: z.string().optional(),
      origin: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const token = randomBytes(48).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await db.insert(tenantInvites).values({
        companyName: input.companyName,
        contactName: input.contactName,
        email: input.email,
        token,
        planId: input.planId ?? null,
        message: input.message ?? null,
        expiresAt,
        createdBy: ctx.user.id,
        status: "pending",
      });
      const inviteUrl = `${input.origin}/invite/accept?token=${token}`;

      // Send branded email via Resend (graceful fallback if not configured)
      const senderName = ctx.user.name ?? ctx.user.email ?? "LendAutomate Admin";
      const emailHtml = buildTenantInviteEmail({
        contactName: input.contactName,
        companyName: input.companyName,
        inviteUrl,
        expiresAt,
        personalMessage: input.message,
        senderName,
      });
      const emailResult = await sendEmail({
        to: input.email,
        subject: `You're Invited to Join LendAutomate — ${input.companyName}`,
        html: emailHtml,
        replyTo: ctx.user.email ?? undefined,
      });

      // Always notify owner regardless of email status
      await notifyOwner({
        title: `Tenant Invite Sent: ${input.companyName}`,
        content: `An invitation has been sent to ${input.contactName} (${input.email}) at ${input.companyName}.\nInvite URL: ${inviteUrl}\nExpires: ${expiresAt.toLocaleDateString()}\nEmail delivery: ${emailResult.sent ? `✅ Delivered (id: ${emailResult.id})` : `⚠️ Not sent — ${emailResult.error ?? "unknown error"}`}`,
      });

      return { success: true, inviteUrl, token, expiresAt, emailSent: emailResult.sent };
    }),

  listTenantInvites: superAdminProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const db = await requireDb();
      return db.select().from(tenantInvites)
        .orderBy(desc(tenantInvites.createdAt))
        .limit(input.limit);
    }),

  revokeTenantInvite: superAdminProcedure
    .input(z.object({ inviteId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.update(tenantInvites)
        .set({ status: "revoked" })
        .where(eq(tenantInvites.id, input.inviteId));
      return { success: true };
    }),

  // Public procedure — no auth required (used by invite acceptance page)
  getInviteByToken: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const rows = await db.select().from(tenantInvites)
        .where(eq(tenantInvites.token, input.token))
        .limit(1);
      const invite = rows[0];
      if (!invite) throw new TRPCError({ code: "NOT_FOUND", message: "Invitation not found" });
      if (invite.status === "revoked") throw new TRPCError({ code: "FORBIDDEN", message: "This invitation has been revoked" });
      if (invite.status === "accepted") throw new TRPCError({ code: "CONFLICT", message: "This invitation has already been accepted" });
      if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
        await db.update(tenantInvites).set({ status: "expired" }).where(eq(tenantInvites.id, invite.id));
        throw new TRPCError({ code: "FORBIDDEN", message: "This invitation has expired" });
      }
      return { companyName: invite.companyName, contactName: invite.contactName, email: invite.email, message: invite.message, expiresAt: invite.expiresAt };
    }),

  acceptInvite: publicProcedure
    .input(z.object({
      token: z.string(),
      companyName: z.string().min(2),
      subdomain: z.string().min(2).regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers and hyphens"),
      country: z.enum(["US", "CA", "AU", "GB", "NZ"]),
      adminName: z.string().min(2),
      adminEmail: z.string().email(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Validate invite
      const rows = await db.select().from(tenantInvites).where(eq(tenantInvites.token, input.token)).limit(1);
      const invite = rows[0];
      if (!invite) throw new TRPCError({ code: "NOT_FOUND", message: "Invitation not found" });
      if (invite.status !== "pending") throw new TRPCError({ code: "FORBIDDEN", message: `Invitation is ${invite.status}` });
      if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
        await db.update(tenantInvites).set({ status: "expired" }).where(eq(tenantInvites.id, invite.id));
        throw new TRPCError({ code: "FORBIDDEN", message: "Invitation has expired" });
      }
      // Check subdomain uniqueness
      const existing = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.subdomain, input.subdomain)).limit(1);
      if (existing.length > 0) throw new TRPCError({ code: "CONFLICT", message: "This subdomain is already taken" });
      // Create tenant
      const currency = input.country === "CA" ? "CAD" : input.country === "AU" ? "AUD" : input.country === "GB" ? "GBP" : "USD";
      const tenantResult = await db.insert(tenants).values({
        name: input.companyName,
        subdomain: input.subdomain,
        country: input.country as any,
        currency: currency as any,
        status: "trial",
      });
      const tenantId = Number((tenantResult as any).insertId);
      // Mark invite accepted
      await db.update(tenantInvites).set({ status: "accepted", acceptedAt: new Date(), tenantId }).where(eq(tenantInvites.id, invite.id));
      // Notify owner
      await notifyOwner({
        title: `New Tenant Onboarded: ${input.companyName}`,
        content: `${input.adminName} (${input.adminEmail}) has accepted the invitation and set up their company "${input.companyName}" with subdomain "${input.subdomain}.lendautomate.com". Tenant ID: ${tenantId}.`,
      });
      return { success: true, tenantId, subdomain: input.subdomain, loginUrl: `/` };
    }),

  // ─── List Tenant Subscriptions ──────────────────────────────────────────────
  listTenantSubscriptions: superAdminProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const db = await requireDb();
      return db.select({
        id: tenantSubscriptions.id,
        tenantId: tenantSubscriptions.tenantId,
        tenantName: tenants.name,
        planId: tenantSubscriptions.planId,
        planName: subscriptionPlans.name,
        billingCycle: tenantSubscriptions.billingCycle,
        monthlyPrice: subscriptionPlans.monthlyPrice,
        annualPrice: subscriptionPlans.annualPrice,
        status: tenantSubscriptions.status,
        currentPeriodStart: tenantSubscriptions.currentPeriodStart,
        currentPeriodEnd: tenantSubscriptions.currentPeriodEnd,
        createdAt: tenantSubscriptions.createdAt,
      })
        .from(tenantSubscriptions)
        .leftJoin(tenants, eq(tenants.id, tenantSubscriptions.tenantId))
        .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
        .orderBy(desc(tenantSubscriptions.createdAt))
        .limit(input.limit);
    }),

  // ─── Subscription Renewal ────────────────────────────────────────────────────
  renewSubscription: superAdminProcedure
    .input(z.object({
      subscriptionId: z.number(),
      cycles: z.number().min(1).max(24).default(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      // Fetch the subscription and its plan
      const [sub] = await db.select({
        id: tenantSubscriptions.id,
        tenantId: tenantSubscriptions.tenantId,
        planId: tenantSubscriptions.planId,
        status: tenantSubscriptions.status,
        currentPeriodEnd: tenantSubscriptions.currentPeriodEnd,
        billingCycle: tenantSubscriptions.billingCycle,
        planName: subscriptionPlans.name,
        tenantName: tenants.name,
      })
        .from(tenantSubscriptions)
        .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
        .leftJoin(tenants, eq(tenants.id, tenantSubscriptions.tenantId))
        .where(eq(tenantSubscriptions.id, input.subscriptionId))
        .limit(1);

      if (!sub) throw new TRPCError({ code: "NOT_FOUND", message: "Subscription not found" });

      // Calculate new period end based on billing cycle
      const baseDate = sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > new Date()
        ? new Date(sub.currentPeriodEnd)
        : new Date();
      const monthsToAdd = (sub.billingCycle === "annual" ? 12 : 1) * input.cycles;
      const newPeriodEnd = new Date(baseDate);
      newPeriodEnd.setMonth(newPeriodEnd.getMonth() + monthsToAdd);

      // Update the subscription
      await db.update(tenantSubscriptions)
        .set({
          currentPeriodEnd: newPeriodEnd,
          status: "active",
          updatedAt: new Date(),
        })
        .where(eq(tenantSubscriptions.id, input.subscriptionId));

      // Log to audit trail
      await db.insert(auditLog).values({
        tenantId: sub.tenantId ?? 0,
        userId: ctx.user.id,
        action: "subscription.renewed",
        entityType: "tenant_subscription",
        entityId: String(input.subscriptionId),
        metadata: {
          previousEnd: sub.currentPeriodEnd,
          newEnd: newPeriodEnd,
          cycles: input.cycles,
          billingCycle: sub.billingCycle,
          notes: input.notes,
          renewedBy: ctx.user.name ?? ctx.user.email,
        },
        createdAt: new Date(),
      });

      // Notify owner
      await notifyOwner({
        title: `✅ Subscription Renewed: ${sub.tenantName}`,
        content: `${sub.planName} plan for ${sub.tenantName} renewed for ${input.cycles} ${sub.billingCycle === "annual" ? "year(s)" : "month(s)"}. New expiry: ${newPeriodEnd.toLocaleDateString()}.${input.notes ? `\nNotes: ${input.notes}` : ""}`,
      });

      return { success: true, newPeriodEnd, monthsAdded: monthsToAdd };
    }),

  // ─── Subscription Expiry Check ──────────────────────────────────────────────

  checkExpiringSubscriptions: superAdminProcedure
    .mutation(async () => {
      const db = await requireDb();
      const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const expiring = await db.select({
        id: tenantSubscriptions.id,
        tenantId: tenantSubscriptions.tenantId,
        tenantName: tenants.name,
        planName: subscriptionPlans.name,
        endDate: tenantSubscriptions.currentPeriodEnd,
        status: tenantSubscriptions.status,
      })
        .from(tenantSubscriptions)
        .leftJoin(tenants, eq(tenants.id, tenantSubscriptions.tenantId))
        .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
        .where(
          and(
            eq(tenantSubscriptions.status, "active"),
            sql`${tenantSubscriptions.currentPeriodEnd} <= ${sevenDaysFromNow}`,
            sql`${tenantSubscriptions.currentPeriodEnd} >= NOW()`
          )
        );
      if (expiring.length > 0) {
        const lines = expiring.map((s: { tenantName: string | null; planName: string | null; endDate: Date | null }) =>
          `\u2022 ${s.tenantName} \u2014 ${s.planName} plan expires ${s.endDate ? new Date(s.endDate).toLocaleDateString() : "unknown"}`
        ).join("\n");
        await notifyOwner({
          title: `\u26a0\ufe0f ${expiring.length} Subscription(s) Expiring Within 7 Days`,
          content: `The following tenant subscriptions are expiring soon:\n\n${lines}\n\nPlease contact these tenants to renew their subscriptions.`,
        });
      }
      return { checked: true, expiringCount: expiring.length, expiring };
    }),

  // ─── Tenant Usage Dashboard ──────────────────────────────────────────────────
  getTenantUsage: superAdminProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const { tenantId } = input;

      const [[loanCount], [dealCount], [fundCount], [investorCount], [leadCount],
        [activeLoans], [pipelineDeals], [paymentVolume]] = await Promise.all([
        db.select({ count: count() }).from(loans).where(eq(loans.tenantId, tenantId)),
        db.select({ count: count() }).from(deals).where(eq(deals.tenantId, tenantId)),
        db.select({ count: count() }).from(funds).where(eq(funds.tenantId, tenantId)),
        db.select({ count: count() }).from(investors).where(eq(investors.tenantId, tenantId)),
        db.select({ count: count() }).from(leads).where(eq(leads.tenantId, tenantId)),
        db.select({ count: count() }).from(loans).where(
          and(eq(loans.tenantId, tenantId), eq(loans.status, "active"))
        ),
        db.select({ count: count() }).from(deals).where(
          and(eq(deals.tenantId, tenantId), sql`${deals.stage} NOT IN ('funded','withdrawn','declined')`)
        ),
        db.select({ total: sql<number>`COALESCE(SUM(${paymentTransactions.amount}), 0)` })
          .from(paymentTransactions).where(eq(paymentTransactions.tenantId, tenantId)),
      ]);

      // Recent activity: last 5 audit log entries
      const recentActivity = await db.select({
        id: auditLog.id,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        createdAt: auditLog.createdAt,
      })
        .from(auditLog)
        .where(eq(auditLog.tenantId, tenantId))
        .orderBy(desc(auditLog.createdAt))
        .limit(5);

      return {
        tenantId,
        totalLoans: loanCount?.count ?? 0,
        totalDeals: dealCount?.count ?? 0,
        totalFunds: fundCount?.count ?? 0,
        totalInvestors: investorCount?.count ?? 0,
        totalLeads: leadCount?.count ?? 0,
        activeLoans: activeLoans?.count ?? 0,
        pipelineDeals: pipelineDeals?.count ?? 0,
        paymentVolume: Number(paymentVolume?.total ?? 0),
        recentActivity,
      };
    }),

  // ─── Email Configuration ───────────────────────────────────────────────────
  getEmailConfig: superAdminProcedure
    .query(async () => {
      const db = await requireDb();
      const rows = await db.select()
        .from(platformConfig)
        .where(eq(platformConfig.category, "email"))
        .orderBy(platformConfig.configKey);
      // Mask secret values but preserve whether they are set
      return rows.map(r => ({
        ...r,
        configValue: r.isSecret && r.configValue ? "••••••••" : r.configValue,
        isSet: r.isSecret ? r.configValue.length > 0 : undefined,
      }));
    }),

  saveEmailConfig: superAdminProcedure
    .input(z.object({
      updates: z.array(z.object({
        configKey: z.string(),
        configValue: z.string(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const changedKeys: string[] = [];
      for (const update of input.updates) {
        // Skip masked values (user didn't change them)
        if (update.configValue === "••••••••") continue;
        await db.update(platformConfig)
          .set({ configValue: update.configValue, updatedBy: ctx.user.id, updatedAt: new Date() })
          .where(eq(platformConfig.configKey, update.configKey));
        changedKeys.push(update.configKey);
      }
      if (changedKeys.length > 0) {
        await db.insert(auditLog).values({
          tenantId: null,
          userId: ctx.user.id,
          action: 'update',
          entityType: 'platform_config',
          entityId: 'email_settings',
          metadata: { changedKeys } as Record<string, unknown>,
          createdAt: new Date(),
        });
      }
      return { success: true, updated: input.updates.length };
    }),

  testEmailConfig: superAdminProcedure
    .input(z.object({ toAddress: z.string().email() }))
    .mutation(async ({ input }) => {
      const { sendTestEmail } = await import("../_core/email");
      const result = await sendTestEmail(input.toAddress);
      return result;
    }),

  bulkRenewSubscriptions: superAdminProcedure
    .input(z.object({ subscriptionIds: z.array(z.number()) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const results: { id: number; success: boolean; error?: string }[] = [];
      for (const subId of input.subscriptionIds) {
        try {
          const [sub] = await db.select({
            id: tenantSubscriptions.id,
            tenantId: tenantSubscriptions.tenantId,
            billingCycle: tenantSubscriptions.billingCycle,
            currentPeriodEnd: tenantSubscriptions.currentPeriodEnd,
          }).from(tenantSubscriptions).where(eq(tenantSubscriptions.id, subId)).limit(1);
          if (!sub) { results.push({ id: subId, success: false, error: "Not found" }); continue; }
          const periodEnd = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : new Date();
          const daysToAdd = sub.billingCycle === "annual" ? 365 : 30;
          const newPeriodEnd = new Date(periodEnd);
          newPeriodEnd.setDate(newPeriodEnd.getDate() + daysToAdd);
          await db.update(tenantSubscriptions)
            .set({ currentPeriodEnd: newPeriodEnd, status: "active", updatedAt: new Date() })
            .where(eq(tenantSubscriptions.id, subId));
          await db.insert(auditLog).values({
            tenantId: sub.tenantId, userId: ctx.user.id,
            action: "subscription.bulk_renewed", entityType: "tenant_subscription",
            entityId: String(subId),
            metadata: { newPeriodEnd: newPeriodEnd.toISOString(), billingCycle: sub.billingCycle } as Record<string, unknown>,
            createdAt: new Date(),
          });
          results.push({ id: subId, success: true });
        } catch (err) {
          results.push({ id: subId, success: false, error: String(err) });
        }
      }
      const succeeded = results.filter(r => r.success).length;
      await notifyOwner({
        title: `Bulk Subscription Renewal — ${succeeded}/${input.subscriptionIds.length} renewed`,
        content: `Bulk renewal processed by ${ctx.user.name ?? ctx.user.email}. ${succeeded} of ${input.subscriptionIds.length} subscriptions renewed successfully.`,
      });
      return { results, succeeded, failed: input.subscriptionIds.length - succeeded };
    }),

  // ─── Tenant Product Configuration ─────────────────────────────────────────
  getTenantProducts: superAdminProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const row = await db.select().from(tenantProducts).where(eq(tenantProducts.tenantId, input.tenantId)).limit(1);
      if (row.length === 0) {
        return {
          tenantId: input.tenantId,
          deals: true, loans: true, leads: true,
          funds: true, investors: true, syndication: true,
          collections: true, documents: true, reports: true,
          automation: true, workflowBuilder: true, integrations: true,
          taxForms: true, investorPortal: true, creditDecisioning: true,
          userManagement: true, rolesPermissions: true, auditLog: true,
        };
      }
      return row[0];
    }),

  updateTenantProducts: superAdminProcedure
    .input(z.object({
      tenantId: z.number(),
      products: z.object({
        deals: z.boolean().optional(),
        loans: z.boolean().optional(),
        leads: z.boolean().optional(),
        funds: z.boolean().optional(),
        investors: z.boolean().optional(),
        syndication: z.boolean().optional(),
        collections: z.boolean().optional(),
        documents: z.boolean().optional(),
        reports: z.boolean().optional(),
        automation: z.boolean().optional(),
        workflowBuilder: z.boolean().optional(),
        integrations: z.boolean().optional(),
        taxForms: z.boolean().optional(),
        investorPortal: z.boolean().optional(),
        creditDecisioning: z.boolean().optional(),
        userManagement: z.boolean().optional(),
        rolesPermissions: z.boolean().optional(),
        auditLog: z.boolean().optional(),
      }),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const existing = await db.select({ id: tenantProducts.id }).from(tenantProducts).where(eq(tenantProducts.tenantId, input.tenantId)).limit(1);
      if (existing.length === 0) {
        await db.insert(tenantProducts).values({ tenantId: input.tenantId, ...input.products });
      } else {
        await db.update(tenantProducts).set(input.products).where(eq(tenantProducts.tenantId, input.tenantId));
      }
      await db.insert(auditLog).values({
        tenantId: input.tenantId,
        userId: ctx.user.id,
        action: "update_tenant_products",
        entityType: "tenant",
        entityId: String(input.tenantId),
        metadata: { updatedModules: Object.keys(input.products) } as Record<string, unknown>,
      });
      return { success: true };
    }),

  // ── Email Delivery Log ────────────────────────────────────────────────────
  listEmailLog: superAdminProcedure
    .input(z.object({
      page: z.number().default(1),
      status: z.enum(["sent", "failed", "skipped", "all"]).default("all"),
      search: z.string().optional(),
      days: z.number().default(30),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const limit = 50;
      const offset = (input.page - 1) * limit;
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const conditions: any[] = [gte(emailLog.sentAt, since)];
      if (input.status !== "all") conditions.push(eq(emailLog.status, input.status));
      if (input.search) conditions.push(like(emailLog.toAddress, `%${input.search}%`));
      const rows = await db.select().from(emailLog)
        .where(and(...conditions))
        .orderBy(desc(emailLog.sentAt))
        .limit(limit)
        .offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(emailLog).where(and(...conditions));
      const [stats] = await db.select({
        totalSent: sql<number>`SUM(CASE WHEN ${emailLog.status} = 'sent' THEN 1 ELSE 0 END)`,
        totalFailed: sql<number>`SUM(CASE WHEN ${emailLog.status} = 'failed' THEN 1 ELSE 0 END)`,
        totalSkipped: sql<number>`SUM(CASE WHEN ${emailLog.status} = 'skipped' THEN 1 ELSE 0 END)`,
      }).from(emailLog).where(gte(emailLog.sentAt, since));
      return {
        data: rows,
        total: Number(total),
        page: input.page,
        limit,
        stats: {
          sent: Number(stats?.totalSent ?? 0),
          failed: Number(stats?.totalFailed ?? 0),
          skipped: Number(stats?.totalSkipped ?? 0),
        },
      };
    }),

  /**
   * Super Admin: Get tenant settings (including auditLogRetentionDays) for a specific tenant.
   */
  getTenantSettings: superAdminProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const [settings] = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.tenantId));
      return settings ?? null;
    }),

  /**
   * Super Admin: Update auditLogRetentionDays for a specific tenant.
   * Allows platform admins to override retention per tenant without impersonating them.
   */
  updateTenantRetentionDays: superAdminProcedure
    .input(
      z.object({
        tenantId: z.number(),
        auditLogRetentionDays: z.number().int().min(1).max(3650),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Upsert: update if exists, otherwise insert defaults
      const [existing] = await db
        .select({ id: tenantSettings.id })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.tenantId));
      if (existing) {
        await db
          .update(tenantSettings)
          .set({ auditLogRetentionDays: input.auditLogRetentionDays })
          .where(eq(tenantSettings.tenantId, input.tenantId));
      } else {
        await db.insert(tenantSettings).values({
          tenantId: input.tenantId,
          auditLogRetentionDays: input.auditLogRetentionDays,
        });
      }
      return { success: true, tenantId: input.tenantId, auditLogRetentionDays: input.auditLogRetentionDays };
    }),

  // ─── Bulk reset audit log retention to default (90 days) ───────────────────
  bulkResetRetentionDays: superAdminProcedure
    .input(z.object({
      tenantIds: z.array(z.number()).min(1),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Set auditLogRetentionDays to null (= default 90) for all specified tenants
      await db
        .update(tenantSettings)
        .set({ auditLogRetentionDays: null })
        .where(inArray(tenantSettings.tenantId, input.tenantIds));
      return { success: true, resetCount: input.tenantIds.length };
    }),

  // ─── Restore per-tenant audit log retention days (undo bulk reset) ──────────
  restoreRetentionDays: superAdminProcedure
    .input(z.object({
      // Array of { tenantId, auditLogRetentionDays } snapshots to restore
      snapshots: z.array(z.object({
        tenantId: z.number(),
        auditLogRetentionDays: z.number().nullable(),
      })).min(1),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Batch upsert: single INSERT ... ON DUPLICATE KEY UPDATE instead of N select+update loops
      await db
        .insert(tenantSettings)
        .values(input.snapshots.map(snap => ({
          tenantId: snap.tenantId,
          auditLogRetentionDays: snap.auditLogRetentionDays,
        })))
        .onDuplicateKeyUpdate({ set: { auditLogRetentionDays: sql`VALUES(audit_log_retention_days)` } });
      return { success: true, restoredCount: input.snapshots.length };
    }),

  // ─── Copilot Configuration ────────────────────────────────────────────────
  getCopilotConfig: superAdminProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db
      .select()
      .from(platformConfig)
      .where(eq(platformConfig.category, 'copilot'));
    const config: Record<string, string> = {};
    for (const row of rows) {
      config[row.configKey] = row.configValue ?? '';
    }
    return {
      zero_result_min_occurrences: config['zero_result_min_occurrences'] ?? '5',
      zero_result_rate_threshold: config['zero_result_rate_threshold'] ?? '20',
    };
  }),

  saveCopilotConfig: superAdminProcedure
    .input(z.object({
      zero_result_min_occurrences: z.number().min(1).max(100),
      zero_result_rate_threshold: z.number().min(1).max(100).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const changedKeys: string[] = [];
      // Upsert min-occurrences
      await db
        .insert(platformConfig)
        .values({
          category: 'copilot',
          configKey: 'zero_result_min_occurrences',
          configValue: String(input.zero_result_min_occurrences),
          valueType: 'number',
          label: 'Zero-Result Alert Threshold',
          description: 'Minimum number of zero-result occurrences before a query appears in the Zero-Result Alerts report.',
          isSecret: false,
        })
        .onDuplicateKeyUpdate({
          set: { configValue: String(input.zero_result_min_occurrences) },
        });
      changedKeys.push('zero_result_min_occurrences');
      // Upsert rate threshold if provided
      if (input.zero_result_rate_threshold !== undefined) {
        await db
          .insert(platformConfig)
          .values({
            category: 'copilot',
            configKey: 'zero_result_rate_threshold',
            configValue: String(input.zero_result_rate_threshold),
            valueType: 'number',
            label: 'Zero-Result Rate Alert Threshold (%)',
            description: 'The zero-result rate (%) at which the amber warning line is drawn on the sparkline chart in the Super Admin Dashboard.',
            isSecret: false,
          })
          .onDuplicateKeyUpdate({
            set: { configValue: String(input.zero_result_rate_threshold) },
          });
        changedKeys.push('zero_result_rate_threshold');
      }
      // Write audit log entry
      await db.insert(auditLog).values({
        tenantId: null,
        userId: ctx.user.id,
        action: 'update',
        entityType: 'platform_config',
        entityId: 'copilot_settings',
        metadata: {
          changedKeys,
          zero_result_min_occurrences: input.zero_result_min_occurrences,
          ...(input.zero_result_rate_threshold !== undefined
            ? { zero_result_rate_threshold: input.zero_result_rate_threshold }
            : {}),
        } as Record<string, unknown>,
        createdAt: new Date(),
      });
      return { success: true };
    }),

  // ─── Per-tenant copilot zero-result threshold override ─────────────────────
  updateTenantCopilotThreshold: superAdminProcedure
    .input(z.object({
      tenantId: z.number().int().positive(),
      threshold: z.number().int().min(1).max(100).nullable(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const [existing] = await db
        .select({ id: tenantSettings.id })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, input.tenantId));
      if (existing) {
        await db
          .update(tenantSettings)
          .set({ copilotZeroResultThreshold: input.threshold })
          .where(eq(tenantSettings.tenantId, input.tenantId));
      } else {
        await db.insert(tenantSettings).values({
          tenantId: input.tenantId,
          copilotZeroResultThreshold: input.threshold,
        });
      }
      return { success: true, tenantId: input.tenantId, threshold: input.threshold };
    }),

  // Bulk-reset all tenant copilot thresholds to null (fall back to global default)
  resetAllTenantCopilotThresholds: superAdminProcedure.mutation(async () => {
    const db = await requireDb();
    await db
      .update(tenantSettings)
      .set({ copilotZeroResultThreshold: null });
    return { success: true };
  }),

  // ─── Digest Send History ────────────────────────────────────────────────────
  /** Return the full digest send history for a specific user (newest first, max 50 rows). */
  getDigestSendLog: superAdminProcedure
    .input(z.object({
      userId: z.number(),
      cursor: z.number().optional(), // last row id for cursor pagination
      limit: z.number().min(1).max(100).default(20),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const { lt } = await import('drizzle-orm');
      // Run paginated rows and total count in parallel
      const [totalResult, rows] = await Promise.all([
        db
          .select({ total: count() })
          .from(digestSendLog)
          .where(eq(digestSendLog.userId, input.userId))
          .then(([r]) => r?.total ?? 0),
        db
          .select({
            id: digestSendLog.id,
            sentAt: digestSendLog.sentAt,
            status: digestSendLog.status,
            errorMessage: digestSendLog.errorMessage,
          })
          .from(digestSendLog)
          .where(
            input.cursor !== undefined
              ? and(eq(digestSendLog.userId, input.userId), lt(digestSendLog.id, input.cursor))
              : eq(digestSendLog.userId, input.userId)
          )
          .orderBy(desc(digestSendLog.sentAt))
          .limit(input.limit + 1), // fetch one extra to detect hasMore
      ]);
      const hasMore = rows.length > input.limit;
      const items = hasMore ? rows.slice(0, input.limit) : rows;
      const nextCursor = hasMore ? items[items.length - 1]?.id : undefined;
      return { items, hasMore, nextCursor, totalCount: totalResult };
    }),

  /** Export the full digest send history for a user as a CSV string (all rows, no limit). */
  exportDigestSendLog: superAdminProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const [userRow] = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      const rows = await db
        .select({
          id: digestSendLog.id,
          sentAt: digestSendLog.sentAt,
          status: digestSendLog.status,
          errorMessage: digestSendLog.errorMessage,
        })
        .from(digestSendLog)
        .where(eq(digestSendLog.userId, input.userId))
        .orderBy(desc(digestSendLog.sentAt));
      const escape = (v: string | null | undefined) =>
        v == null ? '' : `"${String(v).replace(/"/g, '""')}"`;
      const header = 'ID,Sent At (UTC),Status,Error Message';
      const lines = rows.map((r) =>
        [
          r.id,
          r.sentAt instanceof Date ? r.sentAt.toISOString() : String(r.sentAt),
          escape(r.status),
          escape(r.errorMessage),
        ].join(',')
      );
      const csv = [header, ...lines].join('\n');
      const filename = `digest-send-log-user-${input.userId}-${(userRow?.email ?? 'unknown').replace(/[^a-z0-9@._-]/gi, '_')}.csv`;
      return { csv, filename, totalRows: rows.length };
    }),

  /** Count users whose last digest send attempt failed (used to populate confirmation dialog). */
  countFailedDigests: superAdminProcedure.query(async () => {
    const db = await requireDb();
    const [{ total }] = await db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, 'super_admin'), eq(users.digestSendStatus, 'failed')));
    return { count: total };
  }),

  /** Get payment processing settings (Stripe config + NSF config). Secret keys are masked. */
  getPaymentSettings: superAdminProcedure.query(async () => {
    const db = await requireDb();
    const [settings] = await db
      .select({
        stripePublishableKey: tenantSettings.stripePublishableKey,
        stripeConfigured: tenantSettings.stripeSecretKey,
        stripeWebhookConfigured: tenantSettings.stripeWebhookSecret,
        nsfFeeAmount: tenantSettings.nsfFeeAmount,
        nsfMaxPerYear: tenantSettings.nsfMaxPerYear,
        nsfAutoAssessFee: tenantSettings.nsfAutoAssessFee,
        nsfAutoSendLetter: tenantSettings.nsfAutoSendLetter,
        autoPayEnabled: tenantSettings.autoPayEnabled,
      })
      .from(tenantSettings)
      .limit(1);
    return {
      stripePublishableKey: settings?.stripePublishableKey ?? "",
      stripeConfigured: !!(settings?.stripeConfigured),
      stripeWebhookConfigured: !!(settings?.stripeWebhookConfigured),
      nsfFeeAmount: settings?.nsfFeeAmount ?? "35.00",
      nsfMaxPerYear: settings?.nsfMaxPerYear ?? 3,
      nsfAutoAssessFee: settings?.nsfAutoAssessFee ?? true,
      nsfAutoSendLetter: settings?.nsfAutoSendLetter ?? true,
      autoPayEnabled: settings?.autoPayEnabled ?? false,
      addonPriceAiCredit: settings?.addonPriceAiCredit ?? "",
      addonPriceSmsAutomation: settings?.addonPriceSmsAutomation ?? "",
      addonPriceCompliancePack: settings?.addonPriceCompliancePack ?? "",
    };
  }),

  /** Save payment processing settings. Secret keys are write-only — never returned. */
  savePaymentSettings: superAdminProcedure
    .input(z.object({
      stripeSecretKey: z.string().optional(),
      stripePublishableKey: z.string().optional(),
      stripeWebhookSecret: z.string().optional(),
      nsfFeeAmount: z.string().optional(),
      nsfMaxPerYear: z.number().int().min(0).max(99).optional(),
      nsfAutoAssessFee: z.boolean().optional(),
      nsfAutoSendLetter: z.boolean().optional(),
      autoPayEnabled: z.boolean().optional(),
      addonPriceAiCredit: z.string().max(200).optional(),
      addonPriceSmsAutomation: z.string().max(200).optional(),
      addonPriceCompliancePack: z.string().max(200).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const updates: Record<string, unknown> = {};
      if (input.stripeSecretKey !== undefined) updates.stripeSecretKey = input.stripeSecretKey;
      if (input.stripePublishableKey !== undefined) updates.stripePublishableKey = input.stripePublishableKey;
      if (input.stripeWebhookSecret !== undefined) updates.stripeWebhookSecret = input.stripeWebhookSecret;
      if (input.nsfFeeAmount !== undefined) updates.nsfFeeAmount = input.nsfFeeAmount;
      if (input.nsfMaxPerYear !== undefined) updates.nsfMaxPerYear = input.nsfMaxPerYear;
      if (input.nsfAutoAssessFee !== undefined) updates.nsfAutoAssessFee = input.nsfAutoAssessFee;
      if (input.nsfAutoSendLetter !== undefined) updates.nsfAutoSendLetter = input.nsfAutoSendLetter;
      if (input.autoPayEnabled !== undefined) updates.autoPayEnabled = input.autoPayEnabled;
      if (input.addonPriceAiCredit !== undefined) updates.addonPriceAiCredit = input.addonPriceAiCredit;
      if (input.addonPriceSmsAutomation !== undefined) updates.addonPriceSmsAutomation = input.addonPriceSmsAutomation;
      if (input.addonPriceCompliancePack !== undefined) updates.addonPriceCompliancePack = input.addonPriceCompliancePack;
      if (Object.keys(updates).length === 0) return { success: true };
      await db.update(tenantSettings).set(updates as Parameters<typeof db.update>[0] extends infer T ? T : never);
      // Audit log — never log secret key values
      const safeKeys = Object.keys(updates).filter(k => !k.toLowerCase().includes('key') && !k.toLowerCase().includes('secret'));
      await db.insert(auditLog).values({
        tenantId: ctx.user.tenantId,
        userId: ctx.user.id,
        entityType: 'platform_config',
        entityId: 0,
        action: 'update',
        changes: JSON.stringify({ updatedKeys: safeKeys }),
        createdAt: new Date(),
      });
      return { success: true };
    }),

  /** Re-send the tutorial digest email only to super_admin users whose last send attempt failed. */
  retryFailedDigests: superAdminProcedure.mutation(async () => {
    const db = await requireDb();
    const failedAdmins = await db
      .select({ id: users.id, email: users.email, name: users.name })
      .from(users)
      .where(and(eq(users.role, 'super_admin'), eq(users.digestSendStatus, 'failed')));
    if (failedAdmins.length === 0) {
      return { retriedCount: 0, message: 'No users with failed digest status found.' };
    }
    // Dynamically import to avoid circular dependency at module load time
    const { sendTutorialRequestsDigestToUsers } = await import('../tutorial-requests-digest-cron');
    await sendTutorialRequestsDigestToUsers(failedAdmins.map((u) => u.id));
    return {
      retriedCount: failedAdmins.length,
      message: `Re-sent digest to ${failedAdmins.length} user${failedAdmins.length !== 1 ? 's' : ''} with failed status.`,
    };
  }),

  /**
   * Super Admin: Quick-toggle an add-on module for any tenant.
   * Used in the Tenant Directory for fast grant/revoke without navigating to TenantDetail.
   */
  toggleTenantAddon: superAdminProcedure
    .input(z.object({
      tenantId: z.number(),
      addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
      enabled: z.boolean(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const [existing] = await db.select({ id: tenantProducts.id })
        .from(tenantProducts).where(eq(tenantProducts.tenantId, input.tenantId)).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant products not configured." });
      await db.update(tenantProducts)
        .set({ [input.addon]: input.enabled, updatedAt: new Date() })
        .where(eq(tenantProducts.tenantId, input.tenantId));
      const LABELS: Record<string, string> = {
        aiCredit: "AI Credit Intelligence",
        smsAutomation: "SMS & Campaign Automation",
        compliancePack: "Compliance Pack",
      };
      void notifyOwner({
        title: `Super Admin: Add-on ${input.enabled ? "Granted" : "Revoked"}: ${LABELS[input.addon]}`,
        content: `Tenant ${input.tenantId} had the ${LABELS[input.addon]} add-on ${input.enabled ? "granted" : "revoked"} by a Super Admin.`,
      });
      return { success: true, tenantId: input.tenantId, addon: input.addon, enabled: input.enabled };
    }),

  listWebhookEvents: superAdminProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      status: z.enum(["processed", "failed", "skipped", "all"]).default("all"),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      let query = db.select().from(stripeWebhookEvents).$dynamic();
      if (input.status !== "all") {
        query = query.where(eq(stripeWebhookEvents.status, input.status));
      }
      const rows = await query
        .orderBy(desc(stripeWebhookEvents.receivedAt))
        .limit(input.limit);
      return rows;
    }),

  clearWebhookEvents: superAdminProcedure
    .mutation(async () => {
      const db = await requireDb();
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      await db.delete(stripeWebhookEvents).where(
        sql`${stripeWebhookEvents.receivedAt} < ${cutoff}`
      );
      return { success: true };
    }),

  /**
   * Super Admin: Retry a failed webhook event by re-dispatching it through
   * the addon webhook handler. Only events with status='failed' can be retried.
   */
  retryWebhookEvent: superAdminProcedure
    .input(z.object({ eventId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const [event] = await db.select()
        .from(stripeWebhookEvents)
        .where(eq(stripeWebhookEvents.id, input.eventId))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "Webhook event not found" });
      if (event.status !== "failed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only failed events can be retried" });
      }
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Stripe not configured" });

      let retrySuccess = false;
      let retryError: string | null = null;
      try {
        // Re-fetch the original event from Stripe to get the full payload
        const Stripe = (await import("stripe")).default;
        const stripe = new Stripe(stripeKey, { apiVersion: "2024-06-20" as any });
        const stripeEvent = await stripe.events.retrieve(event.stripeEventId);
        // Re-dispatch through the addon webhook handler (no HTTP response needed)
        const { handleAddonWebhookEvent } = await import("../webhooks/addonWebhook");
        const fakeRes = { status: () => ({ json: () => {} }), json: () => {} } as any;
        retrySuccess = await handleAddonWebhookEvent(stripeEvent, fakeRes);
        if (!retrySuccess) retryError = "Event not handled by addon handler (may not be an addon event)";
      } catch (err) {
        retryError = err instanceof Error ? err.message : String(err);
      }

      // Update the event record
      await db.update(stripeWebhookEvents)
        .set({
          status: retrySuccess ? "processed" : "failed",
          errorMessage: retrySuccess ? null : `Retry failed: ${retryError}`,
          summary: (event.summary ?? event.eventType) + " [retried]",
        })
        .where(eq(stripeWebhookEvents.id, input.eventId));

      return { success: retrySuccess, error: retryError };
    }),

  /**
   * Super Admin: Get count of failed webhook events in the last 24 hours.
   * Used for the sidebar badge on the Configuration nav item.
   */
  getFailedWebhookCount: superAdminProcedure
    .query(async () => {
      const db = await requireDb();
      // Use raw SQL DATE_SUB to avoid MySQL timestamp type mismatch with JS Date objects
      const [row] = await db
        .select({ count: count() })
        .from(stripeWebhookEvents)
        .where(
          and(
            eq(stripeWebhookEvents.status, "failed"),
            sql`${stripeWebhookEvents.receivedAt} >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`
          )
        );
      return { count: row?.count ?? 0 };
    }),

  /**
   * Super Admin: Fetch active prices from Stripe (optionally filtered by product ID).
   * Used by the plan edit dialog's "Fetch from Stripe" price picker dropdown.
   */
  fetchStripePrices: superAdminProcedure
    .input(z.object({ productId: z.string().optional() }))
    .query(async ({ input }) => {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", { apiVersion: "2024-06-20" as any });
      const params: Record<string, unknown> = { active: true, limit: 100, expand: ["data.product"] };
      if (input.productId) params.product = input.productId;
      const prices = await stripe.prices.list(params as any);
      return prices.data.map((p) => ({
        id: p.id,
        nickname: p.nickname ?? null,
        amount: p.unit_amount ?? 0,
        currency: p.currency,
        interval: (p.recurring?.interval ?? "one_time") as string,
        productId: typeof p.product === "string" ? p.product : (p.product as any)?.id ?? "",
        productName: typeof p.product === "object" && p.product !== null ? (p.product as any).name ?? "" : "",
      }));
    }),

  // ── App Settings ────────────────────────────────────────────────────────────
  getAppSettings: superAdminProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db.select().from(appSettings);
    const map: Record<string, string> = {};
    for (const row of rows) map[row.key] = row.value;
    return {
      demoMode: map["demoMode"] === "true",
    };
  }),

  setDemoMode: superAdminProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      await db
        .insert(appSettings)
        .values({
          key: "demoMode",
          value: input.enabled ? "true" : "false",
          updatedBy: ctx.user.email ?? ctx.user.name ?? "super_admin",
        })
        .onDuplicateKeyUpdate({
          set: {
            value: input.enabled ? "true" : "false",
            updatedBy: ctx.user.email ?? ctx.user.name ?? "super_admin",
          },
        });
      return { success: true, demoMode: input.enabled };
    }),

  // ─── Clear Demo Data ──────────────────────────────────────────────────────────
  // Removes all records whose loanNumber matches the demo seed pattern
  // (%-DEMO-% deals, LN-* loans) and leads with @example.com emails across
  // the 6 demo tenants. Safe to call multiple times — idempotent.
  clearDemoData: superAdminProcedure.mutation(async () => {
    const db = await requireDb();
    const DEMO_TENANT_IDS = [1, 2, 3, 4, 5, 180001];

    // 1. Find demo deal IDs so we can cascade-delete payment_transactions
    const demoDeals = await db
      .select({ id: deals.id })
      .from(deals)
      .where(
        and(
          inArray(deals.tenantId, DEMO_TENANT_IDS),
          like(deals.loanNumber, "%-DEMO-%")
        )
      );
    const demoDealIds = demoDeals.map((d) => d.id);

    // 2. Delete payment_transactions linked to demo deals
    if (demoDealIds.length > 0) {
      await db
        .delete(paymentTransactions)
        .where(inArray(paymentTransactions.dealId, demoDealIds));
    }

    // 3. Delete demo loans (loanNumber starts with LN-)
    await db
      .delete(loans)
      .where(
        and(
          inArray(loans.tenantId, DEMO_TENANT_IDS),
          like(loans.loanNumber, "LN-%")
        )
      );

    // 4. Delete demo deals
    await db
      .delete(deals)
      .where(
        and(
          inArray(deals.tenantId, DEMO_TENANT_IDS),
          like(deals.loanNumber, "%-DEMO-%")
        )
      );

    // 5. Delete demo leads (email ends with @example.com)
    await db
      .delete(leads)
      .where(
        and(
          inArray(leads.tenantId, DEMO_TENANT_IDS),
          like(leads.email, "%@example.com")
        )
      );

    return {
      success: true,
      message: "Demo data cleared successfully.",
      dealsDeleted: demoDealIds.length,
    };
  }),

  // ─── Re-seed Demo Data ────────────────────────────────────────────────────────
  // Clears all demo records then re-inserts a fresh set so the platform looks
  // pristine before a client walkthrough. Idempotent — safe to call multiple times.
  reseedDemoData: superAdminProcedure.mutation(async () => {
    const db = await requireDb();
    const DEMO_TENANT_IDS = [1, 2, 3, 4, 5, 180001];
    const VIVEK_TENANT_ID = 150001;
    const DEMO2_TENANT_ID = 270001;

    // ── Helpers ────────────────────────────────────────────────────────────────
    function daysAgo(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d; }
    function daysFromNow(n: number) { const d = new Date(); d.setDate(d.getDate() + n); return d; }

    // ── 1. Clear existing demo records ─────────────────────────────────────────
    // Multi-tenant demo tenants
    const demoDeals = await db.select({ id: deals.id }).from(deals)
      .where(and(inArray(deals.tenantId, DEMO_TENANT_IDS), like(deals.loanNumber, "%-DEMO-%")));
    const demoDealIds = demoDeals.map((d) => d.id);
    if (demoDealIds.length > 0) {
      await db.delete(paymentTransactions).where(inArray(paymentTransactions.dealId, demoDealIds));
    }
    await db.delete(loans).where(and(inArray(loans.tenantId, DEMO_TENANT_IDS), like(loans.loanNumber, "LN-%")));
    await db.delete(deals).where(and(inArray(deals.tenantId, DEMO_TENANT_IDS), like(deals.loanNumber, "%-DEMO-%")));
    await db.delete(leads).where(and(inArray(leads.tenantId, DEMO_TENANT_IDS), like(leads.email, "%@example.com")));

    // Vivek tenant (150001)
    const vivekDeals = await db.select({ id: deals.id }).from(deals)
      .where(and(eq(deals.tenantId, VIVEK_TENANT_ID), like(deals.loanNumber, "%-DEMO-%")));
    const vivekDealIds = vivekDeals.map((d) => d.id);
    if (vivekDealIds.length > 0) {
      await db.delete(paymentTransactions).where(inArray(paymentTransactions.dealId, vivekDealIds));
    }
    await db.delete(paymentTransactions).where(
      and(eq(paymentTransactions.tenantId, VIVEK_TENANT_ID), like(paymentTransactions.notes, "Monthly interest%"))
    );
    await db.delete(loans).where(and(eq(loans.tenantId, VIVEK_TENANT_ID), like(loans.loanNumber, "LN-%")));
    await db.delete(deals).where(and(eq(deals.tenantId, VIVEK_TENANT_ID), like(deals.loanNumber, "%-DEMO-%")));
    await db.delete(leads).where(and(eq(leads.tenantId, VIVEK_TENANT_ID), like(leads.email, "%@example.com")));
    await db.delete(investorSubscriptions).where(eq(investorSubscriptions.fundId, 60001));
    await db.update(funds).set({ committedCapital: "0", calledCapital: "0", totalNav: "0", status: "raising" as any }).where(eq(funds.id, 60001));

    // ── 2. Re-seed Vivek tenant deals ──────────────────────────────────────────
    const vivekDealData = [
      { loanNumber: "APP-DEMO-001", stage: "funded",         borrowerFirstName: "James",   borrowerLastName: "Thornton",  borrowerEmail: "j.thornton@example.com", borrowerPhone: "310-555-1001", propertyAddress: "1420 Sunset Blvd",    propertyCity: "Los Angeles",   propertyState: "CA", propertyZip: "90028", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 650000,   propertyValue: 900000,  interestRate: 9.5,  termMonths: 12, ltv: 72.2, originationFee: 13000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(88) },
      { loanNumber: "APP-DEMO-002", stage: "underwriting",   borrowerFirstName: "Sarah",   borrowerLastName: "Nguyen",    borrowerEmail: "s.nguyen@example.com",   borrowerPhone: "415-555-2002", propertyAddress: "88 Market St",        propertyCity: "San Francisco", propertyState: "CA", propertyZip: "94105", propertyType: "sfr",        productType: "construction", loanPurpose: "construction",  loanAmount: 1200000, propertyValue: 1600000, interestRate: 10.25, termMonths: 18, ltv: 75.0, originationFee: 24000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-DEMO-003", stage: "approved",       borrowerFirstName: "David",   borrowerLastName: "Patel",     borrowerEmail: "d.patel@example.com",    borrowerPhone: "212-555-3003", propertyAddress: "540 Park Ave",        propertyCity: "New York",      propertyState: "NY", propertyZip: "10022", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 2500000, propertyValue: 3800000, interestRate: 9.0,  termMonths: 24, ltv: 65.8, originationFee: 50000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-DEMO-004", stage: "processing",     borrowerFirstName: "Lisa",    borrowerLastName: "Chen",      borrowerEmail: "l.chen@example.com",     borrowerPhone: "312-555-4004", propertyAddress: "200 N Michigan Ave",  propertyCity: "Chicago",       propertyState: "IL", propertyZip: "60601", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",      loanAmount: 875000,  propertyValue: 1100000, interestRate: 10.0, termMonths: 9,  ltv: 79.5, originationFee: 17500, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-DEMO-005", stage: "clear_to_close", borrowerFirstName: "Robert",  borrowerLastName: "Williams",  borrowerEmail: "r.williams@example.com", borrowerPhone: "713-555-5005", propertyAddress: "3300 Main St",        propertyCity: "Houston",       propertyState: "TX", propertyZip: "77002", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 420000,  propertyValue: 560000,  interestRate: 9.75, termMonths: 12, ltv: 75.0, originationFee: 8400,  originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-DEMO-006", stage: "funded",         borrowerFirstName: "Angela",  borrowerLastName: "Martinez",  borrowerEmail: "a.martinez@example.com", borrowerPhone: "602-555-6006", propertyAddress: "7800 E Camelback Rd", propertyCity: "Scottsdale",    propertyState: "AZ", propertyZip: "85251", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 3200000, propertyValue: 4500000, interestRate: 8.75, termMonths: 24, ltv: 71.1, originationFee: 64000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(118) },
      { loanNumber: "APP-DEMO-007", stage: "application",    borrowerFirstName: "Kevin",   borrowerLastName: "O'Brien",   borrowerEmail: "k.obrien@example.com",   borrowerPhone: "617-555-7007", propertyAddress: "45 Newbury St",       propertyCity: "Boston",        propertyState: "MA", propertyZip: "02116", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 1800000, propertyValue: 2600000, interestRate: 9.25, termMonths: 18, ltv: 69.2, originationFee: 36000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-DEMO-008", stage: "closing",        borrowerFirstName: "Priya",   borrowerLastName: "Sharma",    borrowerEmail: "p.sharma@example.com",   borrowerPhone: "206-555-8008", propertyAddress: "1200 5th Ave",        propertyCity: "Seattle",       propertyState: "WA", propertyZip: "98101", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",      loanAmount: 580000,  propertyValue: 780000,  interestRate: 10.5, termMonths: 9,  ltv: 74.4, originationFee: 11600, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
    ];

    const vivekLeadData = [
      { firstName: "Michael", lastName: "Torres",  email: "m.torres@example.com",  phone: "310-555-0101", source: "referral", status: "qualified",      propertyAddress: "1420 Sunset Blvd",   propertyType: "sfr", propertyValue: 900000,  requestedAmount: 650000,  productType: "bridge",       notes: "Experienced flipper, 12 prior deals." },
      { firstName: "Sarah",   lastName: "Nguyen",   email: "s.nguyen@example.com",   phone: "415-555-0202", source: "website",  status: "new",           propertyAddress: "88 Market St",       propertyType: "sfr", propertyValue: 1600000, requestedAmount: 1200000, productType: "construction", notes: "Ground-up SFR, permits approved." },
      { firstName: "David",   lastName: "Patel",    email: "d.patel@example.com",    phone: "212-555-0303", source: "broker",   status: "contacted",     propertyAddress: "540 Park Ave",       propertyType: "sfr", propertyValue: 3800000, requestedAmount: 2500000, productType: "bridge",       notes: "Multifamily value-add, 24-unit." },
      { firstName: "Lisa",    lastName: "Chen",     email: "l.chen@example.com",     phone: "312-555-0404", source: "referral", status: "proposal_sent", propertyAddress: "200 N Michigan Ave", propertyType: "sfr", propertyValue: 1100000, requestedAmount: 875000,  productType: "rehab",        notes: "Gut rehab, 90-day timeline." },
      { firstName: "Robert",  lastName: "Williams", email: "r.williams@example.com", phone: "713-555-0505", source: "direct",   status: "negotiating",   propertyAddress: "3300 Main St",       propertyType: "sfr", propertyValue: 560000,  requestedAmount: 420000,  productType: "bridge",       notes: "Rental portfolio expansion." },
    ];

    // Insert deals
    const dealIdMap: Record<string, number> = {};
    for (const d of vivekDealData) {
      const [res] = await db.insert(deals).values({
        tenantId: VIVEK_TENANT_ID,
        loanNumber: d.loanNumber,
        stage: d.stage as any,
        borrowerFirstName: d.borrowerFirstName,
        borrowerLastName: d.borrowerLastName,
        borrowerEmail: d.borrowerEmail,
        borrowerPhone: d.borrowerPhone,
        propertyAddress: d.propertyAddress,
        propertyCity: d.propertyCity,
        propertyState: d.propertyState,
        propertyZip: d.propertyZip,
        propertyType: d.propertyType as any,
        productType: d.productType as any,
        loanPurpose: d.loanPurpose as any,
        loanAmount: String(d.loanAmount),
        propertyValue: String(d.propertyValue),
        interestRate: String(d.interestRate),
        termMonths: d.termMonths,
        ltv: String(d.ltv),
        originationFee: String(d.originationFee),
        originationFeePercent: String(d.originationFeePercent),
        paymentType: d.paymentType as any,
        prepaymentPenalty: 0,
        fundedDate: d.fundedDate ?? null,
      }).$dynamic();
      dealIdMap[d.loanNumber] = (res as any).insertId;
    }

    // Insert leads
    for (const l of vivekLeadData) {
      await db.insert(leads).values({
        tenantId: VIVEK_TENANT_ID,
        firstName: l.firstName,
        lastName: l.lastName,
        email: l.email,
        phone: l.phone,
        source: l.source as any,
        status: l.status as any,
        propertyAddress: l.propertyAddress,
        propertyType: l.propertyType as any,
        propertyValue: String(l.propertyValue),
        requestedAmount: String(l.requestedAmount),
        productType: l.productType as any,
        notes: l.notes,
      });
    }

    // Insert extra loan (Angela Martinez bridge loan)
    const angelaDealId = dealIdMap["APP-DEMO-006"] ?? null;
    await db.insert(loans).values({
      tenantId: VIVEK_TENANT_ID,
      dealId: angelaDealId,
      loanNumber: "LN-DEMO-002",
      borrowerFirstName: "Angela",
      borrowerLastName: "Martinez",
      borrowerEmail: "a.martinez@example.com",
      productType: "bridge_loan" as any,
      paymentType: "interest_only" as any,
      originalPrincipal: "3200000",
      currentPrincipal: "3120000",
      interestRate: "8.75",
      termMonths: 24,
      paymentFrequency: "monthly" as any,
      fundedDate: daysAgo(118),
      firstPaymentDate: daysAgo(88),
      maturityDate: daysFromNow(606),
      nextPaymentDate: daysFromNow(2),
      nextPaymentAmount: "23333.33",
      status: "active" as any,
      daysDelinquent: 0,
      totalInterestPaid: "56000",
      totalPrincipalPaid: "80000",
      totalFeesPaid: "64000",
    });

    // ── 3. Re-seed payment transactions for vivek tenant active loans ───────────
    const activeLoanRows = await db
      .select({ id: loans.id, interestRate: loans.interestRate, currentPrincipal: loans.currentPrincipal })
      .from(loans)
      .where(and(eq(loans.tenantId, VIVEK_TENANT_ID), eq(loans.status, "active" as any)));

    for (const loan of activeLoanRows) {
      const principal = parseFloat(String(loan.currentPrincipal));
      const rate = parseFloat(String(loan.interestRate));
      const monthlyInterest = Math.round((principal * rate / 100 / 12) * 100) / 100;
      const months = [
        { label: "Jan", daysAgoVal: 87 },
        { label: "Feb", daysAgoVal: 57 },
        { label: "Mar", daysAgoVal: 27 },
      ];
      for (const m of months) {
        const paidAt = daysAgo(m.daysAgoVal);
        await db.insert(paymentTransactions).values({
          tenantId: VIVEK_TENANT_ID,
          loanId: loan.id,
          amount: String(monthlyInterest),
          transactionType: "interest" as any,
          status: "completed" as any,
          paymentMethod: "wire" as any,
          notes: `Monthly interest — ${m.label} 2026`,
          paymentDate: paidAt,
          effectiveDate: paidAt,
        });
      }
    }

    // ── 4. Re-seed fund + investor subscriptions ───────────────────────────────
    await db.update(funds).set({
      committedCapital: "3500000",
      calledCapital: "2100000",
      totalNav: "3612500",
      status: "active" as any,
    }).where(eq(funds.id, 60001));

    // Primary investor: Robert Chen ($2M)
    await db.insert(investorSubscriptions).values({
      id: 90001,
      investorId: 120001,
      fundId: 60001,
      committedAmount: "2000000",
      fundedAmount: "1200000",
      status: "active" as any,
      subscriptionDate: daysAgo(180),
      ownershipPct: "57.14",
    });

    // Second investor: Blackstone RE Fund ($1.5M)
    const existingInvestor2 = await db
      .select({ id: investors.id })
      .from(investors)
      .where(and(eq(investors.tenantId, VIVEK_TENANT_ID), eq(investors.email, "blackstone.re@example.com")))
      .limit(1);
    let investor2Id: number;
    if (existingInvestor2.length > 0) {
      investor2Id = existingInvestor2[0].id;
    } else {
      const [inv2Res] = await db.insert(investors).values({
        tenantId: VIVEK_TENANT_ID,
        name: "Blackstone RE Fund",
        email: "blackstone.re@example.com",
        phone: "212-583-5000",
        investorType: "corporate" as any,
        status: "active" as any,
        accreditedStatus: "accredited" as any,
        address: "345 Park Ave, New York NY 10154",
        notes: "Institutional LP — Blackstone Real Estate Income Fund",
      }).$dynamic();
      investor2Id = (inv2Res as any).insertId;
    }

    await db.insert(investorSubscriptions).values({
      id: 90002,
      investorId: investor2Id,
      fundId: 60001,
      committedAmount: "1500000",
      fundedAmount: "900000",
      status: "active" as any,
      subscriptionDate: daysAgo(150),
      ownershipPct: "42.86",
    });

    // ── 5. Update maturity dates on the 3 original active loans ───────────────
    await db.update(loans).set({ maturityDate: daysFromNow(183) }).where(eq(loans.id, 120001));
    await db.update(loans).set({ maturityDate: daysFromNow(274) }).where(eq(loans.id, 150007));
    await db.update(loans).set({ maturityDate: daysFromNow(365) }).where(eq(loans.id, 150008));

    // ── 6. Seed pending capital call (~$400K, due in 14 days) ─────────────────
    // Delete any existing capital calls for this fund first
    await db.delete(capitalCalls).where(eq(capitalCalls.fundId, 60001));
    await db.insert(capitalCalls).values({
      tenantId: VIVEK_TENANT_ID,
      fundId: 60001,
      callNumber: 1,
      totalAmount: "400000",
      amountCalled: "400000",
      amountPaid: "0",
      dueDate: daysFromNow(14),
      callDate: new Date(),
      status: "issued" as any,
      description: "Q2 2026 Capital Call — Acquisition Pipeline Funding",
      notes: "Capital call to fund two new bridge loan originations in the Q2 pipeline. Investors to wire by due date.",
    });

    // ── 7. Enable demo mode and set maturityAlertDays = 90 ────────────────────
    await db
      .update(appSettings)
      .set({ demoMode: true })
      .where(sql`1=1`);
    await db
      .insert(tenantSettings)
      .values({ tenantId: VIVEK_TENANT_ID, maturityAlertDays: 90, createdAt: new Date(), updatedAt: new Date() })
      .onDuplicateKeyUpdate({ set: { maturityAlertDays: 90, updatedAt: new Date() } });

    // ── 8. Seed capital call responses (Robert Chen + Blackstone) ─────────────
    await db.delete(capitalCallResponses).where(sql`capitalCallId = 90001`);
    const [newCC] = await db.select({ id: capitalCalls.id }).from(capitalCalls).where(eq(capitalCalls.fundId, 60001)).limit(1);
    if (newCC) {
      await db.insert(capitalCallResponses).values([
        {
          // Robert Chen — paid (wire received)
          capitalCallId: newCC.id,
          investorId: 120001,
          subscriptionId: 90001,
          amountDue: "228560",
          amountPaid: "228560",
          paidDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // due date + 7 days
          status: "paid" as any,
          paymentReference: "WIRE-RCH-2026-0405",
          notes: "Wire transfer received — First National Bank ref #FNB-2026-0405-RC",
        },
        {
          // Blackstone RE Fund — pending
          capitalCallId: newCC.id,
          investorId: 150001,
          subscriptionId: 90002,
          amountDue: "171440",
          amountPaid: "0",
          status: "pending" as any,
          notes: "Q2 2026 capital call obligation — wire to fund account by due date.",
        },
      ]);
    }

    // ── 9. Seed defaulted loan (Marcus Thompson — 47 days delinquent) ─────────
    await db.delete(loanSchedule).where(eq(loanSchedule.loanId, 150009));
    await db.delete(loans).where(eq(loans.id, 150009));
    await db.delete(deals).where(eq(deals.id, 240032));
    const _now = new Date();
    const _fundedDate = new Date(_now.getTime() - 8 * 30 * 24 * 60 * 60 * 1000);
    const _maturityDate = new Date(_now.getTime() - 2 * 30 * 24 * 60 * 60 * 1000);
    const _missedDue = new Date(_now.getTime() - 47 * 24 * 60 * 60 * 1000);
    const _lateDue = new Date(_now.getTime() - 17 * 24 * 60 * 60 * 1000);
    await db.insert(deals).values({
      id: 240032,
      tenantId: VIVEK_TENANT_ID,
      loanNumber: "LN-DEF-150001-240032",
      borrowerFirstName: "Marcus",
      borrowerLastName: "Thompson",
      borrowerEmail: "marcus.thompson@example.com",
      propertyAddress: "4521 Wilshire Blvd",
      propertyCity: "Los Angeles",
      propertyState: "CA",
      propertyZip: "90010",
      propertyType: "multifamily" as any,
      propertyValue: "1800000",
      productType: "bridge" as any,
      loanPurpose: "acquisition" as any,
      loanAmount: "1200000",
      interestRate: "11.50",
      termMonths: 12,
      ltv: "66.67",
      paymentType: "interest_only" as any,
      stage: "funded" as any,
      fundedDate: _fundedDate,
      createdAt: _fundedDate,
      updatedAt: _now,
    });
    await db.insert(loans).values({
      id: 150009,
      dealId: 240032,
      tenantId: VIVEK_TENANT_ID,
      loanNumber: "LN-DEF-150001-240032",
      borrowerFirstName: "Marcus",
      borrowerLastName: "Thompson",
      borrowerEmail: "marcus.thompson@example.com",
      borrowerPhone: "310-555-0192",
      productType: "bridge" as any,
      paymentType: "interest_only" as any,
      originalPrincipal: "1200000",
      currentPrincipal: "1200000",
      interestRate: "11.50",
      termMonths: 12,
      amortizationMonths: 0,
      paymentFrequency: "monthly" as any,
      currency: "USD",
      jurisdiction: "CA",
      fundedDate: _fundedDate,
      firstPaymentDate: new Date(_fundedDate.getTime() + 30 * 24 * 60 * 60 * 1000),
      maturityDate: _maturityDate,
      lastPaymentDate: new Date(_now.getTime() - 3 * 30 * 24 * 60 * 60 * 1000),
      accruedInterest: "17250",
      totalInterestPaid: "57500",
      totalPrincipalPaid: "0",
      totalFeesPaid: "0",
      reserveBalance: "0",
      status: "delinquent" as any,
      daysDelinquent: 47,
      nextPaymentDate: _missedDue,
      nextPaymentAmount: "11500",
      createdAt: _fundedDate,
      updatedAt: _now,
    });
    await db.insert(loanSchedule).values([
      {
        loanId: 150009,
        tenantId: VIVEK_TENANT_ID,
        periodNumber: 6,
        dueDate: _missedDue,
        openingBalance: "1200000",
        principalDue: "0",
        interestDue: "11500",
        totalDue: "11500",
        closingBalance: "1200000",
        status: "missed" as any,
        paidAmount: "0",
        createdAt: _fundedDate,
        updatedAt: _now,
      },
      {
        loanId: 150009,
        tenantId: VIVEK_TENANT_ID,
        periodNumber: 7,
        dueDate: _lateDue,
        openingBalance: "1200000",
        principalDue: "0",
        interestDue: "11500",
        totalDue: "11500",
        closingBalance: "1200000",
        status: "late" as any,
        paidAmount: "0",
        createdAt: _fundedDate,
        updatedAt: _now,
      },
    ]);

    // ── 10. Seed second delinquent loan (Jennifer Walsh — 62 days delinquent) ──
    await db.delete(delinquencyNotices).where(eq(delinquencyNotices.loanId, 150010));
    await db.delete(loanSchedule).where(eq(loanSchedule.loanId, 150010));
    await db.delete(loans).where(eq(loans.id, 150010));
    const _jw_now = new Date();
    const _jw_funded = new Date(_jw_now.getTime() - 8 * 30 * 24 * 60 * 60 * 1000);
    const _jw_maturity = new Date(_jw_now.getTime() + 4 * 30 * 24 * 60 * 60 * 1000);
    const _jw_missed = new Date(_jw_now.getTime() - 62 * 24 * 60 * 60 * 1000);
    const _jw_late = new Date(_jw_now.getTime() - 32 * 24 * 60 * 60 * 1000);
    await db.insert(loans).values({
      id: 150010,
      dealId: 240029,
      tenantId: VIVEK_TENANT_ID,
      loanNumber: "LN-DLQ-150001-240029",
      borrowerFirstName: "Jennifer",
      borrowerLastName: "Walsh",
      borrowerEmail: "jennifer.walsh@walshproperties.com",
      borrowerPhone: "(312) 555-0198",
      productType: "commercial_bridge" as any,
      paymentType: "interest_only" as any,
      originalPrincipal: "875000",
      currentPrincipal: "875000",
      interestRate: "11.50",
      termMonths: 12,
      amortizationMonths: 0,
      paymentFrequency: "monthly" as any,
      currency: "USD",
      jurisdiction: "Illinois",
      fundedDate: _jw_funded,
      firstPaymentDate: new Date(_jw_funded.getTime() + 30 * 24 * 60 * 60 * 1000),
      maturityDate: _jw_maturity,
      accruedInterest: "16718.75",
      totalInterestPaid: "33437.50",
      totalPrincipalPaid: "0",
      totalFeesPaid: "4375",
      reserveBalance: "43750",
      status: "delinquent" as any,
      daysDelinquent: 62,
      lastPaymentAmount: "8359.38",
      nextPaymentDate: new Date(_jw_now.getTime() + 1 * 24 * 60 * 60 * 1000),
      nextPaymentAmount: "8359.38",
      createdAt: _jw_funded,
      updatedAt: _jw_now,
    });
    await db.insert(loanSchedule).values([
      {
        loanId: 150010,
        tenantId: VIVEK_TENANT_ID,
        periodNumber: 7,
        dueDate: _jw_missed,
        openingBalance: "875000",
        principalDue: "0",
        interestDue: "8359.38",
        totalDue: "8359.38",
        closingBalance: "875000",
        status: "missed" as any,
        paidAmount: "0",
        createdAt: _jw_funded,
        updatedAt: _jw_now,
      },
      {
        loanId: 150010,
        tenantId: VIVEK_TENANT_ID,
        periodNumber: 8,
        dueDate: _jw_late,
        openingBalance: "875000",
        principalDue: "0",
        interestDue: "8359.38",
        totalDue: "8359.38",
        closingBalance: "875000",
        status: "late" as any,
        paidAmount: "0",
        createdAt: _jw_funded,
        updatedAt: _jw_now,
      },
    ]);
    await db.insert(delinquencyNotices).values({
      tenantId: VIVEK_TENANT_ID,
      loanId: 150010,
      loanNumber: "LN-DLQ-150001-240029",
      borrowerName: "Jennifer Walsh",
      borrowerEmail: "jennifer.walsh@walshproperties.com",
      outstanding: "16718.75",
      daysPastDue: 32,
      sentBy: "Jane Smith",
      notes: "Initial delinquency notice sent. Borrower has not responded to calls. Escalating to collections.",
      sentAt: new Date(_jw_now.getTime() - 30 * 24 * 60 * 60 * 1000),
    });

    // ── 11. Dismiss onboarding checklist for all users on the demo tenant ─────
    // Prevents confetti from firing on every Dashboard load after a reset
    // (allDone=true once deals + active loans are seeded).
    await db
      .update(users)
      .set({ onboardingDismissedAt: new Date() })
      .where(and(eq(users.tenantId, VIVEK_TENANT_ID), isNull(users.onboardingDismissedAt)));

    // ── 12. Re-seed tenant 270001 (LendAutomate Demo tenant) ──────────────────
    // Clear existing demo records for tenant 270001
    const demo2Loans = await db.select({ id: loans.id }).from(loans).where(eq(loans.tenantId, DEMO2_TENANT_ID));
    const demo2LoanIds = demo2Loans.map((l) => l.id);
    if (demo2LoanIds.length > 0) {
      await db.delete(loanSchedule).where(inArray(loanSchedule.loanId, demo2LoanIds));
      await db.delete(delinquencyNotices).where(inArray(delinquencyNotices.loanId, demo2LoanIds));
      await db.delete(paymentTransactions).where(inArray(paymentTransactions.loanId, demo2LoanIds));
    }
    await db.delete(loans).where(eq(loans.tenantId, DEMO2_TENANT_ID));
    await db.delete(deals).where(eq(deals.tenantId, DEMO2_TENANT_ID));
    await db.delete(leads).where(eq(leads.tenantId, DEMO2_TENANT_ID));

    // Clear fund data for tenant 270001
    const demo2Funds = await db.select({ id: funds.id }).from(funds).where(eq(funds.tenantId, DEMO2_TENANT_ID));
    const demo2FundIds = demo2Funds.map((f) => f.id);
    if (demo2FundIds.length > 0) {
      const demo2CCs = await db.select({ id: capitalCalls.id }).from(capitalCalls).where(inArray(capitalCalls.fundId, demo2FundIds));
      const demo2CCIds = demo2CCs.map((c) => c.id);
      if (demo2CCIds.length > 0) {
        await db.delete(capitalCallResponses).where(inArray(capitalCallResponses.capitalCallId, demo2CCIds));
      }
      await db.delete(capitalCalls).where(inArray(capitalCalls.fundId, demo2FundIds));
      await db.delete(investorSubscriptions).where(inArray(investorSubscriptions.fundId, demo2FundIds));
      await db.delete(funds).where(eq(funds.tenantId, DEMO2_TENANT_ID));
    }
    await db.delete(investors).where(eq(investors.tenantId, DEMO2_TENANT_ID));

    // Re-seed deals for tenant 270001
    const demo2DealData = [
      { loanNumber: "APP-270001-001", stage: "funded",         borrowerFirstName: "Michael",  borrowerLastName: "Torres",    borrowerEmail: "m.torres@example.com",    borrowerPhone: "310-555-0101", propertyAddress: "1420 Sunset Blvd",      propertyCity: "Los Angeles",   propertyState: "CA", propertyZip: "90028", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 850000,   propertyValue: 1200000, interestRate: 9.5,  termMonths: 12, ltv: 70.8, originationFee: 17000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(90) },
      { loanNumber: "APP-270001-002", stage: "funded",         borrowerFirstName: "Patricia", borrowerLastName: "Kim",       borrowerEmail: "p.kim@example.com",      borrowerPhone: "415-555-0202", propertyAddress: "500 California St",     propertyCity: "San Francisco", propertyState: "CA", propertyZip: "94104", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 2100000, propertyValue: 3000000, interestRate: 8.75, termMonths: 24, ltv: 70.0, originationFee: 42000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(120) },
      { loanNumber: "APP-270001-003", stage: "funded",         borrowerFirstName: "Carlos",   borrowerLastName: "Rivera",    borrowerEmail: "c.rivera@example.com",   borrowerPhone: "305-555-0303", propertyAddress: "200 Brickell Ave",      propertyCity: "Miami",         propertyState: "FL", propertyZip: "33131", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 3500000, propertyValue: 5000000, interestRate: 9.25, termMonths: 18, ltv: 70.0, originationFee: 70000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(60) },
      { loanNumber: "APP-270001-004", stage: "funded",         borrowerFirstName: "Amanda",   borrowerLastName: "Foster",    borrowerEmail: "a.foster@example.com",   borrowerPhone: "512-555-0404", propertyAddress: "600 Congress Ave",      propertyCity: "Austin",        propertyState: "TX", propertyZip: "78701", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",      loanAmount: 420000,  propertyValue: 580000,  interestRate: 10.5, termMonths: 9,  ltv: 72.4, originationFee: 8400,  originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(45) },
      { loanNumber: "APP-270001-005", stage: "funded",         borrowerFirstName: "Daniel",   borrowerLastName: "Okonkwo",   borrowerEmail: "d.okonkwo@example.com",  borrowerPhone: "312-555-0505", propertyAddress: "875 N Michigan Ave",    propertyCity: "Chicago",       propertyState: "IL", propertyZip: "60611", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 1750000, propertyValue: 2500000, interestRate: 9.0,  termMonths: 18, ltv: 70.0, originationFee: 35000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: daysAgo(75) },
      { loanNumber: "APP-270001-006", stage: "underwriting",   borrowerFirstName: "Rachel",   borrowerLastName: "Goldstein", borrowerEmail: "r.goldstein@example.com", borrowerPhone: "617-555-0606", propertyAddress: "200 State St",          propertyCity: "Boston",        propertyState: "MA", propertyZip: "02109", propertyType: "sfr",        productType: "construction", loanPurpose: "construction",  loanAmount: 980000,  propertyValue: 1400000, interestRate: 10.25, termMonths: 18, ltv: 70.0, originationFee: 19600, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
      { loanNumber: "APP-270001-007", stage: "approved",       borrowerFirstName: "Thomas",   borrowerLastName: "Nakamura",  borrowerEmail: "t.nakamura@example.com", borrowerPhone: "206-555-0707", propertyAddress: "1400 5th Ave",          propertyCity: "Seattle",       propertyState: "WA", propertyZip: "98101", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 4200000, propertyValue: 6000000, interestRate: 8.5,  termMonths: 24, ltv: 70.0, originationFee: 84000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: null },
    ];
    const demo2DealIdMap: Record<string, number> = {};
    for (const d of demo2DealData) {
      const [res] = await db.insert(deals).values({
        tenantId: DEMO2_TENANT_ID,
        loanNumber: d.loanNumber,
        stage: d.stage as any,
        borrowerFirstName: d.borrowerFirstName,
        borrowerLastName: d.borrowerLastName,
        borrowerEmail: d.borrowerEmail,
        borrowerPhone: d.borrowerPhone,
        propertyAddress: d.propertyAddress,
        propertyCity: d.propertyCity,
        propertyState: d.propertyState,
        propertyZip: d.propertyZip,
        propertyType: d.propertyType as any,
        productType: d.productType as any,
        loanPurpose: d.loanPurpose as any,
        loanAmount: String(d.loanAmount),
        propertyValue: String(d.propertyValue),
        interestRate: String(d.interestRate),
        termMonths: d.termMonths,
        ltv: String(d.ltv),
        originationFee: String(d.originationFee),
        originationFeePercent: String(d.originationFeePercent),
        paymentType: d.paymentType as any,
        prepaymentPenalty: 0,
        fundedDate: d.fundedDate ?? null,
      }).$dynamic();
      demo2DealIdMap[d.loanNumber] = (res as any).insertId;
    }

    // Re-seed leads for tenant 270001
    const demo2LeadData = [
      { firstName: "Sophia",   lastName: "Patel",    email: "sophia.patel@example.com",    phone: "310-555-1001", source: "referral", status: "qualified",      propertyAddress: "2100 Wilshire Blvd",    propertyType: "sfr",        propertyValue: 1500000, requestedAmount: 1050000, productType: "bridge",       notes: "Experienced investor, 8 prior deals." },
      { firstName: "Marcus",   lastName: "Johnson",  email: "marcus.johnson@example.com",  phone: "415-555-1002", source: "website",  status: "new",           propertyAddress: "350 Market St",         propertyType: "commercial", propertyValue: 4200000, requestedAmount: 2940000, productType: "bridge",       notes: "Mixed-use retail/office, downtown SF." },
      { firstName: "Elena",    lastName: "Vasquez",  email: "elena.vasquez@example.com",   phone: "305-555-1003", source: "broker",   status: "contacted",     propertyAddress: "1800 Biscayne Blvd",    propertyType: "multifamily", propertyValue: 2800000, requestedAmount: 1960000, productType: "construction", notes: "32-unit ground-up, permits in review." },
      { firstName: "James",    lastName: "Whitfield",email: "j.whitfield@example.com",     phone: "512-555-1004", source: "direct",   status: "proposal_sent", propertyAddress: "4500 South Congress",   propertyType: "sfr",        propertyValue: 680000,  requestedAmount: 476000,  productType: "fix_and_flip", notes: "Gut rehab, 6-month timeline." },
      { firstName: "Natalie",  lastName: "Chen",     email: "natalie.chen@example.com",    phone: "312-555-1005", source: "referral", status: "negotiating",   propertyAddress: "1200 W Lake Shore Dr",  propertyType: "multifamily", propertyValue: 3100000, requestedAmount: 2170000, productType: "bridge",       notes: "Value-add 24-unit, stabilized at 95%." },
    ];
    for (const l of demo2LeadData) {
      await db.insert(leads).values({
        tenantId: DEMO2_TENANT_ID,
        firstName: l.firstName,
        lastName: l.lastName,
        email: l.email,
        phone: l.phone,
        source: l.source as any,
        status: l.status as any,
        propertyAddress: l.propertyAddress,
        propertyType: l.propertyType as any,
        propertyValue: String(l.propertyValue),
        requestedAmount: String(l.requestedAmount),
        productType: l.productType as any,
        notes: l.notes,
      });
    }

    // Re-seed active loans for tenant 270001
    const demo2LoanData = [
      { dealKey: "APP-270001-001", loanNumber: "LN-270001-001", borrowerFirstName: "Michael",  borrowerLastName: "Torres",    borrowerEmail: "m.torres@example.com",    borrowerPhone: "310-555-0101", productType: "bridge_loan",  paymentType: "interest_only", originalPrincipal: "850000",   currentPrincipal: "850000",   interestRate: "9.5",  termMonths: 12, fundedDaysAgo: 90,  maturityDaysFromNow: 275, nextPaymentDaysFromNow: 5,  nextPaymentAmount: "6729.17",  totalInterestPaid: "20187.50", totalPrincipalPaid: "0",      totalFeesPaid: "17000", status: "active" },
      { dealKey: "APP-270001-002", loanNumber: "LN-270001-002", borrowerFirstName: "Patricia", borrowerLastName: "Kim",       borrowerEmail: "p.kim@example.com",      borrowerPhone: "415-555-0202", productType: "bridge_loan",  paymentType: "interest_only", originalPrincipal: "2100000",  currentPrincipal: "2100000",  interestRate: "8.75", termMonths: 24, fundedDaysAgo: 120, maturityDaysFromNow: 608, nextPaymentDaysFromNow: 10, nextPaymentAmount: "15312.50", totalInterestPaid: "61250.00", totalPrincipalPaid: "0",      totalFeesPaid: "42000", status: "active" },
      { dealKey: "APP-270001-003", loanNumber: "LN-270001-003", borrowerFirstName: "Carlos",   borrowerLastName: "Rivera",    borrowerEmail: "c.rivera@example.com",   borrowerPhone: "305-555-0303", productType: "bridge_loan",  paymentType: "interest_only", originalPrincipal: "3500000",  currentPrincipal: "3500000",  interestRate: "9.25", termMonths: 18, fundedDaysAgo: 60,  maturityDaysFromNow: 480, nextPaymentDaysFromNow: 3,  nextPaymentAmount: "26979.17", totalInterestPaid: "53958.33", totalPrincipalPaid: "0",      totalFeesPaid: "70000", status: "active" },
      { dealKey: "APP-270001-004", loanNumber: "LN-270001-004", borrowerFirstName: "Amanda",   borrowerLastName: "Foster",    borrowerEmail: "a.foster@example.com",   borrowerPhone: "512-555-0404", productType: "fix_and_flip", paymentType: "interest_only", originalPrincipal: "420000",   currentPrincipal: "420000",   interestRate: "10.5", termMonths: 9,  fundedDaysAgo: 45,  maturityDaysFromNow: 228, nextPaymentDaysFromNow: 15, nextPaymentAmount: "3675.00",  totalInterestPaid: "5512.50",  totalPrincipalPaid: "0",      totalFeesPaid: "8400",  status: "active" },
      { dealKey: "APP-270001-005", loanNumber: "LN-270001-005", borrowerFirstName: "Daniel",   borrowerLastName: "Okonkwo",   borrowerEmail: "d.okonkwo@example.com",  borrowerPhone: "312-555-0505", productType: "bridge_loan",  paymentType: "interest_only", originalPrincipal: "1750000",  currentPrincipal: "1750000",  interestRate: "9.0",  termMonths: 18, fundedDaysAgo: 75,  maturityDaysFromNow: 470, nextPaymentDaysFromNow: 8,  nextPaymentAmount: "13125.00", totalInterestPaid: "32812.50", totalPrincipalPaid: "0",      totalFeesPaid: "35000", status: "active" },
    ];
    for (const l of demo2LoanData) {
      await db.insert(loans).values({
        tenantId: DEMO2_TENANT_ID,
        dealId: demo2DealIdMap[l.dealKey] ?? null,
        loanNumber: l.loanNumber,
        borrowerFirstName: l.borrowerFirstName,
        borrowerLastName: l.borrowerLastName,
        borrowerEmail: l.borrowerEmail,
        borrowerPhone: l.borrowerPhone,
        productType: l.productType as any,
        paymentType: l.paymentType as any,
        originalPrincipal: l.originalPrincipal,
        currentPrincipal: l.currentPrincipal,
        interestRate: l.interestRate,
        termMonths: l.termMonths,
        paymentFrequency: "monthly" as any,
        currency: "USD",
        fundedDate: daysAgo(l.fundedDaysAgo),
        firstPaymentDate: daysAgo(l.fundedDaysAgo - 30),
        maturityDate: daysFromNow(l.maturityDaysFromNow),
        nextPaymentDate: daysFromNow(l.nextPaymentDaysFromNow),
        nextPaymentAmount: l.nextPaymentAmount,
        status: l.status as any,
        daysDelinquent: 0,
        totalInterestPaid: l.totalInterestPaid,
        totalPrincipalPaid: l.totalPrincipalPaid,
        totalFeesPaid: l.totalFeesPaid,
      });
    }

    // Re-seed delinquent loans for tenant 270001
    const _d2now = new Date();
    // Delinquent loan 1: Victor Espinoza — 45 days past due
    const _d2v_funded = new Date(_d2now.getTime() - 7 * 30 * 24 * 60 * 60 * 1000);
    const _d2v_missed = new Date(_d2now.getTime() - 45 * 24 * 60 * 60 * 1000);
    const _d2v_late   = new Date(_d2now.getTime() - 15 * 24 * 60 * 60 * 1000);
    const [_d2v_deal] = await db.insert(deals).values({
      tenantId: DEMO2_TENANT_ID,
      loanNumber: "APP-270001-DLQ1",
      stage: "funded" as any,
      borrowerFirstName: "Victor",
      borrowerLastName: "Espinoza",
      borrowerEmail: "v.espinoza@example.com",
      borrowerPhone: "702-555-0601",
      propertyAddress: "3200 Las Vegas Blvd",
      propertyCity: "Las Vegas",
      propertyState: "NV",
      propertyZip: "89109",
      propertyType: "commercial" as any,
      productType: "bridge" as any,
      loanPurpose: "acquisition" as any,
      loanAmount: "1400000",
      propertyValue: "2000000",
      interestRate: "11.0",
      termMonths: 12,
      ltv: "70.0",
      paymentType: "interest_only" as any,
      fundedDate: _d2v_funded,
    }).$dynamic();
    const _d2v_dealId = (_d2v_deal as any).insertId;
    const [_d2v_loan] = await db.insert(loans).values({
      tenantId: DEMO2_TENANT_ID,
      dealId: _d2v_dealId,
      loanNumber: "LN-270001-DLQ1",
      borrowerFirstName: "Victor",
      borrowerLastName: "Espinoza",
      borrowerEmail: "v.espinoza@example.com",
      borrowerPhone: "702-555-0601",
      productType: "bridge" as any,
      paymentType: "interest_only" as any,
      originalPrincipal: "1400000",
      currentPrincipal: "1400000",
      interestRate: "11.0",
      termMonths: 12,
      paymentFrequency: "monthly" as any,
      currency: "USD",
      fundedDate: _d2v_funded,
      firstPaymentDate: new Date(_d2v_funded.getTime() + 30 * 24 * 60 * 60 * 1000),
      maturityDate: daysFromNow(180),
      nextPaymentDate: _d2v_missed,
      nextPaymentAmount: "12833.33",
      status: "delinquent" as any,
      daysDelinquent: 45,
      accruedInterest: "19250",
      totalInterestPaid: "38500",
      totalPrincipalPaid: "0",
      totalFeesPaid: "0",
    }).$dynamic();
    const _d2v_loanId = (_d2v_loan as any).insertId;
    await db.insert(loanSchedule).values([
      { loanId: _d2v_loanId, tenantId: DEMO2_TENANT_ID, periodNumber: 5, dueDate: _d2v_missed, openingBalance: "1400000", principalDue: "0", interestDue: "12833.33", totalDue: "12833.33", closingBalance: "1400000", status: "missed" as any, paidAmount: "0" },
      { loanId: _d2v_loanId, tenantId: DEMO2_TENANT_ID, periodNumber: 6, dueDate: _d2v_late,   openingBalance: "1400000", principalDue: "0", interestDue: "12833.33", totalDue: "12833.33", closingBalance: "1400000", status: "late" as any,   paidAmount: "0" },
    ]);
    await db.insert(delinquencyNotices).values([
      { tenantId: DEMO2_TENANT_ID, loanId: _d2v_loanId, loanNumber: "LN-270001-DLQ1", borrowerName: "Victor Espinoza",  borrowerEmail: "v.espinoza@example.com",  outstanding: "12833.33", daysPastDue: 45, sentBy: "Sarah Mitchell", notes: "Initial delinquency notice. Borrower unresponsive to calls.", sentAt: new Date(_d2now.getTime() - 40 * 24 * 60 * 60 * 1000) },
      { tenantId: DEMO2_TENANT_ID, loanId: _d2v_loanId, loanNumber: "LN-270001-DLQ1", borrowerName: "Victor Espinoza",  borrowerEmail: "v.espinoza@example.com",  outstanding: "25666.66", daysPastDue: 45, sentBy: "Sarah Mitchell", notes: "Second notice. Escalating to collections. Workout plan under discussion.", sentAt: new Date(_d2now.getTime() - 10 * 24 * 60 * 60 * 1000) },
    ]);

    // Delinquent loan 2: Brenda Holloway — 28 days past due
    const _d2b_funded = new Date(_d2now.getTime() - 6 * 30 * 24 * 60 * 60 * 1000);
    const _d2b_missed = new Date(_d2now.getTime() - 28 * 24 * 60 * 60 * 1000);
    const [_d2b_deal] = await db.insert(deals).values({
      tenantId: DEMO2_TENANT_ID,
      loanNumber: "APP-270001-DLQ2",
      stage: "funded" as any,
      borrowerFirstName: "Brenda",
      borrowerLastName: "Holloway",
      borrowerEmail: "b.holloway@example.com",
      borrowerPhone: "404-555-0602",
      propertyAddress: "1500 Peachtree St NE",
      propertyCity: "Atlanta",
      propertyState: "GA",
      propertyZip: "30309",
      propertyType: "sfr" as any,
      productType: "fix_and_flip" as any,
      loanPurpose: "purchase" as any,
      loanAmount: "560000",
      propertyValue: "800000",
      interestRate: "10.75",
      termMonths: 9,
      ltv: "70.0",
      paymentType: "interest_only" as any,
      fundedDate: _d2b_funded,
    }).$dynamic();
    const _d2b_dealId = (_d2b_deal as any).insertId;
    const [_d2b_loan] = await db.insert(loans).values({
      tenantId: DEMO2_TENANT_ID,
      dealId: _d2b_dealId,
      loanNumber: "LN-270001-DLQ2",
      borrowerFirstName: "Brenda",
      borrowerLastName: "Holloway",
      borrowerEmail: "b.holloway@example.com",
      borrowerPhone: "404-555-0602",
      productType: "fix_and_flip" as any,
      paymentType: "interest_only" as any,
      originalPrincipal: "560000",
      currentPrincipal: "560000",
      interestRate: "10.75",
      termMonths: 9,
      paymentFrequency: "monthly" as any,
      currency: "USD",
      fundedDate: _d2b_funded,
      firstPaymentDate: new Date(_d2b_funded.getTime() + 30 * 24 * 60 * 60 * 1000),
      maturityDate: daysFromNow(90),
      nextPaymentDate: _d2b_missed,
      nextPaymentAmount: "5016.67",
      status: "delinquent" as any,
      daysDelinquent: 28,
      accruedInterest: "6688.89",
      totalInterestPaid: "10033.33",
      totalPrincipalPaid: "0",
      totalFeesPaid: "11200",
    }).$dynamic();
    const _d2b_loanId = (_d2b_loan as any).insertId;
    await db.insert(loanSchedule).values([
      { loanId: _d2b_loanId, tenantId: DEMO2_TENANT_ID, periodNumber: 4, dueDate: _d2b_missed, openingBalance: "560000", principalDue: "0", interestDue: "5016.67", totalDue: "5016.67", closingBalance: "560000", status: "missed" as any, paidAmount: "0" },
    ]);
    await db.insert(delinquencyNotices).values([
      { tenantId: DEMO2_TENANT_ID, loanId: _d2b_loanId, loanNumber: "LN-270001-DLQ2", borrowerName: "Brenda Holloway", borrowerEmail: "b.holloway@example.com", outstanding: "5016.67", daysPastDue: 28, sentBy: "Sarah Mitchell", notes: "Initial delinquency notice. Borrower acknowledged via email, expects to pay within 7 days.", sentAt: new Date(_d2now.getTime() - 25 * 24 * 60 * 60 * 1000) },
      { tenantId: DEMO2_TENANT_ID, loanId: _d2b_loanId, loanNumber: "LN-270001-DLQ2", borrowerName: "Brenda Holloway", borrowerEmail: "b.holloway@example.com", outstanding: "5016.67", daysPastDue: 28, sentBy: "Sarah Mitchell", notes: "Follow-up notice. No payment received. Contractor delays cited by borrower.", sentAt: new Date(_d2now.getTime() - 5 * 24 * 60 * 60 * 1000) },
    ]);

    // Re-seed payment transactions for tenant 270001 active loans
    const demo2ActiveLoans = await db
      .select({ id: loans.id, interestRate: loans.interestRate, currentPrincipal: loans.currentPrincipal })
      .from(loans)
      .where(and(eq(loans.tenantId, DEMO2_TENANT_ID), eq(loans.status, "active" as any)));
    for (const loan of demo2ActiveLoans) {
      const principal = parseFloat(String(loan.currentPrincipal));
      const rate = parseFloat(String(loan.interestRate));
      const monthlyInterest = Math.round((principal * rate / 100 / 12) * 100) / 100;
      const months = [
        { label: "Jan", daysAgoVal: 87 },
        { label: "Feb", daysAgoVal: 57 },
        { label: "Mar", daysAgoVal: 27 },
      ];
      for (const m of months) {
        const paidAt = daysAgo(m.daysAgoVal);
        await db.insert(paymentTransactions).values({
          tenantId: DEMO2_TENANT_ID,
          loanId: loan.id,
          amount: String(monthlyInterest),
          transactionType: "interest" as any,
          status: "completed" as any,
          paymentMethod: "wire" as any,
          notes: `Monthly interest — ${m.label} 2026`,
          paymentDate: paidAt,
          effectiveDate: paidAt,
        });
      }
    }

    // Re-seed fund + investors for tenant 270001
    const [_d2fund] = await db.insert(funds).values({
      tenantId: DEMO2_TENANT_ID,
      name: "LendAutomate Bridge Fund I",
      fundType: "debt" as any,
      status: "active" as any,
      targetSize: "10000000",
      committedCapital: "5000000",
      calledCapital: "3200000",
      totalNav: "5175000",
      vintage: 2024,
      managementFeeRate: "1.50",
      carriedInterest: "20.00",
      preferredReturn: "8.00",
      description: "Private bridge lending fund focused on short-term CRE and residential bridge loans in major US metros.",
    }).$dynamic();
    const _d2fundId = (_d2fund as any).insertId;

    // Investor 1: Robert Chen ($2M)
    const [_d2inv1] = await db.insert(investors).values({
      tenantId: DEMO2_TENANT_ID,
      name: "Robert Chen",
      email: "robert.chen@example.com",
      phone: "415-555-9001",
      investorType: "individual" as any,
      status: "active" as any,
      accreditedStatus: "accredited" as any,
      address: "1 Market St, San Francisco CA 94105",
      notes: "HNW individual investor. Prefers quarterly distributions.",
    }).$dynamic();
    const _d2inv1Id = (_d2inv1 as any).insertId;
    await db.insert(investorSubscriptions).values({
      investorId: _d2inv1Id,
      fundId: _d2fundId,
      committedAmount: "2000000",
      fundedAmount: "1280000",
      status: "active" as any,
      subscriptionDate: daysAgo(180),
      ownershipPct: "40.00",
    });

    // Investor 2: Blackstone RE Fund ($2M)
    const [_d2inv2] = await db.insert(investors).values({
      tenantId: DEMO2_TENANT_ID,
      name: "Blackstone RE Fund",
      email: "blackstone.re.fund@example.com",
      phone: "212-583-5000",
      investorType: "corporate" as any,
      status: "active" as any,
      accreditedStatus: "accredited" as any,
      address: "345 Park Ave, New York NY 10154",
      notes: "Institutional LP — Blackstone Real Estate Income Fund.",
    }).$dynamic();
    const _d2inv2Id = (_d2inv2 as any).insertId;
    await db.insert(investorSubscriptions).values({
      investorId: _d2inv2Id,
      fundId: _d2fundId,
      committedAmount: "2000000",
      fundedAmount: "1280000",
      status: "active" as any,
      subscriptionDate: daysAgo(150),
      ownershipPct: "40.00",
    });

    // Investor 3: CalPERS Capital Partners ($1M)
    const [_d2inv3] = await db.insert(investors).values({
      tenantId: DEMO2_TENANT_ID,
      name: "CalPERS Capital Partners",
      email: "calperscp@example.com",
      phone: "916-795-3000",
      investorType: "institutional" as any,
      status: "active" as any,
      accreditedStatus: "qualified_purchaser" as any,
      address: "400 Q St, Sacramento CA 95811",
      notes: "Pension fund LP. Requires quarterly NAV reports and annual K-1.",
    }).$dynamic();
    const _d2inv3Id = (_d2inv3 as any).insertId;
    await db.insert(investorSubscriptions).values({
      investorId: _d2inv3Id,
      fundId: _d2fundId,
      committedAmount: "1000000",
      fundedAmount: "640000",
      status: "active" as any,
      subscriptionDate: daysAgo(90),
      ownershipPct: "20.00",
    });

    // Re-seed capital call for tenant 270001
    const [_d2cc] = await db.insert(capitalCalls).values({
      tenantId: DEMO2_TENANT_ID,
      fundId: _d2fundId,
      callNumber: 1,
      totalAmount: "500000",
      amountCalled: "500000",
      amountPaid: "200000",
      dueDate: daysFromNow(14),
      callDate: new Date(),
      status: "issued" as any,
      description: "Q2 2026 Capital Call — Bridge Loan Pipeline Funding",
      notes: "Capital call to fund three new bridge loan originations. Investors to wire by due date.",
    }).$dynamic();
    const _d2ccId = (_d2cc as any).insertId;
    await db.insert(capitalCallResponses).values([
      { capitalCallId: _d2ccId, investorId: _d2inv1Id, amountDue: "200000", amountPaid: "200000", paidDate: daysAgo(3), status: "paid" as any, paymentReference: "WIRE-RCH-2026-0401", notes: "Wire received — First National Bank ref #FNB-2026-0401" },
      { capitalCallId: _d2ccId, investorId: _d2inv2Id, amountDue: "200000", amountPaid: "0",      status: "pending" as any, notes: "Q2 2026 capital call obligation — wire to fund account by due date." },
      { capitalCallId: _d2ccId, investorId: _d2inv3Id, amountDue: "100000", amountPaid: "0",      status: "pending" as any, notes: "Q2 2026 capital call obligation — wire to fund account by due date." },
    ]);

    // Dismiss onboarding for tenant 270001 users
    await db
      .update(users)
      .set({ onboardingDismissedAt: new Date() })
      .where(and(eq(users.tenantId, DEMO2_TENANT_ID), isNull(users.onboardingDismissedAt)));

    return {
      success: true,
      message: "Demo data re-seeded — all records restored to a clean walkthrough state.",
    };
  }),
});