/**
 * Feature 4: Investor Replacement Mid-Deal — Pure Business Logic Service
 *
 * All functions are pure (no DB calls) for easy TDD.
 * DB operations live in the tRPC router (server/routers/investorReplacements.ts).
 */

export type ReplacementStatus =
  | "pending_approval"
  | "approved"
  | "docs_sent"
  | "docs_signed"
  | "completed"
  | "rejected"
  | "cancelled";

// ─── State Machine ────────────────────────────────────────────────────────────

const TRANSITIONS: Record<ReplacementStatus, ReplacementStatus[]> = {
  pending_approval: ["approved", "rejected", "cancelled"],
  approved: ["docs_sent", "cancelled"],
  docs_sent: ["docs_signed", "cancelled"],
  docs_signed: ["completed", "cancelled"],
  completed: [],
  rejected: [],
  cancelled: [],
};

const TERMINAL_STATUSES: ReplacementStatus[] = ["completed", "rejected", "cancelled"];

export function getNextReplacementStatuses(current: ReplacementStatus): ReplacementStatus[] {
  return TRANSITIONS[current] ?? [];
}

export function isTerminalStatus(status: ReplacementStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

// ─── Validation ───────────────────────────────────────────────────────────────

export interface ReplacementValidationInput {
  exitingInvestorId: number;
  incomingInvestorId: number;
  transferAmount: number;
  totalPositionAmount: number;
  effectiveDate: Date;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateInvestorReplacement(
  input: ReplacementValidationInput
): ValidationResult {
  const { exitingInvestorId, incomingInvestorId, transferAmount, totalPositionAmount, effectiveDate } = input;

  // Same investor check
  if (exitingInvestorId === incomingInvestorId) {
    return { valid: false, reason: "Exiting and incoming investor cannot be the same investor." };
  }

  // Transfer amount must be positive
  if (transferAmount <= 0) {
    return { valid: false, reason: "Transfer amount must be greater than zero." };
  }

  // Transfer cannot exceed total position
  if (transferAmount > totalPositionAmount) {
    return {
      valid: false,
      reason: `Transfer amount ($${transferAmount.toLocaleString()}) cannot exceed total position ($${totalPositionAmount.toLocaleString()}).`,
    };
  }

  // Effective date cannot be in the past
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const effective = new Date(effectiveDate);
  effective.setHours(0, 0, 0, 0);

  if (effective < today) {
    return { valid: false, reason: "Effective date cannot be in the past." };
  }

  return { valid: true };
}

// ─── Transfer Calculations ────────────────────────────────────────────────────

/**
 * Returns the percentage of the total position being transferred (0-100).
 */
export function calculateTransferPct(transferAmount: number, totalPositionAmount: number): number {
  if (totalPositionAmount === 0) return 0;
  return (transferAmount / totalPositionAmount) * 100;
}

// ─── Approval Authorization ───────────────────────────────────────────────────

export interface ApprovalCheckInput {
  userRole: "user" | "admin" | "super_admin";
  status: ReplacementStatus;
}

export function canApproveReplacement(input: ApprovalCheckInput): boolean {
  const { userRole, status } = input;

  // Only admins can approve
  if (userRole !== "admin" && userRole !== "super_admin") return false;

  // Can only approve when status is pending_approval
  if (status !== "pending_approval") return false;

  return true;
}

// ─── Audit Trail ─────────────────────────────────────────────────────────────

export interface AuditEntryInput {
  fromStatus?: ReplacementStatus | string;
  toStatus: ReplacementStatus | string;
  notes?: string;
}

export interface AuditEntry {
  fromStatus?: string;
  toStatus: string;
  notes?: string;
}

export function formatReplacementAuditEntry(input: AuditEntryInput): AuditEntry {
  return {
    fromStatus: input.fromStatus,
    toStatus: input.toStatus,
    notes: input.notes,
  };
}
