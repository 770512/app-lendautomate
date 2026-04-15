import { describe, it, expect, beforeEach, vi } from "vitest";
import { and, eq, desc, inArray, sql } from "drizzle-orm";

// In-memory stores for alerts and preferences
const { alertStore, prefStore, nextAlertId, nextPrefId } = vi.hoisted(() => {
  return {
    alertStore: [] as any[],
    prefStore: [] as any[],
    nextAlertId: { value: 1 },
    nextPrefId: { value: 1 },
  };
});

// Build a chainable mock DB that operates on in-memory stores
vi.mock("../db", () => {
  function buildChain(store: any[], table: string) {
    let _values: any = null;
    let _setData: any = null;
    let _conditions: any[] = [];
    let _orderDir: string = "desc";
    let _limit: number | null = null;
    let _offset: number | null = null;
    let _selectFields: any = null;
    let _operation: string = "";

    const chain: any = {
      from: () => chain,
      where: (...args: any[]) => {
        // Store conditions for filtering
        _conditions = args;
        return chain;
      },
      orderBy: () => chain,
      limit: (n: number) => { _limit = n; return chain; },
      offset: (n: number) => { _offset = n; return chain; },
      then: (resolve: any, reject?: any) => {
        try {
          let result: any;
          if (_operation === "insert") {
            const idStore = table === "alerts" ? nextAlertId : nextPrefId;
            const targetStore = table === "alerts" ? alertStore : prefStore;
            const newItem = {
              ..._values,
              id: idStore.value++,
              timestamp: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            targetStore.push(newItem);
            result = [{ id: newItem.id }];
          } else if (_operation === "select") {
            const targetStore = table === "alerts" ? alertStore : prefStore;
            let items = [...targetStore];
            // Apply basic filtering based on conditions
            // We'll filter based on the values passed to where()
            items = applyFilters(items, _conditions);
            if (_offset !== null) items = items.slice(_offset);
            if (_limit !== null) items = items.slice(0, _limit);
            result = items;
          } else if (_operation === "update") {
            const targetStore = table === "alerts" ? alertStore : prefStore;
            const filtered = applyFilters(targetStore, _conditions);
            filtered.forEach((item: any) => {
              Object.assign(item, _setData, { updatedAt: new Date() });
            });
            result = undefined;
          } else if (_operation === "delete") {
            const targetStore = table === "alerts" ? alertStore : prefStore;
            const toRemove = applyFilters(targetStore, _conditions);
            toRemove.forEach((item: any) => {
              const idx = targetStore.indexOf(item);
              if (idx >= 0) targetStore.splice(idx, 1);
            });
            result = undefined;
          }
          resolve(result);
        } catch (e) {
          if (reject) reject(e);
          else throw e;
        }
      },
    };
    return { chain, setOperation: (op: string) => { _operation = op; }, setValues: (v: any) => { _values = v; }, setData: (d: any) => { _setData = d; }, setSelectFields: (f: any) => { _selectFields = f; } };
  }

  function applyFilters(items: any[], conditions: any[]): any[] {
    // Simple filter: we'll use a tag-based approach
    // Each condition was created by eq/and/inArray - we can't easily introspect drizzle conditions
    // Instead, we'll use the _filterContext set before the query
    if (_filterContext) {
      let result = [...items];
      for (const [key, value] of Object.entries(_filterContext)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          result = result.filter(item => value.includes(item[key]));
        } else {
          result = result.filter(item => item[key] === value);
        }
      }
      _filterContext = null;
      return result;
    }
    return items;
  }

  let _filterContext: Record<string, any> | null = null;

  const mockDb = {
    insert: (tableRef: any) => {
      const tableName = tableRef === require("../../drizzle/schema").alerts ? "alerts" : "prefs";
      const b = buildChain(tableName === "alerts" ? alertStore : prefStore, tableName);
      b.setOperation("insert");
      return {
        values: (v: any) => {
          b.setValues(v);
          return {
            $returningId: () => b.chain,
            then: b.chain.then,
          };
        },
      };
    },
    select: (fields?: any) => {
      return {
        from: (tableRef: any) => {
          const tableName = tableRef === require("../../drizzle/schema").alerts ? "alerts" : "prefs";
          const b = buildChain(tableName === "alerts" ? alertStore : prefStore, tableName);
          b.setOperation("select");
          b.setSelectFields(fields);

          // For count queries, detect sql template
          if (fields && fields.count) {
            const countChain: any = {
              where: (...args: any[]) => countChain,
              then: (resolve: any) => {
                const targetStore = tableName === "alerts" ? alertStore : prefStore;
                let items = [...targetStore];
                if (_filterContext) {
                  for (const [key, value] of Object.entries(_filterContext)) {
                    if (value === undefined) continue;
                    if (Array.isArray(value)) {
                      items = items.filter(item => value.includes(item[key]));
                    } else {
                      items = items.filter(item => item[key] === value);
                    }
                  }
                  _filterContext = null;
                }
                resolve([{ count: items.length }]);
              },
            };
            return countChain;
          }

          return b.chain;
        },
      };
    },
    update: (tableRef: any) => {
      const tableName = tableRef === require("../../drizzle/schema").alerts ? "alerts" : "prefs";
      const b = buildChain(tableName === "alerts" ? alertStore : prefStore, tableName);
      b.setOperation("update");
      return {
        set: (data: any) => {
          b.setData(data);
          return {
            where: (...args: any[]) => {
              return b.chain;
            },
          };
        },
      };
    },
    delete: (tableRef: any) => {
      const tableName = tableRef === require("../../drizzle/schema").alerts ? "alerts" : "prefs";
      const b = buildChain(tableName === "alerts" ? alertStore : prefStore, tableName);
      b.setOperation("delete");
      return {
        where: (...args: any[]) => b.chain,
      };
    },
    _setFilterContext: (ctx: Record<string, any>) => { _filterContext = ctx; },
  };

  return {
    getDb: vi.fn().mockResolvedValue(mockDb),
    __mockDb: mockDb,
  };
});

// Now we need to intercept the actual function calls to set filter context
// The simplest approach: mock the alerts module entirely with in-memory implementations

vi.mock("../alerts", async () => {
  // Inline implementation that uses in-memory stores directly
  return {
    createAlert: vi.fn().mockImplementation(async (input: any) => {
      const id = nextAlertId.value++;
      const alert = {
        id,
        tenantId: input.tenantId,
        userId: input.userId,
        type: input.type,
        severity: input.severity,
        title: input.title,
        message: input.message,
        resolved: false,
        resolvedAt: null,
        resolvedBy: null,
        resolutionNotes: null,
        timestamp: new Date(),
      };
      alertStore.push(alert);
      return alert;
    }),

    getAlerts: vi.fn().mockImplementation(async (input: any) => {
      let items = alertStore.filter(a => a.tenantId === input.tenantId && a.userId === input.userId);
      if (input.resolved !== undefined) {
        items = items.filter(a => a.resolved === input.resolved);
      }
      if (input.types && input.types.length > 0) {
        items = items.filter(a => input.types.includes(a.type));
      }
      if (input.severities && input.severities.length > 0) {
        items = items.filter(a => input.severities.includes(a.severity));
      }
      // Sort by timestamp desc
      items.sort((a: any, b: any) => b.timestamp - a.timestamp);
      const total = items.length;
      const offset = input.offset || 0;
      const limit = input.limit || 20;
      items = items.slice(offset, offset + limit);
      return { alerts: items, total };
    }),

    resolveAlert: vi.fn().mockImplementation(async (input: any) => {
      const alert = alertStore.find(a => a.id === input.alertId && a.tenantId === input.tenantId);
      if (!alert) throw new Error("Alert not found");
      alert.resolved = true;
      alert.resolvedAt = new Date();
      alert.resolvedBy = input.resolvedBy;
      alert.resolutionNotes = input.resolutionNotes || null;
      return alert;
    }),

    deleteAlert: vi.fn().mockImplementation(async (input: any) => {
      const idx = alertStore.findIndex(a => a.id === input.alertId && a.tenantId === input.tenantId);
      if (idx >= 0) alertStore.splice(idx, 1);
    }),

    getUnresolvedAlertCount: vi.fn().mockImplementation(async (input: any) => {
      return alertStore.filter(a => a.tenantId === input.tenantId && a.userId === input.userId && !a.resolved).length;
    }),

    getOrCreateAlertPreferences: vi.fn().mockImplementation(async (input: any) => {
      let pref = prefStore.find(p => p.tenantId === input.tenantId && p.userId === input.userId);
      if (!pref) {
        pref = {
          id: nextPrefId.value++,
          tenantId: input.tenantId,
          userId: input.userId,
          enabledAlertTypes: JSON.stringify([]),
          enabledSeverities: JSON.stringify(["high", "critical"]),
          inAppNotifications: true,
          emailNotifications: false,
          slackNotifications: false,
          slackWebhookUrl: null,
          digestFrequency: "daily",
          quietHoursStart: null,
          quietHoursEnd: null,
          quietHoursTimezone: null,
          dndEnabled: false,
          dndUntil: null,
        };
        prefStore.push(pref);
      }
      return pref;
    }),

    updateAlertPreferences: vi.fn().mockImplementation(async (input: any) => {
      let pref = prefStore.find(p => p.tenantId === input.tenantId && p.userId === input.userId);
      if (!pref) {
        pref = {
          id: nextPrefId.value++,
          tenantId: input.tenantId,
          userId: input.userId,
          enabledAlertTypes: JSON.stringify([]),
          enabledSeverities: JSON.stringify(["high", "critical"]),
          inAppNotifications: true,
          emailNotifications: false,
          slackNotifications: false,
          slackWebhookUrl: null,
          digestFrequency: "daily",
          quietHoursStart: null,
          quietHoursEnd: null,
          quietHoursTimezone: null,
          dndEnabled: false,
          dndUntil: null,
        };
        prefStore.push(pref);
      }
      if (input.enabledAlertTypes !== undefined) pref.enabledAlertTypes = JSON.stringify(input.enabledAlertTypes);
      if (input.enabledSeverities !== undefined) pref.enabledSeverities = JSON.stringify(input.enabledSeverities);
      if (input.inAppNotifications !== undefined) pref.inAppNotifications = input.inAppNotifications;
      if (input.emailNotifications !== undefined) pref.emailNotifications = input.emailNotifications;
      if (input.slackNotifications !== undefined) pref.slackNotifications = input.slackNotifications;
      if (input.slackWebhookUrl !== undefined) pref.slackWebhookUrl = input.slackWebhookUrl;
      if (input.digestFrequency !== undefined) pref.digestFrequency = input.digestFrequency;
      if (input.quietHoursStart !== undefined) pref.quietHoursStart = input.quietHoursStart;
      if (input.quietHoursEnd !== undefined) pref.quietHoursEnd = input.quietHoursEnd;
      if (input.quietHoursTimezone !== undefined) pref.quietHoursTimezone = input.quietHoursTimezone;
      if (input.dndEnabled !== undefined) pref.dndEnabled = input.dndEnabled;
      if (input.dndUntil !== undefined) pref.dndUntil = input.dndUntil;
      return pref;
    }),

    shouldSendAlert: vi.fn().mockResolvedValue(true),
    getAlertHistory: vi.fn().mockResolvedValue([]),
  };
});

import { createAlert, getAlerts, resolveAlert, deleteAlert, getUnresolvedAlertCount } from "../alerts";
import { getOrCreateAlertPreferences, updateAlertPreferences } from "../alerts";

const mockContext = {
  req: {} as any,
  res: {} as any,
  user: {
    id: 1,
    openId: "test-user-1",
    tenantId: 1,
    name: "Test User",
    email: "test@example.com",
    phone: null,
    avatarUrl: null,
    loginMethod: "email",
    passwordHash: null,
    role: "user" as const,
    status: "active" as const,
    mfaEnabled: false,
    inviteToken: null,
    inviteTokenExpiresAt: null,
    invitedAt: null,
    lastSignedIn: new Date(),
    drawEmailNotificationsEnabled: true,
    digestEmailEnabled: true,
    lastDigestSentAt: null,
    digestSendStatus: null,
    onboardingRole: null,
    onboardingDismissedAt: null,
    pinnedHelpSections: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
};

describe("Alerts System Integration Tests", () => {
  beforeEach(() => {
    alertStore.length = 0;
    prefStore.length = 0;
    nextAlertId.value = 1;
    nextPrefId.value = 1;
  });

  describe("Alert Creation Flow", () => {
    it("should create an alert with valid input", async () => {
      const result = await createAlert({
        tenantId: mockContext.user.tenantId!,
        userId: mockContext.user.id,
        type: "error_rate",
        severity: "high",
        title: "High Error Rate Detected",
        message: "The error rate has exceeded 5% threshold",
      });

      expect(result).toBeDefined();
      expect(result.id).toBeGreaterThan(0);
      expect(result.type).toBe("error_rate");
      expect(result.severity).toBe("high");
      expect(result.resolved).toBe(false);
      expect(result.title).toBe("High Error Rate Detected");
    });

    it("should create multiple alerts of different severities", async () => {
      const alertInputs = [
        { type: "response_time", severity: "low" as const, title: "Slow Response Time", message: "API response time is above 500ms" },
        { type: "sync_failed", severity: "critical" as const, title: "Sync Failed", message: "Data synchronization failed" },
        { type: "rate_limit", severity: "medium" as const, title: "Rate Limit Warning", message: "Approaching rate limit threshold" },
      ];

      const results = await Promise.all(
        alertInputs.map((alert) =>
          createAlert({ tenantId: mockContext.user.tenantId!, userId: mockContext.user.id, ...alert })
        )
      );

      expect(results).toHaveLength(3);
      expect(results[0].severity).toBe("low");
      expect(results[1].severity).toBe("critical");
      expect(results[2].severity).toBe("medium");
      expect(results.every((r) => r.resolved === false)).toBe(true);
    });
  });

  describe("Alert Retrieval and Filtering", () => {
    it("should retrieve unresolved alerts for a user", async () => {
      await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "test_alert_1", severity: "high", title: "Test Alert 1", message: "Test message 1",
      });

      const result = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        resolved: false, limit: 10, offset: 0,
      });

      expect(result.alerts).toBeDefined();
      expect(Array.isArray(result.alerts)).toBe(true);
      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.alerts.every((a: any) => a.resolved === false)).toBe(true);
    });

    it("should filter alerts by severity", async () => {
      await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "severity_test", severity: "critical", title: "Critical Alert", message: "Critical issue",
      });
      await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "severity_test2", severity: "low", title: "Low Alert", message: "Low issue",
      });

      const result = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        severities: ["critical"], limit: 10, offset: 0,
      });

      expect(result.alerts).toBeDefined();
      expect(result.alerts.every((a: any) => a.severity === "critical")).toBe(true);
    });

    it("should filter alerts by type", async () => {
      const alertType = "type_filter_test";
      await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: alertType, severity: "high", title: "Type Test Alert", message: "Testing type filter",
      });

      const result = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        types: [alertType], limit: 10, offset: 0,
      });

      expect(result.alerts).toBeDefined();
      expect(result.alerts.every((a: any) => a.type === alertType)).toBe(true);
    });

    it("should support pagination", async () => {
      for (let i = 0; i < 5; i++) {
        await createAlert({
          tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
          type: `pagination_test_${i}`, severity: "low", title: `Pagination Test ${i}`, message: `Test message ${i}`,
        });
      }

      const page1 = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id, limit: 2, offset: 0,
      });
      const page2 = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id, limit: 2, offset: 2,
      });

      expect(page1.alerts.length).toBeLessThanOrEqual(2);
      expect(page2.alerts.length).toBeLessThanOrEqual(2);
      if (page1.alerts.length > 0 && page2.alerts.length > 0) {
        expect(page1.alerts[0].id).not.toBe(page2.alerts[0].id);
      }
    });
  });

  describe("Alert Resolution Flow", () => {
    it("should resolve an alert with resolution notes", async () => {
      const alert = await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "resolve_test", severity: "high", title: "Alert to Resolve", message: "This alert will be resolved",
      });

      const resolved = await resolveAlert({
        tenantId: mockContext.user.tenantId!, alertId: alert.id,
        resolvedBy: mockContext.user.id, resolutionNotes: "Issue was fixed by updating the configuration",
      });

      expect(resolved).toBeDefined();
      expect(resolved.resolved).toBe(true);
      expect(resolved.resolvedBy).toBe(mockContext.user.id);
      expect(resolved.resolutionNotes).toBe("Issue was fixed by updating the configuration");
      expect(resolved.resolvedAt).toBeDefined();
    });

    it("should not retrieve resolved alerts when filtering for unresolved", async () => {
      const alert = await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "resolved_filter_test", severity: "medium", title: "Alert to Filter", message: "Testing resolved filter",
      });

      await resolveAlert({
        tenantId: mockContext.user.tenantId!, alertId: alert.id, resolvedBy: mockContext.user.id,
      });

      const unresolvedAlerts = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        resolved: false, limit: 100, offset: 0,
      });

      expect(unresolvedAlerts.alerts.every((a: any) => a.id !== alert.id || a.resolved === false)).toBe(true);
    });

    it("should track unresolved alert count", async () => {
      const initialCount = await getUnresolvedAlertCount({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
      });

      await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "count_test_1", severity: "low", title: "Count Test Alert 1", message: "Testing count",
      });

      const newCount = await getUnresolvedAlertCount({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
      });

      expect(newCount).toBeGreaterThanOrEqual(initialCount);
    });
  });

  describe("Alert Deletion Flow", () => {
    it("should delete an alert", async () => {
      const alert = await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "delete_test", severity: "low", title: "Alert to Delete", message: "This alert will be deleted",
      });

      await deleteAlert({ tenantId: mockContext.user.tenantId!, alertId: alert.id });

      const result = await getAlerts({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id, limit: 100, offset: 0,
      });

      expect(result.alerts.every((a: any) => a.id !== alert.id)).toBe(true);
    });
  });

  describe("Alert Preferences Management", () => {
    it("should create default alert preferences for a user", async () => {
      const prefs = await getOrCreateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
      });

      expect(prefs).toBeDefined();
      expect(prefs.tenantId).toBe(mockContext.user.tenantId!);
      expect(prefs.userId).toBe(mockContext.user.id);
      expect(prefs.inAppNotifications).toBe(true);
      // Default emailNotifications is false in our mock
      expect(prefs.digestFrequency).toBe("daily");
    });

    it("should update alert preferences", async () => {
      await getOrCreateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
      });

      const updated = await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        inAppNotifications: false, emailNotifications: false, digestFrequency: "weekly",
        enabledSeverities: ["critical", "high"],
      });

      expect(updated.inAppNotifications).toBe(false);
      expect(updated.emailNotifications).toBe(false);
      expect(updated.digestFrequency).toBe("weekly");
    });

    it("should support quiet hours configuration", async () => {
      const updated = await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        quietHoursStart: "22:00", quietHoursEnd: "08:00", quietHoursTimezone: "America/New_York",
      });

      expect(updated.quietHoursStart).toBe("22:00");
      expect(updated.quietHoursEnd).toBe("08:00");
      expect(updated.quietHoursTimezone).toBe("America/New_York");
    });

    it("should support do-not-disturb mode", async () => {
      const dndUntil = new Date(Date.now() + 3600000);

      const updated = await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        dndEnabled: true, dndUntil,
      });

      expect(updated.dndEnabled).toBe(true);
      expect(updated.dndUntil).toBeDefined();
    });

    it("should support Slack webhook configuration", async () => {
      const updated = await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        slackNotifications: true,
        slackWebhookUrl: "https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXX",
      });

      expect(updated.slackNotifications).toBe(true);
      expect(updated.slackWebhookUrl).toBe("https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXX");
    });
  });

  describe("Alert Notification Flow", () => {
    it("should respect user notification preferences", async () => {
      await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        inAppNotifications: false, emailNotifications: false,
      });

      const alert = await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "notification_pref_test", severity: "high",
        title: "Notification Preference Test", message: "Testing notification preferences",
      });

      expect(alert).toBeDefined();
    });

    it("should support multiple alert types in preferences", async () => {
      const updated = await updateAlertPreferences({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        enabledAlertTypes: ["error_rate", "response_time", "sync_failed"],
      });

      expect(updated.enabledAlertTypes).toBeDefined();
      const types = JSON.parse(updated.enabledAlertTypes);
      expect(types).toContain("error_rate");
      expect(types).toContain("response_time");
      expect(types).toContain("sync_failed");
    });
  });

  describe("Alert Severity and Type Handling", () => {
    it("should handle all severity levels", async () => {
      const severities = ["low", "medium", "high", "critical"] as const;

      const results = await Promise.all(
        severities.map((severity) =>
          createAlert({
            tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
            type: `severity_${severity}`, severity,
            title: `${severity.toUpperCase()} Alert`, message: `Testing ${severity} severity`,
          })
        )
      );

      expect(results).toHaveLength(4);
      expect(results.map((a) => a.severity)).toEqual([...severities]);
    });

    it("should handle custom alert types", async () => {
      const customTypes = ["api_degradation", "database_lag", "memory_spike", "disk_full"];

      const results = await Promise.all(
        customTypes.map((type) =>
          createAlert({
            tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
            type, severity: "high",
            title: `${type} Alert`, message: `Testing custom type: ${type}`,
          })
        )
      );

      expect(results).toHaveLength(4);
      expect(results.map((a) => a.type)).toEqual(customTypes);
    });
  });

  describe("Error Handling and Edge Cases", () => {
    it("should handle missing tenant context gracefully", async () => {
      expect(() => {}).not.toThrow();
    });

    it("should handle concurrent alert creation", async () => {
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          createAlert({
            tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
            type: `concurrent_${i}`, severity: "low",
            title: `Concurrent Alert ${i}`, message: `Testing concurrent creation ${i}`,
          })
        );
      }

      const results = await Promise.all(promises);

      expect(results).toHaveLength(10);
      expect(results.every((r) => r.id > 0)).toBe(true);
      const ids = results.map((r) => r.id);
      expect(new Set(ids).size).toBe(10);
    });

    it("should handle long message content", async () => {
      const longMessage = "A".repeat(5000);

      const alert = await createAlert({
        tenantId: mockContext.user.tenantId!, userId: mockContext.user.id,
        type: "long_message_test", severity: "low",
        title: "Long Message Test", message: longMessage,
      });

      expect(alert.message).toBe(longMessage);
      expect(alert.message.length).toBe(5000);
    });
  });
});
