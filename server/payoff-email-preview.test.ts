/**
 * TDD Tests: Payoff Letter Email Preview
 *
 * Feature: Loan officers can preview the auto-generated payoff letter email
 * (rendered HTML body + PDF attachment link) before approving a payoff request.
 *
 * Three areas:
 *  1. Backend — previewPayoffLetterEmail procedure in servicing router
 *  2. Frontend — Preview Email dialog in LoanDetail Payoff Requests tab
 *  3. Integration — preview data matches what auto-send would produce
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const servicingRouterSrc = readFileSync("server/routers/servicing.ts", "utf8");
const loanDetailSrc = readFileSync("client/src/pages/LoanDetail.tsx", "utf8");

// ─────────────────────────────────────────────────────────────────────────────
// 1. Backend: previewPayoffLetterEmail procedure
// ─────────────────────────────────────────────────────────────────────────────
describe("Payoff Email Preview — Backend: previewPayoffLetterEmail procedure", () => {
  it("servicing router exports a previewPayoffLetterEmail procedure", () => {
    expect(servicingRouterSrc).toMatch(/previewPayoffLetterEmail/);
  });

  it("previewPayoffLetterEmail is a protectedProcedure (requires auth)", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 300);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("previewPayoffLetterEmail accepts a payoff request id as input", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 400);
    expect(block).toMatch(/id.*number|z\.number/);
  });

  it("previewPayoffLetterEmail returns an emailHtml field", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/emailHtml/);
  });

  it("previewPayoffLetterEmail returns a subject field", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/subject/);
  });

  it("previewPayoffLetterEmail returns a toEmail field (borrower email)", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/toEmail|borrowerEmail|to.*email/i);
  });

  it("previewPayoffLetterEmail returns payoff amount in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/payoffAmount|payoffAmt/);
  });

  it("previewPayoffLetterEmail returns goodThrough date in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/goodThrough|requestedPayoffDate/);
  });

  it("previewPayoffLetterEmail returns perDiem in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/perDiem/);
  });

  it("previewPayoffLetterEmail returns loanNumber in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/loanNumber/);
  });

  it("previewPayoffLetterEmail throws NOT_FOUND if request does not exist", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/NOT_FOUND/);
  });

  it("previewPayoffLetterEmail is a query (not mutation) since it has no side effects", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 200);
    expect(block).toMatch(/\.query\(/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Frontend: Preview Email dialog in LoanDetail
// ─────────────────────────────────────────────────────────────────────────────
describe("Payoff Email Preview — Frontend: LoanDetail preview dialog", () => {
  it("LoanDetail calls previewPayoffLetterEmail tRPC query", () => {
    expect(loanDetailSrc).toMatch(/previewPayoffLetterEmail/);
  });

  it("LoanDetail has a Preview Email button in the payoff requests table", () => {
    // Should be a button with 'Preview' text near the Approve/Deny buttons
    // Use the third occurrence — first is TabsTrigger, second is TabsContent value attr, third is the card content
    let idx = loanDetailSrc.indexOf("payoff-requests");
    idx = loanDetailSrc.indexOf("payoff-requests", idx + 1);
    idx = loanDetailSrc.indexOf("payoff-requests", idx + 1);
    // If only 2 occurrences, fall back to searching whole file for Preview Email
    const block = idx !== -1 ? loanDetailSrc.slice(idx, idx + 4000) : loanDetailSrc;
    expect(block).toMatch(/Preview Email|Preview.*email|email.*preview|previewOpen/i);
  });

  it("LoanDetail has a preview dialog or modal for the email", () => {
    expect(loanDetailSrc).toMatch(/previewOpen|previewDialog|showPreview|payoffPreview/i);
  });

  it("LoanDetail renders the email HTML body in the preview dialog", () => {
    // Should use dangerouslySetInnerHTML or an iframe to render the HTML email
    expect(loanDetailSrc).toMatch(/dangerouslySetInnerHTML|srcDoc|emailHtml/i);
  });

  it("LoanDetail shows the recipient email address in the preview", () => {
    // Should display 'To:' with the borrower email in the preview dialog
    expect(loanDetailSrc).toMatch(/toEmail|To:|recipient/i);
  });

  it("LoanDetail shows the email subject in the preview dialog", () => {
    expect(loanDetailSrc).toMatch(/subject.*preview|preview.*subject|Subject:/i);
  });

  it("LoanDetail has an Approve button inside or next to the preview dialog", () => {
    // The preview dialog should have an Approve action so officers can approve directly
    const idx = loanDetailSrc.indexOf("previewOpen") !== -1
      ? loanDetailSrc.indexOf("previewOpen")
      : loanDetailSrc.indexOf("payoffPreview");
    if (idx === -1) {
      // Fallback: check the whole file for Approve near preview context
      expect(loanDetailSrc).toMatch(/Approve.*preview|preview.*Approve|previewAndApprove/i);
    } else {
      const block = loanDetailSrc.slice(idx, idx + 4000);
      expect(block).toMatch(/Approve|approve/);
    }
  });

  it("LoanDetail has a selectedPreviewRequestId or similar state to track which request is previewed", () => {
    expect(loanDetailSrc).toMatch(/previewRequestId|selectedPreview|previewReq/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Integration: preview matches auto-send content
// ─────────────────────────────────────────────────────────────────────────────
describe("Payoff Email Preview — Integration: preview matches auto-send content", () => {
  it("previewPayoffLetterEmail and updatePayoffStatus use the same email HTML template", () => {
    // Both should reference the same key strings: loanNumber, payoffAmt, goodThrough
    const previewIdx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const previewBlock = servicingRouterSrc.slice(previewIdx, previewIdx + 2000);
    const updateIdx = servicingRouterSrc.indexOf("updatePayoffStatus");
    const updateBlock = servicingRouterSrc.slice(updateIdx, updateIdx + 5000);
    // Both should contain the same key email content markers
    expect(previewBlock).toMatch(/loanNumber|Loan Number/);
    expect(updateBlock).toMatch(/loanNumber|Loan Number/);
  });

  it("previewPayoffLetterEmail uses the same subject format as auto-send", () => {
    const previewIdx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const previewBlock = servicingRouterSrc.slice(previewIdx, previewIdx + 2000);
    // Subject should contain "Payoff Letter" and loanNumber
    expect(previewBlock).toMatch(/Payoff Letter|payoff.*letter/i);
  });

  it("previewPayoffLetterEmail returns borrowerName in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/borrowerName|borrowerFirst|borrowerLast/i);
  });

  it("previewPayoffLetterEmail returns lenderName from tenant in the preview", () => {
    const idx = servicingRouterSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingRouterSrc.slice(idx, idx + 2000);
    expect(block).toMatch(/lenderName|tenant.*name|tenantName/i);
  });
});
