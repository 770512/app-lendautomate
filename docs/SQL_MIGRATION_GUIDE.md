# SQL Migration Guide: Investor Reporting Tables

**Project:** Investor Reporting & Statement Generation  
**Created:** March 3, 2026  
**Status:** Ready for Execution  
**Database:** MySQL 8.0+

---

## Overview

This guide provides complete SQL migration scripts for creating 5 core tables for the Investor Reporting feature. The migration includes:

1. **investor_statements** - Main statement records with performance metrics
2. **fund_performance_metrics** - Cached fund-level metrics
3. **statement_schedules** - Recurring statement generation schedules
4. **statement_distributions** - Distribution details
5. **statement_capital_calls** - Capital call tracking

---

## Migration Files

### Forward Migration
- **File:** `drizzle/migrations/001_create_investor_reporting_tables.sql`
- **Purpose:** Create all 5 tables with indexes and constraints
- **Size:** ~500 lines
- **Execution Time:** ~2 seconds

### Rollback Migration
- **File:** `drizzle/migrations/002_rollback_investor_reporting_tables.sql`
- **Purpose:** Drop all tables (WARNING: destructive)
- **Size:** ~30 lines
- **Execution Time:** ~1 second

### Drizzle ORM Schema
- **File:** `drizzle/schema_investor_reporting.ts`
- **Purpose:** TypeScript schema definitions for ORM
- **Includes:** Type exports for application use

---

## Table Specifications

### Table 1: investor_statements

**Purpose:** Store generated investor statements with performance metrics

**Columns:** 29 columns

| Column | Type | Size | Nullable | Default | Purpose |
|--------|------|------|----------|---------|---------|
| id | VARCHAR | 36 | NO | — | Primary key (UUID) |
| tenantId | VARCHAR | 36 | NO | — | Tenant FK |
| fundId | VARCHAR | 36 | NO | — | Fund FK |
| investorId | VARCHAR | 36 | NO | — | Investor FK |
| statementDate | DATE | — | NO | — | Generation date |
| statementPeriodStart | DATE | — | NO | — | Period start |
| statementPeriodEnd | DATE | — | NO | — | Period end |
| capitalContributed | DECIMAL | 15,2 | NO | 0 | Total contributed |
| capitalDistributed | DECIMAL | 15,2 | NO | 0 | Total distributed |
| currentNAV | DECIMAL | 15,2 | NO | 0 | Current NAV |
| totalReturn | DECIMAL | 10,4 | NO | 0 | Return % |
| irr | DECIMAL | 10,4 | NO | 0 | IRR % |
| distributionAmount | DECIMAL | 15,2 | NO | 0 | Distribution amount |
| distributionDate | DATE | — | YES | NULL | Distribution date |
| distributionType | VARCHAR | 50 | YES | NULL | Type (income/ROC/special) |
| capitalCallAmount | DECIMAL | 15,2 | NO | 0 | Capital call amount |
| capitalCallDueDate | DATE | — | YES | NULL | Capital call due date |
| capitalCallStatus | VARCHAR | 50 | YES | pending | Status (pending/paid/overdue) |
| taxableIncome | DECIMAL | 15,2 | NO | 0 | Taxable income |
| capitalGains | DECIMAL | 15,2 | NO | 0 | Capital gains |
| capitalLosses | DECIMAL | 15,2 | NO | 0 | Capital losses |
| statementUrl | TEXT | — | YES | NULL | S3 URL to PDF |
| documentKey | VARCHAR | 255 | YES | NULL | S3 document key |
| generatedAt | TIMESTAMP | — | YES | NULL | Generation timestamp |
| sentAt | TIMESTAMP | — | YES | NULL | Email sent timestamp |
| viewedAt | TIMESTAMP | — | YES | NULL | Viewed timestamp |
| createdAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Record creation |
| updatedAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Last update |

**Indexes:** 6 indexes
- `idx_tenant_fund_investor` - Composite index for filtering
- `idx_statement_date` - For date-based queries
- `idx_fund_investor_date` - For statement retrieval
- `idx_tenant_date` - For tenant reporting
- `idx_sent_at` - For email tracking
- `idx_viewed_at` - For viewing analytics

**Constraints:**
- Primary Key: `id`
- Foreign Keys: `tenantId`, `fundId`, `investorId`
- Unique: `(fundId, investorId, statementDate)` - Prevents duplicate statements

**Estimated Size:** ~5-10 MB per 100,000 statements

---

### Table 2: fund_performance_metrics

**Purpose:** Cache fund-level performance metrics for efficient reporting

**Columns:** 15 columns

| Column | Type | Size | Nullable | Default | Purpose |
|--------|------|------|----------|---------|---------|
| id | VARCHAR | 36 | NO | — | Primary key (UUID) |
| tenantId | VARCHAR | 36 | NO | — | Tenant FK |
| fundId | VARCHAR | 36 | NO | — | Fund FK |
| asOfDate | DATE | — | NO | — | Metric date |
| totalCapitalContributed | DECIMAL | 15,2 | NO | 0 | Total contributed |
| totalCapitalDistributed | DECIMAL | 15,2 | NO | 0 | Total distributed |
| currentNAV | DECIMAL | 15,2 | NO | 0 | Fund NAV |
| totalReturn | DECIMAL | 10,4 | NO | 0 | Fund return % |
| irr | DECIMAL | 10,4 | NO | 0 | Fund IRR % |
| loansOriginated | INT | — | NO | 0 | Total loans originated |
| loansActive | INT | — | NO | 0 | Active loans |
| loansMatured | INT | — | NO | 0 | Matured loans |
| loansDefaulted | INT | — | NO | 0 | Defaulted loans |
| totalLoansOutstanding | DECIMAL | 15,2 | NO | 0 | Outstanding principal |
| totalInterestEarned | DECIMAL | 15,2 | NO | 0 | Total interest earned |
| totalFeesEarned | DECIMAL | 15,2 | NO | 0 | Total fees earned |
| createdAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Record creation |
| updatedAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Last update |

**Indexes:** 3 indexes
- `idx_fund_date` - Primary query index
- `idx_tenant_date` - For tenant reporting
- `idx_as_of_date` - For date-based queries

**Constraints:**
- Primary Key: `id`
- Foreign Keys: `tenantId`, `fundId`
- Unique: `(fundId, asOfDate)` - One metric per fund per date

**Estimated Size:** ~1-2 MB per 100,000 metric records

---

### Table 3: statement_schedules

**Purpose:** Track recurring statement generation schedules

**Columns:** 11 columns

| Column | Type | Size | Nullable | Default | Purpose |
|--------|------|------|----------|---------|---------|
| id | VARCHAR | 36 | NO | — | Primary key (UUID) |
| tenantId | VARCHAR | 36 | NO | — | Tenant FK |
| fundId | VARCHAR | 36 | NO | — | Fund FK |
| frequency | VARCHAR | 50 | NO | — | Frequency (monthly/quarterly/annual) |
| dayOfMonth | INT | — | YES | NULL | Day of month (1-31) |
| dayOfWeek | INT | — | YES | NULL | Day of week (0-6) |
| isActive | BOOLEAN | — | NO | TRUE | Schedule active flag |
| lastGeneratedAt | TIMESTAMP | — | YES | NULL | Last generation timestamp |
| nextScheduledAt | TIMESTAMP | — | YES | NULL | Next scheduled timestamp |
| createdBy | VARCHAR | 36 | NO | — | Creator user ID |
| createdAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Record creation |
| updatedAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Last update |

**Indexes:** 3 indexes
- `idx_fund_active` - For finding active schedules
- `idx_next_scheduled` - For cron job queries
- `idx_tenant_active` - For tenant schedules

**Constraints:**
- Primary Key: `id`
- Foreign Keys: `tenantId`, `fundId`

**Estimated Size:** ~100 KB per 10,000 schedules

---

### Table 4: statement_distributions

**Purpose:** Track distributions included in statements

**Columns:** 10 columns

| Column | Type | Size | Nullable | Default | Purpose |
|--------|------|------|----------|---------|---------|
| id | VARCHAR | 36 | NO | — | Primary key (UUID) |
| statementId | VARCHAR | 36 | NO | — | Statement FK |
| fundId | VARCHAR | 36 | NO | — | Fund FK |
| investorId | VARCHAR | 36 | NO | — | Investor FK |
| distributionDate | DATE | — | NO | — | Distribution date |
| distributionType | VARCHAR | 50 | NO | — | Type (income/ROC/special) |
| distributionAmount | DECIMAL | 15,2 | NO | — | Distribution amount |
| paymentMethod | VARCHAR | 50 | YES | NULL | Method (ach/wire/check) |
| paymentStatus | VARCHAR | 50 | YES | pending | Status (pending/sent/received) |
| paymentDate | DATE | — | YES | NULL | Payment date |
| createdAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Record creation |

**Indexes:** 4 indexes
- `idx_statement_id` - For statement lookups
- `idx_investor_date` - For investor distribution history
- `idx_fund_date` - For fund distribution reporting
- `idx_payment_status` - For payment tracking

**Constraints:**
- Primary Key: `id`
- Foreign Keys: `statementId`, `fundId`, `investorId`

**Estimated Size:** ~3-5 MB per 100,000 distributions

---

### Table 5: statement_capital_calls

**Purpose:** Track capital calls included in statements

**Columns:** 11 columns

| Column | Type | Size | Nullable | Default | Purpose |
|--------|------|------|----------|---------|---------|
| id | VARCHAR | 36 | NO | — | Primary key (UUID) |
| statementId | VARCHAR | 36 | NO | — | Statement FK |
| fundId | VARCHAR | 36 | NO | — | Fund FK |
| investorId | VARCHAR | 36 | NO | — | Investor FK |
| capitalCallDate | DATE | — | NO | — | Capital call date |
| capitalCallAmount | DECIMAL | 15,2 | NO | — | Capital call amount |
| dueDate | DATE | — | NO | — | Due date |
| paymentStatus | VARCHAR | 50 | YES | pending | Status (pending/paid/overdue) |
| amountPaid | DECIMAL | 15,2 | NO | 0 | Amount paid |
| paymentDate | DATE | — | YES | NULL | Payment date |
| createdAt | TIMESTAMP | — | NO | CURRENT_TIMESTAMP | Record creation |

**Indexes:** 5 indexes
- `idx_statement_id` - For statement lookups
- `idx_investor_date` - For investor capital call history
- `idx_fund_date` - For fund capital call reporting
- `idx_payment_status` - For payment tracking
- `idx_due_date` - For overdue tracking

**Constraints:**
- Primary Key: `id`
- Foreign Keys: `statementId`, `fundId`, `investorId`

**Estimated Size:** ~2-3 MB per 100,000 capital calls

---

## Execution Steps

### Step 1: Review Migration Scripts

```bash
# View forward migration
cat drizzle/migrations/001_create_investor_reporting_tables.sql

# View Drizzle schema
cat drizzle/schema_investor_reporting.ts
```

### Step 2: Backup Database

```bash
# Create database backup before migration
mysqldump -u [username] -p [database_name] > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Step 3: Execute Migration

**Option A: Using webdev_execute_sql (Recommended)**

```bash
# Execute via Manus webdev tool
webdev_execute_sql "Execute investor reporting migration" \
  "$(cat drizzle/migrations/001_create_investor_reporting_tables.sql)"
```

**Option B: Using MySQL CLI**

```bash
# Execute directly via MySQL
mysql -u [username] -p [database_name] < drizzle/migrations/001_create_investor_reporting_tables.sql
```

### Step 4: Verify Migration

```sql
-- Verify tables created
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

-- Expected output: 5 rows showing all tables created
```

### Step 5: Verify Indexes

```sql
-- Verify all indexes created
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

-- Expected output: 21 rows showing all indexes
```

### Step 6: Verify Foreign Keys

```sql
-- Verify all foreign keys created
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

-- Expected output: 15 rows showing all foreign keys
```

---

## Performance Considerations

### Indexes

The migration creates 21 indexes across 5 tables to optimize common queries:

**investor_statements (6 indexes):**
- Composite index on (tenantId, fundId, investorId) for filtering
- Index on statementDate for time-based queries
- Index on (fundId, investorId, statementDate) for statement retrieval
- Index on (tenantId, statementDate) for tenant reporting
- Index on sentAt for email tracking
- Index on viewedAt for viewing analytics

**fund_performance_metrics (3 indexes):**
- Index on (fundId, asOfDate) for primary queries
- Index on (tenantId, asOfDate) for tenant reporting
- Index on asOfDate for date-based queries

**statement_schedules (3 indexes):**
- Index on (fundId, isActive) for finding active schedules
- Index on nextScheduledAt for cron job queries
- Index on (tenantId, isActive) for tenant schedules

**statement_distributions (4 indexes):**
- Index on statementId for statement lookups
- Index on (investorId, distributionDate) for investor history
- Index on (fundId, distributionDate) for fund reporting
- Index on paymentStatus for payment tracking

**statement_capital_calls (5 indexes):**
- Index on statementId for statement lookups
- Index on (investorId, capitalCallDate) for investor history
- Index on (fundId, capitalCallDate) for fund reporting
- Index on paymentStatus for payment tracking
- Index on dueDate for overdue tracking

### Query Performance Targets

| Query | Target Time | Index Used |
|-------|-------------|-----------|
| Get statement history for investor | <100ms | idx_fund_investor_date |
| Get fund metrics as of date | <50ms | idx_fund_date |
| Find next scheduled statements | <50ms | idx_next_scheduled |
| Get distributions for statement | <100ms | idx_statement_id |
| Get overdue capital calls | <200ms | idx_due_date + idx_payment_status |

---

## Rollback Procedure

**WARNING:** Rollback will delete all investor statement data!

### Step 1: Create Backup

```bash
# Always backup before rollback
mysqldump -u [username] -p [database_name] > backup_before_rollback_$(date +%Y%m%d_%H%M%S).sql
```

### Step 2: Execute Rollback

```bash
# Execute rollback migration
mysql -u [username] -p [database_name] < drizzle/migrations/002_rollback_investor_reporting_tables.sql
```

### Step 3: Verify Rollback

```sql
-- Verify tables were dropped
SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  );

-- Expected output: Empty result set
```

---

## Data Migration (If Upgrading from Legacy System)

### Step 1: Extract Legacy Data

```sql
-- Example: Extract from legacy investor_statements table
SELECT 
  UUID() as id,
  tenantId,
  fundId,
  investorId,
  statementDate,
  statementPeriodStart,
  statementPeriodEnd,
  capitalContributed,
  capitalDistributed,
  currentNAV,
  totalReturn,
  irr,
  -- ... other columns
FROM legacy_investor_statements
WHERE statementDate >= '2025-01-01';
```

### Step 2: Transform Data

```sql
-- Insert transformed data into new tables
INSERT INTO investor_statements (
  id, tenantId, fundId, investorId, statementDate, statementPeriodStart,
  statementPeriodEnd, capitalContributed, capitalDistributed, currentNAV,
  totalReturn, irr, createdAt, updatedAt
)
SELECT 
  UUID(),
  tenantId,
  fundId,
  investorId,
  statementDate,
  statementPeriodStart,
  statementPeriodEnd,
  capitalContributed,
  capitalDistributed,
  currentNAV,
  totalReturn,
  irr,
  NOW(),
  NOW()
FROM legacy_investor_statements;
```

### Step 3: Verify Data

```sql
-- Verify data was migrated
SELECT COUNT(*) as total_statements FROM investor_statements;
SELECT COUNT(*) as total_distributions FROM statement_distributions;
SELECT COUNT(*) as total_capital_calls FROM statement_capital_calls;
```

---

## Maintenance Tasks

### Regular Backups

```bash
# Daily backup
0 2 * * * mysqldump -u [user] -p[pass] [db] | gzip > /backup/db_$(date +\%Y\%m\%d).sql.gz
```

### Index Maintenance

```sql
-- Analyze tables to update statistics
ANALYZE TABLE investor_statements;
ANALYZE TABLE fund_performance_metrics;
ANALYZE TABLE statement_schedules;
ANALYZE TABLE statement_distributions;
ANALYZE TABLE statement_capital_calls;

-- Optimize tables (defragment)
OPTIMIZE TABLE investor_statements;
OPTIMIZE TABLE fund_performance_metrics;
OPTIMIZE TABLE statement_schedules;
OPTIMIZE TABLE statement_distributions;
OPTIMIZE TABLE statement_capital_calls;
```

### Monitor Table Size

```sql
-- Check table sizes
SELECT 
  TABLE_NAME,
  ROUND(((data_length + index_length) / 1024 / 1024), 2) AS size_mb
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  )
ORDER BY (data_length + index_length) DESC;
```

---

## Troubleshooting

### Issue: Foreign Key Constraint Fails

**Cause:** Referenced record doesn't exist in parent table

**Solution:**
```sql
-- Temporarily disable foreign key checks
SET FOREIGN_KEY_CHECKS = 0;

-- Run migration
-- ... migration SQL ...

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;
```

### Issue: Duplicate Key Error

**Cause:** Duplicate (fundId, investorId, statementDate) combination

**Solution:**
```sql
-- Check for duplicates
SELECT fundId, investorId, statementDate, COUNT(*) as count
FROM investor_statements
GROUP BY fundId, investorId, statementDate
HAVING count > 1;

-- Delete duplicates (keep most recent)
DELETE FROM investor_statements
WHERE id NOT IN (
  SELECT MAX(id)
  FROM (
    SELECT id
    FROM investor_statements
    GROUP BY fundId, investorId, statementDate
  ) as t
);
```

### Issue: Migration Takes Too Long

**Cause:** Large existing tables

**Solution:**
```sql
-- Disable indexes during migration
ALTER TABLE investor_statements DISABLE KEYS;
-- ... insert data ...
ALTER TABLE investor_statements ENABLE KEYS;
```

---

## Checklist

- [ ] Database backup created
- [ ] Migration script reviewed
- [ ] Foreign key relationships verified
- [ ] Index strategy confirmed
- [ ] Migration executed successfully
- [ ] All tables created (5 tables)
- [ ] All indexes created (21 indexes)
- [ ] All foreign keys created (15 constraints)
- [ ] Data integrity verified
- [ ] Performance baseline established
- [ ] Rollback procedure documented
- [ ] Team notified of changes

---

**Document Version:** 1.0  
**Created:** March 3, 2026  
**Ready for Execution:** Yes  
**Estimated Execution Time:** 2-5 seconds  
**Estimated Data Size:** 10-20 MB (initial)
