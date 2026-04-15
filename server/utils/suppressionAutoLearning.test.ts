import { describe, it, expect, vi } from 'vitest';
import {
  generateSuppressionPatterns,
  matchesPattern,
  updatePatternConfidence,
  identifyProblematicPatterns,
  calculatePatternMetrics,
} from './suppressionAutoLearning';

describe('Suppression Auto-Learning', () => {
  describe('matchesPattern', () => {
    it('should match regex patterns', () => {
      const pattern = {
        id: 'test-1',
        pattern: '^Connection timeout.*',
        type: 'regex' as const,
        confidence: 0.9,
        falsePositiveCount: 0,
        truePositiveCount: 10,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      expect(matchesPattern('Connection timeout: database unavailable', pattern)).toBe(true);
      expect(matchesPattern('Database connection failed', pattern)).toBe(false);
    });

    it('should match exact patterns', () => {
      const pattern = {
        id: 'test-2',
        pattern: 'Exact error message',
        type: 'exact' as const,
        confidence: 0.95,
        falsePositiveCount: 0,
        truePositiveCount: 5,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      expect(matchesPattern('Exact error message', pattern)).toBe(true);
      expect(matchesPattern('exact error message', pattern)).toBe(true);
      expect(matchesPattern('Exact error message with more text', pattern)).toBe(false);
    });

    it('should match contains patterns', () => {
      const pattern = {
        id: 'test-3',
        pattern: 'timeout',
        type: 'contains' as const,
        confidence: 0.85,
        falsePositiveCount: 1,
        truePositiveCount: 8,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      expect(matchesPattern('Connection timeout error', pattern)).toBe(true);
      expect(matchesPattern('Request TIMEOUT occurred', pattern)).toBe(true);
      expect(matchesPattern('Connection failed', pattern)).toBe(false);
    });

    it('should match startsWith patterns', () => {
      const pattern = {
        id: 'test-4',
        pattern: 'Error:',
        type: 'startsWith' as const,
        confidence: 0.9,
        falsePositiveCount: 0,
        truePositiveCount: 12,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      expect(matchesPattern('Error: Database connection failed', pattern)).toBe(true);
      expect(matchesPattern('error: lowercase start', pattern)).toBe(true);
      expect(matchesPattern('Warning: This is not an error', pattern)).toBe(false);
    });
  });

  describe('updatePatternConfidence', () => {
    it('should increase false positive count and decrease confidence', () => {
      const pattern = {
        id: 'test-5',
        pattern: 'test',
        type: 'contains' as const,
        confidence: 0.9,
        falsePositiveCount: 0,
        truePositiveCount: 10,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      const updated = updatePatternConfidence(pattern, true);
      expect(updated.falsePositiveCount).toBe(1);
      expect(updated.confidence).toBeLessThanOrEqual(updated.truePositiveCount / (updated.truePositiveCount + updated.falsePositiveCount));
    });

    it('should increase true positive count and maintain/increase confidence', () => {
      const pattern = {
        id: 'test-6',
        pattern: 'test',
        type: 'contains' as const,
        confidence: 0.8,
        falsePositiveCount: 2,
        truePositiveCount: 8,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      const updated = updatePatternConfidence(pattern, false);
      expect(updated.truePositiveCount).toBe(9);
      expect(updated.confidence).toBeGreaterThan(0.8);
    });
  });

  describe('identifyProblematicPatterns', () => {
    it('should identify patterns with high false positive rate', () => {
      const patterns = [
        {
          id: 'good',
          pattern: 'good-pattern',
          type: 'contains' as const,
          confidence: 0.95,
          falsePositiveCount: 1,
          truePositiveCount: 99,
          createdAt: new Date(),
          source: 'manual' as const,
        },
        {
          id: 'bad',
          pattern: 'bad-pattern',
          type: 'contains' as const,
          confidence: 0.5,
          falsePositiveCount: 50,
          truePositiveCount: 50,
          createdAt: new Date(),
          source: 'manual' as const,
        },
      ];

      const problematic = identifyProblematicPatterns(patterns, 0.3);
      expect(problematic).toHaveLength(1);
      expect(problematic[0].id).toBe('bad');
    });

    it('should not include patterns with zero matches', () => {
      const patterns = [
        {
          id: 'no-matches',
          pattern: 'test',
          type: 'contains' as const,
          confidence: 0.9,
          falsePositiveCount: 0,
          truePositiveCount: 0,
          createdAt: new Date(),
          source: 'manual' as const,
        },
      ];

      const problematic = identifyProblematicPatterns(patterns);
      expect(problematic).toHaveLength(0);
    });
  });

  describe('calculatePatternMetrics', () => {
    it('should calculate precision, recall, and F1 score', () => {
      const pattern = {
        id: 'test-7',
        pattern: 'test',
        type: 'contains' as const,
        confidence: 0.9,
        falsePositiveCount: 5,
        truePositiveCount: 95,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      const metrics = calculatePatternMetrics(pattern);
      expect(metrics.precision).toBe(0.95);
      expect(metrics.recall).toBe(0.95);
      expect(metrics.f1Score).toBeCloseTo(0.95, 2);
      expect(metrics.totalMatches).toBe(100);
    });

    it('should handle zero matches gracefully', () => {
      const pattern = {
        id: 'test-8',
        pattern: 'test',
        type: 'contains' as const,
        confidence: 0.5,
        falsePositiveCount: 0,
        truePositiveCount: 0,
        createdAt: new Date(),
        source: 'manual' as const,
      };

      const metrics = calculatePatternMetrics(pattern);
      expect(metrics.precision).toBe(1);
      expect(metrics.recall).toBe(0);
      expect(metrics.f1Score).toBe(0);
    });
  });
});
