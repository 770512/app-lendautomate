import { Resend } from "resend";

/**
 * Resend Email Service
 * Handles sending emails via Resend API
 */

const resend = new Resend(process.env.RESEND_API_KEY);

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  from?: string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Send email via Resend
 */
export async function sendEmail(options: EmailOptions): Promise<SendEmailResult> {
  try {
    if (!options.to || !options.subject || !options.html) {
      return {
        success: false,
        error: "Missing required email fields: to, subject, html",
      };
    }

    // Validate email format
    if (!isValidEmail(options.to)) {
      return {
        success: false,
        error: `Invalid email address: ${options.to}`,
      };
    }

    const response = await resend.emails.send({
      from: options.from || "noreply@lendautomate.com",
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      replyTo: options.replyTo,
    });

    if (response.error) {
      console.error("[Resend] Email send error:", response.error);
      return {
        success: false,
        error: response.error.message || "Failed to send email",
      };
    }

    console.log("[Resend] Email sent successfully:", {
      to: options.to,
      messageId: response.data?.id,
      subject: options.subject,
    });

    return {
      success: true,
      messageId: response.data?.id,
    };
  } catch (error) {
    console.error("[Resend] Unexpected error sending email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Send batch emails
 */
export async function sendBatchEmails(emails: EmailOptions[]): Promise<SendEmailResult[]> {
  try {
    const results = await Promise.all(emails.map(email => sendEmail(email)));
    return results;
  } catch (error) {
    console.error("[Resend] Batch email error:", error);
    return emails.map(() => ({
      success: false,
      error: "Batch send failed",
    }));
  }
}

/**
 * Validate email format
 */
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Send notification digest email
 */
export async function sendDigestEmail(
  to: string,
  subject: string,
  html: string,
  text: string
): Promise<SendEmailResult> {
  return sendEmail({
    to,
    subject,
    html,
    text,
    from: "notifications@lendautomate.com",
    replyTo: "support@lendautomate.com",
  });
}

/**
 * Send test email
 */
export async function sendTestEmail(to: string): Promise<SendEmailResult> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Test Email from Lend Automate</h2>
      <p>This is a test email to verify your email configuration is working correctly.</p>
      <p style="color: #666; font-size: 12px; margin-top: 20px;">
        Sent at ${new Date().toISOString()}
      </p>
    </div>
  `;

  const text = "Test Email from Lend Automate\n\nThis is a test email to verify your email configuration is working correctly.";

  return sendEmail({
    to,
    subject: "Test Email - Lend Automate",
    html,
    text,
    from: "test@lendautomate.com",
  });
}

/**
 * Check if Resend API is configured
 */
export function isResendConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

/**
 * Get Resend API status
 */
export async function getResendStatus(): Promise<{
  configured: boolean;
  status: "ready" | "error" | "unconfigured";
  message: string;
}> {
  if (!isResendConfigured()) {
    return {
      configured: false,
      status: "unconfigured",
      message: "RESEND_API_KEY not configured",
    };
  }

  try {
    // Try to send a test email to verify API works
    const testResult = await sendTestEmail("test@example.com");

    if (testResult.success) {
      return {
        configured: true,
        status: "ready",
        message: "Resend API is configured and working",
      };
    } else {
      return {
        configured: true,
        status: "error",
        message: `Resend API error: ${testResult.error}`,
      };
    }
  } catch (error) {
    return {
      configured: true,
      status: "error",
      message: `Resend API connection error: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

/**
 * Format email address for display
 */
export function formatEmailAddress(email: string, name?: string): string {
  if (name) {
    return `${name} <${email}>`;
  }
  return email;
}

/**
 * Extract domain from email
 */
export function getEmailDomain(email: string): string {
  const parts = email.split("@");
  return parts.length === 2 ? parts[1] : "";
}

/**
 * Check if email is from corporate domain
 */
export function isCorporateEmail(email: string, corporateDomains: string[]): boolean {
  const domain = getEmailDomain(email);
  return corporateDomains.includes(domain);
}
