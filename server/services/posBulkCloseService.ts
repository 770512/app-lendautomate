/**
 * Feature AM: POS Case Bulk Close Service
 *
 * Pure utility functions for bulk-closing POS cases.
 */

export type PosCloseOutcome = "sold" | "redeemed" | "dismissed";

const VALID_OUTCOMES: PosCloseOutcome[] = ["sold", "redeemed", "dismissed"];
const MAX_BULK_CLOSE = 50;

// ─── validateBulkClosePosInput ────────────────────────────────────────────────

export function validateBulkClosePosInput(input: {
  caseIds: number[];
  outcome: string;
}): { valid: true } | { valid: false; error: string } {
  if (!input.caseIds || input.caseIds.length === 0) {
    return { valid: false, error: "Must select at least 1 case to close." };
  }
  if (input.caseIds.length > MAX_BULK_CLOSE) {
    return { valid: false, error: `Cannot close more than ${MAX_BULK_CLOSE} cases at once.` };
  }
  if (!VALID_OUTCOMES.includes(input.outcome as PosCloseOutcome)) {
    return { valid: false, error: `Invalid outcome. Must be one of: ${VALID_OUTCOMES.join(", ")}.` };
  }
  return { valid: true };
}

// ─── filterEligiblePosCloseCases ──────────────────────────────────────────────

export function filterEligiblePosCloseCases(
  cases: Array<{ id: number; stage: string; outcome: string | null }>,
  requestedIds: number[]
): Array<{ id: number; stage: string; outcome: string | null }> {
  const idSet = new Set(requestedIds);
  // Terminal outcomes — cases already closed
  const TERMINAL_OUTCOMES = new Set(["sold", "redeemed", "dismissed"]);
  return cases.filter(
    (c) => idSet.has(c.id) && !TERMINAL_OUTCOMES.has(c.outcome ?? "")
  );
}

// ─── buildPosClosePayload ─────────────────────────────────────────────────────

export function buildPosClosePayload(outcome: PosCloseOutcome): {
  outcome: PosCloseOutcome;
  stage: string;
  closedAt: number;
} {
  return {
    outcome,
    stage: outcome, // stage mirrors outcome for terminal states
    closedAt: Date.now(),
  };
}

// ─── computeBulkClosePosResult ────────────────────────────────────────────────

export function computeBulkClosePosResult(params: {
  requestedIds: number[];
  closedIds: number[];
  skippedIds: number[];
  outcome: PosCloseOutcome;
}): { closedCount: number; skippedCount: number; message: string } {
  const { closedIds, skippedIds, outcome } = params;
  const closedCount = closedIds.length;
  const skippedCount = skippedIds.length;
  const caseWord = closedCount === 1 ? "case" : "cases";
  const message =
    closedCount > 0
      ? `${closedCount} ${caseWord} marked as ${outcome}.${skippedCount > 0 ? ` ${skippedCount} already-closed case(s) skipped.` : ""}`
      : `No cases were closed — all ${skippedCount} selected case(s) were already closed.`;
  return { closedCount, skippedCount, message };
}
