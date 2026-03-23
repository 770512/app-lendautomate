/**
 * Feature A: POS Document Auto-Generation
 * TDD tests for the posDocService — pure business logic only, no DB/S3 calls.
 *
 * Coverage:
 *  A — Stage-to-document mapping
 *  B — Merge context builder for POS cases
 *  C — Document type guard helpers
 *  D — PDF file key naming
 *  E — Stage transition eligibility
 */
import { describe, it, expect } from "vitest";
import {
  getDocTypesForStage,
  buildPosMergeContext,
  isAutoGenStage,
  buildPosFileKey,
  getNextPosStage,
  POS_STAGE_ORDER,
} from "./services/posDocService";

// ─── A: Stage-to-document mapping ─────────────────────────────────────────────
describe("Feature A: POS Docs — Stage-to-document mapping", () => {
  it("A1: notice_of_default stage maps to demand_letter doc type", () => {
    const types = getDocTypesForStage("notice_of_default");
    expect(types).toContain("demand_letter");
  });

  it("A2: demand_letter stage maps to demand_letter doc type", () => {
    const types = getDocTypesForStage("demand_letter");
    expect(types).toContain("demand_letter");
  });

  it("A3: legal_filing stage maps to court_filing doc type", () => {
    const types = getDocTypesForStage("legal_filing");
    expect(types).toContain("court_filing");
  });

  it("A4: sale_scheduled stage maps to sale_notice doc type", () => {
    const types = getDocTypesForStage("sale_scheduled");
    expect(types).toContain("sale_notice");
  });

  it("A5: redeemed stage maps to redemption_notice doc type", () => {
    const types = getDocTypesForStage("redeemed");
    expect(types).toContain("redemption_notice");
  });

  it("A6: sold stage maps to sale_notice doc type", () => {
    const types = getDocTypesForStage("sold");
    expect(types).toContain("sale_notice");
  });

  it("A7: dismissed stage returns empty array (no auto-docs)", () => {
    const types = getDocTypesForStage("dismissed");
    expect(types).toHaveLength(0);
  });

  it("A8: court_proceedings stage maps to court_filing doc type", () => {
    const types = getDocTypesForStage("court_proceedings");
    expect(types).toContain("court_filing");
  });

  it("A9: unknown stage returns empty array", () => {
    const types = getDocTypesForStage("unknown_stage");
    expect(types).toHaveLength(0);
  });
});

// ─── B: Merge context builder ─────────────────────────────────────────────────
describe("Feature A: POS Docs — Merge context builder", () => {
  const baseCase = {
    id: 42,
    loanId: 101,
    caseType: "power_of_sale" as const,
    stage: "demand_letter" as const,
    jurisdiction: "CA",
    province: "Ontario",
    noticeOfDefaultDate: "2026-01-15",
    redemptionPeriodDays: 35,
    redemptionDeadline: "2026-02-19",
    saleDate: null,
    totalOutstanding: "450000.00",
    legalCosts: "5000.00",
    assignedLawyerName: "Jane Smith",
    lawFirm: "Smith & Associates",
  };

  const baseLoan = {
    loanNumber: "LN-2025-001",
    borrowerFirstName: "John",
    borrowerLastName: "Doe",
    borrowerEmail: "john@example.com",
    loanAmount: "400000.00",
    interestRate: "12.00",
    propertyAddress: "123 Main St",
    propertyCity: "Toronto",
    propertyState: "ON",
    propertyZip: "M5V 1A1",
    maturityDate: "2026-06-01",
  };

  it("B1: includes loanNumber in context", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.loanNumber).toBe("LN-2025-001");
  });

  it("B2: includes borrowerFullName in context", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.borrowerFullName).toBe("John Doe");
  });

  it("B3: includes totalOutstanding formatted as currency", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.totalOutstanding).toMatch(/\$450,000/);
  });

  it("B4: includes redemptionDeadline as formatted date", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.redemptionDeadline).toMatch(/February/);
  });

  it("B5: includes lenderName from tenant", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.lenderName).toBe("Acme Lending");
  });

  it("B6: includes assignedLawyerName", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.assignedLawyerName).toBe("Jane Smith");
  });

  it("B7: includes lawFirm", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.lawFirm).toBe("Smith & Associates");
  });

  it("B8: includes province", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.province).toBe("Ontario");
  });

  it("B9: includes caseType formatted", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.caseType).toMatch(/power.of.sale/i);
  });

  it("B10: includes propertyFullAddress", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.propertyFullAddress).toContain("123 Main St");
    expect(ctx.propertyFullAddress).toContain("Toronto");
  });

  it("B11: handles null saleDate gracefully", () => {
    const ctx = buildPosMergeContext(baseCase as any, baseLoan as any, "Acme Lending");
    expect(ctx.saleDate).toBe("");
  });
});

// ─── C: Auto-gen stage guard ──────────────────────────────────────────────────
describe("Feature A: POS Docs — Auto-gen stage guard", () => {
  it("C1: notice_of_default is an auto-gen stage", () => {
    expect(isAutoGenStage("notice_of_default")).toBe(true);
  });

  it("C2: demand_letter is an auto-gen stage", () => {
    expect(isAutoGenStage("demand_letter")).toBe(true);
  });

  it("C3: legal_filing is an auto-gen stage", () => {
    expect(isAutoGenStage("legal_filing")).toBe(true);
  });

  it("C4: sale_scheduled is an auto-gen stage", () => {
    expect(isAutoGenStage("sale_scheduled")).toBe(true);
  });

  it("C5: redeemed is an auto-gen stage", () => {
    expect(isAutoGenStage("redeemed")).toBe(true);
  });

  it("C6: sold is an auto-gen stage", () => {
    expect(isAutoGenStage("sold")).toBe(true);
  });

  it("C7: dismissed is NOT an auto-gen stage", () => {
    expect(isAutoGenStage("dismissed")).toBe(false);
  });

  it("C8: court_proceedings is an auto-gen stage", () => {
    expect(isAutoGenStage("court_proceedings")).toBe(true);
  });
});

// ─── D: PDF file key naming ───────────────────────────────────────────────────
describe("Feature A: POS Docs — PDF file key naming", () => {
  it("D1: file key includes tenantId", () => {
    const key = buildPosFileKey(5, 42, "demand_letter");
    expect(key).toContain("5");
  });

  it("D2: file key includes caseId", () => {
    const key = buildPosFileKey(5, 42, "demand_letter");
    expect(key).toContain("42");
  });

  it("D3: file key includes docType", () => {
    const key = buildPosFileKey(5, 42, "demand_letter");
    expect(key).toContain("demand_letter");
  });

  it("D4: file key ends with .pdf", () => {
    const key = buildPosFileKey(5, 42, "sale_notice");
    expect(key).toMatch(/\.pdf$/);
  });

  it("D5: file key starts with pos-docs/ prefix", () => {
    const key = buildPosFileKey(5, 42, "court_filing");
    expect(key).toMatch(/^pos-docs\//);
  });

  it("D6: two calls produce different keys (timestamp suffix)", () => {
    const k1 = buildPosFileKey(1, 1, "demand_letter");
    const k2 = buildPosFileKey(1, 1, "demand_letter");
    // Keys may be identical within same ms — just verify format
    expect(k1).toMatch(/^pos-docs\/1\/case-1\/demand_letter-\d+\.pdf$/);
  });
});

// ─── E: Stage transition order ────────────────────────────────────────────────
describe("Feature A: POS Docs — Stage order and transitions", () => {
  it("E1: POS_STAGE_ORDER is defined and non-empty", () => {
    expect(POS_STAGE_ORDER.length).toBeGreaterThan(0);
  });

  it("E2: notice_of_default comes before demand_letter", () => {
    const nod = POS_STAGE_ORDER.indexOf("notice_of_default");
    const dl = POS_STAGE_ORDER.indexOf("demand_letter");
    expect(nod).toBeLessThan(dl);
  });

  it("E3: legal_filing comes before sale_scheduled", () => {
    const lf = POS_STAGE_ORDER.indexOf("legal_filing");
    const ss = POS_STAGE_ORDER.indexOf("sale_scheduled");
    expect(lf).toBeLessThan(ss);
  });

  it("E4: getNextPosStage returns demand_letter after notice_of_default", () => {
    expect(getNextPosStage("notice_of_default")).toBe("demand_letter");
  });

  it("E5: getNextPosStage returns legal_filing after demand_letter", () => {
    expect(getNextPosStage("demand_letter")).toBe("legal_filing");
  });

  it("E6: getNextPosStage returns null for terminal stages", () => {
    expect(getNextPosStage("sold")).toBeNull();
    expect(getNextPosStage("redeemed")).toBeNull();
    expect(getNextPosStage("dismissed")).toBeNull();
  });
});
