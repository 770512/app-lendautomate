import { describe, it, expect } from "vitest";
import {
  categorizeNotification,
  groupNotificationsByCategory,
  sortGroupsByPriority,
  getAllCategoryCounts,
  getCategoryColor,
  getCategoryIcon,
  getCategoryLabel,
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from "./notificationGrouping.db";

describe("Notification Grouping", () => {
  describe("categorizeNotification", () => {
    it("should categorize compliance notifications", () => {
      expect(categorizeNotification("compliance_violation")).toBe("compliance");
      expect(categorizeNotification("regulatory_alert")).toBe("compliance");
      expect(categorizeNotification("audit_notice")).toBe("compliance");
    });

    it("should categorize payment notifications", () => {
      expect(categorizeNotification("payment_received")).toBe("payments");
      expect(categorizeNotification("invoice_due")).toBe("payments");
      expect(categorizeNotification("fee_charged")).toBe("payments");
    });

    it("should categorize system notifications", () => {
      expect(categorizeNotification("system_update")).toBe("system");
      expect(categorizeNotification("maintenance_alert")).toBe("system");
    });

    it("should categorize message notifications", () => {
      expect(categorizeNotification("new_message")).toBe("messages");
      expect(categorizeNotification("comment_added")).toBe("messages");
      expect(categorizeNotification("mention_alert")).toBe("messages");
    });

    it("should default to system for unknown types", () => {
      expect(categorizeNotification("unknown")).toBe("system");
      expect(categorizeNotification("")).toBe("system");
    });
  });

  describe("groupNotificationsByCategory", () => {
    it("should group notifications correctly", () => {
      const notifications = [
        { id: 1, type: "compliance_violation", title: "Violation", isRead: false },
        { id: 2, type: "payment_received", title: "Payment", isRead: false },
        { id: 3, type: "new_message", title: "Message", isRead: true },
      ];

      const result = groupNotificationsByCategory(notifications);

      expect(result.groups.length).toBe(3);
      expect(result.totalCount).toBe(3);
      expect(result.unreadCount).toBe(2);
    });

    it("should calculate correct counts per group", () => {
      const notifications = [
        { id: 1, type: "compliance_violation", title: "V1", isRead: false },
        { id: 2, type: "compliance_violation", title: "V2", isRead: false },
        { id: 3, type: "payment_received", title: "P1", isRead: false },
      ];

      const result = groupNotificationsByCategory(notifications);
      const complianceGroup = result.groups.find(g => g.category === "compliance");
      const paymentGroup = result.groups.find(g => g.category === "payments");

      expect(complianceGroup?.count).toBe(2);
      expect(paymentGroup?.count).toBe(1);
    });

    it("should handle empty notifications", () => {
      const result = groupNotificationsByCategory([]);

      expect(result.groups.length).toBe(0);
      expect(result.totalCount).toBe(0);
      expect(result.unreadCount).toBe(0);
    });
  });

  describe("sortGroupsByPriority", () => {
    it("should sort groups by priority", () => {
      const groups = [
        { category: "messages" as NotificationCategory, count: 1, notifications: [], label: "Messages", icon: "MessageSquare", color: "bg-purple-100", isExpanded: true },
        { category: "compliance" as NotificationCategory, count: 2, notifications: [], label: "Compliance", icon: "AlertTriangle", color: "bg-red-100", isExpanded: true },
        { category: "payments" as NotificationCategory, count: 3, notifications: [], label: "Payments", icon: "DollarSign", color: "bg-green-100", isExpanded: true },
      ];

      const sorted = sortGroupsByPriority(groups);

      expect(sorted[0].category).toBe("compliance");
      expect(sorted[1].category).toBe("payments");
      expect(sorted[2].category).toBe("messages");
    });

    it("should maintain original array", () => {
      const groups = [
        { category: "messages" as NotificationCategory, count: 1, notifications: [], label: "Messages", icon: "MessageSquare", color: "bg-purple-100", isExpanded: true },
        { category: "compliance" as NotificationCategory, count: 2, notifications: [], label: "Compliance", icon: "AlertTriangle", color: "bg-red-100", isExpanded: true },
      ];

      const original = [...groups];
      sortGroupsByPriority(groups);

      expect(groups).toEqual(original);
    });
  });

  describe("getAllCategoryCounts", () => {
    it("should return counts for all categories", () => {
      const notifications = [
        { id: 1, type: "compliance_violation", isRead: false },
        { id: 2, type: "compliance_violation", isRead: false },
        { id: 3, type: "payment_received", isRead: false },
        { id: 4, type: "new_message", isRead: false },
        { id: 5, type: "system_update", isRead: false },
      ];

      const counts = getAllCategoryCounts(notifications);

      expect(counts.compliance).toBe(2);
      expect(counts.payments).toBe(1);
      expect(counts.messages).toBe(1);
      expect(counts.system).toBe(1);
    });

    it("should return zero for empty notifications", () => {
      const counts = getAllCategoryCounts([]);

      expect(counts.compliance).toBe(0);
      expect(counts.payments).toBe(0);
      expect(counts.messages).toBe(0);
      expect(counts.system).toBe(0);
    });
  });

  describe("getCategoryColor", () => {
    it("should return correct color for each category", () => {
      expect(getCategoryColor("compliance")).toBe("bg-red-100 text-red-700");
      expect(getCategoryColor("payments")).toBe("bg-green-100 text-green-700");
      expect(getCategoryColor("system")).toBe("bg-blue-100 text-blue-700");
      expect(getCategoryColor("messages")).toBe("bg-purple-100 text-purple-700");
    });
  });

  describe("getCategoryIcon", () => {
    it("should return correct icon for each category", () => {
      expect(getCategoryIcon("compliance")).toBe("AlertTriangle");
      expect(getCategoryIcon("payments")).toBe("DollarSign");
      expect(getCategoryIcon("system")).toBe("Settings");
      expect(getCategoryIcon("messages")).toBe("MessageSquare");
    });
  });

  describe("getCategoryLabel", () => {
    it("should return correct label for each category", () => {
      expect(getCategoryLabel("compliance")).toBe("Compliance");
      expect(getCategoryLabel("payments")).toBe("Payments");
      expect(getCategoryLabel("system")).toBe("System");
      expect(getCategoryLabel("messages")).toBe("Messages");
    });
  });

  describe("NOTIFICATION_CATEGORIES constant", () => {
    it("should have all required categories", () => {
      expect(NOTIFICATION_CATEGORIES).toHaveProperty("compliance");
      expect(NOTIFICATION_CATEGORIES).toHaveProperty("payments");
      expect(NOTIFICATION_CATEGORIES).toHaveProperty("system");
      expect(NOTIFICATION_CATEGORIES).toHaveProperty("messages");
    });

    it("should have required properties for each category", () => {
      Object.values(NOTIFICATION_CATEGORIES).forEach(category => {
        expect(category).toHaveProperty("label");
        expect(category).toHaveProperty("icon");
        expect(category).toHaveProperty("color");
      });
    });
  });

  describe("Group structure", () => {
    it("should have correct group structure", () => {
      const notifications = [
        { id: 1, type: "compliance_violation", title: "V1", isRead: false },
      ];

      const result = groupNotificationsByCategory(notifications);
      const group = result.groups[0];

      expect(group).toHaveProperty("category");
      expect(group).toHaveProperty("label");
      expect(group).toHaveProperty("icon");
      expect(group).toHaveProperty("color");
      expect(group).toHaveProperty("count");
      expect(group).toHaveProperty("notifications");
      expect(group).toHaveProperty("isExpanded");
    });
  });

  describe("Notification categorization edge cases", () => {
    it("should handle case-insensitive categorization", () => {
      expect(categorizeNotification("COMPLIANCE_VIOLATION")).toBe("compliance");
      expect(categorizeNotification("Payment_Received")).toBe("payments");
    });

    it("should handle null/undefined types", () => {
      expect(categorizeNotification(null as any)).toBe("system");
      expect(categorizeNotification(undefined as any)).toBe("system");
    });

    it("should handle partial matches", () => {
      expect(categorizeNotification("compliance_check")).toBe("compliance");
      expect(categorizeNotification("payment_reminder")).toBe("payments");
    });
  });
});
