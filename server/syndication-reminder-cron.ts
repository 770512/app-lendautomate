/**
 * Syndication Closing Deadline Reminder Cron
 *
 * Runs daily at 08:00.
 * For each open syndication room whose `closingDeadline` is within the tenant-configured
 * reminder window (default 5 days), sends a reminder email to all participants who have
 * not yet committed (status = "invited" | "reviewing"), prompting them to confirm or decline.
 *
 * De-duplication: skips participants who received a reminder within the last 24 hours.
 * After the run, sends the owner a full HTML digest email summarising the results.
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  dealSyndications,
  syndicationParticipants,
  tenantSettings,
  users,
} from "../drizzle/schema";
import { eq, and, lte, gte, inArray, isNull, or, lt } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";
import { ENV } from "./_core/env";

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

  // ─── Summary tracking ─────────────────────────────────────────────────────
  const summary = {
    roomsProcessed: 0,
    roomsSkipped: 0,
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
        summary.roomsSkipped++;
        continue;
      }
      summary.roomsProcessed++;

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
            or(
              isNull(syndicationParticipants.lastReminderSentAt),
              lt(syndicationParticipants.lastReminderSentAt, dedupeThreshold),
            ),
          )
        );

      if (uncommitted.length === 0) {
        console.log(`[SyndicationReminderCron] Room #${room.id} "${room.roomName}" — all participants committed or recently reminded, skipping.`);
        continue;
      }

      // Track critical rooms (closing within 2 days)
      if (daysLeft <= 2) {
        summary.criticalRooms.push({ name: room.roomName, daysLeft, uncommittedCount: uncommitted.length });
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

      summary.totalRemindersSent += emailsSent;

      // Per-room in-app notification to owner
      try {
        await notifyOwner({
          title: `Syndication Deadline Reminder Sent — ${room.roomName}`,
          content: `Room "${room.roomName}" closes in ${daysLeft} day${daysLeft === 1 ? "" : "s"} (${deadlineStr}). Sent reminders to ${emailsSent} uncommitted participant${emailsSent === 1 ? "" : "s"}.`,
        });
      } catch { /* non-fatal */ }

      console.log(
        `[SyndicationReminderCron] Room #${room.id} "${room.roomName}" — sent ${emailsSent} reminder(s) to uncommitted participants.`
      );
    } catch (err) {
      console.error(`[SyndicationReminderCron] Failed to process room #${room.id}:`, err);
    }
  }

  // ─── Daily Digest Summary Email ───────────────────────────────────────────
  const runDate = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const criticalRowsHtml = summary.criticalRooms.length > 0
    ? summary.criticalRooms.map((r, i) =>
        `<tr style="background:${i % 2 === 0 ? "#fff3cd" : "#fff8e1"}">
          <td style="padding:10px 14px;font-weight:600;color:#92400e">${r.name}</td>
          <td style="padding:10px 14px;color:#b91c1c;font-weight:700">${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"}</td>
          <td style="padding:10px 14px">${r.uncommittedCount} uncommitted</td>
        </tr>`
      ).join("")
    : `<tr><td colspan="3" style="padding:12px 14px;color:#6b7280;text-align:center">No rooms closing within 2 days ✓</td></tr>`;

  const digestHtml = `
    <div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1a1a1a">
      <div style="background:#0f4c81;padding:24px 32px;border-radius:8px 8px 0 0">
        <h1 style="color:#fff;margin:0;font-size:20px">Syndication Reminder — Daily Digest</h1>
        <p style="color:#93c5fd;margin:6px 0 0;font-size:14px">${runDate}</p>
      </div>
      <div style="background:#f9fafb;padding:24px 32px;border-radius:0 0 8px 8px;border:1px solid #e5e7eb">
        <table style="border-collapse:collapse;width:100%;margin-bottom:24px">
          <tr>
            <td style="text-align:center;padding:16px;background:#fff;border:1px solid #e5e7eb;border-radius:6px">
              <div style="font-size:28px;font-weight:700;color:#0f4c81">${summary.roomsProcessed}</div>
              <div style="font-size:12px;color:#6b7280;margin-top:4px">Rooms Processed</div>
            </td>
            <td style="width:12px"></td>
            <td style="text-align:center;padding:16px;background:#fff;border:1px solid #e5e7eb;border-radius:6px">
              <div style="font-size:28px;font-weight:700;color:#059669">${summary.totalRemindersSent}</div>
              <div style="font-size:12px;color:#6b7280;margin-top:4px">Reminders Sent</div>
            </td>
            <td style="width:12px"></td>
            <td style="text-align:center;padding:16px;background:#fff;border:1px solid #e5e7eb;border-radius:6px">
              <div style="font-size:28px;font-weight:700;color:#dc2626">${summary.criticalRooms.length}</div>
              <div style="font-size:12px;color:#6b7280;margin-top:4px">Critical Rooms</div>
            </td>
          </tr>
        </table>
        <p style="font-weight:700;margin:0 0 8px;font-size:15px">
          ${summary.criticalRooms.length > 0 ? "⚠️ Rooms Closing Within 2 Days" : "✅ Rooms Closing Within 2 Days"}
        </p>
        <table style="border-collapse:collapse;width:100%;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden">
          <thead>
            <tr style="background:#f3f4f6">
              <th style="padding:10px 14px;text-align:left;font-size:13px">Room Name</th>
              <th style="padding:10px 14px;text-align:left;font-size:13px">Days Left</th>
              <th style="padding:10px 14px;text-align:left;font-size:13px">Status</th>
            </tr>
          </thead>
          <tbody>${criticalRowsHtml}</tbody>
        </table>
        <p style="color:#6b7280;font-size:12px;margin-top:24px;margin-bottom:0">
          Generated automatically on ${runDate}. Rooms skipped (outside reminder window): ${summary.roomsSkipped}.
        </p>
      </div>
    </div>
  `;

  // Send in-app notification to owner
  try {
    await notifyOwner({
      title: `Syndication Reminder Cron — Daily Digest (${runDate})`,
      content:
        `Processed ${summary.roomsProcessed} room(s), sent ${summary.totalRemindersSent} reminder(s). ` +
        (summary.criticalRooms.length > 0
          ? `${summary.criticalRooms.length} room(s) closing within 2 days: ` +
            summary.criticalRooms.map(r => `"${r.name}" (${r.daysLeft}d)`).join(", ") + "."
          : "No rooms closing within 2 days."),
    });
  } catch { /* non-fatal */ }

  // Send HTML digest email to owner
  try {
    const ownerOpenId = ENV.OWNER_OPEN_ID;
    if (ownerOpenId) {
      const [ownerUser] = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.openId, ownerOpenId))
        .limit(1);
      if (ownerUser?.email) {
        await sendEmail({
          to: ownerUser.email,
          subject: `Syndication Reminder Digest — ${runDate}`,
          html: digestHtml,
        });
        console.log(`[SyndicationReminderCron] Digest email sent to ${ownerUser.email}`);
      }
    }
  } catch (emailErr) {
    console.warn("[SyndicationReminderCron] Failed to send digest email:", emailErr);
  }

  console.log(`[SyndicationReminderCron] Completed run: processed ${summary.roomsProcessed} room(s), sent ${summary.totalRemindersSent} reminder(s).`);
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
