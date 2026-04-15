/**
 * Shared types for server modules
 */

export interface PatternPerformanceMetrics {
  patternId: string;
  patternName: string;
  successRate: number;
  avgResponseTime: number;
  totalExecutions: number;
  failureCount: number;
  lastExecuted: Date | null;
  healthScore: number;
  trend: 'improving' | 'stable' | 'degrading';
}
