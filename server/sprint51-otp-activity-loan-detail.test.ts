/**
 * Sprint 51 — OTP Activity Sub-section in Loan Detail
 *
 * Verifies that:
 * 1. A `getOtpEventsByLoan` procedure exists in the nativeEsign router
 * 2. It joins nativeEnvelopes to get all OTP events for all envelopes on a loan
 * 3. LoanDetail.tsx has an OTP Activity sub-section in the Borrower Portal tab
 * 4. The sub-section shows signer name, event type, and timestamp
 * 5. The sub-section is a compact timeline (not a full table)
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const routerPath = path.resolve(__dirname, "../server/routers/nativeEsign.ts");
const loanDetailPath = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");
const routerSrc = fs.existsSync(routerPath) ? fs.readFileSync(routerPath, "utf-8") : "";
const loanDetailSrc = fs.existsSync(loanDetailPath) ? fs.readFileSync(loanDetailPath, "utf-8") : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, windowSize = 4000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — getOtpEventsByLoan procedure exists in nativeEsign router
// ─────────────────────────────────────────────────────────────────────────────
describe("A — getOtpEventsByLoan procedure exists in nativeEsign router", () => {
  it("A1: nativeEsign router exports getOtpEventsByLoan", () => {
    expect(routerSrc).toContain("getOtpEventsByLoan");
  });

  it("A2: getOtpEventsByLoan accepts a loanId input", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 2000);
    expect(block).toMatch(/loanId/);
  });

  it("A3: getOtpEventsByLoan is a protectedProcedure", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 500);
    expect(block).toMatch(/protectedProcedure/);
  });

  it("A4: getOtpEventsByLoan joins nativeEnvelopes to filter by loanId", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/nativeEnvelopes/);
  });

  it("A5: getOtpEventsByLoan filters to OTP event types", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/otp_sent|otp_verified|otp_failed/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — getOtpEventsByLoan returns signer name and event metadata
// ─────────────────────────────────────────────────────────────────────────────
describe("B — getOtpEventsByLoan returns signer name and event metadata", () => {
  it("B1: getOtpEventsByLoan joins nativeSigners for signer name", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/nativeSigners/);
  });

  it("B2: getOtpEventsByLoan returns eventType field", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/eventType/);
  });

  it("B3: getOtpEventsByLoan returns createdAt timestamp", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/createdAt/);
  });

  it("B4: getOtpEventsByLoan returns signerName", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/signerName|signer_name/);
  });

  it("B5: getOtpEventsByLoan orders results by createdAt DESC", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    expect(block).toMatch(/DESC|desc/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — LoanDetail has an OTP Activity sub-section in the Borrower Portal tab
// ─────────────────────────────────────────────────────────────────────────────
describe("C — LoanDetail has an OTP Activity sub-section in the Borrower Portal tab", () => {
  it("C1: LoanDetail calls getOtpEventsByLoan", () => {
    expect(loanDetailSrc).toContain("getOtpEventsByLoan");
  });

  it("C2: LoanDetail has an OTP Activity heading or label", () => {
    expect(loanDetailSrc).toMatch(/OTP Activity|OTP Events|otp.activity|otp.events/i);
  });

  it("C3: OTP Activity section is inside the borrower-portal tab", () => {
    const block = section(loanDetailSrc, "borrower-portal", 22000);
    expect(block).toMatch(/getOtpEventsByLoan|OTP Activity|OTP Events|OtpActivityCard/i);
  });

  it("C4: OTP Activity section shows event type", () => {
    const block = section(loanDetailSrc, "getOtpEventsByLoan", 4000);
    expect(block).toMatch(/eventType|event_type|event\.type/i);
  });

  it("C5: OTP Activity section shows signer name", () => {
    const block = section(loanDetailSrc, "getOtpEventsByLoan", 4000);
    expect(block).toMatch(/signerName|signer_name|signer\.name/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — OTP Activity section handles empty state and loading
// ─────────────────────────────────────────────────────────────────────────────
describe("D — OTP Activity section handles empty state and loading", () => {
  it("D1: OTP Activity section has a loading state", () => {
    const block = section(loanDetailSrc, "getOtpEventsByLoan", 4000);
    expect(block).toMatch(/isLoading|Skeleton|skeleton|Loading/i);
  });

  it("D2: OTP Activity section has an empty state message", () => {
    const block = section(loanDetailSrc, "getOtpEventsByLoan", 4000);
    expect(block).toMatch(/No OTP|no otp|No activity|no activity|length === 0|\.length === 0/i);
  });

  it("D3: OTP Activity section limits the number of events shown", () => {
    const block = section(routerSrc, "getOtpEventsByLoan", 3000);
    // Should have a limit to prevent unbounded results
    expect(block).toMatch(/limit\(|\.limit/i);
  });
});
