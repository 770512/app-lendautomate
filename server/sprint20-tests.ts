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
