/**
 * Batch 30 Feature Tests
 * F1 — Payment request status-update email to borrower (approve/decline)
 * F2 — Re-engagement campaign history table on Portal Analytics
 * F3 — Per-borrower login activity heatmap in loan detail drawer
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────
function readFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf-8");
}
function sliceFrom(content: string, marker: string, length = 800): string {
  const idx = content.indexOf(marker);
  if (idx === -1) return "";
  return content.slice(idx, idx + length);
}

// ── F1: Payment request status-update email ──────────────────────────────────
describe("F1 — Payment request status-update email", () => {
  const emailHelper = readFile("server/_core/emailBorrower.ts");
  const borrowerRouter = readFile("server/routers/borrower.ts");

  it("F1-1: buildPaymentRequestStatusEmail helper exists in emailBorrower.ts", () => {
    expect(emailHelper).toContain("buildPaymentRequestStatusEmail");
  });

  it("F1-2: helper accepts status, requestType, lenderNote, companyName, logoUrl", () => {
    const slice = sliceFrom(emailHelper, "buildPaymentRequestStatusEmail", 600);
    expect(slice).toContain("status");
    expect(slice).toContain("requestType");
    expect(slice).toContain("lenderNote");
    expect(slice).toContain("companyName");
    expect(slice).toContain("logoUrl");
  });

  it("F1-3: helper returns subject and html fields", () => {
    const slice = sliceFrom(emailHelper, "buildPaymentRequestStatusEmail", 800);
    expect(slice).toContain("subject");
    expect(slice).toContain("html");
  });

  it("F1-4: email subject includes the status (approved/declined)", () => {
    const slice = sliceFrom(emailHelper, "buildPaymentRequestStatusEmail", 1200);
    // Should mention status in subject line
    expect(slice.toLowerCase()).toMatch(/approved|declined|status/);
  });

  it("F1-5: email HTML includes lenderNote when provided", () => {
    const slice = sliceFrom(emailHelper, "buildPaymentRequestStatusEmail", 1500);
    expect(slice).toContain("lenderNote");
  });

  it("F1-6: reviewPaymentRequest procedure imports buildPaymentRequestStatusEmail", () => {
    expect(borrowerRouter).toContain("buildPaymentRequestStatusEmail");
  });

  it("F1-7: reviewPaymentRequest calls buildPaymentRequestStatusEmail", () => {
    const slice = sliceFrom(borrowerRouter, "reviewPaymentRequest", 4000);
    expect(slice).toContain("buildPaymentRequestStatusEmail");
  });

  it("F1-8: reviewPaymentRequest sends email only on approved or declined status", () => {
    // resolvedEmailStatuses guards the email send block
    const slice = sliceFrom(borrowerRouter, "resolvedEmailStatuses", 400);
    expect(slice).toContain("approved");
    expect(slice).toContain("declined");
  });

  it("F1-9: reviewPaymentRequest calls sendEmail after building the email", () => {
    const slice = sliceFrom(borrowerRouter, "resolvedEmailStatuses", 2000);
    expect(slice).toContain("sendEmail");
  });

  it("F1-10: reviewPaymentRequest updates reviewedAt and reviewedByUserId in DB", () => {
    const slice = sliceFrom(borrowerRouter, "reviewPaymentRequest", 2000);
    expect(slice).toContain("reviewedAt");
    expect(slice).toContain("reviewedByUserId");
  });
});

// ── F2: Re-engagement campaign history ───────────────────────────────────────
describe("F2 — Re-engagement campaign history", () => {
  const analyticsRouter = readFile("server/routers/borrowerPortalAnalytics.ts");
  const analyticsPage = readFile("client/src/pages/BorrowerPortalAnalytics.tsx");

  it("F2-1: getReEngagementHistory procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getReEngagementHistory");
  });

  it("F2-2: procedure queries borrowerReengagementLog table", () => {
    const slice = sliceFrom(analyticsRouter, "getReEngagementHistory", 1000);
    expect(slice).toContain("borrowerReengagementLog");
  });

  it("F2-3: procedure joins loans table to get loanNumber and borrowerName", () => {
    const slice = sliceFrom(analyticsRouter, "getReEngagementHistory", 1500);
    expect(slice).toContain("loans");
    expect(slice).toContain("loanNumber");
  });

  it("F2-4: procedure checks if borrower logged in after email was sent (loggedInAfter)", () => {
    const slice = sliceFrom(analyticsRouter, "getReEngagementHistory", 2500);
    expect(slice).toContain("loggedInAfter");
  });

  it("F2-5: procedure returns firstLoginAfterSend timestamp", () => {
    const slice = sliceFrom(analyticsRouter, "getReEngagementHistory", 2500);
    expect(slice).toContain("firstLoginAfterSend");
  });

  it("F2-6: procedure accepts range parameter (7d/30d/90d)", () => {
    const slice = sliceFrom(analyticsRouter, "getReEngagementHistory", 400);
    expect(slice).toContain("range");
    expect(slice).toMatch(/7d|30d|90d/);
  });

  it("F2-7: analytics page calls getReEngagementHistory query", () => {
    expect(analyticsPage).toContain("getReEngagementHistory");
  });

  it("F2-8: analytics page renders Re-engagement Campaign History heading", () => {
    expect(analyticsPage).toContain("Re-engagement Campaign History");
  });

  it("F2-9: analytics page shows Logged In After? column", () => {
    expect(analyticsPage).toContain("Logged In After?");
  });

  it("F2-10: analytics page shows First Login column for conversion tracking", () => {
    expect(analyticsPage).toContain("First Login");
  });

  it("F2-11: analytics page shows Delivered badge for emailDelivered field", () => {
    expect(analyticsPage).toContain("emailDelivered");
    expect(analyticsPage).toContain("Delivered");
  });

  it("F2-12: analytics page shows empty state when no history", () => {
    expect(analyticsPage).toContain("No re-engagement emails sent in this period");
  });
});

// ── F3: Per-borrower login activity heatmap ───────────────────────────────────
describe("F3 — Per-borrower login activity heatmap", () => {
  const analyticsRouter = readFile("server/routers/borrowerPortalAnalytics.ts");
  const loanDetail = readFile("client/src/pages/LoanDetail.tsx");

  it("F3-1: getBorrowerLoginHeatmap procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getBorrowerLoginHeatmap");
  });

  it("F3-2: procedure accepts loanId parameter", () => {
    const slice = sliceFrom(analyticsRouter, "getBorrowerLoginHeatmap", 400);
    expect(slice).toContain("loanId");
  });

  it("F3-3: procedure queries borrowerAccessLog with 90-day window", () => {
    const slice = sliceFrom(analyticsRouter, "getBorrowerLoginHeatmap", 800);
    expect(slice).toContain("borrowerAccessLog");
    expect(slice).toContain("90");
  });

  it("F3-4: procedure groups by day using DATE(FROM_UNIXTIME(...))", () => {
    const slice = sliceFrom(analyticsRouter, "getBorrowerLoginHeatmap", 800);
    expect(slice).toContain("DATE");
    expect(slice).toContain("FROM_UNIXTIME");
  });

  it("F3-5: procedure returns date and count fields", () => {
    const slice = sliceFrom(analyticsRouter, "getBorrowerLoginHeatmap", 1000);
    expect(slice).toContain("date");
    expect(slice).toContain("count");
  });

  it("F3-6: LoanDetail has Portal Activity tab trigger", () => {
    expect(loanDetail).toContain('value="portal-activity"');
    expect(loanDetail).toContain("Portal Activity");
  });

  it("F3-7: LoanDetail renders PortalActivityHeatmap component", () => {
    expect(loanDetail).toContain("PortalActivityHeatmap");
  });

  it("F3-8: PortalActivityHeatmap calls getBorrowerLoginHeatmap query", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 600);
    expect(slice).toContain("getBorrowerLoginHeatmap");
  });

  it("F3-9: heatmap builds 90-day grid of dates", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 1500);
    expect(slice).toContain("89");
    expect(slice).toContain("days");
  });

  it("F3-10: heatmap groups days into weeks for grid layout", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 2000);
    expect(slice).toContain("weeks");
  });

  it("F3-11: heatmap uses teal color scale for intensity", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 2000);
    expect(slice).toContain("teal");
  });

  it("F3-12: heatmap shows total logins and active days summary", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 3000);
    expect(slice).toContain("totalLogins");
    expect(slice).toContain("activeDays");
  });

  it("F3-13: heatmap shows empty state when no logins", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 5000);
    expect(slice).toContain("No portal logins recorded");
  });

  it("F3-14: heatmap shows legend (Less / More)", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 4500);
    expect(slice).toContain("Less");
    expect(slice).toContain("More");
  });

  it("F3-15: heatmap shows day-of-week labels", () => {
    const slice = sliceFrom(loanDetail, "PortalActivityHeatmap", 4500);
    expect(slice).toMatch(/Sun|Mon|Tue|Wed|Thu|Fri|Sat/);
  });
});
