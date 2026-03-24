/**
 * Capital Call Email Notification Service
 * Builds and sends investor notices when a capital call is issued on a tranche.
 */
import { buildCapitalCallDeepLink } from "./capitalCallDeepLinkToken";

export interface CapitalCallNoticeInput {
  investorName: string;
  investorEmail: string;
  trancheName: string;
  loanNumber: string;
  referenceCode: string;
  amountCalled: number;
  dueDate: string;
  notes?: string | null;
  tenantName: string;
  /** Optional deep-link to the investor portal capital calls tab for this specific call */
  portalUrl?: string | null;
}

export interface CapitalCallEmailNotice {
  to: string;
  subject: string;
  html: string;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function buildCapitalCallHtml(input: CapitalCallNoticeInput): string {
  const notesRow = input.notes
    ? `<tr>
        <td style="padding:8px 32px 0;">
          <p style="margin:0;font-size:13px;color:#555;background:#fffbe6;border-left:3px solid #f59e0b;padding:10px 14px;border-radius:4px;">
            <strong>Note from lender:</strong> ${input.notes}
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
            <td style="background:#1e3a5f;padding:24px 32px;">
              <h1 style="color:#ffffff;margin:0;font-size:20px;">${input.tenantName}</h1>
              <p style="color:#a8c4e0;margin:4px 0 0;font-size:13px;">Capital Call Notice</p>
            </td>
          </tr>
          <!-- Greeting -->
          <tr>
            <td style="padding:28px 32px 8px;">
              <p style="margin:0;font-size:15px;color:#333;">Dear <strong>${input.investorName}</strong>,</p>
              <p style="margin:12px 0 0;font-size:14px;color:#555;">
                A capital call has been issued for your investment in <strong>${input.trancheName}</strong>
                on loan <strong>${input.loanNumber}</strong>. Please review the details below and respond by the due date.
              </p>
            </td>
          </tr>
          ${notesRow}
          <!-- Call Details -->
          <tr>
            <td style="padding:16px 32px;">
              <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:14px;">
                <thead>
                  <tr style="background:#f0f4f8;">
                    <th style="text-align:left;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Field</th>
                    <th style="text-align:right;color:#555;font-weight:600;border-bottom:1px solid #e0e0e0;">Details</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Reference Code</td>
                    <td style="text-align:right;color:#1e3a5f;font-weight:700;border-bottom:1px solid #f0f0f0;font-family:monospace;">${input.referenceCode}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Tranche</td>
                    <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">${input.trancheName}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;border-bottom:1px solid #f0f0f0;">Loan Number</td>
                    <td style="text-align:right;color:#333;border-bottom:1px solid #f0f0f0;">${input.loanNumber}</td>
                  </tr>
                  <tr style="background:#fff8f0;">
                    <td style="color:#c2410c;font-weight:700;">Amount Called</td>
                    <td style="text-align:right;color:#c2410c;font-weight:700;">CAD $${formatCurrency(input.amountCalled)}</td>
                  </tr>
                  <tr>
                    <td style="color:#333;">Response Due Date</td>
                    <td style="text-align:right;color:#333;">${input.dueDate}</td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
          <!-- CTA -->
          <tr>
            <td style="padding:8px 32px 24px;">
              ${input.portalUrl
                ? `<div style="text-align:center;margin-bottom:16px;">
                    <a href="${input.portalUrl}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:600;">View &amp; Respond to Capital Call</a>
                  </div>
                  <p style="margin:0;font-size:12px;color:#888;text-align:center;">Or log in to your investor portal and navigate to Capital Calls.</p>`
                : `<p style="margin:0;font-size:13px;color:#666;">Please contact your account manager to confirm your response (accepted / declined / partial commitment). Quote reference code <strong style="font-family:monospace;">${input.referenceCode}</strong> in all correspondence.</p>`
              }
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f0f4f8;padding:16px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#888;">
                This is an automated capital call notice from ${input.tenantName}. Please do not reply to this email.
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
 * Build a capital call email notice for a single investor.
 */
export function buildCapitalCallNotice(input: CapitalCallNoticeInput): CapitalCallEmailNotice {
  return {
    to: input.investorEmail,
    subject: `Capital Call Notice — ${input.trancheName} (${input.loanNumber}) — Ref: ${input.referenceCode}`,
    html: buildCapitalCallHtml(input),
  };
}

/**
 * Build notices for multiple investors on the same capital call.
 * Returns an array of notices (one per investor with a valid email).
 */
export function buildCapitalCallNotices(
  investors: Array<{ investorName: string; investorEmail: string | null; investorId?: number | null }>,
  shared: Omit<CapitalCallNoticeInput, "investorName" | "investorEmail">,
  /** Optional: base URL for the investor portal so each notice gets a deep-link CTA */
  portalBaseUrl?: string | null,
  /** Optional: the capital call ID to append to the portal URL */
  callId?: number | null
): CapitalCallEmailNotice[] {
  return investors
    .filter((inv): inv is typeof inv & { investorEmail: string } => !!inv.investorEmail)
    .map(inv => {
      let portalUrl: string | null = null;
      if (portalBaseUrl && callId) {
        if (inv.investorId) {
          // Feature AR: HMAC-signed deep-link with 7-day expiry
          portalUrl = buildCapitalCallDeepLink(portalBaseUrl, callId, inv.investorId);
        } else {
          // Fallback: plain URL when investorId is unavailable
          portalUrl = `${portalBaseUrl}/investor/capital-calls?callId=${callId}`;
        }
      }
      return buildCapitalCallNotice({
        ...shared,
        investorName: inv.investorName,
        investorEmail: inv.investorEmail,
        portalUrl,
      });
    });
}
