/**
 * Feature AL: Capital Call Lead-Time Setting Service
 *
 * Pure utility functions for managing the capitalCallDeadlineReminderDays
 * tenant setting — validation, patch building, and reading.
 */

export const CAPITAL_CALL_LEAD_TIME_DEFAULT = 2;
const MIN_DAYS = 1;
const MAX_DAYS = 30;

// ─── validateCapitalCallLeadTimeSetting ───────────────────────────────────────

export function validateCapitalCallLeadTimeSetting(
  value: number
): { valid: true } | { valid: false; error: string } {
  if (typeof value !== "number" || isNaN(value)) {
    return { valid: false, error: "Value must be a number." };
  }
  if (!Number.isInteger(value)) {
    return { valid: false, error: "Value must be an integer." };
  }
  if (value < MIN_DAYS) {
    return { valid: false, error: `Value must be at least ${MIN_DAYS} day.` };
  }
  if (value > MAX_DAYS) {
    return { valid: false, error: `Value must be at most ${MAX_DAYS} days.` };
  }
  return { valid: true };
}

// ─── buildCapitalCallLeadTimeSettingPatch ─────────────────────────────────────

export function buildCapitalCallLeadTimeSettingPatch(
  value: number
): { capitalCallDeadlineReminderDays: number } {
  const rounded = Math.round(value);
  const clamped = Math.max(MIN_DAYS, Math.min(MAX_DAYS, rounded));
  return { capitalCallDeadlineReminderDays: clamped };
}

// ─── readCapitalCallLeadTimeSetting ───────────────────────────────────────────

export function readCapitalCallLeadTimeSetting(
  row: Record<string, unknown> | null | undefined
): number {
  if (!row) return CAPITAL_CALL_LEAD_TIME_DEFAULT;
  const val = row["capitalCallDeadlineReminderDays"];
  if (typeof val !== "number" || isNaN(val)) return CAPITAL_CALL_LEAD_TIME_DEFAULT;
  const clamped = Math.max(MIN_DAYS, Math.round(val));
  return clamped;
}
