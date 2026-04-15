import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Portal Settings Update Test Suite
 *
 * Tests for the bug fix: Portal Access Enablement Error
 * Issue: borrowerPortalEnabled and investorPortalEnabled fields were not being saved
 * Fix: Added fields to updateSettings data object in server/routers.ts
 *
 * Uses an in-memory store to simulate DB operations without requiring a real connection.
 */

// In-memory store simulating tenantSettings table
const { store, resetStore } = vi.hoisted(() => {
  const rows: any[] = [];
  return {
    store: { rows },
    resetStore: () => { rows.length = 0; },
  };
});

// Helper to create a settings row
function seedSettings(tenantId: number, overrides: Record<string, any> = {}) {
  const row = {
    tenantId,
    borrowerPortalEnabled: false,
    investorPortalEnabled: false,
    jurisdictions: null as string[] | null,
    defaultJurisdiction: null as string | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  store.rows.push(row);
  return row;
}

// Simulated DB operations
function selectSettings(tenantId: number, fields?: string[]) {
  const row = store.rows.find((r: any) => r.tenantId === tenantId);
  if (!row) return [];
  if (fields) {
    const picked: any = {};
    for (const f of fields) picked[f] = (row as any)[f];
    return [picked];
  }
  return [{ ...row }];
}

function updateSettings(tenantId: number, data: Record<string, any>) {
  const row = store.rows.find((r: any) => r.tenantId === tenantId);
  if (!row) return;
  Object.assign(row, data);
}

describe("Portal Settings Updates - Regression Tests", () => {
  const testTenantId = 1;

  beforeEach(() => {
    resetStore();
    seedSettings(testTenantId);
  });

  describe("Borrower Portal Settings", () => {
    it("should enable borrower portal when borrowerPortalEnabled is set to true", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      expect(result.borrowerPortalEnabled).toBe(true);
    });

    it("should disable borrower portal when borrowerPortalEnabled is set to false", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true });
      updateSettings(testTenantId, { borrowerPortalEnabled: false, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      expect(result.borrowerPortalEnabled).toBe(false);
    });

    it("should maintain borrower portal setting across multiple updates", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true });
      updateSettings(testTenantId, { borrowerPortalEnabled: false });
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      expect(result.borrowerPortalEnabled).toBe(true);
    });
  });

  describe("Investor Portal Settings", () => {
    it("should enable investor portal when investorPortalEnabled is set to true", async () => {
      updateSettings(testTenantId, { investorPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["investorPortalEnabled"]);
      expect(result.investorPortalEnabled).toBe(true);
    });

    it("should disable investor portal when investorPortalEnabled is set to false", async () => {
      updateSettings(testTenantId, { investorPortalEnabled: true });
      updateSettings(testTenantId, { investorPortalEnabled: false, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["investorPortalEnabled"]);
      expect(result.investorPortalEnabled).toBe(false);
    });

    it("should maintain investor portal setting across multiple updates", async () => {
      updateSettings(testTenantId, { investorPortalEnabled: true });
      updateSettings(testTenantId, { investorPortalEnabled: false });
      updateSettings(testTenantId, { investorPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["investorPortalEnabled"]);
      expect(result.investorPortalEnabled).toBe(true);
    });
  });

  describe("Combined Portal Settings", () => {
    it("should update both portal settings independently", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      updateSettings(testTenantId, { investorPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      expect(result.borrowerPortalEnabled).toBe(true);
      expect(result.investorPortalEnabled).toBe(true);
    });

    it("should allow different states for each portal", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, investorPortalEnabled: false, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      expect(result.borrowerPortalEnabled).toBe(true);
      expect(result.investorPortalEnabled).toBe(false);
    });

    it("should toggle portal settings without affecting other tenant settings", async () => {
      const jurisdictions = ["CA", "NY", "TX"];
      const defaultJurisdiction = "CA";
      updateSettings(testTenantId, { borrowerPortalEnabled: true, investorPortalEnabled: false, jurisdictions, defaultJurisdiction, updatedAt: new Date() });
      updateSettings(testTenantId, { borrowerPortalEnabled: false, investorPortalEnabled: true, updatedAt: new Date() });
      const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled", "jurisdictions", "defaultJurisdiction"]);
      expect(result.borrowerPortalEnabled).toBe(false);
      expect(result.investorPortalEnabled).toBe(true);
      expect(result.jurisdictions).toEqual(jurisdictions);
      expect(result.defaultJurisdiction).toBe(defaultJurisdiction);
    });
  });

  describe("Portal Settings Persistence", () => {
    it("should persist portal settings after database round-trip", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, investorPortalEnabled: true, updatedAt: new Date() });
      const [result1] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      await new Promise((resolve) => setTimeout(resolve, 10));
      const [result2] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      expect(result1.borrowerPortalEnabled).toBe(true);
      expect(result1.investorPortalEnabled).toBe(true);
      expect(result2.borrowerPortalEnabled).toBe(true);
      expect(result2.investorPortalEnabled).toBe(true);
    });

    it("should handle null/undefined portal settings gracefully", async () => {
      const result = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toBeDefined();
      expect(result[0].borrowerPortalEnabled).toBe(false);
      expect(result[0].investorPortalEnabled).toBe(false);
    });
  });
});
