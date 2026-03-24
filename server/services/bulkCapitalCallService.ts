/**
 * Feature AF: Bulk Capital Call Issuance
 * Pure service logic — no DB calls, fully unit-testable.
 */

export interface BulkCallTranche {
  id: number;
  trancheLabel: string;
  status: string; // "active" | "paid_off" | "defaulted"
  loanId: number;
  tenantId: number;
}

export interface BulkCallInput {
  loanId: number;
  tenantId: number;
  issuedBy: number;
  amountCalled: number;
  dueDate: string;
  notes?: string | null;
}

export interface BulkCallRecord {
  trancheId: number;
  trancheLabel: string;
  referenceCode: string;
  amountCalled: string;
  dueDate: string;
  notes: string | null;
  status: "pending";
  tenantId: number;
  loanId: number;
  issuedBy: number;
  issuedAt: number;
}

export interface BulkCallValidationResult {
  valid: boolean;
  error?: string;
}

export interface BulkCallSummary {
  created: number;
  skipped: number;
  total: number;
  referenceCodes: string[];
}

// ── Validation ────────────────────────────────────────────────────────────────

export function validateBulkCallInput(
  tranches: BulkCallTranche[],
  input: BulkCallInput
): BulkCallValidationResult {
  if (tranches.length === 0) {
    return { valid: false, error: "No tranches provided for this loan." };
  }
  const activeTranches = tranches.filter(t => t.status === "active");
  if (activeTranches.length === 0) {
    return { valid: false, error: "No active tranches found. Only active tranches can receive a capital call." };
  }
  if (!input.amountCalled || input.amountCalled <= 0) {
    return { valid: false, error: "Amount called must be a positive number." };
  }
  if (!input.dueDate || input.dueDate.trim() === "") {
    return { valid: false, error: "Due date is required for a capital call." };
  }
  return { valid: true };
}

// ── Build Records ─────────────────────────────────────────────────────────────

export function buildBulkCapitalCallRecords(
  tranches: BulkCallTranche[],
  input: BulkCallInput
): BulkCallRecord[] {
  const activeTranches = tranches.filter(t => t.status === "active");
  const now = Date.now();
  return activeTranches.map(tranche => {
    const ts = now.toString(36).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const referenceCode = `CC-${tranche.id}-${ts}-${rand}`;
    return {
      trancheId: tranche.id,
      trancheLabel: tranche.trancheLabel,
      referenceCode,
      amountCalled: String(input.amountCalled),
      dueDate: input.dueDate,
      notes: input.notes ?? null,
      status: "pending" as const,
      tenantId: input.tenantId,
      loanId: input.loanId,
      issuedBy: input.issuedBy,
      issuedAt: now,
    };
  });
}

// ── Summarise Result ──────────────────────────────────────────────────────────

export function summarizeBulkCallResult(
  records: BulkCallRecord[],
  totalTranches: number
): BulkCallSummary {
  return {
    created: records.length,
    skipped: totalTranches - records.length,
    total: totalTranches,
    referenceCodes: records.map(r => r.referenceCode),
  };
}
