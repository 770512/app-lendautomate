/**
 * Sprint 65 — Digest preview modal in Fraud Detection card
 *
 * Tests verify:
 * A. A tRPC procedure getDigestPreviewHtml exists in the tenants router
 * B. The procedure returns HTML built with the buildHtmlEmail helper
 * C. BorrowerPortalBranding.tsx has a "Preview digest email" button
 * D. Clicking the button opens a modal/dialog that renders the HTML preview
 */
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const routersSrc = readFileSync("server/routers.ts", "utf8");
const brandingSrc = readFileSync("client/src/pages/BorrowerPortalBranding.tsx", "utf8");
const digestCronSrc = readFileSync("server/suspicious-login-digest-cron.ts", "utf8");

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A. tRPC procedure ─────────────────────────────────────────────────────────
describe("A. getDigestPreviewHtml procedure in tenants router", () => {
  it("A1 — getDigestPreviewHtml procedure is defined in routers.ts", () => {
    expect(routersSrc).toMatch(/getDigestPreviewHtml/);
  });
  it("A2 — procedure is a protectedProcedure", () => {
    const block = section(routersSrc, "getDigestPreviewHtml", 500);
    expect(block).toMatch(/protectedProcedure/);
  });
  it("A3 — procedure returns an html field", () => {
    const block = section(routersSrc, "getDigestPreviewHtml", 800);
    expect(block).toMatch(/html/);
  });
});

// ── B. HTML built with buildHtmlEmail ─────────────────────────────────────────
describe("B. buildHtmlEmail called in the procedure", () => {
  it("B1 — buildHtmlEmail is exported or referenced from suspicious-login-digest-cron", () => {
    expect(digestCronSrc).toMatch(/buildHtmlEmail/);
  });
  it("B2 — getDigestPreviewHtml calls buildHtmlEmail or imports it", () => {
    const block = section(routersSrc, "getDigestPreviewHtml", 1000);
    expect(block).toMatch(/buildHtmlEmail|digestCron|suspicious.*login.*digest/i);
  });
});

// ── C. Preview button in BorrowerPortalBranding ───────────────────────────────
describe("C. Preview digest email button in Fraud Detection card", () => {
  it("C1 — BorrowerPortalBranding has a 'Preview' or 'preview' button/text near digest", () => {
    const block = section(brandingSrc, "suspiciousLoginDigestEnabled", 3000);
    expect(block).toMatch(/[Pp]review/);
  });
  it("C2 — getDigestPreviewHtml is called in BorrowerPortalBranding", () => {
    expect(brandingSrc).toMatch(/getDigestPreviewHtml/);
  });
  it("C3 — a state variable tracks whether the preview modal is open", () => {
    expect(brandingSrc).toMatch(/previewOpen|digestPreviewOpen|showPreview|previewModal/);
  });
});

// ── D. Modal renders HTML preview ─────────────────────────────────────────────
describe("D. Modal renders the HTML digest preview", () => {
  it("D1 — a Dialog or modal component is used in BorrowerPortalBranding", () => {
    expect(brandingSrc).toMatch(/Dialog|Modal|modal/);
  });
  it("D2 — dangerouslySetInnerHTML or iframe is used to render the HTML preview", () => {
    const block = section(brandingSrc, "getDigestPreviewHtml", 2000);
    expect(block).toMatch(/dangerouslySetInnerHTML|iframe|srcDoc/);
  });
  it("D3 — the preview state is toggled by the Preview button", () => {
    const block = section(brandingSrc, "previewOpen|digestPreviewOpen|showPreview|previewModal", 500);
    expect(block).toMatch(/true|false|!prev/);
  });
});
