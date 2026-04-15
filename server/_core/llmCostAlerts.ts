/**
 * LLM Cost Alert Service
 * Monitors Groq usage and triggers alerts when approaching free tier limits
 */

import { getLLMRateLimiter } from './llmRateLimiter';
import { getABTestingFramework } from './llmABTesting';

export interface CostAlert {
  id: string;
  type: 'rate_limit_warning' | 'rate_limit_critical' | 'cost_threshold';
  severity: 'warning' | 'critical';
  message: string;
  timestamp: Date;
  metrics: {
    currentUsage: number;
    limit: number;
    percentageUsed: number;
  };
  actionRequired: boolean;
}

export class CostAlertService {
  private static instance: CostAlertService;
  private alerts: CostAlert[] = [];
  private alertThresholds = {
    rateLimit: {
      warning: 0.7, // 70% of limit
      critical: 0.9, // 90% of limit
    },
    cost: {
      warning: 50, // $50
      critical: 100, // $100
    },
  };

  private constructor() {}

  static getInstance(): CostAlertService {
    if (!this.instance) {
      this.instance = new CostAlertService();
    }
    return this.instance;
  }

  /**
   * Check rate limit and generate alerts
   */
  checkRateLimitAlerts(): CostAlert[] {
    const rateLimiter = getLLMRateLimiter();
    const status = rateLimiter.getStatus('groq');

    const newAlerts: CostAlert[] = [];

    if (!status) return newAlerts;

    const percentageUsed = status.requestsThisMinute / status.limit;

    if (percentageUsed >= this.alertThresholds.rateLimit.critical) {
      newAlerts.push({
        id: 'alert-' + Date.now(),
        type: 'rate_limit_critical',
        severity: 'critical',
        message: `CRITICAL: Groq rate limit at ${Math.round(percentageUsed * 100)}% (${status.requestsThisMinute}/${status.limit} requests). Requests will be throttled.`,
        timestamp: new Date(),
        metrics: {
          currentUsage: status.requestsThisMinute,
          limit: status.limit,
          percentageUsed: Math.round(percentageUsed * 100),
        },
        actionRequired: true,
      });
    } else if (percentageUsed >= this.alertThresholds.rateLimit.warning) {
      newAlerts.push({
        id: 'alert-' + Date.now(),
        type: 'rate_limit_warning',
        severity: 'warning',
        message: `WARNING: Groq rate limit at ${Math.round(percentageUsed * 100)}% (${status.requestsThisMinute}/${status.limit} requests). Consider reducing usage.`,
        timestamp: new Date(),
        metrics: {
          currentUsage: status.requestsThisMinute,
          limit: status.limit,
          percentageUsed: Math.round(percentageUsed * 100),
        },
        actionRequired: false,
      });
    }

    return newAlerts;
  }

  /**
   * Check cost thresholds and generate alerts
   */
  checkCostAlerts(): CostAlert[] {
    const testing = getABTestingFramework();
    const results = testing.getResults();

    // Calculate estimated monthly cost
    const forgeResults = results.filter((r: any) => r.provider === 'forge');
    const estimatedMonthlyCost = (forgeResults.length * 0.01 * 4.3); // $0.01 per request, 4.3 weeks/month

    const newAlerts: CostAlert[] = [];

    if (estimatedMonthlyCost >= this.alertThresholds.cost.critical) {
      newAlerts.push({
        id: 'alert-' + Date.now(),
        type: 'cost_threshold',
        severity: 'critical',
        message: `CRITICAL: Estimated monthly Forge cost ($${estimatedMonthlyCost.toFixed(2)}) exceeds critical threshold ($${this.alertThresholds.cost.critical}). Consider switching to Groq.`,
        timestamp: new Date(),
        metrics: {
          currentUsage: estimatedMonthlyCost,
          limit: this.alertThresholds.cost.critical,
          percentageUsed: Math.round((estimatedMonthlyCost / this.alertThresholds.cost.critical) * 100),
        },
        actionRequired: true,
      });
    } else if (estimatedMonthlyCost >= this.alertThresholds.cost.warning) {
      newAlerts.push({
        id: 'alert-' + Date.now(),
        type: 'cost_threshold',
        severity: 'warning',
        message: `WARNING: Estimated monthly Forge cost ($${estimatedMonthlyCost.toFixed(2)}) approaching threshold ($${this.alertThresholds.cost.warning}). Monitor usage.`,
        timestamp: new Date(),
        metrics: {
          currentUsage: estimatedMonthlyCost,
          limit: this.alertThresholds.cost.warning,
          percentageUsed: Math.round((estimatedMonthlyCost / this.alertThresholds.cost.warning) * 100),
        },
        actionRequired: false,
      });
    }

    return newAlerts;
  }

  /**
   * Check all alerts
   */
  checkAllAlerts(): CostAlert[] {
    const rateLimitAlerts = this.checkRateLimitAlerts();
    const costAlerts = this.checkCostAlerts();

    const allAlerts = [...rateLimitAlerts, ...costAlerts];

    // Add new alerts to history
    this.alerts.push(...allAlerts);

    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(-100);
    }

    return allAlerts;
  }

  /**
   * Get all alerts
   */
  getAlerts(): CostAlert[] {
    return this.alerts;
  }

  /**
   * Get active alerts (not older than 1 hour)
   */
  getActiveAlerts(): CostAlert[] {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    return this.alerts.filter((alert) => alert.timestamp >= oneHourAgo);
  }

  /**
   * Clear alerts
   */
  clearAlerts(): void {
    this.alerts = [];
  }

  /**
   * Set alert thresholds
   */
  setThresholds(thresholds: {
    rateLimit?: { warning?: number; critical?: number };
    cost?: { warning?: number; critical?: number };
  }): void {
    if (thresholds.rateLimit) {
      this.alertThresholds.rateLimit = {
        ...this.alertThresholds.rateLimit,
        ...thresholds.rateLimit,
      };
    }
    if (thresholds.cost) {
      this.alertThresholds.cost = {
        ...this.alertThresholds.cost,
        ...thresholds.cost,
      };
    }
  }
}

export function getCostAlertService(): CostAlertService {
  return CostAlertService.getInstance();
}
