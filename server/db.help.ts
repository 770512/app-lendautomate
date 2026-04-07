import { getDb } from "./db";
import { helpAnalytics, helpContentManagement } from "../../drizzle/schema";
import { eq, and, desc, gte, lte } from "drizzle-orm";
import type { InsertHelpAnalytic, InsertHelpContentManagement } from "../../drizzle/schema";

// ─────────────────────────────────────────────
// HELP ANALYTICS QUERIES
// ─────────────────────────────────────────────

export async function trackHelpAnalytic(data: InsertHelpAnalytic) {
  const db = await getDb();
  if (!db) throw new Error('Database connection failed');
  return db.insert(helpAnalytics).values(data);
}

export async function getHelpAnalyticsByTenant(tenantId: number, startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(helpAnalytics).where(eq(helpAnalytics.tenantId, tenantId));
  
  if (startDate && endDate) {
    query = query.where(
      and(
        gte(helpAnalytics.createdAt, startDate),
        lte(helpAnalytics.createdAt, endDate)
      )
    );
  }
  
  return query.orderBy(desc(helpAnalytics.createdAt));
}

export async function getHelpAnalyticsByPage(tenantId: number, pageId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(helpAnalytics)
    .where(and(eq(helpAnalytics.tenantId, tenantId), eq(helpAnalytics.pageId, pageId)))
    .orderBy(desc(helpAnalytics.createdAt));
}

export async function getHelpMetrics(tenantId: number, startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return { totalViews: 0, totalExpands: 0, totalClicks: 0, totalSearches: 0, totalTimeSpent: 0, engagementRate: 0, pageMetrics: [] };
  let query = db.select().from(helpAnalytics).where(eq(helpAnalytics.tenantId, tenantId));
  
  if (startDate && endDate) {
    query = query.where(
      and(
        gte(helpAnalytics.createdAt, startDate),
        lte(helpAnalytics.createdAt, endDate)
      )
    );
  }
  
  const records = await query;
  
  // Calculate metrics
  const totalViews = records.filter(r => r.eventType === 'view').length;
  const totalExpands = records.filter(r => r.eventType === 'expand').length;
  const totalClicks = records.filter(r => r.eventType === 'click').length;
  const totalSearches = records.filter(r => r.eventType === 'search').length;
  const totalTimeSpent = records.reduce((sum, r) => sum + (r.timeSpent || 0), 0);
  
  // Group by page
  const pageMetrics = records.reduce((acc, record) => {
    if (!acc[record.pageId]) {
      acc[record.pageId] = { pageId: record.pageId, views: 0, expands: 0, clicks: 0, searches: 0, timeSpent: 0 };
    }
    acc[record.pageId].views += record.eventType === 'view' ? 1 : 0;
    acc[record.pageId].expands += record.eventType === 'expand' ? 1 : 0;
    acc[record.pageId].clicks += record.eventType === 'click' ? 1 : 0;
    acc[record.pageId].searches += record.eventType === 'search' ? 1 : 0;
    acc[record.pageId].timeSpent += record.timeSpent || 0;
    return acc;
  }, {} as Record<string, any>);
  
  return {
    totalViews,
    totalExpands,
    totalClicks,
    totalSearches,
    totalTimeSpent,
    engagementRate: totalViews > 0 ? ((totalExpands + totalClicks) / totalViews * 100).toFixed(2) : 0,
    pageMetrics: Object.values(pageMetrics).sort((a: any, b: any) => b.views - a.views),
  };
}

export async function getTopHelpPages(tenantId: number, limit: number = 10) {
  const db = await getDb();
  if (!db) return [];
  const records = await db
    .select()
    .from(helpAnalytics)
    .where(eq(helpAnalytics.tenantId, tenantId));
  
  const pageMetrics = records.reduce((acc, record) => {
    if (!acc[record.pageId]) {
      acc[record.pageId] = { pageId: record.pageId, views: 0, engagements: 0 };
    }
    acc[record.pageId].views += record.eventType === 'view' ? 1 : 0;
    acc[record.pageId].engagements += record.eventType === 'expand' || record.eventType === 'click' ? 1 : 0;
    return acc;
  }, {} as Record<string, any>);
  
  return Object.values(pageMetrics)
    .sort((a: any, b: any) => b.views - a.views)
    .slice(0, limit);
}

// ─────────────────────────────────────────────
// HELP CONTENT MANAGEMENT QUERIES
// ─────────────────────────────────────────────

export async function getHelpContent(tenantId: number, pageId: string, templateId: string) {
  const db = await getDb();
  if (!db) return null;
  return db
    .select()
    .from(helpContentManagement)
    .where(
      and(
        eq(helpContentManagement.tenantId, tenantId),
        eq(helpContentManagement.pageId, pageId),
        eq(helpContentManagement.templateId, templateId),
        eq(helpContentManagement.isActive, true)
      )
    )
    .then(rows => rows[0] || null);
}

export async function getAllHelpContent(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(helpContentManagement)
    .where(eq(helpContentManagement.tenantId, tenantId))
    .orderBy(desc(helpContentManagement.updatedAt));
}

export async function getHelpContentByPage(tenantId: number, pageId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(helpContentManagement)
    .where(and(eq(helpContentManagement.tenantId, tenantId), eq(helpContentManagement.pageId, pageId)))
    .orderBy(desc(helpContentManagement.updatedAt));
}

export async function createHelpContent(data: InsertHelpContentManagement) {
  const db = await getDb();
  if (!db) throw new Error('Database connection failed');
  return db.insert(helpContentManagement).values(data);
}

export async function updateHelpContent(id: number, data: Partial<InsertHelpContentManagement>) {
  const db = await getDb();
  if (!db) throw new Error('Database connection failed');
  return db.update(helpContentManagement).set(data).where(eq(helpContentManagement.id, id));
}

export async function deleteHelpContent(id: number) {
  const db = await getDb();
  if (!db) throw new Error('Database connection failed');
  return db.delete(helpContentManagement).where(eq(helpContentManagement.id, id));
}

export async function toggleHelpContentActive(id: number, isActive: boolean) {
  const db = await getDb();
  if (!db) throw new Error('Database connection failed');
  return db.update(helpContentManagement).set({ isActive }).where(eq(helpContentManagement.id, id));
}
