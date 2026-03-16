/**
 * Native e-Sign Sprint 6 — TDD Test Suite
 *
 * Tests for:
 * 1. SMS OTP delivery via Twilio for sms_otp signers
 * 2. Envelope search and filtering (searchEnvelopes procedure)
 * 3. Visual signing progress stepper on NativeEnvelopeDetail
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "fs";
import path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTER_PATH = path.resolve(__dirname, "./routers/nativeEsign.ts");
const SMS_HELPER_PATH = path.resolve(__dirname, "./_core/sms.ts");
const SIGNING_CEREMONY_PATH = path.resolve(__dirname, "../client/src/pages/SigningCeremonyPage.tsx");
const ENVELOPES_LIST_PATH = path.resolve(__dirname, "../client/src/pages/NativeEnvelopesList.tsx");
const ENVELOPE_DETAIL_PATH = path.resolve(__dirname, "../client/src/pages/NativeEnvelopeDetail.tsx");

let schema: string;
let router: string;
let smsHelper: string;
let signingCeremony: string;
let envelopesList: string;
let envelopeDetail: string;

beforeAll(() => {
  schema = readFileSync(SCHEMA_PATH, "utf-8");
  router = readFileSync(ROUTER_PATH, "utf-8");
  smsHelper = readFileSync(SMS_HELPER_PATH, "utf-8");
  signingCeremony = readFileSync(SIGNING_CEREMONY_PATH, "utf-8");
  envelopesList = readFileSync(ENVELOPES_LIST_PATH, "utf-8");
  envelopeDetail = readFileSync(ENVELOPE_DETAIL_PATH, "utf-8");
});

// ─── 1. Schema ────────────────────────────────────────────────────────────────
describe("Schema: Sprint 6 columns", () => {
  it("nativeSigners has phoneNumber column for SMS OTP", () => {
    const idx = schema.indexOf("export const nativeSigners");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toContain("phoneNumber");
  });
});

// ─── 2. SMS Helper ────────────────────────────────────────────────────────────
describe("SMS Helper: server/_core/sms.ts", () => {
  it("exports a sendSms function", () => {
    expect(smsHelper).toContain("sendSms");
    expect(smsHelper).toContain("export");
  });

  it("uses TWILIO_ACCOUNT_SID environment variable", () => {
    expect(smsHelper).toContain("TWILIO_ACCOUNT_SID");
  });

  it("uses TWILIO_AUTH_TOKEN environment variable", () => {
    expect(smsHelper).toContain("TWILIO_AUTH_TOKEN");
  });

  it("uses TWILIO_PHONE_NUMBER environment variable", () => {
    expect(smsHelper).toContain("TWILIO_PHONE_NUMBER");
  });

  it("accepts a to phone number and message body", () => {
    expect(smsHelper).toContain("to");
    expect(smsHelper).toContain("body");
  });
});

// ─── 3. Backend: sendOtp SMS path ─────────────────────────────────────────────
describe("Backend: sendOtp SMS path", () => {
  it("sendOtp procedure accepts optional phoneNumber input", () => {
    const idx = router.indexOf("sendOtp: publicProcedure");
    const block = router.slice(idx, idx + 600);
    expect(block).toContain("phoneNumber");
  });

  it("sendOtp branches on verificationMethod sms_otp", () => {
    const idx = router.indexOf("sendOtp: publicProcedure");
    const block = router.slice(idx, idx + 1200);
    expect(block).toContain("sms_otp");
    expect(block).toContain("sendSms");
  });

  it("sendOtp sends email for email_otp method", () => {
    const idx = router.indexOf("sendOtp: publicProcedure");
    const block = router.slice(idx, idx + 1200);
    expect(block).toContain("email_otp");
    expect(block).toContain("sendEmail");
  });
});

// ─── 4. Backend: searchEnvelopes procedure ────────────────────────────────────
describe("Backend: searchEnvelopes procedure", () => {
  it("searchEnvelopes procedure exists in nativeEsign router", () => {
    expect(router).toContain("searchEnvelopes");
  });

  it("searchEnvelopes accepts a query string input", () => {
    const idx = router.indexOf("searchEnvelopes");
    const block = router.slice(idx, idx + 600);
    expect(block).toContain("query");
  });

  it("searchEnvelopes accepts a status filter", () => {
    const idx = router.indexOf("searchEnvelopes");
    const block = router.slice(idx, idx + 600);
    expect(block).toContain("status");
  });

  it("searchEnvelopes accepts dateFrom and dateTo filters", () => {
    const idx = router.indexOf("searchEnvelopes");
    const block = router.slice(idx, idx + 800);
    expect(block).toContain("dateFrom");
    expect(block).toContain("dateTo");
  });

  it("searchEnvelopes accepts a signerEmail filter", () => {
    const idx = router.indexOf("searchEnvelopes");
    const block = router.slice(idx, idx + 800);
    expect(block).toContain("signerEmail");
  });
});

// ─── 5. Backend: getSignerProgress procedure ──────────────────────────────────
describe("Backend: getSignerProgress procedure", () => {
  it("getSignerProgress procedure exists in nativeEsign router", () => {
    expect(router).toContain("getSignerProgress");
  });

  it("getSignerProgress accepts envelopeId input", () => {
    const idx = router.indexOf("getSignerProgress");
    const block = router.slice(idx, idx + 400);
    expect(block).toContain("envelopeId");
  });

  it("getSignerProgress returns signer status and audit events", () => {
    const idx = router.indexOf("getSignerProgress");
    const block = router.slice(idx, idx + 1000);
    expect(block).toContain("nativeAuditEvents");
  });
});

// ─── 6. Frontend: SigningCeremonyPage SMS OTP ─────────────────────────────────
describe("Frontend: SigningCeremonyPage SMS OTP", () => {
  it("shows phone number input for sms_otp verification", () => {
    expect(signingCeremony).toContain("sms_otp");
    expect(signingCeremony).toContain("phoneNumber");
  });

  it("passes phoneNumber to sendOtp mutation", () => {
    expect(signingCeremony).toContain("phoneNumber");
    expect(signingCeremony).toContain("sendOtp");
  });
});

// ─── 7. Frontend: NativeEnvelopesList search and filtering ───────────────────
describe("Frontend: NativeEnvelopesList search and filtering", () => {
  it("has a search input field", () => {
    expect(envelopesList).toContain("search");
    expect(envelopesList).toContain("Search");
  });

  it("has a status filter", () => {
    expect(envelopesList).toContain("statusFilter");
  });

  it("has a date range filter (dateFrom)", () => {
    expect(envelopesList).toContain("dateFrom");
  });

  it("has a signer email filter", () => {
    expect(envelopesList).toContain("signerEmail");
  });

  it("calls searchEnvelopes procedure when filters are active", () => {
    expect(envelopesList).toContain("searchEnvelopes");
  });
});

// ─── 8. Frontend: NativeEnvelopeDetail signing stepper ───────────────────────
describe("Frontend: NativeEnvelopeDetail signing progress stepper", () => {
  it("calls getSignerProgress procedure", () => {
    expect(envelopeDetail).toContain("getSignerProgress");
  });

  it("renders a visual stepper with signer steps", () => {
    // Should have step indicators
    expect(envelopeDetail).toContain("stepper");
  });

  it("shows signedAt timestamp per signer", () => {
    expect(envelopeDetail).toContain("signedAt");
  });

  it("shows ipAddress from audit trail", () => {
    expect(envelopeDetail).toContain("ipAddress");
  });

  it("shows declined status with reason", () => {
    expect(envelopeDetail).toContain("declineReason");
  });
});
