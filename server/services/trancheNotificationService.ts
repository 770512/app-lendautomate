/**
 * trancheNotificationService — pure business logic for tranche payment
 * waterfall email notifications. No DB calls — all DB interaction is
 * handled in the tRPC router.
 */
import { shouldSendEmail, deserializePreferences } from "./tranchePreferencesService";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface InvestorPaymentShare {
  investorId: number;
  investorName: string;
  investorEmail: string;
  trancheId: number;
  trancheName: string;
  loanId: number;
  loanNumber: string;
  fundedAmount: number;
  principalShare: number;
  interestShare: number;
  totalShare: number;
  paymentDate: string;
  tenantName: string;
}

export interface TranchePaymentNotificationInput {
  shares: InvestorPaymentShare[];
}

export interface InvestorEmailReceipt {
  to: string;
  subject: string;
  html: string;
}

// ── formatCurrency ────────────────────────────────────────────────────────────

export function formatCurrency(amount: number): string {
  const isNeg = amount < 0;
  const abs = Math.abs(amount);
  const [intPart, decPart] = abs.toFixed(2).split(".");
  const withCommas = intPart!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${isNeg ? "-" : ""}${withCommas}.${decPart}`;
}

// ── formatPercent ─────────────────────────────────────────────────────────────

export function formatPercent(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

// ── buildReceiptHtml ──────────────────────────────────────────────────────────

export function buildReceiptHtml(share: InvestorPaymentShare): string {
  const annualizedYield =
    share.fundedAmount > 0
      ? (share.interestShare / share.fundedAmount) * 12 * 100
      : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Payment Receipt — ${share.loanNumber}</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f4f4f7;margin:0;padding:20px;">
  <table width="600" cellpadding="0" cellspacing="0" style="margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
    <!-- Header -->
    <tr>
      <td style="background:#1e3a5f;padding:24px 32px;">
        <h1 style="color:#ffffff;margin:0;font-size:20px;">${share.tenantName}</h1>
        <p style="color:#a8c4e0;margin:4px 0 0;font-size:13px;">Investor Payment Receipt</p>
      </td>
    </tr>
    <!-- Greeting -->
    <tr>
      <td style="padding:28px 32px 8px;">
        <p style="margin:0;font-size:15px;color:#333;">Dear <strong>${share.investorName}</strong>,</p>
        <p style="margin:12px 0 0;font-size:14px;color:#555;">
          A payment has been recorded for your investment in <strong>${share.trancheName}</strong>
          on loan <strong>${share.loanNumber}</strong>. Below is your payment summary.
        </p>
      </td>
    </tr>
    <!-- Payment Summary Table -->
    <tr>
      <td style="padding:16px 32px;">
        <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="background:#f0f4f8;">
              <th style="text-align:left;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Description</th>
              <th style="text-align:right;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Amount (CAD)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="color:#333;border-bottom:1px solid #f0f0f0;">Principal Repayment</td>
              <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">$${formatCurrency(share.principalShare)}</td>
            </tr>
            <tr>
              <td style="color:#333;border-bottom:1px solid #f0f0f0;">Interest Earned</td>
              <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">$${formatCurrency(share.interestShare)}</td>
            </tr>
            <tr style="background:#f9fafb;">
              <td style="color:#1e3a5f;font-weight:700;">Total Payment</td>
              <td style="text-align:right;color:#1e3a5f;font-weight:700;">$${formatCurrency(share.totalShare)}</td>
            </tr>
          </tbody>
        </table>
      </td>
    </tr>
    <!-- Investment Details -->
    <tr>
      <td style="padding:8px 32px 24px;">
        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:13px;color:#666;">
          <tr>
            <td style="width:50%;">Tranche</td>
            <td style="text-align:right;color:#333;">${share.trancheName}</td>
          </tr>
          <tr>
            <td>Loan Number</td>
            <td style="text-align:right;color:#333;">${share.loanNumber}</td>
          </tr>
          <tr>
            <td>Funded Amount</td>
            <td style="text-align:right;color:#333;">$${formatCurrency(share.fundedAmount)}</td>
          </tr>
          <tr>
            <td>Payment Date</td>
            <td style="text-align:right;color:#333;">${share.paymentDate}</td>
          </tr>
          ${share.fundedAmount > 0 ? `<tr>
            <td>Annualized Yield (est.)</td>
            <td style="text-align:right;color:#2e7d32;">${formatPercent(annualizedYield)}</td>
          </tr>` : ""}
        </table>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="background:#f0f4f8;padding:16px 32px;text-align:center;">
        <p style="margin:0;font-size:12px;color:#888;">
          This is an automated receipt from ${share.tenantName}. Please do not reply to this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── buildInvestorReceipt ──────────────────────────────────────────────────────

export function buildInvestorReceipt(share: InvestorPaymentShare): InvestorEmailReceipt {
  return {
    to: share.investorEmail,
    subject: `Payment Receipt — Loan ${share.loanNumber} (${share.trancheName}) — ${share.paymentDate}`,
    html: buildReceiptHtml(share),
  };
}

// ── groupPaymentsByInvestor ───────────────────────────────────────────────────

/**
 * Groups an array of InvestorPaymentShare objects by investorId.
 * Returns a Map<investorId, InvestorPaymentShare[]>.
 */
export function groupPaymentsByInvestor(
  shares: InvestorPaymentShare[]
): Map<number, InvestorPaymentShare[]> {
  const map = new Map<number, InvestorPaymentShare[]>();
  for (const share of shares) {
    const existing = map.get(share.investorId) ?? [];
    existing.push(share);
    map.set(share.investorId, existing);
  }
  return map;
}

/**
 * Filters a list of investor shares to only those who should receive a payment receipt email,
 * based on their serialized notification preferences.
 * Pass a map of investorId -> serialized preferences JSON (or null for defaults).
 */
export function filterInvestorsByPreference(
  shares: InvestorPaymentShare[],
  preferencesMap: Map<number, string | null>,
): InvestorPaymentShare[] {
  return shares.filter((share) => {
    const raw = preferencesMap.get(share.investorId) ?? null;
    const prefs = deserializePreferences(raw);
    return shouldSendEmail(prefs, "payment_receipt");
  });
}
