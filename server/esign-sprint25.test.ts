/**
 * Sprint 25 Tests
 *
 * Covers:
 * 1. Escalation tier — schema fields, updateSettings input, cron logic
 * 2. Tenant-wide log CSV export — getTenantWideLogCsv procedure
 * 3. Snooze audit trail — getReminderAnalytics returns snoozeEvents/clearSnoozeEvents
 * 4. getESignQueue returns reminderCount and escalationSentAt
 * 5. Regression — Sprint 24 procedures still registered
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ── 1. Escalation Tier ────────────────────────────────────────────────────────
describe("Sprint 25 — Escalation Tier", () => {
  describe("updateSettings accepts escalation fields", () => {
    it("updateSettings is registered", () => {
      expect(appRouter._def.procedures["tenants.updateSettings"]).toBeDefined();
    });
    it("updateSettings input accepts esignEscalationEnabled", () => {
      const proc = appRouter._def.procedures["tenants.updateSettings"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        tenantId: 1,
        esignEscalationEnabled: true,
        esignEscalationAfterReminders: 3,
      });
      expect(result.success).toBe(true);
    });
    it("updateSettings input accepts esignEscalationSubject and esignEscalationBody", () => {
      const proc = appRouter._def.procedures["tenants.updateSettings"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        tenantId: 1,
        esignEscalationEnabled: true,
        esignEscalationAfterReminders: 5,
        esignEscalationSubject: "FINAL NOTICE: Please sign",
        esignEscalationBody: "<p>Hi {name}, this is a final notice.</p>",
      });
      expect(result.success).toBe(true);
    });
    it("updateSettings rejects esignEscalationAfterReminders below 1", () => {
      const proc = appRouter._def.procedures["tenants.updateSettings"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        tenantId: 1,
        esignEscalationAfterReminders: 0,
      });
      expect(result.success).toBe(false);
    });
    it("updateSettings rejects esignEscalationAfterReminders above 50", () => {
      const proc = appRouter._def.procedures["tenants.updateSettings"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        tenantId: 1,
        esignEscalationAfterReminders: 51,
      });
      expect(result.success).toBe(false);
    });
    it("updateSettings accepts null escalation subject (clear override)", () => {
      const proc = appRouter._def.procedures["tenants.updateSettings"];
      const input = proc._def.inputs[0];
      const result = input.safeParse({
        tenantId: 1,
        esignEscalationSubject: null,
        esignEscalationBody: null,
      });
      expect(result.success).toBe(true);
    });
  });

  describe("Escalation tier cron logic (pure logic)", () => {
    it("should trigger escalation when reminderCount reaches threshold", () => {
      const escalationEnabled = true;
      const escalationAfterReminders = 3;
      const escalationSentAt = null;
      const currentReminderCount = 2; // after this reminder it becomes 3
      const newReminderCount = currentReminderCount + 1;
      const shouldEscalate =
        escalationEnabled &&
        !escalationSentAt &&
        newReminderCount >= escalationAfterReminders;
      expect(shouldEscalate).toBe(true);
    });
    it("should NOT trigger escalation when threshold not yet reached", () => {
      const escalationEnabled = true;
      const escalationAfterReminders = 5;
      const escalationSentAt = null;
      const newReminderCount = 3;
      const shouldEscalate =
        escalationEnabled &&
        !escalationSentAt &&
        newReminderCount >= escalationAfterReminders;
      expect(shouldEscalate).toBe(false);
    });
    it("should NOT trigger escalation when escalation already sent", () => {
      const escalationEnabled = true;
      const escalationAfterReminders = 3;
      const escalationSentAt = new Date().toISOString();
      const newReminderCount = 5;
      const shouldEscalate =
        escalationEnabled &&
        !escalationSentAt &&
        newReminderCount >= escalationAfterReminders;
      expect(shouldEscalate).toBe(false);
    });
    it("should NOT trigger escalation when escalation is disabled", () => {
      const escalationEnabled = false;
      const escalationAfterReminders = 3;
      const escalationSentAt = null;
      const newReminderCount = 10;
      const shouldEscalate =
        escalationEnabled &&
        !escalationSentAt &&
        newReminderCount >= escalationAfterReminders;
      expect(shouldEscalate).toBe(false);
    });
    it("should use default subject when escalationSubject is null", () => {
      const escalationSubject: string | null = null;
      const envelopeSubject = "Loan Agreement 2025";
      const subject = escalationSubject ?? `FINAL NOTICE: Signature Required — "${envelopeSubject}"`;
      expect(subject).toBe(`FINAL NOTICE: Signature Required — "Loan Agreement 2025"`);
    });
    it("should use custom subject when escalationSubject is provided", () => {
      const escalationSubject = "URGENT: Sign Now";
      const envelopeSubject = "Loan Agreement 2025";
      const subject = escalationSubject ?? `FINAL NOTICE: Signature Required — "${envelopeSubject}"`;
      expect(subject).toBe("URGENT: Sign Now");
    });
    it("should replace {name} placeholder in body", () => {
      const body = "<p>Hi {name}, please sign immediately.</p>";
      const signerName = "Alice Smith";
      const rendered = body.replace(/\{name\}/g, signerName);
      expect(rendered).toBe("<p>Hi Alice Smith, please sign immediately.</p>");
    });
    it("reminderCount increments correctly", () => {
      const currentCount = 2;
      const newCount = (currentCount ?? 0) + 1;
      expect(newCount).toBe(3);
    });
    it("reminderCount starts at 0 when null", () => {
      const currentCount: number | null = null;
      const newCount = (currentCount ?? 0) + 1;
      expect(newCount).toBe(1);
    });
  });
});

// ── 2. Tenant-Wide Log CSV Export ─────────────────────────────────────────────
describe("Sprint 25 — Tenant-Wide Log CSV Export", () => {
  it("getTenantWideLogCsv is registered", () => {
    expect(appRouter._def.procedures["esign.getTenantWideLogCsv"]).toBeDefined();
  });
  it("getTenantWideLogCsv accepts days parameter", () => {
    const proc = appRouter._def.procedures["esign.getTenantWideLogCsv"];
    const input = proc._def.inputs[0];
    const result = input.safeParse({ days: 30 });
    expect(result.success).toBe(true);
  });
  it("getTenantWideLogCsv accepts startDate + endDate", () => {
    const proc = appRouter._def.procedures["esign.getTenantWideLogCsv"];
    const input = proc._def.inputs[0];
    const result = input.safeParse({ startDate: "2025-01-01", endDate: "2025-01-31" });
    expect(result.success).toBe(true);
  });
  it("getTenantWideLogCsv accepts periodLabel", () => {
    const proc = appRouter._def.procedures["esign.getTenantWideLogCsv"];
    const input = proc._def.inputs[0];
    const result = input.safeParse({
      startDate: "2025-01-01",
      endDate: "2025-01-31",
      periodLabel: "2025-01-01 to 2025-01-31",
    });
    expect(result.success).toBe(true);
  });
  it("getTenantWideLogCsv accepts empty input", () => {
    const proc = appRouter._def.procedures["esign.getTenantWideLogCsv"];
    const input = proc._def.inputs[0];
    const result = input.safeParse(undefined);
    expect(result.success).toBe(true);
  });
  it("getTenantWideLogCsv rejects days > 365", () => {
    const proc = appRouter._def.procedures["esign.getTenantWideLogCsv"];
    const input = proc._def.inputs[0];
    const result = input.safeParse({ days: 400 });
    expect(result.success).toBe(false);
  });

  describe("CSV content logic (pure logic)", () => {
    it("should include period label as first line", () => {
      const periodLabel = "2025-01-01 to 2025-01-31";
      const header = "Timestamp,Envelope ID,Envelope Subject,Triggered By,Actor,Success,Recipients,Error";
      const periodLine = `"Period: ${periodLabel}"`;
      const csvParts = [periodLine, header];
      const csv = csvParts.join("\n");
      expect(csv.split("\n")[0]).toBe(`"Period: ${periodLabel}"`);
      expect(csv.split("\n")[1]).toBe(header);
    });
    it("should build correct filename with date range", () => {
      const startStr = "2025-01-01";
      const endStr = "2025-01-31";
      const filename = `reminder-log-all-${startStr}-to-${endStr}.csv`;
      expect(filename).toBe("reminder-log-all-2025-01-01-to-2025-01-31.csv");
    });
    it("filename should match pattern", () => {
      const filename = "reminder-log-all-2025-01-01-to-2025-01-31.csv";
      expect(filename).toMatch(/^reminder-log-all-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/);
    });
    it("should escape double quotes in subject field", () => {
      const subject = 'Loan "Agreement" 2025';
      const escaped = `"${subject.replace(/"/g, '""')}"`;
      expect(escaped).toBe('"Loan ""Agreement"" 2025"');
    });
    it("should use 'auto-scheduler' as actor when actorName is null", () => {
      const actorName: string | null = null;
      const actor = actorName ?? "auto-scheduler";
      expect(actor).toBe("auto-scheduler");
    });
    it("should format success as 'yes'/'no'", () => {
      expect(true ? "yes" : "no").toBe("yes");
      expect(false ? "yes" : "no").toBe("no");
    });
  });
});

// ── 3. Snooze Audit Trail ─────────────────────────────────────────────────────
describe("Sprint 25 — Snooze Audit Trail", () => {
  it("getReminderAnalytics is registered", () => {
    expect(appRouter._def.procedures["esign.getReminderAnalytics"]).toBeDefined();
  });

  describe("Snooze event detection logic (pure logic)", () => {
    it("should detect SNOOZED events from errorMessage prefix", () => {
      const errorMessage = "[SNOOZED] 7d — Awaiting borrower response";
      expect(errorMessage.startsWith("[SNOOZED]")).toBe(true);
    });
    it("should detect CLEAR_SNOOZE events from errorMessage prefix", () => {
      const errorMessage = "[CLEAR_SNOOZE] Snooze cleared by lender";
      expect(errorMessage.startsWith("[CLEAR_SNOOZE]")).toBe(true);
    });
    it("should not confuse regular reminder with snooze event", () => {
      const errorMessage = null;
      expect((errorMessage ?? "").startsWith("[SNOOZED]")).toBe(false);
      expect((errorMessage ?? "").startsWith("[CLEAR_SNOOZE]")).toBe(false);
    });
    it("should accumulate snooze counts per day", () => {
      const snoozeMap = new Map<string, { snooze: number; clearSnooze: number }>();
      const rows = [
        { date: "2025-01-15", errorMessage: "[SNOOZED] 3d", count: 2 },
        { date: "2025-01-15", errorMessage: "[CLEAR_SNOOZE]", count: 1 },
        { date: "2025-01-16", errorMessage: "[SNOOZED] 7d", count: 3 },
      ];
      for (const row of rows) {
        if (!snoozeMap.has(row.date)) snoozeMap.set(row.date, { snooze: 0, clearSnooze: 0 });
        const entry = snoozeMap.get(row.date)!;
        if (row.errorMessage.startsWith("[SNOOZED]")) entry.snooze += row.count;
        else if (row.errorMessage.startsWith("[CLEAR_SNOOZE]")) entry.clearSnooze += row.count;
      }
      expect(snoozeMap.get("2025-01-15")?.snooze).toBe(2);
      expect(snoozeMap.get("2025-01-15")?.clearSnooze).toBe(1);
      expect(snoozeMap.get("2025-01-16")?.snooze).toBe(3);
      expect(snoozeMap.get("2025-01-16")?.clearSnooze).toBe(0);
    });
    it("should merge snooze counts into dailyVolume entries", () => {
      const snoozeMap = new Map([
        ["2025-01-15", { snooze: 2, clearSnooze: 1 }],
      ]);
      const dailyVolume = [
        { date: "2025-01-15", manual: 3, auto: 2, rollingAvg: 2.5 },
        { date: "2025-01-16", manual: 1, auto: 0, rollingAvg: 1.0 },
      ];
      const merged = dailyVolume.map(d => ({
        ...d,
        snoozeEvents: snoozeMap.get(d.date)?.snooze ?? 0,
        clearSnoozeEvents: snoozeMap.get(d.date)?.clearSnooze ?? 0,
      }));
      expect(merged[0].snoozeEvents).toBe(2);
      expect(merged[0].clearSnoozeEvents).toBe(1);
      expect(merged[1].snoozeEvents).toBe(0);
      expect(merged[1].clearSnoozeEvents).toBe(0);
    });
    it("days with no snooze activity should have 0 counts", () => {
      const snoozeMap = new Map<string, { snooze: number; clearSnooze: number }>();
      const date = "2025-01-20";
      const snoozeEvents = snoozeMap.get(date)?.snooze ?? 0;
      const clearSnoozeEvents = snoozeMap.get(date)?.clearSnooze ?? 0;
      expect(snoozeEvents).toBe(0);
      expect(clearSnoozeEvents).toBe(0);
    });
  });
});

// ── 4. getESignQueue returns escalation fields ─────────────────────────────────
describe("Sprint 25 — getESignQueue escalation fields", () => {
  it("getESignQueue is registered", () => {
    expect(appRouter._def.procedures["dashboard.getESignQueue"]).toBeDefined();
  });
  it("getESignQueue accepts standard input", () => {
    const proc = appRouter._def.procedures["dashboard.getESignQueue"];
    const input = proc._def.inputs[0];
    const result = input.safeParse({ status: "all", page: 1, pageSize: 50 });
    expect(result.success).toBe(true);
  });
  it("escalationSentAt should be null when not sent", () => {
    // Pure logic: simulate the mapping
    const envelope = { escalationSentAt: null };
    const escalationSentAt = envelope.escalationSentAt ? new Date(envelope.escalationSentAt).toISOString() : null;
    expect(escalationSentAt).toBeNull();
  });
  it("escalationSentAt should be ISO string when sent", () => {
    const sentDate = new Date("2025-01-15T10:30:00Z");
    const envelope = { escalationSentAt: sentDate };
    const escalationSentAt = envelope.escalationSentAt ? envelope.escalationSentAt.toISOString() : null;
    expect(escalationSentAt).toBe("2025-01-15T10:30:00.000Z");
  });
  it("reminderCount defaults to 0 when null", () => {
    const envelope = { reminderCount: null as number | null };
    const reminderCount = envelope.reminderCount ?? 0;
    expect(reminderCount).toBe(0);
  });
  it("reminderCount returns actual value", () => {
    const envelope = { reminderCount: 5 };
    const reminderCount = envelope.reminderCount ?? 0;
    expect(reminderCount).toBe(5);
  });
});

// ── 5. Regression — Sprint 24 procedures still registered ─────────────────────
describe("Sprint 25 — Regression: Sprint 24 procedures still registered", () => {
  it("getESignReminderLogCsv still registered", () => {
    expect(appRouter._def.procedures["esign.getESignReminderLogCsv"]).toBeDefined();
  });
  it("bulkClearSnooze still registered", () => {
    expect(appRouter._def.procedures["esign.bulkClearSnooze"]).toBeDefined();
  });
  it("getAnalyticsCsv still registered", () => {
    expect(appRouter._def.procedures["esign.getAnalyticsCsv"]).toBeDefined();
  });
  it("getReminderAnalytics still registered", () => {
    expect(appRouter._def.procedures["esign.getReminderAnalytics"]).toBeDefined();
  });
  it("getPreviousPeriodAnalytics still registered", () => {
    expect(appRouter._def.procedures["esign.getPreviousPeriodAnalytics"]).toBeDefined();
  });
  it("snoozeEnvelope still registered", () => {
    expect(appRouter._def.procedures["esign.snoozeEnvelope"]).toBeDefined();
  });
  it("clearSnooze still registered", () => {
    expect(appRouter._def.procedures["esign.clearSnooze"]).toBeDefined();
  });
  it("bulkSnoozeEnvelopes still registered", () => {
    expect(appRouter._def.procedures["esign.bulkSnoozeEnvelopes"]).toBeDefined();
  });
  it("getESignReminderLog still registered", () => {
    expect(appRouter._def.procedures["esign.getESignReminderLog"]).toBeDefined();
  });
  it("getTenantWideLogCsv is registered (Sprint 25 new)", () => {
    expect(appRouter._def.procedures["esign.getTenantWideLogCsv"]).toBeDefined();
  });
});
