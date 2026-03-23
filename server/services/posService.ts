/**
 * Feature 6: Power of Sale / Foreclosure Module — Pure Business Logic Service
 *
 * All functions are pure (no DB calls) for easy TDD.
 * DB operations live in the tRPC router (server/routers/pos.ts).
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type PosStage =
  | "notice_of_default"
  | "demand_letter"
  | "legal_filing"
  | "court_proceedings"
  | "sale_scheduled"
  | "sold"
  | "redeemed"
  | "dismissed";

export type CaseType = "power_of_sale" | "foreclosure" | "deed_in_lieu";

export interface StageTransitionResult {
  valid: boolean;
  reason?: string;
}

export interface RecoveryAnalysis {
  netRecovery: number;
  surplus: number;
  shortfall: number;
  fullRecovery: boolean;
  recoveryRate: number; // percentage 0-100
}

export interface JurisdictionDefaults {
  caseType: CaseType;
  redemptionPeriodDays: number;
  defaultMilestones: string[];
}

// ─── Stage Ordering ───────────────────────────────────────────────────────────

const STAGE_ORDER: PosStage[] = [
  "notice_of_default",
  "demand_letter",
  "legal_filing",
  "court_proceedings",
  "sale_scheduled",
  "sold",
];

const TERMINAL_STAGES: PosStage[] = ["sold", "redeemed", "dismissed"];

const TERMINAL_OUTCOMES: string[] = ["sold", "redeemed", "dismissed"];

// ─── A. Stage Transition Validation ──────────────────────────────────────────

/**
 * Validates whether a stage transition is allowed.
 * Rules:
 * - Terminal stages (sold, redeemed, dismissed) cannot transition to anything.
 * - Any active stage can transition to redeemed or dismissed.
 * - Forward transitions along the main pipeline are allowed.
 * - Backward transitions are not allowed.
 */
export function validateStageTransition(
  currentStage: PosStage,
  targetStage: PosStage
): StageTransitionResult {
  // Terminal stages cannot transition
  if (TERMINAL_STAGES.includes(currentStage)) {
    return {
      valid: false,
      reason: `Cannot transition from terminal stage "${currentStage}".`,
    };
  }

  // Any active stage can go to redeemed or dismissed
  if (targetStage === "redeemed" || targetStage === "dismissed") {
    return { valid: true };
  }

  // Forward transitions along main pipeline
  const currentIdx = STAGE_ORDER.indexOf(currentStage);
  const targetIdx = STAGE_ORDER.indexOf(targetStage);

  if (currentIdx === -1 || targetIdx === -1) {
    return { valid: false, reason: `Unknown stage: "${currentStage}" or "${targetStage}".` };
  }

  if (targetIdx <= currentIdx) {
    return {
      valid: false,
      reason: `Backward transition from "${currentStage}" to "${targetStage}" is not allowed.`,
    };
  }

  return { valid: true };
}

// ─── B. Redemption Deadline Calculation ──────────────────────────────────────

/**
 * Calculates the redemption deadline by adding redemptionPeriodDays to the notice date.
 */
export function calculateRedemptionDeadline(
  noticeOfDefaultDate: Date,
  redemptionPeriodDays: number
): Date {
  const deadline = new Date(noticeOfDefaultDate);
  deadline.setDate(deadline.getDate() + redemptionPeriodDays);
  return deadline;
}

// ─── C. Recovery Analysis ─────────────────────────────────────────────────────

/**
 * Calculates net recovery, surplus/shortfall, and recovery rate.
 */
export function calculateNetRecovery(input: {
  salePrice: number;
  legalCosts: number;
  totalOutstanding: number;
}): RecoveryAnalysis {
  const { salePrice, legalCosts, totalOutstanding } = input;

  const netRecovery = round2(salePrice - legalCosts);
  const diff = round2(netRecovery - totalOutstanding);

  const surplus = diff > 0 ? diff : 0;
  const shortfall = diff < 0 ? Math.abs(diff) : 0;
  const fullRecovery = netRecovery >= totalOutstanding;
  const recoveryRate = totalOutstanding > 0
    ? round2((netRecovery / totalOutstanding) * 100)
    : 100;

  return { netRecovery, surplus, shortfall, fullRecovery, recoveryRate };
}

// ─── D. Required Milestones per Stage ────────────────────────────────────────

const STAGE_MILESTONES: Record<PosStage, string[]> = {
  notice_of_default: ["Notice of Default Issued", "Borrower Notified"],
  demand_letter: ["Demand Letter Sent", "Cure Period Started"],
  legal_filing: ["Statement of Claim Filed", "Legal Counsel Retained"],
  court_proceedings: ["Court Date Scheduled", "Affidavit of Default Filed"],
  sale_scheduled: ["Sale Notice Published", "Sale Date Confirmed"],
  sold: ["Sale Completed", "Proceeds Received"],
  redeemed: ["Redemption Payment Received", "Case Closed – Redeemed"],
  dismissed: ["Case Dismissed", "Loan Reinstated or Resolved"],
};

/**
 * Returns the list of required milestones for a given POS stage.
 */
export function getRequiredMilestonesForStage(stage: PosStage): string[] {
  return STAGE_MILESTONES[stage] ?? [];
}

// ─── E. Jurisdiction Defaults ─────────────────────────────────────────────────

/**
 * Returns jurisdiction-specific defaults for a POS/Foreclosure case.
 *
 * Canadian provinces:
 * - Ontario: Power of Sale, 35-day redemption
 * - British Columbia: Court Order Sale, 6-month redemption (~180 days)
 * - Alberta: Foreclosure (judicial sale), 6-month redemption
 * - Manitoba/Saskatchewan: Foreclosure, 6-month redemption
 *
 * US states: Foreclosure, 90+ days depending on state
 */
export function getJurisdictionDefaults(
  jurisdiction: "CA" | "US",
  province?: string
): JurisdictionDefaults {
  if (jurisdiction === "US") {
    return {
      caseType: "foreclosure",
      redemptionPeriodDays: 90,
      defaultMilestones: ["Notice of Default Filed", "Lis Pendens Filed"],
    };
  }

  // Canadian provinces
  const prov = (province ?? "").toLowerCase();

  if (prov.includes("ontario")) {
    return {
      caseType: "power_of_sale",
      redemptionPeriodDays: 35,
      defaultMilestones: ["Notice of Sale Issued", "Redemption Period Started"],
    };
  }

  if (prov.includes("british columbia") || prov.includes("bc")) {
    return {
      caseType: "power_of_sale",
      redemptionPeriodDays: 180,
      defaultMilestones: ["Petition Filed", "Order Nisi Granted"],
    };
  }

  if (prov.includes("alberta")) {
    return {
      caseType: "foreclosure",
      redemptionPeriodDays: 180,
      defaultMilestones: ["Statement of Claim Filed", "Redemption Period Started"],
    };
  }

  // Default Canadian: Power of Sale, 35 days
  return {
    caseType: "power_of_sale",
    redemptionPeriodDays: 35,
    defaultMilestones: ["Notice of Default Issued"],
  };
}

// ─── F. Outcome Validation ────────────────────────────────────────────────────

/**
 * Validates whether an outcome is appropriate for a given stage.
 */
export function isValidOutcome(stage: PosStage, outcome: string): boolean {
  if (outcome === "in_progress") {
    return !TERMINAL_STAGES.includes(stage);
  }

  if (TERMINAL_OUTCOMES.includes(outcome)) {
    // Terminal outcomes only valid on matching terminal stages
    return stage === outcome;
  }

  return false;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
