/**
 * webhookLogger.ts
 * Records every incoming Stripe webhook event to the stripe_webhook_events table
 * for debugging and audit purposes.
 */
import { getDb, requireDb } from "../db";
import { stripeWebhookEvents } from "../../drizzle/schema";

export type WebhookStatus = "processed" | "failed" | "skipped";

export async function logWebhookEvent(
  event: { id: string; type: string; livemode: boolean },
  status: WebhookStatus,
  error?: string,
): Promise<void> {
  try {
    const db = await requireDb();
    await db.insert(stripeWebhookEvents).values({
      stripeEventId: event.id,
      eventType: event.type,
      status,
      livemode: event.livemode,
      summary: event.type + " — " + status,
      errorMessage: error ?? null,
      receivedAt: new Date(),
    });
  } catch (err) {
    // Never let logging failures break the webhook handler
    console.error("[WebhookLogger] Failed to log event:", err);
  }
}
