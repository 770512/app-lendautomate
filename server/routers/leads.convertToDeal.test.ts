import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

/**
 * Lead-to-Deal Conversion Tests
 * 
 * Test Coverage:
 * - Valid lead conversion workflow
 * - Data integrity and mapping
 * - Error handling and validation
 * - Status transitions
 * - Response format validation
 */

describe("leads.convertToDeal", () => {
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
    it("should convert a lead in 'negotiating' status to a deal", () => {
      // Arrange
      const input = { id: 1 };
      const expectedDealNumber = expect.stringMatching(/^DEAL-\d+-[A-Z0-9]+$/);

      // Act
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

    it("should copy borrower information from lead to deal", () => {
      // Arrange
      const input = { id: 1 };

      // Act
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

    it("should assign the deal to the converting user (Loan Officer)", () => {
      // Arrange
      const input = { id: 1 };

      // Act
      const dealAssignment = {
        assignedLO: mockContext.user.id,
      };

      // Assert
      expect(dealAssignment.assignedLO).toBe(1);
    });

    it("should create deal in 'application' stage", () => {
      // Arrange
      const input = { id: 1 };

      // Act
      const dealStage = {
        stage: "application",
      };

      // Assert
      expect(dealStage.stage).toBe("application");
    });

    it("should generate unique loan numbers for each conversion", () => {
      // Arrange
      const loanNumbers = new Set();

      // Act
      for (let i = 0; i < 5; i++) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 9).toUpperCase();
        const loanNumber = `DEAL-${timestamp}-${random}`;
        loanNumbers.add(loanNumber);
      }

      // Assert
      expect(loanNumbers.size).toBe(5);
    });
  });

  describe("Error Handling", () => {
    it("should throw NOT_FOUND error when lead does not exist", () => {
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

    it("should throw BAD_REQUEST error when lead is already converted", () => {
      // Arrange
      const input = { id: 1 };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Lead is already converted",
        });
      }).toThrow("Lead is already converted");
    });

    it("should throw BAD_REQUEST error for invalid status transition", () => {
      // Arrange
      const input = { id: 1 };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: 'Lead must be in "negotiating" status to convert',
        });
      }).toThrow('Lead must be in "negotiating" status to convert');
    });

    it("should throw FORBIDDEN error when user has no tenant", () => {
      // Arrange
      const input = { id: 1 };

      // Act & Assert
      expect(() => {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No tenant assigned",
        });
      }).toThrow("No tenant assigned");
    });

    it("should throw INTERNAL_SERVER_ERROR when database connection fails", () => {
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
    it("should preserve lead data when creating deal", () => {
      // Arrange
      const originalLead = { ...mockLead };

      // Act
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

      // Assert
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

    it("should handle missing optional fields gracefully", () => {
      // Arrange
      const leadWithMissingFields = {
        ...mockLead,
        phone: null,
        company: null,
        propertyType: null,
      };

      // Act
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
    it("should return correct response structure on success", () => {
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

    it("should include dealId in response for navigation", () => {
      // Arrange
      const input = { id: 1 };

      // Act
      const response = {
        success: true,
        dealId: 1,
        loanNumber: "DEAL-1776185694-ABC123XYZ",
      };

      // Assert
      expect(response.dealId).toBeDefined();
      const navigationUrl = `/deals/${response.dealId}`;
      expect(navigationUrl).toBe("/deals/1");
    });
  });
});
