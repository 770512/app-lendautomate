/**
 * preset-expiry-reminder-cron.ts
 *
 * Daily job that sends an in-app notification to the owner of any shared
 * filter preset that will expire within the next 3 days, giving them time
 * to renew before it silently disappears from colleagues' views.
 *
 * Runs every day at 09:00 AM server time (after the 02:00 cleanup cron).
 */
import cron from "node-cron";
import { getDb } from "./db";
import { filterPresets } from "../../drizzle/schema";
import { users } from "../../drizzle/schema";
import { and, eq, isNotNull, gte, lte } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

const REMINDER_WINDOW_DAYS = 3;

/**
 * Build a human-readable "expires in N days" label.
 */
function expiresInLabel(expiresAt: Date): string {
  const msLeft = expiresAt.getTime() - Date.now();
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  if (daysLeft <= 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  return `in ${daysLeft} day${daysLeft !== 1 ? "s" : ""}`;
}

/**
 * Build the reminder email HTML for a preset owner.
 */
function buildReminderEmailHtml(opts: {
  ownerName: string;
  presets: Array<{ name: string; page: string; expiresAt: Date }>;
}): string {
  const { ownerName, presets } = opts;
  const rows = presets
    .map(
      (p) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#111827;">${p.name}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#6b7280;text-transform:capitalize;">${p.page}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#d97706;font-weight:600;">${expiresInLabel(p.expiresAt)}</td>
        </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;border:1px solid #e5e7eb;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#0f172a;padding:24px;text-align:left;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;">LendAutomate</span>
          <span style="color:#94a3b8;font-size:13px;margin-left:8px;">Filter Preset Expiry Reminder</span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px 24px 8px;color:#111827;font-size:16px;line-height:1.6;">
          Hi ${ownerName},<br/><br/>
          The following shared filter preset${presets.length !== 1 ? "s" : ""} you own will expire soon.
          Once expired, they will no longer appear in your colleagues' "Shared by Team" section.
          Log in to renew them before they disappear.
        </td></tr>
        <!-- Preset table -->
        <tr><td style="padding:16px 24px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
            <thead>
              <tr style="background:#f8fafc;">
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Preset Name</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Page</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Expires</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </td></tr>
        <!-- CTA -->
        <tr><td style="padding:24px 24px 8px;">
          <a href="#" style="display:inline-block;background:#0f172a;color:#ffffff;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">
            Go to Loans / Deals to Renew
          </a>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:24px;border-top:1px solid #f3f4f6;color:#9ca3af;font-size:12px;">
          This is an automated reminder from LendAutomate. Please do not reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Find presets expiring within the next REMINDER_WINDOW_DAYS days and
 * send a notification + email to each owner.
 */
export async function sendPresetExpiryReminders(): Promise<{ reminded: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[PresetExpiryReminderCron] Database unavailable, skipping run.");
    return { reminded: 0 };
  }

  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  // Fetch shared presets expiring within the window, with owner info
  const rows = await db
    .select({
      id: filterPresets.id,
      name: filterPresets.name,
      page: filterPresets.page,
      expiresAt: filterPresets.expiresAt,
      ownerName: users.name,
      ownerEmail: users.email,
      userId: filterPresets.userId,
    })
    .from(filterPresets)
    .leftJoin(users, eq(filterPresets.userId, users.id))
    .where(
      and(
        eq(filterPresets.isShared, true),
        isNotNull(filterPresets.expiresAt),
        gte(filterPresets.expiresAt, now),
        lte(filterPresets.expiresAt, windowEnd)
      )
    );

  if (rows.length === 0) {
    console.log(`[PresetExpiryReminderCron] No presets expiring within ${REMINDER_WINDOW_DAYS} days.`);
    return { reminded: 0 };
  }

  // Group by owner
  const byOwner = new Map<
    number,
    {
      ownerName: string;
      ownerEmail: string;
      presets: Array<{ name: string; page: string; expiresAt: Date }>;
    }
  >();

  for (const row of rows) {
    if (!row.userId || !row.expiresAt) continue;
    const existing = byOwner.get(row.userId);
    const entry = {
      name: row.name,
      page: row.page,
      expiresAt: row.expiresAt,
    };
    if (existing) {
      existing.presets.push(entry);
    } else {
      byOwner.set(row.userId, {
        ownerName: row.ownerName ?? "Team Member",
        ownerEmail: row.ownerEmail ?? "",
        presets: [entry],
      });
    }
  }

  let reminded = 0;

  for (const [, ownerData] of byOwner) {
    const { ownerName, ownerEmail, presets } = ownerData;
    const presetNames = presets.map((p) => `"${p.name}"`).join(", ");
    const count = presets.length;

    // In-app notification to the platform owner (admin)
    await notifyOwner({
      title: `Preset Expiry Reminder — ${count} preset${count !== 1 ? "s" : ""} expiring soon`,
      content: `${ownerName}'s shared preset${count !== 1 ? "s" : ""} ${presetNames} will expire within ${REMINDER_WINDOW_DAYS} days. They have been notified by email.`,
    });

    // Email to the preset owner
    if (ownerEmail) {
      const result = await sendEmail({
        to: ownerEmail,
        subject: `Reminder: ${count} shared filter preset${count !== 1 ? "s" : ""} expiring soon`,
        html: buildReminderEmailHtml({ ownerName, presets }),
      });
      if (!result.sent) {
        console.warn(
          `[PresetExpiryReminderCron] Failed to send reminder email to ${ownerEmail}: ${result.error}`
        );
      }
    }

    reminded += count;
    console.log(
      `[PresetExpiryReminderCron] Reminded ${ownerName} (${ownerEmail}) about ${count} expiring preset(s).`
    );
  }

  console.log(
    `[PresetExpiryReminderCron] Sent reminders for ${reminded} preset(s) at ${now.toISOString()}.`
  );
  return { reminded };
}

/**
 * Start the preset expiry reminder cron.
 * Runs every day at 09:00 AM server time.
 */
export function startPresetExpiryReminderCron(): void {
  // "0 0 9 * * *" = every day at 09:00:00
  cron.schedule("0 0 9 * * *", async () => {
    console.log(
      `[PresetExpiryReminderCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendPresetExpiryReminders();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[PresetExpiryReminderCron] Unhandled error:", message);
    }
  });
  console.log(
    "[PresetExpiryReminderCron] Scheduled — runs daily at 09:00 AM to remind owners of expiring presets."
  );
}
