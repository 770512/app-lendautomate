/**
 * sprint88-csv-export-scheduling.test.ts
 *
 * TDD tests for Sprint 88 — CSV export scheduling.
 * Admins can schedule daily or weekly email delivery of the form submissions CSV
 * for a given intake form, using the notifyOwner channel as the delivery mechanism.
 *
 * Coverage:
 *   A — Schema: intake_form_export_schedules table
 *   B — Server: createExportSchedule / updateExportSchedule / deleteExportSchedule procedures
 *   C — Server: getExportSchedules procedure
 *   D — Cron: intake-form-export-cron.ts exists and runs hourly
 *   E — Frontend: IntakeFormBuilder has a Schedule Delivery UI
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── Helpers ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, size = 1200): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const routerPath = path.resolve(__dirname, "routers/intakeForms.ts");
const cronPath = path.resolve(__dirname, "intake-form-export-cron.ts");
const builderPath = path.resolve(
  __dirname,
  "../client/src/pages/IntakeFormBuilder.tsx"
);
const coreIndexPath = path.resolve(__dirname, "_core/index.ts");

// ─── A — Schema ───────────────────────────────────────────────────────────────
describe("A — Schema: intake_form_export_schedules table", () => {
  it("A1: schema defines intake_form_export_schedules table", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    expect(src).toMatch(/intake_form_export_schedules/);
  });

  it("A2: table has formId foreign key column", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intake_form_export_schedules", 1500);
    expect(block).toMatch(/formId|form_id/);
  });

  it("A3: table has cadence column (daily or weekly)", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intake_form_export_schedules", 1500);
    expect(block).toMatch(/cadence/);
  });

  it("A4: table has tenantId column", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intake_form_export_schedules", 1500);
    expect(block).toMatch(/tenantId|tenant_id/);
  });

  it("A5: table has lastRunAt column for cron tracking", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intake_form_export_schedules", 1500);
    expect(block).toMatch(/lastRunAt|last_run_at/);
  });
});

// ─── B — Server: write procedures ────────────────────────────────────────────
describe("B — Server: createExportSchedule / updateExportSchedule / deleteExportSchedule", () => {
  it("B1: intakeForms router has createExportSchedule procedure", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    expect(src).toMatch(/createExportSchedule/);
  });

  it("B2: createExportSchedule accepts formId and cadence", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "createExportSchedule", 800);
    expect(block).toMatch(/formId/);
    expect(block).toMatch(/cadence/);
  });

  it("B3: intakeForms router has deleteExportSchedule procedure", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    expect(src).toMatch(/deleteExportSchedule/);
  });

  it("B4: deleteExportSchedule accepts a scheduleId", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "deleteExportSchedule", 600);
    expect(block).toMatch(/scheduleId|id/);
  });
});

// ─── C — Server: getExportSchedules ──────────────────────────────────────────
describe("C — Server: getExportSchedules procedure", () => {
  it("C1: intakeForms router has getExportSchedules procedure", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    expect(src).toMatch(/getExportSchedules/);
  });

  it("C2: getExportSchedules accepts formId", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "getExportSchedules", 600);
    expect(block).toMatch(/formId/);
  });
});

// ─── D — Cron ─────────────────────────────────────────────────────────────────
describe("D — Cron: intake-form-export-cron.ts", () => {
  it("D1: intake-form-export-cron.ts exists", () => {
    expect(fs.existsSync(cronPath)).toBe(true);
  });

  it("D2: cron file imports node-cron", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/node-cron/);
  });

  it("D3: cron runs on an hourly schedule (not every second)", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    // Should use hourly schedule "0 0 * * * *"
    expect(src).toMatch(/cron\.schedule/);
    expect(src).not.toMatch(/cron\.schedule\s*\(\s*["']\*\s+\*\s+\*\s+\*\s+\*\s+\*["']/);
  });

  it("D4: cron uses notifyOwner to deliver the CSV", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/notifyOwner/);
  });

  it("D5: cron updates lastRunAt after firing", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/lastRunAt|last_run_at/);
  });

  it("D6: cron is registered in _core/index.ts", () => {
    const src = fs.readFileSync(coreIndexPath, "utf8");
    expect(src).toMatch(/intake-form-export-cron|startIntakeFormExportCron/);
  });
});

// ─── E — Frontend: Schedule Delivery UI in IntakeFormBuilder ─────────────────
describe("E — Frontend: IntakeFormBuilder schedule delivery UI", () => {
  it("E1: IntakeFormBuilder has a Schedule Delivery section or button", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    expect(src).toMatch(/Schedule Delivery|Schedule Export|Export Schedule/i);
  });

  it("E2: Schedule UI calls createExportSchedule mutation", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    expect(src).toMatch(/createExportSchedule/);
  });

  it("E3: Schedule UI calls deleteExportSchedule mutation", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    expect(src).toMatch(/deleteExportSchedule/);
  });

  it("E4: Schedule UI shows cadence options (daily / weekly)", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    // The JSX card is the second occurrence of "Schedule Delivery" in the file
    const firstIdx = src.indexOf("Schedule Delivery");
    const secondIdx = src.indexOf("Schedule Delivery", firstIdx + 1);
    const block = secondIdx >= 0 ? src.slice(secondIdx, secondIdx + 2000) : src.slice(firstIdx, firstIdx + 2000);
    expect(block).toMatch(/daily|weekly/i);
  });

  it("E5: Schedule UI calls getExportSchedules query", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    expect(src).toMatch(/getExportSchedules/);
  });
});
