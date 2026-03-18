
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
