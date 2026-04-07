import { Database } from 'better-sqlite3';

export interface RollbackIncident {
  incidentId: string;
  patternId: string;
  rollbackReason: string;
  previousPatternConfig: Record<string, unknown>;
  currentPatternConfig: Record<string, unknown>;
  initiatedBy: string;
  initiatedAt: Date;
  completedAt: Date | null;
  status: 'pending' | 'completed' | 'failed';
  errorMessage: string | null;
  metricsBeforeRollback: {
    falsePositiveRate: number;
    errorReductionPercent: number;
    affectedUsers: number;
  };
  metricsAfterRollback: {
    falsePositiveRate: number;
    errorReductionPercent: number;
    affectedUsers: number;
  } | null;
}

export class PatternRollbackService {
  private db: Database;
  private readonly TABLE_NAME = 'pattern_rollback_incidents';

  constructor(db: Database) {
    this.db = db;
    this.initializeTable();
  }

  /**
   * Initialize the rollback incidents table
   */
  private initializeTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ${this.TABLE_NAME} (
        incident_id TEXT PRIMARY KEY,
        pattern_id TEXT NOT NULL,
        rollback_reason TEXT NOT NULL,
        previous_pattern_config TEXT NOT NULL,
        current_pattern_config TEXT NOT NULL,
        initiated_by TEXT NOT NULL,
        initiated_at DATETIME NOT NULL,
        completed_at DATETIME,
        status TEXT NOT NULL DEFAULT 'pending',
        error_message TEXT,
        metrics_before_rollback TEXT NOT NULL,
        metrics_after_rollback TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (pattern_id) REFERENCES error_suppression_patterns(id)
      );

      CREATE INDEX IF NOT EXISTS idx_pattern_rollback_pattern_id 
      ON ${this.TABLE_NAME}(pattern_id);
      
      CREATE INDEX IF NOT EXISTS idx_pattern_rollback_status 
      ON ${this.TABLE_NAME}(status);
    `);
  }

  /**
   * Initiate a rollback for a pattern
   */
  async initiateRollback(
    patternId: string,
    reason: string,
    previousConfig: Record<string, unknown>,
    currentConfig: Record<string, unknown>,
    initiatedBy: string,
    metricsBeforeRollback: {
      falsePositiveRate: number;
      errorReductionPercent: number;
      affectedUsers: number;
    }
  ): Promise<string> {
    const incidentId = `rollback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    try {
      const stmt = this.db.prepare(`
        INSERT INTO ${this.TABLE_NAME} (
          incident_id,
          pattern_id,
          rollback_reason,
          previous_pattern_config,
          current_pattern_config,
          initiated_by,
          initiated_at,
          status,
          metrics_before_rollback
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        incidentId,
        patternId,
        reason,
        JSON.stringify(previousConfig),
        JSON.stringify(currentConfig),
        initiatedBy,
        new Date().toISOString(),
        'pending',
        JSON.stringify(metricsBeforeRollback)
      );

      console.log(`[PatternRollback] Initiated rollback for pattern ${patternId}: ${incidentId}`);
      return incidentId;
    } catch (error) {
      console.error('[PatternRollback] Error initiating rollback:', error);
      throw error;
    }
  }

  /**
   * Complete a rollback with success status
   */
  async completeRollback(
    incidentId: string,
    metricsAfterRollback: {
      falsePositiveRate: number;
      errorReductionPercent: number;
      affectedUsers: number;
    }
  ): Promise<void> {
    try {
      const stmt = this.db.prepare(`
        UPDATE ${this.TABLE_NAME}
        SET 
          status = 'completed',
          completed_at = ?,
          metrics_after_rollback = ?
        WHERE incident_id = ?
      `);

      stmt.run(
        new Date().toISOString(),
        JSON.stringify(metricsAfterRollback),
        incidentId
      );

      console.log(`[PatternRollback] Completed rollback: ${incidentId}`);
    } catch (error) {
      console.error('[PatternRollback] Error completing rollback:', error);
      throw error;
    }
  }

  /**
   * Mark a rollback as failed
   */
  async failRollback(incidentId: string, errorMessage: string): Promise<void> {
    try {
      const stmt = this.db.prepare(`
        UPDATE ${this.TABLE_NAME}
        SET 
          status = 'failed',
          error_message = ?,
          completed_at = ?
        WHERE incident_id = ?
      `);

      stmt.run(
        errorMessage,
        new Date().toISOString(),
        incidentId
      );

      console.error(`[PatternRollback] Failed rollback: ${incidentId} - ${errorMessage}`);
    } catch (error) {
      console.error('[PatternRollback] Error failing rollback:', error);
      throw error;
    }
  }

  /**
   * Get rollback incident details
   */
  getRollbackIncident(incidentId: string): RollbackIncident | null {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM ${this.TABLE_NAME} WHERE incident_id = ?
      `);

      const row = stmt.get(incidentId) as any;
      if (!row) return null;

      return this.parseRow(row);
    } catch (error) {
      console.error('[PatternRollback] Error getting rollback incident:', error);
      return null;
    }
  }

  /**
   * Get all rollback incidents for a pattern
   */
  getPatternRollbackHistory(patternId: string): RollbackIncident[] {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM ${this.TABLE_NAME}
        WHERE pattern_id = ?
        ORDER BY initiated_at DESC
      `);

      const rows = stmt.all(patternId) as any[];
      return rows.map(row => this.parseRow(row));
    } catch (error) {
      console.error('[PatternRollback] Error getting rollback history:', error);
      return [];
    }
  }

  /**
   * Get recent rollback incidents
   */
  getRecentRollbacks(limit: number = 10): RollbackIncident[] {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM ${this.TABLE_NAME}
        ORDER BY initiated_at DESC
        LIMIT ?
      `);

      const rows = stmt.all(limit) as any[];
      return rows.map(row => this.parseRow(row));
    } catch (error) {
      console.error('[PatternRollback] Error getting recent rollbacks:', error);
      return [];
    }
  }

  /**
   * Get rollback statistics
   */
  getRollbackStats(): {
    totalRollbacks: number;
    successfulRollbacks: number;
    failedRollbacks: number;
    pendingRollbacks: number;
    averageRollbackTime: number;
  } {
    try {
      const stmt = this.db.prepare(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as successful,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
          AVG(CASE 
            WHEN status = 'completed' AND completed_at IS NOT NULL
            THEN (julianday(completed_at) - julianday(initiated_at)) * 24 * 60
            ELSE NULL
          END) as avg_time_minutes
        FROM ${this.TABLE_NAME}
      `);

      const row = stmt.get() as any;

      return {
        totalRollbacks: row.total || 0,
        successfulRollbacks: row.successful || 0,
        failedRollbacks: row.failed || 0,
        pendingRollbacks: row.pending || 0,
        averageRollbackTime: row.avg_time_minutes || 0,
      };
    } catch (error) {
      console.error('[PatternRollback] Error getting rollback stats:', error);
      return {
        totalRollbacks: 0,
        successfulRollbacks: 0,
        failedRollbacks: 0,
        pendingRollbacks: 0,
        averageRollbackTime: 0,
      };
    }
  }

  /**
   * Parse database row to RollbackIncident
   */
  private parseRow(row: any): RollbackIncident {
    return {
      incidentId: row.incident_id,
      patternId: row.pattern_id,
      rollbackReason: row.rollback_reason,
      previousPatternConfig: JSON.parse(row.previous_pattern_config),
      currentPatternConfig: JSON.parse(row.current_pattern_config),
      initiatedBy: row.initiated_by,
      initiatedAt: new Date(row.initiated_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : null,
      status: row.status,
      errorMessage: row.error_message,
      metricsBeforeRollback: JSON.parse(row.metrics_before_rollback),
      metricsAfterRollback: row.metrics_after_rollback ? JSON.parse(row.metrics_after_rollback) : null,
    };
  }
}

export function initializePatternRollback(db: Database): PatternRollbackService {
  return new PatternRollbackService(db);
}
