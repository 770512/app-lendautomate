/**
 * Webhook Endpoints for Email Service Integrations
 * Handles webhooks from Resend and SendGrid to track email delivery events
 */
import { Router, Request, Response } from "express";
import { ENV } from "./_core/env";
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
  verifyDropboxSignature,
} from "./_core/webhookHandler";
import { recordEmailEvent } from "./db/emailDelivery";
import { getDb } from "./db";
import { integrationSettings, webhookEvents, eSignEnvelopes, creditReports, deals, escrowDigestLog, syndicationParticipants, auditLogExportRuns } from "../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { decryptValue, getIntegrationValue } from "./routers/integrations";
import crypto from "crypto";

const webhookRouter = Router();

/**
 * Resend Webhook Endpoint
 * POST /api/webhooks/resend
 * 
 * Expected headers (svix-signed):
 * - svix-id: unique message ID
 * - svix-timestamp: Unix timestamp
 * - svix-signature: v1,<base64> signature
 *
 * The signing secret is the `whsec_...` value from Resend dashboard → Webhooks.
 * Set it as RESEND_WEBHOOK_SECRET in environment variables.
 *
 * Expected body:
 * - type: event type (email.sent, email.delivered, email.opened, etc.)
 * - email_id: unique email identifier
 * - to: recipient email address
 * - created_at: timestamp
 */
webhookRouter.post("/resend", async (req: Request, res: Response) => {
  try {
    // svix requires the raw body bytes for signature verification.
    // Express must be configured with express.raw() for this route.
    const rawBody: string =
      (req as any).rawBody ??
      (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body));

    // Get Resend webhook signing secret (whsec_... from Resend dashboard)
    const resendSecret = process.env.RESEND_WEBHOOK_SECRET;
    if (!resendSecret) {
      console.warn("[ResendWebhook] RESEND_WEBHOOK_SECRET not configured — skipping signature check");
      // Allow through in dev/test environments where the secret is not set
    } else {
      // Verify svix signature using all three required headers
      const isValid = verifyResendSignature(rawBody, req.headers as Record<string, string | string[] | undefined>, resendSecret);
      if (!isValid) {
        console.warn("[ResendWebhook] Invalid svix signature — rejecting request");
        return res.status(401).json({ error: "Invalid signature" });
      }
      console.log("[ResendWebhook] Signature verified successfully");
    }

    // Parse body (may already be parsed by express.json, or we parse from rawBody)
    const event = typeof req.body === "object" && !Buffer.isBuffer(req.body)
      ? req.body
      : JSON.parse(rawBody);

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

    // UX-54 (Round 5M): Update deliveryStatus on audit_log_export_runs if this email
    // matches a logged export run (resendEmailId stored at send time)
    if (emailId && (event.type === "email.delivered" || event.type === "email.bounced")) {
      try {
        const db = await getDb();
        if (db) {
          const newStatus = event.type === "email.delivered" ? "delivered" : "bounced";
          const updated = await db
            .update(auditLogExportRuns)
            .set({ deliveryStatus: newStatus })
            .where(eq(auditLogExportRuns.resendEmailId, emailId));
          if ((updated as any).affectedRows > 0) {
            console.log(`[ExportRunDelivery] Updated deliveryStatus to '${newStatus}' for resendEmailId=${emailId}`);
          }
        }
      } catch (dbErr) {
        console.warn("[ExportRunDelivery] Could not update deliveryStatus:", dbErr);
      }
    }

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
 * POST /api/webhooks/dropbox-sign
 * Dropbox Sign (HelloSign) webhook endpoint.
 * Verifies X-HelloSign-Signature HMAC-SHA256 BEFORE any DB writes or business logic.
 */
webhookRouter.post("/dropbox-sign", async (req: Request, res: Response) => {
  try {
    const rawBody: string = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    const signature = req.headers["x-hellosign-signature"] as string | undefined;

    // Resolve webhook secret: prefer admin-panel setting (per-tenant), fall back to env var.
    let secret = ENV.dropboxSignWebhookSecret;
    try {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      if (db) {
        const rows = await db
          .select({ encryptedValue: integrationSettings.encryptedValue })
          .from(integrationSettings)
          .where(eq(integrationSettings.integrationKey, "dropbox_sign"))
          .limit(1);
        if (rows.length && rows[0].encryptedValue) {
          const values = JSON.parse(decryptValue(rows[0].encryptedValue)) as Record<string, string>;
          if (values["webhook_secret"]) secret = values["webhook_secret"];
        }
      }
    } catch (dbErr) {
      console.warn("[Dropbox Sign] Could not look up webhook secret from DB, using env fallback", dbErr);
    }

    if (!secret) {
      console.warn("[Dropbox Sign] Webhook secret not configured — set it in Admin Panel → Integrations → Dropbox Sign → Webhook Signing Secret");
      return res.status(401).json({ error: "Webhook secret not configured. Set it in Admin Panel → Integrations → Dropbox Sign." });
    }

    // Guard: reject before any DB writes if signature is invalid
    if (!verifyDropboxSignature(rawBody, signature, secret)) {
      console.warn("[Dropbox Sign] Invalid webhook signature — rejecting");
      return res.status(401).json({ error: "Invalid signature" });
    }

    let payload: any;
    try {
      payload = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }

    const eventType: string = payload?.event?.event_type ?? "unknown";
    const signatureRequestId: string = payload?.signature_request?.signature_request_id ?? "";
    console.log(`[Dropbox Sign] Received event: ${eventType} for request ${signatureRequestId}`);

    // Persist verified event for audit log (non-fatal — do not block acknowledgement)
    try {
      const db2 = await getDb();
      if (db2) {
        let tenantId: number | null = null;
        if (signatureRequestId) {
          const rows = await db2.select({ tenantId: eSignEnvelopes.tenantId })
            .from(eSignEnvelopes)
            .where(eq(eSignEnvelopes.externalEnvelopeId, signatureRequestId))
            .limit(1);
          if (rows.length) tenantId = rows[0].tenantId;
        }
        await db2.insert(webhookEvents).values({
          tenantId: tenantId ?? undefined,
          provider: "dropbox_sign",
          eventType,
          envelopeId: signatureRequestId || null,
          payload,
        });
      }
    } catch (logErr) {
      console.warn("[Dropbox Sign] Could not persist webhook event to DB", logErr);
    }

    // Dropbox Sign requires this exact response body to acknowledge receipt
    return res.status(200).send("Hello API Event Received");
  } catch (error) {
    console.error("[Dropbox Sign] Error processing webhook:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Credit Alert Webhook
 * POST /api/webhooks/credit-alert
 *
 * Accepts score-change notifications from Soft Pull Solutions or Experian.
 * Body: { provider, tenantId, dealId, borrowerName, newScore, bureaus?, reportJson?, timestamp? }
 * Header: x-credit-alert-signature (HMAC-SHA256 hex of JSON body, optional but recommended)
 */
webhookRouter.post("/credit-alert", async (req: Request, res: Response) => {
  try {
    const db = await getDb();
    if (!db) return res.status(503).json({ error: "DB unavailable" });

    const payload = JSON.stringify(req.body);
    const signature = req.headers["x-credit-alert-signature"] as string | undefined;
    const { provider, tenantId, dealId, borrowerName, newScore, bureaus, reportJson, timestamp } = req.body;

    if (!tenantId || !dealId || !borrowerName || newScore === undefined) {
      return res.status(400).json({ error: "Missing required fields: tenantId, dealId, borrowerName, newScore" });
    }

    const tid = Number(tenantId);
    const did = Number(dealId);

    // Verify HMAC signature if provided
    let sigStatus: "verified" | "missing" | "invalid" | "skipped" = "missing";
    if (signature) {
      const integrationKey = provider === "experian" ? "experian" : "soft_pull_solutions";
      try {
        const secret = await getIntegrationValue(tid, integrationKey, "webhook_secret");
        if (secret) {
          const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
          const sigBuf = Buffer.from(signature, "hex");
          const expBuf = Buffer.from(expected, "hex");
          if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            console.warn(`[CreditAlert] Invalid signature from ${provider} for tenant ${tid}`);
            sigStatus = "invalid";
            return res.status(401).json({ error: "Invalid signature" });
          }
          sigStatus = "verified";
        } else {
          sigStatus = "skipped"; // secret not configured
        }
      } catch (sigErr) {
        console.warn("[CreditAlert] Could not verify signature", sigErr);
        sigStatus = "skipped";
      }
    }

    // Verify the deal belongs to the tenant
    const [deal] = await db.select({ id: deals.id })
      .from(deals)
      .where(and(eq(deals.id, did), eq(deals.tenantId, tid)));
    if (!deal) return res.status(404).json({ error: "Deal not found for this tenant" });

    // Insert a new credit report row for the alert
    const bureauList: string[] = Array.isArray(bureaus) ? bureaus : ["experian"];
    const score = Number(newScore);
    // @ts-ignore Drizzle insert type narrowing for creditReports
    const [ins] = await db.insert(creditReports).values({
      tenantId: tid,
      dealId: did,
      borrowerName: String(borrowerName),
      bureauProvider: provider === "experian" ? "experian" : "soft_pull_solutions",
      pullType: "soft",
      bureaus: bureauList,
      status: "completed",
      recommendedScore: score,
      experianScore: bureauList.includes("experian") ? score : null,
      equifaxScore: bureauList.includes("equifax") ? score : null,
      transunionScore: bureauList.includes("transunion") ? score : null,
      reportJson: reportJson ?? { source: "credit_alert_webhook", timestamp, newScore: score },
      requestedBy: null,
      requestedByName: `${provider ?? "Credit Bureau"} Alert`,
    });

    // Log to webhook_events for audit trail (non-fatal)
    try {
      const priorRows = await db.select({ recommendedScore: creditReports.recommendedScore })
        .from(creditReports)
        .where(and(eq(creditReports.dealId, did), eq(creditReports.tenantId, tid)))
        .orderBy(creditReports.createdAt)
        .limit(10);
      const priorScore = priorRows.length > 1 ? priorRows[priorRows.length - 2].recommendedScore : null;
      const scoreDelta = priorScore !== null ? score - priorScore : null;
      await db.insert(webhookEvents).values({
        tenantId: tid,
        provider: provider === "experian" ? "experian" : "soft_pull_solutions",
        eventType: "credit_score_alert",
        dealId: did,
        scoreDelta: scoreDelta ?? undefined,
        signatureStatus: sigStatus,
        retryCount: 0,
        payload: req.body,
      });
    } catch (logErr) {
      console.warn("[CreditAlert] Could not persist webhook event to DB", logErr);
    }
    // Notify the owner about the score change (non-blocking)
    const { notifyOwner } = await import("./_core/notification");
    notifyOwner({
      title: `Credit Score Alert — ${borrowerName}`,
      content: `Score changed to ${score} for deal #${did}. Provider: ${provider ?? "unknown"}. Review the credit tab for details.`,
    }).catch(() => {});

    console.log(`[CreditAlert] Recorded score ${score} for deal ${did} (tenant ${tid})`);
    return res.status(200).json({ success: true, reportId: (ins as any).insertId });
  } catch (error: any) {
    console.error("[CreditAlert] Error processing webhook:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Sprint 388: POST /api/webhooks/resend-digest
 * Receives Resend delivery events for escrow digest emails and updates
 * the escrowDigestLog row matching the resendMessageId.
 *
 * Sprint 389: verifies HMAC-SHA256 signature via verifyResendSignature().
 * Sprint 390: looks up escrowDigestLog by resendMessageId.
 * Sprint 391: sets confirmedStatus="delivered" + deliveredAt on email.delivered.
 * Sprint 392: sets confirmedStatus="bounced" on email.bounced.
 */
webhookRouter.post("/resend-digest", async (req: Request, res: Response) => {
  try {
    // Sprint 389: verify Resend webhook signature
    const signature = req.headers["svix-signature"] as string
      || req.headers["x-resend-signature"] as string
      || "";
    const rawPayload = JSON.stringify(req.body);
    const secret = ENV.resendWebhookSecret;
    if (secret && !verifyResendSignature(rawPayload, req.headers as Record<string, string | string[] | undefined>, secret)) {
      console.warn("[resend-digest] Invalid webhook signature");
      return res.status(401).json({ error: "Invalid signature" });
    }
    const event = req.body;
    const eventType: string = event?.type ?? "";
    // Sprint 390: resolve the resendMessageId from the event payload
    const resendMessageId: string | null =
      event?.data?.email_id ?? event?.email_id ?? event?.id ?? null;
    if (!resendMessageId) {
      return res.status(400).json({ error: "Missing email_id" });
    }
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB unavailable" });
    // Sprint 390: find the escrowDigestLog row by resendMessageId
    const rows = await db
      .select()
      .from(escrowDigestLog)
      .where(eq(escrowDigestLog.resendMessageId, resendMessageId))
      .limit(1);
    if (!rows[0]) {
      // Not a digest email — ignore gracefully
      return res.status(200).json({ message: "No matching digest log" });
    }
    const logId = rows[0].id;
    if (eventType === "email.delivered") {
      // Sprint 391: mark as delivered with timestamp
      await db
        .update(escrowDigestLog)
        .set({ confirmedStatus: "delivered", deliveredAt: new Date() })
        .where(eq(escrowDigestLog.id, logId));
    } else if (eventType === "email.bounced") {
      // Sprint 392: mark confirmedStatus=bounced in escrowDigestLog
      await db.update(escrowDigestLog).set({ confirmedStatus: "bounced" })
        .where(eq(escrowDigestLog.id, logId));
    } else if (eventType === "email.complained") {
      await db
        .update(escrowDigestLog)
        .set({ confirmedStatus: "complained" })
        .where(eq(escrowDigestLog.id, logId));
    }
    console.log(`[resend-digest] ${eventType} for messageId=${resendMessageId}`);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("[resend-digest] Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/webhooks/resend-blast-reply
 * Receives Resend email.replied events for blast emails and stamps
 * blastRepliedAt on the matching syndicationParticipants row.
 */
webhookRouter.post("/resend-blast-reply", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["svix-signature"] as string
      || req.headers["x-resend-signature"] as string
      || "";
    const rawPayload = JSON.stringify(req.body);
    // Read signing secret from DB (integration_settings) first, fall back to env var.
    let secret = ENV.resendWebhookSecret;
    try {
      const dbSecret = await getIntegrationValue(1, "resend_webhook", "webhook_secret");
      if (dbSecret) secret = dbSecret;
    } catch {
      // DB lookup failed — fall back to env var silently
    }
    if (secret && !verifyResendSignature(rawPayload, req.headers as Record<string, string | string[] | undefined>, secret)) {
      console.warn("[resend-blast-reply] Invalid webhook signature");
      return res.status(401).json({ error: "Invalid signature" });
    }
    const event = req.body;
    const eventType: string = event?.type ?? "";
    if (eventType !== "email.replied") {
      return res.status(200).json({ message: "Event type ignored" });
    }
    const recipientEmail: string | null =
      (Array.isArray(event?.data?.to) ? event.data.to[0] : null)
      ?? event?.data?.email
      ?? event?.to
      ?? null;
    if (!recipientEmail) {
      return res.status(400).json({ error: "Missing recipient email" });
    }
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB unavailable" });
    const { like } = await import("drizzle-orm");
    // Extract Resend message ID from the event payload
    const messageId: string | null =
      event?.data?.email_id
      ?? event?.data?.id
      ?? event?.id
      ?? null;
    const rows = await db
      .select({ id: syndicationParticipants.id, blastRepliedAt: syndicationParticipants.blastRepliedAt })
      .from(syndicationParticipants)
      .where(like(syndicationParticipants.lenderEmail, recipientEmail))
      .limit(10);
    if (rows.length === 0) {
      console.log(`[resend-blast-reply] No participant found for email: ${recipientEmail}`);
      return res.status(200).json({ message: "No matching participant" });
    }
    const now = new Date();
    let updated = 0;
    for (const row of rows) {
      if (!row.blastRepliedAt) {
        await db
          .update(syndicationParticipants)
          .set({ blastRepliedAt: now, blastMessageId: messageId ?? undefined })
          .where(eq(syndicationParticipants.id, row.id));
        updated++;
      }
    }
    console.log(`[resend-blast-reply] Stamped blastRepliedAt on ${updated} participant(s) for ${recipientEmail}`);
    return res.status(200).json({ success: true, updated });
  } catch (error) {
    console.error("[resend-blast-reply] Error:", error);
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
