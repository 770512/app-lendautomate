/**
 * sprint-payoff-workflow.test.ts
 *
 * TDD tests for the two foundational Payoff Request Workflow gaps:
 * 1. PDF payoff letter — wire instructions section in PDFKit generation
 * 2. PayoffRequests page — detail drawer with full breakdown
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, expect } from "vitest";

const servicingSrc = readFileSync(
  resolve(__dirname, "routers/servicing.ts"),
  "utf-8"
);
const payoffPageSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/PayoffRequests.tsx"),
  "utf-8"
);

// ─── 1. PDF Wire Instructions ─────────────────────────────────────────────────
describe("PDF payoff letter — wire instructions in PDFKit generation", () => {
  const pdfGenIdx = servicingSrc.indexOf("Generate PDF using pdfkit");

  it("PDFKit generation block exists in servicing.ts", () => {
    expect(pdfGenIdx).toBeGreaterThan(-1);
  });

  it("fetches tenantSettings inside the PDF generation block", () => {
    // The block should query tenantSettings to get wire fields
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/tenantSettings|settings.*wire|wire.*settings/i);
  });

  it("includes wireBank in the PDF letter body", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/wireBank|wire.*bank|bank.*wire/i);
  });

  it("includes wireRoutingNumber in the PDF letter body", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/wireRoutingNumber|routing.*number|ABA/i);
  });

  it("includes wireAccountNumber in the PDF letter body", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/wireAccountNumber|account.*number/i);
  });

  it("includes a 'Wire Instructions' heading in the PDF", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/Wire Instructions|wire.*instruction/i);
  });

  it("includes wireSwiftCode in the PDF letter body", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/wireSwiftCode|SWIFT|swift/i);
  });

  it("includes wireReference in the PDF letter body", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    expect(block).toMatch(/wireReference|reference.*memo|memo.*reference/i);
  });

  it("handles missing wire settings gracefully (fallback message)", () => {
    const block = servicingSrc.slice(pdfGenIdx, pdfGenIdx + 5000);
    // Should have a conditional check for wireBank existence
    expect(block).toMatch(/wireBank.*\?|if.*wireBank|settings\?\.wireBank|\|\|/i);
  });
});

// ─── 2. Detail Drawer ─────────────────────────────────────────────────────────
describe("PayoffRequests page — detail drawer with full breakdown", () => {
  it("imports Sheet component from @/components/ui/sheet", () => {
    expect(payoffPageSrc).toMatch(/from.*@\/components\/ui\/sheet|Sheet.*from/i);
  });

  it("has a detailId or selectedId state variable for the detail drawer", () => {
    expect(payoffPageSrc).toMatch(/detailId|selectedId|drawerOpen|detailOpen/i);
  });

  it("has a View Details or Detail button on each row", () => {
    expect(payoffPageSrc).toMatch(/View Details|View Detail|detail.*button|Eye.*icon|EyeIcon/i);
  });

  it("renders a Sheet or Drawer for the detail view", () => {
    expect(payoffPageSrc).toMatch(/<Sheet|<Drawer/i);
  });

  it("shows principalBalance in the detail view", () => {
    expect(payoffPageSrc).toMatch(/principalBalance|Principal Balance/i);
  });

  it("shows accruedInterest in the detail view", () => {
    expect(payoffPageSrc).toMatch(/accruedInterest|Accrued Interest/i);
  });

  it("shows outstandingFees in the detail view", () => {
    expect(payoffPageSrc).toMatch(/outstandingFees|Outstanding Fees/i);
  });

  it("shows perDiem in the detail view", () => {
    expect(payoffPageSrc).toMatch(/perDiem|Per Diem/i);
  });

  it("shows good-through date in the detail view", () => {
    expect(payoffPageSrc).toMatch(/goodThrough|Good.Through|requestedPayoffDate/i);
  });

  it("shows wire instructions section in the detail view", () => {
    expect(payoffPageSrc).toMatch(/Wire Instructions|wire.*instruction/i);
  });

  it("shows wireBank in the detail view", () => {
    expect(payoffPageSrc).toMatch(/wireBank|wire.*bank|bank.*wire/i);
  });

  it("shows notes field in the detail view", () => {
    expect(payoffPageSrc).toMatch(/notes|Notes/i);
  });

  it("has a close button or SheetClose in the detail drawer", () => {
    expect(payoffPageSrc).toMatch(/SheetClose|onClose|setDetailId|setSelectedId|drawerOpen.*false/i);
  });

  it("fetches getPayoffLetterData for the selected request", () => {
    expect(payoffPageSrc).toMatch(/getPayoffLetterData|getPayoffDetail|detailQuery/i);
  });
});

// ─── 3. Help Panel — enhanced payoff section ─────────────────────────────────
describe("HelpPanel — /loans/payoff-requests has wire instructions and detail sections", () => {
  const helpSrc = readFileSync(
    resolve(__dirname, "../client/src/components/HelpPanel.tsx"),
    "utf-8"
  );
  const payoffHelpIdx = helpSrc.indexOf('"/loans/payoff-requests"');

  it("/loans/payoff-requests help entry exists", () => {
    expect(payoffHelpIdx).toBeGreaterThan(-1);
  });

  it("help entry mentions wire instructions", () => {
    const block = helpSrc.slice(payoffHelpIdx, payoffHelpIdx + 3000);
    expect(block).toMatch(/wire.*instruction|Wire.*Instruction/i);
  });

  it("help entry mentions per diem or per-diem", () => {
    const block = helpSrc.slice(payoffHelpIdx, payoffHelpIdx + 3000);
    expect(block).toMatch(/per.diem|Per.Diem/i);
  });

  it("help entry mentions good-through date", () => {
    const block = helpSrc.slice(payoffHelpIdx, payoffHelpIdx + 3000);
    expect(block).toMatch(/good.through|Good.Through/i);
  });

  it("help entry has at least 4 sections", () => {
    const block = helpSrc.slice(payoffHelpIdx, payoffHelpIdx + 3000);
    const sectionCount = (block.match(/title:/g) || []).length;
    expect(sectionCount).toBeGreaterThanOrEqual(4);
  });

  it("help entry has at least 3 tips", () => {
    const block = helpSrc.slice(payoffHelpIdx, payoffHelpIdx + 4000);
    const tipCount = (block.match(/"[^"]{10,}"/g) || []).filter(
      (_, i, arr) => {
        const idx = block.indexOf('"tips"');
        return idx > -1 && block.indexOf(arr[i]) > idx;
      }
    ).length;
    // Count tip strings in the tips array
    const tipsIdx = block.indexOf("tips:");
    if (tipsIdx > -1) {
      const tipsBlock = block.slice(tipsIdx, tipsIdx + 800);
      const tips = (tipsBlock.match(/"[^"]{15,}"/g) || []).length;
      expect(tips).toBeGreaterThanOrEqual(3);
    } else {
      expect(tipsIdx).toBeGreaterThan(-1);
    }
  });
});
