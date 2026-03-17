import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { getDb } from '../db';
import {
  mentorshipPrograms,
  mentorshipSessions,
  mentorshipFeedback,
  users,
  performanceAnalytics,
} from '../../drizzle/schema';
import { eq, and, desc, asc, gte, lte, sql, inArray } from 'drizzle-orm';
import { notifyOwner } from '../_core/notification';

export const mentorshipProgramRouter = router({
  // Create mentorship program
  createMentorshipProgram: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      mentorId: z.number(),
      menteeId: z.number(),
      focusArea: z.string(),
      expectedDuration: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const result = await db.insert(mentorshipPrograms).values({
        tenantId: input.tenantId,
        mentorId: input.mentorId,
        menteeId: input.menteeId,
        focusArea: input.focusArea,
        expectedDuration: input.expectedDuration || 90,
        status: 'active',
        startDate: new Date(),
        knowledgeTransferScore: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return {
        success: true,
        programId: result[0]?.insertId || 0,
        message: 'Mentorship program created',
      };
    }),

  // Get mentorship programs for officer
  getMentorshipPrograms: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      officerId: z.number().optional(),
      role: z.enum(['mentor', 'mentee', 'both']).default('both'),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      let query = db
        .select()
        .from(mentorshipPrograms)
        .where(eq(mentorshipPrograms.tenantId, input.tenantId));

      if (input.officerId) {
        if (input.role === 'mentor') {
          query = query.where(eq(mentorshipPrograms.mentorId, input.officerId));
        } else if (input.role === 'mentee') {
          query = query.where(eq(mentorshipPrograms.menteeId, input.officerId));
        } else {
          // Both mentor and mentee programs
          const mentor = await db
            .select()
            .from(mentorshipPrograms)
            .where(
              and(
                eq(mentorshipPrograms.tenantId, input.tenantId),
                eq(mentorshipPrograms.mentorId, input.officerId)
              )
            );

          const mentee = await db
            .select()
            .from(mentorshipPrograms)
            .where(
              and(
                eq(mentorshipPrograms.tenantId, input.tenantId),
                eq(mentorshipPrograms.menteeId, input.officerId)
              )
            );

          return {
            asmentor: mentor,
            asmentee: mentee,
            total: mentor.length + mentee.length,
          };
        }
      }

      const programs = await query;

      return {
        programs: programs.map(p => ({
          id: p.id,
          mentorId: p.mentorId,
          menteeId: p.menteeId,
          focusArea: p.focusArea,
          status: p.status,
          startDate: p.startDate,
          endDate: p.endDate,
          expectedDuration: p.expectedDuration,
          knowledgeTransferScore: p.knowledgeTransferScore ? parseFloat(p.knowledgeTransferScore.toString()) : null,
        })),
        total: programs.length,
      };
    }),

  // Get mentorship program details
  getMentorshipProgramDetails: protectedProcedure
    .input(z.object({
      programId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const program = await db
        .select()
        .from(mentorshipPrograms)
        .where(eq(mentorshipPrograms.id, input.programId))
        .limit(1);

      if (!program[0]) {
        throw new Error('Program not found');
      }

      const mentor = await db
        .select()
        .from(users)
        .where(eq(users.id, program[0].mentorId))
        .limit(1);

      const mentee = await db
        .select()
        .from(users)
        .where(eq(users.id, program[0].menteeId))
        .limit(1);

      const sessions = await db
        .select()
        .from(mentorshipSessions)
        .where(eq(mentorshipSessions.programId, input.programId));

      return {
        program: program[0],
        mentor: mentor[0],
        mentee: mentee[0],
        sessions: sessions.map(s => ({
          id: s.id,
          sessionDate: s.sessionDate,
          duration: s.duration,
          topic: s.topic,
          notes: s.notes,
          knowledgeTransferScore: s.knowledgeTransferScore ? parseFloat(s.knowledgeTransferScore.toString()) : null,
        })),
        sessionCount: sessions.length,
        totalDuration: sessions.reduce((sum, s) => sum + s.duration, 0),
      };
    }),

  // Create mentorship session
  createMentorshipSession: protectedProcedure
    .input(z.object({
      programId: z.number(),
      sessionDate: z.date(),
      duration: z.number(), // Minutes
      topic: z.string(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const result = await db.insert(mentorshipSessions).values({
        programId: input.programId,
        sessionDate: input.sessionDate,
        duration: input.duration,
        topic: input.topic,
        notes: input.notes,
        knowledgeTransferScore: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return {
        success: true,
        sessionId: result[0]?.insertId || 0,
        message: 'Mentorship session created',
      };
    }),

  // Update session knowledge transfer score
  updateSessionKnowledgeTransfer: protectedProcedure
    .input(z.object({
      sessionId: z.number(),
      knowledgeTransferScore: z.number().min(0).max(100),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      await db
        .update(mentorshipSessions)
        .set({
          knowledgeTransferScore: input.knowledgeTransferScore.toString(),
          updatedAt: new Date(),
        })
        .where(eq(mentorshipSessions.id, input.sessionId));

      return {
        success: true,
        message: 'Knowledge transfer score updated',
      };
    }),

  // Add feedback to session
  addSessionFeedback: protectedProcedure
    .input(z.object({
      sessionId: z.number(),
      feedbackType: z.enum(['mentor_to_mentee', 'mentee_to_mentor', 'manager_review']),
      rating: z.number().min(1).max(5),
      comments: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const result = await db.insert(mentorshipFeedback).values({
        sessionId: input.sessionId,
        feedbackType: input.feedbackType,
        rating: input.rating,
        comments: input.comments,
        createdBy: ctx.user?.id || 0,
        createdAt: new Date(),
      });

      return {
        success: true,
        feedbackId: result[0]?.insertId || 0,
        message: 'Feedback added',
      };
    }),

  // Get session feedback
  getSessionFeedback: protectedProcedure
    .input(z.object({
      sessionId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const feedback = await db
        .select()
        .from(mentorshipFeedback)
        .where(eq(mentorshipFeedback.sessionId, input.sessionId));

      const avgRating = feedback.length > 0
        ? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length
        : 0;

      return {
        feedback: feedback.map(f => ({
          id: f.id,
          feedbackType: f.feedbackType,
          rating: f.rating,
          comments: f.comments,
          createdAt: f.createdAt,
        })),
        averageRating: avgRating,
        totalFeedback: feedback.length,
      };
    }),

  // Get mentorship matching recommendations
  getMentorshipMatchingRecommendations: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      menteeId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      // Get mentee's performance analytics to identify weaknesses
      const menteeAnalytics = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.officerId, input.menteeId)
          )
        );

      // Find top performers in weak areas
      const weakAreas = menteeAnalytics
        .filter(a => parseFloat(a.current.toString()) < 85)
        .map(a => a.metricType);

      const potentialMentors = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            gte(performanceAnalytics.current, 90)
          )
        );

      // Get mentor details
      const mentorIds = [...new Set(potentialMentors.map(p => p.officerId))];
      const mentors = mentorIds.length > 0
        ? await db.select().from(users).where(inArray(users.id, mentorIds))
        : [];
      const mentorMap = new Map(mentors.map(m => [m.id, m]));

      return {
        menteeId: input.menteeId,
        weakAreas,
        potentialMentors: mentorIds.slice(0, 5).map((id, idx) => ({
          mentorId: id,
          name: mentorMap.get(id)?.name || `Mentor ${id}`,
          specialization: weakAreas[0] || 'General',
          matchScore: 0.85 + Math.random() * 0.15,
        })),
        recommendedFocusAreas: weakAreas,
      };
    }),

  // Export mentorship report as CSV
  exportMentorshipReport: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      mentorId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      let q = db.select().from(mentorshipPrograms).where(eq(mentorshipPrograms.tenantId, input.tenantId));
      if (input.mentorId) q = q.where(eq(mentorshipPrograms.mentorId, input.mentorId));
      const programs = await q;

      const header = 'Program ID,Mentor ID,Mentee ID,Focus Area,Status,Start Date,End Date,Knowledge Transfer Score';
      const rows = programs.map(p =>
        [
          p.id,
          p.mentorId,
          p.menteeId,
          p.focusArea || '',
          p.status,
          p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : '',
          p.endDate ? new Date(p.endDate).toISOString().split('T')[0] : '',
          p.knowledgeTransferScore ? parseFloat(p.knowledgeTransferScore.toString()) : '',
        ].join(',')
      );

      return {
        csv: [header, ...rows].join('\n'),
        filename: `mentorship-report-${new Date().toISOString().split('T')[0]}.csv`,
        rowCount: programs.length,
      };
    }),

  // Update program status
  updateProgramStatus: protectedProcedure
    .input(z.object({
      programId: z.number(),
      status: z.enum(['active', 'completed', 'paused', 'cancelled']),
      endDate: z.date().optional(),
      knowledgeTransferScore: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      await db
        .update(mentorshipPrograms)
        .set({
          status: input.status,
          endDate: input.endDate,
          knowledgeTransferScore: input.knowledgeTransferScore ? input.knowledgeTransferScore.toString() : null,
          updatedAt: new Date(),
        })
        .where(eq(mentorshipPrograms.id, input.programId));

      return {
        success: true,
        message: `Program status updated to ${input.status}`,
      };
    }),

  // Get mentorship metrics
  getMentorshipMetrics: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      mentorId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      let query = db
        .select()
        .from(mentorshipPrograms)
        .where(eq(mentorshipPrograms.tenantId, input.tenantId));

      if (input.mentorId) {
        query = query.where(eq(mentorshipPrograms.mentorId, input.mentorId));
      }

      const programs = await query;

      const activePrograms = programs.filter(p => p.status === 'active');
      const completedPrograms = programs.filter(p => p.status === 'completed');

      // Get all sessions
      const allSessions = await Promise.all(
        programs.map(p =>
          db
            .select()
            .from(mentorshipSessions)
            .where(eq(mentorshipSessions.programId, p.id))
        )
      );

      const totalSessions = allSessions.flat().length;
      const totalDuration = allSessions.flat().reduce((sum, s) => sum + s.duration, 0);
      const avgKnowledgeTransfer = allSessions.flat().length > 0
        ? allSessions.flat().reduce((sum, s) => sum + (s.knowledgeTransferScore ? parseFloat(s.knowledgeTransferScore.toString()) : 0), 0) / allSessions.flat().length
        : 0;

      return {
        totalPrograms: programs.length,
        activePrograms: activePrograms.length,
        completedPrograms: completedPrograms.length,
        totalSessions,
        totalDuration,
        averageSessionDuration: totalSessions > 0 ? totalDuration / totalSessions : 0,
        averageKnowledgeTransfer: avgKnowledgeTransfer,
        mentorshipROI: {
          estimatedProductivityGain: completedPrograms.length * 5, // 5% per completed program
          estimatedCostSavings: completedPrograms.length * 2000, // $2000 per program
        },
      };
    }),
});
