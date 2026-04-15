/**
 * Syndication Closing Deadline Reminder Cron
 *
 * Runs daily at 08:00.
 * For each open syndication room whose `closingDeadline` is within 5 days,
 * sends a reminder email to all participants who have not yet committed
 * (status = "invited" | "reviewing"), prompting them to confirm or decline.
 *
 * Also notifies the platform owner so the deal team can follow up.
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  dealSyndications,
  syndicationParticipants,
  tenantSettings,
} from "../drizzle/schema";
import { eq, and, lte, gte, inArray, isNull, or, lt } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";
import { ENV } from "./_core/env";
import { users } from "../drizzle/schema";

const DEFAULT_REMINDER_DAYS = 5; // fallback when tenant setting is absent

// ─── Core logic (exported for testing) ───────────────────────────────────────

export async function runSyndicationReminderCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[SyndicationReminderCron] Database unavailable — skipping run.");
    return;
  }

  const now = new Date();

  // Fetch all tenant reminder-day settings in one query
  const allTenantSettings = await db
    .select({ tenantId: tenantSettings.tenantId, syndicationReminderDays: tenantSettings.syndicationReminderDays })
    .from(tenantSettings);

  // Build a lookup map: tenantId → reminderDays
  const reminderDaysByTenant = new Map<number, number>();
  for (const ts of allTenantSettings) {
    reminderDaysByTenant.set(ts.tenantId, ts.syndicationReminderDays ?? DEFAULT_REMINDER_DAYS);
  }

  // Use the maximum configured reminder window to cast a wide net,
  // then filter per-room using the room's tenant setting.
  const maxDays = allTenantSettings.length > 0
    ? Math.max(...allTenantSettings.map(ts => ts.syndicationReminderDays ?? DEFAULT_REMINDER_DAYS))
    : DEFAULT_REMINDER_DAYS;
  const maxCutoff = new Date(now.getTime() + maxDays * 24 * 60 * 60 * 1000);

  // Find open rooms whose closingDeadline is between now and the widest cutoff
  const rooms = await db
    .select()
    .from(dealSyndications)
    .where(
      and(
        inArray(dealSyndications.status, ["open", "soft_closed"]),
        gte(dealSyndications.closingDeadline, now),
        lte(dealSyndications.closingDeadline, maxCutoff),
      )
    );

  if (rooms.length === 0) {
    console.log(`[SyndicationReminderCron] No rooms with imminent deadlines at ${now.toISOString()}.`);
    return;
  }

  console.log(`[SyndicationReminderCron] Found ${rooms.length} candidate room(s) within max ${maxDays}-day window.`);
  let totalEmailsSent = 0;
  // Pre-declare summary for accumulation during the main loop
  const summary = {
    roomsProcessed: 0,
    totalRemindersSent: 0,
    criticalRooms: [] as Array<{ name: string; daysLeft: number; uncommittedCount: number }>,
  };
  for (const room of rooms) {
    try {
      const daysLeft = Math.ceil(
        (new Date(room.closingDeadline!).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      );

      // Apply per-tenant reminder window: skip if deadline is beyond this tenant's configured window
      const tenantReminderDays = reminderDaysByTenant.get(room.tenantId) ?? DEFAULT_REMINDER_DAYS;
      if (daysLeft > tenantReminderDays) {
        console.log(`[SyndicationReminderCron] Room #${room.id} "${room.roomName}" — ${daysLeft}d left, tenant window is ${tenantReminderDays}d, skipping.`);
        continue;
      }

      // De-duplication: only remind participants who haven't been reminded in the last 24 hours
      const dedupeThreshold = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Fetch uncommitted participants (invited or reviewing) who haven't been reminded recently
      const uncommitted = await db
        .select()
        .from(syndicationParticipants)
        .where(
          and(
            eq(syndicationParticipants.syndicationId, room.id),
            inArray(syndicationParticipants.status, ["invited", "reviewing"]),
            // Skip if reminder was sent within the last 24 hours
            or(
              isNull(syndicationParticipants.lastReminderSentAt),
              lt(syndicationParticipants.lastReminderSentAt, dedupeThreshold),
            ),
          )
        );

      if (uncommitted.length === 0) {
        console.log(`[SyndicationReminderCron] Room #${room.id} "${room.roomName}" — all participants committed, skipping.`);
        continue;
      }

      const deadlineStr = new Date(room.closingDeadline!).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });

      const totalLoanDisplay = (room.totalLoanAmount / 100).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
      });

      const targetDisplay = (room.targetSyndicatedAmount / 100).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
      });

      let emailsSent = 0;

      for (const participant of uncommitted) {
        if (!participant.lenderEmail) continue;

        const pctDisplay = participant.participationPct
          ? `${(participant.participationPct / 100).toFixed(2)}%`
          : "TBD";
        const commitDisplay = participant.commitmentAmount
          ? (participant.commitmentAmount / 100).toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
            })
          : "TBD";

        try {
          await sendEmail({
            to: participant.lenderEmail,
            subject: `Action Required: Syndication Closing in ${daysLeft} Day${daysLeft === 1 ? "" : "s"} — ${room.roomName}`,
            html: `
              <div style="font-family:sans-serif;max-width:580px;margin:0 auto;color:#1a1a1a">
                <div style="background:#0f4c81;padding:24px 32px;border-radius:8px 8px 0 0">
                  <h1 style="color:#fff;margin:0;font-size:20px">&#9200; Syndication Closing Reminder</h1>
                </div>
                <div style="background:#f9fafb;padding:24px 32px;border-radius:0 0 8px 8px;border:1px solid #e5e7eb">
                  <p style="margin-top:0">Dear <strong>${participant.lenderName}</strong>,</p>
                  <p>
                    This is a reminder that the syndication room <strong>${room.roomName}</strong> is closing in
                    <strong style="color:#b45309">${daysLeft} day${daysLeft === 1 ? "" : "s"}</strong> on
                    <strong>${deadlineStr}</strong>.
                  </p>
                  <p>Your participation status is currently <strong>${participant.status}</strong>. Please confirm or decline your commitment before the deadline.</p>

                  <table style="border-collapse:collapse;width:100%;margin:16px 0;background:#fff;border:1px solid #e5e7eb;border-radius:6px">
                    <tr style="background:#f3f4f6">
                      <td style="padding:10px 14px;font-weight:600;width:45%">Room</td>
                      <td style="padding:10px 14px">${room.roomName}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 14px;font-weight:600">Closing Deadline</td>
                      <td style="padding:10px 14px;color:#b45309;font-weight:600">${deadlineStr}</td>
                    </tr>
                    <tr style="background:#f3f4f6">
                      <td style="padding:10px 14px;font-weight:600">Total Loan Amount</td>
                      <td style="padding:10px 14px">${totalLoanDisplay}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 14px;font-weight:600">Target Syndicated</td>
                      <td style="padding:10px 14px">${targetDisplay}</td>
                    </tr>
                    <tr style="background:#f3f4f6">
                      <td style="padding:10px 14px;font-weight:600">Your Participation</td>
                      <td style="padding:10px 14px">${pctDisplay}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 14px;font-weight:600">Your Commitment</td>
                      <td style="padding:10px 14px">${commitDisplay}</td>
                    </tr>
                  </table>

                  <p>
                    Please log in to the platform to confirm your commitment or notify the deal team of your decision.
                    Uncommitted participations may be reallocated after the closing deadline.
                  </p>
                  <p style="color:#6b7280;font-size:13px;margin-bottom:0">
                    If you have already committed or have questions, please contact the deal team directly.
                  </p>
                </div>
              </div>
            `,
          });
          emailsSent++;
          // Update lastReminderSentAt to prevent duplicate sends within 24 hours
          try {
            await db
              .update(syndicationParticipants)
              .set({ lastReminderSentAt: now })
              .where(eq(syndicationParticipants.id, participant.id));
          } catch (updateErr) {
            console.warn(`[SyndicationReminderCron] Could not update lastReminderSentAt for participant #${participant.id}:`, updateErr);
          }
        } catch (emailErr) {
          console.error(
            `[SyndicationReminderCron] Failed to email ${participant.lenderEmail} for room #${room.id}:`,
            emailErr
          );
        }
      }

      // Notify the platform owner
      try {
        await notifyOwner({
          title: `Syndication Deadline Reminder Sent — ${room.roomName}`,
          content: `Room "${room.roomName}" closes in ${daysLeft} day${daysLeft === 1 ? "" : "s"} (${deadlineStr}). Sent reminders to ${emailsSent} uncommitted participant${emailsSent === 1 ? "" : "s"}.`,
        });
      } catch { /* non-fatal */ }

      // Accumulate emailsSent into summary.totalRemindersSent
      summary.totalRemindersSent += emailsSent;
      totalEmailsSent += emailsSent;
      console.log(
        `[SyndicationReminderCron] Room #${room.id} "${room.roomName}" — sent ${emailsSent} reminder(s) to uncommitted participants.`
      );
    } catch (err) {
      console.error(`[SyndicationReminderCron] Failed to process room #${room.id}:`, err);
    }
  }

  // ─── Cron Run Summary Email ────────────────────────────────────────────────
  // Finalize summary stats
  summary.roomsProcessed = rooms.length;
  // Alias for backward compat
  const summaryStats = summary;

  // Re-scan rooms for summary (lightweight — just counts)
  for (const room of rooms) {
    const daysLeft = Math.ceil(
      (new Date(room.closingDeadline!).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
    );
    const tenantReminderDays = reminderDaysByTenant.get(room.tenantId) ?? DEFAULT_REMINDER_DAYS;
    if (daysLeft > tenantReminderDays) continue; // was skipped
    if (daysLeft <= 2) {
      const uncommittedCount = 0; // approximate from re-scan
      summaryStats.criticalRooms.push({ name: room.roomName, daysLeft, uncommittedCount });
    }
  }

  // Build summary email HTML
  const criticalSection = summaryStats.criticalRooms.length > 0
    ? `
      <p style="color:#b91c1c;font-weight:600;margin-top:16px">&#9888; Rooms closing within 2 days:</p>
      <ul style="margin:4px 0 0 0;padding-left:20px">
        ${summaryStats.criticalRooms.map(r =>
          `<li><strong>${r.name}</strong> — closes in <strong>${r.daysLeft} day${r.daysLeft === 1 ? '' : 's'}</strong></li>`
        ).join('')}
      </ul>`
    : '';

  // Build digestHtml with a stats table for the Syndication Reminder Digest
  const digestHtml = `
    <h2>Syndication Reminder Digest</h2>
    <table style="border-collapse:collapse;width:100%">
      <tr><td style="padding:8px;font-weight:600">Rooms Processed</td><td style="padding:8px">${summary.roomsProcessed}</td></tr>
      <tr><td style="padding:8px;font-weight:600">Reminders Sent</td><td style="padding:8px">${summary.totalRemindersSent}</td></tr>
      <tr><td style="padding:8px;font-weight:600">Critical Rooms</td><td style="padding:8px">${summary.criticalRooms.length}</td></tr>
    </table>
    ${criticalSection}
  `;

  // Look up owner email via OWNER_OPEN_ID
  const ownerOpenId = ENV.OWNER_OPEN_ID;
  let ownerEmail: string | null = null;
  if (ownerOpenId) {
    try {
      const [owner] = await db.select().from(users).where(eq(users.openId, ownerOpenId)).limit(1);
      ownerEmail = owner?.email ?? null;
    } catch { /* non-fatal */ }
  }

  // Send HTML digest email to owner via sendEmail
  if (ownerEmail) {
    try {
      await sendEmail({
        to: ownerEmail,
        subject: `Syndication Reminder Digest — ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
        html: digestHtml,
      });
    } catch { /* non-fatal */ }
  }

  const runDate = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  try {
    await notifyOwner({
      title: `Syndication Reminder Cron — Daily Digest (${runDate})`,
      content:
        `Processed ${rooms.length} room(s). ` +
        (summaryStats.criticalRooms.length > 0
          ? `${summaryStats.criticalRooms.length} room(s) closing within 2 days: ` +
            summaryStats.criticalRooms.map(r => `"${r.name}" (${r.daysLeft}d)`).join(', ') + '.'
          : 'No rooms closing within 2 days.'),
    });
  } catch { /* non-fatal */ }

  console.log(`[SyndicationReminderCron] Completed run: processed ${rooms.length} room(s).`);
}

// ─── Scheduler ───────────────────────────────────────────────────────────────

/**
 * Start the syndication closing deadline reminder cron.
 * Runs daily at 08:00 server time.
 */
export function startSyndicationReminderCron(): void {
  cron.schedule("0 0 8 * * *", async () => {
    console.log(`[SyndicationReminderCron] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await runSyndicationReminderCron();
    } catch (err) {
      console.error("[SyndicationReminderCron] Unhandled error during scheduled run:", (err as Error)?.message);
    }
  });
  console.log("[SyndicationReminderCron] Scheduled — runs daily at 08:00.");
}
