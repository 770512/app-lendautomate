/**
 * Email Delivery Tracking Helpers
 * Functions for tracking email delivery events and calculating metrics
 */
import { getDb } from "../db";
import {
  emailDeliveryEvents,
  emailCampaigns,
} from "../../drizzle/schema";
import { eq, and, gte, lte, count, sum } from "drizzle-orm";

/**
 * Create a new email campaign
 */
export async function createEmailCampaign(
  tenantId: number,
  campaignType: "digest" | "notification" | "reminder" | "alert" | "marketing",
  subject: string
) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const result = await db.insert(emailCampaigns).values({
    tenantId,
    campaignType,
    subject,
  });
  return result;
}

/**
 * Record an email delivery event
 */
export async function recordEmailEvent(
  tenantId: number,
  campaignId: number | null,
  emailId: string,
  recipientEmail: string,
  eventType: "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed",
  metadata?: Record<string, any>
) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  await db.insert(emailDeliveryEvents).values({
    tenantId,
    campaignId,
    emailId,
    recipientEmail,
    eventType,
    timestamp: new Date(),
    metadata: metadata ? JSON.stringify(metadata) : null,
  });

  // Update campaign counters
  if (campaignId) {
    await updateCampaignMetrics(campaignId, eventType);
  }
}

/**
 * Update campaign metrics based on event type
 */
async function updateCampaignMetrics(
  campaignId: number,
  eventType: string
) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const updates: Record<string, any> = {};

  switch (eventType) {
    case "sent":
      updates.sentCount = { _inc: 1 };
      break;
    case "delivered":
      updates.deliveredCount = { _inc: 1 };
      break;
    case "opened":
      updates.openCount = { _inc: 1 };
      break;
    case "clicked":
      updates.clickCount = { _inc: 1 };
      break;
    case "bounced":
      updates.bounceCount = { _inc: 1 };
      break;
    case "complained":
      updates.complaintCount = { _inc: 1 };
      break;
    case "unsubscribed":
      updates.unsubscribeCount = { _inc: 1 };
      break;
  }

  // Note: Drizzle doesn't support increment directly, so we fetch and update
  const campaign = await db.select().from(emailCampaigns).where(eq(emailCampaigns.id, campaignId)).limit(1);
  if (campaign.length === 0) return;

  const current = campaign[0];
  const updateData: any = { ...current };

  switch (eventType) {
    case "sent":
      updateData.sentCount = (current.sentCount || 0) + 1;
      break;
    case "delivered":
      updateData.deliveredCount = (current.deliveredCount || 0) + 1;
      break;
    case "opened":
      updateData.openCount = (current.openCount || 0) + 1;
      break;
    case "clicked":
      updateData.clickCount = (current.clickCount || 0) + 1;
      break;
    case "bounced":
      updateData.bounceCount = (current.bounceCount || 0) + 1;
      break;
    case "complained":
      updateData.complaintCount = (current.complaintCount || 0) + 1;
      break;
    case "unsubscribed":
      updateData.unsubscribeCount = (current.unsubscribeCount || 0) + 1;
      break;
  }

  await db.update(emailCampaigns)
    .set(updateData)
    .where(eq(emailCampaigns.id, campaignId));
}

/**
 * Get bounce rate for a campaign
 */
export async function getBounceRate(campaignId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const campaign = await db.select().from(emailCampaigns).where(eq(emailCampaigns.id, campaignId)).limit(1);
  if (campaign.length === 0) return 0;

  const c = campaign[0];
  const totalSent = c.sentCount || 0;
  if (totalSent === 0) return 0;

  return (c.bounceCount || 0) / totalSent;
}

/**
 * Get open rate for a campaign
 */
export async function getOpenRate(campaignId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const campaign = await db.select().from(emailCampaigns).where(eq(emailCampaigns.id, campaignId)).limit(1);
  if (campaign.length === 0) return 0;

  const c = campaign[0];
  const totalDelivered = c.deliveredCount || 0;
  if (totalDelivered === 0) return 0;

  return (c.openCount || 0) / totalDelivered;
}

/**
 * Get click rate for a campaign
 */
export async function getClickRate(campaignId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const campaign = await db.select().from(emailCampaigns).where(eq(emailCampaigns.id, campaignId)).limit(1);
  if (campaign.length === 0) return 0;

  const c = campaign[0];
  const totalDelivered = c.deliveredCount || 0;
  if (totalDelivered === 0) return 0;

  return (c.clickCount || 0) / totalDelivered;
}

/**
 * Get delivery stats for a campaign
 */
export async function getCampaignStats(campaignId: number) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const campaign = await db.select().from(emailCampaigns).where(eq(emailCampaigns.id, campaignId)).limit(1);
  if (campaign.length === 0) return null;

  const c = campaign[0];
  const bounceRate = await getBounceRate(campaignId);
  const openRate = await getOpenRate(campaignId);
  const clickRate = await getClickRate(campaignId);

  return {
    id: c.id,
    campaignType: c.campaignType,
    subject: c.subject,
    sentCount: c.sentCount || 0,
    deliveredCount: c.deliveredCount || 0,
    bounceCount: c.bounceCount || 0,
    openCount: c.openCount || 0,
    clickCount: c.clickCount || 0,
    complaintCount: c.complaintCount || 0,
    unsubscribeCount: c.unsubscribeCount || 0,
    bounceRate: (bounceRate * 100).toFixed(2) + "%",
    openRate: (openRate * 100).toFixed(2) + "%",
    clickRate: (clickRate * 100).toFixed(2) + "%",
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

/**
 * Get delivery events for a campaign
 */
export async function getCampaignEvents(
  campaignId: number,
  limit: number = 100,
  offset: number = 0
) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const events = await db
    .select()
    .from(emailDeliveryEvents)
    .where(eq(emailDeliveryEvents.campaignId, campaignId))
    .orderBy(emailDeliveryEvents.timestamp)
    .limit(limit)
    .offset(offset);

  return events;
}

/**
 * Get bounce events for a campaign
 */
export async function getBounceEvents(campaignId: number) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const bounces = await db
    .select()
    .from(emailDeliveryEvents)
    .where(
      and(
        eq(emailDeliveryEvents.campaignId, campaignId),
        eq(emailDeliveryEvents.eventType, "bounced")
      )
    )
    .orderBy(emailDeliveryEvents.timestamp);

  return bounces;
}

/**
 * Get open events for a campaign
 */
export async function getOpenEvents(campaignId: number) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const opens = await db
    .select()
    .from(emailDeliveryEvents)
    .where(
      and(
        eq(emailDeliveryEvents.campaignId, campaignId),
        eq(emailDeliveryEvents.eventType, "opened")
      )
    )
    .orderBy(emailDeliveryEvents.timestamp);

  return opens;
}

/**
 * Get tenant-wide email stats
 */
export async function getTenantEmailStats(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  const campaigns = await db
    .select()
    .from(emailCampaigns)
    .where(eq(emailCampaigns.tenantId, tenantId));

  const totalSent = campaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);
  const totalBounces = campaigns.reduce((sum, c) => sum + (c.bounceCount || 0), 0);
  const totalOpens = campaigns.reduce((sum, c) => sum + (c.openCount || 0), 0);
  const totalClicks = campaigns.reduce((sum, c) => sum + (c.clickCount || 0), 0);

  return {
    totalCampaigns: campaigns.length,
    totalSent,
    totalBounces,
    totalOpens,
    totalClicks,
    overallBounceRate: totalSent === 0 ? "0%" : ((totalBounces / totalSent) * 100).toFixed(2) + "%",
    overallOpenRate: totalSent === 0 ? "0%" : ((totalOpens / totalSent) * 100).toFixed(2) + "%",
    overallClickRate: totalSent === 0 ? "0%" : ((totalClicks / totalSent) * 100).toFixed(2) + "%",
    campaigns: campaigns.map(c => ({
      id: c.id,
      campaignType: c.campaignType,
      subject: c.subject,
      sentCount: c.sentCount || 0,
      bounceCount: c.bounceCount || 0,
      openCount: c.openCount || 0,
      clickCount: c.clickCount || 0,
      createdAt: c.createdAt,
    })),
  };
}
