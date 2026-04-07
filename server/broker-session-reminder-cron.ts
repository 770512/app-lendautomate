/**
 * broker-session-reminder-cron.ts
 *
 * Hourly job that finds broker portal sessions expiring within the next
 * 24 hours and sends a reminder email so brokers can re-authenticate
 * before losing access.
 *
 * A session is eligible for a reminder if ALL of the following are true:
 *   - expiresAt is between NOW and NOW + 24 hours
 *   - reminderSentAt IS NULL (reminder not yet sent)
 *   - The associated broker has an email address
 */
import cron from "node-cron";
import { getDb } from "./db";
import { brokerPortalSessions, brokers, tenants } from "../../drizzle/schema";
import { and, eq, gte, lte, isNull } from "drizzle-orm";
import { sendEmail } from "./_core/email";

export async function sendBrokerSessionReminders(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[BrokerSessionReminderCron] Database unavailable, skipping run.");
    return { sent: 0, skipped: 0 };
  }

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // Find sessions expiring within 24 hours that haven't been reminded yet
  const expiringSessions = await db
    .select({
      sessionId: brokerPortalSessions.id,
      brokerId: brokerPortalSessions.brokerId,
      expiresAt: brokerPortalSessions.expiresAt,
      brokerEmail: brokers.email,
      brokerFirstName: brokers.firstName,
      brokerLastName: brokers.lastName,
      tenantId: brokerPortalSessions.tenantId,
    })
    .from(brokerPortalSessions)
    .innerJoin(brokers, eq(brokerPortalSessions.brokerId, brokers.id))
    .where(
      and(
        gte(brokerPortalSessions.expiresAt, now),
        lte(brokerPortalSessions.expiresAt, in24h),
        isNull(brokerPortalSessions.reminderSentAt)
      )
    );

  let sent = 0;
  let skipped = 0;

  for (const session of expiringSessions) {
    if (!session.brokerEmail) { skipped++; continue; }

    // Get tenant name for branding
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, session.tenantId)).limit(1);
    const tenantName = (tenant as any)?.name ?? "LendAutomate";
    const expiresFormatted = new Date(session.expiresAt).toLocaleString("en-US", {
      month: "short", day: "numeric", year: "numeric",
      hour: "numeric", minute: "2-digit", hour12: true,
    });

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111;margin:0;padding:0;background:#f8f9fb">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:10px;overflow:hidden;border:1px solid #e5e7eb">
    <div style="background:#1e3a5f;padding:28px 32px">
      <h1 style="color:#fff;font-size:20px;margin:0;font-weight:700">${tenantName}</h1>
      <p style="color:#93c5fd;font-size:13px;margin:4px 0 0">Broker Portal</p>
    </div>
    <div style="padding:32px">
      <p style="font-size:15px;color:#374151;margin:0 0 16px">Hi <strong>${session.brokerFirstName}</strong>,</p>
      <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
        Your broker portal session is expiring soon. To continue accessing your deals, commissions, and leaderboard, please log in again before your session expires.
      </p>
      <div style="background:#fef3c7;border:1px solid #fde68a;border-radius:8px;padding:14px 18px;margin-bottom:24px">
        <p style="margin:0;font-size:13px;color:#92400e">
          <strong>Session expires:</strong> ${expiresFormatted}
        </p>
      </div>
      <p style="font-size:13px;color:#6b7280;margin:0 0 8px">
        To log in, visit the broker portal and request a new magic link with your email address.
      </p>
    </div>
    <div style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb">
      <p style="margin:0;font-size:11px;color:#9ca3af;text-align:center">
        This is an automated reminder from ${tenantName}. If you have questions, contact your lending officer.
      </p>
    </div>
  </div>
</body>
</html>`;

    const result = await sendEmail({
      to: session.brokerEmail,
      subject: `Your ${tenantName} broker portal session expires soon`,
      html,
    });

    if (result.sent) {
      // Mark reminder as sent (best-effort — column may not exist on older deployments)
      try {
        await db
          .update(brokerPortalSessions)
          .set({ reminderSentAt: new Date() } as any)
          .where(eq(brokerPortalSessions.id, session.sessionId));
      } catch {
        // Column doesn't exist yet — silently skip
      }
      sent++;
    } else {
      skipped++;
    }
  }

  console.log(`[BrokerSessionReminderCron] Sent ${sent} reminders, skipped ${skipped}`);
  return { sent, skipped };
}

/**
 * Start the cron job — runs every hour at :00.
 */
export function startBrokerSessionReminderCron() {
  cron.schedule("3 * * * *", async () => {
    try {
      await sendBrokerSessionReminders();
    } catch (err) {
      console.error("[BrokerSessionReminderCron] Unexpected error:", err);
    }
  });
  console.log("[BrokerSessionReminderCron] Scheduled (hourly)");
}
