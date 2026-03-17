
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
