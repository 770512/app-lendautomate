/**
 * admin-doc-payoff-ws.test.ts
 *
 * TDD tests for three features:
 *  1. Admin-side Borrower Submissions review panel (accept/reject/note)
 *  2. Formal payoff request workflow (borrower creates → admin reviews → status badge)
 *  3. Real-time WebSocket notifications (doc status change + payoff status change)
 *
 * All tests are written BEFORE implementation (RED phase).
 * Run: pnpm vitest run server/admin-doc-payoff-ws.test.ts
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

// ─── Source files ─────────────────────────────────────────────────────────────
const borrowerRouterSrc = readFileSync(
  resolve(__dirname, "routers/borrower.ts"),
  "utf8"
);

const servicingRouterSrc = readFileSync(
  resolve(__dirname, "routers/servicing.ts"),
  "utf8"
);

const wsSrc = readFileSync(
  resolve(__dirname, "notificationWebSocket.ts"),
  "utf8"
);

const portalSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx"),
  "utf8"
);

const loanDetailSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/LoanDetail.tsx"),
  "utf8"
);

// ─────────────────────────────────────────────────────────────────────────────
// 1. ADMIN DOCUMENT REVIEW — Backend
// ─────────────────────────────────────────────────────────────────────────────

describe("Admin Doc Review — Backend: getBorrowerSubmissions procedure", () => {
  it("borrower router exposes a getBorrowerSubmissions procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getBorrowerSubmissions\s*:/);
  });

  it("getBorrowerSubmissions is a protectedProcedure (admin-only)", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getBorrowerSubmissions")
    ).slice(0, 600);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("getBorrowerSubmissions accepts a loanId input", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getBorrowerSubmissions")
    ).slice(0, 600);
    expect(block).toMatch(/loanId/);
  });

  it("getBorrowerSubmissions queries borrowerSubmittedDocs table", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getBorrowerSubmissions")
    ).slice(0, 800);
    expect(block).toMatch(/borrowerSubmittedDocs/);
  });

  it("getBorrowerSubmissions returns status field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getBorrowerSubmissions")
    ).slice(0, 800);
    expect(block).toMatch(/status/);
  });
});

describe("Admin Doc Review — Backend: reviewBorrowerSubmission procedure", () => {
  it("borrower router exposes a reviewBorrowerSubmission procedure", () => {
    expect(borrowerRouterSrc).toMatch(/reviewBorrowerSubmission\s*:/);
  });

  it("reviewBorrowerSubmission is a protectedProcedure", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 600);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("reviewBorrowerSubmission accepts docId input", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 600);
    expect(block).toMatch(/docId/);
  });

  it("reviewBorrowerSubmission accepts status input (accepted/rejected)", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 600);
    expect(block).toMatch(/accepted|rejected/);
  });

  it("reviewBorrowerSubmission accepts optional reviewNote", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 600);
    expect(block).toMatch(/reviewNote/);
  });

  it("reviewBorrowerSubmission updates borrowerSubmittedDocs", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 1200);
    expect(block).toMatch(/borrowerSubmittedDocs/);
  });

  it("reviewBorrowerSubmission emits a WebSocket event for the borrower", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("reviewBorrowerSubmission")
    ).slice(0, 1800);
    expect(block).toMatch(/emit|broadcast|WebSocket|docStatus/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. PAYOFF REQUEST WORKFLOW — Backend (Borrower side)
// ─────────────────────────────────────────────────────────────────────────────

describe("Payoff Workflow — Backend: createPayoffRequest procedure (borrower)", () => {
  it("borrower router exposes a createPayoffRequest procedure", () => {
    expect(borrowerRouterSrc).toMatch(/createPayoffRequest\s*:/);
  });

  it("createPayoffRequest is a publicProcedure (token-authenticated)", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 600);
    expect(block).toMatch(/publicProcedure/);
  });

  it("createPayoffRequest accepts a token input", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 600);
    expect(block).toMatch(/token/);
  });

  it("createPayoffRequest accepts a requestedPayoffDate input", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 600);
    expect(block).toMatch(/requestedPayoffDate|payoffDate/);
  });

  it("createPayoffRequest inserts into payoffRequests table", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 1600);
    expect(block).toMatch(/payoffRequests/);
  });

  it("createPayoffRequest notifies the lender via notifyOwner", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 2200);
    expect(block).toMatch(/notifyOwner/);
  });

  it("createPayoffRequest returns the new request id", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("createPayoffRequest")
    ).slice(0, 2200);
    expect(block).toMatch(/id|insertId/);
  });
});

describe("Payoff Workflow — Backend: getMyPayoffRequests procedure (borrower)", () => {
  it("borrower router exposes a getMyPayoffRequests procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getMyPayoffRequests\s*:/);
  });

  it("getMyPayoffRequests is a publicProcedure (token-authenticated)", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getMyPayoffRequests")
    ).slice(0, 600);
    expect(block).toMatch(/publicProcedure/);
  });

  it("getMyPayoffRequests returns status field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getMyPayoffRequests")
    ).slice(0, 800);
    expect(block).toMatch(/status/);
  });

  it("getMyPayoffRequests returns payoffAmount field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getMyPayoffRequests")
    ).slice(0, 800);
    expect(block).toMatch(/payoffAmount/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. WEBSOCKET — Borrower-specific events
// ─────────────────────────────────────────────────────────────────────────────

describe("WebSocket — Borrower real-time events", () => {
  it("notificationWebSocket exports a broadcastToBorrower function", () => {
    expect(wsSrc).toMatch(/broadcastToBorrower/);
  });

  it("broadcastToBorrower accepts a loanId parameter", () => {
    const block = wsSrc.slice(wsSrc.indexOf("broadcastToBorrower")).slice(0, 500);
    expect(block).toMatch(/loanId/);
  });

  it("broadcastToBorrower emits to a borrower-specific room", () => {
    const block = wsSrc.slice(wsSrc.indexOf("broadcastToBorrower")).slice(0, 500);
    expect(block).toMatch(/borrower:|loan:/);
  });

  it("WebSocket server handles borrower:subscribe event for unauthenticated borrowers", () => {
    expect(wsSrc).toMatch(/borrower:subscribe|borrower\.subscribe/);
  });

  it("WebSocket server joins borrower to a loan-specific room on subscribe", () => {
    const block = wsSrc.slice(wsSrc.indexOf("borrower:subscribe") !== -1
      ? wsSrc.indexOf("borrower:subscribe")
      : wsSrc.indexOf("borrower.subscribe")
    ).slice(0, 600);
    expect(block).toMatch(/join|room/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. FRONTEND — BorrowerPortal payoff request UI
// ─────────────────────────────────────────────────────────────────────────────

describe("Payoff Workflow — Frontend: BorrowerPortal", () => {
  it("BorrowerPortal calls createPayoffRequest mutation", () => {
    expect(portalSrc).toMatch(/createPayoffRequest/);
  });

  it("BorrowerPortal shows a 'Request Payoff' button", () => {
    expect(portalSrc).toMatch(/Request Payoff|requestPayoff/i);
  });

  it("BorrowerPortal shows a 'Payoff Requested' status badge when request exists", () => {
    expect(portalSrc).toMatch(/Payoff Requested|payoffRequested|payoff_requested/i);
  });

  it("BorrowerPortal calls getMyPayoffRequests to check existing requests", () => {
    expect(portalSrc).toMatch(/getMyPayoffRequests/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. FRONTEND — LoanDetail Borrower Submissions tab
// ─────────────────────────────────────────────────────────────────────────────

describe("Admin Doc Review — Frontend: LoanDetail Borrower Submissions tab", () => {
  it("LoanDetail has a 'Borrower Submissions' tab trigger", () => {
    expect(loanDetailSrc).toMatch(/Borrower Submissions|borrower-submissions/i);
  });

  it("LoanDetail calls getBorrowerSubmissions query", () => {
    expect(loanDetailSrc).toMatch(/getBorrowerSubmissions/);
  });

  it("LoanDetail calls reviewBorrowerSubmission mutation", () => {
    expect(loanDetailSrc).toMatch(/reviewBorrowerSubmission/);
  });

  it("LoanDetail shows Accept button for submitted documents", () => {
    expect(loanDetailSrc).toMatch(/Accept|accept/);
  });

  it("LoanDetail shows Reject button for submitted documents", () => {
    expect(loanDetailSrc).toMatch(/Reject|reject/);
  });

  it("LoanDetail shows a review note input field", () => {
    expect(loanDetailSrc).toMatch(/reviewNote|review.*note|note.*review/i);
  });

  it("LoanDetail shows document type badge for each submission", () => {
    expect(loanDetailSrc).toMatch(/documentType|document_type/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. FRONTEND — BorrowerPortal WebSocket real-time updates
// ─────────────────────────────────────────────────────────────────────────────

describe("WebSocket — Frontend: BorrowerPortal real-time updates", () => {
  it("BorrowerPortal imports or uses a socket/WebSocket connection", () => {
    expect(portalSrc).toMatch(/socket|Socket|useWebSocket|io\(|socket\.io/i);
  });

  it("BorrowerPortal listens for borrower:docStatusChanged event", () => {
    expect(portalSrc).toMatch(/docStatusChanged|doc.*status.*changed|document.*status/i);
  });

  it("BorrowerPortal listens for borrower:payoffStatusChanged event", () => {
    expect(portalSrc).toMatch(/payoffStatusChanged|payoff.*status.*changed/i);
  });

  it("BorrowerPortal shows a toast or notification on real-time update", () => {
    expect(portalSrc).toMatch(/toast|Toast|notification/i);
  });
});
