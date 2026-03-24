/**
 * Feature AI: Capital Call Response Deadline Reminder
 * TDD tests — written BEFORE implementation (RED phase)
 *
 * Nightly cron that emails investors who have not responded to a capital call
 * within a configurable lead-time window before the due date.
 * Lead-time is a tenant setting (default: 2 days).
 */

import { describe, it, expect } from "vitest";
import {
  buildDeadlineReminderDigest,
  filterCallsNeedingReminder,
  buildInvestorDeadlineEmail,
  getCapitalCallLeadTimeDays,
} from "./services/capitalCallDeadlineReminderService";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CapitalCallRow {
  id: number;
  referenceCode: string;
  dueDate: string; // YYYY-MM-DD
  status: string;
  amountCalled: number;
  loanNumber: string | null;
}

interface InvestorRow {
  id: number;
  capitalCallId: number;
  investorName: string;
  investorEmail: string | null;
  hasResponded: boolean;
}

// ─── filterCallsNeedingReminder ───────────────────────────────────────────────

describe("filterCallsNeedingReminder", () => {
  const today = new Date("2025-06-10"); // fixed reference date

  it("includes a call whose due date is exactly leadTimeDays away", () => {
    const calls: CapitalCallRow[] = [
      { id: 1, referenceCode: "CC-001", dueDate: "2025-06-12", status: "pending", amountCalled: 50000, loanNumber: "LN-001" },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("excludes a call whose due date is more than leadTimeDays away", () => {
    const calls: CapitalCallRow[] = [
      { id: 2, referenceCode: "CC-002", dueDate: "2025-06-20", status: "pending", amountCalled: 50000, loanNumber: null },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(0);
  });

  it("excludes a call that is already overdue (past due date)", () => {
    const calls: CapitalCallRow[] = [
      { id: 3, referenceCode: "CC-003", dueDate: "2025-06-08", status: "pending", amountCalled: 50000, loanNumber: null },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(0);
  });

  it("excludes a fully_funded call", () => {
    const calls: CapitalCallRow[] = [
      { id: 4, referenceCode: "CC-004", dueDate: "2025-06-12", status: "fully_funded", amountCalled: 50000, loanNumber: null },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(0);
  });

  it("excludes a cancelled call", () => {
    const calls: CapitalCallRow[] = [
      { id: 5, referenceCode: "CC-005", dueDate: "2025-06-12", status: "cancelled", amountCalled: 50000, loanNumber: null },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(0);
  });

  it("includes a partially_funded call within window", () => {
    const calls: CapitalCallRow[] = [
      { id: 6, referenceCode: "CC-006", dueDate: "2025-06-11", status: "partially_funded", amountCalled: 80000, loanNumber: "LN-002" },
    ];
    const result = filterCallsNeedingReminder(calls, 2, today);
    expect(result).toHaveLength(1);
  });

  it("handles leadTimeDays = 1 correctly", () => {
    const calls: CapitalCallRow[] = [
      { id: 7, referenceCode: "CC-007", dueDate: "2025-06-11", status: "pending", amountCalled: 10000, loanNumber: null },
      { id: 8, referenceCode: "CC-008", dueDate: "2025-06-12", status: "pending", amountCalled: 10000, loanNumber: null },
    ];
    const result = filterCallsNeedingReminder(calls, 1, today);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(7);
  });

  it("returns empty array when no calls are provided", () => {
    const result = filterCallsNeedingReminder([], 2, today);
    expect(result).toHaveLength(0);
  });
});

// ─── buildDeadlineReminderDigest ──────────────────────────────────────────────

describe("buildDeadlineReminderDigest", () => {
  it("returns correct counts for a mixed set of investors", () => {
    const investors: InvestorRow[] = [
      { id: 1, capitalCallId: 10, investorName: "Alice", investorEmail: "alice@example.com", hasResponded: false },
      { id: 2, capitalCallId: 10, investorName: "Bob", investorEmail: "bob@example.com", hasResponded: true },
      { id: 3, capitalCallId: 10, investorName: "Carol", investorEmail: null, hasResponded: false },
    ];
    const digest = buildDeadlineReminderDigest(investors, "CC-010");
    expect(digest.totalInvestors).toBe(3);
    expect(digest.pendingCount).toBe(2); // Alice + Carol (Carol has no email but still pending)
    expect(digest.emailableCount).toBe(1); // Only Alice has email and hasn't responded
    expect(digest.referenceCode).toBe("CC-010");
  });

  it("returns zero emailableCount when all investors have responded", () => {
    const investors: InvestorRow[] = [
      { id: 1, capitalCallId: 11, investorName: "Alice", investorEmail: "alice@example.com", hasResponded: true },
    ];
    const digest = buildDeadlineReminderDigest(investors, "CC-011");
    expect(digest.emailableCount).toBe(0);
  });

  it("handles empty investor list", () => {
    const digest = buildDeadlineReminderDigest([], "CC-012");
    expect(digest.totalInvestors).toBe(0);
    expect(digest.pendingCount).toBe(0);
    expect(digest.emailableCount).toBe(0);
  });
});

// ─── buildInvestorDeadlineEmail ───────────────────────────────────────────────

describe("buildInvestorDeadlineEmail", () => {
  it("generates subject containing reference code", () => {
    const email = buildInvestorDeadlineEmail({
      investorName: "Alice Smith",
      referenceCode: "CC-2025-001",
      dueDate: "2025-06-12",
      amountCalled: 100000,
      loanNumber: "LN-2025-042",
      portalUrl: "https://app.example.com/investor/capital-calls?callId=10",
      lenderName: "Acme Lending",
    });
    expect(email.subject).toContain("CC-2025-001");
    expect(email.subject.toLowerCase()).toMatch(/reminder|capital call/i);
  });

  it("generates HTML containing investor name", () => {
    const email = buildInvestorDeadlineEmail({
      investorName: "Bob Jones",
      referenceCode: "CC-2025-002",
      dueDate: "2025-06-13",
      amountCalled: 50000,
      loanNumber: null,
      portalUrl: "https://app.example.com/investor/capital-calls?callId=11",
      lenderName: "Beta Capital",
    });
    expect(email.html).toContain("Bob Jones");
    expect(email.html).toContain("CC-2025-002");
  });

  it("includes the portal deep-link URL in the HTML", () => {
    const portalUrl = "https://app.example.com/investor/capital-calls?callId=99";
    const email = buildInvestorDeadlineEmail({
      investorName: "Carol",
      referenceCode: "CC-2025-003",
      dueDate: "2025-06-14",
      amountCalled: 75000,
      loanNumber: "LN-003",
      portalUrl,
      lenderName: "Gamma Lending",
    });
    expect(email.html).toContain(portalUrl);
  });

  it("formats the amount in the HTML", () => {
    const email = buildInvestorDeadlineEmail({
      investorName: "Dave",
      referenceCode: "CC-2025-004",
      dueDate: "2025-06-15",
      amountCalled: 250000,
      loanNumber: "LN-004",
      portalUrl: "https://app.example.com",
      lenderName: "Delta Lending",
    });
    expect(email.html).toMatch(/250,000|250000/);
  });
});

// ─── getCapitalCallLeadTimeDays ───────────────────────────────────────────────

describe("getCapitalCallLeadTimeDays", () => {
  it("returns the configured value from settings", () => {
    const settings = { capitalCallDeadlineReminderDays: 3 };
    expect(getCapitalCallLeadTimeDays(settings)).toBe(3);
  });

  it("returns default of 2 when setting is absent", () => {
    expect(getCapitalCallLeadTimeDays({})).toBe(2);
  });

  it("returns default of 2 when settings is null", () => {
    expect(getCapitalCallLeadTimeDays(null)).toBe(2);
  });

  it("clamps to 1 when configured value is 0 or negative", () => {
    expect(getCapitalCallLeadTimeDays({ capitalCallDeadlineReminderDays: 0 })).toBe(1);
    expect(getCapitalCallLeadTimeDays({ capitalCallDeadlineReminderDays: -5 })).toBe(1);
  });

  it("clamps to 30 when configured value exceeds 30", () => {
    expect(getCapitalCallLeadTimeDays({ capitalCallDeadlineReminderDays: 60 })).toBe(30);
  });
});
