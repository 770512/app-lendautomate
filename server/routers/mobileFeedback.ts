import { protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const mobileFeedbackRouter = {
  submitFeedback: protectedProcedure
    .input(
      z.object({
        type: z.enum(['bug', 'feature_request', 'performance_issue', 'general_feedback']),
        title: z.string().min(5).max(200),
        description: z.string().min(10).max(5000),
        screenshots: z.array(z.string()).optional(),
        deviceInfo: z.object({
          model: z.string(),
          osVersion: z.string(),
          appVersion: z.string(),
        }),
        userEmail: z.string().email(),
        userId: z.string(),
        timestamp: z.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Store feedback in database
        // This would typically be stored in a feedback table
        console.log('Feedback submitted:', {
          type: input.type,
          title: input.title,
          userId: ctx.user.id,
          timestamp: new Date(input.timestamp),
        });

        // Send notification to admin
        await (ctx as any).notifyOwner({
          title: `New ${input.type.replace(/_/g, ' ')} from ${input.userEmail}`,
          content: `${input.title}\n\n${input.description}`,
        });

        return { success: true, message: 'Feedback submitted successfully' };
      } catch (error) {
        console.error('Failed to submit feedback:', error);
        throw new Error('Failed to submit feedback');
      }
    }),

  getFeedbackHistory: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ input, ctx }) => {
      try {
        // Fetch user's feedback history from database
        // This is a placeholder implementation
        return [];
      } catch (error) {
        console.error('Failed to fetch feedback history:', error);
        return [];
      }
    }),

  trackFeatureUsage: protectedProcedure
    .input(
      z.object({
        featureName: z.string(),
        duration: z.number(),
        timestamp: z.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Track feature usage analytics
        console.log('Feature usage tracked:', {
          feature: input.featureName,
          duration: input.duration,
          userId: ctx.user.id,
        });

        return { success: true };
      } catch (error) {
        console.error('Failed to track feature usage:', error);
        throw new Error('Failed to track feature usage');
      }
    }),
};
