import { invokeLLM } from '../_core/llm';

export interface ErrorMetrics {
  timestamp: Date;
  errorCount: number;
  errorRate: number; // errors per minute
  affectedUsers: number;
  avgResponseTime: number; // milliseconds
  cpuUsage: number; // percentage
  memoryUsage: number; // percentage
  dbConnectionPoolUsage: number; // percentage
}

export interface AnomalyDetectionResult {
  isAnomaly: boolean;
  anomalyScore: number; // 0-1
  anomalyType: 'spike' | 'drop' | 'trend' | 'pattern' | 'none';
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  confidence: number;
  predictedImpact?: string;
  cascadingRisks?: CascadingRisk[];
}

export interface CascadingRisk {
  system: string;
  probability: number; // 0-1
  impact: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  preventiveMeasures: string[];
}

/**
 * Calculate statistical baseline from historical metrics
 */
export function calculateBaseline(
  historicalMetrics: ErrorMetrics[],
  windowSize: number = 100
): {
  meanErrorRate: number;
  stdDevErrorRate: number;
  meanAffectedUsers: number;
  stdDevAffectedUsers: number;
  meanResponseTime: number;
  stdDevResponseTime: number;
} {
  if (historicalMetrics.length === 0) {
    return {
      meanErrorRate: 0,
      stdDevErrorRate: 0,
      meanAffectedUsers: 0,
      stdDevAffectedUsers: 0,
      meanResponseTime: 0,
      stdDevResponseTime: 0,
    };
  }

  const recentMetrics = historicalMetrics.slice(-windowSize);

  const calculateStats = (values: number[]) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    return { mean, stdDev };
  };

  const errorRates = recentMetrics.map((m) => m.errorRate);
  const affectedUsers = recentMetrics.map((m) => m.affectedUsers);
  const responseTimes = recentMetrics.map((m) => m.avgResponseTime);

  const errorRateStats = calculateStats(errorRates);
  const affectedUsersStats = calculateStats(affectedUsers);
  const responseTimeStats = calculateStats(responseTimes);

  return {
    meanErrorRate: errorRateStats.mean,
    stdDevErrorRate: errorRateStats.stdDev,
    meanAffectedUsers: affectedUsersStats.mean,
    stdDevAffectedUsers: affectedUsersStats.stdDev,
    meanResponseTime: responseTimeStats.mean,
    stdDevResponseTime: responseTimeStats.stdDev,
  };
}

/**
 * Detect anomalies using statistical methods (Z-score)
 */
export function detectStatisticalAnomalies(
  currentMetrics: ErrorMetrics,
  baseline: ReturnType<typeof calculateBaseline>,
  zScoreThreshold: number = 2.5
): AnomalyDetectionResult {
  const errorRateZScore =
    (currentMetrics.errorRate - baseline.meanErrorRate) / (baseline.stdDevErrorRate || 1);
  const affectedUsersZScore =
    (currentMetrics.affectedUsers - baseline.meanAffectedUsers) / (baseline.stdDevAffectedUsers || 1);
  const responseTimeZScore =
    (currentMetrics.avgResponseTime - baseline.meanResponseTime) / (baseline.stdDevResponseTime || 1);

  const maxZScore = Math.max(
    Math.abs(errorRateZScore),
    Math.abs(affectedUsersZScore),
    Math.abs(responseTimeZScore)
  );

  const isAnomaly = maxZScore > zScoreThreshold;
  const anomalyScore = Math.min(1, maxZScore / (zScoreThreshold * 2));

  let anomalyType: AnomalyDetectionResult['anomalyType'] = 'none';
  let description = 'No anomaly detected';

  if (isAnomaly) {
    if (errorRateZScore > zScoreThreshold) {
      anomalyType = 'spike';
      description = `Error rate spike detected: ${currentMetrics.errorRate.toFixed(2)} errors/min (baseline: ${baseline.meanErrorRate.toFixed(2)})`;
    } else if (affectedUsersZScore > zScoreThreshold) {
      anomalyType = 'spike';
      description = `Affected users spike: ${currentMetrics.affectedUsers} users (baseline: ${baseline.meanAffectedUsers.toFixed(0)})`;
    } else if (responseTimeZScore > zScoreThreshold) {
      anomalyType = 'spike';
      description = `Response time spike: ${currentMetrics.avgResponseTime.toFixed(0)}ms (baseline: ${baseline.meanResponseTime.toFixed(0)}ms)`;
    }
  }

  const severity = anomalyScore > 0.8 ? 'critical' : anomalyScore > 0.6 ? 'high' : 'medium';

  return {
    isAnomaly,
    anomalyScore,
    anomalyType,
    severity,
    description,
    confidence: Math.min(1, Math.abs(maxZScore) / (zScoreThreshold * 3)),
  };
}

/**
 * Predict cascading failures using ML
 */
export async function predictCascadingFailures(
  currentMetrics: ErrorMetrics,
  anomalyResult: AnomalyDetectionResult,
  historicalIncidents: Array<{ description: string; cascade: string }>
): Promise<CascadingRisk[]> {
  if (!anomalyResult.isAnomaly) {
    return [];
  }

  const incidentHistory = historicalIncidents.map((i) => `${i.description} → ${i.cascade}`).join('\n');

  try {
    const response = await invokeLLM({
      messages: [
        {
          role: 'system',
          content: `You are a system reliability engineer specializing in cascading failure prediction. Analyze the current system metrics and anomaly, then predict potential cascading failures based on historical incident patterns. Return a JSON array of cascading risks.`,
        },
        {
          role: 'user',
          content: `Current Anomaly: ${anomalyResult.description}
Severity: ${anomalyResult.severity}

Current Metrics:
- Error Rate: ${currentMetrics.errorRate.toFixed(2)} errors/min
- Affected Users: ${currentMetrics.affectedUsers}
- Response Time: ${currentMetrics.avgResponseTime.toFixed(0)}ms
- CPU Usage: ${currentMetrics.cpuUsage}%
- Memory Usage: ${currentMetrics.memoryUsage}%
- DB Connection Pool: ${currentMetrics.dbConnectionPoolUsage}%

Historical Incident Patterns:
${incidentHistory}

Predict potential cascading failures and their prevention measures.`,
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'cascading_risks',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              risks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    system: { type: 'string' },
                    probability: { type: 'number', minimum: 0, maximum: 1 },
                    impact: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
                    description: { type: 'string' },
                    preventiveMeasures: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['system', 'probability', 'impact', 'description', 'preventiveMeasures'],
                },
              },
            },
            required: ['risks'],
            additionalProperties: false,
          },
        },
      },
    });

    const content = response.choices[0].message.content;
    if (!content || typeof content !== 'string') {
      return [];
    }

    const parsed = JSON.parse(content);
    return parsed.risks.map((r: any) => ({
      system: r.system,
      probability: r.probability,
      impact: r.impact,
      description: r.description,
      preventiveMeasures: r.preventiveMeasures,
    }));
  } catch (error) {
    console.error('Error predicting cascading failures:', error);
    return [];
  }
}

/**
 * Detect trend anomalies (sustained changes)
 */
export function detectTrendAnomalies(
  recentMetrics: ErrorMetrics[],
  windowSize: number = 10
): AnomalyDetectionResult | null {
  if (recentMetrics.length < windowSize * 2) {
    return null;
  }

  const recent = recentMetrics.slice(-windowSize);
  const previous = recentMetrics.slice(-windowSize * 2, -windowSize);

  const recentAvgErrorRate = recent.reduce((a, b) => a + b.errorRate, 0) / recent.length;
  const previousAvgErrorRate = previous.reduce((a, b) => a + b.errorRate, 0) / previous.length;

  const percentChange = ((recentAvgErrorRate - previousAvgErrorRate) / previousAvgErrorRate) * 100;

  if (Math.abs(percentChange) > 50) {
    const direction = percentChange > 0 ? 'increase' : 'decrease';
    return {
      isAnomaly: true,
      anomalyScore: Math.min(1, Math.abs(percentChange) / 200),
      anomalyType: 'trend',
      severity: Math.abs(percentChange) > 100 ? 'critical' : 'high',
      description: `Sustained error rate ${direction}: ${Math.abs(percentChange).toFixed(1)}% change`,
      confidence: 0.85,
    };
  }

  return null;
}

/**
 * Detect pattern anomalies (recurring patterns at unusual times)
 */
export function detectPatternAnomalies(
  currentMetrics: ErrorMetrics,
  historicalMetrics: ErrorMetrics[]
): AnomalyDetectionResult | null {
  if (historicalMetrics.length < 100) {
    return null;
  }

  const hour = currentMetrics.timestamp.getHours();
  const dayOfWeek = currentMetrics.timestamp.getDay();

  // Find similar time periods in history
  const similarTimePeriods = historicalMetrics.filter((m) => {
    const h = m.timestamp.getHours();
    const d = m.timestamp.getDay();
    return Math.abs(h - hour) <= 1 && d === dayOfWeek;
  });

  if (similarTimePeriods.length < 10) {
    return null;
  }

  const avgErrorRate = similarTimePeriods.reduce((a, b) => a + b.errorRate, 0) / similarTimePeriods.length;
  const stdDev = Math.sqrt(
    similarTimePeriods.reduce((a, b) => a + Math.pow(b.errorRate - avgErrorRate, 2), 0) /
      similarTimePeriods.length
  );

  const zScore = (currentMetrics.errorRate - avgErrorRate) / (stdDev || 1);

  if (Math.abs(zScore) > 2.5) {
    return {
      isAnomaly: true,
      anomalyScore: Math.min(1, Math.abs(zScore) / 5),
      anomalyType: 'pattern',
      severity: Math.abs(zScore) > 4 ? 'high' : 'medium',
      description: `Unusual error pattern for ${new Date(currentMetrics.timestamp).toLocaleTimeString()} on ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayOfWeek]}`,
      confidence: 0.75,
    };
  }

  return null;
}

/**
 * Comprehensive anomaly detection combining multiple methods
 */
export async function detectAnomalies(
  currentMetrics: ErrorMetrics,
  historicalMetrics: ErrorMetrics[],
  historicalIncidents: Array<{ description: string; cascade: string }> = []
): Promise<AnomalyDetectionResult> {
  const baseline = calculateBaseline(historicalMetrics);
  const statisticalAnomaly = detectStatisticalAnomalies(currentMetrics, baseline);

  if (!statisticalAnomaly.isAnomaly) {
    const trendAnomaly = detectTrendAnomalies(historicalMetrics);
    if (trendAnomaly) {
      return trendAnomaly;
    }

    const patternAnomaly = detectPatternAnomalies(currentMetrics, historicalMetrics);
    if (patternAnomaly) {
      return patternAnomaly;
    }

    return statisticalAnomaly;
  }

  // Predict cascading failures for detected anomalies
  const cascadingRisks = await predictCascadingFailures(
    currentMetrics,
    statisticalAnomaly,
    historicalIncidents
  );

  return {
    ...statisticalAnomaly,
    cascadingRisks,
    predictedImpact: cascadingRisks
      .filter((r) => r.probability > 0.5)
      .map((r) => `${r.system}: ${r.description}`)
      .join('; '),
  };
}
