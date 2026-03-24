/**
 * Capital Call Bulk Reminder Service
 * Builds reminder email notices for investors who have NOT yet responded to a capital call.
 * Feature AC: Capital Call Bulk Reminder
 */

import type { CapitalCallEmailNotice } from "./capitalCallEmailService";

export interface BulkReminderShared {
  trancheName: string;
  loanNumber: string;
  referenceCode: string;
  amountCalled: number;
  dueDate: string;
  notes?: string | null;
  tenantName: string;
}

export interface BulkReminderInvestor {
  id: number;
  investorName: string;
  investorEmail: string | null;
}

export interface BulkReminderInput {
  investors: BulkReminderInvestor[];
  respondedInvestorIds: Set<number>;
  shared: BulkReminderShared;
  /** Optional: base URL for investor portal deep-link */
  portalBaseUrl?: string | null;
  /** Optional: capital call ID for deep-link */
  callId?: number | null;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function buildReminderHtml(
  investorName: string,
  shared: BulkReminderShared,
  portalUrl: string | null
): string {
  const notesRow = shared.notes
    ? `<tr>
        <td style="padding:8px 32px 0;">
          <p style="margin:0;font-size:13px;color:#555;background:#fffbe6;border-left:3px solid #f59e0b;padding:10px 14px;border-radius:4px;">
            <strong>Note from lender:</strong> ${shared.notes}
          </p>
        </td>
      </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background:#7c3aed;padding:24px 32px;">
              <h1 style="color:#ffffff;margin:0;font-size:20px;">${shared.tenantName}</h1>
              <p style="color:#ddd6fe;margin:4px 0 0;font-size:13px;">Capital Call Reminder</p>
            </td>
          </tr>
          <!-- Greeting -->
          <tr>
            <td style="padding:28px 32px 8px;">
              <p style="margin:0;font-size:15px;color:#333;">Dear <strong>${investorName}</strong>,</p>
              <p style="margin:12px 0 0;font-size:14px;color:#555;">
                This is a <strong>reminder</strong> that a capital call is outstanding for your investment in
                <strong>${shared.trancheName}</strong> on loan <strong>${shared.loanNumber}</strong>.
                We have not yet received your response. Please review the details below and respond before the due date.
              </p>
            </td>
          </tr>
          ${notesRow}
          <!-- Call Details -->
          <tr>
            <td style="padding:16px 32px;">
              <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:14px;">
                <thead>
                  <tr style="background:#f5f3ff;">
                    <th style="text-align:left;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Field</th>
                    <th style="text-align:right;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Details</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Reference Code</td>
                    <td style="text-align:right;color:#7c3aed;font-weight:700;border-bottom:1px solid #f0f0f0;font-family:monospace;">${shared.referenceCode}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Tranche</td>
                    <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">${shared.trancheName}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Loan Number</td>
                    <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">${shared.loanNumber}</td>
                  </tr>
                  <tr style="background:#fdf4ff;">
                    <td style="color:#7c3aed;font-weight:700;">Amount Called</td>
                    <td style="text-align:right;color:#7c3aed;font-weight:700;">CAD $${formatCurrency(shared.amountCalled)}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;">Response Due Date</td>
                    <td style="text-align:right;color:#333;">${shared.dueDate}</td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
          <!-- CTA -->
          <tr>
            <td style="padding:8px 32px 24px;">
              ${portalUrl
                ? `<div style="text-align:center;margin-bottom:16px;">
                    <a href="${portalUrl}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:600;">View &amp; Respond to Capital Call</a>
                  </div>
                  <p style="margin:0;font-size:12px;color:#888;text-align:center;">Or log in to your investor portal and navigate to Capital Calls.</p>`
                : `<p style="margin:0;font-size:13px;color:#666;">Please contact your account manager to confirm your response. Quote reference code <strong style="font-family:monospace;">${shared.referenceCode}</strong> in all correspondence.</p>`
              }
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f5f3ff;padding:16px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#888;">
                This is an automated reminder from ${shared.tenantName}. Please do not reply to this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Build reminder email notices for all investors who have NOT yet responded.
 * Investors with no email address are silently skipped.
 */
export function buildBulkReminderNotices(input: BulkReminderInput): CapitalCallEmailNotice[] {
  const { investors, respondedInvestorIds, shared, portalBaseUrl, callId } = input;

  const portalUrl =
    portalBaseUrl && callId
      ? `${portalBaseUrl}/investor/capital-calls?callId=${callId}`
      : null;

  return investors
    .filter(inv => !!inv.investorEmail && !respondedInvestorIds.has(inv.id))
    .map(inv => ({
      to: inv.investorEmail as string,
      subject: `Reminder: Capital Call Outstanding — ${shared.trancheName} (${shared.loanNumber}) — Ref: ${shared.referenceCode}`,
      html: buildReminderHtml(inv.investorName, shared, portalUrl),
    }));
}
