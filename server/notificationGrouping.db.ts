import { lenderNotifications } from "../../drizzle/schema";

export type NotificationCategory = "compliance" | "payments" | "system" | "messages";

export interface NotificationGroup {
  category: NotificationCategory;
  label: string;
  icon: string;
  color: string;
  count: number;
  notifications: any[];
  isExpanded: boolean;
}

export interface GroupedNotifications {
  groups: NotificationGroup[];
  totalCount: number;
  unreadCount: number;
}

/**
 * Notification category definitions
 */
export const NOTIFICATION_CATEGORIES: Record<NotificationCategory, { label: string; icon: string; color: string }> = {
  compliance: {
    label: "Compliance",
    icon: "AlertTriangle",
    color: "bg-red-100 text-red-700",
  },
  payments: {
    label: "Payments",
    icon: "DollarSign",
    color: "bg-green-100 text-green-700",
  },
  system: {
    label: "System",
    icon: "Settings",
    color: "bg-blue-100 text-blue-700",
  },
  messages: {
    label: "Messages",
    icon: "MessageSquare",
    color: "bg-purple-100 text-purple-700",
  },
};

/**
 * Categorize a notification based on its type
 */
export function categorizeNotification(notificationType: string): NotificationCategory {
  const type = notificationType?.toLowerCase() || "";

  if (
    type.includes("compliance") ||
    type.includes("violation") ||
    type.includes("regulatory") ||
    type.includes("audit")
  ) {
    return "compliance";
  }

  if (
    type.includes("payment") ||
    type.includes("invoice") ||
    type.includes("fee") ||
    type.includes("charge")
  ) {
    return "payments";
  }

  if (
    type.includes("message") ||
    type.includes("comment") ||
    type.includes("mention") ||
    type.includes("chat")
  ) {
    return "messages";
  }

  return "system";
}

/**
 * Group notifications by category
 */
export function groupNotificationsByCategory(
  notifications: any[]
): GroupedNotifications {
  const groups: Record<NotificationCategory, NotificationGroup> = {
    compliance: {
      category: "compliance",
      label: NOTIFICATION_CATEGORIES.compliance.label,
      icon: NOTIFICATION_CATEGORIES.compliance.icon,
      color: NOTIFICATION_CATEGORIES.compliance.color,
      count: 0,
      notifications: [],
      isExpanded: true,
    },
    payments: {
      category: "payments",
      label: NOTIFICATION_CATEGORIES.payments.label,
      icon: NOTIFICATION_CATEGORIES.payments.icon,
      color: NOTIFICATION_CATEGORIES.payments.color,
      count: 0,
      notifications: [],
      isExpanded: true,
    },
    system: {
      category: "system",
      label: NOTIFICATION_CATEGORIES.system.label,
      icon: NOTIFICATION_CATEGORIES.system.icon,
      color: NOTIFICATION_CATEGORIES.system.color,
      count: 0,
      notifications: [],
      isExpanded: true,
    },
    messages: {
      category: "messages",
      label: NOTIFICATION_CATEGORIES.messages.label,
      icon: NOTIFICATION_CATEGORIES.messages.icon,
      color: NOTIFICATION_CATEGORIES.messages.color,
      count: 0,
      notifications: [],
      isExpanded: true,
    },
  };

  // Group notifications
  notifications.forEach(notification => {
    const category = categorizeNotification(notification.type);
    groups[category].notifications.push(notification);
    groups[category].count++;
  });

  // Calculate totals
  const totalCount = notifications.length;
  const unreadCount = notifications.filter(n => !n.isRead).length;

  // Return only groups with notifications
  const activeGroups = Object.values(groups).filter(g => g.count > 0);

  return {
    groups: activeGroups,
    totalCount,
    unreadCount,
  };
}

/**
 * Get category color class
 */
export function getCategoryColor(category: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES[category]?.color || "bg-gray-100 text-gray-700";
}

/**
 * Get category icon
 */
export function getCategoryIcon(category: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES[category]?.icon || "Bell";
}

/**
 * Get category label
 */
export function getCategoryLabel(category: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES[category]?.label || "Other";
}

/**
 * Sort groups by priority (compliance first, then payments, system, messages)
 */
export function sortGroupsByPriority(groups: NotificationGroup[]): NotificationGroup[] {
  const priority: Record<NotificationCategory, number> = {
    compliance: 0,
    payments: 1,
    system: 2,
    messages: 3,
  };

  return [...groups].sort((a, b) => priority[a.category] - priority[b.category]);
}

/**
 * Filter notifications by category
 */
export function filterNotificationsByCategory(
  notifications: any[],
  category: NotificationCategory
): any[] {
  return notifications.filter(n => categorizeNotification(n.type) === category);
}

/**
 * Get notification count by category
 */
export function getCountByCategory(
  notifications: any[],
  category: NotificationCategory
): number {
  return filterNotificationsByCategory(notifications, category).length;
}

/**
 * Get all category counts
 */
export function getAllCategoryCounts(notifications: any[]): Record<NotificationCategory, number> {
  return {
    compliance: getCountByCategory(notifications, "compliance"),
    payments: getCountByCategory(notifications, "payments"),
    system: getCountByCategory(notifications, "system"),
    messages: getCountByCategory(notifications, "messages"),
  };
}
