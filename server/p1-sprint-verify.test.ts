/**
 * P1 Sprint Verification Tests
 * Confirms all 4 P1 items are correctly wired.
 */
import { describe, it, expect } from "vitest";
import crypto from "crypto";

// ── 1. verifyDropboxSignature is exported from webhookHandler ─────────────────
describe("P1-1: verifyDropboxSignature helper", () => {
  it("is exported from _core/webhookHandler", async () => {
    const mod = await import("./server/_core/webhookHandler");
    expect(typeof mod.verifyDropboxSignature).toBe("function");
  });

  it("passes for a valid HMAC-SHA256 signature", async () => {
    const { verifyDropboxSignature } = await import("./server/_core/webhookHandler");
    const secret = "test-secret-32-chars-minimum!!";
    const body = JSON.stringify({ event: { event_type: "signature_request_signed" } });
    const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyDropboxSignature(body, sig, secret)).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const { verifyDropboxSignature } = await import("./server/_core/webhookHandler");
    const secret = "test-secret-32-chars-minimum!!";
    const body = JSON.stringify({ event: { event_type: "signature_request_signed" } });
    const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyDropboxSignature(body + "x", sig, secret)).toBe(false);
  });
});

// ── 2. ENV.dropboxSignWebhookSecret is declared ───────────────────────────────
describe("P1-2: DROPBOX_SIGN_WEBHOOK_SECRET in ENV", () => {
  it("ENV object has dropboxSignWebhookSecret key", async () => {
    const { ENV } = await import("./server/_core/env");
    expect(Object.prototype.hasOwnProperty.call(ENV, "dropboxSignWebhookSecret")).toBe(true);
  });

  it("ENV.dropboxSignWebhookSecret is a string (may be empty if not set)", async () => {
    const { ENV } = await import("./server/_core/env");
    expect(typeof ENV.dropboxSignWebhookSecret).toBe("string");
  });
});

// ── 3. senderName wired into OTP SMS (formatOtpSms) ──────────────────────────
describe("P1-3: senderName wired into OTP SMS body", () => {
  it("formatOtpSms includes the company name in the message body", async () => {
    const { formatOtpSms } = await import("./server/sms");
    const msg = formatOtpSms("847291", "Acme Lending");
    expect(msg).toContain("Acme Lending");
    expect(msg).toContain("847 291");
    expect(msg).toContain("expires in 10 min");
  });

  it("formatOtpSms uses the provided company name, not a hardcoded one", async () => {
    const { formatOtpSms } = await import("./server/sms");
    const msg1 = formatOtpSms("123456", "First Capital");
    const msg2 = formatOtpSms("123456", "Pacific Bridge");
    expect(msg1).toContain("First Capital");
    expect(msg2).toContain("Pacific Bridge");
    expect(msg1).not.toContain("Pacific Bridge");
  });
});

// ── 4. BorrowerLogin has countdown logic ─────────────────────────────────────
describe("P1-4: OTP lockout countdown in BorrowerLogin", () => {
  it("BorrowerLogin.tsx contains formatCountdown helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("./client/src/pages/BorrowerLogin.tsx", "utf8");
    expect(src).toContain("formatCountdown");
  });

  it("BorrowerLogin.tsx uses lockedUntilMs state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("./client/src/pages/BorrowerLogin.tsx", "utf8");
    expect(src).toContain("lockedUntilMs");
    expect(src).toContain("countdownSeconds");
  });

  it("BorrowerLogin.tsx shows countdown in the submit button when locked", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("./client/src/pages/BorrowerLogin.tsx", "utf8");
    // The button text shows "Locked — try again in MM:SS"
    expect(src).toContain("Locked");
    expect(src).toContain("formatCountdown(countdownSeconds)");
  });

  it("BorrowerLogin.tsx disables the code input when locked", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("./client/src/pages/BorrowerLogin.tsx", "utf8");
    expect(src).toContain("disabled={isLocked}");
  });
});
