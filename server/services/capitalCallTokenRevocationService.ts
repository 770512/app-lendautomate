/**
 * Feature AU: Capital Call Token Revocation Service
 *
 * Provides helpers to:
 *  1. Compute a token fingerprint (first 32 chars of the base64url token)
 *  2. Revoke a token in the DB after an investor responds
 *  3. Check whether a token has been revoked before allowing deep-link access
 */

import { eq, and } from "drizzle-orm";
import { capitalCallRevokedTokens } from "../../drizzle/schema";

// ── Fingerprint ───────────────────────────────────────────────────────────────

/**
 * Extract a stable fingerprint from a base64url token.
 * We use the first 32 characters — long enough to be collision-resistant
 * while keeping the DB column small.
 */
export function getTokenFingerprint(token: string): string {
  return token.slice(0, 32);
}

// ── Revoke ────────────────────────────────────────────────────────────────────

export interface RevokeTokenInput {
  db: any;
  tenantId: number;
  capitalCallId: number;
  investorId: number;
  token: string;
  reason?: string;
}

/**
 * Insert a revocation record for the given token.
 * Silently ignores duplicate revocations (unique constraint on fingerprint).
 */
export async function revokeCapitalCallToken(input: RevokeTokenInput): Promise<void> {
  const { db, tenantId, capitalCallId, investorId, token, reason = "investor_responded" } = input;
  const fingerprint = getTokenFingerprint(token);
  try {
    await db.insert(capitalCallRevokedTokens).values({
      tenantId,
      capitalCallId,
      investorId,
      tokenFingerprint: fingerprint,
      revokedAt: Date.now(),
      revokedReason: reason,
    });
  } catch (err: any) {
    // Duplicate entry (ER_DUP_ENTRY) — already revoked, that's fine
    if (err?.code === "ER_DUP_ENTRY" || err?.message?.includes("Duplicate entry")) {
      return;
    }
    throw err;
  }
}

// ── Check ─────────────────────────────────────────────────────────────────────

export interface IsTokenRevokedInput {
  db: any;
  token: string;
}

/**
 * Returns true if the token fingerprint exists in the revocation table.
 * Called by the portal's validateCapitalCallDeepLink procedure before
 * allowing the deep-link to pre-select a call.
 */
export async function isCapitalCallTokenRevoked(input: IsTokenRevokedInput): Promise<boolean> {
  const { db, token } = input;
  const fingerprint = getTokenFingerprint(token);
  const rows = await db
    .select({ id: capitalCallRevokedTokens.id })
    .from(capitalCallRevokedTokens)
    .where(eq(capitalCallRevokedTokens.tokenFingerprint, fingerprint))
    .limit(1);
  return rows.length > 0;
}

// ── List (for admin / audit) ──────────────────────────────────────────────────

export async function listRevokedTokens(db: any, tenantId: number, capitalCallId: number) {
  return db
    .select({
      id: capitalCallRevokedTokens.id,
      investorId: capitalCallRevokedTokens.investorId,
      tokenFingerprint: capitalCallRevokedTokens.tokenFingerprint,
      revokedAt: capitalCallRevokedTokens.revokedAt,
      revokedReason: capitalCallRevokedTokens.revokedReason,
    })
    .from(capitalCallRevokedTokens)
    .where(
      and(
        eq(capitalCallRevokedTokens.tenantId, tenantId),
        eq(capitalCallRevokedTokens.capitalCallId, capitalCallId)
      )
    )
    .orderBy(capitalCallRevokedTokens.revokedAt);
}
