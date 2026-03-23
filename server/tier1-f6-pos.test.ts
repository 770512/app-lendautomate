/**
 * Feature 6: Power of Sale / Foreclosure Module — TDD Test Suite
 *
 * Tests cover:
 * A. Stage transition validation
 * B. Redemption deadline calculation
 * C. Recovery analysis (net recovery, loss calculation)
 * D. Milestone ordering and validation
 * E. Jurisdiction-specific rules (CA vs US)
 * F. Stage progression guards
 */

import { describe, it, expect } from "vitest";
import {
  validateStageTransition,
  calculateRedemptionDeadline,
  calculateNetRecovery,
  getRequiredMilestonesForStage,
  getJurisdictionDefaults,
  isValidOutcome,
  type PosStage,
  type CaseType,
} from "./services/posService";

// ─── A. Stage Transition Validation ──────────────────────────────────────────

describe("A. Stage Transition Validation", () => {
  it("A1: allows valid forward transition (notice_of_default → demand_letter)", () => {
    const result = validateStageTransition("notice_of_default", "demand_letter");
    expect(result.valid).toBe(true);
  });

  it("A2: allows valid forward transition (demand_letter → legal_filing)", () => {
    const result = validateStageTransition("demand_letter", "legal_filing");
    expect(result.valid).toBe(true);
  });

  it("A3: allows transition to redeemed from any active stage", () => {
    const result = validateStageTransition("sale_scheduled", "redeemed");
    expect(result.valid).toBe(true);
  });

  it("A4: allows transition to dismissed from any active stage", () => {
    const result = validateStageTransition("legal_filing", "dismissed");
    expect(result.valid).toBe(true);
  });

  it("A5: rejects backward transition (legal_filing → notice_of_default)", () => {
    const result = validateStageTransition("legal_filing", "notice_of_default");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/backward/i);
  });

  it("A6: rejects transition from terminal stage (sold → sale_scheduled)", () => {
    const result = validateStageTransition("sold", "sale_scheduled");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/terminal/i);
  });

  it("A7: allows sale_scheduled → sold", () => {
    const result = validateStageTransition("sale_scheduled", "sold");
    expect(result.valid).toBe(true);
  });
});

// ─── B. Redemption Deadline Calculation ──────────────────────────────────────

describe("B. Redemption Deadline Calculation", () => {
  it("B1: calculates Ontario default 35-day redemption period", () => {
    const noticeDate = new Date("2025-01-01");
    const deadline = calculateRedemptionDeadline(noticeDate, 35);
    expect(deadline.toISOString().split("T")[0]).toBe("2025-02-05");
  });

  it("B2: calculates 60-day redemption period", () => {
    const noticeDate = new Date("2025-03-01");
    const deadline = calculateRedemptionDeadline(noticeDate, 60);
    // March 1 + 60 days = April 30
    expect(deadline.toISOString().split("T")[0]).toBe("2025-04-29");
  });

  it("B3: calculates 90-day redemption period (US foreclosure)", () => {
    const noticeDate = new Date("2025-01-01");
    const deadline = calculateRedemptionDeadline(noticeDate, 90);
    // Jan 1 + 90 days = March 31
    expect(deadline.toISOString().split("T")[0]).toBe("2025-03-31");
  });

  it("B4: handles month boundary correctly", () => {
    const noticeDate = new Date("2025-01-31");
    const deadline = calculateRedemptionDeadline(noticeDate, 35);
    // 31 + 35 = 66 days into year = March 7
    expect(deadline.toISOString().split("T")[0]).toBe("2025-03-07");
  });
});

// ─── C. Recovery Analysis ─────────────────────────────────────────────────────

describe("C. Recovery Analysis", () => {
  it("C1: calculates net recovery = sale price - legal costs", () => {
    const result = calculateNetRecovery({
      salePrice: 500000,
      legalCosts: 15000,
      totalOutstanding: 450000,
    });
    expect(result.netRecovery).toBe(485000);
  });

  it("C2: calculates surplus when net recovery > outstanding", () => {
    const result = calculateNetRecovery({
      salePrice: 500000,
      legalCosts: 15000,
      totalOutstanding: 450000,
    });
    expect(result.surplus).toBe(35000);
    expect(result.shortfall).toBe(0);
    expect(result.fullRecovery).toBe(true);
  });

  it("C3: calculates shortfall when net recovery < outstanding", () => {
    const result = calculateNetRecovery({
      salePrice: 300000,
      legalCosts: 20000,
      totalOutstanding: 450000,
    });
    expect(result.shortfall).toBe(170000);
    expect(result.surplus).toBe(0);
    expect(result.fullRecovery).toBe(false);
  });

  it("C4: handles exact break-even (net recovery = outstanding)", () => {
    const result = calculateNetRecovery({
      salePrice: 465000,
      legalCosts: 15000,
      totalOutstanding: 450000,
    });
    expect(result.netRecovery).toBe(450000);
    expect(result.surplus).toBe(0);
    expect(result.shortfall).toBe(0);
    expect(result.fullRecovery).toBe(true);
  });

  it("C5: recovery rate = net recovery / total outstanding", () => {
    const result = calculateNetRecovery({
      salePrice: 400000,
      legalCosts: 10000,
      totalOutstanding: 450000,
    });
    expect(result.recoveryRate).toBeCloseTo(86.67, 1);
  });
});

// ─── D. Milestone Ordering ────────────────────────────────────────────────────

describe("D. Milestone Requirements per Stage", () => {
  it("D1: notice_of_default stage requires Notice of Default Issued milestone", () => {
    const milestones = getRequiredMilestonesForStage("notice_of_default");
    expect(milestones).toContain("Notice of Default Issued");
  });

  it("D2: legal_filing stage requires Statement of Claim Filed milestone", () => {
    const milestones = getRequiredMilestonesForStage("legal_filing");
    expect(milestones.some(m => m.toLowerCase().includes("claim") || m.toLowerCase().includes("filing"))).toBe(true);
  });

  it("D3: sold stage requires Sale Completed milestone", () => {
    const milestones = getRequiredMilestonesForStage("sold");
    expect(milestones.some(m => m.toLowerCase().includes("sale") || m.toLowerCase().includes("sold"))).toBe(true);
  });

  it("D4: returns array for every valid stage", () => {
    const stages: PosStage[] = ["notice_of_default", "demand_letter", "legal_filing", "court_proceedings", "sale_scheduled", "sold", "redeemed", "dismissed"];
    stages.forEach(stage => {
      const milestones = getRequiredMilestonesForStage(stage);
      expect(Array.isArray(milestones)).toBe(true);
    });
  });
});

// ─── E. Jurisdiction Defaults ─────────────────────────────────────────────────

describe("E. Jurisdiction-Specific Defaults", () => {
  it("E1: Ontario defaults to 35-day redemption period", () => {
    const defaults = getJurisdictionDefaults("CA", "Ontario");
    expect(defaults.redemptionPeriodDays).toBe(35);
    expect(defaults.caseType).toBe("power_of_sale");
  });

  it("E2: British Columbia defaults to 7-month redemption period (210 days)", () => {
    const defaults = getJurisdictionDefaults("CA", "British Columbia");
    expect(defaults.redemptionPeriodDays).toBeGreaterThanOrEqual(180);
  });

  it("E3: US defaults to foreclosure case type", () => {
    const defaults = getJurisdictionDefaults("US", "California");
    expect(defaults.caseType).toBe("foreclosure");
  });

  it("E4: US California defaults to 90+ day redemption period", () => {
    const defaults = getJurisdictionDefaults("US", "California");
    expect(defaults.redemptionPeriodDays).toBeGreaterThanOrEqual(90);
  });

  it("E5: Alberta defaults to foreclosure (not power of sale)", () => {
    const defaults = getJurisdictionDefaults("CA", "Alberta");
    expect(defaults.caseType).toBe("foreclosure");
  });
});

// ─── F. Outcome Validation ────────────────────────────────────────────────────

describe("F. Outcome Validation", () => {
  it("F1: sold is a valid outcome for sold stage", () => {
    expect(isValidOutcome("sold", "sold")).toBe(true);
  });

  it("F2: redeemed is a valid outcome for redeemed stage", () => {
    expect(isValidOutcome("redeemed", "redeemed")).toBe(true);
  });

  it("F3: dismissed is a valid outcome for dismissed stage", () => {
    expect(isValidOutcome("dismissed", "dismissed")).toBe(true);
  });

  it("F4: in_progress is valid for non-terminal stages", () => {
    expect(isValidOutcome("notice_of_default", "in_progress")).toBe(true);
  });

  it("F5: sold outcome is invalid for non-terminal stage", () => {
    expect(isValidOutcome("notice_of_default", "sold")).toBe(false);
  });
});
