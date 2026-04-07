import { notifyOwner } from '../_core/notification';

export interface PatternDegradationAlert {
  patternId: string;
  patternName: string;
  previousHealthScore: number;
  currentHealthScore: number;
  degradationPercentage: number;
  falsePositiveRate: number;
  affectedErrorCount: number;
  incidentTimelineUrl: string;
  rollbackUrl: string;
  timestamp: Date;
  severity: 'warning' | 'critical';
}

export class PatternAlertNotificationService {
  /**
   * Send real-time alert for pattern degradation
   */
  static async sendPatternDegradationAlert(alert: PatternDegradationAlert): Promise<boolean> {
    try {
      const severityEmoji = alert.severity === 'critical' ? '🚨' : '⚠️';
      const title = `${severityEmoji} Pattern Degradation Alert: ${alert.patternName}`;

      const content = `
**Pattern Performance Degradation Detected**

**Pattern:** ${alert.patternName} (ID: ${alert.patternId})
**Severity:** ${alert.severity.toUpperCase()}
**Health Score Drop:** ${alert.previousHealthScore.toFixed(2)} → ${alert.currentHealthScore.toFixed(2)} (${alert.degradationPercentage.toFixed(1)}% decline)

**Current Metrics:**
- False Positive Rate: ${(alert.falsePositiveRate * 100).toFixed(2)}%
- Affected Errors: ${alert.affectedErrorCount}

**Quick Actions:**
1. [View Incident Timeline](${alert.incidentTimelineUrl})
2. [Initiate Rollback](${alert.rollbackUrl})
3. [View Pattern Performance](${alert.incidentTimelineUrl})

**Recommendation:** Review the incident timeline immediately and consider rollback if false positive rate exceeds 10%.

Time: ${alert.timestamp.toISOString()}
      `.trim();

      return await notifyOwner({ title, content });
    } catch (error) {
      console.error('[PatternAlert] Failed to send degradation alert:', error);
      return false;
    }
  }

  /**
   * Send alert for multiple patterns degrading simultaneously
   */
  static async sendMultiplePatternAlert(alerts: PatternDegradationAlert[]): Promise<boolean> {
    if (alerts.length === 0) return false;

    try {
      const title = `🚨 Multiple Patterns Degrading: ${alerts.length} patterns affected`;

      const patternsList = alerts
        .map(
          (a) =>
            `- **${a.patternName}**: ${a.previousHealthScore.toFixed(2)} → ${a.currentHealthScore.toFixed(2)} (${a.degradationPercentage.toFixed(1)}% decline)`
        )
        .join('\n');

      const content = `
**Multiple Pattern Degradation Detected**

${patternsList}

**Recommended Actions:**
1. Check if there's a common root cause affecting multiple patterns
2. Review recent system changes or deployments
3. Consider rolling back the most critical patterns first

**View Dashboard:** [Pattern Performance Dashboard](https://app.lendautomate.com/admin/pattern-performance)
      `.trim();

      return await notifyOwner({ title, content });
    } catch (error) {
      console.error('[PatternAlert] Failed to send multiple pattern alert:', error);
      return false;
    }
  }

  /**
   * Send alert when pattern recovers after degradation
   */
  static async sendPatternRecoveryAlert(
    patternId: string,
    patternName: string,
    recoveredHealthScore: number,
    recoveryTime: number // in minutes
  ): Promise<boolean> {
    try {
      const title = `✅ Pattern Recovery: ${patternName}`;

      const content = `
**Pattern Performance Recovered**

**Pattern:** ${patternName} (ID: ${patternId})
**Recovered Health Score:** ${recoveredHealthScore.toFixed(2)}
**Recovery Time:** ${recoveryTime} minutes

The pattern has automatically recovered and is now performing within acceptable parameters.
No action is required unless you want to review the incident.

**View Details:** [Pattern Performance Dashboard](https://app.lendautomate.com/admin/pattern-performance)
      `.trim();

      return await notifyOwner({ title, content });
    } catch (error) {
      console.error('[PatternAlert] Failed to send recovery alert:', error);
      return false;
    }
  }

  /**
   * Detect pattern degradation based on metrics
   */
  static detectDegradation(
    patternId: string,
    patternName: string,
    previousMetrics: {
      healthScore: number;
      falsePositiveRate: number;
      errorCount: number;
    },
    currentMetrics: {
      healthScore: number;
      falsePositiveRate: number;
      errorCount: number;
    }
  ): PatternDegradationAlert | null {
    const healthScoreDrop = previousMetrics.healthScore - currentMetrics.healthScore;
    const degradationPercentage = (healthScoreDrop / previousMetrics.healthScore) * 100;

    // Alert if health score drops more than 15% or false positive rate exceeds 10%
    if (degradationPercentage > 15 || currentMetrics.falsePositiveRate > 0.1) {
      const severity = degradationPercentage > 30 || currentMetrics.falsePositiveRate > 0.15 ? 'critical' : 'warning';

      return {
        patternId,
        patternName,
        previousHealthScore: previousMetrics.healthScore,
        currentHealthScore: currentMetrics.healthScore,
        degradationPercentage,
        falsePositiveRate: currentMetrics.falsePositiveRate,
        affectedErrorCount: currentMetrics.errorCount,
        incidentTimelineUrl: `https://app.lendautomate.com/admin/error-incidents?pattern=${patternId}`,
        rollbackUrl: `https://app.lendautomate.com/admin/pattern-performance?action=rollback&pattern=${patternId}`,
        timestamp: new Date(),
        severity,
      };
    }

    return null;
  }

  /**
   * Check if pattern has recovered from degradation
   */
  static checkRecovery(
    previousHealthScore: number,
    currentHealthScore: number,
    recoveryThreshold: number = 0.95 // 95% of original
  ): boolean {
    return currentHealthScore >= previousHealthScore * recoveryThreshold;
  }
}
