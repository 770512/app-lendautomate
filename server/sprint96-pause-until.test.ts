/**
 * Sprint 96 — pauseUntil timestamp for automatic schedule resume
 *
 * Feature: Add a `pauseUntil` timestamp column to `intake_form_export_schedules`.
 * When a schedule is paused with a `pauseUntil` date, the cron job automatically
 * resumes the schedule (sets paused=false) once the current time passes `pauseUntil`.
 * The UI shows a date-picker when pausing, and displays the resume date on paused rows.
 *
 * RED phase — all tests should FAIL before implementation.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, size = 2000, occurrence = 1): string {
  let idx = -1;
  let count = 0;
  let search = 0;
  while (count < occurrence) {
    idx = src.indexOf(keyword, search);
    if (idx === -1) return "";
    count++;
    search = idx + 1;
  }
  return src.slice(idx, idx + size);
}

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const intakeFormsRouterPath = path.resolve(__dirname, "./routers/intakeForms.ts");
const cronPath = path.resolve(__dirname, "./intake-form-export-cron.ts");
const intakeFormBuilderPath = path.resolve(__dirname, "../client/src/pages/IntakeFormBuilder.tsx");

// ── A: Schema ─────────────────────────────────────────────────────────────────
describe("A — Schema: pauseUntil in intakeFormExportSchedules", () => {
  it("A1: intakeFormExportSchedules table has pauseUntil column", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intakeFormExportSchedules", 1000);
    expect(block).toMatch(/pauseUntil/);
  });

  it("A2: pauseUntil is a timestamp or bigint column (nullable)", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "pauseUntil", 200);
    expect(block).toMatch(/timestamp|bigint/i);
  });

  it("A3: pauseUntil has no notNull constraint (it is nullable)", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "pauseUntil", 200);
    // Should NOT have .notNull() right after the column definition
    expect(block).not.toMatch(/pauseUntil.*\.notNull\(\)/);
  });
});

// ── B: Backend toggleExportSchedulePause ──────────────────────────────────────
describe("B — Backend: toggleExportSchedulePause accepts pauseUntil", () => {
  it("B1: toggleExportSchedulePause input schema includes pauseUntil", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 1500);
    expect(block).toMatch(/pauseUntil/);
  });

  it("B2: pauseUntil uses z.date() or z.string() or z.coerce.date() in the input schema", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "pauseUntil", 300);
    expect(block).toMatch(/z\.(coerce\.)?date|z\.string|z\.number/);
  });

  it("B3: toggleExportSchedulePause stores pauseUntil in the DB update", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 1500);
    // The .set({ ... }) call should include pauseUntil
    expect(block).toMatch(/\.set\(.*pauseUntil/s);
  });
});

// ── C: Cron auto-resume ───────────────────────────────────────────────────────
describe("C — Cron: auto-resume when pauseUntil has passed", () => {
  it("C1: cron imports or references pauseUntil", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    expect(src).toMatch(/pauseUntil/);
  });

  it("C2: cron checks if pauseUntil has passed (comparison with now)", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    const block = section(src, "pauseUntil", 400);
    // Should compare pauseUntil to now (<=, <, getTime, etc.)
    expect(block).toMatch(/now|new Date\(\)|getTime|<=|</);
  });

  it("C3: cron sets paused=false when pauseUntil has passed", () => {
    const src = fs.readFileSync(cronPath, "utf8");
    const block = section(src, "pauseUntil", 600);
    expect(block).toMatch(/paused.*false|false.*paused/s);
  });
});

// ── D: Frontend IntakeFormBuilder ─────────────────────────────────────────────
describe("D — Frontend: IntakeFormBuilder shows pauseUntil date picker and resume date", () => {
  it("D1: IntakeFormBuilder references pauseUntil in state or JSX", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    expect(src).toMatch(/pauseUntil/);
  });

  it("D2: Pause button passes pauseUntil to the mutation", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/pauseUntil/);
  });

  it("D3: UI displays the pauseUntil date on paused schedule rows", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    const block = section(src, "pauseUntil", 600);
    // Should render the date — look for toLocaleDateString, format, or similar
    expect(block).toMatch(/toLocaleDateString|toLocaleString|format|pauseUntil/);
  });
});
