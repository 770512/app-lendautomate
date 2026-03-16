/**
 * Native E-Sign Reminder Cron
 *
 * Runs daily at 09:00 UTC. For each tenant, finds all native envelope signers
 * who are still pending and whose envelope was sent more than
 * `esignMinReminderIntervalHours` hours ago (default 48h) without a reminder
 * being sent in that window. Sends a reminder email and logs the event in
 * native_audit_events.
 */
import cron from "node-cron";
import { eq, and, lt, or, isNull, inArray } from "drizzle-orm";
import { getDb } from "./db";
import {
  nativeSigners,
  nativeEnvelopes,
  nativeAuditEvents,
  tenantSettings,
} from "../drizzle/schema";
import { sendEmail } from "./_core/email";

const DEFAULT_REMINDER_INTERVAL_HOURS = 48;

async function runNativeEsignReminders() {
  const db = await getDb();
  if (!db) return;

  // Get all tenants with their reminder interval setting
  const settings = await db
    .select({
      tenantId: tenantSettings.tenantId,
      intervalHours: tenantSettings.esignMinReminderIntervalHours,
    })
    .from(tenantSettings);

  const intervalByTenant = new Map<number, number>(
    settings.map((s) => [
      s.tenantId,
      s.intervalHours ?? DEFAULT_REMINDER_INTERVAL_HOURS,
    ])
  );

  // Find all pending signers whose envelope is in "sent" status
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
        eq(nativeSigners.status, "pending"),
        eq(nativeEnvelopes.status, "sent")
      )
    );

  const now = new Date();
  let remindersSent = 0;

  for (const signer of pendingSigners) {
    const intervalHours =
      intervalByTenant.get(signer.tenantId) ?? DEFAULT_REMINDER_INTERVAL_HOURS;
    const intervalMs = intervalHours * 60 * 60 * 1000;

    // Check if envelope was sent long enough ago
    if (!signer.envelopeSentAt) continue;
    const sentAt = new Date(signer.envelopeSentAt);
    if (now.getTime() - sentAt.getTime() < intervalMs) continue;

    // Check if last reminder was sent within the interval
    if (signer.lastReminderAt) {
      const lastReminder = new Date(signer.lastReminderAt);
      if (now.getTime() - lastReminder.getTime() < intervalMs) continue;
    }

    // Build signing URL (use a generic origin placeholder — the token is the key)
    const signingLink = `https://app.lendautomate.com/sign/${signer.signerToken}`;

    // Send reminder email
    try {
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
      });

      // Update lastReminderAt on the signer
      await db
        .update(nativeSigners)
        .set({ lastReminderAt: now })
        .where(eq(nativeSigners.id, signer.id));

      // Log in native_audit_events
      await db.insert(nativeAuditEvents).values({
        envelopeId: signer.envelopeId,
        signerId: signer.id,
        tenantId: signer.tenantId,
        eventType: "reminder_sent",
        description: `Automated reminder sent to ${signer.name} <${signer.email}>`,
        metadata: { triggeredBy: "cron", intervalHours },
      });

      remindersSent++;
    } catch (err) {
      console.error(
        `[NativeEsignReminderCron] Failed to send reminder to ${signer.email}:`,
        err
      );
    }
  }

  if (remindersSent > 0) {
    console.log(
      `[NativeEsignReminderCron] Sent ${remindersSent} reminder(s).`
    );
  }
}

export function startNativeEsignReminderCron() {
  // Run daily at 09:00 UTC
  cron.schedule("0 9 * * *", async () => {
    console.log("[NativeEsignReminderCron] Running...");
    try {
      await runNativeEsignReminders();
    } catch (err) {
      console.error("[NativeEsignReminderCron] Error:", err);
    }
  });
  console.log("[NativeEsignReminderCron] Scheduled (daily at 09:00 UTC).");
}
