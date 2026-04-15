/**
 * ux-round5k.test.ts
 *
 * Round 5k — Three UX improvements:
 *   UX-48: SLA threshold as a configurable tenant setting (accessRequestSlaDays)
 *   UX-49: Overdue badge on Access Requests queue uses per-tenant SLA threshold
 *   UX-50: Audit Log CSV streaming via SSE endpoint with actionFilter support
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── Paths ────────────────────────────────────────────────────────────────────
const ROOT = path.resolve(__dirname, "..");
const SCHEMA_PATH = path.join(ROOT, "drizzle/schema.ts");
const ROUTERS_PATH = path.join(ROOT, "server/routers.ts");
const TENANT_CONFIG_PATH = path.join(ROOT, "client/src/pages/TenantConfig.tsx");
const ACCESS_REQUESTS_PATH = path.join(ROOT, "client/src/pages/AccessRequestsQueue.tsx");
const AUDIT_LOG_PATH = path.join(ROOT, "client/src/pages/AuditLog.tsx");
const AUDIT_LOG_DB_PATH = path.join(ROOT, "server/modules/notifications/audit/auditLog.db.ts");
const SSE_PATH = path.join(ROOT, "server/audit-log-export-sse.ts");
const SLA_CRON_PATH = path.join(ROOT, "server/access-request-sla-escalation-cron.ts");

// ─── Helpers ──────────────────────────────────────────────────────────────────
function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-48: SLA threshold as a tenant setting ─────────────────────────────────
describe("UX-48: accessRequestSlaDays tenant setting", () => {
  it("UX-48-1: drizzle schema includes accessRequestSlaDays column in tenantSettings", () => {
    const schema = readFile(SCHEMA_PATH);
    expect(schema).toContain("accessRequestSlaDays");
  });

  it("UX-48-2: accessRequestSlaDays has a sensible default value of 3", () => {
    const schema = readFile(SCHEMA_PATH);
    // The column should have a default of 3
    const idx = schema.indexOf("accessRequestSlaDays");
    const snippet = schema.slice(idx, idx + 200);
    expect(snippet).toMatch(/default\(3\)|\.default\(3\)/);
  });

  it("UX-48-3: updateSettings router procedure accepts accessRequestSlaDays", () => {
    const routers = readFile(ROUTERS_PATH);
    expect(routers).toContain("accessRequestSlaDays");
  });

  it("UX-48-4: TenantConfig UI renders an Access Request SLA card", () => {
    const config = readFile(TENANT_CONFIG_PATH);
    expect(config).toContain("Access Request SLA");
  });

  it("UX-48-5: TenantConfig slaForm state includes accessRequestSlaDays field", () => {
    const config = readFile(TENANT_CONFIG_PATH);
    expect(config).toContain("accessRequestSlaDays");
  });

  it("UX-48-6: TenantConfig initialises accessRequestSlaDays from settings with fallback to 3", () => {
    const config = readFile(TENANT_CONFIG_PATH);
    // Initialization from settings
    expect(config).toContain("accessRequestSlaDays: (settings as any).accessRequestSlaDays");
    // Fallback default
    expect(config).toMatch(/accessRequestSlaDays.*\? String\(.*\) : "3"/);
  });

  it("UX-48-7: saveSlaSettings passes accessRequestSlaDays to updateSettings", () => {
    const config = readFile(TENANT_CONFIG_PATH);
    expect(config).toContain("accessRequestSlaDays: slaForm.accessRequestSlaDays");
  });

  it("UX-48-8: SLA escalation cron reads per-tenant accessRequestSlaDays from tenant_settings", () => {
    const cron = readFile(SLA_CRON_PATH);
    expect(cron).toContain("getTenantSlaDays");
    expect(cron).toContain("accessRequestSlaDays");
    expect(cron).toContain("tenantSettings");
  });

  it("UX-48-9: SLA cron falls back to ACCESS_REQUEST_SLA_DAYS when tenant has no setting", () => {
    const cron = readFile(SLA_CRON_PATH);
    expect(cron).toContain("ACCESS_REQUEST_SLA_DAYS");
    expect(cron).toContain("?? ACCESS_REQUEST_SLA_DAYS");
  });

  it("UX-48-10: SLA cron groups escalations by tenant and uses per-tenant threshold", () => {
    const cron = readFile(SLA_CRON_PATH);
    expect(cron).toContain("byTenant");
    expect(cron).toContain("for (const [tenantId, allRequests] of byTenant)");
    // The cron uses getTenantSlaSettings which returns both slaDays and escalationCheckHour
    // (function was refactored from getTenantSlaDays to return both settings at once)
    expect(cron).toContain("slaDays");
    expect(cron).toContain("getTenantSlaSettings");
  });
});

// ─── UX-49: Overdue badge uses per-tenant SLA threshold ───────────────────────
describe("UX-49: Overdue badge in Access Requests queue uses per-tenant SLA", () => {
  it("UX-49-1: AccessRequestsQueue fetches tenant settings to get SLA threshold", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain("trpc.tenants.getSettings.useQuery");
  });

  it("UX-49-2: SLA_DAYS is derived from tenantSettings.accessRequestSlaDays", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain("SLA_DAYS_TENANT");
    expect(page).toContain("accessRequestSlaDays ?? 3");
  });

  it("UX-49-3: SLA_DAYS variable is set from SLA_DAYS_TENANT (not hard-coded to 3)", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    // Should NOT have the old hard-coded comment
    expect(page).not.toContain("/** Amber highlight threshold in days */\n  const SLA_DAYS = 3;");
    // Should use the tenant value
    expect(page).toContain("const SLA_DAYS = SLA_DAYS_TENANT;");
  });

  it("UX-49-4: Overdue badge is rendered as a destructive Badge component", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain('variant="destructive"');
    expect(page).toContain("Overdue");
  });

  it("UX-49-5: Overdue badge only renders when isRedOverdue is true", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain("isRedOverdue");
    expect(page).toContain("{isRedOverdue && (");
  });

  it("UX-49-6: Tooltip shows the SLA threshold in the overdue message", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain("(SLA: ${SLA_DAYS} days)");
  });

  it("UX-49-7: AlertTriangle icon is used in the overdue badge", () => {
    const page = readFile(ACCESS_REQUESTS_PATH);
    expect(page).toContain("AlertTriangle");
  });
});

// ─── UX-50: Audit Log CSV streaming via SSE ───────────────────────────────────
describe("UX-50: Audit Log CSV streaming via SSE endpoint", () => {
  it("UX-50-1: exportAuditLogsToCSV accepts an actionFilter parameter", () => {
    const db = readFile(AUDIT_LOG_DB_PATH);
    expect(db).toContain("actionFilter?: string");
  });

  it("UX-50-2: exportAuditLogsToCSV applies the actionFilter to filter rows", () => {
    const db = readFile(AUDIT_LOG_DB_PATH);
    expect(db).toContain("if (actionFilter && logAction !== actionFilter) continue;");
  });

  it("UX-50-3: SSE endpoint accepts entityType query param (in addition to typeFilter)", () => {
    const sse = readFile(SSE_PATH);
    expect(sse).toContain("req.query.entityType");
  });

  it("UX-50-4: SSE endpoint accepts action query param and passes it as actionFilter", () => {
    const sse = readFile(SSE_PATH);
    expect(sse).toContain("req.query.action");
    expect(sse).toContain("actionFilter");
  });

  it("UX-50-5: SSE endpoint passes actionFilter to exportAuditLogsToCSV", () => {
    const sse = readFile(SSE_PATH);
    expect(sse).toContain("actionFilter,");
  });

  it("UX-50-6: AuditLog page no longer uses the synchronous exportCsv tRPC mutation", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).not.toContain("trpc.audit.exportCsv.useMutation");
  });

  it("UX-50-7: AuditLog page uses EventSource for SSE streaming", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("EventSource");
    expect(page).toContain("new EventSource");
  });

  it("UX-50-8: AuditLog page uses the /api/audit-log-export-progress SSE endpoint", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("/api/audit-log-export-progress");
  });

  it("UX-50-9: AuditLog page passes entityType and action as query params to the SSE URL", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain('params.set("entityType", entityType)');
    expect(page).toContain('params.set("action", action)');
  });

  it("UX-50-10: AuditLog page renders a Progress bar during export", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("<Progress");
    expect(page).toContain("exportState.percent");
  });

  it("UX-50-11: AuditLog page shows a Cancel button during export", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("cancelExport");
    expect(page).toContain("Cancel");
  });

  it("UX-50-12: AuditLog page decodes base64 CSV from the done event", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("atob(d.csv)");
  });

  it("UX-50-13: AuditLog page builds a filter-aware filename for the downloaded CSV", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("filterSlug");
    expect(page).toContain("audit-log-${filterSlug}");
  });

  it("UX-50-14: AuditLog page closes the EventSource on cancel", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain("es.close()");
    expect(page).toContain("esRef.current = null");
  });

  it("UX-50-15: AuditLog page handles SSE error events gracefully", () => {
    const page = readFile(AUDIT_LOG_PATH);
    expect(page).toContain('es.addEventListener("error"');
    expect(page).toContain("toast.error");
  });
});
