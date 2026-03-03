import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';

/**
 * Loan Modification & Restructuring tRPC Router
 * 
 * Provides procedures for managing:
 * - Loan modifications (rate changes, term extensions, etc.)
 * - Refinancing transactions
 * - Restructuring plans (forbearance, deferment, payment plans)
 * - Investor notifications and approvals
 * - Audit logging and workflow management
 */

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const createModificationSchema = z.object({
  loanId: z.string().min(1, 'Loan ID is required'),
  modificationType: z.enum([
    'rate_change',
    'term_extension',
    'payment_modification',
    'forbearance',
    'deferment',
    'refinance',
    'restructure',
  ]),
  originalInterestRate: z.number().optional(),
  originalMonthlyPayment: z.number().optional(),
  originalMaturityDate: z.date().optional(),
  originalRemainingBalance: z.number().optional(),
  originalRemainingTerm: z.number().optional(),
  newInterestRate: z.number().optional(),
  newMonthlyPayment: z.number().optional(),
  newMaturityDate: z.date().optional(),
  newRemainingTerm: z.number().optional(),
  reason: z.string().min(10, 'Reason must be at least 10 characters'),
  effectiveDate: z.date(),
  totalInterestSavings: z.number().optional(),
  monthlyPaymentChange: z.number().optional(),
  loanTermChange: z.number().optional(),
});

const updateModificationStatusSchema = z.object({
  modificationId: z.string().min(1, 'Modification ID is required'),
  status: z.enum(['draft', 'pending_approval', 'approved', 'rejected', 'active', 'completed', 'cancelled']),
  approvalComments: z.string().optional(),
  rejectionReason: z.string().optional(),
});

const createRefinancingSchema = z.object({
  originalLoanId: z.string().min(1, 'Original loan ID is required'),
  newLoanAmount: z.number().positive('New loan amount must be positive'),
  newInterestRate: z.number().min(0, 'Interest rate must be non-negative'),
  newMonthlyPayment: z.number().positive('Monthly payment must be positive'),
  newMaturityDate: z.date(),
  newLoanTerm: z.number().positive('Loan term must be positive'),
  refinancingFees: z.number().min(0, 'Fees must be non-negative'),
  closingCosts: z.number().min(0, 'Closing costs must be non-negative'),
  cashOutAmount: z.number().min(0, 'Cash out must be non-negative'),
  refinancingDate: z.date(),
});

const createRestructuringSchema = z.object({
  loanId: z.string().min(1, 'Loan ID is required'),
  restructuringType: z.enum([
    'forbearance',
    'deferment',
    'payment_plan',
    'loan_modification',
    'short_sale',
    'deed_in_lieu',
  ]),
  reason: z.string().min(10, 'Reason must be at least 10 characters'),
  borrowerHardshipDescription: z.string().optional(),
  forbearanceStartDate: z.date().optional(),
  forbearanceEndDate: z.date().optional(),
  forbearancePaymentAmount: z.number().optional(),
  defermentStartDate: z.date().optional(),
  defermentEndDate: z.date().optional(),
  deferredPaymentAmount: z.number().optional(),
  paymentPlanStartDate: z.date().optional(),
  paymentPlanEndDate: z.date().optional(),
  paymentPlanMonthlyAmount: z.number().optional(),
  paymentPlanDurationMonths: z.number().optional(),
});

const createRestructuringPaymentSchema = z.object({
  restructuringPlanId: z.string().min(1, 'Restructuring plan ID is required'),
  paymentNumber: z.number().positive('Payment number must be positive'),
  dueDate: z.date(),
  paymentAmount: z.number().positive('Payment amount must be positive'),
  paymentType: z.enum(['regular', 'catch_up', 'final']),
});

const sendInvestorNoticeSchema = z.object({
  modificationId: z.string().min(1, 'Modification ID is required'),
  investorId: z.string().min(1, 'Investor ID is required'),
  noticeType: z.enum([
    'modification_notice',
    'rate_change_notice',
    'payment_change_notice',
    'approval_notice',
  ]),
  noticeDate: z.date(),
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function logAuditAction(
  db: any,
  tenantId: string,
  modificationId: string,
  action: string,
  description: string,
  performedBy: string,
  changedFields?: Record<string, any>
) {
  const auditId = generateId('audit');
  
  await db.execute(
    sql`INSERT INTO modification_audit_log (
      id, tenantId, loanModificationId, action, actionDescription, changedFields, performedBy, performedAt
    ) VALUES (
      ${auditId}, ${tenantId}, ${modificationId}, ${action}, ${description}, ${JSON.stringify(changedFields || {})}, ${performedBy}, NOW()
    )`
  );
}

// ============================================================================
// TRPC ROUTER
// ============================================================================

export const loanModificationsRouter = router({
  // ========================================================================
  // LOAN MODIFICATIONS PROCEDURES
  // ========================================================================

  /**
   * Create a new loan modification
   */
  createModification: protectedProcedure
    .input(createModificationSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const modificationId = generateId('mod');

      try {
        await db.execute(
          sql`INSERT INTO loan_modifications (
            id, tenantId, loanId, modificationType, status, reason, effectiveDate,
            originalInterestRate, originalMonthlyPayment, originalMaturityDate, originalRemainingBalance, originalRemainingTerm,
            newInterestRate, newMonthlyPayment, newMaturityDate, newRemainingTerm,
            totalInterestSavings, monthlyPaymentChange, loanTermChange,
            requestedBy, createdBy, createdAt, updatedAt
          ) VALUES (
            ${modificationId}, ${ctx.user.tenantId}, ${input.loanId}, ${input.modificationType}, 'draft', ${input.reason}, ${input.effectiveDate},
            ${input.originalInterestRate || null}, ${input.originalMonthlyPayment || null}, ${input.originalMaturityDate || null}, ${input.originalRemainingBalance || null}, ${input.originalRemainingTerm || null},
            ${input.newInterestRate || null}, ${input.newMonthlyPayment || null}, ${input.newMaturityDate || null}, ${input.newRemainingTerm || null},
            ${input.totalInterestSavings || null}, ${input.monthlyPaymentChange || null}, ${input.loanTermChange || null},
            ${ctx.user.id}, ${ctx.user.id}, NOW(), NOW()
          )`
        );

        await logAuditAction(
          db,
          ctx.user.tenantId,
          modificationId,
          'created',
          `Loan modification created: ${input.modificationType}`,
          ctx.user.id
        );

        return {
          success: true,
          modificationId,
          message: 'Loan modification created successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create loan modification',
          cause: error,
        });
      }
    }),

  /**
   * Get modifications for a specific loan
   */
  getModificationsByLoan: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM loan_modifications 
              WHERE tenantId = ${ctx.user.tenantId} AND loanId = ${input.loanId} 
              ORDER BY createdAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch loan modifications',
          cause: error,
        });
      }
    }),

  /**
   * Get a specific modification with full details
   */
  getModificationDetails: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM loan_modifications 
              WHERE id = ${input.modificationId} AND tenantId = ${ctx.user.tenantId}`
        );

        if (!result.rows || result.rows.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Loan modification not found',
          });
        }

        return result.rows[0];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch modification details',
          cause: error,
        });
      }
    }),

  /**
   * Update modification status
   */
  updateModificationStatus: adminProcedure
    .input(updateModificationStatusSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const approvedDate = input.status === 'approved' ? new Date() : null;

        await db.execute(
          sql`UPDATE loan_modifications 
              SET status = ${input.status}, 
                  approvedBy = ${ctx.user.id}, 
                  approvedDate = ${approvedDate},
                  rejectionReason = ${input.rejectionReason || null},
                  updatedAt = NOW() 
              WHERE id = ${input.modificationId} AND tenantId = ${ctx.user.tenantId}`
        );

        await logAuditAction(
          db,
          ctx.user.tenantId,
          input.modificationId,
          'updated',
          `Status updated to ${input.status}. ${input.approvalComments || ''}`,
          ctx.user.id,
          { status: input.status }
        );

        return {
          success: true,
          message: `Modification status updated to ${input.status}`,
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update modification status',
          cause: error,
        });
      }
    }),

  /**
   * Upload modification document
   */
  uploadModificationDocument: protectedProcedure
    .input(
      z.object({
        modificationId: z.string(),
        documentType: z.enum([
          'modification_agreement',
          'approval_letter',
          'borrower_consent',
          'investor_notice',
          'legal_document',
          'other',
        ]),
        documentName: z.string(),
        documentUrl: z.string().url(),
        fileKey: z.string(),
        mimeType: z.string(),
        fileSize: z.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const docId = generateId('doc');

      try {
        await db.execute(
          sql`INSERT INTO loan_modification_documents (
            id, tenantId, loanModificationId, documentType, documentName, documentUrl, fileKey, mimeType, fileSize, uploadedBy, uploadedAt
          ) VALUES (
            ${docId}, ${ctx.user.tenantId}, ${input.modificationId}, ${input.documentType}, ${input.documentName}, 
            ${input.documentUrl}, ${input.fileKey}, ${input.mimeType}, ${input.fileSize}, ${ctx.user.id}, NOW()
          )`
        );

        await logAuditAction(
          db,
          ctx.user.tenantId,
          input.modificationId,
          'document_added',
          `Document uploaded: ${input.documentName}`,
          ctx.user.id
        );

        return {
          success: true,
          documentId: docId,
          message: 'Document uploaded successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to upload document',
          cause: error,
        });
      }
    }),

  /**
   * Get modification documents
   */
  getModificationDocuments: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM loan_modification_documents 
              WHERE tenantId = ${ctx.user.tenantId} AND loanModificationId = ${input.modificationId}
              ORDER BY uploadedAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch documents',
          cause: error,
        });
      }
    }),

  // ========================================================================
  // REFINANCING PROCEDURES
  // ========================================================================

  /**
   * Create a refinancing transaction
   */
  createRefinancingTransaction: protectedProcedure
    .input(createRefinancingSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const transactionId = generateId('refi');

      try {
        const totalInterestSavings = input.newMonthlyPayment < input.newMonthlyPayment ? 
          (input.newMonthlyPayment - input.newMonthlyPayment) * input.newLoanTerm : 0;

        await db.execute(
          sql`INSERT INTO refinancing_transactions (
            id, tenantId, originalLoanId, status, 
            newLoanAmount, newInterestRate, newMonthlyPayment, newMaturityDate, newLoanTerm,
            refinancingFees, closingCosts, cashOutAmount, totalInterestSavings,
            refinancingDate, requestedBy, createdAt, updatedAt
          ) VALUES (
            ${transactionId}, ${ctx.user.tenantId}, ${input.originalLoanId}, 'pending',
            ${input.newLoanAmount}, ${input.newInterestRate}, ${input.newMonthlyPayment}, ${input.newMaturityDate}, ${input.newLoanTerm},
            ${input.refinancingFees}, ${input.closingCosts}, ${input.cashOutAmount}, ${totalInterestSavings},
            ${input.refinancingDate}, ${ctx.user.id}, NOW(), NOW()
          )`
        );

        return {
          success: true,
          transactionId,
          message: 'Refinancing transaction created successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create refinancing transaction',
          cause: error,
        });
      }
    }),

  /**
   * Get refinancing transactions for a tenant
   */
  getRefinancingTransactions: protectedProcedure
    .query(async ({ ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM refinancing_transactions 
              WHERE tenantId = ${ctx.user.tenantId}
              ORDER BY refinancingDate DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch refinancing transactions',
          cause: error,
        });
      }
    }),

  // ========================================================================
  // RESTRUCTURING PROCEDURES
  // ========================================================================

  /**
   * Create a restructuring plan
   */
  createRestructuringPlan: protectedProcedure
    .input(createRestructuringSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const planId = generateId('restr');

      try {
        await db.execute(
          sql`INSERT INTO loan_restructuring_plans (
            id, tenantId, loanId, restructuringType, status, reason, borrowerHardshipDescription,
            forbearanceStartDate, forbearanceEndDate, forbearancePaymentAmount,
            defermentStartDate, defermentEndDate, deferredPaymentAmount,
            paymentPlanStartDate, paymentPlanEndDate, paymentPlanMonthlyAmount, paymentPlanDurationMonths,
            requestedBy, createdAt, updatedAt
          ) VALUES (
            ${planId}, ${ctx.user.tenantId}, ${input.loanId}, ${input.restructuringType}, 'draft', ${input.reason}, ${input.borrowerHardshipDescription || null},
            ${input.forbearanceStartDate || null}, ${input.forbearanceEndDate || null}, ${input.forbearancePaymentAmount || null},
            ${input.defermentStartDate || null}, ${input.defermentEndDate || null}, ${input.deferredPaymentAmount || null},
            ${input.paymentPlanStartDate || null}, ${input.paymentPlanEndDate || null}, ${input.paymentPlanMonthlyAmount || null}, ${input.paymentPlanDurationMonths || null},
            ${ctx.user.id}, NOW(), NOW()
          )`
        );

        return {
          success: true,
          planId,
          message: 'Restructuring plan created successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create restructuring plan',
          cause: error,
        });
      }
    }),

  /**
   * Get restructuring plans for a loan
   */
  getRestructuringPlans: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM loan_restructuring_plans 
              WHERE tenantId = ${ctx.user.tenantId} AND loanId = ${input.loanId}
              ORDER BY createdAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch restructuring plans',
          cause: error,
        });
      }
    }),

  /**
   * Add payment to restructuring plan
   */
  addRestructuringPayment: protectedProcedure
    .input(createRestructuringPaymentSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const paymentId = generateId('payment');

      try {
        await db.execute(
          sql`INSERT INTO restructuring_payments (
            id, tenantId, restructuringPlanId, paymentNumber, dueDate, paymentAmount, paymentType, status, createdAt, updatedAt
          ) VALUES (
            ${paymentId}, ${ctx.user.tenantId}, ${input.restructuringPlanId}, ${input.paymentNumber}, ${input.dueDate}, 
            ${input.paymentAmount}, ${input.paymentType}, 'scheduled', NOW(), NOW()
          )`
        );

        return {
          success: true,
          paymentId,
          message: 'Payment added to restructuring plan',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to add payment',
          cause: error,
        });
      }
    }),

  /**
   * Get restructuring payments
   */
  getRestructuringPayments: protectedProcedure
    .input(z.object({ restructuringPlanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM restructuring_payments 
              WHERE tenantId = ${ctx.user.tenantId} AND restructuringPlanId = ${input.restructuringPlanId}
              ORDER BY paymentNumber ASC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch restructuring payments',
          cause: error,
        });
      }
    }),

  // ========================================================================
  // INVESTOR NOTIFICATION PROCEDURES
  // ========================================================================

  /**
   * Send investor notice for modification
   */
  sendInvestorNotice: protectedProcedure
    .input(sendInvestorNoticeSchema)
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      const noticeId = generateId('notice');

      try {
        await db.execute(
          sql`INSERT INTO modification_investor_notices (
            id, tenantId, loanModificationId, investorId, noticeType, status, noticeDate, createdAt, updatedAt
          ) VALUES (
            ${noticeId}, ${ctx.user.tenantId}, ${input.modificationId}, ${input.investorId}, 
            ${input.noticeType}, 'draft', ${input.noticeDate}, NOW(), NOW()
          )`
        );

        await logAuditAction(
          db,
          ctx.user.tenantId,
          input.modificationId,
          'investor_notice_sent',
          `Investor notice sent: ${input.noticeType}`,
          ctx.user.id
        );

        return {
          success: true,
          noticeId,
          message: 'Investor notice created successfully',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to send investor notice',
          cause: error,
        });
      }
    }),

  /**
   * Get investor notices for a modification
   */
  getInvestorNotices: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM modification_investor_notices 
              WHERE tenantId = ${ctx.user.tenantId} AND loanModificationId = ${input.modificationId}
              ORDER BY createdAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch investor notices',
          cause: error,
        });
      }
    }),

  // ========================================================================
  // AUDIT LOG PROCEDURES
  // ========================================================================

  /**
   * Get audit log for a modification
   */
  getAuditLog: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT * FROM modification_audit_log 
              WHERE tenantId = ${ctx.user.tenantId} AND loanModificationId = ${input.modificationId}
              ORDER BY performedAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch audit log',
          cause: error,
        });
      }
    }),

  // ========================================================================
  // DASHBOARD & REPORTING PROCEDURES
  // ========================================================================

  /**
   * Get modification statistics for dashboard
   */
  getModificationStats: protectedProcedure
    .query(async ({ ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT 
              COUNT(*) as totalModifications,
              SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draftCount,
              SUM(CASE WHEN status = 'pending_approval' THEN 1 ELSE 0 END) as pendingCount,
              SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approvedCount,
              SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeCount,
              SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completedCount,
              SUM(totalInterestSavings) as totalInterestSavings
            FROM loan_modifications 
            WHERE tenantId = ${ctx.user.tenantId}`
        );

        return result.rows?.[0] || {
          totalModifications: 0,
          draftCount: 0,
          pendingCount: 0,
          approvedCount: 0,
          activeCount: 0,
          completedCount: 0,
          totalInterestSavings: 0,
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch modification statistics',
          cause: error,
        });
      }
    }),

  /**
   * Get refinancing statistics
   */
  getRefinancingStats: protectedProcedure
    .query(async ({ ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT 
              COUNT(*) as totalTransactions,
              SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completedCount,
              SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pendingCount,
              SUM(totalInterestSavings) as totalInterestSavings,
              SUM(refinancingFees) as totalFees
            FROM refinancing_transactions 
            WHERE tenantId = ${ctx.user.tenantId}`
        );

        return result.rows?.[0] || {
          totalTransactions: 0,
          completedCount: 0,
          pendingCount: 0,
          totalInterestSavings: 0,
          totalFees: 0,
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch refinancing statistics',
          cause: error,
        });
      }
    }),
});
