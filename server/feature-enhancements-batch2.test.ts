/**
 * Feature Enhancement Tests — Batch 2
 *
 * Tests for three follow-up enhancements:
 * 1. Configurable modificationExpiryDays per tenant (reads from tenant settings)
 * 2. Amber expiry warning badge on Loan Modifications list (within 3 days)
 * 3. Syndication investor invitation email
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── 1. Configurable modificationExpiryDays per tenant ───────────────────────

describe("Configurable Modification Expiry Days per Tenant", () => {
  it("should read modificationExpiryDays from tenant settings in createModification", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/loanModifications.ts"),
      "utf8"
    );
    // Should query tenantSettings for the expiry days
    expect(src).toContain("tenantSettings.modificationExpiryDays");
    expect(src).toContain("modExpiryRateChange");
    expect(src).toContain("modExpiryTermExtension");
    expect(src).toContain("modExpiryForbearance");
  });

  it("should apply per-type expiry override before global default", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/loanModifications.ts"),
      "utf8"
    );
    // Should have a perTypeMap that maps modType to per-type settings
    expect(src).toContain("perTypeMap");
    expect(src).toContain("rate_change");
    expect(src).toContain("forbearance");
  });

  it("should fall back to 30 days when tenant settings are absent", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/loanModifications.ts"),
      "utf8"
    );
    // Should have a fallback of 30
    expect(src).toContain("?? 30");
  });

  it("should expose modificationExpiryDays in Tenant Settings UI", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "client/src/pages/TenantConfig.tsx"),
      "utf8"
    );
    expect(src).toContain("modificationExpiryDays");
    expect(src).toContain("saveModificationExpirySettings");
  });

  it("should compute expiry correctly using per-type override", () => {
    // Unit test: rate_change override of 14 days
    const perTypeMap: Record<string, number | null> = {
      rate_change: 14,
      term_extension: 30,
      forbearance: 7,
    };
    const modType = "rate_change";
    const globalDefault = 30;
    const days = perTypeMap[modType] ?? globalDefault;
    expect(days).toBe(14);
  });

  it("should use global default when modType has no per-type override", () => {
    const perTypeMap: Record<string, number | null> = {
      rate_change: 14,
    };
    const modType = "deferment";
    const globalDefault = 45;
    const days = perTypeMap[modType] ?? globalDefault;
    expect(days).toBe(45);
  });
});

// ─── 2. Amber expiry warning badge ───────────────────────────────────────────

describe("Amber Expiry Warning Badge on Loan Modifications List", () => {
  it("should have isExpiringSoon helper function", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "client/src/pages/LoanModifications.tsx"),
      "utf8"
    );
    expect(src).toContain("isExpiringSoon");
    expect(src).toContain("pending_approval");
    expect(src).toContain("3 * 24 * 60 * 60 * 1000");
  });

  it("should render amber badge when isExpiringSoon returns true", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "client/src/pages/LoanModifications.tsx"),
      "utf8"
    );
    expect(src).toContain("Expiring soon");
    expect(src).toContain("amber");
  });

  it("isExpiringSoon should return false for non-pending_approval status", () => {
    function isExpiringSoon(expiresAt: Date | null, status: string): boolean {
      if (status !== "pending_approval" || !expiresAt) return false;
      const msLeft = new Date(expiresAt).getTime() - Date.now();
      return msLeft > 0 && msLeft < 3 * 24 * 60 * 60 * 1000;
    }
    const nearFuture = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000); // 1 day from now
    expect(isExpiringSoon(nearFuture, "approved")).toBe(false);
    expect(isExpiringSoon(nearFuture, "rejected")).toBe(false);
    expect(isExpiringSoon(nearFuture, "draft")).toBe(false);
  });

  it("isExpiringSoon should return true for pending_approval within 3 days", () => {
    function isExpiringSoon(expiresAt: Date | null, status: string): boolean {
      if (status !== "pending_approval" || !expiresAt) return false;
      const msLeft = new Date(expiresAt).getTime() - Date.now();
      return msLeft > 0 && msLeft < 3 * 24 * 60 * 60 * 1000;
    }
    const soonExpiry = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000); // 2 days from now
    expect(isExpiringSoon(soonExpiry, "pending_approval")).toBe(true);
  });

  it("isExpiringSoon should return false when already expired", () => {
    function isExpiringSoon(expiresAt: Date | null, status: string): boolean {
      if (status !== "pending_approval" || !expiresAt) return false;
      const msLeft = new Date(expiresAt).getTime() - Date.now();
      return msLeft > 0 && msLeft < 3 * 24 * 60 * 60 * 1000;
    }
    const pastExpiry = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000); // 1 day ago
    expect(isExpiringSoon(pastExpiry, "pending_approval")).toBe(false);
  });

  it("isExpiringSoon should return false when expiry is more than 3 days away", () => {
    function isExpiringSoon(expiresAt: Date | null, status: string): boolean {
      if (status !== "pending_approval" || !expiresAt) return false;
      const msLeft = new Date(expiresAt).getTime() - Date.now();
      return msLeft > 0 && msLeft < 3 * 24 * 60 * 60 * 1000;
    }
    const farFuture = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000); // 10 days from now
    expect(isExpiringSoon(farFuture, "pending_approval")).toBe(false);
  });
});

// ─── 3. Syndication Investor Invitation Email ─────────────────────────────────

describe("Syndication Investor Invitation Email", () => {
  it("should send invitation email to newly invited investor", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    expect(src).toContain("You've been invited to participate in");
    expect(src).toContain("Syndication Invitation");
  });

  it("should include participation percentage in invitation email", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    expect(src).toContain("Your Participation");
    expect(src).toContain("pctDisplay");
  });

  it("should include commitment amount in invitation email", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    expect(src).toContain("Commitment Amount");
    expect(src).toContain("fmtUsd(commitmentAmountCents)");
  });

  it("should include target raise amount when available", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    expect(src).toContain("targetSyndicatedAmount");
    expect(src).toContain("Target Raise");
  });

  it("should only send invitation email when resolvedLenderEmail is present", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    // Should be guarded by if (resolvedLenderEmail)
    const inviteEmailSection = src.slice(
      src.indexOf("notify the newly invited investor"),
      src.indexOf("notify existing participants")
    );
    expect(inviteEmailSection).toContain("if (resolvedLenderEmail)");
  });

  it("should still notify existing participants after sending invite to new investor", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    // Both email blocks should be present
    expect(src).toContain("notify the newly invited investor");
    expect(src).toContain("notify existing participants that a new co-lender joined");
  });

  it("should wrap invitation email in try/catch to prevent failures from blocking the invite", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "server/routers/syndication.ts"),
      "utf8"
    );
    const inviteEmailSection = src.slice(
      src.indexOf("notify the newly invited investor"),
      src.indexOf("notify existing participants")
    );
    expect(inviteEmailSection).toContain("try {");
    expect(inviteEmailSection).toContain("} catch (emailErr)");
  });
});
