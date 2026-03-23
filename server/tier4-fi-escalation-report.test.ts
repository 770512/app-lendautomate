/**
 * Feature I — Escalation Dry-Run Weekly Scheduled Report
 * TDD tests for the escalationWeeklyReportService
 *
 * Covers:
 *  I1  buildReportSummary — counts by risk tier
 *  I2  buildReportSummary — empty input returns zero counts
 *  I3  buildReportHtml — contains all required sections
 *  I4  buildReportHtml — renders high-risk loans prominently
 *  I5  buildReportHtml — renders medium-risk loans
 *  I6  buildReportHtml — renders no-risk summary correctly
 *  I7  buildReportText — plain-text version contains key data
 *  I8  buildReportText — handles empty preview gracefully
 *  I9  formatReportSubject — includes date and count
 *  I10 formatReportSubject — uses singular when count is 1
 *  I11 categorizeByRisk — high risk: DPD >= 80% of threshold
 *  I12 categorizeByRisk — medium risk: DPD >= 50% of threshold
 *  I13 categorizeByRisk — low risk: DPD < 50% of threshold
 *  I14 categorizeByRisk — handles zero threshold gracefully
 *  I15 buildReportSummary — totalLoansReviewed matches input length
 *  I16 buildReportHtml — includes tenant name in header
 *  I17 buildReportText — includes tenant name
 *  I18 formatReportSubject — includes tenant name
 *  I19 buildReportSummary — averageDpd is correct
 *  I20 buildReportSummary — maxDpd is correct
 */

import { describe, it, expect } from "vitest";
import {
  buildReportSummary,
  buildReportHtml,
  buildReportText,
  formatReportSubject,
  categorizeByRisk,
  type EscalationPreviewItem,
  type ReportSummary,
} from "./services/escalationWeeklyReportService";

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeItem(overrides: Partial<EscalationPreviewItem> = {}): EscalationPreviewItem {
  return {
    caseId: 1,
    loanId: 101,
    loanNumber: "LN-001",
    borrowerName: "Alice Smith",
    dpd: 60,
    threshold: 90,
    strategyName: "Standard Collections",
    currentStage: "soft_collections",
    wouldEscalate: false,
    daysUntilEscalation: 30,
    ...overrides,
  };
}

const HIGH_RISK = makeItem({ dpd: 80, threshold: 90, wouldEscalate: false, daysUntilEscalation: 10 });
const MEDIUM_RISK = makeItem({ loanId: 102, loanNumber: "LN-002", dpd: 50, threshold: 90, wouldEscalate: false, daysUntilEscalation: 40 });
const LOW_RISK = makeItem({ loanId: 103, loanNumber: "LN-003", dpd: 20, threshold: 90, wouldEscalate: false, daysUntilEscalation: 70 });
const WOULD_ESCALATE = makeItem({ loanId: 104, loanNumber: "LN-004", dpd: 95, threshold: 90, wouldEscalate: true, daysUntilEscalation: 0 });

const TENANT_NAME = "Apex Private Lending";
const REPORT_DATE = new Date("2026-03-23T00:00:00Z");

// ── I1: buildReportSummary — counts by risk tier ──────────────────────────────

describe("buildReportSummary", () => {
  it("I1: counts by risk tier correctly", () => {
    const items = [HIGH_RISK, MEDIUM_RISK, LOW_RISK, WOULD_ESCALATE];
    const summary = buildReportSummary(items, REPORT_DATE);
    // WOULD_ESCALATE (dpd=95, threshold=90) is also high-risk by ratio
    expect(summary.wouldEscalateCount).toBe(1);
    expect(summary.highRiskCount).toBe(2); // HIGH_RISK + WOULD_ESCALATE both have ratio >= 0.8
    expect(summary.mediumRiskCount).toBe(1);
    expect(summary.lowRiskCount).toBe(1);
  });

  it("I2: empty input returns zero counts", () => {
    const summary = buildReportSummary([], REPORT_DATE);
    expect(summary.wouldEscalateCount).toBe(0);
    expect(summary.highRiskCount).toBe(0);
    expect(summary.mediumRiskCount).toBe(0);
    expect(summary.lowRiskCount).toBe(0);
    expect(summary.totalLoansReviewed).toBe(0);
  });

  it("I15: totalLoansReviewed matches input length", () => {
    const items = [HIGH_RISK, MEDIUM_RISK, LOW_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    expect(summary.totalLoansReviewed).toBe(3);
  });

  it("I19: averageDpd is correct", () => {
    const items = [
      makeItem({ dpd: 30 }),
      makeItem({ dpd: 60 }),
      makeItem({ dpd: 90 }),
    ];
    const summary = buildReportSummary(items, REPORT_DATE);
    expect(summary.averageDpd).toBeCloseTo(60, 1);
  });

  it("I20: maxDpd is correct", () => {
    const items = [makeItem({ dpd: 30 }), makeItem({ dpd: 75 }), makeItem({ dpd: 45 })];
    const summary = buildReportSummary(items, REPORT_DATE);
    expect(summary.maxDpd).toBe(75);
  });
});

// ── I3–I6: buildReportHtml ────────────────────────────────────────────────────

describe("buildReportHtml", () => {
  it("I3: contains all required sections", () => {
    const items = [HIGH_RISK, MEDIUM_RISK, LOW_RISK, WOULD_ESCALATE];
    const summary = buildReportSummary(items, REPORT_DATE);
    const html = buildReportHtml({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Weekly Escalation Risk Report");
    expect(html).toContain("Summary");
    expect(html).toContain("Loan Details");
  });

  it("I4: renders high-risk loans prominently", () => {
    const items = [HIGH_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    const html = buildReportHtml({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(html).toContain("High Risk");
    expect(html).toContain(HIGH_RISK.loanNumber);
  });

  it("I5: renders medium-risk loans", () => {
    const items = [MEDIUM_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    const html = buildReportHtml({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(html).toContain("Medium Risk");
    expect(html).toContain(MEDIUM_RISK.loanNumber);
  });

  it("I6: renders no-risk summary correctly when no loans at risk", () => {
    const items = [LOW_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    const html = buildReportHtml({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(html).toContain("No loans");
  });

  it("I16: includes tenant name in header", () => {
    const items = [HIGH_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    const html = buildReportHtml({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(html).toContain(TENANT_NAME);
  });
});

// ── I7–I8: buildReportText ────────────────────────────────────────────────────

describe("buildReportText", () => {
  it("I7: plain-text version contains key data", () => {
    const items = [HIGH_RISK, WOULD_ESCALATE];
    const summary = buildReportSummary(items, REPORT_DATE);
    const text = buildReportText({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(text).toContain("Weekly Escalation Risk Report");
    expect(text).toContain(HIGH_RISK.loanNumber);
    expect(text).toContain(WOULD_ESCALATE.loanNumber);
    expect(text).toContain(TENANT_NAME);
  });

  it("I8: handles empty preview gracefully", () => {
    const summary = buildReportSummary([], REPORT_DATE);
    const text = buildReportText({ items: [], summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(text).toContain("No loans");
    expect(text).not.toContain("undefined");
  });

  it("I17: includes tenant name", () => {
    const items = [HIGH_RISK];
    const summary = buildReportSummary(items, REPORT_DATE);
    const text = buildReportText({ items, summary, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(text).toContain(TENANT_NAME);
  });
});

// ── I9–I10: formatReportSubject ───────────────────────────────────────────────

describe("formatReportSubject", () => {
  it("I9: includes date and count", () => {
    const subject = formatReportSubject({ atRiskCount: 5, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(subject).toContain("5");
    expect(subject).toContain("2026");
    expect(subject).toContain(TENANT_NAME);
  });

  it("I10: uses singular when count is 1", () => {
    const subject = formatReportSubject({ atRiskCount: 1, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(subject).toMatch(/1 loan/i);
  });

  it("I18: includes tenant name", () => {
    const subject = formatReportSubject({ atRiskCount: 3, tenantName: TENANT_NAME, reportDate: REPORT_DATE });
    expect(subject).toContain(TENANT_NAME);
  });
});

// ── I11–I14: categorizeByRisk ─────────────────────────────────────────────────

describe("categorizeByRisk", () => {
  it("I11: high risk when DPD >= 80% of threshold", () => {
    const item = makeItem({ dpd: 72, threshold: 90 }); // 72/90 = 80%
    expect(categorizeByRisk(item)).toBe("high");
  });

  it("I12: medium risk when DPD >= 50% of threshold", () => {
    const item = makeItem({ dpd: 50, threshold: 90 }); // 50/90 ≈ 55.6%
    expect(categorizeByRisk(item)).toBe("medium");
  });

  it("I13: low risk when DPD < 50% of threshold", () => {
    const item = makeItem({ dpd: 20, threshold: 90 }); // 20/90 ≈ 22%
    expect(categorizeByRisk(item)).toBe("low");
  });

  it("I14: handles zero threshold gracefully", () => {
    const item = makeItem({ dpd: 0, threshold: 0 });
    expect(categorizeByRisk(item)).toBe("low");
  });
});
