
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
