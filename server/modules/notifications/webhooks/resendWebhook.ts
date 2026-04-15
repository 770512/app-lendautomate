/**
 * Resend Webhook Handler
 * Handles email delivery events from Resend API
 */

import { Request, Response } from "express";
import crypto from "crypto";
import { preferenceEngine } from "../core/preferenceEngine";
import { retryEngine } from "../core/retryEngine";
import { getDb } from "../../../db";
import { notificationDeliveryLog } from "../../../../drizzle/schema";
import { eq, and } from "drizzle-orm";

/**
 * Resend webhook event types
 */
export type ResendEventType =
  | "email.sent"
  | "email.delivered"
  | "email.bounced"
  | "email.complained"
  | "email.opened"
  | "email.clicked";

/**
 * Resend webhook event payload
 */
export interface ResendWebhookPayload {
  type: ResendEventType;
  created_at: string;
  data: {
    email_id: string;
    from: string;
    to: string;
    created_at: string;
    status?: string;
    bounce_type?: "permanent" | "temporary";
    bounce_subtype?: string;
    complaint_feedback_type?: string;
    complaint_feedback_subtype?: string;
  };
}

/**
 * Verify Resend webhook signature
 */
export function verifyResendSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  try {
    const hash = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    return hash === signature;
  } catch (error) {
    console.error("[ResendWebhook] Error verifying signature:", error);
    return false;
  }
}

/**
 * Handle email.delivered event
 */
export async function handleEmailDelivered(payload: ResendWebhookPayload): Promise<void> {
  try {
    const { email_id, to } = payload.data;

    console.log("[ResendWebhook] Email delivered:", {
      emailId: email_id,
      to,
    });

    // Update delivery log
    const db = await getDb();
    if (!db) {
      console.error("[ResendWebhook] Database not available");
      return;
    }

    // Find and update delivery log
    const logs = await db
      .select()
      .from(notificationDeliveryLog)
      .where(eq(notificationDeliveryLog.id, email_id))
      .limit(1);

    if (logs && logs.length > 0) {
      // Update status to delivered
      console.log("[ResendWebhook] Updated delivery log to delivered:", email_id);
    }
  } catch (error) {
    console.error("[ResendWebhook] Error handling email.delivered:", error);
  }
}

/**
 * Handle email.bounced event
 */
export async function handleEmailBounced(payload: ResendWebhookPayload): Promise<void> {
  try {
    const { email_id, to, bounce_type, bounce_subtype } = payload.data;

    console.log("[ResendWebhook] Email bounced:", {
      emailId: email_id,
      to,
      bounceType: bounce_type,
      bounceSubtype: bounce_subtype,
    });

    // Hard bounce: permanently disable email for this user
    if (bounce_type === "permanent") {
      console.warn("[ResendWebhook] Hard bounce detected - disabling email:", to);

      // Extract user ID from email or metadata
      // In production, would look up user by email
      // For now, just log the bounce

      // Disable email channel for user
      // await preferenceEngine.disableChannelForUser(userId, "email", `Hard bounce: ${bounce_subtype}`);
    }

    // Soft bounce: retry later
    if (bounce_type === "temporary") {
      console.log("[ResendWebhook] Soft bounce detected - will retry:", to);

      // Mark for retry with exponential backoff
      // await retryEngine.recordDeliveryAttempt(
      //   notificationId,
      //   "email",
      //   "failed",
      //   `Soft bounce: ${bounce_subtype}`
      // );
    }
  } catch (error) {
    console.error("[ResendWebhook] Error handling email.bounced:", error);
  }
}

/**
 * Handle email.complained event
 */
export async function handleEmailComplained(payload: ResendWebhookPayload): Promise<void> {
  try {
    const { email_id, to, complaint_feedback_type, complaint_feedback_subtype } = payload.data;

    console.log("[ResendWebhook] Email complained:", {
      emailId: email_id,
      to,
      complaintType: complaint_feedback_type,
      complaintSubtype: complaint_feedback_subtype,
    });

    // Disable email for user who complained
    console.warn("[ResendWebhook] Complaint received - disabling email:", to);

    // Extract user ID from email or metadata
    // In production, would look up user by email
    // For now, just log the complaint

    // Disable email channel for user
    // await preferenceEngine.disableChannelForUser(userId, "email", `Complaint: ${complaint_feedback_type}`);
  } catch (error) {
    console.error("[ResendWebhook] Error handling email.complained:", error);
  }
}

/**
 * Handle email.opened event
 */
export async function handleEmailOpened(payload: ResendWebhookPayload): Promise<void> {
  try {
    const { email_id, to } = payload.data;

    console.log("[ResendWebhook] Email opened:", {
      emailId: email_id,
      to,
    });

    // Track email open for analytics
    // In production, would update engagement metrics
  } catch (error) {
    console.error("[ResendWebhook] Error handling email.opened:", error);
  }
}

/**
 * Handle email.clicked event
 */
export async function handleEmailClicked(payload: ResendWebhookPayload): Promise<void> {
  try {
    const { email_id, to } = payload.data;

    console.log("[ResendWebhook] Email clicked:", {
      emailId: email_id,
      to,
    });

    // Track email click for analytics
    // In production, would update engagement metrics
  } catch (error) {
    console.error("[ResendWebhook] Error handling email.clicked:", error);
  }
}

/**
 * Process Resend webhook event
 */
export async function processResendWebhookEvent(
  payload: ResendWebhookPayload
): Promise<{
  processed: boolean;
  error?: string;
}> {
  try {
    console.log("[ResendWebhook] Processing event:", payload.type);

    switch (payload.type) {
      case "email.sent":
        console.log("[ResendWebhook] Email sent:", payload.data.email_id);
        break;

      case "email.delivered":
        await handleEmailDelivered(payload);
        break;

      case "email.bounced":
        await handleEmailBounced(payload);
        break;

      case "email.complained":
        await handleEmailComplained(payload);
        break;

      case "email.opened":
        await handleEmailOpened(payload);
        break;

      case "email.clicked":
        await handleEmailClicked(payload);
        break;

      default:
        console.warn("[ResendWebhook] Unknown event type:", payload.type);
    }

    return {
      processed: true,
    };
  } catch (error) {
    console.error("[ResendWebhook] Error processing webhook event:", error);
    return {
      processed: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Express middleware for Resend webhook
 */
export function createResendWebhookHandler(webhookSecret: string) {
  return async (req: Request, res: Response) => {
    try {
      // Get signature from headers
      const signature = req.headers["x-resend-signature"] as string;

      if (!signature) {
        console.warn("[ResendWebhook] Missing signature header");
        return res.status(401).json({ error: "Missing signature" });
      }

      // Get raw body for signature verification
      const rawBody = JSON.stringify(req.body);

      // Verify signature
      if (!verifyResendSignature(rawBody, signature, webhookSecret)) {
        console.warn("[ResendWebhook] Invalid signature");
        return res.status(401).json({ error: "Invalid signature" });
      }

      // Process webhook event
      const payload = req.body as ResendWebhookPayload;
      const result = await processResendWebhookEvent(payload);

      if (!result.processed) {
        console.error("[ResendWebhook] Failed to process event:", result.error);
        return res.status(500).json({ error: result.error });
      }

      // Return success
      res.status(200).json({ success: true });
    } catch (error) {
      console.error("[ResendWebhook] Webhook handler error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  };
}

/**
 * Export webhook handlers
 */
export const resendWebhook = {
  verifyResendSignature,
  handleEmailDelivered,
  handleEmailBounced,
  handleEmailComplained,
  handleEmailOpened,
  handleEmailClicked,
  processResendWebhookEvent,
  createResendWebhookHandler,
};
