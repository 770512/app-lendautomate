/**
 * Borrower Portal email templates.
 * Imported by server/routers/borrower.ts for portal invite and message notifications.
 */

// ─────────────────────────────────────────────
// BORROWER PORTAL INVITE EMAIL
// ─────────────────────────────────────────────
export function buildBorrowerPortalInviteEmail(opts: {
  borrowerName: string;
  lenderName: string;
  loanNumber: string;
  portalUrl: string;
  lenderEmail?: string;
  lenderPhone?: string;
}): { subject: string; html: string } {
  const subject = `Your Loan Portal Access — ${opts.loanNumber}`;
  const lenderContactBlock = [
    opts.lenderEmail
      ? `<p style="margin:0 0 4px;color:#475569;font-size:13px;">Email: <a href="mailto:${opts.lenderEmail}" style="color:#0d9488;">${opts.lenderEmail}</a></p>`
      : "",
    opts.lenderPhone
      ? `<p style="margin:0;color:#475569;font-size:13px;">Phone: ${opts.lenderPhone}</p>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#134e4a 100%);padding:32px;text-align:center;">
          <h2 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">${opts.lenderName}</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Borrower Loan Portal</p>
        </td></tr>
        <tr><td style="padding:40px 32px 24px;">
          <h1 style="margin:0 0 12px;font-size:24px;font-weight:700;color:#0f172a;">Your Loan Portal is Ready</h1>
          <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">Hi <strong>${opts.borrowerName}</strong>,</p>
          <p style="margin:0 0 24px;color:#475569;font-size:15px;line-height:1.6;">${opts.lenderName} has set up a secure online portal where you can view your loan details, payment schedule, and documents at any time.</p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:28px;">
            <tr><td style="padding:16px 20px;">
              <p style="margin:0 0 4px;color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Your Loan Number</p>
              <p style="margin:0;color:#0f172a;font-size:20px;font-weight:700;letter-spacing:0.05em;">${opts.loanNumber}</p>
            </td></tr>
          </table>
          <p style="margin:0 0 8px;color:#475569;font-size:14px;">To access your portal, you will need:</p>
          <ul style="margin:0 0 24px;padding-left:20px;color:#475569;font-size:14px;line-height:1.8;">
            <li>Your loan number: <strong>${opts.loanNumber}</strong></li>
            <li>Your last name on file</li>
          </ul>
          <div style="text-align:center;margin-bottom:28px;">
            <a href="${opts.portalUrl}" style="display:inline-block;background:linear-gradient(135deg,#0d9488,#0f766e);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;">Access My Loan Portal</a>
            <p style="margin:16px 0 0;color:#94a3b8;font-size:12px;">Or copy: <a href="${opts.portalUrl}" style="color:#0d9488;word-break:break-all;">${opts.portalUrl}</a></p>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0 0 8px;color:#64748b;font-size:13px;">Questions? Contact your lender:</p>
          ${lenderContactBlock}
          <p style="margin:12px 0 0;color:#94a3b8;font-size:11px;">This portal provides read-only access to your loan information. For payments or account changes, contact your lender directly.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, html };
}

// ─────────────────────────────────────────────
// BORROWER MESSAGE NOTIFICATION (to lender)
// ─────────────────────────────────────────────
export function buildBorrowerMessageToLenderEmail(opts: {
  borrowerName: string;
  loanNumber: string;
  subject?: string;
  bodyPreview: string;
  loanDetailUrl: string;
}): { subject: string; html: string } {
  const emailSubject = `New message from ${opts.borrowerName} — Loan ${opts.loanNumber}`;
  const subjectBlock = opts.subject
    ? `<p style="margin:0 0 8px;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;">Subject</p>
       <p style="margin:0 0 16px;color:#0f172a;font-size:15px;font-weight:600;">${opts.subject}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${emailSubject}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);padding:28px 32px;">
          <h2 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">LendAutomate</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">New Borrower Message</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">You have a new message from <strong>${opts.borrowerName}</strong> regarding loan <strong>${opts.loanNumber}</strong>.</p>
          ${subjectBlock}
          <div style="background:#f8fafc;border-left:4px solid #0ea5e9;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:24px;">
            <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">${opts.bodyPreview}</p>
          </div>
          <div style="text-align:center;">
            <a href="${opts.loanDetailUrl}" style="display:inline-block;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;">View and Reply in LendAutomate</a>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;color:#94a3b8;font-size:12px;">Reply directly in the platform to keep all communication in one place.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject: emailSubject, html };
}

// ─────────────────────────────────────────────
// LENDER MESSAGE NOTIFICATION (to borrower)
// ─────────────────────────────────────────────
export function buildLenderMessageToBorrowerEmail(opts: {
  borrowerName: string;
  lenderName: string;
  loanNumber: string;
  subject?: string;
  bodyPreview: string;
  portalUrl: string;
}): { subject: string; html: string } {
  const emailSubject = opts.subject
    ? `Message from ${opts.lenderName}: ${opts.subject}`
    : `New message from ${opts.lenderName} — Loan ${opts.loanNumber}`;
  const subjectBlock = opts.subject
    ? `<p style="margin:0 0 8px;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;">Subject</p>
       <p style="margin:0 0 16px;color:#0f172a;font-size:15px;font-weight:600;">${opts.subject}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${emailSubject}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#134e4a 100%);padding:28px 32px;">
          <h2 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">${opts.lenderName}</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Message for Loan ${opts.loanNumber}</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">Hi <strong>${opts.borrowerName}</strong>, you have a new message from your lender regarding loan <strong>${opts.loanNumber}</strong>.</p>
          ${subjectBlock}
          <div style="background:#f8fafc;border-left:4px solid #0d9488;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:24px;">
            <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">${opts.bodyPreview}</p>
          </div>
          <div style="text-align:center;">
            <a href="${opts.portalUrl}" style="display:inline-block;background:linear-gradient(135deg,#0d9488,#0f766e);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;">View in My Loan Portal</a>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;color:#94a3b8;font-size:12px;">Log in to your portal to read the full message and reply.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject: emailSubject, html };
}

export function buildSupportReplyEmail(opts: {
  borrowerName: string;
  lenderName: string;
  loanNumber: string;
  replyBody: string;
  subject: string;
  portalUrl: string;
}): { subject: string; html: string } {
  const emailSubject = `Re: ${opts.subject} — Loan ${opts.loanNumber}`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${emailSubject}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#134e4a 100%);padding:28px 32px;">
          <h2 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">${opts.lenderName}</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Support Reply — Loan ${opts.loanNumber}</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">Hi <strong>${opts.borrowerName}</strong>, your lender has replied to your support request regarding loan <strong>${opts.loanNumber}</strong>.</p>
          <p style="margin:0 0 8px;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;">Subject</p>
          <p style="margin:0 0 16px;color:#0f172a;font-size:15px;font-weight:600;">${opts.subject}</p>
          <div style="background:#f8fafc;border-left:4px solid #0d9488;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:24px;">
            <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;white-space:pre-line;">${opts.replyBody}</p>
          </div>
          <div style="text-align:center;">
            <a href="${opts.portalUrl}" style="display:inline-block;background:linear-gradient(135deg,#0d9488,#0f766e);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;">View in My Loan Portal</a>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;color:#94a3b8;font-size:12px;">Log in to your portal to view the full support thread.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject: emailSubject, html };
}

export function buildPaymentRequestStatusEmail(opts: {
  borrowerName: string;
  lenderName: string;
  loanNumber: string;
  requestType: string;
  newStatus: string;
  lenderNote?: string | null;
  portalUrl: string;
  companyName: string;
  logoUrl?: string;
  primaryColor?: string;
}): { subject: string; html: string } {
  const statusLabel: Record<string, string> = {
    approved:  "Approved",
    declined:  "Declined",
    completed: "Completed",
    in_review: "Under Review",
  };
  const statusColor: Record<string, string> = {
    approved:  "#16a34a",
    declined:  "#dc2626",
    completed: "#0d9488",
    in_review: "#d97706",
  };
  const label  = statusLabel[opts.newStatus]  ?? opts.newStatus;
  const color  = statusColor[opts.newStatus]  ?? "#475569";
  const primary = opts.primaryColor ?? "#1e3a5f";
  const logoHtml = opts.logoUrl
    ? `<img src="${opts.logoUrl}" alt="${opts.companyName}" height="36" style="max-height:36px;display:block;margin:0 auto 6px;"/>`
    : "";
  const requestLabel = opts.requestType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const noteBlock = opts.lenderNote
    ? `<div style="background:#f8fafc;border-left:4px solid ${color};padding:14px 18px;border-radius:0 8px 8px 0;margin:16px 0;">
        <p style="margin:0 0 4px;color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Lender Note</p>
        <p style="margin:0;color:#1e293b;font-size:14px;line-height:1.6;white-space:pre-line;">${opts.lenderNote}</p>
      </div>`
    : "";
  const year = new Date().getFullYear();
  const emailSubject = `[${opts.companyName}] Your ${requestLabel} request has been ${label}`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${emailSubject}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:${primary};padding:24px 32px;text-align:center;">
          ${logoHtml}
          <span style="color:#ffffff;font-size:20px;font-weight:700;">${opts.companyName}</span>
          <p style="margin:4px 0 0;color:rgba(255,255,255,0.7);font-size:13px;">Loan ${opts.loanNumber}</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 8px;color:#475569;font-size:15px;line-height:1.6;">Hi <strong>${opts.borrowerName}</strong>,</p>
          <p style="margin:0 0 20px;color:#475569;font-size:15px;line-height:1.6;">Your <strong>${requestLabel}</strong> request for loan <strong>${opts.loanNumber}</strong> has been reviewed.</p>
          <div style="text-align:center;margin:0 0 20px;">
            <span style="display:inline-block;background:${color};color:#ffffff;font-size:15px;font-weight:700;padding:10px 28px;border-radius:20px;">${label}</span>
          </div>
          ${noteBlock}
          <div style="text-align:center;margin:24px 0 0;">
            <a href="${opts.portalUrl}" style="display:inline-block;background:${primary};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;">View in My Portal</a>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="margin:0;color:#94a3b8;font-size:12px;">&copy; ${year} ${opts.companyName}. This email was sent by your lender via LendAutomate.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject: emailSubject, html };
}
