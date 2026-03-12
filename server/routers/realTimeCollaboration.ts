import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const realTimeCollaborationRouter = router({
  // Create collaboration session for violation
  createCollaborationSession: protectedProcedure
    .input(
      z.object({
        violationId: z.string(),
        loanId: z.string(),
        title: z.string(),
        description: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        sessionId: 'collab-' + Math.random().toString(36).substr(2, 9),
        violationId: input.violationId,
        loanId: input.loanId,
        title: input.title,
        createdBy: ctx.user.name,
        createdAt: new Date(),
        participants: [{ id: ctx.user.id, name: ctx.user.name, role: 'creator' }],
        status: 'active',
      };
    }),

  // Tag colleague for review
  tagColleagueForReview: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        colleagueId: z.string(),
        priority: z.enum(['low', 'medium', 'high', 'critical']),
        message: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        sessionId: input.sessionId,
        taggedColleague: {
          id: input.colleagueId,
          name: 'Jane Smith',
          email: 'jane.smith@lendautomate.com',
        },
        priority: input.priority,
        message: input.message,
        taggedAt: new Date(),
        taggedBy: ctx.user.name,
        notificationSent: true,
      };
    }),

  // Add comment to collaboration session
  addComment: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        content: z.string(),
        mentions: z.array(z.string()).optional(),
        attachments: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        commentId: 'comment-' + Math.random().toString(36).substr(2, 9),
        sessionId: input.sessionId,
        content: input.content,
        author: ctx.user.name,
        authorId: ctx.user.id,
        mentions: input.mentions || [],
        attachments: input.attachments || [],
        createdAt: new Date(),
        reactions: [],
      };
    }),

  // Get collaboration session details
  getCollaborationSession: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        session: {
          id: input.sessionId,
          violationId: 'viol-001',
          loanId: 'LOAN-2024-001',
          title: 'Missing TRID Disclosure',
          description: 'Borrower did not receive TRID disclosure prior to inspection',
          createdBy: 'John Doe',
          createdAt: new Date(Date.now() - 3600000),
          status: 'active',
          participants: [
            { id: 'user-001', name: 'John Doe', role: 'creator', joinedAt: new Date(Date.now() - 3600000) },
            { id: 'user-002', name: 'Jane Smith', role: 'reviewer', joinedAt: new Date(Date.now() - 1800000) },
            { id: 'user-003', name: 'Mike Johnson', role: 'participant', joinedAt: new Date(Date.now() - 600000) },
          ],
          comments: [
            {
              id: 'comment-001',
              author: 'John Doe',
              authorId: 'user-001',
              content: 'Found missing TRID disclosure during field inspection',
              createdAt: new Date(Date.now() - 3600000),
              reactions: [{ emoji: '👍', count: 2 }],
            },
            {
              id: 'comment-002',
              author: 'Jane Smith',
              authorId: 'user-002',
              content: '@John Doe - I can help with remediation. Borrower should sign immediately.',
              createdAt: new Date(Date.now() - 1800000),
              reactions: [],
            },
          ],
          taggedReviewers: [
            { id: 'user-002', name: 'Jane Smith', priority: 'high', status: 'pending' },
          ],
        },
      };
    }),

  // Get collaboration sessions for user
  getUserCollaborationSessions: protectedProcedure
    .input(z.object({ status: z.enum(['active', 'resolved', 'all']).default('active') }))
    .query(async ({ ctx, input }) => {
      return {
        sessions: [
          {
            id: 'collab-001',
            violationId: 'viol-001',
            loanId: 'LOAN-2024-001',
            title: 'Missing TRID Disclosure',
            status: 'active',
            createdBy: 'John Doe',
            createdAt: new Date(Date.now() - 3600000),
            participantCount: 3,
            commentCount: 5,
            unreadComments: 2,
            priority: 'high',
          },
          {
            id: 'collab-002',
            violationId: 'viol-002',
            loanId: 'LOAN-2024-002',
            title: 'Fair Lending Concern',
            status: 'active',
            createdBy: 'Jane Smith',
            createdAt: new Date(Date.now() - 7200000),
            participantCount: 4,
            commentCount: 8,
            unreadComments: 1,
            priority: 'critical',
          },
          {
            id: 'collab-003',
            violationId: 'viol-003',
            loanId: 'LOAN-2024-003',
            title: 'Disclosure Error',
            status: 'resolved',
            createdBy: 'Mike Johnson',
            createdAt: new Date(Date.now() - 86400000),
            participantCount: 2,
            commentCount: 3,
            unreadComments: 0,
            priority: 'medium',
          },
        ],
        total: 3,
        activeCount: 2,
        resolvedCount: 1,
      };
    }),

  // Add reaction to comment
  addCommentReaction: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        commentId: z.string(),
        emoji: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        commentId: input.commentId,
        emoji: input.emoji,
        count: 3,
        addedBy: ctx.user.name,
      };
    }),

  // Resolve collaboration session
  resolveCollaborationSession: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        resolution: z.string(),
        resolutionType: z.enum(['resolved', 'escalated', 'deferred']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        sessionId: input.sessionId,
        status: input.resolutionType,
        resolution: input.resolution,
        resolvedBy: ctx.user.name,
        resolvedAt: new Date(),
      };
    }),

  // Get real-time activity feed
  getActivityFeed: protectedProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      return {
        activities: [
          {
            id: 'activity-001',
            type: 'comment_added',
            actor: 'John Doe',
            action: 'commented on',
            target: 'Missing TRID Disclosure',
            timestamp: new Date(Date.now() - 300000),
            sessionId: 'collab-001',
          },
          {
            id: 'activity-002',
            type: 'colleague_tagged',
            actor: 'Jane Smith',
            action: 'tagged',
            target: 'Mike Johnson',
            timestamp: new Date(Date.now() - 600000),
            sessionId: 'collab-002',
          },
          {
            id: 'activity-003',
            type: 'session_resolved',
            actor: 'Mike Johnson',
            action: 'resolved',
            target: 'Disclosure Error',
            timestamp: new Date(Date.now() - 1800000),
            sessionId: 'collab-003',
          },
          {
            id: 'activity-004',
            type: 'session_created',
            actor: 'John Doe',
            action: 'created collaboration session for',
            target: 'Fair Lending Concern',
            timestamp: new Date(Date.now() - 3600000),
            sessionId: 'collab-004',
          },
        ],
        total: 4,
      };
    }),

  // Get collaboration notifications
  getCollaborationNotifications: protectedProcedure.query(async ({ ctx }) => {
    return {
      notifications: [
        {
          id: 'notif-001',
          type: 'tagged_for_review',
          title: 'You were tagged for review',
          message: 'John Doe tagged you on Missing TRID Disclosure',
          sessionId: 'collab-001',
          read: false,
          timestamp: new Date(Date.now() - 300000),
        },
        {
          id: 'notif-002',
          type: 'new_comment',
          title: 'New comment on your session',
          message: 'Jane Smith commented on Fair Lending Concern',
          sessionId: 'collab-002',
          read: false,
          timestamp: new Date(Date.now() - 600000),
        },
        {
          id: 'notif-003',
          type: 'session_resolved',
          title: 'Collaboration session resolved',
          message: 'Mike Johnson resolved Disclosure Error',
          sessionId: 'collab-003',
          read: true,
          timestamp: new Date(Date.now() - 1800000),
        },
      ],
      unreadCount: 2,
    };
  }),

  // Mark notification as read
  markNotificationAsRead: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        notificationId: input.notificationId,
        read: true,
      };
    }),

  // Get collaboration statistics
  getCollaborationStats: protectedProcedure.query(async ({ ctx }) => {
    return {
      stats: {
        totalSessions: 45,
        activeSessions: 12,
        resolvedSessions: 33,
        totalComments: 234,
        totalParticipants: 18,
        avgResolutionTime: 4.5,
        topCollaborators: [
          { name: 'John Doe', sessions: 15, comments: 67 },
          { name: 'Jane Smith', sessions: 12, comments: 54 },
          { name: 'Mike Johnson', sessions: 10, comments: 43 },
        ],
      },
    };
  }),

  // Export collaboration session
  exportCollaborationSession: protectedProcedure
    .input(z.object({ sessionId: z.string(), format: z.enum(['pdf', 'csv', 'json']) }))
    .query(async ({ ctx, input }) => {
      return {
        exportId: 'export-' + Math.random().toString(36).substr(2, 9),
        sessionId: input.sessionId,
        format: input.format,
        fileSize: 2500000,
        downloadUrl: 'https://storage.example.com/exports/collaboration.pdf',
        expiresAt: new Date(Date.now() + 604800000),
      };
    }),

  // Get collaboration history for violation
  getViolationCollaborationHistory: protectedProcedure
    .input(z.object({ violationId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        violationId: input.violationId,
        collaborationHistory: [
          {
            sessionId: 'collab-001',
            createdAt: new Date(Date.now() - 86400000),
            createdBy: 'John Doe',
            status: 'resolved',
            participantCount: 3,
            commentCount: 8,
            resolution: 'Borrower signed missing disclosure',
          },
        ],
        totalSessions: 1,
      };
    }),
});
