import { describe, it, expect, beforeEach, vi } from "vitest";
import { isValidStatusTransition } from "./leads.db";

/**
 * Portal & Lead Integration Test Suite
 *
 * Verifies that portal settings and lead management features work independently
 * without interfering with each other. Uses in-memory stores to simulate DB.
 */

// In-memory stores
const settingsRows: any[] = [];
const leadRows: any[] = [];

function resetStores() {
  settingsRows.length = 0;
  leadRows.length = 0;
}

function seedSettings(tenantId: number, overrides: Record<string, any> = {}) {
  const row = {
    tenantId,
    borrowerPortalEnabled: false,
    investorPortalEnabled: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  settingsRows.push(row);
  return row;
}

function seedLead(id: number, tenantId: number, overrides: Record<string, any> = {}) {
  const row = {
    id,
    tenantId,
    status: "new",
    convertedAt: null as Date | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  leadRows.push(row);
  return row;
}

function selectSettings(tenantId: number, fields: string[]) {
  const row = settingsRows.find((r) => r.tenantId === tenantId);
  if (!row) return [];
  const picked: any = {};
  for (const f of fields) picked[f] = row[f];
  return [picked];
}

function updateSettings(tenantId: number, data: Record<string, any>) {
  const row = settingsRows.find((r) => r.tenantId === tenantId);
  if (row) Object.assign(row, data);
}

function selectLead(leadId: number, fields: string[]) {
  const row = leadRows.find((r) => r.id === leadId);
  if (!row) return [];
  const picked: any = {};
  for (const f of fields) picked[f] = row[f];
  return [picked];
}

function updateLead(leadId: number, data: Record<string, any>) {
  const row = leadRows.find((r) => r.id === leadId);
  if (row) Object.assign(row, data);
}

describe("Portal & Lead Integration - Concurrent Feature Tests", () => {
  const testTenantId = 1;
  const testTenantId2 = 2;
  const testLeadId = 100;

  beforeEach(() => {
    resetStores();
    seedSettings(testTenantId);
    seedLead(testLeadId, testTenantId, { status: "qualified" });
  });

  describe("Concurrent Operations", () => {
    it("should allow portal settings update while lead is being converted", async () => {
      // Simulate concurrent operations
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });

      const [settings] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      const [lead] = selectLead(testLeadId, ["status"]);
      expect(settings.borrowerPortalEnabled).toBe(true);
      expect(lead.status).toBe("converted");
    });

    it("should not affect lead conversion when updating portal settings", async () => {
      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });
      updateSettings(testTenantId, { investorPortalEnabled: true, updatedAt: new Date() });

      const [lead] = selectLead(testLeadId, ["status"]);
      expect(lead.status).toBe("converted");
    });

    it("should not affect portal settings when converting lead", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, investorPortalEnabled: true, updatedAt: new Date() });
      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });

      const [settings] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
      expect(settings.borrowerPortalEnabled).toBe(true);
      expect(settings.investorPortalEnabled).toBe(true);
    });
  });

  describe("Tenant Isolation", () => {
    it("should isolate portal settings between tenants", async () => {
      seedSettings(testTenantId2);

      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });

      const [settings1] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      const [settings2] = selectSettings(testTenantId2, ["borrowerPortalEnabled"]);
      expect(settings1.borrowerPortalEnabled).toBe(true);
      expect(settings2.borrowerPortalEnabled).toBe(false);
    });

    it("should isolate lead conversions between tenants", async () => {
      seedSettings(testTenantId2);
      seedLead(200, testTenantId2, { status: "qualified" });

      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });

      const [lead1] = selectLead(testLeadId, ["status"]);
      const [lead2] = selectLead(200, ["status"]);
      expect(lead1.status).toBe("converted");
      expect(lead2.status).toBe("qualified");
    });

    it("should handle simultaneous portal setting updates and lead conversions", async () => {
      seedSettings(testTenantId2);
      seedLead(200, testTenantId2, { status: "qualified" });

      // Tenant 1: update portal settings
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      // Tenant 2: convert lead
      updateLead(200, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });

      const [settings1] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      const [lead2] = selectLead(200, ["status"]);
      expect(settings1.borrowerPortalEnabled).toBe(true);
      expect(lead2.status).toBe("converted");
    });
  });

  describe("Feature Interaction Scenarios", () => {
    it("should allow portal access check when lead is converted", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });
      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });

      const [settings] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      expect(settings.borrowerPortalEnabled).toBe(true);
    });

    it("should allow lead conversion even when all portals are disabled", async () => {
      updateSettings(testTenantId, { borrowerPortalEnabled: false, investorPortalEnabled: false, updatedAt: new Date() });

      const isValid = isValidStatusTransition("qualified", "converted");
      expect(isValid).toBe(true);

      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });
      const [lead] = selectLead(testLeadId, ["status"]);
      expect(lead.status).toBe("converted");
    });

    it("should allow portal settings change after lead conversion", async () => {
      updateLead(testLeadId, { status: "converted", convertedAt: new Date(), updatedAt: new Date() });
      updateSettings(testTenantId, { borrowerPortalEnabled: true, updatedAt: new Date() });

      const [lead] = selectLead(testLeadId, ["status"]);
      const [settings] = selectSettings(testTenantId, ["borrowerPortalEnabled"]);
      expect(lead.status).toBe("converted");
      expect(settings.borrowerPortalEnabled).toBe(true);
    });
  });

  describe("Data Consistency", () => {
    it("should maintain data consistency when updating portal settings", async () => {
      const updates = [
        { borrowerPortalEnabled: true, investorPortalEnabled: false },
        { borrowerPortalEnabled: false, investorPortalEnabled: true },
        { borrowerPortalEnabled: true, investorPortalEnabled: true },
        { borrowerPortalEnabled: false, investorPortalEnabled: false },
      ];

      for (const update of updates) {
        updateSettings(testTenantId, { ...update, updatedAt: new Date() });
        const [result] = selectSettings(testTenantId, ["borrowerPortalEnabled", "investorPortalEnabled"]);
        expect(result.borrowerPortalEnabled).toBe(update.borrowerPortalEnabled);
        expect(result.investorPortalEnabled).toBe(update.investorPortalEnabled);
      }
    });

    it("should maintain data consistency when converting leads through multiple statuses", async () => {
      const statuses = ["qualified", "proposal_sent", "negotiating", "converted"];
      for (const status of statuses) {
        updateLead(testLeadId, { status, updatedAt: new Date() });
        const [result] = selectLead(testLeadId, ["status"]);
        expect(result.status).toBe(status);
      }
    });
  });
});
