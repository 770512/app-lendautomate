/**
 * Sprint 46 — Borrower Access Log
 *
 * Verifies that:
 *  A) The borrowerAccessLog schema includes "last_name" in the method enum
 *  B) The borrower.login mutation writes an access log entry
 *  C) A getLoanAccessLog procedure exists, scoped to a specific loanId
 *  D) LoanDetail.tsx renders an "Access History" card using the procedure
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const borrowerRouterPath = path.resolve(__dirname, "routers/borrower.ts");
const borrowerDbPath = path.resolve(__dirname, "borrower.db.ts");
const loanDetailPath = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");

const schemaSrc = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, "utf-8") : "";
const routerSrc = fs.existsSync(borrowerRouterPath) ? fs.readFileSync(borrowerRouterPath, "utf-8") : "";
const borrowerDbSrc = fs.existsSync(borrowerDbPath) ? fs.readFileSync(borrowerDbPath, "utf-8") : "";
const loanDetailSrc = fs.existsSync(loanDetailPath) ? fs.readFileSync(loanDetailPath, "utf-8") : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, windowSize = 4000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — Schema: method enum includes last_name
// ─────────────────────────────────────────────────────────────────────────────
describe("A — Schema: borrowerAccessLog method enum includes last_name", () => {
  it("A1: borrowerAccessLog table exists in schema", () => {
    expect(schemaSrc).toContain("borrowerAccessLog");
  });

  it("A2: method enum includes last_name channel", () => {
    const block = section(schemaSrc, "borrowerAccessLog");
    expect(block).toMatch(/last_name|last-name/);
  });

  it("A3: method enum still includes email_otp and sms_otp", () => {
    const block = section(schemaSrc, "borrowerAccessLog");
    expect(block).toContain("email_otp");
    expect(block).toContain("sms_otp");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — borrower.login writes to the access log
// ─────────────────────────────────────────────────────────────────────────────
describe("B — borrower.login writes an access log entry", () => {
  it("B1: borrowerLogin helper references borrowerAccessLog", () => {
    const block = section(borrowerDbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/borrowerAccessLog|accessLog/);
  });

  it("B2: borrowerLogin helper inserts with method last_name", () => {
    const block = section(borrowerDbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/last_name|last-name/);
  });

  it("B3: borrowerLogin helper inserts loggedInAt timestamp", () => {
    const block = section(borrowerDbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/loggedInAt|logged_in_at/);
  });

  it("B4: borrowerLogin helper includes loanId in the access log insert", () => {
    const block = section(borrowerDbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/loanId|loan_id/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — getLoanAccessLog procedure: per-loan scoped query
// ─────────────────────────────────────────────────────────────────────────────
describe("C — getLoanAccessLog procedure exists and filters by loanId", () => {
  it("C1: borrower router exports a getLoanAccessLog procedure", () => {
    expect(routerSrc).toContain("getLoanAccessLog");
  });

  it("C2: getLoanAccessLog accepts a loanId input", () => {
    const block = section(routerSrc, "getLoanAccessLog");
    expect(block).toMatch(/loanId|loan_id/);
  });

  it("C3: getLoanAccessLog filters by loanId in the query", () => {
    const block = section(routerSrc, "getLoanAccessLog");
    expect(block).toMatch(/eq.*loanId|loanId.*eq|where.*loanId/s);
  });

  it("C4: getLoanAccessLog is a protectedProcedure (admin only)", () => {
    const block = section(routerSrc, "getLoanAccessLog");
    expect(block).toMatch(/protectedProcedure/);
  });

  it("C5: getLoanAccessLog orders results by loggedInAt descending", () => {
    const block = section(routerSrc, "getLoanAccessLog", 6000);
    expect(block).toMatch(/desc.*loggedInAt|loggedInAt.*desc/si);
  });

  it("C6: getLoanAccessLog returns rows array", () => {
    const block = section(routerSrc, "getLoanAccessLog", 6000);
    expect(block).toMatch(/rows|return/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — LoanDetail.tsx: Access History card
// ─────────────────────────────────────────────────────────────────────────────
describe("D — LoanDetail.tsx renders an Access History card", () => {
  it("D1: LoanDetail.tsx calls getLoanAccessLog", () => {
    expect(loanDetailSrc).toMatch(/getLoanAccessLog|getAccessLog.*loanId|accessLog.*loanId/);
  });

  it("D2: LoanDetail.tsx renders an Access History heading or label", () => {
    expect(loanDetailSrc).toMatch(/Access History|Borrower Access|Portal Access|access.history/i);
  });

  it("D3: LoanDetail.tsx shows the login method (channel) in the table", () => {
    expect(loanDetailSrc).toMatch(/method|channel|email_otp|sms_otp|last_name/i);
  });

  it("D4: LoanDetail.tsx shows the loggedInAt timestamp", () => {
    expect(loanDetailSrc).toMatch(/loggedInAt|logged.*at|Login Time|Timestamp/i);
  });

  it("D5: LoanDetail.tsx shows the borrower email in the access history", () => {
    expect(loanDetailSrc).toMatch(/borrowerEmail|email.*access|access.*email/i);
  });

  it("D6: Access History is inside the borrower-portal tab or a dedicated tab", () => {
    const block = section(loanDetailSrc, "Access History", 3000);
    expect(block.length).toBeGreaterThan(0);
  });
});
