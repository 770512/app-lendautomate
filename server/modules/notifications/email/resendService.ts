/**
 * Resend Email Service Integration
 * Handles sending emails via Resend API
 */

import { Resend } from "resend";
import { RESEND_CONFIG, EMAIL_TEMPLATE_CONFIG } from "../config";
import type { SendEmailResult } from "../types";

/**
 * Initialize Resend client
 */
const resendClient = RESEND_CONFIG.enabled ? new Resend(RESEND_CONFIG.apiKey) : null;

/**
 * Email send options
 */
export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  from?: string;
}

/**
 * Send email via Resend
 */
export async function sendEmail(options: EmailOptions): Promise<SendEmailResult> {
  try {
    if (!resendClient) {
      console.error("[Resend] Email service not configured");
      return {
        success: false,
        error: "Email service not configured",
      };
    }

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

    const response = await resendClient.emails.send({
      from: options.from || EMAIL_TEMPLATE_CONFIG.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      replyTo: options.replyTo || EMAIL_TEMPLATE_CONFIG.replyTo,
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
 * Send digest email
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
    replyTo: EMAIL_TEMPLATE_CONFIG.replyTo,
  });
}

/**
 * Send test email
 */
export async function sendTestEmail(to: string, userName: string): Promise<SendEmailResult> {
  const { generateTestEmailHtml, generateTestEmailText } = await import("./templates");

  const html = generateTestEmailHtml(userName);
  const text = generateTestEmailText(userName);

  return sendEmail({
    to,
    subject: "Test Email - Lend Automate",
    html,
    text,
    from: "test@lendautomate.com",
  });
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
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Check if Resend API is configured
 */
export function isResendConfigured(): boolean {
  return RESEND_CONFIG.enabled;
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
    if (!resendClient) {
      return {
        configured: false,
        status: "error",
        message: "Resend client not initialized",
      };
    }

    // Resend doesn't have a health check endpoint, so we assume it's ready if configured
    return {
      configured: true,
      status: "ready",
      message: "Resend API is configured and ready",
    };
  } catch (error) {
    return {
      configured: true,
      status: "error",
      message: `Resend API error: ${error instanceof Error ? error.message : "Unknown error"}`,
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

/**
 * Retry email send with exponential backoff
 */
export async function sendEmailWithRetry(
  options: EmailOptions,
  maxAttempts: number = RESEND_CONFIG.retryAttempts
): Promise<SendEmailResult> {
  let lastError: SendEmailResult | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await sendEmail(options);

      if (result.success) {
        return result;
      }

      lastError = result;

      // Check if error is retryable
      if (!isRetryableError(result.error || "")) {
        return result;
      }

      // Wait before retry (exponential backoff)
      if (attempt < maxAttempts) {
        const delay = RESEND_CONFIG.retryDelayMs * Math.pow(2, attempt - 1);
        console.log(`[Resend] Retry attempt ${attempt}/${maxAttempts} after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    } catch (error) {
      console.error(`[Resend] Error on attempt ${attempt}:`, error);
      lastError = {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  return lastError || { success: false, error: "Max retry attempts exceeded" };
}

/**
 * Check if error is retryable
 */
function isRetryableError(error: string): boolean {
  const retryablePatterns = [
    "timeout",
    "network",
    "temporarily",
    "unavailable",
    "rate limit",
    "too many requests",
  ];

  const lowerError = error.toLowerCase();
  return retryablePatterns.some(pattern => lowerError.includes(pattern));
}

/**
 * Validate batch email list
 */
export function validateBatchEmails(emails: EmailOptions[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!Array.isArray(emails) || emails.length === 0) {
    errors.push("Email list must be a non-empty array");
    return { valid: false, errors };
  }

  emails.forEach((email, idx) => {
    if (!email.to) {
      errors.push(`Email ${idx}: Missing recipient address`);
    } else if (!isValidEmail(email.to)) {
      errors.push(`Email ${idx}: Invalid email address: ${email.to}`);
    }

    if (!email.subject) {
      errors.push(`Email ${idx}: Missing subject`);
    }

    if (!email.html) {
      errors.push(`Email ${idx}: Missing HTML content`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}
