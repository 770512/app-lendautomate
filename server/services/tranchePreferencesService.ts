/**
 * tranchePreferencesService — Tranche Investor Notification Preferences
 *
 * Pure business logic for managing per-investor notification preferences.
 * No DB access — all functions are pure and testable in isolation.
 */

export type EmailFormat = "html" | "plain_text";
export type DigestFrequency = "immediate" | "daily" | "weekly" | "off";

export interface TrancheNotificationPreferences {
  paymentReceipts: boolean;
  emailFormat: EmailFormat;
  digestFrequency: DigestFrequency;
  optedOut: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const VALID_EMAIL_FORMATS: EmailFormat[] = ["html", "plain_text"];
const VALID_DIGEST_FREQUENCIES: DigestFrequency[] = ["immediate", "daily", "weekly", "off"];

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the default notification preferences for a new investor.
 */
export function getDefaultPreferences(): TrancheNotificationPreferences {
  return {
    paymentReceipts: true,
    emailFormat: "html",
    digestFrequency: "immediate",
    optedOut: false,
  };
}

/**
 * Validates a full preferences object.
 * Returns { valid, errors[] }.
 */
export function validatePreferences(
  prefs: TrancheNotificationPreferences,
): ValidationResult {
  const errors: string[] = [];

  if (!VALID_EMAIL_FORMATS.includes(prefs.emailFormat)) {
    errors.push("emailFormat must be 'html' or 'plain_text'");
  }

  if (!VALID_DIGEST_FREQUENCIES.includes(prefs.digestFrequency)) {
    errors.push("digestFrequency must be 'immediate', 'daily', 'weekly', or 'off'");
  }

  if (typeof prefs.paymentReceipts !== "boolean") {
    errors.push("paymentReceipts must be a boolean");
  }

  if (typeof prefs.optedOut !== "boolean") {
    errors.push("optedOut must be a boolean");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Merges a partial preferences update into existing preferences.
 * Only the fields present in `update` are changed.
 */
export function mergePreferences(
  existing: TrancheNotificationPreferences,
  update: Partial<TrancheNotificationPreferences>,
): TrancheNotificationPreferences {
  return { ...existing, ...update };
}

/**
 * Determines whether an email should be sent for a given event type,
 * based on the investor's preferences.
 *
 * Rules:
 * - If optedOut is true → suppress
 * - If digestFrequency is 'off' → suppress
 * - If event is 'payment_receipt' and paymentReceipts is false → suppress
 * - Otherwise → send
 */
export function shouldSendEmail(
  prefs: TrancheNotificationPreferences,
  eventType: string,
): boolean {
  if (prefs.optedOut) return false;
  if (prefs.digestFrequency === "off") return false;
  if (eventType === "payment_receipt" && !prefs.paymentReceipts) return false;
  return true;
}

/**
 * Serializes preferences to a JSON string for DB storage.
 */
export function serializePreferences(
  prefs: TrancheNotificationPreferences,
): string {
  return JSON.stringify(prefs);
}

/**
 * Deserializes preferences from a JSON string (from DB).
 * Returns defaults if the input is null, empty, or invalid JSON.
 */
export function deserializePreferences(
  raw: string | null | undefined,
): TrancheNotificationPreferences {
  if (!raw) return getDefaultPreferences();
  try {
    const parsed = JSON.parse(raw) as Partial<TrancheNotificationPreferences>;
    return mergePreferences(getDefaultPreferences(), parsed);
  } catch {
    return getDefaultPreferences();
  }
}
