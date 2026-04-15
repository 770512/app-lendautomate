import { z } from 'zod';
import { publicProcedure, protectedProcedure, adminProcedure } from '../_core/trpc';
import { TRPCError } from '@trpc/server';

export const errorFeedbackRouter = {
  // Submit error feedback (public - anyone can report)
  submitFeedback: publicProcedure
    .input(
      z.object({
        errorId: z.string(),
        errorType: z.string(),
        errorMessage: z.string(),
        affectedPage: z.string(),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        feedback: z.string().min(10).max(500),
        email: z.string().email().optional(),
        isBlocking: z.boolean().default(false),
        timestamp: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Store feedback in localStorage-like structure or database
        // For now, we'll log it and could integrate with a database table later
        const feedbackData = {
          id: `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          ...input,
          userId: ctx.user?.id || null,
          userEmail: ctx.user?.email || input.email || null,
          createdAt: new Date(),
          status: 'new' as const,
        };

        // Log the feedback (in production, save to database)
        console.log('[ErrorFeedback] New feedback received:', feedbackData);

        // Send notification to owner if error is blocking
        if (input.isBlocking) {
          try {
            await (ctx as any).notifyOwner({
              title: 'Blocking Error Reported',
              content: `User reported a blocking error: ${input.errorType} on ${input.affectedPage}. Feedback: ${input.feedback}`,
            });
          } catch (error) {
            console.error('[ErrorFeedback] Failed to notify owner:', error);
          }
        }

        return {
          success: true,
          feedbackId: feedbackData.id,
          message: 'Thank you for your feedback',
        };
      } catch (error) {
        console.error('[ErrorFeedback] Error submitting feedback:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to submit feedback',
        });
      }
    }),

  // Get feedback statistics (admin only)
  getStatistics: adminProcedure.query(async ({ ctx }) => {
    try {
      // In production, query from database
      // For now, return placeholder data
      return {
        totalFeedback: 0,
        blockingIssues: 0,
        averageSeverity: 'medium' as const,
        topErrors: [] as Array<{
          errorType: string;
          count: number;
          blockingCount: number;
        }>,
      };
    } catch (error) {
      console.error('[ErrorFeedback] Error getting statistics:', error);
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to get feedback statistics',
      });
    }
  }),

  // Get recent feedback (admin only)
  getRecent: adminProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
        filterBlocking: z.boolean().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        // In production, query from database with pagination
        // For now, return empty array
        return {
          feedback: [] as Array<{
            id: string;
            errorType: string;
            errorMessage: string;
            affectedPage: string;
            feedback: string;
            email?: string;
            isBlocking: boolean;
            severity: string;
            createdAt: string;
          }>,
          total: 0,
        };
      } catch (error) {
        console.error('[ErrorFeedback] Error getting recent feedback:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get feedback',
        });
      }
    }),

  // Mark feedback as resolved (admin only)
  markResolved: adminProcedure
    .input(
      z.object({
        feedbackId: z.string(),
        resolution: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // In production, update database
        console.log('[ErrorFeedback] Marking feedback as resolved:', input.feedbackId);

        return {
          success: true,
          message: 'Feedback marked as resolved',
        };
      } catch (error) {
        console.error('[ErrorFeedback] Error marking feedback as resolved:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to mark feedback as resolved',
        });
      }
    }),
};
