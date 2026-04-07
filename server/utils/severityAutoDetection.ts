import { invokeLLM } from '../_core/llm';

export interface SeverityAnalysis {
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  reasoning: string;
  affectedComponents: string[];
  suggestedActions: string[];
}

/**
 * ML-based error severity auto-detection using LLM analysis
 * Analyzes error messages and stack traces to automatically assign severity levels
 */
export class SeverityAutoDetectionService {
  /**
   * Analyze error and auto-detect severity level
   */
  static async analyzeErrorSeverity(
    errorMessage: string,
    stackTrace: string,
    affectedPage: string,
    userContext?: {
      userId: string;
      email: string;
      role: string;
    }
  ): Promise<SeverityAnalysis> {
    try {
      const prompt = `Analyze the following error and assign a severity level (low, medium, high, critical) based on:
1. Error message content and keywords
2. Stack trace indicating system components affected
3. Affected page/feature
4. Potential user impact

Error Message: ${errorMessage}
Stack Trace: ${stackTrace}
Affected Page: ${affectedPage}
${userContext ? `User Role: ${userContext.role}` : ''}

Respond with JSON:
{
  "severity": "low|medium|high|critical",
  "confidence": 0.0-1.0,
  "reasoning": "explanation",
  "affectedComponents": ["component1", "component2"],
  "suggestedActions": ["action1", "action2"]
}`;

      const response = await invokeLLM({
        messages: [
          {
            role: 'system',
            content: 'You are an expert error severity classifier. Analyze errors and assign severity levels based on impact, affected systems, and user consequences. Respond only with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'severity_analysis',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                severity: {
                  type: 'string',
                  enum: ['low', 'medium', 'high', 'critical'],
                  description: 'Severity level of the error',
                },
                confidence: {
                  type: 'number',
                  description: 'Confidence score 0-1',
                },
                reasoning: {
                  type: 'string',
                  description: 'Explanation for severity assignment',
                },
                affectedComponents: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Components affected by this error',
                },
                suggestedActions: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Suggested actions to resolve',
                },
              },
              required: ['severity', 'confidence', 'reasoning', 'affectedComponents', 'suggestedActions'],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      if (typeof content === 'string') {
        return JSON.parse(content);
      }

      return {
        severity: 'medium',
        confidence: 0.5,
        reasoning: 'Unable to analyze error with LLM',
        affectedComponents: [],
        suggestedActions: [],
      };
    } catch (error) {
      console.error('[SeverityAutoDetection] Error analyzing severity:', error);
      // Fallback to rule-based detection
      return this.fallbackSeverityDetection(errorMessage, stackTrace, affectedPage);
    }
  }

  /**
   * Fallback rule-based severity detection
   */
  private static fallbackSeverityDetection(
    errorMessage: string,
    stackTrace: string,
    affectedPage: string
  ): SeverityAnalysis {
    const lowerMessage = errorMessage.toLowerCase();
    const lowerStack = stackTrace.toLowerCase();

    // Critical keywords
    if (
      lowerMessage.includes('database') ||
      lowerMessage.includes('connection') ||
      lowerMessage.includes('authentication') ||
      lowerMessage.includes('payment') ||
      lowerStack.includes('fatal')
    ) {
      return {
        severity: 'critical',
        confidence: 0.8,
        reasoning: 'Error affects critical system components (database, auth, payments)',
        affectedComponents: ['core-system'],
        suggestedActions: ['Immediate investigation required', 'Notify development team'],
      };
    }

    // High severity keywords
    if (
      lowerMessage.includes('timeout') ||
      lowerMessage.includes('crash') ||
      lowerMessage.includes('null') ||
      lowerMessage.includes('undefined') ||
      affectedPage.includes('dashboard') ||
      affectedPage.includes('admin')
    ) {
      return {
        severity: 'high',
        confidence: 0.7,
        reasoning: 'Error affects important functionality or admin features',
        affectedComponents: [affectedPage],
        suggestedActions: ['Investigate root cause', 'Monitor for recurrence'],
      };
    }

    // Medium severity keywords
    if (
      lowerMessage.includes('warning') ||
      lowerMessage.includes('deprecated') ||
      lowerMessage.includes('validation')
    ) {
      return {
        severity: 'medium',
        confidence: 0.6,
        reasoning: 'Error indicates potential issues but not immediately critical',
        affectedComponents: [affectedPage],
        suggestedActions: ['Review error logs', 'Plan fix for next sprint'],
      };
    }

    // Default to low
    return {
      severity: 'low',
      confidence: 0.5,
      reasoning: 'Error appears to be non-critical',
      affectedComponents: [affectedPage],
      suggestedActions: ['Monitor for patterns'],
    };
  }

  /**
   * Batch analyze multiple errors
   */
  static async batchAnalyzeSeverity(
    errors: Array<{
      errorMessage: string;
      stackTrace: string;
      affectedPage: string;
    }>
  ): Promise<SeverityAnalysis[]> {
    return Promise.all(
      errors.map((error) =>
        this.analyzeErrorSeverity(error.errorMessage, error.stackTrace, error.affectedPage)
      )
    );
  }

  /**
   * Get severity distribution statistics
   */
  static getSeverityStats(analyses: SeverityAnalysis[]) {
    const stats = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      averageConfidence: 0,
      totalErrors: analyses.length,
    };

    let totalConfidence = 0;
    analyses.forEach((analysis) => {
      stats[analysis.severity]++;
      totalConfidence += analysis.confidence;
    });

    stats.averageConfidence = analyses.length > 0 ? totalConfidence / analyses.length : 0;

    return stats;
  }
}
