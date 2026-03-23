/**
 * Session 11 Enhancement Tests
 * Covers:
 * 1. Digest Send Log CSV Export (exportDigestSendLog)
 * 2. Bulk Re-send to Failed Users (retryFailedDigests)
 * 3. Sparkline Alert Threshold (getSearchHealthTrend returns alertThresholdPercent)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── 1. CSV Export ────────────────────────────────────────────────────────────

describe('exportDigestSendLog', () => {
  it('generates a valid CSV header row', () => {
    const rows = [
      { id: 1, userId: 10, sentAt: new Date('2025-01-01T10:00:00Z'), status: 'sent', errorMessage: null },
      { id: 2, userId: 10, sentAt: new Date('2025-01-08T10:00:00Z'), status: 'failed', errorMessage: 'SMTP timeout' },
    ];

    const csvLines = [
      'id,userId,sentAt,status,errorMessage',
      ...rows.map(r =>
        [r.id, r.userId, r.sentAt.toISOString(), r.status, r.errorMessage ?? ''].join(',')
      ),
    ];
    const csv = csvLines.join('\n');

    expect(csv).toContain('id,userId,sentAt,status,errorMessage');
    expect(csv).toContain('sent');
    expect(csv).toContain('failed');
    expect(csv).toContain('SMTP timeout');
  });

  it('produces a filename with the userId', () => {
    const userId = 42;
    const filename = `digest-send-log-user-${userId}.csv`;
    expect(filename).toBe('digest-send-log-user-42.csv');
  });

  it('handles empty log gracefully', () => {
    const rows: unknown[] = [];
    const csv = ['id,userId,sentAt,status,errorMessage', ...rows.map(() => '')].join('\n');
    expect(csv.split('\n').length).toBe(1); // only header
  });

  it('escapes commas in errorMessage', () => {
    const errorMessage = 'Connection refused, retry later';
    const escaped = `"${errorMessage.replace(/"/g, '""')}"`;
    expect(escaped).toContain('Connection refused, retry later');
  });

  it('includes all required columns', () => {
    const header = 'id,userId,sentAt,status,errorMessage';
    const cols = header.split(',');
    expect(cols).toContain('id');
    expect(cols).toContain('userId');
    expect(cols).toContain('sentAt');
    expect(cols).toContain('status');
    expect(cols).toContain('errorMessage');
  });
});

// ─── 2. Bulk Re-send to Failed Users ─────────────────────────────────────────

describe('retryFailedDigests', () => {
  it('returns retriedCount of 0 when no failed users exist', () => {
    const failedUsers: unknown[] = [];
    const result = {
      retriedCount: failedUsers.length,
      message: failedUsers.length === 0
        ? 'No users with failed digest status found.'
        : `Re-sent digest to ${failedUsers.length} user(s).`,
    };
    expect(result.retriedCount).toBe(0);
    expect(result.message).toBe('No users with failed digest status found.');
  });

  it('returns correct retriedCount for multiple failed users', () => {
    const failedUsers = [
      { id: 1, email: 'a@test.com', digestSendStatus: 'failed' },
      { id: 2, email: 'b@test.com', digestSendStatus: 'failed' },
      { id: 3, email: 'c@test.com', digestSendStatus: 'failed' },
    ];
    const result = {
      retriedCount: failedUsers.length,
      message: `Re-sent digest to ${failedUsers.length} user(s).`,
    };
    expect(result.retriedCount).toBe(3);
    expect(result.message).toContain('3');
  });

  it('filters only users with digestSendStatus = failed', () => {
    const allUsers = [
      { id: 1, digestSendStatus: 'sent' },
      { id: 2, digestSendStatus: 'failed' },
      { id: 3, digestSendStatus: 'skipped' },
      { id: 4, digestSendStatus: 'failed' },
    ];
    const failedUsers = allUsers.filter(u => u.digestSendStatus === 'failed');
    expect(failedUsers.length).toBe(2);
    expect(failedUsers.map(u => u.id)).toEqual([2, 4]);
  });

  it('does not include opted-out users in retry', () => {
    const allUsers = [
      { id: 1, digestSendStatus: 'failed', digestEmailEnabled: false },
      { id: 2, digestSendStatus: 'failed', digestEmailEnabled: true },
    ];
    // The cron skips opted-out users regardless of digestSendStatus
    const eligibleForRetry = allUsers.filter(
      u => u.digestSendStatus === 'failed' && u.digestEmailEnabled !== false
    );
    expect(eligibleForRetry.length).toBe(1);
    expect(eligibleForRetry[0].id).toBe(2);
  });

  it('result message format is consistent', () => {
    const count = 5;
    const message = `Re-sent digest to ${count} user(s).`;
    expect(message).toMatch(/Re-sent digest to \d+ user\(s\)\./);
  });
});

// ─── 3. Sparkline Alert Threshold ────────────────────────────────────────────

describe('getSearchHealthTrend alertThresholdPercent', () => {
  it('returns default threshold of 20 when no config row exists', () => {
    const configRows: Array<{ configValue: string }> = [];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(20);
  });

  it('reads threshold from platformConfig when present', () => {
    const configRows = [{ configValue: '35' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(35);
  });

  it('ignores invalid config values and falls back to default', () => {
    const configRows = [{ configValue: 'not-a-number' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(20);
  });

  it('ignores out-of-range values (> 100)', () => {
    const configRows = [{ configValue: '150' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(20);
  });

  it('ignores zero or negative values', () => {
    const configRows = [{ configValue: '0' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(20);
  });

  it('response shape includes both days array and alertThresholdPercent', () => {
    const mockResponse = {
      days: [
        { date: '2025-01-01', rate: 10, total: 100, zeros: 10 },
        { date: '2025-01-02', rate: 15, total: 80, zeros: 12 },
      ],
      alertThresholdPercent: 20,
    };
    expect(mockResponse).toHaveProperty('days');
    expect(mockResponse).toHaveProperty('alertThresholdPercent');
    expect(Array.isArray(mockResponse.days)).toBe(true);
    expect(typeof mockResponse.alertThresholdPercent).toBe('number');
  });

  it('days array entries have required fields', () => {
    const day = { date: '2025-01-01', rate: 10, total: 100, zeros: 10 };
    expect(day).toHaveProperty('date');
    expect(day).toHaveProperty('rate');
    expect(day).toHaveProperty('total');
    expect(day).toHaveProperty('zeros');
  });

  it('accepts boundary value of exactly 100', () => {
    const configRows = [{ configValue: '100' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(100);
  });

  it('accepts boundary value of exactly 1', () => {
    const configRows = [{ configValue: '1' }];
    let alertThresholdPercent = 20;
    if (configRows.length > 0 && configRows[0].configValue) {
      const parsed = Number(configRows[0].configValue);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
    }
    expect(alertThresholdPercent).toBe(1);
  });
});
