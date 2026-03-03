# Loan Modification & Restructuring Database Schema Design

## Overview

This document defines the complete database schema for the Loan Modification & Restructuring feature, enabling lenders to manage loan modifications, refinancing, restructuring, and maintain comprehensive audit trails for compliance.

## Core Tables

### 1. loan_modifications
Primary table tracking all modifications made to loans.

```
loan_modifications {
  id: VARCHAR(36) PRIMARY KEY              -- UUID
  tenantId: VARCHAR(36) NOT NULL           -- Foreign key to tenants
  loanId: VARCHAR(36) NOT NULL             -- Foreign key to loans
  modificationType: ENUM                   -- 'rate_change', 'term_extension', 'payment_modification', 'forbearance', 'deferment', 'refinance', 'restructure'
  status: ENUM                             -- 'draft', 'pending_approval', 'approved', 'rejected', 'active', 'completed', 'cancelled'
  
  -- Original Terms
  originalInterestRate: DECIMAL(8,4)       -- Original interest rate %
  originalMonthlyPayment: DECIMAL(14,2)    -- Original monthly payment amount
  originalMaturityDate: DATE               -- Original loan maturity date
  originalRemainingBalance: DECIMAL(14,2)  -- Original remaining balance at modification
  originalRemainingTerm: INT               -- Original remaining term in months
  
  -- New Terms
  newInterestRate: DECIMAL(8,4)            -- New interest rate % (if rate change)
  newMonthlyPayment: DECIMAL(14,2)         -- New monthly payment amount
  newMaturityDate: DATE                    -- New loan maturity date (if term change)
  newRemainingTerm: INT                    -- New remaining term in months
  
  -- Modification Details
  reason: TEXT                             -- Reason for modification (borrower hardship, rate optimization, etc.)
  effectiveDate: DATE NOT NULL             -- When modification becomes effective
  approvedDate: DATETIME                   -- When modification was approved
  rejectionReason: TEXT                    -- Reason for rejection if status = 'rejected'
  
  -- Financial Impact
  totalInterestSavings: DECIMAL(14,2)      -- Estimated total interest savings
  monthlyPaymentChange: DECIMAL(14,2)      -- Change in monthly payment (positive = increase)
  loanTermChange: INT                      -- Change in loan term in months
  
  -- Approval Workflow
  requestedBy: VARCHAR(36)                 -- User ID who requested modification
  approvedBy: VARCHAR(36)                  -- User ID who approved modification
  
  -- Audit & Tracking
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  createdBy: VARCHAR(36)                   -- User who created the record
  
  INDEXES:
    - (tenantId, loanId)
    - (tenantId, status)
    - (tenantId, modificationType)
    - (effectiveDate)
    - (createdAt)
}
```

### 2. loan_modification_documents
Stores documents related to loan modifications (agreements, approval letters, etc.).

```
loan_modification_documents {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  loanModificationId: VARCHAR(36) NOT NULL -- FK to loan_modifications
  
  documentType: ENUM                       -- 'modification_agreement', 'approval_letter', 'borrower_consent', 'investor_notice', 'legal_document', 'other'
  documentName: VARCHAR(255) NOT NULL
  documentUrl: TEXT NOT NULL               -- S3 URL to document
  fileKey: VARCHAR(500)                    -- S3 file key for retrieval
  mimeType: VARCHAR(100)                   -- e.g., 'application/pdf'
  fileSize: BIGINT                         -- File size in bytes
  
  uploadedBy: VARCHAR(36)                  -- User who uploaded document
  uploadedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, loanModificationId)
    - (documentType)
}
```

### 3. refinancing_transactions
Tracks loan refinancing events (new loan created to pay off old loan).

```
refinancing_transactions {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  originalLoanId: VARCHAR(36) NOT NULL     -- FK to original loans
  newLoanId: VARCHAR(36)                   -- FK to new loans (created after refinance)
  
  status: ENUM                             -- 'pending', 'in_progress', 'completed', 'failed', 'cancelled'
  
  -- Original Loan Details
  originalLoanBalance: DECIMAL(14,2)       -- Balance being refinanced
  originalInterestRate: DECIMAL(8,4)
  originalMonthlyPayment: DECIMAL(14,2)
  originalMaturityDate: DATE
  
  -- New Loan Details
  newLoanAmount: DECIMAL(14,2)             -- New loan amount (may include fees/costs)
  newInterestRate: DECIMAL(8,4)
  newMonthlyPayment: DECIMAL(14,2)
  newMaturityDate: DATE
  newLoanTerm: INT                         -- Loan term in months
  
  -- Financial Details
  refinancingFees: DECIMAL(14,2)           -- Total refinancing fees (origination, appraisal, etc.)
  closingCosts: DECIMAL(14,2)              -- Total closing costs
  cashOutAmount: DECIMAL(14,2)             -- Cash out to borrower (if any)
  totalInterestSavings: DECIMAL(14,2)      -- Estimated total interest savings
  breakEvenMonths: INT                     -- Months to break even on refinancing costs
  
  -- Dates
  refinancingDate: DATE NOT NULL           -- When refinancing occurs
  payoffDate: DATE                         -- When original loan is paid off
  fundingDate: DATE                        -- When new loan is funded
  
  -- Approval & Tracking
  requestedBy: VARCHAR(36)
  approvedBy: VARCHAR(36)
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, originalLoanId)
    - (tenantId, newLoanId)
    - (status)
    - (refinancingDate)
}
```

### 4. loan_restructuring_plans
Tracks loan restructuring plans (payment plans, forbearance, deferment).

```
loan_restructuring_plans {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  loanId: VARCHAR(36) NOT NULL             -- FK to loans
  
  restructuringType: ENUM                  -- 'forbearance', 'deferment', 'payment_plan', 'loan_modification', 'short_sale', 'deed_in_lieu'
  status: ENUM                             -- 'draft', 'proposed', 'accepted', 'active', 'completed', 'failed', 'cancelled'
  
  -- Plan Details
  reason: TEXT                             -- Reason for restructuring (hardship, unemployment, etc.)
  borrowerHardshipDescription: TEXT        -- Detailed hardship description
  
  -- Forbearance Details (if applicable)
  forbearanceStartDate: DATE               -- When forbearance begins
  forbearanceEndDate: DATE                 -- When forbearance ends
  forbearanceDurationMonths: INT           -- Duration in months
  forbearancePaymentAmount: DECIMAL(14,2)  -- Reduced payment during forbearance (0 if no payment)
  
  -- Deferment Details (if applicable)
  defermentStartDate: DATE
  defermentEndDate: DATE
  defermentDurationMonths: INT
  deferredPaymentAmount: DECIMAL(14,2)    -- Total deferred amount
  
  -- Payment Plan Details (if applicable)
  paymentPlanStartDate: DATE
  paymentPlanEndDate: DATE
  paymentPlanMonthlyAmount: DECIMAL(14,2)
  paymentPlanDurationMonths: INT
  paymentPlanTotalAmount: DECIMAL(14,2)
  
  -- Catch-up Details
  catchUpStartDate: DATE                   -- When catch-up payments begin
  catchUpMonthlyAmount: DECIMAL(14,2)      -- Monthly catch-up payment
  catchUpDurationMonths: INT               -- Duration of catch-up period
  
  -- Financial Impact
  totalInterestWaived: DECIMAL(14,2)       -- Interest waived during restructuring
  totalFeesWaived: DECIMAL(14,2)           -- Fees waived
  totalDeferredAmount: DECIMAL(14,2)       -- Total amount deferred/modified
  
  -- Approval & Dates
  proposedDate: DATETIME
  acceptedDate: DATETIME
  activationDate: DATE
  completionDate: DATE
  
  requestedBy: VARCHAR(36)
  approvedBy: VARCHAR(36)
  
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, loanId)
    - (restructuringType)
    - (status)
    - (activationDate)
}
```

### 5. restructuring_payments
Tracks individual payments made under restructuring plans.

```
restructuring_payments {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  restructuringPlanId: VARCHAR(36) NOT NULL -- FK to loan_restructuring_plans
  
  paymentNumber: INT                       -- Sequential payment number (1, 2, 3...)
  dueDate: DATE NOT NULL
  paymentAmount: DECIMAL(14,2) NOT NULL
  paymentType: ENUM                        -- 'regular', 'catch_up', 'final'
  
  -- Payment Status
  status: ENUM                             -- 'scheduled', 'paid', 'partial', 'late', 'missed'
  paidDate: DATE                           -- When payment was actually made
  paidAmount: DECIMAL(14,2)                -- Amount actually paid
  
  -- Details
  notes: TEXT
  
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, restructuringPlanId)
    - (dueDate)
    - (status)
}
```

### 6. modification_investor_notices
Tracks notices sent to investors about loan modifications.

```
modification_investor_notices {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  loanModificationId: VARCHAR(36) NOT NULL -- FK to loan_modifications
  investorId: VARCHAR(36) NOT NULL         -- FK to investors
  
  noticeType: ENUM                         -- 'modification_notice', 'rate_change_notice', 'payment_change_notice', 'approval_notice'
  status: ENUM                             -- 'draft', 'sent', 'delivered', 'read', 'acknowledged'
  
  -- Notice Content
  noticeDate: DATE NOT NULL
  sentDate: DATETIME
  deliveredDate: DATETIME
  readDate: DATETIME
  acknowledgedDate: DATETIME
  
  -- Investor Response
  investorApproval: ENUM                   -- 'pending', 'approved', 'rejected', 'no_response'
  investorApprovalDate: DATETIME
  investorComments: TEXT
  
  -- Document
  noticeDocumentUrl: TEXT                  -- S3 URL to notice document
  
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, loanModificationId)
    - (tenantId, investorId)
    - (status)
    - (sentDate)
}
```

### 7. modification_audit_log
Comprehensive audit trail for all modifications.

```
modification_audit_log {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  loanModificationId: VARCHAR(36) NOT NULL -- FK to loan_modifications
  
  action: ENUM                             -- 'created', 'updated', 'submitted', 'approved', 'rejected', 'activated', 'completed', 'cancelled', 'document_added', 'investor_notice_sent'
  actionDescription: TEXT                  -- Detailed description of action
  
  -- Change Details
  changedFields: JSON                      -- JSON object of fields changed: {fieldName: {oldValue, newValue}}
  
  -- User & Timestamp
  performedBy: VARCHAR(36) NOT NULL        -- User who performed action
  performedAt: DATETIME NOT NULL DEFAULT NOW()
  
  -- IP & Device
  ipAddress: VARCHAR(45)                   -- IPv4 or IPv6
  userAgent: TEXT                          -- Browser/device info
  
  INDEXES:
    - (tenantId, loanModificationId)
    - (action)
    - (performedAt)
}
```

### 8. modification_workflows
Tracks approval workflows for modifications.

```
modification_workflows {
  id: VARCHAR(36) PRIMARY KEY
  tenantId: VARCHAR(36) NOT NULL
  loanModificationId: VARCHAR(36) NOT NULL -- FK to loan_modifications
  
  workflowType: ENUM                       -- 'internal_approval', 'investor_approval', 'borrower_consent', 'legal_review'
  status: ENUM                             -- 'pending', 'in_progress', 'approved', 'rejected', 'expired'
  
  -- Workflow Steps
  currentStep: INT                         -- Current step number
  totalSteps: INT                          -- Total steps in workflow
  
  -- Assignees
  assignedTo: VARCHAR(36)                  -- User assigned to this step
  assignedDate: DATETIME
  completedDate: DATETIME
  completedBy: VARCHAR(36)
  
  -- Approval Details
  approvalRequired: BOOLEAN
  approvalComments: TEXT
  approvalDecision: ENUM                   -- 'approved', 'rejected', 'pending'
  
  -- Dates
  dueDate: DATE
  createdAt: DATETIME NOT NULL DEFAULT NOW()
  updatedAt: DATETIME NOT NULL DEFAULT NOW()
  
  INDEXES:
    - (tenantId, loanModificationId)
    - (status)
    - (assignedTo)
    - (dueDate)
}
```

## Relationships & Foreign Keys

```
loan_modifications
  ├─ tenants (tenantId)
  ├─ loans (loanId)
  ├─ users (requestedBy, approvedBy, createdBy)
  └─ loan_modification_documents (1:N)

loan_modification_documents
  ├─ tenants (tenantId)
  └─ loan_modifications (loanModificationId)

refinancing_transactions
  ├─ tenants (tenantId)
  ├─ loans (originalLoanId, newLoanId)
  └─ users (requestedBy, approvedBy)

loan_restructuring_plans
  ├─ tenants (tenantId)
  ├─ loans (loanId)
  ├─ users (requestedBy, approvedBy)
  └─ restructuring_payments (1:N)

restructuring_payments
  ├─ tenants (tenantId)
  └─ loan_restructuring_plans (restructuringPlanId)

modification_investor_notices
  ├─ tenants (tenantId)
  ├─ loan_modifications (loanModificationId)
  └─ investors (investorId)

modification_audit_log
  ├─ tenants (tenantId)
  ├─ loan_modifications (loanModificationId)
  └─ users (performedBy)

modification_workflows
  ├─ tenants (tenantId)
  ├─ loan_modifications (loanModificationId)
  └─ users (assignedTo, completedBy)
```

## Key Features

### 1. Comprehensive Audit Trail
- Every action tracked in `modification_audit_log`
- User, timestamp, IP address, and device information
- Changed fields recorded as JSON for compliance

### 2. Multi-Step Approval Workflows
- Internal approval by loan officers
- Investor approval/notification
- Borrower consent tracking
- Legal review workflows

### 3. Flexible Restructuring Options
- Forbearance (reduced/no payments)
- Deferment (deferred payments)
- Payment plans (structured catch-up)
- Loan modifications (rate/term changes)
- Refinancing (new loan to pay off old)

### 4. Investor Communication
- Automatic notice generation
- Delivery tracking
- Investor approval workflow
- Response tracking

### 5. Financial Impact Analysis
- Interest savings calculations
- Break-even analysis for refinancing
- Payment change tracking
- Fee and cost tracking

## Indexes for Performance

All tables include strategic indexes on:
- Tenant ID (for multi-tenancy)
- Status fields (for filtering)
- Date fields (for reporting)
- Foreign keys (for joins)
- Frequently searched fields

## Compliance & Audit

- Complete audit trail with user tracking
- Document storage with versioning
- Approval workflow tracking
- Investor notification tracking
- Regulatory compliance support (TRID, RESPA, etc.)

## Next Steps

1. Create SQL migration scripts
2. Define Drizzle ORM schema
3. Implement tRPC procedures
4. Build frontend UI components
5. Add comprehensive tests
