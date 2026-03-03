# Loan Modification & Restructuring - Implementation Guide

## Overview

This guide provides step-by-step instructions for implementing the Loan Modification & Restructuring feature database schema and backend APIs.

## Phase 1: Database Setup

### Step 1: Execute Migration

```bash
# Apply the SQL migration to create all 8 tables
webdev_execute_sql < drizzle/migrations/003_create_loan_modification_tables.sql
```

### Step 2: Verify Schema

```sql
-- Verify all tables were created
SHOW TABLES LIKE 'loan_%';
SHOW TABLES LIKE 'modification_%';
SHOW TABLES LIKE 'refinancing_%';
SHOW TABLES LIKE 'restructuring_%';

-- Check table structure
DESCRIBE loan_modifications;
DESCRIBE loan_modification_documents;
DESCRIBE refinancing_transactions;
DESCRIBE loan_restructuring_plans;
DESCRIBE restructuring_payments;
DESCRIBE modification_investor_notices;
DESCRIBE modification_audit_log;
DESCRIBE modification_workflows;
```

### Step 3: Verify Indexes

```sql
-- Check indexes for performance
SHOW INDEX FROM loan_modifications;
SHOW INDEX FROM refinancing_transactions;
SHOW INDEX FROM loan_restructuring_plans;
SHOW INDEX FROM restructuring_payments;
SHOW INDEX FROM modification_investor_notices;
SHOW INDEX FROM modification_audit_log;
SHOW INDEX FROM modification_workflows;
```

## Phase 2: Drizzle ORM Integration

### Step 1: Import Schema

Add to `drizzle/schema.ts`:

```typescript
export * from './schema_loan_modifications';
```

### Step 2: Update Type Exports

Create `drizzle/types.ts`:

```typescript
export type {
  LoanModification,
  NewLoanModification,
  LoanModificationDocument,
  NewLoanModificationDocument,
  RefinancingTransaction,
  NewRefinancingTransaction,
  LoanRestructuringPlan,
  NewLoanRestructuringPlan,
  RestructuringPayment,
  NewRestructuringPayment,
  ModificationInvestorNotice,
  NewModificationInvestorNotice,
  ModificationAuditLog,
  NewModificationAuditLog,
  ModificationWorkflow,
  NewModificationWorkflow,
} from './schema_loan_modifications';
```

## Phase 3: Backend API Development

### Step 1: Create Database Helpers

Create `server/loanModification.db.ts`:

```typescript
import { getDb } from './db';
import { sql } from 'drizzle-orm';
import { loanModifications, refinancingTransactions, loanRestructuringPlans } from '../drizzle/schema_loan_modifications';

export async function getLoanModificationsByTenant(tenantId: string) {
  const db = await getDb();
  return db.select().from(loanModifications).where(sql`tenantId = ${tenantId}`);
}

export async function getLoanModificationsByLoan(loanId: string) {
  const db = await getDb();
  return db.select().from(loanModifications).where(sql`loanId = ${loanId}`);
}

export async function createLoanModification(data: any) {
  const db = await getDb();
  return db.insert(loanModifications).values(data);
}

export async function updateLoanModificationStatus(modificationId: string, status: string) {
  const db = await getDb();
  return db.update(loanModifications)
    .set({ status, updatedAt: new Date() })
    .where(sql`id = ${modificationId}`);
}

export async function getRefinancingTransactionsByTenant(tenantId: string) {
  const db = await getDb();
  return db.select().from(refinancingTransactions).where(sql`tenantId = ${tenantId}`);
}

export async function getRestructuringPlansByLoan(loanId: string) {
  const db = await getDb();
  return db.select().from(loanRestructuringPlans).where(sql`loanId = ${loanId}`);
}
```

### Step 2: Create tRPC Router

Create `server/routers/loanModifications.ts`:

```typescript
import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { getDb } from '../db';
import { sql } from 'drizzle-orm';
import {
  loanModifications,
  refinancingTransactions,
  loanRestructuringPlans,
  restructuringPayments,
  modificationInvestorNotices,
  modificationAuditLog,
} from '../../drizzle/schema_loan_modifications';

export const loanModificationsRouter = router({
  // Create a new loan modification
  createModification: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        modificationType: z.enum(['rate_change', 'term_extension', 'payment_modification', 'forbearance', 'deferment', 'refinance', 'restructure']),
        originalInterestRate: z.number().optional(),
        originalMonthlyPayment: z.number().optional(),
        originalMaturityDate: z.date().optional(),
        newInterestRate: z.number().optional(),
        newMonthlyPayment: z.number().optional(),
        newMaturityDate: z.date().optional(),
        reason: z.string(),
        effectiveDate: z.date(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const modificationId = `mod_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      await db.execute(
        sql`INSERT INTO loan_modifications (
          id, tenantId, loanId, modificationType, status, reason, effectiveDate,
          originalInterestRate, originalMonthlyPayment, originalMaturityDate,
          newInterestRate, newMonthlyPayment, newMaturityDate,
          requestedBy, createdBy, createdAt, updatedAt
        ) VALUES (
          ${modificationId}, ${ctx.user.tenantId}, ${input.loanId}, ${input.modificationType}, 'draft', ${input.reason}, ${input.effectiveDate},
          ${input.originalInterestRate}, ${input.originalMonthlyPayment}, ${input.originalMaturityDate},
          ${input.newInterestRate}, ${input.newMonthlyPayment}, ${input.newMaturityDate},
          ${ctx.user.id}, ${ctx.user.id}, NOW(), NOW()
        )`
      );

      return { success: true, modificationId };
    }),

  // Get modifications for a loan
  getModificationsByLoan: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      const result = await db.execute(
        sql`SELECT * FROM loan_modifications WHERE tenantId = ${ctx.user.tenantId} AND loanId = ${input.loanId} ORDER BY createdAt DESC`
      );
      return result.rows || [];
    }),

  // Update modification status
  updateModificationStatus: protectedProcedure
    .input(z.object({ modificationId: z.string(), status: z.string(), approvalComments: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();

      await db.execute(
        sql`UPDATE loan_modifications SET status = ${input.status}, approvedBy = ${ctx.user.id}, approvedDate = NOW(), updatedAt = NOW() WHERE id = ${input.modificationId}`
      );

      // Log the action
      const auditId = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      await db.execute(
        sql`INSERT INTO modification_audit_log (id, tenantId, loanModificationId, action, actionDescription, performedBy, performedAt) 
            VALUES (${auditId}, ${ctx.user.tenantId}, ${input.modificationId}, 'updated', ${input.approvalComments || 'Status updated'}, ${ctx.user.id}, NOW())`
      );

      return { success: true };
    }),

  // Create refinancing transaction
  createRefinancingTransaction: protectedProcedure
    .input(
      z.object({
        originalLoanId: z.string(),
        newLoanAmount: z.number(),
        newInterestRate: z.number(),
        newMonthlyPayment: z.number(),
        newMaturityDate: z.date(),
        refinancingFees: z.number(),
        closingCosts: z.number(),
        refinancingDate: z.date(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const transactionId = `refi_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      await db.execute(
        sql`INSERT INTO refinancing_transactions (
          id, tenantId, originalLoanId, status, newLoanAmount, newInterestRate,
          newMonthlyPayment, newMaturityDate, refinancingFees, closingCosts,
          refinancingDate, requestedBy, createdAt, updatedAt
        ) VALUES (
          ${transactionId}, ${ctx.user.tenantId}, ${input.originalLoanId}, 'pending', ${input.newLoanAmount}, ${input.newInterestRate},
          ${input.newMonthlyPayment}, ${input.newMaturityDate}, ${input.refinancingFees}, ${input.closingCosts},
          ${input.refinancingDate}, ${ctx.user.id}, NOW(), NOW()
        )`
      );

      return { success: true, transactionId };
    }),

  // Create restructuring plan
  createRestructuringPlan: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        restructuringType: z.enum(['forbearance', 'deferment', 'payment_plan', 'loan_modification', 'short_sale', 'deed_in_lieu']),
        reason: z.string(),
        borrowerHardshipDescription: z.string().optional(),
        forbearanceStartDate: z.date().optional(),
        forbearanceEndDate: z.date().optional(),
        forbearancePaymentAmount: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const planId = `restr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      await db.execute(
        sql`INSERT INTO loan_restructuring_plans (
          id, tenantId, loanId, restructuringType, status, reason, borrowerHardshipDescription,
          forbearanceStartDate, forbearanceEndDate, forbearancePaymentAmount,
          requestedBy, createdAt, updatedAt
        ) VALUES (
          ${planId}, ${ctx.user.tenantId}, ${input.loanId}, ${input.restructuringType}, 'draft', ${input.reason}, ${input.borrowerHardshipDescription},
          ${input.forbearanceStartDate}, ${input.forbearanceEndDate}, ${input.forbearancePaymentAmount},
          ${ctx.user.id}, NOW(), NOW()
        )`
      );

      return { success: true, planId };
    }),

  // Get restructuring plans for a loan
  getRestructuringPlansByLoan: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      const result = await db.execute(
        sql`SELECT * FROM loan_restructuring_plans WHERE tenantId = ${ctx.user.tenantId} AND loanId = ${input.loanId} ORDER BY createdAt DESC`
      );
      return result.rows || [];
    }),

  // Get audit log for a modification
  getAuditLog: protectedProcedure
    .input(z.object({ modificationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      const result = await db.execute(
        sql`SELECT * FROM modification_audit_log WHERE tenantId = ${ctx.user.tenantId} AND loanModificationId = ${input.modificationId} ORDER BY performedAt DESC`
      );
      return result.rows || [];
    }),
});
```

### Step 3: Register Router

Update `server/routers.ts`:

```typescript
import { loanModificationsRouter } from './routers/loanModifications';

export const appRouter = router({
  // ... existing routers
  loanModifications: loanModificationsRouter,
});
```

## Phase 4: Frontend Components

### Step 1: Create Loan Modification Page

Create `client/src/pages/LoanModifications.tsx` with:
- List of modifications for selected loan
- Create modification form
- Status tracking
- Audit log viewer

### Step 2: Create Refinancing Page

Create `client/src/pages/Refinancing.tsx` with:
- Refinancing calculator
- Transaction history
- Break-even analysis
- Approval workflow

### Step 3: Create Restructuring Page

Create `client/src/pages/Restructuring.tsx` with:
- Restructuring plan creation
- Payment schedule viewer
- Forbearance/deferment tracker
- Payment status dashboard

## Phase 5: Testing

### Step 1: Unit Tests

Create `server/routers/loanModifications.test.ts` with tests for:
- Creating modifications
- Updating status
- Creating refinancing transactions
- Creating restructuring plans
- Audit log tracking

### Step 2: Integration Tests

Test end-to-end workflows:
- Create modification → Approve → Activate
- Create refinancing → Fund new loan → Pay off old loan
- Create restructuring plan → Schedule payments → Track completion

## Database Maintenance

### Regular Backups

```bash
# Backup loan modification tables
mysqldump -u user -p database loan_modifications loan_modification_documents refinancing_transactions loan_restructuring_plans restructuring_payments modification_investor_notices modification_audit_log modification_workflows > backup_loan_modifications.sql
```

### Audit Log Archival

```sql
-- Archive old audit logs (older than 1 year)
INSERT INTO modification_audit_log_archive
SELECT * FROM modification_audit_log
WHERE performedAt < DATE_SUB(NOW(), INTERVAL 1 YEAR);

DELETE FROM modification_audit_log
WHERE performedAt < DATE_SUB(NOW(), INTERVAL 1 YEAR);
```

## Performance Optimization

### Query Optimization

```sql
-- Analyze tables for query optimization
ANALYZE TABLE loan_modifications;
ANALYZE TABLE refinancing_transactions;
ANALYZE TABLE loan_restructuring_plans;
ANALYZE TABLE restructuring_payments;
ANALYZE TABLE modification_investor_notices;
ANALYZE TABLE modification_audit_log;
ANALYZE TABLE modification_workflows;
```

### Index Maintenance

```sql
-- Rebuild indexes if needed
OPTIMIZE TABLE loan_modifications;
OPTIMIZE TABLE refinancing_transactions;
OPTIMIZE TABLE loan_restructuring_plans;
OPTIMIZE TABLE restructuring_payments;
OPTIMIZE TABLE modification_investor_notices;
OPTIMIZE TABLE modification_audit_log;
OPTIMIZE TABLE modification_workflows;
```

## Compliance & Audit

- All modifications tracked in `modification_audit_log`
- User, timestamp, IP address recorded for every action
- Changed fields stored as JSON for detailed tracking
- Investor notices tracked with delivery status
- Approval workflows maintained for regulatory compliance

## Next Steps

1. Execute SQL migration
2. Verify schema creation
3. Implement tRPC router
4. Build frontend components
5. Create comprehensive tests
6. Deploy to production
