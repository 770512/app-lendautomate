# Phase 1 Development Guide: Investor Reporting Feature

**Project:** Investor Reporting & Statement Generation  
**Phase:** 1 - Planning & Design  
**Duration:** Days 1-2 (March 18-19, 2026)  
**Status:** Ready for Implementation  
**Owner:** Backend Lead & Frontend Lead

---

## Executive Summary

Phase 1 establishes the technical foundation for the Investor Reporting feature through comprehensive database design, API specification, UI/UX design, and PDF template design. This phase ensures all stakeholders have a clear understanding of the technical approach before development begins.

**Phase 1 Deliverables:**
1. ✅ Database schema with complete SQL scripts
2. ✅ API specification with tRPC procedures
3. ✅ UI/UX mockups and design specifications
4. ✅ PDF template design and samples
5. ✅ Test plan and test case matrix
6. ✅ Implementation roadmap

---

## Part 1: Database Schema Design

### Overview

The database schema supports investor statement generation with performance metrics calculation, distribution tracking, and capital call management.

### Database Tables

#### 1. investor_statements

**Purpose:** Store generated investor statements with performance metrics and distribution data.

```sql
CREATE TABLE investor_statements (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  -- Statement period
  statementDate DATE NOT NULL,
  statementPeriodStart DATE NOT NULL,
  statementPeriodEnd DATE NOT NULL,
  
  -- Capital tracking
  capitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  -- Performance metrics
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0,
  irr DECIMAL(10,4) NOT NULL DEFAULT 0,
  
  -- Distribution details
  distributionAmount DECIMAL(15,2) NOT NULL DEFAULT 0,
  distributionDate DATE,
  distributionType VARCHAR(50), -- 'income', 'return_of_capital', 'special'
  
  -- Capital calls
  capitalCallAmount DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalCallDueDate DATE,
  capitalCallStatus VARCHAR(50) DEFAULT 'pending', -- 'pending', 'paid', 'overdue'
  
  -- Tax information
  taxableIncome DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalGains DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalLosses DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  -- Document tracking
  statementUrl TEXT,
  documentKey VARCHAR(255),
  generatedAt TIMESTAMP,
  sentAt TIMESTAMP,
  viewedAt TIMESTAMP,
  
  -- Metadata
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Constraints
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  -- Indexes for performance
  INDEX idx_tenant_fund_investor (tenantId, fundId, investorId),
  INDEX idx_statement_date (statementDate),
  INDEX idx_fund_investor_date (fundId, investorId, statementDate),
  UNIQUE KEY unique_statement (fundId, investorId, statementDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

**Key Fields:**
- **statementDate:** The date the statement was generated (typically month-end or quarter-end)
- **statementPeriodStart/End:** The period covered by the statement
- **currentNAV:** Current Net Asset Value for the investor's position
- **totalReturn:** Total return percentage (current NAV + distributions - contributions) / contributions
- **irr:** Internal Rate of Return calculated from cash flows

---

#### 2. fund_performance_metrics

**Purpose:** Cache fund-level performance metrics for efficient querying and reporting.

```sql
CREATE TABLE fund_performance_metrics (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  asOfDate DATE NOT NULL,
  
  -- Capital metrics
  totalCapitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalCapitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  -- Performance metrics
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0,
  irr DECIMAL(10,4) NOT NULL DEFAULT 0,
  
  -- Loan portfolio metrics
  loansOriginated INT NOT NULL DEFAULT 0,
  loansActive INT NOT NULL DEFAULT 0,
  loansMatured INT NOT NULL DEFAULT 0,
  loansDefaulted INT NOT NULL DEFAULT 0,
  
  -- Income metrics
  totalLoansOutstanding DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalInterestEarned DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalFeesEarned DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  -- Metadata
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Constraints
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  
  -- Indexes
  INDEX idx_fund_date (fundId, asOfDate),
  UNIQUE KEY unique_fund_date (fundId, asOfDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

**Key Fields:**
- **asOfDate:** The date metrics are calculated as of (typically statement date)
- **currentNAV:** Total fund NAV across all investors
- **loansActive:** Count of active loans in the fund
- **totalInterestEarned:** Total interest income earned by the fund

---

#### 3. statement_schedules

**Purpose:** Track recurring statement generation schedules for funds.

```sql
CREATE TABLE statement_schedules (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  
  -- Schedule configuration
  frequency VARCHAR(50) NOT NULL, -- 'monthly', 'quarterly', 'annual'
  dayOfMonth INT,
  dayOfWeek INT,
  
  -- Status
  isActive BOOLEAN DEFAULT TRUE,
  lastGeneratedAt TIMESTAMP,
  nextScheduledAt TIMESTAMP,
  
  -- Metadata
  createdBy VARCHAR(36) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Constraints
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  
  -- Indexes
  INDEX idx_fund_active (fundId, isActive),
  INDEX idx_next_scheduled (nextScheduledAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

**Key Fields:**
- **frequency:** How often statements are generated (monthly, quarterly, annual)
- **dayOfMonth:** For monthly schedules, which day of month (1-31)
- **nextScheduledAt:** When the next statement should be generated (used by cron job)

---

#### 4. statement_distributions

**Purpose:** Track distributions included in statements for detailed reporting.

```sql
CREATE TABLE statement_distributions (
  id VARCHAR(36) PRIMARY KEY,
  statementId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  -- Distribution details
  distributionDate DATE NOT NULL,
  distributionType VARCHAR(50) NOT NULL, -- 'income', 'return_of_capital', 'special'
  distributionAmount DECIMAL(15,2) NOT NULL,
  
  -- Payment details
  paymentMethod VARCHAR(50), -- 'ach', 'wire', 'check'
  paymentStatus VARCHAR(50) DEFAULT 'pending', -- 'pending', 'sent', 'received'
  paymentDate DATE,
  
  -- Metadata
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Constraints
  FOREIGN KEY (statementId) REFERENCES investor_statements(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  -- Indexes
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, distributionDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

#### 5. statement_capital_calls

**Purpose:** Track capital calls included in statements.

```sql
CREATE TABLE statement_capital_calls (
  id VARCHAR(36) PRIMARY KEY,
  statementId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  -- Capital call details
  capitalCallDate DATE NOT NULL,
  capitalCallAmount DECIMAL(15,2) NOT NULL,
  dueDate DATE NOT NULL,
  
  -- Payment tracking
  paymentStatus VARCHAR(50) DEFAULT 'pending', -- 'pending', 'paid', 'overdue'
  amountPaid DECIMAL(15,2) NOT NULL DEFAULT 0,
  paymentDate DATE,
  
  -- Metadata
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Constraints
  FOREIGN KEY (statementId) REFERENCES investor_statements(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  -- Indexes
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, capitalCallDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

### Database Schema Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    investor_statements                       │
├─────────────────────────────────────────────────────────────┤
│ id (PK)                                                      │
│ tenantId (FK) → tenants                                     │
│ fundId (FK) → funds                                         │
│ investorId (FK) → investors                                 │
│                                                              │
│ Statement Period:                                            │
│ - statementDate                                              │
│ - statementPeriodStart / statementPeriodEnd                 │
│                                                              │
│ Performance Metrics:                                         │
│ - capitalContributed                                         │
│ - capitalDistributed                                         │
│ - currentNAV                                                 │
│ - totalReturn                                                │
│ - irr                                                        │
│                                                              │
│ Distribution & Capital Call Data:                            │
│ - distributionAmount, distributionDate, distributionType    │
│ - capitalCallAmount, capitalCallDueDate, capitalCallStatus  │
│                                                              │
│ Tax Information:                                             │
│ - taxableIncome, capitalGains, capitalLosses                │
│                                                              │
│ Document Tracking:                                           │
│ - statementUrl, documentKey                                  │
│ - generatedAt, sentAt, viewedAt                             │
└─────────────────────────────────────────────────────────────┘
         │                                    │
         ├────────────────────────────────────┤
         │                                    │
         ▼                                    ▼
┌──────────────────────────────┐  ┌──────────────────────────────┐
│ statement_distributions      │  │ statement_capital_calls      │
├──────────────────────────────┤  ├──────────────────────────────┤
│ id (PK)                      │  │ id (PK)                      │
│ statementId (FK)             │  │ statementId (FK)             │
│ distributionDate             │  │ capitalCallDate              │
│ distributionType             │  │ capitalCallAmount            │
│ distributionAmount           │  │ dueDate                      │
│ paymentMethod                │  │ paymentStatus                │
│ paymentStatus                │  │ amountPaid                   │
└──────────────────────────────┘  └──────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│          fund_performance_metrics (Cache Table)              │
├──────────────────────────────────────────────────────────────┤
│ id (PK)                                                      │
│ fundId (FK) → funds                                         │
│ asOfDate                                                     │
│                                                              │
│ Fund-Level Metrics:                                          │
│ - totalCapitalContributed                                    │
│ - totalCapitalDistributed                                    │
│ - currentNAV                                                 │
│ - totalReturn, irr                                           │
│ - loansOriginated, loansActive, loansMatured, loansDefaulted│
│ - totalInterestEarned, totalFeesEarned                       │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│              statement_schedules (Recurring)                 │
├──────────────────────────────────────────────────────────────┤
│ id (PK)                                                      │
│ fundId (FK) → funds                                         │
│ frequency ('monthly', 'quarterly', 'annual')                │
│ dayOfMonth / dayOfWeek                                       │
│ isActive                                                     │
│ lastGeneratedAt                                              │
│ nextScheduledAt (used by cron job)                           │
└──────────────────────────────────────────────────────────────┘
```

---

### SQL Migration Scripts

**File: `drizzle/migrations/001_create_investor_statements.sql`**

```sql
-- Create investor_statements table
CREATE TABLE IF NOT EXISTS investor_statements (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  statementDate DATE NOT NULL,
  statementPeriodStart DATE NOT NULL,
  statementPeriodEnd DATE NOT NULL,
  
  capitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0,
  irr DECIMAL(10,4) NOT NULL DEFAULT 0,
  
  distributionAmount DECIMAL(15,2) NOT NULL DEFAULT 0,
  distributionDate DATE,
  distributionType VARCHAR(50),
  
  capitalCallAmount DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalCallDueDate DATE,
  capitalCallStatus VARCHAR(50) DEFAULT 'pending',
  
  taxableIncome DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalGains DECIMAL(15,2) NOT NULL DEFAULT 0,
  capitalLosses DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  statementUrl TEXT,
  documentKey VARCHAR(255),
  generatedAt TIMESTAMP,
  sentAt TIMESTAMP,
  viewedAt TIMESTAMP,
  
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  INDEX idx_tenant_fund_investor (tenantId, fundId, investorId),
  INDEX idx_statement_date (statementDate),
  INDEX idx_fund_investor_date (fundId, investorId, statementDate),
  UNIQUE KEY unique_statement (fundId, investorId, statementDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Create fund_performance_metrics table
CREATE TABLE IF NOT EXISTS fund_performance_metrics (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  asOfDate DATE NOT NULL,
  
  totalCapitalContributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalCapitalDistributed DECIMAL(15,2) NOT NULL DEFAULT 0,
  currentNAV DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  totalReturn DECIMAL(10,4) NOT NULL DEFAULT 0,
  irr DECIMAL(10,4) NOT NULL DEFAULT 0,
  
  loansOriginated INT NOT NULL DEFAULT 0,
  loansActive INT NOT NULL DEFAULT 0,
  loansMatured INT NOT NULL DEFAULT 0,
  loansDefaulted INT NOT NULL DEFAULT 0,
  
  totalLoansOutstanding DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalInterestEarned DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalFeesEarned DECIMAL(15,2) NOT NULL DEFAULT 0,
  
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  
  INDEX idx_fund_date (fundId, asOfDate),
  UNIQUE KEY unique_fund_date (fundId, asOfDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Create statement_schedules table
CREATE TABLE IF NOT EXISTS statement_schedules (
  id VARCHAR(36) PRIMARY KEY,
  tenantId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  
  frequency VARCHAR(50) NOT NULL,
  dayOfMonth INT,
  dayOfWeek INT,
  
  isActive BOOLEAN DEFAULT TRUE,
  lastGeneratedAt TIMESTAMP,
  nextScheduledAt TIMESTAMP,
  
  createdBy VARCHAR(36) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  
  INDEX idx_fund_active (fundId, isActive),
  INDEX idx_next_scheduled (nextScheduledAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Create statement_distributions table
CREATE TABLE IF NOT EXISTS statement_distributions (
  id VARCHAR(36) PRIMARY KEY,
  statementId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  distributionDate DATE NOT NULL,
  distributionType VARCHAR(50) NOT NULL,
  distributionAmount DECIMAL(15,2) NOT NULL,
  
  paymentMethod VARCHAR(50),
  paymentStatus VARCHAR(50) DEFAULT 'pending',
  paymentDate DATE,
  
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (statementId) REFERENCES investor_statements(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, distributionDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Create statement_capital_calls table
CREATE TABLE IF NOT EXISTS statement_capital_calls (
  id VARCHAR(36) PRIMARY KEY,
  statementId VARCHAR(36) NOT NULL,
  fundId VARCHAR(36) NOT NULL,
  investorId VARCHAR(36) NOT NULL,
  
  capitalCallDate DATE NOT NULL,
  capitalCallAmount DECIMAL(15,2) NOT NULL,
  dueDate DATE NOT NULL,
  
  paymentStatus VARCHAR(50) DEFAULT 'pending',
  amountPaid DECIMAL(15,2) NOT NULL DEFAULT 0,
  paymentDate DATE,
  
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (statementId) REFERENCES investor_statements(id),
  FOREIGN KEY (fundId) REFERENCES funds(id),
  FOREIGN KEY (investorId) REFERENCES investors(id),
  
  INDEX idx_statement_id (statementId),
  INDEX idx_investor_date (investorId, capitalCallDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## Part 2: API Specification

### Overview

The API uses tRPC for type-safe backend-frontend communication with comprehensive procedures for statement generation, retrieval, and management.

### tRPC Router Structure

**File: `server/routers/investorReporting.ts`**

```typescript
import { z } from 'zod';
import { router, protectedProcedure, adminProcedure } from './trpc';

// Input validation schemas
const generateStatementInput = z.object({
  fundId: z.string().min(1, 'Fund ID required'),
  investorId: z.string().min(1, 'Investor ID required'),
  statementDate: z.date(),
});

const generateBatchStatementsInput = z.object({
  fundId: z.string().min(1, 'Fund ID required'),
  statementDate: z.date(),
});

const scheduleRecurringStatementsInput = z.object({
  fundId: z.string().min(1, 'Fund ID required'),
  frequency: z.enum(['monthly', 'quarterly', 'annual']),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
});

const getStatementHistoryInput = z.object({
  fundId: z.string().min(1, 'Fund ID required'),
  investorId: z.string().min(1, 'Investor ID required'),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

const getStatementInput = z.object({
  statementId: z.string().min(1, 'Statement ID required'),
});

// Output schemas
const statementOutputSchema = z.object({
  id: z.string(),
  fundId: z.string(),
  investorId: z.string(),
  statementDate: z.date(),
  statementPeriodStart: z.date(),
  statementPeriodEnd: z.date(),
  capitalContributed: z.number(),
  capitalDistributed: z.number(),
  currentNAV: z.number(),
  totalReturn: z.number(),
  irr: z.number(),
  distributionAmount: z.number(),
  capitalCallAmount: z.number(),
  taxableIncome: z.number(),
  capitalGains: z.number(),
  capitalLosses: z.number(),
  statementUrl: z.string().nullable(),
  generatedAt: z.date().nullable(),
  sentAt: z.date().nullable(),
  viewedAt: z.date().nullable(),
});

// tRPC Router
export const investorReportingRouter = router({
  // Generate single statement
  generateStatement: protectedProcedure
    .input(generateStatementInput)
    .mutation(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Generate statements for all investors in fund
  generateBatchStatements: protectedProcedure
    .input(generateBatchStatementsInput)
    .mutation(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Schedule recurring statement generation
  scheduleRecurringStatements: adminProcedure
    .input(scheduleRecurringStatementsInput)
    .mutation(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Get statement history for investor
  getStatementHistory: protectedProcedure
    .input(getStatementHistoryInput)
    .query(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Get specific statement
  getStatement: protectedProcedure
    .input(getStatementInput)
    .query(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Get fund performance metrics
  getFundMetrics: protectedProcedure
    .input(z.object({
      fundId: z.string(),
      asOfDate: z.date().optional(),
    }))
    .query(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Resend statement email
  resendStatementEmail: protectedProcedure
    .input(z.object({
      statementId: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Get scheduled statements for fund
  getScheduledStatements: protectedProcedure
    .input(z.object({
      fundId: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      // Implementation in next section
    }),

  // Update statement schedule
  updateStatementSchedule: adminProcedure
    .input(z.object({
      scheduleId: z.string(),
      frequency: z.enum(['monthly', 'quarterly', 'annual']).optional(),
      dayOfMonth: z.number().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Implementation in next section
    }),
});
```

### API Procedure Specifications

#### 1. generateStatement

**Purpose:** Generate a single investor statement for a specific fund and date.

**Input:**
```typescript
{
  fundId: string;        // Fund ID
  investorId: string;    // Investor ID
  statementDate: Date;   // Statement generation date
}
```

**Output:**
```typescript
{
  id: string;
  fundId: string;
  investorId: string;
  statementDate: Date;
  statementPeriodStart: Date;
  statementPeriodEnd: Date;
  capitalContributed: number;
  capitalDistributed: number;
  currentNAV: number;
  totalReturn: number;
  irr: number;
  distributionAmount: number;
  capitalCallAmount: number;
  taxableIncome: number;
  capitalGains: number;
  capitalLosses: number;
  statementUrl: string | null;
  generatedAt: Date | null;
  sentAt: Date | null;
  viewedAt: Date | null;
}
```

**Errors:**
- `INVALID_INPUT` - Invalid fund or investor ID
- `NOT_FOUND` - Fund or investor not found
- `FORBIDDEN` - User doesn't have access to fund
- `INTERNAL_SERVER_ERROR` - Error generating statement

**Implementation Steps:**
1. Validate fund and investor exist
2. Calculate investor metrics (capital, distributions, NAV, IRR)
3. Generate PDF statement
4. Upload PDF to S3
5. Create statement record in database
6. Send email to investor
7. Return statement record

---

#### 2. generateBatchStatements

**Purpose:** Generate statements for all investors in a fund for a specific date.

**Input:**
```typescript
{
  fundId: string;        // Fund ID
  statementDate: Date;   // Statement generation date
}
```

**Output:**
```typescript
{
  totalCount: number;
  successCount: number;
  failureCount: number;
  statements: StatementOutput[];
  errors: Array<{
    investorId: string;
    error: string;
  }>;
}
```

**Implementation Steps:**
1. Get all investors in fund
2. For each investor:
   - Generate statement (call generateStatement)
   - Track success/failure
   - Collect errors
3. Return summary with results

---

#### 3. scheduleRecurringStatements

**Purpose:** Set up recurring statement generation for a fund.

**Input:**
```typescript
{
  fundId: string;
  frequency: 'monthly' | 'quarterly' | 'annual';
  dayOfMonth?: number;  // For monthly (1-31)
  dayOfWeek?: number;   // For weekly (0-6)
}
```

**Output:**
```typescript
{
  id: string;
  fundId: string;
  frequency: string;
  dayOfMonth: number | null;
  dayOfWeek: number | null;
  isActive: boolean;
  nextScheduledAt: Date;
  createdAt: Date;
}
```

**Implementation Steps:**
1. Validate frequency and day parameters
2. Calculate next scheduled date
3. Create statement_schedules record
4. Return schedule record

---

#### 4. getStatementHistory

**Purpose:** Get statement history for an investor in a fund.

**Input:**
```typescript
{
  fundId: string;
  investorId: string;
  limit?: number;        // Default 20, max 100
  offset?: number;       // Default 0
}
```

**Output:**
```typescript
{
  total: number;
  statements: StatementOutput[];
}
```

**Implementation Steps:**
1. Query investor_statements table
2. Filter by fundId and investorId
3. Order by statementDate DESC
4. Apply pagination
5. Return results

---

### API Error Handling

All procedures follow consistent error handling:

```typescript
{
  code: 'INVALID_INPUT' | 'NOT_FOUND' | 'FORBIDDEN' | 'INTERNAL_SERVER_ERROR';
  message: string;
  details?: Record<string, any>;
}
```

---

## Part 3: Frontend API Integration

### tRPC Client Setup

**File: `client/src/lib/trpc.ts`** (already exists, add to it)

```typescript
import { investorReportingRouter } from '@/server/routers/investorReporting';

// Add to existing router
export const appRouter = router({
  // ... existing routers
  investorReporting: investorReportingRouter,
});

// Type-safe client hooks
export const trpc = createTRPCReact<typeof appRouter>();
```

### React Hooks Usage

```typescript
// In components
import { trpc } from '@/lib/trpc';

// Query statements
const { data: statements, isLoading } = trpc.investorReporting.getStatementHistory.useQuery({
  fundId: 'fund-123',
  investorId: 'investor-456',
});

// Generate statement
const generateStatement = trpc.investorReporting.generateStatement.useMutation({
  onSuccess: (data) => {
    // Handle success
  },
  onError: (error) => {
    // Handle error
  },
});

// Call mutation
generateStatement.mutate({
  fundId: 'fund-123',
  investorId: 'investor-456',
  statementDate: new Date(),
});
```

---

## Part 4: UI/UX Mockups & Design Specifications

### Screen 1: Investor Statement Portal

**Location:** Investor Portal → My Statements

**Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│ My Statements                                               │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ Fund: [Fund Name Dropdown]                                  │
│                                                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Statement Date    | Period        | NAV      | Download │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Mar 31, 2026      | Q1 2026       | $125,000 | [PDF]   │ │
│ │ Dec 31, 2025      | Q4 2025       | $120,000 | [PDF]   │ │
│ │ Sep 30, 2025      | Q3 2025       | $115,000 | [PDF]   │ │
│ │ Jun 30, 2025      | Q2 2025       | $110,000 | [PDF]   │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ Pagination: [< 1 2 3 >]                                    │
└─────────────────────────────────────────────────────────────┘
```

**Components:**
- Fund selector dropdown
- Statement history table with sorting/filtering
- Download button for each statement
- Pagination controls

**Key Features:**
- Display statement date, period, NAV
- One-click PDF download
- Email resend option
- View statement details

---

### Screen 2: Admin Statement Generation

**Location:** Admin Dashboard → Investor Relations → Generate Statements

**Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│ Generate Investor Statements                                │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ Generate Single Statement                                   │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Fund: [Fund Dropdown]                                   │ │
│ │ Investor: [Investor Dropdown]                           │ │
│ │ Statement Date: [Date Picker]                           │ │
│ │                                                          │ │
│ │ [Generate Statement] [Cancel]                           │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ ─────────────────────────────────────────────────────────── │
│                                                              │
│ Generate Batch Statements                                   │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Fund: [Fund Dropdown]                                   │ │
│ │ Statement Date: [Date Picker]                           │ │
│ │ Investors: All (50 investors)                           │ │
│ │                                                          │ │
│ │ [Generate Batch] [Cancel]                               │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ ─────────────────────────────────────────────────────────── │
│                                                              │
│ Recent Generations                                          │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Date       | Fund      | Investors | Status   | Details │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Mar 18     | Fund A    | 50        | Success  | [View] │ │
│ │ Mar 17     | Fund B    | 25        | Success  | [View] │ │
│ │ Mar 16     | Fund A    | 50        | Failed   | [View] │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Components:**
- Single statement generation form
- Batch statement generation form
- Recent generations history table
- Status indicators (success, failed, in progress)

---

### Screen 3: Statement Schedule Management

**Location:** Admin Dashboard → Investor Relations → Statement Schedules

**Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│ Statement Schedules                                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ [+ Create Schedule]                                         │
│                                                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Fund      | Frequency | Next Due   | Status  | Actions  │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Fund A    | Monthly   | Apr 1      | Active  | [Edit]  │ │
│ │ Fund B    | Quarterly | Jun 30     | Active  | [Edit]  │ │
│ │ Fund C    | Annual    | Dec 31     | Paused  | [Edit]  │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ Create Schedule Modal                                       │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Fund: [Fund Dropdown]                                   │ │
│ │ Frequency: [Monthly / Quarterly / Annual]               │ │
│ │ Day of Month: [1-31] (for monthly)                      │ │
│ │                                                          │ │
│ │ [Create] [Cancel]                                       │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Components:**
- Schedule list with fund, frequency, next due date
- Create schedule modal
- Edit schedule modal
- Enable/disable schedule toggle
- Delete schedule option

---

### Screen 4: Statement Details View

**Location:** Investor Portal → My Statements → [Statement Details]

**Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│ Statement Details - Q1 2026                                 │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ Fund: ABC Growth Fund                                       │
│ Period: January 1 - March 31, 2026                          │
│ Generated: March 31, 2026                                   │
│                                                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Performance Metrics                                      │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Capital Contributed:    $100,000                        │ │
│ │ Capital Distributed:    $25,000                         │ │
│ │ Current NAV:            $125,000                        │ │
│ │ Total Return:           25.00%                          │ │
│ │ IRR:                    18.50%                          │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Distributions                                            │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Date       | Type              | Amount    | Status     │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Mar 15     | Income            | $5,000    | Paid      │ │
│ │ Feb 15     | Income            | $5,000    | Paid      │ │
│ │ Jan 15     | Return of Capital | $15,000   | Paid      │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Tax Information                                          │ │
│ ├─────────────────────────────────────────────────────────┤ │
│ │ Taxable Income:         $15,000                         │ │
│ │ Capital Gains:          $10,000                         │ │
│ │ Capital Losses:         $0                              │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                              │
│ [Download PDF] [Email] [Print]                              │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Components:**
- Statement header with fund name and period
- Performance metrics cards
- Distributions table
- Tax information section
- Action buttons (download, email, print)

---

## Part 5: PDF Template Design

### PDF Statement Template Structure

**File: `server/templates/investorStatement.html`**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      color: #333;
      line-height: 1.6;
      background: white;
    }
    
    .page {
      width: 8.5in;
      height: 11in;
      padding: 0.5in;
      margin: 0 auto;
      background: white;
    }
    
    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #0066cc;
      padding-bottom: 0.5in;
      margin-bottom: 0.5in;
    }
    
    .logo {
      font-size: 24px;
      font-weight: bold;
      color: #0066cc;
    }
    
    .statement-title {
      text-align: center;
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 0.3in;
    }
    
    .statement-date {
      text-align: right;
      font-size: 12px;
      color: #666;
    }
    
    /* Fund & Investor Info */
    .info-section {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.3in;
      margin-bottom: 0.5in;
      font-size: 11px;
    }
    
    .info-block {
      background: #f5f5f5;
      padding: 0.2in;
      border-radius: 4px;
    }
    
    .info-label {
      font-weight: bold;
      color: #0066cc;
    }
    
    /* Metrics Section */
    .metrics-section {
      margin-bottom: 0.5in;
    }
    
    .metrics-title {
      font-size: 14px;
      font-weight: bold;
      color: #0066cc;
      border-bottom: 1px solid #ccc;
      padding-bottom: 0.1in;
      margin-bottom: 0.2in;
    }
    
    .metrics-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.2in;
      font-size: 11px;
    }
    
    .metric-item {
      display: flex;
      justify-content: space-between;
      padding: 0.1in 0;
      border-bottom: 1px solid #eee;
    }
    
    .metric-label {
      font-weight: 500;
    }
    
    .metric-value {
      text-align: right;
      font-weight: bold;
    }
    
    /* Table */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 0.3in;
      font-size: 10px;
    }
    
    table thead {
      background: #0066cc;
      color: white;
    }
    
    table th {
      padding: 0.1in;
      text-align: left;
      font-weight: bold;
    }
    
    table td {
      padding: 0.1in;
      border-bottom: 1px solid #eee;
    }
    
    table tbody tr:nth-child(even) {
      background: #f9f9f9;
    }
    
    /* Footer */
    .footer {
      margin-top: 0.5in;
      padding-top: 0.3in;
      border-top: 1px solid #ccc;
      font-size: 9px;
      color: #666;
      text-align: center;
    }
    
    /* Page Break */
    .page-break {
      page-break-after: always;
    }
    
    /* Utility Classes */
    .text-right {
      text-align: right;
    }
    
    .text-center {
      text-align: center;
    }
    
    .bold {
      font-weight: bold;
    }
    
    .highlight {
      background: #fff3cd;
      padding: 0.1in;
      border-radius: 2px;
    }
  </style>
</head>
<body>
  <div class="page">
    <!-- Header -->
    <div class="header">
      <div class="logo">LendAutomate</div>
      <div>
        <div class="statement-title">INVESTOR STATEMENT</div>
        <div class="statement-date">{{ generatedDate }}</div>
      </div>
    </div>
    
    <!-- Fund & Investor Information -->
    <div class="info-section">
      <div class="info-block">
        <div class="info-label">Fund Name</div>
        <div>{{ fundName }}</div>
        
        <div class="info-label" style="margin-top: 0.1in;">Fund Manager</div>
        <div>{{ fundManager }}</div>
      </div>
      
      <div class="info-block">
        <div class="info-label">Investor Name</div>
        <div>{{ investorName }}</div>
        
        <div class="info-label" style="margin-top: 0.1in;">Statement Period</div>
        <div>{{ statementPeriodStart }} to {{ statementPeriodEnd }}</div>
      </div>
    </div>
    
    <!-- Performance Metrics -->
    <div class="metrics-section">
      <div class="metrics-title">Performance Summary</div>
      <div class="metrics-grid">
        <div class="metric-item">
          <span class="metric-label">Capital Contributed</span>
          <span class="metric-value">${{ capitalContributed }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Capital Distributed</span>
          <span class="metric-value">${{ capitalDistributed }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Current NAV</span>
          <span class="metric-value">${{ currentNAV }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Total Return</span>
          <span class="metric-value">{{ totalReturn }}%</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">IRR</span>
          <span class="metric-value">{{ irr }}%</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Unrealized Gain/Loss</span>
          <span class="metric-value">${{ unrealizedGainLoss }}</span>
        </div>
      </div>
    </div>
    
    <!-- Distributions -->
    <div class="metrics-section">
      <div class="metrics-title">Distributions</div>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {{#each distributions}}
          <tr>
            <td>{{ this.date }}</td>
            <td>{{ this.type }}</td>
            <td class="text-right">${{ this.amount }}</td>
            <td>{{ this.status }}</td>
          </tr>
          {{/each}}
        </tbody>
      </table>
    </div>
    
    <!-- Capital Calls -->
    {{#if capitalCalls}}
    <div class="metrics-section">
      <div class="metrics-title">Capital Calls</div>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Amount</th>
            <th>Due Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {{#each capitalCalls}}
          <tr>
            <td>{{ this.date }}</td>
            <td class="text-right">${{ this.amount }}</td>
            <td>{{ this.dueDate }}</td>
            <td>{{ this.status }}</td>
          </tr>
          {{/each}}
        </tbody>
      </table>
    </div>
    {{/if}}
    
    <!-- Tax Information -->
    <div class="metrics-section">
      <div class="metrics-title">Tax Information</div>
      <div class="metrics-grid">
        <div class="metric-item">
          <span class="metric-label">Taxable Income</span>
          <span class="metric-value">${{ taxableIncome }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Capital Gains</span>
          <span class="metric-value">${{ capitalGains }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Capital Losses</span>
          <span class="metric-value">${{ capitalLosses }}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">Net Income</span>
          <span class="metric-value">${{ netIncome }}</span>
        </div>
      </div>
    </div>
    
    <!-- Footer -->
    <div class="footer">
      <p>This statement is confidential and intended only for the named recipient.</p>
      <p>For questions, please contact {{ contactEmail }}</p>
      <p>Generated on {{ generatedDate }} | Statement ID: {{ statementId }}</p>
    </div>
  </div>
</body>
</html>
```

### PDF Generation Service

**File: `server/services/pdfGenerator.ts`**

```typescript
import { renderTemplate } from './templateEngine';
import { generatePDF } from './pdfLibrary';

export interface StatementPDFData {
  fundName: string;
  fundManager: string;
  investorName: string;
  statementPeriodStart: Date;
  statementPeriodEnd: Date;
  generatedDate: Date;
  
  capitalContributed: number;
  capitalDistributed: number;
  currentNAV: number;
  totalReturn: number;
  irr: number;
  unrealizedGainLoss: number;
  
  distributions: Array<{
    date: Date;
    type: string;
    amount: number;
    status: string;
  }>;
  
  capitalCalls?: Array<{
    date: Date;
    amount: number;
    dueDate: Date;
    status: string;
  }>;
  
  taxableIncome: number;
  capitalGains: number;
  capitalLosses: number;
  netIncome: number;
  
  contactEmail: string;
  statementId: string;
}

export async function generateStatementPDF(data: StatementPDFData): Promise<Buffer> {
  // 1. Render HTML template with data
  const html = renderTemplate('investorStatement.html', data);
  
  // 2. Generate PDF from HTML
  const pdfBuffer = await generatePDF(html, {
    format: 'letter',
    margin: {
      top: '0.5in',
      right: '0.5in',
      bottom: '0.5in',
      left: '0.5in',
    },
  });
  
  return pdfBuffer;
}
```

---

## Summary

This Phase 1 Development Guide provides:

1. **Database Schema** - 5 tables with proper relationships and indexes
2. **API Specification** - 8 tRPC procedures with input/output schemas
3. **UI/UX Mockups** - 4 screens with detailed layouts
4. **PDF Template** - Professional HTML/CSS template with sample data
5. **Implementation Roadmap** - Clear steps for each component

**Next Steps:**
1. Review and approve database schema
2. Create migration scripts
3. Begin backend implementation (Day 3)
4. Create UI components (Day 8)

---

**Document Version:** 1.0  
**Created:** March 3, 2026  
**Phase 1 Start:** March 18, 2026  
**Phase 1 End:** March 19, 2026
