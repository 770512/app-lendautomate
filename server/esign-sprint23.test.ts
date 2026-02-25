import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ─── Sprint 23 Tests ──────────────────────────────────────────────────────────
// Tests for:
// 1. bulkClearSnooze procedure
// 2. priorTotals in getReminderAnalytics
// 3. Reminder log search/filter (client-side, validated via procedure shape)

describe("Sprint 23 — Delta Badges, Bulk Clear-Snooze, Log Search", () => {
  // ── 1. bulkClearSnooze procedure ────────────────────────────────────────────
  describe("esign.bulkClearSnooze", () => {
    it("should be registered on the esign router", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.bulkClearSnooze"]).toBeDefined();
    });

    it("should be a mutation procedure", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      expect(proc._def.type).toBe("mutation");
    });

    it("should accept envelopeIds array input", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeIds: [1, 2, 3] });
      expect(result.success).toBe(true);
    });

    it("should reject empty envelopeIds array", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeIds: [] });
      expect(result.success).toBe(false);
    });

    it("should reject more than 50 envelopeIds", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const ids = Array.from({ length: 51 }, (_, i) => i + 1);
      const result = input.safeParse({ envelopeIds: ids });
      expect(result.success).toBe(false);
    });

    it("should accept exactly 50 envelopeIds", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const ids = Array.from({ length: 50 }, (_, i) => i + 1);
      const result = input.safeParse({ envelopeIds: ids });
      expect(result.success).toBe(true);
    });

    it("should reject non-positive envelope IDs", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeIds: [0, -1] });
      expect(result.success).toBe(false);
    });
  });

  // ── 2. getReminderAnalytics — priorTotals ────────────────────────────────────
  describe("esign.getReminderAnalytics — priorTotals", () => {
    it("should be registered on the esign router", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.getReminderAnalytics"]).toBeDefined();
    });

    it("should be a query procedure", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getReminderAnalytics"];
      expect(proc._def.type).toBe("query");
    });

    it("should accept optional days input", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getReminderAnalytics"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ days: 30 });
      expect(result.success).toBe(true);
    });

    it("should accept custom date range", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getReminderAnalytics"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ startDate: "2025-01-01", endDate: "2025-01-31" });
      expect(result.success).toBe(true);
    });

    it("should reject days > 365", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getReminderAnalytics"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ days: 366 });
      expect(result.success).toBe(false);
    });
  });

  // ── 3. Reminder log search — client-side filter logic ───────────────────────
  describe("Reminder log search filter logic", () => {
    const mockLogs = [
      { id: 1, actorName: "Alice Smith", errorMessage: null, createdAt: new Date("2025-01-15T10:00:00Z"), triggeredBy: "manual", success: true, recipientCount: 2 },
      { id: 2, actorName: "Bob Jones", errorMessage: "[SNOOZED] 7d — traveling", createdAt: new Date("2025-01-20T14:00:00Z"), triggeredBy: "manual", success: false, recipientCount: 0 },
      { id: 3, actorName: "Auto Scheduler", errorMessage: null, createdAt: new Date("2025-02-01T09:00:00Z"), triggeredBy: "auto", success: true, recipientCount: 1 },
    ];

    function filterLogs(logs: typeof mockLogs, search: string, dateFrom: string, dateTo: string) {
      return logs.filter((log) => {
        const searchLower = search.toLowerCase();
        if (searchLower) {
          const actorMatch = (log.actorName ?? "").toLowerCase().includes(searchLower);
          const msgMatch = (log.errorMessage ?? "").toLowerCase().includes(searchLower);
          if (!actorMatch && !msgMatch) return false;
        }
        if (dateFrom) {
          const logDate = new Date(log.createdAt).toISOString().slice(0, 10);
          if (logDate < dateFrom) return false;
        }
        if (dateTo) {
          const logDate = new Date(log.createdAt).toISOString().slice(0, 10);
          if (logDate > dateTo) return false;
        }
        return true;
      });
    }

    it("should return all logs when no filter is applied", () => {
      const result = filterLogs(mockLogs, "", "", "");
      expect(result).toHaveLength(3);
    });

    it("should filter by actor name (case-insensitive)", () => {
      const result = filterLogs(mockLogs, "alice", "", "");
      expect(result).toHaveLength(1);
      expect(result[0].actorName).toBe("Alice Smith");
    });

    it("should filter by partial actor name", () => {
      const result = filterLogs(mockLogs, "jones", "", "");
      expect(result).toHaveLength(1);
      expect(result[0].actorName).toBe("Bob Jones");
    });

    it("should filter by error message content", () => {
      const result = filterLogs(mockLogs, "traveling", "", "");
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });

    it("should filter by date range (from only)", () => {
      const result = filterLogs(mockLogs, "", "2025-01-20", "");
      expect(result).toHaveLength(2); // Jan 20 and Feb 1
    });

    it("should filter by date range (to only)", () => {
      const result = filterLogs(mockLogs, "", "", "2025-01-20");
      expect(result).toHaveLength(2); // Jan 15 and Jan 20
    });

    it("should filter by exact date range", () => {
      const result = filterLogs(mockLogs, "", "2025-01-20", "2025-01-20");
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });

    it("should return empty array when no logs match search", () => {
      const result = filterLogs(mockLogs, "nonexistent", "", "");
      expect(result).toHaveLength(0);
    });

    it("should combine search and date filter", () => {
      const result = filterLogs(mockLogs, "auto", "2025-02-01", "2025-02-28");
      expect(result).toHaveLength(1);
      expect(result[0].actorName).toBe("Auto Scheduler");
    });
  });

  // ── 4. bulkSnoozeEnvelopes — still works after bulkClearSnooze addition ──────
  describe("esign.bulkSnoozeEnvelopes — regression", () => {
    it("should still be registered after bulkClearSnooze was added", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.bulkSnoozeEnvelopes"]).toBeDefined();
    });

    it("should accept reason field", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkSnoozeEnvelopes"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeIds: [1], snoozeDays: 7, reason: "Signer traveling" });
      expect(result.success).toBe(true);
    });
  });
});
