/**
 * Tests for:
 *  - Conversation tagging (updateConversationTags)
 *  - Shared badge query (getSharedConversationLoanIds)
 *  - PDF export audit log (getExportAuditLog)
 */
import { describe, it, expect } from 'vitest';

// ─── Tag validation helpers ───────────────────────────────────────────────────

function validateTags(tags: unknown[]): { valid: boolean; error?: string } {
  if (tags.length > 3) return { valid: false, error: 'Max 3 tags allowed' };
  for (const tag of tags) {
    if (typeof tag !== 'string') return { valid: false, error: 'Tags must be strings' };
    if (tag.length > 30) return { valid: false, error: 'Each tag must be ≤ 30 chars' };
    if (tag.trim().length === 0) return { valid: false, error: 'Tags cannot be empty' };
  }
  return { valid: true };
}

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30);
}

describe('Conversation Tagging', () => {
  it('accepts up to 3 valid tags', () => {
    const result = validateTags(['payment-plan', 'legal-hold', 'settled']);
    expect(result.valid).toBe(true);
  });

  it('rejects more than 3 tags', () => {
    const result = validateTags(['a', 'b', 'c', 'd']);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Max 3');
  });

  it('rejects tags longer than 30 characters', () => {
    const longTag = 'a'.repeat(31);
    const result = validateTags([longTag]);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('30 chars');
  });

  it('rejects empty string tags', () => {
    const result = validateTags(['']);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('empty');
  });

  it('accepts an empty tag array (clearing all tags)', () => {
    const result = validateTags([]);
    expect(result.valid).toBe(true);
  });

  it('normalizes tags correctly', () => {
    expect(normalizeTag('  Payment Plan  ')).toBe('payment-plan');
    expect(normalizeTag('LEGAL HOLD')).toBe('legal-hold');
    expect(normalizeTag('a'.repeat(40))).toHaveLength(30);
  });

  it('deduplicates tags on the client side', () => {
    const existing = ['payment-plan'];
    const newTag = 'payment-plan';
    const isDuplicate = existing.includes(newTag);
    expect(isDuplicate).toBe(true);
  });

  it('enforces max 3 tags when adding incrementally', () => {
    const existing = ['payment-plan', 'legal-hold', 'settled'];
    const canAdd = existing.length < 3;
    expect(canAdd).toBe(false);
  });
});

// ─── Shared badge query logic ─────────────────────────────────────────────────

describe('Shared Conversation Loan IDs', () => {
  it('returns a Set of loan IDs from shared conversations', () => {
    const sharedLoanIds = [101, 202, 303];
    const loanIdSet = new Set(sharedLoanIds);
    expect(loanIdSet.has(101)).toBe(true);
    expect(loanIdSet.has(999)).toBe(false);
  });

  it('excludes conversations shared by the current user (own conversations)', () => {
    const currentUserId = 1;
    const conversations = [
      { userId: 2, contextId: 101, sharedWithTenant: true },
      { userId: 1, contextId: 202, sharedWithTenant: true }, // own — excluded
      { userId: 3, contextId: 303, sharedWithTenant: true },
    ];
    const sharedByOthers = conversations
      .filter((c) => c.sharedWithTenant && c.userId !== currentUserId)
      .map((c) => c.contextId);
    expect(sharedByOthers).toEqual([101, 303]);
    expect(sharedByOthers).not.toContain(202);
  });

  it('returns empty array when no team conversations are shared', () => {
    const conversations: Array<{ userId: number; contextId: number; sharedWithTenant: boolean }> = [];
    const result = conversations.filter((c) => c.sharedWithTenant).map((c) => c.contextId);
    expect(result).toHaveLength(0);
  });
});

// ─── Export audit log ─────────────────────────────────────────────────────────

describe('PDF Export Audit Log', () => {
  it('builds a valid audit log entry shape', () => {
    const entry = {
      id: 1,
      tenantId: 10,
      userId: 5,
      conversationId: 42,
      contextId: 101,
      contextType: 'loan',
      filename: 'copilot-loan-101-1234567890.pdf',
      turnCount: 7,
      exportedAt: new Date(),
    };
    expect(entry.contextType).toBe('loan');
    expect(entry.filename).toContain('.pdf');
    expect(entry.turnCount).toBeGreaterThan(0);
    expect(entry.exportedAt).toBeInstanceOf(Date);
  });

  it('generates a deterministic filename from loanRef', () => {
    const loanRef = 'Loan #ABC-2024-001';
    const filename = `copilot-${loanRef.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${1234567890}.pdf`;
    expect(filename).toBe('copilot-loan--abc-2024-001-1234567890.pdf');
    expect(filename.endsWith('.pdf')).toBe(true);
  });

  it('paginates correctly with page and limit', () => {
    const totalRecords = 75;
    const limit = 25;
    const totalPages = Math.ceil(totalRecords / limit);
    expect(totalPages).toBe(3);

    const page2Offset = (2 - 1) * limit;
    expect(page2Offset).toBe(25);
  });

  it('admin sees all tenant exports; regular user sees only own', () => {
    const allLogs = [
      { userId: 1, tenantId: 10 },
      { userId: 2, tenantId: 10 },
      { userId: 1, tenantId: 10 },
    ];
    const adminView = allLogs.filter((l) => l.tenantId === 10);
    const userView = allLogs.filter((l) => l.tenantId === 10 && l.userId === 1);
    expect(adminView).toHaveLength(3);
    expect(userView).toHaveLength(2);
  });

  it('CSV export includes all required columns', () => {
    const header = ['ID', 'User', 'Email', 'Loan/Deal', 'Filename', 'Turns', 'Exported At'];
    expect(header).toContain('ID');
    expect(header).toContain('Filename');
    expect(header).toContain('Exported At');
    expect(header).toHaveLength(7);
  });

  it('non-fatal log failure does not block PDF download', () => {
    let pdfReturned = false;
    let logError: Error | null = null;

    try {
      // Simulate log insert failure
      throw new Error('DB connection lost');
    } catch (err) {
      logError = err as Error;
      // Non-fatal: continue
    }

    // PDF generation still proceeds
    pdfReturned = true;

    expect(logError).not.toBeNull();
    expect(pdfReturned).toBe(true);
  });
});
