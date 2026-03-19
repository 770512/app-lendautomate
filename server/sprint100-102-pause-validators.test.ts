/**
 * Sprints 100–102 — pauseUntil validation suite
 *
 * Sprint 100: Surface BAD_REQUEST errors in the UI via toast.error(e.message)
 *   — The onError handler for toggleExportSchedulePause must call toast.error
 *     with the server's error message (e.message), not a hardcoded string.
 *
 * Sprint 101: Minimum lead time — pauseUntil must be at least 1 hour in the future
 *   — Backend: throw BAD_REQUEST if pauseUntil < Date.now() + 3_600_000
 *   — Error message must mention "hour" or "60 minutes" or "3600"
 *
 * Sprint 102: Maximum pause duration — pauseUntil must be within 90 days
 *   — Backend: throw BAD_REQUEST if pauseUntil > Date.now() + 90 * 86_400_000
 *   — Error message must mention "90 days" or "90" or "maximum"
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

const intakeFormBuilderPath = path.resolve(
  __dirname,
  "../client/src/pages/IntakeFormBuilder.tsx"
);
const intakeFormsRouterPath = path.resolve(
  __dirname,
  "../server/routers/intakeForms.ts"
);

// ── Sprint 100: onError surfaces e.message via toast.error ───────────────────
describe("Sprint 100 — onError surfaces server message in toast", () => {
  it("S100-A1: toggleExportSchedulePause onError calls toast.error with e.message", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    // Find the toggleExportSchedulePause mutation block and check onError
    const block = section(src, "toggleExportSchedulePause", 600);
    // Must use e.message (not a hardcoded string) in the toast.error call
    expect(block).toMatch(/toast\.error\(\s*e\.message\s*\)/);
  });

  it("S100-A2: onError does NOT use a hardcoded fallback string that hides the server message", () => {
    const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 600);
    // Should not replace e.message with a generic string like "Something went wrong"
    expect(block).not.toMatch(/toast\.error\(\s*["'`](?!.*e\.message)/);
  });
});

// ── Sprint 101: minimum 1-hour lead time ─────────────────────────────────────
describe("Sprint 101 — minimum 1-hour lead time validator", () => {
  it("S101-A1: backend references 3_600_000 or 3600 * 1000 or 60 * 60 for the 1-hour threshold", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/3_600_000|3600\s*\*\s*1000|60\s*\*\s*60\s*\*\s*1000/);
  });

  it("S101-A2: a BAD_REQUEST is thrown for the minimum lead-time violation", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    // Must have at least two BAD_REQUEST throws (one for past, one for < 1 hour)
    const matches = block.match(/BAD_REQUEST/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("S101-A3: the 1-hour error message mentions 'hour' or '60 minutes' or '3600'", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    // Find the error message near the 3_600_000 / 3600 check
    const block = section(src, "3_600_000", 400) ||
                  section(src, "3600 * 1000", 400) ||
                  section(src, "60 * 60 * 1000", 400);
    expect(block).toMatch(/hour|60 minutes|3600/i);
  });
});

// ── Sprint 102: maximum 90-day duration ──────────────────────────────────────
describe("Sprint 102 — maximum 90-day pause duration validator", () => {
  it("S102-A1: backend references 90 days in milliseconds (90 * 86_400_000 or equivalent)", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    expect(block).toMatch(/90\s*\*\s*86_400_000|90\s*\*\s*86400\s*\*\s*1000|7_776_000_000/);
  });

  it("S102-A2: a BAD_REQUEST is thrown for the maximum duration violation", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "toggleExportSchedulePause", 2000);
    // Must have at least three BAD_REQUEST throws (past, < 1 hour, > 90 days)
    const matches = block.match(/BAD_REQUEST/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });

  it("S102-A3: the 90-day error message mentions '90' and ('day' or 'maximum')", () => {
    const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
    const block = section(src, "90 *", 400) ||
                  section(src, "7_776_000_000", 400);
    expect(block).toMatch(/90/);
    expect(block).toMatch(/day|maximum/i);
  });
});
