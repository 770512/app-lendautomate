import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { dealStructuringAuditTrail, deals, users } from "../../drizzle/schema";
import { eq, and, desc, gte, lte } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

export const auditTrailRouter = router({
  /**
   * Log a deal structuring change to the audit trail
   */
  logStructuringChange: protectedProcedure
    .input(
      z.object({
        dealId: z.number(),
        changeType: z.enum([
          "principal_modified",
          "rate_modified",
          "term_modified",
          "structure_applied",
          "recommendation_viewed",
        ]),
        previousValue: z.record(z.string(), z.any()).optional(),
        newValue: z.record(z.string(), z.any()).optional(),
        recommendationType: z.string().optional(),
        approvalOddsImprovement: z.number().optional(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const database = await getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database connection failed",
          });
        }

        // Verify deal exists and belongs to tenant
        const deal = await database.query.deals.findFirst({
          where: and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Log the change
        const result = await database.insert(dealStructuringAuditTrail).values({
          tenantId: ctx.user.tenantId!,
          dealId: input.dealId,
          userId: ctx.user.id,
          changeType: input.changeType,
          previousValue: input.previousValue,
          newValue: input.newValue,
          recommendationType: input.recommendationType,
          approvalOddsImprovement: input.approvalOddsImprovement ? parseFloat(input.approvalOddsImprovement.toString()) : null,
          reason: input.reason,
        });

        return {
          success: true,
          message: "Change logged successfully",
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to log structuring change",
        });
      }
    }),

  /**
   * Get audit trail entries for a deal
   */
  getAuditTrail: protectedProcedure
    .input(
      z.object({
        dealId: z.number(),
        limit: z.number().default(10),
        offset: z.number().default(0),
        changeType: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const database = await getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database connection failed",
          });
        }

        // Verify deal belongs to tenant
        const deal = await database.query.deals.findFirst({
          where: and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Build query conditions
        const conditions = [
          eq(dealStructuringAuditTrail.dealId, input.dealId),
          eq(dealStructuringAuditTrail.tenantId, Number(ctx.user.tenantId!)),
        ];

        if (input.changeType) {
          conditions.push(eq(dealStructuringAuditTrail.changeType, input.changeType));
        }

        // Get total count
        const countResult = await database
          .select({ count: dealStructuringAuditTrail.id })
          .from(dealStructuringAuditTrail)
          .where(and(...conditions));

        const total = countResult.length;

        // Get paginated entries with user info
        const entries = await database
          .select({
            id: dealStructuringAuditTrail.id,
            dealId: dealStructuringAuditTrail.dealId,
            userId: dealStructuringAuditTrail.userId,
            userName: users.name,
            userEmail: users.email,
            changeType: dealStructuringAuditTrail.changeType,
            previousValue: dealStructuringAuditTrail.previousValue,
            newValue: dealStructuringAuditTrail.newValue,
            recommendationType: dealStructuringAuditTrail.recommendationType,
            approvalOddsImprovement: dealStructuringAuditTrail.approvalOddsImprovement,
            reason: dealStructuringAuditTrail.reason,
            createdAt: dealStructuringAuditTrail.createdAt,
          })
          .from(dealStructuringAuditTrail)
          .leftJoin(users, eq(dealStructuringAuditTrail.userId, users.id))
          .where(and(...conditions))
          .orderBy(desc(dealStructuringAuditTrail.createdAt))
          .limit(input.limit)
          .offset(input.offset);

        const pages = Math.ceil(total / input.limit);

        return {
          entries,
          total,
          page: Math.floor(input.offset / input.limit) + 1,
          limit: input.limit,
          pages,
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to retrieve audit trail",
        });
      }
    }),

  /**
   * Get structuring statistics for a deal
   */
  getStructuringStats: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      try {
        const database = await getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database connection failed",
          });
        }

        // Verify deal belongs to tenant
        const deal = await database.query.deals.findFirst({
          where: and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Get all entries for this deal
        const entries = await database
          .select()
          .from(dealStructuringAuditTrail)
          .where(
            and(
              eq(dealStructuringAuditTrail.dealId, input.dealId),
              eq(dealStructuringAuditTrail.tenantId, Number(ctx.user.tenantId!))
            )
          )
          .orderBy(desc(dealStructuringAuditTrail.createdAt));

        // Calculate statistics
        const totalChanges = entries.length;
        const changesByType: Record<string, number> = {};
        let totalApprovalOddsImprovement = 0;
        const recommendationTypes = new Set<string>();
        let firstModified: Date | null = null;
        let lastModified: Date | null = null;

        entries.forEach((entry) => {
          // Count by type
          changesByType[entry.changeType] = (changesByType[entry.changeType] || 0) + 1;

          // Sum approval odds improvement
          if (entry.approvalOddsImprovement) {
            totalApprovalOddsImprovement += entry.approvalOddsImprovement;
          }

          // Collect recommendation types
          if (entry.recommendationType) {
            recommendationTypes.add(entry.recommendationType);
          }

          // Track dates
          if (entry.createdAt) {
            if (!firstModified || entry.createdAt < firstModified) {
              firstModified = entry.createdAt;
            }
            if (!lastModified || entry.createdAt > lastModified) {
              lastModified = entry.createdAt;
            }
          }
        });

        const averageApprovalOddsImprovement = totalChanges > 0 ? totalApprovalOddsImprovement / totalChanges : 0;

        return {
          totalChanges,
          changesByType,
          totalApprovalOddsImprovement,
          averageApprovalOddsImprovement,
          recommendationTypes: Array.from(recommendationTypes),
          firstModified,
          lastModified,
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to retrieve structuring statistics",
        });
      }
    }),

  /**
   * Get audit summary for a deal
   */
  getAuditSummary: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      try {
        const database = await getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database connection failed",
          });
        }

        // Verify deal belongs to tenant
        const deal = await database.query.deals.findFirst({
          where: and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Get latest 5 entries
        const latestEntries = await database
          .select()
          .from(dealStructuringAuditTrail)
          .where(
            and(
              eq(dealStructuringAuditTrail.dealId, input.dealId),
              eq(dealStructuringAuditTrail.tenantId, Number(ctx.user.tenantId!))
            )
          )
          .orderBy(desc(dealStructuringAuditTrail.createdAt))
          .limit(5);

        return {
          recentChanges: latestEntries,
          lastModified: latestEntries[0]?.createdAt || null,
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to retrieve audit summary",
        });
      }
    }),
});
