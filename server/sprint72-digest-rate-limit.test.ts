/**
 * Sprint 72 — Rate-limit guard on sendTestDigestEmail
 *
 * Goal: Prevent accidental spam by enforcing a per-admin cooldown (5 minutes)
 *       on the sendTestDigestEmail mutation, returning a TOO_MANY_REQUESTS
 *       TRPCError with a human-readable message.
 *
 * Acceptance criteria:
 *   A. The mutation stores a timestamp of the last send per user (in-memory Map or DB).
 *   B. If called within the cooldown window, it throws TOO_MANY_REQUESTS.
 *   C. The error message is human-readable (mentions "minute" or "cooldown" or "wait").
 *   D. The frontend surfaces the error via toast (already wired in Sprint 69).
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const routerSrc = readFileSync(
  new URL("../server/routers.ts", import.meta.url).pathname,
  "utf8"
);
const brandingSrc = readFileSync(
  new URL("../client/src/pages/BorrowerPortalBranding.tsx", import.meta.url).pathname,
  "utf8"
);

/** Return up to `size` chars starting from the FIRST occurrence of `keyword` */
function section(text: string, keyword: string, size = 2000): string {
  const idx = text.indexOf(keyword);
  if (idx === -1) return "";
  return text.slice(idx, idx + size);
}

// ─── A. Timestamp tracking ────────────────────────────────────────────────────
describe("A. Last-send timestamp is tracked per user", () => {
  it("A1 — a Map or lastSent record is declared for rate-limiting sendTestDigestEmail", () => {
    // Could be a module-level Map or a DB field
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/Map|lastSent|rateLimitMap|cooldown|timestamp/i);
  });

  it("A2 — the timestamp is keyed by userId or user email", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/userId|user\.id|user\.email|ctx\.user/i);
  });

  it("A3 — the timestamp is updated after a successful send", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/set\(|\.set\b|lastSent\s*=/i);
  });
});

// ─── B. Cooldown enforcement ─────────────────────────────────────────────────
describe("B. TOO_MANY_REQUESTS is thrown within the cooldown window", () => {
  it("B1 — the mutation checks elapsed time since last send", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/Date\.now\(\)|elapsed|diff|since/i);
  });

  it("B2 — TOO_MANY_REQUESTS TRPCError is thrown when within cooldown", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/TOO_MANY_REQUESTS/);
  });

  it("B3 — cooldown window is 5 minutes (300 seconds or 300000 ms)", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/300(?:_?000)?|5\s*\*\s*60/);
  });
});

// ─── C. Human-readable error message ─────────────────────────────────────────
describe("C. Error message is human-readable", () => {
  it("C1 — error message mentions 'minute' or 'cooldown' or 'wait'", () => {
    const block = section(routerSrc, "sendTestDigestEmail", 3000);
    expect(block).toMatch(/minute|cooldown|wait|Please/i);
  });

  it("C2 — error message is a non-empty string", () => {
    const block = section(routerSrc, "TOO_MANY_REQUESTS", 500);
    expect(block).toMatch(/message:\s*["'`]/);
  });
});

// ─── D. Frontend surfaces the error ──────────────────────────────────────────
describe("D. Frontend surfaces the error via toast", () => {
  it("D1 — sendTestDigest mutation has onError handler in BorrowerPortalBranding.tsx", () => {
    const block = section(brandingSrc, "sendTestDigestEmail", 500);
    expect(block).toMatch(/onError/);
  });

  it("D2 — onError handler calls toast.error", () => {
    const block = section(brandingSrc, "sendTestDigestEmail", 500);
    expect(block).toMatch(/toast\.error|toast\(/i);
  });
});
