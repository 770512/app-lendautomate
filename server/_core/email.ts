/**
 * Email helper — sends transactional emails via a configurable provider.
 * Provider and credentials are stored in the platform_config table (category='email').
 * Supported providers: resend, sendgrid, mailgun, smtp, none (disabled).
 * Falls back gracefully when provider is not configured.
 */

import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";

export interface EmailAttachment {
  filename: string;
  content: Buffer | string; // Buffer for binary (PDF), string for base64 or text
  contentType: string;     // e.g. "application/pdf"
  encoding?: "base64" | "binary"; // used by nodemailer; Resend/SendGrid use base64
}

interface SendEmailOptions {
  to: string;
  cc?: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

interface SendEmailResult {
  sent: boolean;
  id?: string;
  error?: string;
}

interface EmailConfig {
  provider: "none" | "resend" | "sendgrid" | "mailgun" | "smtp";
  fromAddress: string;
  fromName: string;
  resendApiKey?: string;
  sendgridApiKey?: string;
  mailgunApiKey?: string;
  mailgunDomain?: string;
  mailgunRegion?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUsername?: string;
  smtpPassword?: string;
  smtpSecure?: boolean;
}

/**
 * Load email configuration from platform_config table.
 * Falls back to env var RESEND_API_KEY for backward compatibility.
 */
async function loadEmailConfig(): Promise<EmailConfig> {
  try {
    const { getDb } = await import("../db");
    const { platformConfig } = await import("../../drizzle/schema");
    const db = await getDb();
    if (!db) throw new Error("No DB");
    const rows = await db.select().from(platformConfig).where(eq(platformConfig.category, "email"));
    const cfg: Record<string, string> = {};
    for (const row of rows) {
      cfg[row.configKey] = row.configValue ?? "";
    }

    return {
      provider: (cfg["email_provider"] as EmailConfig["provider"]) ?? "none",
      fromAddress: cfg["email_from_address"] ?? "noreply@lendautomate.com",
      fromName: cfg["email_from_name"] ?? "LendAutomate",
      resendApiKey: cfg["resend_api_key"] || process.env.RESEND_API_KEY,
      sendgridApiKey: cfg["sendgrid_api_key"],
      mailgunApiKey: cfg["mailgun_api_key"],
      mailgunDomain: cfg["mailgun_domain"],
      mailgunRegion: cfg["mailgun_region"] ?? "us",
      smtpHost: cfg["smtp_host"],
      smtpPort: cfg["smtp_port"] ? parseInt(cfg["smtp_port"], 10) : 587,
      smtpUsername: cfg["smtp_username"],
      smtpPassword: cfg["smtp_password"],
      smtpSecure: cfg["smtp_secure"] === "true",
    };
  } catch (err) {
    console.warn("[Email] Failed to load config from DB, using env fallback:", err);
    return {
      provider: process.env.RESEND_API_KEY ? "resend" : "none",
      fromAddress: "noreply@lendautomate.com",
      fromName: "LendAutomate",
      resendApiKey: process.env.RESEND_API_KEY,
    };
  }
}

async function sendViaResend(options: SendEmailOptions, cfg: EmailConfig): Promise<SendEmailResult> {
  if (!cfg.resendApiKey) {
    return { sent: false, error: "Resend API key not configured. Go to Super Admin → Configuration → Email Settings." };
  }
  const from = `${cfg.fromName} <${cfg.fromAddress}>`;
  const resendAttachments = (options.attachments ?? []).map(a => ({
    filename: a.filename,
    content: Buffer.isBuffer(a.content) ? a.content.toString("base64") : a.content,
  }));
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: [options.to],
      ...(options.cc ? { cc: Array.isArray(options.cc) ? options.cc : [options.cc] } : {}),
      subject: options.subject, html: options.html, reply_to: options.replyTo,
      ...(resendAttachments.length > 0 ? { attachments: resendAttachments } : {}),
    }),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    return { sent: false, error: (data as { message?: string }).message ?? `HTTP ${response.status}` };
  }
  return { sent: true, id: (data as { id?: string }).id };
}

async function sendViaSendGrid(options: SendEmailOptions, cfg: EmailConfig): Promise<SendEmailResult> {
  if (!cfg.sendgridApiKey) {
    return { sent: false, error: "SendGrid API key not configured. Go to Super Admin → Configuration → Email Settings." };
  }
  const sgAttachments = (options.attachments ?? []).map(a => ({
    filename: a.filename,
    content: Buffer.isBuffer(a.content) ? a.content.toString("base64") : a.content,
    type: a.contentType,
    disposition: "attachment",
  }));
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.sendgridApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: options.to }], ...(options.cc ? { cc: (Array.isArray(options.cc) ? options.cc : [options.cc]).map(e => ({ email: e })) } : {}) }],
      from: { email: cfg.fromAddress, name: cfg.fromName },
      subject: options.subject,
      content: [{ type: "text/html", value: options.html }],
      ...(options.replyTo ? { reply_to: { email: options.replyTo } } : {}),
      ...(sgAttachments.length > 0 ? { attachments: sgAttachments } : {}),
    }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as Record<string, unknown>;
    return { sent: false, error: JSON.stringify((data as { errors?: unknown[] }).errors ?? `HTTP ${response.status}`) };
  }
  return { sent: true, id: response.headers.get("X-Message-Id") ?? undefined };
}

async function sendViaMailgun(options: SendEmailOptions, cfg: EmailConfig): Promise<SendEmailResult> {
  if (!cfg.mailgunApiKey || !cfg.mailgunDomain) {
    return { sent: false, error: "Mailgun API key and domain not configured. Go to Super Admin → Configuration → Email Settings." };
  }
  const baseUrl = cfg.mailgunRegion === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";
  const auth = Buffer.from(`api:${cfg.mailgunApiKey}`).toString("base64");
  // Mailgun supports multipart/form-data for attachments
  if ((options.attachments ?? []).length > 0) {
    const form = new FormData();
    form.append("from", `${cfg.fromName} <${cfg.fromAddress}>`);
    form.append("to", options.to);
    form.append("subject", options.subject);
    form.append("html", options.html);
    if (options.replyTo) form.append("h:Reply-To", options.replyTo);
    if (options.cc) { const ccList = Array.isArray(options.cc) ? options.cc : [options.cc]; form.append("cc", ccList.join(",")); }
    for (const att of options.attachments!) {
      const buf = Buffer.isBuffer(att.content) ? att.content : Buffer.from(att.content, "base64");
      // Slice to a plain ArrayBuffer to satisfy strict TypeScript Blob constructor types
      const plainAb: ArrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      form.append("attachment", new Blob([plainAb], { type: att.contentType }), att.filename);
    }
    const response = await fetch(`${baseUrl}/v3/${cfg.mailgunDomain}/messages`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}` },
      body: form,
    });
    const data = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) return { sent: false, error: (data as { message?: string }).message ?? `HTTP ${response.status}` };
    return { sent: true, id: (data as { id?: string }).id };
  }
  const body = new URLSearchParams({
    from: `${cfg.fromName} <${cfg.fromAddress}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });
  if (options.replyTo) body.append("h:Reply-To", options.replyTo);
  if (options.cc) { const ccList = Array.isArray(options.cc) ? options.cc : [options.cc]; body.set("cc", ccList.join(",")); }
  const response = await fetch(`${baseUrl}/v3/${cfg.mailgunDomain}/messages`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    return { sent: false, error: (data as { message?: string }).message ?? `HTTP ${response.status}` };
  }
  return { sent: true, id: (data as { id?: string }).id };
}

async function sendViaSmtp(options: SendEmailOptions, cfg: EmailConfig): Promise<SendEmailResult> {
  if (!cfg.smtpHost || !cfg.smtpUsername || !cfg.smtpPassword) {
    return { sent: false, error: "SMTP host, username, and password not configured. Go to Super Admin → Configuration → Email Settings." };
  }
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort ?? 587,
    secure: cfg.smtpSecure ?? false,
    auth: { user: cfg.smtpUsername, pass: cfg.smtpPassword },
  });
  const nmAttachments = (options.attachments ?? []).map(a => ({
    filename: a.filename,
    content: a.content,
    contentType: a.contentType,
    encoding: a.encoding ?? (Buffer.isBuffer(a.content) ? "binary" : "base64"),
  }));
  const info = await transporter.sendMail({
    from: `"${cfg.fromName}" <${cfg.fromAddress}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    replyTo: options.replyTo,
    ...(nmAttachments.length > 0 ? { attachments: nmAttachments } : {}),
  });
  return { sent: true, id: info.messageId };
}

/**
 * Send a transactional email using the configured provider.
 */
export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const cfg = await loadEmailConfig();

  if (cfg.provider === "none" || !cfg.provider) {
    console.warn("[Email] No email provider configured. Configure one in Super Admin → Configuration → Email Settings.");
    return { sent: false, error: "no_provider" };
  }

  try {
    let result: SendEmailResult;
    switch (cfg.provider) {
      case "resend":    result = await sendViaResend(options, cfg); break;
      case "sendgrid":  result = await sendViaSendGrid(options, cfg); break;
      case "mailgun":   result = await sendViaMailgun(options, cfg); break;
      case "smtp":      result = await sendViaSmtp(options, cfg); break;
      default:          return { sent: false, error: "Unknown provider" };
    }
    if (result.sent) {
      console.log(`[Email] Sent via ${cfg.provider} to ${options.to} — id: ${result.id}`);
      void logEmail({ to: options.to, subject: options.subject, provider: cfg.provider, status: "sent", messageId: result.id });
    } else {
      console.warn(`[Email] Failed via ${cfg.provider}: ${result.error}`);
      void logEmail({ to: options.to, subject: options.subject, provider: cfg.provider, status: "failed", errorMessage: result.error });
    }
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Email] Error sending via ${cfg.provider}: ${msg}`);
    void logEmail({ to: options.to, subject: options.subject, provider: cfg.provider, status: "failed", errorMessage: msg });
    return { sent: false, error: msg };
  }
}

/**
 * Send a test email to verify the current configuration.
 */
export async function sendTestEmail(toAddress: string): Promise<SendEmailResult> {
  return sendEmail({
    to: toAddress,
    subject: "LendAutomate — Email Configuration Test ✅",
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:40px auto;padding:32px;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;">
        <h2 style="color:#0f172a;margin:0 0 16px;">✅ Email Configuration Working</h2>
        <p style="color:#475569;margin:0 0 12px;">Your LendAutomate email provider is correctly configured and sending emails successfully.</p>
        <p style="color:#94a3b8;font-size:13px;margin:0;">Sent at: ${new Date().toISOString()}</p>
      </div>
    `,
  });
}

/**
 * Build the branded HTML email for a user invite (set-password link).
 */
export function buildUserInviteEmail(opts: {
  userName: string;
  tenantName: string;
  inviteUrl: string;
  expiresAt: Date;
  inviterName: string;
  role: string;
}): string {
  const expiryStr = opts.expiresAt.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const roleLabel = opts.role === "admin" ? "Administrator" : "Staff User";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Activate your LendAutomate account</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);padding:32px;text-align:center;">
          <h2 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">LendAutomate</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Private Lending Platform</p>
        </td></tr>
        <tr><td style="padding:40px 32px 24px;">
          <h1 style="margin:0 0 8px;font-size:26px;font-weight:700;color:#0f172a;">You've been invited!</h1>
          <p style="margin:0 0 16px;color:#475569;font-size:16px;line-height:1.6;">Hi <strong>\${opts.userName}</strong>, <strong>\${opts.inviterName}</strong> has invited you to join <strong>\${opts.tenantName}</strong> on LendAutomate as a <strong>\${roleLabel}</strong>.</p>
          <p style="margin:0 0 24px;color:#475569;font-size:14px;">Click the button below to set your password and activate your account:</p>
          <div style="text-align:center;">
            <a href="\${opts.inviteUrl}" style="display:inline-block;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;">Set Password &amp; Activate &rarr;</a>
            <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">Or copy: <a href="\${opts.inviteUrl}" style="color:#0ea5e9;word-break:break-all;">\${opts.inviteUrl}</a></p>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0 0 8px;color:#64748b;font-size:13px;">&#9200; Expires: <strong>\${expiryStr}</strong></p>
          <p style="margin:0;color:#94a3b8;font-size:12px;">If you didn't expect this, you can safely ignore it.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Build a softer follow-up reminder email for pending users who haven't accepted yet.
 */
export function buildInviteReminderEmail(opts: {
  userName: string;
  tenantName: string;
  inviteUrl: string;
  expiresAt: Date;
  inviterName: string;
  daysSinceInvite: number;
}): string {
  const expiryStr = opts.expiresAt.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const daysLeft = Math.max(0, Math.ceil((opts.expiresAt.getTime() - Date.now()) / 86400000));
  const urgencyNote = daysLeft <= 1
    ? `<p style="margin:0;color:#b45309;font-size:12px;">&#9888; Your link expires very soon — contact your admin if you need it resent.</p>`
    : `<p style="margin:0;color:#b45309;font-size:12px;">If you didn't expect this invitation, you can safely ignore it.</p>`;
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Reminder: Your LendAutomate invitation</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);padding:32px;text-align:center;">
          <h2 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">LendAutomate</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Private Lending Platform</p>
        </td></tr>
        <tr><td style="padding:40px 32px 24px;">
          <h1 style="margin:0 0 8px;font-size:24px;font-weight:700;color:#0f172a;">Just a friendly reminder &#128075;</h1>
          <p style="margin:0 0 16px;color:#475569;font-size:16px;line-height:1.6;">Hi <strong>${opts.userName}</strong>, we noticed you haven't had a chance to activate your <strong>${opts.tenantName}</strong> account yet.</p>
          <p style="margin:0 0 24px;color:#475569;font-size:14px;">Your invitation from <strong>${opts.inviterName}</strong> is still waiting. Click below whenever you're ready — it only takes a minute:</p>
          <div style="text-align:center;">
            <a href="${opts.inviteUrl}" style="display:inline-block;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;">Activate My Account &rarr;</a>
            <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">Or copy: <a href="${opts.inviteUrl}" style="color:#0ea5e9;word-break:break-all;">${opts.inviteUrl}</a></p>
          </div>
        </td></tr>
        <tr><td style="background:#fffbeb;padding:20px 32px;border-top:1px solid #fde68a;">
          <p style="margin:0 0 4px;color:#92400e;font-size:13px;">&#9201; Your link expires <strong>${expiryStr}</strong>${daysLeft > 0 ? ` (${daysLeft} day${daysLeft !== 1 ? 's' : ''} left)` : ' — contact your admin to resend'}.</p>
          ${urgencyNote}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Get the public site URL from platform_config (category='general', key='site_url').
 * Falls back to APP_URL env var, then https://app.lendautomate.com.
 * Use this instead of VITE_OAUTH_PORTAL_URL when constructing portal magic-link URLs.
 */
export async function getSiteUrl(): Promise<string> {
  try {
    const { getDb } = await import("../db");
    const { platformConfig } = await import("../../drizzle/schema");
    const db = await getDb();
    if (!db) throw new Error("No DB");
    const rows = await db.select({ configValue: platformConfig.configValue })
      .from(platformConfig)
      .where(eq(platformConfig.configKey, "site_url"))
      .limit(1);
    if (rows.length > 0 && rows[0].configValue) {
      return rows[0].configValue.replace(/\/$/, "");
    }
  } catch {
    // fall through to env / hardcoded default
  }
  return (process.env.APP_URL || "https://app.lendautomate.com").replace(/\/$/, "");
}

/**
 * Log an email send attempt to the email_log table. Non-blocking.
 */
export async function logEmail(opts: {
  to: string;
  subject: string;
  provider: string;
  status: "sent" | "failed" | "skipped";
  messageId?: string;
  errorMessage?: string;
  tenantId?: number;
  category?: string;
}): Promise<void> {
  try {
    const { getDb } = await import("../db");
    const { emailLog } = await import("../../drizzle/schema");
    const db = await getDb();
    if (!db) return;
    await db.insert(emailLog).values({
      toAddress: opts.to,
      subject: opts.subject,
      provider: opts.provider,
      status: opts.status,
      messageId: opts.messageId,
      errorMessage: opts.errorMessage,
      tenantId: opts.tenantId,
      category: opts.category,
    });
  } catch {
    // non-blocking
  }
}

export function buildTenantInviteEmail(opts: {
  contactName: string;
  companyName: string;
  inviteUrl: string;
  expiresAt: Date;
  personalMessage?: string;
  senderName: string;
}): string {
  const expiryStr = opts.expiresAt.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const personalMessageBlock = opts.personalMessage
    ? `<tr><td style="padding:0 32px 24px;">
        <div style="background:#f0f9ff;border-left:4px solid #0ea5e9;padding:16px 20px;border-radius:0 8px 8px 0;">
          <p style="margin:0;color:#0369a1;font-size:14px;font-style:italic;">"${opts.personalMessage}"</p>
          <p style="margin:8px 0 0;color:#0284c7;font-size:12px;font-weight:600;">— ${opts.senderName}</p>
        </div>
      </td></tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>You're Invited to LendAutomate</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);padding:32px;text-align:center;">
          <h2 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">LendAutomate</h2>
          <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Private Lending Platform</p>
        </td></tr>
        <tr><td style="background:#ffffff;padding:0;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="padding:40px 32px 24px;">
              <h1 style="margin:0 0 8px;font-size:26px;font-weight:700;color:#0f172a;">You're Invited!</h1>
              <p style="margin:0;color:#475569;font-size:16px;line-height:1.6;">Hi <strong>${opts.contactName}</strong>, <strong>${opts.senderName}</strong> has invited <strong>${opts.companyName}</strong> to join LendAutomate.</p>
            </td></tr>
            ${personalMessageBlock}
            <tr><td style="padding:0 32px 32px;text-align:center;">
              <p style="margin:0 0 20px;color:#475569;font-size:14px;">Click the button below to set up your account:</p>
              <a href="${opts.inviteUrl}" style="display:inline-block;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;">Accept Invitation &rarr;</a>
              <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">Or copy: <a href="${opts.inviteUrl}" style="color:#0ea5e9;word-break:break-all;">${opts.inviteUrl}</a></p>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0 0 8px;color:#64748b;font-size:13px;">⏰ Expires: <strong>${expiryStr}</strong></p>
          <p style="margin:0;color:#94a3b8;font-size:12px;">If you didn't expect this, you can safely ignore it.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
