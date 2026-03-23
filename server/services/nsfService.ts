/**
 * NSF Service — Non-Sufficient Funds handling
 *
 * Pure business logic extracted for testability and reuse.
 * All DB writes happen in the router/webhook handler, not here.
 */

export type NsfStatus =
  | "pending"
  | "fee_assessed"
  | "re_presented"
  | "resolved"
  | "waived"
  | "charged_off";

export type NsfTransition =
  | "assess_fee"
  | "schedule_re_presentation"
  | "mark_resolved"
  | "waive_fee"
  | "charge_off";

// ── Fee calculation ───────────────────────────────────────────────────────────

export function calculateNsfFee(feeAmount: number, maxPerYear: number, currentYearCount: number): number {
  if (currentYearCount >= maxPerYear) return 0;
  return feeAmount;
}

export function isNsfCapReached(maxPerYear: number, currentYearCount: number): boolean {
  return currentYearCount >= maxPerYear;
}

// ── Re-presentation scheduling ────────────────────────────────────────────────

const RE_PRESENT_DAYS: Record<number, number> = { 1: 5, 2: 10 };

export function scheduleRePresentation(failedAt: Date, attempt: number): Date | null {
  const days = RE_PRESENT_DAYS[attempt];
  if (!days) return null;
  const d = new Date(failedAt);
  d.setDate(d.getDate() + days);
  return d;
}

export function canRePresent(attempt: number): boolean {
  return attempt < 3;
}

// ── Status state machine ──────────────────────────────────────────────────────

const TRANSITIONS: Record<NsfStatus, Partial<Record<NsfTransition, NsfStatus>>> = {
  pending: {
    assess_fee: "fee_assessed",
    waive_fee: "waived",
  },
  fee_assessed: {
    schedule_re_presentation: "re_presented",
    waive_fee: "waived",
    charge_off: "charged_off",
  },
  re_presented: {
    mark_resolved: "resolved",
    charge_off: "charged_off",
  },
  resolved: {},
  waived: {},
  charged_off: {},
};

export function transitionNsfStatus(
  current: NsfStatus,
  action: NsfTransition
): NsfStatus | null {
  return TRANSITIONS[current]?.[action] ?? null;
}

// ── Annual counter reset ──────────────────────────────────────────────────────

export function shouldResetAnnualCounter(lastResetYear: number, currentYear: number): boolean {
  return currentYear > lastResetYear;
}

export function getResetCounter(currentCount: number, lastResetYear: number, currentYear: number): number {
  return shouldResetAnnualCounter(lastResetYear, currentYear) ? 0 : currentCount;
}

// ── Fee waiver authorization ──────────────────────────────────────────────────

export interface WaiveFeeResult {
  allowed: boolean;
  reason?: string;
}

export function canWaiveFee(
  status: NsfStatus,
  feeWaived: boolean,
  requestedByRole: string
): WaiveFeeResult {
  if (feeWaived) {
    return { allowed: false, reason: "Fee has already been waived" };
  }
  if (status === "resolved" || status === "charged_off") {
    return { allowed: false, reason: "Cannot waive fee on a resolved or charged-off NSF" };
  }
  if (requestedByRole !== "admin" && requestedByRole !== "manager") {
    return { allowed: false, reason: "Only admin or manager can waive NSF fees" };
  }
  return { allowed: true };
}

// ── Letter content generation ─────────────────────────────────────────────────

export interface NsfLetterData {
  borrowerName: string;
  loanNumber: string;
  returnDate: Date;
  amount: number;
  feeAmount: number;
  lenderName: string;
  dueDate: Date;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function buildNsfLetterContent(data: NsfLetterData): string {
  const returnDateStr = toISODate(data.returnDate);
  const dueDateStr = toISODate(data.dueDate);
  const totalDue = (data.amount + data.feeAmount).toFixed(2);
  return [
    `Dear ${data.borrowerName},`,
    ``,
    `We are writing to inform you that your payment of $${data.amount.toFixed(2)} ` +
      `for loan #${data.loanNumber} was returned on ${returnDateStr} due to insufficient funds.`,
    ``,
    `An NSF fee of $${data.feeAmount.toFixed(2)} has been assessed to your account.`,
    ``,
    `Total amount due: $${totalDue}`,
    `Payment due date: ${dueDateStr}`,
    ``,
    `Please contact ${data.lenderName} immediately to arrange payment.`,
    ``,
    `Sincerely,`,
    `${data.lenderName}`,
  ].join("\n");
}

export function buildNsfLetterHtml(data: NsfLetterData): string {
  const returnDateStr = toISODate(data.returnDate);
  const dueDateStr = toISODate(data.dueDate);
  const totalDue = (data.amount + data.feeAmount).toFixed(2);
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; font-size: 14px; color: #333; max-width: 700px; margin: 40px auto; padding: 0 20px; }
  h2 { color: #c0392b; }
  .amount { font-size: 18px; font-weight: bold; color: #c0392b; }
  .box { border: 1px solid #ddd; border-radius: 4px; padding: 16px; margin: 16px 0; background: #fef9f9; }
  .footer { margin-top: 40px; border-top: 1px solid #eee; padding-top: 16px; font-size: 12px; color: #888; }
</style></head>
<body>
  <h2>Notice of Returned Payment (NSF)</h2>
  <p>Dear <strong>${data.borrowerName}</strong>,</p>
  <p>We are writing to inform you that your payment for loan <strong>#${data.loanNumber}</strong>
  was returned on <strong>${returnDateStr}</strong> due to insufficient funds.</p>
  <div class="box">
    <p><strong>Returned Payment Amount:</strong> $${data.amount.toFixed(2)}</p>
    <p><strong>NSF Fee Assessed:</strong> $${data.feeAmount.toFixed(2)}</p>
    <p class="amount">Total Amount Due: $${totalDue}</p>
    <p><strong>Payment Due By:</strong> ${dueDateStr}</p>
  </div>
  <p>Please contact <strong>${data.lenderName}</strong> immediately to arrange payment and avoid further action.</p>
  <p>Sincerely,<br><strong>${data.lenderName}</strong></p>
  <div class="footer">This is an automated notice. Please do not reply to this email.</div>
</body>
</html>`;
}
