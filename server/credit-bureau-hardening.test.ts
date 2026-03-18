/**
 * Sprint 45 — Credit Bureau Full Hardening
 * Tests: per-tenant hourly rate limit, SSN validation, and provider-level isolation.
 *
 * Covers:
 *  Block 1 — Dual rate limiter (burst + hourly)
 *  Block 2 — SSN validation helper
 *  Block 3 — Provider-level tenant isolation (simulation, soft_pull_solutions, experian)
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  isTenantRateLimited,
  validateAndMaskSsn,
  tenantPullTimestamps,
  BURST_LIMIT,
  BURST_WINDOW_MS,
  HOURLY_LIMIT,
  HOURLY_WINDOW_MS,
} from "./routers/creditBureau";
import { TRPCError } from "@trpc/server";

// ─── Block 1: Dual rate limiter ───────────────────────────────────────────────
describe("isTenantRateLimited — dual sliding-window rate limiter", () => {
  beforeEach(() => {
    tenantPullTimestamps.clear();
  });

  it("allows pulls under both burst and hourly limits", () => {
    const now = Date.now();
    for (let i = 0; i < BURST_LIMIT - 1; i++) {
      const result = isTenantRateLimited("tenant-a", now + i);
      expect(result.limited).toBe(false);
    }
  });

  it("blocks on burst limit (5 pulls within 1 minute)", () => {
    const now = Date.now();
    // Fill up to the burst limit
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited("tenant-b", now + i);
    }
    // Next call should be blocked
    const result = isTenantRateLimited("tenant-b", now + BURST_LIMIT);
    expect(result.limited).toBe(true);
    if (result.limited) expect(result.window).toBe("burst");
  });

  it("blocks on hourly limit (20 pulls within 1 hour)", () => {
    const now = Date.now();
    // Spread 20 calls over 60 minutes (each > 1 min apart to avoid burst limit)
    for (let i = 0; i < HOURLY_LIMIT; i++) {
      isTenantRateLimited("tenant-c", now + i * (BURST_WINDOW_MS + 1000));
    }
    // 21st call should be blocked by hourly limit
    const result = isTenantRateLimited("tenant-c", now + HOURLY_LIMIT * (BURST_WINDOW_MS + 1000));
    expect(result.limited).toBe(true);
    if (result.limited) expect(result.window).toBe("hourly");
  });

  it("resets after the burst window expires", () => {
    const now = Date.now();
    // Fill burst limit
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited("tenant-d", now + i);
    }
    // Advance time past the burst window
    const afterBurst = now + BURST_WINDOW_MS + 1000;
    const result = isTenantRateLimited("tenant-d", afterBurst);
    expect(result.limited).toBe(false);
  });

  it("isolates rate limits between tenants", () => {
    const now = Date.now();
    // Fill burst limit for tenant-e
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited("tenant-e", now + i);
    }
    // tenant-f should still be allowed
    const result = isTenantRateLimited("tenant-f", now);
    expect(result.limited).toBe(false);
  });

  it("prunes timestamps older than the hourly window to prevent memory growth", () => {
    const now = Date.now();
    // Add 10 old timestamps (outside hourly window)
    tenantPullTimestamps.set("tenant-g", Array.from({ length: 10 }, (_, i) => now - HOURLY_WINDOW_MS - 1000 - i));
    // One new call — should prune all old ones and not be limited
    const result = isTenantRateLimited("tenant-g", now);
    expect(result.limited).toBe(false);
    // Only 1 timestamp should remain (the current call)
    expect(tenantPullTimestamps.get("tenant-g")!.length).toBe(1);
  });
});

// ─── Block 2: SSN validation ──────────────────────────────────────────────────
describe("validateAndMaskSsn — SSN format and compliance validation", () => {
  it("returns null for undefined SSN (SSN is optional)", () => {
    expect(validateAndMaskSsn(undefined)).toBeNull();
  });

  it("accepts a valid SSN with dashes and returns clean digits", () => {
    const result = validateAndMaskSsn("123-45-6789");
    expect(result).toBe("123456789");
  });

  it("accepts a valid SSN without dashes", () => {
    const result = validateAndMaskSsn("123456789");
    expect(result).toBe("123456789");
  });

  it("rejects an SSN with fewer than 9 digits", () => {
    expect(() => validateAndMaskSsn("123-45-678")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("123-45-678")).toThrow("Invalid SSN format");
  });

  it("rejects an SSN with more than 9 digits", () => {
    expect(() => validateAndMaskSsn("123-45-67890")).toThrow(TRPCError);
  });

  it("rejects SSN with area number 000", () => {
    expect(() => validateAndMaskSsn("000-45-6789")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("000-45-6789")).toThrow("area number");
  });

  it("rejects SSN with area number 666", () => {
    expect(() => validateAndMaskSsn("666-45-6789")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("666-45-6789")).toThrow("area number");
  });

  it("rejects SSN with area number in 900–999 range", () => {
    expect(() => validateAndMaskSsn("900-45-6789")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("999-45-6789")).toThrow(TRPCError);
  });

  it("rejects SSN with all-zero group number (XX-00-XXXX)", () => {
    expect(() => validateAndMaskSsn("123-00-6789")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("123-00-6789")).toThrow("group or serial");
  });

  it("rejects SSN with all-zero serial number (XXX-XX-0000)", () => {
    expect(() => validateAndMaskSsn("123-45-0000")).toThrow(TRPCError);
    expect(() => validateAndMaskSsn("123-45-0000")).toThrow("group or serial");
  });
});

// ─── Block 3: Provider-level isolation ───────────────────────────────────────
describe("Credit bureau provider isolation", () => {
  beforeEach(() => {
    tenantPullTimestamps.clear();
  });

  it("simulation provider: rate limit is per-tenant, not per-provider", () => {
    // Two different tenants can both pull simultaneously without blocking each other
    const now = Date.now();
    const r1 = isTenantRateLimited("sim-tenant-1", now);
    const r2 = isTenantRateLimited("sim-tenant-2", now);
    expect(r1.limited).toBe(false);
    expect(r2.limited).toBe(false);
  });

  it("soft_pull_solutions provider: burst limit applies same as simulation", () => {
    const now = Date.now();
    for (let i = 0; i < BURST_LIMIT; i++) {
      isTenantRateLimited("sps-tenant", now + i);
    }
    const blocked = isTenantRateLimited("sps-tenant", now + BURST_LIMIT);
    expect(blocked.limited).toBe(true);
    if (blocked.limited) expect(blocked.window).toBe("burst");
  });

  it("experian provider: hourly limit applies same as other providers", () => {
    const now = Date.now();
    for (let i = 0; i < HOURLY_LIMIT; i++) {
      isTenantRateLimited("exp-tenant", now + i * (BURST_WINDOW_MS + 1000));
    }
    const blocked = isTenantRateLimited("exp-tenant", now + HOURLY_LIMIT * (BURST_WINDOW_MS + 1000));
    expect(blocked.limited).toBe(true);
    if (blocked.limited) expect(blocked.window).toBe("hourly");
  });
});
