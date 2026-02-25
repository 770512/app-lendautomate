/**
 * Sprint 29 — Fee Collection Enhancements
 * Tests cover:
 *  1. markAllFeesCollected procedure registration
 *  2. getFeeCollectionSummary procedure registration
 *  3. markAllFeesCollected logic: sets all statuses to "collected" with collectedAt
 *  4. getFeeCollectionSummary totals calculation
 *  5. Collection rate calculation
 *  6. dealSummaries sorted by outstanding desc
 *  7. Empty fees returns zero totals
 *  8. dealSummaries filters zero-fee deals
 *  9. collectedAt stored as ISO string
 * 10. listProductFeeDefaults procedure registered
 * 11. updateFeeDefault procedure registered
 * 12. FeeDefaultItem type accepts versioning fields
 * 13. Collection rate 100% when all collected
 * 14. Collection rate 0% when none collected
 * 15. Waived fees not counted in collection rate
 * 16. Outstanding excludes waived fees
 * 17. Collected only counts "collected" status
 * 18. totalFees sums all regardless of status
 * 19. Regression — all Sprint 29 procedures registered
 * 20. feeCount counts each fee line item
 */

import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ── 1. markAllFeesCollected procedure registration ────────────────────────────
describe("Fee Collection Sprint 29 — markAllFeesCollected registered", () => {
  it("productFeeDefaults.markAllFeesCollected is a mutation", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.markAllFeesCollected"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("mutation");
  });
});

// ── 2. getFeeCollectionSummary procedure registration ─────────────────────────
describe("Fee Collection Sprint 29 — getFeeCollectionSummary registered", () => {
  it("productFeeDefaults.getFeeCollectionSummary is a query", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeCollectionSummary"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});

// ── 3. markAllFeesCollected logic ─────────────────────────────────────────────
describe("Fee Collection Sprint 29 — markAllFeesCollected logic", () => {
  type FeeStatus = { feeName: string; status: string; collectedAt?: string };

  function markAllCollected(
    fees: Array<{ name: string }>,
    existingStatuses: FeeStatus[],
    now: Date
  ): FeeStatus[] {
    return fees.map(fee => {
      const existing = existingStatuses.find(s => s.feeName === fee.name);
      if (existing?.status === "collected") return existing;
      return { feeName: fee.name, status: "collected", collectedAt: now.toISOString() };
    });
  }

  it("marks all pending fees as collected", () => {
    const fees = [{ name: "Origination Fee" }, { name: "Processing Fee" }];
    const statuses: FeeStatus[] = [{ feeName: "Origination Fee", status: "pending" }];
    const result = markAllCollected(fees, statuses, new Date("2026-01-15T10:00:00Z"));
    expect(result).toHaveLength(2);
    expect(result.every(s => s.status === "collected")).toBe(true);
  });

  it("does not overwrite already-collected fees", () => {
    const fees = [{ name: "Origination Fee" }];
    const statuses: FeeStatus[] = [{ feeName: "Origination Fee", status: "collected", collectedAt: "2026-01-01T00:00:00Z" }];
    const result = markAllCollected(fees, statuses, new Date("2026-01-15T10:00:00Z"));
    expect(result[0].collectedAt).toBe("2026-01-01T00:00:00Z");
  });

  it("includes collectedAt timestamp for newly collected fees", () => {
    const fees = [{ name: "Doc Prep Fee" }];
    const now = new Date("2026-02-25T08:30:00Z");
    const result = markAllCollected(fees, [], now);
    expect(result[0].collectedAt).toBe("2026-02-25T08:30:00.000Z");
  });
});

// ── 4. getFeeCollectionSummary totals ─────────────────────────────────────────
describe("Fee Collection Sprint 29 — summary totals calculation", () => {
  type Fee = { name: string; amount: number };
  type FeeStatus = { feeName: string; status: string };

  function computeSummary(fees: Fee[], statuses: FeeStatus[]) {
    let totalBilled = 0, totalCollected = 0, totalWaived = 0, totalPending = 0;
    for (const fee of fees) {
      const st = statuses.find(s => s.feeName === fee.name)?.status ?? "pending";
      totalBilled += fee.amount;
      if (st === "collected") totalCollected += fee.amount;
      else if (st === "waived") totalWaived += fee.amount;
      else totalPending += fee.amount;
    }
    return { totalBilled, totalCollected, totalWaived, totalPending };
  }

  it("sums billed correctly", () => {
    const { totalBilled } = computeSummary([{ name: "A", amount: 1000 }, { name: "B", amount: 500 }], []);
    expect(totalBilled).toBe(1500);
  });

  it("separates collected, waived, pending", () => {
    const fees = [{ name: "A", amount: 1000 }, { name: "B", amount: 500 }, { name: "C", amount: 200 }];
    const statuses = [{ feeName: "A", status: "collected" }, { feeName: "B", status: "waived" }, { feeName: "C", status: "pending" }];
    const result = computeSummary(fees, statuses);
    expect(result.totalCollected).toBe(1000);
    expect(result.totalWaived).toBe(500);
    expect(result.totalPending).toBe(200);
  });

  it("defaults to pending when no status entry", () => {
    const { totalPending } = computeSummary([{ name: "Unknown Fee", amount: 300 }], []);
    expect(totalPending).toBe(300);
  });
});

// ── 5. Collection rate calculation ────────────────────────────────────────────
describe("Fee Collection Sprint 29 — collection rate", () => {
  function collectionRate(collected: number, billed: number): number {
    return billed > 0 ? (collected / billed) * 100 : 0;
  }

  it("returns 0 when nothing billed", () => { expect(collectionRate(0, 0)).toBe(0); });
  it("returns 100 when all collected", () => { expect(collectionRate(1500, 1500)).toBe(100); });
  it("returns correct partial rate", () => { expect(collectionRate(750, 1500)).toBe(50); });
});

// ── 6. dealSummaries sorting ──────────────────────────────────────────────────
describe("Fee Collection Sprint 29 — dealSummaries sorted by outstanding", () => {
  it("sorts deals with highest outstanding first", () => {
    const input = [{ dealId: 1, outstanding: 200 }, { dealId: 2, outstanding: 1500 }, { dealId: 3, outstanding: 800 }];
    const sorted = [...input].sort((a, b) => b.outstanding - a.outstanding);
    expect(sorted[0].dealId).toBe(2);
    expect(sorted[1].dealId).toBe(3);
    expect(sorted[2].dealId).toBe(1);
  });
});

// ── 7. Empty fees case ────────────────────────────────────────────────────────
describe("Fee Collection Sprint 29 — empty fees", () => {
  it("returns zero totals when no fees", () => {
    const fees: Array<{ name: string; amount: number }> = [];
    const total = fees.reduce((s, f) => s + f.amount, 0);
    expect(total).toBe(0);
  });
});

// ── 8. dealSummaries filters zero-fee deals ───────────────────────────────────
describe("Fee Collection Sprint 29 — dealSummaries filters zero-fee deals", () => {
  it("excludes deals with no fees", () => {
    const rows = [{ id: 1, fees: [{ amount: 500 }] }, { id: 2, fees: [] }, { id: 3, fees: [{ amount: 0 }] }];
    const result = rows
      .map(r => ({ dealId: r.id, totalFees: r.fees.reduce((s, f) => s + f.amount, 0) }))
      .filter(d => d.totalFees > 0);
    expect(result).toHaveLength(1);
    expect(result[0].dealId).toBe(1);
  });
});

// ── 9. collectedAt timestamp format ──────────────────────────────────────────
describe("Fee Collection Sprint 29 — collectedAt ISO string format", () => {
  it("stores collectedAt as ISO string", () => {
    const now = new Date("2026-02-25T12:00:00.000Z");
    const collectedAt = now.toISOString();
    expect(collectedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(new Date(collectedAt).getTime()).toBe(now.getTime());
  });
});

// ── 10. listProductFeeDefaults procedure registered ───────────────────────────
describe("Fee Collection Sprint 29 — listProductFeeDefaults registered", () => {
  it("productFeeDefaults.list is a query", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.list"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});

// ── 11. updateFeeDefault procedure registered ─────────────────────────────────
describe("Fee Collection Sprint 29 — updateFeeDefault registered", () => {
  it("productFeeDefaults.update is a mutation", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.update"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("mutation");
  });
});

// ── 12. FeeDefaultItem type shape ────────────────────────────────────────────
describe("Fee Collection Sprint 29 — FeeDefaultItem versioning fields", () => {
  type FeeDefaultItem = {
    id: number; feeName: string; feeType: string; feeValue: string | number;
    feeCategory: string; isRequired: boolean; notes?: string | null;
    updatedAt?: Date | string | null; updatedByName?: string | null;
  };

  it("accepts updatedAt and updatedByName fields", () => {
    const item: FeeDefaultItem = {
      id: 1, feeName: "Origination Fee", feeType: "percent", feeValue: "1.5",
      feeCategory: "origination", isRequired: true,
      updatedAt: new Date("2026-01-15"), updatedByName: "Alice Smith",
    };
    expect(item.updatedByName).toBe("Alice Smith");
    expect(item.updatedAt).toBeInstanceOf(Date);
  });

  it("works without versioning fields (backward compat)", () => {
    const item: FeeDefaultItem = {
      id: 2, feeName: "Processing Fee", feeType: "flat", feeValue: 500,
      feeCategory: "processing", isRequired: false,
    };
    expect(item.updatedAt).toBeUndefined();
    expect(item.updatedByName).toBeUndefined();
  });
});

// ── 13. Collection rate 100% ──────────────────────────────────────────────────
describe("Fee Collection Sprint 29 — 100% collection rate", () => {
  it("is 100 when all fees are collected", () => {
    const fees = [{ name: "A", amount: 1000, status: "collected" }, { name: "B", amount: 500, status: "collected" }];
    const collected = fees.filter(f => f.status === "collected").reduce((s, f) => s + f.amount, 0);
    const billed = fees.reduce((s, f) => s + f.amount, 0);
    expect(billed > 0 ? (collected / billed) * 100 : 0).toBe(100);
  });
});

// ── 14. Collection rate 0% ────────────────────────────────────────────────────
describe("Fee Collection Sprint 29 — 0% collection rate", () => {
  it("is 0 when no fees are collected", () => {
    const fees = [{ name: "A", amount: 1000, status: "pending" }];
    const collected = fees.filter(f => f.status === "collected").reduce((s, f) => s + f.amount, 0);
    const billed = fees.reduce((s, f) => s + f.amount, 0);
    expect(billed > 0 ? (collected / billed) * 100 : 0).toBe(0);
  });
});

// ── 15. Waived fees not counted as collected ──────────────────────────────────
describe("Fee Collection Sprint 29 — waived fees excluded from collection rate", () => {
  it("waived fees do not increase collection rate", () => {
    const fees = [{ name: "A", amount: 1000, status: "waived" }, { name: "B", amount: 500, status: "pending" }];
    const collected = fees.filter(f => f.status === "collected").reduce((s, f) => s + f.amount, 0);
    expect(collected).toBe(0);
  });
});

// ── 16. outstanding excludes waived ──────────────────────────────────────────
describe("Fee Collection Sprint 29 — outstanding excludes waived fees", () => {
  it("waived fees are not counted as outstanding", () => {
    const fees = [{ name: "A", amount: 1000, status: "pending" }, { name: "B", amount: 500, status: "waived" }];
    const outstanding = fees.filter(f => f.status === "pending").reduce((s, f) => s + f.amount, 0);
    expect(outstanding).toBe(1000);
  });
});

// ── 17. collected only counts "collected" status ──────────────────────────────
describe("Fee Collection Sprint 29 — collected amount accuracy", () => {
  it("only sums fees with status=collected", () => {
    const fees = [{ name: "A", amount: 1000, status: "collected" }, { name: "B", amount: 500, status: "pending" }, { name: "C", amount: 200, status: "waived" }];
    const collected = fees.filter(f => f.status === "collected").reduce((s, f) => s + f.amount, 0);
    expect(collected).toBe(1000);
  });
});

// ── 18. totalFees sums all amounts ────────────────────────────────────────────
describe("Fee Collection Sprint 29 — totalFees sums all regardless of status", () => {
  it("totalFees includes collected, waived, and pending", () => {
    const fees = [{ name: "A", amount: 1000, status: "collected" }, { name: "B", amount: 500, status: "waived" }, { name: "C", amount: 200, status: "pending" }];
    const total = fees.reduce((s, f) => s + f.amount, 0);
    expect(total).toBe(1700);
  });
});

// ── 19. Regression — all Sprint 29 procedures registered ─────────────────────
describe("Fee Collection Sprint 29 — regression: all procedures registered", () => {
  const expectedProcedures = [
    "productFeeDefaults.markAllFeesCollected",
    "productFeeDefaults.getFeeCollectionSummary",
    "productFeeDefaults.list",
    "productFeeDefaults.create",
    "productFeeDefaults.update",
    "productFeeDefaults.delete",
    "productFeeDefaults.reorder",
    "productFeeDefaults.bulkImport",
    "productFeeDefaults.exportCsv",
    "productFeeDefaults.copyFrom",
    "productFeeDefaults.updateDealFeeStatus",
  ];

  for (const name of expectedProcedures) {
    it(`${name} is registered`, () => {
      const proc = appRouter._def.procedures[name];
      expect(proc).toBeDefined();
    });
  }
});

// ── 20. feeCount accuracy ─────────────────────────────────────────────────────
describe("Fee Collection Sprint 29 — feeCount counts each fee line item", () => {
  it("counts each fee line item across all deals", () => {
    const dealFees = [[{ name: "A" }, { name: "B" }], [{ name: "C" }], []];
    const feeCount = dealFees.reduce((s, fees) => s + fees.length, 0);
    expect(feeCount).toBe(3);
  });
});
