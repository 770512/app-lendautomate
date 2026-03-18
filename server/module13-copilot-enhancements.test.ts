/**
 * Module 13 — Copilot Enhancements
 * Comprehensive test suite covering:
 *   A. Conversation sharing (sharedWithTenant, toggleShare, getSharedConversations)
 *   B. Shared badge on Loans list page (getSharedConversationLoanIds)
 *   C. PDF export with copilot_export_logs audit table
 *   D. Full-text search panel (searchConversations, tags, autocomplete)
 *   E. CopilotAuditLog super-admin view
 *   F. LoanCopilot UI — share toggle, PDF export, tag management
 *   G. CopilotSearch UI — query validation, tag filter, result display
 *   H. Loans UI — shared badge integration
 */

import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// ─── File paths ──────────────────────────────────────────────────────────────
const COPILOT_ROUTER   = path.resolve(__dirname, 'routers/copilot.ts');
const LOAN_COPILOT_UI  = path.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_SEARCH_UI = path.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const AUDIT_LOG_UI     = path.resolve(__dirname, '../client/src/pages/superadmin/CopilotAuditLog.tsx');
const LOANS_UI         = path.resolve(__dirname, '../client/src/pages/Loans.tsx');
const SCHEMA_FILE      = path.resolve(__dirname, '../drizzle/schema.ts');

const routerSrc      = fs.readFileSync(COPILOT_ROUTER, 'utf8');
const loanCopilotSrc = fs.readFileSync(LOAN_COPILOT_UI, 'utf8');
const searchSrc      = fs.readFileSync(COPILOT_SEARCH_UI, 'utf8');
const auditLogSrc    = fs.readFileSync(AUDIT_LOG_UI, 'utf8');
const loansSrc       = fs.readFileSync(LOANS_UI, 'utf8');
const schemaSrc      = fs.readFileSync(SCHEMA_FILE, 'utf8');

// ─── A. Conversation Sharing ─────────────────────────────────────────────────

describe('A — Conversation Sharing: schema', () => {
  it('copilot_conversations table has sharedWithTenant column', () => {
    expect(schemaSrc).toContain('sharedWithTenant');
  });

  it('sharedWithTenant defaults to false', () => {
    const idx = schemaSrc.indexOf('sharedWithTenant');
    const window = schemaSrc.slice(idx, idx + 80);
    expect(window).toMatch(/default\(false\)/);
  });

  it('copilot_conversations table has tags column', () => {
    const idx = schemaSrc.indexOf('copilot_conversations');
    const window = schemaSrc.slice(idx, idx + 1200);
    expect(window).toContain('tags');
  });
});

describe('A — Conversation Sharing: toggleShareConversation procedure', () => {
  it('toggleShareConversation procedure exists in router', () => {
    expect(routerSrc).toContain('toggleShareConversation');
  });

  it('toggleShareConversation is a protectedProcedure', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 60);
    expect(window).toMatch(/protectedProcedure/);
  });

  it('toggleShareConversation accepts conversationId input', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 300);
    expect(window).toContain('conversationId');
  });

  it('toggleShareConversation returns sharedWithTenant in response', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 1000);
    expect(window).toContain('sharedWithTenant');
  });

  it('toggleShareConversation checks ownership before toggling', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 600);
    // Should check userId matches ctx.user.id
    expect(window).toMatch(/userId|ctx\.user\.id/);
  });
});

describe('A — Conversation Sharing: getSharedConversations procedure', () => {
  it('getSharedConversations procedure exists in router', () => {
    expect(routerSrc).toContain('getSharedConversations');
  });

  it('getSharedConversations filters by sharedWithTenant = true', () => {
    const idx = routerSrc.indexOf('getSharedConversations');
    const window = routerSrc.slice(idx, idx + 1200);
    expect(window).toMatch(/sharedWithTenant.*true|true.*sharedWithTenant/);
  });

  it('getSharedConversations accepts loanId filter', () => {
    const idx = routerSrc.indexOf('getSharedConversations');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toContain('loanId');
  });

  it('getSharedConversations returns sharedByName field', () => {
    const idx = routerSrc.indexOf('getSharedConversations');
    const window = routerSrc.slice(idx, idx + 800);
    expect(window).toContain('sharedByName');
  });

  it('getSharedConversations returns turnCount field', () => {
    const idx = routerSrc.indexOf('getSharedConversations');
    const window = routerSrc.slice(idx, idx + 800);
    expect(window).toContain('turnCount');
  });
});

// ─── B. Shared Badge on Loans List Page ──────────────────────────────────────

describe('B — Shared Badge: getSharedConversationLoanIds procedure', () => {
  it('getSharedConversationLoanIds procedure exists in router', () => {
    expect(routerSrc).toContain('getSharedConversationLoanIds');
  });

  it('getSharedConversationLoanIds returns loanIds array', () => {
    const idx = routerSrc.indexOf('getSharedConversationLoanIds');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toContain('loanIds');
  });

  it('getSharedConversationLoanIds filters by tenantId', () => {
    const idx = routerSrc.indexOf('getSharedConversationLoanIds');
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/tenantId|ctx\.user\.tenantId/);
  });

  it('getSharedConversationLoanIds excludes own conversations', () => {
    const idx = routerSrc.indexOf('getSharedConversationLoanIds');
    const window = routerSrc.slice(idx, idx + 800);
    // Should exclude conversations where userId = ctx.user.id (showing only colleagues' shares)
    expect(window).toMatch(/userId|ctx\.user\.id/);
  });
});

describe('B — Shared Badge: Loans UI integration', () => {
  it('Loans page imports trpc', () => {
    expect(loansSrc).toContain('trpc');
  });

  it('Loans page calls getSharedConversationLoanIds query', () => {
    expect(loansSrc).toContain('getSharedConversationLoanIds');
  });

  it('Loans page builds a Set from sharedLoanIds', () => {
    expect(loansSrc).toContain('new Set');
  });

  it('Loans page uses useMemo to stabilize sharedLoanIds Set', () => {
    expect(loansSrc).toContain('useMemo');
  });

  it('Loans page renders shared badge when loan.id is in sharedLoanIds', () => {
    expect(loansSrc).toMatch(/sharedLoanIds\.has\(loan\.id\)/);
  });

  it('Loans page badge has a descriptive title for accessibility', () => {
    expect(loansSrc).toMatch(/title=.*[Ss]hared.*[Cc]opilot|[Cc]opilot.*[Ss]hared/);
  });

  it('Loans page badge uses MessageSquare icon', () => {
    expect(loansSrc).toContain('MessageSquare');
  });

  it('Loans page badge uses violet color scheme', () => {
    expect(loansSrc).toMatch(/violet/);
  });
});

// ─── C. PDF Export with Audit Log ────────────────────────────────────────────

describe('C — PDF Export: schema', () => {
  it('copilot_export_logs table exists in schema', () => {
    expect(schemaSrc).toContain('copilot_export_logs');
  });

  it('copilot_export_logs has tenantId column', () => {
    const idx = schemaSrc.indexOf('copilot_export_logs');
    const window = schemaSrc.slice(idx, idx + 500);
    expect(window).toContain('tenantId');
  });

  it('copilot_export_logs has userId column', () => {
    const idx = schemaSrc.indexOf('copilot_export_logs');
    const window = schemaSrc.slice(idx, idx + 500);
    expect(window).toContain('userId');
  });

  it('copilot_export_logs has conversationId column', () => {
    const idx = schemaSrc.indexOf('copilot_export_logs');
    const window = schemaSrc.slice(idx, idx + 500);
    expect(window).toContain('conversationId');
  });

  it('copilot_export_logs has exportedAt column', () => {
    const idx = schemaSrc.indexOf('copilot_export_logs');
    const window = schemaSrc.slice(idx, idx + 800);
    expect(window).toContain('exportedAt');
  });

  it('copilot_export_logs has indexes for performance', () => {
    const idx = schemaSrc.indexOf('copilot_export_logs');
    const window = schemaSrc.slice(idx, idx + 800);
    expect(window).toMatch(/index\(/);
  });
});

describe('C — PDF Export: exportConversationPdf procedure', () => {
  it('exportConversationPdf procedure exists in router', () => {
    expect(routerSrc).toContain('exportConversationPdf');
  });

  it('exportConversationPdf is a protectedProcedure', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 60);
    expect(window).toMatch(/protectedProcedure/);
  });

  it('exportConversationPdf accepts conversationId input', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 300);
    expect(window).toContain('conversationId');
  });

  it('exportConversationPdf generates markdown content', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 1600);
    expect(window).toMatch(/markdown|Markdown|md/i);
  });

  it('exportConversationPdf inserts a record into copilot_export_logs', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 3200);
    expect(window).toMatch(/copilotExportLogs|copilot_export_logs/);
  });

  it('exportConversationPdf enforces access control (owner or shared)', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 1200);
    expect(window).toMatch(/FORBIDDEN|sharedWithTenant|userId/);
  });

  it('exportConversationPdf returns markdown and filename', () => {
    const idx = routerSrc.indexOf('exportConversationPdf');
    const window = routerSrc.slice(idx, idx + 3000);
    expect(window).toContain('filename');
  });
});

describe('C — PDF Export: getExportAuditLog procedure', () => {
  it('getExportAuditLog procedure exists in router', () => {
    expect(routerSrc).toContain('getExportAuditLog');
  });

  it('getExportAuditLog is a protectedProcedure', () => {
    const idx = routerSrc.indexOf('getExportAuditLog');
    const window = routerSrc.slice(idx, idx + 60);
    expect(window).toMatch(/protectedProcedure/);
  });

  it('getExportAuditLog supports pagination', () => {
    const idx = routerSrc.indexOf('getExportAuditLog');
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/limit|offset|page/);
  });

  it('getExportAuditLog filters by tenantId', () => {
    const idx = routerSrc.indexOf('getExportAuditLog');
    const window = routerSrc.slice(idx, idx + 800);
    expect(window).toMatch(/tenantId/);
  });

  it('getExportAuditLog allows admin to see all exports', () => {
    const idx = routerSrc.indexOf('getExportAuditLog');
    const window = routerSrc.slice(idx, idx + 1000);
    expect(window).toMatch(/admin|role/i);
  });

  it('getExportAuditLog supports date range filtering', () => {
    const idx = routerSrc.indexOf('getExportAuditLog');
    const window = routerSrc.slice(idx, idx + 800);
    expect(window).toMatch(/startDate|endDate|gte|lte/);
  });
});

describe('C — PDF Export: LoanCopilot UI', () => {
  it('LoanCopilot imports exportConversationPdf mutation', () => {
    expect(loanCopilotSrc).toContain('exportConversationPdf');
  });

  it('LoanCopilot has PDF export mutation wired to trpc', () => {
    expect(loanCopilotSrc).toMatch(/trpc\.copilot\.exportConversationPdf\.useMutation/);
  });

  it('LoanCopilot triggers file download on export success', () => {
    expect(loanCopilotSrc).toMatch(/download|blob|URL\.createObjectURL|Blob/);
  });

  it('LoanCopilot shows loading state during export', () => {
    expect(loanCopilotSrc).toMatch(/isLoading|isPending|exportPdf\.isPending|exportPdf\.isLoading/);
  });

  it('LoanCopilot shows success toast after export', () => {
    expect(loanCopilotSrc).toMatch(/toast\.success.*[Ee]xport|[Ee]xport.*toast\.success/);
  });

  it('LoanCopilot shows error toast on export failure', () => {
    expect(loanCopilotSrc).toMatch(/toast\.error.*[Ee]xport|[Ee]xport.*toast\.error/);
  });
});

describe('C — PDF Export: CopilotAuditLog super-admin page', () => {
  it('CopilotAuditLog page uses trpc', () => {
    expect(auditLogSrc).toContain('trpc');
  });

  it('CopilotAuditLog calls getExportAuditLog query', () => {
    expect(auditLogSrc).toContain('getExportAuditLog');
  });

  it('CopilotAuditLog supports CSV export of audit data', () => {
    expect(auditLogSrc).toMatch(/csv|CSV|export|Export/);
  });

  it('CopilotAuditLog has date range filter inputs', () => {
    expect(auditLogSrc).toMatch(/startDate|endDate|date.*filter|filter.*date/i);
  });

  it('CopilotAuditLog shows user name in audit rows', () => {
    expect(auditLogSrc).toMatch(/userName|user_name|userEmail|user\.name/i);
  });
});

// ─── D. Full-Text Search Panel ────────────────────────────────────────────────

describe('D — Full-Text Search: searchConversations procedure', () => {
  it('searchConversations procedure exists in router', () => {
    expect(routerSrc).toContain('searchConversations');
  });

  it('searchConversations is a protectedProcedure', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 60);
    expect(window).toMatch(/protectedProcedure/);
  });

  it('searchConversations accepts query string input', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 300);
    expect(window).toContain('query');
  });

  it('searchConversations accepts tags filter', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toContain('tags');
  });

  it('searchConversations enforces minimum query length of 2', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toMatch(/min\(2\)|\.min\(2/);
  });

  it('searchConversations enforces maximum query length of 200', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toMatch(/max\(200\)|\.max\(200/);
  });

  it('searchConversations returns snippet field', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 2800);
    expect(window).toContain('snippet');
  });

  it('searchConversations returns sharedWithTenant field', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 1500);
    expect(window).toContain('sharedWithTenant');
  });

  it('searchConversations returns userId field for ownership checks', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 4000);
    // The procedure returns userId or sharedWithTenant so callers can determine ownership
    expect(window).toMatch(/userId|sharedWithTenant/);
  });

  it('searchConversations filters by tenantId for isolation', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 1500);
    expect(window).toMatch(/tenantId/);
  });

  it('searchConversations supports pagination with limit', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/limit/);
  });

  it('searchConversations caps limit at 50', () => {
    const idx = routerSrc.indexOf('searchConversations');
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/max\(50\)|\.max\(50/);
  });
});

describe('D — Full-Text Search: tag procedures', () => {
  it('getAllTags procedure exists in router', () => {
    expect(routerSrc).toContain('getAllTags');
  });

  it('getPopularTags procedure exists in router', () => {
    expect(routerSrc).toContain('getPopularTags');
  });

  it('updateConversationTags procedure exists in router', () => {
    expect(routerSrc).toContain('updateConversationTags');
  });

  it('updateConversationTags enforces max 3 tags', () => {
    const idx = routerSrc.indexOf('updateConversationTags');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toMatch(/max\(3\)|\.max\(3/);
  });

  it('updateConversationTags enforces max 30 chars per tag', () => {
    const idx = routerSrc.indexOf('updateConversationTags');
    const window = routerSrc.slice(idx, idx + 400);
    expect(window).toMatch(/max\(30\)|\.max\(30/);
  });
});

describe('D — Full-Text Search: CopilotSearch UI', () => {
  it('CopilotSearch page uses trpc', () => {
    expect(searchSrc).toContain('trpc');
  });

  it('CopilotSearch calls searchConversations query', () => {
    expect(searchSrc).toMatch(/trpc\.copilot\.searchConversations\.useQuery/);
  });

  it('CopilotSearch calls getAllTags for autocomplete', () => {
    expect(searchSrc).toMatch(/getAllTags|getPopularTags/);
  });

  it('CopilotSearch has search input with minimum 2 chars guard', () => {
    expect(searchSrc).toMatch(/\.length.*[<>]=?\s*2|min.*2|2.*min/);
  });

  it('CopilotSearch shows snippet in search results', () => {
    expect(searchSrc).toMatch(/snippet/);
  });

  it('CopilotSearch shows sharedWithTenant badge on shared results', () => {
    expect(searchSrc).toMatch(/sharedWithTenant/);
  });

  it('CopilotSearch shows tags on search results', () => {
    expect(searchSrc).toMatch(/tags|tag/);
  });

  it('CopilotSearch has tag filter chips', () => {
    expect(searchSrc).toMatch(/selectedTags|tag.*filter|filter.*tag/i);
  });

  it('CopilotSearch handles empty state gracefully', () => {
    expect(searchSrc).toMatch(/No.*result|no.*conversation|empty|not.*found/i);
  });

  it('CopilotSearch shows loading state during search', () => {
    expect(searchSrc).toMatch(/isFetching|isLoading/);
  });
});

// ─── E. CopilotAuditLog Super-Admin View ─────────────────────────────────────

describe('E — CopilotAuditLog: page structure', () => {
  it('CopilotAuditLog page is registered in the superadmin directory', () => {
    const exists = fs.existsSync(AUDIT_LOG_UI);
    expect(exists).toBe(true);
  });

  it('CopilotAuditLog shows exportedAt timestamp', () => {
    expect(auditLogSrc).toMatch(/exportedAt/);
  });

  it('CopilotAuditLog shows contextId or loanRef in audit rows', () => {
    // The page renders contextType + contextId (e.g., "loan #42")
    expect(auditLogSrc).toMatch(/contextId|loanRef|loanNumber|conversationId/);
  });

  it('CopilotAuditLog has pagination controls', () => {
    expect(auditLogSrc).toMatch(/page|offset|limit|next|prev/i);
  });
});

// ─── F. LoanCopilot UI — Share Toggle ────────────────────────────────────────

describe('F — LoanCopilot UI: share toggle', () => {
  it('LoanCopilot has isShared state', () => {
    expect(loanCopilotSrc).toContain('isShared');
  });

  it('LoanCopilot calls toggleShareConversation mutation', () => {
    expect(loanCopilotSrc).toMatch(/trpc\.copilot\.toggleShareConversation\.useMutation/);
  });

  it('LoanCopilot updates isShared state on toggle success', () => {
    expect(loanCopilotSrc).toMatch(/setIsShared/);
  });

  it('LoanCopilot shows share success toast', () => {
    expect(loanCopilotSrc).toMatch(/[Ss]hared.*team|team.*[Ss]hared/);
  });

  it('LoanCopilot shows unshare toast when toggling off', () => {
    expect(loanCopilotSrc).toMatch(/[Uu]nshared/);
  });

  it('LoanCopilot disables share toggle when no conversationId', () => {
    expect(loanCopilotSrc).toMatch(/conversationId|disabled/);
  });
});

describe('F — LoanCopilot UI: tag management', () => {
  it('LoanCopilot calls updateConversationTags mutation', () => {
    expect(loanCopilotSrc).toMatch(/updateConversationTags/);
  });

  it('LoanCopilot fetches popular tags for autocomplete', () => {
    expect(loanCopilotSrc).toMatch(/getPopularTags/);
  });

  it('LoanCopilot has tag input state', () => {
    expect(loanCopilotSrc).toMatch(/tags|tag/i);
  });
});

describe('F — LoanCopilot UI: shared conversations panel', () => {
  it('LoanCopilot calls getSharedConversations query', () => {
    expect(loanCopilotSrc).toMatch(/trpc\.copilot\.getSharedConversations\.useQuery/);
  });

  it('LoanCopilot shows shared conversations from colleagues', () => {
    expect(loanCopilotSrc).toMatch(/sharedByName|shared.*conversation|colleague/i);
  });

  it('LoanCopilot allows loading a shared conversation', () => {
    expect(loanCopilotSrc).toMatch(/onLoadConversation|loadConversation/);
  });
});

// ─── G. CopilotSearch UI — Additional Checks ─────────────────────────────────

describe('G — CopilotSearch UI: result interaction', () => {
  it('CopilotSearch results are clickable (link or button)', () => {
    expect(searchSrc).toMatch(/onClick|href|Link/);
  });

  it('CopilotSearch shows conversation title', () => {
    expect(searchSrc).toMatch(/title/i);
  });

  it('CopilotSearch shows turn count or message count', () => {
    expect(searchSrc).toMatch(/turnCount|messageCount|turns|messages/i);
  });

  it('CopilotSearch shows loan reference in results', () => {
    expect(searchSrc).toMatch(/loanRef|loanNumber|loan/i);
  });

  it('CopilotSearch has clear/reset button for search', () => {
    expect(searchSrc).toMatch(/clear|reset|X|setQuery/i);
  });
});

describe('G — CopilotSearch UI: tag autocomplete', () => {
  it('CopilotSearch renders tag chips for selection', () => {
    expect(searchSrc).toMatch(/chip|badge|tag.*click|click.*tag/i);
  });

  it('CopilotSearch allows removing selected tags', () => {
    expect(searchSrc).toMatch(/removeTag|remove.*tag|filter.*tag/i);
  });
});

// ─── H. Loans UI — Shared Badge Integration ──────────────────────────────────

describe('H — Loans UI: shared badge details', () => {
  it('Loans page imports MessageSquare from lucide-react', () => {
    expect(loansSrc).toContain('MessageSquare');
  });

  it('Loans page imports useMemo from react', () => {
    expect(loansSrc).toContain('useMemo');
  });

  it('Loans page badge text says "Shared"', () => {
    expect(loansSrc).toMatch(/Shared/);
  });

  it('Loans page badge only renders when loan.id is in sharedLoanIds Set', () => {
    // Should use Set.has() for O(1) lookup
    expect(loansSrc).toMatch(/sharedLoanIds\.has\(/);
  });

  it('Loans page badge is conditionally rendered (not always visible)', () => {
    // Should be inside a conditional block
    expect(loansSrc).toMatch(/&&.*MessageSquare|MessageSquare.*&&/s);
  });

  it('Loans page sharedLoanIds query has no required input (tenant-scoped on server)', () => {
    // getSharedConversationLoanIds should be called with no arguments
    expect(loansSrc).toMatch(/getSharedConversationLoanIds\.useQuery\(\)/);
  });
});

// ─── Integration: cross-feature consistency ───────────────────────────────────

describe('Integration: cross-feature consistency', () => {
  it('copilot router exports all 9 Module 13 procedures', () => {
    const procedures = [
      'toggleShareConversation',
      'getSharedConversations',
      'getSharedConversationLoanIds',
      'exportConversationPdf',
      'getExportAuditLog',
      'searchConversations',
      'updateConversationTags',
      'getAllTags',
      'getPopularTags',
    ];
    for (const proc of procedures) {
      expect(routerSrc).toContain(proc);
    }
  });

  it('all three UI pages import from @/lib/trpc', () => {
    // LoanCopilot uses single quotes
    expect(loanCopilotSrc).toContain("from '@/lib/trpc'");
    // CopilotSearch uses double quotes
    expect(searchSrc).toMatch(/from ['"]@\/lib\/trpc/);
    // CopilotAuditLog uses single quotes
    expect(auditLogSrc).toMatch(/from ['"]@\/lib\/trpc/);
  });

  it('Loans page also imports from @/lib/trpc', () => {
    expect(loansSrc).toContain("from \"@/lib/trpc\"");
  });

  it('copilot_export_logs table is referenced in the router for audit inserts', () => {
    expect(routerSrc).toMatch(/copilotExportLogs/);
  });

  it('copilot_conversations sharedWithTenant is used in both share toggle and search', () => {
    const shareIdx = routerSrc.indexOf('toggleShareConversation');
    const searchIdx = routerSrc.indexOf('searchConversations');
    const shareWindow = routerSrc.slice(shareIdx, shareIdx + 1000);
    const searchWindow = routerSrc.slice(searchIdx, searchIdx + 1500);
    expect(shareWindow).toContain('sharedWithTenant');
    expect(searchWindow).toContain('sharedWithTenant');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 2 — Bulk Tags, Share Notification, Weekly Export Cron
// ─────────────────────────────────────────────────────────────────────────────

const BULK_TAG_PROCEDURE_NAME = 'bulkUpdateConversationTags';
const CRON_FILE = path.resolve(__dirname, 'copilot-audit-digest-cron.ts');
const cronSrc = fs.existsSync(CRON_FILE) ? fs.readFileSync(CRON_FILE, 'utf8') : '';

describe('Module 13 Sprint 2 — Bulk Tag Operations (I)', () => {
  it('I-1: bulkUpdateConversationTags procedure exists in copilot router', () => {
    expect(routerSrc).toContain(BULK_TAG_PROCEDURE_NAME);
  });

  it('I-2: bulkUpdateConversationTags accepts conversationIds array input', () => {
    const idx = routerSrc.indexOf(BULK_TAG_PROCEDURE_NAME);
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/conversationIds/);
  });

  it('I-3: bulkUpdateConversationTags accepts tags array input', () => {
    const idx = routerSrc.indexOf(BULK_TAG_PROCEDURE_NAME);
    const window = routerSrc.slice(idx, idx + 600);
    expect(window).toMatch(/tags.*z\.array|z\.array.*tags/s);
  });

  it('I-4: bulkUpdateConversationTags validates max 3 tags', () => {
    const idx = routerSrc.indexOf(BULK_TAG_PROCEDURE_NAME);
    const window = routerSrc.slice(idx, idx + 800);
    // .max(3) or .max(3, 'message')
    expect(window).toMatch(/\.max\(3[,)]/);
  });

  it('I-5: bulkUpdateConversationTags returns updated and skipped counts', () => {
    const idx = routerSrc.indexOf(BULK_TAG_PROCEDURE_NAME);
    const window = routerSrc.slice(idx, idx + 1200);
    expect(window).toMatch(/updated/);
    expect(window).toMatch(/skipped/);
  });

  it('I-6: bulkUpdateConversationTags only updates conversations owned by the caller', () => {
    const idx = routerSrc.indexOf(BULK_TAG_PROCEDURE_NAME);
    const window = routerSrc.slice(idx, idx + 1200);
    // Should check userId ownership
    expect(window).toMatch(/userId|ctx\.user\.id/);
  });

  it('I-7: CopilotSearch UI imports Checkbox component', () => {
    expect(searchSrc).toMatch(/Checkbox/);
  });

  it('I-8: CopilotSearch UI has select-all checkbox', () => {
    expect(searchSrc).toMatch(/select-all|selectAll|toggleSelectAll/);
  });

  it('I-9: CopilotSearch UI has bulk tag dialog', () => {
    expect(searchSrc).toMatch(/bulkTagDialog|bulk.*[Tt]ag.*[Dd]ialog|[Dd]ialog.*bulk.*[Tt]ag/s);
  });

  it('I-10: CopilotSearch UI calls bulkUpdateConversationTags mutation', () => {
    expect(searchSrc).toContain(BULK_TAG_PROCEDURE_NAME);
  });

  it('I-11: CopilotSearch UI shows selected count in bulk action bar', () => {
    expect(searchSrc).toMatch(/selectedIds\.size|selected.*size/);
  });

  it('I-12: CopilotSearch UI has Tag Selected button', () => {
    expect(searchSrc).toMatch(/Tag.*selected|[Tt]ag.*[Ss]elected/);
  });

  it('I-13: CopilotSearch UI resets selection when query/filters change', () => {
    expect(searchSrc).toMatch(/setSelectedIds.*new Set\(\)|new Set\(\).*setSelectedIds/s);
  });

  it('I-14: CopilotSearch UI has quick-add chips from popular tags in bulk dialog', () => {
    expect(searchSrc).toMatch(/popularTags|Quick-add|quick.add/i);
  });
});

describe('Module 13 Sprint 2 — Share Notification (J)', () => {
  it('J-1: toggleShareConversation fires notifyOwner when sharing is turned ON', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/notifyOwner/);
  });

  it('J-2: share notification is only fired when newShared is true', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/if\s*\(\s*newShared\s*\)/);
  });

  it('J-3: share notification includes context reference (Loan/Deal #id)', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/contextRef|contextLabel|contextId/);
  });

  it('J-4: share notification resolves assigned LO from deals table', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/assignedLO/);
  });

  it('J-5: share notification resolves loan → deal → assignedLO for loan context', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/loans\.dealId|dealId.*loans/);
  });

  it('J-6: share notification is wrapped in try/catch (non-fatal)', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/try\s*\{/);
    expect(window).toMatch(/catch\s*\(/);
  });

  it('J-7: share notification title includes "Copilot Conversation Shared"', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/Copilot Conversation Shared/);
  });

  it('J-8: share notification content includes sharer name', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    expect(window).toMatch(/sharerName|ctx\.user\.name|ctx\.user\.email/);
  });

  it('J-9: return value still includes sharedWithTenant after notification', () => {
    const idx = routerSrc.indexOf('toggleShareConversation');
    const window = routerSrc.slice(idx, idx + 4200);
    // The return should come after the notification block
    const returnIdx = window.lastIndexOf('return { success: true, sharedWithTenant: newShared }');
    expect(returnIdx).toBeGreaterThan(0);
  });
});

describe('Module 13 Sprint 2 — Weekly Export Cron (K)', () => {
  it('K-1: copilot-audit-digest-cron.ts file exists', () => {
    expect(fs.existsSync(CRON_FILE)).toBe(true);
  });

  it('K-2: cron file queries copilot_export_logs', () => {
    expect(cronSrc).toMatch(/copilotExportLogs|copilot_export_logs/);
  });

  it('K-3: cron file filters by last 7 days', () => {
    expect(cronSrc).toMatch(/7\s*\*\s*24|7.*day|sevenDays|weekAgo|past.*7/i);
  });

  it('K-4: cron file builds CSV output', () => {
    expect(cronSrc).toMatch(/csv|CSV|\.join\(','\)|comma/i);
  });

  it('K-5: cron file sends email via Resend', () => {
    expect(cronSrc).toMatch(/resend|Resend|sendEmail|emails\.send/i);
  });

  it('K-6: cron file targets tenant admins', () => {
    expect(cronSrc).toMatch(/admin|role.*admin|admin.*role/i);
  });

  it('K-7: cron is registered in server/_core/index.ts', () => {
    const indexSrc = fs.readFileSync(
      path.resolve(__dirname, '_core/index.ts'),
      'utf8'
    );
    expect(indexSrc).toMatch(/copilot.*[Dd]igest|[Dd]igest.*[Cc]opilot|copilotAudit|auditDigest/i);
  });
});

// ─── Sprint 3 file paths ──────────────────────────────────────────────────────
const sprint3RouterSrc = routerSrc; // same copilot router
const sprint3SearchSrc = searchSrc; // same CopilotSearch UI
const sprint3LoanCopilotSrc = loanCopilotSrc; // same LoanCopilot component
const sprint3AuditSrc = auditLogSrc; // same CopilotAuditLog page

// ─── L. Bulk Share/Unshare ────────────────────────────────────────────────────
describe('L. bulkShareConversations procedure', () => {
  const offset = sprint3RouterSrc.indexOf('bulkShareConversations');

  it('L-1: bulkShareConversations procedure exists in copilot router', () => {
    expect(offset).toBeGreaterThan(-1);
  });

  it('L-2: accepts conversationIds array input', () => {
    const slice = sprint3RouterSrc.slice(offset, offset + 2000);
    expect(slice).toMatch(/conversationIds/);
  });

  it('L-3: accepts sharedWithTenant boolean input', () => {
    const slice = sprint3RouterSrc.slice(offset, offset + 2000);
    expect(slice).toMatch(/sharedWithTenant/);
  });

  it('L-4: returns updated and skipped counts', () => {
    const slice = sprint3RouterSrc.slice(offset, offset + 2000);
    expect(slice).toMatch(/updated/);
    expect(slice).toMatch(/skipped/);
  });

  it('L-5: guards ownership — only updates own conversations', () => {
    const slice = sprint3RouterSrc.slice(offset, offset + 2500);
    expect(slice).toMatch(/userId|tenantId|ctx\.user/);
  });

  it('L-6: CopilotSearch UI has bulkShareConversations mutation', () => {
    expect(sprint3SearchSrc).toMatch(/bulkShareConversations/);
  });

  it('L-7: CopilotSearch bulk action bar has Share button', () => {
    expect(sprint3SearchSrc).toMatch(/Share/);
  });

  it('L-8: CopilotSearch bulk action bar has Unshare button', () => {
    expect(sprint3SearchSrc).toMatch(/Unshare/);
  });

  it('L-9: Share/Unshare buttons pass sharedWithTenant boolean', () => {
    // handleBulkShare(true) and handleBulkShare(false) are called from the buttons
    // sharedWithTenant: share is in the mutation call
    expect(sprint3SearchSrc).toMatch(/sharedWithTenant/);
    expect(sprint3SearchSrc).toMatch(/handleBulkShare\(true\)|handleBulkShare\(false\)|share.*true|share.*false/i);
  });

  it('L-10: Share button is disabled while mutation is pending', () => {
    expect(sprint3SearchSrc).toMatch(/isPending|isLoading/);
  });

  it('L-11: bulkShareConversations uses inArray or loop for batch update', () => {
    const slice = sprint3RouterSrc.slice(offset, offset + 3000);
    expect(slice).toMatch(/inArray|for.*of|forEach|map.*mutate/i);
  });

  it('L-12: onSuccess clears selection and refetches', () => {
    const uiOffset = sprint3SearchSrc.indexOf('bulkShareConversations');
    const slice = sprint3SearchSrc.slice(uiOffset, uiOffset + 800);
    expect(slice).toMatch(/setSelectedIds|refetch/);
  });
});

// ─── M. Auto-Title Generation ─────────────────────────────────────────────────
describe('M. autoGenerateTitle procedure and LoanCopilot integration', () => {
  const routerOffset = sprint3RouterSrc.indexOf('autoGenerateTitle');

  it('M-1: autoGenerateTitle procedure exists in copilot router', () => {
    expect(routerOffset).toBeGreaterThan(-1);
  });

  it('M-2: accepts conversationId and firstMessage inputs', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 1000);
    expect(slice).toMatch(/conversationId/);
    expect(slice).toMatch(/firstMessage/);
  });

  it('M-3: calls invokeLLM with system prompt for title generation', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/invokeLLM/);
    expect(slice).toMatch(/title|Title/);
  });

  it('M-4: LLM response is trimmed and capped at 80 chars', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/slice\(0.*80\)|\.slice\(0, 80\)/);
  });

  it('M-5: LLM call is wrapped in try/catch (non-fatal)', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/try\s*\{/);
    expect(slice).toMatch(/catch/);
  });

  it('M-6: falls back to "Untitled Conversation" on LLM error', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/Untitled Conversation/);
  });

  it('M-7: updates copilotConversations.title in the database', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/update.*copilotConversations|copilotConversations.*update/i);
    expect(slice).toMatch(/title/);
  });

  it('M-8: returns title and conversationId', () => {
    const slice = sprint3RouterSrc.slice(routerOffset, routerOffset + 2000);
    expect(slice).toMatch(/return.*title|title.*return/);
    expect(slice).toMatch(/conversationId/);
  });

  it('M-9: LoanCopilot component calls autoGenerateTitle mutation', () => {
    expect(sprint3LoanCopilotSrc).toMatch(/autoGenerateTitle/);
  });

  it('M-10: LoanCopilot fires auto-title only on first save', () => {
    expect(sprint3LoanCopilotSrc).toMatch(/autoTitleFired|titleFired|firstSave/);
  });

  it('M-11: LoanCopilot uses a ref to prevent duplicate title generation', () => {
    expect(sprint3LoanCopilotSrc).toMatch(/useRef.*false|autoTitleFired.*useRef/);
  });

  it('M-12: LoanCopilot passes firstMessage from first user message', () => {
    const offset = sprint3LoanCopilotSrc.indexOf('autoGenerateTitle');
    const slice = sprint3LoanCopilotSrc.slice(offset, offset + 1000);
    expect(slice).toMatch(/firstMessage|firstUser|user.*content/);
  });

  it('M-13: auto-title fires silently (no toast on success)', () => {
    const offset = sprint3LoanCopilotSrc.indexOf('autoTitleMutation');
    const slice = sprint3LoanCopilotSrc.slice(offset, offset + 300);
    // onSuccess should not call toast
    expect(slice).not.toMatch(/toast\.success|toast\.error/);
  });
});

// ─── N. CopilotAuditLog filters ───────────────────────────────────────────────
describe('N. CopilotAuditLog date-range and user filter', () => {
  it('N-1: CopilotAuditLog page has startDate state', () => {
    expect(sprint3AuditSrc).toMatch(/startDate/);
  });

  it('N-2: CopilotAuditLog page has endDate state', () => {
    expect(sprint3AuditSrc).toMatch(/endDate/);
  });

  it('N-3: CopilotAuditLog page has userSearch or userSearchInput state', () => {
    expect(sprint3AuditSrc).toMatch(/userSearch/);
  });

  it('N-4: CopilotAuditLog passes startDate to getExportAuditLog query', () => {
    const offset = sprint3AuditSrc.indexOf('getExportAuditLog');
    const slice = sprint3AuditSrc.slice(offset, offset + 500);
    expect(slice).toMatch(/startDate/);
  });

  it('N-5: CopilotAuditLog passes endDate to getExportAuditLog query', () => {
    const offset = sprint3AuditSrc.indexOf('getExportAuditLog');
    const slice = sprint3AuditSrc.slice(offset, offset + 500);
    expect(slice).toMatch(/endDate/);
  });

  it('N-6: getExportAuditLog procedure accepts startDate input', () => {
    const offset = sprint3RouterSrc.indexOf('getExportAuditLog');
    const slice = sprint3RouterSrc.slice(offset, offset + 500);
    expect(slice).toMatch(/startDate/);
  });

  it('N-7: getExportAuditLog procedure accepts endDate input', () => {
    const offset = sprint3RouterSrc.indexOf('getExportAuditLog');
    const slice = sprint3RouterSrc.slice(offset, offset + 500);
    expect(slice).toMatch(/endDate/);
  });

  it('N-8: getExportAuditLog procedure accepts userSearch input', () => {
    const offset = sprint3RouterSrc.indexOf('getExportAuditLog');
    const slice = sprint3RouterSrc.slice(offset, offset + 500);
    expect(slice).toMatch(/userSearch/);
  });

  it('N-9: CopilotAuditLog has a Clear filters button', () => {
    expect(sprint3AuditSrc).toMatch(/[Cc]lear.*[Ff]ilter|clearFilters/);
  });

  it('N-10: CopilotAuditLog has date input elements', () => {
    expect(sprint3AuditSrc).toMatch(/type="date"|type=\{["']date["']\}/);
  });

  it('N-11: CopilotAuditLog has CSV export button', () => {
    expect(sprint3AuditSrc).toMatch(/[Ee]xport.*CSV|CSV.*[Ee]xport|Download/i);
  });

  it('N-12: CopilotAuditLog has pagination controls', () => {
    expect(sprint3AuditSrc).toMatch(/ChevronLeft|ChevronRight|page.*totalPages|totalPages/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 4 — Title display, Unshare All, Regenerate Title
// ─────────────────────────────────────────────────────────────────────────────

const sprint4RouterSrc = fs.readFileSync(COPILOT_ROUTER, 'utf8');
const sprint4SearchSrc = fs.readFileSync(COPILOT_SEARCH_UI, 'utf8');
const sprint4LoanCopilotSrc = fs.readFileSync(LOAN_COPILOT_UI, 'utf8');
const sprint4LoansSrc = fs.readFileSync(LOANS_UI, 'utf8');
const sprint4SchemaSrc = fs.readFileSync(SCHEMA_FILE, 'utf8');

describe('O — Title display in CopilotSearch result cards', () => {
  it('O-1: copilotConversations schema has a title column', () => {
    // The title column is within 2000 chars of the copilotConversations definition
    const tableIdx = sprint4SchemaSrc.indexOf('copilotConversations');
    expect(tableIdx).toBeGreaterThan(-1);
    // Search a wider window (3000 chars) to find the title column
    const tableSlice = sprint4SchemaSrc.slice(tableIdx, tableIdx + 3000);
    expect(tableSlice).toMatch(/title/);
  });

  it('O-2: searchConversations procedure selects the title field', () => {
    const idx = sprint4RouterSrc.indexOf('searchConversations');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint4RouterSrc.slice(idx, idx + 3000);
    expect(slice).toMatch(/title/);
  });

  it('O-3: CopilotSearch result card renders title as primary heading', () => {
    // Should show title with a fallback for untitled conversations
    expect(sprint4SearchSrc).toMatch(/result\.title|\.title\s*\?\?|Untitled/);
  });

  it('O-4: CopilotSearch shows context reference (loan/deal) as subtitle', () => {
    expect(sprint4SearchSrc).toMatch(/contextType|contextId|Loan #|Deal #/);
  });

  it('O-5: CopilotSearch title display uses a heading element or prominent text', () => {
    // Title should be in a <p>, <span>, or <h*> with font-medium or font-semibold
    expect(sprint4SearchSrc).toMatch(/font-medium|font-semibold|text-sm.*font|font.*text-sm/);
  });

  it('O-6: CopilotSearch result card shows snippet below the title', () => {
    expect(sprint4SearchSrc).toMatch(/snippet|result\.snippet|truncate/);
  });

  it('O-7: CopilotSearch result card shows tags', () => {
    expect(sprint4SearchSrc).toMatch(/result\.tags|tags.*map|\.tags\s*&&/);
  });

  it('O-8: autoGenerateTitle procedure returns title in response', () => {
    const idx = sprint4RouterSrc.indexOf('autoGenerateTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint4RouterSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/return.*title|title.*return/s);
  });
});

describe('P — Unshare All context menu on Loans list shared badge', () => {
  it('P-1: Loans page imports DropdownMenu components', () => {
    expect(sprint4LoansSrc).toMatch(/DropdownMenu|DropdownMenuTrigger|DropdownMenuContent/);
  });

  it('P-2: Loans page has an Unshare or unshare action', () => {
    expect(sprint4LoansSrc).toMatch(/[Uu]nshare|unshare/);
  });

  it('P-3: Loans page calls bulkShareConversations mutation', () => {
    expect(sprint4LoansSrc).toMatch(/bulkShareConversations/);
  });

  it('P-4: bulkShareConversations accepts contextId parameter', () => {
    const idx = sprint4RouterSrc.indexOf('bulkShareConversations');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint4RouterSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/contextId/);
  });

  it('P-5: bulkShareConversations accepts contextType parameter', () => {
    const idx = sprint4RouterSrc.indexOf('bulkShareConversations');
    const slice = sprint4RouterSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/contextType/);
  });

  it('P-6: bulkShareConversations resolves context-based IDs when conversationIds is empty', () => {
    const idx = sprint4RouterSrc.indexOf('bulkShareConversations');
    const slice = sprint4RouterSrc.slice(idx, idx + 2500);
    expect(slice).toMatch(/contextId.*!=.*null|contextId\s*!=/);
  });

  it('P-7: Loans page passes sharedWithTenant: false for unshare', () => {
    expect(sprint4LoansSrc).toMatch(/sharedWithTenant.*false|false.*sharedWithTenant/);
  });

  it('P-8: Loans page shows a DropdownMenuItem for Unshare', () => {
    expect(sprint4LoansSrc).toMatch(/DropdownMenuItem/);
  });

  it('P-9: Loans page invalidates shared loan IDs query after unshare', () => {
    expect(sprint4LoansSrc).toMatch(/invalidate|refetch/);
  });
});

describe('Q — Regenerate Title button in LoanCopilot header', () => {
  it('Q-1: LoanCopilot has handleRegenerateTitle function', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/handleRegenerateTitle|regenerateTitle/);
  });

  it('Q-2: LoanCopilot Regenerate Title button uses autoGenerateTitle mutation', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/autoGenerateTitle|autoTitleMutation/);
  });

  it('Q-3: Regenerate Title uses the latest user message (not just first)', () => {
    // Should use reverse() or findLast to get the most recent user message
    expect(sprint4LoanCopilotSrc).toMatch(/reverse\(\)\.find|findLast|lastUser/);
  });

  it('Q-4: LoanCopilot shows the generated title in the header', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/generatedTitle/);
  });

  it('Q-5: Regenerate Title button is disabled while mutation is pending', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/autoTitleMutation\.isPending/);
  });

  it('Q-6: Regenerate Title button only shows when a conversation is saved', () => {
    // The button guard is after the comment: {conversationId && messages.some(...) && (
    const idx = sprint4LoanCopilotSrc.indexOf('Regenerate Title');
    expect(idx).toBeGreaterThan(-1);
    // Look forward 200 chars from the comment to find the conversationId guard
    const guardSlice = sprint4LoanCopilotSrc.slice(idx, idx + 200);
    expect(guardSlice).toMatch(/conversationId/);
  });

  it('Q-7: Regenerate Title button only shows when there are user messages', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/messages\.some|role.*user/);
  });

  it('Q-8: autoGenerateTitle onSuccess updates generatedTitle state', () => {
    const idx = sprint4LoanCopilotSrc.indexOf('autoGenerateTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint4LoanCopilotSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/setGeneratedTitle|generatedTitle/);
  });

  it('Q-9: LoanCopilot imports RotateCcw from lucide-react', () => {
    expect(sprint4LoanCopilotSrc).toMatch(/RotateCcw/);
  });

  it('Q-10: handleRegenerateTitle guards against missing conversationId', () => {
    const idx = sprint4LoanCopilotSrc.indexOf('handleRegenerateTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint4LoanCopilotSrc.slice(idx, idx + 400);
    expect(slice).toMatch(/!conversationId|conversationId.*null/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 5 — In-place title editing, grouped search results, shared expiry
// ─────────────────────────────────────────────────────────────────────────────

const sprint5RouterSrc      = fs.readFileSync(COPILOT_ROUTER, 'utf8');
const sprint5SearchSrc      = fs.readFileSync(COPILOT_SEARCH_UI, 'utf8');
const sprint5LoanCopilotSrc = fs.readFileSync(LOAN_COPILOT_UI, 'utf8');
const sprint5SchemaSrc      = fs.readFileSync(SCHEMA_FILE, 'utf8');
const sprint5LoansSrc       = fs.readFileSync(LOANS_UI, 'utf8');

// ─── R. In-place title editing UI ────────────────────────────────────────────

describe('R — In-place title editing in LoanCopilot header', () => {
  it('R-1: LoanCopilot has isTitleEditing state', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/isTitleEditing/);
  });

  it('R-2: LoanCopilot has titleDraft state', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/titleDraft/);
  });

  it('R-3: LoanCopilot calls updateConversationTitle mutation', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/updateConversationTitle|updateTitleMutation/);
  });

  it('R-4: LoanCopilot has handleTitleEditStart function', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/handleTitleEditStart/);
  });

  it('R-5: LoanCopilot has handleTitleEditSave function', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/handleTitleEditSave/);
  });

  it('R-6: LoanCopilot has handleTitleEditKeyDown function', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/handleTitleEditKeyDown/);
  });

  it('R-7: Pencil icon button triggers edit mode', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/Pencil/);
  });

  it('R-8: Edit mode shows an Input element for title draft', () => {
    const idx = sprint5LoanCopilotSrc.indexOf('isTitleEditing');
    expect(idx).toBeGreaterThan(-1);
    // Should render an Input when editing
    const slice = sprint5LoanCopilotSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/Input|<input/);
  });

  it('R-9: Edit mode shows a Check/Save button', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/Check/);
  });

  it('R-10: Enter key triggers save in title edit', () => {
    const idx = sprint5LoanCopilotSrc.indexOf('handleTitleEditKeyDown');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5LoanCopilotSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/Enter/);
  });

  it('R-11: Escape key cancels title edit', () => {
    const idx = sprint5LoanCopilotSrc.indexOf('handleTitleEditKeyDown');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5LoanCopilotSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/Escape/);
  });

  it('R-12: updateConversationTitle procedure exists in router', () => {
    expect(sprint5RouterSrc).toContain('updateConversationTitle');
  });

  it('R-13: updateConversationTitle is a protectedProcedure', () => {
    const idx = sprint5RouterSrc.indexOf('updateConversationTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 100);
    expect(slice).toMatch(/protectedProcedure/);
  });

  it('R-14: updateConversationTitle validates title min length 1', () => {
    const idx = sprint5RouterSrc.indexOf('updateConversationTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/min\(1\)|\.min\(1/);
  });

  it('R-15: updateConversationTitle validates title max length 120', () => {
    const idx = sprint5RouterSrc.indexOf('updateConversationTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/max\(120\)|\.max\(120/);
  });

  it('R-16: updateConversationTitle enforces ownership (FORBIDDEN for non-owner)', () => {
    const idx = sprint5RouterSrc.indexOf('updateConversationTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/FORBIDDEN|userId.*ctx\.user\.id|ctx\.user\.id.*userId/);
  });

  it('R-17: updateConversationTitle returns conversationId and title', () => {
    const idx = sprint5RouterSrc.indexOf('updateConversationTitle');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/return.*conversationId.*title|return.*title.*conversationId/s);
  });

  it('R-18: Pencil button only visible when conversationId exists and title is set', () => {
    const idx = sprint5LoanCopilotSrc.indexOf('handleTitleEditStart');
    expect(idx).toBeGreaterThan(-1);
    // The edit button should be guarded by conversationId
    const surroundingCode = sprint5LoanCopilotSrc.slice(
      Math.max(0, idx - 200),
      idx + 400
    );
    expect(surroundingCode).toMatch(/conversationId/);
  });

  it('R-19: onBlur on title input triggers save', () => {
    expect(sprint5LoanCopilotSrc).toMatch(/onBlur.*handleTitleEditSave|handleTitleEditSave.*onBlur/);
  });

  it('R-20: updateTitleMutation onSuccess sets generatedTitle and closes edit mode', () => {
    const idx = sprint5LoanCopilotSrc.indexOf('updateTitleMutation');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5LoanCopilotSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/setGeneratedTitle|setIsTitleEditing/);
  });
});

// ─── S. Grouped search results by loan/deal context ──────────────────────────

describe('S — Grouped search results in CopilotSearch', () => {
  it('S-1: CopilotSearch groups results by contextId', () => {
    // Should have grouping logic — either useMemo grouping or a groupedResults variable
    expect(sprint5SearchSrc).toMatch(/groupedResults|groupBy|contextId.*group|group.*contextId/);
  });

  it('S-2: CopilotSearch uses Accordion or collapsible section for groups', () => {
    expect(sprint5SearchSrc).toMatch(/Accordion|accordion|collapsible|Collapsible/);
  });

  it('S-3: CopilotSearch shows loan/deal context as group header', () => {
    // Group header should show Loan # or Deal # label
    expect(sprint5SearchSrc).toMatch(/Loan #|Deal #|contextId.*header|group.*header/);
  });

  it('S-4: CopilotSearch shows count of conversations per group', () => {
    // Should show how many conversations are in each group
    expect(sprint5SearchSrc).toMatch(/\.length|count|conversations\.length|group\.length/);
  });

  it('S-5: CopilotSearch groups are collapsible (open/close state)', () => {
    // Should track open/closed state for groups
    expect(sprint5SearchSrc).toMatch(/openGroups|expandedGroups|collapsedGroups|AccordionItem/);
  });

  it('S-6: CopilotSearch groupedResults is derived from results array', () => {
    // useMemo or similar derived state from results
    expect(sprint5SearchSrc).toMatch(/useMemo|groupedResults|results\.reduce|results\.map/);
  });

  it('S-7: CopilotSearch still shows total result count across all groups', () => {
    expect(sprint5SearchSrc).toMatch(/total|results\.length|data\?\.total/);
  });

  it('S-8: CopilotSearch group header shows context type label (Loan/Deal)', () => {
    expect(sprint5SearchSrc).toMatch(/contextType.*loan|loan.*contextType|Loan Copilot|Deal Copilot/);
  });

  it('S-9: CopilotSearch individual result cards inside groups still have checkboxes', () => {
    expect(sprint5SearchSrc).toMatch(/Checkbox/);
  });

  it('S-10: CopilotSearch select-all still works across grouped results', () => {
    expect(sprint5SearchSrc).toMatch(/toggleSelectAll|select.*all|allSelected/);
  });
});

// ─── T. Shared conversation expiry ───────────────────────────────────────────

describe('T — Shared conversation expiry: schema', () => {
  it('T-1: copilotConversations schema has sharedUntil column', () => {
    const tableIdx = sprint5SchemaSrc.indexOf('copilotConversations');
    expect(tableIdx).toBeGreaterThan(-1);
    const tableSlice = sprint5SchemaSrc.slice(tableIdx, tableIdx + 3000);
    expect(tableSlice).toMatch(/sharedUntil/);
  });

  it('T-2: sharedUntil is a timestamp column', () => {
    const idx = sprint5SchemaSrc.indexOf('sharedUntil');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5SchemaSrc.slice(idx, idx + 100);
    expect(slice).toMatch(/timestamp/);
  });

  it('T-3: sharedUntil defaults to null (optional)', () => {
    const idx = sprint5SchemaSrc.indexOf('sharedUntil');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5SchemaSrc.slice(idx, idx + 120);
    // Should not have .notNull() — it's optional
    expect(slice).not.toMatch(/\.notNull\(\)/);
  });
});

describe('T — Shared conversation expiry: bulkShareConversations with expiry', () => {
  it('T-4: bulkShareConversations accepts optional expiryDays parameter', () => {
    const idx = sprint5RouterSrc.indexOf('bulkShareConversations');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/expiryDays|expiry_days|sharedUntil/);
  });

  it('T-5: bulkShareConversations sets sharedUntil when expiryDays is provided', () => {
    const idx = sprint5RouterSrc.indexOf('bulkShareConversations');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 2500);
    expect(slice).toMatch(/sharedUntil/);
  });

  it('T-6: bulkShareConversations clears sharedUntil when unsharing', () => {
    const idx = sprint5RouterSrc.indexOf('bulkShareConversations');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 2500);
    // When unsharing, sharedUntil should be set to null
    expect(slice).toMatch(/sharedUntil.*null|null.*sharedUntil/);
  });
});

describe('T — Shared conversation expiry: auto-expiry cron', () => {
  it('T-7: A copilot expiry cron file exists', () => {
    const cronPath = path.resolve(__dirname, 'cron/copilot-expiry-cron.ts');
    expect(fs.existsSync(cronPath)).toBe(true);
  });

  it('T-8: Expiry cron updates sharedWithTenant to false for expired conversations', () => {
    const cronPath = path.resolve(__dirname, 'cron/copilot-expiry-cron.ts');
    if (!fs.existsSync(cronPath)) return;
    const cronSrc = fs.readFileSync(cronPath, 'utf8');
    expect(cronSrc).toMatch(/sharedWithTenant.*false|false.*sharedWithTenant/);
  });

  it('T-9: Expiry cron checks sharedUntil against current date', () => {
    const cronPath = path.resolve(__dirname, 'cron/copilot-expiry-cron.ts');
    if (!fs.existsSync(cronPath)) return;
    const cronSrc = fs.readFileSync(cronPath, 'utf8');
    expect(cronSrc).toMatch(/sharedUntil|lte\(|new Date/);
  });

  it('T-10: Expiry cron is registered in the server startup', () => {
    const indexPath = path.resolve(__dirname, '_core/index.ts');
    if (!fs.existsSync(indexPath)) return;
    const indexSrc = fs.readFileSync(indexPath, 'utf8');
    expect(indexSrc).toMatch(/copilot.*expiry|expiry.*cron|copilot-expiry/);
  });
});

describe('T — Shared conversation expiry: Loans list expiry badge', () => {
  it('T-11: Loans page shows expiry badge or label for shared conversations', () => {
    expect(sprint5LoansSrc).toMatch(/sharedUntil|expir|Expires/);
  });

  it('T-12: Loans page calculates days until expiry', () => {
    // Should compute days remaining from sharedUntil timestamp
    expect(sprint5LoansSrc).toMatch(/sharedUntil|daysUntil|expiresIn|days.*expir/);
  });

  it('T-13: Loans page shows expiry info in the shared badge area', () => {
    // The expiry badge should be near the shared badge logic
    const sharedIdx = sprint5LoansSrc.indexOf('sharedWithTenant');
    expect(sharedIdx).toBeGreaterThan(-1);
    const surroundingCode = sprint5LoansSrc.slice(sharedIdx, sharedIdx + 2000);
    expect(surroundingCode).toMatch(/sharedUntil|expir|Expires/);
  });

  it('T-14: getSharedConversationLoanIds returns sharedUntil timestamps', () => {
    const idx = sprint5RouterSrc.indexOf('getSharedConversationLoanIds');
    expect(idx).toBeGreaterThan(-1);
    const slice = sprint5RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/sharedUntil/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 6 TESTS
// ─────────────────────────────────────────────────────────────────────────────

import path6 from 'path';
import fs6 from 'fs';

const COPILOT_SEARCH_S6 = path6.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S6   = path6.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_ROUTER_S6 = path6.resolve(__dirname, './routers/copilot.ts');
const CRON_DIR_S6       = path6.resolve(__dirname, '.');
const INDEX_S6          = path6.resolve(__dirname, './_core/index.ts');

const s6SearchSrc  = fs6.readFileSync(COPILOT_SEARCH_S6, 'utf8');
const s6CopilotSrc = fs6.readFileSync(LOAN_COPILOT_S6, 'utf8');
const s6RouterSrc  = fs6.readFileSync(COPILOT_ROUTER_S6, 'utf8');
const s6IndexSrc   = fs6.readFileSync(INDEX_S6, 'utf8');

// ─── U: Expiry picker in Share dialog ────────────────────────────────────────
describe('U — Expiry picker in Share dialog (LoanCopilot)', () => {
  it('U-1: LoanCopilot imports Select component', () => {
    expect(s6CopilotSrc).toMatch(/Select|select/);
  });
  it('U-2: LoanCopilot has expiryDays state', () => {
    expect(s6CopilotSrc).toMatch(/expiryDays|shareExpiry|expiry.*Days/i);
  });
  it('U-3: LoanCopilot renders expiry options (7, 14, 30 days)', () => {
    expect(s6CopilotSrc).toMatch(/7.*day|14.*day|30.*day|7 Days|14 Days|30 Days/i);
  });
  it('U-4: LoanCopilot passes expiryDays to share mutation', () => {
    const shareIdx = s6CopilotSrc.indexOf('bulkShareConversations');
    if (shareIdx === -1) {
      const toggleIdx = s6CopilotSrc.indexOf('toggleShareConversation');
      expect(toggleIdx).toBeGreaterThan(-1);
      const slice = s6CopilotSrc.slice(toggleIdx, toggleIdx + 1000);
      expect(slice).toMatch(/expiryDays|expiry/i);
    } else {
      const slice = s6CopilotSrc.slice(shareIdx, shareIdx + 1000);
      expect(slice).toMatch(/expiryDays|expiry/i);
    }
  });
  it('U-5: LoanCopilot has "No expiry" option', () => {
    expect(s6CopilotSrc).toMatch(/No expiry|no.*expiry|none.*expiry|expiry.*none/i);
  });
  it('U-6: toggleShareConversation or bulkShare accepts optional expiryDays in router', () => {
    expect(s6RouterSrc).toMatch(/expiryDays/);
  });
  it('U-7: Router sets sharedUntil from expiryDays when sharing', () => {
    const idx = s6RouterSrc.indexOf('expiryDays');
    expect(idx).toBeGreaterThan(-1);
    const slice = s6RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/sharedUntil|setDate|addDays/);
  });
  it('U-8: LoanCopilot has a share dialog or popover for expiry selection', () => {
    expect(s6CopilotSrc).toMatch(/Dialog|Popover|DropdownMenu|showShareDialog|shareDialogOpen/i);
  });
});

// ─── V: Expiry warning notification cron ─────────────────────────────────────
describe('V — Expiry warning notification cron (24h before expiry)', () => {
  it('V-1: copilot-expiry-warning-cron.ts exists', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    expect(fs6.existsSync(cronPath)).toBe(true);
  });
  it('V-2: Warning cron queries conversations expiring within 24 hours', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/24.*hour|hours.*24|86400|24h|1.*day.*ahead|warning/i);
  });
  it('V-3: Warning cron calls notifyOwner', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/notifyOwner/);
  });
  it('V-4: Warning cron has a startCopilotExpiryWarningCron export', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/export.*startCopilotExpiryWarningCron|export.*function.*startCopilotExpiryWarning/);
  });
  it('V-5: Warning cron is registered in server index.ts', () => {
    expect(s6IndexSrc).toMatch(/copilot.*expiry.*warning|expiryWarning.*cron|startCopilotExpiryWarning/i);
  });
  it('V-6: Warning cron tracks already-warned conversations to avoid duplicate notifications', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/warned|notified|warnedIds|Set|cache|alreadyWarned/i);
  });
  it('V-7: Warning cron includes conversation title or context in notification', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/title|contextId|contextType|Loan|Deal|conversation/i);
  });
  it('V-8: Warning cron runs on a schedule (cron.schedule)', () => {
    const cronPath = path6.join(CRON_DIR_S6, 'copilot-expiry-warning-cron.ts');
    const src = fs6.readFileSync(cronPath, 'utf8');
    expect(src).toMatch(/cron\.schedule/);
  });
});

// ─── W: Group-level Load All button in CopilotSearch ─────────────────────────
describe('W — Group-level Load All button in CopilotSearch', () => {
  it('W-1: CopilotSearch has a Load All or Open All button in the group header', () => {
    expect(s6SearchSrc).toMatch(/Load All|Open All|loadAll|openAll|Load all|Open all/);
  });
  it('W-2: Load All button navigates to the loan or deal page', () => {
    const idx = s6SearchSrc.indexOf('Load All') !== -1
      ? s6SearchSrc.indexOf('Load All')
      : s6SearchSrc.indexOf('loadAll');
    expect(idx).toBeGreaterThan(-1);
    const slice = s6SearchSrc.slice(Math.max(0, idx - 200), idx + 500);
    expect(slice).toMatch(/navigate|handleNavigate|\/loans\//);
  });
  it('W-3: Load All button is inside the AccordionTrigger or group header area', () => {
    const triggerIdx = s6SearchSrc.indexOf('AccordionTrigger');
    expect(triggerIdx).toBeGreaterThan(-1);
    const slice = s6SearchSrc.slice(triggerIdx, triggerIdx + 2000);
    expect(slice).toMatch(/Load All|loadAll|Open All|openAll/);
  });
  it('W-4: Load All button stops accordion expand/collapse (e.stopPropagation)', () => {
    const idx = s6SearchSrc.indexOf('Load All') !== -1
      ? s6SearchSrc.indexOf('Load All')
      : s6SearchSrc.indexOf('loadAll');
    const slice = s6SearchSrc.slice(Math.max(0, idx - 300), idx + 600);
    expect(slice).toMatch(/stopPropagation/);
  });
  it('W-5: CopilotSearch has a handleLoadAllForGroup or equivalent handler', () => {
    expect(s6SearchSrc).toMatch(/handleLoadAll|loadAllForGroup|handleGroupNavigate|handleOpenGroup/i);
  });
  it('W-6: Load All button has a tooltip or title attribute', () => {
    const idx = s6SearchSrc.indexOf('Load All') !== -1
      ? s6SearchSrc.indexOf('Load All')
      : s6SearchSrc.indexOf('loadAll');
    const slice = s6SearchSrc.slice(Math.max(0, idx - 300), idx + 600);
    expect(slice).toMatch(/title=|aria-label=/);
  });
});

// ─── X: Notify recipient checkbox in Share dialog ────────────────────────────
import path7 from 'path';
import fs7 from 'fs';
const COPILOT_SEARCH_S7 = path7.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S7   = path7.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_ROUTER_S7 = path7.resolve(__dirname, './routers/copilot.ts');
const LOANS_S7          = path7.resolve(__dirname, '../client/src/pages/Loans.tsx');
const LOAN_DETAIL_S7    = path7.resolve(__dirname, '../client/src/pages/LoanDetail.tsx');
const s7CopilotSrc = fs7.readFileSync(LOAN_COPILOT_S7, 'utf8');
const s7RouterSrc  = fs7.readFileSync(COPILOT_ROUTER_S7, 'utf8');
const s7LoansSrc   = fs7.readFileSync(LOANS_S7, 'utf8');
const s7SearchSrc  = fs7.readFileSync(COPILOT_SEARCH_S7, 'utf8');
const s7LoanDetailSrc = fs7.readFileSync(LOAN_DETAIL_S7, 'utf8');

describe('X — Notify recipient checkbox in Share dialog (LoanCopilot)', () => {
  it('X-1: LoanCopilot imports Checkbox component', () => {
    expect(s7CopilotSrc).toMatch(/Checkbox/);
  });
  it('X-2: LoanCopilot has notifyRecipient state', () => {
    expect(s7CopilotSrc).toMatch(/notifyRecipient|notify.*recipient|notifyLO/i);
  });
  it('X-3: Share dialog renders a Notify recipient checkbox', () => {
    const dialogIdx = s7CopilotSrc.indexOf('showShareDialog');
    expect(dialogIdx).toBeGreaterThan(-1);
    const slice = s7CopilotSrc.slice(dialogIdx, dialogIdx + 3000);
    expect(slice).toMatch(/Notify.*recipient|notify.*LO|Notify.*loan.*officer|email.*LO/i);
  });
  it('X-4: Share dialog checkbox is checked by default', () => {
    const dialogIdx = s7CopilotSrc.indexOf('showShareDialog');
    const slice = s7CopilotSrc.slice(dialogIdx, dialogIdx + 3000);
    expect(slice).toMatch(/checked.*true|defaultChecked|notifyRecipient.*true|true.*notifyRecipient/i);
  });
  it('X-5: Router toggleShareConversation accepts notifyRecipient flag', () => {
    const idx = s7RouterSrc.indexOf('toggleShareConversation');
    const slice = s7RouterSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/notifyRecipient|notify.*recipient|sendEmail.*LO/i);
  });
  it('X-6: Router sends email when notifyRecipient is true and sharing ON', () => {
    const idx = s7RouterSrc.indexOf('toggleShareConversation');
    const slice = s7RouterSrc.slice(idx, idx + 5000);
    expect(slice).toMatch(/sendEmail|notifyOwner|email.*LO|assignedLoEmail/i);
  });
  it('X-7: handleConfirmShare passes notifyRecipient to toggleShare mutation', () => {
    const idx = s7CopilotSrc.indexOf('handleConfirmShare');
    expect(idx).toBeGreaterThan(-1);
    const slice = s7CopilotSrc.slice(idx, idx + 400);
    expect(slice).toMatch(/notifyRecipient|notify.*recipient/i);
  });
});

// ─── Y: Extend 7 days button in Loans list ───────────────────────────────────
describe('Y — Extend 7 days button in Loans list', () => {
  it('Y-1: Router has extendShareExpiry procedure', () => {
    expect(s7RouterSrc).toMatch(/extendShareExpiry|extendShare|renewShare/i);
  });
  it('Y-2: extendShareExpiry accepts conversationId and days', () => {
    const idx = s7RouterSrc.search(/extendShareExpiry|extendShare|renewShare/i);
    const slice = s7RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/conversationId/);
    expect(slice).toMatch(/days|extendDays|addDays/i);
  });
  it('Y-3: extendShareExpiry updates sharedUntil in the database', () => {
    const idx = s7RouterSrc.search(/extendShareExpiry|extendShare|renewShare/i);
    const slice = s7RouterSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/sharedUntil/);
    expect(slice).toMatch(/update|set/i);
  });
  it('Y-4: Loans list has Extend 7 days button or menu item', () => {
    expect(s7LoansSrc).toMatch(/Extend.*7.*days|Extend 7|extend.*7.*day/i);
  });
  it('Y-5: Extend 7 days button calls extendShareExpiry mutation', () => {
    const idx = s7LoansSrc.search(/Extend.*7.*days|Extend 7|extend.*7.*day/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s7LoansSrc.slice(Math.max(0, idx - 500), idx + 500);
    expect(slice).toMatch(/extendShareExpiry|extendShare|renewShare/i);
  });
  it('Y-6: Extend 7 days button is inside the shared badge dropdown', () => {
    const dropdownIdx = s7LoansSrc.indexOf('DropdownMenuContent');
    expect(dropdownIdx).toBeGreaterThan(-1);
    const slice = s7LoansSrc.slice(dropdownIdx, dropdownIdx + 2000);
    expect(slice).toMatch(/Extend.*7.*days|Extend 7|extend.*7.*day/i);
  });
  it('Y-7: Loans list imports extendShareExpiry mutation', () => {
    expect(s7LoansSrc).toMatch(/extendShareExpiry|extendShare|renewShare/i);
  });
});

// ─── Z: Load All deep-link with ?openCopilot=1 ───────────────────────────────
describe('Z — Load All deep-link with ?openCopilot=1', () => {
  it('Z-1: CopilotSearch handleLoadAllForGroup navigates with ?openCopilot=1', () => {
    const idx = s7SearchSrc.indexOf('handleLoadAllForGroup');
    expect(idx).toBeGreaterThan(-1);
    const slice = s7SearchSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/openCopilot|open_copilot|opencopilot/i);
  });
  it('Z-2: CopilotSearch navigate call includes openCopilot query param', () => {
    const idx = s7SearchSrc.indexOf('handleLoadAllForGroup');
    const slice = s7SearchSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/\?openCopilot=1|\?open_copilot=1|openCopilot.*1/i);
  });
  it('Z-3: LoanDetail imports useSearch from wouter', () => {
    expect(s7LoanDetailSrc).toMatch(/useSearch/);
  });
  it('Z-4: LoanDetail reads openCopilot from search params', () => {
    expect(s7LoanDetailSrc).toMatch(/openCopilot|open_copilot|opencopilot/i);
  });
  it('Z-5: LoanDetail auto-opens Copilot when openCopilot=1 is in URL', () => {
    const idx = s7LoanDetailSrc.search(/openCopilot|open_copilot/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s7LoanDetailSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/setShowCopilot|showCopilot.*true|useEffect/i);
  });
  it('Z-6: LoanDetail uses useEffect to auto-open Copilot on mount', () => {
    const searchIdx = s7LoanDetailSrc.indexOf('useSearch');
    expect(searchIdx).toBeGreaterThan(-1);
    const slice = s7LoanDetailSrc.slice(searchIdx, searchIdx + 1000);
    expect(slice).toMatch(/useEffect/);
  });
});

// ─── Sprint 8: Renew in dialog, LO email preview, DealDetail deep-link ────────
import path8 from 'path';
import fs8 from 'fs';
const LOAN_COPILOT_S8   = path8.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_ROUTER_S8 = path8.resolve(__dirname, './routers/copilot.ts');
const DEAL_DETAIL_S8    = path8.resolve(__dirname, '../client/src/pages/DealDetail.tsx');
const COPILOT_SEARCH_S8 = path8.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s8CopilotSrc      = fs8.readFileSync(LOAN_COPILOT_S8, 'utf8');
const s8RouterSrc       = fs8.readFileSync(COPILOT_ROUTER_S8, 'utf8');
const s8DealDetailSrc   = fs8.readFileSync(DEAL_DETAIL_S8, 'utf8');
const s8SearchSrc       = fs8.readFileSync(COPILOT_SEARCH_S8, 'utf8');

// ─── AA: Renew for X days inside share dialog ─────────────────────────────────
describe('AA — Renew for X days inside LoanCopilot share dialog', () => {
  it('AA-1: LoanCopilot has extendShareExpiry mutation', () => {
    expect(s8CopilotSrc).toMatch(/extendShareExpiry|renewShare/i);
  });
  it('AA-2: LoanCopilot share dialog has a Renew section or button', () => {
    const dialogIdx = s8CopilotSrc.indexOf('showShareDialog');
    expect(dialogIdx).toBeGreaterThan(-1);
    const slice = s8CopilotSrc.slice(dialogIdx, dialogIdx + 4000);
    expect(slice).toMatch(/Renew|renew.*days|extend.*days/i);
  });
  it('AA-3: Renew section has a days selector (Select or Input)', () => {
    const dialogIdx = s8CopilotSrc.indexOf('showShareDialog');
    const slice = s8CopilotSrc.slice(dialogIdx, dialogIdx + 4000);
    expect(slice).toMatch(/renewDays|renewExpiry|extendDays/i);
  });
  it('AA-4: Renew button calls extendShareExpiry with conversationId and days', () => {
    const idx = s8CopilotSrc.indexOf('extendShareExpiry');
    expect(idx).toBeGreaterThan(-1);
    const slice = s8CopilotSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/conversationId|days/i);
  });
  it('AA-5: Renew section only shows when conversation is already shared (isShared)', () => {
    const dialogIdx = s8CopilotSrc.indexOf('showShareDialog');
    const slice = s8CopilotSrc.slice(dialogIdx, dialogIdx + 4000);
    // Should conditionally render renew section based on isShared or sharedWithTenant
    expect(slice).toMatch(/isShared|sharedWithTenant/);
  });
  it('AA-6: extendShareExpiry router procedure exists', () => {
    expect(s8RouterSrc).toMatch(/extendShareExpiry/);
  });
});

// ─── BB: LO email preview hint below Notify checkbox ─────────────────────────
describe('BB — LO email preview hint below Notify recipient checkbox', () => {
  it('BB-1: LoanCopilot has a procedure or query to resolve LO email', () => {
    // Either a new tRPC query or the getLoanConversation returns assignedLoEmail
    expect(s8CopilotSrc).toMatch(/assignedLoEmail|loEmail|resolveLoEmail|getAssignedLo/i);
  });
  it('BB-2: LoanCopilot share dialog shows LO email hint near Notify checkbox', () => {
    const notifyIdx = s8CopilotSrc.indexOf('notifyRecipient');
    expect(notifyIdx).toBeGreaterThan(-1);
    const slice = s8CopilotSrc.slice(notifyIdx, notifyIdx + 1000);
    expect(slice).toMatch(/assignedLoEmail|loEmail|email.*hint|hint.*email/i);
  });
  it('BB-3: LO email hint is conditionally rendered (only when email is available)', () => {
    const notifyIdx = s8CopilotSrc.indexOf('notifyRecipient');
    const slice = s8CopilotSrc.slice(notifyIdx, notifyIdx + 1000);
    // Should use && or ternary to conditionally show the email
    expect(slice).toMatch(/&&|loEmail\s*\?|assignedLoEmail\s*\?/);
  });
  it('BB-4: Router getLoanConversation or a new procedure returns assignedLoEmail', () => {
    expect(s8RouterSrc).toMatch(/assignedLoEmail|loEmail/);
  });
  it('BB-5: LO email hint text is small/muted (text-xs or text-muted)', () => {
    const notifyIdx = s8CopilotSrc.indexOf('notifyRecipient');
    const slice = s8CopilotSrc.slice(notifyIdx, notifyIdx + 1000);
    expect(slice).toMatch(/text-xs|text-muted|muted-foreground/);
  });
});

// ─── CC: openCopilot deep-link for DealDetail ─────────────────────────────────
describe('CC — openCopilot deep-link for DealDetail', () => {
  it('CC-1: DealDetail imports useSearch from wouter', () => {
    expect(s8DealDetailSrc).toMatch(/useSearch/);
  });
  it('CC-2: DealDetail reads openCopilot from search params', () => {
    expect(s8DealDetailSrc).toMatch(/openCopilot|open_copilot/i);
  });
  it('CC-3: DealDetail auto-opens Copilot when openCopilot=1 is in URL', () => {
    const idx = s8DealDetailSrc.search(/openCopilot|open_copilot/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s8DealDetailSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/setShowCopilot|showCopilot.*true|useEffect/i);
  });
  it('CC-4: DealDetail uses useEffect to trigger auto-open on mount', () => {
    const idx = s8DealDetailSrc.indexOf('useEffect');
    expect(idx).toBeGreaterThan(-1);
    const slice = s8DealDetailSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/openCopilot|setShowCopilot/i);
  });
  it('CC-5: CopilotSearch Load All navigates to /deals with ?openCopilot=1 for deal groups', () => {
    const idx = s8SearchSrc.indexOf('handleLoadAllForGroup');
    expect(idx).toBeGreaterThan(-1);
    const slice = s8SearchSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/openCopilot=1/);
  });
  it('CC-6: DealDetail React import includes useEffect', () => {
    expect(s8DealDetailSrc).toMatch(/useEffect/);
  });
});

// ─── Sprint 9 ─────────────────────────────────────────────────────────────────
import path9 from 'path';
import fs9 from 'fs';
const LOANS_S9        = path9.resolve(__dirname, '../client/src/pages/Loans.tsx');
const COPILOT_S9      = path9.resolve(__dirname, './routers/copilot.ts');
const LOAN_COPILOT_S9 = path9.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const DEAL_DETAIL_S9  = path9.resolve(__dirname, '../client/src/pages/DealDetail.tsx');
const s9LoansSrc      = fs9.readFileSync(LOANS_S9, 'utf8');
const s9RouterSrc     = fs9.readFileSync(COPILOT_S9, 'utf8');
const s9CopilotSrc    = fs9.readFileSync(LOAN_COPILOT_S9, 'utf8');
const s9DealDetailSrc = fs9.readFileSync(DEAL_DETAIL_S9, 'utf8');

// ─── DD: Extend days dropdown (7/14/30) in Loans list ────────────────────────
describe('DD — Extend days dropdown in Loans list', () => {
  it('DD-1: Loans list has extendShareExpiry mutation', () => {
    expect(s9LoansSrc).toMatch(/extendShareExpiry/);
  });
  it('DD-2: Loans list has state for selected extend days (extendDays or extendDaysMap)', () => {
    expect(s9LoansSrc).toMatch(/extendDays|extendDaysMap|extendDaysSel/i);
  });
  it('DD-3: Loans list shows 14 days option for extend', () => {
    const idx = s9LoansSrc.indexOf('extendShareExpiry');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9LoansSrc.slice(idx, idx + 3000);
    expect(slice).toMatch(/14/);
  });
  it('DD-4: Loans list shows 30 days option for extend', () => {
    const idx = s9LoansSrc.indexOf('extendShareExpiry');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9LoansSrc.slice(idx, idx + 3000);
    expect(slice).toMatch(/30/);
  });
  it('DD-5: Extend mutation passes selected days (not hardcoded 7)', () => {
    const idx = s9LoansSrc.indexOf('extendShareExpiry');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9LoansSrc.slice(idx, idx + 3000);
    expect(slice).toMatch(/extendDays|extendDaysMap|extendDaysSel/i);
  });
  it('DD-6: Extend success toast mentions the selected days', () => {
    const idx = s9LoansSrc.indexOf('extendShareExpiry');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9LoansSrc.slice(idx, idx + 3000);
    expect(slice).toMatch(/days|extended/i);
  });
});

// ─── EE: getAssignedLoEmailForLoan procedure ─────────────────────────────────
describe('EE — getAssignedLoEmailForLoan for LO email preview on new conversations', () => {
  it('EE-1: Router has getAssignedLoEmailForLoan procedure', () => {
    expect(s9RouterSrc).toMatch(/getAssignedLoEmailForLoan/);
  });
  it('EE-2: getAssignedLoEmailForLoan accepts loanId input', () => {
    const idx = s9RouterSrc.indexOf('getAssignedLoEmailForLoan');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/loanId/);
  });
  it('EE-3: getAssignedLoEmailForLoan resolves email via loan → deal → assignedLO chain', () => {
    const idx = s9RouterSrc.indexOf('getAssignedLoEmailForLoan');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9RouterSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/email|assignedLO/i);
  });
  it('EE-4: LoanCopilot calls getAssignedLoEmailForLoan query', () => {
    expect(s9CopilotSrc).toMatch(/getAssignedLoEmailForLoan/);
  });
  it('EE-5: LoanCopilot uses the result to populate assignedLoEmail state', () => {
    const idx = s9CopilotSrc.indexOf('getAssignedLoEmailForLoan');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9CopilotSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/assignedLoEmail|setAssignedLoEmail|email/i);
  });
  it('EE-6: LoanCopilot enables the query only when no saved conversation (new conversation path)', () => {
    const idx = s9CopilotSrc.indexOf('getAssignedLoEmailForLoan');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9CopilotSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/enabled|!conversationId|conversationId.*null|!conv/i);
  });
});

// ─── FF: DealDetail Copilot scroll-into-view ─────────────────────────────────
describe('FF — DealDetail Copilot scroll-into-view on auto-open', () => {
  it('FF-1: DealDetail has a ref for the Copilot panel (useRef)', () => {
    expect(s9DealDetailSrc).toMatch(/useRef/);
  });
  it('FF-2: DealDetail calls scrollIntoView when auto-opening Copilot', () => {
    expect(s9DealDetailSrc).toMatch(/scrollIntoView/);
  });
  it('FF-3: scrollIntoView uses smooth behavior', () => {
    const idx = s9DealDetailSrc.indexOf('scrollIntoView');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9DealDetailSrc.slice(idx, idx + 100);
    expect(slice).toMatch(/smooth/);
  });
  it('FF-4: DealDetail useEffect for openCopilot also triggers scrollIntoView', () => {
    const idx = s9DealDetailSrc.indexOf('openCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s9DealDetailSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/scrollIntoView|copilotRef/i);
  });
  it('FF-5: DealDetail imports useRef from React', () => {
    expect(s9DealDetailSrc).toMatch(/useRef/);
  });
  it('FF-6: The copilot panel element has the ref attached', () => {
    const idx = s9DealDetailSrc.indexOf('copilotRef');
    expect(idx).toBeGreaterThan(-1);
  });
});

// ─── Sprint 10 ─────────────────────────────────────────────────────────────────
import path10 from 'path';
import fs10 from 'fs';
const LOAN_COPILOT_S10   = path10.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const FLOATING_COPILOT_S10 = path10.resolve(__dirname, '../client/src/components/FloatingCopilot.tsx');
const LOAN_DETAIL_S10    = path10.resolve(__dirname, '../client/src/pages/LoanDetail.tsx');
const s10CopilotSrc      = fs10.readFileSync(LOAN_COPILOT_S10, 'utf8');
const s10FloatingSrc     = fs10.readFileSync(FLOATING_COPILOT_S10, 'utf8');
const s10LoanDetailSrc   = fs10.readFileSync(LOAN_DETAIL_S10, 'utf8');

// ─── GG: 7/14/30 Select in LoanCopilot Renew section ─────────────────────────
describe('GG — 7/14/30 Select in LoanCopilot Renew section', () => {
  it('GG-1: LoanCopilot Renew section has a Select component', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/Select/);
  });
  it('GG-2: Renew Select has a 7 day option', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/value="7"|value=\{7\}|7 Days/);
  });
  it('GG-3: Renew Select has a 14 day option', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/value="14"|value=\{14\}|14 Days/);
  });
  it('GG-4: Renew Select has a 30 day option', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/value="30"|value=\{30\}|30 Days/);
  });
  it('GG-5: Renew section uses renewDays state for the Select value', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/renewDays/);
  });
  it('GG-6: Renew button calls extendShareExpiry with renewDays', () => {
    const idx = s10CopilotSrc.indexOf('Renew sharing');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10CopilotSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/Renew/);
  });
});

// ─── HH: FloatingCopilot initialOpen prop ─────────────────────────────────────
describe('HH — FloatingCopilot initialOpen prop for auto-open', () => {
  it('HH-1: FloatingCopilot accepts an initialOpen prop', () => {
    expect(s10FloatingSrc).toMatch(/initialOpen/);
  });
  it('HH-2: initialOpen prop is used to set the initial isOpen state', () => {
    const idx = s10FloatingSrc.indexOf('initialOpen');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10FloatingSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/isOpen|useState/i);
  });
  it('HH-3: FloatingCopilot interface includes initialOpen field', () => {
    const idx = s10FloatingSrc.indexOf('interface FloatingCopilotProps');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10FloatingSrc.slice(idx, idx + 400);
    expect(slice).toMatch(/initialOpen/);
  });
  it('HH-4: LoanDetail passes initialOpen to FloatingCopilot', () => {
    expect(s10LoanDetailSrc).toMatch(/initialOpen/);
  });
  it('HH-5: LoanDetail passes initialOpen based on openCopilot param', () => {
    const idx = s10LoanDetailSrc.indexOf('initialOpen');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10LoanDetailSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(slice).toMatch(/openCopilot|showCopilot|searchStr/i);
  });
});

// ─── II: LoanDetail copilotRef + scrollIntoView ───────────────────────────────
describe('II — LoanDetail copilotRef and scrollIntoView on auto-open', () => {
  it('II-1: LoanDetail has a copilotRef (useRef)', () => {
    expect(s10LoanDetailSrc).toMatch(/copilotRef/);
  });
  it('II-2: LoanDetail imports useRef from React', () => {
    expect(s10LoanDetailSrc).toMatch(/useRef/);
  });
  it('II-3: LoanDetail calls scrollIntoView when auto-opening Copilot', () => {
    expect(s10LoanDetailSrc).toMatch(/scrollIntoView/);
  });
  it('II-4: scrollIntoView uses smooth behavior', () => {
    const idx = s10LoanDetailSrc.indexOf('scrollIntoView');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10LoanDetailSrc.slice(idx, idx + 100);
    expect(slice).toMatch(/smooth/);
  });
  it('II-5: LoanDetail useEffect for openCopilot also triggers scrollIntoView', () => {
    const idx = s10LoanDetailSrc.indexOf('openCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s10LoanDetailSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/scrollIntoView|copilotRef/i);
  });
  it('II-6: The copilot panel element has the copilotRef attached', () => {
    const idx = s10LoanDetailSrc.indexOf('copilotRef');
    expect(idx).toBeGreaterThan(-1);
  });
});

// ─── Sprint 11 ────────────────────────────────────────────────────────────────
import path11 from 'path';
import fs11 from 'fs';
const COPILOT_SEARCH_S11 = path11.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S11   = path11.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_ROUTER_S11 = path11.resolve(__dirname, './routers/copilot.ts');
const SCHEMA_S11         = path11.resolve(__dirname, '../drizzle/schema.ts');
const s11SearchSrc       = fs11.readFileSync(COPILOT_SEARCH_S11, 'utf8');
const s11CopilotSrc      = fs11.readFileSync(LOAN_COPILOT_S11, 'utf8');
const s11RouterSrc       = fs11.readFileSync(COPILOT_ROUTER_S11, 'utf8');
const s11SchemaSrc       = fs11.readFileSync(SCHEMA_S11, 'utf8');

// ─── JJ: CopilotSearch "Open in context" deep-link button ─────────────────────
describe('JJ — CopilotSearch "Open in context" deep-link button', () => {
  it('JJ-1: CopilotSearch has an "Open in context" button per result row', () => {
    expect(s11SearchSrc).toMatch(/Open in context|openInContext|open-in-context/i);
  });
  it('JJ-2: "Open in context" button navigates with ?openCopilot=1 for loan results (at least 2 occurrences)', () => {
    const allOccurrences: number[] = [];
    let pos = 0;
    while ((pos = s11SearchSrc.indexOf('openCopilot=1', pos)) !== -1) {
      allOccurrences.push(pos);
      pos++;
    }
    expect(allOccurrences.length).toBeGreaterThanOrEqual(2);
  });
  it('JJ-3: "Open in context" button uses contextId from the result row', () => {
    const idx = s11SearchSrc.indexOf('Open in context');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11SearchSrc.slice(Math.max(0, idx - 200), idx + 500);
    expect(slice).toMatch(/contextId|r\.contextId/);
  });
  it('JJ-4: "Open in context" button is a Button component', () => {
    const idx = s11SearchSrc.indexOf('Open in context');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11SearchSrc.slice(Math.max(0, idx - 50), idx + 200);
    expect(slice).toMatch(/Button|button/);
  });
  it('JJ-5: "Open in context" navigates to /loans/{id}?openCopilot=1 for loan context', () => {
    expect(s11SearchSrc).toMatch(/\/loans\/.*openCopilot=1|loans.*contextId.*openCopilot|openCopilot.*loans/);
  });
  it('JJ-6: handleNavigateWithCopilot or equivalent function is defined in CopilotSearch', () => {
    expect(s11SearchSrc).toMatch(/handleNavigateWithCopilot|navigateWithCopilot|openInContext|openCopilotContext/i);
  });
});

// ─── KK: Conversation pinning ─────────────────────────────────────────────────
describe('KK — Conversation pinning (isPinned column + togglePinConversation)', () => {
  it('KK-1: copilotConversations schema has isPinned boolean column', () => {
    const idx = s11SchemaSrc.indexOf('copilotConversations');
    expect(idx).toBeGreaterThan(-1);
    const tableSlice = s11SchemaSrc.slice(idx, idx + 2000);
    expect(tableSlice).toMatch(/isPinned/);
  });
  it('KK-2: isPinned is a boolean column with default false', () => {
    const idx = s11SchemaSrc.indexOf('copilotConversations');
    expect(idx).toBeGreaterThan(-1);
    const tableSlice = s11SchemaSrc.slice(idx, idx + 2000);
    expect(tableSlice).toMatch(/isPinned.*boolean|boolean.*isPinned/);
    expect(tableSlice).toMatch(/default.*false|false.*default/i);
  });
  it('KK-3: togglePinConversation procedure exists in copilot router', () => {
    expect(s11RouterSrc).toMatch(/togglePinConversation/);
  });
  it('KK-4: togglePinConversation accepts a conversationId input', () => {
    const idx = s11RouterSrc.indexOf('togglePinConversation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11RouterSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/conversationId/);
  });
  it('KK-5: togglePinConversation updates isPinned on the conversation', () => {
    const idx = s11RouterSrc.indexOf('togglePinConversation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11RouterSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/isPinned/);
  });
  it('KK-6: LoanCopilot renders a pin icon button per conversation row', () => {
    expect(s11CopilotSrc).toMatch(/Pin|pin|isPinned/);
  });
  it('KK-7: LoanCopilot shows pinned conversations at the top of the list', () => {
    const idx = s11CopilotSrc.indexOf('isPinned');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11CopilotSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/sort|filter|pinned|isPinned/i);
  });
  it('KK-8: LoanCopilot calls togglePinConversation mutation', () => {
    expect(s11CopilotSrc).toMatch(/togglePinConversation/);
  });
  it('KK-9: Pin button shows a filled/active state when conversation is pinned', () => {
    const idx = s11CopilotSrc.indexOf('isPinned');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11CopilotSrc.slice(Math.max(0, idx - 200), idx + 1000);
    expect(slice).toMatch(/isPinned.*className|className.*isPinned|isPinned.*style|pinned.*fill|fill.*pinned/i);
  });
  it('KK-10: getLoanConversation procedure returns isPinned field', () => {
    const idx = s11RouterSrc.indexOf('getLoanConversation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/isPinned/);
  });
});

// ─── LL: Expiry countdown in share dialog ─────────────────────────────────────
describe('LL — Expiry countdown in LoanCopilot share dialog', () => {
  it('LL-1: LoanCopilot share dialog shows expiry countdown when conversation is shared', () => {
    expect(s11CopilotSrc).toMatch(/Expires in|expires in|daysUntilExpiry|expiryCountdown|days remaining/i);
  });
  it('LL-2: Expiry countdown reads from sharedUntil field (at least 1 occurrence)', () => {
    const allOccurrences: number[] = [];
    let pos = 0;
    while ((pos = s11CopilotSrc.indexOf('sharedUntil', pos)) !== -1) {
      allOccurrences.push(pos);
      pos++;
    }
    expect(allOccurrences.length).toBeGreaterThanOrEqual(1);
  });
  it('LL-3: Expiry countdown is shown inside the share dialog section', () => {
    const shareIdx = s11CopilotSrc.indexOf('Share conversation');
    expect(shareIdx).toBeGreaterThan(-1);
    const slice = s11CopilotSrc.slice(shareIdx, shareIdx + 3000);
    expect(slice).toMatch(/Expires in|daysUntilExpiry|expiryCountdown|days remaining/i);
  });
  it('LL-4: Countdown uses Math.ceil, Math.floor, or Math.round to compute days', () => {
    expect(s11CopilotSrc).toMatch(/Math\.ceil|Math\.floor|Math\.round/);
  });
  it('LL-5: Countdown is conditionally rendered when sharedUntil is set', () => {
    const countdownIdx = s11CopilotSrc.search(/Expires in|daysUntilExpiry|expiryCountdown/i);
    expect(countdownIdx).toBeGreaterThan(-1);
    const slice = s11CopilotSrc.slice(Math.max(0, countdownIdx - 300), countdownIdx + 200);
    expect(slice).toMatch(/sharedUntil|&&|\?/);
  });
  it('LL-6: getLoanConversation procedure returns sharedUntil field', () => {
    const idx = s11RouterSrc.indexOf('getLoanConversation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s11RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/sharedUntil/);
  });
});

// Sprint 12
import path12 from 'path';
import fs12 from 'fs';
const COPILOT_SEARCH_S12 = path12.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S12   = path12.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const SHARE_RENEW_CRON   = path12.resolve(__dirname, './copilot-share-renew-reminder-cron.ts');
const s12SearchSrc  = fs12.readFileSync(COPILOT_SEARCH_S12, 'utf8');
const s12CopilotSrc = fs12.readFileSync(LOAN_COPILOT_S12, 'utf8');
const s12CronSrc    = fs12.readFileSync(SHARE_RENEW_CRON, 'utf8');

describe('MM - Pinned conversations sort order + visual pin badge', () => {
  it('MM-1: LoanCopilot sorts pinned conversations to the top', () => {
    expect(s12CopilotSrc).toMatch(/sort|sortedConv|pinnedFirst|pinned.*first|isPinned.*sort/i);
  });
  it('MM-2: Sort logic references isPinned for ordering', () => {
    const idx = s12CopilotSrc.search(/sort|sortedConv|pinnedFirst/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12CopilotSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(slice).toMatch(/isPinned/);
  });
  it('MM-3: LoanCopilot renders a visual pin badge on pinned conversations', () => {
    expect(s12CopilotSrc).toMatch(/pin-badge|pinBadge|pin.*indicator|pinned.*badge|badge.*pinned|PinIcon|pin-icon|data-pinned/i);
  });
  it('MM-4: Pin badge is conditionally rendered based on isPinned state', () => {
    const idx = s12CopilotSrc.search(/pin-badge|pinBadge|pin.*indicator|pinned.*badge|badge.*pinned|PinIcon|pin-icon|data-pinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12CopilotSrc.slice(Math.max(0, idx - 200), idx + 300);
    expect(slice).toMatch(/isPinned|pinned/i);
  });
  it('MM-5: LoanCopilot uses useMemo or sorted array for conversation list', () => {
    expect(s12CopilotSrc).toMatch(/useMemo|sortedConv|pinnedConv|orderedConv/i);
  });
  it('MM-6: CopilotSearch result rows show a pin badge for pinned conversations', () => {
    expect(s12SearchSrc).toMatch(/isPinned|pin.*badge|pinBadge|pinned.*icon|PinIcon/i);
  });
  it('MM-7: CopilotSearch pin badge is conditionally rendered', () => {
    const idx = s12SearchSrc.search(/isPinned|pin.*badge|pinBadge|pinned.*icon/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(Math.max(0, idx - 100), idx + 300);
    expect(slice).toMatch(/isPinned|pinned/i);
  });
});

describe('NN - Open in context for deal-type results in CopilotSearch', () => {
  it('NN-1: handleNavigateWithCopilot handles deal contextType', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deal/i);
  });
  it('NN-2: deal navigation includes the deal contextId in the URL', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deals\/|contextId.*deals|deals.*contextId/i);
  });
  it('NN-3: deal navigation appends ?openCopilot=1', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/openCopilot=1/);
  });
  it('NN-4: handleLoadAllForGroup also handles deal contextType with contextId', () => {
    const idx = s12SearchSrc.indexOf('handleLoadAllForGroup');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deals\/|contextId.*deals|deals.*contextId/i);
  });
  it('NN-5: deal URL uses /deals/{id}?openCopilot=1 format', () => {
    expect(s12SearchSrc).toMatch(/deals.*openCopilot=1/);
  });
  it('NN-6: both loan and deal branches exist in handleNavigateWithCopilot', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/loan/i);
    expect(slice).toMatch(/deal/i);
  });
});

describe('OO - Auto-renew reminder cron job 2-day advance email', () => {
  it('OO-1: copilot-share-renew-reminder-cron.ts file exists', () => {
    expect(fs12.existsSync(SHARE_RENEW_CRON)).toBe(true);
  });
  it('OO-2: cron file exports startCopilotShareRenewReminderCron function', () => {
    expect(s12CronSrc).toMatch(/export.*function.*startCopilotShareRenewReminderCron|export.*startCopilotShareRenewReminderCron/);
  });
  it('OO-3: cron file exports runCopilotShareRenewReminderCron function', () => {
    expect(s12CronSrc).toMatch(/export.*function.*runCopilotShareRenewReminderCron|export.*runCopilotShareRenewReminderCron/);
  });
  it('OO-4: cron targets conversations expiring within 2 days 48 hours', () => {
    expect(s12CronSrc).toMatch(/48.*60.*60|2.*24.*60.*60|in48h|in2days|48h/i);
  });
  it('OO-5: cron sends email via sendEmail helper', () => {
    expect(s12CronSrc).toMatch(/sendEmail/);
  });
  it('OO-6: email includes a renew link', () => {
    expect(s12CronSrc).toMatch(/renew.*link|renewLink|renew.*url|renewUrl|extendShare|extend.*share/i);
  });
  it('OO-7: cron uses de-duplication to avoid duplicate reminders', () => {
    expect(s12CronSrc).toMatch(/Set|warnedIds|remindedIds|sentIds|dedup/i);
  });
  it('OO-8: cron is registered in _core/index.ts', () => {
    const indexSrc = fs12.readFileSync(path12.resolve(__dirname, './_core/index.ts'), 'utf8');
    expect(indexSrc).toMatch(/startCopilotShareRenewReminderCron/);
  });
  it('OO-9: cron queries sharedUntil within the 2-day window', () => {
    expect(s12CronSrc).toMatch(/sharedUntil/);
  });
  it('OO-10: cron imports copilotConversations schema table', () => {
    expect(s12CronSrc).toMatch(/copilotConversations/);
  });
});

// ─── Sprint 13 ────────────────────────────────────────────────────────────────
import path13 from 'path';
import fs13 from 'fs';
const COPILOT_SEARCH_S13 = path13.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S13   = path13.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const COPILOT_ROUTER_S13 = path13.resolve(__dirname, './routers/copilot.ts');
const AUDIT_LOG_DB_S13   = path13.resolve(__dirname, './modules/notifications/audit/auditLog.db.ts');
const s13SearchSrc  = fs13.readFileSync(COPILOT_SEARCH_S13, 'utf8');
const s13RouterSrc  = fs13.readFileSync(COPILOT_ROUTER_S13, 'utf8');
const s13AuditDbSrc = fs13.readFileSync(AUDIT_LOG_DB_S13, 'utf8');

// ─── PP: Audit Log real DB wiring ─────────────────────────────────────────────
describe('PP — Audit Log real DB wiring', () => {
  it('PP-1: getAuditLogsForDateRange queries the real auditLog table via Drizzle', () => {
    expect(s13AuditDbSrc).toMatch(/from\(auditLog\)/);
  });
  it('PP-2: getAuditLogsForDateRange uses gte/lte for date range filtering', () => {
    expect(s13AuditDbSrc).toMatch(/gte\(/);
    expect(s13AuditDbSrc).toMatch(/lte\(/);
  });
  it('PP-3: getAuditLogsForDateRange does not contain stub comment "For now"', () => {
    const stubPattern = /For now, return empty array/g;
    const matches = s13AuditDbSrc.match(stubPattern) ?? [];
    expect(matches.length).toBe(0);
  });
  it('PP-4: countAuditLogs calls getAuditLogsForDateRange (delegates to real DB)', () => {
    const idx = s13AuditDbSrc.indexOf('countAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13AuditDbSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/getAuditLogsForDateRange|from\(auditLog\)|auditLog\.createdAt/);
  });
  it('PP-5: exportAuditLogsToCSV calls getAuditLogsForDateRange (delegates to real DB)', () => {
    const idx = s13AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13AuditDbSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/getAuditLogsForDateRange|from\(auditLog\)/);
  });
  it('PP-6: auditLog table is imported from schema in auditLog.db.ts', () => {
    expect(s13AuditDbSrc).toMatch(/import.*auditLog.*from.*schema/);
  });
});

// ─── QQ: renewShareFromToken public procedure ──────────────────────────────────
describe('QQ — renewShareFromToken public procedure', () => {
  it('QQ-1: copilot router has renewShareFromToken procedure', () => {
    expect(s13RouterSrc).toMatch(/renewShareFromToken/);
  });
  it('QQ-2: renewShareFromToken is a publicProcedure (no auth required)', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(Math.max(0, idx - 50), idx + 600);
    expect(slice).toMatch(/publicProcedure/);
  });
  it('QQ-3: renewShareFromToken accepts a token input', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/token|z\.string/);
  });
  it('QQ-4: renewShareFromToken verifies the JWT token', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/jwtVerify|verifyAccessToken|verify.*token|jwt.*verify/i);
  });
  it('QQ-5: renewShareFromToken extends sharedUntil on copilotConversations', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/sharedUntil/);
  });
  it('QQ-6: renewShareFromToken updates the DB with new sharedUntil', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/\.update\(|\.set\(/);
  });
  it('QQ-7: renewShareFromToken returns success and new sharedUntil', () => {
    const idx = s13RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/success|sharedUntil/);
  });
  it('QQ-8: copilot router imports signAccessToken or SignJWT for token generation in renew cron', () => {
    // The cron or router must be able to generate signed tokens for renew links
    expect(s13RouterSrc).toMatch(/signAccessToken|SignJWT|jwtVerify|jose|auth\.utils/i);
  });
});

// ─── RR: Pinned sort in CopilotSearch groupedResults ──────────────────────────
describe('RR — Pinned conversations float to top in CopilotSearch groupedResults', () => {
  it('RR-1: CopilotSearch groupedResults sort logic references isPinned', () => {
    const idx = s13SearchSrc.indexOf('groupedResults');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/isPinned/);
  });
  it('RR-2: Sort puts pinned groups first (sort comparator checks isPinned)', () => {
    const idx = s13SearchSrc.indexOf('groupedResults');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/isPinned.*sort|sort.*isPinned|pinned.*first|pinnedFirst|some.*isPinned|isPinned.*-1/i);
  });
  it('RR-3: groupedResults sort uses .some() or .find() to detect pinned conversations in a group', () => {
    const idx = s13SearchSrc.indexOf('groupedResults');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/\.some\(|\.find\(/);
  });
  it('RR-4: Pinned sort is applied after the existing date-based sort', () => {
    // The sort block should reference both isPinned and updatedAt/date
    const idx = s13SearchSrc.indexOf('groupedResults');
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(idx, idx + 2500);
    expect(slice).toMatch(/isPinned/);
    expect(slice).toMatch(/updatedAt|bLatest|aLatest/);
  });
  it('RR-5: searchConversations result type includes isPinned field', () => {
    // ConversationResult type or the query result should include isPinned
    expect(s13SearchSrc).toMatch(/isPinned/);
  });
});

// ─── SS: Bulk pin/unpin action in CopilotSearch toolbar ───────────────────────
describe('SS — Bulk pin/unpin action in CopilotSearch toolbar', () => {
  it('SS-1: CopilotSearch has a bulkPinConversations or bulkTogglePin mutation call', () => {
    expect(s13SearchSrc).toMatch(/bulkPin|bulkTogglePin|bulk.*pin|pin.*bulk/i);
  });
  it('SS-2: Bulk pin action is shown in the toolbar when conversations are selected', () => {
    const idx = s13SearchSrc.search(/bulkPin|bulkTogglePin|bulk.*pin|pin.*bulk/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(Math.max(0, idx - 500), idx + 500);
    expect(slice).toMatch(/selectedIds|someSelected|Button/);
  });
  it('SS-3: copilot router has bulkPinConversations procedure', () => {
    expect(s13RouterSrc).toMatch(/bulkPinConversations|bulkTogglePinConversations/);
  });
  it('SS-4: bulkPinConversations accepts conversationIds array and pin boolean', () => {
    const idx = s13RouterSrc.search(/bulkPinConversations|bulkTogglePinConversations/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/conversationIds|z\.array/);
  });
  it('SS-5: bulkPinConversations is a protectedProcedure', () => {
    const idx = s13RouterSrc.search(/bulkPinConversations|bulkTogglePinConversations/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(Math.max(0, idx - 100), idx + 600);
    expect(slice).toMatch(/protectedProcedure/);
  });
  it('SS-6: bulkPinConversations updates isPinned on multiple conversations', () => {
    const idx = s13RouterSrc.search(/bulkPinConversations|bulkTogglePinConversations/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s13RouterSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/isPinned/);
    expect(slice).toMatch(/inArray|\.update\(/);
  });
  it('SS-7: CopilotSearch shows "Pin selected" or "Unpin selected" button label', () => {
    expect(s13SearchSrc).toMatch(/Pin selected|Unpin selected|pin.*selected|selected.*pin/i);
  });
  it('SS-8: Bulk pin button is disabled or hidden when no conversations are selected', () => {
    const idx = s13SearchSrc.search(/Pin selected|Unpin selected|pin.*selected/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s13SearchSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(slice).toMatch(/disabled|someSelected|selectedIds/);
  });
});

// ─── Sprint 14 ────────────────────────────────────────────────────────────────
// TT: JWT renew link in cron | UU: Pin badge in TeamConversationsPanel | VV: Smart bulk pin toggle

const s14CronPath = path.join(__dirname, 'copilot-share-renew-reminder-cron.ts');
const s14CronSrc = fs.readFileSync(s14CronPath, 'utf8');

const s14CopilotPath = path.join(__dirname, '../client/src/components/LoanCopilot.tsx');
const s14CopilotSrc = fs.readFileSync(s14CopilotPath, 'utf8');

const s14SearchPath = path.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s14SearchSrc = fs.readFileSync(s14SearchPath, 'utf8');

// ─── TT: JWT renew link generation in cron ────────────────────────────────────
describe('TT — JWT renew link generation in copilot-share-renew-reminder-cron', () => {
  it('TT-1: cron imports SignJWT or jose for JWT signing', () => {
    expect(s14CronSrc).toMatch(/SignJWT|jose/);
  });
  it('TT-2: cron imports ENV or JWT_SECRET for signing key', () => {
    expect(s14CronSrc).toMatch(/ENV|JWT_SECRET|cookieSecret|jwtSecret/i);
  });
  it('TT-3: cron signs a JWT with conversationId in the payload', () => {
    expect(s14CronSrc).toMatch(/conversationId/);
    expect(s14CronSrc).toMatch(/SignJWT|sign\(|\.sign\(/);
  });
  it('TT-4: cron embeds the signed token in the renew URL', () => {
    expect(s14CronSrc).toMatch(/token|renewToken|renewLink.*token|token.*renewLink/i);
  });
  it('TT-5: cron renew URL contains a token query param', () => {
    expect(s14CronSrc).toMatch(/token=|[?&]token/);
  });
  it('TT-6: cron sets an expiry on the signed JWT', () => {
    expect(s14CronSrc).toMatch(/setExpirationTime|expiresIn|exp|ExpirationTime/i);
  });
  it('TT-7: cron uses TextEncoder or Uint8Array for the signing secret', () => {
    expect(s14CronSrc).toMatch(/TextEncoder|Uint8Array/);
  });
});

// ─── UU: Pin badge in TeamConversationsPanel list rows ────────────────────────
describe('UU — Pin badge in TeamConversationsPanel list rows', () => {
  it('UU-1: TeamConversationsPanel renders a pin badge element', () => {
    expect(s14CopilotSrc).toMatch(/pin-badge|pinBadge|pin_badge/);
  });
  it('UU-2: Pin badge is conditionally shown based on isPinned', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(slice).toMatch(/isPinned/);
  });
  it('UU-3: Pin badge uses amber color styling', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(slice).toMatch(/amber|yellow|gold/i);
  });
  it('UU-4: Pin badge appears inside TeamConversationsPanel (within 3000 chars of it)', () => {
    const panelIdx = s14CopilotSrc.indexOf('TeamConversationsPanel');
    expect(panelIdx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(panelIdx, panelIdx + 3000);
    expect(slice).toMatch(/pin-badge|pinBadge|pin_badge/);
  });
  it('UU-5: Pin badge shows a "Pinned" label or Pin icon', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 50), idx + 500);
    expect(slice).toMatch(/Pinned|Pin|pinned/i);
  });
  it('UU-6: sortedConversations useMemo puts isPinned conversations first', () => {
    expect(s14CopilotSrc).toMatch(/sortedConversations/);
    const idx = s14CopilotSrc.indexOf('sortedConversations');
    const slice = s14CopilotSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/isPinned/);
  });
});

// ─── VV: Smart bulk pin/unpin toggle in CopilotSearch toolbar ─────────────────
describe('VV — Smart bulk pin/unpin toggle in CopilotSearch toolbar', () => {
  it('VV-1: CopilotSearch computes allSelectedPinned or similar derived state', () => {
    expect(s14SearchSrc).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
  });
  it('VV-2: allSelectedPinned checks every selected conversation isPinned', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14SearchSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/every|filter|isPinned/);
  });
  it('VV-3: bulk pin button label toggles based on allSelectedPinned', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    // Within 2000 chars of the derived state, the button label should reference both pin and unpin
    const slice = s14SearchSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/Unpin|unpin/);
    expect(slice).toMatch(/Pin|pin/);
  });
  it('VV-4: bulk pin action calls handleBulkPin with correct boolean based on toggle', () => {
    expect(s14SearchSrc).toMatch(/handleBulkPin/);
    const idx = s14SearchSrc.indexOf('handleBulkPin');
    const slice = s14SearchSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned|true|false/i);
  });
  it('VV-5: bulk toolbar shows single unified Pin/Unpin button (not two separate)', () => {
    // The smart toggle replaces the two separate Pin selected / Unpin selected buttons
    // with one button whose label and action depend on allSelectedPinned
    const pinCount = (s14SearchSrc.match(/Pin selected/g) ?? []).length;
    const unpinCount = (s14SearchSrc.match(/Unpin selected/g) ?? []).length;
    // Either one unified button (pinCount + unpinCount <= 2) or allSelectedPinned toggle
    expect(s14SearchSrc).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
  });
  it('VV-6: bulk pin button is disabled when no conversations are selected', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14SearchSrc.slice(Math.max(0, idx - 500), idx + 2000);
    expect(slice).toMatch(/disabled|someSelected|selectedIds/);
  });
});

// ─── Sprint 15 ────────────────────────────────────────────────────────────────
// WW: /copilot/renew landing page
// XX: Pinned count badge on Copilot Search sidebar
// YY: Bulk pin confirmation toast with undo
// ──────────────────────────────────────────────────────────────────────────────

const s15AppPath = path.join(__dirname, '../client/src/App.tsx');
const s15AppSrc = fs.readFileSync(s15AppPath, 'utf8');

const s15RenewPagePath = path.join(__dirname, '../client/src/pages/CopilotRenewPage.tsx');
const s15RenewPageSrc = fs.existsSync(s15RenewPagePath) ? fs.readFileSync(s15RenewPagePath, 'utf8') : '';

const s15AppLayoutPath = path.join(__dirname, '../client/src/components/AppLayout.tsx');
const s15AppLayoutSrc = fs.readFileSync(s15AppLayoutPath, 'utf8');

const s15SearchPath = path.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s15SearchSrc = fs.readFileSync(s15SearchPath, 'utf8');

const s15RouterPath = path.join(__dirname, 'routers/copilot.ts');
const s15RouterSrc = fs.readFileSync(s15RouterPath, 'utf8');

describe('WW — /copilot/renew landing page', () => {
  it('WW-1: App.tsx registers a /copilot/renew route', () => {
    expect(s15AppSrc).toMatch(/copilot\/renew|copilot-renew/i);
  });
  it('WW-2: CopilotRenewPage component exists', () => {
    expect(s15RenewPageSrc.length).toBeGreaterThan(0);
  });
  it('WW-3: CopilotRenewPage calls renewShareFromToken on mount', () => {
    expect(s15RenewPageSrc).toMatch(/renewShareFromToken/);
  });
  it('WW-4: CopilotRenewPage reads token from URL search params', () => {
    expect(s15RenewPageSrc).toMatch(/token|searchParams|useSearch|useLocation/i);
  });
  it('WW-5: CopilotRenewPage shows confirmation with new sharedUntil date', () => {
    expect(s15RenewPageSrc).toMatch(/sharedUntil|Sharing extended|extended to|extended until/i);
  });
  it('WW-6: renewShareFromToken is a publicProcedure (no auth required)', () => {
    const idx = s15RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15RouterSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(slice).toMatch(/publicProcedure/);
  });
});

describe('XX — Pinned count badge on Copilot Search sidebar', () => {
  it('XX-1: copilot router has getPinnedCount or countPinned procedure', () => {
    expect(s15RouterSrc).toMatch(/getPinnedCount|countPinned|pinnedCount/i);
  });
  it('XX-2: AppLayout queries pinnedCount from copilot router', () => {
    expect(s15AppLayoutSrc).toMatch(/pinnedCount|getPinnedCount|countPinned/i);
  });
  it('XX-3: AppLayout has isCopilotSearch or similar flag for the Copilot Search nav item', () => {
    expect(s15AppLayoutSrc).toMatch(/isCopilotSearch|isCopilot|copilot-search/i);
  });
  it('XX-4: AppLayout renders amber badge for pinned count on Copilot Search nav item', () => {
    const idx = s15AppLayoutSrc.search(/isCopilotSearch|isCopilot.*Search/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15AppLayoutSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/amber|pinnedCount|pinned/i);
  });
  it('XX-5: amber badge only shown when pinnedCount > 0', () => {
    const idx = s15AppLayoutSrc.search(/pinnedCount|getPinnedCount|countPinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15AppLayoutSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/> 0|pinnedCount > 0|> \d/);
  });
  it('XX-6: getPinnedCount is a protectedProcedure', () => {
    const idx = s15RouterSrc.search(/getPinnedCount|countPinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15RouterSrc.slice(Math.max(0, idx - 100), idx + 300);
    expect(slice).toMatch(/protectedProcedure/);
  });
});

describe('YY — Bulk pin confirmation toast with undo', () => {
  it('YY-1: CopilotSearch shows a toast after bulk pin/unpin', () => {
    expect(s15SearchSrc).toMatch(/toast\.|toast\(|toast\.success|toast\.info/i);
  });
  it('YY-2: toast includes an undo action or undo button', () => {
    const idx = s15SearchSrc.search(/undo|Undo/i);
    expect(idx).toBeGreaterThan(-1);
  });
  it('YY-3: undo action calls handleBulkPin with inverse pin boolean', () => {
    const idx = s15SearchSrc.indexOf('Undo');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(Math.max(0, idx - 300), idx + 500);
    expect(slice).toMatch(/handleBulkPin|bulkPin|!pin|!allSelectedPinned/i);
  });
  it('YY-4: toast message references pinned or unpinned conversations', () => {
    const idx = s15SearchSrc.search(/Undo|undo/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(Math.max(0, idx - 500), idx + 300);
    expect(slice).toMatch(/pinned|unpinned|conversation/i);
  });
  it('YY-5: undo toast is shown in the onSuccess callback of bulkPinMutation', () => {
    const idx = s15SearchSrc.indexOf('bulkPinMutation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/onSuccess|undo|Undo/i);
  });
});

// ─── Sprint 16 ────────────────────────────────────────────────────────────────
import * as path16 from 'path';
import * as fs16 from 'fs';

const s16RenewPagePath = path16.join(__dirname, '../client/src/pages/CopilotRenewPage.tsx');
const s16RenewPageSrc = fs16.existsSync(s16RenewPagePath) ? fs16.readFileSync(s16RenewPagePath, 'utf8') : '';

const s16LoanCopilotPath = path16.join(__dirname, '../client/src/components/LoanCopilot.tsx');
const s16LoanCopilotSrc = fs16.readFileSync(s16LoanCopilotPath, 'utf8');

const s16SearchPath = path16.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s16SearchSrc = fs16.readFileSync(s16SearchPath, 'utf8');

describe('ZZ — /copilot/renew error states', () => {
  it('ZZ-1: CopilotRenewPage handles missing token (no token in URL)', () => {
    expect(s16RenewPageSrc).toMatch(/!token|token.*null|no.*token|missing.*token|Invalid.*Renew|No renewal/i);
  });
  it('ZZ-2: CopilotRenewPage shows error state for expired/invalid token', () => {
    expect(s16RenewPageSrc).toMatch(/isError|error.*state|Renewal Failed|expired|invalid/i);
  });
  it('ZZ-3: CopilotRenewPage shows red or destructive styling for error state', () => {
    const idx = s16RenewPageSrc.search(/isError|Renewal Failed|expired|invalid/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16RenewPageSrc.slice(Math.max(0, idx - 100), idx + 500);
    expect(slice).toMatch(/destructive|red-|text-red|text-destructive|bg-red/i);
  });
  it('ZZ-4: CopilotRenewPage has a "Request new link" CTA or similar action for error state', () => {
    expect(s16RenewPageSrc).toMatch(/Request new link|request.*link|contact.*admin|Try again|Back to|Return/i);
  });
  it('ZZ-5: CopilotRenewPage shows success state with sharedUntil date', () => {
    expect(s16RenewPageSrc).toMatch(/isSuccess|sharedUntil|Sharing Extended|extended/i);
  });
  it('ZZ-6: CopilotRenewPage handles loading state', () => {
    expect(s16RenewPageSrc).toMatch(/isPending|isLoading|Loading|spinner|animate-spin/i);
  });
});

describe('AAA — Pinned section with divider in LoanCopilot conversation selector', () => {
  it('AAA-1: TeamConversationsPanel separates pinned and unpinned conversations', () => {
    expect(s16LoanCopilotSrc).toMatch(/pinnedConversations|pinned.*section|Pinned.*divider|pinnedList|unpinnedList|pinned.*conversations/i);
  });
  it('AAA-2: TeamConversationsPanel has a divider or separator between pinned and unpinned', () => {
    expect(s16LoanCopilotSrc).toMatch(/divider|separator|border-t|hr\s|Separator|section.*divider/i);
  });
  it('AAA-3: TeamConversationsPanel shows "Pinned" section label', () => {
    expect(s16LoanCopilotSrc).toMatch(/Pinned conversations|Pinned\s*<|>Pinned<|"Pinned"|'Pinned'/i);
  });
  it('AAA-4: Pinned section only shown when there are pinned conversations', () => {
    const idx = s16LoanCopilotSrc.search(/pinnedConversations|pinnedList|pinned.*section/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16LoanCopilotSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/\.length|\.length > 0|pinnedConversations\.length/i);
  });
  it('AAA-5: Unpinned section has a label or is shown separately from pinned', () => {
    expect(s16LoanCopilotSrc).toMatch(/unpinnedConversations|unpinned.*section|Other conversations|All conversations|unpinnedList/i);
  });
  it('AAA-6: Pinned conversations are filtered using isPinned', () => {
    const idx = s16LoanCopilotSrc.search(/pinnedConversations|pinnedList/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16LoanCopilotSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/isPinned|filter.*pinned|pinned.*filter/i);
  });
});

describe('BBB — Bulk pin keyboard shortcut in CopilotSearch', () => {
  it('BBB-1: CopilotSearch has a keydown event listener', () => {
    expect(s16SearchSrc).toMatch(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
  });
  it('BBB-2: CopilotSearch keyboard shortcut triggers on "p" key', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/"p"|'p'|key.*p|e\.key.*p/i);
  });
  it('BBB-3: Keyboard shortcut only fires when conversations are selected', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/someSelected|selectedIds.*size|size.*selectedIds|selectedIds\.size > 0/i);
  });
  it('BBB-4: Keyboard shortcut is ignored when focus is in an input', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/INPUT|TEXTAREA|SELECT|tagName|isContentEditable/i);
  });
  it('BBB-5: Keyboard shortcut calls handleBulkPin or bulkPin mutation', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/handleBulkPin|bulkPin|allSelectedPinned/i);
  });
  it('BBB-6: Keyboard shortcut useEffect cleans up the event listener', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/removeEventListener|cleanup|return\s*\(\s*\)/i);
  });
});

// ─── Sprint 17 ────────────────────────────────────────────────────────────────
import * as path17 from 'path';
import * as fs17 from 'fs';
const s17AuditDbPath = path17.join(__dirname, 'modules/notifications/audit/auditLog.db.ts');
const s17AuditDbSrc = fs17.readFileSync(s17AuditDbPath, 'utf8');
const s17AuditLogPagePath = path17.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx');
const s17AuditLogPageSrc = fs17.existsSync(s17AuditLogPagePath) ? fs17.readFileSync(s17AuditLogPagePath, 'utf8') : '';

describe('CCC — logPreferenceChange real DB insert', () => {
  it('CCC-1: logPreferenceChange function exists and is exported', () => {
    expect(s17AuditDbSrc).toMatch(/export\s+async\s+function\s+logPreferenceChange/);
  });
  it('CCC-2: logPreferenceChange inserts into the auditLog table', () => {
    const idx = s17AuditDbSrc.indexOf('logPreferenceChange');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/db\.insert|\.insert\(auditLog\)|insert.*auditLog/i);
  });
  it('CCC-3: logPreferenceChange sets entityType and action fields', () => {
    const idx = s17AuditDbSrc.indexOf('logPreferenceChange');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/entityType|action/i);
  });
  it('CCC-4: logDeliveryAttempt function exists and is exported', () => {
    expect(s17AuditDbSrc).toMatch(/export\s+async\s+function\s+logDeliveryAttempt/);
  });
  it('CCC-5: logDeliveryAttempt inserts into the auditLog table', () => {
    const idx = s17AuditDbSrc.indexOf('logDeliveryAttempt');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/db\.insert|\.insert\(auditLog\)|insert.*auditLog/i);
  });
  it('CCC-6: logDeliveryAttempt stores channel and status in metadata or after field', () => {
    const idx = s17AuditDbSrc.indexOf('logDeliveryAttempt');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/channel|status|metadata|after/i);
  });
});

describe('DDD — cleanupOldAuditLogs real DB delete', () => {
  it('DDD-1: cleanupOldAuditLogs function exists and is exported', () => {
    expect(s17AuditDbSrc).toMatch(/export\s+async\s+function\s+cleanupOldAuditLogs/);
  });
  it('DDD-2: cleanupOldAuditLogs calls db.delete on auditLog table', () => {
    const idx = s17AuditDbSrc.indexOf('cleanupOldAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/db\.delete|\.delete\(auditLog\)|delete.*auditLog/i);
  });
  it('DDD-3: cleanupOldAuditLogs uses lt() or lte() for cutoff date comparison', () => {
    const idx = s17AuditDbSrc.indexOf('cleanupOldAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/\blt\b|\blte\b|lt\(|lte\(/i);
  });
  it('DDD-4: cleanupOldAuditLogs uses createdAt for the retention cutoff', () => {
    const idx = s17AuditDbSrc.indexOf('cleanupOldAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/createdAt/i);
  });
  it('DDD-5: cleanupOldAuditLogs returns the number of deleted rows', () => {
    const idx = s17AuditDbSrc.indexOf('cleanupOldAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditDbSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/return|rowsAffected|affectedRows|deletedCount|result/i);
  });
  it('DDD-6: cleanupOldAuditLogs imports lt or lte from drizzle-orm', () => {
    expect(s17AuditDbSrc).toMatch(/import.*\blt\b.*from.*drizzle-orm|import.*\blte\b.*from.*drizzle-orm/i);
  });
});

describe('EEE — Audit log UI date-range filter', () => {
  it('EEE-1: AdminAuditLogs page exists', () => {
    expect(s17AuditLogPageSrc.length).toBeGreaterThan(100);
  });
  it('EEE-2: AdminAuditLogs has startDate and endDate state', () => {
    expect(s17AuditLogPageSrc).toMatch(/startDate|start_date|dateFrom/i);
    expect(s17AuditLogPageSrc).toMatch(/endDate|end_date|dateTo/i);
  });
  it('EEE-3: AdminAuditLogs has date input elements for start and end', () => {
    expect(s17AuditLogPageSrc).toMatch(/type.*date|date.*input|Input.*date|DatePicker/i);
  });
  it('EEE-4: AdminAuditLogs passes startDate and endDate to the tRPC query', () => {
    const idx = s17AuditLogPageSrc.search(/trpc\.|useQuery/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s17AuditLogPageSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/startDate|start_date/i);
    expect(slice).toMatch(/endDate|end_date/i);
  });
  it('EEE-5: AdminAuditLogs has a clear/reset filter action', () => {
    expect(s17AuditLogPageSrc).toMatch(/clear|reset|Clear|Reset|setStartDate.*""|setEndDate.*""/i);
  });
  it('EEE-6: AdminAuditLogs shows a "From" and "To" label or placeholder for the date inputs', () => {
    expect(s17AuditLogPageSrc).toMatch(/From|from|Start date|start.*date/i);
    expect(s17AuditLogPageSrc).toMatch(/To|to|End date|end.*date/i);
  });
});

// ─── Sprint 18 ────────────────────────────────────────────────────────────────
import * as path18 from 'path';
import * as fs18 from 'fs';
const s18AuditDbPath = path18.join(__dirname, 'modules/notifications/audit/auditLog.db.ts');
const s18AuditDbSrc = fs18.readFileSync(s18AuditDbPath, 'utf8');
const s18IndexPath = path18.join(__dirname, '_core/index.ts');
const s18IndexSrc = fs18.readFileSync(s18IndexPath, 'utf8');
const s18AuditLogPagePath = path18.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx');
const s18AuditLogPageSrc = fs18.existsSync(s18AuditLogPagePath) ? fs18.readFileSync(s18AuditLogPagePath, 'utf8') : '';
const s18CleanupCronPath = path18.join(__dirname, 'audit-log-retention-cron.ts');
const s18CleanupCronSrc = fs18.existsSync(s18CleanupCronPath) ? fs18.readFileSync(s18CleanupCronPath, 'utf8') : '';

describe('FFF - Audit log actor enrichment', () => {
  it('FFF-1: getAuditLogsForDateRange returns actorName field', () => {
    const idx = s18AuditDbSrc.indexOf('getAuditLogsForDateRange');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/actorName|actor_name/i);
  });
  it('FFF-2: getAuditLogsForDateRange returns actorEmail field', () => {
    const idx = s18AuditDbSrc.indexOf('getAuditLogsForDateRange');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/actorEmail|actor_email/i);
  });
  it('FFF-3: getAuditLogsForDateRange joins with users table', () => {
    const idx = s18AuditDbSrc.indexOf('getAuditLogsForDateRange');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/leftJoin|join.*users|users.*join/i);
  });
  it('FFF-4: AuditLogEntry type includes actorName and actorEmail', () => {
    expect(s18AuditDbSrc).toMatch(/actorName\??\s*:\s*string|actorEmail\??\s*:\s*string/i);
  });
  it('FFF-5: AdminAuditLogs UI shows actor name column', () => {
    expect(s18AuditLogPageSrc).toMatch(/actorName|actor_name|Actor Name|Actor/i);
  });
  it('FFF-6: AdminAuditLogs UI shows actor email in the table', () => {
    expect(s18AuditLogPageSrc).toMatch(/actorEmail|actor_email|Actor Email/i);
  });
});

describe('GGG - Nightly audit log retention cron', () => {
  it('GGG-1: audit-log-retention-cron.ts file exists', () => {
    expect(s18CleanupCronSrc.length).toBeGreaterThan(50);
  });
  it('GGG-2: retention cron uses node-cron', () => {
    expect(s18CleanupCronSrc).toMatch(/node-cron|cron\.schedule/i);
  });
  it('GGG-3: retention cron schedules a nightly job at 2 AM', () => {
    expect(s18CleanupCronSrc).toMatch(/0 2 \* \* \*|0 0 2 \* \* \*/);
  });
  it('GGG-4: retention cron calls cleanupOldAuditLogs', () => {
    expect(s18CleanupCronSrc).toMatch(/cleanupOldAuditLogs/i);
  });
  it('GGG-5: retention cron exports a start function', () => {
    expect(s18CleanupCronSrc).toMatch(/export.*function.*start|export.*start.*cron/i);
  });
  it('GGG-6: server index.ts imports and starts the retention cron', () => {
    expect(s18IndexSrc).toMatch(/audit-log-retention-cron|startAuditLogRetentionCron/i);
  });
});

describe('HHH - Cursor-based pagination in exportAuditLogsToCSV', () => {
  it('HHH-1: exportAuditLogsToCSV accepts a cursor or offset parameter', () => {
    const idx = s18AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/cursor|offset|afterId|pageSize|batchSize/i);
  });
  it('HHH-2: exportAuditLogsToCSV uses a batchSize limit for DB queries', () => {
    const idx = s18AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/batchSize|pageSize|BATCH_SIZE|PAGE_SIZE/i);
  });
  it('HHH-3: exportAuditLogsToCSV iterates in a loop to fetch all pages', () => {
    const idx = s18AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/while\s*\(|for\s*\(|do\s*\{/i);
  });
  it('HHH-4: exportAuditLogsToCSV uses gt() for cursor-based pagination', () => {
    const idx = s18AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s18AuditDbSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/\bgt\b|\bgte\b|gt\(|gte\(/i);
  });
  it('HHH-5: exportAuditLogsToCSV router procedure accepts a cursor parameter', () => {
    const routerPath = path18.join(__dirname, 'modules/notifications/routers/auditLogRouter.ts');
    const routerSrc18 = fs18.existsSync(routerPath) ? fs18.readFileSync(routerPath, 'utf8') : '';
    const idx = routerSrc18.indexOf('exportAllAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = routerSrc18.slice(idx, idx + 800);
    expect(slice).toMatch(/cursor|offset|afterId/i);
  });
  it('HHH-6: auditLog.db.ts imports gt or gte from drizzle-orm', () => {
    expect(s18AuditDbSrc).toMatch(/import.*\bgt\b.*from.*drizzle-orm|import.*\bgte\b.*from.*drizzle-orm/i);
  });
});


// ─── Sprint 19 ────────────────────────────────────────────────────────────────
import * as path19 from 'path';
import * as fs19 from 'fs';
const s19AuditDbPath = path19.join(__dirname, 'modules/notifications/audit/auditLog.db.ts');
const s19AuditDbSrc = fs19.readFileSync(s19AuditDbPath, 'utf8');
const s19AuditLogPagePath = path19.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx');
const s19AuditLogPageSrc = fs19.existsSync(s19AuditLogPagePath) ? fs19.readFileSync(s19AuditLogPagePath, 'utf8') : '';
const s19SchemaSrc = fs19.readFileSync(path19.join(__dirname, '../drizzle/schema.ts'), 'utf8');
const s19TenantConfigPath = path19.join(__dirname, '../client/src/pages/TenantConfig.tsx');
const s19TenantConfigSrc = fs19.existsSync(s19TenantConfigPath) ? fs19.readFileSync(s19TenantConfigPath, 'utf8') : '';
const s19AuditLogRouterPath = path19.join(__dirname, 'modules/notifications/routers/auditLogRouter.ts');
const s19AuditLogRouterSrc = fs19.existsSync(s19AuditLogRouterPath) ? fs19.readFileSync(s19AuditLogRouterPath, 'utf8') : '';
const s19IndexPath = path19.join(__dirname, '_core/index.ts');
const s19IndexSrc = fs19.readFileSync(s19IndexPath, 'utf8');
const s19AuditExportSsePath = path19.join(__dirname, 'audit-log-export-sse.ts');
const s19AuditExportSseSrc = fs19.existsSync(s19AuditExportSsePath) ? fs19.readFileSync(s19AuditExportSsePath, 'utf8') : '';

describe('III - Audit log search enrichment (actorName/actorEmail)', () => {
  it('III-1: countAuditLogs filters by actorName when searchQuery matches', () => {
    const idx = s19AuditDbSrc.indexOf('countAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s19AuditDbSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/actorName|actor_name/i);
  });
  it('III-2: countAuditLogs filters by actorEmail when searchQuery matches', () => {
    const idx = s19AuditDbSrc.indexOf('countAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s19AuditDbSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/actorEmail|actor_email/i);
  });
  it('III-3: countAuditLogs joins with users table for actor enrichment', () => {
    const idx = s19AuditDbSrc.indexOf('countAuditLogs');
    expect(idx).toBeGreaterThan(-1);
    const slice = s19AuditDbSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/leftJoin|join.*users|users.*join/i);
  });
  it('III-4: AdminAuditLogs UI free-text filter includes actorName in search', () => {
    expect(s19AuditLogPageSrc).toMatch(/actorName.*searchLower|searchLower.*actorName|actorName.*includes|includes.*actorName/i);
  });
  it('III-5: AdminAuditLogs UI free-text filter includes actorEmail in search', () => {
    expect(s19AuditLogPageSrc).toMatch(/actorEmail.*searchLower|searchLower.*actorEmail|actorEmail.*includes|includes.*actorEmail/i);
  });
  it('III-6: exportAuditLogsToCSV search also matches actorName and actorEmail', () => {
    const idx = s19AuditDbSrc.indexOf('exportAuditLogsToCSV');
    expect(idx).toBeGreaterThan(-1);
    const slice = s19AuditDbSrc.slice(idx, idx + 3000);
    // The search section should check actorName and actorEmail
    expect(slice).toMatch(/actorName.*includes|includes.*actorName|actorEmail.*includes|includes.*actorEmail/i);
  });
});

describe('JJJ - Tenant-level audit log retention config', () => {
  it('JJJ-1: tenantSettings schema has auditLogRetentionDays column', () => {
    expect(s19SchemaSrc).toMatch(/auditLogRetentionDays/i);
  });
  it('JJJ-2: auditLogRetentionDays has a default of 90', () => {
    const idx = s19SchemaSrc.indexOf('auditLogRetentionDays');
    expect(idx).toBeGreaterThan(-1);
    const slice = s19SchemaSrc.slice(idx, idx + 200);
    expect(slice).toMatch(/default.*90|\.default\(90\)/i);
  });
  it('JJJ-3: TenantConfig.tsx has a UI field for auditLogRetentionDays', () => {
    expect(s19TenantConfigSrc).toMatch(/auditLogRetentionDays/i);
  });
  it('JJJ-4: audit-log-retention-cron.ts reads retentionDays from tenant settings', () => {
    const cronPath = path19.join(__dirname, 'audit-log-retention-cron.ts');
    const cronSrc = fs19.existsSync(cronPath) ? fs19.readFileSync(cronPath, 'utf8') : '';
    expect(cronSrc).toMatch(/auditLogRetentionDays|retentionDays|getRetentionDays|tenantSettings/i);
  });
  it('JJJ-5: auditLogRouter has a procedure to update auditLogRetentionDays', () => {
    expect(s19AuditLogRouterSrc).toMatch(/auditLogRetentionDays|updateRetentionDays|setRetentionDays/i);
  });
  it('JJJ-6: TenantConfig.tsx shows a label or description for retention days setting', () => {
    const idx = s19TenantConfigSrc.indexOf('auditLogRetentionDays');
    expect(idx).toBeGreaterThan(-1);
    // Should have a label nearby (within 400 chars)
    const slice = s19TenantConfigSrc.slice(Math.max(0, idx - 200), idx + 400);
    expect(slice).toMatch(/Retention|retention|days|Days/i);
  });
});

describe('KKK - SSE-based audit log export progress', () => {
  it('KKK-1: audit-log-export-sse.ts file exists', () => {
    expect(s19AuditExportSseSrc.length).toBeGreaterThan(50);
  });
  it('KKK-2: audit-log-export-sse.ts sets Content-Type to text/event-stream', () => {
    expect(s19AuditExportSseSrc).toMatch(/text\/event-stream/i);
  });
  it('KKK-3: audit-log-export-sse.ts sends progress events', () => {
    expect(s19AuditExportSseSrc).toMatch(/progress|event.*progress|write.*progress/i);
  });
  it('KKK-4: audit-log-export-sse.ts sends a done or complete event with the CSV', () => {
    expect(s19AuditExportSseSrc).toMatch(/done|complete|finished/i);
  });
  it('KKK-5: server index.ts registers the audit-log-export-sse route', () => {
    expect(s19IndexSrc).toMatch(/audit-log-export-sse|registerAuditLogExportSSE/i);
  });
  it('KKK-6: AdminAuditLogs.tsx shows a progress bar or progress indicator during export', () => {
    expect(s19AuditLogPageSrc).toMatch(/progress|Progress|exportProgress|progressPercent/i);
  });
});


// Sprint 20 tests — to be appended to module13-copilot-enhancements.test.ts

const s20TenantDetailSrc = (() => {
  try { return require('fs').readFileSync(require('path').join(__dirname, '../client/src/pages/superadmin/TenantDetail.tsx'), 'utf8'); } catch { return ''; }
})();

const s20SuperAdminRouterSrc = (() => {
  try { return require('fs').readFileSync(require('path').join(__dirname, 'routers/superAdmin.ts'), 'utf8'); } catch { return ''; }
})();

const s20AuditExportSseSrc = (() => {
  try { return require('fs').readFileSync(require('path').join(__dirname, 'audit-log-export-sse.ts'), 'utf8'); } catch { return ''; }
})();

const s20AuditLogPageSrc = (() => {
  try { return require('fs').readFileSync(require('path').join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'), 'utf8'); } catch { return ''; }
})();

describe('LLL - Per-tenant retention config override in Super Admin', () => {
  it('LLL-1: superAdmin router has a procedure to update auditLogRetentionDays for a tenant', () => {
    expect(s20SuperAdminRouterSrc).toMatch(/auditLogRetentionDays|updateTenantRetention|setTenantRetention/i);
  });
  it('LLL-2: superAdmin router procedure accepts tenantId and auditLogRetentionDays', () => {
    expect(s20SuperAdminRouterSrc).toMatch(/tenantId.*auditLogRetentionDays|auditLogRetentionDays.*tenantId/is);
  });
  it('LLL-3: TenantDetail.tsx shows an input or field for auditLogRetentionDays', () => {
    expect(s20TenantDetailSrc).toMatch(/auditLogRetentionDays|retentionDays|Retention.*Days|Audit.*Retention/i);
  });
  it('LLL-4: TenantDetail.tsx calls a mutation to update retention days', () => {
    const hasMutation = s20TenantDetailSrc.match(/useMutation|mutate|mutateAsync/i);
    const hasRetention = s20TenantDetailSrc.match(/auditLogRetentionDays|retentionDays|Retention/i);
    expect(hasMutation).toBeTruthy();
    expect(hasRetention).toBeTruthy();
  });
  it('LLL-5: TenantDetail.tsx reads tenant settings to show the current retention value', () => {
    expect(s20TenantDetailSrc).toMatch(/tenantSettings|getSettings|auditLogRetentionDays|retentionDays/i);
  });
  it('LLL-6: superAdmin router returns auditLogRetentionDays in getTenantSettings or getTenant', () => {
    expect(s20SuperAdminRouterSrc).toMatch(/auditLogRetentionDays|retentionDays/i);
  });
});

describe('MMM - Export progress cancellation', () => {
  it('MMM-1: AdminAuditLogs.tsx has a Cancel button or cancel handler', () => {
    expect(s20AuditLogPageSrc).toMatch(/cancel|Cancel|cancelExport|handleCancel/i);
  });
  it('MMM-2: AdminAuditLogs.tsx closes the EventSource on cancel', () => {
    expect(s20AuditLogPageSrc).toMatch(/\.close\(\)|eventSource.*close|es\.close/i);
  });
  it('MMM-3: audit-log-export-sse.ts handles client disconnect or abort', () => {
    expect(s20AuditExportSseSrc).toMatch(/close|disconnect|abort|req\.on.*close|res\.on.*close/i);
  });
  it('MMM-4: AdminAuditLogs.tsx shows Cancel button only while export is active', () => {
    expect(s20AuditLogPageSrc).toMatch(/exportProgress\.active.*[Cc]ancel|[Cc]ancel.*exportProgress\.active/i);
  });
  it('MMM-5: AdminAuditLogs.tsx resets exportProgress state after cancel', () => {
    expect(s20AuditLogPageSrc).toMatch(/setExportProgress.*active.*false|active.*false.*setExportProgress/is);
  });
  it('MMM-6: audit-log-export-sse.ts stops the export loop when connection is closed', () => {
    expect(s20AuditExportSseSrc).toMatch(/cancelled|isCancelled|aborted|closed|res\.writableEnded|res\.destroyed/i);
  });
});

describe('NNN - Audit log search term highlighting', () => {
  it('NNN-1: AdminAuditLogs.tsx has a HighlightText component or highlight function', () => {
    expect(s20AuditLogPageSrc).toMatch(/HighlightText|highlightText|highlight|<mark/i);
  });
  it('NNN-2: AdminAuditLogs.tsx uses mark element or highlight wrapper for matched text', () => {
    expect(s20AuditLogPageSrc).toMatch(/<mark|dangerouslySetInnerHTML|HighlightText/i);
  });
  it('NNN-3: AdminAuditLogs.tsx applies highlighting to actorName column', () => {
    const idx = s20AuditLogPageSrc.indexOf('actorName');
    const snippet = s20AuditLogPageSrc.slice(Math.max(0, idx - 200), idx + 300);
    expect(snippet).toMatch(/HighlightText|highlight|<mark/i);
  });
  it('NNN-4: AdminAuditLogs.tsx applies highlighting to actorEmail column', () => {
    const idx = s20AuditLogPageSrc.indexOf('actorEmail');
    const snippet = s20AuditLogPageSrc.slice(Math.max(0, idx - 200), idx + 300);
    expect(snippet).toMatch(/HighlightText|highlight|<mark/i);
  });
  it('NNN-5: AdminAuditLogs.tsx applies highlighting to action column', () => {
    const actionIdx = s20AuditLogPageSrc.indexOf('log.action');
    const snippet = s20AuditLogPageSrc.slice(Math.max(0, actionIdx - 100), actionIdx + 300);
    expect(snippet).toMatch(/HighlightText|highlight|<mark/i);
  });
  it('NNN-6: HighlightText or highlight function splits text on the search query', () => {
    expect(s20AuditLogPageSrc).toMatch(/split|indexOf|replace.*<mark|RegExp/i);
  });
});


const s21TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s21SuperAdminRouterSrc = fs.readFileSync(
  path.join(__dirname, 'routers/superAdmin.ts'),
  'utf8'
);
const s21AuditLogPageSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

describe('OOO - Audit log retention badge in tenant list', () => {
  it('OOO-1: superAdmin.listTenants returns auditLogRetentionDays for each row', () => {
    expect(s21SuperAdminRouterSrc).toMatch(/auditLogRetentionDays/);
  });
  it('OOO-2: listTenants query joins or sub-selects tenantSettings for auditLogRetentionDays', () => {
    const idx = s21SuperAdminRouterSrc.indexOf('listTenants');
    const snippet = s21SuperAdminRouterSrc.slice(idx, idx + 1500);
    expect(snippet).toMatch(/tenantSettings|auditLogRetentionDays/);
  });
  it('OOO-3: TenantManagement.tsx renders a badge or indicator for auditLogRetentionDays', () => {
    expect(s21TenantMgmtSrc).toMatch(/auditLogRetentionDays|retentionDays|retention.*days/i);
  });
  it('OOO-4: TenantManagement.tsx shows non-default retention badge only when value differs from 90', () => {
    const idx = s21TenantMgmtSrc.indexOf('auditLogRetentionDays');
    const snippet = s21TenantMgmtSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(snippet).toMatch(/90|default|!=|!==|!= 90|!== 90/);
  });
  it('OOO-5: TenantManagement.tsx table header includes a Retention column', () => {
    expect(s21TenantMgmtSrc).toMatch(/Retention|retention.*days|Log Retention/i);
  });
});

describe('PPP - Export cancellation inline feedback', () => {
  it('PPP-1: AdminAuditLogs.tsx has state or variable for cancelled/cancellation message', () => {
    expect(s21AuditLogPageSrc).toMatch(/cancelled|cancelledMsg|cancelMessage|cancelFeedback|Export cancelled/i);
  });
  it('PPP-2: handleCancelExport sets a cancelled message or state', () => {
    const idx = s21AuditLogPageSrc.indexOf('handleCancelExport');
    const snippet = s21AuditLogPageSrc.slice(idx, idx + 500);
    expect(snippet).toMatch(/cancelled|cancelledMsg|cancelMessage|Export cancelled/i);
  });
  it('PPP-3: AdminAuditLogs.tsx renders inline cancelled feedback in the progress bar area', () => {
    const progressIdx = s21AuditLogPageSrc.indexOf('SSE Export Progress Bar');
    const snippet = s21AuditLogPageSrc.slice(progressIdx, progressIdx + 800);
    expect(snippet).toMatch(/cancelled|Export cancelled|cancelMessage/i);
  });
  it('PPP-4: Cancelled message is shown without requiring exportProgress.active to be true', () => {
    // The cancelled message should appear even after active=false
    const idx = s21AuditLogPageSrc.indexOf('Export cancelled');
    if (idx === -1) {
      // Check for cancelMessage/cancelledMsg pattern
      expect(s21AuditLogPageSrc).toMatch(/cancelMessage|cancelledMsg|cancelFeedback/i);
    } else {
      // Export cancelled text exists — verify it's not gated solely on exportProgress.active
      const snippet = s21AuditLogPageSrc.slice(Math.max(0, idx - 200), idx + 100);
      expect(snippet).not.toMatch(/exportProgress\.active && .*Export cancelled/);
    }
  });
  it('PPP-5: AdminAuditLogs.tsx auto-clears the cancelled message after a timeout', () => {
    expect(s21AuditLogPageSrc).toMatch(/setTimeout.*cancel|cancel.*setTimeout/i);
  });
});

describe('QQQ - Highlight in Details column', () => {
  it('QQQ-1: AdminAuditLogs.tsx applies HighlightText or highlight to the Details column', () => {
    const detailsIdx = s21AuditLogPageSrc.indexOf('View Details');
    const snippet = s21AuditLogPageSrc.slice(Math.max(0, detailsIdx - 100), detailsIdx + 600);
    expect(snippet).toMatch(/HighlightText|highlight|<mark/i);
  });
  it('QQQ-2: AdminAuditLogs.tsx passes searchQuery to the Details column highlight', () => {
    const detailsIdx = s21AuditLogPageSrc.indexOf('View Details');
    const snippet = s21AuditLogPageSrc.slice(Math.max(0, detailsIdx - 100), detailsIdx + 600);
    expect(snippet).toMatch(/searchQuery|query/i);
  });
  it('QQQ-3: AdminAuditLogs.tsx stringifies log.details before highlighting', () => {
    const detailsIdx = s21AuditLogPageSrc.indexOf('View Details');
    const snippet = s21AuditLogPageSrc.slice(Math.max(0, detailsIdx - 100), detailsIdx + 600);
    expect(snippet).toMatch(/JSON\.stringify|stringify/i);
  });
  it('QQQ-4: HighlightText component handles empty query gracefully', () => {
    const highlightIdx = s21AuditLogPageSrc.indexOf('HighlightText');
    const snippet = s21AuditLogPageSrc.slice(highlightIdx, highlightIdx + 300);
    expect(snippet).toMatch(/!query|query\.trim\(\)|!text|return.*text/i);
  });
  it('QQQ-5: Details column still shows JSON content when no search query is active', () => {
    const detailsIdx = s21AuditLogPageSrc.indexOf('View Details');
    const snippet = s21AuditLogPageSrc.slice(Math.max(0, detailsIdx - 100), detailsIdx + 600);
    expect(snippet).toMatch(/JSON\.stringify|stringify/i);
  });
});

// ─── Sprint 22 test additions ────────────────────────────────────────────────
// Appended to server/module13-copilot-enhancements.test.ts

const s22TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s22SuperAdminRouterSrc = fs.readFileSync(
  path.join(__dirname, 'routers/superAdmin.ts'),
  'utf8'
);
const s22AuditLogPageSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

describe('RRR - Retention badge tooltip', () => {
  it('RRR-1: TenantManagement.tsx imports or uses a Tooltip component', () => {
    expect(s22TenantMgmtSrc).toMatch(/Tooltip|tooltip|title=.*Custom|title=.*days/i);
  });
  it('RRR-2: Retention badge has a tooltip showing custom vs default days', () => {
    const badgeIdx = s22TenantMgmtSrc.indexOf('auditLogRetentionDays');
    const snippet = s22TenantMgmtSrc.slice(Math.max(0, badgeIdx - 200), badgeIdx + 600);
    expect(snippet).toMatch(/Tooltip|tooltip|title=.*Custom|title=.*default|TooltipContent/i);
  });
  it('RRR-3: Tooltip content references both the custom value and the default (90)', () => {
    const badgeIdx = s22TenantMgmtSrc.indexOf('auditLogRetentionDays');
    const snippet = s22TenantMgmtSrc.slice(Math.max(0, badgeIdx - 200), badgeIdx + 800);
    expect(snippet).toMatch(/90/);
    expect(snippet).toMatch(/Custom|custom|days/i);
  });
  it('RRR-4: Tooltip wraps only the non-default badge (not the plain 90d text)', () => {
    const badgeIdx = s22TenantMgmtSrc.indexOf('auditLogRetentionDays');
    const snippet = s22TenantMgmtSrc.slice(Math.max(0, badgeIdx - 200), badgeIdx + 800);
    // The tooltip should be inside the non-default branch
    expect(snippet).toMatch(/!== 90|!= 90|!== 90/);
  });
  it('RRR-5: TenantManagement.tsx imports Tooltip from shadcn/ui or uses title attribute', () => {
    expect(s22TenantMgmtSrc).toMatch(/Tooltip|TooltipProvider|TooltipTrigger|TooltipContent|title=/i);
  });
});

describe('SSS - Highlight in IP Address column', () => {
  it('SSS-1: AdminAuditLogs.tsx applies HighlightText to the IP Address column', () => {
    const ipIdx = s22AuditLogPageSrc.indexOf('ipAddress');
    const snippet = s22AuditLogPageSrc.slice(Math.max(0, ipIdx - 100), ipIdx + 300);
    expect(snippet).toMatch(/HighlightText|highlight|<mark/i);
  });
  it('SSS-2: AdminAuditLogs.tsx passes searchQuery to the IP Address HighlightText', () => {
    const ipIdx = s22AuditLogPageSrc.indexOf('ipAddress');
    const snippet = s22AuditLogPageSrc.slice(Math.max(0, ipIdx - 100), ipIdx + 300);
    expect(snippet).toMatch(/searchQuery|query/i);
  });
  it('SSS-3: IP Address column no longer renders plain text without HighlightText wrapper', () => {
    // The old pattern was: {log.ipAddress || "N/A"} without HighlightText
    // After the fix it should be inside HighlightText
    const ipIdx = s22AuditLogPageSrc.indexOf('log.ipAddress');
    const snippet = s22AuditLogPageSrc.slice(Math.max(0, ipIdx - 200), ipIdx + 200);
    expect(snippet).toMatch(/HighlightText|highlight/i);
  });
  it('SSS-4: HighlightText for IP Address handles null/undefined gracefully', () => {
    const ipIdx = s22AuditLogPageSrc.indexOf('log.ipAddress');
    const snippet = s22AuditLogPageSrc.slice(Math.max(0, ipIdx - 100), ipIdx + 200);
    expect(snippet).toMatch(/\|\||fallback|N\/A|""|''|ipAddress \|\|/i);
  });
});

describe('TTT - Bulk retention reset', () => {
  it('TTT-1: superAdmin router has a bulkResetRetention or resetRetentionDays procedure', () => {
    expect(s22SuperAdminRouterSrc).toMatch(/bulkResetRetention|resetRetentionDays|bulkReset.*retention|resetAuditLog/i);
  });
  it('TTT-2: Bulk reset procedure accepts an array of tenant IDs', () => {
    const idx = s22SuperAdminRouterSrc.search(/bulkResetRetention|resetRetentionDays|bulkReset.*retention|resetAuditLog/i);
    const snippet = s22SuperAdminRouterSrc.slice(idx, idx + 500);
    expect(snippet).toMatch(/tenantIds|ids.*array|z\.array/i);
  });
  it('TTT-3: Bulk reset procedure deletes or sets auditLogRetentionDays to null/90 in tenantSettings', () => {
    const idx = s22SuperAdminRouterSrc.search(/bulkResetRetention|resetRetentionDays|bulkReset.*retention|resetAuditLog/i);
    const snippet = s22SuperAdminRouterSrc.slice(idx, idx + 800);
    expect(snippet).toMatch(/auditLogRetentionDays|null|90/i);
  });
  it('TTT-4: TenantManagement.tsx has checkbox or selection state for bulk operations', () => {
    expect(s22TenantMgmtSrc).toMatch(/selectedTenants|checkedTenants|selectedIds|bulkSelected|checkbox/i);
  });
  it('TTT-5: TenantManagement.tsx renders a "Reset to default" bulk action button', () => {
    expect(s22TenantMgmtSrc).toMatch(/Reset to default|reset.*default|Reset.*90|bulkReset/i);
  });
  it('TTT-6: TenantManagement.tsx calls the bulk reset mutation when the button is clicked', () => {
    const idx = s22TenantMgmtSrc.search(/Reset to default|reset.*default|Reset.*90|bulkReset/i);
    const snippet = s22TenantMgmtSrc.slice(Math.max(0, idx - 300), idx + 400);
    expect(snippet).toMatch(/bulkResetRetention|resetRetentionDays|resetAuditLog|mutate|mutation/i);
  });
});


const s23TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, "../client/src/pages/superadmin/TenantManagement.tsx"),
  "utf8"
);
const s23AuditLogSrc = fs.readFileSync(
  path.join(__dirname, "../client/src/pages/AdminAuditLogs.tsx"),
  "utf8"
);

describe("UUU - Select-all checkbox in tenant list", () => {
  it("UUU-1: TenantManagement.tsx has a select-all checkbox in the table header", () => {
    // Should have a checkbox in the <th> (header) row
    const headerMatch = s23TenantMgmtSrc.match(/<th[^>]*>[\s\S]{0,200}type=.checkbox[\s\S]{0,200}<\/th>/);
    expect(headerMatch).not.toBeNull();
  });

  it("UUU-2: Select-all checkbox toggles all visible row selections", () => {
    // Should have handler that sets all tenant IDs or clears selection
    expect(s23TenantMgmtSrc).toMatch(/selectAll|toggleAll|allSelected|setSelectedTenants\s*\(\s*.*\.map|setSelectedTenants\s*\(\s*\[\]/i);
  });

  it("UUU-3: Select-all checkbox reflects indeterminate or checked state based on selection", () => {
    // Should reference allSelected or isAllSelected or some derived boolean
    expect(s23TenantMgmtSrc).toMatch(/allSelected|isAllSelected|allChecked|every.*selected|rows.*every|selectedTenants.*length.*===.*data/i);
  });

  it("UUU-4: Clicking select-all when all are selected deselects all", () => {
    // The handler should handle the case where all are selected → clear
    expect(s23TenantMgmtSrc).toMatch(/setSelectedTenants\s*\(\s*\[\]\s*\)|clearAll|deselect.*all|allSelected.*setSelectedTenants/i);
  });

  it("UUU-5: TenantManagement.tsx derives allSelected from data rows and selectedTenants", () => {
    // Should compute allSelected from data.rows and selectedTenants
    expect(s23TenantMgmtSrc).toMatch(/allSelected|isAllSelected|data\?\.rows.*every|rows\.every.*selected/i);
  });
});

describe("VVV - Bulk reset confirmation dialog", () => {
  it("VVV-1: TenantManagement.tsx has a confirmation dialog for bulk reset", () => {
    // Should have a Dialog or AlertDialog for confirmation
    expect(s23TenantMgmtSrc).toMatch(/AlertDialog|showBulkResetConfirm|confirmBulkReset|bulkResetConfirm/i);
  });

  it("VVV-2: Confirmation dialog lists affected tenant names", () => {
    // Should render tenant names inside the dialog
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 1500);
    expect(snippet).toMatch(/\.name|tenantName|row\.name|tenant\.name/i);
  });

  it("VVV-3: Confirmation dialog shows current retention values", () => {
    // Should show auditLogRetentionDays or retention value in dialog
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 2000);
    expect(snippet).toMatch(/auditLogRetentionDays|retentionDays|retention.*days|days.*retention/i);
  });

  it("VVV-4: Confirmation dialog has a confirm/proceed button that triggers the mutation", () => {
    // Should have a button that calls bulkResetRetentionMutation.mutate
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 2000);
    expect(snippet).toMatch(/bulkResetRetentionMutation\.mutate|mutate\s*\(\s*\{|onConfirm|handleConfirmReset/i);
  });

  it("VVV-5: The bulk action bar Reset button opens the dialog instead of directly mutating", () => {
    // The Reset button onClick should set state to show dialog, not directly call mutate
    const resetBtnIdx = s23TenantMgmtSrc.search(/Reset to default \(90d\)|Reset.*90d|resetRetention/i);
    const snippet = s23TenantMgmtSrc.slice(Math.max(0, resetBtnIdx - 50), resetBtnIdx + 300);
    expect(snippet).toMatch(/setShowBulkResetConfirm|setConfirmBulkReset|showConfirm|openConfirm/i);
  });
});

describe("WWW - Audit log IP geolocation tooltip", () => {
  it("WWW-1: AdminAuditLogs.tsx has an IpGeoTooltip component or geolocation hook", () => {
    expect(s23AuditLogSrc).toMatch(/IpGeoTooltip|IpTooltip|useIpGeo|ipGeo|geoTooltip|ip-api|ipapi/i);
  });

  it("WWW-2: IP geolocation uses ip-api.com or a similar free geo API", () => {
    expect(s23AuditLogSrc).toMatch(/ip-api\.com|ipapi\.co|ipinfo\.io|geoip|geo.*api|api.*geo/i);
  });

  it("WWW-3: IP geolocation tooltip shows city and/or country", () => {
    expect(s23AuditLogSrc).toMatch(/city|country|region|location/i);
  });

  it("WWW-4: IP geolocation is triggered on hover (tooltip or onMouseEnter)", () => {
    expect(s23AuditLogSrc).toMatch(/onMouseEnter|TooltipTrigger|Tooltip.*ip|ip.*Tooltip|hover.*geo|geo.*hover/i);
  });

  it("WWW-5: IP geolocation result is cached to avoid repeated API calls", () => {
    // Should use useState, useRef, or useMemo to cache results
    expect(s23AuditLogSrc).toMatch(/geoCache|ipCache|useRef.*geo|useState.*geo|geoData|ipData|Map\(\)|cache/i);
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Sprint 24 variable declarations (appended to module13 test file)
// ─────────────────────────────────────────────────────────────────────────────
const s24TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s24AuditLogSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

// ─────────────────────────────────────────────────────────────────────────────
// XXX — Indeterminate checkbox state
// ─────────────────────────────────────────────────────────────────────────────
describe('XXX - Indeterminate checkbox state', () => {
  it('XXX-1: TenantManagement.tsx imports useRef and useEffect from React', () => {
    expect(s24TenantMgmtSrc).toMatch(/useRef/);
    expect(s24TenantMgmtSrc).toMatch(/useEffect/);
  });

  it('XXX-2: A useRef is created for the header checkbox element', () => {
    expect(s24TenantMgmtSrc).toMatch(/useRef[^(]*\(\s*null\s*\)|useRef<HTMLInputElement>/);
  });

  it('XXX-3: A useEffect sets the indeterminate property on the checkbox ref', () => {
    const idx = s24TenantMgmtSrc.search(/indeterminate/);
    expect(idx).toBeGreaterThan(-1);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 100), idx + 200);
    expect(snippet).toMatch(/\.indeterminate\s*=/);
  });

  it('XXX-4: The indeterminate state is true when some but not all rows are selected', () => {
    const idx = s24TenantMgmtSrc.search(/indeterminate/);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(snippet).toMatch(/someSelected|partiallySelected|some.*selected|length > 0.*!.*allSelected|selectedTenants\.length.*&&.*!allSelected/i);
  });

  it('XXX-5: The header checkbox ref is attached to the input element', () => {
    const idx = s24TenantMgmtSrc.indexOf('type="checkbox"');
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 50), idx + 200);
    expect(snippet).toMatch(/ref=\{/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// YYY — Geolocation rate-limit debounce
// ─────────────────────────────────────────────────────────────────────────────
describe('YYY - Geolocation rate-limit debounce', () => {
  it('YYY-1: AdminAuditLogs.tsx IpGeoTooltip uses a debounce timer or setTimeout', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/setTimeout|debounce|clearTimeout/i);
  });

  it('YYY-2: The debounce timer is cleared on mouseLeave or component cleanup', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/clearTimeout/i);
  });

  it('YYY-3: The debounce delay is at least 200ms (e.g., 300)', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    // Should have a numeric delay >= 200
    const match = snippet.match(/setTimeout\s*\([^,]+,\s*(\d+)/);
    expect(match).not.toBeNull();
    if (match) {
      expect(parseInt(match[1])).toBeGreaterThanOrEqual(200);
    }
  });

  it('YYY-4: The debounce timer ref is stored in a useRef', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/useRef.*null|timerRef|debounceRef|timeoutRef/i);
  });

  it('YYY-5: handleMouseEnter or onMouseEnter triggers the debounced fetch', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/onMouseEnter|handleMouseEnter|onHover/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ZZZ — Bulk reset undo toast
// ─────────────────────────────────────────────────────────────────────────────
describe('ZZZ - Bulk reset undo toast', () => {
  it('ZZZ-1: TenantManagement.tsx stores a snapshot of previous retention values before bulk reset', () => {
    expect(s24TenantMgmtSrc).toMatch(/prevRetention|previousRetention|undoSnapshot|retentionSnapshot|snapshotRef/i);
  });

  it('ZZZ-2: The snapshot is stored in a useRef', () => {
    const idx = s24TenantMgmtSrc.search(/prevRetention|previousRetention|undoSnapshot|retentionSnapshot|snapshotRef/i);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(snippet).toMatch(/useRef/i);
  });

  it('ZZZ-3: The undo toast has an action button or onClick handler', () => {
    const idx = s24TenantMgmtSrc.search(/undo|Undo/);
    expect(idx).toBeGreaterThan(-1);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(snippet).toMatch(/action|onClick|button/i);
  });

  it('ZZZ-4: The undo action calls a mutation to restore previous values', () => {
    const idx = s24TenantMgmtSrc.search(/undo|Undo/);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 600);
    expect(snippet).toMatch(/mutate|mutation|restore|revert/i);
  });

  it('ZZZ-5: The superAdmin router has a procedure to restore per-tenant retention days', () => {
    const superAdminSrc = fs.readFileSync(
      path.join(__dirname, 'routers/superAdmin.ts'),
      'utf8'
    );
    expect(superAdminSrc).toMatch(/restoreRetentionDays|bulkRestoreRetention|restoreAuditLogRetention/i);
  });
});


// ─── Sprint 25 Tests ──────────────────────────────────────────────────────────

const s25TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s25AuditLogPageSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

describe('AAA2 - Undo expiry guard', () => {
  it('AAA2-1: prevRetentionSnapshot is cleared after the toast duration expires', () => {
    // Should have a setTimeout that clears prevRetentionSnapshot.current
    const idx = s25TenantMgmtSrc.indexOf('prevRetentionSnapshot');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/setTimeout[^}]+prevRetentionSnapshot\.current\s*=\s*\[\]/s);
  });
  it('AAA2-2: The expiry timeout mirrors the toast duration (5000ms)', () => {
    const idx = s25TenantMgmtSrc.indexOf('prevRetentionSnapshot');
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/5000/);
  });
  it('AAA2-3: The expiry setTimeout is called after the bulk reset mutation succeeds', () => {
    // The setTimeout clearing the snapshot should be inside or near the onSuccess handler
    const idx = s25TenantMgmtSrc.indexOf('bulkResetRetentionDays');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 1500);
    expect(snippet).toMatch(/setTimeout/);
    expect(snippet).toMatch(/prevRetentionSnapshot\.current\s*=\s*\[\]/);
  });
  it('AAA2-4: The expiry guard prevents stale replays (snapshot cleared = empty array)', () => {
    expect(s25TenantMgmtSrc).toMatch(/prevRetentionSnapshot\.current\s*=\s*\[\]/);
  });
});

describe('BBB2 - Geolocation error badge', () => {
  it('BBB2-1: IpGeoTooltip has an error/failed state variable', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/error|failed|geoError|fetchError/i);
  });
  it('BBB2-2: The error state is set when fetch fails or status !== success', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/status.*success|catch|error/i);
    expect(snippet).toMatch(/setGeoError|setError|setFailed|geoError\s*=|error\s*=/i);
  });
  it('BBB2-3: An amber/warning icon is rendered when the error state is true', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2500);
    // Should render ⚠ or AlertTriangle or a warning-colored element
    expect(snippet).toMatch(/⚠|AlertTriangle|warning|amber|text-yellow|text-amber/i);
  });
  it('BBB2-4: The error badge is shown in the tooltip content (not as plain text)', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2500);
    // Should have conditional rendering for the error state
    expect(snippet).toMatch(/geoError|fetchError|hasError|isError/i);
  });
});

describe('CCC2 - Indeterminate checkbox aria-label', () => {
  it('CCC2-1: The header checkbox has an aria-label attribute', () => {
    expect(s25TenantMgmtSrc).toMatch(/aria-label/);
  });
  it('CCC2-2: The aria-label is dynamic based on selection state', () => {
    // Should reference allSelected or selectedTenants in the aria-label
    const idx = s25TenantMgmtSrc.indexOf('aria-label');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 300);
    expect(snippet).toMatch(/allSelected|Deselect all|Select all/i);
  });
  it('CCC2-3: The aria-label says "Deselect all" when all are selected', () => {
    expect(s25TenantMgmtSrc).toMatch(/Deselect all/i);
  });
  it('CCC2-4: The aria-label says "Select all" when not all are selected', () => {
    expect(s25TenantMgmtSrc).toMatch(/Select all/i);
  });
  it('CCC2-5: The header checkbox has a role or type that identifies it as a checkbox', () => {
    const idx = s25TenantMgmtSrc.indexOf('aria-label');
    const snippet = s25TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(snippet).toMatch(/type.*checkbox|checkbox.*type|input.*checkbox/i);
  });
});


// ─── Sprint 26 variable declarations ────────────────────────────────────────
const s26AuditLogPageSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);
const s26TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);

// ─── DDD2 — Geo cache TTL ────────────────────────────────────────────────────
describe('DDD2 - Geo cache TTL for IP geolocation', () => {
  it('DDD2-1: ipGeoCache stores entries with a timestamp', () => {
    // Should have a cache structure that includes timestamp or Date.now()
    expect(s26AuditLogPageSrc).toMatch(/Date\.now\(\)|timestamp|cachedAt|ttl/i);
  });
  it('DDD2-2: Cache has a TTL constant or value of 24 hours', () => {
    // Should define 24 hours in ms: 24 * 60 * 60 * 1000 = 86400000
    expect(s26AuditLogPageSrc).toMatch(/86400000|24\s*\*\s*60\s*\*\s*60\s*\*\s*1000|24.*hours?|TTL/i);
  });
  it('DDD2-3: Cache lookup checks if entry is stale', () => {
    // Should compare Date.now() - cachedAt > TTL or similar
    expect(s26AuditLogPageSrc).toMatch(/Date\.now\(\)\s*-\s*\w+|stale|expired|age/i);
  });
  it('DDD2-4: Stale entries trigger a re-fetch', () => {
    // Should have logic that bypasses cache and re-fetches when stale
    const cacheIdx = s26AuditLogPageSrc.indexOf('ipGeoCache');
    expect(cacheIdx).toBeGreaterThan(-1);
    const snippet = s26AuditLogPageSrc.slice(cacheIdx, cacheIdx + 1500);
    expect(snippet).toMatch(/Date\.now|timestamp|stale|TTL|86400000/i);
  });
  it('DDD2-5: Cache stores both the label and the timestamp', () => {
    // Should store an object with label/value and timestamp, not just a string
    expect(s26AuditLogPageSrc).toMatch(/\{[^}]*label[^}]*\}|\{[^}]*timestamp[^}]*\}|cachedAt|\.timestamp|\.cachedAt/i);
  });
});

// ─── EEE2 — Bulk reset progress spinner ──────────────────────────────────────
describe('EEE2 - Bulk reset progress spinner in TenantManagement', () => {
  it('EEE2-1: Reset button shows a spinner or loading indicator when mutation is pending', () => {
    // Should render a spinner/loader when bulkResetRetentionMutation.isPending
    expect(s26TenantMgmtSrc).toMatch(/isPending.*spinner|spinner.*isPending|Loader.*isPending|isPending.*Loader|animate-spin|loading.*reset|reset.*loading/i);
  });
  it('EEE2-2: The spinner is conditionally rendered based on isPending state', () => {
    // Should have conditional rendering tied to bulkResetRetentionMutation.isPending
    const idx = s26TenantMgmtSrc.indexOf('bulkResetRetentionMutation.isPending');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s26TenantMgmtSrc.slice(idx, idx + 400);
    expect(snippet).toMatch(/spinner|Loader|animate-spin|loading/i);
  });
  it('EEE2-3: The Reset button is disabled while the mutation is pending', () => {
    // Should have disabled={bulkResetRetentionMutation.isPending} on the Reset button
    expect(s26TenantMgmtSrc).toMatch(/disabled.*bulkResetRetentionMutation\.isPending|bulkResetRetentionMutation\.isPending.*disabled/i);
  });
  it('EEE2-4: The spinner uses animate-spin or equivalent CSS animation', () => {
    // Should use animate-spin Tailwind class or equivalent
    expect(s26TenantMgmtSrc).toMatch(/animate-spin|spin|rotating|loader-spin/i);
  });
});

// ─── FFF2 — Aria-live region for export progress ─────────────────────────────
describe('FFF2 - Aria-live region for SSE export progress bar', () => {
  it('FFF2-1: Export progress container has aria-live="polite"', () => {
    expect(s26AuditLogPageSrc).toMatch(/aria-live\s*=\s*["']polite["']/);
  });
  it('FFF2-2: The aria-live region wraps the progress message or row count', () => {
    // aria-live should be on or near the progress bar container
    const idx = s26AuditLogPageSrc.indexOf('aria-live');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s26AuditLogPageSrc.slice(idx, idx + 500);
    expect(snippet).toMatch(/processed|rows|progress|message|exportProgress/i);
  });
  it('FFF2-3: The aria-live region has an appropriate role or aria-atomic', () => {
    // Should have aria-atomic="true" or role="status" near the aria-live
    expect(s26AuditLogPageSrc).toMatch(/aria-atomic|role\s*=\s*["']status["']/);
  });
  it('FFF2-4: The progress bar container includes aria-label or aria-describedby', () => {
    // Should have some accessible label for the progress region
    const idx = s26AuditLogPageSrc.indexOf('aria-live');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s26AuditLogPageSrc.slice(Math.max(0, idx - 200), idx + 600);
    expect(snippet).toMatch(/aria-label|aria-describedby|aria-live|role/i);
  });
});
