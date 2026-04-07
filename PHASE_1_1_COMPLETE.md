# Phase 1.1: Alert System - Complete Implementation Guide

## Overview

Phase 1.1 implements a comprehensive, production-ready alert system for LendAutomate with real-time WebSocket broadcasting, user preferences, analytics integration, and email digest delivery.

## Components Implemented

### 1. Alert Persistence & Database (Phase 1.1.1)
**Files**: 
- `drizzle/schema.ts` - Database tables
- `server/alerts.ts` - Database helpers
- `server/routers/alerts.ts` - tRPC procedures

**Features**:
- ✅ `alerts` table with full schema
- ✅ `alert_preferences` table with user settings
- ✅ `alert_history` table for audit trail
- ✅ 9 database helper functions
- ✅ 11 tRPC procedures
- ✅ 40+ unit tests

### 2. Server-Side Broadcasting (Phase 1.1.2)
**Files**:
- `server/_core/alertBroadcaster.ts` - Broadcasting service
- `server/_core/alertWebSocketHandlers.ts` - WebSocket handlers
- `server/alertBroadcaster.test.ts` - Integration tests

**Features**:
- ✅ Real-time WebSocket alert delivery
- ✅ Client connection management
- ✅ Alert filtering based on user preferences
- ✅ Multi-tenant isolation
- ✅ Event emitter for monitoring
- ✅ Connection statistics

### 3. Alert Preferences UI (Phase 1.1.3)
**Files**:
- `client/src/pages/AlertPreferences.tsx` - React component

**Features**:
- ✅ Alert type selection (10 types)
- ✅ Severity level filtering
- ✅ Notification channel configuration (in-app, email, Slack)
- ✅ Quiet hours scheduling
- ✅ Do-Not-Disturb toggle
- ✅ Digest frequency selection
- ✅ Responsive tabbed interface

### 4. Analytics Integration (Phase 1.1.4)
**Files**:
- `server/services/alertTriggers.ts` - API analytics triggers
- `server/services/integrationAlertTriggers.ts` - Integration status triggers

**Features**:
- ✅ High error rate detection
- ✅ Slow response time detection
- ✅ Rate limit approaching detection
- ✅ API degradation detection
- ✅ Integration sync failure detection
- ✅ Integration health degradation detection
- ✅ Integration connection error detection
- ✅ Integration sync lag detection

### 5. Email Digest Service (Phase 1.1.5)
**Files**:
- `server/services/alertDigestService.ts` - Digest email service
- `server/jobs/alertJobs.ts` - Cron job scheduler
- `server/routes/alertUnsubscribe.ts` - Unsubscribe handler

**Features**:
- ✅ Daily/weekly digest emails via Resend
- ✅ HTML-formatted alert summaries
- ✅ Signed one-click unsubscribe links
- ✅ Cron jobs for automated delivery
- ✅ Unsubscribe token verification
- ✅ Multi-tenant support

## Integration Checklist

### Step 1: Initialize Socket.IO in Express Server

In your main Express setup file (e.g., `server/index.ts`):

```typescript
import { Server } from "socket.io";
import { initializeAlertWebSocketHandlers } from "./server/_core/alertWebSocketHandlers";
import { initializeAlertJobs } from "./server/jobs/alertJobs";

// Create HTTP server with Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: process.env.VITE_FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  },
});

// Initialize alert handlers
initializeAlertWebSocketHandlers(io);
initializeAlertJobs();
```

### Step 2: Register Alert Routes

```typescript
import alertUnsubscribeRouter from "./server/routes/alertUnsubscribe";

app.use("/api/alerts", alertUnsubscribeRouter);
```

### Step 3: Add Alert Preferences Page to Navigation

In `client/src/App.tsx`:

```typescript
import { AlertPreferences } from "@/pages/AlertPreferences";

// Add to routes
<Route path="/admin/alert-preferences" element={<AlertPreferences />} />

// Add to sidebar navigation
<Link to="/admin/alert-preferences">Alert Preferences</Link>
```

### Step 4: Frontend WebSocket Setup

In your main app component or layout:

```typescript
import { useEffect } from "react";
import { io } from "socket.io-client";
import { useAuth } from "@/lib/auth";

export function AlertListener() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const socket = io(window.location.origin, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    socket.emit("alerts:subscribe", {
      userId: user.id,
      tenantId: user.tenantId,
    });

    socket.on("alerts:new", (alert) => {
      // Handle new alert
      toast.error(alert.title, { description: alert.message });
    });

    return () => {
      socket.emit("alerts:unsubscribe");
      socket.disconnect();
    };
  }, [user]);

  return null;
}
```

### Step 5: Trigger Alerts from Services

Example: Create alert when error rate exceeds threshold

```typescript
import { checkHighErrorRate } from "./server/services/alertTriggers";

// In your monitoring job or API handler
await checkHighErrorRate(tenantId, userId);
```

## Database Schema

### alerts table
```sql
CREATE TABLE alerts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  userId INT NOT NULL,
  type VARCHAR(50) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical'),
  title VARCHAR(255) NOT NULL,
  message TEXT,
  resolved BOOLEAN DEFAULT FALSE,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolvedAt DATETIME,
  resolvedBy INT,
  resolutionNotes TEXT,
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (userId) REFERENCES users(id)
);
```

### alert_preferences table
```sql
CREATE TABLE alert_preferences (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  userId INT NOT NULL,
  enabledAlertTypes JSON,
  enabledSeverities JSON,
  inAppNotifications BOOLEAN DEFAULT TRUE,
  emailNotifications BOOLEAN DEFAULT TRUE,
  slackNotifications BOOLEAN DEFAULT FALSE,
  slackWebhookUrl VARCHAR(500),
  digestFrequency ENUM('off', 'daily', 'weekly') DEFAULT 'daily',
  quietHoursStart TIME,
  quietHoursEnd TIME,
  quietHoursTimezone VARCHAR(50),
  dndEnabled BOOLEAN DEFAULT FALSE,
  dndUntil DATETIME,
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (userId) REFERENCES users(id)
);
```

## Alert Types

| Type | Severity | Trigger |
|------|----------|---------|
| error_rate | High/Critical | Error rate > 5% |
| response_time | Medium/High | Avg response > 5s |
| sync_failed | High/Critical | Integration sync fails |
| rate_limit | High/Critical | API usage > 80% |
| api_degradation | High/Critical | Availability < 95% |
| integration_error | High/Critical | Integration connection fails |
| database_error | Critical | Database connection fails |
| payment_failed | Critical | Payment processing fails |
| compliance_issue | High | Compliance check fails |
| security_alert | Critical | Security event detected |

## Cron Jobs

| Job | Schedule | Purpose |
|-----|----------|---------|
| API Analytics Check | Every 5 minutes | Check error rates, response times |
| Integration Status Check | Every 10 minutes | Check integration health |
| Daily Digest | 8 AM UTC | Send daily alert digests |
| Weekly Digest | Monday 8 AM UTC | Send weekly alert digests |

## Testing

Run the test suites:

```bash
# Unit tests for alert management
pnpm test -- server/alerts.test.ts --run

# Integration tests for broadcasting
pnpm test -- server/alertBroadcaster.test.ts --run
```

## Monitoring

Check alert system health:

```typescript
import { alertBroadcaster } from "./server/_core/alertBroadcaster";

const stats = alertBroadcaster.getStats();
console.log(`Connected clients: ${stats.totalConnections}`);
console.log(`Connections by tenant:`, stats.connectionsByTenant);
```

## Security Considerations

- ✅ Multi-tenant isolation enforced
- ✅ User preferences prevent unwanted alerts
- ✅ Unsubscribe tokens are cryptographically signed
- ✅ WebSocket connections require valid user context
- ✅ Alert history provides audit trail
- ✅ Sensitive data not stored in preferences

## Performance Optimization

- Alert filtering happens per-client (no unnecessary broadcasts)
- Connection management is O(1)
- Broadcasting is O(n) where n = connected clients in tenant
- Preference lookups cached in database
- Digest emails batched by frequency

## Next Steps

1. **Test the system** - Run all test suites and verify WebSocket connections
2. **Configure alert thresholds** - Adjust error rate, response time limits per tenant
3. **Monitor in production** - Track alert delivery and user engagement
4. **Iterate based on feedback** - Refine alert types and triggers based on user feedback

## Support

For issues or questions:
1. Check logs in `server/_core/alertBroadcaster.ts` for connection issues
2. Verify Resend API key is configured in environment
3. Check WebSocket connection in browser DevTools
4. Review alert preferences UI for user configuration issues

---

**Status**: ✅ Phase 1.1 Complete - Ready for Phase 1.2
