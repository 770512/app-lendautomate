import { requireDb } from "../../db";
import { alertNotifications, alertLogs, alertThresholds } from "../../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "../../_core/logger";
import { AlertCheckResult } from "./alertMonitor";

// Use Resend API (already available via RESEND_API_KEY environment variable)
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_API_URL = "https://api.resend.com/emails";

export interface EmailNotificationPayload {
  alertLogId: number;
  tenantId: number;
  recipientEmail: string;
  alertType: string;
  severity: "info" | "warning" | "critical";
  metricName: string;
  metricValue: number;
  thresholdValue: number;
  message: string;
}

/**
 * Email notification service
 * Sends alert notifications via Resend email service
 */
export class EmailNotificationService {
  /**
   * Send email notification for alert
   */
  static async sendAlertNotification(
    payload: EmailNotificationPayload
  ): Promise<boolean> {
    try {
      if (!RESEND_API_KEY) {
        logger.warn(
          "[EmailNotificationService] RESEND_API_KEY not configured, skipping email"
        );
        return false;
      }

      // Create notification record
      const notificationId = await this.createNotificationRecord(payload);

      // Prepare email content
      const emailContent = this.generateEmailContent(payload);

      // Send email via Resend
      const success = await this.sendViaResend(
        payload.recipientEmail,
        emailContent
      );

      if (success) {
        // Update notification status
        await this.updateNotificationStatus(notificationId, "sent", null);
        logger.info(
          `[EmailNotificationService] Email sent to ${payload.recipientEmail} for alert ${payload.alertLogId}`
        );
        return true;
      } else {
        // Update notification status with error
        await this.updateNotificationStatus(
          notificationId,
          "failed",
          "Failed to send via Resend"
        );
        logger.error(
          `[EmailNotificationService] Failed to send email to ${payload.recipientEmail}`
        );
        return false;
      }
    } catch (error) {
      logger.error("[EmailNotificationService] Error sending notification:", error);
      return false;
    }
  }

  /**
   * Send notifications for alert to all configured recipients
   */
  static async sendNotificationsForAlert(
    tenantId: number,
    alertLogId: number,
    alertCheckResult: AlertCheckResult
  ): Promise<void> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get alert threshold configuration
      const config = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, tenantId),
      });

      if (!config || !config.enableEmailNotifications) {
        logger.debug(
          `[EmailNotificationService] Email notifications disabled for tenant ${tenantId}`
        );
        return;
      }

      // Parse email recipients
      const recipients = config.emailRecipients
        .split(",")
        .map((email: any) => email.trim())
        .filter((email: any) => email.length > 0);

      if (recipients.length === 0) {
        logger.warn(
          `[EmailNotificationService] No email recipients configured for tenant ${tenantId}`
        );
        return;
      }

      // Send email to each recipient
      for (const recipientEmail of recipients) {
        const payload: EmailNotificationPayload = {
          alertLogId,
          tenantId,
          recipientEmail,
          alertType: alertCheckResult.alertType,
          severity: alertCheckResult.severity,
          metricName: alertCheckResult.metricName,
          metricValue: alertCheckResult.metricValue,
          thresholdValue: alertCheckResult.thresholdValue,
          message: alertCheckResult.message,
        };

        await this.sendAlertNotification(payload);
      }
    } catch (error) {
      logger.error(
        "[EmailNotificationService] Error sending notifications for alert:",
        error
      );
    }
  }

  /**
   * Create notification record in database
   */
  private static async createNotificationRecord(
    payload: EmailNotificationPayload
  ): Promise<number> {
    const db = await requireDb();
    const [result] = await db.insert(alertNotifications).values({
      tenantId: payload.tenantId,
      alertLogId: payload.alertLogId,
      recipientEmail: payload.recipientEmail,
      status: "pending" as any,
      attemptCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return result.insertId;
  }

  /**
   * Update notification status
   */
  private static async updateNotificationStatus(
    notificationId: number,
    status: "pending" | "sent" | "failed" | "bounced",
    errorMessage: string | null
  ): Promise<void> {
    const db = await requireDb();
    await db
      .update(alertNotifications)
      .set({
        status: status as any,
        attemptCount: (await db.query.alertNotifications.findFirst({
          where: eq(alertNotifications.id, notificationId),
        }))?.attemptCount ?? 0 + 1,
        lastAttemptAt: new Date(),
        sentAt: status === "sent" ? new Date() : null,
        errorMessage: errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(alertNotifications.id, notificationId));
  }

  /**
   * Generate email content
   */
  private static generateEmailContent(
    payload: EmailNotificationPayload
  ): {
    subject: string;
    html: string;
    text: string;
  } {
    const severityColor =
      payload.severity === "critical"
        ? "#dc2626"
        : payload.severity === "warning"
          ? "#f59e0b"
          : "#3b82f6";

    const severityLabel = payload.severity.toUpperCase();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: ${severityColor}; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; }
    .metric { background-color: white; padding: 15px; margin: 10px 0; border-left: 4px solid ${severityColor}; border-radius: 4px; }
    .metric-label { font-weight: 600; color: #666; font-size: 12px; text-transform: uppercase; }
    .metric-value { font-size: 24px; font-weight: bold; color: #1f2937; margin: 5px 0; }
    .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0; font-size: 20px;">🚨 Alert: ${payload.alertType.replace(/_/g, " ").toUpperCase()}</h2>
      <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">Severity: <strong>${severityLabel}</strong></p>
    </div>
    <div class="content">
      <p><strong>${payload.message}</strong></p>
      
      <div class="metric">
        <div class="metric-label">Current Value</div>
        <div class="metric-value">${payload.metricValue.toFixed(2)}</div>
        <div style="color: #999; font-size: 12px;">Metric: ${payload.metricName}</div>
      </div>
      
      <div class="metric">
        <div class="metric-label">Threshold</div>
        <div class="metric-value">${payload.thresholdValue.toFixed(2)}</div>
        <div style="color: #999; font-size: 12px;">Maximum acceptable value</div>
      </div>
      
      <div class="metric">
        <div class="metric-label">Alert Type</div>
        <div style="font-size: 14px; color: #1f2937; margin-top: 5px;">${payload.alertType.replace(/_/g, " ")}</div>
      </div>
      
      <div class="footer">
        <p>This is an automated alert from your Mortgage Automator system. Please do not reply to this email.</p>
        <p>Tenant ID: ${payload.tenantId} | Alert Log ID: ${payload.alertLogId}</p>
        <p>Timestamp: ${new Date().toISOString()}</p>
      </div>
    </div>
  </div>
</body>
</html>
    `;

    const text = `
ALERT: ${payload.alertType.replace(/_/g, " ").toUpperCase()}
Severity: ${severityLabel}

${payload.message}

Current Value: ${payload.metricValue.toFixed(2)}
Threshold: ${payload.thresholdValue.toFixed(2)}
Metric: ${payload.metricName}

This is an automated alert from your Mortgage Automator system.
Tenant ID: ${payload.tenantId}
Alert Log ID: ${payload.alertLogId}
Timestamp: ${new Date().toISOString()}
    `;

    return {
      subject: `[${severityLabel}] Alert: ${payload.alertType.replace(/_/g, " ")}`,
      html,
      text,
    };
  }

  /**
   * Send email via Resend API
   */
  private static async sendViaResend(
    recipientEmail: string,
    emailContent: {
      subject: string;
      html: string;
      text: string;
    }
  ): Promise<boolean> {
    try {
      const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "alerts@mortgageautomator.com",
          to: recipientEmail,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        logger.error(`[EmailNotificationService] Resend API error: ${error}`);
        return false;
      }

      const data = (await response.json()) as any;
      logger.debug(
        `[EmailNotificationService] Email sent successfully: ${data.id}`
      );
      return true;
    } catch (error) {
      logger.error(
        "[EmailNotificationService] Error calling Resend API:",
        error
      );
      return false;
    }
  }

  /**
   * Retry failed notifications
   */
  static async retryFailedNotifications(maxRetries: number = 3): Promise<void> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get failed notifications that haven't exceeded max retries
      const failedNotifications = await db.query.alertNotifications.findMany({
        where: and(
          eq(alertNotifications.status, "failed" as any),
          // @ts-ignore - attemptCount comparison
          // (attemptCount < maxRetries)
        ),
        limit: 10,
      });

      for (const notification of failedNotifications) {
        const db = await requireDb();
        if (notification.attemptCount >= maxRetries) {
          continue;
        }

        // Get alert log details
        const alertLog = await db.query.alertLogs.findFirst({
          where: eq(alertLogs.id, notification.alertLogId),
        });

        if (!alertLog) {
          continue;
        }

        // Retry sending
        const payload: EmailNotificationPayload = {
          alertLogId: notification.alertLogId,
          tenantId: notification.tenantId,
          recipientEmail: notification.recipientEmail,
          alertType: alertLog.alertType,
          severity: alertLog.severity as any,
          metricName: alertLog.metricName,
          metricValue: parseFloat(alertLog.metricValue.toString()),
          thresholdValue: parseFloat((alertLog.thresholdValue ?? 0).toString()),
          message: alertLog.message,
        };

        await this.sendAlertNotification(payload);
      }
    } catch (error) {
      logger.error(
        "[EmailNotificationService] Error retrying failed notifications:",
        error
      );
    }
  }

  /**
   * Get notification statistics
   */
  static async getNotificationStats(tenantId: number): Promise<{
    totalNotifications: number;
    sentNotifications: number;
    failedNotifications: number;
    pendingNotifications: number;
    bouncedNotifications: number;
  }> {
    try {
      const db = await requireDb();
      const notifications = await db.query.alertNotifications.findMany({
        where: eq(alertNotifications.tenantId, tenantId),
      });

      return {
        totalNotifications: notifications.length,
        sentNotifications: notifications.filter((n: any) => n.status === "sent")
          .length,
        failedNotifications: notifications.filter((n: any) => n.status === "failed")
          .length,
        pendingNotifications: notifications.filter((n: any) => n.status === "pending")
          .length,
        bouncedNotifications: notifications.filter((n: any) => n.status === "bounced")
          .length,
      };
    } catch (error) {
      logger.error(
        "[EmailNotificationService] Error getting notification stats:",
        error
      );
      return {
        totalNotifications: 0,
        sentNotifications: 0,
        failedNotifications: 0,
        pendingNotifications: 0,
        bouncedNotifications: 0,
      };
    }
  }
}
