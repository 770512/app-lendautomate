/**
 * Mentorship Session Reminder Cron
 *
 * Runs hourly. For each upcoming mentorship session whose sessionDate falls
 * within a 23–25 hour window from now, sends a reminder notification to the
 * platform owner (who can relay to mentor and mentee) and marks reminderSentAt
 * so the reminder is never sent twice.
 *
 * The 2-hour window (23h–25h) tolerates hourly cron jitter while ensuring
 * every session receives exactly one reminder approximately 24 hours before
 * it starts.
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  mentorshipSessions,
  mentorshipPrograms,
  users,
} from "../../drizzle/schema";
import { and, eq, gte, lte, isNull } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

export async function sendMentorshipReminders(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[MentorshipReminderCron] Database unavailable, skipping run.");
    return { sent: 0, skipped: 0 };
  }

  const now = new Date();
  // Reminder window: sessions between 23 h and 25 h from now
  const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const windowEnd   = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  // Fetch sessions in the window that haven't been reminded yet.
  // Join mentorshipPrograms to get mentor/mentee IDs, and users to get mentor name.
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
    console.log("[MentorshipReminderCron] No sessions requiring reminders.");
    return { sent: 0, skipped: 0 };
  }

  let sent = 0;
  let skipped = 0;

  for (const session of sessions) {
    try {
      const sessionDateStr = new Date(session.sessionDate).toLocaleString("en-US", {
        weekday:      "long",
        month:        "long",
        day:          "numeric",
        year:         "numeric",
        hour:         "2-digit",
        minute:       "2-digit",
        timeZoneName: "short",
      });

      const notificationContent =
        `A mentorship session is scheduled in approximately 24 hours.\n\n` +
        `Topic: ${session.topic}\n` +
        `Date: ${sessionDateStr}\n` +
        `Duration: ${session.duration} minutes\n` +
        `Mentor ID: ${session.mentorId} (${session.mentorName ?? "Unknown"})\n` +
        `Mentee ID: ${session.menteeId}\n` +
        `Program ID: ${session.programId}\n\n` +
        `Both participants should review any pre-session materials before the meeting.`;

      await notifyOwner({
        title:   `Mentorship Session Reminder — ${session.topic}`,
        content: notificationContent,
      });

      // Mark the session so the reminder is never sent again
      await db
        .update(mentorshipSessions)
        .set({ reminderSentAt: now, updatedAt: now })
        .where(eq(mentorshipSessions.id, session.sessionId));

      console.log(`[MentorshipReminderCron] Reminder sent for session ${session.sessionId}.`);
      sent++;
    } catch (err) {
      console.error(`[MentorshipReminderCron] Failed for session ${session.sessionId}:`, err);
      skipped++;
    }
  }

  console.log(`[MentorshipReminderCron] Sent ${sent} reminders, skipped ${skipped}.`);
  return { sent, skipped };
}

/**
 * Start the cron job — runs every hour at :00.
 */
export function startMentorshipReminderCron() {
  cron.schedule("9 * * * *", async () => {
    try {
      await sendMentorshipReminders();
    } catch (err) {
      console.error("[MentorshipReminderCron] Unexpected error:", err);
    }
  });
  console.log("[MentorshipReminderCron] Scheduled (hourly)");
}
