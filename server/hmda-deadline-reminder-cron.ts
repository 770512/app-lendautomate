/**
 * HMDA Filing Deadline Reminder Cron
 * Runs daily at 08:00. When the configured hmdaFilingDeadline is exactly
 * 14 or 7 days away, emails all admin users for that tenant.
 */
import cron from "node-cron";
import { eq, and } from "drizzle-orm";
import { getDb, requireDb } from "./db";
import { tenants, tenantSettings, users } from "../drizzle/schema";
import { sendEmail } from "./_core/email";

async function runHmdaDeadlineReminder() {
  const db = await requireDb();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const allTenants = await db.select({ id: tenants.id }).from(tenants);

  for (const tenant of allTenants) {
    try {
      const settingsRows = await db
        .select()
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenant.id))
        .limit(1);

      const settings = settingsRows[0] as Record<string, unknown> | undefined;
      const deadlineStr = settings?.hmdaFilingDeadline as string | undefined;
      if (!deadlineStr) continue;

      const deadline = new Date(deadlineStr);
      deadline.setHours(0, 0, 0, 0);
      const daysAway = Math.round((deadline.getTime() - today.getTime()) / 86400000);

      if (daysAway !== 14 && daysAway !== 7) continue;

      const adminUsers = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(and(eq(users.tenantId, tenant.id), eq(users.role, "admin")));

      const urgency = daysAway === 7 ? "⚠️ URGENT:" : "📅";
      const subject = `${urgency} HMDA Filing Deadline in ${daysAway} Days — ${deadlineStr}`;

      for (const admin of adminUsers) {
        if (!admin.email) continue;
        await sendEmail({
          to: admin.email,
          subject,
          html: `<p>Hi ${admin.name ?? "Admin"},</p>
<p>This is a reminder that your HMDA filing deadline is <strong>${daysAway === 7 ? "7 days away (URGENT)" : "14 days away"}</strong> on ${deadlineStr}.</p>
<p>Please log in and review the <em>Validation Report</em> tab on the HMDA / LAR page to ensure all records are complete and submitted before the deadline.</p>
<ul>
  <li>Fix any records with errors using the <strong>Fix All Errors</strong> button.</li>
  <li>Download the <strong>Validation Report CSV or PDF</strong> for your compliance records.</li>
  <li>Submit complete records via <strong>Submit to FFIEC</strong>.</li>
</ul>
<p>— Mortgage Automator</p>`,
        });
      }

      console.log(`[HmdaDeadlineReminder] Sent ${daysAway}-day reminder for tenant=${tenant.id} (deadline: ${deadlineStr})`);
    } catch (err) {
      console.error(`[HmdaDeadlineReminder] Error for tenant ${tenant.id}:`, err);
    }
  }
}

export function startHmdaDeadlineReminderCron() {
  // Every day at 08:00 AM
  cron.schedule("0 8 * * *", async () => {
    console.log("[HmdaDeadlineReminder] Running daily deadline reminder check...");
    try {
      await runHmdaDeadlineReminder();
      console.log("[HmdaDeadlineReminder] Done.");
    } catch (err) {
      console.error("[HmdaDeadlineReminder] Fatal error:", err);
    }
  });
  console.log("[HmdaDeadlineReminder] Cron scheduled: daily at 08:00");
}
