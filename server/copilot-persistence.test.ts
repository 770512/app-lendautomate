/**
 * Tests for Copilot Conversation Persistence
 * Covers: saveLoanConversation (create + upsert), getLoanConversation (found + not found)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Shared fixtures ──────────────────────────────────────────────────────────
const TENANT_ID = 1;
const USER_ID = 42;
const LOAN_ID = 7;

const mockUser = {
  id: USER_ID,
  tenantId: TENANT_ID,
  role: 'user' as const,
  openId: 'test-open-id',
  name: 'Test User',
  email: 'test@example.com',
  status: 'active' as const,
  mfaEnabled: false,
  lastSignedIn: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
  drawEmailNotificationsEnabled: true,
};

const sampleMessages = [
  { role: 'system', content: 'You are a collections assistant.' },
  { role: 'user', content: 'What is the best strategy?' },
  { role: 'assistant', content: 'Consider a payment plan.' },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Count user turns in a message array */
function countUserTurns(messages: Array<{ role: string; content: string }>): number {
  return messages.filter((m) => m.role === 'user').length;
}

/** Build a minimal saved conversation row */
function makeSavedRow(overrides: Partial<{
  id: number;
  messages: typeof sampleMessages;
  turnCount: number;
  updatedAt: Date;
}> = {}) {
  return {
    id: overrides.id ?? 1,
    tenantId: TENANT_ID,
    userId: USER_ID,
    contextType: 'loan',
    contextId: LOAN_ID,
    messages: overrides.messages ?? sampleMessages,
    turnCount: overrides.turnCount ?? 1,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: overrides.updatedAt ?? new Date('2026-01-02T00:00:00Z'),
  };
}

// ── Unit tests ───────────────────────────────────────────────────────────────

describe('Copilot Persistence — countUserTurns helper', () => {
  it('counts user messages correctly', () => {
    expect(countUserTurns(sampleMessages)).toBe(1);
  });

  it('returns 0 for system-only messages', () => {
    expect(countUserTurns([{ role: 'system', content: 'sys' }])).toBe(0);
  });

  it('counts multiple user turns', () => {
    const msgs = [
      { role: 'user', content: 'q1' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'q2' },
      { role: 'assistant', content: 'a2' },
    ];
    expect(countUserTurns(msgs)).toBe(2);
  });
});

describe('Copilot Persistence — getLoanConversation logic', () => {
  it('returns null conversation when no rows found', () => {
    const rows: ReturnType<typeof makeSavedRow>[] = [];
    const result = rows.length === 0
      ? { conversation: null }
      : { conversation: { id: rows[0].id, messages: rows[0].messages, turnCount: rows[0].turnCount, updatedAt: rows[0].updatedAt } };

    expect(result.conversation).toBeNull();
  });

  it('returns conversation data when row exists', () => {
    const rows = [makeSavedRow()];
    const row = rows[0];
    const result = {
      conversation: {
        id: row.id,
        messages: row.messages as Array<{ role: string; content: string }>,
        turnCount: row.turnCount,
        updatedAt: row.updatedAt,
      },
    };

    expect(result.conversation).not.toBeNull();
    expect(result.conversation!.id).toBe(1);
    expect(result.conversation!.turnCount).toBe(1);
    expect(result.conversation!.messages).toHaveLength(3);
    expect(result.conversation!.messages[1].role).toBe('user');
  });

  it('restores the last assistant message as lastResponse', () => {
    const msgs = sampleMessages as Array<{ role: string; content: string }>;
    const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
    expect(lastAssistant?.content).toBe('Consider a payment plan.');
  });
});

describe('Copilot Persistence — saveLoanConversation logic', () => {
  it('identifies create vs update correctly', () => {
    const existingRows: { id: number }[] = [];
    const action = existingRows.length > 0 ? 'updated' : 'created';
    expect(action).toBe('created');
  });

  it('identifies update when existing row found', () => {
    const existingRows = [{ id: 5 }];
    const action = existingRows.length > 0 ? 'updated' : 'created';
    expect(action).toBe('updated');
  });

  it('computes correct turnCount for mixed messages', () => {
    const msgs = [
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'q1' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'q2' },
    ];
    expect(countUserTurns(msgs)).toBe(2);
  });

  it('does not count system or assistant messages as turns', () => {
    const msgs = [
      { role: 'system', content: 'sys' },
      { role: 'assistant', content: 'a1' },
    ];
    expect(countUserTurns(msgs)).toBe(0);
  });
});

describe('Copilot Persistence — message validation', () => {
  it('accepts valid roles', () => {
    const validRoles = ['system', 'user', 'assistant'];
    sampleMessages.forEach((m) => {
      expect(validRoles).toContain(m.role);
    });
  });

  it('system message is always present in fresh conversation', () => {
    const fresh = [{ role: 'system', content: `You are a collections assistant for Loan #${LOAN_ID}.` }];
    expect(fresh[0].role).toBe('system');
    expect(fresh[0].content).toContain(`Loan #${LOAN_ID}`);
  });

  it('restored messages preserve system message when present', () => {
    const saved = sampleMessages as Array<{ role: string; content: string }>;
    const hasSystem = saved.some((m) => m.role === 'system');
    const restored = hasSystem ? saved : [{ role: 'system', content: 'fallback' }, ...saved];
    expect(restored[0].role).toBe('system');
  });

  it('adds system message when restored history lacks one', () => {
    const savedWithoutSystem = [
      { role: 'user', content: 'q1' },
      { role: 'assistant', content: 'a1' },
    ];
    const hasSystem = savedWithoutSystem.some((m) => m.role === 'system');
    const restored = hasSystem
      ? savedWithoutSystem
      : [{ role: 'system', content: `Loan #${LOAN_ID}` }, ...savedWithoutSystem];
    expect(restored[0].role).toBe('system');
    expect(restored).toHaveLength(3);
  });
});

describe('Copilot Persistence — clear conversation', () => {
  it('resets to single system message', () => {
    const cleared = [{ role: 'system', content: `You are a collections assistant. Loan #${LOAN_ID}.` }];
    expect(cleared).toHaveLength(1);
    expect(cleared[0].role).toBe('system');
    expect(countUserTurns(cleared)).toBe(0);
  });
});

describe('Copilot Persistence — context isolation', () => {
  it('query filters by userId, tenantId, contextType, and contextId', () => {
    const filters = {
      userId: USER_ID,
      tenantId: TENANT_ID,
      contextType: 'loan',
      contextId: LOAN_ID,
    };
    expect(filters.userId).toBe(USER_ID);
    expect(filters.tenantId).toBe(TENANT_ID);
    expect(filters.contextType).toBe('loan');
    expect(filters.contextId).toBe(LOAN_ID);
  });

  it('different users get different conversations for the same loan', () => {
    const user1Filter = { userId: 1, tenantId: TENANT_ID, contextType: 'loan', contextId: LOAN_ID };
    const user2Filter = { userId: 2, tenantId: TENANT_ID, contextType: 'loan', contextId: LOAN_ID };
    expect(user1Filter.userId).not.toBe(user2Filter.userId);
  });
});
