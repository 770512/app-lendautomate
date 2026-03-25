/**
 * Priority 4 — Geographic Portfolio Heat Map
 * TDD test suite for portfolioGeoService
 *
 * Tests cover:
 *  - State-level aggregation correctness
 *  - Risk tier computation
 *  - Concentration alert generation
 *  - Filtering / empty state handling
 *  - Multiple loans per state accumulation
 *  - buildPortfolioGeoSummary integration
 */

import { describe, it, expect } from "vitest";
import {
  aggregateByState,
  buildConcentrationAlerts,
  buildPortfolioGeoSummary,
  computeRiskTier,
} from "./services/portfolioGeoService";

// ── Helpers ──────────────────────────────────────────────────────────────────
function makeLoan(overrides: {
  propertyState?: string;
  currentPrincipal?: number;
  ltv?: number;
  interestRate?: number;
  daysDelinquent?: number;
  status?: string;
}) {
  return {
    propertyState: overrides.propertyState ?? "CA",
    currentPrincipal: overrides.currentPrincipal ?? 100_000,
    ltv: overrides.ltv ?? 65,
    interestRate: overrides.interestRate ?? 7.5,
    daysDelinquent: overrides.daysDelinquent ?? 0,
    status: overrides.status ?? "active",
  };
}

// ── computeRiskTier ───────────────────────────────────────────────────────────
describe("computeRiskTier", () => {
  it("returns 'low' when avgDpd < 10 and delinquentRate < 5%", () => {
    expect(computeRiskTier(0, 0)).toBe("low");
    expect(computeRiskTier(5, 0.02)).toBe("low");
    expect(computeRiskTier(9, 0.04)).toBe("low");
  });

  it("returns 'medium' when avgDpd is 10-29 or delinquentRate 5-14%", () => {
    expect(computeRiskTier(10, 0)).toBe("medium");
    expect(computeRiskTier(0, 0.05)).toBe("medium");
    expect(computeRiskTier(29, 0.14)).toBe("medium");
  });

  it("returns 'high' when avgDpd is 30-89 or delinquentRate 15-29%", () => {
    expect(computeRiskTier(30, 0)).toBe("high");
    expect(computeRiskTier(0, 0.15)).toBe("high");
    expect(computeRiskTier(89, 0.29)).toBe("high");
  });

  it("returns 'critical' when avgDpd >= 90 or delinquentRate >= 30%", () => {
    expect(computeRiskTier(90, 0)).toBe("critical");
    expect(computeRiskTier(0, 0.3)).toBe("critical");
    expect(computeRiskTier(120, 0.5)).toBe("critical");
  });
});

// ── aggregateByState ──────────────────────────────────────────────────────────
describe("aggregateByState", () => {
  it("returns empty array for empty input", () => {
    const result = aggregateByState([]);
    expect(result).toEqual([]);
  });

  it("aggregates a single loan correctly", () => {
    const loans = [makeLoan({ propertyState: "TX", currentPrincipal: 200_000, ltv: 70, interestRate: 8, daysDelinquent: 0 })];
    const result = aggregateByState(loans);
    expect(result).toHaveLength(1);
    const tx = result[0];
    expect(tx.state).toBe("TX");
    expect(tx.loanCount).toBe(1);
    expect(tx.totalUpb).toBeCloseTo(200_000);
    expect(tx.avgLtv).toBeCloseTo(70);
    expect(tx.avgInterestRate).toBeCloseTo(8);
    expect(tx.avgDpd).toBe(0);
    expect(tx.delinquentCount).toBe(0);
    expect(tx.concentrationPct).toBeCloseTo(100);
    expect(tx.riskTier).toBe("low");
  });

  it("accumulates multiple loans in the same state", () => {
    const loans = [
      makeLoan({ propertyState: "FL", currentPrincipal: 100_000, ltv: 60, daysDelinquent: 0 }),
      makeLoan({ propertyState: "FL", currentPrincipal: 200_000, ltv: 80, daysDelinquent: 15 }),
      makeLoan({ propertyState: "FL", currentPrincipal: 150_000, ltv: 70, daysDelinquent: 5 }),
    ];
    const result = aggregateByState(loans);
    expect(result).toHaveLength(1);
    const fl = result[0];
    expect(fl.loanCount).toBe(3);
    expect(fl.totalUpb).toBeCloseTo(450_000);
    expect(fl.avgLtv).toBeCloseTo((60 + 80 + 70) / 3);
    expect(fl.avgDpd).toBeCloseTo((0 + 15 + 5) / 3);
    expect(fl.delinquentCount).toBe(2); // both 15-DPD and 5-DPD loans (any dpd > 0 counts)
    expect(fl.concentrationPct).toBeCloseTo(100);
  });

  it("separates loans across different states", () => {
    const loans = [
      makeLoan({ propertyState: "CA", currentPrincipal: 300_000 }),
      makeLoan({ propertyState: "NY", currentPrincipal: 100_000 }),
      makeLoan({ propertyState: "TX", currentPrincipal: 200_000 }),
    ];
    const result = aggregateByState(loans);
    expect(result).toHaveLength(3);
    const states = result.map(r => r.state);
    expect(states).toContain("CA");
    expect(states).toContain("NY");
    expect(states).toContain("TX");
  });

  it("computes concentration percentages correctly across states", () => {
    const loans = [
      makeLoan({ propertyState: "CA", currentPrincipal: 300_000 }),
      makeLoan({ propertyState: "TX", currentPrincipal: 100_000 }),
    ];
    const result = aggregateByState(loans);
    const ca = result.find(r => r.state === "CA")!;
    const tx = result.find(r => r.state === "TX")!;
    expect(ca.concentrationPct).toBeCloseTo(75);
    expect(tx.concentrationPct).toBeCloseTo(25);
  });

  it("sorts states by totalUpb descending", () => {
    const loans = [
      makeLoan({ propertyState: "TX", currentPrincipal: 50_000 }),
      makeLoan({ propertyState: "CA", currentPrincipal: 500_000 }),
      makeLoan({ propertyState: "FL", currentPrincipal: 200_000 }),
    ];
    const result = aggregateByState(loans);
    expect(result[0].state).toBe("CA");
    expect(result[1].state).toBe("FL");
    expect(result[2].state).toBe("TX");
  });

  it("handles null/undefined propertyState as 'Unknown'", () => {
    const loans = [
      { propertyState: null, currentPrincipal: 100_000, ltv: 65, interestRate: 7, daysDelinquent: 0, status: "active" },
      { propertyState: undefined, currentPrincipal: 50_000, ltv: 70, interestRate: 7.5, daysDelinquent: 0, status: "active" },
    ];
    const result = aggregateByState(loans);
    expect(result).toHaveLength(1);
    expect(result[0].state).toBe("UNKNOWN");
    expect(result[0].loanCount).toBe(2);
  });

  it("handles string numeric currentPrincipal values", () => {
    const loans = [
      { propertyState: "OH", currentPrincipal: "250000.50", ltv: "65.5", interestRate: "7.25", daysDelinquent: 0, status: "active" },
    ];
    const result = aggregateByState(loans);
    expect(result[0].totalUpb).toBeCloseTo(250000.5);
    expect(result[0].avgLtv).toBeCloseTo(65.5);
    expect(result[0].avgInterestRate).toBeCloseTo(7.25);
  });

  it("assigns correct risk tier based on DPD and delinquency", () => {
    const criticalLoans = [
      makeLoan({ propertyState: "NV", daysDelinquent: 95 }),
      makeLoan({ propertyState: "NV", daysDelinquent: 100 }),
    ];
    const result = aggregateByState(criticalLoans);
    expect(result[0].riskTier).toBe("critical");
  });

  it("counts delinquentCount only for loans with daysDelinquent > 0", () => {
    const loans = [
      makeLoan({ propertyState: "GA", daysDelinquent: 0 }),
      makeLoan({ propertyState: "GA", daysDelinquent: 0 }),
      makeLoan({ propertyState: "GA", daysDelinquent: 30 }),
    ];
    const result = aggregateByState(loans);
    expect(result[0].delinquentCount).toBe(1);
  });
});

// ── buildConcentrationAlerts ──────────────────────────────────────────────────
describe("buildConcentrationAlerts", () => {
  it("returns empty array when no state exceeds thresholds", () => {
    const states = [
      { state: "CA", concentrationPct: 10, totalUpb: 100_000, loanCount: 1, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
      { state: "TX", concentrationPct: 8, totalUpb: 80_000, loanCount: 1, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(0);
  });

  it("generates a 'warning' alert for state between warning and critical thresholds", () => {
    const states = [
      { state: "CA", concentrationPct: 30, totalUpb: 300_000, loanCount: 3, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("warning");
    expect(alerts[0].state).toBe("CA");
    expect(alerts[0].concentrationPct).toBeCloseTo(30);
  });

  it("generates a 'critical' alert for state at or above critical threshold", () => {
    const states = [
      { state: "FL", concentrationPct: 45, totalUpb: 450_000, loanCount: 5, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("critical");
    expect(alerts[0].state).toBe("FL");
  });

  it("sorts alerts by concentrationPct descending", () => {
    const states = [
      { state: "CA", concentrationPct: 28, totalUpb: 280_000, loanCount: 3, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
      { state: "TX", concentrationPct: 42, totalUpb: 420_000, loanCount: 5, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
      { state: "FL", concentrationPct: 35, totalUpb: 350_000, loanCount: 4, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts[0].state).toBe("TX"); // 42% — critical
    expect(alerts[1].state).toBe("FL"); // 35% — warning
    expect(alerts[2].state).toBe("CA"); // 28% — warning
  });

  it("includes threshold and message in alert object", () => {
    const states = [
      { state: "NY", concentrationPct: 50, totalUpb: 500_000, loanCount: 5, avgLtv: 65, avgInterestRate: 7, avgDpd: 0, delinquentCount: 0, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts[0].threshold).toBe(40);
    expect(typeof alerts[0].message).toBe("string");
    expect(alerts[0].message).toContain("NY");
  });
});

// ── buildPortfolioGeoSummary (integration) ────────────────────────────────────
describe("buildPortfolioGeoSummary", () => {
  it("returns empty states/alerts for empty loan list", () => {
    const summary = buildPortfolioGeoSummary([]);
    expect(summary.states).toHaveLength(0);
    expect(summary.concentrationAlerts).toHaveLength(0);
    expect(summary.totalUpb).toBe(0);
    expect(summary.totalLoanCount).toBe(0);
  });

  it("includes generatedAt timestamp", () => {
    const summary = buildPortfolioGeoSummary([]);
    expect(summary.generatedAt).toBeInstanceOf(Date);
  });

  it("aggregates multi-state portfolio and computes totals", () => {
    const loans = [
      makeLoan({ propertyState: "CA", currentPrincipal: 500_000 }),
      makeLoan({ propertyState: "CA", currentPrincipal: 300_000 }),
      makeLoan({ propertyState: "TX", currentPrincipal: 200_000 }),
    ];
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.totalUpb).toBeCloseTo(1_000_000);
    expect(summary.totalLoanCount).toBe(3);
    expect(summary.states).toHaveLength(2);
  });

  it("fires concentration alert when a state exceeds warning threshold", () => {
    // CA has 80% of portfolio → should trigger critical alert
    const loans = [
      makeLoan({ propertyState: "CA", currentPrincipal: 800_000 }),
      makeLoan({ propertyState: "TX", currentPrincipal: 200_000 }),
    ];
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.concentrationAlerts.length).toBeGreaterThan(0);
    const caAlert = summary.concentrationAlerts.find(a => a.state === "CA");
    expect(caAlert).toBeDefined();
    expect(caAlert!.severity).toBe("critical");
  });

  it("respects custom warning and critical thresholds", () => {
    const loans = [
      makeLoan({ propertyState: "CA", currentPrincipal: 600_000 }),
      makeLoan({ propertyState: "TX", currentPrincipal: 400_000 }),
    ];
    // With very high thresholds, no alerts should fire
    const summary = buildPortfolioGeoSummary(loans, 70, 90);
    expect(summary.concentrationAlerts).toHaveLength(0);
  });

  it("handles loans with zero principal without division errors", () => {
    const loans = [
      makeLoan({ propertyState: "AZ", currentPrincipal: 0 }),
      makeLoan({ propertyState: "AZ", currentPrincipal: 0 }),
    ];
    expect(() => buildPortfolioGeoSummary(loans)).not.toThrow();
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.totalUpb).toBe(0);
    expect(summary.states[0].concentrationPct).toBe(0);
  });

  it("correctly computes avgDpd across mixed delinquent and current loans", () => {
    const loans = [
      makeLoan({ propertyState: "WA", currentPrincipal: 100_000, daysDelinquent: 0 }),
      makeLoan({ propertyState: "WA", currentPrincipal: 100_000, daysDelinquent: 60 }),
      makeLoan({ propertyState: "WA", currentPrincipal: 100_000, daysDelinquent: 90 }),
    ];
    const summary = buildPortfolioGeoSummary(loans);
    const wa = summary.states[0];
    expect(wa.avgDpd).toBeCloseTo(50); // (0+60+90)/3
    expect(wa.delinquentCount).toBe(2);
    expect(wa.riskTier).toBe("critical"); // avgDpd=50 → high, but delinqRate=2/3=66% → critical
  });
});
