import { invokeLLM } from '../_core/llm';

export interface ErrorCluster {
  clusterId: string;
  errorMessages: string[];
  affectedPages: string[];
  affectedUsers: string[];
  timestamp: Date;
  frequency: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  rootCauseHypothesis: string;
  confidence: number;
  suggestedFix: string;
  relatedClusters: string[];
}

export interface CorrelationAnalysis {
  clusters: ErrorCluster[];
  rootCauses: Array<{
    cause: string;
    affectedClusters: string[];
    confidence: number;
    impactedUsers: number;
  }>;
  cascadingFailures: Array<{
    primaryError: string;
    secondaryErrors: string[];
    triggerSequence: string;
  }>;
}

/**
 * Advanced error correlation engine using ML and statistical analysis
 * Groups related errors across different pages and identifies root causes
 */
export class AdvancedErrorCorrelationService {
  /**
   * Analyze errors and create clusters based on patterns
   */
  static async analyzeErrorPatterns(
    errors: Array<{
      id: string;
      message: string;
      stackTrace: string;
      affectedPage: string;
      userId: string;
      timestamp: Date;
      userSession?: string;
    }>
  ): Promise<CorrelationAnalysis> {
    try {
      // Group errors by message similarity
      const clusters = await this.clusterErrors(errors);

      // Identify root causes
      const rootCauses = await this.identifyRootCauses(clusters, errors);

      // Detect cascading failures
      const cascadingFailures = this.detectCascadingFailures(errors);

      return {
        clusters,
        rootCauses,
        cascadingFailures,
      };
    } catch (error) {
      console.error('[AdvancedErrorCorrelation] Error analyzing patterns:', error);
      return {
        clusters: [],
        rootCauses: [],
        cascadingFailures: [],
      };
    }
  }

  /**
   * Cluster errors using message similarity and context
   */
  private static async clusterErrors(
    errors: Array<{
      id: string;
      message: string;
      stackTrace: string;
      affectedPage: string;
      userId: string;
      timestamp: Date;
      userSession?: string;
    }>
  ): Promise<ErrorCluster[]> {
    const clusters: Map<string, ErrorCluster> = new Map();

    for (const error of errors) {
      // Extract key components from error message
      const keyComponents = this.extractErrorComponents(error.message);
      const clusterId = this.generateClusterId(keyComponents);

      if (!clusters.has(clusterId)) {
        clusters.set(clusterId, {
          clusterId,
          errorMessages: [],
          affectedPages: [],
          affectedUsers: [],
          timestamp: error.timestamp,
          frequency: 0,
          severity: 'medium',
          rootCauseHypothesis: '',
          confidence: 0,
          suggestedFix: '',
          relatedClusters: [],
        });
      }

      const cluster = clusters.get(clusterId)!;
      cluster.errorMessages.push(error.message);
      if (!cluster.affectedPages.includes(error.affectedPage)) {
        cluster.affectedPages.push(error.affectedPage);
      }
      if (!cluster.affectedUsers.includes(error.userId)) {
        cluster.affectedUsers.push(error.userId);
      }
      cluster.frequency++;
    }

    // Enhance clusters with LLM analysis
    const enhancedClusters: ErrorCluster[] = [];
    for (const cluster of clusters.values()) {
      const enhanced = await this.enhanceClusterWithLLM(cluster);
      enhancedClusters.push(enhanced);
    }

    return enhancedClusters;
  }

  /**
   * Enhance cluster with LLM-based root cause analysis
   */
  private static async enhanceClusterWithLLM(cluster: ErrorCluster): Promise<ErrorCluster> {
    try {
      const prompt = `Analyze this error cluster and provide root cause hypothesis:

Error Messages: ${cluster.errorMessages.slice(0, 3).join(', ')}
Affected Pages: ${cluster.affectedPages.join(', ')}
Frequency: ${cluster.frequency} occurrences
Affected Users: ${cluster.affectedUsers.length}

Respond with JSON:
{
  "rootCauseHypothesis": "likely root cause",
  "confidence": 0.0-1.0,
  "suggestedFix": "recommended fix",
  "severity": "low|medium|high|critical"
}`;

      const response = await invokeLLM({
        messages: [
          {
            role: 'system',
            content: 'You are an expert error analyst. Analyze error patterns and suggest root causes. Respond only with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'error_analysis',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                rootCauseHypothesis: { type: 'string' },
                confidence: { type: 'number' },
                suggestedFix: { type: 'string' },
                severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
              },
              required: ['rootCauseHypothesis', 'confidence', 'suggestedFix', 'severity'],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      if (typeof content === 'string') {
        const analysis = JSON.parse(content);
        return {
          ...cluster,
          rootCauseHypothesis: analysis.rootCauseHypothesis,
          confidence: analysis.confidence,
          suggestedFix: analysis.suggestedFix,
          severity: analysis.severity,
        };
      }

      return cluster;
    } catch (error) {
      console.error('[AdvancedErrorCorrelation] Error enhancing cluster:', error);
      return cluster;
    }
  }

  /**
   * Identify root causes across multiple clusters
   */
  private static async identifyRootCauses(
    clusters: ErrorCluster[],
    errors: Array<{
      id: string;
      message: string;
      stackTrace: string;
      affectedPage: string;
      userId: string;
      timestamp: Date;
      userSession?: string;
    }>
  ): Promise<
    Array<{
      cause: string;
      affectedClusters: string[];
      confidence: number;
      impactedUsers: number;
    }>
  > {
    const rootCauses: Array<{
      cause: string;
      affectedClusters: string[];
      confidence: number;
      impactedUsers: number;
    }> = [];

    // Group clusters by common root causes
    const causeMap = new Map<string, string[]>();
    for (const cluster of clusters) {
      if (cluster.rootCauseHypothesis) {
        const normalized = cluster.rootCauseHypothesis.toLowerCase();
        if (!causeMap.has(normalized)) {
          causeMap.set(normalized, []);
        }
        causeMap.get(normalized)!.push(cluster.clusterId);
      }
    }

    // Create root cause entries
    for (const [cause, clusterIds] of causeMap.entries()) {
      const affectedUsers = new Set<string>();
      for (const clusterId of clusterIds) {
        const cluster = clusters.find((c) => c.clusterId === clusterId);
        if (cluster) {
          cluster.affectedUsers.forEach((u) => affectedUsers.add(u));
        }
      }

      rootCauses.push({
        cause,
        affectedClusters: clusterIds,
        confidence: clusters.find((c) => c.clusterId === clusterIds[0])?.confidence || 0.5,
        impactedUsers: affectedUsers.size,
      });
    }

    return rootCauses.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Detect cascading failures
   */
  private static detectCascadingFailures(
    errors: Array<{
      id: string;
      message: string;
      stackTrace: string;
      affectedPage: string;
      userId: string;
      timestamp: Date;
      userSession?: string;
    }>
  ): Array<{
    primaryError: string;
    secondaryErrors: string[];
    triggerSequence: string;
  }> {
    const cascadingFailures: Array<{
      primaryError: string;
      secondaryErrors: string[];
      triggerSequence: string;
    }> = [];

    // Group errors by user session
    const sessionErrors = new Map<string, typeof errors>();
    for (const error of errors) {
      const sessionId = error.userSession || 'unknown';
      if (!sessionErrors.has(sessionId)) {
        sessionErrors.set(sessionId, []);
      }
      sessionErrors.get(sessionId)!.push(error);
    }

    // Detect cascading patterns
    for (const [sessionId, sessionErrorList] of sessionErrors.entries()) {
      if (sessionErrorList.length > 1) {
        // Sort by timestamp
        sessionErrorList.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        // Check for cascading pattern
        for (let i = 0; i < sessionErrorList.length - 1; i++) {
          const timeDiff = sessionErrorList[i + 1].timestamp.getTime() - sessionErrorList[i].timestamp.getTime();
          // If errors occur within 5 seconds, consider them cascading
          if (timeDiff < 5000) {
            cascadingFailures.push({
              primaryError: sessionErrorList[i].message,
              secondaryErrors: sessionErrorList.slice(i + 1).map((e) => e.message),
              triggerSequence: `${sessionErrorList[i].affectedPage} → ${sessionErrorList[i + 1].affectedPage}`,
            });
          }
        }
      }
    }

    return cascadingFailures;
  }

  /**
   * Extract key components from error message
   */
  private static extractErrorComponents(message: string): string[] {
    const components: string[] = [];

    // Extract error type
    const errorTypeMatch = message.match(/^(\w+Error)/);
    if (errorTypeMatch) {
      components.push(errorTypeMatch[1]);
    }

    // Extract key phrases
    const phrases = message.split(/[:\s]+/).filter((p) => p.length > 3);
    components.push(...phrases.slice(0, 3));

    return components;
  }

  /**
   * Generate cluster ID from components
   */
  private static generateClusterId(components: string[]): string {
    return components
      .slice(0, 2)
      .join('_')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
  }

  /**
   * Get correlation statistics
   */
  static getCorrelationStats(analysis: CorrelationAnalysis) {
    return {
      totalClusters: analysis.clusters.length,
      totalRootCauses: analysis.rootCauses.length,
      cascadingFailures: analysis.cascadingFailures.length,
      averageClusterSize: analysis.clusters.length > 0 
        ? analysis.clusters.reduce((sum, c) => sum + c.frequency, 0) / analysis.clusters.length 
        : 0,
      highConfidenceCauses: analysis.rootCauses.filter((c) => c.confidence > 0.8).length,
    };
  }
}
