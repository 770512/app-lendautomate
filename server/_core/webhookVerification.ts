import { Request } from 'express';
import { createHmac } from 'crypto';

/**
 * Webhook Signature Verification
 * Verifies webhook signatures from email service providers
 */

/**
 * Verify Resend webhook signature
 * https://resend.com/docs/webhooks
 */
export function verifyResendSignature(req: Request): boolean {
  try {
    const signature = req.headers['x-resend-signature'] as string;
    if (!signature) return false;

    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret) {
      console.warn('RESEND_WEBHOOK_SECRET not configured');
      return false;
    }

    // Get the raw body as string
    const body = JSON.stringify(req.body);

    // Create HMAC
    const hmac = createHmac('sha256', secret);
    hmac.update(body);
    const digest = `sha256=${hmac.digest('hex')}`;

    // Compare signatures
    return digest === signature;
  } catch (error) {
    console.error('Error verifying Resend signature:', error);
    return false;
  }
}

/**
 * Verify SendGrid webhook signature
 * https://docs.sendgrid.com/for-developers/tracking-events/getting-started-event-webhook
 */
export function verifySendGridSignature(req: Request): boolean {
  try {
    const signature = req.headers['x-twilio-email-event-webhook-signature'] as string;
    const timestamp = req.headers['x-twilio-email-event-webhook-timestamp'] as string;

    if (!signature || !timestamp) return false;

    const secret = process.env.SENDGRID_WEBHOOK_SECRET;
    if (!secret) {
      console.warn('SENDGRID_WEBHOOK_SECRET not configured');
      return false;
    }

    // Get the raw body as string
    const body = JSON.stringify(req.body);

    // Create HMAC
    const hmac = createHmac('sha256', secret);
    hmac.update(timestamp + body);
    const digest = hmac.digest('base64');

    // Compare signatures
    return digest === signature;
  } catch (error) {
    console.error('Error verifying SendGrid signature:', error);
    return false;
  }
}

/**
 * Verify webhook signature based on provider
 */
export function verifyWebhookSignature(req: Request, provider: 'resend' | 'sendgrid' | 'generic'): boolean {
  switch (provider) {
    case 'resend':
      return verifyResendSignature(req);
    case 'sendgrid':
      return verifySendGridSignature(req);
    case 'generic':
      // Generic webhooks don't require signature verification
      // but you can implement custom verification logic here
      return true;
    default:
      return false;
  }
}

/**
 * Validate webhook payload structure
 */
export function validateWebhookPayload(payload: any, provider: 'resend' | 'sendgrid' | 'generic'): boolean {
  try {
    switch (provider) {
      case 'resend':
        // Resend webhooks should have type and email
        return !!(payload.type && payload.email);

      case 'sendgrid':
        // SendGrid webhooks should be an array of events
        return Array.isArray(payload);

      case 'generic':
        // Generic webhooks should have distributionId and status
        return !!(payload.distributionId && payload.status);

      default:
        return false;
    }
  } catch (error) {
    console.error('Error validating webhook payload:', error);
    return false;
  }
}
