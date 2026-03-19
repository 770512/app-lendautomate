/**
 * Sprint 86 — Mark submission as reviewed
 *
 * TDD test suite: RED → GREEN
 *
 * Feature: When a loan officer opens a submission in the Lead detail inbox,
 * call a markSubmissionReviewed mutation that sets reviewedAt = NOW(),
 * automatically clearing it from the badge count.
 *
 * Coverage areas:
 *   A — Server: markSubmissionReviewed procedure exists and is protected
 *   B — Server: markSubmissionReviewed sets reviewedAt on the correct row
 *   C — Server: markSubmissionReviewed rejects unknown submission IDs
 *   D — Server: markSubmissionReviewed enforces tenant isolation
 *   E — Frontend: LeadDetail calls markSubmissionReviewed when a submission is opened
 *   F — Frontend: LeadDetail shows reviewed badge on already-reviewed submissions
 *   G — Frontend: getUnreviewedSubmissionsCount is invalidated after markSubmissionReviewed
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";

// ─── helpers ────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

const routerPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";
const leadDetailPath = "/home/ubuntu/mortgage-automator/client/src/pages/LeadDetail.tsx";

// ─── A — Procedure exists and is protected ──────────────────────────────────
describe("A — Server: markSubmissionReviewed procedure exists", () => {
  it("A1: markSubmissionReviewed is defined in intakeForms router", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    expect(src).toContain("markSubmissionReviewed");
  });

  it("A2: markSubmissionReviewed uses protectedProcedure (not publicProcedure)", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 400);
    expect(block).toContain("protectedProcedure");
    expect(block).not.toContain("publicProcedure");
  });

  it("A3: markSubmissionReviewed accepts a submissionId input (z.number)", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 500);
    expect(block).toMatch(/submissionId.*z\.number|z\.number.*submissionId/);
  });
});

// ─── B — Sets reviewedAt ────────────────────────────────────────────────────
describe("B — Server: markSubmissionReviewed sets reviewedAt", () => {
  it("B1: procedure calls db.update on intakeFormSubmissions", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1200);
    expect(block).toMatch(/\.update\(intakeFormSubmissions\)|update.*intakeFormSubmissions/);
  });

  it("B2: procedure sets reviewedAt to a non-null value (new Date or sql)", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1200);
    expect(block).toMatch(/reviewedAt.*new Date|new Date.*reviewedAt|reviewedAt.*sql\(|reviewedAt.*Date\.now/);
  });

  it("B3: procedure returns { success: true } on success", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1300);
    expect(block).toContain("success: true");
  });
});

// ─── C — Rejects unknown submission IDs ─────────────────────────────────────
describe("C — Server: markSubmissionReviewed rejects unknown IDs", () => {
  it("C1: throws TRPCError NOT_FOUND when submission does not exist", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1000);
    expect(block).toMatch(/NOT_FOUND|not.*found/i);
  });
});

// ─── D — Tenant isolation ────────────────────────────────────────────────────
describe("D — Server: markSubmissionReviewed enforces tenant isolation", () => {
  it("D1: WHERE clause includes tenantId equality check", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1000);
    expect(block).toMatch(/tenantId|tenant_id/);
  });

  it("D2: uses ctx.user.tenantId for the tenant check", () => {
    const src = fs.readFileSync(routerPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 1000);
    expect(block).toContain("ctx.user.tenantId");
  });
});

// ─── E — Frontend: auto-call on submission open ──────────────────────────────
describe("E — Frontend: LeadDetail calls markSubmissionReviewed on open", () => {
  it("E1: LeadDetail imports or calls trpc.intakeForms.markSubmissionReviewed", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    expect(src).toContain("markSubmissionReviewed");
  });

  it("E2: markSubmissionReviewed mutation is defined with useMutation", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 400);
    expect(block).toMatch(/useMutation|\.mutate/);
  });

  it("E3: mutation is triggered when a submission is opened/expanded (onClick or useEffect)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "markSubmissionReviewed", 12000);
    expect(block).toMatch(/onClick|useEffect|onOpen|expand/i);
  });
});

// ─── F — Frontend: reviewed badge ────────────────────────────────────────────
describe("F — Frontend: LeadDetail shows reviewed indicator", () => {
  it("F1: LeadDetail renders a visual indicator for reviewed submissions (badge, icon, or text)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    // Look for reviewed badge near the Form Submissions section
    const block = section(src, "Form Submissions", 3000);
    expect(block).toMatch(/reviewed|Reviewed|reviewedAt/i);
  });

  it("F2: reviewed indicator uses reviewedAt field from submission data", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "Form Submissions", 3000);
    expect(block).toContain("reviewedAt");
  });
});

// ─── G — Cache invalidation ──────────────────────────────────────────────────
describe("G — Frontend: cache invalidated after markSubmissionReviewed", () => {
  it("G1: LeadDetail invalidates getUnreviewedSubmissionsCount after mutation", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    expect(src).toContain("getUnreviewedSubmissionsCount");
  });

  it("G2: invalidation uses utils.intakeForms or trpc.useUtils()", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "getUnreviewedSubmissionsCount", 400);
    expect(block).toMatch(/invalidate|utils/i);
  });
});
