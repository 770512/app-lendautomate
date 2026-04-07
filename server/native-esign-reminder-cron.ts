/**
 * Native E-Sign Reminder Cron
 *
 * Runs hourly. For each tenant that has `esignAutoReminderEnabled = true` and
 * whose configured `esignAutoReminderHour` (UTC) matches the current hour, the
 * job:
 *
 *  1. Finds all pending signers on "sent" envelopes.
 *  2. Skips signers who were reminded within `esignMinReminderIntervalHours`.
 *  3. Sends a standard reminder email and updates `lastReminderAt`.
 *  4. If `esignEscalationEnabled` and the signer has already received
 *     `esignEscalationAfterReminders` standard reminders, sends the escalation
 *     email instead (using the tenant-configured subject/body).
 *  5. Logs every send in `nativeAuditEvents`.
 */
import cron from "node-cron";
import { eq, and } from "drizzle-orm";
import { getDb } from "./db";
import {
  nativeSigners,
  nativeEnvelopes,
  nativeAuditEvents,
  tenantSettings,
} from "../../drizzle/schema";
import { sendEmail } from "./_core/email";

// ─── Defaults ─────────────────────────────────────────────────────────────────
const DEFAULT_REMINDER_INTERVAL_HOURS = 48;
const DEFAULT_REMINDER_HOUR_UTC = 9;
const DEFAULT_ESCALATION_AFTER = 3;

// ─── Core runner ──────────────────────────────────────────────────────────────

export async function runNativeEsignReminders(nowOverride?: Date): Promise<{
  remindersSent: number;
  escalationsSent: number;
  skipped: number;
  errors: number;
}> {
  const db = await getDb();
  if (!db) return { remindersSent: 0, escalationsSent: 0, skipped: 0, errors: 0 };

  const now = nowOverride ?? new Date();
  const currentHourUtc = now.getUTCHours();

  // Load all tenant settings in one query
  const allSettings = await db
    .select({
      tenantId: tenantSettings.tenantId,
      autoReminderEnabled: tenantSettings.esignAutoReminderEnabled,
      autoReminderHour: tenantSettings.esignAutoReminderHour,
      intervalHours: tenantSettings.esignMinReminderIntervalHours,
      escalationEnabled: tenantSettings.esignEscalationEnabled,
      escalationAfter: tenantSettings.esignEscalationAfterReminders,
      escalationSubject: tenantSettings.esignEscalationSubject,
      escalationBody: tenantSettings.esignEscalationBody,
      emailFromName: tenantSettings.emailFromName,
      emailFromAddress: tenantSettings.emailFromAddress,
    })
    .from(tenantSettings);

  // Filter to tenants that have auto-reminders enabled AND whose hour matches now
  const eligibleTenants = allSettings.filter((s) => {
    if (!s.autoReminderEnabled) return false;
    const hour = s.autoReminderHour ?? DEFAULT_REMINDER_HOUR_UTC;
    return hour === currentHourUtc;
  });

  if (eligibleTenants.length === 0) {
    return { remindersSent: 0, escalationsSent: 0, skipped: 0, errors: 0 };
  }

  let remindersSent = 0;
  let escalationsSent = 0;
  let skipped = 0;
  let errors = 0;

  for (const settings of eligibleTenants) {
    const intervalMs =
      (settings.intervalHours ?? DEFAULT_REMINDER_INTERVAL_HOURS) * 60 * 60 * 1000;

    // Find all pending signers for this tenant on sent envelopes
    const pendingSigners = await db
      .select({
        id: nativeSigners.id,
        envelopeId: nativeSigners.envelopeId,
        tenantId: nativeSigners.tenantId,
        name: nativeSigners.name,
        email: nativeSigners.email,
        signerToken: nativeSigners.signerToken,
        lastReminderAt: nativeSigners.lastReminderAt,
        envelopeSentAt: nativeEnvelopes.sentAt,
        envelopeTitle: nativeEnvelopes.title,
        envelopeMessage: nativeEnvelopes.message,
      })
      .from(nativeSigners)
      .innerJoin(nativeEnvelopes, eq(nativeSigners.envelopeId, nativeEnvelopes.id))
      .where(
        and(
          eq(nativeSigners.tenantId, settings.tenantId),
          eq(nativeSigners.status, "pending"),
          eq(nativeEnvelopes.status, "sent")
        )
      );

    for (const signer of pendingSigners) {
      // Skip if envelope was sent too recently (not yet overdue for first reminder)
      if (!signer.envelopeSentAt) { skipped++; continue; }
      const sentAt = new Date(signer.envelopeSentAt);
      if (now.getTime() - sentAt.getTime() < intervalMs) { skipped++; continue; }

      // Skip if last reminder was within the interval
      if (signer.lastReminderAt) {
        const lastReminder = new Date(signer.lastReminderAt);
        if (now.getTime() - lastReminder.getTime() < intervalMs) { skipped++; continue; }
      }

      // Count how many standard reminders have already been sent to this signer
      const auditRows = await db
        .select({ id: nativeAuditEvents.id })
        .from(nativeAuditEvents)
        .where(
          and(
            eq(nativeAuditEvents.envelopeId, signer.envelopeId),
            eq(nativeAuditEvents.signerId, signer.id),
            eq(nativeAuditEvents.eventType, "reminder_sent")
          )
        );
      const reminderCount = auditRows.length;

      // Determine whether to send escalation or standard reminder
      const shouldEscalate =
        settings.escalationEnabled &&
        reminderCount >= (settings.escalationAfter ?? DEFAULT_ESCALATION_AFTER);

      const signingLink = `https://app.lendautomate.com/sign/${signer.signerToken}`;
      const fromName = settings.emailFromName ?? "LendAutomate";
      const fromAddress = settings.emailFromAddress ?? undefined;

      try {
        if (shouldEscalate) {
          // ── Escalation email ──────────────────────────────────────────────
          const subject =
            settings.escalationSubject?.replace(/\{\{envelopeTitle\}\}/g, signer.envelopeTitle ?? "") ??
            `Final Notice: Action Required — Please sign "${signer.envelopeTitle}"`;

          const body =
            settings.escalationBody
              ?.replace(/\{\{signerName\}\}/g, signer.name)
              ?.replace(/\{\{envelopeTitle\}\}/g, signer.envelopeTitle ?? "")
              ?.replace(/\{\{signingLink\}\}/g, signingLink) ??
            `<p>Dear ${signer.name},</p>
             <p>This is a <strong>final notice</strong> that the document <strong>"${signer.envelopeTitle}"</strong> is still awaiting your signature.</p>
             <p>Please sign immediately to avoid delays:</p>
             <p><a href="${signingLink}" style="background:#dc2626;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;">Sign Now</a></p>
             <p style="color:#6b7280;font-size:12px;">If you believe you received this in error, please contact your lender.</p>`;

          await sendEmail({
            to: signer.email,
            subject,
            html: body,
            ...(fromAddress ? { from: `${fromName} <${fromAddress}>` } : {}),
          });

          await db
            .update(nativeSigners)
            .set({ lastReminderAt: now })
            .where(eq(nativeSigners.id, signer.id));

          await db.insert(nativeAuditEvents).values({
            envelopeId: signer.envelopeId,
            signerId: signer.id,
            tenantId: signer.tenantId,
            eventType: "reminder_sent",
            description: `Escalation reminder sent to ${signer.name} <${signer.email}> (after ${reminderCount} standard reminders)`,
            metadata: { triggeredBy: "cron", type: "escalation", reminderCount },
          });

          escalationsSent++;
        } else {
          // ── Standard reminder email ───────────────────────────────────────
          await sendEmail({
            to: signer.email,
            subject: `Reminder: Please sign "${signer.envelopeTitle}"`,
            html: `
              <p>Dear ${signer.name},</p>
              <p>This is a friendly reminder that you have a document awaiting your signature:</p>
              <p><strong>${signer.envelopeTitle}</strong></p>
              ${signer.envelopeMessage ? `<p>${signer.envelopeMessage}</p>` : ""}
              <p>
                <a href="${signingLink}" style="background:#2563eb;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;">
                  Sign Document
                </a>
              </p>
              <p style="color:#6b7280;font-size:12px;">
                If you believe you received this in error, please ignore this message.
              </p>
            `,
            ...(fromAddress ? { from: `${fromName} <${fromAddress}>` } : {}),
          });

          await db
            .update(nativeSigners)
            .set({ lastReminderAt: now })
            .where(eq(nativeSigners.id, signer.id));

          await db.insert(nativeAuditEvents).values({
            envelopeId: signer.envelopeId,
            signerId: signer.id,
            tenantId: signer.tenantId,
            eventType: "reminder_sent",
            description: `Automated reminder sent to ${signer.name} <${signer.email}>`,
            metadata: {
              triggeredBy: "cron",
              type: "standard",
              intervalHours: settings.intervalHours ?? DEFAULT_REMINDER_INTERVAL_HOURS,
            },
          });

          remindersSent++;
        }
      } catch (err) {
        console.error(
          `[NativeEsignReminderCron] Failed to send reminder to ${signer.email}:`,
          err
        );
        errors++;
      }
    }
  }

  if (remindersSent > 0 || escalationsSent > 0) {
    console.log(
      `[NativeEsignReminderCron] Sent ${remindersSent} standard + ${escalationsSent} escalation reminder(s). Skipped: ${skipped}. Errors: ${errors}.`
    );
  }

  return { remindersSent, escalationsSent, skipped, errors };
}

// ─── Scheduler ────────────────────────────────────────────────────────────────

export function startNativeEsignReminderCron() {
  // Run every hour at :00 — the runner itself filters by tenant's configured hour
  cron.schedule("10 * * * *", async () => {
    console.log("[NativeEsignReminderCron] Hourly tick — checking eligible tenants...");
    try {
      await runNativeEsignReminders();
    } catch (err) {
      console.error("[NativeEsignReminderCron] Unhandled error:", err);
    }
  });
  console.log("[NativeEsignReminderCron] Scheduled (hourly, tenant-hour-filtered).");
}
