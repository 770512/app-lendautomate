import { describe, it, expect, beforeEach, vi } from "vitest";

// ---------------------------------------------------------------------------
// In-memory stores that accumulate data across calls within each test
// ---------------------------------------------------------------------------
let alertStore: any[] = [];
let alertPrefStore: any[] = [];
let alertHistoryStore: any[] = [];
let idCounter = 1;

function buildMockDb() {
  const mockDb: any = {};

  // ---- SELECT chain ----
  mockDb.select = vi.fn().mockImplementation((cols?: any) => {
    const chain: any = { _cols: cols, _table: null, _conditions: null, _limit: null, _offset: null };
    chain.from = vi.fn().mockImplementation((table: any) => { chain._table = table; return chain; });
    chain.where = vi.fn().mockImplementation((cond: any) => { chain._conditions = cond; return chain; });
    chain.orderBy = vi.fn().mockReturnValue(chain);
    chain.limit = vi.fn().mockImplementation((n: number) => { chain._limit = n; return chain; });
    chain.offset = vi.fn().mockImplementation((n: number) => { chain._offset = n; return chain; });
    chain.then = (resolve: any, reject: any) => {
      try {
        // Determine which store to query
        let store = alertStore;
        const tableName = chain._table?.name || chain._table?.[Symbol.for("drizzle:Name")] || "";
        if (typeof tableName === "string" && tableName.includes("preference")) store = alertPrefStore;
        if (typeof tableName === "string" && tableName.includes("history")) store = alertHistoryStore;

        // If cols has "count", return count
        if (chain._cols && chain._cols.count !== undefined) {
          resolve([{ count: store.length }]);
          return;
        }

        let result = [...store];
        // If WHERE was called with a condition and limit(1), return the last inserted item
        // This handles the createAlert pattern: SELECT WHERE id = insertedId LIMIT 1
        if (chain._conditions && chain._limit === 1 && store.length > 0) {
          resolve([store[store.length - 1]]);
          return;
        }
        if (chain._limit) result = result.slice(chain._offset || 0, (chain._offset || 0) + chain._limit);
        resolve(result);
      } catch (e) { reject(e); }
    };
    return chain;
  });

  // ---- INSERT chain ----
  mockDb.insert = vi.fn().mockImplementation((table: any) => {
    const chain: any = { _table: table };
    chain.values = vi.fn().mockImplementation((vals: any) => { chain._vals = vals; return chain; });
    chain.returning = vi.fn().mockReturnValue(chain);
    chain.$returningId = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any, reject: any) => {
      try {
        const tableName = chain._table?.name || chain._table?.[Symbol.for("drizzle:Name")] || "";
        const record = { id: idCounter++, ...chain._vals, timestamp: new Date(), createdAt: new Date() };
        if (typeof tableName === "string" && tableName.includes("preference")) {
          // Set defaults for alert preferences
          record.inAppNotifications = record.inAppNotifications ?? true;
          record.emailNotifications = record.emailNotifications ?? false;
          record.slackNotifications = record.slackNotifications ?? false;
          record.digestFrequency = record.digestFrequency ?? "daily";
          record.enabledAlertTypes = record.enabledAlertTypes ?? [];
          record.enabledSeverities = record.enabledSeverities ?? ["high", "critical"];
          record.dndEnabled = record.dndEnabled ?? false;
          record.dndUntil = record.dndUntil ?? null;
          record.quietHoursStart = record.quietHoursStart ?? null;
          record.quietHoursEnd = record.quietHoursEnd ?? null;
          record.quietHoursTimezone = record.quietHoursTimezone ?? null;
          alertPrefStore.push(record);
        } else if (typeof tableName === "string" && tableName.includes("history")) {
          alertHistoryStore.push(record);
        } else {
          record.resolved = record.resolved ?? false;
          record.resolvedAt = record.resolvedAt ?? null;
          record.resolvedBy = record.resolvedBy ?? null;
          record.resolutionNotes = record.resolutionNotes ?? null;
          alertStore.push(record);
        }
        resolve([record]);
      } catch (e) { reject(e); }
    };
    return chain;
  });

  // ---- UPDATE chain ----
  mockDb.update = vi.fn().mockImplementation((table: any) => {
    const chain: any = { _table: table, _setData: null };
    chain.set = vi.fn().mockImplementation((data: any) => { chain._setData = data; return chain; });
    chain.where = vi.fn().mockReturnValue(chain);
    chain.returning = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any, reject: any) => {
      try {
        const tableName = chain._table?.name || chain._table?.[Symbol.for("drizzle:Name")] || "";
        let store = alertStore;
        if (typeof tableName === "string" && tableName.includes("preference")) store = alertPrefStore;
        if (typeof tableName === "string" && tableName.includes("history")) store = alertHistoryStore;

        if (store.length === 0) {
          resolve([]);
          return;
        }
        // Apply update to the last matching record (simplified)
        const record = store[store.length - 1];
        Object.assign(record, chain._setData);
        resolve([record]);
      } catch (e) { reject(e); }
    };
    return chain;
  });

  // ---- DELETE chain ----
  mockDb.delete = vi.fn().mockImplementation((table: any) => {
    const chain: any = { _table: table };
    chain.where = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any) => {
      const tableName = chain._table?.name || chain._table?.[Symbol.for("drizzle:Name")] || "";
      if (typeof tableName === "string" && tableName.includes("preference")) alertPrefStore = [];
      else if (typeof tableName === "string" && tableName.includes("history")) alertHistoryStore = [];
      else alertStore = [];
      resolve(undefined);
    };
    return chain;
  });

  mockDb.query = {};
  mockDb.transaction = vi.fn().mockImplementation(async (fn: any) => fn(mockDb));

  return mockDb;
}

const { mockDb } = vi.hoisted(() => {
  const db = buildMockDb();
  return { mockDb: db };
});

vi.mock("./db", () => ({
  db: mockDb,
  getDb: vi.fn().mockResolvedValue(mockDb),
  requireDb: vi.fn().mockResolvedValue(mockDb),
  stampTenantActivity: vi.fn(),
}));

import {
  createAlert,
  getAlerts,
  resolveAlert,
  deleteAlert,
  getOrCreateAlertPreferences,
  updateAlertPreferences,
  shouldSendAlert,
  getAlertHistory,
  getUnresolvedAlertCount,
} from "./alerts";

const testTenantId = 1;
const testUserId = 1;

describe("Alerts System", () => {
  beforeEach(() => {
    alertStore = [];
    alertPrefStore = [];
    alertHistoryStore = [];
    idCounter = 1;
  });

  describe("createAlert", () => {
    it("creates a new alert and returns it", async () => {
      const alert = await createAlert({
        tenantId: testTenantId,
        userId: testUserId,
        type: "error_rate",
        severity: "high",
        title: "High Error Rate Detected",
        message: "Error rate exceeded 5% threshold",
      });

      expect(alert).toBeDefined();
      expect(alert.id).toBeDefined();
      expect(alert.type).toBe("error_rate");
      expect(alert.severity).toBe("high");
      expect(alert.title).toBe("High Error Rate Detected");
      expect(alert.resolved).toBe(false);
    });

    it("creates alerts with different severity levels", async () => {
      const severities: Array<"low" | "medium" | "high" | "critical"> = [
        "low", "medium", "high", "critical",
      ];

      for (const severity of severities) {
        const alert = await createAlert({
          tenantId: testTenantId,
          userId: testUserId,
          type: "test_type",
          severity,
          title: `Test ${severity}`,
          message: `Test message for ${severity}`,
        });
        expect(alert.severity).toBe(severity);
      }
    });
  });

  describe("getAlerts", () => {
    beforeEach(async () => {
      await createAlert({ tenantId: testTenantId, userId: testUserId, type: "error_rate", severity: "high", title: "Error Rate Alert", message: "Error rate is high" });
      await createAlert({ tenantId: testTenantId, userId: testUserId, type: "response_time", severity: "medium", title: "Response Time Alert", message: "Response time is slow" });
      await createAlert({ tenantId: testTenantId, userId: testUserId, type: "sync_failed", severity: "critical", title: "Sync Failed", message: "Sync operation failed" });
    });

    it("returns all alerts for a user", async () => {
      const result = await getAlerts({ tenantId: testTenantId, userId: testUserId });
      expect(result.alerts.length).toBe(3);
      expect(result.total).toBe(3);
    });

    it("supports pagination", async () => {
      const page1 = await getAlerts({ tenantId: testTenantId, userId: testUserId, limit: 2, offset: 0 });
      expect(page1.alerts.length).toBe(2);
      expect(page1.total).toBe(3);
    });
  });

  describe("resolveAlert", () => {
    it("resolves an alert and sets resolvedAt and resolvedBy", async () => {
      const alert = await createAlert({
        tenantId: testTenantId, userId: testUserId,
        type: "error_rate", severity: "high",
        title: "Test Alert", message: "Test message",
      });

      const resolved = await resolveAlert({
        tenantId: testTenantId,
        alertId: alert.id,
        resolvedBy: testUserId,
        resolutionNotes: "Issue fixed",
      });

      expect(resolved.resolved).toBe(true);
      expect(resolved.resolvedAt).toBeDefined();
      expect(resolved.resolvedBy).toBe(testUserId);
      expect(resolved.resolutionNotes).toBe("Issue fixed");
    });

    it("throws error when alert not found", async () => {
      // Empty store → update returns []
      await expect(
        resolveAlert({ tenantId: testTenantId, alertId: 99999, resolvedBy: testUserId })
      ).rejects.toThrow("Alert not found");
    });
  });

  describe("deleteAlert", () => {
    it("deletes an alert", async () => {
      await createAlert({
        tenantId: testTenantId, userId: testUserId,
        type: "error_rate", severity: "high",
        title: "Test Alert", message: "Test message",
      });

      await deleteAlert({ tenantId: testTenantId, alertId: 1 });

      const result = await getAlerts({ tenantId: testTenantId, userId: testUserId });
      expect(result.alerts.length).toBe(0);
    });
  });

  describe("getOrCreateAlertPreferences", () => {
    it("creates default preferences if none exist", async () => {
      const prefs = await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });

      expect(prefs).toBeDefined();
      expect(prefs.tenantId).toBe(testTenantId);
      expect(prefs.userId).toBe(testUserId);
      expect(prefs.inAppNotifications).toBe(true);
      expect(prefs.emailNotifications).toBe(false);
      expect(prefs.digestFrequency).toBe("daily");
    });

    it("returns existing preferences if they exist", async () => {
      const prefs1 = await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });
      const prefs2 = await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });
      expect(prefs1.id).toBe(prefs2.id);
    });
  });

  describe("updateAlertPreferences", () => {
    it("updates alert preferences", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });

      const updated = await updateAlertPreferences({
        tenantId: testTenantId,
        userId: testUserId,
        enabledAlertTypes: ["error_rate"],
        enabledSeverities: ["critical"],
        inAppNotifications: false,
        emailNotifications: true,
        digestFrequency: "weekly",
      });

      expect(updated.inAppNotifications).toBe(false);
      expect(updated.emailNotifications).toBe(true);
      expect(updated.digestFrequency).toBe("weekly");
    });

    it("updates quiet hours", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });

      const updated = await updateAlertPreferences({
        tenantId: testTenantId,
        userId: testUserId,
        quietHoursStart: "22:00",
        quietHoursEnd: "08:00",
        quietHoursTimezone: "America/New_York",
      });

      expect(updated.quietHoursStart).toBe("22:00");
      expect(updated.quietHoursEnd).toBe("08:00");
      expect(updated.quietHoursTimezone).toBe("America/New_York");
    });

    it("updates do-not-disturb settings", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const updated = await updateAlertPreferences({
        tenantId: testTenantId,
        userId: testUserId,
        dndEnabled: true,
        dndUntil: tomorrow,
      });

      expect(updated.dndEnabled).toBe(true);
      expect(updated.dndUntil).toBeDefined();
    });
  });

  describe("shouldSendAlert", () => {
    it("returns true when alert should be sent", async () => {
      // Create prefs with defaults (enabledAlertTypes=[], enabledSeverities=["high","critical"])
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });

      const should = await shouldSendAlert({
        tenantId: testTenantId, userId: testUserId,
        alertType: "error_rate", severity: "critical",
      });
      expect(should).toBe(true);
    });

    it("returns false when severity is not enabled", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });
      // Default enabledSeverities = ["high", "critical"], so "medium" should be false
      const should = await shouldSendAlert({
        tenantId: testTenantId, userId: testUserId,
        alertType: "error_rate", severity: "medium",
      });
      expect(should).toBe(false);
    });

    it("returns false when DND is enabled and active", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      await updateAlertPreferences({
        tenantId: testTenantId, userId: testUserId,
        dndEnabled: true, dndUntil: tomorrow,
      });

      const should = await shouldSendAlert({
        tenantId: testTenantId, userId: testUserId,
        alertType: "error_rate", severity: "critical",
      });
      expect(should).toBe(false);
    });

    it("returns true when DND has expired", async () => {
      await getOrCreateAlertPreferences({ tenantId: testTenantId, userId: testUserId });
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      await updateAlertPreferences({
        tenantId: testTenantId, userId: testUserId,
        dndEnabled: true, dndUntil: yesterday,
      });

      const should = await shouldSendAlert({
        tenantId: testTenantId, userId: testUserId,
        alertType: "error_rate", severity: "critical",
      });
      expect(should).toBe(true);
    });
  });

  describe("getAlertHistory", () => {
    it("returns empty array when no history exists", async () => {
      const history = await getAlertHistory({ tenantId: testTenantId, alertId: 1 });
      expect(history).toEqual([]);
    });
  });

  describe("getUnresolvedAlertCount", () => {
    it("returns count of unresolved alerts", async () => {
      await createAlert({ tenantId: testTenantId, userId: testUserId, type: "error_rate", severity: "high", title: "Alert 1", message: "Message 1" });
      await createAlert({ tenantId: testTenantId, userId: testUserId, type: "response_time", severity: "medium", title: "Alert 2", message: "Message 2" });

      const count = await getUnresolvedAlertCount({ tenantId: testTenantId, userId: testUserId });
      expect(count).toBe(2);
    });
  });
});
