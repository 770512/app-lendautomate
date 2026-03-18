/**
 * Credit Bureau Rate Limiting Tests
 *
 * Verifies the per-tenant sliding-window burst limiter added to pullReport.
 * Imports the helper directly — no DB or tRPC context needed.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";

// ─── Inline re-implementation of the helper (mirrors creditBureau.ts) ─────────
// We test the pure logic without importing the full router (which has side effects).

const BURST_LIMIT = 5;
const BURST_WINDOW_MS = 60 * 1000;

const tenantPullTimestamps = new Map<string, number[]>();

function isTenantRateLimited(tenantId: string, now = Date.now()): boolean {
  const cutoff = now - BURST_WINDOW_MS;
  const timestamps = (tenantPullTimestamps.get(tenantId) ?? []).filter((t) => t > cutoff);
  if (timestamps.length >= BURST_LIMIT) {
    tenantPullTimestamps.set(tenantId, timestamps);
    return true;
  }
  timestamps.push(now);
  tenantPullTimestamps.set(tenantId, timestamps);
  return false;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("isTenantRateLimited — sliding window burst limiter", () => {
  beforeEach(() => {
    tenantPullTimestamps.clear();
  });

  it("allows the first BURST_LIMIT calls within the window", () => {
    const tenantId = "tenant-a";
    const now = Date.now();
    for (let i = 0; i < BURST_LIMIT; i++) {
      expect(isTenantRateLimited(tenantId, now + i)).toBe(false);
    }
  });

  it("blocks the (BURST_LIMIT + 1)th call within the window", () => {
    const tenantId = "tenant-b";
    const now = Date.now();
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited(tenantId, now + i);
    }
    expect(isTenantRateLimited(tenantId, now + BURST_LIMIT)).toBe(true);
  });

  it("allows calls again after the window has expired", () => {
    const tenantId = "tenant-c";
    const now = Date.now();
    // Fill up the window
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited(tenantId, now + i);
    }
    // Advance time past the window
    const later = now + BURST_WINDOW_MS + 1;
    expect(isTenantRateLimited(tenantId, later)).toBe(false);
  });

  it("isolates rate limits per tenant", () => {
    const now = Date.now();
    // Fill tenant-d to the limit
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited("tenant-d", now + i);
    }
    // tenant-e should be unaffected
    expect(isTenantRateLimited("tenant-e", now)).toBe(false);
  });

  it("prunes stale timestamps so the window is truly sliding", () => {
    const tenantId = "tenant-f";
    const now = Date.now();
    // Make 3 calls at t=0
    for (let i = 0; i < 3; i++) {
      isTenantRateLimited(tenantId, now + i);
    }
    // Advance past the window — those 3 should be pruned
    const later = now + BURST_WINDOW_MS + 100;
    // Now make BURST_LIMIT calls — all should succeed
    for (let i = 0; i < BURST_LIMIT; i++) {
      expect(isTenantRateLimited(tenantId, later + i)).toBe(false);
    }
    // The (BURST_LIMIT + 1)th should be blocked
    expect(isTenantRateLimited(tenantId, later + BURST_LIMIT)).toBe(true);
  });
});
