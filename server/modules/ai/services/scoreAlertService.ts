import { db, requireDb } from "../../../db";
import { notifyOwner } from "~server/_core/notification";
import { eq, and, gt, lt } from "drizzle-orm";

/**
 * Score Alert Service
 * Monitors AI scores against thresholds and triggers alerts
 */

export interface ScoreAlert {
  dealId: number;
  borrowerId: number;
  alertType: "credit_score_low" | "risk_score_high" | "anomaly_detected";
  score: number;
  threshold: number;
  severity: "info" | "warning" | "critical";
  message: string;
  timestamp: Date;
}

export interface ScoreAlertConfig {
  creditScoreLowThreshold: number; // Alert if credit score < this
  riskScoreHighThreshold: number; // Alert if risk score > this
  anomalyThreshold: number; // Alert if anomalies > this
  enableAlerts: boolean;
  notifyLoanOfficer: boolean;
  notifyUnderwriter: boolean;
}

const DEFAULT_CONFIG: ScoreAlertConfig = {
  creditScoreLowThreshold: 50,
  riskScoreHighThreshold: 70,
  anomalyThreshold: 2,
  enableAlerts: true,
  notifyLoanOfficer: true,
  notifyUnderwriter: true,
};

/**
 * Check if score triggers an alert
 */
export async function checkScoreAlerts(
  dealId: number,
  borrowerId: number,
  scores: {
    creditScore: number;
    riskScore: number;
    anomalies: number;
  },
  config: Partial<ScoreAlertConfig> = {}
): Promise<ScoreAlert[]> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  if (!finalConfig.enableAlerts) {
    return [];
  }

  const alerts: ScoreAlert[] = [];

  // Check credit score
  if (scores.creditScore < finalConfig.creditScoreLowThreshold) {
    alerts.push({
      dealId,
      borrowerId,
      alertType: "credit_score_low",
      score: scores.creditScore,
      threshold: finalConfig.creditScoreLowThreshold,
      severity: scores.creditScore < 40 ? "critical" : "warning",
      message: `Credit score ${scores.creditScore} is below threshold of ${finalConfig.creditScoreLowThreshold}`,
      timestamp: new Date(),
    });
  }

  // Check risk score
  if (scores.riskScore > finalConfig.riskScoreHighThreshold) {
    alerts.push({
      dealId,
      borrowerId,
      alertType: "risk_score_high",
      score: scores.riskScore,
      threshold: finalConfig.riskScoreHighThreshold,
      severity: scores.riskScore > 80 ? "critical" : "warning",
      message: `Risk score ${scores.riskScore} exceeds threshold of ${finalConfig.riskScoreHighThreshold}`,
      timestamp: new Date(),
    });
  }

  // Check anomalies
  if (scores.anomalies > finalConfig.anomalyThreshold) {
    alerts.push({
      dealId,
      borrowerId,
      alertType: "anomaly_detected",
      score: scores.anomalies,
      threshold: finalConfig.anomalyThreshold,
      severity: scores.anomalies > 5 ? "critical" : "warning",
      message: `${scores.anomalies} anomalies detected in documents (threshold: ${finalConfig.anomalyThreshold})`,
      timestamp: new Date(),
    });
  }

  return alerts;
}

/**
 * Send alert notifications
 */
export async function sendScoreAlerts(
  alerts: ScoreAlert[],
  dealId: number,
  loanOfficerEmail?: string,
  underwriterEmail?: string
): Promise<boolean> {
  if (alerts.length === 0) {
    return true;
  }

  const alertSummary = alerts
    .map((a) => `• ${a.message} (Severity: ${a.severity.toUpperCase()})`)
    .join("\n");

  const emailContent = `
AI Score Alert for Deal #${dealId}

${alertSummary}

Please review this deal immediately and take appropriate action.

Timestamp: ${new Date().toISOString()}
  `.trim();

  try {
    // Notify loan officer
    if (loanOfficerEmail) {
      await notifyOwner({
        title: `AI Score Alert - Deal #${dealId}`,
        content: emailContent,
      });
    }

    // Notify underwriter
    if (underwriterEmail) {
      await notifyOwner({
        title: `AI Score Alert - Deal #${dealId} (Underwriter)`,
        content: emailContent,
      });
    }

    return true;
  } catch (error) {
    console.error("Failed to send score alerts:", error);
    return false;
  }
}

/**
 * Get alert history for a deal
 */
export async function getScoreAlertHistory(
  dealId: number,
  limit: number = 50
): Promise<ScoreAlert[]> {
  // This would query from a score_alerts table if it existed
  // For now, return empty array as this requires schema extension
  return [];
}

/**
 * Get alert statistics
 */
export async function getAlertStatistics(
  tenantId: number,
  timeWindowDays: number = 30
): Promise<{
  totalAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  infoAlerts: number;
  mostCommonAlert: string | null;
  affectedDeals: number;
}> {
  // This would query from a score_alerts table
  // For now, return mock statistics
  return {
    totalAlerts: 0,
    criticalAlerts: 0,
    warningAlerts: 0,
    infoAlerts: 0,
    mostCommonAlert: null,
    affectedDeals: 0,
  };
}

/**
 * Suppress alerts for a deal temporarily
 */
export async function suppressAlerts(
  dealId: number,
  durationMinutes: number = 60,
  reason: string = "Maintenance"
): Promise<boolean> {
  // This would create a suppression record
  // For now, just log it
  console.log(
    `Suppressing alerts for deal ${dealId} for ${durationMinutes} minutes: ${reason}`
  );
  return true;
}

/**
 * Check if alerts are suppressed for a deal
 */
export async function areAlertsSuppressed(dealId: number): Promise<boolean> {
  // This would check suppression table
  // For now, always return false
  return false;
}
