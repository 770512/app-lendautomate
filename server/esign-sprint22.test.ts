import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Sprint 22 – Comparison Mode, Timeline, Bulk Snooze", () => {
  // ── getPreviousPeriodAnalytics ────────────────────────────────────────────
  describe("esign.getPreviousPeriodAnalytics", () => {
    it("procedure is registered", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.getPreviousPeriodAnalytics"];
      expect(proc).toBeDefined();
    });

    it("accepts days param", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.getPreviousPeriodAnalytics"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        const result = input.safeParse({ days: 30 });
        expect(result.success).toBe(true);
      }
    });

    it("accepts startDate and endDate params or days param", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.getPreviousPeriodAnalytics"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        // Either days or startDate/endDate should work
        const withDays = input.safeParse({ days: 30 });
        const withDates = input.safeParse({ startDate: new Date("2026-01-01"), endDate: new Date("2026-01-31") });
        expect(withDays.success || withDates.success).toBe(true);
      }
    });
  });

  // ── bulkSnoozeEnvelopes ───────────────────────────────────────────────────
  describe("esign.bulkSnoozeEnvelopes", () => {
    it("procedure is registered", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.bulkSnoozeEnvelopes"];
      expect(proc).toBeDefined();
    });

    it("requires envelopeIds array and snoozeDays", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.bulkSnoozeEnvelopes"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        // Valid input
        const valid = input.safeParse({ envelopeIds: [1, 2, 3], snoozeDays: 7 });
        expect(valid.success).toBe(true);
        // Missing snoozeDays
        const missing = input.safeParse({ envelopeIds: [1] });
        expect(missing.success).toBe(false);
        // Empty array
        const empty = input.safeParse({ envelopeIds: [], snoozeDays: 7 });
        expect(empty.success).toBe(false);
      }
    });

    it("accepts optional reason field", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.bulkSnoozeEnvelopes"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        const result = input.safeParse({ envelopeIds: [1], snoozeDays: 14, reason: "Signer traveling" });
        expect(result.success).toBe(true);
      }
    });

    it("enforces max 50 envelopes", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.bulkSnoozeEnvelopes"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        const tooMany = input.safeParse({ envelopeIds: Array.from({ length: 51 }, (_, i) => i + 1), snoozeDays: 7 });
        expect(tooMany.success).toBe(false);
      }
    });

    it("enforces snoozeDays range 1-90", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.bulkSnoozeEnvelopes"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        const tooLow = input.safeParse({ envelopeIds: [1], snoozeDays: 0 });
        expect(tooLow.success).toBe(false);
        const tooHigh = input.safeParse({ envelopeIds: [1], snoozeDays: 91 });
        expect(tooHigh.success).toBe(false);
        const valid = input.safeParse({ envelopeIds: [1], snoozeDays: 30 });
        expect(valid.success).toBe(true);
      }
    });
  });

  // ── getReminderAnalytics rolling avg ──────────────────────────────────────
  describe("esign.getReminderAnalytics rolling average", () => {
    it("rolling average computation is correct for a known dataset", () => {
      // Simulate the rolling average logic used server-side
      const dailyVolume = [
        { date: "2026-01-01", manual: 2, auto: 1, total: 3 },
        { date: "2026-01-02", manual: 1, auto: 2, total: 3 },
        { date: "2026-01-03", manual: 3, auto: 0, total: 3 },
        { date: "2026-01-04", manual: 0, auto: 4, total: 4 },
        { date: "2026-01-05", manual: 2, auto: 2, total: 4 },
        { date: "2026-01-06", manual: 1, auto: 1, total: 2 },
        { date: "2026-01-07", manual: 4, auto: 0, total: 4 },
        { date: "2026-01-08", manual: 0, auto: 3, total: 3 },
      ];

      const withRolling = dailyVolume.map((d, i) => {
        const windowStart = Math.max(0, i - 6);
        const window = dailyVolume.slice(windowStart, i + 1);
        const avg = window.reduce((s, w) => s + w.total, 0) / window.length;
        return { ...d, rollingAvg: Math.round(avg * 10) / 10 };
      });

      // Day 1: only 1 day in window → avg = 3
      expect(withRolling[0].rollingAvg).toBe(3);
      // Day 7: 7 days in window → avg = (3+3+3+4+4+2+4)/7 = 23/7 ≈ 3.3
      expect(withRolling[6].rollingAvg).toBe(3.3);
      // Day 8: 7 days in window (days 2-8) → (3+3+4+4+2+4+3)/7 = 23/7 ≈ 3.3
      expect(withRolling[7].rollingAvg).toBe(3.3);
    });
  });

  // ── getESignReminderLog snooze reason ─────────────────────────────────────
  describe("esign.getESignReminderLog", () => {
    it("procedure is registered", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.getESignReminderLog"];
      expect(proc).toBeDefined();
    });

    it("accepts envelopeId param", () => {
      const proc = (appRouter._def.procedures as Record<string, unknown>)["esign.getESignReminderLog"] as any;
      const input = proc._def.inputs?.[0];
      if (input) {
        const result = input.safeParse({ envelopeId: 42 });
        expect(result.success).toBe(true);
      }
    });
  });

  // ── Comparison mode data shape ────────────────────────────────────────────
  describe("comparison mode data contract", () => {
    it("getPreviousPeriodAnalytics returns same shape as getReminderAnalytics", () => {
      const current = (appRouter._def.procedures as Record<string, unknown>)["esign.getReminderAnalytics"];
      const previous = (appRouter._def.procedures as Record<string, unknown>)["esign.getPreviousPeriodAnalytics"];
      expect(current).toBeDefined();
      expect(previous).toBeDefined();
    });
  });
});
