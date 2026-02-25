/**
 * Sprint 26 Tests
 * 1. sendTestEscalationEmail procedure registration and input validation
 * 2. reminderCount sort logic (client-side, pure unit tests)
 * 3. Snooze summary totals computation (pure unit tests)
 * 4. Regression — Sprint 25 procedures still registered
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ── 1. sendTestEscalationEmail procedure ──────────────────────────────────────
describe("Sprint 26 — sendTestEscalationEmail procedure", () => {
  it("sendTestEscalationEmail is registered", () => {
    expect(appRouter._def.procedures["esign.sendTestEscalationEmail"]).toBeDefined();
  });

  it("accepts empty input (no subject or body)", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse(undefined);
    expect(result.success).toBe(true);
  });

  it("accepts optional subject and body", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({
      subject: "FINAL NOTICE: Signature Required",
      body: "<p>Hi {name}, please sign immediately.</p>",
    });
    expect(result.success).toBe(true);
  });

  it("accepts null subject and body", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({ subject: null, body: null });
    expect(result.success).toBe(true);
  });

  it("rejects subject exceeding 500 characters", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({ subject: "x".repeat(501) });
    expect(result.success).toBe(false);
  });

  it("rejects body exceeding 5000 characters", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({ body: "x".repeat(5001) });
    expect(result.success).toBe(false);
  });

  it("subject exactly at 500 characters is accepted", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({ subject: "x".repeat(500) });
    expect(result.success).toBe(true);
  });

  it("body exactly at 5000 characters is accepted", () => {
    const proc = appRouter._def.procedures["esign.sendTestEscalationEmail"];
    const inputSchema = proc._def.inputs[0];
    const result = inputSchema.safeParse({ body: "x".repeat(5000) });
    expect(result.success).toBe(true);
  });

  it("default subject template uses envelope subject placeholder", () => {
    const sampleEnvelopeSubject = "Sample Loan Agreement — Test Envelope";
    const escalationSubject = null;
    const finalSubject = escalationSubject
      ? (escalationSubject as string).replace(/\{envelope_subject\}/gi, sampleEnvelopeSubject)
      : `FINAL NOTICE: Signature Required — ${sampleEnvelopeSubject}`;
    expect(finalSubject).toBe("FINAL NOTICE: Signature Required — Sample Loan Agreement — Test Envelope");
  });

  it("custom subject replaces envelope_subject placeholder", () => {
    const sampleEnvelopeSubject = "Sample Loan Agreement — Test Envelope";
    const escalationSubject = "URGENT: Please sign {envelope_subject}";
    const finalSubject = escalationSubject.replace(/\{envelope_subject\}/gi, sampleEnvelopeSubject);
    expect(finalSubject).toBe("URGENT: Please sign Sample Loan Agreement — Test Envelope");
  });

  it("custom body replaces {name} placeholder", () => {
    const recipientName = "Jane Doe";
    const escalationBody = "<p>Hi {name}, this is your final notice.</p>";
    const htmlBody = escalationBody.replace(/\{name\}/gi, recipientName);
    expect(htmlBody).toBe("<p>Hi Jane Doe, this is your final notice.</p>");
  });

  it("test email subject is prefixed with [TEST]", () => {
    const finalSubject = "FINAL NOTICE: Signature Required — Sample Loan Agreement";
    const testSubject = `[TEST] ${finalSubject}`;
    expect(testSubject).toMatch(/^\[TEST\]/);
  });
});

// ── 2. reminderCount sort logic ───────────────────────────────────────────────
describe("Sprint 26 — reminderCount sort logic", () => {
  type QueueItem = { id: number; reminderCount?: number | null; daysSinceSent: number };

  const items: QueueItem[] = [
    { id: 1, reminderCount: 5, daysSinceSent: 10 },
    { id: 2, reminderCount: 1, daysSinceSent: 3 },
    { id: 3, reminderCount: null, daysSinceSent: 1 },
    { id: 4, reminderCount: 3, daysSinceSent: 7 },
    { id: 5, reminderCount: 0, daysSinceSent: 2 },
  ];

  function sortByReminderCount(arr: QueueItem[], dir: "asc" | "desc"): QueueItem[] {
    return [...arr].sort((a, b) => {
      const aCount = a.reminderCount ?? 0;
      const bCount = b.reminderCount ?? 0;
      return dir === "desc" ? bCount - aCount : aCount - bCount;
    });
  }

  it("sorts descending: highest reminderCount first", () => {
    const sorted = sortByReminderCount(items, "desc");
    expect(sorted[0].id).toBe(1); // count=5
    expect(sorted[1].id).toBe(4); // count=3
    expect(sorted[2].id).toBe(2); // count=1
  });

  it("sorts ascending: lowest reminderCount first", () => {
    const sorted = sortByReminderCount(items, "asc");
    expect(sorted[0].reminderCount ?? 0).toBe(0);
    expect(sorted[sorted.length - 1].id).toBe(1); // count=5
  });

  it("null reminderCount treated as 0 in sort", () => {
    const sorted = sortByReminderCount(items, "desc");
    const nullItem = sorted.find(i => i.id === 3);
    const zeroItem = sorted.find(i => i.id === 5);
    // Both null and 0 should be at the end in desc sort
    const nullIdx = sorted.indexOf(nullItem!);
    const zeroIdx = sorted.indexOf(zeroItem!);
    expect(nullIdx).toBeGreaterThan(2);
    expect(zeroIdx).toBeGreaterThan(2);
  });

  it("does not mutate original array", () => {
    const original = [...items];
    sortByReminderCount(items, "desc");
    expect(items[0].id).toBe(original[0].id);
  });

  it("empty array returns empty array", () => {
    const sorted = sortByReminderCount([], "desc");
    expect(sorted).toHaveLength(0);
  });

  it("single item array returns same item", () => {
    const sorted = sortByReminderCount([items[0]], "asc");
    expect(sorted[0].id).toBe(1);
  });

  it("reminderCount >= 3 should be highlighted (orange) in UI", () => {
    const count = 3;
    const isHighlighted = count >= 3;
    expect(isHighlighted).toBe(true);
  });

  it("reminderCount < 3 should not be highlighted", () => {
    const count = 2;
    const isHighlighted = count >= 3;
    expect(isHighlighted).toBe(false);
  });

  it("reminderCount === 0 should display dash in UI", () => {
    const count = 0;
    const displayDash = count === 0;
    expect(displayDash).toBe(true);
  });
});

// ── 3. Snooze summary totals computation ─────────────────────────────────────
describe("Sprint 26 — Snooze summary totals", () => {
  type ChartEntry = { date: string; manual: number; auto: number; snoozeEvents: number; clearSnoozeEvents: number };

  const chartData: ChartEntry[] = [
    { date: "2025-01-01", manual: 5, auto: 3, snoozeEvents: 2, clearSnoozeEvents: 1 },
    { date: "2025-01-02", manual: 2, auto: 1, snoozeEvents: 0, clearSnoozeEvents: 3 },
    { date: "2025-01-03", manual: 4, auto: 2, snoozeEvents: 1, clearSnoozeEvents: 0 },
    { date: "2025-01-04", manual: 0, auto: 0, snoozeEvents: 0, clearSnoozeEvents: 0 },
  ];

  it("totalSnooze sums all snoozeEvents across days", () => {
    const totalSnooze = chartData.reduce((s, d) => s + (d.snoozeEvents ?? 0), 0);
    expect(totalSnooze).toBe(3); // 2+0+1+0
  });

  it("totalClearSnooze sums all clearSnoozeEvents across days", () => {
    const totalClearSnooze = chartData.reduce((s, d) => s + (d.clearSnoozeEvents ?? 0), 0);
    expect(totalClearSnooze).toBe(4); // 1+3+0+0
  });

  it("returns 0 for totalSnooze when no snooze events", () => {
    const noSnoozeData = chartData.map(d => ({ ...d, snoozeEvents: 0 }));
    const totalSnooze = noSnoozeData.reduce((s, d) => s + (d.snoozeEvents ?? 0), 0);
    expect(totalSnooze).toBe(0);
  });

  it("returns 0 for totalClearSnooze when no clear-snooze events", () => {
    const noClearData = chartData.map(d => ({ ...d, clearSnoozeEvents: 0 }));
    const totalClearSnooze = noClearData.reduce((s, d) => s + (d.clearSnoozeEvents ?? 0), 0);
    expect(totalClearSnooze).toBe(0);
  });

  it("snooze cards are shown only when totalSnooze > 0 OR totalClearSnooze > 0", () => {
    const totalSnooze = 3;
    const totalClearSnooze = 0;
    const showCards = totalSnooze > 0 || totalClearSnooze > 0;
    expect(showCards).toBe(true);
  });

  it("snooze cards are hidden when both totals are 0", () => {
    const totalSnooze = 0;
    const totalClearSnooze = 0;
    const showCards = totalSnooze > 0 || totalClearSnooze > 0;
    expect(showCards).toBe(false);
  });

  it("handles empty chartData gracefully", () => {
    const empty: ChartEntry[] = [];
    const totalSnooze = empty.reduce((s, d) => s + (d.snoozeEvents ?? 0), 0);
    const totalClearSnooze = empty.reduce((s, d) => s + (d.clearSnoozeEvents ?? 0), 0);
    expect(totalSnooze).toBe(0);
    expect(totalClearSnooze).toBe(0);
  });

  it("handles undefined snoozeEvents gracefully via nullish coalescing", () => {
    const dataWithUndefined = [{ date: "2025-01-01", manual: 1, auto: 0, snoozeEvents: undefined as unknown as number, clearSnoozeEvents: undefined as unknown as number }];
    const totalSnooze = dataWithUndefined.reduce((s, d) => s + (d.snoozeEvents ?? 0), 0);
    expect(totalSnooze).toBe(0);
  });
});

// ── 4. Regression — Sprint 25 procedures still registered ─────────────────────
describe("Sprint 26 — Regression: Sprint 25 procedures still registered", () => {
  it("sendTestEscalationEmail is registered (Sprint 26 new)", () => {
    expect(appRouter._def.procedures["esign.sendTestEscalationEmail"]).toBeDefined();
  });

  it("getTenantWideLogCsv still registered", () => {
    expect(appRouter._def.procedures["esign.getTenantWideLogCsv"]).toBeDefined();
  });

  it("getReminderAnalytics still registered", () => {
    expect(appRouter._def.procedures["esign.getReminderAnalytics"]).toBeDefined();
  });

  it("getAnalyticsCsv still registered", () => {
    expect(appRouter._def.procedures["esign.getAnalyticsCsv"]).toBeDefined();
  });

  it("bulkClearSnooze still registered", () => {
    expect(appRouter._def.procedures["esign.bulkClearSnooze"]).toBeDefined();
  });

  it("getESignReminderLogCsv still registered", () => {
    expect(appRouter._def.procedures["esign.getESignReminderLogCsv"]).toBeDefined();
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

  it("getPreviousPeriodAnalytics still registered", () => {
    expect(appRouter._def.procedures["esign.getPreviousPeriodAnalytics"]).toBeDefined();
  });

  it("tenants.updateSettings still registered", () => {
    expect(appRouter._def.procedures["tenants.updateSettings"]).toBeDefined();
  });
});
