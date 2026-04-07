/**
 * E-Sign Auto-Reminder Cron — Sprint 16
 *
 * Runs every hour and, for each tenant that has `esignAutoReminderEnabled = true`,
 * fires reminder emails to all pending/overdue envelopes if the current UTC hour
 * matches the tenant's configured `esignAutoReminderHour`.
 *
 * Reminder logic mirrors the manual bulkResendReminder procedure so all events
 * are recorded in `esign_reminder_log` with triggeredBy = "auto".
 */
import cron from "node-cron";
import { eq, and, inArray, sql, or, isNull, lt } from "drizzle-orm";
import crypto from "crypto";
import { getDb } from "./db";
import {
  eSignEnvelopes,
  tenantSettings,
  esignReminderLog,
  integrationSettings,
} from "../../drizzle/schema";
import { sendEmail } from "./_core/email";

// ─── Crypto helpers (mirrors esign router) ────────────────────────────────────
const ALGORITHM = "aes-256-gcm";
function deriveKey() {
  const secret = process.env.JWT_SECRET ?? "fallback-dev-secret-32-chars-min!";
  return crypto.createHash("sha256").update(secret).digest();
}
function decrypt(stored: string): string {
  try {
    const [ivHex, tagHex, encHex] = stored.split(":");
    const key = deriveKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}

// ─── Dropbox Sign helpers ─────────────────────────────────────────────────────
async function getDropboxSignKey(tenantId: number): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(integrationSettings)
    .where(
      and(
        eq(integrationSettings.tenantId, tenantId),
        eq(integrationSettings.integrationKey, "dropbox_sign")
      )
    )
    .limit(1);
  if (!rows.length || !rows[0].isEnabled || !rows[0].encryptedValue) return null;
  return decrypt(rows[0].encryptedValue) || null;
}

async function dropboxSignRequest(
  apiKey: string,
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<unknown> {
  const encoded = Buffer.from(`${apiKey}:`).toString("base64");
  const res = await fetch(`https://api.hellosign.com/v3${path}`, {
    method,
    headers: {
      Authorization: `Basic ${encoded}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Dropbox Sign ${method} ${path} → ${res.status}: ${text}`);
  }
  return res.json().catch(() => null);
}

// ─── Core runner ─────────────────────────────────────────────────────────────
export async function runESignAutoReminders(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const nowHour = new Date().getUTCHours();

  // Fetch all tenants with auto-reminder enabled for this UTC hour
  const tenantRows = await db
    .select({
      tenantId: tenantSettings.tenantId,
      overdueDays: tenantSettings.esignOverdueDays,
      reminderHour: tenantSettings.esignAutoReminderHour,
      escalationEnabled: tenantSettings.esignEscalationEnabled,
      escalationAfterReminders: tenantSettings.esignEscalationAfterReminders,
      escalationSubject: tenantSettings.esignEscalationSubject,
      escalationBody: tenantSettings.esignEscalationBody,
    })
    .from(tenantSettings)
    .where(
      and(
        eq(tenantSettings.esignAutoReminderEnabled, true),
        eq(tenantSettings.esignAutoReminderHour, nowHour)
      )
    );

  if (!tenantRows.length) return;

  for (const tenant of tenantRows) {
    const { tenantId, overdueDays, escalationEnabled, escalationAfterReminders, escalationSubject, escalationBody } = tenant;

    // Find all pending envelopes that are overdue for this tenant
    const cutoffDate = new Date(Date.now() - overdueDays * 86400000);

    const now = new Date();
    const overdueEnvelopes = await db
      .select()
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          inArray(eSignEnvelopes.status, ["sent", "delivered"]),
          sql`${eSignEnvelopes.createdAt} <= ${cutoffDate.toISOString().slice(0, 19).replace("T", " ")}`,
          // Skip envelopes that are currently snoozed
          or(
            isNull(eSignEnvelopes.snoozedUntil),
            lt(eSignEnvelopes.snoozedUntil, now)
          )
        )
      )
      .limit(100);

    if (!overdueEnvelopes.length) {
      console.log(`[ESignAutoReminder] Tenant ${tenantId}: no overdue envelopes`);
      continue;
    }

    const apiKey = await getDropboxSignKey(tenantId);

    for (const envelope of overdueEnvelopes) {
      try {
        const signers =
          (envelope.signers as Array<{ name: string; email: string; status: string }>) ?? [];
        const pendingSigners = signers.filter(
          (s) => s.status !== "signed" && s.status !== "completed"
        );

        if (
          apiKey &&
          envelope.externalEnvelopeId &&
          !envelope.externalEnvelopeId.startsWith("sim_")
        ) {
          await dropboxSignRequest(
            apiKey,
            "POST",
            `/signature_request/remind/${envelope.externalEnvelopeId}`,
            { email_address: "" }
          );
        } else {
          for (const signer of pendingSigners) {
            await sendEmail({
              to: signer.email,
              subject: `Reminder: Please sign "${envelope.subject}"`,
              html: `<p>Hi ${signer.name},</p><p>This is an automated reminder that your signature is still required on <strong>${envelope.subject}</strong>. Please sign at your earliest convenience.</p>`,
            });
          }
        }

         // Increment reminderCount and update timestamp
        const newReminderCount = (envelope.reminderCount ?? 0) + 1;
        await db
          .update(eSignEnvelopes)
          .set({ updatedAt: new Date(), reminderCount: newReminderCount })
          .where(eq(eSignEnvelopes.id, envelope.id));
        // Log success
        await db
          .insert(esignReminderLog)
          .values({
            tenantId,
            envelopeId: envelope.id,
            triggeredBy: "auto",
            actorId: null,
            actorName: null,
            success: true,
            envelopeSubject: envelope.subject,
            recipientCount: pendingSigners.length,
          })
          .catch(() => {});
        // Escalation tier: send final-notice email if threshold crossed
        if (
          escalationEnabled &&
          !envelope.escalationSentAt &&
          newReminderCount >= (escalationAfterReminders ?? 3)
        ) {
          const escSubject = escalationSubject ?? `FINAL NOTICE: Signature Required — "${envelope.subject}"`;
          const escBody = escalationBody ??
            `<p>Hi,</p><p>This is a <strong>final notice</strong> that your signature is still required on <strong>${envelope.subject}</strong>. Failure to sign may result in further action. Please sign immediately.</p>`;
          try {
            for (const signer of pendingSigners) {
              await sendEmail({ to: signer.email, subject: escSubject, html: escBody.replace(/\{name\}/g, signer.name) });
            }
            await db
              .update(eSignEnvelopes)
              .set({ escalationSentAt: new Date() })
              .where(eq(eSignEnvelopes.id, envelope.id))
              .catch(() => {});
            console.log(`[ESignAutoReminder] Tenant ${tenantId}: escalation sent for envelope #${envelope.id}`);
          } catch (escErr) {
            console.error(`[ESignAutoReminder] Tenant ${tenantId}: escalation failed for envelope #${envelope.id}: ${escErr}`);
          }
        }
        console.log(
          `[ESignAutoReminder] Tenant ${tenantId}: reminded envelope #${envelope.id} "${envelope.subject}"`
        );
      } catch (err) {
        const errMsg = String(err);
        await db
          .insert(esignReminderLog)
          .values({
            tenantId,
            envelopeId: envelope.id,
            triggeredBy: "auto",
            actorId: null,
            actorName: null,
            success: false,
            errorMessage: errMsg,
            envelopeSubject: envelope.subject,
            recipientCount: 0,
          })
          .catch(() => {});
        console.error(
          `[ESignAutoReminder] Tenant ${tenantId}: failed envelope #${envelope.id}: ${errMsg}`
        );
      }
    }
  }
}

// ─── Cron starter ─────────────────────────────────────────────────────────────
export function startESignAutoReminderCron(): void {
  // Run at the top of every hour
  cron.schedule("5 * * * *", () => void runESignAutoReminders());
  console.log("[ESignAutoReminder] Cron started — runs at the top of every hour");
}
