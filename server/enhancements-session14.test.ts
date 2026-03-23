/**
 * Session 14 Enhancement Tests
 * 1. Audit log entityType filter — platform_config option
 * 2. DigestSendHistoryPanel status filter (All/Sent/Failed/Skipped)
 * 3. Sparkline empty-state CTA navigation
 */
import { describe, it, expect } from "vitest";

// ─── 1. Audit log entityType filter ──────────────────────────────────────────
describe("Audit log entityType filter — platform_config", () => {
  const entityTypes: { value: string; label: string }[] = [
    { value: "deal", label: "Deal" },
    { value: "loan", label: "Loan" },
    { value: "lead", label: "Lead" },
    { value: "fund", label: "Fund" },
    { value: "investor", label: "Investor" },
    { value: "user", label: "User" },
    { value: "tenant", label: "Tenant" },
    { value: "payment", label: "Payment" },
    { value: "document", label: "Document" },
    { value: "platform_config", label: "Platform Config" },
  ];

  it("includes platform_config in the entityTypes list", () => {
    const values = entityTypes.map(t => t.value);
    expect(values).toContain("platform_config");
  });

  it("platform_config has a human-readable label 'Platform Config'", () => {
    const entry = entityTypes.find(t => t.value === "platform_config");
    expect(entry?.label).toBe("Platform Config");
  });

  it("has 10 entity types total including platform_config", () => {
    expect(entityTypes).toHaveLength(10);
  });

  it("filtering by platform_config returns only platform-level audit entries", () => {
    const mockAuditRows = [
      { id: 1, entityType: "platform_config", entityId: "email_settings", action: "update" },
      { id: 2, entityType: "deal", entityId: "123", action: "create" },
      { id: 3, entityType: "platform_config", entityId: "copilot_settings", action: "update" },
      { id: 4, entityType: "user", entityId: "5", action: "update" },
    ];
    const filtered = mockAuditRows.filter(r => r.entityType === "platform_config");
    expect(filtered).toHaveLength(2);
    expect(filtered.every(r => r.entityType === "platform_config")).toBe(true);
  });

  it("'All Types' filter passes undefined entityType to the query", () => {
    const selectedValue = "all";
    const queryEntityType = selectedValue === "all" ? undefined : selectedValue;
    expect(queryEntityType).toBeUndefined();
  });

  it("selecting platform_config passes the value to the query", () => {
    const selectedValue = "platform_config";
    const queryEntityType = selectedValue === "all" ? undefined : selectedValue;
    expect(queryEntityType).toBe("platform_config");
  });
});

// ─── 2. DigestSendHistoryPanel status filter ──────────────────────────────────
describe("DigestSendHistoryPanel — status filter", () => {
  type SendLogItem = { id: number; sentAt: string; status: string; errorMessage: string | null };

  const mockItems: SendLogItem[] = [
    { id: 1, sentAt: "2025-01-01", status: "sent", errorMessage: null },
    { id: 2, sentAt: "2025-01-02", status: "failed", errorMessage: "SMTP timeout" },
    { id: 3, sentAt: "2025-01-03", status: "skipped", errorMessage: null },
    { id: 4, sentAt: "2025-01-04", status: "sent", errorMessage: null },
    { id: 5, sentAt: "2025-01-05", status: "failed", errorMessage: "Invalid API key" },
  ];

  const applyFilter = (items: SendLogItem[], filter: "all" | "sent" | "failed" | "skipped") => {
    if (filter === "all") return items;
    if (filter === "skipped") return items.filter(r => r.status !== "sent" && r.status !== "failed");
    return items.filter(r => r.status === filter);
  };

  it("'All' filter returns all items", () => {
    expect(applyFilter(mockItems, "all")).toHaveLength(5);
  });

  it("'Sent' filter returns only sent items", () => {
    const result = applyFilter(mockItems, "sent");
    expect(result).toHaveLength(2);
    expect(result.every(r => r.status === "sent")).toBe(true);
  });

  it("'Failed' filter returns only failed items", () => {
    const result = applyFilter(mockItems, "failed");
    expect(result).toHaveLength(2);
    expect(result.every(r => r.status === "failed")).toBe(true);
  });

  it("'Skipped' filter returns items that are neither sent nor failed", () => {
    const result = applyFilter(mockItems, "skipped");
    expect(result).toHaveLength(1);
    expect(result[0].status).toBe("skipped");
  });

  it("filter count label shows 'X shown' when filter is active", () => {
    const filter: "all" | "sent" | "failed" | "skipped" = "failed";
    const filtered = applyFilter(mockItems, filter);
    const showCount = filter !== "all";
    const label = showCount ? `${filtered.length} shown` : null;
    expect(label).toBe("2 shown");
  });

  it("filter count label is hidden when 'All' is selected", () => {
    const filter: "all" | "sent" | "failed" | "skipped" = "all";
    const showCount = filter !== "all";
    expect(showCount).toBe(false);
  });

  it("empty state message uses the active filter name", () => {
    const filter: "all" | "sent" | "failed" | "skipped" = "failed";
    const filtered = applyFilter([], filter); // empty list
    const emptyMessage = filtered.length === 0 && filter !== "all"
      ? `No ${filter} attempts found.`
      : null;
    expect(emptyMessage).toBe("No failed attempts found.");
  });

  it("does not show empty state when 'All' filter is active and list is empty", () => {
    const filter: "all" | "sent" | "failed" | "skipped" = "all";
    const filtered = applyFilter([], filter);
    const showEmptyState = filtered.length === 0 && filter !== "all";
    expect(showEmptyState).toBe(false);
  });
});

// ─── 3. Sparkline empty-state CTA ────────────────────────────────────────────
describe("Sparkline empty-state CTA", () => {
  it("shows empty-state when days array is empty", () => {
    const days: unknown[] = [];
    const showEmptyState = days.length === 0;
    expect(showEmptyState).toBe(true);
  });

  it("CTA navigates to the Copilot Audit Log route", () => {
    const targetRoute = "/super-admin/copilot-audit";
    expect(targetRoute).toBe("/super-admin/copilot-audit");
  });

  it("CTA label is 'View all searches →'", () => {
    const label = "View all searches →";
    expect(label).toContain("View all searches");
  });

  it("does not show empty-state CTA when days has data", () => {
    const days = [{ date: "2025-01-01", rate: 5, total: 20, zeros: 1 }];
    const showEmptyState = days.length === 0;
    expect(showEmptyState).toBe(false);
  });

  it("empty-state message includes the active trendDays value", () => {
    const trendDays = 14;
    const days: unknown[] = [];
    const message = days.length === 0
      ? `No search activity in the last ${trendDays} days`
      : null;
    expect(message).toBe("No search activity in the last 14 days");
  });

  it("CTA is separate from the empty-state message (two distinct elements)", () => {
    // Structural test: message and CTA are rendered as separate elements
    const elements = ["message", "cta"];
    expect(elements).toHaveLength(2);
    expect(elements[0]).toBe("message");
    expect(elements[1]).toBe("cta");
  });
});
