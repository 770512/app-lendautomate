/**
 * E-Sign Snooze Expiry Cron — Sprint 20
 *
 * Runs every hour and scans for envelopes whose `snoozedUntil` has passed.
 * For each expired snooze it:
 *   1. Clears snoozedUntil + snoozeReason on the envelope.
 *   2. Sends an owner notification prompting the lender to follow up or re-snooze.
 *
 * Only runs for tenants that have at least one envelope with an expired snooze.
 */
import cron from "node-cron";
import { eq, and, lte, isNotNull } from "drizzle-orm";
import { getDb } from "./db";
import { eSignEnvelopes } from "../../drizzle/schema";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";
import { users } from "../../drizzle/schema";
import { ENV } from "./_core/env";

type ExpiredEnvelope = {
  id: number;
  tenantId: number | null;
  subject: string;
  signers: Array<{ name: string; email: string; role: string; order: number; status: string }> | null;
  snoozedUntil: Date | null;
  snoozeReason: string | null;
};

export function startSnoozeExpiryCron() {
  // Run at the top of every hour
  cron.schedule("6 * * * *", async () => {
    try {
      const db = await getDb();
      if (!db) return;

      const now = new Date();

      // Find all envelopes with an expired snooze
      const expiredEnvelopes: ExpiredEnvelope[] = await db
        .select({
          id: eSignEnvelopes.id,
          tenantId: eSignEnvelopes.tenantId,
          subject: eSignEnvelopes.subject,
          signers: eSignEnvelopes.signers,
          snoozedUntil: eSignEnvelopes.snoozedUntil,
          snoozeReason: eSignEnvelopes.snoozeReason,
        })
        .from(eSignEnvelopes)
        .where(and(
          isNotNull(eSignEnvelopes.snoozedUntil),
          lte(eSignEnvelopes.snoozedUntil, now),
        ));

      if (expiredEnvelopes.length === 0) return;

      console.log(`[SnoozeExpiryCron] Processing ${expiredEnvelopes.length} expired snooze(s)`);

      // Clear snooze fields for all expired envelopes
      for (const env of expiredEnvelopes) {
        await db
          .update(eSignEnvelopes)
          .set({ snoozedUntil: null, snoozeReason: null, updatedAt: new Date() })
          .where(eq(eSignEnvelopes.id, env.id));
      }

      // Group by tenantId to send one notification per tenant (up to 5 envelopes listed)
      const byTenant = new Map<number, ExpiredEnvelope[]>();
      for (const env of expiredEnvelopes) {
        if (!env.tenantId) continue;
        const existing = byTenant.get(env.tenantId) ?? [];
        existing.push(env);
        byTenant.set(env.tenantId, existing);
      }

      const tenantEntries = Array.from(byTenant.entries());
      for (const [, envs] of tenantEntries) {
        const count = envs.length;
        const preview = envs.slice(0, 5);
        const lines = preview.map((e: ExpiredEnvelope) => {
          const subject = e.subject ?? "(no subject)";
          const firstSigner = e.signers?.[0];
          const signer = firstSigner ? `${firstSigner.name} <${firstSigner.email}>` : "Unknown signer";
          const reason = e.snoozeReason ? ` — Reason: "${e.snoozeReason}"` : "";
          return `• ${subject} (${signer})${reason}`;
        });
        if (count > 5) lines.push(`… and ${count - 5} more`);

        const title = count === 1
          ? `E-Sign Snooze Expired: ${envs[0].subject ?? "1 envelope"}`
          : `E-Sign Snooze Expired: ${count} envelopes need follow-up`;

        const content = [
          `${count} snoozed envelope${count > 1 ? "s have" : " has"} passed their snooze date and auto-reminders have been re-enabled.`,
          "",
          "Envelopes:",
          ...lines,
          "",
          "Please review these envelopes and either send a reminder or re-snooze as needed.",
        ].join("\n");

        await notifyOwner({ title, content });
        console.log(`[SnoozeExpiryCron] Notified owner for ${count} expired snooze(s)`);
        // Also send email to the owner/admin user
        try {
          const ownerOpenId = ENV.ownerOpenId;
          if (ownerOpenId) {
            const [ownerUser] = await db
              .select({ email: users.email, name: users.name })
              .from(users)
              .where(eq(users.openId, ownerOpenId))
              .limit(1);
            if (ownerUser?.email) {
              const emailLines = lines.map((l: string) => `<li style="margin:0 0 6px;">${l.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</li>`).join("");
              await sendEmail({
                to: ownerUser.email,
                subject: title,
                html: `
                  <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
                    <h2 style="color:#1e293b;margin:0 0 12px;">${title}</h2>
                    <p style="color:#475569;margin:0 0 12px;">
                      ${count} snoozed envelope${count > 1 ? "s have" : " has"} passed their snooze date and auto-reminders have been re-enabled.
                    </p>
                    <ul style="color:#334155;padding-left:20px;margin:0 0 16px;">${emailLines}</ul>
                    <p style="color:#475569;margin:0;">Please review these envelopes and either send a reminder or re-snooze as needed.</p>
                  </div>`,
              });
              console.log(`[SnoozeExpiryCron] Email sent to ${ownerUser.email}`);
            }
          }
        } catch (emailErr) {
          console.warn("[SnoozeExpiryCron] Email send failed:", emailErr);
        }
      }
    } catch (err) {
      console.error("[SnoozeExpiryCron] Error:", err);
    }
  });

  console.log("[SnoozeExpiryCron] Scheduled (hourly)");
}
