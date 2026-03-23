/**
 * Feature B: Collections → POS Escalation Rule
 * TDD tests for the collectionsEscalationService — pure business logic only.
 *
 * Coverage:
 *  A — Escalation eligibility check
 *  B — Escalation rule evaluation
 *  C — Strategy escalation config
 *  D — POS case creation payload builder
 *  E — Escalation history deduplication
 */
import { describe, it, expect } from "vitest";
import {
  shouldEscalateToPOS,
  buildPosEscalationPayload,
  evaluateEscalationRule,
  isEscalationDue,
  EscalationRule,
} from "./services/collectionsEscalationService";

// ─── A: Escalation eligibility ────────────────────────────────────────────────
describe("Feature B: Collections Escalation — Eligibility", () => {
  it("A1: case with DPD >= threshold and no existing POS case should escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 95,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "open",
    });
    expect(result).toBe(true);
  });

  it("A2: case with DPD exactly at threshold should escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 90,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "open",
    });
    expect(result).toBe(true);
  });

  it("A3: case with DPD below threshold should NOT escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 89,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "open",
    });
    expect(result).toBe(false);
  });

  it("A4: case with existing POS case should NOT escalate again", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 120,
      posEscalationDpd: 90,
      existingPosCase: true,
      caseStatus: "open",
    });
    expect(result).toBe(false);
  });

  it("A5: resolved collection case should NOT escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 100,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "resolved",
    });
    expect(result).toBe(false);
  });

  it("A6: closed collection case should NOT escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 100,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "closed",
    });
    expect(result).toBe(false);
  });

  it("A7: charge_off case should NOT escalate", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 100,
      posEscalationDpd: 90,
      existingPosCase: false,
      caseStatus: "charge_off",
    });
    expect(result).toBe(false);
  });

  it("A8: null posEscalationDpd means no escalation rule configured", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 200,
      posEscalationDpd: null,
      existingPosCase: false,
      caseStatus: "open",
    });
    expect(result).toBe(false);
  });

  it("A9: zero posEscalationDpd means escalate immediately (any DPD)", () => {
    const result = shouldEscalateToPOS({
      currentDpd: 1,
      posEscalationDpd: 0,
      existingPosCase: false,
      caseStatus: "open",
    });
    expect(result).toBe(true);
  });
});

// ─── B: Rule evaluation ───────────────────────────────────────────────────────
describe("Feature B: Collections Escalation — Rule evaluation", () => {
  const baseRule: EscalationRule = {
    posEscalationDpd: 90,
    posEscalationEnabled: true,
    requireNoActivePtp: false,
    requireLegalStage: false,
  };

  it("B1: enabled rule with DPD >= threshold triggers escalation", () => {
    const result = evaluateEscalationRule(baseRule, {
      currentDpd: 91,
      hasActivePtp: false,
      currentStage: "formal_notice",
      existingPosCase: false,
    });
    expect(result.shouldEscalate).toBe(true);
  });

  it("B2: disabled rule never triggers escalation", () => {
    const result = evaluateEscalationRule(
      { ...baseRule, posEscalationEnabled: false },
      { currentDpd: 200, hasActivePtp: false, currentStage: "legal_referral", existingPosCase: false },
    );
    expect(result.shouldEscalate).toBe(false);
    expect(result.reason).toMatch(/disabled/i);
  });

  it("B3: requireNoActivePtp=true blocks escalation when PTP is active", () => {
    const result = evaluateEscalationRule(
      { ...baseRule, requireNoActivePtp: true },
      { currentDpd: 100, hasActivePtp: true, currentStage: "formal_notice", existingPosCase: false },
    );
    expect(result.shouldEscalate).toBe(false);
    expect(result.reason).toMatch(/promise.to.pay/i);
  });

  it("B4: requireNoActivePtp=true allows escalation when no PTP", () => {
    const result = evaluateEscalationRule(
      { ...baseRule, requireNoActivePtp: true },
      { currentDpd: 100, hasActivePtp: false, currentStage: "formal_notice", existingPosCase: false },
    );
    expect(result.shouldEscalate).toBe(true);
  });

  it("B5: requireLegalStage=true blocks escalation when not at legal stage", () => {
    const result = evaluateEscalationRule(
      { ...baseRule, requireLegalStage: true },
      { currentDpd: 100, hasActivePtp: false, currentStage: "soft_reminder", existingPosCase: false },
    );
    expect(result.shouldEscalate).toBe(false);
    expect(result.reason).toMatch(/legal/i);
  });

  it("B6: requireLegalStage=true allows escalation at legal_referral stage", () => {
    const result = evaluateEscalationRule(
      { ...baseRule, requireLegalStage: true },
      { currentDpd: 100, hasActivePtp: false, currentStage: "legal_referral", existingPosCase: false },
    );
    expect(result.shouldEscalate).toBe(true);
  });

  it("B7: existing POS case always blocks escalation regardless of rule", () => {
    const result = evaluateEscalationRule(baseRule, {
      currentDpd: 200,
      hasActivePtp: false,
      currentStage: "legal_referral",
      existingPosCase: true,
    });
    expect(result.shouldEscalate).toBe(false);
    expect(result.reason).toMatch(/already/i);
  });

  it("B8: result includes reason string when escalation is triggered", () => {
    const result = evaluateEscalationRule(baseRule, {
      currentDpd: 95,
      hasActivePtp: false,
      currentStage: "formal_notice",
      existingPosCase: false,
    });
    expect(result.shouldEscalate).toBe(true);
    expect(result.reason).toBeTruthy();
  });
});

// ─── C: Strategy escalation config ───────────────────────────────────────────
describe("Feature B: Collections Escalation — Strategy config", () => {
  it("C1: strategy with posEscalationDpd=90 returns correct rule", () => {
    const strategy = {
      posEscalationDpd: 90,
      posEscalationEnabled: true,
      requireNoActivePtp: false,
      requireLegalStage: false,
    };
    const rule = evaluateEscalationRule(strategy as EscalationRule, {
      currentDpd: 90,
      hasActivePtp: false,
      currentStage: "formal_notice",
      existingPosCase: false,
    });
    expect(rule.shouldEscalate).toBe(true);
  });

  it("C2: strategy with posEscalationEnabled=false never escalates", () => {
    const strategy = {
      posEscalationDpd: 30,
      posEscalationEnabled: false,
      requireNoActivePtp: false,
      requireLegalStage: false,
    };
    const rule = evaluateEscalationRule(strategy as EscalationRule, {
      currentDpd: 200,
      hasActivePtp: false,
      currentStage: "legal_referral",
      existingPosCase: false,
    });
    expect(rule.shouldEscalate).toBe(false);
  });
});

// ─── D: POS case payload builder ──────────────────────────────────────────────
describe("Feature B: Collections Escalation — POS payload builder", () => {
  const baseCase = {
    id: 10,
    loanId: 101,
    tenantId: 5,
    currentDpd: 95,
    totalOwed: "450000.00",
    notes: "Borrower unresponsive",
  };

  it("D1: payload includes loanId", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.loanId).toBe(101);
  });

  it("D2: payload includes totalOutstanding from totalOwed", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.totalOutstanding).toBe(450000);
  });

  it("D3: payload defaults to power_of_sale caseType", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.caseType).toBe("power_of_sale");
  });

  it("D4: payload includes notes with DPD context", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.notes).toContain("95");
  });

  it("D5: payload includes jurisdiction default CA", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.jurisdiction).toBe("CA");
  });

  it("D6: payload includes noticeOfDefaultDate as today", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    const today = new Date().toISOString().split("T")[0];
    expect(payload.noticeOfDefaultDate).toBe(today);
  });

  it("D7: payload includes redemptionPeriodDays default 35", () => {
    const payload = buildPosEscalationPayload(baseCase as any);
    expect(payload.redemptionPeriodDays).toBe(35);
  });
});

// ─── E: Escalation deduplication ─────────────────────────────────────────────
describe("Feature B: Collections Escalation — Deduplication", () => {
  it("E1: isEscalationDue returns true when no prior escalation", () => {
    expect(isEscalationDue(null)).toBe(true);
  });

  it("E2: isEscalationDue returns false when escalated within 24h", () => {
    const recentDate = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12h ago
    expect(isEscalationDue(recentDate)).toBe(false);
  });

  it("E3: isEscalationDue returns true when last escalation was >24h ago", () => {
    const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25h ago
    expect(isEscalationDue(oldDate)).toBe(true);
  });

  it("E4: isEscalationDue returns false for escalation exactly 24h ago", () => {
    const exactDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(isEscalationDue(exactDate)).toBe(false);
  });
});
