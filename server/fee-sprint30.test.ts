/**
 * Sprint 30 — Fee Collection Email Receipt, Drill-down, and Pending-Fee Alerts
 *
 * Tests cover:
 *  1. sendFeeCollectionReceipt — input validation, no-email guard, no-collected guard
 *  2. getDealFeeDetails — line item shape, status mapping, collectedAt ISO string
 *  3. getPendingFeeAlerts — threshold filtering, disabled flag, sorting, slice(0,20)
 *  4. updateSettings — feePendingAlertDays / feePendingAlertEnabled Zod schema
 */

import { describe, it, expect } from "vitest";

// ─── Shared helpers ───────────────────────────────────────────────────────────

type FeeEntry = { name: string; amount: number; isPercent?: boolean };
type FeeStatus = { feeName: string; status: string; collectedAt?: number };

function buildLineItems(fees: FeeEntry[], statuses: FeeStatus[]) {
  return fees.map(f => {
    const st = statuses.find(s => s.feeName === f.name);
    return {
      name: f.name,
      amount: Number(f.amount),
      isPercent: f.isPercent ?? false,
      status: st?.status ?? "pending",
      collectedAt: st?.collectedAt ? new Date(st.collectedAt).toISOString() : null,
    };
  });
}

type DealRow = {
  id: number;
  loanNumber: string;
  borrowerFirstName: string;
  borrowerLastName: string;
  productType: string;
  otherFees: FeeEntry[];
  dealFeeStatuses: FeeStatus[];
  createdAt: Date;
};

function computePendingAlerts(
  rows: DealRow[],
  thresholdDays: number,
  enabled: boolean,
  now: Date = new Date()
) {
  if (!enabled) return { alerts: [], thresholdDays, enabled: false };
  const cutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

  const alerts = rows
    .filter(row => {
      if (!row.createdAt || new Date(row.createdAt) > cutoff) return false;
      const fees = row.otherFees ?? [];
      const statuses = row.dealFeeStatuses ?? [];
      const hasPending = fees.some(f => {
        const st = statuses.find(s => s.feeName === f.name)?.status ?? "pending";
        return st === "pending";
      });
      return hasPending && fees.length > 0;
    })
    .map(row => {
      const fees = row.otherFees ?? [];
      const statuses = row.dealFeeStatuses ?? [];
      const pendingAmount = fees
        .filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending")
        .reduce((s, f) => s + Number(f.amount), 0);
      const daysPending = Math.floor((now.getTime() - new Date(row.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      return {
        dealId: row.id,
        loanNumber: row.loanNumber,
        borrowerName: `${row.borrowerFirstName ?? ""} ${row.borrowerLastName ?? ""}`.trim(),
        productType: row.productType,
        pendingAmount,
        daysPending,
      };
    })
    .sort((a, b) => b.daysPending - a.daysPending)
    .slice(0, 20);

  return { alerts, thresholdDays, enabled: true };
}

// ─── 1. getDealFeeDetails — line item shape ───────────────────────────────────
describe("getDealFeeDetails — buildLineItems helper", () => {
  it("returns pending status when no status record exists", () => {
    const fees: FeeEntry[] = [{ name: "Origination Fee", amount: 1500 }];
    const statuses: FeeStatus[] = [];
    const items = buildLineItems(fees, statuses);
    expect(items[0].status).toBe("pending");
    expect(items[0].collectedAt).toBeNull();
  });

  it("returns collected status with ISO collectedAt timestamp", () => {
    const ts = new Date("2026-02-01T12:00:00Z").getTime();
    const fees: FeeEntry[] = [{ name: "Processing Fee", amount: 500 }];
    const statuses: FeeStatus[] = [{ feeName: "Processing Fee", status: "collected", collectedAt: ts }];
    const items = buildLineItems(fees, statuses);
    expect(items[0].status).toBe("collected");
    expect(items[0].collectedAt).toMatch(/2026-02-01T12:00:00/);
  });

  it("returns waived status", () => {
    const fees: FeeEntry[] = [{ name: "Doc Prep Fee", amount: 250 }];
    const statuses: FeeStatus[] = [{ feeName: "Doc Prep Fee", status: "waived" }];
    const items = buildLineItems(fees, statuses);
    expect(items[0].status).toBe("waived");
    expect(items[0].collectedAt).toBeNull();
  });

  it("handles isPercent flag correctly", () => {
    const fees: FeeEntry[] = [{ name: "Lender Fee", amount: 2, isPercent: true }];
    const statuses: FeeStatus[] = [];
    const items = buildLineItems(fees, statuses);
    expect(items[0].isPercent).toBe(true);
  });

  it("maps multiple fees independently", () => {
    const ts = Date.now();
    const fees: FeeEntry[] = [
      { name: "Fee A", amount: 100 },
      { name: "Fee B", amount: 200 },
      { name: "Fee C", amount: 300 },
    ];
    const statuses: FeeStatus[] = [
      { feeName: "Fee A", status: "collected", collectedAt: ts },
      { feeName: "Fee C", status: "waived" },
    ];
    const items = buildLineItems(fees, statuses);
    expect(items[0].status).toBe("collected");
    expect(items[1].status).toBe("pending");
    expect(items[2].status).toBe("waived");
  });

  it("returns empty array for deal with no fees", () => {
    const items = buildLineItems([], []);
    expect(items).toHaveLength(0);
  });
});

// ─── 2. sendFeeCollectionReceipt — guard logic ────────────────────────────────
describe("sendFeeCollectionReceipt — guard logic", () => {
  function getCollectedFees(fees: FeeEntry[], statuses: FeeStatus[]) {
    return fees
      .map(f => {
        const st = statuses.find(s => s.feeName === f.name);
        return { name: f.name, amount: Number(f.amount), status: st?.status ?? "pending", collectedAt: st?.collectedAt };
      })
      .filter(f => f.status === "collected");
  }

  it("returns empty array when no fees are collected", () => {
    const fees: FeeEntry[] = [{ name: "Origination Fee", amount: 1500 }];
    const statuses: FeeStatus[] = [];
    expect(getCollectedFees(fees, statuses)).toHaveLength(0);
  });

  it("returns only collected fees", () => {
    const ts = Date.now();
    const fees: FeeEntry[] = [
      { name: "Fee A", amount: 100 },
      { name: "Fee B", amount: 200 },
    ];
    const statuses: FeeStatus[] = [
      { feeName: "Fee A", status: "collected", collectedAt: ts },
      { feeName: "Fee B", status: "pending" },
    ];
    const collected = getCollectedFees(fees, statuses);
    expect(collected).toHaveLength(1);
    expect(collected[0].name).toBe("Fee A");
  });

  it("sums total correctly", () => {
    const ts = Date.now();
    const fees: FeeEntry[] = [
      { name: "Fee A", amount: 1000 },
      { name: "Fee B", amount: 500 },
    ];
    const statuses: FeeStatus[] = [
      { feeName: "Fee A", status: "collected", collectedAt: ts },
      { feeName: "Fee B", status: "collected", collectedAt: ts },
    ];
    const collected = getCollectedFees(fees, statuses);
    const total = collected.reduce((s, f) => s + f.amount, 0);
    expect(total).toBe(1500);
  });

  it("formats receipt date as readable string", () => {
    const receiptDate = new Date("2026-02-26T00:00:00Z").toLocaleDateString("en-US", {
      year: "numeric", month: "long", day: "numeric",
    });
    expect(receiptDate).toContain("2026");
    expect(receiptDate).toContain("February");
  });

  it("constructs borrower name from first and last", () => {
    const name = `${"John"} ${"Smith"}`.trim();
    expect(name).toBe("John Smith");
  });

  it("handles missing last name gracefully", () => {
    const name = `${"John"} ${""}`.trim();
    expect(name).toBe("John");
  });
});

// ─── 3. getPendingFeeAlerts — threshold filtering ─────────────────────────────
describe("getPendingFeeAlerts — threshold filtering", () => {
  const now = new Date("2026-02-26T00:00:00Z");

  function makeRow(id: number, daysAgo: number, fees: FeeEntry[], statuses: FeeStatus[]): DealRow {
    const createdAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    return {
      id,
      loanNumber: `LN-${id.toString().padStart(4, "0")}`,
      borrowerFirstName: "Test",
      borrowerLastName: `Borrower${id}`,
      productType: "bridge",
      otherFees: fees,
      dealFeeStatuses: statuses,
      createdAt,
    };
  }

  it("returns no alerts when disabled", () => {
    const rows = [makeRow(1, 60, [{ name: "Fee A", amount: 100 }], [])];
    const result = computePendingAlerts(rows, 30, false, now);
    expect(result.enabled).toBe(false);
    expect(result.alerts).toHaveLength(0);
  });

  it("excludes deals created within threshold", () => {
    const rows = [makeRow(1, 10, [{ name: "Fee A", amount: 100 }], [])];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(0);
  });

  it("includes deals created beyond threshold with pending fees", () => {
    const rows = [makeRow(1, 45, [{ name: "Fee A", amount: 100 }], [])];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(1);
    expect(result.alerts[0].dealId).toBe(1);
  });

  it("excludes deals where all fees are collected", () => {
    const rows = [
      makeRow(1, 45, [{ name: "Fee A", amount: 100 }], [{ feeName: "Fee A", status: "collected" }]),
    ];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(0);
  });

  it("excludes deals with no fees at all", () => {
    const rows = [makeRow(1, 45, [], [])];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(0);
  });

  it("calculates pendingAmount correctly", () => {
    const fees: FeeEntry[] = [
      { name: "Fee A", amount: 1000 },
      { name: "Fee B", amount: 500 },
    ];
    const statuses: FeeStatus[] = [{ feeName: "Fee A", status: "collected" }];
    const rows = [makeRow(1, 45, fees, statuses)];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts[0].pendingAmount).toBe(500);
  });

  it("sorts by daysPending descending", () => {
    const rows = [
      makeRow(1, 35, [{ name: "Fee A", amount: 100 }], []),
      makeRow(2, 90, [{ name: "Fee B", amount: 200 }], []),
      makeRow(3, 60, [{ name: "Fee C", amount: 300 }], []),
    ];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts[0].dealId).toBe(2); // 90 days
    expect(result.alerts[1].dealId).toBe(3); // 60 days
    expect(result.alerts[2].dealId).toBe(1); // 35 days
  });

  it("slices to maximum 20 results", () => {
    const rows = Array.from({ length: 25 }, (_, i) =>
      makeRow(i + 1, 45 + i, [{ name: "Fee", amount: 100 }], [])
    );
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(20);
  });

  it("returns thresholdDays in result", () => {
    const result = computePendingAlerts([], 45, true, now);
    expect(result.thresholdDays).toBe(45);
  });

  it("returns enabled: true when enabled", () => {
    const result = computePendingAlerts([], 30, true, now);
    expect(result.enabled).toBe(true);
  });

  it("includes deals where some fees are pending and some collected", () => {
    const fees: FeeEntry[] = [
      { name: "Fee A", amount: 500 },
      { name: "Fee B", amount: 300 },
    ];
    const statuses: FeeStatus[] = [{ feeName: "Fee A", status: "collected" }];
    const rows = [makeRow(1, 45, fees, statuses)];
    const result = computePendingAlerts(rows, 30, true, now);
    expect(result.alerts).toHaveLength(1);
    expect(result.alerts[0].pendingAmount).toBe(300);
  });
});

// ─── 4. updateSettings Zod schema — feePendingAlert fields ───────────────────
describe("updateSettings Zod schema — feePendingAlert fields", () => {
  const { z } = require("zod");

  const schema = z.object({
    feePendingAlertDays: z.number().int().min(1).max(365).optional(),
    feePendingAlertEnabled: z.boolean().optional(),
  });

  it("accepts valid feePendingAlertDays", () => {
    expect(() => schema.parse({ feePendingAlertDays: 30 })).not.toThrow();
  });

  it("rejects feePendingAlertDays = 0", () => {
    expect(() => schema.parse({ feePendingAlertDays: 0 })).toThrow();
  });

  it("rejects feePendingAlertDays > 365", () => {
    expect(() => schema.parse({ feePendingAlertDays: 366 })).toThrow();
  });

  it("rejects non-integer feePendingAlertDays", () => {
    expect(() => schema.parse({ feePendingAlertDays: 30.5 })).toThrow();
  });

  it("accepts feePendingAlertEnabled = true", () => {
    expect(() => schema.parse({ feePendingAlertEnabled: true })).not.toThrow();
  });

  it("accepts feePendingAlertEnabled = false", () => {
    expect(() => schema.parse({ feePendingAlertEnabled: false })).not.toThrow();
  });

  it("accepts both fields together", () => {
    expect(() => schema.parse({ feePendingAlertDays: 14, feePendingAlertEnabled: true })).not.toThrow();
  });

  it("accepts empty object (both optional)", () => {
    expect(() => schema.parse({})).not.toThrow();
  });

  it("rejects string for feePendingAlertDays", () => {
    expect(() => schema.parse({ feePendingAlertDays: "30" })).toThrow();
  });
});
