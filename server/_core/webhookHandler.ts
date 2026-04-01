/**
 * Webhook Handler Utilities
 * Handles signature verification and event mapping for email service webhooks
 */
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Verify Dropbox Sign (HelloSign) webhook signature.
 * Dropbox Sign sends: X-HelloSign-Signature: <hex HMAC-SHA256(secret, rawBody)>
 * MUST be called BEFORE any DB writes or business logic to reject spoofed callbacks.
 */
export function verifyDropboxSignature(
  body: string,
  signature: string | undefined,
  secret: string
): boolean {
  if (!signature || !secret || !body) return false;
  try {
    const expected = createHmac("sha256", secret)
      .update(body, "utf8")
      .digest("hex");
    const sigBuf = Buffer.from(signature, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

/**
 * Verify Resend webhook signature using svix.
 *
 * Resend delivers webhooks via svix, which signs each request with three
 * headers: `svix-id`, `svix-timestamp`, and `svix-signature`. The signing
 * secret is the value shown in the Resend dashboard → Webhooks → Signing Secret
 * (format: `whsec_...`).
 *
 * @param payload   Raw request body as a string (must be the exact bytes received)
 * @param headers   Request headers object (must include svix-id, svix-timestamp, svix-signature)
 * @param secret    Webhook signing secret (whsec_... from Resend dashboard)
 * @returns true if the signature is valid, false otherwise
 */
export function verifyResendSignature(
  payload: string,
  headers: Record<string, string | string[] | undefined>,
  secret: string
): boolean {
  try {
    const { Webhook } = require("svix");
    const wh = new Webhook(secret);
    // Normalise header values: svix expects plain strings
    const normHeaders: Record<string, string> = {};
    for (const key of ["svix-id", "svix-timestamp", "svix-signature"]) {
      const val = headers[key];
      if (Array.isArray(val)) {
        normHeaders[key] = val[0] ?? "";
      } else {
        normHeaders[key] = val ?? "";
      }
    }
    wh.verify(payload, normHeaders);
    return true;
  } catch (error) {
    console.error("[ResendWebhook] Signature verification failed:", error);
    return false;
  }
}

/**
 * Verify SendGrid webhook signature
 * SendGrid uses HMAC-SHA256 with timestamp verification
 */
export function verifySendGridSignature(
  payload: string,
  signature: string,
  timestamp: string,
  secret: string
): boolean {
  try {
    const message = `${timestamp}${payload}`;
    const hash = createHmac("sha256", secret)
      .update(message)
      .digest("base64");
    return hash === signature;
  } catch (error) {
    console.error("Error verifying SendGrid signature:", error);
    return false;
  }
}

/**
 * Map Resend event types to our internal event types
 */
export function mapResendEventType(
  resendType: string
): "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed" | null {
  const mapping: Record<string, any> = {
    "email.sent": "sent",
    "email.delivered": "delivered",
    "email.opened": "opened",
    "email.clicked": "clicked",
    "email.bounced": "bounced",
    "email.complained": "complained",
    "email.unsubscribed": "unsubscribed",
  };
  return mapping[resendType] || null;
}

/**
 * Map SendGrid event types to our internal event types
 */
export function mapSendGridEventType(
  sendgridType: string
): "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed" | null {
  const mapping: Record<string, any> = {
    "send": "sent",
    "delivered": "delivered",
    "open": "opened",
    "click": "clicked",
    "bounce": "bounced",
    "spamreport": "complained",
    "unsubscribe": "unsubscribed",
  };
  return mapping[sendgridType] || null;
}

/**
 * Extract email ID from Resend webhook payload
 */
export function extractResendEmailId(payload: any): string | null {
  return payload?.email_id || payload?.id || null;
}

/**
 * Extract email ID from SendGrid webhook payload
 */
export function extractSendGridEmailId(payload: any): string | null {
  return payload?.sg_message_id || payload?.message_id || null;
}

/**
 * Extract recipient email from Resend webhook payload
 */
export function extractResendRecipientEmail(payload: any): string | null {
  return payload?.to || payload?.recipient || null;
}

/**
 * Extract recipient email from SendGrid webhook payload
 */
export function extractSendGridRecipientEmail(payload: any): string | null {
  return payload?.email || payload?.to || null;
}

/**
 * Extract metadata from Resend webhook payload
 */
export function extractResendMetadata(payload: any): Record<string, any> {
  return {
    resendEventId: payload?.id,
    createdAt: payload?.created_at,
    reason: payload?.bounce_type || payload?.reason,
    bounceType: payload?.bounce_type,
    diagnosticCode: payload?.diagnostic_code,
  };
}

/**
 * Extract metadata from SendGrid webhook payload
 */
export function extractSendGridMetadata(payload: any): Record<string, any> {
  return {
    sendgridEventId: payload?.sg_event_id,
    timestamp: payload?.timestamp,
    reason: payload?.reason,
    status: payload?.status,
    bounceType: payload?.bounce_type,
    url: payload?.url,
  };
}

/**
 * Validate Resend webhook payload structure
 */
export function validateResendPayload(payload: any): boolean {
  return (
    payload &&
    typeof payload === "object" &&
    (payload.email_id || payload.id) &&
    (payload.to || payload.recipient) &&
    payload.type
  );
}

/**
 * Validate SendGrid webhook payload structure
 */
export function validateSendGridPayload(payload: any): boolean {
  return (
    payload &&
    typeof payload === "object" &&
    (payload.sg_message_id || payload.message_id) &&
    (payload.email || payload.to) &&
    payload.event
  );
}
