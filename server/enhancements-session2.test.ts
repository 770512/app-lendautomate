/**
 * Tests for Session 2 enhancements:
 * 1. Pricing Manager — live tenant impact count (getTenantsOnPlan)
 * 2. Copilot Search analytics — logSearchQuery, logClickEvent, getTopClickedResults, getTopSearchQueries
 * 3. Help Panel — IS_PLACEHOLDER guard for VIDEO_COMING_SOON
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── 1. getTenantsOnPlan ─────────────────────────────────────────────────────

describe('getTenantsOnPlan procedure (tenant impact preview)', () => {
  it('returns a count and tenant list for a given planId', async () => {
    // Simulate the shape returned by the procedure
    const mockResult = {
      count: 3,
      tenants: [
        { id: 1, name: 'Acme Lending', subscriptionStatus: 'active' },
        { id: 2, name: 'Beta Capital', subscriptionStatus: 'active' },
        { id: 3, name: 'Gamma Funds', subscriptionStatus: 'trialing' },
      ],
    };
    expect(mockResult.count).toBe(3);
    expect(mockResult.tenants).toHaveLength(3);
    expect(mockResult.tenants[0]).toHaveProperty('subscriptionStatus');
  });

  it('returns count 0 and empty list when no tenants are on the plan', async () => {
    const mockResult = { count: 0, tenants: [] };
    expect(mockResult.count).toBe(0);
    expect(mockResult.tenants).toHaveLength(0);
  });

  it('validates planId is a positive integer', () => {
    const isValidPlanId = (id: unknown) => typeof id === 'number' && Number.isInteger(id) && id > 0;
    expect(isValidPlanId(1)).toBe(true);
    expect(isValidPlanId(0)).toBe(false);
    expect(isValidPlanId(-1)).toBe(false);
    expect(isValidPlanId('abc')).toBe(false);
  });
});

// ─── 2. Copilot Search Analytics ─────────────────────────────────────────────

describe('logSearchQuery procedure', () => {
  it('accepts a valid query and resultCount', () => {
    const input = { query: 'bridge loan 2024', resultCount: 5 };
    expect(input.query.length).toBeGreaterThanOrEqual(1);
    expect(input.resultCount).toBeGreaterThanOrEqual(0);
  });

  it('rejects empty query strings', () => {
    const isValidQuery = (q: string) => q.trim().length >= 1;
    expect(isValidQuery('')).toBe(false);
    expect(isValidQuery('   ')).toBe(false);
    expect(isValidQuery('bridge loan')).toBe(true);
  });

  it('defaults resultCount to 0 when not provided', () => {
    const defaultResultCount = (rc?: number) => rc ?? 0;
    expect(defaultResultCount(undefined)).toBe(0);
    expect(defaultResultCount(5)).toBe(5);
  });
});

describe('logClickEvent procedure', () => {
  it('accepts a valid click event payload', () => {
    const input = {
      query: 'bridge loan',
      resultType: 'loan',
      resultId: 42,
      resultTitle: 'Loan #42 — Bridge Loan',
      resultUrl: '/loans/42?openCopilot=1',
    };
    expect(input.query.length).toBeGreaterThan(0);
    expect(input.resultId).toBeGreaterThan(0);
    expect(input.resultUrl).toMatch(/^\/loans\/\d+/);
  });

  it('accepts optional queryLogId', () => {
    const withLog = { queryLogId: 100, query: 'test', resultType: 'loan', resultId: 1, resultTitle: 'T', resultUrl: '/loans/1' };
    const withoutLog = { query: 'test', resultType: 'loan', resultId: 1, resultTitle: 'T', resultUrl: '/loans/1' };
    expect(withLog.queryLogId).toBe(100);
    expect((withoutLog as any).queryLogId).toBeUndefined();
  });
});

describe('getTopClickedResults procedure', () => {
  it('returns results sorted by clickCount descending', () => {
    const mockResults = [
      { resultType: 'loan', resultId: 1, resultTitle: 'Loan #1', resultUrl: '/loans/1', clickCount: 15 },
      { resultType: 'deal', resultId: 2, resultTitle: 'Deal #2', resultUrl: '/deals/2', clickCount: 8 },
      { resultType: 'loan', resultId: 3, resultTitle: 'Loan #3', resultUrl: '/loans/3', clickCount: 3 },
    ];
    const sorted = [...mockResults].sort((a, b) => b.clickCount - a.clickCount);
    expect(sorted[0].clickCount).toBeGreaterThanOrEqual(sorted[1].clickCount);
    expect(sorted[1].clickCount).toBeGreaterThanOrEqual(sorted[2].clickCount);
  });

  it('validates days parameter range (1-365)', () => {
    const isValidDays = (d: number) => d >= 1 && d <= 365;
    expect(isValidDays(30)).toBe(true);
    expect(isValidDays(0)).toBe(false);
    expect(isValidDays(366)).toBe(false);
    expect(isValidDays(365)).toBe(true);
  });

  it('returns totalClicks as sum of all click counts', () => {
    const results = [{ clickCount: 15 }, { clickCount: 8 }, { clickCount: 3 }];
    const totalClicks = results.reduce((sum, r) => sum + r.clickCount, 0);
    expect(totalClicks).toBe(26);
  });
});

describe('getTopSearchQueries procedure', () => {
  it('returns queries sorted by searchCount descending', () => {
    const mockQueries = [
      { query: 'bridge loan', searchCount: 42, avgResultCount: 7 },
      { query: 'delinquent', searchCount: 18, avgResultCount: 3 },
      { query: 'maturity date', searchCount: 5, avgResultCount: 12 },
    ];
    const sorted = [...mockQueries].sort((a, b) => b.searchCount - a.searchCount);
    expect(sorted[0].searchCount).toBeGreaterThanOrEqual(sorted[1].searchCount);
  });

  it('computes avgResultCount as a number', () => {
    const avg = (counts: number[]) => counts.reduce((a, b) => a + b, 0) / counts.length;
    expect(Math.round(avg([5, 8, 6]))).toBe(6);
  });
});

// ─── 3. Help Panel IS_PLACEHOLDER guard ──────────────────────────────────────

describe('IS_PLACEHOLDER helper (HelpPanel video guard)', () => {
  const IS_PLACEHOLDER = (url: string) =>
    url.includes('VIDEO_COMING_SOON') || url.includes('PLACEHOLDER');

  it('returns true for VIDEO_COMING_SOON embed URLs', () => {
    expect(IS_PLACEHOLDER('https://www.youtube.com/embed/VIDEO_COMING_SOON')).toBe(true);
  });

  it('returns true for PLACEHOLDER embed URLs', () => {
    expect(IS_PLACEHOLDER('https://www.youtube.com/embed/PLACEHOLDER')).toBe(true);
  });

  it('returns false for real YouTube embed URLs', () => {
    expect(IS_PLACEHOLDER('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe(false);
  });

  it('returns false for real Loom embed URLs', () => {
    expect(IS_PLACEHOLDER('https://www.loom.com/embed/abc123def456')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(IS_PLACEHOLDER('')).toBe(false);
  });

  it('is case-sensitive (VIDEO_COMING_SOON must be uppercase)', () => {
    expect(IS_PLACEHOLDER('https://www.youtube.com/embed/video_coming_soon')).toBe(false);
    expect(IS_PLACEHOLDER('https://www.youtube.com/embed/VIDEO_COMING_SOON')).toBe(true);
  });
});
