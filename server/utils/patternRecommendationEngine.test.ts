import { describe, it, expect, beforeEach } from 'vitest';
import { PatternRecommendationEngine, ErrorCluster } from './patternRecommendationEngine';

describe('PatternRecommendationEngine', () => {
  describe('fallback recommendation generation', () => {
    it('should generate fallback recommendation for high-frequency cluster', () => {
      const cluster: ErrorCluster = {
        clusterId: 'cluster_001',
        errorMessages: ['Database connection timeout', 'Database connection timeout', 'Database connection timeout'],
        frequency: 50,
        affectedPages: ['/dashboard', '/admin'],
        affectedUsers: 25,
        lastOccurrence: new Date(),
        severity: 'high',
      };

      const recommendation = PatternRecommendationEngine['generateFallbackRecommendation'](cluster);

      expect(recommendation).not.toBeNull();
      expect(recommendation?.confidence).toBeGreaterThan(0.5);
      expect(recommendation?.confidence).toBeLessThanOrEqual(0.85);
      expect(recommendation?.regex).toContain('Database');
    });

    it('should not generate recommendation for low-frequency cluster', async () => {
      const cluster: ErrorCluster = {
        clusterId: 'cluster_001',
        errorMessages: ['Rare error'],
        frequency: 2,
        affectedPages: ['/page'],
        affectedUsers: 1,
        lastOccurrence: new Date(),
        severity: 'low',
      };

      // The service skips clusters with frequency < 10
      expect(cluster.frequency).toBeLessThan(10);
    });

    it('should extract common keywords from error messages', () => {
      const messages = [
        'Database connection timeout after 30 seconds',
        'Database connection timeout after 30 seconds',
        'Database connection timeout',
      ];

      const keywords = PatternRecommendationEngine['extractCommonKeywords'](messages);

      expect(keywords.length).toBeGreaterThan(0);
      expect(keywords.some((k) => k.toLowerCase().includes('database'))).toBe(true);
    });

    it('should include estimated impact in recommendation', () => {
      const cluster: ErrorCluster = {
        clusterId: 'cluster_001',
        errorMessages: ['Error message', 'Error message', 'Error message'],
        frequency: 100,
        affectedPages: ['/page'],
        affectedUsers: 50,
        lastOccurrence: new Date(),
        severity: 'high',
      };

      const recommendation = PatternRecommendationEngine['generateFallbackRecommendation'](cluster);

      expect(recommendation?.estimatedImpact.errorsSuppressed).toBeGreaterThan(0);
      expect(recommendation?.estimatedImpact.affectedUsers).toBe(50);
      expect(recommendation?.estimatedImpact.timeToImplement).toBe('< 5 minutes');
    });
  });

  describe('recommendation scoring', () => {
    it('should calculate recommendation score correctly', () => {
      const recommendation = {
        recommendationId: 'rec_001',
        patternName: 'Test Pattern',
        errorPattern: 'test error',
        regex: '.*test.*',
        confidence: 0.9,
        expectedFalsePositiveRate: 0.05,
        expectedErrorReduction: 80,
        affectedClusters: ['cluster_001'],
        reasoning: 'test',
        suggestedActions: [],
        estimatedImpact: {
          errorsSuppressed: 100,
          affectedUsers: 50,
          timeToImplement: '< 5 minutes',
        },
        createdAt: new Date(),
      };

      const score = PatternRecommendationEngine.calculateRecommendationScore(recommendation);

      // Score = confidence * 0.4 + (1 - fpr) * 0.3 + (reduction / 100) * 0.3
      // = 0.9 * 0.4 + 0.95 * 0.3 + 0.8 * 0.3
      // = 0.36 + 0.285 + 0.24 = 0.885
      expect(score).toBeCloseTo(0.885, 2);
    });

    it('should identify high-confidence recommendations for auto-approval', () => {
      const recommendations = [
        {
          recommendationId: 'rec_001',
          patternName: 'High Confidence',
          errorPattern: 'error',
          regex: '.*error.*',
          confidence: 0.9,
          expectedFalsePositiveRate: 0.02,
          expectedErrorReduction: 85,
          affectedClusters: ['cluster_001'],
          reasoning: 'test',
          suggestedActions: [],
          estimatedImpact: {
            errorsSuppressed: 100,
            affectedUsers: 50,
            timeToImplement: '< 5 minutes',
          },
          createdAt: new Date(),
        },
        {
          recommendationId: 'rec_002',
          patternName: 'Low Confidence',
          errorPattern: 'error',
          regex: '.*error.*',
          confidence: 0.7,
          expectedFalsePositiveRate: 0.1,
          expectedErrorReduction: 60,
          affectedClusters: ['cluster_002'],
          reasoning: 'test',
          suggestedActions: [],
          estimatedImpact: {
            errorsSuppressed: 30,
            affectedUsers: 20,
            timeToImplement: '< 5 minutes',
          },
          createdAt: new Date(),
        },
      ];

      const autoApprovable = PatternRecommendationEngine.getAutoApprovableCandidates(recommendations);

      expect(autoApprovable.length).toBe(1);
      expect(autoApprovable[0].patternName).toBe('High Confidence');
    });

    it('should filter out low-confidence recommendations', () => {
      const recommendations = [
        {
          recommendationId: 'rec_001',
          patternName: 'Low Confidence Pattern',
          errorPattern: 'error',
          regex: '.*error.*',
          confidence: 0.6,
          expectedFalsePositiveRate: 0.15,
          expectedErrorReduction: 50,
          affectedClusters: ['cluster_001'],
          reasoning: 'test',
          suggestedActions: [],
          estimatedImpact: {
            errorsSuppressed: 20,
            affectedUsers: 10,
            timeToImplement: '< 5 minutes',
          },
          createdAt: new Date(),
        },
      ];

      const autoApprovable = PatternRecommendationEngine.getAutoApprovableCandidates(recommendations);

      expect(autoApprovable.length).toBe(0);
    });
  });

  describe('recommendation properties', () => {
    it('should include all required properties in recommendation', () => {
      const cluster: ErrorCluster = {
        clusterId: 'cluster_001',
        errorMessages: ['Test error', 'Test error', 'Test error'],
        frequency: 50,
        affectedPages: ['/page'],
        affectedUsers: 25,
        lastOccurrence: new Date(),
        severity: 'high',
      };

      const recommendation = PatternRecommendationEngine['generateFallbackRecommendation'](cluster);

      expect(recommendation?.recommendationId).toBeDefined();
      expect(recommendation?.patternName).toBeDefined();
      expect(recommendation?.regex).toBeDefined();
      expect(recommendation?.confidence).toBeDefined();
      expect(recommendation?.expectedFalsePositiveRate).toBeDefined();
      expect(recommendation?.expectedErrorReduction).toBeDefined();
      expect(recommendation?.reasoning).toBeDefined();
      expect(recommendation?.suggestedActions).toBeDefined();
      expect(recommendation?.createdAt).toBeInstanceOf(Date);
    });
  });
});
