/**
 * Feature AI: Capital Call Response Deadline Reminder Service
 *
 * Pure business-logic helpers for the nightly cron that emails investors
 * who have not responded to a capital call within a configurable lead-time
 * window before the due date.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CapitalCallRow {
  id: number;
  referenceCode: string;
  dueDate: string; // YYYY-MM-DD
  status: string;
  amountCalled: number;
  loanNumber: string | null;
}

export interface InvestorRow {
  id: number;
  capitalCallId: number;
  investorName: string;
  investorEmail: string | null;
  hasResponded: boolean;
}

export interface DeadlineReminderDigest {
  referenceCode: string;
  totalInvestors: number;
  pendingCount: number;
  emailableCount: number;
}

export interface InvestorDeadlineEmailInput {
  investorName: string;
  referenceCode: string;
  dueDate: string;
  amountCalled: number;
  loanNumber: string | null;
  portalUrl: string;
  lenderName: string;
}

export interface InvestorDeadlineEmail {
  subject: string;
  html: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ACTIVE_STATUSES = new Set(["pending", "partially_funded"]);
const DEFAULT_LEAD_TIME_DAYS = 2;
const MIN_LEAD_TIME_DAYS = 1;
const MAX_LEAD_TIME_DAYS = 30;

// ─── filterCallsNeedingReminder ───────────────────────────────────────────────

/**
 * Returns capital calls whose due date falls within [today, today + leadTimeDays]
 * and whose status is still active (pending or partially_funded).
 */
export function filterCallsNeedingReminder(
  calls: CapitalCallRow[],
  leadTimeDays: number,
  today: Date = new Date()
): CapitalCallRow[] {
  // Use UTC date components to avoid timezone-shift bugs
  const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  // Window is inclusive: [today, today + leadTimeDays] (both endpoints included)
  const windowEndMs = todayMs + leadTimeDays * 86_400_000;

  return calls.filter(call => {
    if (!ACTIVE_STATUSES.has(call.status)) return false;
    const [year, month, day] = call.dueDate.split("-").map(Number);
    const dueDateMs = Date.UTC(year, month - 1, day);
    return dueDateMs >= todayMs && dueDateMs <= windowEndMs;
  });
}

// ─── buildDeadlineReminderDigest ──────────────────────────────────────────────

/**
 * Summarises the investor response state for a given capital call.
 */
export function buildDeadlineReminderDigest(
  investors: InvestorRow[],
  referenceCode: string
): DeadlineReminderDigest {
  const pendingCount = investors.filter(i => !i.hasResponded).length;
  const emailableCount = investors.filter(i => !i.hasResponded && !!i.investorEmail).length;

  return {
    referenceCode,
    totalInvestors: investors.length,
    pendingCount,
    emailableCount,
  };
}

// ─── buildInvestorDeadlineEmail ───────────────────────────────────────────────

/**
 * Builds the reminder email for a single investor.
 */
export function buildInvestorDeadlineEmail(input: InvestorDeadlineEmailInput): InvestorDeadlineEmail {
  const { investorName, referenceCode, dueDate, amountCalled, loanNumber, portalUrl, lenderName } = input;

  const formattedAmount = amountCalled.toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  });

  const subject = `Reminder: Capital Call ${referenceCode} — Response Required`;

  const loanRef = loanNumber ? `<p>Loan Reference: <strong>${loanNumber}</strong></p>` : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /></head>
<body style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:600px;margin:0 auto;padding:24px;">
  <h2 style="color:#1e40af;">Capital Call Reminder</h2>
  <p>Dear <strong>${investorName}</strong>,</p>
  <p>This is a reminder that the following capital call requires your response:</p>
  <table style="border-collapse:collapse;width:100%;margin:16px 0;">
    <tr>
      <td style="padding:8px;border:1px solid #e5e7eb;background:#f9fafb;font-weight:600;">Reference</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${referenceCode}</td>
    </tr>
    <tr>
      <td style="padding:8px;border:1px solid #e5e7eb;background:#f9fafb;font-weight:600;">Amount Called</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${formattedAmount}</td>
    </tr>
    <tr>
      <td style="padding:8px;border:1px solid #e5e7eb;background:#f9fafb;font-weight:600;">Due Date</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${dueDate}</td>
    </tr>
  </table>
  ${loanRef}
  <p>Please submit your response before the due date to avoid delays.</p>
  <p style="margin-top:24px;">
    <a href="${portalUrl}"
       style="background:#1e40af;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">
      View Capital Call &amp; Respond
    </a>
  </p>
  <p style="margin-top:32px;font-size:12px;color:#6b7280;">
    This reminder was sent by ${lenderName}. If you have already responded, please disregard this email.
  </p>
</body>
</html>`.trim();

  return { subject, html };
}

// ─── getCapitalCallLeadTimeDays ───────────────────────────────────────────────

/**
 * Reads the configurable lead-time setting from tenant settings JSON.
 * Falls back to DEFAULT_LEAD_TIME_DAYS (2) when not configured.
 * Clamps the value to [MIN_LEAD_TIME_DAYS, MAX_LEAD_TIME_DAYS].
 */
export function getCapitalCallLeadTimeDays(
  settings: Record<string, unknown> | null | undefined
): number {
  if (!settings) return DEFAULT_LEAD_TIME_DAYS;

  const raw = settings["capitalCallDeadlineReminderDays"];
  if (typeof raw !== "number") return DEFAULT_LEAD_TIME_DAYS;

  return Math.min(MAX_LEAD_TIME_DAYS, Math.max(MIN_LEAD_TIME_DAYS, raw));
}
