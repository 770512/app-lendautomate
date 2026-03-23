/**
 * collectionsEscalationService — pure business logic for Collections → POS escalation.
 *
 * No DB calls here — all side-effects live in the cron / tRPC router.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface EscalationRule {
  posEscalationDpd: number | null;
  posEscalationEnabled: boolean;
  requireNoActivePtp: boolean;
  requireLegalStage: boolean;
}

export interface EscalationEligibilityInput {
  currentDpd: number;
  posEscalationDpd: number | null;
  existingPosCase: boolean;
  caseStatus: string;
}

export interface EscalationRuleInput {
  currentDpd: number;
  hasActivePtp: boolean;
  currentStage: string;
  existingPosCase: boolean;
}

export interface EscalationRuleResult {
  shouldEscalate: boolean;
  reason: string;
}

// ─── Terminal / non-escalatable statuses ──────────────────────────────────────
const NON_ESCALATABLE_STATUSES = new Set([
  "resolved",
  "closed",
  "charge_off",
]);

// ─── Legal stages that qualify as "legal stage" ───────────────────────────────
const LEGAL_STAGES = new Set([
  "legal_referral",
  "charge_off",
]);

// ─── shouldEscalateToPOS ──────────────────────────────────────────────────────
/**
 * Simple eligibility check: does this case qualify for POS escalation?
 * Does NOT evaluate the full strategy rule — use evaluateEscalationRule for that.
 */
export function shouldEscalateToPOS(input: EscalationEligibilityInput): boolean {
  if (input.posEscalationDpd === null || input.posEscalationDpd === undefined) return false;
  if (input.existingPosCase) return false;
  if (NON_ESCALATABLE_STATUSES.has(input.caseStatus)) return false;
  return input.currentDpd >= input.posEscalationDpd;
}

// ─── evaluateEscalationRule ───────────────────────────────────────────────────
/**
 * Full rule evaluation including optional guards (PTP, legal stage).
 */
export function evaluateEscalationRule(
  rule: EscalationRule,
  input: EscalationRuleInput,
): EscalationRuleResult {
  if (!rule.posEscalationEnabled) {
    return { shouldEscalate: false, reason: "POS escalation is disabled for this strategy" };
  }

  if (input.existingPosCase) {
    return { shouldEscalate: false, reason: "A POS case already exists for this loan" };
  }

  if (rule.posEscalationDpd === null || rule.posEscalationDpd === undefined) {
    return { shouldEscalate: false, reason: "No POS escalation DPD threshold configured" };
  }

  if (input.currentDpd < rule.posEscalationDpd) {
    return {
      shouldEscalate: false,
      reason: `DPD ${input.currentDpd} is below threshold ${rule.posEscalationDpd}`,
    };
  }

  if (rule.requireNoActivePtp && input.hasActivePtp) {
    return {
      shouldEscalate: false,
      reason: "Active promise-to-pay prevents POS escalation",
    };
  }

  if (rule.requireLegalStage && !LEGAL_STAGES.has(input.currentStage)) {
    return {
      shouldEscalate: false,
      reason: `Case must be at legal referral stage to escalate (current: ${input.currentStage})`,
    };
  }

  return {
    shouldEscalate: true,
    reason: `DPD ${input.currentDpd} >= threshold ${rule.posEscalationDpd} — escalating to POS`,
  };
}

// ─── buildPosEscalationPayload ────────────────────────────────────────────────
type CollectionCaseRow = {
  id: number;
  loanId: number;
  tenantId: number;
  currentDpd: number;
  totalOwed?: string | null;
  notes?: string | null;
};

export interface PosEscalationPayload {
  loanId: number;
  caseType: "power_of_sale" | "foreclosure" | "deed_in_lieu";
  jurisdiction: "CA" | "US";
  noticeOfDefaultDate: string;
  redemptionPeriodDays: number;
  totalOutstanding?: number;
  notes: string;
}

/**
 * Builds the create-POS-case payload from a collection case row.
 */
export function buildPosEscalationPayload(
  collectionCase: CollectionCaseRow,
): PosEscalationPayload {
  const today = new Date().toISOString().split("T")[0];
  const totalOutstanding = collectionCase.totalOwed
    ? parseFloat(String(collectionCase.totalOwed))
    : undefined;

  const notes = [
    `Auto-escalated from Collections (Case #${collectionCase.id}).`,
    `DPD at escalation: ${collectionCase.currentDpd}.`,
    collectionCase.notes ? `Collections notes: ${collectionCase.notes}` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    loanId: collectionCase.loanId,
    caseType: "power_of_sale",
    jurisdiction: "CA",
    noticeOfDefaultDate: today,
    redemptionPeriodDays: 35,
    totalOutstanding,
    notes,
  };
}

// ─── isEscalationDue ──────────────────────────────────────────────────────────
/**
 * Returns true if enough time has passed since the last escalation attempt
 * (prevents duplicate POS cases from being opened on the same day).
 * Cooldown: 24 hours.
 */
export function isEscalationDue(lastEscalatedAt: Date | null | undefined): boolean {
  if (!lastEscalatedAt) return true;
  const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
  return Date.now() - lastEscalatedAt.getTime() > COOLDOWN_MS;
}
