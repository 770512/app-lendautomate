-- Loan Modification & Restructuring Tables Migration
-- Created: 2026-03-03
-- Purpose: Add comprehensive loan modification, restructuring, and refinancing capabilities

-- 1. loan_modifications table
CREATE TABLE IF NOT EXISTS loan_modifications (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  modificationType ENUM('rate_change', 'term_extension', 'payment_modification', 'forbearance', 'deferment', 'refinance', 'restructure') NOT NULL,
  status ENUM('draft', 'pending_approval', 'approved', 'rejected', 'active', 'completed', 'cancelled') NOT NULL DEFAULT 'draft',
  
  -- Original Terms
  originalInterestRate DECIMAL(8,4),
  originalMonthlyPayment DECIMAL(14,2),
  originalMaturityDate DATE,
  originalRemainingBalance DECIMAL(14,2),
  originalRemainingTerm INT,
  
  -- New Terms
  newInterestRate DECIMAL(8,4),
  newMonthlyPayment DECIMAL(14,2),
  newMaturityDate DATE,
  newRemainingTerm INT,
  
  -- Modification Details
  reason TEXT,
  effectiveDate DATE NOT NULL,
  approvedDate DATETIME,
  rejectionReason TEXT,
  
  -- Financial Impact
  totalInterestSavings DECIMAL(14,2),
  monthlyPaymentChange DECIMAL(14,2),
  loanTermChange INT,
  
  -- Approval Workflow
  requestedBy VARCHAR(36) COLLATE utf8mb4_bin,
  approvedBy VARCHAR(36) COLLATE utf8mb4_bin,
  
  -- Audit & Tracking
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  createdBy VARCHAR(36) COLLATE utf8mb4_bin,
  
  CONSTRAINT fk_loan_mod_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_loan_mod_loan FOREIGN KEY (loanId) REFERENCES loans(id),
  
  INDEX idx_tenant_loan (tenantId, loanId),
  INDEX idx_tenant_status (tenantId, status),
  INDEX idx_tenant_type (tenantId, modificationType),
  INDEX idx_effective_date (effectiveDate),
  INDEX idx_created_at (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. loan_modification_documents table
CREATE TABLE IF NOT EXISTS loan_modification_documents (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanModificationId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  documentType ENUM('modification_agreement', 'approval_letter', 'borrower_consent', 'investor_notice', 'legal_document', 'other') NOT NULL,
  documentName VARCHAR(255) NOT NULL,
  documentUrl TEXT NOT NULL,
  fileKey VARCHAR(500),
  mimeType VARCHAR(100),
  fileSize BIGINT,
  
  uploadedBy VARCHAR(36) COLLATE utf8mb4_bin,
  uploadedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_doc_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_doc_modification FOREIGN KEY (loanModificationId) REFERENCES loan_modifications(id),
  
  INDEX idx_tenant_modification (tenantId, loanModificationId),
  INDEX idx_document_type (documentType)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. refinancing_transactions table
CREATE TABLE IF NOT EXISTS refinancing_transactions (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  originalLoanId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  newLoanId VARCHAR(36) COLLATE utf8mb4_bin,
  
  status ENUM('pending', 'in_progress', 'completed', 'failed', 'cancelled') NOT NULL DEFAULT 'pending',
  
  -- Original Loan Details
  originalLoanBalance DECIMAL(14,2),
  originalInterestRate DECIMAL(8,4),
  originalMonthlyPayment DECIMAL(14,2),
  originalMaturityDate DATE,
  
  -- New Loan Details
  newLoanAmount DECIMAL(14,2),
  newInterestRate DECIMAL(8,4),
  newMonthlyPayment DECIMAL(14,2),
  newMaturityDate DATE,
  newLoanTerm INT,
  
  -- Financial Details
  refinancingFees DECIMAL(14,2),
  closingCosts DECIMAL(14,2),
  cashOutAmount DECIMAL(14,2),
  totalInterestSavings DECIMAL(14,2),
  breakEvenMonths INT,
  
  -- Dates
  refinancingDate DATE NOT NULL,
  payoffDate DATE,
  fundingDate DATE,
  
  -- Approval & Tracking
  requestedBy VARCHAR(36) COLLATE utf8mb4_bin,
  approvedBy VARCHAR(36) COLLATE utf8mb4_bin,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_refi_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_refi_original_loan FOREIGN KEY (originalLoanId) REFERENCES loans(id),
  CONSTRAINT fk_refi_new_loan FOREIGN KEY (newLoanId) REFERENCES loans(id),
  
  INDEX idx_tenant_original (tenantId, originalLoanId),
  INDEX idx_tenant_new (tenantId, newLoanId),
  INDEX idx_status (status),
  INDEX idx_refinancing_date (refinancingDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. loan_restructuring_plans table
CREATE TABLE IF NOT EXISTS loan_restructuring_plans (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  restructuringType ENUM('forbearance', 'deferment', 'payment_plan', 'loan_modification', 'short_sale', 'deed_in_lieu') NOT NULL,
  status ENUM('draft', 'proposed', 'accepted', 'active', 'completed', 'failed', 'cancelled') NOT NULL DEFAULT 'draft',
  
  -- Plan Details
  reason TEXT,
  borrowerHardshipDescription TEXT,
  
  -- Forbearance Details
  forbearanceStartDate DATE,
  forbearanceEndDate DATE,
  forbearanceDurationMonths INT,
  forbearancePaymentAmount DECIMAL(14,2),
  
  -- Deferment Details
  defermentStartDate DATE,
  defermentEndDate DATE,
  defermentDurationMonths INT,
  deferredPaymentAmount DECIMAL(14,2),
  
  -- Payment Plan Details
  paymentPlanStartDate DATE,
  paymentPlanEndDate DATE,
  paymentPlanMonthlyAmount DECIMAL(14,2),
  paymentPlanDurationMonths INT,
  paymentPlanTotalAmount DECIMAL(14,2),
  
  -- Catch-up Details
  catchUpStartDate DATE,
  catchUpMonthlyAmount DECIMAL(14,2),
  catchUpDurationMonths INT,
  
  -- Financial Impact
  totalInterestWaived DECIMAL(14,2),
  totalFeesWaived DECIMAL(14,2),
  totalDeferredAmount DECIMAL(14,2),
  
  -- Approval & Dates
  proposedDate DATETIME,
  acceptedDate DATETIME,
  activationDate DATE,
  completionDate DATE,
  
  requestedBy VARCHAR(36) COLLATE utf8mb4_bin,
  approvedBy VARCHAR(36) COLLATE utf8mb4_bin,
  
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_restr_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_restr_loan FOREIGN KEY (loanId) REFERENCES loans(id),
  
  INDEX idx_tenant_loan (tenantId, loanId),
  INDEX idx_restructuring_type (restructuringType),
  INDEX idx_status (status),
  INDEX idx_activation_date (activationDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. restructuring_payments table
CREATE TABLE IF NOT EXISTS restructuring_payments (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  restructuringPlanId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  paymentNumber INT NOT NULL,
  dueDate DATE NOT NULL,
  paymentAmount DECIMAL(14,2) NOT NULL,
  paymentType ENUM('regular', 'catch_up', 'final') NOT NULL DEFAULT 'regular',
  
  -- Payment Status
  status ENUM('scheduled', 'paid', 'partial', 'late', 'missed') NOT NULL DEFAULT 'scheduled',
  paidDate DATE,
  paidAmount DECIMAL(14,2),
  
  -- Details
  notes TEXT,
  
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_restr_pay_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_restr_pay_plan FOREIGN KEY (restructuringPlanId) REFERENCES loan_restructuring_plans(id),
  
  INDEX idx_tenant_plan (tenantId, restructuringPlanId),
  INDEX idx_due_date (dueDate),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. modification_investor_notices table
CREATE TABLE IF NOT EXISTS modification_investor_notices (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanModificationId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  investorId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  noticeType ENUM('modification_notice', 'rate_change_notice', 'payment_change_notice', 'approval_notice') NOT NULL,
  status ENUM('draft', 'sent', 'delivered', 'read', 'acknowledged') NOT NULL DEFAULT 'draft',
  
  -- Notice Content
  noticeDate DATE NOT NULL,
  sentDate DATETIME,
  deliveredDate DATETIME,
  readDate DATETIME,
  acknowledgedDate DATETIME,
  
  -- Investor Response
  investorApproval ENUM('pending', 'approved', 'rejected', 'no_response') NOT NULL DEFAULT 'pending',
  investorApprovalDate DATETIME,
  investorComments TEXT,
  
  -- Document
  noticeDocumentUrl TEXT,
  
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_notice_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_notice_modification FOREIGN KEY (loanModificationId) REFERENCES loan_modifications(id),
  CONSTRAINT fk_notice_investor FOREIGN KEY (investorId) REFERENCES investors(id),
  
  INDEX idx_tenant_modification (tenantId, loanModificationId),
  INDEX idx_tenant_investor (tenantId, investorId),
  INDEX idx_status (status),
  INDEX idx_sent_date (sentDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. modification_audit_log table
CREATE TABLE IF NOT EXISTS modification_audit_log (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanModificationId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  action ENUM('created', 'updated', 'submitted', 'approved', 'rejected', 'activated', 'completed', 'cancelled', 'document_added', 'investor_notice_sent') NOT NULL,
  actionDescription TEXT,
  
  -- Change Details
  changedFields JSON,
  
  -- User & Timestamp
  performedBy VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  performedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  -- IP & Device
  ipAddress VARCHAR(45),
  userAgent TEXT,
  
  CONSTRAINT fk_audit_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_audit_modification FOREIGN KEY (loanModificationId) REFERENCES loan_modifications(id),
  
  INDEX idx_tenant_modification (tenantId, loanModificationId),
  INDEX idx_action (action),
  INDEX idx_performed_at (performedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. modification_workflows table
CREATE TABLE IF NOT EXISTS modification_workflows (
  id VARCHAR(36) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  tenantId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  loanModificationId VARCHAR(36) COLLATE utf8mb4_bin NOT NULL,
  
  workflowType ENUM('internal_approval', 'investor_approval', 'borrower_consent', 'legal_review') NOT NULL,
  status ENUM('pending', 'in_progress', 'approved', 'rejected', 'expired') NOT NULL DEFAULT 'pending',
  
  -- Workflow Steps
  currentStep INT,
  totalSteps INT,
  
  -- Assignees
  assignedTo VARCHAR(36) COLLATE utf8mb4_bin,
  assignedDate DATETIME,
  completedDate DATETIME,
  completedBy VARCHAR(36) COLLATE utf8mb4_bin,
  
  -- Approval Details
  approvalRequired BOOLEAN DEFAULT TRUE,
  approvalComments TEXT,
  approvalDecision ENUM('approved', 'rejected', 'pending') NOT NULL DEFAULT 'pending',
  
  -- Dates
  dueDate DATE,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_workflow_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id),
  CONSTRAINT fk_workflow_modification FOREIGN KEY (loanModificationId) REFERENCES loan_modifications(id),
  
  INDEX idx_tenant_modification (tenantId, loanModificationId),
  INDEX idx_status (status),
  INDEX idx_assigned_to (assignedTo),
  INDEX idx_due_date (dueDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add indexes for better query performance
CREATE INDEX idx_loan_mod_status_effective ON loan_modifications(status, effectiveDate);
CREATE INDEX idx_refi_status_date ON refinancing_transactions(status, refinancingDate);
CREATE INDEX idx_restr_status_activation ON loan_restructuring_plans(status, activationDate);
CREATE INDEX idx_restr_pay_status_due ON restructuring_payments(status, dueDate);
CREATE INDEX idx_notice_approval_status ON modification_investor_notices(investorApproval, status);
CREATE INDEX idx_audit_action_date ON modification_audit_log(action, performedAt);
CREATE INDEX idx_workflow_step_status ON modification_workflows(currentStep, status);
