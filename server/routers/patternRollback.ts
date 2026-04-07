import { router } from '@trpc/server';
import { adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import { PatternRollbackService } from '../utils/patternRollback';
import { notifyOwner } from '../_core/notification';
import { getDb } from '../db';

export const patternRollbackRouter = router({
  /**
   * Initiate a rollback for a degraded pattern
   */
  initiateRollback: adminProcedure
    .input(
      z.object({
        patternId: z.string(),
        reason: z.string(),
        previousConfig: z.record(z.unknown()),
        currentConfig: z.record(z.unknown()),
        metricsBeforeRollback: z.object({
          falsePositiveRate: z.number(),
          errorReductionPercent: z.number(),
          affectedUsers: z.number(),
        }),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        const incidentId = await rollbackService.initiateRollback(
          input.patternId,
          input.reason,
          input.previousConfig,
          input.currentConfig,
          ctx.user.id.toString(),
          input.metricsBeforeRollback
        );

        // Notify owner
        await notifyOwner({
          title: 'Pattern Rollback Initiated',
          content: `Pattern ${input.patternId} rollback initiated due to: ${input.reason}. Incident ID: ${incidentId}`,
        });

        return { success: true, incidentId };
      } catch (error) {
        console.error('[PatternRollback] Error initiating rollback:', error);
        throw new Error('Failed to initiate rollback');
      }
    }),

  /**
   * Complete a rollback
   */
  completeRollback: adminProcedure
    .input(
      z.object({
        incidentId: z.string(),
        metricsAfterRollback: z.object({
          falsePositiveRate: z.number(),
          errorReductionPercent: z.number(),
          affectedUsers: z.number(),
        }),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        await rollbackService.completeRollback(input.incidentId, input.metricsAfterRollback);

        // Notify owner
        await notifyOwner({
          title: 'Pattern Rollback Completed',
          content: `Rollback ${input.incidentId} completed successfully. New metrics: False Positive Rate: ${input.metricsAfterRollback.falsePositiveRate.toFixed(2)}%, Error Reduction: ${input.metricsAfterRollback.errorReductionPercent.toFixed(1)}%`,
        });

        return { success: true };
      } catch (error) {
        console.error('[PatternRollback] Error completing rollback:', error);
        throw new Error('Failed to complete rollback');
      }
    }),

  /**
   * Fail a rollback
   */
  failRollback: adminProcedure
    .input(
      z.object({
        incidentId: z.string(),
        errorMessage: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        await rollbackService.failRollback(input.incidentId, input.errorMessage);

        // Notify owner
        await notifyOwner({
          title: 'Pattern Rollback Failed',
          content: `Rollback ${input.incidentId} failed with error: ${input.errorMessage}. Manual intervention may be required.`,
        });

        return { success: true };
      } catch (error) {
        console.error('[PatternRollback] Error failing rollback:', error);
        throw new Error('Failed to fail rollback');
      }
    }),

  /**
   * Get rollback incident details
   */
  getIncident: adminProcedure
    .input(z.object({ incidentId: z.string() }))
    .query(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        const incident = rollbackService.getRollbackIncident(input.incidentId);
        return incident || null;
      } catch (error) {
        console.error('[PatternRollback] Error getting incident:', error);
        return null;
      }
    }),

  /**
   * Get rollback history for a pattern
   */
  getPatternHistory: adminProcedure
    .input(z.object({ patternId: z.string() }))
    .query(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        return rollbackService.getPatternRollbackHistory(input.patternId);
      } catch (error) {
        console.error('[PatternRollback] Error getting pattern history:', error);
        return [];
      }
    }),

  /**
   * Get recent rollbacks
   */
  getRecent: adminProcedure
    .input(z.object({ limit: z.number().int().positive().default(10) }))
    .query(async ({ input, ctx }) => {
      try {
        const db = getDb();
        const rollbackService = new PatternRollbackService(db);
        return rollbackService.getRecentRollbacks(input.limit);
      } catch (error) {
        console.error('[PatternRollback] Error getting recent rollbacks:', error);
        return [];
      }
    }),

  /**
   * Get rollback statistics
   */
  getStats: adminProcedure.query(async ({ ctx }) => {
    try {
      const db = getDb();
      const rollbackService = new PatternRollbackService(db);
      return rollbackService.getRollbackStats();
    } catch (error) {
      console.error('[PatternRollback] Error getting stats:', error);
      return {
        totalRollbacks: 0,
        successfulRollbacks: 0,
        failedRollbacks: 0,
        pendingRollbacks: 0,
        averageRollbackTime: 0,
      };
    }
  }),
});
