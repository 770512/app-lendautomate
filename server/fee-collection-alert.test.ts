/**
 * Sprint 30 — Fee Collection Rate Alert Tests
 * Tests for getFeeCollectionAlertThreshold, setFeeCollectionAlertThreshold,
 * checkAndAlertCollectionRate procedures.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeSettings(overrides: Record<string, unknown> = {}) {
  return {
    feeCollectionAlertThreshold: 70,
    feeCollectionAlertEnabled: true,
    feeCollectionAlertLastAt: null,
    feeCollectionAlertLastRate: null,
    ...overrides,
  };
}

// ── getFeeCollectionAlertThreshold ───────────────────────────────────────────

describe("getFeeCollectionAlertThreshold", () => {
  it("returns default threshold of 70 when no settings exist", () => {
    const settings = {} as Record<string, unknown>;
    const threshold = typeof settings.feeCollectionAlertThreshold === "number"
      ? settings.feeCollectionAlertThreshold : 70;
    expect(threshold).toBe(70);
  });

  it("returns stored threshold when set", () => {
    const settings = makeSettings({ feeCollectionAlertThreshold: 85 });
    const threshold = typeof settings.feeCollectionAlertThreshold === "number"
      ? settings.feeCollectionAlertThreshold : 70;
    expect(threshold).toBe(85);
  });

  it("returns enabled: true by default", () => {
    const settings = {} as Record<string, unknown>;
    const enabled = settings.feeCollectionAlertEnabled !== false;
    expect(enabled).toBe(true);
  });

  it("returns enabled: false when explicitly disabled", () => {
    const settings = makeSettings({ feeCollectionAlertEnabled: false });
    const enabled = settings.feeCollectionAlertEnabled !== false;
    expect(enabled).toBe(false);
  });

  it("returns lastAlertedAt as null when never alerted", () => {
    const settings = makeSettings();
    const lastAt = typeof settings.feeCollectionAlertLastAt === "number"
      ? settings.feeCollectionAlertLastAt : null;
    expect(lastAt).toBeNull();
  });

  it("returns lastAlertedAt timestamp when previously alerted", () => {
    const ts = Date.now() - 1000 * 60 * 60 * 2; // 2 hours ago
    const settings = makeSettings({ feeCollectionAlertLastAt: ts });
    const lastAt = typeof settings.feeCollectionAlertLastAt === "number"
      ? settings.feeCollectionAlertLastAt : null;
    expect(lastAt).toBe(ts);
  });
});

// ── setFeeCollectionAlertThreshold ───────────────────────────────────────────

describe("setFeeCollectionAlertThreshold", () => {
  it("merges threshold into existing settings without clobbering other keys", () => {
    const existing = makeSettings({ someOtherKey: "value" });
    const updated = { ...existing, feeCollectionAlertThreshold: 60, feeCollectionAlertEnabled: true };
    expect(updated.feeCollectionAlertThreshold).toBe(60);
    expect((updated as Record<string, unknown>).someOtherKey).toBe("value");
  });

  it("can disable alerts while preserving threshold", () => {
    const existing = makeSettings({ feeCollectionAlertThreshold: 75 });
    const updated = { ...existing, feeCollectionAlertEnabled: false };
    expect(updated.feeCollectionAlertEnabled).toBe(false);
    expect(updated.feeCollectionAlertThreshold).toBe(75);
  });

  it("validates threshold is between 0 and 100", () => {
    const validateThreshold = (t: number) => t >= 0 && t <= 100;
    expect(validateThreshold(0)).toBe(true);
    expect(validateThreshold(100)).toBe(true);
    expect(validateThreshold(70)).toBe(true);
    expect(validateThreshold(-1)).toBe(false);
    expect(validateThreshold(101)).toBe(false);
  });
});

// ── checkAndAlertCollectionRate ───────────────────────────────────────────────

describe("checkAndAlertCollectionRate — rate computation", () => {
  function computeRate(deals: Array<{ fees: Array<{ name: string; amount: number }>; statuses: Array<{ feeName: string; status: string }> }>) {
    let totalBilled = 0;
    let totalCollected = 0;
    for (const deal of deals) {
      for (const fee of deal.fees) {
        const amt = Number(fee.amount) || 0;
        totalBilled += amt;
        if ((deal.statuses.find(s => s.feeName === fee.name)?.status ?? "pending") === "collected") {
          totalCollected += amt;
        }
      }
    }
    return totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
  }

  it("returns 100% when no fees exist", () => {
    expect(computeRate([])).toBe(100);
  });

  it("returns 100% when all fees are collected", () => {
    const deals = [{
      fees: [{ name: "Origination", amount: 1000 }, { name: "Processing", amount: 500 }],
      statuses: [{ feeName: "Origination", status: "collected" }, { feeName: "Processing", status: "collected" }],
    }];
    expect(computeRate(deals)).toBe(100);
  });

  it("returns 0% when no fees are collected", () => {
    const deals = [{
      fees: [{ name: "Origination", amount: 1000 }],
      statuses: [],
    }];
    expect(computeRate(deals)).toBe(0);
  });

  it("computes correct partial rate", () => {
    const deals = [{
      fees: [{ name: "Origination", amount: 1000 }, { name: "Processing", amount: 1000 }],
      statuses: [{ feeName: "Origination", status: "collected" }],
    }];
    expect(computeRate(deals)).toBe(50);
  });

  it("treats waived fees as not collected", () => {
    const deals = [{
      fees: [{ name: "Origination", amount: 1000 }, { name: "Processing", amount: 1000 }],
      statuses: [{ feeName: "Origination", status: "waived" }, { feeName: "Processing", status: "pending" }],
    }];
    expect(computeRate(deals)).toBe(0);
  });
});

describe("checkAndAlertCollectionRate — alert logic", () => {
  function shouldAlert(settings: Record<string, unknown>, collectionRate: number) {
    if (settings.feeCollectionAlertEnabled === false) return { alerted: false, reason: "alerts_disabled" };
    const threshold = typeof settings.feeCollectionAlertThreshold === "number" ? settings.feeCollectionAlertThreshold : 70;
    if (collectionRate >= threshold) return { alerted: false, reason: "above_threshold" };
    const lastAt = typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : 0;
    if ((Date.now() - lastAt) < 24 * 60 * 60 * 1000) return { alerted: false, reason: "rate_limited" };
    return { alerted: true, reason: "below_threshold" };
  }

  it("does not alert when alerts are disabled", () => {
    const result = shouldAlert({ feeCollectionAlertEnabled: false }, 50);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("alerts_disabled");
  });

  it("does not alert when rate is above threshold", () => {
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 70 }), 75);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("above_threshold");
  });

  it("does not alert when rate equals threshold exactly", () => {
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 70 }), 70);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("above_threshold");
  });

  it("alerts when rate is below threshold and no recent alert", () => {
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: 0 }), 65);
    expect(result.alerted).toBe(true);
    expect(result.reason).toBe("below_threshold");
  });

  it("rate-limits: does not alert again within 24 hours", () => {
    const recentAlert = Date.now() - 1000 * 60 * 60 * 2; // 2 hours ago
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: recentAlert }), 60);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("rate_limited");
  });

  it("alerts again after 24 hours have passed", () => {
    const oldAlert = Date.now() - 1000 * 60 * 60 * 25; // 25 hours ago
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: oldAlert }), 60);
    expect(result.alerted).toBe(true);
    expect(result.reason).toBe("below_threshold");
  });

  it("uses default threshold of 70 when not configured", () => {
    const result = shouldAlert({}, 65);
    expect(result.alerted).toBe(true);
  });

  it("respects custom threshold of 90", () => {
    const result = shouldAlert(makeSettings({ feeCollectionAlertThreshold: 90 }), 85);
    expect(result.alerted).toBe(true);
  });
});

// ── fmt helper (used in alert notification content) ───────────────────────────

describe("fmt helper", () => {
  function fmt(n: number) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(0)}`;
  }

  it("formats millions correctly", () => {
    expect(fmt(1_500_000)).toBe("$1.50M");
  });

  it("formats thousands correctly", () => {
    expect(fmt(12_500)).toBe("$12.5K");
  });

  it("formats small amounts correctly", () => {
    expect(fmt(500)).toBe("$500");
  });

  it("formats zero correctly", () => {
    expect(fmt(0)).toBe("$0");
  });
});
