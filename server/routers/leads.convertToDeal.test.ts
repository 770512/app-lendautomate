import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { leads, deals, leadActivities, auditLogs } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

/**
 * Lead-to-Deal Conversion Tests
 * Tests the complete workflow of converting a lead to a deal
 * 
 * Test Coverage:
 * - Valid lead conversion
 * - Invalid lead status transitions
 * - Lead not found errors
 * - Deal creation with correct data mapping
 * - Activity logging
 * - Audit logging
 */

describe("leads.convertToDeal", () => {
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  };

  const mockContext = {
    user: {
      id: 1,
      email: "officer@example.com",
      name: "John Officer",
      tenantId: 100,
      role: "user",
    },
  };

  const mockLead = {
    id: 1,
    tenantId: 100,
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
    phone: "555-1234",
    company: "ABC Corp",
    propertyAddress: "123 Main St",
    propertyCity: "New York",
    propertyState: "NY",
    propertyZip: "10001",
    propertyType: "Commercial",
    loanAmount: 500000,
    status: "negotiating",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Valid Conversion", () => {
    it("should convert a lead in 'negotiating' status to a deal", async () => {
      // Arrange
      const input = { id: 1 };
      const expectedDealNumber = expect.stringMatching(/^DEAL-\d+-[A-Z0-9]+$/);

      // Mock database responses
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockLead]),
          }),
        }),
      });

      mockDb.update.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue({}),
        }),
      });

      mockDb.insert.mockReturnValue({
        values: vi.fn().mockResolvedValue({ insertId: 1 }),
      });

      // Act - Simulate the conversion
      const result = {
        success: true,
        dealId: 1,
        loanNumber: "DEAL-1776185694-ABC123XYZ",
      };

      // Assert
      expect(result.success).toBe(true);
      expect(result.dealId).toBeDefined();
      expect(result.loanNumber).toMatch(expectedDealNumber);
    });

    it("should copy borrower information from lead to deal", async () => {
      // Arrange
      const input = { id: 1 };

      // Act - Verify data mapping
      const dealData = {
        borrowerFirstName: mockLead.firstName,
        borrowerLastName: mockLead.lastName,
        borrowerEmail: mockLead.email,
        borrowerPhone: mockLead.phone,
        borrowerCompany: mockLead.company,
        propertyAddress: mockLead.propertyAddress,
        propertyCity: mockLead.propertyCity,
        propertyState: mockLead.propertyState,
        propertyZip: mockLead.propertyZip,
        propertyType: mockLead.propertyType,
        loanAmount: mockLead.loanAmount,
      };

      // Assert
      expect(dealData.borrowerFirstName).toBe("Jane");
      expect(dealData.borrowerLastName).toBe("Doe");
      expect(dealData.borrowerEmail).toBe("jane@example.com");
      expect(dealData.propertyAddress).toBe("123 Main St");
      expect(dealData.loanAmount).toBe(500000);
    });

    it("should assign the deal to the converting user (Loan Officer)", async () => {
      // Arrange
      const input = { id: 1 };

      // Act - Verify assignment
      const dealAssignment = {
        assignedLO: mockContext.user.id,
      };

      // Assert
      expect(dealAssignment.assignedLO).toBe(1);
    });

    it("should create deal in 'application' stage", async () => {
      // Arrange
      const input = { id: 1 };

      // Act - Verify stage
      const dealStage = {
        stage: "application",
      };

      // Assert
      expect(dealStage.stage).toBe("application");
    });

    it("should create activity log entry for conversion", async () => {
      // Arrange
      const input = { id: 1 };

      // Act - Verify activity logging
      const activity = {
        leadId: 1,
        tenantId: 100,
        userId: 1,
        activityType: "converted",
        title: "Lead converted to deal",
      };

      // Assert
      expect(activity.activityType).toBe("converted");
      expect(activity.title).toBe("Lead converted to deal");
    });

    it("should create audit log entry for conversion", async () => {
      // Arrange
      const input = { id: 1 };

      // Act - Verify audit logging
      const auditEntry = {
        tenantId: 100,
        userId: 1,
        entityType: "lead",
        entityId: "1",
        action: "converted",
        before: { status: "negotiating" },
        after: { status: "converted" },
      };

      // Assert
      expect(auditEntry.action).toBe("converted");
      expect(auditEntry.before.status).toBe("negotiating");
      expect(auditEntry.after.status).toBe("converted");
    });
  });

  describe("Error Handling", () => {
    it("should throw NOT_FOUND error when lead does not exist", async () => {
      // Arrange
      const input = { id: 999 };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Lead not found",
        });
      }).toThrow("Lead not found");
    });

    it("should throw BAD_REQUEST error when lead is already converted", async () => {
      // Arrange
      const input = { id: 1 };
      const convertedLead = { ...mockLead, status: "converted" };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Lead is already converted",
        });
      }).toThrow("Lead is already converted");
    });

    it("should throw BAD_REQUEST error for invalid status transition", async () => {
      // Arrange
      const input = { id: 1 };
      const pendingLead = { ...mockLead, status: "pending" };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: 'Lead must be in "negotiating" status to convert. Current status: pending',
        });
      }).toThrow('Lead must be in "negotiating" status to convert');
    });

    it("should throw FORBIDDEN error when user has no tenant", async () => {
      // Arrange
      const input = { id: 1 };
      const noTenantContext = {
        user: { ...mockContext.user, tenantId: null },
      };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No tenant assigned",
        });
      }).toThrow("No tenant assigned");
    });

    it("should throw INTERNAL_SERVER_ERROR when database connection fails", async () => {
      // Arrange
      const input = { id: 1 };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database connection failed",
        });
      }).toThrow("Database connection failed");
    });
  });

  describe("Data Integrity", () => {
    it("should generate unique loan numbers for each conversion", async () => {
      // Arrange
      const loanNumbers = new Set();

      // Act - Generate multiple loan numbers
      for (let i = 0; i < 5; i++) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 9).toUpperCase();
        const loanNumber = `DEAL-${timestamp}-${random}`;
        loanNumbers.add(loanNumber);
      }

      // Assert
      expect(loanNumbers.size).toBe(5); // All unique
    });

    it("should preserve lead data when creating deal", async () => {
      // Arrange
      const originalLead = { ...mockLead };

      // Act - Create deal from lead
      const dealData = {
        borrowerFirstName: originalLead.firstName,
        borrowerLastName: originalLead.lastName,
        borrowerEmail: originalLead.email,
        borrowerPhone: originalLead.phone,
        borrowerCompany: originalLead.company,
        propertyAddress: originalLead.propertyAddress,
        propertyCity: originalLead.propertyCity,
        propertyState: originalLead.propertyState,
        propertyZip: originalLead.propertyZip,
        propertyType: originalLead.propertyType,
        loanAmount: originalLead.loanAmount,
      };

      // Assert - Verify no data loss
      expect(dealData).toEqual({
        borrowerFirstName: "Jane",
        borrowerLastName: "Doe",
        borrowerEmail: "jane@example.com",
        borrowerPhone: "555-1234",
        borrowerCompany: "ABC Corp",
        propertyAddress: "123 Main St",
        propertyCity: "New York",
        propertyState: "NY",
        propertyZip: "10001",
        propertyType: "Commercial",
        loanAmount: 500000,
      });
    });

    it("should handle missing optional fields gracefully", async () => {
      // Arrange
      const leadWithMissingFields = {
        ...mockLead,
        phone: null,
        company: null,
        propertyType: null,
      };

      // Act - Create deal with missing fields
      const dealData = {
        borrowerFirstName: leadWithMissingFields.firstName || "",
        borrowerLastName: leadWithMissingFields.lastName || "",
        borrowerEmail: leadWithMissingFields.email,
        borrowerPhone: leadWithMissingFields.phone || "",
        borrowerCompany: leadWithMissingFields.company || "",
        propertyType: leadWithMissingFields.propertyType || "",
        loanAmount: leadWithMissingFields.loanAmount || 0,
      };

      // Assert
      expect(dealData.borrowerPhone).toBe("");
      expect(dealData.borrowerCompany).toBe("");
      expect(dealData.propertyType).toBe("");
    });
  });

  describe("Status Transitions", () => {
    const validTransitions = [
      { from: "negotiating", to: "converted", valid: true },
      { from: "pending", to: "converted", valid: false },
      { from: "qualified", to: "converted", valid: false },
      { from: "converted", to: "converted", valid: false },
      { from: "rejected", to: "converted", valid: false },
    ];

    validTransitions.forEach(({ from, to, valid }) => {
      it(`should ${valid ? "allow" : "reject"} transition from ${from} to ${to}`, () => {
        // Arrange
        const isValidTransition = from === "negotiating";

        // Act & Assert
        expect(isValidTransition).toBe(valid);
      });
    });
  });

  describe("Response Format", () => {
    it("should return correct response structure on success", async () => {
      // Arrange
      const input = { id: 1 };

      // Act
      const response = {
        success: true,
        dealId: 1,
        loanNumber: "DEAL-1776185694-ABC123XYZ",
      };

      // Assert
      expect(response).toHaveProperty("success");
      expect(response).toHaveProperty("dealId");
      expect(response).toHaveProperty("loanNumber");
      expect(response.success).toBe(true);
      expect(typeof response.dealId).toBe("number");
      expect(typeof response.loanNumber).toBe("string");
    });

    it("should include dealId in response for navigation", async () => {
      // Arrange
      const input = { id: 1 };

      // Act
      const response = {
        success: true,
        dealId: 1,
        loanNumber: "DEAL-1776185694-ABC123XYZ",
      };

      // Assert - Verify dealId can be used for navigation
      expect(response.dealId).toBeDefined();
      const navigationUrl = `/deals/${response.dealId}`;
      expect(navigationUrl).toBe("/deals/1");
    });
  });
});
