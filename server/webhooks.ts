/**
 * Webhook Endpoints for Email Service Integrations
 * Handles webhooks from Resend and SendGrid to track email delivery events
 */
import { Router, Request, Response } from "express";
import {
  verifyResendSignature,
  verifySendGridSignature,
  mapResendEventType,
  mapSendGridEventType,
  extractResendEmailId,
  extractResendRecipientEmail,
  extractResendMetadata,
  extractSendGridEmailId,
  extractSendGridRecipientEmail,
  extractSendGridMetadata,
  validateResendPayload,
  validateSendGridPayload,
} from "./_core/webhookHandler";
import { recordEmailEvent } from "./db/emailDelivery";

const webhookRouter = Router();

/**
 * Resend Webhook Endpoint
 * POST /api/webhooks/resend
 * 
 * Expected headers:
 * - x-resend-signature: HMAC-SHA256 signature
 * 
 * Expected body:
 * - type: event type (email.sent, email.delivered, email.opened, etc.)
 * - email_id: unique email identifier
 * - to: recipient email address
 * - created_at: timestamp
 */
webhookRouter.post("/resend", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-resend-signature"] as string;
    const payload = JSON.stringify(req.body);

    // Get Resend webhook secret from environment or integration settings
    const resendSecret = process.env.RESEND_WEBHOOK_SECRET;
    if (!resendSecret) {
      console.warn("Resend webhook secret not configured");
      return res.status(400).json({ error: "Webhook secret not configured" });
    }

    // Verify signature
    if (!verifyResendSignature(payload, signature, resendSecret)) {
      console.warn("Invalid Resend webhook signature");
      return res.status(401).json({ error: "Invalid signature" });
    }

    const event = req.body;

    // Validate payload structure
    if (!validateResendPayload(event)) {
      console.warn("Invalid Resend webhook payload structure");
      return res.status(400).json({ error: "Invalid payload" });
    }

    // Map event type
    const eventType = mapResendEventType(event.type);
    if (!eventType) {
      console.warn(`Unknown Resend event type: ${event.type}`);
      return res.status(200).json({ message: "Event ignored" });
    }

    // Extract email ID and recipient
    const emailId = extractResendEmailId(event);
    const recipientEmail = extractResendRecipientEmail(event);

    if (!emailId || !recipientEmail) {
      console.warn("Missing email ID or recipient in Resend webhook");
      return res.status(400).json({ error: "Missing email ID or recipient" });
    }

    // Extract metadata
    const metadata = extractResendMetadata(event);

    // Record the event
    // Note: We use a default tenantId of 1 for now, but in production this should be
    // determined from the email ID or campaign ID stored in the database
    await recordEmailEvent(
      1, // Default tenant ID - should be determined from email metadata
      null, // Campaign ID - should be determined from email metadata
      emailId,
      recipientEmail,
      eventType,
      metadata
    );

    console.log(`Recorded Resend event: ${eventType} for ${recipientEmail}`);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error processing Resend webhook:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * SendGrid Webhook Endpoint
 * POST /api/webhooks/sendgrid
 * 
 * Expected headers:
 * - x-twilio-email-event-signature: HMAC-SHA256 signature
 * - x-twilio-email-event-signature-timestamp: timestamp for signature verification
 * 
 * Expected body: Array of events
 * - event: event type (send, delivered, open, click, bounce, spamreport, unsubscribe)
 * - sg_message_id: unique email identifier
 * - email: recipient email address
 * - timestamp: event timestamp
 */
webhookRouter.post("/sendgrid", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-twilio-email-event-signature"] as string;
    const timestamp = req.headers["x-twilio-email-event-signature-timestamp"] as string;
    const payload = JSON.stringify(req.body);

    // Get SendGrid webhook secret from environment or integration settings
    const sendgridSecret = process.env.SENDGRID_WEBHOOK_SECRET;
    if (!sendgridSecret) {
      console.warn("SendGrid webhook secret not configured");
      return res.status(400).json({ error: "Webhook secret not configured" });
    }

    // Verify signature
    if (!verifySendGridSignature(payload, signature, timestamp, sendgridSecret)) {
      console.warn("Invalid SendGrid webhook signature");
      return res.status(401).json({ error: "Invalid signature" });
    }

    // SendGrid sends an array of events
    const events = Array.isArray(req.body) ? req.body : [req.body];

    let processedCount = 0;
    for (const event of events) {
      // Validate payload structure
      if (!validateSendGridPayload(event)) {
        console.warn("Invalid SendGrid webhook payload structure");
        continue;
      }

      // Map event type
      const eventType = mapSendGridEventType(event.event);
      if (!eventType) {
        console.warn(`Unknown SendGrid event type: ${event.event}`);
        continue;
      }

      // Extract email ID and recipient
      const emailId = extractSendGridEmailId(event);
      const recipientEmail = extractSendGridRecipientEmail(event);

      if (!emailId || !recipientEmail) {
        console.warn("Missing email ID or recipient in SendGrid webhook");
        continue;
      }

      // Extract metadata
      const metadata = extractSendGridMetadata(event);

      try {
        // Record the event
        // Note: We use a default tenantId of 1 for now, but in production this should be
        // determined from the email ID or campaign ID stored in the database
        await recordEmailEvent(
          1, // Default tenant ID - should be determined from email metadata
          null, // Campaign ID - should be determined from email metadata
          emailId,
          recipientEmail,
          eventType,
          metadata
        );

        console.log(`Recorded SendGrid event: ${eventType} for ${recipientEmail}`);
        processedCount++;
      } catch (error) {
        console.error(`Error recording SendGrid event: ${error}`);
      }
    }

    return res.status(200).json({ 
      success: true, 
      processedCount,
      totalCount: events.length 
    });
  } catch (error) {
    console.error("Error processing SendGrid webhook:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Health check endpoint for webhooks
 */
webhookRouter.get("/health", (req: Request, res: Response) => {
  return res.status(200).json({ status: "ok", message: "Webhook service is running" });
});

export default webhookRouter;
