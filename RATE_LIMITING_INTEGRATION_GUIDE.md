# Rate Limiting Enforcement & Production Monitoring Integration Guide

## Overview

This guide explains how to integrate the rate limiting enforcement system and production monitoring into your Express server. The system provides:

1. **API Gateway Middleware** - Automatic request logging and rate limit checking
2. **Rate Limiting Enforcement** - 429 responses with retry-after headers
3. **Production Monitoring** - SLA compliance tracking with automated alerting

---

## Part 1: API Gateway Middleware Integration

### Step 1: Import Middleware

In your `server/index.ts` or main Express setup file:

```typescript
import { initializeApiGatewayMiddleware } from "./server/_core/apiGatewayMiddleware";
```

### Step 2: Initialize Middleware

Add the middleware initialization **after** creating your Express app but **before** defining routes:

```typescript
import express from "express";
import { initializeApiGatewayMiddleware } from "./server/_core/apiGatewayMiddleware";

const app = express();

// Parse JSON bodies
app.use(express.json());

// Initialize API gateway middleware
// IMPORTANT: Do this before defining routes
initializeApiGatewayMiddleware(app);

// Define your routes
app.use("/api/trpc", trpcRouter);
// ... other routes
```

### Step 3: Middleware Order

The middleware must be initialized in this order:

1. **extractContextMiddleware** - Extracts tenant/user from request
2. **rateLimitCheckMiddleware** - Checks quota limits
3. **attachRateLimitInfoMiddleware** - Attaches quota info to response
4. **logApiUsageMiddleware** - Logs API usage after response
5. **rateLimitErrorHandler** - Handles rate limit errors

All of these are automatically initialized by `initializeApiGatewayMiddleware()`.

### Step 4: What the Middleware Does

**Request Flow:**

```
1. Request arrives
   ↓
2. extractContextMiddleware
   - Extracts tenantId and userId from session/JWT
   - Stores context on request object
   ↓
3. rateLimitCheckMiddleware
   - Checks if quota is exceeded
   - Returns 429 if exceeded
   - Adds rate limit headers to response
   ↓
4. attachRateLimitInfoMiddleware
   - Attaches quota info to response.locals
   ↓
5. Your route handler executes
   ↓
6. logApiUsageMiddleware
   - Logs API usage to database
   - Records response time, status, size
   ↓
7. Response sent to client
```

---

## Part 2: Rate Limiting Enforcement

### Understanding Quota Types

The system enforces 4 types of quotas:

| Quota Type | Default | Enforced | Reset |
|-----------|---------|----------|-------|
| Daily Requests | 1,000 | Per tenant | Midnight UTC |
| Monthly Requests | 30,000 | Per tenant | 1st of month |
| Concurrent Requests | 10 | Per tenant | Real-time |
| Storage | 5 GB | Per tenant | Monthly |

### Checking Quotas Manually

If you need to check quotas outside the middleware:

```typescript
import { enforceAllQuotas } from "./server/services/rateLimitingEnforcement";

// In your tRPC procedure or route handler
const enforcement = await enforceAllQuotas(
  tenantId,
  userId,
  currentConcurrentRequests, // e.g., 5
  additionalStorageGB // e.g., 0.5
);

if (!enforcement.allowed) {
  // Handle quota violation
  for (const violation of enforcement.violations) {
    console.log(violation.message);
  }
}
```

### 429 Response Format

When a quota is exceeded, the API returns:

```json
{
  "error": "Rate limit exceeded",
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "daily_requests quota exceeded. Current: 1000/1000",
  "quotaType": "daily_requests",
  "currentUsage": 1000,
  "limit": 1000,
  "retryAfter": 3600,
  "retryAfterDate": "2026-04-08T12:00:00.000Z",
  "documentation": "https://docs.lendautomate.com/api/rate-limiting"
}
```

### Response Headers

Rate limit information is included in response headers:

```
Retry-After: 3600
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1775576610000
X-RateLimit-Warning: You have used 85% of your daily quota
```

---

## Part 3: Production Monitoring Setup

### Step 1: Initialize Monitoring Jobs

In your `server/index.ts`:

```typescript
import { initializeProductionMonitoringJobs } from "./server/jobs/productionMonitoringJobs";

// After your Express app is set up
initializeProductionMonitoringJobs();
```

### Step 2: Configure Monitoring for Your Environment

The system automatically detects your environment from `NODE_ENV`:

- **production** - All thresholds enabled, 100% sampling, PagerDuty alerts
- **staging** - Relaxed thresholds, 50% sampling, no PagerDuty
- **development** - Monitoring disabled by default

To enable monitoring in development:

```typescript
// In server/config/productionMonitoring.ts
export const DEVELOPMENT_MONITORING_CONFIG: MonitoringConfig = {
  environment: "development",
  enabled: true, // Change to true
  // ... rest of config
};
```

### Step 3: SLA Thresholds

The system monitors these metrics:

| Metric | Warning | Critical | Unit |
|--------|---------|----------|------|
| Error Rate | 5% | 10% | % |
| Response Time (p95) | 2s | 5s | ms |
| Response Time (p99) | 5s | 10s | ms |
| API Availability | 99% | 95% | % |
| Database Query Time | 1s | 3s | ms |
| Cache Hit Rate | 70% | 50% | % |
| Memory Usage | 80% | 95% | % |
| Disk Usage | 80% | 95% | % |

### Step 4: Cron Jobs

The system runs these automated jobs:

| Job | Schedule | Action |
|-----|----------|--------|
| SLA Compliance Check | Every 5 minutes | Check all metrics, create alerts |
| Metric Collection | Every 1 minute | Collect metric snapshots |
| Hourly Report | Every hour | Generate hourly compliance report |
| Daily Summary | Daily at midnight | Send daily summary to owner |

### Step 5: Accessing Monitoring Data

Get current metric status:

```typescript
import { getAllMetricSnapshots } from "./server/services/productionMonitoringService";

const snapshots = await getAllMetricSnapshots(tenantId, "production");

for (const metric of snapshots) {
  console.log(`${metric.metric}: ${metric.value}${metric.unit} (${metric.severity})`);
}
```

Get SLA compliance report:

```typescript
import { generateSLAComplianceReport } from "./server/services/productionMonitoringService";

const report = await generateSLAComplianceReport(tenantId, "production");

console.log(`Overall Compliance: ${report.overallCompliance}%`);
console.log(`Violations: ${report.violations.length}`);
```

---

## Part 4: Alert Integration

### Alert Creation

When quotas are exceeded or SLA violations occur, alerts are automatically created:

```typescript
// Automatically created by the system
await createAlert(
  tenantId,
  userId,
  "rate_limit", // or "sla_violation"
  "critical",
  "Daily Request Quota Exceeded",
  "Your daily API request quota of 1000 has been exceeded..."
);
```

### Alert Routing

Alerts are routed based on severity:

| Severity | Channels | Escalation |
|----------|----------|-----------|
| INFO | Email | None |
| WARNING | Email, Slack | 15 minutes |
| CRITICAL | Email, Slack, PagerDuty | 5 minutes |
| EMERGENCY | Email, Slack, PagerDuty | 1 minute |

### Owner Notifications

Critical violations trigger owner notifications:

```typescript
import { notifyOwner } from "./server/_core/notification";

await notifyOwner({
  title: "Critical SLA Violation: Error Rate",
  content: "Error rate is 15% (threshold: 10%)",
});
```

---

## Part 5: Database Schema Requirements

The system requires these tables (already created):

- `api_usage_logs` - Stores every API request
- `api_quotas` - Stores tenant quota configuration
- `api_quota_usage` - Daily usage tracking
- `api_quota_usage_monthly` - Monthly usage tracking
- `rate_limit_events` - Tracks quota violations
- `pricing_plans` - Available pricing tiers
- `alerts` - Alert records
- `alert_preferences` - User alert preferences

---

## Part 6: Frontend Integration

### Display Rate Limit Headers

In your React components:

```typescript
import { useEffect, useState } from "react";

export function RateLimitInfo() {
  const [rateLimitInfo, setRateLimitInfo] = useState<any>(null);

  useEffect(() => {
    // After API call, check response headers
    fetch("/api/data").then((res) => {
      setRateLimitInfo({
        limit: res.headers.get("X-RateLimit-Limit"),
        remaining: res.headers.get("X-RateLimit-Remaining"),
        reset: res.headers.get("X-RateLimit-Reset"),
        warning: res.headers.get("X-RateLimit-Warning"),
      });
    });
  }, []);

  return (
    <div>
      <p>Requests remaining: {rateLimitInfo?.remaining}</p>
      {rateLimitInfo?.warning && (
        <p className="text-yellow-600">{rateLimitInfo.warning}</p>
      )}
    </div>
  );
}
```

### Handle 429 Responses

```typescript
async function makeApiCall() {
  try {
    const response = await fetch("/api/data");

    if (response.status === 429) {
      const error = await response.json();
      const retryAfter = parseInt(response.headers.get("Retry-After") || "3600");

      console.error(`Rate limited. Retry after ${retryAfter} seconds`);
      console.error(error.message);

      // Show user-friendly message
      showToast(`API quota exceeded. Try again in ${retryAfter / 60} minutes`);

      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("API call failed:", error);
  }
}
```

---

## Part 7: Testing

### Run Tests

```bash
pnpm test -- rateLimitingEnforcement.test.ts
pnpm test -- rateLimiting.test.ts
```

### Manual Testing

1. **Test Daily Quota**
   ```bash
   # Make 1000+ requests in a single day
   for i in {1..1100}; do curl http://localhost:3000/api/data; done
   # Should get 429 on request 1001+
   ```

2. **Test Response Headers**
   ```bash
   curl -i http://localhost:3000/api/data
   # Check for X-RateLimit-* headers
   ```

3. **Test Monitoring**
   ```bash
   # Check logs for monitoring job output
   tail -f .manus-logs/devserver.log | grep ProductionMonitoring
   ```

---

## Part 8: Configuration & Tuning

### Adjust SLA Thresholds

Edit `/server/config/productionMonitoring.ts`:

```typescript
export const PRODUCTION_SLA_THRESHOLDS: SLAThreshold[] = [
  {
    name: "Error Rate",
    metric: "error_rate",
    warning: 3, // Changed from 5%
    critical: 8, // Changed from 10%
    unit: "%",
    description: "...",
  },
  // ... other thresholds
];
```

### Adjust Quota Limits

Edit quota limits in the database:

```sql
UPDATE api_quotas
SET requestsPerDay = 5000, requestsPerMonth = 150000
WHERE tenantId = 1;
```

Or via tRPC:

```typescript
const upgraded = await trpc.rateLimiting.upgradePlan.mutate({
  planType: "professional",
});
```

### Disable Monitoring for Development

```typescript
// In server/index.ts
if (process.env.NODE_ENV !== "production") {
  console.log("Monitoring disabled for non-production environment");
  // Don't call initializeProductionMonitoringJobs()
}
```

---

## Part 9: Troubleshooting

### Middleware Not Logging Requests

**Issue**: API requests aren't being logged to `api_usage_logs`

**Solution**:
1. Verify middleware is initialized before routes
2. Check that `extractContextMiddleware` is extracting tenantId/userId correctly
3. Verify database connection is working

### Alerts Not Being Created

**Issue**: Quota violations aren't creating alerts

**Solution**:
1. Check that `alerts` table exists
2. Verify `createAlert` function is being called
3. Check alert preferences aren't filtering out the alert type

### Monitoring Jobs Not Running

**Issue**: Cron jobs aren't executing

**Solution**:
1. Verify `NODE_ENV` is set to "production" or "staging"
2. Check that `initializeProductionMonitoringJobs()` is called
3. Look for errors in server logs

---

## Part 10: Monitoring Dashboard Integration

The Rate Limiting Dashboard (`/client/src/pages/RateLimitingDashboard.tsx`) displays:

- Current quota status with progress bars
- 30-day usage trend
- Top endpoints by request count
- Current plan details
- Upgrade recommendations

To access the dashboard:

1. Add route in `client/src/App.tsx`:
   ```typescript
   import RateLimitingDashboard from "./pages/RateLimitingDashboard";
   
   <Route path="/admin/rate-limiting" element={<RateLimitingDashboard />} />
   ```

2. Add navigation link:
   ```typescript
   <Link to="/admin/rate-limiting">Rate Limiting</Link>
   ```

---

## Summary

The rate limiting and monitoring system is now fully integrated:

✅ API Gateway middleware logs all requests
✅ Rate limits enforced with 429 responses
✅ Production monitoring tracks SLA compliance
✅ Automated alerts on quota violations
✅ Dashboard displays quota status
✅ Cron jobs run continuous monitoring

For questions or issues, refer to the inline code comments or the test files for usage examples.
