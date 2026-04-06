import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { z } from "zod";
import { notifyOwner } from "../_core/notification";
// Email sending utility - to be implemented

/**
 * Feedback response status enum
 */
export enum FeedbackResponseStatus {
  PENDING = "pending",
  IN_PROGRESS = "in_progress",
  RESOLVED = "resolved",
  WONT_FIX = "wont_fix",
  DUPLICATE = "duplicate",
}

/**
 * Feedback responses router - handles admin responses to user feedback
 */
export const feedbackResponsesRouter = router({
  /**
   * Submit a response to user feedback
   */
  submitResponse: adminProcedure
    .input(
      z.object({
        feedbackId: z.string(),
        status: z.enum([
          FeedbackResponseStatus.PENDING,
          FeedbackResponseStatus.IN_PROGRESS,
          FeedbackResponseStatus.RESOLVED,
          FeedbackResponseStatus.WONT_FIX,
          FeedbackResponseStatus.DUPLICATE,
        ]),
        resolutionNotes: z.string().min(1, "Resolution notes are required"),
        internalNotes: z.string().optional(),
        userEmail: z.string().email(),
        userName: z.string(),
        errorMessage: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Store response in memory (in production, would save to database)
        const response = {
          id: `response-${Date.now()}`,
          feedbackId: input.feedbackId,
          status: input.status,
          resolutionNotes: input.resolutionNotes,
          internalNotes: input.internalNotes,
          respondedBy: ctx.user.id,
          respondedAt: new Date(),
          createdAt: new Date(),
        };

        // Send email notification to user
        const emailSent = await sendFeedbackResponseEmail({
          userEmail: input.userEmail,
          userName: input.userName,
          status: input.status,
          resolutionNotes: input.resolutionNotes,
          errorMessage: input.errorMessage,
        });

        // Notify owner of response submission
        if (emailSent) {
          await notifyOwner({
            title: "Feedback Response Sent",
            content: `Response sent to ${input.userName} regarding error: ${input.errorMessage.substring(0, 50)}...`,
          });
        }

        return {
          success: true,
          response,
          emailSent,
        };
      } catch (error) {
        console.error("Error submitting feedback response:", error);
        throw new Error("Failed to submit feedback response");
      }
    }),

  /**
   * Update feedback status
   */
  updateStatus: adminProcedure
    .input(
      z.object({
        feedbackId: z.string(),
        status: z.enum([
          FeedbackResponseStatus.PENDING,
          FeedbackResponseStatus.IN_PROGRESS,
          FeedbackResponseStatus.RESOLVED,
          FeedbackResponseStatus.WONT_FIX,
          FeedbackResponseStatus.DUPLICATE,
        ]),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Update status in database (in production)
        return {
          success: true,
          feedbackId: input.feedbackId,
          newStatus: input.status,
          updatedAt: new Date(),
        };
      } catch (error) {
        console.error("Error updating feedback status:", error);
        throw new Error("Failed to update feedback status");
      }
    }),

  /**
   * Get feedback response history
   */
  getResponseHistory: protectedProcedure
    .input(
      z.object({
        feedbackId: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        // Fetch response history from database (in production)
        return {
          feedbackId: input.feedbackId,
          responses: [],
          totalResponses: 0,
        };
      } catch (error) {
        console.error("Error fetching response history:", error);
        throw new Error("Failed to fetch response history");
      }
    }),

  /**
   * Get all feedback with responses
   */
  getFeedbackWithResponses: adminProcedure
    .input(
      z.object({
        status: z.enum([
          FeedbackResponseStatus.PENDING,
          FeedbackResponseStatus.IN_PROGRESS,
          FeedbackResponseStatus.RESOLVED,
          FeedbackResponseStatus.WONT_FIX,
          FeedbackResponseStatus.DUPLICATE,
        ]).optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      try {
        // Fetch feedback with responses from database (in production)
        return {
          feedback: [],
          total: 0,
          limit: input.limit,
          offset: input.offset,
        };
      } catch (error) {
        console.error("Error fetching feedback with responses:", error);
        throw new Error("Failed to fetch feedback with responses");
      }
    }),

  /**
   * Mark feedback as resolved
   */
  markAsResolved: adminProcedure
    .input(
      z.object({
        feedbackId: z.string(),
        resolutionNotes: z.string(),
        userEmail: z.string().email(),
        userName: z.string(),
        errorMessage: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Send resolution email to user
        const emailSent = await sendFeedbackResponseEmail({
          userEmail: input.userEmail,
          userName: input.userName,
          status: FeedbackResponseStatus.RESOLVED,
          resolutionNotes: input.resolutionNotes,
          errorMessage: input.errorMessage,
        });

        return {
          success: true,
          feedbackId: input.feedbackId,
          status: FeedbackResponseStatus.RESOLVED,
          emailSent,
          resolvedAt: new Date(),
        };
      } catch (error) {
        console.error("Error marking feedback as resolved:", error);
        throw new Error("Failed to mark feedback as resolved");
      }
    }),
});

/**
 * Send feedback response email to user
 */
async function sendFeedbackResponseEmail({
  userEmail,
  userName,
  status,
  resolutionNotes,
  errorMessage,
}: {
  userEmail: string;
  userName: string;
  status: string;
  resolutionNotes: string;
  errorMessage: string;
}): Promise<boolean> {
  try {
    const statusLabels: Record<string, string> = {
      pending: "Pending",
      in_progress: "In Progress",
      resolved: "Resolved",
      wont_fix: "Won't Fix",
      duplicate: "Duplicate",
    };

    const subject = `Update on Your Error Report: ${statusLabels[status] || status}`;

    const htmlContent = `
      <h2>Thank you for reporting this issue!</h2>
      <p>Hi ${userName},</p>
      
      <p>We've received and reviewed your error report regarding:</p>
      <blockquote style="background-color: #f5f5f5; padding: 10px; border-left: 4px solid #007bff;">
        ${errorMessage}
      </blockquote>
      
      <h3>Status: <span style="color: #007bff;">${statusLabels[status] || status}</span></h3>
      
      <h4>Resolution Notes:</h4>
      <p>${resolutionNotes}</p>
      
      <p>If you have any questions or need further assistance, please don't hesitate to reach out.</p>
      
      <p>Best regards,<br/>The Support Team</p>
    `;

    // In production, use the sendEmail utility
    // For now, log the email
    console.log(`[Email] Sending feedback response to ${userEmail}:`, {
      subject,
      status,
      resolutionNotes,
    });

    return true;
  } catch (error) {
    console.error("Error sending feedback response email:", error);
    return false;
  }
}
