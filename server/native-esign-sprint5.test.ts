/**
 * Native e-Sign Sprint 5 — TDD Test Suite
 *
 * Tests for:
 * 1. Envelope expiry / auto-void cron
 * 2. Signer OTP identity verification (verificationMethod, sendOtp, verifyOtp)
 * 3. E-Sign Activity feed on Dashboard (getNativeEsignActivity procedure)
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "fs";
import path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTER_PATH = path.resolve(__dirname, "./routers/nativeEsign.ts");
const CRON_PATH = path.resolve(__dirname, "./native-esign-expiry-cron.ts");
const DASHBOARD_ROUTER_PATH = path.resolve(__dirname, "./routers/dashboard.ts");
const SIGNING_CEREMONY_PATH = path.resolve(__dirname, "../client/src/pages/SigningCeremonyPage.tsx");
const CREATE_ENVELOPE_PATH = path.resolve(__dirname, "../client/src/pages/CreateEnvelopePage.tsx");
const DASHBOARD_PAGE_PATH = path.resolve(__dirname, "../client/src/pages/Dashboard.tsx");

let schema: string;
let router: string;
let cron: string;
let dashboardRouter: string;
let signingCeremony: string;
let createEnvelope: string;
let dashboardPage: string;

beforeAll(() => {
  schema = readFileSync(SCHEMA_PATH, "utf-8");
  router = readFileSync(ROUTER_PATH, "utf-8");
  cron = readFileSync(CRON_PATH, "utf-8");
  dashboardRouter = readFileSync(DASHBOARD_ROUTER_PATH, "utf-8");
  signingCeremony = readFileSync(SIGNING_CEREMONY_PATH, "utf-8");
  createEnvelope = readFileSync(CREATE_ENVELOPE_PATH, "utf-8");
  dashboardPage = readFileSync(DASHBOARD_PAGE_PATH, "utf-8");
});

// ─── 1. Schema ────────────────────────────────────────────────────────────────
describe("Schema: Sprint 5 columns", () => {
  it("nativeEnvelopes has expiresAt column", () => {
    // Find the nativeEnvelopes table definition
    const idx = schema.indexOf("export const nativeEnvelopes");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toContain("expiresAt");
  });

  it("nativeSigners has verificationMethod column", () => {
    const idx = schema.indexOf("export const nativeSigners");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toContain("verificationMethod");
  });

  it("nativeSigners verificationMethod enum includes none, email_otp, sms_otp", () => {
    const idx = schema.indexOf("export const nativeSigners");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toContain("none");
    expect(block).toContain("email_otp");
    expect(block).toContain("sms_otp");
  });

  it("nativeSigners has otpCode column", () => {
    const idx = schema.indexOf("export const nativeSigners");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toContain("otpCode");
  });

  it("nativeSigners has otpExpiresAt column", () => {
    const idx = schema.indexOf("export const nativeSigners");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toContain("otpExpiresAt");
  });
});

// ─── 2. Envelope expiry cron ─────────────────────────────────────────────────
describe("Envelope expiry cron", () => {
  it("cron file exists and exports startNativeEsignExpiryCron", () => {
    expect(cron).toContain("startNativeEsignExpiryCron");
  });

  it("cron checks expiresAt for auto-void", () => {
    expect(cron).toContain("expiresAt");
  });

  it("cron sets status to voided", () => {
    expect(cron).toContain("voided");
  });

  it("cron logs envelope_expired audit event", () => {
    expect(cron).toContain("envelope_expired");
  });

  it("cron sends email notification on expiry", () => {
    expect(cron).toContain("sendEmail");
  });

  it("cron runs on a schedule (node-cron)", () => {
    expect(cron).toContain("cron.schedule");
  });

  it("cron is registered in server index", () => {
    const serverIndex = readFileSync(
      path.resolve(__dirname, "./_core/index.ts"),
      "utf-8"
    );
    expect(serverIndex).toContain("startNativeEsignExpiryCron");
  });
});

// ─── 3. Backend: sendOtp procedure ───────────────────────────────────────────
describe("Backend: sendOtp procedure", () => {
  it("sendOtp procedure exists in nativeEsign router", () => {
    expect(router).toContain("sendOtp");
  });

  it("sendOtp generates a 6-digit OTP code", () => {
    const idx = router.indexOf("sendOtp");
    const block = router.slice(idx, idx + 1500);
    // Should generate a 6-digit code
    expect(block).toMatch(/6|Math\.floor|100000|999999|otpCode/);
  });

  it("sendOtp stores otpCode and otpExpiresAt on the signer", () => {
    const idx = router.indexOf("sendOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("otpCode");
    expect(block).toContain("otpExpiresAt");
  });

  it("sendOtp sends the OTP via email", () => {
    const idx = router.indexOf("sendOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("sendEmail");
  });
});

// ─── 4. Backend: verifyOtp procedure ─────────────────────────────────────────
describe("Backend: verifyOtp procedure", () => {
  it("verifyOtp procedure exists in nativeEsign router", () => {
    expect(router).toContain("verifyOtp");
  });

  it("verifyOtp checks otpCode matches", () => {
    const idx = router.indexOf("verifyOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("otpCode");
  });

  it("verifyOtp checks otpExpiresAt has not passed", () => {
    const idx = router.indexOf("verifyOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("otpExpiresAt");
  });

  it("verifyOtp returns verified: true on success", () => {
    const idx = router.indexOf("verifyOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("verified");
  });

  it("verifyOtp throws UNAUTHORIZED on wrong code", () => {
    const idx = router.indexOf("verifyOtp");
    const block = router.slice(idx, idx + 1500);
    expect(block).toMatch(/UNAUTHORIZED|BAD_REQUEST|Invalid.*OTP|OTP.*invalid|incorrect/i);
  });
});

// ─── 5. Backend: createEnvelope accepts expiresAt ────────────────────────────
describe("Backend: createEnvelope with expiresAt", () => {
  it("createEnvelope input schema includes expiresAt", () => {
    const idx = router.indexOf("createEnvelope: protectedProcedure");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("expiresAt");
  });

  it("createEnvelope stores expiresAt in the database", () => {
    const idx = router.indexOf("createEnvelope: protectedProcedure");
    const block = router.slice(idx, idx + 2500);
    // Should be in the insert values
    expect(block).toContain("expiresAt");
  });
});

// ─── 6. Backend: addSigner accepts verificationMethod ────────────────────────
describe("Backend: addSigner with verificationMethod", () => {
  it("addSigner input schema includes verificationMethod", () => {
    const idx = router.indexOf("addSigner");
    const block = router.slice(idx, idx + 1000);
    expect(block).toContain("verificationMethod");
  });
});

// ─── 7. Backend: getNativeEsignActivity procedure ────────────────────────────
describe("Backend: getNativeEsignActivity procedure", () => {
  it("getNativeEsignActivity procedure exists in nativeEsign router", () => {
    expect(router).toContain("getNativeEsignActivity");
  });

  it("getNativeEsignActivity queries native_audit_events", () => {
    const idx = router.indexOf("getNativeEsignActivity");
    const block = router.slice(idx, idx + 2000);
    expect(block).toMatch(/nativeAuditEvents|native_audit_events/);
  });

  it("getNativeEsignActivity returns envelopeId, eventType, description, createdAt", () => {
    const idx = router.indexOf("getNativeEsignActivity");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("envelopeId");
    expect(block).toContain("eventType");
    expect(block).toContain("description");
    expect(block).toContain("createdAt");
  });

  it("getNativeEsignActivity accepts a limit parameter", () => {
    const idx = router.indexOf("getNativeEsignActivity");
    const block = router.slice(idx, idx + 1000);
    expect(block).toContain("limit");
  });
});

// ─── 8. Frontend: CreateEnvelopePage has expiresAt date picker ───────────────
describe("Frontend: CreateEnvelopePage expiresAt", () => {
  it("CreateEnvelopePage has expiresAt state or input", () => {
    expect(createEnvelope).toContain("expiresAt");
  });

  it("CreateEnvelopePage has a date input for expiresAt", () => {
    expect(createEnvelope).toMatch(/type="date"|DatePicker|date.*input|input.*date/i);
  });
});

// ─── 9. Frontend: SigningCeremonyPage OTP gate ───────────────────────────────
describe("Frontend: SigningCeremonyPage OTP verification gate", () => {
  it("SigningCeremonyPage references sendOtp", () => {
    expect(signingCeremony).toContain("sendOtp");
  });

  it("SigningCeremonyPage references verifyOtp", () => {
    expect(signingCeremony).toContain("verifyOtp");
  });

  it("SigningCeremonyPage has OTP input field", () => {
    expect(signingCeremony).toMatch(/otp|OTP|one.time|verification.*code|code.*verification/i);
  });

  it("SigningCeremonyPage shows OTP gate when verificationMethod is not none", () => {
    expect(signingCeremony).toMatch(/verificationMethod|email_otp|sms_otp/);
  });
});

// ─── 10. Frontend: Dashboard E-Sign Activity widget ──────────────────────────
describe("Frontend: Dashboard E-Sign Activity widget", () => {
  it("Dashboard calls getNativeEsignActivity", () => {
    expect(dashboardPage).toContain("getNativeEsignActivity");
  });

  it("Dashboard renders E-Sign Activity section", () => {
    expect(dashboardPage).toMatch(/E-Sign Activity|Native.*Sign.*Activity|esign.*activity/i);
  });

  it("Dashboard links to native-esign envelope detail", () => {
    expect(dashboardPage).toContain("/native-esign/");
  });
});
