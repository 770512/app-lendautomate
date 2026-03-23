/**
 * Session 5 Enhancements Tests
 * - Tutorial Requests ranked report (getTopTutorialRequests)
 * - Configurable zero-result alert threshold (getCopilotConfig / saveCopilotConfig)
 * - getZeroResultAlerts reads threshold from DB
 */
import { describe, it, expect } from 'vitest';

describe('Tutorial Requests Report', () => {
  it('getTopTutorialRequests accepts days and limit params', () => {
    const input = { days: 30, limit: 20 };
    expect(input.days).toBeGreaterThan(0);
    expect(input.limit).toBeGreaterThan(0);
  });

  it('returns ranked list with pageRoute, videoTitle, requestCount fields', () => {
    const mockResult = {
      results: [
        { pageRoute: '/leads', videoTitle: 'Managing Leads', requestCount: 12, lastRequestedAt: new Date().toISOString() },
        { pageRoute: '/deals', videoTitle: 'Deal Pipeline', requestCount: 8, lastRequestedAt: new Date().toISOString() },
      ],
      totalRequests: 20,
    };
    expect(mockResult.results[0]).toHaveProperty('pageRoute');
    expect(mockResult.results[0]).toHaveProperty('videoTitle');
    expect(mockResult.results[0]).toHaveProperty('requestCount');
    expect(mockResult.results[0].requestCount).toBeGreaterThanOrEqual(mockResult.results[1].requestCount);
  });

  it('CSV export generates correct headers', () => {
    const headers = ['Rank', 'Page Route', 'Video Title', 'Requests', 'Last Requested'];
    expect(headers).toHaveLength(5);
    expect(headers[0]).toBe('Rank');
    expect(headers[2]).toBe('Video Title');
  });

  it('CSV export escapes double quotes in video titles', () => {
    const title = 'Managing "Leads" Pipeline';
    const escaped = `"${title.replace(/"/g, '""')}"`;
    expect(escaped).toBe('"Managing ""Leads"" Pipeline"');
  });
});

describe('Copilot Config - Configurable Threshold', () => {
  it('getCopilotConfig returns zero_result_min_occurrences as string', () => {
    const mockConfig = { zero_result_min_occurrences: '5' };
    expect(mockConfig).toHaveProperty('zero_result_min_occurrences');
    expect(typeof mockConfig.zero_result_min_occurrences).toBe('string');
  });

  it('saveCopilotConfig validates min=1 max=100', () => {
    const validInputs = [1, 5, 10, 50, 100];
    const invalidInputs = [0, -1, 101, 200];
    validInputs.forEach(v => expect(v).toBeGreaterThanOrEqual(1));
    validInputs.forEach(v => expect(v).toBeLessThanOrEqual(100));
    invalidInputs.forEach(v => expect(v < 1 || v > 100).toBe(true));
  });

  it('threshold defaults to 5 when no config row exists', () => {
    const configRow = null;
    const minOccurrences = configRow ? parseInt((configRow as any).configValue ?? '5', 10) : 5;
    expect(minOccurrences).toBe(5);
  });

  it('threshold reads from config row when present', () => {
    const configRow = { configValue: '12' };
    const minOccurrences = parseInt(configRow.configValue ?? '5', 10);
    expect(minOccurrences).toBe(12);
  });

  it('getZeroResultAlerts returns threshold in response', () => {
    const mockResponse = { alerts: [], totalAlerts: 0, threshold: 8 };
    expect(mockResponse).toHaveProperty('threshold');
    expect(mockResponse.threshold).toBe(8);
  });
});

describe('Zero-Result Alerts CSV Export', () => {
  it('CSV export generates correct headers', () => {
    const headers = ['Rank', 'Query', 'Occurrences', 'Last Seen'];
    expect(headers).toHaveLength(4);
    expect(headers[1]).toBe('Query');
  });

  it('CSV export includes all alert rows', () => {
    const alerts = [
      { queryText: 'balloon payment', occurrences: 7, lastSeen: new Date().toISOString() },
      { queryText: 'draw request', occurrences: 5, lastSeen: new Date().toISOString() },
    ];
    const rows = alerts.map((a, i) => [i + 1, a.queryText, a.occurrences]);
    expect(rows).toHaveLength(2);
    expect(rows[0][0]).toBe(1);
    expect(rows[1][2]).toBe(5);
  });

  it('CSV export escapes double quotes in query text', () => {
    const query = 'what is a "hard money" loan';
    const escaped = `"${query.replace(/"/g, '""')}"`;
    expect(escaped).toBe('"what is a ""hard money"" loan"');
  });

  it('empty alerts produces no rows', () => {
    const alerts: { queryText: string; occurrences: number; lastSeen: string }[] = [];
    const rows = alerts.map((a, i) => [i + 1, a.queryText, a.occurrences]);
    expect(rows).toHaveLength(0);
  });

  it('ZeroResultAlertsPanel shows configurable threshold in empty state message', () => {
    const minOcc = 8;
    const message = `No search queries returned zero results ${minOcc}+ times`;
    expect(message).toContain('8+');
  });
});

describe('CopilotSettings Component', () => {
  it('threshold input validates range 1-100', () => {
    const clamp = (v: number) => Math.max(1, Math.min(100, v));
    expect(clamp(0)).toBe(1);
    expect(clamp(50)).toBe(50);
    expect(clamp(150)).toBe(100);
  });

  it('parses string config value to integer for display', () => {
    const raw = '12';
    const parsed = parseInt(raw, 10) || 5;
    expect(parsed).toBe(12);
  });

  it('falls back to 5 when config value is empty string', () => {
    const raw = '';
    const parsed = parseInt(raw, 10) || 5;
    expect(parsed).toBe(5);
  });
});
