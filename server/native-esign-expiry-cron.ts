/**
 * Native e-Sign Envelope Expiry Cron
 *
 * Runs daily at 02:00.
 * Finds sent/in_progress native envelopes whose `expiresAt` has passed
 * without full completion, auto-voids them, logs an audit event, and
 * emails all pending signers + the creator.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { nativeEnvelopes, nativeSigners, nativeAuditEvents } from "../drizzle/schema";
import { eq, and, lte, inArray, ne } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ─── Core logic (exported for testing) ────────────────────────────────────────
export async function runNativeEsignExpiryCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[NativeEsignExpiryCron] Database unavailable — skipping run.");
    return;
  }

  const now = new Date();

  // Find sent or in_progress envelopes whose expiresAt has passed
  const expiredEnvelopes = await db
    .select()
    .from(nativeEnvelopes)
    .where(
      and(
        inArray(nativeEnvelopes.status, ["sent", "in_progress"]),
        lte(nativeEnvelopes.expiresAt, now)
      )
    );

  if (expiredEnvelopes.length === 0) {
    console.log(`[NativeEsignExpiryCron] No expired envelopes at ${now.toISOString()}.`);
    return;
  }

  console.log(`[NativeEsignExpiryCron] Found ${expiredEnvelopes.length} expired envelope(s) to auto-void.`);

  let voidedCount = 0;

  for (const envelope of expiredEnvelopes) {
    try {
      // 1. Set envelope status to voided
      await db
        .update(nativeEnvelopes)
        .set({
          status: "voided",
          voidedAt: now,
          voidReason: `Auto-voided: envelope expired on ${new Date(envelope.expiresAt!).toLocaleDateString()}.`,
        })
        .where(eq(nativeEnvelopes.id, envelope.id));

      // 2. Log envelope_expired audit event
      await db.insert(nativeAuditEvents).values({
        envelopeId: envelope.id,
        tenantId: envelope.tenantId,
        signerId: null,
        eventType: "envelope_expired",
        description: `Envelope auto-voided: expiry date ${new Date(envelope.expiresAt!).toLocaleDateString()} passed without full completion.`,
        metadata: {
          autoVoided: true,
          expiresAt: envelope.expiresAt,
          voidedAt: now.toISOString(),
        },
        ipAddress: null,
        userAgent: null,
      });

      // 3. Get pending signers to notify
      const pendingSigners = await db
        .select()
        .from(nativeSigners)
        .where(
          and(
            eq(nativeSigners.envelopeId, envelope.id),
            ne(nativeSigners.status, "signed")
          )
        );

      // 4. Email each pending signer
      for (const signer of pendingSigners) {
        try {
          await sendEmail({
            to: signer.email,
            subject: `Signature Request Expired: "${envelope.title}"`,
            html: `
              <p>Dear ${signer.name},</p>
              <p>The signature request for <strong>"${envelope.title}"</strong> has expired and is no longer available for signing.</p>
              <p>If you believe this is an error, please contact the sender directly.</p>
              <p>This is an automated notification.</p>
            `,
          });
        } catch (emailErr) {
          console.error(`[NativeEsignExpiryCron] Failed to email signer ${signer.email}:`, emailErr);
        }
      }

      voidedCount++;
      console.log(`[NativeEsignExpiryCron] Auto-voided envelope #${envelope.id} "${envelope.title}" (tenant ${envelope.tenantId}).`);
    } catch (err) {
      console.error(`[NativeEsignExpiryCron] Failed to auto-void envelope #${envelope.id}:`, err);
    }
  }

  console.log(`[NativeEsignExpiryCron] Completed: ${voidedCount}/${expiredEnvelopes.length} envelope(s) voided.`);
}

// ─── Cron schedule (daily at 02:00) ───────────────────────────────────────────
export function startNativeEsignExpiryCron(): void {
  cron.schedule("0 2 * * *", async () => {
    console.log("[NativeEsignExpiryCron] Running scheduled expiry check…");
    await runNativeEsignExpiryCron();
  });
  console.log("[NativeEsignExpiryCron] Scheduled — runs daily at 02:00.");
}
