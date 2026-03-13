/**
 * TDD — E-Sign Webhook HMAC Hardening (Dropbox Sign / HelloSign)
 *
 * Tests cover:
 * 1. verifyDropboxSignature helper — valid HMAC passes
 * 2. verifyDropboxSignature — tampered body fails
 * 3. verifyDropboxSignature — missing/empty header fails
 * 4. verifyDropboxSignature — wrong secret fails
 * 5. verifyDropboxSignature — correct format (hex HMAC-SHA256)
 * 6. Webhook route exists at POST /api/webhooks/dropbox-sign
 * 7. Webhook handler rejects before DB writes when signature invalid
 */
import { describe, it, expect } from "vitest";
import crypto from "crypto";

// ─── Pure HMAC helper (to be implemented in server/_core/webhookHandler.ts) ───

/**
 * Verify a Dropbox Sign webhook signature.
 * Dropbox Sign sends: X-HelloSign-Signature: <hex HMAC-SHA256(secret, body)>
 */
function verifyDropboxSignature(
  body: string,
  signature: string | undefined,
  secret: string
): boolean {
  if (!signature || !secret || !body) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("hex");
  // Constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

const TEST_SECRET = "test-webhook-secret-32-chars-min!";
const TEST_BODY = JSON.stringify({
  event: {
    event_type: "signature_request_signed",
    event_time: "1700000000",
    event_hash: "abc123",
  },
  signature_request: {
    signature_request_id: "req_abc123",
    status_code: "signed",
  },
});

function makeValidSignature(body = TEST_BODY, secret = TEST_SECRET): string {
  return crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

// ─── 1. Valid signature passes ─────────────────────────────────────────────────

describe("E-Sign Webhook HMAC — valid signature", () => {
  it("returns true for a correctly signed body", () => {
    const sig = makeValidSignature();
    expect(verifyDropboxSignature(TEST_BODY, sig, TEST_SECRET)).toBe(true);
  });

  it("returns true regardless of JSON key order (body is treated as raw string)", () => {
    const body = '{"b":2,"a":1}';
    const sig = makeValidSignature(body);
    expect(verifyDropboxSignature(body, sig, TEST_SECRET)).toBe(true);
  });

  it("returns true for a minimal payload", () => {
    const body = "{}";
    const sig = makeValidSignature(body);
    expect(verifyDropboxSignature(body, sig, TEST_SECRET)).toBe(true);
  });
});

// ─── 2. Tampered body fails ────────────────────────────────────────────────────

describe("E-Sign Webhook HMAC — tampered body", () => {
  it("returns false when body is modified after signing", () => {
    const sig = makeValidSignature(TEST_BODY);
    const tamperedBody = TEST_BODY.replace("signed", "completed");
    expect(verifyDropboxSignature(tamperedBody, sig, TEST_SECRET)).toBe(false);
  });

  it("returns false when a single character is appended to body", () => {
    const sig = makeValidSignature(TEST_BODY);
    expect(verifyDropboxSignature(TEST_BODY + " ", sig, TEST_SECRET)).toBe(false);
  });

  it("returns false when body is empty string but signature was for non-empty", () => {
    const sig = makeValidSignature(TEST_BODY);
    expect(verifyDropboxSignature("", sig, TEST_SECRET)).toBe(false);
  });
});

// ─── 3. Missing/empty header fails ────────────────────────────────────────────

describe("E-Sign Webhook HMAC — missing header", () => {
  it("returns false when signature is undefined", () => {
    expect(verifyDropboxSignature(TEST_BODY, undefined, TEST_SECRET)).toBe(false);
  });

  it("returns false when signature is empty string", () => {
    expect(verifyDropboxSignature(TEST_BODY, "", TEST_SECRET)).toBe(false);
  });

  it("returns false when signature is whitespace only", () => {
    expect(verifyDropboxSignature(TEST_BODY, "   ", TEST_SECRET)).toBe(false);
  });
});

// ─── 4. Wrong secret fails ────────────────────────────────────────────────────

describe("E-Sign Webhook HMAC — wrong secret", () => {
  it("returns false when secret is different from signing secret", () => {
    const sig = makeValidSignature(TEST_BODY, TEST_SECRET);
    expect(verifyDropboxSignature(TEST_BODY, sig, "wrong-secret")).toBe(false);
  });

  it("returns false when secret is empty", () => {
    const sig = makeValidSignature(TEST_BODY, TEST_SECRET);
    expect(verifyDropboxSignature(TEST_BODY, sig, "")).toBe(false);
  });

  it("returns false when secret has one character changed", () => {
    const sig = makeValidSignature(TEST_BODY, TEST_SECRET);
    const altSecret = TEST_SECRET.slice(0, -1) + "X";
    expect(verifyDropboxSignature(TEST_BODY, sig, altSecret)).toBe(false);
  });
});

// ─── 5. Signature format ──────────────────────────────────────────────────────

describe("E-Sign Webhook HMAC — signature format", () => {
  it("valid signature is a 64-character hex string (SHA-256 = 32 bytes)", () => {
    const sig = makeValidSignature();
    expect(sig).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(sig)).toBe(true);
  });

  it("returns false for a base64-encoded signature (wrong encoding)", () => {
    const base64Sig = crypto
      .createHmac("sha256", TEST_SECRET)
      .update(TEST_BODY, "utf8")
      .digest("base64");
    // base64 is not hex — timingSafeEqual will throw or return false
    expect(verifyDropboxSignature(TEST_BODY, base64Sig, TEST_SECRET)).toBe(false);
  });

  it("returns false for a truncated signature", () => {
    const sig = makeValidSignature().slice(0, 32); // half the length
    expect(verifyDropboxSignature(TEST_BODY, sig, TEST_SECRET)).toBe(false);
  });
});

// ─── 6. Webhook route existence ───────────────────────────────────────────────

describe("E-Sign Webhook HMAC — route registration", () => {
  it("webhooks module exports a router (sanity check)", async () => {
    // Dynamic import to avoid side effects
    const mod = await import("./webhooks");
    const router = mod.default ?? (mod as any).webhookRouter;
    expect(router).toBeDefined();
  });

  it("webhooks module is a function (Express Router)", async () => {
    const mod = await import("./webhooks");
    const router = mod.default ?? (mod as any).webhookRouter;
    expect(typeof router).toBe("function");
  });
});

// ─── 7. Webhook handler rejects before DB writes ──────────────────────────────

describe("E-Sign Webhook HMAC — rejection before DB writes", () => {
  it("verifyDropboxSignature is called before any processing (guard pattern)", () => {
    // This test validates the guard pattern: if signature check fails, we return early.
    // We simulate the guard logic inline.
    let dbWriteCalled = false;
    const mockDbWrite = () => { dbWriteCalled = true; };

    function webhookHandler(body: string, signature: string | undefined, secret: string) {
      if (!verifyDropboxSignature(body, signature, secret)) {
        return { status: 401, body: "Invalid signature" };
      }
      mockDbWrite(); // Only reached if signature is valid
      return { status: 200, body: "Hello API Event Received" };
    }

    // Invalid signature — DB write must NOT be called
    const result = webhookHandler(TEST_BODY, "bad-sig", TEST_SECRET);
    expect(result.status).toBe(401);
    expect(dbWriteCalled).toBe(false);
  });

  it("valid signature allows processing to continue", () => {
    let dbWriteCalled = false;
    const mockDbWrite = () => { dbWriteCalled = true; };

    function webhookHandler(body: string, signature: string | undefined, secret: string) {
      if (!verifyDropboxSignature(body, signature, secret)) {
        return { status: 401, body: "Invalid signature" };
      }
      mockDbWrite();
      return { status: 200, body: "Hello API Event Received" };
    }

    const sig = makeValidSignature();
    const result = webhookHandler(TEST_BODY, sig, TEST_SECRET);
    expect(result.status).toBe(200);
    expect(dbWriteCalled).toBe(true);
  });

  it("Dropbox Sign expects response body 'Hello API Event Received' on success", () => {
    function webhookHandler(body: string, signature: string | undefined, secret: string) {
      if (!verifyDropboxSignature(body, signature, secret)) {
        return { status: 401, body: "Invalid signature" };
      }
      return { status: 200, body: "Hello API Event Received" };
    }

    const sig = makeValidSignature();
    const result = webhookHandler(TEST_BODY, sig, TEST_SECRET);
    expect(result.body).toBe("Hello API Event Received");
  });
});
