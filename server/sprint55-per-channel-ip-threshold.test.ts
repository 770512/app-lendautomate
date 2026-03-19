/**
 * Sprint 55 — Per-Channel Suspicious Login IP Threshold
 *
 * Splits `suspiciousLoginIpThreshold` into two separate tenant settings:
 *   - suspiciousIpThresholdOtp      (default 5) — for email_otp / sms_otp channels
 *   - suspiciousIpThresholdLastName (default 2) — for last_name channel
 *
 * TDD structure:
 *   A — Schema: two new columns exist with correct defaults
 *   B — updateSettings: Zod input accepts both new fields
 *   C — borrowerLogin (last_name channel): reads suspiciousIpThresholdLastName
 *   D — verifyOtp (OTP channels): reads suspiciousIpThresholdOtp
 *   E — BorrowerPortalBranding UI: two separate number inputs
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const schemaSrc   = readFileSync("drizzle/schema.ts",                              "utf8");
const routersSrc  = readFileSync("server/routers.ts",                              "utf8");
const dbSrc       = readFileSync("server/borrower.db.ts",                          "utf8");
const borrowerSrc = readFileSync("server/routers/borrower.ts",                     "utf8");
const brandingSrc = readFileSync("client/src/pages/BorrowerPortalBranding.tsx",    "utf8");

/** Extract a window of `size` chars starting at the first occurrence of `keyword` */
function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A — Schema ────────────────────────────────────────────────────────────────

describe("A — Schema: per-channel IP threshold columns", () => {
  it("A1: suspiciousIpThresholdOtp column exists in tenantSettings", () => {
    expect(schemaSrc).toMatch(/suspiciousIpThresholdOtp/);
  });

  it("A2: suspiciousIpThresholdLastName column exists in tenantSettings", () => {
    expect(schemaSrc).toMatch(/suspiciousIpThresholdLastName/);
  });

  it("A3: suspiciousIpThresholdOtp has a default of 5", () => {
    const block = section(schemaSrc, "suspiciousIpThresholdOtp", 200);
    expect(block).toMatch(/\.default\(5\)/);
  });

  it("A4: suspiciousIpThresholdLastName has a default of 2", () => {
    const block = section(schemaSrc, "suspiciousIpThresholdLastName", 200);
    expect(block).toMatch(/\.default\(2\)/);
  });

  it("A5: old suspiciousLoginIpThreshold column is removed from schema", () => {
    expect(schemaSrc).not.toMatch(/suspiciousLoginIpThreshold/);
  });
});

// ── B — updateSettings Zod input ─────────────────────────────────────────────

describe("B — updateSettings: Zod input accepts per-channel fields", () => {
  it("B1: suspiciousIpThresholdOtp is in the updateSettings Zod input", () => {
    expect(routersSrc).toMatch(/suspiciousIpThresholdOtp/);
  });

  it("B2: suspiciousIpThresholdLastName is in the updateSettings Zod input", () => {
    expect(routersSrc).toMatch(/suspiciousIpThresholdLastName/);
  });

  it("B3: old suspiciousLoginIpThreshold is removed from updateSettings", () => {
    expect(routersSrc).not.toMatch(/suspiciousLoginIpThreshold/);
  });

  it("B4: both fields use z.number().int() validation", () => {
    const block = section(routersSrc, "updateSettings", 8000);
    expect(block).toMatch(/suspiciousIpThresholdOtp.*z\.number\(\)\.int\(\)|z\.number\(\)\.int\(\).*suspiciousIpThresholdOtp/s);
    expect(block).toMatch(/suspiciousIpThresholdLastName.*z\.number\(\)\.int\(\)|z\.number\(\)\.int\(\).*suspiciousIpThresholdLastName/s);
  });
});

// ── C — borrowerLogin (last_name channel) ─────────────────────────────────────

describe("C — borrowerLogin: reads suspiciousIpThresholdLastName", () => {
  it("C1: borrower.db.ts references suspiciousIpThresholdLastName", () => {
    expect(dbSrc).toMatch(/suspiciousIpThresholdLastName/);
  });

  it("C2: old suspiciousLoginIpThreshold is removed from borrower.db.ts", () => {
    expect(dbSrc).not.toMatch(/suspiciousLoginIpThreshold/);
  });

  it("C3: borrowerLogin uses the LastName threshold (not OTP threshold)", () => {
    const block = section(dbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/suspiciousIpThresholdLastName/);
  });

  it("C4: fallback default for LastName threshold is 2", () => {
    const block = section(dbSrc, "borrowerLogin", 6000);
    expect(block).toMatch(/\?\?\s*2/);
  });
});

// ── D — verifyOtp (OTP channels) ─────────────────────────────────────────────

describe("D — verifyOtp: reads suspiciousIpThresholdOtp", () => {
  it("D1: borrower router references suspiciousIpThresholdOtp", () => {
    expect(borrowerSrc).toMatch(/suspiciousIpThresholdOtp/);
  });

  it("D2: old suspiciousLoginIpThreshold is removed from borrower router", () => {
    expect(borrowerSrc).not.toMatch(/suspiciousLoginIpThreshold/);
  });

  it("D3: verifyOtp block reads suspiciousIpThresholdOtp", () => {
    const block = section(borrowerSrc, "verifyOtp", 16000);
    expect(block).toMatch(/suspiciousIpThresholdOtp/);
  });

  it("D4: fallback default for OTP threshold is 5", () => {
    const block = section(borrowerSrc, "verifyOtp", 16000);
    expect(block).toMatch(/\?\?\s*5/);
  });
});

// ── E — BorrowerPortalBranding UI ─────────────────────────────────────────────

describe("E — BorrowerPortalBranding: two separate threshold inputs", () => {
  it("E1: UI references suspiciousIpThresholdOtp", () => {
    expect(brandingSrc).toMatch(/suspiciousIpThresholdOtp/);
  });

  it("E2: UI references suspiciousIpThresholdLastName", () => {
    expect(brandingSrc).toMatch(/suspiciousIpThresholdLastName/);
  });

  it("E3: old suspiciousLoginIpThreshold is removed from BorrowerPortalBranding", () => {
    expect(brandingSrc).not.toMatch(/suspiciousLoginIpThreshold/);
  });

  it("E4: UI has two separate number inputs for the thresholds", () => {
    const otpCount = (brandingSrc.match(/suspiciousIpThresholdOtp/g) ?? []).length;
    const lnCount  = (brandingSrc.match(/suspiciousIpThresholdLastName/g) ?? []).length;
    expect(otpCount).toBeGreaterThanOrEqual(2);
    expect(lnCount).toBeGreaterThanOrEqual(2);
  });

  it("E5: OTP threshold input has a label mentioning OTP or email/SMS", () => {
    const block = section(brandingSrc, "suspiciousIpThresholdOtp", 600);
    expect(block).toMatch(/OTP|Email.*OTP|SMS.*OTP|otp/i);
  });

  it("E6: LastName threshold input has a label mentioning last.?name", () => {
    const block = section(brandingSrc, "suspiciousIpThresholdLastName", 600);
    expect(block).toMatch(/last.?name/i);
  });
});
