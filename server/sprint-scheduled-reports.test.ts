/**
 * TDD tests for Scheduled Reports — 7 pending items
 *
 * 1. Backend: update procedure in scheduledReports router
 * 2. Backend: cron handlers for 6 remaining report types
 * 3. Backend: audit log export cron registered in index.ts (already done — verify)
 * 4. Frontend: Edit dialog on schedule cards
 * 5. Frontend: broker_report in Create Schedule dialog
 * 6. Frontend: Audit Log Export settings card in Scheduled tab
 * 7. Help: /reports section covers Scheduled Reports
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// ── helpers ────────────────────────────────────────────────────────────────────
const root = path.resolve(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf-8");

// ── 1. Backend: update procedure ──────────────────────────────────────────────
describe("scheduledReports router — update procedure", () => {
  const routerSrc = read("server/routers/scheduledReports.ts");

  it("exports an update procedure", () => {
    expect(routerSrc).toMatch(/update\s*:\s*protectedProcedure/);
  });

  it("update procedure accepts id, name, reportType, frequency, recipients, format", () => {
    // The input schema should include all editable fields
    const updateIdx = routerSrc.indexOf("update: protectedProcedure");
    expect(updateIdx).toBeGreaterThan(-1);
    const block = routerSrc.slice(updateIdx, updateIdx + 1200);
    expect(block).toMatch(/id\s*:/);
    expect(block).toMatch(/name\s*:/);
    expect(block).toMatch(/reportType\s*:/);
    expect(block).toMatch(/frequency\s*:/);
    expect(block).toMatch(/recipients\s*:/);
    expect(block).toMatch(/format\s*:/);
  });

  it("update procedure calls db.update on scheduledReports", () => {
    const updateIdx = routerSrc.indexOf("update: protectedProcedure");
    const block = routerSrc.slice(updateIdx, updateIdx + 3000);
    // The update call may be .update(scheduledReports) or spread across lines
    const hasUpdate = block.includes(".update(scheduledReports)") || /\.update\s*\(\s*scheduledReports/.test(block);
    expect(hasUpdate).toBe(true);
  });

  it("update procedure enforces tenant isolation", () => {
    const updateIdx = routerSrc.indexOf("update: protectedProcedure");
    const block = routerSrc.slice(updateIdx, updateIdx + 1500);
    expect(block).toMatch(/tenantId/);
  });
});

// ── 2. Backend: cron handlers for 6 remaining report types ────────────────────
describe("scheduled-reports-cron — all report types handled", () => {
  const cronSrc = read("server/scheduled-reports-cron.ts");

  const reportTypes = [
    "portfolio_summary",
    "origination_trend",
    "pipeline_funnel",
    "lo_performance",
    "fund_performance",
    "delinquency_report",
  ];

  for (const rt of reportTypes) {
    it(`handles report type: ${rt}`, () => {
      expect(cronSrc).toMatch(new RegExp(rt));
    });
  }

  it("dispatches each type to a dedicated runner function", () => {
    // The runGenericReport function should handle all 6 non-broker types
    const genericIdx = cronSrc.indexOf("runGenericReport");
    expect(genericIdx).toBeGreaterThan(-1);
    // Search the full file for all 6 types (they appear in runGenericReport)
    const matched = reportTypes.filter(rt => cronSrc.includes(rt));
    expect(matched.length).toBeGreaterThanOrEqual(6);
  });

  it("exports a runGenericReport function (or per-type runner) for non-broker types", () => {
    // Either a generic runner or individual per-type functions
    const hasGeneric = cronSrc.includes("runGenericReport") || cronSrc.includes("runPortfolioReport") || cronSrc.includes("runDelinquencyReport");
    expect(hasGeneric).toBe(true);
  });
});

// ── 3. Backend: audit log export cron registered ──────────────────────────────
describe("audit-log-export-cron — registered in server index", () => {
  const indexSrc = read("server/_core/index.ts");

  it("imports startAuditLogExportCron", () => {
    expect(indexSrc).toMatch(/startAuditLogExportCron/);
  });

  it("calls startAuditLogExportCron()", () => {
    expect(indexSrc).toMatch(/startAuditLogExportCron\s*\(\s*\)/);
  });
});

// ── 4. Frontend: Edit dialog on schedule cards ────────────────────────────────
describe("Reports.tsx — Edit dialog for schedule cards", () => {
  const reportsSrc = read("client/src/pages/Reports.tsx");

  it("has editScheduleId state", () => {
    expect(reportsSrc).toMatch(/editScheduleId|showEditDialog|editingSchedule/);
  });

  it("has an Edit button on each schedule card", () => {
    // Look for a Pencil or Edit icon or text near schedule card actions
    const hasPencil = reportsSrc.includes("Pencil") || reportsSrc.includes("Edit");
    expect(hasPencil).toBe(true);
  });

  it("wires the update mutation from scheduledReports", () => {
    expect(reportsSrc).toMatch(/scheduledReports\.update/);
  });

  it("Edit dialog pre-fills name field", () => {
    // The edit dialog should set the name input value from the selected schedule
    const editIdx = reportsSrc.indexOf("scheduledReports.update");
    expect(editIdx).toBeGreaterThan(-1);
    const surroundingBlock = reportsSrc.slice(Math.max(0, editIdx - 3000), editIdx + 500);
    // Should have a dialog with a name input that's pre-filled
    expect(surroundingBlock).toMatch(/editName|schedEditName|editSchedName/);
  });
});

// ── 5. Frontend: broker_report in Create Schedule dialog ─────────────────────
describe("Reports.tsx — broker_report in Create Schedule dialog", () => {
  const reportsSrc = read("client/src/pages/Reports.tsx");

  it("includes broker_report as a SelectItem in the Create Schedule dialog", () => {
    expect(reportsSrc).toMatch(/value="broker_report"/);
  });

  it("shows a human-readable label for broker_report", () => {
    expect(reportsSrc).toMatch(/Broker Report/);
  });
});

// ── 6. Frontend: Audit Log Export settings card in Scheduled tab ──────────────
describe("Reports.tsx — Audit Log Export settings card", () => {
  const reportsSrc = read("client/src/pages/Reports.tsx");

  it("renders an Audit Log Export section in the Scheduled tab", () => {
    const hasSection =
      reportsSrc.includes("Audit Log Export") ||
      reportsSrc.includes("auditLogExport") ||
      reportsSrc.includes("audit log export");
    expect(hasSection).toBe(true);
  });

  it("shows the current cadence (daily/weekly/monthly)", () => {
    // Should reference auditLogExportCadence or cadence in context of audit log
    const hasRef =
      reportsSrc.includes("auditLogExportCadence") ||
      reportsSrc.includes("exportCadence") ||
      (reportsSrc.includes("Audit Log") && reportsSrc.includes("cadence"));
    expect(hasRef).toBe(true);
  });

  it("links to Tenant Config for editing audit log export settings", () => {
    // Should have a link or button pointing to /tenant-config or similar
    const hasLink =
      reportsSrc.includes("/tenant-config") ||
      reportsSrc.includes("tenant-config") ||
      reportsSrc.includes("TenantConfig") ||
      reportsSrc.includes("Configure in Settings");
    expect(hasLink).toBe(true);
  });
});

// ── 7. Help: /reports section covers Scheduled Reports ────────────────────────
describe("HelpPanel.tsx — /reports section covers Scheduled Reports", () => {
  const helpSrc = read("client/src/components/HelpPanel.tsx");

  it("/reports entry exists", () => {
    expect(helpSrc).toMatch(/["'`]\/reports["'`]/);
  });

  it("/reports entry has a Scheduled Reports section", () => {
    const reportsIdx = helpSrc.indexOf('"/reports"');
    expect(reportsIdx).toBeGreaterThan(-1);
    const block = helpSrc.slice(reportsIdx, reportsIdx + 4000);
    expect(block).toMatch(/[Ss]cheduled\s+[Rr]eport/);
  });

  it("/reports Scheduled Reports section explains how to create a schedule", () => {
    const reportsIdx = helpSrc.indexOf('"/reports"');
    const block = helpSrc.slice(reportsIdx, reportsIdx + 4000);
    // Should mention creating or scheduling
    expect(block).toMatch(/creat|schedul|frequen/i);
  });

  it("/reports section mentions audit log export", () => {
    const reportsIdx = helpSrc.indexOf('"/reports"');
    const block = helpSrc.slice(reportsIdx, reportsIdx + 5000);
    expect(block).toMatch(/[Aa]udit\s+[Ll]og\s+[Ee]xport|audit.*export/i);
  });

  it("/reports section has at least 6 sections total", () => {
    const reportsIdx = helpSrc.indexOf('"/reports"');
    const block = helpSrc.slice(reportsIdx, reportsIdx + 6000);
    const sectionMatches = block.match(/title\s*:\s*["'`]/g) ?? [];
    expect(sectionMatches.length).toBeGreaterThanOrEqual(6);
  });
});
