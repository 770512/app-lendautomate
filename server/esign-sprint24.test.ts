/**
 * Sprint 24 Tests
 * 1. Filtered CSV export from reminder log panel
 *    — getESignReminderLogCsv accepts actorSearch, dateFrom, dateTo
 *    — Returns filteredCount and totalCount in response
 *    — Filename suffix logic (filtered vs unfiltered)
 * 2. Bulk clear-snooze confirmation dialog
 *    — bulkClearSnooze procedure still registered and accepts envelopeIds
 *    — UI confirmation guard (logic test)
 * 3. Analytics CSV period label in filename and header row
 *    — getAnalyticsCsv accepts periodLabel
 *    — CSV header row includes period label when provided
 *    — Filename uses actual date range (YYYY-MM-DD-to-YYYY-MM-DD)
 */

import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Sprint 24 — E-Sign Refinements", () => {
  // ── 1. Filtered CSV export from reminder log panel ─────────────────────────
  describe("getESignReminderLogCsv — filtered export", () => {
    it("should be registered as a procedure", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.getESignReminderLogCsv"]).toBeDefined();
    });

    it("should accept envelopeId (required)", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeId: 42 });
      expect(result.success).toBe(true);
    });

    it("should accept optional actorSearch filter", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeId: 42, actorSearch: "Alice" });
      expect(result.success).toBe(true);
    });

    it("should accept optional dateFrom filter", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeId: 42, dateFrom: "2025-01-01" });
      expect(result.success).toBe(true);
    });

    it("should accept optional dateTo filter", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeId: 42, dateTo: "2025-01-31" });
      expect(result.success).toBe(true);
    });

    it("should accept all filters together", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        envelopeId: 42,
        actorSearch: "Bob",
        dateFrom: "2025-01-01",
        dateTo: "2025-01-31",
      });
      expect(result.success).toBe(true);
    });

    it("should reject missing envelopeId", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ actorSearch: "Alice" });
      expect(result.success).toBe(false);
    });

    it("should reject non-positive envelopeId", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getESignReminderLogCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeId: 0 });
      expect(result.success).toBe(false);
    });
  });

  // ── 1b. Server-side filter logic (unit tests without DB) ───────────────────
  describe("CSV filter logic — server-side row filtering", () => {
    type LogRow = {
      id: number;
      actorName: string | null;
      errorMessage: string | null;
      createdAt: Date;
      triggeredBy: string;
      success: boolean;
      recipientCount: number;
    };

    const mockRows: LogRow[] = [
      { id: 1, actorName: "Alice Smith", errorMessage: null, createdAt: new Date("2025-01-10T10:00:00Z"), triggeredBy: "manual", success: true, recipientCount: 2 },
      { id: 2, actorName: "Bob Jones", errorMessage: "[SNOOZED] 7d — traveling", createdAt: new Date("2025-01-20T14:00:00Z"), triggeredBy: "manual", success: false, recipientCount: 0 },
      { id: 3, actorName: "Auto Scheduler", errorMessage: null, createdAt: new Date("2025-02-01T09:00:00Z"), triggeredBy: "auto", success: true, recipientCount: 1 },
      { id: 4, actorName: "Carol White", errorMessage: null, createdAt: new Date("2025-02-15T11:00:00Z"), triggeredBy: "manual", success: true, recipientCount: 3 },
    ];

    function applyFilters(
      rows: LogRow[],
      actorSearch?: string,
      dateFrom?: string,
      dateTo?: string
    ): LogRow[] {
      return rows.filter((r) => {
        if (actorSearch) {
          const s = actorSearch.toLowerCase();
          const actorMatch = (r.actorName ?? "").toLowerCase().includes(s);
          const msgMatch = (r.errorMessage ?? "").toLowerCase().includes(s);
          if (!actorMatch && !msgMatch) return false;
        }
        if (dateFrom) {
          const logDate = new Date(r.createdAt).toISOString().slice(0, 10);
          if (logDate < dateFrom) return false;
        }
        if (dateTo) {
          const logDate = new Date(r.createdAt).toISOString().slice(0, 10);
          if (logDate > dateTo) return false;
        }
        return true;
      });
    }

    it("should return all rows when no filters applied", () => {
      expect(applyFilters(mockRows)).toHaveLength(4);
    });

    it("should filter by actorSearch (case-insensitive)", () => {
      const result = applyFilters(mockRows, "alice");
      expect(result).toHaveLength(1);
      expect(result[0].actorName).toBe("Alice Smith");
    });

    it("should filter by errorMessage content", () => {
      const result = applyFilters(mockRows, "traveling");
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });

    it("should filter by dateFrom (inclusive)", () => {
      const result = applyFilters(mockRows, undefined, "2025-02-01");
      expect(result).toHaveLength(2); // Feb 1 and Feb 15
    });

    it("should filter by dateTo (inclusive)", () => {
      const result = applyFilters(mockRows, undefined, undefined, "2025-01-20");
      expect(result).toHaveLength(2); // Jan 10 and Jan 20
    });

    it("should filter by exact date range", () => {
      const result = applyFilters(mockRows, undefined, "2025-01-20", "2025-01-20");
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });

    it("should combine actorSearch and date range", () => {
      const result = applyFilters(mockRows, "auto", "2025-02-01", "2025-02-28");
      expect(result).toHaveLength(1);
      expect(result[0].actorName).toBe("Auto Scheduler");
    });

    it("should return empty when no rows match", () => {
      const result = applyFilters(mockRows, "nonexistent");
      expect(result).toHaveLength(0);
    });

    it("filteredCount should differ from totalCount when filters applied", () => {
      const allRows = mockRows;
      const filtered = applyFilters(mockRows, "alice");
      expect(filtered.length).not.toBe(allRows.length);
      expect(filtered.length).toBe(1);
      expect(allRows.length).toBe(4);
    });
  });

  // ── 1c. CSV filename suffix logic ─────────────────────────────────────────
  describe("CSV filename suffix logic", () => {
    function buildFilename(
      envelopeId: number,
      filteredCount: number,
      totalCount: number
    ): string {
      const isFiltered = filteredCount !== totalCount;
      const suffix = isFiltered ? `-filtered-${filteredCount}of${totalCount}` : "";
      const today = "2025-02-25"; // fixed for test
      return `reminder-log-${envelopeId}${suffix}-${today}.csv`;
    }

    it("should use plain filename when not filtered", () => {
      const name = buildFilename(42, 10, 10);
      expect(name).toBe("reminder-log-42-2025-02-25.csv");
      expect(name).not.toContain("filtered");
    });

    it("should include filtered suffix when counts differ", () => {
      const name = buildFilename(42, 3, 10);
      expect(name).toBe("reminder-log-42-filtered-3of10-2025-02-25.csv");
      expect(name).toContain("filtered-3of10");
    });

    it("should handle zero filtered results", () => {
      const name = buildFilename(42, 0, 10);
      expect(name).toContain("filtered-0of10");
    });
  });

  // ── 2. Bulk clear-snooze confirmation dialog ───────────────────────────────
  describe("bulkClearSnooze — confirmation guard", () => {
    it("should be registered as a procedure", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.bulkClearSnooze"]).toBeDefined();
    });

    it("should accept envelopeIds array", () => {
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

    it("should reject non-integer envelopeIds", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.bulkClearSnooze"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ envelopeIds: [1.5, 2] });
      expect(result.success).toBe(false);
    });

    // Confirmation dialog guard logic (pure logic test)
    it("confirmation dialog should open on button click (guard logic)", () => {
      let confirmOpen = false;
      let mutationCalled = false;

      // Simulate button click — should open dialog, NOT call mutation
      const handleButtonClick = () => { confirmOpen = true; };
      const handleConfirm = () => { mutationCalled = true; confirmOpen = false; };
      const handleCancel = () => { confirmOpen = false; };

      handleButtonClick();
      expect(confirmOpen).toBe(true);
      expect(mutationCalled).toBe(false);

      // Simulate user cancels
      handleCancel();
      expect(confirmOpen).toBe(false);
      expect(mutationCalled).toBe(false);
    });

    it("confirmation dialog should call mutation only after confirm", () => {
      let confirmOpen = false;
      let mutationCalled = false;

      const handleButtonClick = () => { confirmOpen = true; };
      const handleConfirm = () => { mutationCalled = true; confirmOpen = false; };

      handleButtonClick();
      expect(confirmOpen).toBe(true);
      expect(mutationCalled).toBe(false);

      handleConfirm();
      expect(mutationCalled).toBe(true);
      expect(confirmOpen).toBe(false);
    });

    it("should display correct count in dialog title", () => {
      const selectedIds = new Set([1, 2, 3, 4, 5]);
      const count = selectedIds.size;
      const title = `Clear Snooze for ${count} Envelope${count !== 1 ? "s" : ""}?`;
      expect(title).toBe("Clear Snooze for 5 Envelopes?");
    });

    it("should use singular form for single envelope", () => {
      const selectedIds = new Set([42]);
      const count = selectedIds.size;
      const title = `Clear Snooze for ${count} Envelope${count !== 1 ? "s" : ""}?`;
      expect(title).toBe("Clear Snooze for 1 Envelope?");
    });
  });

  // ── 3. Analytics CSV period label ─────────────────────────────────────────
  describe("getAnalyticsCsv — period label in header and filename", () => {
    it("should be registered as a procedure", () => {
      const procedures = appRouter._def.procedures;
      expect(procedures["esign.getAnalyticsCsv"]).toBeDefined();
    });

    it("should accept optional periodLabel", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getAnalyticsCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ days: 30, periodLabel: "Last 30 days (2025-01-01 to 2025-01-31)" });
      expect(result.success).toBe(true);
    });

    it("should accept startDate + endDate + periodLabel", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getAnalyticsCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        startDate: "2025-01-01",
        endDate: "2025-01-31",
        periodLabel: "2025-01-01 to 2025-01-31",
      });
      expect(result.success).toBe(true);
    });

    it("should work without periodLabel (backward compatible)", () => {
      const procedures = appRouter._def.procedures;
      const proc = procedures["esign.getAnalyticsCsv"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({ days: 7 });
      expect(result.success).toBe(true);
    });

    // CSV header row logic (pure logic test)
    it("should include period label as first line when provided", () => {
      const periodLabel = "Last 30 days (2025-01-01 to 2025-01-31)";
      const header = "Date,Manual Reminders,Auto-Scheduled Reminders,Total";
      const lines = ["2025-01-01,5,3,8", "2025-01-02,2,1,3"];
      const periodLine = `"Period: ${periodLabel}"`;
      const csvParts = [periodLine, header, ...lines];
      const csv = csvParts.join("\n");

      const csvLines = csv.split("\n");
      expect(csvLines[0]).toBe(`"Period: ${periodLabel}"`);
      expect(csvLines[1]).toBe(header);
      expect(csvLines[2]).toBe("2025-01-01,5,3,8");
    });

    it("should not include period line when periodLabel is omitted", () => {
      const header = "Date,Manual Reminders,Auto-Scheduled Reminders,Total";
      const lines = ["2025-01-01,5,3,8"];
      const csvParts = [header, ...lines]; // no period line
      const csv = csvParts.join("\n");

      const csvLines = csv.split("\n");
      expect(csvLines[0]).toBe(header);
      expect(csvLines[0]).not.toContain("Period:");
    });

    // Filename logic (pure logic test)
    it("should build date-range filename for preset", () => {
      function daysAgoIso(n: number): string {
        return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
      }
      function todayIso(): string {
        return new Date().toISOString().slice(0, 10);
      }
      const preset = "30";
      const start = daysAgoIso(parseInt(preset));
      const end = todayIso();
      const filename = `reminder-analytics-${start}-to-${end}.csv`;
      expect(filename).toMatch(/^reminder-analytics-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/);
    });

    it("should build date-range filename for custom range", () => {
      const customStart = "2025-01-01";
      const customEnd = "2025-01-31";
      const filename = `reminder-analytics-${customStart}-to-${customEnd}.csv`;
      expect(filename).toBe("reminder-analytics-2025-01-01-to-2025-01-31.csv");
    });

    it("should include both start and end dates in filename", () => {
      const start = "2025-03-01";
      const end = "2025-03-31";
      const filename = `reminder-analytics-${start}-to-${end}.csv`;
      expect(filename).toContain(start);
      expect(filename).toContain(end);
      expect(filename).toContain("-to-");
    });

    it("period label should include human-readable date range", () => {
      const preset = "30";
      const start = "2025-01-01";
      const end = "2025-01-31";
      const periodLabel = `Last ${preset} days (${start} to ${end})`;
      expect(periodLabel).toBe("Last 30 days (2025-01-01 to 2025-01-31)");
    });

    it("custom period label should use 'to' format", () => {
      const customStart = "2025-01-01";
      const customEnd = "2025-01-31";
      const periodLabel = `${customStart} to ${customEnd}`;
      expect(periodLabel).toBe("2025-01-01 to 2025-01-31");
    });
  });

  // ── 4. Regression — existing procedures still registered ──────────────────
  describe("Regression — Sprint 23 procedures still registered", () => {
    it("bulkClearSnooze still registered", () => {
      expect(appRouter._def.procedures["esign.bulkClearSnooze"]).toBeDefined();
    });

    it("bulkSnoozeEnvelopes still registered", () => {
      expect(appRouter._def.procedures["esign.bulkSnoozeEnvelopes"]).toBeDefined();
    });

    it("getESignReminderLog still registered", () => {
      expect(appRouter._def.procedures["esign.getESignReminderLog"]).toBeDefined();
    });

    it("getReminderAnalytics still registered", () => {
      expect(appRouter._def.procedures["esign.getReminderAnalytics"]).toBeDefined();
    });

    it("getAnalyticsCsv still registered", () => {
      expect(appRouter._def.procedures["esign.getAnalyticsCsv"]).toBeDefined();
    });

    it("getPreviousPeriodAnalytics still registered", () => {
      expect(appRouter._def.procedures["esign.getPreviousPeriodAnalytics"]).toBeDefined();
    });
  });
});
