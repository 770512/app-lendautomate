/**
 * Feature AK: Collections Bulk Reassign Service
 *
 * Pure business-logic helpers for bulk reassigning collection cases
 * to a different team member in a single action.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BulkReassignInput {
  caseIds: number[];
  assignToUserId: number;
}

export interface BulkReassignValidationResult {
  valid: boolean;
  error?: string;
}

export interface CollectionCaseRow {
  id: number;
  tenantId: number;
  assignedTo: number | null;
  status: string;
}

export interface AuditEntry {
  entityType: string;
  entityId: number;
  action: string;
  before: { assignedTo: number | null };
  after: { assignedTo: number };
  performedByUserId: number;
}

export interface BulkReassignResult {
  updated: number;
  skipped: number;
  assigneeName: string;
  message: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_BULK_REASSIGN_CASES = 100;

// ─── validateBulkReassignInput ────────────────────────────────────────────────

export function validateBulkReassignInput(input: BulkReassignInput): BulkReassignValidationResult {
  const { caseIds, assignToUserId } = input;

  if (!caseIds || caseIds.length === 0) {
    return { valid: false, error: "At least one case must be selected for reassignment." };
  }

  if (caseIds.length > MAX_BULK_REASSIGN_CASES) {
    return { valid: false, error: `Cannot reassign more than ${MAX_BULK_REASSIGN_CASES} cases at once.` };
  }

  // Check for duplicates
  const uniqueIds = new Set(caseIds);
  if (uniqueIds.size !== caseIds.length) {
    return { valid: false, error: "Duplicate case IDs detected in the selection." };
  }

  if (!assignToUserId || assignToUserId <= 0) {
    return { valid: false, error: "A valid assignee must be selected." };
  }

  return { valid: true };
}

// ─── buildBulkReassignAuditEntries ────────────────────────────────────────────

export function buildBulkReassignAuditEntries(
  cases: CollectionCaseRow[],
  newAssigneeId: number,
  performedByUserId: number
): AuditEntry[] {
  return cases.map(c => ({
    entityType: "collection_case",
    entityId: c.id,
    action: "bulk_reassign",
    before: { assignedTo: c.assignedTo },
    after: { assignedTo: newAssigneeId },
    performedByUserId,
  }));
}

// ─── computeBulkReassignResult ────────────────────────────────────────────────

export function computeBulkReassignResult(params: {
  requestedIds: number[];
  updatedIds: number[];
  skippedIds: number[];
  newAssigneeName: string;
}): BulkReassignResult {
  const { updatedIds, skippedIds, newAssigneeName } = params;

  const updated = updatedIds.length;
  const skipped = skippedIds.length;

  let message: string;
  if (updated === 0) {
    message = `No cases were reassigned. ${skipped} case(s) were skipped (already closed or not found).`;
  } else if (skipped === 0) {
    message = `${updated} case(s) successfully reassigned to ${newAssigneeName}.`;
  } else {
    message = `${updated} case(s) reassigned to ${newAssigneeName}. ${skipped} case(s) skipped.`;
  }

  return { updated, skipped, assigneeName: newAssigneeName, message };
}
