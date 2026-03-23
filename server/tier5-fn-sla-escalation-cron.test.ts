/**
 * Tier 5 — Feature N: SLA Escalation Cron
 * TDD tests for slaEscalationCronService
 */
import { describe, it, expect } from "vitest";
import {
  scanOverduePOSCases,
  buildSlaDigest,
  formatDigestSummary,
  type RawPosCase,
} from "./services/slaEscalationCronService";

// Helper: create a stageEnteredAt N days ago
function daysAgo(n: number): number {
  return Date.now() - n * 86_400_000;
}

const OVERDUE_CASE: RawPosCase = {
  id: 1,
  stage: "demand_letter",
  stageEnteredAt: daysAgo(20), // 20 days in demand_letter (SLA=14) → overdue by 6
  slaConfigJson: null,
  loanNumber: "LN-001",
  borrowerName: "Alice Smith",
  assignedToName: "Bob Jones",
};

const OK_CASE: RawPosCase = {
  id: 2,
  stage: "demand_letter",
  stageEnteredAt: daysAgo(5), // 5 days — within SLA
  slaConfigJson: null,
  loanNumber: "LN-002",
  borrowerName: "Carol White",
  assignedToName: null,
};

const TERMINAL_CASE: RawPosCase = {
  id: 3,
  stage: "sold",
  stageEnteredAt: daysAgo(100), // terminal — never overdue
  slaConfigJson: null,
  loanNumber: "LN-003",
  borrowerName: "Dave Brown",
  assignedToName: null,
};

const NO_STAGE_ENTERED: RawPosCase = {
  id: 4,
  stage: "demand_letter",
  stageEnteredAt: null, // no timestamp — skip
  slaConfigJson: null,
  loanNumber: "LN-004",
  borrowerName: "Eve Green",
  assignedToName: null,
};

describe("scanOverduePOSCases", () => {
  it("returns empty array for empty input", () => {
    expect(scanOverduePOSCases([])).toEqual([]);
  });

  it("identifies a single overdue case", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("excludes cases within SLA", () => {
    const result = scanOverduePOSCases([OK_CASE]);
    expect(result).toHaveLength(0);
  });

  it("excludes terminal stage cases", () => {
    const result = scanOverduePOSCases([TERMINAL_CASE]);
    expect(result).toHaveLength(0);
  });

  it("skips cases with null stageEnteredAt", () => {
    const result = scanOverduePOSCases([NO_STAGE_ENTERED]);
    expect(result).toHaveLength(0);
  });

  it("returns only overdue cases from mixed input", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE, OK_CASE, TERMINAL_CASE, NO_STAGE_ENTERED]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("includes daysOverdue > 0 for overdue cases", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE]);
    expect(result[0].daysOverdue).toBeGreaterThan(0);
  });

  it("includes correct loanNumber", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE]);
    expect(result[0].loanNumber).toBe("LN-001");
  });

  it("includes correct borrowerName", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE]);
    expect(result[0].borrowerName).toBe("Alice Smith");
  });

  it("includes assignedToName when present", () => {
    const result = scanOverduePOSCases([OVERDUE_CASE]);
    expect(result[0].assignedToName).toBe("Bob Jones");
  });

  it("sets assignedToName to null when not provided", () => {
    const caseWithoutAssignee: RawPosCase = { ...OVERDUE_CASE, id: 99, assignedToName: null };
    const result = scanOverduePOSCases([caseWithoutAssignee]);
    expect(result[0].assignedToName).toBeNull();
  });

  it("sorts by daysOverdue descending (most overdue first)", () => {
    const moreOverdue: RawPosCase = {
      ...OVERDUE_CASE,
      id: 10,
      stageEnteredAt: daysAgo(40), // 40 days in demand_letter → 26 days overdue
    };
    const result = scanOverduePOSCases([OVERDUE_CASE, moreOverdue]);
    expect(result[0].id).toBe(10);
    expect(result[1].id).toBe(1);
  });

  it("respects per-case slaConfigJson overrides", () => {
    // Override demand_letter SLA to 30 days — 20 days in should NOT be overdue
    const customSla: RawPosCase = {
      ...OVERDUE_CASE,
      id: 20,
      slaConfigJson: JSON.stringify({ demand_letter: 30 }),
    };
    const result = scanOverduePOSCases([customSla]);
    expect(result).toHaveLength(0);
  });

  it("handles malformed slaConfigJson gracefully", () => {
    const badJson: RawPosCase = {
      ...OVERDUE_CASE,
      id: 21,
      slaConfigJson: "not-valid-json",
    };
    // Should fall back to defaults and still detect overdue
    const result = scanOverduePOSCases([badJson]);
    expect(result).toHaveLength(1);
  });

  it("uses fallback loanNumber when not provided", () => {
    const noLoan: RawPosCase = { ...OVERDUE_CASE, id: 30, loanNumber: null };
    const result = scanOverduePOSCases([noLoan]);
    expect(result[0].loanNumber).toBe("CASE-30");
  });

  it("uses fallback borrowerName when not provided", () => {
    const noBorrower: RawPosCase = { ...OVERDUE_CASE, id: 31, borrowerName: null };
    const result = scanOverduePOSCases([noBorrower]);
    expect(result[0].borrowerName).toBe("Unknown Borrower");
  });
});

describe("buildSlaDigest", () => {
  it("returns overdueCount 0 for empty cases", () => {
    const digest = buildSlaDigest([], "Acme Lending");
    expect(digest.overdueCount).toBe(0);
  });

  it("returns correct overdueCount", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.overdueCount).toBe(1);
  });

  it("notifyOwnerTitle includes count", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.notifyOwnerTitle).toContain("1");
  });

  it("notifyOwnerContent includes loan number for overdue case", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.notifyOwnerContent).toContain("LN-001");
  });

  it("emailSubject includes tenant name", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.emailSubject).toContain("Acme Lending");
  });

  it("emailHtml contains borrower name", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.emailHtml).toContain("Alice Smith");
  });

  it("notifyOwnerContent says 'No overdue' when empty", () => {
    const digest = buildSlaDigest([], "Acme Lending");
    expect(digest.notifyOwnerContent).toContain("No overdue");
  });

  it("returns cases array matching input", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    expect(digest.cases).toHaveLength(1);
  });
});

describe("formatDigestSummary", () => {
  it("includes tenant id", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    const summary = formatDigestSummary(digest, 42);
    expect(summary).toContain("42");
  });

  it("includes overdue count", () => {
    const cases = scanOverduePOSCases([OVERDUE_CASE]);
    const digest = buildSlaDigest(cases, "Acme Lending");
    const summary = formatDigestSummary(digest, 42);
    expect(summary).toContain("1");
  });

  it("returns a non-empty string", () => {
    const digest = buildSlaDigest([], "Acme Lending");
    const summary = formatDigestSummary(digest, 1);
    expect(typeof summary).toBe("string");
    expect(summary.length).toBeGreaterThan(0);
  });
});
