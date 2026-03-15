/**
 * borrower-portal-selfservice.test.ts
 *
 * TDD tests for the three Borrower Portal self-service features:
 *  1. Loan Status Overview — enhanced KPI cards, status timeline, payoff quote procedure
 *  2. Payment History — allocation breakdown, CSV export, summary stats
 *  3. Document Upload — borrower-initiated uploads (not just responding to lender requests),
 *     drag-and-drop UI, proactive document submission
 *
 * All tests are written BEFORE implementation (RED phase).
 * Run: pnpm vitest run server/borrower-portal-selfservice.test.ts
 */

import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const borrowerRouterSrc = readFileSync(
  resolve(__dirname, "routers/borrower.ts"),
  "utf8"
);

const borrowerDbSrc = readFileSync(
  resolve(__dirname, "borrower.db.ts"),
  "utf8"
);

const portalSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx"),
  "utf8"
);

// ─────────────────────────────────────────────────────────────────────────────
// 1. LOAN STATUS OVERVIEW — Backend
// ─────────────────────────────────────────────────────────────────────────────

describe("Loan Status Overview — Backend: getPayoffQuote procedure", () => {
  it("borrower router exposes a getPayoffQuote procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getPayoffQuote\s*:/);
  });

  it("getPayoffQuote accepts a token and an optional asOfDate", () => {
    expect(borrowerRouterSrc).toMatch(/asOfDate.*optional|optional.*asOfDate/);
  });

  it("getPayoffQuote returns payoffAmount field", () => {
    expect(borrowerRouterSrc).toMatch(/payoffAmount/);
  });

  it("getPayoffQuote returns perDiem field", () => {
    expect(borrowerRouterSrc).toMatch(/perDiem/);
  });

  it("getPayoffQuote returns goodThroughDate field", () => {
    expect(borrowerRouterSrc).toMatch(/goodThroughDate/);
  });

  it("getPayoffQuote uses requireBorrowerSession for auth", () => {
    // The procedure must gate access through the session helper
    const payoffBlock = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getPayoffQuote")
    );
    expect(payoffBlock.slice(0, 600)).toContain("requireBorrowerSession");
  });
});

describe("Loan Status Overview — Backend: getLoanStatus procedure", () => {
  it("borrower router exposes a getLoanStatus procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getLoanStatus\s*:/);
  });

  it("getLoanStatus returns status field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getLoanStatus")
    ).slice(0, 800);
    expect(block).toMatch(/status/);
  });

  it("getLoanStatus returns daysUntilMaturity or maturityDate", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getLoanStatus")
    ).slice(0, 800);
    expect(block).toMatch(/daysUntilMaturity|maturityDate/);
  });

  it("getLoanStatus returns totalPaid field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getLoanStatus")
    ).slice(0, 2000);
    expect(block).toMatch(/totalPaid/);
  });

  it("getLoanStatus returns outstandingBalance or currentPrincipal", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getLoanStatus")
    ).slice(0, 2000);
    expect(block).toMatch(/outstandingBalance|currentPrincipal/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. PAYMENT HISTORY — Backend
// ─────────────────────────────────────────────────────────────────────────────

describe("Payment History — Backend: getPaymentSummary procedure", () => {
  it("borrower router exposes a getPaymentSummary procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getPaymentSummary\s*:/);
  });

  it("getPaymentSummary returns totalPaid field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getPaymentSummary")
    ).slice(0, 600);
    expect(block).toMatch(/totalPaid/);
  });

  it("getPaymentSummary returns totalInterestPaid field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getPaymentSummary")
    ).slice(0, 600);
    expect(block).toMatch(/totalInterestPaid/);
  });

  it("getPaymentSummary returns totalPrincipalPaid field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getPaymentSummary")
    ).slice(0, 600);
    expect(block).toMatch(/totalPrincipalPaid/);
  });

  it("getPaymentSummary returns paymentCount field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getPaymentSummary")
    ).slice(0, 600);
    expect(block).toMatch(/paymentCount/);
  });
});

describe("Payment History — Backend: getTransactionsCsv procedure", () => {
  it("borrower router exposes a getTransactionsCsv procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getTransactionsCsv\s*:/);
  });

  it("getTransactionsCsv returns a csv string field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getTransactionsCsv")
    ).slice(0, 900);
    expect(block).toMatch(/csv/);
  });

  it("getTransactionsCsv returns a filename field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getTransactionsCsv")
    ).slice(0, 900);
    expect(block).toMatch(/filename/);
  });

  it("getTransactionsCsv uses requireBorrowerSession", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getTransactionsCsv")
    ).slice(0, 600);
    expect(block).toContain("requireBorrowerSession");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. DOCUMENT UPLOAD — Backend: borrower-initiated uploads
// ─────────────────────────────────────────────────────────────────────────────

describe("Document Upload — Backend: submitDocument (borrower-initiated)", () => {
  it("borrower router exposes a submitDocument procedure", () => {
    expect(borrowerRouterSrc).toMatch(/submitDocument\s*:/);
  });

  it("submitDocument accepts documentType field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 800);
    expect(block).toMatch(/documentType/);
  });

  it("submitDocument accepts documentName field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 800);
    expect(block).toMatch(/documentName/);
  });

  it("submitDocument accepts fileBase64 field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 800);
    expect(block).toMatch(/fileBase64/);
  });

  it("submitDocument accepts mimeType field", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 800);
    expect(block).toMatch(/mimeType/);
  });

   it("submitDocument uploads to S3 via storagePut", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 1300);
    expect(block).toMatch(/storagePut/);
  });

   it("submitDocument notifies the lender via notifyOwner", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 1700);
    expect(block).toMatch(/notifyOwner/);
  });

  it("submitDocument returns fileUrl in response", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("submitDocument")
    ).slice(0, 1300);;
    expect(block).toMatch(/fileUrl/);
  });
});

describe("Document Upload — Backend: getMyDocuments (borrower-submitted docs)", () => {
  it("borrower router exposes a getMyDocuments procedure", () => {
    expect(borrowerRouterSrc).toMatch(/getMyDocuments\s*:/);
  });

  it("getMyDocuments uses requireBorrowerSession", () => {
    const block = borrowerRouterSrc.slice(
      borrowerRouterSrc.indexOf("getMyDocuments")
    ).slice(0, 600);
    expect(block).toContain("requireBorrowerSession");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. LOAN STATUS OVERVIEW — Frontend
// ─────────────────────────────────────────────────────────────────────────────

describe("Loan Status Overview — Frontend: KPI cards and status", () => {
  it("BorrowerPortal calls getPayoffQuote tRPC procedure", () => {
    expect(portalSrc).toMatch(/getPayoffQuote/);
  });

  it("BorrowerPortal calls getLoanStatus tRPC procedure", () => {
    expect(portalSrc).toMatch(/getLoanStatus/);
  });

  it("BorrowerPortal shows a Loan Health or Status section", () => {
    expect(portalSrc).toMatch(/Loan Health|Loan Status|status.*overview|Status Overview/i);
  });

  it("BorrowerPortal shows days until maturity or maturity countdown", () => {
    expect(portalSrc).toMatch(/daysUntilMaturity|days.*maturity|maturity.*days/i);
  });

  it("BorrowerPortal shows total paid stat", () => {
    expect(portalSrc).toMatch(/totalPaid|Total Paid/i);
  });

  it("BorrowerPortal shows payoff amount from getPayoffQuote", () => {
    expect(portalSrc).toMatch(/payoffAmount|Payoff Amount/i);
  });

  it("BorrowerPortal shows per diem from payoff quote", () => {
    expect(portalSrc).toMatch(/perDiem|Per Diem|per diem/i);
  });

  it("BorrowerPortal shows good-through date from payoff quote", () => {
    expect(portalSrc).toMatch(/goodThroughDate|Good Through|good.through/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. PAYMENT HISTORY — Frontend
// ─────────────────────────────────────────────────────────────────────────────

describe("Payment History — Frontend: allocation breakdown and summary", () => {
  it("BorrowerPortal calls getPaymentSummary tRPC procedure", () => {
    expect(portalSrc).toMatch(/getPaymentSummary/);
  });

  it("BorrowerPortal calls getTransactionsCsv tRPC procedure", () => {
    expect(portalSrc).toMatch(/getTransactionsCsv/);
  });

  it("BorrowerPortal shows allocated principal in payment rows", () => {
    expect(portalSrc).toMatch(/allocatedPrincipal|Allocated Principal|Principal Paid/i);
  });

  it("BorrowerPortal shows allocated interest in payment rows", () => {
    expect(portalSrc).toMatch(/allocatedInterest|Allocated Interest|Interest Paid/i);
  });

  it("BorrowerPortal shows a Download CSV or Export button for payment history", () => {
    expect(portalSrc).toMatch(/Download CSV|Export CSV|export.*csv|csv.*export/i);
  });

  it("BorrowerPortal shows total interest paid summary stat", () => {
    expect(portalSrc).toMatch(/totalInterestPaid|Total Interest/i);
  });

  it("BorrowerPortal shows total principal paid summary stat", () => {
    expect(portalSrc).toMatch(/totalPrincipalPaid|Total Principal/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. DOCUMENT UPLOAD — Frontend
// ─────────────────────────────────────────────────────────────────────────────

describe("Document Upload — Frontend: proactive upload and drag-and-drop", () => {
  it("BorrowerPortal calls submitDocument tRPC mutation", () => {
    expect(portalSrc).toMatch(/submitDocument/);
  });

  it("BorrowerPortal calls getMyDocuments tRPC query", () => {
    expect(portalSrc).toMatch(/getMyDocuments/);
  });

  it("BorrowerPortal has a drag-and-drop upload zone (onDrop or onDragOver)", () => {
    expect(portalSrc).toMatch(/onDrop|onDragOver|drag.*drop|dragover/i);
  });

  it("BorrowerPortal has a document type selector for borrower-initiated uploads", () => {
    expect(portalSrc).toMatch(/documentType|Document Type|doc.*type/i);
  });

  it("BorrowerPortal shows a section for borrower-submitted documents", () => {
    expect(portalSrc).toMatch(/My Documents|Submitted Documents|Your Documents|borrower.*submitted/i);
  });

  it("BorrowerPortal shows upload status badge on submitted documents", () => {
    expect(portalSrc).toMatch(/submitted|under_review|Submitted|Under Review/i);
  });

  it("BorrowerPortal shows file size in submitted document rows", () => {
    expect(portalSrc).toMatch(/fileSize|file.*size|size.*file/i);
  });
});
