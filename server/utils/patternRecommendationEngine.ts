import { invokeLLM } from '../_core/llm';

export interface ErrorCluster {
  clusterId: string;
  errorMessages: string[];
  frequency: number;
  affectedPages: string[];
  affectedUsers: number;
  lastOccurrence: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface PatternRecommendation {
  recommendationId: string;
  patternName: string;
  errorPattern: string;
  regex: string;
  confidence: number;
  expectedFalsePositiveRate: number;
  expectedErrorReduction: number;
  affectedClusters: string[];
  reasoning: string;
  suggestedActions: string[];
  estimatedImpact: {
    errorsSuppressed: number;
    affectedUsers: number;
    timeToImplement: string;
  };
  createdAt: Date;
}

export class PatternRecommendationEngine {
  /**
   * Generate pattern recommendations from error clusters
   */
  static async generateRecommendations(clusters: ErrorCluster[]): Promise<PatternRecommendation[]> {
    const recommendations: PatternRecommendation[] = [];

    for (const cluster of clusters) {
      // Only recommend for high-frequency clusters
      if (cluster.frequency < 10) continue;

      try {
        const recommendation = await this.analyzeClusterWithLLM(cluster);
        if (recommendation && recommendation.confidence > 0.7) {
          recommendations.push(recommendation);
        }
      } catch (error) {
        console.error(`[PatternRecommendation] Failed to analyze cluster ${cluster.clusterId}:`, error);
        // Fall back to heuristic analysis
        const fallbackRec = this.generateFallbackRecommendation(cluster);
        if (fallbackRec) {
          recommendations.push(fallbackRec);
        }
      }
    }

    return recommendations.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Analyze cluster using LLM to generate pattern recommendation
   */
  private static async analyzeClusterWithLLM(cluster: ErrorCluster): Promise<PatternRecommendation | null> {
    try {
      const prompt = `
Analyze this error cluster and suggest a suppression pattern:

Error Messages (top 3):
${cluster.errorMessages.slice(0, 3).map((msg) => `- ${msg}`).join('\n')}

Affected Pages: ${cluster.affectedPages.join(', ')}
Frequency: ${cluster.frequency} occurrences
Affected Users: ${cluster.affectedUsers}
Severity: ${cluster.severity}

Generate a suppression pattern with:
1. A regex pattern that matches these errors
2. Confidence score (0-1)
3. Expected false positive rate (0-1)
4. Expected error reduction percentage
5. Reasoning for the pattern
6. Suggested actions

Return as JSON with keys: pattern, confidence, falsePositiveRate, errorReduction, reasoning, actions
      `.trim();

      const response = await invokeLLM({
        messages: [
          {
            role: 'system',
            content: 'You are an expert at analyzing error patterns and creating suppression rules.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'pattern_recommendation',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                pattern: { type: 'string', description: 'Human-readable pattern name' },
                regex: { type: 'string', description: 'Regex pattern to match errors' },
                confidence: { type: 'number', description: 'Confidence score 0-1' },
                falsePositiveRate: { type: 'number', description: 'Expected false positive rate 0-1' },
                errorReduction: { type: 'number', description: 'Expected error reduction percentage' },
                reasoning: { type: 'string', description: 'Explanation of the pattern' },
                actions: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Suggested actions',
                },
              },
              required: ['pattern', 'regex', 'confidence', 'falsePositiveRate', 'errorReduction', 'reasoning', 'actions'],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;

      return {
        recommendationId: `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        patternName: parsed.pattern,
        errorPattern: cluster.errorMessages[0],
        regex: parsed.regex,
        confidence: Math.min(parsed.confidence, 0.99),
        expectedFalsePositiveRate: parsed.falsePositiveRate,
        expectedErrorReduction: parsed.errorReduction,
        affectedClusters: [cluster.clusterId],
        reasoning: parsed.reasoning,
        suggestedActions: parsed.actions,
        estimatedImpact: {
          errorsSuppressed: Math.round(cluster.frequency * (parsed.errorReduction / 100)),
          affectedUsers: cluster.affectedUsers,
          timeToImplement: '< 5 minutes',
        },
        createdAt: new Date(),
      };
    } catch (error) {
      console.error('[PatternRecommendation] LLM analysis failed:', error);
      return null;
    }
  }

  /**
   * Generate fallback recommendation using heuristics
   */
  private static generateFallbackRecommendation(cluster: ErrorCluster): PatternRecommendation | null {
    // Extract common patterns from error messages
    const commonKeywords = this.extractCommonKeywords(cluster.errorMessages);

    if (commonKeywords.length === 0) return null;

    const pattern = commonKeywords.join('|');
    const confidence = Math.min(0.5 + cluster.frequency * 0.01, 0.85);

    return {
      recommendationId: `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patternName: `Auto-detected: ${commonKeywords[0]}`,
      errorPattern: cluster.errorMessages[0],
      regex: `.*${pattern}.*`,
      confidence,
      expectedFalsePositiveRate: 0.05,
      expectedErrorReduction: 80,
      affectedClusters: [cluster.clusterId],
      reasoning: `Pattern detected from ${cluster.frequency} error occurrences with common keywords: ${commonKeywords.join(', ')}`,
      suggestedActions: ['Review regex pattern for accuracy', 'Test with sample errors', 'Monitor false positive rate'],
      estimatedImpact: {
        errorsSuppressed: Math.round(cluster.frequency * 0.8),
        affectedUsers: cluster.affectedUsers,
        timeToImplement: '< 5 minutes',
      },
      createdAt: new Date(),
    };
  }

  /**
   * Extract common keywords from error messages
   */
  private static extractCommonKeywords(messages: string[]): string[] {
    const words = messages.flatMap((msg) => msg.split(/\s+/).filter((w) => w.length > 3));
    const wordFreq = new Map<string, number>();

    for (const word of words) {
      wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
    }

    return Array.from(wordFreq.entries())
      .filter(([_, count]) => count >= messages.length * 0.5) // Appears in at least 50% of messages
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([word]) => word);
  }

  /**
   * Calculate recommendation score for sorting
   */
  static calculateRecommendationScore(rec: PatternRecommendation): number {
    return (
      rec.confidence * 0.4 +
      (1 - rec.expectedFalsePositiveRate) * 0.3 +
      (rec.expectedErrorReduction / 100) * 0.3
    );
  }

  /**
   * Filter high-confidence recommendations for auto-approval
   */
  static getAutoApprovableCandidates(recommendations: PatternRecommendation[]): PatternRecommendation[] {
    return recommendations.filter(
      (rec) =>
        rec.confidence > 0.85 &&
        rec.expectedFalsePositiveRate < 0.05 &&
        rec.expectedErrorReduction > 70 &&
        rec.estimatedImpact.errorsSuppressed > 50
    );
  }
}
