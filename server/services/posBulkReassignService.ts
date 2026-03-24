/**
 * Feature AS — POS Case Bulk Reassign
 * Pure business logic for validating and processing bulk reassignment of POS cases.
 */

export interface PosBulkReassignInput {
  caseIds: number[];
  assignToUserId: number;
}

export interface PosBulkReassignValidationResult {
  valid: boolean;
  error?: string;
}

export function validatePosBulkReassignInput(
  input: PosBulkReassignInput
): PosBulkReassignValidationResult {
  if (!input.caseIds || input.caseIds.length === 0) {
    return { valid: false, error: "Must select at least one case to reassign." };
  }
  if (input.caseIds.length > 100) {
    return { valid: false, error: "Cannot reassign more than 100 cases at once." };
  }
  if (!input.assignToUserId || input.assignToUserId <= 0) {
    return { valid: false, error: "assignToUserId must be a positive integer." };
  }
  return { valid: true };
}

export interface PosBulkReassignAuditEntryInput {
  caseIds: number[];
  assignToUserId: number;
  assigneeName: string;
  tenantId: number;
  actorId: number;
}

export interface PosBulkReassignAuditEntry {
  caseId: number;
  tenantId: number;
  actorId: number;
  note: string;
  createdAt: Date;
}

export function buildPosBulkReassignAuditEntries(
  input: PosBulkReassignAuditEntryInput
): PosBulkReassignAuditEntry[] {
  const now = new Date();
  return input.caseIds.map((caseId) => ({
    caseId,
    tenantId: input.tenantId,
    actorId: input.actorId,
    note: `Case bulk-reassigned to ${input.assigneeName}.`,
    createdAt: now,
  }));
}

export interface PosBulkReassignResultInput {
  caseIds: number[];
  assigneeName: string;
}

export interface PosBulkReassignResult {
  reassignedCount: number;
  assigneeName: string;
  message: string;
}

export function computePosBulkReassignResult(
  input: PosBulkReassignResultInput
): PosBulkReassignResult {
  const count = input.caseIds.length;
  return {
    reassignedCount: count,
    assigneeName: input.assigneeName,
    message: `${count} case${count !== 1 ? "s" : ""} reassigned to ${input.assigneeName}.`,
  };
}
