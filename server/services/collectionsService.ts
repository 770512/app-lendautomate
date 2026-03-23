/**
 * Collections Service — Pure Business Logic
 *
 * All functions are stateless and testable without DB access.
 * DB writes happen in the cron engine and router, not here.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export type CollectionStage = "soft_reminder" | "formal_notice" | "legal_referral" | "charge_off";

export type DpdMilestone = {
  softReminderDpd: number;
  formalNoticeDpd: number;
  legalReferralDpd: number;
  chargeOffDpd: number;
};

export type PtpStatus = "pending" | "kept" | "broken" | "partial";

// ── DPD Calculation ───────────────────────────────────────────────────────────

/**
 * Calculate days past due between a due date and a reference date (typically today).
 * Returns 0 if the due date is in the future.
 */
export function calculateDpd(dueDate: Date, referenceDate: Date): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  // Normalize both dates to midnight UTC to avoid timezone drift
  const due = new Date(dueDate);
  due.setUTCHours(0, 0, 0, 0);
  const ref = new Date(referenceDate);
  ref.setUTCHours(0, 0, 0, 0);
  const diff = Math.round((ref.getTime() - due.getTime()) / msPerDay);
  return Math.max(0, diff);
}

// ── Stage Determination ───────────────────────────────────────────────────────

/**
 * Determine the collection stage based on DPD and tenant thresholds.
 * Returns null if DPD is below the soft reminder threshold (not yet in collections).
 */
export function determineCollectionStage(
  dpd: number,
  thresholds: DpdMilestone
): CollectionStage | null {
  if (dpd < thresholds.softReminderDpd) return null;
  if (dpd < thresholds.formalNoticeDpd) return "soft_reminder";
  if (dpd < thresholds.legalReferralDpd) return "formal_notice";
  if (dpd < thresholds.chargeOffDpd) return "legal_referral";
  return "charge_off";
}

// ── Stage Escalation ──────────────────────────────────────────────────────────

const STAGE_ORDER: CollectionStage[] = [
  "soft_reminder",
  "formal_notice",
  "legal_referral",
  "charge_off",
];

/**
 * Check if a case should escalate to the next stage based on current DPD.
 */
export function shouldEscalateStage(
  currentStage: CollectionStage,
  dpd: number,
  thresholds: DpdMilestone
): boolean {
  if (currentStage === "charge_off") return false;
  const targetStage = determineCollectionStage(dpd, thresholds);
  if (!targetStage) return false;
  const currentIdx = STAGE_ORDER.indexOf(currentStage);
  const targetIdx = STAGE_ORDER.indexOf(targetStage);
  return targetIdx > currentIdx;
}

// ── Priority Scoring ──────────────────────────────────────────────────────────

/**
 * Score a collection case for agent work queue prioritization.
 * Higher score = higher priority.
 *
 * Formula:
 *  - DPD weight: dpd * 2 (max ~240 for 120 DPD)
 *  - Balance weight: log10(totalOwed + 1) * 10 (max ~60 for $1M)
 *  - PTP discount: -20 if active PTP (being managed)
 */
export function scoreCollectionPriority(params: {
  dpd: number;
  totalOwed: number;
  hasActivePtp: boolean;
}): number {
  const dpdScore = params.dpd * 2;
  const balanceScore = Math.log10(params.totalOwed + 1) * 10;
  const ptpDiscount = params.hasActivePtp ? -20 : 0;
  return Math.max(0, dpdScore + balanceScore + ptpDiscount);
}

// ── Promise-to-Pay Validation ─────────────────────────────────────────────────

/**
 * Validate a new promise-to-pay before creation.
 */
export function validatePromiseToPay(params: {
  promisedDate: Date;
  promisedAmount: number;
  totalOwed: number;
}): { valid: boolean; reason?: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const promisedDay = new Date(params.promisedDate);
  promisedDay.setHours(0, 0, 0, 0);

  if (promisedDay < today) {
    return { valid: false, reason: "Promised date cannot be in the past" };
  }
  if (params.promisedAmount <= 0) {
    return { valid: false, reason: "Promised amount must be greater than zero" };
  }
  if (params.promisedAmount > params.totalOwed) {
    return { valid: false, reason: "Promised amount cannot exceed total owed" };
  }
  return { valid: true };
}

// ── Promise Broken Detection ──────────────────────────────────────────────────

/**
 * Determine if a promise-to-pay has been broken (past due and still pending).
 */
export function isPromiseBroken(ptp: { status: PtpStatus; promisedDate: Date }): boolean {
  if (ptp.status === "broken") return true;
  if (ptp.status !== "pending") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const promisedDay = new Date(ptp.promisedDate);
  promisedDay.setHours(0, 0, 0, 0);
  return promisedDay < today;
}

// ── Collection Metrics ────────────────────────────────────────────────────────

/**
 * Calculate collection performance metrics for a case.
 */
export function calculateCollectionMetrics(params: {
  totalOwed: number;
  totalCollected: number;
}): {
  recoveryRate: number;
  outstandingBalance: number;
} {
  const recoveryRate =
    params.totalOwed > 0
      ? Math.min(100, (params.totalCollected / params.totalOwed) * 100)
      : 0;
  return {
    recoveryRate,
    outstandingBalance: Math.max(0, params.totalOwed - params.totalCollected),
  };
}

// ── Activity Formatting ───────────────────────────────────────────────────────

type ActivityType =
  | "note"
  | "call"
  | "email"
  | "sms"
  | "letter"
  | "legal_action"
  | "payment_received"
  | "promise_created"
  | "stage_change"
  | "case_opened"
  | "case_closed";

/**
 * Format a collection activity record for insertion.
 */
export function formatCollectionActivity(
  activityType: ActivityType,
  description: string,
  meta?: {
    fromStage?: string;
    toStage?: string;
    amount?: number;
    date?: Date;
  }
): { activityType: ActivityType; description: string } {
  let finalDescription = description;

  if (activityType === "stage_change" && meta?.fromStage && meta?.toStage) {
    finalDescription = `Stage escalated from ${meta.fromStage} to ${meta.toStage}`;
  } else if (activityType === "promise_created" && meta?.amount !== undefined && meta?.date) {
    const dateStr = meta.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    finalDescription = `Promise to pay $${meta.amount.toFixed(2)} by ${dateStr}`;
  }

  return { activityType, description: finalDescription };
}

// ── Next Escalation Date ──────────────────────────────────────────────────────

/**
 * Calculate the date when the next stage escalation will occur.
 * Returns null if already at charge_off (no further escalation).
 */
export function getNextEscalationDate(
  currentStage: CollectionStage,
  dueDate: Date,
  thresholds: DpdMilestone
): Date | null {
  if (currentStage === "charge_off") return null;

  const nextThresholdDpd: Record<CollectionStage, number | null> = {
    soft_reminder: thresholds.formalNoticeDpd,
    formal_notice: thresholds.legalReferralDpd,
    legal_referral: thresholds.chargeOffDpd,
    charge_off: null,
  };

  const nextDpd = nextThresholdDpd[currentStage];
  if (nextDpd === null) return null;

  const escalationDate = new Date(dueDate);
  escalationDate.setDate(escalationDate.getDate() + nextDpd);
  return escalationDate;
}

// ── Cron Engine Helpers ───────────────────────────────────────────────────────

/**
 * Determine if a collection case should be opened for a loan.
 */
export function shouldOpenCase(params: {
  dpd: number;
  hasCaseOpen: boolean;
}): boolean {
  return params.dpd >= 1 && !params.hasCaseOpen;
}

/**
 * Determine if an open collection case should be auto-closed.
 * Only auto-closes non-legal cases when DPD drops to 0.
 */
export function shouldCloseCase(params: {
  dpd: number;
  caseStatus: string;
}): boolean {
  if (params.dpd > 0) return false;
  // Legal cases require manual resolution
  if (params.caseStatus === "legal" || params.caseStatus === "charge_off") return false;
  return true;
}
