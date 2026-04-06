import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  runProviderInitChecklist,
  formatChecklistResults,
  type ProviderCheckResult,
  type InitChecklistResult,
} from './providerInitChecklist';

describe('providerInitChecklist', () => {
  describe('runProviderInitChecklist', () => {
    it('should return a valid checklist result', async () => {
      const result = await runProviderInitChecklist();

      expect(result).toBeDefined();
      expect(result.allPassed).toBe(true);
      expect(result.totalDuration).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(result.checks)).toBe(true);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it('should include window check', async () => {
      const result = await runProviderInitChecklist();
      const windowCheck = result.checks.find((c) => c.name === 'Window');

      expect(windowCheck).toBeDefined();
      expect(windowCheck?.passed).toBe(true);
    });

    it('should include DOM check', async () => {
      const result = await runProviderInitChecklist();
      const domCheck = result.checks.find((c) => c.name === 'DOM');

      expect(domCheck).toBeDefined();
      expect(domCheck?.passed).toBe(true);
    });

    it('should include localStorage check', async () => {
      const result = await runProviderInitChecklist();
      const storageCheck = result.checks.find((c) => c.name === 'LocalStorage');

      expect(storageCheck).toBeDefined();
      expect(storageCheck?.passed).toBe(true);
    });

    it('should measure check duration', async () => {
      const result = await runProviderInitChecklist();

      for (const check of result.checks) {
        expect(check.duration).toBeGreaterThanOrEqual(0);
      }
    });

    it('should mark all checks as passed in normal environment', async () => {
      const result = await runProviderInitChecklist();

      expect(result.allPassed).toBe(true);
      for (const check of result.checks) {
        expect(check.passed).toBe(true);
      }
    });
  });

  describe('formatChecklistResults', () => {
    let mockResult: InitChecklistResult;

    beforeEach(() => {
      mockResult = {
        allPassed: true,
        totalDuration: 15.5,
        checks: [
          {
            name: 'Window',
            passed: true,
            duration: 0.5,
          },
          {
            name: 'DOM',
            passed: true,
            duration: 1.2,
          },
          {
            name: 'LocalStorage',
            passed: true,
            duration: 2.1,
          },
        ],
        timestamp: new Date('2026-04-06T11:00:00Z'),
      };
    });

    it('should format results as a readable string', () => {
      const formatted = formatChecklistResults(mockResult);

      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    it('should include header information', () => {
      const formatted = formatChecklistResults(mockResult);

      expect(formatted).toContain('Provider Initialization Checklist');
      expect(formatted).toContain('Total Duration: 15.50ms');
      expect(formatted).toContain('✓ All Passed');
    });

    it('should include all check results', () => {
      const formatted = formatChecklistResults(mockResult);

      expect(formatted).toContain('Window');
      expect(formatted).toContain('DOM');
      expect(formatted).toContain('LocalStorage');
    });

    it('should show failed checks with error messages', () => {
      const resultWithFailure: InitChecklistResult = {
        ...mockResult,
        allPassed: false,
        checks: [
          ...mockResult.checks,
          {
            name: 'TestProvider',
            passed: false,
            duration: 5.0,
            error: 'Provider not initialized',
          },
        ],
      };

      const formatted = formatChecklistResults(resultWithFailure);

      expect(formatted).toContain('✗ Some Failed');
      expect(formatted).toContain('TestProvider');
      expect(formatted).toContain('Provider not initialized');
    });

    it('should display durations with 2 decimal places', () => {
      const formatted = formatChecklistResults(mockResult);

      expect(formatted).toContain('0.50ms');
      expect(formatted).toContain('1.20ms');
      expect(formatted).toContain('2.10ms');
    });
  });
});
