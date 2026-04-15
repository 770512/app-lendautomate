import { CronJob } from 'cron';
import { getDb } from '../db';
import { notifyOwner } from '../_core/notification';
import { invokeLLM } from '../_core/llm';

/**
 * Feedback aggregation detection cron job
 * Runs every 5 minutes to detect when 5+ users report the same error message
 * Creates critical alerts for systemic issues
 */

interface ErrorAggregation {
  errorMessage: string;
  count: number;
  userIds: number[];
  feedbackIds: string[];
  firstReportedAt: Date;
  lastReportedAt: Date;
  affectedPages: string[];
}

interface AggregationAlert {
  id: string;
  errorMessage: string;
  userCount: number;
  feedbackIds: string[];
  severity: 'critical' | 'high' | 'medium';
  status: 'active' | 'resolved' | 'investigating';
  createdAt: Date;
  resolvedAt?: Date;
}

// In-memory store for aggregation alerts (in production, use database)
const aggregationAlerts = new Map<string, AggregationAlert>();
const processedFeedbackIds = new Set<string>();

/**
 * Detect aggregated feedback with 5+ reports of the same error
 */
async function detectAggregatedFeedback(): Promise<ErrorAggregation[]> {
  try {
    // Query recent feedback (last 24 hours)
    const db = await getDb();
    if (!db) throw new Error('Database connection failed');

    const recentFeedback = await (db.query as any).errorFeedback.findMany({
      where: (feedback: any, { gte, and }) =>
        and(
          gte(feedback.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
        ),
      orderBy: (feedback: any, { desc }) => desc(feedback.createdAt),
    });

    // Group by error message
    const errorGroups = new Map<string, ErrorAggregation>();

    for (const feedback of recentFeedback) {
      const errorMsg = feedback.errorMessage;
      if (!errorMsg) continue;

      // Normalize error message (remove timestamps, IDs, etc.)
      const normalizedMsg = normalizeErrorMessage(errorMsg);

      if (!errorGroups.has(normalizedMsg)) {
        errorGroups.set(normalizedMsg, {
          errorMessage: errorMsg,
          count: 0,
          userIds: [],
          feedbackIds: [],
          firstReportedAt: feedback.createdAt,
          lastReportedAt: feedback.createdAt,
          affectedPages: [],
        });
      }

      const group = errorGroups.get(normalizedMsg)!;
      group.count++;
      group.userIds.push(feedback.userId);
      group.feedbackIds.push(feedback.id);
      group.lastReportedAt = feedback.createdAt;

      if (feedback.affectedPage && !group.affectedPages.includes(feedback.affectedPage)) {
        group.affectedPages.push(feedback.affectedPage);
      }
    }

    // Filter to only aggregations with 5+ reports
    return Array.from(errorGroups.values()).filter((agg) => agg.count >= 5);
  } catch (error) {
    console.error('[FeedbackAggregation] Error detecting aggregated feedback:', error);
    return [];
  }
}

/**
 * Normalize error message by removing variable parts
 */
function normalizeErrorMessage(message: string): string {
  return message
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/g, '[TIMESTAMP]')
    .replace(/\d+/g, '[NUMBER]')
    .replace(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/gi, '[UUID]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL]')
    .toLowerCase()
    .trim();
}

/**
 * Create or update aggregation alert
 */
async function createAggregationAlert(
  aggregation: ErrorAggregation,
): Promise<AggregationAlert> {
  const alertId = `agg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Determine severity based on user count
  let severity: 'critical' | 'high' | 'medium' = 'medium';
  if (aggregation.count >= 20) severity = 'critical';
  else if (aggregation.count >= 10) severity = 'high';

  const alert: AggregationAlert = {
    id: alertId,
    errorMessage: aggregation.errorMessage,
    userCount: aggregation.count,
    feedbackIds: aggregation.feedbackIds,
    severity,
    status: 'active',
    createdAt: new Date(),
  };

  aggregationAlerts.set(alertId, alert);

  return alert;
}

/**
 * Send notification for aggregated feedback
 */
async function notifyAggregatedFeedback(alert: AggregationAlert): Promise<void> {
  try {
    // Generate AI-powered summary and recommendations
    const summary = await generateAggregationSummary(alert);

    const title = `🚨 Critical: ${alert.userCount} Users Reporting Same Error`;
    const content = `
Error: ${alert.errorMessage}

**Severity:** ${alert.severity.toUpperCase()}
**Affected Users:** ${alert.userCount}
**Status:** Active

${summary}

**Action Required:**
1. Review the error details in the Error Feedback Dashboard
2. Investigate the root cause
3. Send bulk response to all affected users
4. Mark as resolved once fixed

Dashboard Link: /admin/error-feedback?aggregation=${alert.id}
    `;

    await notifyOwner({
      title,
      content,
    });

    console.log(`[FeedbackAggregation] Notification sent for alert ${alert.id}`);
  } catch (error) {
    console.error('[FeedbackAggregation] Error sending notification:', error);
  }
}

/**
 * Generate AI-powered summary and recommendations
 */
async function generateAggregationSummary(alert: AggregationAlert): Promise<string> {
  try {
    const response = await invokeLLM({
      messages: [
        {
          role: 'system',
          content:
            'You are a technical support analyst. Analyze error patterns and provide concise recommendations.',
        },
        {
          role: 'user',
          content: `Analyze this error pattern and provide 2-3 actionable recommendations:

Error Message: ${alert.errorMessage}
Number of Reports: ${alert.userCount}
Severity: ${alert.severity}

Provide a brief analysis and recommendations in 2-3 sentences.`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content || '';
    return `**AI Analysis:**\n${content}`;
  } catch (error) {
    console.error('[FeedbackAggregation] Error generating summary:', error);
    return '**Analysis:** Unable to generate AI summary at this time.';
  }
}

/**
 * Main aggregation detection job
 */
export async function runFeedbackAggregationDetection(): Promise<void> {
  console.log('[FeedbackAggregation] Starting aggregation detection...');

  try {
    const aggregations = await detectAggregatedFeedback();

    if (aggregations.length === 0) {
      console.log('[FeedbackAggregation] No aggregations detected');
      return;
    }

    console.log(`[FeedbackAggregation] Found ${aggregations.length} error aggregations`);

    for (const aggregation of aggregations) {
      // Check if we've already processed these feedback items
      const hasNewFeedback = aggregation.feedbackIds.some((id) => !processedFeedbackIds.has(id));

      if (!hasNewFeedback) {
        console.log(`[FeedbackAggregation] Skipping already-processed aggregation`);
        continue;
      }

      // Create alert
      const alert = await createAggregationAlert(aggregation);

      // Send notification
      await notifyAggregatedFeedback(alert);

      // Mark feedback as processed
      aggregation.feedbackIds.forEach((id) => processedFeedbackIds.add(id));
    }
  } catch (error) {
    console.error('[FeedbackAggregation] Error in aggregation detection:', error);
  }
}

/**
 * Get aggregation alert by ID
 */
export function getAggregationAlert(alertId: string): AggregationAlert | undefined {
  return aggregationAlerts.get(alertId);
}

/**
 * Get all active aggregation alerts
 */
export function getActiveAggregationAlerts(): AggregationAlert[] {
  return Array.from(aggregationAlerts.values()).filter((alert) => alert.status === 'active');
}

/**
 * Mark aggregation alert as resolved
 */
export function resolveAggregationAlert(alertId: string): void {
  const alert = aggregationAlerts.get(alertId);
  if (alert) {
    alert.status = 'resolved';
    alert.resolvedAt = new Date();
  }
}

/**
 * Initialize cron job
 */
export function initializeFeedbackAggregationCron(): CronJob {
  // Run every 5 minutes
  const job = new CronJob('*/5 * * * *', () => {
    runFeedbackAggregationDetection().catch((error) => {
      console.error('[FeedbackAggregation] Cron job error:', error);
    });
  });

  console.log('[FeedbackAggregation] Cron job initialized (runs every 5 minutes)');
  return job;
}
