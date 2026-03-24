/**
 * Feature AV: Collections Bulk Close
 * Computes which collection cases can be closed, which must be skipped
 * (already closed/resolved/terminal), and which are not found.
 */

export interface BulkCollectionsCloseInput {
  caseIds: number[];
  resolution: string;
}

export interface ClosedCaseResult {
  id: number;
  loanId: number;
  resolution: string;
}

export interface SkippedCaseResult {
  id: number;
  reason: string;
}

export interface ErrorCaseResult {
  id: number;
  reason: string;
}

export interface BulkCollectionsCloseResult {
  closed: ClosedCaseResult[];
  skipped: SkippedCaseResult[];
  errors: ErrorCaseResult[];
  closedCount: number;
  skippedCount: number;
  errorCount: number;
}

interface CollectionCase {
  id: number;
  status: string;
  loanId: number;
  tenantId?: number;
}

// Statuses that are already terminal — cannot be closed again
const TERMINAL_STATUSES = new Set(["closed", "resolved", "charge_off"]);

// Statuses that are eligible for bulk close
const CLOSEABLE_STATUSES = new Set(["open", "in_progress", "promise_to_pay", "legal"]);

/**
 * Pure computation — no DB calls. Takes the already-fetched cases and the
 * input, returns a result summary that the router can use to perform DB writes.
 */
export function computeBulkCollectionsClose(
  cases: CollectionCase[],
  input: BulkCollectionsCloseInput
): BulkCollectionsCloseResult {
  const caseMap = new Map(cases.map((c) => [c.id, c]));

  const closed: ClosedCaseResult[] = [];
  const skipped: SkippedCaseResult[] = [];
  const errors: ErrorCaseResult[] = [];

  for (const id of input.caseIds) {
    const collCase = caseMap.get(id);
    if (!collCase) {
      errors.push({ id, reason: "Case not found" });
      continue;
    }

    if (TERMINAL_STATUSES.has(collCase.status)) {
      skipped.push({
        id,
        reason: `Status "${collCase.status}" is terminal — case cannot be closed again`,
      });
      continue;
    }

    if (!CLOSEABLE_STATUSES.has(collCase.status)) {
      skipped.push({
        id,
        reason: `Status "${collCase.status}" is not eligible for bulk close`,
      });
      continue;
    }

    closed.push({
      id,
      loanId: collCase.loanId,
      resolution: input.resolution,
    });
  }

  return {
    closed,
    skipped,
    errors,
    closedCount: closed.length,
    skippedCount: skipped.length,
    errorCount: errors.length,
  };
}
