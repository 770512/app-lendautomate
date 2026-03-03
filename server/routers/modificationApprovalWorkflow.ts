import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { router, protectedProcedure, adminProcedure } from '../_core/trpc';

/**
 * Modification Approval Workflow Automation Router
 * 
 * Features:
 * - Conditional auto-approval rules
 * - SLA tracking and escalation
 * - Approval workflow automation
 * - Performance metrics
 */

const createApprovalRuleSchema = z.object({
  ruleName: z.string().min(1, 'Rule name is required'),
  modificationType: z.enum([
    'rate_change',
    'term_extension',
    'payment_modification',
    'forbearance',
    'deferment',
    'refinance',
    'restructure',
  ]),
  conditions: z.object({
    maxRateChange: z.number().optional(),
    minPaymentHistoryScore: z.number().optional(),
    maxLoanAmount: z.number().optional(),
    autoApprove: z.boolean(),
  }),
  slaDays: z.number().min(1, 'SLA must be at least 1 day'),
  escalationLevel: z.enum(['none', 'manager', 'director', 'executive']),
});

const evaluateModificationSchema = z.object({
  modificationId: z.string(),
  modificationType: z.string(),
  rateChange: z.number().optional(),
  loanAmount: z.number(),
  paymentHistoryScore: z.number(),
});

export const modificationApprovalWorkflowRouter = router({
  /**
   * Create approval rule for automatic modification processing
   */
  createApprovalRule: adminProcedure
    .input(createApprovalRuleSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const ruleId = `rule_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

        await db.execute(
          sql`INSERT INTO approval_rules (
            id, tenantId, ruleName, modificationType, conditions, slaDays,
            escalationLevel, isActive, createdBy, createdAt
          ) VALUES (
            ${ruleId}, ${ctx.user.tenantId}, ${input.ruleName}, ${input.modificationType},
            ${JSON.stringify(input.conditions)}, ${input.slaDays}, ${input.escalationLevel},
            true, ${ctx.user.id}, NOW()
          )`
        );

        return {
          success: true,
          ruleId,
          message: 'Approval rule created successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create approval rule',
          cause: error,
        });
      }
    }),

  /**
   * Evaluate modification against approval rules for auto-approval
   */
  evaluateModification: protectedProcedure
    .input(evaluateModificationSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        // Fetch applicable approval rules
        const rulesResult = await db.execute(
          sql`SELECT id, conditions, slaDays, escalationLevel FROM approval_rules
              WHERE tenantId = ${ctx.user.tenantId} 
              AND modificationType = ${input.modificationType}
              AND isActive = true`
        );

        const rules = rulesResult.rows || [];
        let shouldAutoApprove = false;
        let matchedRule = null;

        // Evaluate conditions
        for (const rule of rules) {
          const conditions = JSON.parse(rule.conditions);
          let conditionsMet = true;

          // Check rate change condition
          if (conditions.maxRateChange !== undefined && input.rateChange !== undefined) {
            if (Math.abs(input.rateChange) > conditions.maxRateChange) {
              conditionsMet = false;
            }
          }

          // Check payment history condition
          if (conditions.minPaymentHistoryScore !== undefined) {
            if (input.paymentHistoryScore < conditions.minPaymentHistoryScore) {
              conditionsMet = false;
            }
          }

          // Check loan amount condition
          if (conditions.maxLoanAmount !== undefined) {
            if (input.loanAmount > conditions.maxLoanAmount) {
              conditionsMet = false;
            }
          }

          if (conditionsMet && conditions.autoApprove) {
            shouldAutoApprove = true;
            matchedRule = rule;
            break;
          }
        }

        // Create workflow entry
        const workflowId = `wf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const status = shouldAutoApprove ? 'auto_approved' : 'pending_review';
        const approvedDate = shouldAutoApprove ? new Date() : null;

        await db.execute(
          sql`INSERT INTO modification_workflows (
            id, tenantId, modificationId, status, currentApprover, approvalRuleId,
            slaDueDate, escalationLevel, createdAt, updatedAt
          ) VALUES (
            ${workflowId}, ${ctx.user.tenantId}, ${input.modificationId}, ${status},
            ${shouldAutoApprove ? 'system' : null}, ${matchedRule?.id || null},
            DATE_ADD(NOW(), INTERVAL ${matchedRule?.slaDays || 3} DAY),
            ${matchedRule?.escalationLevel || 'none'}, NOW(), NOW()
          )`
        );

        // If auto-approved, update modification status
        if (shouldAutoApprove) {
          await db.execute(
            sql`UPDATE loan_modifications 
                SET status = 'approved', approvedBy = 'system', approvedDate = NOW(), updatedAt = NOW()
                WHERE id = ${input.modificationId} AND tenantId = ${ctx.user.tenantId}`
          );
        }

        return {
          success: true,
          workflowId,
          autoApproved: shouldAutoApprove,
          status,
          message: shouldAutoApprove
            ? 'Modification auto-approved based on approval rules'
            : 'Modification requires manual review',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to evaluate modification',
          cause: error,
        });
      }
    }),

  /**
   * Get approval rules
   */
  getApprovalRules: adminProcedure.query(async ({ ctx }) => {
    const { getDb } = await import('../db');
    const db = await getDb();

    try {
      const result = await db.execute(
        sql`SELECT id, ruleName, modificationType, conditions, slaDays, escalationLevel, isActive, createdAt
            FROM approval_rules 
            WHERE tenantId = ${ctx.user.tenantId}
            ORDER BY createdAt DESC`
      );

      return result.rows || [];
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch approval rules',
        cause: error,
      });
    }
  }),

  /**
   * Get SLA tracking for pending modifications
   */
  getSLATracking: adminProcedure.query(async ({ ctx }) => {
    const { getDb } = await import('../db');
    const db = await getDb();

    try {
      const result = await db.execute(
        sql`SELECT 
            mw.id, mw.modificationId, mw.status, mw.slaDueDate, mw.escalationLevel,
            lm.loanId, lm.modificationType, lm.createdAt,
            CASE 
              WHEN mw.slaDueDate < NOW() THEN 'overdue'
              WHEN mw.slaDueDate < DATE_ADD(NOW(), INTERVAL 1 DAY) THEN 'due_soon'
              ELSE 'on_track'
            END as slaStatus,
            DATEDIFF(mw.slaDueDate, NOW()) as daysRemaining
          FROM modification_workflows mw
          JOIN loan_modifications lm ON mw.modificationId = lm.id
          WHERE mw.tenantId = ${ctx.user.tenantId} AND mw.status IN ('pending_review', 'escalated')
          ORDER BY mw.slaDueDate ASC`
      );

      const workflows = result.rows || [];

      // Calculate metrics
      const overdue = workflows.filter((w: any) => w.slaStatus === 'overdue').length;
      const dueSoon = workflows.filter((w: any) => w.slaStatus === 'due_soon').length;
      const onTrack = workflows.filter((w: any) => w.slaStatus === 'on_track').length;

      return {
        workflows,
        metrics: {
          total: workflows.length,
          overdue,
          dueSoon,
          onTrack,
          complianceRate: workflows.length > 0 ? ((onTrack / workflows.length) * 100).toFixed(1) : 100,
        },
      };
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch SLA tracking',
        cause: error,
      });
    }
  }),

  /**
   * Escalate modification approval
   */
  escalateModification: adminProcedure
    .input(z.object({ modificationId: z.string(), escalationLevel: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        await db.execute(
          sql`UPDATE modification_workflows 
              SET escalationLevel = ${input.escalationLevel}, 
                  status = 'escalated',
                  updatedAt = NOW()
              WHERE modificationId = ${input.modificationId} AND tenantId = ${ctx.user.tenantId}`
        );

        // Log escalation
        await db.execute(
          sql`INSERT INTO modification_audit_log (
            id, tenantId, loanModificationId, action, actionDescription, performedBy, performedAt
          ) VALUES (
            ${`audit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`},
            ${ctx.user.tenantId}, ${input.modificationId}, 'escalated',
            'Modification escalated to ${input.escalationLevel}', ${ctx.user.id}, NOW()
          )`
        );

        return {
          success: true,
          message: `Modification escalated to ${input.escalationLevel}`,
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to escalate modification',
          cause: error,
        });
      }
    }),

  /**
   * Get workflow performance metrics
   */
  getWorkflowMetrics: adminProcedure.query(async ({ ctx }) => {
    const { getDb } = await import('../db');
    const db = await getDb();

    try {
      const result = await db.execute(
        sql`SELECT 
            COUNT(*) as totalProcessed,
            SUM(CASE WHEN status = 'auto_approved' THEN 1 ELSE 0 END) as autoApprovedCount,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as manualApprovedCount,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejectedCount,
            SUM(CASE WHEN status = 'escalated' THEN 1 ELSE 0 END) as escalatedCount,
            AVG(DATEDIFF(updatedAt, createdAt)) as avgProcessingDays
          FROM modification_workflows 
          WHERE tenantId = ${ctx.user.tenantId}`
      );

      const metrics = result.rows?.[0] || {
        totalProcessed: 0,
        autoApprovedCount: 0,
        manualApprovedCount: 0,
        rejectedCount: 0,
        escalatedCount: 0,
        avgProcessingDays: 0,
      };

      const autoApprovalRate = metrics.totalProcessed > 0 
        ? ((metrics.autoApprovedCount / metrics.totalProcessed) * 100).toFixed(1)
        : 0;

      return {
        ...metrics,
        autoApprovalRate,
      };
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch workflow metrics',
        cause: error,
      });
    }
  }),

  /**
   * Create SLA escalation alert
   */
  checkAndEscalateSLAs: adminProcedure.mutation(async ({ ctx }) => {
    const { getDb } = await import('../db');
    const db = await getDb();

    try {
      // Find overdue modifications
      const overdueResult = await db.execute(
        sql`SELECT id, modificationId, escalationLevel FROM modification_workflows
            WHERE tenantId = ${ctx.user.tenantId} 
            AND status = 'pending_review'
            AND slaDueDate < NOW()`
      );

      const overdueWorkflows = overdueResult.rows || [];
      let escalatedCount = 0;

      for (const workflow of overdueWorkflows) {
        const nextLevel = getNextEscalationLevel(workflow.escalationLevel);
        
        await db.execute(
          sql`UPDATE modification_workflows 
              SET escalationLevel = ${nextLevel}, status = 'escalated', updatedAt = NOW()
              WHERE id = ${workflow.id}`
        );

        escalatedCount++;
      }

      return {
        success: true,
        escalatedCount,
        message: `${escalatedCount} overdue modifications escalated`,
      };
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to check and escalate SLAs',
        cause: error,
      });
    }
  }),
});

/**
 * Get next escalation level
 */
function getNextEscalationLevel(currentLevel: string): string {
  const levels = ['none', 'manager', 'director', 'executive'];
  const currentIndex = levels.indexOf(currentLevel);
  return currentIndex < levels.length - 1 ? levels[currentIndex + 1] : 'executive';
}
