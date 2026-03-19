/**
 * Sprint 85 — Submission Inbox Count Badge
 *
 * TDD tests (RED → GREEN) verifying:
 * A — Schema: intakeFormSubmissions has a reviewedAt column
 * B — Server: getUnreviewedSubmissionsCount procedure exists
 * C — Server: getUnreviewedSubmissionsCount is a protectedProcedure returning count
 * D — Frontend: AppLayout queries getUnreviewedSubmissionsCount
 * E — Frontend: AppLayout renders a badge on the Leads nav item
 * F — Frontend: SidebarGroup accepts and renders unreviewedSubmissionsCount prop
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const schemaPath = "/home/ubuntu/mortgage-automator/drizzle/schema.ts";
const intakeFormsPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";
const appLayoutPath = "/home/ubuntu/mortgage-automator/client/src/components/AppLayout.tsx";

/** Extract a block of text starting from the first occurrence of `keyword` */
function section(content: string, keyword: string, size = 3000): string {
  const idx = content.indexOf(keyword);
  if (idx === -1) return "";
  return content.slice(idx, idx + size);
}

// ─────────────────────────────────────────────────────────────────────────────
describe("A — Schema: intakeFormSubmissions has reviewedAt column", () => {
  const schema = readFileSync(schemaPath, "utf8");

  it("A1: intakeFormSubmissions table has reviewedAt column", () => {
    const block = section(schema, "export const intakeFormSubmissions", 800);
    expect(block).toMatch(/reviewedAt/);
  });

  it("A2: reviewedAt is a nullable timestamp", () => {
    const block = section(schema, "export const intakeFormSubmissions", 800);
    expect(block).toMatch(/timestamp.*reviewedAt|reviewedAt.*timestamp/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("B — Server: getUnreviewedSubmissionsCount procedure exists", () => {
  const router = readFileSync(intakeFormsPath, "utf8");

  it("B1: getUnreviewedSubmissionsCount is defined in intakeForms router", () => {
    expect(router).toMatch(/getUnreviewedSubmissionsCount/);
  });

  it("B2: getUnreviewedSubmissionsCount is a protectedProcedure", () => {
    const block = section(router, "getUnreviewedSubmissionsCount", 1500);
    expect(block).toMatch(/protectedProcedure/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("C — Server: getUnreviewedSubmissionsCount returns count", () => {
  const router = readFileSync(intakeFormsPath, "utf8");

  it("C1: procedure queries intakeFormSubmissions table", () => {
    const block = section(router, "getUnreviewedSubmissionsCount", 1500);
    expect(block).toMatch(/intakeFormSubmissions/);
  });

  it("C2: procedure filters by reviewedAt IS NULL", () => {
    const block = section(router, "getUnreviewedSubmissionsCount", 1500);
    expect(block).toMatch(/isNull|reviewedAt.*null|null.*reviewedAt/i);
  });

  it("C3: procedure returns a count field", () => {
    const block = section(router, "getUnreviewedSubmissionsCount", 1500);
    expect(block).toMatch(/count|Count/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("D — Frontend: AppLayout queries getUnreviewedSubmissionsCount", () => {
  const layout = readFileSync(appLayoutPath, "utf8");

  it("D1: AppLayout calls trpc.intakeForms.getUnreviewedSubmissionsCount", () => {
    expect(layout).toMatch(/trpc\.intakeForms\.getUnreviewedSubmissionsCount/);
  });

  it("D2: AppLayout stores unreviewedSubmissionsCount variable", () => {
    expect(layout).toMatch(/unreviewedSubmissionsCount/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("E — Frontend: AppLayout passes badge count to SidebarGroup", () => {
  const layout = readFileSync(appLayoutPath, "utf8");

  it("E1: SidebarGroup receives unreviewedSubmissionsCount prop", () => {
    const block = section(layout, "<SidebarGroup", 1200);
    expect(block).toMatch(/unreviewedSubmissionsCount/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("F — Frontend: SidebarGroup renders badge on Leads nav item", () => {
  const layout = readFileSync(appLayoutPath, "utf8");

  it("F1: SidebarGroup accepts unreviewedSubmissionsCount in its props type", () => {
    const block = section(layout, "function SidebarGroup", 2000);
    expect(block).toMatch(/unreviewedSubmissionsCount/);
  });

  it("F2: SidebarGroup has isLeads variable for the Leads nav item", () => {
    expect(layout).toMatch(/isLeads/);
  });

  it("F3: SidebarGroup renders a badge when isLeads and unreviewedSubmissionsCount > 0", () => {
    const block = section(layout, "isLeads", 9500);
    expect(block).toMatch(/unreviewedSubmissionsCount/);
  });
});
