/**
 * Feature AR: Capital Call Deep-Link HMAC Token
 *
 * Generates and validates a short-lived HMAC-SHA256 token that is appended to
 * the capital call deep-link URL as `?callId=X&token=<hex>`.
 *
 * Token format (pipe-delimited, HMAC-signed):
 *   payload = `capitalCall|<callId>|<investorId>|<expiresAt>`
 *   token   = HMAC-SHA256(JWT_SECRET, payload) — first 32 hex chars
 *
 * Default TTL: 7 days (604 800 000 ms).  Configurable via `ttlMs` parameter.
 */
import { createHmac } from "crypto";

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSecret(): string {
  return process.env.JWT_SECRET ?? "dev-secret-change-me";
}

/** Build the raw payload string that is signed. */
function buildPayload(callId: number, investorId: number, expiresAt: number): string {
  return `capitalCall|${callId}|${investorId}|${expiresAt}`;
}

/** Compute the HMAC-SHA256 hex digest (truncated to 32 chars for URL brevity). */
function computeHmac(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex").slice(0, 32);
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface DeepLinkTokenPayload {
  callId: number;
  investorId: number;
  expiresAt: number;
}

/**
 * Generate a signed token for the given capital call + investor combination.
 * Returns the token string to be appended to the deep-link URL.
 */
export function generateCapitalCallToken(
  callId: number,
  investorId: number,
  ttlMs: number = DEFAULT_TTL_MS
): string {
  const expiresAt = Date.now() + ttlMs;
  const payload = buildPayload(callId, investorId, expiresAt);
  const sig = computeHmac(payload);
  // Encode payload + sig together so the server can re-derive it without DB lookup
  const raw = `${expiresAt}:${investorId}:${sig}`;
  return Buffer.from(raw).toString("base64url");
}

export type TokenVerifyResult =
  | { valid: true; payload: DeepLinkTokenPayload }
  | { valid: false; reason: "expired" | "tampered" | "malformed" };

/**
 * Verify a token from the deep-link URL.
 * Returns `{ valid: true, payload }` on success or `{ valid: false, reason }` on failure.
 */
export function verifyCapitalCallToken(
  token: string,
  callId: number
): TokenVerifyResult {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    if (parts.length !== 3) return { valid: false, reason: "malformed" };
    const [expiresAtStr, investorIdStr, sig] = parts;
    const expiresAt = parseInt(expiresAtStr, 10);
    const investorId = parseInt(investorIdStr, 10);
    if (isNaN(expiresAt) || isNaN(investorId)) return { valid: false, reason: "malformed" };
    if (Date.now() > expiresAt) return { valid: false, reason: "expired" };
    const payload = buildPayload(callId, investorId, expiresAt);
    const expected = computeHmac(payload);
    if (sig !== expected) return { valid: false, reason: "tampered" };
    return { valid: true, payload: { callId, investorId, expiresAt } };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}

/**
 * Build the full deep-link URL for a capital call notice email.
 * Appends both `callId` and `token` query parameters.
 */
export function buildCapitalCallDeepLink(
  portalBaseUrl: string,
  callId: number,
  investorId: number,
  ttlMs?: number
): string {
  const token = generateCapitalCallToken(callId, investorId, ttlMs);
  return `${portalBaseUrl}/investor/capital-calls?callId=${callId}&token=${token}`;
}
