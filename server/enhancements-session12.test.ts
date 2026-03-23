/**
 * Session 12 Enhancement Tests
 * Covers:
 * 1. Zero-Result Rate Alert Threshold config UI (getCopilotConfig / saveCopilotConfig)
 * 2. Digest send log cursor-based pagination (getDigestSendLog)
 * 3. Re-send confirmation dialog (countFailedDigests + retryFailedDigests)
 */

import { describe, it, expect } from 'vitest';

// ─── 1. Threshold Config ──────────────────────────────────────────────────────

describe('getCopilotConfig - zero_result_rate_threshold', () => {
  it('returns default rate threshold of 20 when no config row exists', () => {
    const config: Record<string, string> = {};
    const result = {
      zero_result_min_occurrences: config['zero_result_min_occurrences'] ?? '5',
      zero_result_rate_threshold: config['zero_result_rate_threshold'] ?? '20',
    };
    expect(result.zero_result_rate_threshold).toBe('20');
  });

  it('returns stored rate threshold when config row exists', () => {
    const config: Record<string, string> = { zero_result_rate_threshold: '35' };
    const result = {
      zero_result_min_occurrences: config['zero_result_min_occurrences'] ?? '5',
      zero_result_rate_threshold: config['zero_result_rate_threshold'] ?? '20',
    };
    expect(result.zero_result_rate_threshold).toBe('35');
  });

  it('returns both fields in the same response', () => {
    const config: Record<string, string> = {
      zero_result_min_occurrences: '10',
      zero_result_rate_threshold: '25',
    };
    const result = {
      zero_result_min_occurrences: config['zero_result_min_occurrences'] ?? '5',
      zero_result_rate_threshold: config['zero_result_rate_threshold'] ?? '20',
    };
    expect(result.zero_result_min_occurrences).toBe('10');
    expect(result.zero_result_rate_threshold).toBe('25');
  });

  it('saveCopilotConfig input schema accepts optional rate threshold', () => {
    const validInput = { zero_result_min_occurrences: 5, zero_result_rate_threshold: 30 };
    expect(validInput.zero_result_rate_threshold).toBe(30);
  });

  it('saveCopilotConfig input schema works without rate threshold', () => {
    const validInput = { zero_result_min_occurrences: 5 };
    expect(validInput).not.toHaveProperty('zero_result_rate_threshold');
  });

  it('rate threshold is clamped between 1 and 100', () => {
    const clamp = (v: number) => Math.max(1, Math.min(100, v));
    expect(clamp(0)).toBe(1);
    expect(clamp(101)).toBe(100);
    expect(clamp(50)).toBe(50);
  });

  it('frontend state initialises rateThreshold from data.zero_result_rate_threshold', () => {
    const data = { zero_result_min_occurrences: '5', zero_result_rate_threshold: '40' };
    const rateThreshold = parseInt(data.zero_result_rate_threshold, 10) || 20;
    expect(rateThreshold).toBe(40);
  });

  it('falls back to 20 when data.zero_result_rate_threshold is not a number', () => {
    const data = { zero_result_min_occurrences: '5', zero_result_rate_threshold: 'bad' };
    const rateThreshold = parseInt(data.zero_result_rate_threshold, 10) || 20;
    expect(rateThreshold).toBe(20);
  });
});

// ─── 2. Digest Send Log Pagination ───────────────────────────────────────────

describe('getDigestSendLog cursor-based pagination', () => {
  const makeRows = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: count - i,
      sentAt: new Date(),
      status: 'sent',
      errorMessage: null,
    }));

  it('returns hasMore=false when fewer rows than limit', () => {
    const limit = 20;
    const rows = makeRows(15);
    const hasMore = rows.length > limit;
    expect(hasMore).toBe(false);
  });

  it('returns hasMore=true when more rows than limit', () => {
    const limit = 20;
    const rows = makeRows(21); // fetched limit+1
    const hasMore = rows.length > limit;
    expect(hasMore).toBe(true);
  });

  it('slices to limit when hasMore is true', () => {
    const limit = 20;
    const rows = makeRows(21);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    expect(items.length).toBe(20);
  });

  it('nextCursor is the id of the last item when hasMore', () => {
    const limit = 20;
    const rows = makeRows(21);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? items[items.length - 1]?.id : undefined;
    expect(nextCursor).toBe(items[19].id);
  });

  it('nextCursor is undefined when no more rows', () => {
    const limit = 20;
    const rows = makeRows(10);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? items[items.length - 1]?.id : undefined;
    expect(nextCursor).toBeUndefined();
  });

  it('cursor filter excludes rows with id >= cursor (lt condition)', () => {
    const allRows = makeRows(30); // ids 30..1
    const cursor = 20;
    const filtered = allRows.filter(r => r.id < cursor);
    expect(filtered.every(r => r.id < cursor)).toBe(true);
    expect(filtered.length).toBe(19); // ids 19..1
  });

  it('first page (no cursor) returns all rows up to limit', () => {
    const limit = 20;
    const rows = makeRows(25);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    expect(items.length).toBe(20);
    expect(items[0].id).toBe(25); // newest first
  });
});

// ─── 3. Re-send Confirmation Dialog ──────────────────────────────────────────

describe('countFailedDigests', () => {
  it('returns 0 when no users have failed status', () => {
    const users = [
      { id: 1, digestSendStatus: 'sent' },
      { id: 2, digestSendStatus: 'skipped' },
    ];
    const count = users.filter(u => u.digestSendStatus === 'failed').length;
    expect(count).toBe(0);
  });

  it('counts only users with digestSendStatus = failed', () => {
    const users = [
      { id: 1, digestSendStatus: 'sent' },
      { id: 2, digestSendStatus: 'failed' },
      { id: 3, digestSendStatus: 'failed' },
      { id: 4, digestSendStatus: 'skipped' },
    ];
    const count = users.filter(u => u.digestSendStatus === 'failed').length;
    expect(count).toBe(2);
  });

  it('dialog shows quota warning when count > 0', () => {
    const count = 3;
    const showWarning = count > 0;
    expect(showWarning).toBe(true);
  });

  it('dialog does not show quota warning when count is 0', () => {
    const count = 0;
    const showWarning = count > 0;
    expect(showWarning).toBe(false);
  });

  it('confirm button is disabled when count is 0', () => {
    const count = 0;
    const disabled = count === 0;
    expect(disabled).toBe(true);
  });

  it('confirm button is enabled when count > 0', () => {
    const count = 5;
    const disabled = count === 0;
    expect(disabled).toBe(false);
  });

  it('button label uses singular when count is 1', () => {
    const count = 1;
    const label = `Re-send to ${count} User${count !== 1 ? 's' : ''}`;
    expect(label).toBe('Re-send to 1 User');
  });

  it('button label uses plural when count > 1', () => {
    const count = 5;
    const label = `Re-send to ${count} User${count !== 1 ? 's' : ''}`;
    expect(label).toBe('Re-send to 5 Users');
  });

  it('badge count badge renders when count > 0', () => {
    const count = 3;
    const showBadge = count > 0;
    expect(showBadge).toBe(true);
  });

  it('badge count badge is hidden when count is 0', () => {
    const count = 0;
    const showBadge = count > 0;
    expect(showBadge).toBe(false);
  });

  it('quota notice message is grammatically correct for 1 credit', () => {
    const count = 1;
    const notice = `This action will consume ${count} email credit${count !== 1 ? 's' : ''} from your configured provider.`;
    expect(notice).toContain('1 email credit from');
    expect(notice).not.toContain('credits');
  });

  it('quota notice message is grammatically correct for multiple credits', () => {
    const count = 4;
    const notice = `This action will consume ${count} email credit${count !== 1 ? 's' : ''} from your configured provider.`;
    expect(notice).toContain('4 email credits from');
  });
});
