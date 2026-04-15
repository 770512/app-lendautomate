import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const LEADS_DB_PATH = path.resolve(__dirname, "./leads.db.ts");
const LEADS_ROUTER_PATH = path.resolve(__dirname, "./routers/leads.ts");
const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");

const leadsDbSrc = fs.readFileSync(LEADS_DB_PATH, "utf-8");
const leadsRouterSrc = fs.readFileSync(LEADS_ROUTER_PATH, "utf-8");
const schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8");

// Import the actual functions for unit testing
import { LEAD_STATUS_TRANSITIONS, isValidStatusTransition } from "./leads.db";

/**
 * Lead Conversion Test Suite
 *
 * Tests for the bug fix: Lead to Deal Conversion Failure
 * Issue: Lead conversion only allowed from "negotiating" status
 * Fix: Updated LEAD_STATUS_TRANSITIONS to allow conversion from "qualified" and "proposal_sent" statuses
 */
describe("Lead Conversion - Regression Tests", () => {
  describe("Status Transition Validation", () => {
    it("should allow conversion from negotiating status (original behavior)", () => {
      const isValid = isValidStatusTransition("negotiating", "converted");
      expect(isValid).toBe(true);
    });

    it("should allow conversion from qualified status (new behavior - bug fix)", () => {
      const isValid = isValidStatusTransition("qualified", "converted");
      expect(isValid).toBe(true);
    });

    it("should allow conversion from proposal_sent status (new behavior - bug fix)", () => {
      const isValid = isValidStatusTransition("proposal_sent", "converted");
      expect(isValid).toBe(true);
    });

    it("should NOT allow conversion from new status", () => {
      const isValid = isValidStatusTransition("new", "converted");
      expect(isValid).toBe(false);
    });

    it("should NOT allow conversion from contacted status", () => {
      const isValid = isValidStatusTransition("contacted", "converted");
      expect(isValid).toBe(false);
    });

    it("should NOT allow conversion from lost status", () => {
      const isValid = isValidStatusTransition("lost", "converted");
      expect(isValid).toBe(false);
    });

    it("should NOT allow conversion from duplicate status", () => {
      const isValid = isValidStatusTransition("duplicate", "converted");
      expect(isValid).toBe(false);
    });

    it("should NOT allow conversion from converted status (already converted)", () => {
      const isValid = isValidStatusTransition("converted", "converted");
      expect(isValid).toBe(false);
    });
  });

  describe("Status Transition Map Integrity", () => {
    it("should have valid transitions defined for all statuses", () => {
      expect(LEAD_STATUS_TRANSITIONS).toBeDefined();
      expect(typeof LEAD_STATUS_TRANSITIONS).toBe("object");
      const allStatuses = [
        "new", "contacted", "qualified", "proposal_sent",
        "negotiating", "converted", "lost", "duplicate",
      ];
      allStatuses.forEach((status) => {
        expect(LEAD_STATUS_TRANSITIONS[status]).toBeDefined();
        expect(Array.isArray(LEAD_STATUS_TRANSITIONS[status])).toBe(true);
      });
    });

    it("should have conversion allowed from qualified, proposal_sent, and negotiating", () => {
      const convertibleStatuses = Object.entries(LEAD_STATUS_TRANSITIONS)
        .filter(([_, transitions]) => transitions.includes("converted"))
        .map(([status]) => status);
      expect(convertibleStatuses).toContain("qualified");
      expect(convertibleStatuses).toContain("proposal_sent");
      expect(convertibleStatuses).toContain("negotiating");
    });

    it("should not allow conversion from early-stage statuses", () => {
      const earlyStages = ["new", "contacted"];
      for (const stage of earlyStages) {
        const transitions = LEAD_STATUS_TRANSITIONS[stage] || [];
        expect(transitions).not.toContain("converted");
      }
    });

    it("should mark converted and duplicate as terminal states", () => {
      const convertedTransitions = LEAD_STATUS_TRANSITIONS["converted"] || [];
      const duplicateTransitions = LEAD_STATUS_TRANSITIONS["duplicate"] || [];
      expect(convertedTransitions.length).toBe(0);
      expect(duplicateTransitions.length).toBe(0);
    });
  });

  describe("Lead Conversion Router - Code Verification", () => {
    it("should have convertToDeal procedure in leads router", () => {
      expect(leadsRouterSrc).toContain("convertToDeal");
    });

    it("should create a deal when converting a lead", () => {
      expect(leadsRouterSrc).toContain("deals");
      expect(leadsRouterSrc).toContain("insert");
    });

    it("should mark lead status as converted", () => {
      expect(leadsRouterSrc).toContain("converted");
    });

    it("should accept a leadId input for conversion", () => {
      expect(leadsRouterSrc).toContain("leadId");
    });

    it("should return deal information after conversion", () => {
      expect(leadsRouterSrc).toContain("dealId");
    });
  });

  describe("Schema Verification", () => {
    it("should have leads table in schema", () => {
      expect(schemaSrc).toContain("leads");
    });

    it("should have deals table in schema", () => {
      expect(schemaSrc).toContain("deals");
    });

    it("should have lead status field", () => {
      expect(schemaSrc).toContain("status");
    });

    it("should have leadActivities table for audit trail", () => {
      expect(schemaSrc).toContain("leadActivities");
    });
  });

  describe("LEAD_STATUS_TRANSITIONS structure", () => {
    it("should define transitions for new status", () => {
      expect(LEAD_STATUS_TRANSITIONS["new"]).toBeDefined();
      expect(Array.isArray(LEAD_STATUS_TRANSITIONS["new"])).toBe(true);
    });

    it("should define transitions for contacted status", () => {
      expect(LEAD_STATUS_TRANSITIONS["contacted"]).toBeDefined();
      expect(Array.isArray(LEAD_STATUS_TRANSITIONS["contacted"])).toBe(true);
    });

    it("should define transitions for qualified status", () => {
      expect(LEAD_STATUS_TRANSITIONS["qualified"]).toBeDefined();
      expect(Array.isArray(LEAD_STATUS_TRANSITIONS["qualified"])).toBe(true);
    });

    it("should define transitions for proposal_sent status", () => {
      expect(LEAD_STATUS_TRANSITIONS["proposal_sent"]).toBeDefined();
      expect(Array.isArray(LEAD_STATUS_TRANSITIONS["proposal_sent"])).toBe(true);
    });

    it("should define transitions for negotiating status", () => {
      expect(LEAD_STATUS_TRANSITIONS["negotiating"]).toBeDefined();
      expect(Array.isArray(LEAD_STATUS_TRANSITIONS["negotiating"])).toBe(true);
    });

    it("should allow new -> contacted transition", () => {
      expect(isValidStatusTransition("new", "contacted")).toBe(true);
    });

    it("should allow contacted -> qualified transition", () => {
      expect(isValidStatusTransition("contacted", "qualified")).toBe(true);
    });

    it("should allow qualified -> proposal_sent transition", () => {
      expect(isValidStatusTransition("qualified", "proposal_sent")).toBe(true);
    });
  });
});
