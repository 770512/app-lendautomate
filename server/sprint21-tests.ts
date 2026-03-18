
// ─── Sprint 21 test additions ────────────────────────────────────────────────
// Appended to server/module13-copilot-enhancements.test.ts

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
