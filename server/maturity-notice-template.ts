/**
 * maturity-notice-template.ts
 *
 * Generates a structured HTML email template for borrower maturity notices.
 * The HTML string can be:
 *   1. Stored in the database for audit purposes.
 *   2. Sent via an SMTP provider (e.g. SendGrid, Postmark) when one is configured.
 *   3. Rendered as a preview in the admin UI.
 *
 * The plain-text version is used for the owner notification channel (Manus
 * notification service only accepts plain text).
 */

export interface MaturityNoticeData {
  loanNumber: string;
  borrowerName: string;
  borrowerEmail: string | null;
  maturityDate: Date | string;
  daysLeft: number;
  outstandingPrincipal: number;
  perDiem?: number | null;
  tenantName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

/** Format a dollar amount with commas and 2 decimal places. */
function fmtMoney(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Format a date as "Month DD, YYYY". */
function fmtDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Urgency colour based on days remaining. */
function urgencyColor(daysLeft: number): { bg: string; text: string; border: string } {
  if (daysLeft <= 3) return { bg: "#fef2f2", text: "#991b1b", border: "#fca5a5" };
  if (daysLeft <= 7) return { bg: "#fff7ed", text: "#9a3412", border: "#fdba74" };
  return { bg: "#fffbeb", text: "#92400e", border: "#fcd34d" };
}

/**
 * Build a full HTML email for the borrower maturity notice.
 * Returns an HTML string suitable for sending via an SMTP provider.
 */
export function buildMaturityNoticeHtml(data: MaturityNoticeData): string {
  const { bg, text, border } = urgencyColor(data.daysLeft);
  const maturityStr = fmtDate(data.maturityDate);
  const principalStr = fmtMoney(data.outstandingPrincipal);
  const perDiemStr = data.perDiem != null ? fmtMoney(data.perDiem) : null;
  const tenantName = data.tenantName ?? "Your Lender";
  const urgencyLabel =
    data.daysLeft <= 3 ? "URGENT — Immediate Action Required" :
    data.daysLeft <= 7 ? "Important — Maturity Notice" :
    "Upcoming Maturity Notice";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Loan Maturity Notice — ${data.loanNumber}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">

          <!-- Header -->
          <tr>
            <td style="background:#1e3a5f;padding:28px 32px;">
              <p style="margin:0;color:#93c5fd;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;">${tenantName}</p>
              <h1 style="margin:8px 0 0;color:#ffffff;font-size:22px;font-weight:700;line-height:1.3;">Loan Maturity Notice</h1>
            </td>
          </tr>

          <!-- Urgency Banner -->
          <tr>
            <td style="background:${bg};border-top:3px solid ${border};border-bottom:1px solid ${border};padding:14px 32px;">
              <p style="margin:0;color:${text};font-size:14px;font-weight:700;">${urgencyLabel}</p>
              <p style="margin:4px 0 0;color:${text};font-size:13px;opacity:0.85;">
                Your loan matures in <strong>${data.daysLeft} day${data.daysLeft !== 1 ? "s" : ""}</strong> on ${maturityStr}.
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px 32px;">
              <p style="margin:0 0 20px;color:#374151;font-size:15px;line-height:1.6;">
                Dear ${data.borrowerName},
              </p>
              <p style="margin:0 0 24px;color:#374151;font-size:15px;line-height:1.6;">
                This is a formal notice that your loan <strong>${data.loanNumber}</strong> is scheduled to mature on
                <strong>${maturityStr}</strong>. Please review the details below and contact us immediately to discuss
                your options.
              </p>

              <!-- Loan Details Table -->
              <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:24px;">
                <tr style="background:#f9fafb;">
                  <td style="padding:12px 16px;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em;border-bottom:1px solid #e5e7eb;" colspan="2">Loan Summary</td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-size:14px;color:#6b7280;border-bottom:1px solid #f3f4f6;width:50%;">Loan Number</td>
                  <td style="padding:12px 16px;font-size:14px;color:#111827;font-weight:600;border-bottom:1px solid #f3f4f6;">${data.loanNumber}</td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-size:14px;color:#6b7280;border-bottom:1px solid #f3f4f6;">Maturity Date</td>
                  <td style="padding:12px 16px;font-size:14px;color:#111827;font-weight:600;border-bottom:1px solid #f3f4f6;">${maturityStr}</td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-size:14px;color:#6b7280;border-bottom:1px solid #f3f4f6;">Days Remaining</td>
                  <td style="padding:12px 16px;font-size:14px;color:${text};font-weight:700;border-bottom:1px solid #f3f4f6;">${data.daysLeft} day${data.daysLeft !== 1 ? "s" : ""}</td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-size:14px;color:#6b7280;${perDiemStr ? "border-bottom:1px solid #f3f4f6;" : ""}">Outstanding Principal</td>
                  <td style="padding:12px 16px;font-size:14px;color:#111827;font-weight:600;${perDiemStr ? "border-bottom:1px solid #f3f4f6;" : ""}">${principalStr}</td>
                </tr>
                ${perDiemStr ? `
                <tr>
                  <td style="padding:12px 16px;font-size:14px;color:#6b7280;">Per Diem Interest</td>
                  <td style="padding:12px 16px;font-size:14px;color:#111827;font-weight:600;">${perDiemStr}/day</td>
                </tr>` : ""}
              </table>

              <!-- Options -->
              <p style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:600;">Your Options</p>
              <ul style="margin:0 0 24px;padding-left:20px;color:#374151;font-size:14px;line-height:1.8;">
                <li><strong>Pay off the loan</strong> — Contact us to request a formal payoff quote valid through your maturity date.</li>
                <li><strong>Refinance</strong> — We can discuss refinancing options to extend your financing.</li>
                <li><strong>Request an extension</strong> — Extensions may be available subject to approval and additional fees.</li>
              </ul>

              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td style="background:#1e3a5f;border-radius:8px;padding:12px 24px;">
                    <a href="mailto:${data.contactEmail ?? "servicing@lender.com"}" style="color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
                      Contact Servicing Team →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;color:#374151;font-size:14px;line-height:1.6;">
                If you have already made arrangements, please disregard this notice and contact us to confirm.
              </p>
            </td>
          </tr>

          <!-- Contact Info -->
          ${(data.contactEmail || data.contactPhone) ? `
          <tr>
            <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 32px;">
              <p style="margin:0 0 8px;color:#6b7280;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Contact Us</p>
              ${data.contactEmail ? `<p style="margin:0 0 4px;color:#374151;font-size:13px;">Email: <a href="mailto:${data.contactEmail}" style="color:#1e3a5f;">${data.contactEmail}</a></p>` : ""}
              ${data.contactPhone ? `<p style="margin:0;color:#374151;font-size:13px;">Phone: ${data.contactPhone}</p>` : ""}
            </td>
          </tr>` : ""}

          <!-- Footer -->
          <tr>
            <td style="background:#1e3a5f;padding:20px 32px;">
              <p style="margin:0;color:#93c5fd;font-size:12px;line-height:1.5;">
                This is an automated notice from ${tenantName}. Please do not reply to this email directly.
                This message contains confidential information intended only for ${data.borrowerName}.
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
 * Build a plain-text version of the maturity notice for the owner notification
 * channel and as a fallback for email clients that do not support HTML.
 */
export function buildMaturityNoticePlainText(data: MaturityNoticeData): string {
  const maturityStr = fmtDate(data.maturityDate);
  const principalStr = fmtMoney(data.outstandingPrincipal);
  const perDiemStr = data.perDiem != null ? fmtMoney(data.perDiem) : null;

  const lines = [
    `LOAN MATURITY NOTICE — ${data.loanNumber}`,
    "=".repeat(50),
    "",
    `Dear ${data.borrowerName},`,
    "",
    `Your loan ${data.loanNumber} matures in ${data.daysLeft} day${data.daysLeft !== 1 ? "s" : ""} on ${maturityStr}.`,
    "",
    "LOAN DETAILS",
    "-".repeat(30),
    `Loan Number:          ${data.loanNumber}`,
    `Maturity Date:        ${maturityStr}`,
    `Days Remaining:       ${data.daysLeft}`,
    `Outstanding Principal: ${principalStr}`,
    ...(perDiemStr ? [`Per Diem Interest:    ${perDiemStr}/day`] : []),
    "",
    "YOUR OPTIONS",
    "-".repeat(30),
    "• Pay off the loan — request a formal payoff quote.",
    "• Refinance — discuss refinancing options with your servicer.",
    "• Request an extension — subject to approval and fees.",
    "",
    ...(data.borrowerEmail ? [`Borrower email on file: ${data.borrowerEmail}`] : ["⚠️  No borrower email on file — contact manually."]),
    ...(data.contactEmail ? [`Servicer contact: ${data.contactEmail}`] : []),
    ...(data.contactPhone ? [`Servicer phone: ${data.contactPhone}`] : []),
    "",
    `— ${data.tenantName ?? "Your Lender"} Servicing Team`,
  ];

  return lines.join("\n");
}
