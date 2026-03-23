/**
 * Feature 3: Collections Automation — TDD Test Suite
 *
 * Tests cover:
 *  A. Collections service pure logic (DPD calculation, stage escalation, PTP validation)
 *  B. Daily cron engine (open cases, update DPD, escalate stages, trigger actions)
 *  C. Promise-to-Pay lifecycle (create, keep, break, partial)
 *  D. Agent work queue (priority scoring, assignment, filtering)
 *  E. Collection activity logging
 *
 * TDD protocol: Write tests first (RED), then implement to GREEN.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  calculateDpd,
  determineCollectionStage,
  scoreCollectionPriority,
  validatePromiseToPay,
  shouldEscalateStage,
  calculateCollectionMetrics,
  formatCollectionActivity,
  isPromiseBroken,
  getNextEscalationDate,
  type CollectionStage,
  type DpdMilestone,
} from "./services/collectionsService";

// ─── A. Pure Logic Tests ──────────────────────────────────────────────────────

describe("Feature 3: Collections Service — Pure Logic", () => {
  // A1: DPD calculation
  describe("calculateDpd", () => {
    it("A1: returns 0 when payment is due today", () => {
      const today = new Date();
      expect(calculateDpd(today, today)).toBe(0);
    });

    it("A2: returns positive DPD for overdue payments", () => {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() - 10);
      const today = new Date();
      expect(calculateDpd(dueDate, today)).toBe(10);
    });

    it("A3: returns 0 for future due dates (not yet due)", () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);
      expect(calculateDpd(futureDate, new Date())).toBe(0);
    });

    it("A4: handles exact 30-day DPD", () => {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() - 30);
      expect(calculateDpd(dueDate, new Date())).toBe(30);
    });
  });

  // A2: Stage determination based on DPD
  describe("determineCollectionStage", () => {
    const defaultThresholds = {
      softReminderDpd: 1,
      formalNoticeDpd: 15,
      legalReferralDpd: 60,
      chargeOffDpd: 120,
    };

    it("A5: DPD 0 returns null (not in collections)", () => {
      expect(determineCollectionStage(0, defaultThresholds)).toBeNull();
    });

    it("A6: DPD 1-14 returns soft_reminder", () => {
      expect(determineCollectionStage(1, defaultThresholds)).toBe("soft_reminder");
      expect(determineCollectionStage(14, defaultThresholds)).toBe("soft_reminder");
    });

    it("A7: DPD 15-59 returns formal_notice", () => {
      expect(determineCollectionStage(15, defaultThresholds)).toBe("formal_notice");
      expect(determineCollectionStage(59, defaultThresholds)).toBe("formal_notice");
    });

    it("A8: DPD 60-119 returns legal_referral", () => {
      expect(determineCollectionStage(60, defaultThresholds)).toBe("legal_referral");
      expect(determineCollectionStage(119, defaultThresholds)).toBe("legal_referral");
    });

    it("A9: DPD >= 120 returns charge_off", () => {
      expect(determineCollectionStage(120, defaultThresholds)).toBe("charge_off");
      expect(determineCollectionStage(200, defaultThresholds)).toBe("charge_off");
    });

    it("A10: uses custom thresholds correctly", () => {
      const custom = { softReminderDpd: 5, formalNoticeDpd: 30, legalReferralDpd: 90, chargeOffDpd: 180 };
      expect(determineCollectionStage(4, custom)).toBeNull();
      expect(determineCollectionStage(5, custom)).toBe("soft_reminder");
      expect(determineCollectionStage(30, custom)).toBe("formal_notice");
    });
  });

  // A3: Stage escalation check
  describe("shouldEscalateStage", () => {
    it("A11: escalates from soft_reminder to formal_notice at DPD 15", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      expect(shouldEscalateStage("soft_reminder", 15, thresholds)).toBe(true);
    });

    it("A12: does not escalate when DPD is below threshold", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      expect(shouldEscalateStage("soft_reminder", 14, thresholds)).toBe(false);
    });

    it("A13: escalates from formal_notice to legal_referral at DPD 60", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      expect(shouldEscalateStage("formal_notice", 60, thresholds)).toBe(true);
    });

    it("A14: charge_off stage never escalates further", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      expect(shouldEscalateStage("charge_off", 200, thresholds)).toBe(false);
    });
  });

  // A4: Priority scoring
  describe("scoreCollectionPriority", () => {
    it("A15: higher DPD produces higher priority score", () => {
      const low = scoreCollectionPriority({ dpd: 5, totalOwed: 1000, hasActivePtp: false });
      const high = scoreCollectionPriority({ dpd: 60, totalOwed: 1000, hasActivePtp: false });
      expect(high).toBeGreaterThan(low);
    });

    it("A16: higher balance produces higher priority score", () => {
      const low = scoreCollectionPriority({ dpd: 10, totalOwed: 1000, hasActivePtp: false });
      const high = scoreCollectionPriority({ dpd: 10, totalOwed: 100000, hasActivePtp: false });
      expect(high).toBeGreaterThan(low);
    });

    it("A17: active PTP reduces priority score (being managed)", () => {
      const withPtp = scoreCollectionPriority({ dpd: 30, totalOwed: 50000, hasActivePtp: true });
      const noPtp = scoreCollectionPriority({ dpd: 30, totalOwed: 50000, hasActivePtp: false });
      expect(withPtp).toBeLessThan(noPtp);
    });

    it("A18: score is always non-negative", () => {
      const score = scoreCollectionPriority({ dpd: 0, totalOwed: 0, hasActivePtp: true });
      expect(score).toBeGreaterThanOrEqual(0);
    });
  });

  // A5: Promise-to-Pay validation
  describe("validatePromiseToPay", () => {
    it("A19: rejects PTP with past date", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const result = validatePromiseToPay({ promisedDate: yesterday, promisedAmount: 500, totalOwed: 1000 });
      expect(result.valid).toBe(false);
      expect(result.reason).toMatch(/past/i);
    });

    it("A20: rejects PTP with zero amount", () => {
      const future = new Date();
      future.setDate(future.getDate() + 7);
      const result = validatePromiseToPay({ promisedDate: future, promisedAmount: 0, totalOwed: 1000 });
      expect(result.valid).toBe(false);
      expect(result.reason).toMatch(/amount/i);
    });

    it("A21: rejects PTP amount exceeding total owed", () => {
      const future = new Date();
      future.setDate(future.getDate() + 7);
      const result = validatePromiseToPay({ promisedDate: future, promisedAmount: 2000, totalOwed: 1000 });
      expect(result.valid).toBe(false);
      expect(result.reason).toMatch(/exceed/i);
    });

    it("A22: accepts valid PTP", () => {
      const future = new Date();
      future.setDate(future.getDate() + 7);
      const result = validatePromiseToPay({ promisedDate: future, promisedAmount: 500, totalOwed: 1000 });
      expect(result.valid).toBe(true);
    });

    it("A23: accepts PTP for full amount", () => {
      const future = new Date();
      future.setDate(future.getDate() + 14);
      const result = validatePromiseToPay({ promisedDate: future, promisedAmount: 1000, totalOwed: 1000 });
      expect(result.valid).toBe(true);
    });
  });

  // A6: Promise broken detection
  describe("isPromiseBroken", () => {
    it("A24: pending PTP past due date is broken", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      expect(isPromiseBroken({ status: "pending", promisedDate: yesterday })).toBe(true);
    });

    it("A25: pending PTP with future date is not broken", () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      expect(isPromiseBroken({ status: "pending", promisedDate: tomorrow })).toBe(false);
    });

    it("A26: kept PTP is never broken", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      expect(isPromiseBroken({ status: "kept", promisedDate: yesterday })).toBe(false);
    });

    it("A27: already broken PTP status returns true", () => {
      const future = new Date();
      future.setDate(future.getDate() + 7);
      expect(isPromiseBroken({ status: "broken", promisedDate: future })).toBe(true);
    });
  });

  // A7: Collection metrics calculation
  describe("calculateCollectionMetrics", () => {
    it("A28: calculates recovery rate correctly", () => {
      const metrics = calculateCollectionMetrics({ totalOwed: 10000, totalCollected: 2500 });
      expect(metrics.recoveryRate).toBeCloseTo(25, 1);
    });

    it("A29: recovery rate is 0 when nothing collected", () => {
      const metrics = calculateCollectionMetrics({ totalOwed: 5000, totalCollected: 0 });
      expect(metrics.recoveryRate).toBe(0);
    });

    it("A30: recovery rate is 100 when fully collected", () => {
      const metrics = calculateCollectionMetrics({ totalOwed: 5000, totalCollected: 5000 });
      expect(metrics.recoveryRate).toBe(100);
    });

    it("A31: outstanding balance is totalOwed minus totalCollected", () => {
      const metrics = calculateCollectionMetrics({ totalOwed: 10000, totalCollected: 3000 });
      expect(metrics.outstandingBalance).toBe(7000);
    });
  });

  // A8: Activity formatting
  describe("formatCollectionActivity", () => {
    it("A32: formats note activity correctly", () => {
      const result = formatCollectionActivity("note", "Called borrower, no answer");
      expect(result.activityType).toBe("note");
      expect(result.description).toBe("Called borrower, no answer");
    });

    it("A33: formats stage_change activity with old and new stage", () => {
      const result = formatCollectionActivity("stage_change", "", {
        fromStage: "soft_reminder",
        toStage: "formal_notice",
      });
      expect(result.description).toMatch(/soft_reminder.*formal_notice|formal_notice.*soft_reminder/i);
    });

    it("A34: formats promise_created activity with amount and date", () => {
      const promisedDate = new Date("2026-04-01");
      const result = formatCollectionActivity("promise_created", "", {
        amount: 500,
        date: promisedDate,
      });
      expect(result.description).toMatch(/500|Apr/i);
    });
  });

  // A9: Next escalation date
  describe("getNextEscalationDate", () => {
    it("A35: returns date when formal_notice threshold will be hit from soft_reminder", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() - 5); // 5 DPD currently
      const escalationDate = getNextEscalationDate("soft_reminder", dueDate, thresholds);
      expect(escalationDate).not.toBeNull();
      // Should be 10 days from now (15 - 5 = 10 more days)
      const daysUntilEscalation = Math.round((escalationDate!.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      expect(daysUntilEscalation).toBeGreaterThanOrEqual(9);
      expect(daysUntilEscalation).toBeLessThanOrEqual(11);
    });

    it("A36: returns null for charge_off stage (no further escalation)", () => {
      const thresholds = { softReminderDpd: 1, formalNoticeDpd: 15, legalReferralDpd: 60, chargeOffDpd: 120 };
      const dueDate = new Date();
      expect(getNextEscalationDate("charge_off", dueDate, thresholds)).toBeNull();
    });
  });
});

// ─── B. Cron Engine Logic Tests ─────────────────────────────────────────────────────────────

import { shouldOpenCase, shouldCloseCase } from "./services/collectionsService";

describe("Feature 3: Collections Cron Engine Logic", () => {
  it("B1: identifies loans that need collection cases opened (DPD >= triggerDpd)", () => {
    expect(shouldOpenCase({ dpd: 0, hasCaseOpen: false })).toBe(false);
    expect(shouldOpenCase({ dpd: 1, hasCaseOpen: false })).toBe(true);
    expect(shouldOpenCase({ dpd: 5, hasCaseOpen: true })).toBe(false); // already open
  });

  it("B2: identifies loans that should have cases closed (DPD = 0, status resolved)", () => {
    expect(shouldCloseCase({ dpd: 0, caseStatus: "in_progress" })).toBe(true);
    expect(shouldCloseCase({ dpd: 5, caseStatus: "in_progress" })).toBe(false);
    expect(shouldCloseCase({ dpd: 0, caseStatus: "legal" })).toBe(false); // legal cases don't auto-close
  });
});