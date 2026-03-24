/**
 * Feature AJ: POS Case Export CSV
 * TDD tests — written BEFORE implementation (RED phase)
 *
 * Generates a CSV string from a list of POS cases for compliance reporting.
 * Respects the current stage filter.
 */

import { describe, it, expect } from "vitest";
import {
  buildPosCaseCsv,
  parsePosCsvRow,
  getPosCsvFilename,
} from "./services/posCaseExportService";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PosCaseRow {
  id: number;
  loanNumber: string | null;
  borrowerName: string | null;
  stage: string;
  stageLabel: string;
  assignedToName: string | null;
  propertyAddress: string | null;
  outstandingBalance: number | null;
  stageEnteredAt: number | null; // Unix ms
  createdAt: number; // Unix ms
  status: string;
}

// ─── buildPosCaseCsv ──────────────────────────────────────────────────────────

describe("buildPosCaseCsv", () => {
  const sampleCases: PosCaseRow[] = [
    {
      id: 1,
      loanNumber: "LN-2025-001",
      borrowerName: "Alice Smith",
      stage: "notice_of_default",
      stageLabel: "Notice of Default",
      assignedToName: "Officer Jane",
      propertyAddress: "123 Main St, Toronto",
      outstandingBalance: 350000,
      stageEnteredAt: 1700000000000,
      createdAt: 1699000000000,
      status: "active",
    },
    {
      id: 2,
      loanNumber: "LN-2025-002",
      borrowerName: "Bob Jones",
      stage: "legal_filing",
      stageLabel: "Legal Filing",
      assignedToName: null,
      propertyAddress: null,
      outstandingBalance: null,
      stageEnteredAt: null,
      createdAt: 1698000000000,
      status: "active",
    },
  ];

  it("returns a non-empty string", () => {
    const csv = buildPosCaseCsv(sampleCases);
    expect(typeof csv).toBe("string");
    expect(csv.length).toBeGreaterThan(0);
  });

  it("includes a header row as the first line", () => {
    const csv = buildPosCaseCsv(sampleCases);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Case ID");
    expect(lines[0]).toContain("Loan Number");
    expect(lines[0]).toContain("Borrower");
    expect(lines[0]).toContain("Stage");
  });

  it("includes one data row per case", () => {
    const csv = buildPosCaseCsv(sampleCases);
    const lines = csv.split("\n").filter(l => l.trim().length > 0);
    expect(lines).toHaveLength(3); // 1 header + 2 data rows
  });

  it("includes the loan number in the data row", () => {
    const csv = buildPosCaseCsv(sampleCases);
    expect(csv).toContain("LN-2025-001");
  });

  it("includes the borrower name in the data row", () => {
    const csv = buildPosCaseCsv(sampleCases);
    expect(csv).toContain("Alice Smith");
  });

  it("includes the stage label in the data row", () => {
    const csv = buildPosCaseCsv(sampleCases);
    expect(csv).toContain("Notice of Default");
  });

  it("handles null fields gracefully (outputs empty string or dash)", () => {
    const csv = buildPosCaseCsv(sampleCases);
    const lines = csv.split("\n");
    const row2 = lines[2]; // Bob Jones row
    expect(row2).toBeDefined();
    // Should not throw and should still contain the loan number
    expect(row2).toContain("LN-2025-002");
  });

  it("escapes commas in field values by quoting", () => {
    const cases: PosCaseRow[] = [{
      id: 3,
      loanNumber: "LN-003",
      borrowerName: "Smith, John",
      stage: "demand_letter",
      stageLabel: "Demand Letter",
      assignedToName: null,
      propertyAddress: "456 King St, Suite 100, Toronto",
      outstandingBalance: 100000,
      stageEnteredAt: null,
      createdAt: 1697000000000,
      status: "active",
    }];
    const csv = buildPosCaseCsv(cases);
    // Comma-containing fields should be quoted
    expect(csv).toContain('"Smith, John"');
  });

  it("returns only a header row for an empty case list", () => {
    const csv = buildPosCaseCsv([]);
    const lines = csv.split("\n").filter(l => l.trim().length > 0);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("Case ID");
  });

  it("includes outstanding balance formatted as a number", () => {
    const csv = buildPosCaseCsv(sampleCases);
    expect(csv).toContain("350000");
  });
});

// ─── parsePosCsvRow ───────────────────────────────────────────────────────────

describe("parsePosCsvRow", () => {
  it("round-trips a case through CSV and back", () => {
    const cases: PosCaseRow[] = [{
      id: 42,
      loanNumber: "LN-042",
      borrowerName: "Test User",
      stage: "court_proceedings",
      stageLabel: "Court Proceedings",
      assignedToName: "Officer Bob",
      propertyAddress: "789 Queen St",
      outstandingBalance: 200000,
      stageEnteredAt: 1701000000000,
      createdAt: 1700000000000,
      status: "active",
    }];
    const csv = buildPosCaseCsv(cases);
    const parsed = parsePosCsvRow(csv);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]["Loan Number"]).toBe("LN-042");
    expect(parsed[0]["Borrower"]).toBe("Test User");
  });
});

// ─── getPosCsvFilename ────────────────────────────────────────────────────────

describe("getPosCsvFilename", () => {
  it("returns a filename ending in .csv", () => {
    const name = getPosCsvFilename();
    expect(name).toMatch(/\.csv$/);
  });

  it("includes 'pos' or 'power-of-sale' in the filename", () => {
    const name = getPosCsvFilename();
    expect(name.toLowerCase()).toMatch(/pos|power.of.sale/);
  });

  it("includes a date component in the filename", () => {
    const name = getPosCsvFilename();
    // Should contain a year like 2025 or 2026
    expect(name).toMatch(/20\d{2}/);
  });

  it("includes the stage filter when provided", () => {
    const name = getPosCsvFilename("legal_filing");
    expect(name.toLowerCase()).toContain("legal_filing");
  });
});
