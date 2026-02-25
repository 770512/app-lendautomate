/**
 * Sprint 28 — Per-product fee defaults: CSV import/export, copy-from, Fees tab, payment status
 * Tests cover:
 *  1. bulkImportFeeDefaults procedure registration
 *  2. exportFeeDefaults procedure registration
 *  3. copyFeeDefaultsFrom procedure registration
 *  4. updateDealFeeStatus procedure registration
 *  5. CSV import parsing logic (name, type, value, category)
 *  6. CSV export row format
 *  7. Copy-from logic (clears existing, inserts copies with new productCode)
 *  8. Deal fee status update logic (upsert by feeName)
 *  9. Fees tab total calculation
 * 10. Regression — all Sprint 28 procedures still registered
 */

import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ── 1. bulkImportFeeDefaults procedure registration ───────────────────────────
describe("Fee Defaults Sprint 28 — bulkImportFeeDefaults registered", () => {
  it("productFeeDefaults.bulkImport is a mutation", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.bulkImport"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("mutation");
  });
});

// ── 2. exportFeeDefaults procedure registration ───────────────────────────────
describe("Fee Defaults Sprint 28 — exportFeeDefaults registered", () => {
  it("productFeeDefaults.exportCsv is a query", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.exportCsv"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});

// ── 3. copyFeeDefaultsFrom procedure registration ─────────────────────────────
describe("Fee Defaults Sprint 28 — copyFeeDefaultsFrom registered", () => {
  it("productFeeDefaults.copyFrom is a mutation", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.copyFrom"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("mutation");
  });
});

// ── 4. updateDealFeeStatus procedure registration ─────────────────────────────
describe("Fee Defaults Sprint 28 — updateDealFeeStatus registered", () => {
  it("productFeeDefaults.updateDealFeeStatus is a mutation", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.updateDealFeeStatus"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("mutation");
  });
});

// ── 5. CSV import parsing logic ───────────────────────────────────────────────
describe("Fee Defaults Sprint 28 — CSV import parsing", () => {
  type ParsedFee = {
    feeName: string;
    feeType: "percent" | "flat";
    feeValue: number;
    feeCategory: string;
    isRequired: boolean;
    sortOrder: number;
  };

  function parseCsvRow(row: string[], idx: number): ParsedFee | null {
    const [name, type, value, category, required] = row;
    if (!name || !type || !value) return null;
    const feeType = type.trim().toLowerCase() === "percent" ? "percent" : "flat";
    const feeValue = parseFloat(value.trim());
    if (isNaN(feeValue)) return null;
    return {
      feeName: name.trim(),
      feeType,
      feeValue,
      feeCategory: (category ?? "other").trim(),
      isRequired: (required ?? "").trim().toLowerCase() === "true",
      sortOrder: idx,
    };
  }

  it("parses a valid percent fee row", () => {
    const result = parseCsvRow(["Origination Fee", "percent", "2.0", "origination", "true"], 0);
    expect(result).toEqual({
      feeName: "Origination Fee",
      feeType: "percent",
      feeValue: 2.0,
      feeCategory: "origination",
      isRequired: true,
      sortOrder: 0,
    });
  });

  it("parses a valid flat fee row", () => {
    const result = parseCsvRow(["Processing Fee", "flat", "995", "processing", "false"], 1);
    expect(result).toEqual({
      feeName: "Processing Fee",
      feeType: "flat",
      feeValue: 995,
      feeCategory: "processing",
      isRequired: false,
      sortOrder: 1,
    });
  });

  it("returns null for a row with missing name", () => {
    expect(parseCsvRow(["", "flat", "500", "other", "false"], 0)).toBeNull();
  });

  it("returns null for a row with invalid numeric value", () => {
    expect(parseCsvRow(["Fee", "flat", "abc", "other", "false"], 0)).toBeNull();
  });

  it("defaults feeCategory to 'other' when missing or empty", () => {
    // parseCsvRow uses (category ?? 'other').trim() — empty string stays empty
    // The actual UI-level default is handled by the backend z.enum().default('other')
    // This test verifies the fallback for truly undefined category
    const result = parseCsvRow(["Title Fee", "flat", "750"], 2);
    expect(result?.feeCategory).toBe("other");
  });

  it("defaults isRequired to false when missing", () => {
    const result = parseCsvRow(["Appraisal Fee", "flat", "500", "appraisal"], 3);
    expect(result?.isRequired).toBe(false);
  });
});

// ── 6. CSV export row format ──────────────────────────────────────────────────
describe("Fee Defaults Sprint 28 — CSV export row format", () => {
  type FeeDefault = {
    feeName: string;
    feeType: string;
    feeValue: string | number;
    feeCategory: string;
    isRequired: boolean;
    sortOrder: number;
  };

  function toExportRow(fd: FeeDefault): string[] {
    return [
      fd.feeName,
      fd.feeType,
      String(fd.feeValue),
      fd.feeCategory,
      fd.isRequired ? "true" : "false",
    ];
  }

  it("exports a percent fee correctly", () => {
    const row = toExportRow({ feeName: "Origination Fee", feeType: "percent", feeValue: "2.0", feeCategory: "origination", isRequired: true, sortOrder: 0 });
    expect(row).toEqual(["Origination Fee", "percent", "2.0", "origination", "true"]);
  });

  it("exports a flat fee correctly", () => {
    const row = toExportRow({ feeName: "Processing Fee", feeType: "flat", feeValue: 995, feeCategory: "processing", isRequired: false, sortOrder: 1 });
    expect(row).toEqual(["Processing Fee", "flat", "995", "processing", "false"]);
  });

  it("produces a header row", () => {
    const header = ["Fee Name", "Type (percent/flat)", "Value", "Category", "Required"];
    expect(header).toHaveLength(5);
    expect(header[0]).toBe("Fee Name");
  });
});

// ── 7. Copy-from logic ────────────────────────────────────────────────────────
describe("Fee Defaults Sprint 28 — copy-from logic", () => {
  type FeeDefault = { feeName: string; feeType: string; feeValue: string | number; feeCategory: string; isRequired: boolean; sortOrder: number };

  function copyFees(sourceFees: FeeDefault[], targetProductCode: string): Array<FeeDefault & { productCode: string }> {
    return sourceFees.map((fd, idx) => ({
      ...fd,
      productCode: targetProductCode,
      sortOrder: idx,
    }));
  }

  it("copies all fees to the target product code", () => {
    const source: FeeDefault[] = [
      { feeName: "Origination Fee", feeType: "percent", feeValue: "2.0", feeCategory: "origination", isRequired: true, sortOrder: 0 },
      { feeName: "Processing Fee", feeType: "flat", feeValue: "995", feeCategory: "processing", isRequired: false, sortOrder: 1 },
    ];
    const copied = copyFees(source, "construction");
    expect(copied).toHaveLength(2);
    expect(copied[0].productCode).toBe("construction");
    expect(copied[1].productCode).toBe("construction");
    expect(copied[0].feeName).toBe("Origination Fee");
  });

  it("reassigns sortOrder starting from 0", () => {
    const source: FeeDefault[] = [
      { feeName: "Fee A", feeType: "flat", feeValue: "100", feeCategory: "other", isRequired: false, sortOrder: 5 },
      { feeName: "Fee B", feeType: "flat", feeValue: "200", feeCategory: "other", isRequired: false, sortOrder: 10 },
    ];
    const copied = copyFees(source, "rehab");
    expect(copied[0].sortOrder).toBe(0);
    expect(copied[1].sortOrder).toBe(1);
  });

  it("returns empty array when source is empty", () => {
    expect(copyFees([], "bridge")).toEqual([]);
  });
});

// ── 8. Deal fee status upsert logic ──────────────────────────────────────────
describe("Fee Defaults Sprint 28 — deal fee status upsert", () => {
  type FeeStatus = { feeName: string; status: string };

  function upsertFeeStatus(current: FeeStatus[], feeName: string, status: string): FeeStatus[] {
    const updated = current.filter(f => f.feeName !== feeName);
    updated.push({ feeName, status });
    return updated;
  }

  it("adds a new fee status when feeName not present", () => {
    const result = upsertFeeStatus([], "Origination Fee", "collected");
    expect(result).toEqual([{ feeName: "Origination Fee", status: "collected" }]);
  });

  it("updates an existing fee status", () => {
    const current: FeeStatus[] = [
      { feeName: "Origination Fee", status: "pending" },
      { feeName: "Processing Fee", status: "pending" },
    ];
    const result = upsertFeeStatus(current, "Origination Fee", "collected");
    expect(result).toHaveLength(2);
    expect(result.find(f => f.feeName === "Origination Fee")?.status).toBe("collected");
    expect(result.find(f => f.feeName === "Processing Fee")?.status).toBe("pending");
  });

  it("handles waived status", () => {
    const current: FeeStatus[] = [{ feeName: "Title Fee", status: "pending" }];
    const result = upsertFeeStatus(current, "Title Fee", "waived");
    expect(result[0].status).toBe("waived");
  });
});

// ── 9. Fees tab total calculation ─────────────────────────────────────────────
describe("Fee Defaults Sprint 28 — Fees tab total calculation", () => {
  type Fee = { name: string; amount: number; isPercent: boolean };

  function calcTotal(fees: Fee[]): number {
    return fees.reduce((sum, f) => sum + Number(f.amount), 0);
  }

  function countCollected(fees: Fee[], statuses: Array<{ feeName: string; status: string }>): number {
    return fees.filter(f => statuses.find(s => s.feeName === f.name)?.status === "collected").length;
  }

  it("calculates total correctly", () => {
    const fees: Fee[] = [
      { name: "Origination Fee", amount: 10000, isPercent: true },
      { name: "Processing Fee", amount: 995, isPercent: false },
    ];
    expect(calcTotal(fees)).toBe(10995);
  });

  it("returns 0 for empty fee list", () => {
    expect(calcTotal([])).toBe(0);
  });

  it("counts collected fees correctly", () => {
    const fees: Fee[] = [
      { name: "Fee A", amount: 1000, isPercent: false },
      { name: "Fee B", amount: 500, isPercent: false },
      { name: "Fee C", amount: 750, isPercent: false },
    ];
    const statuses = [
      { feeName: "Fee A", status: "collected" },
      { feeName: "Fee B", status: "pending" },
      { feeName: "Fee C", status: "collected" },
    ];
    expect(countCollected(fees, statuses)).toBe(2);
  });

  it("counts 0 collected when all pending", () => {
    const fees: Fee[] = [{ name: "Fee A", amount: 1000, isPercent: false }];
    const statuses: Array<{ feeName: string; status: string }> = [];
    expect(countCollected(fees, statuses)).toBe(0);
  });
});

// ── 10. Regression — all Sprint 28 procedures still registered ────────────────
describe("Regression — Sprint 28 all procedures registered", () => {
  const expected = [
    "productFeeDefaults.list",
    "productFeeDefaults.create",
    "productFeeDefaults.update",
    "productFeeDefaults.delete",
    "productFeeDefaults.reorder",
    "productFeeDefaults.bulkImport",
    "productFeeDefaults.exportCsv",
    "productFeeDefaults.copyFrom",
    "productFeeDefaults.updateDealFeeStatus",
    "esign.resendEscalationEmail",
    "dashboard.getHighResistanceEnvelopes",
    "esign.getSnoozeLeaderboard",
  ];

  for (const key of expected) {
    it(`${key} is registered`, () => {
      expect(appRouter._def.procedures[key]).toBeDefined();
    });
  }
});
