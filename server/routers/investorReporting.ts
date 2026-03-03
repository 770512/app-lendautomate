import { z } from 'zod';
import { router, protectedProcedure } from '../_core/trpc';
import { getDb } from '../db';
import {
  investorStatements,
  fundPerformanceMetrics,
  statementSchedules,
  statementDistributions,
  statementCapitalCalls,
} from '../../drizzle/schema_investor_reporting';
import { eq, and, gte, lte, desc, asc } from 'drizzle-orm';
// ID generation helper
const generateId = () => `stmt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

/**
 * Investor Reporting Router
 * Handles statement generation, scheduling, retrieval, and distribution tracking
 */

export const investorReportingRouter = router({
  /**
   * Generate a single investor statement
   * POST /api/trpc/investorReporting.generateStatement
   */
  generateStatement: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        investorId: z.string().uuid('Invalid investor ID'),
        statementDate: z.date(),
        statementPeriodStart: z.date(),
        statementPeriodEnd: z.date(),
        capitalContributed: z.number().min(0, 'Capital must be non-negative'),
        capitalDistributed: z.number().min(0, 'Capital must be non-negative'),
        currentNAV: z.number().min(0, 'NAV must be non-negative'),
        totalReturn: z.number().min(-100, 'Return must be >= -100'),
        irr: z.number().min(-100, 'IRR must be >= -100'),
        distributionAmount: z.number().min(0, 'Distribution must be non-negative').optional(),
        distributionDate: z.date().optional(),
        distributionType: z.enum(['income', 'return_of_capital', 'special']).optional(),
        capitalCallAmount: z.number().min(0, 'Capital call must be non-negative').optional(),
        capitalCallDueDate: z.date().optional(),
        taxableIncome: z.number().min(0, 'Taxable income must be non-negative').optional(),
        capitalGains: z.number().optional(),
        capitalLosses: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = await getDb();
        if (!db) throw new Error('Database connection failed');
        const statementId = generateId();

        // Insert statement record
        const statement = await db.insert(investorStatements).values({
          id: statementId,
          tenantId: ctx.user.tenantId,
          fundId: input.fundId,
          investorId: input.investorId,
          statementDate: input.statementDate,
          statementPeriodStart: input.statementPeriodStart,
          statementPeriodEnd: input.statementPeriodEnd,
          capitalContributed: input.capitalContributed,
          capitalDistributed: input.capitalDistributed,
          currentNAV: input.currentNAV,
          totalReturn: input.totalReturn,
          irr: input.irr,
          distributionAmount: input.distributionAmount || 0,
          distributionDate: input.distributionDate || null,
          distributionType: input.distributionType || null,
          capitalCallAmount: input.capitalCallAmount || 0,
          capitalCallDueDate: input.capitalCallDueDate || null,
          taxableIncome: input.taxableIncome || 0,
          capitalGains: input.capitalGains || 0,
          capitalLosses: input.capitalLosses || 0,
          generatedAt: new Date(),
        });

        return {
          success: true,
          statementId,
          message: 'Statement generated successfully',
        };
      } catch (error) {
        console.error('Error generating statement:', error);
        throw new Error('Failed to generate statement');
      }
    }),

  /**
   * Generate statements in batch for multiple investors
   * POST /api/trpc/investorReporting.generateBatchStatements
   */
  generateBatchStatements: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        statementDate: z.date(),
        statementPeriodStart: z.date(),
        statementPeriodEnd: z.date(),
        statements: z.array(
          z.object({
            investorId: z.string().uuid('Invalid investor ID'),
            capitalContributed: z.number().min(0),
            capitalDistributed: z.number().min(0),
            currentNAV: z.number().min(0),
            totalReturn: z.number(),
            irr: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = await getDb();
        if (!db) throw new Error('Database connection failed');
        const statementIds: string[] = [];

        // Insert all statements in batch
        for (const stmt of input.statements) {
          const statementId = generateId();
          statementIds.push(statementId);

          await db.insert(investorStatements).values({
            id: statementId,
            tenantId: ctx.user.tenantId,
            fundId: input.fundId,
            investorId: stmt.investorId,
            statementDate: input.statementDate,
            statementPeriodStart: input.statementPeriodStart,
            statementPeriodEnd: input.statementPeriodEnd,
            capitalContributed: stmt.capitalContributed,
            capitalDistributed: stmt.capitalDistributed,
            currentNAV: stmt.currentNAV,
            totalReturn: stmt.totalReturn,
            irr: stmt.irr,
            generatedAt: new Date(),
          });
        }

        return {
          success: true,
          count: statementIds.length,
          statementIds,
          message: `${statementIds.length} statements generated successfully`,
        };
      } catch (error) {
        console.error('Error generating batch statements:', error);
        throw new Error('Failed to generate batch statements');
      }
    }),

  /**
   * Get statement history for an investor
   * GET /api/trpc/investorReporting.getStatementHistory
   */
  getStatementHistory: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        investorId: z.string().uuid('Invalid investor ID'),
        limit: z.number().min(1).max(100).default(12),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        const db = await getDb();
        if (!db) throw new Error('Database connection failed');
        const statements = await db
          .select()
          .from(investorStatements)
          .where(
            and(
              eq(investorStatements.tenantId, ctx.user.tenantId),
              eq(investorStatements.fundId, input.fundId),
              eq(investorStatements.investorId, input.investorId)
            )
          )
          .orderBy(desc(investorStatements.statementDate))
          .limit(input.limit)
          .offset(input.offset);

        return {
          success: true,
          statements,
          count: statements.length,
        };
      } catch (error) {
        console.error('Error fetching statement history:', error);
        throw new Error('Failed to fetch statement history');
      }
    }),

  /**
   * Get a specific statement by ID
   * GET /api/trpc/investorReporting.getStatement
   */
  getStatement: protectedProcedure
    .input(
      z.object({
        statementId: z.string().uuid('Invalid statement ID'),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        const statement = await db
          .select()
          .from(investorStatements)
          .where(
            and(
              eq(investorStatements.id, input.statementId),
              eq(investorStatements.tenantId, ctx.user.tenantId)
            )
          )
          .limit(1);

        if (statement.length === 0) {
          throw new Error('Statement not found');
        }

        // Get related distributions and capital calls
        const distributions = await db
          .select()
          .from(statementDistributions)
          .where(eq(statementDistributions.statementId, input.statementId));

        const capitalCalls = await db
          .select()
          .from(statementCapitalCalls)
          .where(eq(statementCapitalCalls.statementId, input.statementId));

        return {
          success: true,
          statement: statement[0],
          distributions,
          capitalCalls,
        };
      } catch (error) {
        console.error('Error fetching statement:', error);
        throw new Error('Failed to fetch statement');
      }
    }),

  /**
   * Get fund performance metrics
   * GET /api/trpc/investorReporting.getFundMetrics
   */
  getFundMetrics: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        asOfDate: z.date(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        const metrics = await db
          .select()
          .from(fundPerformanceMetrics)
          .where(
            and(
              eq(fundPerformanceMetrics.tenantId, ctx.user.tenantId),
              eq(fundPerformanceMetrics.fundId, input.fundId),
              eq(fundPerformanceMetrics.asOfDate, input.asOfDate)
            )
          )
          .limit(1);

        if (metrics.length === 0) {
          throw new Error('Metrics not found for this date');
        }

        return {
          success: true,
          metrics: metrics[0],
        };
      } catch (error) {
        console.error('Error fetching fund metrics:', error);
        throw new Error('Failed to fetch fund metrics');
      }
    }),

  /**
   * Create or update statement schedule
   * POST /api/trpc/investorReporting.scheduleRecurringStatements
   */
  scheduleRecurringStatements: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        frequency: z.enum(['monthly', 'quarterly', 'annual']),
        dayOfMonth: z.number().min(1).max(31).optional(),
        dayOfWeek: z.number().min(0).max(6).optional(),
        isActive: z.boolean().default(true),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const scheduleId = generateId();

        // Calculate next scheduled date based on frequency
        const now = new Date();
        let nextScheduledAt = new Date();

        if (input.frequency === 'monthly') {
          nextScheduledAt.setMonth(nextScheduledAt.getMonth() + 1);
          if (input.dayOfMonth) {
            nextScheduledAt.setDate(input.dayOfMonth);
          }
        } else if (input.frequency === 'quarterly') {
          nextScheduledAt.setMonth(nextScheduledAt.getMonth() + 3);
        } else if (input.frequency === 'annual') {
          nextScheduledAt.setFullYear(nextScheduledAt.getFullYear() + 1);
        }

        await db.insert(statementSchedules).values({
          id: scheduleId,
          tenantId: ctx.user.tenantId,
          fundId: input.fundId,
          frequency: input.frequency,
          dayOfMonth: input.dayOfMonth || null,
          dayOfWeek: input.dayOfWeek || null,
          isActive: input.isActive,
          nextScheduledAt,
          createdBy: ctx.user.id,
        });

        return {
          success: true,
          scheduleId,
          nextScheduledAt,
          message: 'Statement schedule created successfully',
        };
      } catch (error) {
        console.error('Error creating statement schedule:', error);
        throw new Error('Failed to create statement schedule');
      }
    }),

  /**
   * Get scheduled statements for a fund
   * GET /api/trpc/investorReporting.getScheduledStatements
   */
  getScheduledStatements: protectedProcedure
    .input(
      z.object({
        fundId: z.string().uuid('Invalid fund ID'),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        const query = db
          .select()
          .from(statementSchedules)
          .where(
            and(
              eq(statementSchedules.tenantId, ctx.user.tenantId),
              eq(statementSchedules.fundId, input.fundId),
              input.isActive !== undefined
                ? eq(statementSchedules.isActive, input.isActive)
                : undefined
            )
          );

        const schedules = await query;

        return {
          success: true,
          schedules,
          count: schedules.length,
        };
      } catch (error) {
        console.error('Error fetching scheduled statements:', error);
        throw new Error('Failed to fetch scheduled statements');
      }
    }),

  /**
   * Update statement schedule
   * PATCH /api/trpc/investorReporting.updateStatementSchedule
   */
  updateStatementSchedule: protectedProcedure
    .input(
      z.object({
        scheduleId: z.string().uuid('Invalid schedule ID'),
        frequency: z.enum(['monthly', 'quarterly', 'annual']).optional(),
        dayOfMonth: z.number().min(1).max(31).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        await db
          .update(statementSchedules)
          .set({
            frequency: input.frequency,
            dayOfMonth: input.dayOfMonth,
            isActive: input.isActive,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(statementSchedules.id, input.scheduleId),
              eq(statementSchedules.tenantId, ctx.user.tenantId)
            )
          );

        return {
          success: true,
          message: 'Statement schedule updated successfully',
        };
      } catch (error) {
        console.error('Error updating statement schedule:', error);
        throw new Error('Failed to update statement schedule');
      }
    }),

  /**
   * Record distribution for a statement
   * POST /api/trpc/investorReporting.recordDistribution
   */
  recordDistribution: protectedProcedure
    .input(
      z.object({
        statementId: z.string().uuid('Invalid statement ID'),
        fundId: z.string().uuid('Invalid fund ID'),
        investorId: z.string().uuid('Invalid investor ID'),
        distributionDate: z.date(),
        distributionType: z.enum(['income', 'return_of_capital', 'special']),
        distributionAmount: z.number().min(0),
        paymentMethod: z.enum(['ach', 'wire', 'check']).optional(),
        paymentStatus: z.enum(['pending', 'sent', 'received']).default('pending'),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const distributionId = generateId();

        await db.insert(statementDistributions).values({
          id: distributionId,
          statementId: input.statementId,
          fundId: input.fundId,
          investorId: input.investorId,
          distributionDate: input.distributionDate,
          distributionType: input.distributionType,
          distributionAmount: input.distributionAmount,
          paymentMethod: input.paymentMethod || null,
          paymentStatus: input.paymentStatus,
        });

        return {
          success: true,
          distributionId,
          message: 'Distribution recorded successfully',
        };
      } catch (error) {
        console.error('Error recording distribution:', error);
        throw new Error('Failed to record distribution');
      }
    }),

  /**
   * Record capital call for a statement
   * POST /api/trpc/investorReporting.recordCapitalCall
   */
  recordCapitalCall: protectedProcedure
    .input(
      z.object({
        statementId: z.string().uuid('Invalid statement ID'),
        fundId: z.string().uuid('Invalid fund ID'),
        investorId: z.string().uuid('Invalid investor ID'),
        capitalCallDate: z.date(),
        capitalCallAmount: z.number().min(0),
        dueDate: z.date(),
        paymentStatus: z.enum(['pending', 'paid', 'overdue']).default('pending'),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const capitalCallId = generateId();

        await db.insert(statementCapitalCalls).values({
          id: capitalCallId,
          statementId: input.statementId,
          fundId: input.fundId,
          investorId: input.investorId,
          capitalCallDate: input.capitalCallDate,
          capitalCallAmount: input.capitalCallAmount,
          dueDate: input.dueDate,
          paymentStatus: input.paymentStatus,
        });

        return {
          success: true,
          capitalCallId,
          message: 'Capital call recorded successfully',
        };
      } catch (error) {
        console.error('Error recording capital call:', error);
        throw new Error('Failed to record capital call');
      }
    }),

  /**
   * Update distribution payment status
   * PATCH /api/trpc/investorReporting.updateDistributionStatus
   */
  updateDistributionStatus: protectedProcedure
    .input(
      z.object({
        distributionId: z.string().uuid('Invalid distribution ID'),
        paymentStatus: z.enum(['pending', 'sent', 'received']),
        paymentDate: z.date().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        await db
          .update(statementDistributions)
          .set({
            paymentStatus: input.paymentStatus,
            paymentDate: input.paymentDate || null,
          })
          .where(eq(statementDistributions.id, input.distributionId));

        return {
          success: true,
          message: 'Distribution status updated successfully',
        };
      } catch (error) {
        console.error('Error updating distribution status:', error);
        throw new Error('Failed to update distribution status');
      }
    }),

  /**
   * Update capital call payment status
   * PATCH /api/trpc/investorReporting.updateCapitalCallStatus
   */
  updateCapitalCallStatus: protectedProcedure
    .input(
      z.object({
        capitalCallId: z.string().uuid('Invalid capital call ID'),
        paymentStatus: z.enum(['pending', 'paid', 'overdue']),
        amountPaid: z.number().min(0).optional(),
        paymentDate: z.date().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        await db
          .update(statementCapitalCalls)
          .set({
            paymentStatus: input.paymentStatus,
            amountPaid: input.amountPaid,
            paymentDate: input.paymentDate || null,
          })
          .where(eq(statementCapitalCalls.id, input.capitalCallId));

        return {
          success: true,
          message: 'Capital call status updated successfully',
        };
      } catch (error) {
        console.error('Error updating capital call status:', error);
        throw new Error('Failed to update capital call status');
      }
    }),
});
