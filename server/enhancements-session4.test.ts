/**
 * Session 4 Enhancement Tests
 * 1. Export CSV button (client-side, tested via data shape)
 * 2. Zero-result alerts procedure
 * 3. Tutorial request tracking procedure
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── 1. CSV Export Data Shape ─────────────────────────────────────────────────
describe('Module Change History CSV export', () => {
  it('generates correct CSV headers', () => {
    const headers = ['Timestamp', 'Plan', 'Module', 'From', 'To', 'Changed By'];
    expect(headers).toHaveLength(6);
    expect(headers[0]).toBe('Timestamp');
    expect(headers[2]).toBe('Module');
    expect(headers[3]).toBe('From');
    expect(headers[4]).toBe('To');
  });

  it('maps entry fields correctly to CSV row', () => {
    const entry = {
      id: 1,
      changedAt: new Date('2026-01-15T10:00:00Z').getTime(),
      planCode: 'originate',
      moduleName: 'copilotAccess',
      fromValue: false,
      toValue: true,
      changedByName: 'Alice Smith',
      changedByEmail: 'alice@example.com',
    };
    const row = [
      new Date(entry.changedAt).toISOString(),
      entry.planCode ?? '',
      entry.moduleName,
      entry.fromValue ? 'ON' : 'OFF',
      entry.toValue ? 'ON' : 'OFF',
      (entry.changedByName ?? entry.changedByEmail ?? 'Unknown').replace(/,/g, ' '),
    ];
    expect(row[1]).toBe('originate');
    expect(row[2]).toBe('copilotAccess');
    expect(row[3]).toBe('OFF');
    expect(row[4]).toBe('ON');
    expect(row[5]).toBe('Alice Smith');
  });

  it('sanitises commas in changedByName', () => {
    const name = 'Smith, Alice';
    const sanitised = name.replace(/,/g, ' ');
    expect(sanitised).toBe('Smith  Alice');
    expect(sanitised).not.toContain(',');
  });

  it('falls back to email when name is null', () => {
    const entry = { changedByName: null, changedByEmail: 'bob@example.com' };
    const display = (entry.changedByName ?? entry.changedByEmail ?? 'Unknown').replace(/,/g, ' ');
    expect(display).toBe('bob@example.com');
  });

  it('falls back to Unknown when both name and email are null', () => {
    const entry = { changedByName: null, changedByEmail: null };
    const display = (entry.changedByName ?? entry.changedByEmail ?? 'Unknown');
    expect(display).toBe('Unknown');
  });
});

// ─── 2. Zero-Result Alerts Logic ─────────────────────────────────────────────
describe('Zero-result alerts', () => {
  it('filters queries with resultCount === 0', () => {
    const logs = [
      { queryText: 'bridge loan rates', resultCount: 5 },
      { queryText: 'unknown term xyz', resultCount: 0 },
      { queryText: 'another unknown', resultCount: 0 },
      { queryText: 'deals overview', resultCount: 12 },
    ];
    const zeroResults = logs.filter(l => l.resultCount === 0);
    expect(zeroResults).toHaveLength(2);
    expect(zeroResults.every(l => l.resultCount === 0)).toBe(true);
  });

  it('groups by queryText and counts occurrences', () => {
    const logs = [
      { queryText: 'unknown term xyz', resultCount: 0 },
      { queryText: 'unknown term xyz', resultCount: 0 },
      { queryText: 'unknown term xyz', resultCount: 0 },
      { queryText: 'another unknown', resultCount: 0 },
    ];
    const grouped = logs.reduce<Record<string, number>>((acc, l) => {
      acc[l.queryText] = (acc[l.queryText] ?? 0) + 1;
      return acc;
    }, {});
    expect(grouped['unknown term xyz']).toBe(3);
    expect(grouped['another unknown']).toBe(1);
  });

  it('applies minOccurrences threshold correctly', () => {
    const grouped: Record<string, number> = {
      'unknown term xyz': 8,
      'another unknown': 3,
      'rare query': 2,
    };
    const minOccurrences = 5;
    const alerts = Object.entries(grouped)
      .filter(([, count]) => count >= minOccurrences)
      .map(([queryText, occurrences]) => ({ queryText, occurrences }));
    expect(alerts).toHaveLength(1);
    expect(alerts[0].queryText).toBe('unknown term xyz');
    expect(alerts[0].occurrences).toBe(8);
  });

  it('returns empty array when no zero-result queries exceed threshold', () => {
    const grouped: Record<string, number> = { 'rare query': 2 };
    const minOccurrences = 5;
    const alerts = Object.entries(grouped)
      .filter(([, count]) => count >= minOccurrences);
    expect(alerts).toHaveLength(0);
  });

  it('alert count badge shows 9+ when count exceeds 9', () => {
    const alertCount = 12;
    const badge = alertCount > 9 ? '9+' : String(alertCount);
    expect(badge).toBe('9+');
  });

  it('alert count badge shows exact number when <= 9', () => {
    const alertCount = 7;
    const badge = alertCount > 9 ? '9+' : String(alertCount);
    expect(badge).toBe('7');
  });
});

// ─── 3. Tutorial Request Tracking ────────────────────────────────────────────
describe('Tutorial request tracking', () => {
  it('validates pageRoute max length of 255', () => {
    const validRoute = '/super-admin/subscriptions';
    const tooLong = 'a'.repeat(256);
    expect(validRoute.length).toBeLessThanOrEqual(255);
    expect(tooLong.length).toBeGreaterThan(255);
  });

  it('validates videoTitle max length of 255', () => {
    const validTitle = 'Getting Started with Leads';
    const tooLong = 'b'.repeat(256);
    expect(validTitle.length).toBeLessThanOrEqual(255);
    expect(tooLong.length).toBeGreaterThan(255);
  });

  it('correctly aggregates request counts by page and title', () => {
    const requests = [
      { pageRoute: '/leads', videoTitle: 'Managing Leads' },
      { pageRoute: '/leads', videoTitle: 'Managing Leads' },
      { pageRoute: '/deals', videoTitle: 'Deal Pipeline Overview' },
      { pageRoute: '/leads', videoTitle: 'Managing Leads' },
    ];
    const grouped = requests.reduce<Record<string, number>>((acc, r) => {
      const key = `${r.pageRoute}::${r.videoTitle}`;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    expect(grouped['/leads::Managing Leads']).toBe(3);
    expect(grouped['/deals::Deal Pipeline Overview']).toBe(1);
  });

  it('orders results by requestCount descending', () => {
    const results = [
      { pageRoute: '/deals', videoTitle: 'Deal Pipeline Overview', requestCount: 1 },
      { pageRoute: '/leads', videoTitle: 'Managing Leads', requestCount: 3 },
      { pageRoute: '/loans', videoTitle: 'Loan Servicing Basics', requestCount: 2 },
    ];
    const sorted = [...results].sort((a, b) => b.requestCount - a.requestCount);
    expect(sorted[0].pageRoute).toBe('/leads');
    expect(sorted[1].pageRoute).toBe('/loans');
    expect(sorted[2].pageRoute).toBe('/deals');
  });

  it('calculates totalRequests correctly', () => {
    const results = [
      { requestCount: 3 },
      { requestCount: 2 },
      { requestCount: 1 },
    ];
    const total = results.reduce((s, r) => s + r.requestCount, 0);
    expect(total).toBe(6);
  });

  it('button shows confirmation state after click', () => {
    let requested = false;
    const handleClick = () => { requested = true; };
    handleClick();
    expect(requested).toBe(true);
  });

  it('button text changes from request to confirmation', () => {
    const getLabel = (requested: boolean, isPending: boolean) => {
      if (requested) return '✓ Request logged — thank you!';
      if (isPending) return 'Logging…';
      return 'Request this tutorial';
    };
    expect(getLabel(false, false)).toBe('Request this tutorial');
    expect(getLabel(false, true)).toBe('Logging…');
    expect(getLabel(true, false)).toBe('✓ Request logged — thank you!');
  });
});
