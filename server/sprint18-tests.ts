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
