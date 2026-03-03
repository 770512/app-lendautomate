import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { underwritingRules } from '../../drizzle/schema';
import { TRPCError } from '@trpc/server';

/**
 * Underwriting Rules Router
 * 
 * Features:
 * - Create, read, update, delete underwriting rules
 * - Configure approval thresholds
 * - Manage risk score ranges
 * - Set credit score minimums
 * - Configure loan amount limits
 * - Rule versioning and history
 */

export interface UnderwritingRule {
  id: string;
  name: string;
  description: string;
  ruleType: 'auto_approve' | 'auto_reject' | 'manual_review';
  conditions: {
    minRiskScore?: number;
    maxRiskScore?: number;
    minCreditScore?: number;
    maxLoanAmount?: number;
    minLoanAmount?: number;
    minLoanTerm?: number;
    maxLoanTerm?: number;
    employmentStatus?: string[];
    loanPurpose?: string[];
  };
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const underwritingRulesRouter = router({
  /**
   * Get all underwriting rules
   */
  getAllRules: protectedProcedure.query(async () => {
    try {
      const rules = await db.query.underwritingRules.findMany({
        orderBy: (rules, { asc }) => [asc(rules.priority)],
      });

      return {
        success: true,
        rules: rules.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          ruleType: r.ruleType,
          conditions: JSON.parse(r.conditions || '{}'),
          priority: r.priority,
          isActive: r.isActive,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })),
      };
    } catch (error) {
      console.error('[Underwriting Rules] Error getting rules:', error);
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to get rules',
      });
    }
  }),

  /**
   * Get a specific rule
   */
  getRule: protectedProcedure
    .input(z.object({ ruleId: z.string() }))
    .query(async ({ input }) => {
      try {
        const rule = await db.query.underwritingRules.findFirst({
          where: (rules, { eq }) => eq(rules.id, input.ruleId),
        });

        if (!rule) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Rule not found',
          });
        }

        return {
          success: true,
          rule: {
            id: rule.id,
            name: rule.name,
            description: rule.description,
            ruleType: rule.ruleType,
            conditions: JSON.parse(rule.conditions || '{}'),
            priority: rule.priority,
            isActive: rule.isActive,
            createdAt: rule.createdAt,
            updatedAt: rule.updatedAt,
          },
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error getting rule:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get rule',
        });
      }
    }),

  /**
   * Create a new underwriting rule (admin only)
   */
  createRule: adminProcedure
    .input(
      z.object({
        name: z.string().min(1, 'Rule name required'),
        description: z.string().optional(),
        ruleType: z.enum(['auto_approve', 'auto_reject', 'manual_review']),
        conditions: z.object({
          minRiskScore: z.number().optional(),
          maxRiskScore: z.number().optional(),
          minCreditScore: z.number().optional(),
          maxLoanAmount: z.number().optional(),
          minLoanAmount: z.number().optional(),
          minLoanTerm: z.number().optional(),
          maxLoanTerm: z.number().optional(),
          employmentStatus: z.array(z.string()).optional(),
          loanPurpose: z.array(z.string()).optional(),
        }),
        priority: z.number().int().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Validate conditions
        if (input.conditions.minRiskScore !== undefined && input.conditions.maxRiskScore !== undefined) {
          if (input.conditions.minRiskScore > input.conditions.maxRiskScore) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'Min risk score cannot be greater than max risk score',
            });
          }
        }

        const ruleId = `rule_${Date.now()}`;

        await db.insert(underwritingRules).values({
          id: ruleId,
          name: input.name,
          description: input.description || '',
          ruleType: input.ruleType,
          conditions: JSON.stringify(input.conditions),
          priority: input.priority,
          isActive: true,
          createdBy: ctx.user?.id,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        console.log(`[Underwriting Rules] Rule created: ${ruleId}`);

        return {
          success: true,
          ruleId,
          message: 'Rule created successfully',
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error creating rule:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create rule',
        });
      }
    }),

  /**
   * Update an underwriting rule (admin only)
   */
  updateRule: adminProcedure
    .input(
      z.object({
        ruleId: z.string(),
        name: z.string().optional(),
        description: z.string().optional(),
        ruleType: z.enum(['auto_approve', 'auto_reject', 'manual_review']).optional(),
        conditions: z
          .object({
            minRiskScore: z.number().optional(),
            maxRiskScore: z.number().optional(),
            minCreditScore: z.number().optional(),
            maxLoanAmount: z.number().optional(),
            minLoanAmount: z.number().optional(),
            minLoanTerm: z.number().optional(),
            maxLoanTerm: z.number().optional(),
            employmentStatus: z.array(z.string()).optional(),
            loanPurpose: z.array(z.string()).optional(),
          })
          .optional(),
        priority: z.number().int().min(1).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const rule = await db.query.underwritingRules.findFirst({
          where: (rules, { eq }) => eq(rules.id, input.ruleId),
        });

        if (!rule) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Rule not found',
          });
        }

        const updates: Record<string, any> = {
          updatedAt: new Date(),
        };

        if (input.name) updates.name = input.name;
        if (input.description !== undefined) updates.description = input.description;
        if (input.ruleType) updates.ruleType = input.ruleType;
        if (input.conditions) updates.conditions = JSON.stringify(input.conditions);
        if (input.priority) updates.priority = input.priority;
        if (input.isActive !== undefined) updates.isActive = input.isActive;

        await db.update(underwritingRules)
          .set(updates)
          .where((rules) => rules.id === input.ruleId);

        console.log(`[Underwriting Rules] Rule updated: ${input.ruleId}`);

        return {
          success: true,
          message: 'Rule updated successfully',
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error updating rule:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update rule',
        });
      }
    }),

  /**
   * Delete an underwriting rule (admin only)
   */
  deleteRule: adminProcedure
    .input(z.object({ ruleId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      try {
        const rule = await db.query.underwritingRules.findFirst({
          where: (rules, { eq }) => eq(rules.id, input.ruleId),
        });

        if (!rule) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Rule not found',
          });
        }

        await db.delete(underwritingRules)
          .where((rules) => rules.id === input.ruleId);

        console.log(`[Underwriting Rules] Rule deleted: ${input.ruleId}`);

        return {
          success: true,
          message: 'Rule deleted successfully',
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error deleting rule:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete rule',
        });
      }
    }),

  /**
   * Reorder rules by priority
   */
  reorderRules: adminProcedure
    .input(
      z.object({
        ruleOrder: z.array(
          z.object({
            ruleId: z.string(),
            priority: z.number().int().min(1),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        await Promise.all(
          input.ruleOrder.map((item) =>
            db.update(underwritingRules)
              .set({ priority: item.priority, updatedAt: new Date() })
              .where((rules) => rules.id === item.ruleId)
          )
        );

        console.log('[Underwriting Rules] Rules reordered');

        return {
          success: true,
          message: 'Rules reordered successfully',
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error reordering rules:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to reorder rules',
        });
      }
    }),

  /**
   * Test a rule against application data
   */
  testRule: protectedProcedure
    .input(
      z.object({
        ruleId: z.string(),
        testData: z.object({
          riskScore: z.number(),
          creditScore: z.number().optional(),
          loanAmount: z.number(),
          loanTerm: z.number(),
          employmentStatus: z.string().optional(),
          loanPurpose: z.string().optional(),
        }),
      })
    )
    .query(async ({ input }) => {
      try {
        const rule = await db.query.underwritingRules.findFirst({
          where: (rules, { eq }) => eq(rules.id, input.ruleId),
        });

        if (!rule) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Rule not found',
          });
        }

        const conditions = JSON.parse(rule.conditions || '{}');
        let matches = true;
        const matchDetails: Record<string, boolean> = {};

        // Check risk score
        if (conditions.minRiskScore !== undefined) {
          const match = input.testData.riskScore >= conditions.minRiskScore;
          matchDetails.minRiskScore = match;
          if (!match) matches = false;
        }

        if (conditions.maxRiskScore !== undefined) {
          const match = input.testData.riskScore <= conditions.maxRiskScore;
          matchDetails.maxRiskScore = match;
          if (!match) matches = false;
        }

        // Check credit score
        if (conditions.minCreditScore !== undefined && input.testData.creditScore) {
          const match = input.testData.creditScore >= conditions.minCreditScore;
          matchDetails.minCreditScore = match;
          if (!match) matches = false;
        }

        // Check loan amount
        if (conditions.maxLoanAmount !== undefined) {
          const match = input.testData.loanAmount <= conditions.maxLoanAmount;
          matchDetails.maxLoanAmount = match;
          if (!match) matches = false;
        }

        if (conditions.minLoanAmount !== undefined) {
          const match = input.testData.loanAmount >= conditions.minLoanAmount;
          matchDetails.minLoanAmount = match;
          if (!match) matches = false;
        }

        // Check loan term
        if (conditions.minLoanTerm !== undefined) {
          const match = input.testData.loanTerm >= conditions.minLoanTerm;
          matchDetails.minLoanTerm = match;
          if (!match) matches = false;
        }

        if (conditions.maxLoanTerm !== undefined) {
          const match = input.testData.loanTerm <= conditions.maxLoanTerm;
          matchDetails.maxLoanTerm = match;
          if (!match) matches = false;
        }

        // Check employment status
        if (conditions.employmentStatus && input.testData.employmentStatus) {
          const match = conditions.employmentStatus.includes(input.testData.employmentStatus);
          matchDetails.employmentStatus = match;
          if (!match) matches = false;
        }

        // Check loan purpose
        if (conditions.loanPurpose && input.testData.loanPurpose) {
          const match = conditions.loanPurpose.includes(input.testData.loanPurpose);
          matchDetails.loanPurpose = match;
          if (!match) matches = false;
        }

        return {
          success: true,
          matches,
          matchDetails,
          rule: {
            name: rule.name,
            ruleType: rule.ruleType,
            decision: matches ? rule.ruleType : 'no_match',
          },
        };
      } catch (error) {
        console.error('[Underwriting Rules] Error testing rule:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to test rule',
        });
      }
    }),

  /**
   * Get rule statistics
   */
  getRuleStats: protectedProcedure.query(async () => {
    try {
      const rules = await db.query.underwritingRules.findMany();

      const stats = {
        total: rules.length,
        active: rules.filter((r) => r.isActive).length,
        inactive: rules.filter((r) => !r.isActive).length,
        byType: {
          auto_approve: rules.filter((r) => r.ruleType === 'auto_approve').length,
          auto_reject: rules.filter((r) => r.ruleType === 'auto_reject').length,
          manual_review: rules.filter((r) => r.ruleType === 'manual_review').length,
        },
      };

      return {
        success: true,
        stats,
      };
    } catch (error) {
      console.error('[Underwriting Rules] Error getting stats:', error);
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to get stats',
      });
    }
  }),
});
