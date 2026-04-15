/**
 * UX Round 5N — Resend Webhook Signature Verification (svix)
 *
 * Tests:
 * UX-57: verifyResendSignature uses svix Webhook.verify() with svix-id/svix-timestamp/svix-signature headers
 * UX-57: webhooks.ts reads rawBody from req.rawBody (not JSON.stringify(req.body))
 * UX-57: index.ts registers express.raw() middleware for /api/webhooks/resend BEFORE express.json()
 * UX-57: svix is listed as a dependency in package.json
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const webhookHandlerSrc = fs.readFileSync(
  path.resolve(__dirname, "_core/webhookHandler.ts"),
  "utf-8"
);

const webhooksSrc = fs.readFileSync(
  path.resolve(__dirname, "webhooks.ts"),
  "utf-8"
);

const indexSrc = fs.readFileSync(
  path.resolve(__dirname, "_core/index.ts"),
  "utf-8"
);

const packageJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf-8")
);

// ─────────────────────────────────────────────
// UX-57: svix dependency
// ─────────────────────────────────────────────
describe("UX-57: svix dependency", () => {
  it("svix is listed in package.json dependencies", () => {
    expect(packageJson.dependencies?.svix).toBeDefined();
  });

  it("svix version is 1.x or higher", () => {
    const ver = packageJson.dependencies?.svix ?? "";
    const major = parseInt(ver.replace(/[^0-9]/, ""), 10);
    expect(major).toBeGreaterThanOrEqual(1);
  });
});

// ─────────────────────────────────────────────
// UX-57: verifyResendSignature uses svix
// ─────────────────────────────────────────────
describe("UX-57: verifyResendSignature uses svix Webhook class", () => {
  it("imports or requires svix in webhookHandler.ts", () => {
    expect(webhookHandlerSrc).toContain("svix");
  });

  it("uses Webhook class from svix", () => {
    expect(webhookHandlerSrc).toContain("Webhook");
  });

  it("calls wh.verify() with payload and headers", () => {
    expect(webhookHandlerSrc).toContain(".verify(");
  });

  it("accepts headers as second parameter (not a plain string)", () => {
    // The new signature: verifyResendSignature(payload, headers, secret)
    // headers is Record<string, string | string[] | undefined>
    const fnIdx = webhookHandlerSrc.indexOf("export function verifyResendSignature");
    const snippet = webhookHandlerSrc.slice(fnIdx, fnIdx + 300);
    expect(snippet).toContain("headers");
    expect(snippet).not.toContain("signature: string");
  });

  it("normalises svix-id, svix-timestamp, svix-signature headers", () => {
    expect(webhookHandlerSrc).toContain("svix-id");
    expect(webhookHandlerSrc).toContain("svix-timestamp");
    expect(webhookHandlerSrc).toContain("svix-signature");
  });

  it("returns true on successful verify and false on WebhookVerificationError", () => {
    expect(webhookHandlerSrc).toContain("return true");
    expect(webhookHandlerSrc).toContain("return false");
  });
});

// ─────────────────────────────────────────────
// UX-57: webhooks.ts uses rawBody for verification
// ─────────────────────────────────────────────
describe("UX-57: webhooks.ts uses rawBody for signature verification", () => {
  it("reads rawBody from req (with type cast)", () => {
    // The actual code uses (req as any).rawBody for TypeScript compatibility
    expect(webhooksSrc).toContain(".rawBody");
    expect(webhooksSrc).toMatch(/req\b.*\.rawBody/);
  });

  it("passes req.headers to verifyResendSignature (not a single header string)", () => {
    const callIdx = webhooksSrc.indexOf("verifyResendSignature(");
    const callSnippet = webhooksSrc.slice(callIdx, callIdx + 120);
    expect(callSnippet).toContain("req.headers");
  });

  it("logs a warning when RESEND_WEBHOOK_SECRET is not set", () => {
    expect(webhooksSrc).toContain("RESEND_WEBHOOK_SECRET not configured");
  });

  it("returns 401 when signature is invalid", () => {
    expect(webhooksSrc).toContain("Invalid svix signature");
    expect(webhooksSrc).toContain("401");
  });

  it("logs success when signature is verified", () => {
    expect(webhooksSrc).toContain("Signature verified successfully");
  });
});

// ─────────────────────────────────────────────
// UX-57: index.ts registers raw body middleware before express.json()
// ─────────────────────────────────────────────
describe("UX-57: index.ts registers express.raw() for /api/webhooks/resend before express.json()", () => {
  it("registers express.raw() middleware for /api/webhooks/resend", () => {
    expect(indexSrc).toContain("/api/webhooks/resend");
    expect(indexSrc).toContain("express.raw(");
  });

  it("stores raw body as req.rawBody string", () => {
    expect(indexSrc).toContain("req.rawBody");
    expect(indexSrc).toContain('toString("utf8")');
  });

  it("parses rawBody back to JSON for req.body", () => {
    expect(indexSrc).toContain("JSON.parse(req.rawBody)");
  });

  it("raw body middleware appears before express.json() in index.ts", () => {
    const rawIdx = indexSrc.indexOf("/api/webhooks/resend");
    const jsonIdx = indexSrc.indexOf('express.json({ limit: "50mb" })');
    expect(rawIdx).toBeGreaterThan(0);
    expect(jsonIdx).toBeGreaterThan(0);
    expect(rawIdx).toBeLessThan(jsonIdx);
  });
});

// ─────────────────────────────────────────────
// UX-57: verifyResendSignature functional test
// ─────────────────────────────────────────────
describe("UX-57: verifyResendSignature functional verification", () => {
  it("returns false for mismatched headers (wrong secret)", async () => {
    const { verifyResendSignature } = await import("./_core/webhookHandler");
    const payload = JSON.stringify({ type: "email.delivered", email_id: "abc123" });
    const fakeHeaders = {
      "svix-id": "msg_fake",
      "svix-timestamp": String(Math.floor(Date.now() / 1000)),
      "svix-signature": "v1,invalidsignature==",
    };
    const result = verifyResendSignature(payload, fakeHeaders, "whsec_dGVzdHNlY3JldA==");
    expect(result).toBe(false);
  });

  it("returns false when headers are missing", async () => {
    const { verifyResendSignature } = await import("./_core/webhookHandler");
    const payload = JSON.stringify({ type: "email.delivered" });
    const result = verifyResendSignature(payload, {}, "whsec_dGVzdHNlY3JldA==");
    expect(result).toBe(false);
  });

  it("returns true for a correctly signed payload using svix Webhook.sign()", async () => {
    const { Webhook } = await import("svix");
    const { verifyResendSignature } = await import("./_core/webhookHandler");
    const secret = "whsec_dGVzdHNlY3JldA=="; // base64("testsecret")
    const wh = new Webhook(secret);
    const payload = JSON.stringify({ type: "email.delivered", email_id: "test_001" });
    const msgId = "msg_test_001";
    const now = new Date();
    const sig = wh.sign(msgId, now, payload);
    const headers = {
      "svix-id": msgId,
      "svix-timestamp": String(Math.floor(now.getTime() / 1000)),
      "svix-signature": sig,
    };
    const result = verifyResendSignature(payload, headers, secret);
    expect(result).toBe(true);
  });
});
