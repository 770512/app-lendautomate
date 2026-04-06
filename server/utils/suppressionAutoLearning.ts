import { invokeLLM } from '../_core/llm';

export interface SuppressionPattern {
  id: string;
  pattern: string;
  type: 'regex' | 'exact' | 'contains' | 'startsWith';
  confidence: number;
  falsePositiveCount: number;
  truePositiveCount: number;
  createdAt: Date;
  learnedAt?: Date;
  source: 'manual' | 'auto-learned';
}

export interface ErrorPattern {
  errorMessage: string;
  frequency: number;
  affectedPages: string[];
  userCount: number;
  severity: string;
  lastOccurrence: Date;
}

/**
 * Analyze marked false positives to generate suppression patterns
 */
export async function generateSuppressionPatterns(
  falsePositives: ErrorPattern[]
): Promise<SuppressionPattern[]> {
  if (falsePositives.length === 0) {
    return [];
  }

  const errorMessages = falsePositives.map((e) => e.errorMessage).join('\n');

  try {
    const response = await invokeLLM({
      messages: [
        {
          role: 'system',
          content: `You are an error pattern analysis expert. Analyze the following error messages marked as false positives and generate regex patterns that would suppress similar errors while minimizing false negatives. Return a JSON array of patterns with the following structure:
[
  {
    "pattern": "regex pattern or exact string",
    "type": "regex|exact|contains|startsWith",
    "rationale": "why this pattern captures the false positives",
    "confidence": 0.0-1.0
  }
]

Focus on:
1. Variable parts that should be generalized (timestamps, IDs, user-specific data)
2. Common error prefixes or suffixes
3. Patterns that appear across multiple errors
4. Avoid patterns that might suppress legitimate errors`,
        },
        {
          role: 'user',
          content: `Analyze these false positive error messages and generate suppression patterns:\n\n${errorMessages}`,
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'suppression_patterns',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              patterns: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    pattern: { type: 'string' },
                    type: { type: 'string', enum: ['regex', 'exact', 'contains', 'startsWith'] },
                    rationale: { type: 'string' },
                    confidence: { type: 'number', minimum: 0, maximum: 1 },
                  },
                  required: ['pattern', 'type', 'rationale', 'confidence'],
                },
              },
            },
            required: ['patterns'],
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
    return parsed.patterns.map((p: any, idx: number) => ({
      id: `auto-${Date.now()}-${idx}`,
      pattern: p.pattern,
      type: p.type,
      confidence: p.confidence,
      falsePositiveCount: 0,
      truePositiveCount: 0,
      createdAt: new Date(),
      learnedAt: new Date(),
      source: 'auto-learned' as const,
    }));
  } catch (error) {
    console.error('Error generating suppression patterns:', error);
    return [];
  }
}

/**
 * Match error message against suppression pattern
 */
export function matchesPattern(errorMessage: string, pattern: SuppressionPattern): boolean {
  try {
    switch (pattern.type) {
      case 'regex':
        return new RegExp(pattern.pattern, 'i').test(errorMessage);
      case 'exact':
        return errorMessage.toLowerCase() === pattern.pattern.toLowerCase();
      case 'contains':
        return errorMessage.toLowerCase().includes(pattern.pattern.toLowerCase());
      case 'startsWith':
        return errorMessage.toLowerCase().startsWith(pattern.pattern.toLowerCase());
      default:
        return false;
    }
  } catch (error) {
    console.error('Error matching pattern:', error);
    return false;
  }
}

/**
 * Update pattern confidence based on feedback
 */
export function updatePatternConfidence(
  pattern: SuppressionPattern,
  wasFalsePositive: boolean
): SuppressionPattern {
  if (wasFalsePositive) {
    pattern.falsePositiveCount++;
  } else {
    pattern.truePositiveCount++;
  }

  const total = pattern.falsePositiveCount + pattern.truePositiveCount;
  if (total > 0) {
    pattern.confidence = 1 - pattern.falsePositiveCount / total;
  }

  return pattern;
}

/**
 * Identify patterns that need review (high false positive rate)
 */
export function identifyProblematicPatterns(
  patterns: SuppressionPattern[],
  threshold: number = 0.3
): SuppressionPattern[] {
  return patterns.filter((p) => {
    const total = p.falsePositiveCount + p.truePositiveCount;
    if (total === 0) return false;
    const falsePositiveRate = p.falsePositiveCount / total;
    return falsePositiveRate > threshold;
  });
}

/**
 * Suggest pattern improvements based on feedback
 */
export async function suggestPatternImprovements(
  pattern: SuppressionPattern,
  recentErrors: ErrorPattern[]
): Promise<Partial<SuppressionPattern> | null> {
  if (pattern.falsePositiveCount === 0) {
    return null;
  }

  const errorMessages = recentErrors.map((e) => e.errorMessage).join('\n');

  try {
    const response = await invokeLLM({
      messages: [
        {
          role: 'system',
          content: `You are an error pattern refinement expert. Given a suppression pattern that has been generating false positives, suggest an improved pattern that is more specific. Return a JSON object with the improved pattern details.`,
        },
        {
          role: 'user',
          content: `Current pattern: "${pattern.pattern}" (type: ${pattern.type})
False positives: ${pattern.falsePositiveCount}
True positives: ${pattern.truePositiveCount}

Recent errors that matched this pattern:
${errorMessages}

Suggest an improved pattern that reduces false positives while maintaining true positive coverage.`,
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'improved_pattern',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              pattern: { type: 'string' },
              type: { type: 'string', enum: ['regex', 'exact', 'contains', 'startsWith'] },
              rationale: { type: 'string' },
              expectedImprovement: { type: 'string' },
            },
            required: ['pattern', 'type', 'rationale', 'expectedImprovement'],
          },
        },
      },
    });

    const content = response.choices[0].message.content;
    if (!content || typeof content !== 'string') {
      return null;
    }

    const improved = JSON.parse(content);
    return {
      pattern: improved.pattern,
      type: improved.type,
      confidence: Math.max(0.5, pattern.confidence - 0.1), // Reset confidence for review
    };
  } catch (error) {
    console.error('Error suggesting pattern improvements:', error);
    return null;
  }
}

/**
 * Calculate pattern effectiveness metrics
 */
export function calculatePatternMetrics(pattern: SuppressionPattern) {
  const total = pattern.falsePositiveCount + pattern.truePositiveCount;
  const precision = total === 0 ? 1 : 1 - pattern.falsePositiveCount / total;
  const recall = total === 0 ? 0 : pattern.truePositiveCount / total;
  const f1Score = total === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  return {
    precision,
    recall,
    f1Score,
    totalMatches: total,
    effectiveness: f1Score * pattern.confidence,
  };
}
