import { getDb } from "./db";
import { lenderNotifications } from "../drizzle/schema";
import { eq, and, gte, lte, like, desc, sql , isNotNull } from "drizzle-orm";

export interface NotificationSearchParams {
  userId: string;
  tenantId: string;
  query?: string;
  types?: string[];
  startDate?: number;
  endDate?: number;
  isRead?: boolean;
  isArchived?: boolean;
  limit?: number;
  offset?: number;
}

export interface NotificationSearchResult {
  id: number;
  title: string;
  message: string;
  type: string;
  createdAt: number;
  isRead: boolean;
  isArchived: boolean;
  priority?: string;
}

export interface SearchStats {
  total: number;
  unread: number;
  archived: number;
  byType: Record<string, number>;
  dateRange: {
    oldest: number;
    newest: number;
  };
}

/**
 * Search notifications with filters
 */
export async function searchNotifications(
  params: NotificationSearchParams
): Promise<NotificationSearchResult[]> {
  try {
    const database = await getDb();
    if (!database) return [];

    const {
      userId,
      tenantId,
      query,
      types,
      startDate,
      endDate,
      isRead,
      isArchived,
      limit = 50,
      offset = 0,
    } = params;

    let whereConditions = [
      eq(lenderNotifications.userId, Number(userId)),
      eq(lenderNotifications.tenantId, Number(tenantId)),
    ];

    // Full-text search on title and message
    if (query) {
      whereConditions.push(
        sql`(${lenderNotifications.title} LIKE ${`%${query}%`} OR ${lenderNotifications.body} LIKE ${`%${query}%`})`
      );
    }

    // Filter by types
    if (types && types.length > 0) {
      whereConditions.push(
        sql`${lenderNotifications.type} IN (${types.join(",")})`
      );
    }

    // Date range filter
    if (startDate) {
      whereConditions.push(gte(lenderNotifications.createdAt, new Date(startDate)));
    }
    if (endDate) {
      whereConditions.push(lte(lenderNotifications.createdAt, new Date(endDate)));
    }

    // Read status filter
    if (isRead !== undefined) {
      whereConditions.push(eq(lenderNotifications.isRead, isRead));
    }

    // Archive status filter
    if (isArchived !== undefined) {
      whereConditions.push(eq(lenderNotifications.isArchived, isArchived));
    }

    const result = await database
      .select()
      .from(lenderNotifications)
      .where(and(...whereConditions))
      .orderBy(desc(lenderNotifications.createdAt))
      .limit(limit)
      .offset(offset);

    return (result || []).map(n => ({
      id: n.id,
      title: n.title || "",
      message: n.body || "",
      type: n.type || "",
      createdAt: n.createdAt instanceof Date ? n.createdAt.getTime() : (n.createdAt || 0),
      isRead: n.isRead || false,
      isArchived: n.isArchived || false,
      priority: n.priority,
    }));
  } catch (error) {
    console.error("[NotificationHistory] Error searching notifications:", error);
    return [];
  }
}

/**
 * Get notification count for search results
 */
export async function getSearchResultCount(
  params: NotificationSearchParams
): Promise<number> {
  try {
    const database = await getDb();
    if (!database) return 0;

    const {
      userId,
      tenantId,
      query,
      types,
      startDate,
      endDate,
      isRead,
      isArchived,
    } = params;

    let whereConditions = [
      eq(lenderNotifications.userId, Number(userId)),
      eq(lenderNotifications.tenantId, Number(tenantId)),
    ];

    if (query) {
      whereConditions.push(
        sql`(${lenderNotifications.title} LIKE ${`%${query}%`} OR ${lenderNotifications.body} LIKE ${`%${query}%`})`
      );
    }

    if (types && types.length > 0) {
      whereConditions.push(
        sql`${lenderNotifications.type} IN (${types.join(",")})`
      );
    }

    if (startDate) {
      whereConditions.push(gte(lenderNotifications.createdAt, new Date(startDate)));
    }
    if (endDate) {
      whereConditions.push(lte(lenderNotifications.createdAt, new Date(endDate)));
    }

    if (isRead !== undefined) {
      whereConditions.push(eq(lenderNotifications.isRead, isRead));
    }

    if (isArchived !== undefined) {
      whereConditions.push(eq(lenderNotifications.isArchived, isArchived));
    }

    const result = await database
      .select({ count: sql`COUNT(*)` })
      .from(lenderNotifications)
      .where(and(...whereConditions));

    return Number(result?.[0]?.count ?? 0);
  } catch (error) {
    console.error("[NotificationHistory] Error counting search results:", error);
    return 0;
  }
}

/**
 * Get search statistics
 */
export async function getSearchStats(
  userId: string,
  tenantId: string
): Promise<SearchStats> {
  try {
    const database = await getDb();
    if (!database) {
      return {
        total: 0,
        unread: 0,
        archived: 0,
        byType: {},
        dateRange: { oldest: 0, newest: 0 },
      };
    }

    const notifications = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, Number(userId)),
          eq(lenderNotifications.tenantId, Number(tenantId))
        )
      );

    if (!notifications || notifications.length === 0) {
      return {
        total: 0,
        unread: 0,
        archived: 0,
        byType: {},
        dateRange: { oldest: 0, newest: 0 },
      };
    }

    const byType: Record<string, number> = {};
    let unread = 0;
    let archived = 0;
    let oldest = Date.now();
    let newest = 0;

    notifications.forEach(n => {
      // Count by type
      const type = n.type || "Other";
      byType[type] = (byType[type] || 0) + 1;

      // Count unread
      if (!n.isRead) unread++;

      // Count archived
      if (n.isArchived) archived++;

      // Track date range
      if (n.createdAt) {
        const ts = n.createdAt instanceof Date ? n.createdAt.getTime() : Number(n.createdAt);
        oldest = Math.min(oldest, ts);
        newest = Math.max(newest, ts);
      }
    });

    return {
      total: notifications.length,
      unread,
      archived,
      byType,
      dateRange: { oldest, newest },
    };
  } catch (error) {
    console.error("[NotificationHistory] Error getting search stats:", error);
    return {
      total: 0,
      unread: 0,
      archived: 0,
      byType: {},
      dateRange: { oldest: 0, newest: 0 },
    };
  }
}

/**
 * Export notifications as CSV
 */
export async function exportNotificationsAsCSV(
  params: NotificationSearchParams
): Promise<string> {
  try {
    const notifications = await searchNotifications({
      ...params,
      limit: 10000, // Max export limit
    });

    if (notifications.length === 0) {
      return "id,title,message,type,createdAt,isRead,isArchived\n";
    }

    // CSV header
    const header = "id,title,message,type,createdAt,isRead,isArchived\n";

    // CSV rows
    const rows = notifications
      .map(n => {
        const createdDate = new Date(n.createdAt).toISOString();
        const title = escapeCSV(n.title);
        const message = escapeCSV(n.body);
        const type = escapeCSV(n.type);

        return `${n.id},"${title}","${message}","${type}","${createdDate}",${n.isRead},${n.isArchived}`;
      })
      .join("\n");

    return header + rows;
  } catch (error) {
    console.error("[NotificationHistory] Error exporting CSV:", error);
    return "";
  }
}

/**
 * Get notification detail
 */
export async function getNotificationDetail(
  notificationId: number,
  userId: string,
  tenantId: string
): Promise<any | null> {
  try {
    const database = await getDb();
    if (!database) return null;

    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.id, notificationId),
          eq(lenderNotifications.userId, Number(userId)),
          eq(lenderNotifications.tenantId, Number(tenantId))
        )
      );

    return result?.[0] || null;
  } catch (error) {
    console.error("[NotificationHistory] Error fetching notification detail:", error);
    return null;
  }
}

/**
 * Get notification types for filter
 */
export async function getNotificationTypes(
  userId: string,
  tenantId: string
): Promise<string[]> {
  try {
    const database = await getDb();
    if (!database) return [];

    const result = await database
      .selectDistinct({ type: lenderNotifications.type })
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, Number(userId)),
          eq(lenderNotifications.tenantId, Number(tenantId))
        )
      );

    return (result || [])
      .map(r => r.type)
      .filter(t => t)
      .sort();
  } catch (error) {
    console.error("[NotificationHistory] Error fetching notification types:", error);
    return [];
  }
}

/**
 * Delete old notifications (archive cleanup)
 */
export async function deleteOldNotifications(
  userId: string,
  tenantId: string,
  beforeDate: number
): Promise<number> {
  try {
    const database = await getDb();
    if (!database) return 0;

    const result = await database
      .delete(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, Number(userId)),
          eq(lenderNotifications.tenantId, Number(tenantId)),
          lte(lenderNotifications.createdAt, new Date(beforeDate)),
          isNotNull(lenderNotifications.readAt)
        )
      );

    console.log(`[NotificationHistory] Deleted ${result} old notifications`);
    return (result as any)?.[0]?.affectedRows ?? 0;
  } catch (error) {
    console.error("[NotificationHistory] Error deleting old notifications:", error);
    return 0;
  }
}

/**
 * Escape CSV special characters
 */
function escapeCSV(text: string): string {
  if (!text) return "";
  return text.replace(/"/g, '""').replace(/\n/g, " ");
}
