import { router, publicProcedure, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import {
  getTenantQuota,
  getTodayUsage,
  getCurrentMonthUsage,
  checkQuotaExceeded,
  checkQuotaWarning,
  getPricingPlans,
  upgradeTenantPlan,
  getUsageAnalytics,
  getTopEndpoints,
  generateUpgradeRecommendation,
} from "../rateLimiting";
import { db, requireDb } from "../db";
import { upgradeRecommendations } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

export const rateLimitingRouter = router({
  /**
   * Get current quota for tenant
   */
  getQuota: protectedProcedure.query(async ({ ctx }) => {
    return await getTenantQuota(ctx.user.tenantId!);
  }),

  /**
   * Get today's usage
   */
  getTodayUsage: protectedProcedure.query(async ({ ctx }) => {
    return await getTodayUsage(ctx.user.tenantId!);
  }),

  /**
   * Get current month's usage
   */
  getCurrentMonthUsage: protectedProcedure.query(async ({ ctx }) => {
    return await getCurrentMonthUsage(ctx.user.tenantId!);
  }),

  /**
   * Get usage analytics for dashboard
   */
  getUsageAnalytics: protectedProcedure
    .input(z.object({ days: z.number().default(7) }))
    .query(async ({ ctx, input }) => {
      return await getUsageAnalytics(ctx.user.tenantId!, input.days);
    }),

  /**
   * Get top endpoints by usage
   */
  getTopEndpoints: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ ctx, input }) => {
      return await getTopEndpoints(ctx.user.tenantId!, input.limit);
    }),

  /**
   * Check quota status
   */
  checkQuotaStatus: protectedProcedure.query(async ({ ctx }) => {
    const quota = await getTenantQuota(ctx.user.tenantId!);
    const todayUsage = await getTodayUsage(ctx.user.tenantId!);
    const monthlyUsage = await getCurrentMonthUsage(ctx.user.tenantId!);

    const dailyPercentage = Math.round(
      (todayUsage.requestsUsed / quota.requestsPerDay) * 100
    );
    const monthlyPercentage = Math.round(
      (monthlyUsage.totalRequests / quota.requestsPerMonth) * 100
    );

    return {
      quota,
      todayUsage,
      monthlyUsage,
      dailyPercentage,
      monthlyPercentage,
      isWarning: dailyPercentage > 80 || monthlyPercentage > 80,
      isExceeded: dailyPercentage >= 100 || monthlyPercentage >= 100,
    };
  }),

  /**
   * Get available pricing plans
   */
  getPricingPlans: publicProcedure.query(async () => {
    return await getPricingPlans();
  }),

  /**
   * Upgrade tenant plan
   */
  upgradePlan: protectedProcedure
    .input(z.object({ planType: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Only admin can upgrade
      if (ctx.user.role !== "admin") {
        throw new Error("Only admins can upgrade plans");
      }

      const success = await upgradeTenantPlan(ctx.user.tenantId!, input.planType);

      if (success) {
        // Notify owner
        await (ctx as any).notifyOwner({
          title: "Plan Upgraded",
          content: `Your plan has been upgraded to ${input.planType}`,
        });
      }

      return { success };
    }),

  /**
   * Get upgrade recommendations
   */
  getUpgradeRecommendations: protectedProcedure.query(async ({ ctx }) => {
    return await db
      .select()
      .from(upgradeRecommendations)
      .where(
        eq(upgradeRecommendations.tenantId, Number(ctx.user.tenantId!))
      )
      .orderBy(upgradeRecommendations.createdAt);
  }),

  /**
   * Dismiss upgrade recommendation
   */
  dismissRecommendation: protectedProcedure
    .input(z.object({ recommendationId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(upgradeRecommendations)
        .set({
          dismissedAt: new Date(),
          dismissedBy: ctx.user.id,
        })
        .where(eq(upgradeRecommendations.id, input.recommendationId));

      return { success: true };
    }),

  /**
   * Generate upgrade recommendation
   */
  generateRecommendation: protectedProcedure.mutation(async ({ ctx }) => {
    if (ctx.user.role !== "admin") {
      throw new Error("Only admins can generate recommendations");
    }

    await generateUpgradeRecommendation(ctx.user.tenantId!);
    return { success: true };
  }),

  /**
   * Get quota exceeded status
   */
  checkQuotaExceeded: protectedProcedure.query(async ({ ctx }) => {
    return await checkQuotaExceeded(ctx.user.tenantId!, ctx.user.id);
  }),

  /**
   * Check quota warning
   */
  checkQuotaWarning: protectedProcedure
    .input(z.object({ threshold: z.number().default(80) }))
    .query(async ({ ctx, input }) => {
      return await checkQuotaWarning(
        ctx.user.tenantId!,
        ctx.user.id,
        input.threshold
      );
    }),
});
