/**
 * Sprint 92 — Submission Field Answer Diff
 *
 * When a loan officer opens a submission in the Lead detail inbox, the drawer
 * should highlight the original submitted value alongside the current lead field
 * value so discrepancies are immediately visible.
 *
 * Test IDs: A (diff map helper), B (lead field mapping), C (diff rendering),
 *           D (match vs mismatch styling), E (drawer integration)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const leadDetailPath = path.resolve(
  __dirname,
  "../client/src/pages/LeadDetail.tsx"
);

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx < 0) return "";
  return src.slice(idx, idx + size);
}

function sectionN(src: string, keyword: string, n: number, size = 2000): string {
  let idx = -1;
  for (let i = 0; i < n; i++) {
    idx = src.indexOf(keyword, idx + 1);
    if (idx < 0) return "";
  }
  return src.slice(idx, idx + size);
}

// ── A — Diff map helper ───────────────────────────────────────────────────────
describe("A — Sprint 92: A diff map helper maps submission answers to lead fields", () => {
  it("A1: A diffMap or leadFieldMap constant/function is defined in LeadDetail.tsx", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    expect(src).toMatch(/diffMap|leadFieldMap|FIELD_MAP|fieldDiffMap/i);
  });

  it("A2: The map includes at least 'email' as a key", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "diffMap", 1500) || section(src, "leadFieldMap", 1500) || section(src, "FIELD_MAP", 1500) || section(src, "fieldDiffMap", 1500);
    expect(block).toMatch(/email/);
  });

  it("A3: The map includes at least 'phone' as a key", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "diffMap", 1500) || section(src, "leadFieldMap", 1500) || section(src, "FIELD_MAP", 1500) || section(src, "fieldDiffMap", 1500);
    expect(block).toMatch(/phone/);
  });
});

// ── B — Lead field mapping ────────────────────────────────────────────────────
describe("B — Sprint 92: Lead field values are accessible for comparison", () => {
  it("B1: lead.email is referenced in the drawer section (via diffMap or direct)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    // diffMap maps 'email' key to lead.email via lead[leadKey]; check either form
    expect(drawerBlock).toMatch(/lead\.email|lead\?\.email|lead\[leadKey\]|diffMap/);
  });

  it("B2: lead.phone is referenced in the drawer section (via diffMap or direct)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    // diffMap maps 'phone' key to lead.phone via lead[leadKey]; check either form
    expect(drawerBlock).toMatch(/lead\.phone|lead\?\.phone|lead\[leadKey\]|diffMap/);
  });
});

// ── C — Diff rendering ────────────────────────────────────────────────────────
describe("C — Sprint 92: The drawer renders both submitted and current values", () => {
  it("C1: 'Submitted' label appears in the field answers table header", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/Submitted/);
  });

  it("C2: 'Current' label appears in the field answers table header", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/Current/);
  });

  it("C3: A third table column is present (Field, Submitted, Current)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    // Count <th> occurrences in the drawer block
    const thCount = (drawerBlock.match(/<th/g) ?? []).length;
    expect(thCount).toBeGreaterThanOrEqual(3);
  });
});

// ── D — Match vs mismatch styling ─────────────────────────────────────────────
describe("D — Sprint 92: Mismatched values are visually highlighted", () => {
  it("D1: A mismatch indicator class is applied (e.g. text-amber, text-orange, bg-amber, bg-orange)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/text-amber|text-orange|bg-amber|bg-orange|text-yellow|bg-yellow/);
  });

  it("D2: A match indicator class is applied (e.g. text-green, bg-green, text-emerald)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/text-green|bg-green|text-emerald|bg-emerald/);
  });

  it("D3: The diff styling is conditional (ternary or conditional class)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    // Should have a ternary or conditional expression near the diff classes
    expect(drawerBlock).toMatch(/\?.*text-amber|\?.*text-orange|\?.*text-green|currentVal.*===|currentVal.*!=/);
  });
});

// ── E — Drawer integration ────────────────────────────────────────────────────
describe("E — Sprint 92: The diff is integrated into the existing submission drawer", () => {
  it("E1: The drawer still shows the submittedAt timestamp", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/submittedAt/);
  });

  it("E2: The drawer still shows the reviewedAt badge", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const drawerBlock = section(src, "Submission Detail", 4000);
    expect(drawerBlock).toMatch(/reviewedAt/);
  });
});
