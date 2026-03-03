import { mysqlTable, varchar, text, datetime, date, int, decimal, enum as mysqlEnum, json, boolean, index, foreignKey } from 'drizzle-orm/mysql-core';
import { tenants, loans, users, investors } from './schema';

/**
 * Loan Modification & Restructuring Schema
 * 
 * Comprehensive schema for managing loan modifications, refinancing,
 * restructuring, and maintaining audit trails for compliance.
 */

// ============================================================================
// 1. LOAN MODIFICATIONS TABLE
// ============================================================================

export const loanModifications = mysqlTable(
  'loan_modifications',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanId: varchar('loanId', { length: 36 }).notNull(),
    
    modificationType: mysqlEnum('modificationType', [
      'rate_change',
      'term_extension',
      'payment_modification',
      'forbearance',
      'deferment',
      'refinance',
      'restructure',
    ]).notNull(),
    
    status: mysqlEnum('status', [
      'draft',
      'pending_approval',
      'approved',
      'rejected',
      'active',
      'completed',
      'cancelled',
    ]).notNull().default('draft'),
    
    // Original Terms
    originalInterestRate: decimal('originalInterestRate', { precision: 8, scale: 4 }),
    originalMonthlyPayment: decimal('originalMonthlyPayment', { precision: 14, scale: 2 }),
    originalMaturityDate: date('originalMaturityDate'),
    originalRemainingBalance: decimal('originalRemainingBalance', { precision: 14, scale: 2 }),
    originalRemainingTerm: int('originalRemainingTerm'),
    
    // New Terms
    newInterestRate: decimal('newInterestRate', { precision: 8, scale: 4 }),
    newMonthlyPayment: decimal('newMonthlyPayment', { precision: 14, scale: 2 }),
    newMaturityDate: date('newMaturityDate'),
    newRemainingTerm: int('newRemainingTerm'),
    
    // Modification Details
    reason: text('reason'),
    effectiveDate: date('effectiveDate').notNull(),
    approvedDate: datetime('approvedDate'),
    rejectionReason: text('rejectionReason'),
    
    // Financial Impact
    totalInterestSavings: decimal('totalInterestSavings', { precision: 14, scale: 2 }),
    monthlyPaymentChange: decimal('monthlyPaymentChange', { precision: 14, scale: 2 }),
    loanTermChange: int('loanTermChange'),
    
    // Approval Workflow
    requestedBy: varchar('requestedBy', { length: 36 }),
    approvedBy: varchar('approvedBy', { length: 36 }),
    
    // Audit & Tracking
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
    createdBy: varchar('createdBy', { length: 36 }),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkLoan: foreignKey({
      columns: [table.loanId],
      foreignColumns: [loans.id],
    }),
    idxTenantLoan: index('idx_tenant_loan').on(table.tenantId, table.loanId),
    idxTenantStatus: index('idx_tenant_status').on(table.tenantId, table.status),
    idxTenantType: index('idx_tenant_type').on(table.tenantId, table.modificationType),
    idxEffectiveDate: index('idx_effective_date').on(table.effectiveDate),
    idxCreatedAt: index('idx_created_at').on(table.createdAt),
    idxStatusEffective: index('idx_loan_mod_status_effective').on(table.status, table.effectiveDate),
  })
);

export type LoanModification = typeof loanModifications.$inferSelect;
export type NewLoanModification = typeof loanModifications.$inferInsert;

// ============================================================================
// 2. LOAN MODIFICATION DOCUMENTS TABLE
// ============================================================================

export const loanModificationDocuments = mysqlTable(
  'loan_modification_documents',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanModificationId: varchar('loanModificationId', { length: 36 }).notNull(),
    
    documentType: mysqlEnum('documentType', [
      'modification_agreement',
      'approval_letter',
      'borrower_consent',
      'investor_notice',
      'legal_document',
      'other',
    ]).notNull(),
    
    documentName: varchar('documentName', { length: 255 }).notNull(),
    documentUrl: text('documentUrl').notNull(),
    fileKey: varchar('fileKey', { length: 500 }),
    mimeType: varchar('mimeType', { length: 100 }),
    fileSize: int('fileSize'),
    
    uploadedBy: varchar('uploadedBy', { length: 36 }),
    uploadedAt: datetime('uploadedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkModification: foreignKey({
      columns: [table.loanModificationId],
      foreignColumns: [loanModifications.id],
    }),
    idxTenantModification: index('idx_tenant_modification').on(table.tenantId, table.loanModificationId),
    idxDocumentType: index('idx_document_type').on(table.documentType),
  })
);

export type LoanModificationDocument = typeof loanModificationDocuments.$inferSelect;
export type NewLoanModificationDocument = typeof loanModificationDocuments.$inferInsert;

// ============================================================================
// 3. REFINANCING TRANSACTIONS TABLE
// ============================================================================

export const refinancingTransactions = mysqlTable(
  'refinancing_transactions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    originalLoanId: varchar('originalLoanId', { length: 36 }).notNull(),
    newLoanId: varchar('newLoanId', { length: 36 }),
    
    status: mysqlEnum('status', [
      'pending',
      'in_progress',
      'completed',
      'failed',
      'cancelled',
    ]).notNull().default('pending'),
    
    // Original Loan Details
    originalLoanBalance: decimal('originalLoanBalance', { precision: 14, scale: 2 }),
    originalInterestRate: decimal('originalInterestRate', { precision: 8, scale: 4 }),
    originalMonthlyPayment: decimal('originalMonthlyPayment', { precision: 14, scale: 2 }),
    originalMaturityDate: date('originalMaturityDate'),
    
    // New Loan Details
    newLoanAmount: decimal('newLoanAmount', { precision: 14, scale: 2 }),
    newInterestRate: decimal('newInterestRate', { precision: 8, scale: 4 }),
    newMonthlyPayment: decimal('newMonthlyPayment', { precision: 14, scale: 2 }),
    newMaturityDate: date('newMaturityDate'),
    newLoanTerm: int('newLoanTerm'),
    
    // Financial Details
    refinancingFees: decimal('refinancingFees', { precision: 14, scale: 2 }),
    closingCosts: decimal('closingCosts', { precision: 14, scale: 2 }),
    cashOutAmount: decimal('cashOutAmount', { precision: 14, scale: 2 }),
    totalInterestSavings: decimal('totalInterestSavings', { precision: 14, scale: 2 }),
    breakEvenMonths: int('breakEvenMonths'),
    
    // Dates
    refinancingDate: date('refinancingDate').notNull(),
    payoffDate: date('payoffDate'),
    fundingDate: date('fundingDate'),
    
    // Approval & Tracking
    requestedBy: varchar('requestedBy', { length: 36 }),
    approvedBy: varchar('approvedBy', { length: 36 }),
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkOriginalLoan: foreignKey({
      columns: [table.originalLoanId],
      foreignColumns: [loans.id],
    }),
    fkNewLoan: foreignKey({
      columns: [table.newLoanId],
      foreignColumns: [loans.id],
    }),
    idxTenantOriginal: index('idx_tenant_original').on(table.tenantId, table.originalLoanId),
    idxTenantNew: index('idx_tenant_new').on(table.tenantId, table.newLoanId),
    idxStatus: index('idx_status').on(table.status),
    idxRefinancingDate: index('idx_refinancing_date').on(table.refinancingDate),
    idxStatusDate: index('idx_refi_status_date').on(table.status, table.refinancingDate),
  })
);

export type RefinancingTransaction = typeof refinancingTransactions.$inferSelect;
export type NewRefinancingTransaction = typeof refinancingTransactions.$inferInsert;

// ============================================================================
// 4. LOAN RESTRUCTURING PLANS TABLE
// ============================================================================

export const loanRestructuringPlans = mysqlTable(
  'loan_restructuring_plans',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanId: varchar('loanId', { length: 36 }).notNull(),
    
    restructuringType: mysqlEnum('restructuringType', [
      'forbearance',
      'deferment',
      'payment_plan',
      'loan_modification',
      'short_sale',
      'deed_in_lieu',
    ]).notNull(),
    
    status: mysqlEnum('status', [
      'draft',
      'proposed',
      'accepted',
      'active',
      'completed',
      'failed',
      'cancelled',
    ]).notNull().default('draft'),
    
    // Plan Details
    reason: text('reason'),
    borrowerHardshipDescription: text('borrowerHardshipDescription'),
    
    // Forbearance Details
    forbearanceStartDate: date('forbearanceStartDate'),
    forbearanceEndDate: date('forbearanceEndDate'),
    forbearanceDurationMonths: int('forbearanceDurationMonths'),
    forbearancePaymentAmount: decimal('forbearancePaymentAmount', { precision: 14, scale: 2 }),
    
    // Deferment Details
    defermentStartDate: date('defermentStartDate'),
    defermentEndDate: date('defermentEndDate'),
    defermentDurationMonths: int('defermentDurationMonths'),
    deferredPaymentAmount: decimal('deferredPaymentAmount', { precision: 14, scale: 2 }),
    
    // Payment Plan Details
    paymentPlanStartDate: date('paymentPlanStartDate'),
    paymentPlanEndDate: date('paymentPlanEndDate'),
    paymentPlanMonthlyAmount: decimal('paymentPlanMonthlyAmount', { precision: 14, scale: 2 }),
    paymentPlanDurationMonths: int('paymentPlanDurationMonths'),
    paymentPlanTotalAmount: decimal('paymentPlanTotalAmount', { precision: 14, scale: 2 }),
    
    // Catch-up Details
    catchUpStartDate: date('catchUpStartDate'),
    catchUpMonthlyAmount: decimal('catchUpMonthlyAmount', { precision: 14, scale: 2 }),
    catchUpDurationMonths: int('catchUpDurationMonths'),
    
    // Financial Impact
    totalInterestWaived: decimal('totalInterestWaived', { precision: 14, scale: 2 }),
    totalFeesWaived: decimal('totalFeesWaived', { precision: 14, scale: 2 }),
    totalDeferredAmount: decimal('totalDeferredAmount', { precision: 14, scale: 2 }),
    
    // Approval & Dates
    proposedDate: datetime('proposedDate'),
    acceptedDate: datetime('acceptedDate'),
    activationDate: date('activationDate'),
    completionDate: date('completionDate'),
    
    requestedBy: varchar('requestedBy', { length: 36 }),
    approvedBy: varchar('approvedBy', { length: 36 }),
    
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkLoan: foreignKey({
      columns: [table.loanId],
      foreignColumns: [loans.id],
    }),
    idxTenantLoan: index('idx_tenant_loan').on(table.tenantId, table.loanId),
    idxRestructuringType: index('idx_restructuring_type').on(table.restructuringType),
    idxStatus: index('idx_status').on(table.status),
    idxActivationDate: index('idx_activation_date').on(table.activationDate),
    idxStatusActivation: index('idx_restr_status_activation').on(table.status, table.activationDate),
  })
);

export type LoanRestructuringPlan = typeof loanRestructuringPlans.$inferSelect;
export type NewLoanRestructuringPlan = typeof loanRestructuringPlans.$inferInsert;

// ============================================================================
// 5. RESTRUCTURING PAYMENTS TABLE
// ============================================================================

export const restructuringPayments = mysqlTable(
  'restructuring_payments',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    restructuringPlanId: varchar('restructuringPlanId', { length: 36 }).notNull(),
    
    paymentNumber: int('paymentNumber').notNull(),
    dueDate: date('dueDate').notNull(),
    paymentAmount: decimal('paymentAmount', { precision: 14, scale: 2 }).notNull(),
    paymentType: mysqlEnum('paymentType', [
      'regular',
      'catch_up',
      'final',
    ]).notNull().default('regular'),
    
    // Payment Status
    status: mysqlEnum('status', [
      'scheduled',
      'paid',
      'partial',
      'late',
      'missed',
    ]).notNull().default('scheduled'),
    
    paidDate: date('paidDate'),
    paidAmount: decimal('paidAmount', { precision: 14, scale: 2 }),
    
    // Details
    notes: text('notes'),
    
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkPlan: foreignKey({
      columns: [table.restructuringPlanId],
      foreignColumns: [loanRestructuringPlans.id],
    }),
    idxTenantPlan: index('idx_tenant_plan').on(table.tenantId, table.restructuringPlanId),
    idxDueDate: index('idx_due_date').on(table.dueDate),
    idxStatus: index('idx_status').on(table.status),
    idxStatusDue: index('idx_restr_pay_status_due').on(table.status, table.dueDate),
  })
);

export type RestructuringPayment = typeof restructuringPayments.$inferSelect;
export type NewRestructuringPayment = typeof restructuringPayments.$inferInsert;

// ============================================================================
// 6. MODIFICATION INVESTOR NOTICES TABLE
// ============================================================================

export const modificationInvestorNotices = mysqlTable(
  'modification_investor_notices',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanModificationId: varchar('loanModificationId', { length: 36 }).notNull(),
    investorId: varchar('investorId', { length: 36 }).notNull(),
    
    noticeType: mysqlEnum('noticeType', [
      'modification_notice',
      'rate_change_notice',
      'payment_change_notice',
      'approval_notice',
    ]).notNull(),
    
    status: mysqlEnum('status', [
      'draft',
      'sent',
      'delivered',
      'read',
      'acknowledged',
    ]).notNull().default('draft'),
    
    // Notice Content
    noticeDate: date('noticeDate').notNull(),
    sentDate: datetime('sentDate'),
    deliveredDate: datetime('deliveredDate'),
    readDate: datetime('readDate'),
    acknowledgedDate: datetime('acknowledgedDate'),
    
    // Investor Response
    investorApproval: mysqlEnum('investorApproval', [
      'pending',
      'approved',
      'rejected',
      'no_response',
    ]).notNull().default('pending'),
    
    investorApprovalDate: datetime('investorApprovalDate'),
    investorComments: text('investorComments'),
    
    // Document
    noticeDocumentUrl: text('noticeDocumentUrl'),
    
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkModification: foreignKey({
      columns: [table.loanModificationId],
      foreignColumns: [loanModifications.id],
    }),
    fkInvestor: foreignKey({
      columns: [table.investorId],
      foreignColumns: [investors.id],
    }),
    idxTenantModification: index('idx_tenant_modification').on(table.tenantId, table.loanModificationId),
    idxTenantInvestor: index('idx_tenant_investor').on(table.tenantId, table.investorId),
    idxStatus: index('idx_status').on(table.status),
    idxSentDate: index('idx_sent_date').on(table.sentDate),
    idxApprovalStatus: index('idx_notice_approval_status').on(table.investorApproval, table.status),
  })
);

export type ModificationInvestorNotice = typeof modificationInvestorNotices.$inferSelect;
export type NewModificationInvestorNotice = typeof modificationInvestorNotices.$inferInsert;

// ============================================================================
// 7. MODIFICATION AUDIT LOG TABLE
// ============================================================================

export const modificationAuditLog = mysqlTable(
  'modification_audit_log',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanModificationId: varchar('loanModificationId', { length: 36 }).notNull(),
    
    action: mysqlEnum('action', [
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
    ]).notNull(),
    
    actionDescription: text('actionDescription'),
    
    // Change Details
    changedFields: json('changedFields'),
    
    // User & Timestamp
    performedBy: varchar('performedBy', { length: 36 }).notNull(),
    performedAt: datetime('performedAt').notNull().defaultNow(),
    
    // IP & Device
    ipAddress: varchar('ipAddress', { length: 45 }),
    userAgent: text('userAgent'),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkModification: foreignKey({
      columns: [table.loanModificationId],
      foreignColumns: [loanModifications.id],
    }),
    idxTenantModification: index('idx_tenant_modification').on(table.tenantId, table.loanModificationId),
    idxAction: index('idx_action').on(table.action),
    idxPerformedAt: index('idx_performed_at').on(table.performedAt),
    idxActionDate: index('idx_audit_action_date').on(table.action, table.performedAt),
  })
);

export type ModificationAuditLog = typeof modificationAuditLog.$inferSelect;
export type NewModificationAuditLog = typeof modificationAuditLog.$inferInsert;

// ============================================================================
// 8. MODIFICATION WORKFLOWS TABLE
// ============================================================================

export const modificationWorkflows = mysqlTable(
  'modification_workflows',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    loanModificationId: varchar('loanModificationId', { length: 36 }).notNull(),
    
    workflowType: mysqlEnum('workflowType', [
      'internal_approval',
      'investor_approval',
      'borrower_consent',
      'legal_review',
    ]).notNull(),
    
    status: mysqlEnum('status', [
      'pending',
      'in_progress',
      'approved',
      'rejected',
      'expired',
    ]).notNull().default('pending'),
    
    // Workflow Steps
    currentStep: int('currentStep'),
    totalSteps: int('totalSteps'),
    
    // Assignees
    assignedTo: varchar('assignedTo', { length: 36 }),
    assignedDate: datetime('assignedDate'),
    completedDate: datetime('completedDate'),
    completedBy: varchar('completedBy', { length: 36 }),
    
    // Approval Details
    approvalRequired: boolean('approvalRequired').default(true),
    approvalComments: text('approvalComments'),
    approvalDecision: mysqlEnum('approvalDecision', [
      'approved',
      'rejected',
      'pending',
    ]).notNull().default('pending'),
    
    // Dates
    dueDate: date('dueDate'),
    createdAt: datetime('createdAt').notNull().defaultNow(),
    updatedAt: datetime('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
    }),
    fkModification: foreignKey({
      columns: [table.loanModificationId],
      foreignColumns: [loanModifications.id],
    }),
    idxTenantModification: index('idx_tenant_modification').on(table.tenantId, table.loanModificationId),
    idxStatus: index('idx_status').on(table.status),
    idxAssignedTo: index('idx_assigned_to').on(table.assignedTo),
    idxDueDate: index('idx_due_date').on(table.dueDate),
    idxStepStatus: index('idx_workflow_step_status').on(table.currentStep, table.status),
  })
);

export type ModificationWorkflow = typeof modificationWorkflows.$inferSelect;
export type NewModificationWorkflow = typeof modificationWorkflows.$inferInsert;

// ============================================================================
// EXPORTS
// ============================================================================

export const loanModificationTables = {
  loanModifications,
  loanModificationDocuments,
  refinancingTransactions,
  loanRestructuringPlans,
  restructuringPayments,
  modificationInvestorNotices,
  modificationAuditLog,
  modificationWorkflows,
};
