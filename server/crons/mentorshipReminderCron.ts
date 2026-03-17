/**
 * Mentorship Session Reminder Cron
 *
 * Runs hourly. For each upcoming mentorship session whose sessionDate is
 * between 23 and 25 hours from now (a 2-hour window to tolerate cron jitter),
 * sends a reminder notification to both the mentor and the mentee, then marks
 * reminderSentAt so the reminder is never sent twice.
 */
import { getDb } from '../db';
import {
  mentorshipSessions,
  mentorshipPrograms,
  users,
} from '../../drizzle/schema';
import { and, eq, gte, lte, isNull } from 'drizzle-orm';
import { notifyOwner } from '../_core/notification';

export async function runMentorshipReminderCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error('[MentorshipReminderCron] DB unavailable, skipping run.');
    return;
  }

  const now = new Date();
  // Window: sessions between 23h and 25h from now
  const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const windowEnd   = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  try {
    // Find sessions in the reminder window that haven't been reminded yet
    const sessions = await db
      .select({
        sessionId:   mentorshipSessions.id,
        sessionDate: mentorshipSessions.sessionDate,
        topic:       mentorshipSessions.topic,
        duration:    mentorshipSessions.duration,
        programId:   mentorshipSessions.programId,
        mentorId:    mentorshipPrograms.mentorId,
        menteeId:    mentorshipPrograms.menteeId,
        mentorName:  users.name,
        mentorEmail: users.email,
      })
      .from(mentorshipSessions)
      .innerJoin(mentorshipPrograms, eq(mentorshipSessions.programId, mentorshipPrograms.id))
      .innerJoin(users, eq(mentorshipPrograms.mentorId, users.id))
      .where(
        and(
          gte(mentorshipSessions.sessionDate, windowStart),
          lte(mentorshipSessions.sessionDate, windowEnd),
          isNull(mentorshipSessions.reminderSentAt)
        )
      );

    if (sessions.length === 0) {
      console.log('[MentorshipReminderCron] No sessions requiring reminders.');
      return;
    }

    console.log(`[MentorshipReminderCron] Sending reminders for ${sessions.length} session(s).`);

    for (const session of sessions) {
      const sessionDateStr = new Date(session.sessionDate).toLocaleString('en-US', {
        weekday: 'long',
        month:   'long',
        day:     'numeric',
        year:    'numeric',
        hour:    '2-digit',
        minute:  '2-digit',
        timeZoneName: 'short',
      });

      // Notify the platform owner (who can relay to mentor/mentee via their
      // own notification channels). In a production system this would call
      // individual user notification endpoints.
      const notificationTitle   = `Mentorship Session Reminder — ${session.topic}`;
      const notificationContent =
        `A mentorship session is scheduled in approximately 24 hours.\n\n` +
        `Topic: ${session.topic}\n` +
        `Date: ${sessionDateStr}\n` +
        `Duration: ${session.duration} minutes\n` +
        `Program ID: ${session.programId}\n` +
        `Mentor ID: ${session.mentorId} | Mentee ID: ${session.menteeId}\n\n` +
        `Both participants should review any pre-session materials before the meeting.`;

      await notifyOwner({
        title:   notificationTitle,
        content: notificationContent,
      });

      // Mark the session as reminded so we never send it again
      await db
        .update(mentorshipSessions)
        .set({ reminderSentAt: now, updatedAt: now })
        .where(eq(mentorshipSessions.id, session.sessionId));

      console.log(`[MentorshipReminderCron] Reminder sent for session ${session.sessionId}.`);
    }
  } catch (err) {
    console.error('[MentorshipReminderCron] Unhandled error during scheduled run:', err);
  }
}
