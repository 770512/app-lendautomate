/**
 * Email helper — sends transactional emails via Resend.
 * If RESEND_API_KEY is not configured, falls back gracefully (returns false).
 * All emails use the LendAutomate brand.
 */

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

interface SendEmailResult {
  sent: boolean;
  id?: string;
  error?: string;
}

const FROM_ADDRESS = "LendAutomate <onboarding@resend.dev>";

/**
 * Send a transactional email via Resend.
 * Returns { sent: true, id } on success, { sent: false, error } on failure.
 * If RESEND_API_KEY is not set, returns { sent: false, error: "not_configured" }.
 */
export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[Email] RESEND_API_KEY not configured — email not sent.");
    return { sent: false, error: "not_configured" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [options.to],
        subject: options.subject,
        html: options.html,
        reply_to: options.replyTo,
      }),
    });

    const data = await response.json().catch(() => ({})) as Record<string, unknown>;

    if (!response.ok) {
      const errMsg = (data as { message?: string }).message ?? `HTTP ${response.status}`;
      console.warn(`[Email] Failed to send email: ${errMsg}`);
      return { sent: false, error: errMsg };
    }

    const id = (data as { id?: string }).id;
    console.log(`[Email] Sent to ${options.to} — id: ${id}`);
    return { sent: true, id };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Email] Error sending email: ${msg}`);
    return { sent: false, error: msg };
  }
}

/**
 * Build the branded HTML email for a tenant invite.
 */
export function buildTenantInviteEmail(opts: {
  contactName: string;
  companyName: string;
  inviteUrl: string;
  expiresAt: Date;
  personalMessage?: string;
  senderName: string;
}): string {
  const expiryStr = opts.expiresAt.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const personalMessageBlock = opts.personalMessage
    ? `<tr><td style="padding:0 32px 24px;">
        <div style="background:#f0f9ff;border-left:4px solid #0ea5e9;padding:16px 20px;border-radius:0 8px 8px 0;">
          <p style="margin:0;color:#0369a1;font-style:italic;">"${opts.personalMessage}"</p>
        </div>
      </td></tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're Invited to LendAutomate</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a5f 0%,#0f5c8a 100%);border-radius:12px 12px 0 0;padding:32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="color:#38bdf8;font-size:22px;font-weight:800;letter-spacing:-0.5px;">Lend</span><span style="color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.5px;">Automate</span>
                    <p style="color:#94a3b8;margin:4px 0 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;">Private Lending Platform</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background:#ffffff;padding:0;">
              <table width="100%" cellpadding="0" cellspacing="0">

                <!-- Greeting -->
                <tr>
                  <td style="padding:40px 32px 24px;">
                    <h1 style="margin:0 0 8px;font-size:26px;font-weight:700;color:#0f172a;">You're Invited!</h1>
                    <p style="margin:0;color:#475569;font-size:16px;line-height:1.6;">
                      Hi <strong>${opts.contactName}</strong>, <strong>${opts.senderName}</strong> has invited <strong>${opts.companyName}</strong> to join LendAutomate — the all-in-one private lending platform for loan origination, servicing, and fund management.
                    </p>
                  </td>
                </tr>

                ${personalMessageBlock}

                <!-- Features -->
                <tr>
                  <td style="padding:0 32px 24px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:12px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;">
                          <table width="100%" cellpadding="0" cellspacing="0">
                            <tr>
                              <td width="50%" style="padding:8px 12px;vertical-align:top;">
                                <p style="margin:0;font-size:14px;color:#0f172a;font-weight:600;">✅ Loan Origination</p>
                                <p style="margin:2px 0 0;font-size:12px;color:#64748b;">Leads → Deals → Funded in one workflow</p>
                              </td>
                              <td width="50%" style="padding:8px 12px;vertical-align:top;">
                                <p style="margin:0;font-size:14px;color:#0f172a;font-weight:600;">✅ Loan Servicing</p>
                                <p style="margin:2px 0 0;font-size:12px;color:#64748b;">Payments, schedules, payoff quotes</p>
                              </td>
                            </tr>
                            <tr>
                              <td width="50%" style="padding:8px 12px;vertical-align:top;">
                                <p style="margin:0;font-size:14px;color:#0f172a;font-weight:600;">✅ Fund Management</p>
                                <p style="margin:2px 0 0;font-size:12px;color:#64748b;">Capital calls, distributions, NAV tracking</p>
                              </td>
                              <td width="50%" style="padding:8px 12px;vertical-align:top;">
                                <p style="margin:0;font-size:14px;color:#0f172a;font-weight:600;">✅ E-Sign & Compliance</p>
                                <p style="margin:2px 0 0;font-size:12px;color:#64748b;">DocuSign integration, KYC, audit trail</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- CTA -->
                <tr>
                  <td style="padding:0 32px 32px;text-align:center;">
                    <p style="margin:0 0 20px;color:#475569;font-size:14px;">Click the button below to set up your account and get started:</p>
                    <a href="${opts.inviteUrl}" style="display:inline-block;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;letter-spacing:0.3px;">
                      Accept Invitation &rarr;
                    </a>
                    <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">
                      Or copy this link: <a href="${opts.inviteUrl}" style="color:#0ea5e9;word-break:break-all;">${opts.inviteUrl}</a>
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;border-radius:0 0 12px 12px;padding:24px 32px;border-top:1px solid #e2e8f0;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin:0 0 8px;color:#64748b;font-size:13px;">
                      ⏰ This invitation expires on <strong>${expiryStr}</strong>.
                    </p>
                    <p style="margin:0;color:#94a3b8;font-size:12px;">
                      If you did not expect this invitation, you can safely ignore this email. This invite was sent by ${opts.senderName} via LendAutomate.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
