/**
 * Feature AE: Collections Dashboard KPI Cards
 * TDD — write failing tests first, then implement.
 *
 * Tests cover the pure service logic for computing KPI card values:
 *  1. computeCollectionsKpi — totalActiveCases counts open + in_progress + promise_to_pay + legal
 *  2. computeCollectionsKpi — totalActiveCases excludes resolved and closed
 *  3. computeCollectionsKpi — totalActiveCases excludes charge_off
 *  4. computeCollectionsKpi — totalOutstandingBalance sums totalOwed for active cases
 *  5. computeCollectionsKpi — totalOutstandingBalance excludes resolved/closed cases
 *  6. computeCollectionsKpi — casesOverdueForPtp counts cases with a broken PTP in last 30 days
 *  7. computeCollectionsKpi — casesOverdueForPtp is 0 when no broken PTPs
 *  8. computeCollectionsKpi — casesEscalatedToPos counts active cases whose loan has a POS case
 *  9. computeCollectionsKpi — casesEscalatedToPos is 0 when no POS cases exist
 * 10. computeCollectionsKpi — returns all four KPI fields
 * 11. computeCollectionsKpi — handles empty case list
 * 12. computeCollectionsKpi — totalOutstandingBalance is numeric (not string)
 * 13. computeCollectionsKpi — casesOverdueForPtp only counts unique caseIds
 * 14. computeCollectionsKpi — casesEscalatedToPos only counts unique caseIds
 * 15. computeCollectionsKpi — totalActiveCases is 0 when all cases resolved
 * 16. computeCollectionsKpi — totalOutstandingBalance is 0 when all cases resolved
 * 17. computeCollectionsKpi — promise_to_pay status is counted as active
 * 18. computeCollectionsKpi — legal status is counted as active
 * 19. computeCollectionsKpi — multiple broken PTPs for same case counted once
 * 20. computeCollectionsKpi — casesEscalatedToPos: loan with POS but case resolved is excluded
 */

import { describe, it, expect } from "vitest";
import {
  computeCollectionsKpi,
  type KpiInputCase,
  type KpiInputPtp,
  type KpiInputPosLoanId,
} from "./services/collectionsKpiService";

const NOW = Date.now();
const DAY_MS = 86_400_000;

const makeCase = (
  id: number,
  status: KpiInputCase["status"],
  loanId: number,
  totalOwed: number
): KpiInputCase => ({ id, status, loanId, totalOwed });

const makePtp = (caseId: number, status: "pending" | "kept" | "broken" | "partial", updatedAt: number): KpiInputPtp => ({
  caseId,
  status,
  updatedAt,
});

describe("computeCollectionsKpi", () => {
  it("totalActiveCases counts open + in_progress + promise_to_pay + legal", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "open", 10, 1000),
      makeCase(2, "in_progress", 11, 2000),
      makeCase(3, "promise_to_pay", 12, 3000),
      makeCase(4, "legal", 13, 4000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(4);
  });

  it("totalActiveCases excludes resolved and closed", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "resolved", 10, 1000),
      makeCase(2, "closed", 11, 2000),
      makeCase(3, "open", 12, 3000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(1);
  });

  it("totalActiveCases excludes charge_off", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "charge_off", 10, 1000),
      makeCase(2, "open", 11, 2000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(1);
  });

  it("totalOutstandingBalance sums totalOwed for active cases", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "open", 10, 1000),
      makeCase(2, "in_progress", 11, 2000),
      makeCase(3, "legal", 12, 3000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalOutstandingBalance).toBe(6000);
  });

  it("totalOutstandingBalance excludes resolved/closed cases", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "resolved", 10, 5000),
      makeCase(2, "open", 11, 2000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalOutstandingBalance).toBe(2000);
  });

  it("casesOverdueForPtp counts cases with a broken PTP in last 30 days", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1000)];
    const ptps: KpiInputPtp[] = [
      makePtp(1, "broken", NOW - 5 * DAY_MS), // 5 days ago — within 30
    ];
    const result = computeCollectionsKpi({ cases, ptps, posLoanIds: new Set() });
    expect(result.casesOverdueForPtp).toBe(1);
  });

  it("casesOverdueForPtp is 0 when no broken PTPs", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1000)];
    const ptps: KpiInputPtp[] = [makePtp(1, "kept", NOW - 5 * DAY_MS)];
    const result = computeCollectionsKpi({ cases, ptps, posLoanIds: new Set() });
    expect(result.casesOverdueForPtp).toBe(0);
  });

  it("casesEscalatedToPos counts active cases whose loan has a POS case", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "open", 10, 1000),
      makeCase(2, "legal", 20, 2000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set([10]) });
    expect(result.casesEscalatedToPos).toBe(1);
  });

  it("casesEscalatedToPos is 0 when no POS cases exist", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1000)];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.casesEscalatedToPos).toBe(0);
  });

  it("returns all four KPI fields", () => {
    const result = computeCollectionsKpi({ cases: [], ptps: [], posLoanIds: new Set() });
    expect(result).toHaveProperty("totalActiveCases");
    expect(result).toHaveProperty("totalOutstandingBalance");
    expect(result).toHaveProperty("casesOverdueForPtp");
    expect(result).toHaveProperty("casesEscalatedToPos");
  });

  it("handles empty case list", () => {
    const result = computeCollectionsKpi({ cases: [], ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(0);
    expect(result.totalOutstandingBalance).toBe(0);
    expect(result.casesOverdueForPtp).toBe(0);
    expect(result.casesEscalatedToPos).toBe(0);
  });

  it("totalOutstandingBalance is numeric (not string)", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1234.56)];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(typeof result.totalOutstandingBalance).toBe("number");
  });

  it("casesOverdueForPtp only counts unique caseIds", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1000)];
    const ptps: KpiInputPtp[] = [
      makePtp(1, "broken", NOW - 2 * DAY_MS),
      makePtp(1, "broken", NOW - 4 * DAY_MS),
    ];
    const result = computeCollectionsKpi({ cases, ptps, posLoanIds: new Set() });
    expect(result.casesOverdueForPtp).toBe(1);
  });

  it("casesEscalatedToPos only counts unique caseIds", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "open", 10, 1000),
      makeCase(2, "open", 10, 2000), // same loanId
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set([10]) });
    expect(result.casesEscalatedToPos).toBe(2); // both cases for that loan
  });

  it("totalActiveCases is 0 when all cases resolved", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "resolved", 10, 1000),
      makeCase(2, "closed", 11, 2000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(0);
  });

  it("totalOutstandingBalance is 0 when all cases resolved", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "resolved", 10, 5000),
      makeCase(2, "closed", 11, 3000),
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalOutstandingBalance).toBe(0);
  });

  it("promise_to_pay status is counted as active", () => {
    const cases: KpiInputCase[] = [makeCase(1, "promise_to_pay", 10, 1000)];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(1);
  });

  it("legal status is counted as active", () => {
    const cases: KpiInputCase[] = [makeCase(1, "legal", 10, 1000)];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set() });
    expect(result.totalActiveCases).toBe(1);
  });

  it("multiple broken PTPs for same case counted once", () => {
    const cases: KpiInputCase[] = [makeCase(1, "open", 10, 1000)];
    const ptps: KpiInputPtp[] = [
      makePtp(1, "broken", NOW - 1 * DAY_MS),
      makePtp(1, "broken", NOW - 3 * DAY_MS),
      makePtp(1, "broken", NOW - 7 * DAY_MS),
    ];
    const result = computeCollectionsKpi({ cases, ptps, posLoanIds: new Set() });
    expect(result.casesOverdueForPtp).toBe(1);
  });

  it("casesEscalatedToPos: loan with POS but case resolved is excluded", () => {
    const cases: KpiInputCase[] = [
      makeCase(1, "resolved", 10, 1000), // resolved — not active
      makeCase(2, "open", 20, 2000),     // active, no POS
    ];
    const result = computeCollectionsKpi({ cases, ptps: [], posLoanIds: new Set([10]) });
    expect(result.casesEscalatedToPos).toBe(0);
  });
});
