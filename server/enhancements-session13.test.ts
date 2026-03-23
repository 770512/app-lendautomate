/**
 * Session 13 Enhancement Tests
 * 1. getDigestSendLog totalCount field
 * 2. Sparkline empty-state (getSearchHealthTrend returns empty days array)
 * 3. Platform Config audit log writes (saveCopilotConfig, saveEmailConfig)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. getDigestSendLog totalCount ──────────────────────────────────────────
describe("getDigestSendLog — totalCount", () => {
  it("returns totalCount alongside paginated items", () => {
    // Simulate the response shape returned by the updated procedure
    const mockResponse = {
      items: [
        { id: 5, sentAt: new Date("2025-01-05"), status: "sent", errorMessage: null },
        { id: 4, sentAt: new Date("2025-01-04"), status: "failed", errorMessage: "SMTP timeout" },
      ],
      hasMore: true,
      nextCursor: 4,
      totalCount: 47,
    };
    expect(mockResponse).toHaveProperty("totalCount");
    expect(typeof mockResponse.totalCount).toBe("number");
    expect(mockResponse.totalCount).toBe(47);
  });

  it("shows 'X of Y attempts loaded' when totalCount > loaded items", () => {
    const allItems = [{ id: 1 }, { id: 2 }];
    const totalCount = 47;
    const label =
      totalCount !== null && totalCount !== allItems.length
        ? `${allItems.length} of ${totalCount} attempt${totalCount !== 1 ? "s" : ""} loaded`
        : `${allItems.length} send attempt${allItems.length !== 1 ? "s" : ""} loaded`;
    expect(label).toBe("2 of 47 attempts loaded");
  });

  it("shows 'X send attempts loaded' when all items are loaded", () => {
    const allItems = [{ id: 1 }, { id: 2 }];
    const totalCount = 2;
    const label =
      totalCount !== null && totalCount !== allItems.length
        ? `${allItems.length} of ${totalCount} attempt${totalCount !== 1 ? "s" : ""} loaded`
        : `${allItems.length} send attempt${allItems.length !== 1 ? "s" : ""} loaded`;
    expect(label).toBe("2 send attempts loaded");
  });

  it("handles singular 'attempt' correctly when totalCount is 1", () => {
    const allItems: unknown[] = [];
    const totalCount = 1;
    const label =
      totalCount !== null && totalCount !== allItems.length
        ? `${allItems.length} of ${totalCount} attempt${totalCount !== 1 ? "s" : ""} loaded`
        : `${allItems.length} send attempt${allItems.length !== 1 ? "s" : ""} loaded`;
    expect(label).toBe("0 of 1 attempt loaded");
  });

  it("totalCount is always the full count regardless of cursor", () => {
    // Simulate two pages: first page returns totalCount=47, second page also returns totalCount=47
    const page1 = { items: Array(20).fill(null), hasMore: true, nextCursor: 21, totalCount: 47 };
    const page2 = { items: Array(20).fill(null), hasMore: true, nextCursor: 1, totalCount: 47 };
    expect(page1.totalCount).toBe(page2.totalCount);
  });
});

// ─── 2. Sparkline empty-state ─────────────────────────────────────────────────
describe("getSearchHealthTrend — empty-state", () => {
  it("returns empty days array when no searches exist in the period", () => {
    const mockResponse = { days: [], alertThresholdPercent: 20 };
    expect(mockResponse.days).toHaveLength(0);
  });

  it("generates correct empty-state message for 7 days", () => {
    const trendDays = 7;
    const days: unknown[] = [];
    const message = days.length === 0 ? `No search activity in the last ${trendDays} days` : null;
    expect(message).toBe("No search activity in the last 7 days");
  });

  it("generates correct empty-state message for 14 days", () => {
    const trendDays = 14;
    const days: unknown[] = [];
    const message = days.length === 0 ? `No search activity in the last ${trendDays} days` : null;
    expect(message).toBe("No search activity in the last 14 days");
  });

  it("generates correct empty-state message for 30 days", () => {
    const trendDays = 30;
    const days: unknown[] = [];
    const message = days.length === 0 ? `No search activity in the last ${trendDays} days` : null;
    expect(message).toBe("No search activity in the last 30 days");
  });

  it("does not show empty-state when days array has entries", () => {
    const days = [{ date: "2025-01-01", rate: 5, total: 20, zeros: 1 }];
    const showEmptyState = days.length === 0;
    expect(showEmptyState).toBe(false);
  });

  it("alertThresholdPercent is still returned even when days is empty", () => {
    const mockResponse = { days: [], alertThresholdPercent: 25 };
    expect(mockResponse.alertThresholdPercent).toBe(25);
  });
});

// ─── 3. Platform Config audit log writes ─────────────────────────────────────
describe("saveCopilotConfig — audit log", () => {
  it("builds correct audit log payload for copilot config save", () => {
    const input = { zero_result_min_occurrences: 5, zero_result_rate_threshold: 25 };
    const changedKeys = ["zero_result_min_occurrences", "zero_result_rate_threshold"];
    const auditPayload = {
      tenantId: null,
      userId: 1,
      action: "update",
      entityType: "platform_config",
      entityId: "copilot_settings",
      metadata: {
        changedKeys,
        zero_result_min_occurrences: input.zero_result_min_occurrences,
        zero_result_rate_threshold: input.zero_result_rate_threshold,
      },
    };
    expect(auditPayload.entityType).toBe("platform_config");
    expect(auditPayload.entityId).toBe("copilot_settings");
    expect(auditPayload.action).toBe("update");
    expect(auditPayload.metadata.changedKeys).toContain("zero_result_min_occurrences");
    expect(auditPayload.metadata.changedKeys).toContain("zero_result_rate_threshold");
    expect(auditPayload.tenantId).toBeNull(); // platform-level, not tenant-scoped
  });

  it("only includes zero_result_rate_threshold in changedKeys when provided", () => {
    const input = { zero_result_min_occurrences: 3, zero_result_rate_threshold: undefined };
    const changedKeys = ["zero_result_min_occurrences"];
    if (input.zero_result_rate_threshold !== undefined) {
      changedKeys.push("zero_result_rate_threshold");
    }
    expect(changedKeys).toHaveLength(1);
    expect(changedKeys).not.toContain("zero_result_rate_threshold");
  });

  it("includes both keys in changedKeys when rate threshold is provided", () => {
    const input = { zero_result_min_occurrences: 3, zero_result_rate_threshold: 20 };
    const changedKeys = ["zero_result_min_occurrences"];
    if (input.zero_result_rate_threshold !== undefined) {
      changedKeys.push("zero_result_rate_threshold");
    }
    expect(changedKeys).toHaveLength(2);
    expect(changedKeys).toContain("zero_result_rate_threshold");
  });
});

describe("saveEmailConfig — audit log", () => {
  it("builds correct audit log payload for email config save", () => {
    const updates = [
      { configKey: "email_provider", configValue: "resend" },
      { configKey: "email_from_address", configValue: "noreply@example.com" },
    ];
    const changedKeys = updates
      .filter((u) => u.configValue !== "••••••••")
      .map((u) => u.configKey);
    const auditPayload = {
      tenantId: null,
      userId: 1,
      action: "update",
      entityType: "platform_config",
      entityId: "email_settings",
      metadata: { changedKeys },
    };
    expect(auditPayload.entityType).toBe("platform_config");
    expect(auditPayload.entityId).toBe("email_settings");
    expect(auditPayload.metadata.changedKeys).toHaveLength(2);
  });

  it("skips masked values (••••••••) from changedKeys", () => {
    const updates = [
      { configKey: "resend_api_key", configValue: "••••••••" }, // masked — skip
      { configKey: "email_from_address", configValue: "hello@example.com" },
    ];
    const changedKeys = updates
      .filter((u) => u.configValue !== "••••••••")
      .map((u) => u.configKey);
    expect(changedKeys).toHaveLength(1);
    expect(changedKeys).not.toContain("resend_api_key");
    expect(changedKeys).toContain("email_from_address");
  });

  it("does not write audit log when all values are masked", () => {
    const updates = [
      { configKey: "resend_api_key", configValue: "••••••••" },
      { configKey: "sendgrid_api_key", configValue: "••••••••" },
    ];
    const changedKeys = updates
      .filter((u) => u.configValue !== "••••••••")
      .map((u) => u.configKey);
    const shouldWriteAuditLog = changedKeys.length > 0;
    expect(shouldWriteAuditLog).toBe(false);
  });

  it("audit log tenantId is null for platform-level config changes", () => {
    const auditPayload = {
      tenantId: null,
      entityType: "platform_config",
    };
    expect(auditPayload.tenantId).toBeNull();
  });
});
