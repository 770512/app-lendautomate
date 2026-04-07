# Database Performance Optimization Strategy

## Overview

This document outlines the database optimization strategy for LendAutomate, focusing on strategic indexing, query optimization, and caching layers to achieve 30-50% query performance improvement.

## Phase 1: Strategic Indexing

### High-Priority Indexes (Implement First)

These indexes target the most frequently queried fields across the platform:

```sql
-- Alerts System (Phase 1.1)
CREATE INDEX idx_alerts_tenant_user_timestamp ON alerts(tenantId, userId, timestamp DESC);
CREATE INDEX idx_alerts_resolved_timestamp ON alerts(resolved, timestamp DESC);
CREATE INDEX idx_alerts_type_severity ON alerts(type, severity);

-- API Usage Tracking (Phase 1.2)
CREATE INDEX idx_api_usage_logs_tenant_timestamp ON api_usage_logs(tenantId, timestamp DESC);
CREATE INDEX idx_api_usage_logs_user_timestamp ON api_usage_logs(userId, timestamp DESC);
CREATE INDEX idx_api_usage_logs_endpoint ON api_usage_logs(endpoint, method);
CREATE INDEX idx_api_usage_logs_status ON api_usage_logs(statusCode);

-- API Quotas
CREATE INDEX idx_api_quotas_tenant ON api_quotas(tenantId);
CREATE INDEX idx_api_quota_usage_tenant_date ON api_quota_usage(tenantId, date DESC);
CREATE INDEX idx_api_quota_usage_monthly_tenant ON api_quota_usage_monthly(tenantId, year, month DESC);

-- Rate Limit Events
CREATE INDEX idx_rate_limit_events_tenant_timestamp ON rate_limit_events(tenantId, timestamp DESC);
CREATE INDEX idx_rate_limit_events_acknowledged ON rate_limit_events(acknowledged);

-- Loans (Core Domain)
CREATE INDEX idx_loans_tenant_status ON loans(tenantId, status);
CREATE INDEX idx_loans_tenant_created ON loans(tenantId, createdAt DESC);
CREATE INDEX idx_loans_borrower_tenant ON loans(borrowerId, tenantId);
CREATE INDEX idx_loans_fund_tenant ON loans(fundId, tenantId);

-- Deals (Core Domain)
CREATE INDEX idx_deals_tenant_stage ON deals(tenantId, stage);
CREATE INDEX idx_deals_tenant_created ON deals(tenantId, createdAt DESC);
CREATE INDEX idx_deals_lead_tenant ON deals(leadId, tenantId);
CREATE INDEX idx_deals_assigned_to ON deals(assignedToUserId, tenantId);

-- Users & Tenants
CREATE INDEX idx_users_tenant ON users(tenantId);
CREATE INDEX idx_users_email_tenant ON users(email, tenantId);
CREATE INDEX idx_users_role ON users(role);

-- Transactions & Payments
CREATE INDEX idx_transactions_loan_tenant ON transactions(loanId, tenantId);
CREATE INDEX idx_transactions_tenant_date ON transactions(tenantId, transactionDate DESC);
CREATE INDEX idx_payments_loan_tenant ON payments(loanId, tenantId);
CREATE INDEX idx_payments_status_tenant ON payments(status, tenantId);

-- Documents
CREATE INDEX idx_documents_loan_tenant ON documents(loanId, tenantId);
CREATE INDEX idx_documents_deal_tenant ON documents(dealId, tenantId);
CREATE INDEX idx_documents_type ON documents(documentType);

-- Integrations
CREATE INDEX idx_integration_logs_tenant_timestamp ON integration_logs(tenantId, timestamp DESC);
CREATE INDEX idx_integration_logs_status ON integration_logs(status);
CREATE INDEX idx_integration_status_tenant ON integration_status(tenantId);
```

### Medium-Priority Indexes (Phase 2)

```sql
-- Collections & Delinquency
CREATE INDEX idx_collections_loan_tenant ON collections(loanId, tenantId);
CREATE INDEX idx_collections_status_tenant ON collections(status, tenantId);
CREATE INDEX idx_delinquency_loans_tenant ON delinquency_loans(tenantId, daysOverdue DESC);

-- Investor Relations
CREATE INDEX idx_capital_calls_fund_tenant ON capital_calls(fundId, tenantId);
CREATE INDEX idx_investor_statements_investor_tenant ON investor_statements(investorId, tenantId);
CREATE INDEX idx_fund_performance_fund_tenant ON fund_performance(fundId, tenantId);

-- Audit & Compliance
CREATE INDEX idx_audit_logs_tenant_timestamp ON audit_logs(tenantId, timestamp DESC);
CREATE INDEX idx_audit_logs_user_action ON audit_logs(userId, action);
CREATE INDEX idx_compliance_checks_tenant ON compliance_checks(tenantId, checkType);
```

### Low-Priority Indexes (Phase 3)

```sql
-- Reporting & Analytics
CREATE INDEX idx_report_runs_tenant_created ON report_runs(tenantId, createdAt DESC);
CREATE INDEX idx_analytics_events_tenant_date ON analytics_events(tenantId, eventDate DESC);

-- Notifications
CREATE INDEX idx_notifications_user_read ON notifications(userId, isRead);
CREATE INDEX idx_notifications_tenant_timestamp ON notifications(tenantId, createdAt DESC);
```

## Phase 2: Query Optimization

### 1. Composite Indexes for Common Queries

Most queries filter by `tenantId` first, then by secondary criteria. Composite indexes follow this pattern:

```typescript
// Query pattern: WHERE tenantId = ? AND status = ? ORDER BY createdAt DESC
// Index: (tenantId, status, createdAt)

// Query pattern: WHERE tenantId = ? AND userId = ? AND timestamp > ? ORDER BY timestamp DESC
// Index: (tenantId, userId, timestamp)
```

### 2. Covering Indexes

For frequently selected columns, use covering indexes to avoid table lookups:

```sql
-- Covering index for alert list queries
CREATE INDEX idx_alerts_covering ON alerts(
  tenantId, 
  userId, 
  timestamp DESC
) INCLUDE (type, severity, title, resolved);

-- Covering index for API usage queries
CREATE INDEX idx_api_usage_covering ON api_usage_logs(
  tenantId, 
  timestamp DESC
) INCLUDE (endpoint, method, statusCode, responseTime);
```

### 3. Query Optimization Patterns

#### Pattern 1: Avoid SELECT *
```typescript
// ❌ Bad
const loans = await db.select().from(loans).where(...);

// ✅ Good
const loans = await db
  .select({
    id: loans.id,
    borrowerName: loans.borrowerName,
    loanAmount: loans.loanAmount,
    status: loans.status,
  })
  .from(loans)
  .where(...);
```

#### Pattern 2: Use Pagination
```typescript
// ❌ Bad - Loads all records
const allLoans = await db.select().from(loans).where(...);

// ✅ Good - Pagination with limit/offset
const page = 1;
const pageSize = 50;
const loans = await db
  .select()
  .from(loans)
  .where(...)
  .limit(pageSize)
  .offset((page - 1) * pageSize);
```

#### Pattern 3: Aggregate at Database Level
```typescript
// ❌ Bad - Aggregate in application
const loans = await db.select().from(loans).where(...);
const totalAmount = loans.reduce((sum, l) => sum + l.amount, 0);

// ✅ Good - Aggregate at database
const result = await db
  .select({ totalAmount: sum(loans.loanAmount) })
  .from(loans)
  .where(...);
```

#### Pattern 4: Use Exists Instead of IN
```typescript
// ❌ Bad - IN with subquery
const loans = await db
  .select()
  .from(loans)
  .where(inArray(loans.fundId, 
    db.select({ id: funds.id }).from(funds).where(...)
  ));

// ✅ Good - EXISTS subquery
const loans = await db
  .select()
  .from(loans)
  .where(exists(
    db.select({ id: funds.id })
      .from(funds)
      .where(eq(funds.id, loans.fundId))
  ));
```

## Phase 3: Query Caching Layer

### 1. Redis-Based Caching

Implement a caching layer for frequently accessed, slowly-changing data:

```typescript
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL);

/**
 * Cache key patterns
 */
const CACHE_KEYS = {
  TENANT_QUOTA: (tenantId: number) => `quota:${tenantId}`,
  TENANT_SETTINGS: (tenantId: number) => `settings:${tenantId}`,
  USER_PREFERENCES: (userId: number) => `prefs:${userId}`,
  PRICING_PLANS: 'pricing:plans',
  INTEGRATION_STATUS: (tenantId: number) => `integration:${tenantId}`,
};

/**
 * Cached query helper
 */
export async function getCachedData<T>(
  key: string,
  ttl: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  // Try cache first
  const cached = await redis.get(key);
  if (cached) {
    return JSON.parse(cached);
  }

  // Fetch from database
  const data = await fetchFn();

  // Cache result
  await redis.setex(key, ttl, JSON.stringify(data));

  return data;
}

/**
 * Usage example
 */
export async function getTenantQuotaCached(tenantId: number) {
  return getCachedData(
    CACHE_KEYS.TENANT_QUOTA(tenantId),
    3600, // 1 hour TTL
    () => getTenantQuota(tenantId)
  );
}
```

### 2. Cache Invalidation Strategy

```typescript
/**
 * Invalidate cache when data changes
 */
export async function updateTenantQuota(tenantId: number, newQuota: any) {
  // Update database
  await db.update(apiQuotas).set(newQuota).where(...);

  // Invalidate cache
  await redis.del(CACHE_KEYS.TENANT_QUOTA(tenantId));

  // Invalidate related caches
  await redis.del(CACHE_KEYS.TENANT_SETTINGS(tenantId));
}

/**
 * Batch cache invalidation
 */
export async function invalidateTenantCaches(tenantId: number) {
  const keys = await redis.keys(`*:${tenantId}:*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
```

### 3. Cache Warming

Pre-load frequently accessed data during startup:

```typescript
export async function warmCache() {
  console.log('[Cache] Warming cache...');

  // Cache all pricing plans
  const plans = await getPricingPlans();
  await redis.setex(
    CACHE_KEYS.PRICING_PLANS,
    86400, // 24 hours
    JSON.stringify(plans)
  );

  console.log('[Cache] Cache warming complete');
}
```

## Phase 4: Database Maintenance

### 1. Regular Index Analysis

```sql
-- MySQL: Analyze table statistics
ANALYZE TABLE alerts;
ANALYZE TABLE api_usage_logs;
ANALYZE TABLE loans;
ANALYZE TABLE deals;

-- Check index efficiency
SELECT * FROM information_schema.STATISTICS 
WHERE TABLE_SCHEMA = 'lendautomate' 
AND SEQ_IN_INDEX = 1 
ORDER BY STAT_NAME;
```

### 2. Slow Query Log

Enable and monitor slow queries:

```sql
-- Enable slow query log
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 2;

-- View slow queries
SELECT * FROM mysql.slow_log ORDER BY start_time DESC LIMIT 20;
```

### 3. Scheduled Maintenance

```typescript
// Cron job to run daily at 2 AM
cron.schedule('0 2 * * *', async () => {
  console.log('[Maintenance] Running database maintenance...');

  // Optimize tables
  await db.execute(sql`OPTIMIZE TABLE alerts`);
  await db.execute(sql`OPTIMIZE TABLE api_usage_logs`);
  await db.execute(sql`OPTIMIZE TABLE loans`);

  // Update statistics
  await db.execute(sql`ANALYZE TABLE alerts`);
  await db.execute(sql`ANALYZE TABLE api_usage_logs`);

  console.log('[Maintenance] Database maintenance complete');
});
```

## Performance Targets

| Metric | Current | Target | Improvement |
|--------|---------|--------|-------------|
| Alert list query | 800ms | 300ms | 62% |
| API usage analytics | 1200ms | 400ms | 67% |
| Loan list query | 600ms | 200ms | 67% |
| Dashboard load time | 3000ms | 1500ms | 50% |
| Report generation | 5000ms | 2000ms | 60% |

## Implementation Timeline

- **Week 1**: Implement high-priority indexes (Phase 1)
- **Week 2**: Query optimization patterns (Phase 2)
- **Week 3**: Redis caching layer (Phase 3)
- **Week 4**: Database maintenance automation (Phase 4)

## Monitoring & Alerts

Set up monitoring for:
- Query execution time (alert if > 2 seconds)
- Index usage (alert if unused indexes detected)
- Cache hit rate (target > 80%)
- Database size growth (alert if > 10GB/month)

## Rollback Plan

If performance degrades after optimization:
1. Disable new indexes one by one
2. Clear Redis cache and verify database performance
3. Review slow query log for problematic queries
4. Revert to previous optimization state if needed
