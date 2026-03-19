/**
 * Sprint 94 — Schedule Delivery Pause/Resume
 *
 * Add a toggle on each export schedule row to pause delivery without deleting
 * the schedule, so admins can temporarily suspend CSV emails during holidays
 * or data freezes.
 *
 * Test IDs: A (schema), B (procedure), C (cron skip), D (UI toggle), E (integration)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const routerPath = path.resolve(__dirname, "./routers/intakeForms.ts");
const cronPath = path.resolve(__dirname, "./intake-form-export-cron.ts");
const builderPath = path.resolve(
  __dirname,
  "../client/src/pages/IntakeFormBuilder.tsx"
);

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx < 0) return "";
  return src.slice(idx, idx + size);
}

// ── A — Schema ────────────────────────────────────────────────────────────────
describe("A — Sprint 94: intakeFormExportSchedules has a paused column", () => {
  it("A1: paused column is declared in intakeFormExportSchedules", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intakeFormExportSchedules", 1000);
    expect(block).toMatch(/paused/);
  });

  it("A2: paused column defaults to false/0", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intakeFormExportSchedules", 1000);
    expect(block).toMatch(/paused.*default.*false|paused.*default.*0/);
  });
});

// ── B — Procedure ─────────────────────────────────────────────────────────────
describe("B — Sprint 94: toggleExportSchedulePause procedure exists", () => {
  it("B1: toggleExportSchedulePause procedure is defined in intakeForms router", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    expect(src).toMatch(/toggleExportSchedulePause/);
  });

  it("B2: toggleExportSchedulePause accepts a scheduleId input", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 500);
    expect(block).toMatch(/scheduleId/);
  });

  it("B3: toggleExportSchedulePause updates the paused field", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 800);
    expect(block).toMatch(/paused/);
  });

  it("B4: toggleExportSchedulePause is a protectedProcedure", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 300);
    expect(block).toMatch(/protectedProcedure/);
  });
});

// ── C — Cron skip ─────────────────────────────────────────────────────────────
describe("C — Sprint 94: The cron job skips paused schedules", () => {
  it("C1: The cron file checks for paused schedules before sending", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/paused/);
  });

  it("C2: The cron skips or filters out paused schedules", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/paused.*false|paused.*0|!.*paused|paused.*skip|where.*paused/i);
  });
});

// ── D — UI toggle ─────────────────────────────────────────────────────────────
describe("D — Sprint 94: Each schedule row has a pause/resume toggle button", () => {
  it("D1: toggleExportSchedulePause mutation is used in IntakeFormBuilder.tsx", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    expect(src).toMatch(/toggleExportSchedulePause/);
  });

  it("D2: A pause or resume button/icon is rendered on each schedule row", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    const block = section(src, "Schedule Delivery", 8000);
    expect(block).toMatch(/Pause|Resume|pause|resume|Pause.*resume|paused/i);
  });

  it("D3: The toggle button calls toggleExportSchedulePause with the schedule id", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    const block = section(src, "Schedule Delivery", 8000);
    expect(block).toMatch(/toggleExportSchedulePause|togglePause/);
    expect(block).toMatch(/s\.id|scheduleId/);
  });
});

// ── E — Integration ───────────────────────────────────────────────────────────
describe("E — Sprint 94: Paused state is visually indicated on the schedule row", () => {
  it("E1: The schedule row shows a visual indicator for paused state", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    const block = section(src, "Schedule Delivery", 8000);
    // Should show Paused badge or muted text when paused
    expect(block).toMatch(/paused|Paused|s\.paused/);
  });

  it("E2: The delete button is still present alongside the pause toggle", () => {
    const src = fs.readFileSync(builderPath, "utf8");
    const block = section(src, "Schedule Delivery", 8000);
    expect(block).toMatch(/deleteExportSchedule|Trash2/);
  });
});
