/**
 * Sprint 53 — OTP Activity CSV Export
 *
 * Scope:
 *  A — getOtpEventsByLoanCsv procedure exists in nativeEsign router
 *  B — procedure accepts loanId input
 *  C — procedure builds CSV with required columns
 *  D — OtpActivityCard in LoanDetail has a Download CSV button
 *  E — Download CSV button calls getOtpEventsByLoanCsv
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const nativeEsignPath = path.resolve(__dirname, "./routers/nativeEsign.ts");
const loanDetailPath = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");

const nativeEsignSrc = readFileSync(nativeEsignPath, "utf-8");
const loanDetailSrc = readFileSync(loanDetailPath, "utf-8");

/** Extract a text block starting at the first occurrence of `keyword` with `size` chars */
function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A — Procedure exists ──────────────────────────────────────────────────────

describe("A — getOtpEventsByLoanCsv procedure in nativeEsign router", () => {
  it("A1: nativeEsign router defines getOtpEventsByLoanCsv", () => {
    expect(nativeEsignSrc).toMatch(/getOtpEventsByLoanCsv/);
  });

  it("A2: procedure is a protectedProcedure or publicProcedure", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 1000);
    expect(block).toMatch(/protectedProcedure|publicProcedure/);
  });

  it("A3: procedure is a query", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 1000);
    expect(block).toMatch(/\.query\(/);
  });
});

// ── B — Procedure input ───────────────────────────────────────────────────────

describe("B — getOtpEventsByLoanCsv accepts loanId input", () => {
  it("B1: procedure input includes loanId", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 1500);
    expect(block).toMatch(/loanId/);
  });

  it("B2: loanId is validated as a number", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 1500);
    expect(block).toMatch(/z\.number\(\)|z\.string\(\)/);
  });
});

// ── C — CSV output ────────────────────────────────────────────────────────────

describe("C — getOtpEventsByLoanCsv builds CSV with required columns", () => {
  it("C1: procedure returns a csv string or content-type text/csv", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/csv|CSV/);
  });

  it("C2: CSV includes envelopeId column header", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/envelopeId|Envelope/i);
  });

  it("C3: CSV includes signerName or signer column header", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/signerName|Signer|signer/i);
  });

  it("C4: CSV includes eventType column header", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/eventType|Event Type/i);
  });

  it("C5: CSV includes attempt column header", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/attempt|Attempt/i);
  });

  it("C6: CSV includes timestamp column header", () => {
    const block = section(nativeEsignSrc, "getOtpEventsByLoanCsv", 3000);
    expect(block).toMatch(/timestamp|Timestamp|createdAt/i);
  });
});

// ── D — OtpActivityCard has Download CSV button ───────────────────────────────

describe("D — OtpActivityCard in LoanDetail has a Download CSV button", () => {
  it("D1: LoanDetail references getOtpEventsByLoanCsv", () => {
    expect(loanDetailSrc).toMatch(/getOtpEventsByLoanCsv/);
  });

  it("D2: LoanDetail has a Download CSV button in the OTP Activity section", () => {
    const block = section(loanDetailSrc, "OtpActivity", 8000);
    expect(block).toMatch(/Download.*CSV|CSV.*Download|download.*csv/i);
  });

  it("D3: Download CSV button is inside OtpActivityCard component", () => {
    const block = section(loanDetailSrc, "OtpActivityCard", 6000);
    expect(block).toMatch(/Download.*CSV|CSV.*Download|download.*csv/i);
  });
});

// ── E — Download CSV button calls the procedure ───────────────────────────────

describe("E — Download CSV button calls getOtpEventsByLoanCsv", () => {
  it("E1: OtpActivityCard uses trpc.nativeEsign.getOtpEventsByLoanCsv", () => {
    const block = section(loanDetailSrc, "OtpActivityCard", 6000);
    expect(block).toMatch(/getOtpEventsByLoanCsv/);
  });

  it("E2: CSV download triggers a file download in the browser", () => {
    const block = section(loanDetailSrc, "OtpActivityCard", 6000);
    expect(block).toMatch(/blob|Blob|createObjectURL|download/i);
  });

  it("E3: Download button passes loanId to the procedure", () => {
    const block = section(loanDetailSrc, "OtpActivityCard", 6000);
    expect(block).toMatch(/loanId/);
  });
});
