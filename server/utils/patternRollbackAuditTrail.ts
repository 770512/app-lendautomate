import { notifyOwner } from '../_core/notification';

export interface RollbackAuditEntry {
  auditId: string;
  patternId: string;
  patternName: string;
  rollbackReason: string;
  initiatedBy: string;
  initiatedAt: Date;
  completedAt: Date | null;
  status: 'pending' | 'completed' | 'failed';
  previousConfig: Record<string, unknown>;
  restoredConfig: Record<string, unknown>;
  performanceMetrics: {
    healthScoreBefore: number;
    healthScoreAfter: number;
    falsePositiveRateBefore: number;
    falsePositiveRateAfter: number;
    errorCountBefore: number;
    errorCountAfter: number;
    recoveryTimeMs: number;
  };
  notes: string;
}

export interface RollbackHistory {
  patternId: string;
  patternName: string;
  totalRollbacks: number;
  successfulRollbacks: number;
  failedRollbacks: number;
  averageRecoveryTimeMs: number;
  lastRollbackAt: Date | null;
  mostCommonReason: string;
  stabilityScore: number; // 0-1, based on rollback frequency
}

export class PatternRollbackAuditTrail {
  /**
   * Create rollback audit entry
   */
  static createAuditEntry(
    patternId: string,
    patternName: string,
    rollbackReason: string,
    initiatedBy: string,
    previousConfig: Record<string, unknown>,
    restoredConfig: Record<string, unknown>,
    performanceMetrics: RollbackAuditEntry['performanceMetrics'],
    notes: string
  ): RollbackAuditEntry {
    return {
      auditId: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patternId,
      patternName,
      rollbackReason,
      initiatedBy,
      initiatedAt: new Date(),
      completedAt: null,
      status: 'pending',
      previousConfig,
      restoredConfig,
      performanceMetrics,
      notes,
    };
  }

  /**
   * Mark rollback as completed
   */
  static markAsCompleted(
    entry: RollbackAuditEntry,
    performanceMetrics: RollbackAuditEntry['performanceMetrics']
  ): RollbackAuditEntry {
    return {
      ...entry,
      status: 'completed',
      completedAt: new Date(),
      performanceMetrics,
    };
  }

  /**
   * Mark rollback as failed
   */
  static markAsFailed(entry: RollbackAuditEntry, errorMessage: string): RollbackAuditEntry {
    return {
      ...entry,
      status: 'failed',
      completedAt: new Date(),
      notes: `${entry.notes}\n\nError: ${errorMessage}`,
    };
  }

  /**
   * Calculate recovery time in milliseconds
   */
  static calculateRecoveryTime(entry: RollbackAuditEntry): number {
    if (!entry.completedAt) return 0;
    return entry.completedAt.getTime() - entry.initiatedAt.getTime();
  }

  /**
   * Analyze rollback history for a pattern
   */
  static analyzeRollbackHistory(entries: RollbackAuditEntry[]): RollbackHistory {
    const patternId = entries[0]?.patternId || 'unknown';
    const patternName = entries[0]?.patternName || 'Unknown Pattern';

    const successful = entries.filter((e) => e.status === 'completed');
    const failed = entries.filter((e) => e.status === 'failed');

    const recoveryTimes = successful
      .filter((e) => e.completedAt)
      .map((e) => (e.completedAt!.getTime() - e.initiatedAt.getTime()) / 1000); // Convert to seconds

    const averageRecoveryTimeMs = recoveryTimes.length > 0 ? recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length * 1000 : 0;

    // Find most common rollback reason
    const reasonCounts: Record<string, number> = {};
    entries.forEach((e) => {
      reasonCounts[e.rollbackReason] = (reasonCounts[e.rollbackReason] || 0) + 1;
    });
    const mostCommonReason = Object.entries(reasonCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || 'unknown';

    // Calculate stability score (inverse of rollback frequency)
    // If pattern has been rolled back more than 3 times, stability is low
    const totalRollbacks = entries.length;
    const stabilityScore = Math.max(0, 1 - (totalRollbacks / 10)); // Decreases with more rollbacks

    return {
      patternId,
      patternName,
      totalRollbacks: entries.length,
      successfulRollbacks: successful.length,
      failedRollbacks: failed.length,
      averageRecoveryTimeMs,
      lastRollbackAt: entries[0]?.initiatedAt || null,
      mostCommonReason,
      stabilityScore,
    };
  }

  /**
   * Generate rollback summary for notifications
   */
  static generateRollbackSummary(entry: RollbackAuditEntry): string {
    const metrics = entry.performanceMetrics;
    const healthScoreChange = ((metrics.healthScoreAfter - metrics.healthScoreBefore) * 100).toFixed(1);
    const fprChange = ((metrics.falsePositiveRateAfter - metrics.falsePositiveRateBefore) * 100).toFixed(1);
    const errorChange = metrics.errorCountAfter - metrics.errorCountBefore;

    return `
Pattern Rollback Summary:
- Pattern: ${entry.patternName}
- Reason: ${entry.rollbackReason}
- Initiated by: ${entry.initiatedBy}
- Status: ${entry.status}
- Health Score Change: ${healthScoreChange}%
- False Positive Rate Change: ${fprChange}%
- Error Count Change: ${errorChange > 0 ? '+' : ''}${errorChange}
- Recovery Time: ${(entry.performanceMetrics.recoveryTimeMs / 1000).toFixed(2)}s
- Notes: ${entry.notes}
    `.trim();
  }

  /**
   * Detect problematic patterns based on rollback history
   */
  static identifyProblematicPatterns(histories: RollbackHistory[]): RollbackHistory[] {
    return histories
      .filter((h) => h.totalRollbacks >= 3 || h.stabilityScore < 0.5)
      .sort((a, b) => b.totalRollbacks - a.totalRollbacks);
  }

  /**
   * Generate audit trail report
   */
  static generateAuditReport(entries: RollbackAuditEntry[]): string {
    const successful = entries.filter((e) => e.status === 'completed').length;
    const failed = entries.filter((e) => e.status === 'failed').length;
    const pending = entries.filter((e) => e.status === 'pending').length;

    const avgRecoveryTime =
      entries
        .filter((e) => e.completedAt)
        .reduce((sum, e) => sum + (e.completedAt!.getTime() - e.initiatedAt.getTime()), 0) / Math.max(1, successful) /
      1000; // seconds

    return `
Pattern Rollback Audit Report:
- Total Rollbacks: ${entries.length}
- Successful: ${successful}
- Failed: ${failed}
- Pending: ${pending}
- Success Rate: ${((successful / entries.length) * 100).toFixed(1)}%
- Average Recovery Time: ${avgRecoveryTime.toFixed(2)}s
- Date Range: ${entries[entries.length - 1]?.initiatedAt.toISOString()} to ${entries[0]?.initiatedAt.toISOString()}
    `.trim();
  }
}

/**
 * Send rollback notification to owner
 */
export async function notifyRollback(entry: RollbackAuditEntry): Promise<void> {
  const summary = PatternRollbackAuditTrail.generateRollbackSummary(entry);

  await notifyOwner({
    title: `Pattern Rollback: ${entry.patternName}`,
    content: summary,
  });
}
