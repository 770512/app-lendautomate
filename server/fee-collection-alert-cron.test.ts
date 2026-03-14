/**
 * fee-collection-alert-cron.test.ts
 *
 * Unit tests for the fee collection rate alert cron logic.
 * Tests the pure computation helpers extracted from the cron module.
 */
import { describe, it, expect } from "vitest";

// ── Inline the pure helpers to avoid DB dependencies in unit tests ────────────

function fmt(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function computeCollectionRate(
  dealRows: Array<{
    otherFees: Array<{ name: string; amount: number }>;
    dealFeeStatuses: Array<{ feeName: string; status: string }>;
  }>
): { totalBilled: number; totalCollected: number; rate: number } {
  let totalBilled = 0;
  let totalCollected = 0;
  for (const row of dealRows) {
    for (const fee of row.otherFees ?? []) {
      const amt = Number(fee.amount) || 0;
      totalBilled += amt;
      if (
        (row.dealFeeStatuses.find((s) => s.feeName === fee.name)?.status ?? "pending") ===
        "collected"
      ) {
        totalCollected += amt;
      }
    }
  }
  const rate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 100;
  return { totalBilled, totalCollected, rate };
}

function shouldAlert(
  settings: Record<string, unknown>,
  collectionRate: number,
  now = Date.now()
): { alerted: boolean; reason: string } {
  if (settings.feeCollectionAlertEnabled === false)
    return { alerted: false, reason: "alerts_disabled" };
  const threshold =
    typeof settings.feeCollectionAlertThreshold === "number"
      ? settings.feeCollectionAlertThreshold
      : 70;
  if (collectionRate >= threshold) return { alerted: false, reason: "above_threshold" };
  const lastAt =
    typeof settings.feeCollectionAlertLastAt === "number" ? settings.feeCollectionAlertLastAt : 0;
  if (now - lastAt < 24 * 60 * 60 * 1000) return { alerted: false, reason: "rate_limited" };
  return { alerted: true, reason: "below_threshold" };
}

// ── fmt helper ────────────────────────────────────────────────────────────────

describe("fmt", () => {
  it("formats zero as $0", () => expect(fmt(0)).toBe("$0"));
  it("formats small amounts without suffix", () => expect(fmt(500)).toBe("$500"));
  it("formats thousands with K suffix", () => expect(fmt(12_500)).toBe("$12.5K"));
  it("formats millions with M suffix", () => expect(fmt(2_500_000)).toBe("$2.50M"));
  it("formats exactly 1000 as $1.0K", () => expect(fmt(1_000)).toBe("$1.0K"));
  it("formats exactly 1M as $1.00M", () => expect(fmt(1_000_000)).toBe("$1.00M"));
});

// ── computeCollectionRate ─────────────────────────────────────────────────────

describe("computeCollectionRate", () => {
  it("returns 100% when no deals exist", () => {
    const { rate } = computeCollectionRate([]);
    expect(rate).toBe(100);
  });

  it("returns 100% when all fees are collected", () => {
    const { rate } = computeCollectionRate([
      {
        otherFees: [{ name: "Origination", amount: 1000 }],
        dealFeeStatuses: [{ feeName: "Origination", status: "collected" }],
      },
    ]);
    expect(rate).toBe(100);
  });

  it("returns 0% when no fees are collected", () => {
    const { rate } = computeCollectionRate([
      {
        otherFees: [{ name: "Origination", amount: 1000 }],
        dealFeeStatuses: [],
      },
    ]);
    expect(rate).toBe(0);
  });

  it("computes correct partial rate across multiple deals", () => {
    const { rate, totalBilled, totalCollected } = computeCollectionRate([
      {
        otherFees: [{ name: "Origination", amount: 2000 }],
        dealFeeStatuses: [{ feeName: "Origination", status: "collected" }],
      },
      {
        otherFees: [{ name: "Processing", amount: 2000 }],
        dealFeeStatuses: [],
      },
    ]);
    expect(totalBilled).toBe(4000);
    expect(totalCollected).toBe(2000);
    expect(rate).toBe(50);
  });

  it("ignores waived fees (not counted as collected)", () => {
    const { rate } = computeCollectionRate([
      {
        otherFees: [{ name: "Origination", amount: 1000 }],
        dealFeeStatuses: [{ feeName: "Origination", status: "waived" }],
      },
    ]);
    expect(rate).toBe(0);
  });

  it("handles deals with no fee statuses (all pending)", () => {
    const { rate } = computeCollectionRate([
      {
        otherFees: [
          { name: "Origination", amount: 500 },
          { name: "Processing", amount: 500 },
        ],
        dealFeeStatuses: [],
      },
    ]);
    expect(rate).toBe(0);
  });

  it("sums fees across multiple deals correctly", () => {
    const { totalBilled } = computeCollectionRate([
      { otherFees: [{ name: "A", amount: 1000 }], dealFeeStatuses: [] },
      { otherFees: [{ name: "B", amount: 2000 }], dealFeeStatuses: [] },
      { otherFees: [{ name: "C", amount: 3000 }], dealFeeStatuses: [] },
    ]);
    expect(totalBilled).toBe(6000);
  });
});

// ── shouldAlert ───────────────────────────────────────────────────────────────

describe("shouldAlert", () => {
  it("returns alerts_disabled when feeCollectionAlertEnabled is false", () => {
    const result = shouldAlert({ feeCollectionAlertEnabled: false }, 50);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("alerts_disabled");
  });

  it("returns above_threshold when rate >= threshold", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 70 }, 70);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("above_threshold");
  });

  it("returns above_threshold when rate is well above threshold", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 70 }, 95);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("above_threshold");
  });

  it("returns below_threshold and alerted=true when rate is below threshold and never alerted", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: 0 }, 60);
    expect(result.alerted).toBe(true);
    expect(result.reason).toBe("below_threshold");
  });

  it("uses default threshold of 70 when not configured", () => {
    const result = shouldAlert({}, 65);
    expect(result.alerted).toBe(true);
  });

  it("rate-limits: returns rate_limited if alerted within last 24h", () => {
    const now = Date.now();
    const twoHoursAgo = now - 2 * 60 * 60 * 1000;
    const result = shouldAlert(
      { feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: twoHoursAgo },
      60,
      now
    );
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("rate_limited");
  });

  it("allows alert after 24h have passed", () => {
    const now = Date.now();
    const twentyFiveHoursAgo = now - 25 * 60 * 60 * 1000;
    const result = shouldAlert(
      { feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: twentyFiveHoursAgo },
      60,
      now
    );
    expect(result.alerted).toBe(true);
    expect(result.reason).toBe("below_threshold");
  });

  it("respects custom threshold of 90%", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 90 }, 85);
    expect(result.alerted).toBe(true);
  });

  it("respects custom threshold of 50%", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 50 }, 55);
    expect(result.alerted).toBe(false);
    expect(result.reason).toBe("above_threshold");
  });

  it("handles null lastAlertedAt gracefully (treats as never alerted)", () => {
    const result = shouldAlert({ feeCollectionAlertThreshold: 70, feeCollectionAlertLastAt: null }, 60);
    expect(result.alerted).toBe(true);
  });
});

// ── Notification content format ───────────────────────────────────────────────

describe("notification content format", () => {
  function buildAlertContent(rate: number, threshold: number, totalBilled: number, totalCollected: number) {
    const outstanding = totalBilled - totalCollected;
    return [
      `Portfolio fee collection rate has dropped to **${rate}%**, below the configured threshold of **${threshold}%**.`,
      "",
      `- Total billed: ${fmt(totalBilled)}`,
      `- Total collected: ${fmt(totalCollected)}`,
      `- Outstanding: ${fmt(outstanding)}`,
      "",
      `Review the [Fee Analytics](/fee-analytics) page for deal-level details.`,
    ].join("\n");
  }

  it("includes the collection rate in the content", () => {
    const content = buildAlertContent(65, 70, 100_000, 65_000);
    expect(content).toContain("65%");
    expect(content).toContain("70%");
  });

  it("includes formatted billed and collected amounts", () => {
    const content = buildAlertContent(65, 70, 100_000, 65_000);
    expect(content).toContain("$100.0K");
    expect(content).toContain("$65.0K");
    expect(content).toContain("$35.0K");
  });

  it("includes a link to fee analytics page", () => {
    const content = buildAlertContent(65, 70, 100_000, 65_000);
    expect(content).toContain("/fee-analytics");
  });
});
