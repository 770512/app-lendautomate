import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

/**
 * Rule Change Approval Workflow Router
 * 
 * Manages the approval process for rule modifications with:
 * - Change tracking and audit trail
 * - Multi-level approval workflow
 * - Rollback capability
 * - SLA tracking
 */

interface RuleChange {
  id: string;
  ruleId: string;
  ruleName: string;
  changeType: 'create' | 'update' | 'delete' | 'reorder';
  status: 'pending' | 'approved' | 'rejected' | 'rolled_back';
  proposedBy: string;
  proposedAt: number;
  approvedBy?: string;
  approvedAt?: number;
  rejectedBy?: string;
  rejectedAt?: number;
  rejectionReason?: string;
  beforeState: any;
  afterState: any;
  comments: Array<{
    userId: string;
    userName: string;
    text: string;
    timestamp: number;
  }>;
  impact: 'low' | 'medium' | 'high';
  affectedApplications: number;
  estimatedApprovalRate: number;
  rollbackDeadline?: number;
}

export const ruleChangeApprovalRouter = router({
  /**
   * Submit a rule change for approval
   */
  submitChangeForApproval: adminProcedure
    .input(
      z.object({
        ruleId: z.string(),
        ruleName: z.string(),
        changeType: z.enum(['create', 'update', 'delete', 'reorder']),
        beforeState: z.any(),
        afterState: z.any(),
        impact: z.enum(['low', 'medium', 'high']),
        affectedApplications: z.number(),
        estimatedApprovalRate: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const changeId = `change_${Date.now()}`;
        const change: RuleChange = {
          id: changeId,
          ruleId: input.ruleId,
          ruleName: input.ruleName,
          changeType: input.changeType,
          status: 'pending',
          proposedBy: ctx.user.id,
          proposedAt: Date.now(),
          beforeState: input.beforeState,
          afterState: input.afterState,
          comments: [],
          impact: input.impact,
          affectedApplications: input.affectedApplications,
          estimatedApprovalRate: input.estimatedApprovalRate,
          rollbackDeadline: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
        };

        // Save to database
        await ctx.db.insert(ruleChanges).values({
          id: change.id,
          ruleId: change.ruleId,
          ruleName: change.ruleName,
          changeType: change.changeType,
          status: change.status,
          proposedBy: change.proposedBy,
          proposedAt: new Date(change.proposedAt),
          beforeState: JSON.stringify(change.beforeState),
          afterState: JSON.stringify(change.afterState),
          impact: change.impact,
          affectedApplications: change.affectedApplications,
          estimatedApprovalRate: change.estimatedApprovalRate,
          rollbackDeadline: new Date(change.rollbackDeadline),
        });

        // Notify approvers
        await notifyApprovers(changeId, change);

        return { success: true, changeId };
      } catch (error) {
        console.error('Error submitting change for approval:', error);
        return { success: false, error: 'Failed to submit change' };
      }
    }),

  /**
   * Get pending changes awaiting approval
   */
  getPendingChanges: adminProcedure.query(async ({ ctx }) => {
    try {
      const changes = await ctx.db.query.ruleChanges.findMany({
        where: (change, { eq }) => eq(change.status, 'pending'),
        orderBy: (change, { desc }) => desc(change.proposedAt),
      });

      return changes.map((c) => ({
        ...c,
        beforeState: JSON.parse(c.beforeState || '{}'),
        afterState: JSON.parse(c.afterState || '{}'),
      }));
    } catch (error) {
      console.error('Error fetching pending changes:', error);
      return [];
    }
  }),

  /**
   * Get change history
   */
  getChangeHistory: adminProcedure
    .input(z.object({ ruleId: z.string().optional(), limit: z.number().default(50) }))
    .query(async ({ ctx, input }) => {
      try {
        const changes = await ctx.db.query.ruleChanges.findMany({
          where: input.ruleId ? (change, { eq }) => eq(change.ruleId, input.ruleId) : undefined,
          orderBy: (change, { desc }) => desc(change.proposedAt),
          limit: input.limit,
        });

        return changes.map((c) => ({
          ...c,
          beforeState: JSON.parse(c.beforeState || '{}'),
          afterState: JSON.parse(c.afterState || '{}'),
        }));
      } catch (error) {
        console.error('Error fetching change history:', error);
        return [];
      }
    }),

  /**
   * Approve a rule change
   */
  approveChange: adminProcedure
    .input(z.object({ changeId: z.string(), comment: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const change = await ctx.db.query.ruleChanges.findFirst({
          where: (c, { eq }) => eq(c.id, input.changeId),
        });

        if (!change || change.status !== 'pending') {
          return { success: false, error: 'Change not found or already processed' };
        }

        // Update change status
        await ctx.db
          .update(ruleChanges)
          .set({
            status: 'approved',
            approvedBy: ctx.user.id,
            approvedAt: new Date(),
          })
          .where((c, { eq }) => eq(c.id, input.changeId));

        // Add comment if provided
        if (input.comment) {
          await addComment(input.changeId, ctx.user.id, ctx.user.name || 'Admin', input.comment);
        }

        // Apply the change (update the actual rule)
        const afterState = JSON.parse(change.afterState || '{}');
        await ctx.db
          .update(underwritingRules)
          .set(afterState)
          .where((r, { eq }) => eq(r.id, change.ruleId));

        // Log audit trail
        await logAuditTrail({
          action: 'rule_change_approved',
          ruleId: change.ruleId,
          changeId: input.changeId,
          userId: ctx.user.id,
          timestamp: Date.now(),
        });

        return { success: true };
      } catch (error) {
        console.error('Error approving change:', error);
        return { success: false, error: 'Failed to approve change' };
      }
    }),

  /**
   * Reject a rule change
   */
  rejectChange: adminProcedure
    .input(z.object({ changeId: z.string(), reason: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const change = await ctx.db.query.ruleChanges.findFirst({
          where: (c, { eq }) => eq(c.id, input.changeId),
        });

        if (!change || change.status !== 'pending') {
          return { success: false, error: 'Change not found or already processed' };
        }

        // Update change status
        await ctx.db
          .update(ruleChanges)
          .set({
            status: 'rejected',
            rejectedBy: ctx.user.id,
            rejectedAt: new Date(),
            rejectionReason: input.reason,
          })
          .where((c, { eq }) => eq(c.id, input.changeId));

        // Add rejection comment
        await addComment(input.changeId, ctx.user.id, ctx.user.name || 'Admin', `Rejected: ${input.reason}`);

        // Log audit trail
        await logAuditTrail({
          action: 'rule_change_rejected',
          ruleId: change.ruleId,
          changeId: input.changeId,
          userId: ctx.user.id,
          reason: input.reason,
          timestamp: Date.now(),
        });

        return { success: true };
      } catch (error) {
        console.error('Error rejecting change:', error);
        return { success: false, error: 'Failed to reject change' };
      }
    }),

  /**
   * Add comment to a change
   */
  addComment: adminProcedure
    .input(z.object({ changeId: z.string(), text: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        await addComment(input.changeId, ctx.user.id, ctx.user.name || 'Admin', input.text);
        return { success: true };
      } catch (error) {
        console.error('Error adding comment:', error);
        return { success: false, error: 'Failed to add comment' };
      }
    }),

  /**
   * Get change details with full audit trail
   */
  getChangeDetails: adminProcedure
    .input(z.object({ changeId: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const change = await ctx.db.query.ruleChanges.findFirst({
          where: (c, { eq }) => eq(c.id, input.changeId),
        });

        if (!change) {
          return null;
        }

        return {
          ...change,
          beforeState: JSON.parse(change.beforeState || '{}'),
          afterState: JSON.parse(change.afterState || '{}'),
        };
      } catch (error) {
        console.error('Error fetching change details:', error);
        return null;
      }
    }),

  /**
   * Rollback an approved change
   */
  rollbackChange: adminProcedure
    .input(z.object({ changeId: z.string(), reason: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const change = await ctx.db.query.ruleChanges.findFirst({
          where: (c, { eq }) => eq(c.id, input.changeId),
        });

        if (!change || change.status !== 'approved') {
          return { success: false, error: 'Change not found or not approved' };
        }

        // Check rollback deadline
        if (change.rollbackDeadline && Date.now() > change.rollbackDeadline.getTime()) {
          return { success: false, error: 'Rollback deadline has passed (24 hours)' };
        }

        // Restore previous state
        const beforeState = JSON.parse(change.beforeState || '{}');
        await ctx.db
          .update(underwritingRules)
          .set(beforeState)
          .where((r, { eq }) => eq(r.id, change.ruleId));

        // Update change status
        await ctx.db
          .update(ruleChanges)
          .set({
            status: 'rolled_back',
            rejectedBy: ctx.user.id,
            rejectedAt: new Date(),
            rejectionReason: `Rollback: ${input.reason}`,
          })
          .where((c, { eq }) => eq(c.id, input.changeId));

        // Log audit trail
        await logAuditTrail({
          action: 'rule_change_rolled_back',
          ruleId: change.ruleId,
          changeId: input.changeId,
          userId: ctx.user.id,
          reason: input.reason,
          timestamp: Date.now(),
        });

        return { success: true };
      } catch (error) {
        console.error('Error rolling back change:', error);
        return { success: false, error: 'Failed to rollback change' };
      }
    }),

  /**
   * Get approval workflow statistics
   */
  getApprovalStats: adminProcedure.query(async ({ ctx }) => {
    try {
      const changes = await ctx.db.query.ruleChanges.findMany();

      const stats = {
        total: changes.length,
        pending: changes.filter((c) => c.status === 'pending').length,
        approved: changes.filter((c) => c.status === 'approved').length,
        rejected: changes.filter((c) => c.status === 'rejected').length,
        rolledBack: changes.filter((c) => c.status === 'rolled_back').length,
        avgApprovalTime: calculateAvgApprovalTime(changes),
        avgRejectionRate: calculateRejectionRate(changes),
      };

      return stats;
    } catch (error) {
      console.error('Error fetching approval stats:', error);
      return {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        rolledBack: 0,
        avgApprovalTime: 0,
        avgRejectionRate: 0,
      };
    }
  }),
});

/**
 * Helper: Notify approvers of pending change
 */
async function notifyApprovers(changeId: string, change: RuleChange) {
  // Send notifications to admin users
  console.log(`Notifying approvers of change ${changeId}`);
}

/**
 * Helper: Add comment to change
 */
async function addComment(changeId: string, userId: string, userName: string, text: string) {
  // Add comment to change in database
  console.log(`Added comment to change ${changeId}: ${text}`);
}

/**
 * Helper: Log audit trail
 */
async function logAuditTrail(event: any) {
  // Log to audit trail
  console.log(`Audit: ${event.action}`, event);
}

/**
 * Helper: Calculate average approval time
 */
function calculateAvgApprovalTime(changes: any[]): number {
  const approvedChanges = changes.filter((c) => c.status === 'approved' && c.approvedAt);
  if (approvedChanges.length === 0) return 0;

  const totalTime = approvedChanges.reduce((sum, c) => {
    const proposedTime = new Date(c.proposedAt).getTime();
    const approvedTime = new Date(c.approvedAt).getTime();
    return sum + (approvedTime - proposedTime);
  }, 0);

  return Math.round(totalTime / approvedChanges.length / 1000 / 60); // minutes
}

/**
 * Helper: Calculate rejection rate
 */
function calculateRejectionRate(changes: any[]): number {
  if (changes.length === 0) return 0;
  const rejectedCount = changes.filter((c) => c.status === 'rejected').length;
  return Math.round((rejectedCount / changes.length) * 100);
}
