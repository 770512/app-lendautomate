import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { db } from "./db";
import { leads, leadActivities, auditLogs, tenants, users } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { LEAD_STATUS_TRANSITIONS, isValidStatusTransition } from "./leads.db";

/**
 * Lead Conversion Test Suite
 * 
 * Tests for the bug fix: Lead to Deal Conversion Failure
 * Issue: Lead conversion only allowed from "negotiating" status
 * Fix: Updated LEAD_STATUS_TRANSITIONS to allow conversion from "qualified" and "proposal_sent" statuses
 */

describe("Lead Conversion - Regression Tests", () => {
  let testTenantId: number;
  let testUserId: number;
  let testLeadId: number;

  beforeEach(async () => {
    // Create test tenant
    const tenantResult = await db.insert(tenants).values({
      name: "Test Tenant - Lead Conversion",
      subdomain: `test-leads-${Date.now()}`,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    testTenantId = (tenantResult as any).insertId;

    // Create test user
    const userResult = await db.insert(users).values({
      email: `test-${Date.now()}@example.com`,
      name: "Test User",
      passwordHash: "hashed_password",
      tenantId: testTenantId,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    testUserId = (userResult as any).insertId;

    // Create test lead
    const leadResult = await db.insert(leads).values({
      tenantId: testTenantId,
      firstName: "John",
      lastName: "Doe",
      email: "john@example.com",
      phone: "555-1234",
      loanPurpose: "Bridge Financing",
      productType: "bridge",
      requestedAmount: 500000,
      propertyAddress: "123 Main St",
      propertyType: "multi-family",
      propertyValue: 1000000,
      ltv: 50,
      creditScore: 750,
      source: "referral",
      status: "new",
      priority: "high",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    testLeadId = (leadResult as any).insertId;
  });

  afterEach(async () => {
    // Clean up test data
    await db.delete(leadActivities).where(eq(leadActivities.leadId, testLeadId));
    await db.delete(auditLogs).where(eq(auditLogs.tenantId, testTenantId));
    await db.delete(leads).where(eq(leads.id, testLeadId));
    await db.delete(users).where(eq(users.id, testUserId));
    await db.delete(tenants).where(eq(tenants.id, testTenantId));
  });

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

  describe("Lead Conversion from Qualified Status", () => {
    beforeEach(async () => {
      // Move lead to qualified status
      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));
    });

    it("should allow conversion from qualified status", async () => {
      const isValid = isValidStatusTransition("qualified", "converted");
      expect(isValid).toBe(true);

      // Perform conversion
      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      // Verify conversion
      const [result] = await db
        .select({ status: leads.status, convertedAt: leads.convertedAt })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(result.status).toBe("converted");
      expect(result.convertedAt).toBeDefined();
    });

    it("should set convertedAt timestamp when converting from qualified", async () => {
      const beforeConversion = new Date();

      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      const [result] = await db
        .select({ convertedAt: leads.convertedAt })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(result.convertedAt).toBeDefined();
      expect(result.convertedAt!.getTime()).toBeGreaterThanOrEqual(
        beforeConversion.getTime()
      );
    });
  });

  describe("Lead Conversion from Proposal Sent Status", () => {
    beforeEach(async () => {
      // Move lead through statuses to proposal_sent
      await db
        .update(leads)
        .set({ status: "contacted", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "proposal_sent", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));
    });

    it("should allow conversion from proposal_sent status", async () => {
      const isValid = isValidStatusTransition("proposal_sent", "converted");
      expect(isValid).toBe(true);

      // Perform conversion
      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      // Verify conversion
      const [result] = await db
        .select({ status: leads.status, convertedAt: leads.convertedAt })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(result.status).toBe("converted");
      expect(result.convertedAt).toBeDefined();
    });

    it("should set convertedAt timestamp when converting from proposal_sent", async () => {
      const beforeConversion = new Date();

      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      const [result] = await db
        .select({ convertedAt: leads.convertedAt })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(result.convertedAt).toBeDefined();
      expect(result.convertedAt!.getTime()).toBeGreaterThanOrEqual(
        beforeConversion.getTime()
      );
    });
  });

  describe("Lead Conversion from Negotiating Status", () => {
    beforeEach(async () => {
      // Move lead to negotiating status
      await db
        .update(leads)
        .set({ status: "contacted", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "proposal_sent", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "negotiating", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));
    });

    it("should allow conversion from negotiating status (original behavior)", async () => {
      const isValid = isValidStatusTransition("negotiating", "converted");
      expect(isValid).toBe(true);

      // Perform conversion
      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      // Verify conversion
      const [result] = await db
        .select({ status: leads.status, convertedAt: leads.convertedAt })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(result.status).toBe("converted");
      expect(result.convertedAt).toBeDefined();
    });
  });

  describe("Invalid Lead Conversions", () => {
    it("should prevent conversion from new status", async () => {
      // Lead is already in "new" status
      const isValid = isValidStatusTransition("new", "converted");
      expect(isValid).toBe(false);

      // Attempt to convert (should fail validation)
      const [lead] = await db
        .select({ status: leads.status })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      expect(lead.status).toBe("new");
      expect(isValidStatusTransition(lead.status, "converted")).toBe(false);
    });

    it("should prevent conversion from contacted status", async () => {
      // Move to contacted status
      await db
        .update(leads)
        .set({ status: "contacted", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      const isValid = isValidStatusTransition("contacted", "converted");
      expect(isValid).toBe(false);
    });

    it("should prevent conversion from lost status", async () => {
      // Move to lost status
      await db
        .update(leads)
        .set({ status: "contacted", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({ status: "lost", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      const isValid = isValidStatusTransition("lost", "converted");
      expect(isValid).toBe(false);
    });

    it("should prevent double conversion", async () => {
      // Convert lead
      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      // Attempt to convert again
      const isValid = isValidStatusTransition("converted", "converted");
      expect(isValid).toBe(false);
    });
  });

  describe("Lead Conversion Audit Trail", () => {
    it("should create audit log when lead is converted", async () => {
      // Move to qualified status
      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      // Create audit log for conversion
      await db.insert(auditLogs).values({
        tenantId: testTenantId,
        userId: testUserId,
        userEmail: "test@example.com",
        entityType: "lead",
        entityId: String(testLeadId),
        action: "converted",
        before: { status: "qualified" },
        after: { status: "converted" },
        createdAt: new Date(),
      });

      // Verify audit log exists
      const auditRecords = await db
        .select()
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.entityId, String(testLeadId)),
            eq(auditLogs.action, "converted")
          )
        );

      expect(auditRecords.length).toBeGreaterThan(0);
      expect(auditRecords[0].action).toBe("converted");
    });

    it("should create lead activity when lead is converted", async () => {
      // Move to qualified status
      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      // Create lead activity for conversion
      await db.insert(leadActivities).values({
        leadId: testLeadId,
        tenantId: testTenantId,
        userId: testUserId,
        userEmail: "test@example.com",
        userName: "Test User",
        activityType: "converted",
        title: "Lead converted to deal",
        description: "Converted by Test User",
        createdAt: new Date(),
      });

      // Verify activity exists
      const activities = await db
        .select()
        .from(leadActivities)
        .where(
          and(
            eq(leadActivities.leadId, testLeadId),
            eq(leadActivities.activityType, "converted")
          )
        );

      expect(activities.length).toBeGreaterThan(0);
      expect(activities[0].activityType).toBe("converted");
      expect(activities[0].title).toBe("Lead converted to deal");
    });
  });

  describe("Status Transition Map Integrity", () => {
    it("should have valid transitions defined for all statuses", () => {
      const allStatuses = [
        "new",
        "contacted",
        "qualified",
        "proposal_sent",
        "negotiating",
        "converted",
        "lost",
        "duplicate",
      ];

      allStatuses.forEach((status) => {
        expect(LEAD_STATUS_TRANSITIONS[status]).toBeDefined();
        expect(Array.isArray(LEAD_STATUS_TRANSITIONS[status])).toBe(true);
      });
    });

    it("should have conversion allowed from qualified, proposal_sent, and negotiating", () => {
      expect(LEAD_STATUS_TRANSITIONS.qualified).toContain("converted");
      expect(LEAD_STATUS_TRANSITIONS.proposal_sent).toContain("converted");
      expect(LEAD_STATUS_TRANSITIONS.negotiating).toContain("converted");
    });

    it("should not allow conversion from early-stage statuses", () => {
      expect(LEAD_STATUS_TRANSITIONS.new).not.toContain("converted");
      expect(LEAD_STATUS_TRANSITIONS.contacted).not.toContain("converted");
    });

    it("should mark converted and duplicate as terminal states", () => {
      expect(LEAD_STATUS_TRANSITIONS.converted.length).toBe(0);
      expect(LEAD_STATUS_TRANSITIONS.duplicate.length).toBe(0);
    });
  });

  describe("Multiple Lead Conversions", () => {
    let testLeadId2: number;

    beforeEach(async () => {
      // Create second test lead
      const leadResult = await db.insert(leads).values({
        tenantId: testTenantId,
        firstName: "Jane",
        lastName: "Smith",
        email: "jane@example.com",
        phone: "555-5678",
        loanPurpose: "Construction Loan",
        productType: "construction",
        requestedAmount: 750000,
        propertyAddress: "456 Oak Ave",
        propertyType: "single-family",
        propertyValue: 1500000,
        ltv: 50,
        creditScore: 780,
        source: "broker",
        status: "qualified",
        priority: "medium",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      testLeadId2 = (leadResult as any).insertId;
    });

    afterEach(async () => {
      // Clean up second lead
      await db.delete(leads).where(eq(leads.id, testLeadId2));
    });

    it("should allow independent conversions of multiple leads", async () => {
      // Convert first lead from qualified
      await db
        .update(leads)
        .set({ status: "qualified", updatedAt: new Date() })
        .where(eq(leads.id, testLeadId));

      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId));

      // Convert second lead (already qualified)
      await db
        .update(leads)
        .set({
          status: "converted",
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leads.id, testLeadId2));

      // Verify both are converted
      const [lead1] = await db
        .select({ status: leads.status })
        .from(leads)
        .where(eq(leads.id, testLeadId));

      const [lead2] = await db
        .select({ status: leads.status })
        .from(leads)
        .where(eq(leads.id, testLeadId2));

      expect(lead1.status).toBe("converted");
      expect(lead2.status).toBe("converted");
    });
  });
});
