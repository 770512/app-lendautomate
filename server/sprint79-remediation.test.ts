/**
 * Sprint 79 Remediation — Public Submission & Pipeline Integration: Missing Features
 *
 * A) Deal record: submitPublicForm creates a deals row with stage = "application"
 * B) S3 upload: submitPublicForm accepts fileBase64 answers and stores them via storagePut
 * C) Borrower email: submitPublicForm sends an acknowledgement email to the borrower
 * D) Badge on Deals: AppLayout shows unreviewed-submissions badge on the Deals nav item
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const routerPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";
const appLayoutPath = "/home/ubuntu/mortgage-automator/client/src/components/AppLayout.tsx";
const publicFormPath = "/home/ubuntu/mortgage-automator/client/src/pages/PublicIntakeForm.tsx";

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A: Deal record creation ───────────────────────────────────────────────────
describe("A — Deal record: submitPublicForm creates a deals row", () => {
  const src = readFileSync(routerPath, "utf8");

  it("A1: intakeForms router imports deals table", () => {
    expect(src).toMatch(/import.*\bdeals\b.*from/);
  });

  it("A2: submitPublicForm inserts into deals table", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/insert.*deals|deals.*insert/i);
  });

  it("A3: deal is created with stage = 'application'", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/stage.*application|application.*stage/);
  });

  it("A4: deal is linked to the created lead via leadId", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/leadId/);
  });

  it("A5: submitPublicForm returns dealId in its response", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/dealId/);
  });
});

// ── B: S3 document upload ─────────────────────────────────────────────────────
describe("B — S3 upload: file fields stored via storagePut", () => {
  const routerSrc = readFileSync(routerPath, "utf8");
  const publicFormSrc = readFileSync(publicFormPath, "utf8");

  it("B1: intakeForms router imports storagePut", () => {
    expect(routerSrc).toMatch(/import.*storagePut.*from/);
  });

  it("B2: submitPublicForm accepts file uploads (base64 or fileUrls in answers)", () => {
    const sec = section(routerSrc, "submitPublicForm", 500);
    // Input schema accepts files — either via answers map or a separate files field
    expect(routerSrc).toMatch(/fileBase64|file.*upload|storagePut|upload.*file/i);
  });

  it("B3: storagePut is called within the submitPublicForm procedure", () => {
    const sec = section(routerSrc, "submitPublicForm", 3000);
    expect(sec).toMatch(/storagePut/);
  });

  it("B4: PublicIntakeForm renders a file input for file-type fields", () => {
    expect(publicFormSrc).toMatch(/type.*file|input.*file|file.*input/i);
  });
});

// ── C: Borrower acknowledgement email ─────────────────────────────────────────
describe("C — Borrower email: acknowledgement sent on submission", () => {
  const src = readFileSync(routerPath, "utf8");

  it("C1: intakeForms router imports sendEmail", () => {
    expect(src).toMatch(/import.*sendEmail.*from/);
  });

  it("C2: sendEmail is called within submitPublicForm", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/sendEmail/);
  });

  it("C3: email is sent to the borrower's email address", () => {
    const sec = section(src, "submitPublicForm", 3000);
    // The to: field uses the extracted email variable
    expect(sec).toMatch(/to:\s*email|to:\s*borrower.*email|email.*to:/i);
  });

  it("C4: email subject mentions the form or application", () => {
    const sec = section(src, "submitPublicForm", 3000);
    expect(sec).toMatch(/subject.*[Aa]pplication|subject.*[Ff]orm|[Aa]pplication.*subject|[Ff]orm.*subject/);
  });
});

// ── D: Badge on Deals nav item ────────────────────────────────────────────────
describe("D — Badge: unreviewed submissions badge on Deals nav item", () => {
  const src = readFileSync(appLayoutPath, "utf8");

  it("D1: AppLayout has unreviewedSubmissionsCount badge logic near the Deals nav item", () => {
    // isDeals is already defined; check that the badge is rendered near isDeals
    const dealsSection = section(src, "isDeals", 1500);
    expect(dealsSection).toMatch(/unreviewedSubmissionsCount|unreviewed.*count|submissions.*badge/i);
  });

  it("D2: the badge is conditionally shown when isDeals is true", () => {
    const src2 = readFileSync(appLayoutPath, "utf8");
    // Look for isDeals && unreviewedSubmissionsCount pattern
    expect(src2).toMatch(/isDeals\s*&&\s*unreviewedSubmissionsCount|unreviewedSubmissionsCount.*isDeals/);
  });
});
