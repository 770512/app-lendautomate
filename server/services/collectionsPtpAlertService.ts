/**
 * Feature AN: Collections Overdue PTP Escalation Alert Service
 *
 * Pure utility functions for the overdue PTP escalation alert feature.
 */

export const PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD = 3;
const MIN_THRESHOLD = 1;
const MAX_THRESHOLD = 100;

// ─── validatePtpOverdueAlertThreshold ────────────────────────────────────────

export function validatePtpOverdueAlertThreshold(
  value: number
): { valid: true } | { valid: false; error: string } {
  if (typeof value !== "number" || isNaN(value)) {
    return { valid: false, error: "Value must be a number." };
  }
  if (!Number.isInteger(value)) {
    return { valid: false, error: "Value must be an integer." };
  }
  if (value < MIN_THRESHOLD) {
    return { valid: false, error: `Value must be at least ${MIN_THRESHOLD}.` };
  }
  if (value > MAX_THRESHOLD) {
    return { valid: false, error: `Value must be at most ${MAX_THRESHOLD}.` };
  }
  return { valid: true };
}

// ─── shouldShowPtpOverdueAlert ────────────────────────────────────────────────

export function shouldShowPtpOverdueAlert(
  overdueCount: number,
  threshold: number
): boolean {
  return overdueCount >= threshold && overdueCount > 0;
}

// ─── buildPtpOverdueAlertMessage ──────────────────────────────────────────────

export function buildPtpOverdueAlertMessage(overdueCount: number): string {
  const caseWord = overdueCount === 1 ? "case" : "cases";
  return `${overdueCount} PTP ${caseWord} overdue — review and escalate to prevent further delinquency.`;
}

// ─── readPtpOverdueAlertThreshold ─────────────────────────────────────────────

export function readPtpOverdueAlertThreshold(
  row: Record<string, unknown> | null | undefined
): number {
  if (!row) return PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD;
  const val = row["ptpOverdueAlertThreshold"];
  if (typeof val !== "number" || isNaN(val)) return PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD;
  return Math.max(MIN_THRESHOLD, Math.round(val));
}
