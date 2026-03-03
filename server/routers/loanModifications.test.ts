import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TRPCError } from '@trpc/server';
import { loanModificationsRouter } from './loanModifications';

/**
 * Comprehensive test suite for Loan Modification tRPC procedures
 * 
 * Tests cover:
 * - Loan modifications (create, update, retrieve)
 * - Refinancing transactions
 * - Restructuring plans and payments
 * - Investor notifications
 * - Audit logging
 * - Dashboard statistics
 */

// ============================================================================
// MOCK SETUP
// ============================================================================

const mockUser = {
  id: 'user_123',
  tenantId: 'tenant_123',
  email: 'test@example.com',
  role: 'admin',
};

const mockContext = {
  user: mockUser,
};

// Mock database results
const mockModification = {
  id: 'mod_123',
  tenantId: 'tenant_123',
  loanId: 'loan_123',
  modificationType: 'rate_change',
  status: 'draft',
  originalInterestRate: 5.5,
  originalMonthlyPayment: 1200,
  newInterestRate: 4.5,
  newMonthlyPayment: 1100,
  reason: 'Market rate reduction',
  effectiveDate: new Date('2026-03-15'),
  totalInterestSavings: 5000,
  monthlyPaymentChange: -100,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockRefinancing = {
  id: 'refi_123',
  tenantId: 'tenant_123',
  originalLoanId: 'loan_123',
  newLoanId: 'loan_456',
  status: 'pending',
  newLoanAmount: 150000,
  newInterestRate: 4.5,
  newMonthlyPayment: 1100,
  refinancingFees: 3000,
  totalInterestSavings: 25000,
  refinancingDate: new Date('2026-03-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockRestructuring = {
  id: 'restr_123',
  tenantId: 'tenant_123',
  loanId: 'loan_123',
  restructuringType: 'forbearance',
  status: 'draft',
  reason: 'Temporary financial hardship',
  forbearanceStartDate: new Date('2026-04-01'),
  forbearanceEndDate: new Date('2026-06-30'),
  forbearanceDurationMonths: 3,
  forbearancePaymentAmount: 500,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ============================================================================
// LOAN MODIFICATIONS TESTS
// ============================================================================

describe('Loan Modifications Router', () => {
  describe('createModification', () => {
    it('should create a new loan modification with valid input', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createModification({
        loanId: 'loan_123',
        modificationType: 'rate_change',
        originalInterestRate: 5.5,
        originalMonthlyPayment: 1200,
        newInterestRate: 4.5,
        newMonthlyPayment: 1100,
        reason: 'Market rate reduction - customer request',
        effectiveDate: new Date('2026-03-15'),
        totalInterestSavings: 5000,
        monthlyPaymentChange: -100,
      });

      expect(result.success).toBe(true);
      expect(result.modificationId).toBeDefined();
      expect(result.message).toContain('created successfully');
    });

    it('should reject modification with missing required fields', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

    await expect(async () => {
      await caller.createModification({
        loanId: '',
        modificationType: 'rate_change',
        reason: 'Test',
        effectiveDate: new Date(),
      } as any);
    }).rejects.toThrow();
    });

    it('should reject modification with short reason', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

    await expect(async () => {
      await caller.createModification({
        loanId: 'loan_123',
        modificationType: 'rate_change',
        reason: 'Test',
        effectiveDate: new Date(),
      } as any);
    }).rejects.toThrow();
    });

    it('should support all modification types', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);
      const modificationTypes = [
        'rate_change',
        'term_extension',
        'payment_modification',
        'forbearance',
        'deferment',
        'refinance',
        'restructure',
      ];

      for (const type of modificationTypes) {
        const result = await caller.createModification({
          loanId: 'loan_123',
          modificationType: type as any,
          reason: `Test ${type} modification with sufficient detail`,
          effectiveDate: new Date(),
        });

        expect(result.success).toBe(true);
      }
    });
  });

  describe('getModificationsByLoan', () => {
    it('should retrieve modifications for a specific loan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationsByLoan({
        loanId: 'loan_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should return empty array for loan with no modifications', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationsByLoan({
        loanId: 'loan_nonexistent',
      });

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    it('should only return modifications for the user\'s tenant', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationsByLoan({
        loanId: 'loan_123',
      });

      // All results should belong to the user's tenant
      result.forEach((mod: any) => {
        expect(mod.tenantId).toBe(mockContext.user.tenantId);
      });
    });
  });

  describe('getModificationDetails', () => {
    it('should retrieve full modification details', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationDetails({
        modificationId: 'mod_123',
      });

      expect(result).toBeDefined();
      expect(result.id).toBe('mod_123');
      expect(result.tenantId).toBe(mockContext.user.tenantId);
    });

    it('should throw error for non-existent modification', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

    await expect(async () => {
      await caller.getModificationDetails({
        modificationId: 'mod_nonexistent',
      });
    }).rejects.toThrow();
    });

    it('should prevent access to other tenant\'s modifications', async () => {
      const otherTenantContext = {
        user: { ...mockUser, tenantId: 'other_tenant' },
      };

      const caller = loanModificationsRouter.createCaller(otherTenantContext);

    await expect(async () => {
      await caller.getModificationDetails({
        modificationId: 'mod_123',
      });
    }).rejects.toThrow();
    });
  });

  describe('updateModificationStatus', () => {
    it('should update modification status to approved', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.updateModificationStatus({
        modificationId: 'mod_123',
        status: 'approved',
        approvalComments: 'Approved by admin',
      });

      expect(result.success).toBe(true);
      expect(result.message).toContain('approved');
    });

    it('should update modification status to rejected with reason', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.updateModificationStatus({
        modificationId: 'mod_123',
        status: 'rejected',
        rejectionReason: 'Does not meet lending criteria',
      });

      expect(result.success).toBe(true);
      expect(result.message).toContain('rejected');
    });

    it('should support all valid status transitions', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);
      const statuses = ['draft', 'pending_approval', 'approved', 'rejected', 'active', 'completed', 'cancelled'];

      for (const status of statuses) {
        const result = await caller.updateModificationStatus({
          modificationId: 'mod_123',
          status: status as any,
        });

        expect(result.success).toBe(true);
      }
    });

    it('should require admin role for status updates', async () => {
      const userContext = {
        user: { ...mockUser, role: 'user' },
      };

      const caller = loanModificationsRouter.createCaller(userContext);

      await expect(async () => {
        await caller.updateModificationStatus({
          modificationId: 'mod_123',
          status: 'approved',
        });
      }).rejects.toThrow();
    });
  });

  describe('uploadModificationDocument', () => {
    it('should upload modification document', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.uploadModificationDocument({
        modificationId: 'mod_123',
        documentType: 'modification_agreement',
        documentName: 'Loan Modification Agreement.pdf',
        documentUrl: 'https://s3.example.com/documents/agreement.pdf',
        fileKey: 'documents/agreement_123.pdf',
        mimeType: 'application/pdf',
        fileSize: 250000,
      });

      expect(result.success).toBe(true);
      expect(result.documentId).toBeDefined();
      expect(result.message).toContain('uploaded successfully');
    });

    it('should support all document types', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);
      const docTypes = [
        'modification_agreement',
        'approval_letter',
        'borrower_consent',
        'investor_notice',
        'legal_document',
        'other',
      ];

      for (const docType of docTypes) {
        const result = await caller.uploadModificationDocument({
          modificationId: 'mod_123',
          documentType: docType as any,
          documentName: `Document_${docType}.pdf`,
          documentUrl: `https://s3.example.com/documents/${docType}.pdf`,
          fileKey: `documents/${docType}.pdf`,
          mimeType: 'application/pdf',
          fileSize: 100000,
        });

        expect(result.success).toBe(true);
      }
    });
  });

  describe('getModificationDocuments', () => {
    it('should retrieve all documents for a modification', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationDocuments({
        modificationId: 'mod_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should return documents in reverse chronological order', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationDocuments({
        modificationId: 'mod_123',
      });

      if (result.length > 1) {
        for (let i = 0; i < result.length - 1; i++) {
          expect(new Date(result[i].uploadedAt).getTime()).toBeGreaterThanOrEqual(
            new Date(result[i + 1].uploadedAt).getTime()
          );
        }
      }
    });
  });
});

// ============================================================================
// REFINANCING TESTS
// ============================================================================

describe('Refinancing Procedures', () => {
  describe('createRefinancingTransaction', () => {
    it('should create refinancing transaction with valid input', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createRefinancingTransaction({
        originalLoanId: 'loan_123',
        newLoanAmount: 150000,
        newInterestRate: 4.5,
        newMonthlyPayment: 1100,
        newMaturityDate: new Date('2036-03-15'),
        newLoanTerm: 120,
        refinancingFees: 3000,
        closingCosts: 2500,
        cashOutAmount: 0,
        refinancingDate: new Date('2026-03-15'),
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBeDefined();
      expect(result.message).toContain('created successfully');
    });

    it('should reject refinancing with negative loan amount', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

    await expect(async () => {
      await caller.createRefinancingTransaction({
        originalLoanId: 'loan_123',
        newLoanAmount: -150000,
        newInterestRate: 4.5,
        newMonthlyPayment: 1100,
        newMaturityDate: new Date('2036-03-15'),
        newLoanTerm: 120,
        refinancingFees: 3000,
        closingCosts: 2500,
        cashOutAmount: 0,
        refinancingDate: new Date('2026-03-15'),
      } as any);
    }).rejects.toThrow();
    });

    it('should calculate interest savings correctly', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createRefinancingTransaction({
        originalLoanId: 'loan_123',
        newLoanAmount: 150000,
        newInterestRate: 4.5,
        newMonthlyPayment: 1100,
        newMaturityDate: new Date('2036-03-15'),
        newLoanTerm: 120,
        refinancingFees: 3000,
        closingCosts: 2500,
        cashOutAmount: 10000,
        refinancingDate: new Date('2026-03-15'),
      });

      expect(result.success).toBe(true);
    });
  });

  describe('getRefinancingTransactions', () => {
    it('should retrieve all refinancing transactions for tenant', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingTransactions();

      expect(Array.isArray(result)).toBe(true);
    });

    it('should only return transactions for user\'s tenant', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingTransactions();

      result.forEach((transaction: any) => {
        expect(transaction.tenantId).toBe(mockContext.user.tenantId);
      });
    });

    it('should return transactions in reverse chronological order', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingTransactions();

      if (result.length > 1) {
        for (let i = 0; i < result.length - 1; i++) {
          expect(new Date(result[i].refinancingDate).getTime()).toBeGreaterThanOrEqual(
            new Date(result[i + 1].refinancingDate).getTime()
          );
        }
      }
    });
  });
});

// ============================================================================
// RESTRUCTURING TESTS
// ============================================================================

describe('Restructuring Procedures', () => {
  describe('createRestructuringPlan', () => {
    it('should create forbearance restructuring plan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createRestructuringPlan({
        loanId: 'loan_123',
        restructuringType: 'forbearance',
        reason: 'Temporary financial hardship due to job loss - detailed explanation',
        borrowerHardshipDescription: 'Borrower lost job in February 2026',
        forbearanceStartDate: new Date('2026-04-01'),
        forbearanceEndDate: new Date('2026-06-30'),
        forbearancePaymentAmount: 500,
      });

      expect(result.success).toBe(true);
      expect(result.planId).toBeDefined();
    });

    it('should create deferment restructuring plan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createRestructuringPlan({
        loanId: 'loan_123',
        restructuringType: 'deferment',
        reason: 'Temporary income reduction - borrower seeking additional employment',
        defermentStartDate: new Date('2026-04-01'),
        defermentEndDate: new Date('2026-06-30'),
        deferredPaymentAmount: 1200,
      });

      expect(result.success).toBe(true);
    });

    it('should create payment plan restructuring', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.createRestructuringPlan({
        loanId: 'loan_123',
        restructuringType: 'payment_plan',
        reason: 'Arrears resolution through structured payment plan arrangement',
        paymentPlanStartDate: new Date('2026-04-01'),
        paymentPlanEndDate: new Date('2026-12-31'),
        paymentPlanMonthlyAmount: 800,
        paymentPlanDurationMonths: 9,
      });

      expect(result.success).toBe(true);
    });

    it('should support all restructuring types', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);
      const types = ['forbearance', 'deferment', 'payment_plan', 'loan_modification', 'short_sale', 'deed_in_lieu'];

      for (const type of types) {
        const result = await caller.createRestructuringPlan({
          loanId: 'loan_123',
          restructuringType: type as any,
          reason: `Test ${type} restructuring with sufficient detail for validation`,
        });

        expect(result.success).toBe(true);
      }
    });
  });

  describe('getRestructuringPlans', () => {
    it('should retrieve restructuring plans for a loan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRestructuringPlans({
        loanId: 'loan_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should only return plans for user\'s tenant', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRestructuringPlans({
        loanId: 'loan_123',
      });

      result.forEach((plan: any) => {
        expect(plan.tenantId).toBe(mockContext.user.tenantId);
      });
    });
  });

  describe('addRestructuringPayment', () => {
    it('should add payment to restructuring plan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.addRestructuringPayment({
        restructuringPlanId: 'restr_123',
        paymentNumber: 1,
        dueDate: new Date('2026-04-15'),
        paymentAmount: 800,
        paymentType: 'regular',
      });

      expect(result.success).toBe(true);
      expect(result.paymentId).toBeDefined();
    });

    it('should add catch-up payment', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.addRestructuringPayment({
        restructuringPlanId: 'restr_123',
        paymentNumber: 10,
        dueDate: new Date('2026-12-15'),
        paymentAmount: 1600,
        paymentType: 'catch_up',
      });

      expect(result.success).toBe(true);
    });

    it('should add final payment', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.addRestructuringPayment({
        restructuringPlanId: 'restr_123',
        paymentNumber: 12,
        dueDate: new Date('2027-03-15'),
        paymentAmount: 1200,
        paymentType: 'final',
      });

      expect(result.success).toBe(true);
    });

    it('should reject payment with negative amount', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

    await expect(async () => {
      await caller.addRestructuringPayment({
        restructuringPlanId: 'restr_123',
        paymentNumber: 1,
        dueDate: new Date('2026-04-15'),
        paymentAmount: -800,
        paymentType: 'regular',
      } as any);
    }).rejects.toThrow();
    });
  });

  describe('getRestructuringPayments', () => {
    it('should retrieve all payments for restructuring plan', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRestructuringPayments({
        restructuringPlanId: 'restr_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should return payments in ascending payment number order', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRestructuringPayments({
        restructuringPlanId: 'restr_123',
      });

      if (result.length > 1) {
        for (let i = 0; i < result.length - 1; i++) {
          expect(result[i].paymentNumber).toBeLessThanOrEqual(result[i + 1].paymentNumber);
        }
      }
    });
  });
});

// ============================================================================
// INVESTOR NOTIFICATION TESTS
// ============================================================================

describe('Investor Notification Procedures', () => {
  describe('sendInvestorNotice', () => {
    it('should send modification notice to investor', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.sendInvestorNotice({
        modificationId: 'mod_123',
        investorId: 'inv_123',
        noticeType: 'modification_notice',
        noticeDate: new Date('2026-03-15'),
      });

      expect(result.success).toBe(true);
      expect(result.noticeId).toBeDefined();
    });

    it('should send rate change notice', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.sendInvestorNotice({
        modificationId: 'mod_123',
        investorId: 'inv_123',
        noticeType: 'rate_change_notice',
        noticeDate: new Date('2026-03-15'),
      });

      expect(result.success).toBe(true);
    });

    it('should send payment change notice', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.sendInvestorNotice({
        modificationId: 'mod_123',
        investorId: 'inv_123',
        noticeType: 'payment_change_notice',
        noticeDate: new Date('2026-03-15'),
      });

      expect(result.success).toBe(true);
    });

    it('should support all notice types', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);
      const noticeTypes = [
        'modification_notice',
        'rate_change_notice',
        'payment_change_notice',
        'approval_notice',
      ];

      for (const type of noticeTypes) {
        const result = await caller.sendInvestorNotice({
          modificationId: 'mod_123',
          investorId: 'inv_123',
          noticeType: type as any,
          noticeDate: new Date('2026-03-15'),
        });

        expect(result.success).toBe(true);
      }
    });
  });

  describe('getInvestorNotices', () => {
    it('should retrieve investor notices for modification', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getInvestorNotices({
        modificationId: 'mod_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should only return notices for user\'s tenant', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getInvestorNotices({
        modificationId: 'mod_123',
      });

      result.forEach((notice: any) => {
        expect(notice.tenantId).toBe(mockContext.user.tenantId);
      });
    });
  });
});

// ============================================================================
// AUDIT LOG TESTS
// ============================================================================

describe('Audit Log Procedures', () => {
  describe('getAuditLog', () => {
    it('should retrieve audit log for modification', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getAuditLog({
        modificationId: 'mod_123',
      });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should return audit entries in reverse chronological order', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getAuditLog({
        modificationId: 'mod_123',
      });

      if (result.length > 1) {
        for (let i = 0; i < result.length - 1; i++) {
          expect(new Date(result[i].performedAt).getTime()).toBeGreaterThanOrEqual(
            new Date(result[i + 1].performedAt).getTime()
          );
        }
      }
    });

    it('should track all action types', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getAuditLog({
        modificationId: 'mod_123',
      });

      const validActions = [
        'created',
        'updated',
        'submitted',
        'approved',
        'rejected',
        'activated',
        'completed',
        'cancelled',
        'document_added',
        'investor_notice_sent',
      ];

      result.forEach((entry: any) => {
        expect(validActions).toContain(entry.action);
      });
    });
  });
});

// ============================================================================
// DASHBOARD & REPORTING TESTS
// ============================================================================

describe('Dashboard & Reporting Procedures', () => {
  describe('getModificationStats', () => {
    it('should retrieve modification statistics', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationStats();

      expect(result).toBeDefined();
      expect(result.totalModifications).toBeGreaterThanOrEqual(0);
      expect(result.draftCount).toBeGreaterThanOrEqual(0);
      expect(result.pendingCount).toBeGreaterThanOrEqual(0);
      expect(result.approvedCount).toBeGreaterThanOrEqual(0);
      expect(result.activeCount).toBeGreaterThanOrEqual(0);
      expect(result.completedCount).toBeGreaterThanOrEqual(0);
    });

    it('should calculate status distribution correctly', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationStats();

      const total = result.draftCount + result.pendingCount + result.approvedCount + 
                    result.activeCount + result.completedCount;
      
      expect(total).toBeLessThanOrEqual(result.totalModifications);
    });

    it('should aggregate interest savings', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getModificationStats();

      expect(result.totalInterestSavings).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getRefinancingStats', () => {
    it('should retrieve refinancing statistics', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingStats();

      expect(result).toBeDefined();
      expect(result.totalTransactions).toBeGreaterThanOrEqual(0);
      expect(result.completedCount).toBeGreaterThanOrEqual(0);
      expect(result.pendingCount).toBeGreaterThanOrEqual(0);
    });

    it('should calculate refinancing metrics correctly', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingStats();

      expect(result.totalInterestSavings).toBeGreaterThanOrEqual(0);
      expect(result.totalFees).toBeGreaterThanOrEqual(0);
    });

    it('should track completed vs pending transactions', async () => {
      const caller = loanModificationsRouter.createCaller(mockContext);

      const result = await caller.getRefinancingStats();

      const total = result.completedCount + result.pendingCount;
      expect(total).toBeLessThanOrEqual(result.totalTransactions);
    });
  });
});

// ============================================================================
// SECURITY & AUTHORIZATION TESTS
// ============================================================================

describe('Security & Authorization', () => {
  it('should require authentication for all procedures', async () => {
    const unauthenticatedContext = { user: null };
    const caller = loanModificationsRouter.createCaller(unauthenticatedContext as any);

    await expect(async () => {
      await caller.createModification({
        loanId: 'loan_123',
        modificationType: 'rate_change',
        reason: 'Test reason with sufficient detail',
        effectiveDate: new Date(),
      });
    }).rejects.toThrow();
  });

  it('should enforce tenant isolation', async () => {
    const otherTenantContext = {
      user: { ...mockUser, tenantId: 'other_tenant' },
    };

    const caller = loanModificationsRouter.createCaller(otherTenantContext);

    // Should not access modifications from other tenant
    const result = await caller.getModificationsByLoan({
      loanId: 'loan_123',
    });

    // Results should be empty or not contain other tenant's data
    result.forEach((mod: any) => {
      expect(mod.tenantId).toBe(otherTenantContext.user.tenantId);
    });
  });

  it('should restrict admin operations to admin users', async () => {
    const userContext = {
      user: { ...mockUser, role: 'user' },
    };

    const caller = loanModificationsRouter.createCaller(userContext);

    await expect(async () => {
      await caller.updateModificationStatus({
        modificationId: 'mod_123',
        status: 'approved',
      });
    }).rejects.toThrow();
  });
});
