/**
 * Feature 4: Investor Replacement Mid-Deal — TDD Test Suite
 *
 * Tests cover:
 *  A. Pure business logic (validation, status transitions, transfer calculations)
 *  B. Workflow state machine (valid/invalid transitions)
 *  C. Transfer amount validation
 *  D. Audit trail logic
 */

import { describe, it, expect } from "vitest";
import {
  validateInvestorReplacement,
  getNextReplacementStatuses,
  isTerminalStatus,
  calculateTransferPct,
  formatReplacementAuditEntry,
  canApproveReplacement,
  type ReplacementStatus,
} from "./services/investorReplacementService";

// ─── A. Validation Tests ──────────────────────────────────────────────────────

describe("Feature 4: Investor Replacement — Validation", () => {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 7);

  const validInput = {
    exitingInvestorId: 1,
    incomingInvestorId: 2,
    transferAmount: 50000,
    totalPositionAmount: 100000,
    effectiveDate: futureDate,
  };

  it("A1: accepts valid replacement request", () => {
    const result = validateInvestorReplacement(validInput);
    expect(result.valid).toBe(true);
  });

  it("A2: rejects when exiting and incoming investor are the same", () => {
    const result = validateInvestorReplacement({
      ...validInput,
      incomingInvestorId: 1, // same as exiting
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/same investor/i);
  });

  it("A3: rejects zero transfer amount", () => {
    const result = validateInvestorReplacement({ ...validInput, transferAmount: 0 });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/amount/i);
  });

  it("A4: rejects negative transfer amount", () => {
    const result = validateInvestorReplacement({ ...validInput, transferAmount: -1000 });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/amount/i);
  });

  it("A5: rejects transfer amount exceeding total position", () => {
    const result = validateInvestorReplacement({ ...validInput, transferAmount: 150000 });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/exceed/i);
  });

  it("A6: accepts transfer amount equal to total position (full transfer)", () => {
    const result = validateInvestorReplacement({ ...validInput, transferAmount: 100000 });
    expect(result.valid).toBe(true);
  });

  it("A7: rejects effective date in the past", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = validateInvestorReplacement({ ...validInput, effectiveDate: pastDate });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/past/i);
  });

  it("A8: accepts effective date as today", () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const result = validateInvestorReplacement({ ...validInput, effectiveDate: today });
    expect(result.valid).toBe(true);
  });
});

// ─── B. Status State Machine Tests ───────────────────────────────────────────

describe("Feature 4: Investor Replacement — Status State Machine", () => {
  it("B1: pending_approval can transition to approved or rejected", () => {
    const next = getNextReplacementStatuses("pending_approval");
    expect(next).toContain("approved");
    expect(next).toContain("rejected");
    expect(next).toContain("cancelled");
  });

  it("B2: approved can transition to docs_sent", () => {
    const next = getNextReplacementStatuses("approved");
    expect(next).toContain("docs_sent");
    expect(next).toContain("cancelled");
  });

  it("B3: docs_sent can transition to docs_signed", () => {
    const next = getNextReplacementStatuses("docs_sent");
    expect(next).toContain("docs_signed");
    expect(next).toContain("cancelled");
  });

  it("B4: docs_signed can transition to completed", () => {
    const next = getNextReplacementStatuses("docs_signed");
    expect(next).toContain("completed");
    expect(next).toContain("cancelled");
  });

  it("B5: completed is a terminal status — no transitions", () => {
    const next = getNextReplacementStatuses("completed");
    expect(next).toHaveLength(0);
  });

  it("B6: rejected is a terminal status — no transitions", () => {
    const next = getNextReplacementStatuses("rejected");
    expect(next).toHaveLength(0);
  });

  it("B7: cancelled is a terminal status — no transitions", () => {
    const next = getNextReplacementStatuses("cancelled");
    expect(next).toHaveLength(0);
  });

  it("B8: isTerminalStatus returns true for completed/rejected/cancelled", () => {
    expect(isTerminalStatus("completed")).toBe(true);
    expect(isTerminalStatus("rejected")).toBe(true);
    expect(isTerminalStatus("cancelled")).toBe(true);
  });

  it("B9: isTerminalStatus returns false for in-progress statuses", () => {
    expect(isTerminalStatus("pending_approval")).toBe(false);
    expect(isTerminalStatus("approved")).toBe(false);
    expect(isTerminalStatus("docs_sent")).toBe(false);
    expect(isTerminalStatus("docs_signed")).toBe(false);
  });
});

// ─── C. Transfer Calculation Tests ───────────────────────────────────────────

describe("Feature 4: Investor Replacement — Transfer Calculations", () => {
  it("C1: calculates transfer percentage correctly", () => {
    const pct = calculateTransferPct(25000, 100000);
    expect(pct).toBeCloseTo(25, 2);
  });

  it("C2: full transfer returns 100%", () => {
    const pct = calculateTransferPct(100000, 100000);
    expect(pct).toBe(100);
  });

  it("C3: partial transfer returns correct percentage", () => {
    const pct = calculateTransferPct(33333, 100000);
    expect(pct).toBeCloseTo(33.333, 2);
  });

  it("C4: returns 0 for zero transfer amount", () => {
    const pct = calculateTransferPct(0, 100000);
    expect(pct).toBe(0);
  });

  it("C5: handles decimal amounts correctly", () => {
    const pct = calculateTransferPct(12345.67, 100000);
    expect(pct).toBeCloseTo(12.34567, 3);
  });
});

// ─── D. Approval Authorization Tests ─────────────────────────────────────────

describe("Feature 4: Investor Replacement — Approval Authorization", () => {
  it("D1: admin can approve any replacement", () => {
    expect(canApproveReplacement({ userRole: "admin", status: "pending_approval" })).toBe(true);
  });

  it("D2: super_admin can approve any replacement", () => {
    expect(canApproveReplacement({ userRole: "super_admin", status: "pending_approval" })).toBe(true);
  });

  it("D3: regular user cannot approve", () => {
    expect(canApproveReplacement({ userRole: "user", status: "pending_approval" })).toBe(false);
  });

  it("D4: cannot approve a terminal status", () => {
    expect(canApproveReplacement({ userRole: "admin", status: "completed" })).toBe(false);
    expect(canApproveReplacement({ userRole: "admin", status: "rejected" })).toBe(false);
  });

  it("D5: cannot approve a non-pending_approval status", () => {
    expect(canApproveReplacement({ userRole: "admin", status: "docs_sent" })).toBe(false);
  });
});

// ─── E. Audit Entry Formatting Tests ─────────────────────────────────────────

describe("Feature 4: Investor Replacement — Audit Trail", () => {
  it("E1: formats status change audit entry correctly", () => {
    const entry = formatReplacementAuditEntry({
      fromStatus: "pending_approval",
      toStatus: "approved",
      notes: "Approved by fund manager",
    });
    expect(entry.fromStatus).toBe("pending_approval");
    expect(entry.toStatus).toBe("approved");
    expect(entry.notes).toBe("Approved by fund manager");
  });

  it("E2: formats rejection audit entry with reason", () => {
    const entry = formatReplacementAuditEntry({
      fromStatus: "pending_approval",
      toStatus: "rejected",
      notes: "Incoming investor failed KYC",
    });
    expect(entry.toStatus).toBe("rejected");
    expect(entry.notes).toMatch(/KYC/i);
  });

  it("E3: audit entry has required fields", () => {
    const entry = formatReplacementAuditEntry({
      fromStatus: "approved",
      toStatus: "docs_sent",
    });
    expect(entry).toHaveProperty("fromStatus");
    expect(entry).toHaveProperty("toStatus");
  });
});
