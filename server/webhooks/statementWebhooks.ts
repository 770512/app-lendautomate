import { Request, Response } from 'express';
import { getDb } from '../db';
import { statementDistributions } from '../../drizzle/schema_investor_reporting';
import { eq } from 'drizzle-orm';
import { verifyWebhookSignature } from '../_core/webhookVerification';

/**
 * Statement Webhook Handlers
 * Handles delivery status updates from email service providers (Resend, SendGrid)
 */

/**
 * Handle email delivery status updates from Resend
 * Webhook events: email.sent, email.delivered, email.bounced, email.complained, email.opened
 */
export async function handleResendWebhook(req: Request, res: Response) {
  try {
    // Verify webhook signature
    const isValid = verifyWebhookSignature(req, 'resend');
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const event = req.body;
    const db = await getDb();

    if (!db) {
      return res.status(500).json({ error: 'Database connection failed' });
    }

    // Extract metadata from email
    const metadata = event.email?.metadata || {};
    const distributionId = metadata.distributionId;
    const statementId = metadata.statementId;

    if (!distributionId) {
      return res.status(400).json({ error: 'Missing distributionId in metadata' });
    }

    // Handle different event types
    switch (event.type) {
      case 'email.delivered':
        await db
          .update(statementDistributions)
          .set({
            status: 'sent',
            sentAt: new Date(),
            deliveryStatus: 'delivered',
            deliveryTimestamp: new Date(),
          })
          .where(eq(statementDistributions.id, distributionId));
        break;

      case 'email.opened':
        await db
          .update(statementDistributions)
          .set({
            status: 'viewed',
            viewedAt: new Date(),
            deliveryStatus: 'opened',
            viewTimestamp: new Date(),
          })
          .where(eq(statementDistributions.id, distributionId));
        break;

      case 'email.bounced':
        await db
          .update(statementDistributions)
          .set({
            status: 'failed',
            deliveryStatus: 'bounced',
            failureReason: `Email bounced: ${event.bounce?.type || 'Unknown'}`,
            failureTimestamp: new Date(),
          })
          .where(eq(statementDistributions.id, distributionId));
        break;

      case 'email.complained':
        await db
          .update(statementDistributions)
          .set({
            status: 'failed',
            deliveryStatus: 'complained',
            failureReason: 'Email marked as spam/complaint',
            failureTimestamp: new Date(),
          })
          .where(eq(statementDistributions.id, distributionId));
        break;

      case 'email.sent':
        await db
          .update(statementDistributions)
          .set({
            status: 'sent',
            sentAt: new Date(),
            deliveryStatus: 'sent',
          })
          .where(eq(statementDistributions.id, distributionId));
        break;
    }

    // Log webhook event for debugging
    console.log(`[Resend Webhook] ${event.type} - Distribution: ${distributionId}`);

    res.json({ success: true, eventType: event.type });
  } catch (error) {
    console.error('Error handling Resend webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Handle email delivery status updates from SendGrid
 * Webhook events: delivered, open, bounce, spamreport, unsubscribe
 */
export async function handleSendGridWebhook(req: Request, res: Response) {
  try {
    // Verify webhook signature
    const isValid = verifyWebhookSignature(req, 'sendgrid');
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const events = req.body;
    const db = await getDb();

    if (!db) {
      return res.status(500).json({ error: 'Database connection failed' });
    }

    // Process each event
    for (const event of events) {
      const metadata = event.custom_args || {};
      const distributionId = metadata.distributionId;

      if (!distributionId) {
        continue;
      }

      switch (event.event) {
        case 'delivered':
          await db
            .update(statementDistributions)
            .set({
              status: 'sent',
              sentAt: new Date(event.timestamp * 1000),
              deliveryStatus: 'delivered',
              deliveryTimestamp: new Date(event.timestamp * 1000),
            })
            .where(eq(statementDistributions.id, distributionId));
          break;

        case 'open':
          await db
            .update(statementDistributions)
            .set({
              status: 'viewed',
              viewedAt: new Date(event.timestamp * 1000),
              deliveryStatus: 'opened',
              viewTimestamp: new Date(event.timestamp * 1000),
            })
            .where(eq(statementDistributions.id, distributionId));
          break;

        case 'bounce':
          await db
            .update(statementDistributions)
            .set({
              status: 'failed',
              deliveryStatus: 'bounced',
              failureReason: `Email bounced: ${event.reason || 'Unknown'}`,
              failureTimestamp: new Date(event.timestamp * 1000),
            })
            .where(eq(statementDistributions.id, distributionId));
          break;

        case 'spamreport':
          await db
            .update(statementDistributions)
            .set({
              status: 'failed',
              deliveryStatus: 'complained',
              failureReason: 'Email marked as spam',
              failureTimestamp: new Date(event.timestamp * 1000),
            })
            .where(eq(statementDistributions.id, distributionId));
          break;

        case 'unsubscribe':
          await db
            .update(statementDistributions)
            .set({
              status: 'failed',
              deliveryStatus: 'unsubscribed',
              failureReason: 'Recipient unsubscribed',
              failureTimestamp: new Date(event.timestamp * 1000),
            })
            .where(eq(statementDistributions.id, distributionId));
          break;
      }

      console.log(`[SendGrid Webhook] ${event.event} - Distribution: ${distributionId}`);
    }

    res.json({ success: true, processed: events.length });
  } catch (error) {
    console.error('Error handling SendGrid webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Handle email delivery status updates from generic webhook
 * Allows custom email providers to report delivery status
 */
export async function handleGenericWebhook(req: Request, res: Response) {
  try {
    const { distributionId, status, timestamp, reason } = req.body;

    if (!distributionId) {
      return res.status(400).json({ error: 'Missing distributionId' });
    }

    const db = await getDb();
    if (!db) {
      return res.status(500).json({ error: 'Database connection failed' });
    }

    const updateData: any = {
      deliveryStatus: status,
    };

    switch (status) {
      case 'delivered':
      case 'sent':
        updateData.status = 'sent';
        updateData.sentAt = new Date(timestamp || Date.now());
        updateData.deliveryTimestamp = new Date(timestamp || Date.now());
        break;

      case 'opened':
      case 'viewed':
        updateData.status = 'viewed';
        updateData.viewedAt = new Date(timestamp || Date.now());
        updateData.viewTimestamp = new Date(timestamp || Date.now());
        break;

      case 'failed':
      case 'bounced':
      case 'complained':
        updateData.status = 'failed';
        updateData.failureReason = reason || `Delivery failed: ${status}`;
        updateData.failureTimestamp = new Date(timestamp || Date.now());
        break;
    }

    await db
      .update(statementDistributions)
      .set(updateData)
      .where(eq(statementDistributions.id, distributionId));

    console.log(`[Generic Webhook] ${status} - Distribution: ${distributionId}`);

    res.json({ success: true, status });
  } catch (error) {
    console.error('Error handling generic webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Get webhook delivery status for a distribution
 */
export async function getDistributionStatus(distributionId: string) {
  try {
    const db = await getDb();
    if (!db) {
      throw new Error('Database connection failed');
    }

    const result = await db
      .select()
      .from(statementDistributions)
      .where(eq(statementDistributions.id, distributionId))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    return result[0];
  } catch (error) {
    console.error('Error fetching distribution status:', error);
    throw error;
  }
}

/**
 * Retry failed delivery
 */
export async function retryFailedDelivery(distributionId: string) {
  try {
    const db = await getDb();
    if (!db) {
      throw new Error('Database connection failed');
    }

    // Get the distribution
    const result = await db
      .select()
      .from(statementDistributions)
      .where(eq(statementDistributions.id, distributionId))
      .limit(1);

    if (result.length === 0) {
      throw new Error('Distribution not found');
    }

    const distribution = result[0];

    // Reset status for retry
    await db
      .update(statementDistributions)
      .set({
        status: 'sent',
        deliveryStatus: 'retrying',
        failureReason: null,
        failureTimestamp: null,
        retryCount: (distribution.retryCount || 0) + 1,
      })
      .where(eq(statementDistributions.id, distributionId));

    // TODO: Trigger email resend via email service

    return { success: true, retryCount: (distribution.retryCount || 0) + 1 };
  } catch (error) {
    console.error('Error retrying delivery:', error);
    throw error;
  }
}
