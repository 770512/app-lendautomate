-- ============================================================================
-- Migration: Create Investor Reporting Tables
-- Date: 2026-03-03
-- Description: Creates 5 core tables for investor statement generation feature
-- ============================================================================

-- ============================================================================
-- TABLE 1: investor_statements
-- Purpose: Store generated investor statements with performance metrics
-- ============================================================================

CREATE TABLE IF NOT EXISTS investor_statements (
  -- Primary Key
  id VARCHAR(36) PRIMARY KEY COMMENT 'Unique statement identifier (UUID)',
  
  -- Foreign Keys
  tenantId VARCHAR(36) NOT NULL COMMENT 'Tenant identifier',
  fundId VARCHAR(36) NOT NULL COMMENT 'Fund identifier',
  investorId VARCHAR(36) NOT NULL COMMENT 'Investor identifier',
  
  -- Statement Period
  statementDate DATE NOT NULL COMMENT 'Date statement was generated (typically month-end)',
  statementPeriodStart DATE NOT NULL COMMENT 'Start date of statement period',
  statementPeriodEnd DATE NOT NULL COMMENT 'End date of statement period',
  
  -- Capital Tracking
  capitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total capital contributed by investor',
  capitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total capital distributed to investor',
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Current Net Asset Value of investor position',
  
  -- Performance Metrics
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0 COMMENT 'Total return percentage (0-100)',
  irr DECIMAL(10,4) NOT NULL DEFAULT 0 COMMENT 'Internal Rate of Return percentage',
  
  -- Distribution Details
  distributionAmount DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Distribution amount in this period',
  distributionDate DATE COMMENT 'Date of distribution',
  distributionType VARCHAR(50) COMMENT 'Type: income, return_of_capital, special',
  
  -- Capital Call Details
  capitalCallAmount DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Outstanding capital call amount',
  capitalCallDueDate DATE COMMENT 'Due date for capital call',
  capitalCallStatus VARCHAR(50) DEFAULT 'pending' COMMENT 'Status: pending, paid, overdue',
  
  -- Tax Information
  taxableIncome DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Taxable income for period',
  capitalGains DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Capital gains for period',
  capitalLosses DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Capital losses for period',
  
  -- Document Tracking
  statementUrl TEXT COMMENT 'S3 URL to PDF statement',
  documentKey VARCHAR(255) COMMENT 'S3 document key for storage',
  generatedAt TIMESTAMP NULL COMMENT 'When statement was generated',
  sentAt TIMESTAMP NULL COMMENT 'When email was sent to investor',
  viewedAt TIMESTAMP NULL COMMENT 'When investor viewed statement',
  
  -- Audit Fields
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Record creation timestamp',
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Last update timestamp',
  
  -- Constraints
  CONSTRAINT fk_investor_statements_tenant 
    FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_investor_statements_fund 
    FOREIGN KEY (fundId) REFERENCES funds(id) ON DELETE CASCADE,
  CONSTRAINT fk_investor_statements_investor 
    FOREIGN KEY (investorId) REFERENCES investors(id) ON DELETE CASCADE,
  
  -- Unique constraint to prevent duplicate statements for same investor/fund/date
  CONSTRAINT unique_statement_per_period 
    UNIQUE KEY (fundId, investorId, statementDate),
  
  -- Indexes for performance
  INDEX idx_tenant_fund_investor (tenantId, fundId, investorId),
  INDEX idx_statement_date (statementDate),
  INDEX idx_fund_investor_date (fundId, investorId, statementDate),
  INDEX idx_tenant_date (tenantId, statementDate),
  INDEX idx_sent_at (sentAt),
  INDEX idx_viewed_at (viewedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Stores generated investor statements with performance metrics and distributions';

-- ============================================================================
-- TABLE 2: fund_performance_metrics
-- Purpose: Cache fund-level performance metrics for efficient reporting
-- ============================================================================

CREATE TABLE IF NOT EXISTS fund_performance_metrics (
  -- Primary Key
  id VARCHAR(36) PRIMARY KEY COMMENT 'Unique metric record identifier (UUID)',
  
  -- Foreign Keys
  tenantId VARCHAR(36) NOT NULL COMMENT 'Tenant identifier',
  fundId VARCHAR(36) NOT NULL COMMENT 'Fund identifier',
  
  -- Metric Date
  asOfDate DATE NOT NULL COMMENT 'Date metrics are calculated as of',
  
  -- Capital Metrics
  totalCapitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total capital contributed across all investors',
  totalCapitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total capital distributed to all investors',
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total fund NAV',
  
  -- Performance Metrics
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0 COMMENT 'Fund total return percentage',
  irr DECIMAL(10,4) NOT NULL DEFAULT 0 COMMENT 'Fund IRR percentage',
  
  -- Loan Portfolio Metrics
  loansOriginated INT NOT NULL DEFAULT 0 COMMENT 'Total loans originated in fund',
  loansActive INT NOT NULL DEFAULT 0 COMMENT 'Currently active loans',
  loansMatured INT NOT NULL DEFAULT 0 COMMENT 'Loans that have matured',
  loansDefaulted INT NOT NULL DEFAULT 0 COMMENT 'Loans in default',
  
  -- Income Metrics
  totalLoansOutstanding DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total principal outstanding',
  totalInterestEarned DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total interest earned to date',
  totalFeesEarned DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Total fees earned to date',
  
  -- Audit Fields
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Record creation timestamp',
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Last update timestamp',
  
  -- Constraints
  CONSTRAINT fk_fund_metrics_tenant 
    FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_fund_metrics_fund 
    FOREIGN KEY (fundId) REFERENCES funds(id) ON DELETE CASCADE,
  
  -- Unique constraint to prevent duplicate metrics for same fund/date
  CONSTRAINT unique_fund_metrics_per_date 
    UNIQUE KEY (fundId, asOfDate),
  
  -- Indexes for performance
  INDEX idx_fund_date (fundId, asOfDate),
  INDEX idx_tenant_date (tenantId, asOfDate),
  INDEX idx_as_of_date (asOfDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Caches fund-level performance metrics for efficient reporting and analytics';

-- ============================================================================
-- TABLE 3: statement_schedules
-- Purpose: Track recurring statement generation schedules
-- ============================================================================

CREATE TABLE IF NOT EXISTS statement_schedules (
  -- Primary Key
  id VARCHAR(36) PRIMARY KEY COMMENT 'Unique schedule identifier (UUID)',
  
  -- Foreign Keys
  tenantId VARCHAR(36) NOT NULL COMMENT 'Tenant identifier',
  fundId VARCHAR(36) NOT NULL COMMENT 'Fund identifier',
  
  -- Schedule Configuration
  frequency VARCHAR(50) NOT NULL COMMENT 'Frequency: monthly, quarterly, annual',
  dayOfMonth INT COMMENT 'Day of month for monthly schedules (1-31)',
  dayOfWeek INT COMMENT 'Day of week for weekly schedules (0-6, 0=Sunday)',
  
  -- Status
  isActive BOOLEAN DEFAULT TRUE COMMENT 'Whether schedule is currently active',
  lastGeneratedAt TIMESTAMP NULL COMMENT 'When statements were last generated',
  nextScheduledAt TIMESTAMP NULL COMMENT 'When next statements should be generated (used by cron)',
  
  -- Metadata
  createdBy VARCHAR(36) NOT NULL COMMENT 'User ID who created schedule',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Record creation timestamp',
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Last update timestamp',
  
  -- Constraints
  CONSTRAINT fk_statement_schedule_tenant 
    FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_statement_schedule_fund 
    FOREIGN KEY (fundId) REFERENCES funds(id) ON DELETE CASCADE,
  
  -- Indexes for performance
  INDEX idx_fund_active (fundId, isActive),
  INDEX idx_next_scheduled (nextScheduledAt),
  INDEX idx_tenant_active (tenantId, isActive)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tracks recurring statement generation schedules for automated reporting';

-- ============================================================================
-- TABLE 4: statement_distributions
-- Purpose: Track distributions included in statements
-- ============================================================================

CREATE TABLE IF NOT EXISTS statement_distributions (
  -- Primary Key
  id VARCHAR(36) PRIMARY KEY COMMENT 'Unique distribution record identifier (UUID)',
  
  -- Foreign Keys
  statementId VARCHAR(36) NOT NULL COMMENT 'Statement identifier',
  fundId VARCHAR(36) NOT NULL COMMENT 'Fund identifier',
  investorId VARCHAR(36) NOT NULL COMMENT 'Investor identifier',
  
  -- Distribution Details
  distributionDate DATE NOT NULL COMMENT 'Date distribution was made',
  distributionType VARCHAR(50) NOT NULL COMMENT 'Type: income, return_of_capital, special',
  distributionAmount DECIMAL(15,2) NOT NULL COMMENT 'Distribution amount',
  
  -- Payment Details
  paymentMethod VARCHAR(50) COMMENT 'Payment method: ach, wire, check',
  paymentStatus VARCHAR(50) DEFAULT 'pending' COMMENT 'Status: pending, sent, received',
  paymentDate DATE COMMENT 'Date payment was made',
  
  -- Audit Fields
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Record creation timestamp',
  
  -- Constraints
  CONSTRAINT fk_distribution_statement 
    FOREIGN KEY (statementId) REFERENCES investor_statements(id) ON DELETE CASCADE,
  CONSTRAINT fk_distribution_fund 
    FOREIGN KEY (fundId) REFERENCES funds(id) ON DELETE CASCADE,
  CONSTRAINT fk_distribution_investor 
    FOREIGN KEY (investorId) REFERENCES investors(id) ON DELETE CASCADE,
  
  -- Indexes for performance
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, distributionDate),
  INDEX idx_fund_date (fundId, distributionDate),
  INDEX idx_payment_status (paymentStatus)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tracks distributions included in investor statements';

-- ============================================================================
-- TABLE 5: statement_capital_calls
-- Purpose: Track capital calls included in statements
-- ============================================================================

CREATE TABLE IF NOT EXISTS statement_capital_calls (
  -- Primary Key
  id VARCHAR(36) PRIMARY KEY COMMENT 'Unique capital call record identifier (UUID)',
  
  -- Foreign Keys
  statementId VARCHAR(36) NOT NULL COMMENT 'Statement identifier',
  fundId VARCHAR(36) NOT NULL COMMENT 'Fund identifier',
  investorId VARCHAR(36) NOT NULL COMMENT 'Investor identifier',
  
  -- Capital Call Details
  capitalCallDate DATE NOT NULL COMMENT 'Date capital call was issued',
  capitalCallAmount DECIMAL(15,2) NOT NULL COMMENT 'Capital call amount',
  dueDate DATE NOT NULL COMMENT 'Due date for capital call',
  
  -- Payment Tracking
  paymentStatus VARCHAR(50) DEFAULT 'pending' COMMENT 'Status: pending, paid, overdue',
  amountPaid DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'Amount paid so far',
  paymentDate DATE COMMENT 'Date payment was received',
  
  -- Audit Fields
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Record creation timestamp',
  
  -- Constraints
  CONSTRAINT fk_capital_call_statement 
    FOREIGN KEY (statementId) REFERENCES investor_statements(id) ON DELETE CASCADE,
  CONSTRAINT fk_capital_call_fund 
    FOREIGN KEY (fundId) REFERENCES funds(id) ON DELETE CASCADE,
  CONSTRAINT fk_capital_call_investor 
    FOREIGN KEY (investorId) REFERENCES investors(id) ON DELETE CASCADE,
  
  -- Indexes for performance
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, capitalCallDate),
  INDEX idx_fund_date (fundId, capitalCallDate),
  INDEX idx_payment_status (paymentStatus),
  INDEX idx_due_date (dueDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tracks capital calls included in investor statements';

-- ============================================================================
-- MIGRATION VERIFICATION QUERIES
-- ============================================================================

-- Verify all tables were created
SELECT TABLE_NAME, TABLE_SCHEMA, ENGINE, TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  )
ORDER BY TABLE_NAME;

-- Verify all indexes were created
SELECT TABLE_NAME, INDEX_NAME, COLUMN_NAME, SEQ_IN_INDEX
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  )
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

-- Verify all foreign keys were created
SELECT CONSTRAINT_NAME, TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  )
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
