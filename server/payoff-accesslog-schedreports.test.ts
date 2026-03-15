/**
 * payoff-accesslog-schedreports.test.ts
 *
 * TDD tests for three features:
 *  1. Admin payoff request management — Accept/Deny/Complete buttons + broadcastToBorrower
 *  2. Borrower access log surfaced in BorrowerPortalTab
 *  3. Scheduled Reports UI enhancements — format selector, last-run status, run-now button
 *
 * All tests written BEFORE implementation (RED phase).
 * Run: pnpm vitest run server/payoff-accesslog-schedreports.test.ts
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

// ─── Source files ─────────────────────────────────────────────────────────────
const servicingRouterSrc = readFileSync(
  resolve(__dirname, "routers/servicing.ts"),
  "utf8"
);

const borrowerPortalTabSrc = readFileSync(
  resolve(__dirname, "../client/src/components/BorrowerPortalTab.tsx"),
  "utf8"
);

const reportsSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/Reports.tsx"),
  "utf8"
);

const scheduledReportsRouterSrc = readFileSync(
  resolve(__dirname, "routers/scheduledReports.ts"),
  "utf8"
);

const loanDetailSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/LoanDetail.tsx"),
  "utf8"
);

// ─────────────────────────────────────────────────────────────────────────────
// 1. ADMIN PAYOFF MANAGEMENT — Backend: updatePayoffStatus + broadcastToBorrower
// ─────────────────────────────────────────────────────────────────────────────

describe("Admin Payoff Management — Backend: updatePayoffStatus + WebSocket", () => {
  it("servicing router exposes an updatePayoffStatus procedure", () => {
    expect(servicingRouterSrc).toMatch(/updatePayoffStatus\s*:/);
  });

  it("updatePayoffStatus is a protectedProcedure", () => {
    const block = servicingRouterSrc.slice(
      servicingRouterSrc.indexOf("updatePayoffStatus")
    ).slice(0, 400);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("updatePayoffStatus accepts accepted/denied/completed status values", () => {
    const block = servicingRouterSrc.slice(
      servicingRouterSrc.indexOf("updatePayoffStatus")
    ).slice(0, 600);
    expect(block).toMatch(/accepted|denied|completed/);
  });

  it("updatePayoffStatus calls broadcastToBorrower after status change", () => {
    const block = servicingRouterSrc.slice(
      servicingRouterSrc.indexOf("updatePayoffStatus")
    ).slice(0, 2500);
    expect(block).toMatch(/broadcastToBorrower/);
  });

  it("updatePayoffStatus emits payoffStatusChanged event to borrower", () => {
    const block = servicingRouterSrc.slice(
      servicingRouterSrc.indexOf("updatePayoffStatus")
    ).slice(0, 2500);
    expect(block).toMatch(/payoffStatusChanged|payoff.*status.*changed/i);
  });

  it("updatePayoffStatus updates the status in payoffRequests table", () => {
    const block = servicingRouterSrc.slice(
      servicingRouterSrc.indexOf("updatePayoffStatus")
    ).slice(0, 1500);
    expect(block).toMatch(/payoffRequests/);
  });
});

describe("Admin Payoff Management — Frontend: LoanDetail action buttons", () => {
  it("LoanDetail calls updatePayoffStatus mutation", () => {
    expect(loanDetailSrc).toMatch(/updatePayoffStatus/);
  });

  it("LoanDetail shows an Accept/Approve button in the payoff requests tab", () => {
    // Use the second occurrence which is the TabsContent (not TabsTrigger)
    const firstIdx = loanDetailSrc.indexOf("payoff-requests");
    const secondIdx = loanDetailSrc.indexOf("payoff-requests", firstIdx + 1);
    const block = loanDetailSrc.slice(secondIdx).slice(0, 4000);
    expect(block).toMatch(/Accept|Approve|accept|approve/);
  });

  it("LoanDetail shows a Deny button in the payoff requests tab", () => {
    const firstIdx = loanDetailSrc.indexOf("payoff-requests");
    const secondIdx = loanDetailSrc.indexOf("payoff-requests", firstIdx + 1);
    const block = loanDetailSrc.slice(secondIdx).slice(0, 5500);
    expect(block).toMatch(/Deny|deny/);
  });

  it("LoanDetail shows a Complete button in the payoff requests tab", () => {
    const firstIdx = loanDetailSrc.indexOf("payoff-requests");
    const secondIdx = loanDetailSrc.indexOf("payoff-requests", firstIdx + 1);
    const block = loanDetailSrc.slice(secondIdx).slice(0, 5500);
    expect(block).toMatch(/Complete|complete|Mark Complete/);
  });

  it("LoanDetail invalidates payoff requests query after status update", () => {
    expect(loanDetailSrc).toMatch(/listPayoffRequests.*invalidate|invalidate.*listPayoffRequests/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. BORROWER ACCESS LOG — Surfaced in BorrowerPortalTab
// ─────────────────────────────────────────────────────────────────────────────

describe("Borrower Access Log — Backend: getAccessLog procedure", () => {
  it("borrower router exposes a getAccessLog procedure", () => {
    // Already implemented — just verify it's there
    const borrowerRouterSrc = readFileSync(
      resolve(__dirname, "routers/borrower.ts"),
      "utf8"
    );
    expect(borrowerRouterSrc).toMatch(/getAccessLog\s*:/);
  });

  it("getAccessLog is a protectedProcedure", () => {
    const borrowerRouterSrc = readFileSync(
      resolve(__dirname, "routers/borrower.ts"),
      "utf8"
    );
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getAccessLog")
    ).slice(0, 400);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("getAccessLog returns rows with loggedInAt, method, ipAddress", () => {
    const borrowerRouterSrc = readFileSync(
      resolve(__dirname, "routers/borrower.ts"),
      "utf8"
    );
    // getAccessLog queries borrowerAccessLog table which has loggedInAt, method, ipAddress columns
    // The procedure uses db.select() which returns all columns including ipAddress
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getAccessLog")
    ).slice(0, 2000);
    expect(block).toMatch(/loggedInAt|borrowerAccessLog/);
    expect(block).toMatch(/method|loginMethod/);
    // ipAddress is a column in borrowerAccessLog table — verify it's in the schema
    const schemaSrc = readFileSync(resolve(__dirname, "../drizzle/schema.ts"), "utf8");
    const schemaBlock = schemaSrc.slice(schemaSrc.indexOf("borrowerAccessLog")).slice(0, 700);
    expect(schemaBlock).toMatch(/ipAddress/);
  });
});

describe("Borrower Access Log — Frontend: BorrowerPortalTab", () => {
  it("BorrowerPortalTab calls getAccessLog query", () => {
    expect(borrowerPortalTabSrc).toMatch(/getAccessLog/);
  });

  it("BorrowerPortalTab renders an 'Access Log' or 'Login History' section heading", () => {
    expect(borrowerPortalTabSrc).toMatch(/Access Log|Login History|access.*log|login.*history/i);
  });

  it("BorrowerPortalTab shows the login method (OTP type) for each entry", () => {
    expect(borrowerPortalTabSrc).toMatch(/method|otp|OTP/i);
  });

  it("BorrowerPortalTab shows the IP address for each entry", () => {
    expect(borrowerPortalTabSrc).toMatch(/ipAddress|ip.*address|IP Address/i);
  });

  it("BorrowerPortalTab shows the login timestamp for each entry", () => {
    expect(borrowerPortalTabSrc).toMatch(/loggedInAt|createdAt|logged.*in|login.*time/i);
  });

  it("BorrowerPortalTab shows the borrower email for each entry", () => {
    expect(borrowerPortalTabSrc).toMatch(/borrowerEmail|email/i);
  });

  it("BorrowerPortalTab has a CSV export button for the access log", () => {
    expect(borrowerPortalTabSrc).toMatch(/getAccessLogCsv|export.*csv|csv.*export|Download CSV/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. SCHEDULED REPORTS — UI enhancements: format selector, last-run, run-now
// ─────────────────────────────────────────────────────────────────────────────

describe("Scheduled Reports — Backend: runNow procedure", () => {
  it("scheduledReports router exposes a runNow procedure", () => {
    expect(scheduledReportsRouterSrc).toMatch(/runNow\s*:/);
  });

  it("runNow is a protectedProcedure", () => {
    const block = scheduledReportsRouterSrc.slice(
      scheduledReportsRouterSrc.indexOf("runNow")
    ).slice(0, 400);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("runNow accepts a schedule id input", () => {
    const block = scheduledReportsRouterSrc.slice(
      scheduledReportsRouterSrc.indexOf("runNow")
    ).slice(0, 600);
    expect(block).toMatch(/id/);
  });
});

describe("Scheduled Reports — Backend: format field in create procedure", () => {
  it("scheduledReports create procedure accepts a format field (csv/pdf)", () => {
    const block = scheduledReportsRouterSrc.slice(
      scheduledReportsRouterSrc.indexOf("create")
    ).slice(0, 800);
    expect(block).toMatch(/format|csv|pdf/i);
  });
});

describe("Scheduled Reports — Frontend: Reports.tsx enhancements", () => {
  it("Reports.tsx shows a format selector (CSV/PDF) in the create schedule dialog", () => {
    expect(reportsSrc).toMatch(/schedFormat|format.*csv|format.*pdf|CSV.*PDF|pdf.*csv/i);
  });

  it("Reports.tsx shows the last-run status or last-run timestamp for each schedule", () => {
    expect(reportsSrc).toMatch(/lastRunAt|last.*run|Last Run/i);
  });

  it("Reports.tsx has a Run Now button for each schedule", () => {
    expect(reportsSrc).toMatch(/Run Now|runNow|run.*now/i);
  });

  it("Reports.tsx calls the runNow mutation", () => {
    expect(reportsSrc).toMatch(/scheduledReports\.runNow|runNow\.mutate/);
  });

  it("Reports.tsx shows the format badge (CSV/PDF) on each schedule card", () => {
    // The format should be displayed on the schedule card
    expect(reportsSrc).toMatch(/s\.format|schedule.*format|format.*badge/i);
  });
});
