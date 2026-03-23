/**
 * Feature K: Tranche Capital Call Automation
 * Pure business logic — no DB or external dependencies.
 */

export interface TrancheSnapshot {
  trancheId: number;
  loanId: number;
  tenantId: number;
  committedAmount: number;
  fundedAmount: number;
  investorCount: number;
}

export interface CapitalCallTriggerResult {
  shouldTrigger: boolean;
  shortfall: number;
}

export function detectCapitalCallTrigger(snapshot: TrancheSnapshot): CapitalCallTriggerResult {
  const shortfall = Math.round((snapshot.committedAmount - snapshot.fundedAmount) * 100) / 100;
  if (shortfall <= 0) {
    return { shouldTrigger: false, shortfall: 0 };
  }
  return { shouldTrigger: true, shortfall };
}

// ─── Capital Call Notice ───────────────────────────────────────────────────────

export interface CapitalCallNotice {
  trancheId: number;
  loanId: number;
  tenantId: number;
  amountCalled: number;
  status: "pending" | "partially_funded" | "fully_funded" | "unfunded" | "cancelled";
  dueDate: Date;
  issuedBy: number;
  issuedAt: number;
  referenceCode: string;
}

export interface BuildCapitalCallNoticeInput {
  trancheId: number;
  loanId: number;
  tenantId: number;
  shortfall: number;
  dueDate: Date;
  issuedBy: number;
}

function generateReferenceCode(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CC-${ts}-${rand}`;
}

export function buildCapitalCallNotice(input: BuildCapitalCallNoticeInput): CapitalCallNotice {
  return {
    trancheId: input.trancheId,
    loanId: input.loanId,
    tenantId: input.tenantId,
    amountCalled: input.shortfall,
    status: "pending",
    dueDate: input.dueDate,
    issuedBy: input.issuedBy,
    issuedAt: Date.now(),
    referenceCode: generateReferenceCode(),
  };
}

// ─── Capital Call Response ─────────────────────────────────────────────────────

export interface CapitalCallResponse {
  investorId: number;
  decision: "accepted" | "partial" | "declined";
  amountCommitted: number;
}

export interface CapitalCallSummary {
  totalCommitted: number;
  shortfallRemaining: number;
  status: "fully_funded" | "partially_funded" | "unfunded";
  acceptedCount: number;
  partialCount: number;
  declinedCount: number;
}

export function computeCapitalCallSummary(
  calledAmount: number,
  responses: CapitalCallResponse[],
): CapitalCallSummary {
  let totalCommitted = 0;
  let acceptedCount = 0;
  let partialCount = 0;
  let declinedCount = 0;

  for (const r of responses) {
    if (r.decision === "accepted") {
      totalCommitted += r.amountCommitted;
      acceptedCount++;
    } else if (r.decision === "partial") {
      totalCommitted += r.amountCommitted;
      partialCount++;
    } else {
      declinedCount++;
    }
  }

  totalCommitted = Math.round(totalCommitted * 100) / 100;
  const shortfallRemaining = Math.max(0, Math.round((calledAmount - totalCommitted) * 100) / 100);

  let status: CapitalCallSummary["status"];
  if (totalCommitted >= calledAmount) {
    status = "fully_funded";
  } else if (totalCommitted > 0) {
    status = "partially_funded";
  } else {
    status = "unfunded";
  }

  return { totalCommitted, shortfallRemaining, status, acceptedCount, partialCount, declinedCount };
}

// ─── Validate Response ─────────────────────────────────────────────────────────

export interface ValidateResponseInput {
  decision: "accepted" | "partial" | "declined";
  amountCommitted: number;
  calledAmount: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCapitalCallResponse(input: ValidateResponseInput): ValidationResult {
  const errors: string[] = [];

  if (input.amountCommitted < 0) {
    errors.push("Amount committed cannot be negative.");
  }

  if (input.decision === "declined" && input.amountCommitted !== 0) {
    errors.push("Declined response must have zero amount committed.");
  }

  if (input.decision === "partial" && input.amountCommitted <= 0) {
    errors.push("Partial response must have a positive amount committed.");
  }

  if (input.amountCommitted > input.calledAmount) {
    errors.push("Amount committed cannot exceed the called amount.");
  }

  return { valid: errors.length === 0, errors };
}

// ─── Apply Response ────────────────────────────────────────────────────────────

export interface ApplyResponseInput {
  currentFunded: number;
  decision: "accepted" | "partial" | "declined";
  amountCommitted: number;
}

export interface ApplyResponseResult {
  newFundedAmount: number;
  delta: number;
}

export function applyCapitalCallResponse(input: ApplyResponseInput): ApplyResponseResult {
  if (input.decision === "declined") {
    return { newFundedAmount: input.currentFunded, delta: 0 };
  }
  const delta = input.amountCommitted;
  const newFundedAmount = Math.round((input.currentFunded + delta) * 100) / 100;
  return { newFundedAmount, delta };
}
