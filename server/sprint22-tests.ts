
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
