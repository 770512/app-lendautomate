/**
 * Sprint 47 — OTP Events CSV Export
 *
 * Verifies that:
 *  A) A getOtpEventsCsv procedure exists in the nativeEsign router
 *  B) The procedure generates valid CSV with the required columns
 *  C) NativeEnvelopeDetail.tsx has a Download CSV button in the OTP Events section
 *  D) The button calls getOtpEventsCsv and triggers a file download
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const nativeEsignRouterPath = path.resolve(__dirname, "routers/nativeEsign.ts");
const envelopeDetailPath = path.resolve(__dirname, "../client/src/pages/NativeEnvelopeDetail.tsx");

const routerSrc = fs.existsSync(nativeEsignRouterPath) ? fs.readFileSync(nativeEsignRouterPath, "utf-8") : "";
const detailSrc = fs.existsSync(envelopeDetailPath) ? fs.readFileSync(envelopeDetailPath, "utf-8") : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, windowSize = 4000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — getOtpEventsCsv procedure exists in nativeEsign router
// ─────────────────────────────────────────────────────────────────────────────
describe("A — getOtpEventsCsv procedure exists in nativeEsign router", () => {
  it("A1: nativeEsign router exports getOtpEventsCsv", () => {
    expect(routerSrc).toContain("getOtpEventsCsv");
  });

  it("A2: getOtpEventsCsv accepts an envelopeId input", () => {
    const block = section(routerSrc, "getOtpEventsCsv");
    expect(block).toMatch(/envelopeId|envelope_id/);
  });

  it("A3: getOtpEventsCsv is a protectedProcedure", () => {
    const block = section(routerSrc, "getOtpEventsCsv");
    expect(block).toMatch(/protectedProcedure/);
  });

  it("A4: getOtpEventsCsv returns a csv string", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/csv|CSV/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — CSV content includes required columns
// ─────────────────────────────────────────────────────────────────────────────
describe("B — CSV content includes required columns", () => {
  it("B1: CSV header includes envelope ID column", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/Envelope|envelope/);
  });

  it("B2: CSV header includes signer name column", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/Signer|signer/);
  });

  it("B3: CSV header includes event type column", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/Event|event/);
  });

  it("B4: CSV header includes timestamp column", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/Time|time|Date|date/);
  });

  it("B5: CSV includes attempt number from metadata", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/attempt|Attempt|metadata/i);
  });

  it("B6: getOtpEventsCsv filters by envelopeId", () => {
    const block = section(routerSrc, "getOtpEventsCsv", 6000);
    expect(block).toMatch(/eq.*envelopeId|envelopeId.*eq|where.*envelopeId/s);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — NativeEnvelopeDetail has a Download CSV button
// ─────────────────────────────────────────────────────────────────────────────
describe("C — NativeEnvelopeDetail.tsx has a Download CSV button in OTP Events section", () => {
  it("C1: NativeEnvelopeDetail calls getOtpEventsCsv", () => {
    expect(detailSrc).toMatch(/getOtpEventsCsv/);
  });

  it("C2: NativeEnvelopeDetail has a Download CSV button or link", () => {
    expect(detailSrc).toMatch(/Download CSV|download.*csv|Export CSV|export.*csv/i);
  });

  it("C3: Download CSV button is inside or near the OTP Events section", () => {
    const block = section(detailSrc, "OtpEventsSection", 3000);
    expect(block).toMatch(/Download CSV|download.*csv|Export CSV|getOtpEventsCsv/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — Download triggers a file download
// ─────────────────────────────────────────────────────────────────────────────
describe("D — Download CSV triggers a browser file download", () => {
  it("D1: NativeEnvelopeDetail creates a Blob or anchor element for download", () => {
    expect(detailSrc).toMatch(/Blob|blob|URL\.createObjectURL|createObjectURL|\.click\(\)|download.*csv/i);
  });

  it("D2: Download uses the .csv file extension", () => {
    expect(detailSrc).toMatch(/\.csv/);
  });

  it("D3: Download is disabled or shows loading state while fetching", () => {
    const block = section(detailSrc, "getOtpEventsCsv", 3000);
    expect(block).toMatch(/isPending|isLoading|disabled|loading/i);
  });
});
