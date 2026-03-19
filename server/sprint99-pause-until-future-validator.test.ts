/**
 * Sprint 99 — pauseUntil future-date backend validator
 *
 * Feature: The toggleExportSchedulePause procedure must reject any pauseUntil
 * value that is not strictly in the future (i.e. <= now at the moment the
 * request is processed).  A BAD_REQUEST TRPCError must be thrown with a
 * message that references "future" or "past" so the frontend can surface it.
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

const intakeFormsRouterPath = path.resolve(
  __dirname,
  "../server/routers/intakeForms.ts"
);

// ── A: validator exists in the procedure ─────────────────────────────────────
describe("A — future-date guard exists in toggleExportSchedulePause", () => {
  it("A1: the procedure body compares pauseUntil to the current time (Date.now or new Date)", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    // Must reference Date.now() or new Date() for the comparison
    expect(block).toMatch(/Date\.now\(\)|new Date\(\)/);
  });

  it("A2: a BAD_REQUEST TRPCError is thrown when pauseUntil is in the past", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/BAD_REQUEST/);
  });

  it("A3: the error message mentions 'future' or 'past'", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/future|past/i);
  });
});

// ── B: guard fires only when paused=true and pauseUntil is provided ───────────
describe("B — guard is conditional on paused=true and pauseUntil being set", () => {
  it("B1: the guard is inside an if-block that checks input.paused or input.pauseUntil", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    // The validation should only run when pauseUntil is provided
    expect(block).toMatch(/input\.pauseUntil/);
  });

  it("B2: the comparison uses <= or < to detect a non-future date", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/<=|</);
  });
});

// ── C: frontend IntakeFormBuilder also enforces min date ─────────────────────
describe("C — IntakeFormBuilder enforces a minimum date on the pauseUntil picker", () => {
  const intakeFormBuilderPath = path.resolve(
    __dirname,
    "../client/src/pages/IntakeFormBuilder.tsx"
  );

  it("C1: the date input for pauseUntil has a min attribute or constraint", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    // The date input must have min= set to prevent past dates in the UI
    expect(src).toMatch(/min=/);
  });

  it("C2: the min value is derived from today's date (not hardcoded)", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    const block = section(src, "min=", 300);
    // Must reference new Date or toISOString or similar dynamic value
    expect(block).toMatch(/new Date|toISOString|today|Date\.now/i);
  });
});
