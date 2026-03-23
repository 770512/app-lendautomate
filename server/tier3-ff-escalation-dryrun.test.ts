/**
 * Feature F: Collections Escalation Dry-Run Mode — TDD Tests
 *
 * Tests for the escalation dry-run engine that evaluates all active
 * collection cases against their strategy's escalation rule and returns
 * a preview of which loans WOULD be escalated without opening POS cases.
 */

import { describe, it, expect } from "vitest";
import {
  runEscalationDryRun,
  buildDryRunReport,
  summarizeDryRun,
  type DryRunCaseInput,
  type DryRunResult,
  type DryRunReport,
} from "./services/escalationDryRunService";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCase(overrides: Partial<DryRunCaseInput> = {}): DryRunCaseInput {
  return {
    caseId: 1,
    loanId: 100,
    loanNumber: "LN-0001",
    borrowerName: "John Doe",
    currentDpd: 45,
    currentStage: "soft_collections",
    strategyId: 10,
    strategyName: "Standard Collections",
    posEscalationEnabled: true,
    posEscalationDpdThreshold: 90,
    lastEscalatedAt: null,
    posAlreadyOpen: false,
    ...overrides,
  };
}

// ── G1: runEscalationDryRun ───────────────────────────────────────────────────

describe("Feature F: Escalation Dry-Run — runEscalationDryRun", () => {
  it("G1: returns would_escalate=true when DPD exceeds threshold", () => {
    const cases = [makeCase({ currentDpd: 95, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(true);
  });

  it("G2: returns would_escalate=false when DPD is below threshold", () => {
    const cases = [makeCase({ currentDpd: 60, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G3: returns would_escalate=false when escalation is disabled on strategy", () => {
    const cases = [makeCase({ currentDpd: 120, posEscalationEnabled: false })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G4: returns would_escalate=false when POS case already open", () => {
    const cases = [makeCase({ currentDpd: 120, posAlreadyOpen: true })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G5: returns would_escalate=false when escalated within 24 hours", () => {
    const recentEscalation = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12h ago
    const cases = [makeCase({ currentDpd: 120, lastEscalatedAt: recentEscalation })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G6: returns would_escalate=true when escalated more than 24 hours ago", () => {
    const oldEscalation = new Date(Date.now() - 48 * 60 * 60 * 1000); // 48h ago
    const cases = [makeCase({ currentDpd: 120, lastEscalatedAt: oldEscalation })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(true);
  });

  it("G7: processes multiple cases and returns correct count", () => {
    const cases = [
      makeCase({ caseId: 1, currentDpd: 100 }),
      makeCase({ caseId: 2, currentDpd: 50 }),
      makeCase({ caseId: 3, currentDpd: 95 }),
    ];
    const results = runEscalationDryRun(cases);
    expect(results).toHaveLength(3);
    const wouldEscalate = results.filter(r => r.wouldEscalate);
    expect(wouldEscalate).toHaveLength(2);
  });

  it("G8: returns empty array for empty input", () => {
    const results = runEscalationDryRun([]);
    expect(results).toHaveLength(0);
  });

  it("G9: result includes the original case data", () => {
    const cases = [makeCase({ loanNumber: "LN-9999", borrowerName: "Jane Smith" })];
    const results = runEscalationDryRun(cases);
    expect(results[0].loanNumber).toBe("LN-9999");
    expect(results[0].borrowerName).toBe("Jane Smith");
  });

  it("G10: result includes reason when would_escalate is true", () => {
    const cases = [makeCase({ currentDpd: 100, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(true);
    expect(results[0].reason).toBeTruthy();
    expect(typeof results[0].reason).toBe("string");
  });

  it("G11: result includes reason when would_escalate is false", () => {
    const cases = [makeCase({ currentDpd: 50 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
    expect(results[0].reason).toBeTruthy();
  });

  it("G12: DPD exactly at threshold triggers escalation", () => {
    const cases = [makeCase({ currentDpd: 90, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(true);
  });
});

// ── G2: buildDryRunReport ─────────────────────────────────────────────────────

describe("Feature F: Escalation Dry-Run — buildDryRunReport", () => {
  it("G13: report contains all cases", () => {
    const cases = [makeCase({ caseId: 1 }), makeCase({ caseId: 2, currentDpd: 100 })];
    const results = runEscalationDryRun(cases);
    const report = buildDryRunReport(results);
    expect(report.cases).toHaveLength(2);
  });

  it("G14: report generatedAt is a Date", () => {
    const report = buildDryRunReport([]);
    expect(report.generatedAt).toBeInstanceOf(Date);
  });

  it("G15: report escalationCount matches number of would_escalate=true results", () => {
    const cases = [
      makeCase({ caseId: 1, currentDpd: 100 }),
      makeCase({ caseId: 2, currentDpd: 50 }),
    ];
    const results = runEscalationDryRun(cases);
    const report = buildDryRunReport(results);
    expect(report.escalationCount).toBe(1);
  });

  it("G16: report totalCases matches input length", () => {
    const cases = [makeCase({ caseId: 1 }), makeCase({ caseId: 2 }), makeCase({ caseId: 3 })];
    const results = runEscalationDryRun(cases);
    const report = buildDryRunReport(results);
    expect(report.totalCases).toBe(3);
  });
});

// ── G3: summarizeDryRun ───────────────────────────────────────────────────────

describe("Feature F: Escalation Dry-Run — summarizeDryRun", () => {
  it("G17: summary escalationCount is correct", () => {
    const results: DryRunResult[] = [
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.escalationCount).toBe(2);
  });

  it("G18: summary safeCount is correct", () => {
    const results: DryRunResult[] = [
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.safeCount).toBe(1);
  });

  it("G19: summary totalCases equals escalationCount + safeCount", () => {
    const results: DryRunResult[] = [
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.totalCases).toBe(summary.escalationCount + summary.safeCount);
  });

  it("G20: summary escalationRate is correct percentage", () => {
    const results: DryRunResult[] = [
      { ...makeCase(), wouldEscalate: true, reason: "DPD exceeded" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
      { ...makeCase(), wouldEscalate: false, reason: "Below threshold" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.escalationRate).toBeCloseTo(25, 1);
  });

  it("G21: summary escalationRate is 0 for empty input", () => {
    const summary = summarizeDryRun([]);
    expect(summary.escalationRate).toBe(0);
  });

  it("G22: summary highDpdCount counts cases with DPD > 120", () => {
    const results: DryRunResult[] = [
      { ...makeCase({ currentDpd: 130 }), wouldEscalate: true, reason: "" },
      { ...makeCase({ currentDpd: 90 }), wouldEscalate: true, reason: "" },
      { ...makeCase({ currentDpd: 150 }), wouldEscalate: true, reason: "" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.highDpdCount).toBe(2);
  });

  it("G23: summary averageDpd is correct", () => {
    const results: DryRunResult[] = [
      { ...makeCase({ currentDpd: 60 }), wouldEscalate: false, reason: "" },
      { ...makeCase({ currentDpd: 120 }), wouldEscalate: true, reason: "" },
    ];
    const summary = summarizeDryRun(results);
    expect(summary.averageDpd).toBeCloseTo(90, 1);
  });

  it("G24: summary averageDpd is 0 for empty input", () => {
    const summary = summarizeDryRun([]);
    expect(summary.averageDpd).toBe(0);
  });
});

// ── G4: Edge cases ────────────────────────────────────────────────────────────

describe("Feature F: Escalation Dry-Run — edge cases", () => {
  it("G25: case with null threshold does not escalate", () => {
    const cases = [makeCase({ currentDpd: 200, posEscalationDpdThreshold: null as any })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G26: case with zero DPD does not escalate", () => {
    const cases = [makeCase({ currentDpd: 0, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G27: case with negative DPD does not escalate", () => {
    const cases = [makeCase({ currentDpd: -5, posEscalationDpdThreshold: 90 })];
    const results = runEscalationDryRun(cases);
    expect(results[0].wouldEscalate).toBe(false);
  });

  it("G28: result preserves caseId and strategyName", () => {
    const cases = [makeCase({ caseId: 42, strategyName: "Aggressive Recovery" })];
    const results = runEscalationDryRun(cases);
    expect(results[0].caseId).toBe(42);
    expect(results[0].strategyName).toBe("Aggressive Recovery");
  });

  it("G29: buildDryRunReport with all escalating returns correct count", () => {
    const cases = [
      makeCase({ caseId: 1, currentDpd: 100 }),
      makeCase({ caseId: 2, currentDpd: 110 }),
    ];
    const results = runEscalationDryRun(cases);
    const report = buildDryRunReport(results);
    expect(report.escalationCount).toBe(2);
  });

  it("G30: buildDryRunReport with none escalating returns escalationCount=0", () => {
    const cases = [makeCase({ caseId: 1, currentDpd: 30 })];
    const results = runEscalationDryRun(cases);
    const report = buildDryRunReport(results);
    expect(report.escalationCount).toBe(0);
  });
});
