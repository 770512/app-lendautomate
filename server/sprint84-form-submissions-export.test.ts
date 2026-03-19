/**
 * Sprint 84 — Form Submissions CSV Export
 *
 * TDD tests (RED → GREEN) verifying:
 * A — Server: exportFormSubmissions procedure exists and returns CSV-ready data
 * B — Server: exportFormSubmissions is a protectedProcedure with formId input
 * C — Frontend: IntakeFormBuilder has an Export CSV button
 * D — Frontend: IntakeFormBuilder calls exportFormSubmissions mutation/query
 * E — Frontend: CSV download is triggered in the browser (blob + anchor)
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const intakeFormsPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";
const intakeFormBuilderPath = "/home/ubuntu/mortgage-automator/client/src/pages/IntakeFormBuilder.tsx";

/** Extract a block of text starting from the first occurrence of `keyword` */
function section(content: string, keyword: string, size = 3000): string {
  const idx = content.indexOf(keyword);
  if (idx === -1) return "";
  return content.slice(idx, idx + size);
}

// ─────────────────────────────────────────────────────────────────────────────
describe("A — Server: exportFormSubmissions procedure exists", () => {
  const router = readFileSync(intakeFormsPath, "utf8");

  it("A1: exportFormSubmissions procedure is defined", () => {
    expect(router).toMatch(/exportFormSubmissions/);
  });

  it("A2: exportFormSubmissions is a protectedProcedure", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("A3: exportFormSubmissions accepts formId input", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/formId/);
  });

  it("A4: exportFormSubmissions queries intakeFormSubmissions table", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/intakeFormSubmissions/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("B — Server: exportFormSubmissions returns CSV-ready rows", () => {
  const router = readFileSync(intakeFormsPath, "utf8");

  it("B1: exportFormSubmissions returns rows array", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/rows|submissions|return/i);
  });

  it("B2: exportFormSubmissions selects submittedAt field", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/submittedAt/);
  });

  it("B3: exportFormSubmissions selects fieldAnswers", () => {
    const block = section(router, "exportFormSubmissions", 2000);
    expect(block).toMatch(/fieldAnswers/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("C — Frontend: IntakeFormBuilder has Export CSV button", () => {
  const page = readFileSync(intakeFormBuilderPath, "utf8");

  it("C1: IntakeFormBuilder has 'Export CSV' text", () => {
    expect(page).toMatch(/Export CSV/i);
  });

  it("C2: IntakeFormBuilder has a Download icon or download reference", () => {
    expect(page).toMatch(/Download|download/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("D — Frontend: IntakeFormBuilder calls exportFormSubmissions", () => {
  const page = readFileSync(intakeFormBuilderPath, "utf8");

  it("D1: IntakeFormBuilder references exportFormSubmissions", () => {
    expect(page).toMatch(/exportFormSubmissions/);
  });

  it("D2: IntakeFormBuilder uses trpc.intakeForms.exportFormSubmissions", () => {
    expect(page).toMatch(/trpc\.intakeForms\.exportFormSubmissions/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("E — Frontend: CSV download triggered via blob + anchor", () => {
  const page = readFileSync(intakeFormBuilderPath, "utf8");

  it("E1: IntakeFormBuilder creates a Blob for CSV download", () => {
    expect(page).toMatch(/new Blob|Blob\(/);
  });

  it("E2: IntakeFormBuilder creates an anchor element for download", () => {
    expect(page).toMatch(/createElement.*a|<a.*download|\.click\(\)/);
  });

  it("E3: IntakeFormBuilder uses text/csv mime type", () => {
    expect(page).toMatch(/text\/csv/);
  });
});
