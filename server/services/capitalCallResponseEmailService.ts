/**
 * Capital Call Response Confirmation Email Service
 * Sends a confirmation email to an investor after they submit a response
 * to a tranche capital call (accepted / declined / partial).
 */

export type ResponseType = "accepted" | "declined" | "partial";

export interface CapitalCallResponseEmailInput {
  investorName: string;
  investorEmail: string;
  trancheName: string;
  loanNumber: string;
  referenceCode: string;
  responseType: ResponseType;
  /** Amount the investor committed (for accepted / partial). Null for declined. */
  committedAmount: number | null;
  /** Original amount that was called */
  amountCalled: number;
  dueDate: string;
  tenantName: string;
  /** Optional deep-link to the investor portal for this specific capital call */
  portalUrl?: string | null;
}

export interface CapitalCallResponseEmailNotice {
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

const RESPONSE_LABELS: Record<ResponseType, string> = {
  accepted: "Accepted in Full",
  declined: "Declined",
  partial: "Partially Accepted",
};

const RESPONSE_COLORS: Record<ResponseType, { bg: string; text: string; border: string }> = {
  accepted: { bg: "#f0fdf4", text: "#166534", border: "#16a34a" },
  declined: { bg: "#fef2f2", text: "#991b1b", border: "#dc2626" },
  partial: { bg: "#fffbeb", text: "#92400e", border: "#f59e0b" },
};

export function buildCapitalCallResponseHtml(input: CapitalCallResponseEmailInput): string {
  const colors = RESPONSE_COLORS[input.responseType];
  const label = RESPONSE_LABELS[input.responseType];

  const committedRow =
    input.committedAmount !== null
      ? `<tr>
          <td style="padding:4px 32px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="font-size:13px;color:#555;padding:6px 0;">Your Committed Amount</td>
                <td align="right" style="font-size:13px;font-weight:bold;color:#1e3a5f;">
                  CA$${formatCurrency(input.committedAmount)}
                </td>
              </tr>
            </table>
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
              <p style="color:#a8c4e0;margin:4px 0 0;font-size:13px;">Capital Call Response Confirmation</p>
            </td>
          </tr>
          <!-- Greeting -->
          <tr>
            <td style="padding:28px 32px 8px;">
              <p style="margin:0;font-size:15px;color:#333;">Dear <strong>${input.investorName}</strong>,</p>
              <p style="margin:12px 0 0;font-size:14px;color:#555;line-height:1.6;">
                We have received your response to the capital call referenced below. 
                This email serves as your official confirmation.
              </p>
            </td>
          </tr>
          <!-- Response Status Badge -->
          <tr>
            <td style="padding:16px 32px 8px;">
              <div style="display:inline-block;background:${colors.bg};color:${colors.text};border:1px solid ${colors.border};border-radius:6px;padding:8px 18px;font-size:14px;font-weight:bold;">
                Response: ${label}
              </div>
            </td>
          </tr>
          <!-- Details Table -->
          <tr>
            <td style="padding:16px 32px 8px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
                <tr style="background:#f9fafb;">
                  <td style="padding:10px 16px;font-size:12px;font-weight:bold;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em;">
                    Capital Call Details
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:13px;color:#555;padding:4px 0;">Reference Code</td>
                        <td align="right" style="font-size:13px;font-weight:bold;color:#1e3a5f;font-family:monospace;">${input.referenceCode}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#555;padding:4px 0;">Tranche</td>
                        <td align="right" style="font-size:13px;color:#333;">${input.trancheName}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#555;padding:4px 0;">Loan Number</td>
                        <td align="right" style="font-size:13px;color:#333;">${input.loanNumber}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#555;padding:4px 0;">Amount Called</td>
                        <td align="right" style="font-size:13px;color:#333;">CA$${formatCurrency(input.amountCalled)}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#555;padding:4px 0;">Due Date</td>
                        <td align="right" style="font-size:13px;color:#333;">${input.dueDate}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${committedRow}
          ${input.portalUrl ? `
          <!-- View Capital Call CTA -->
          <tr>
            <td style="padding:8px 32px 20px;text-align:center;">
              <a href="${input.portalUrl}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:600;">View your capital call</a>
              <p style="margin:8px 0 0;font-size:12px;color:#888;text-align:center;">Or log in to your investor portal and navigate to Capital Calls.</p>
            </td>
          </tr>` : ""}
          <!-- Footer Note -->
          <tr>
            <td style="padding:20px 32px 28px;">
              <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6;">
                If you have questions about this capital call, please contact your fund manager.
                Reference code <strong>${input.referenceCode}</strong> when corresponding.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:11px;color:#9ca3af;text-align:center;">
                This is an automated confirmation from ${input.tenantName}. Please do not reply to this email.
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

export function buildCapitalCallResponseEmailNotice(
  input: CapitalCallResponseEmailInput
): CapitalCallResponseEmailNotice {
  const label = RESPONSE_LABELS[input.responseType];
  return {
    to: input.investorEmail,
    subject: `[${input.tenantName}] Capital Call Response Confirmed — Ref: ${input.referenceCode}`,
    html: buildCapitalCallResponseHtml(input),
  };
}
