# Alert System Integration Guide

## Overview

The alert system consists of three main components:

1. **Alert Persistence** (`server/alerts.ts`) - Database operations for alerts
2. **Alert Broadcasting** (`server/_core/alertBroadcaster.ts`) - Real-time WebSocket delivery
3. **WebSocket Handlers** (`server/_core/alertWebSocketHandlers.ts`) - Socket.IO integration

## Integration Steps

### 1. Initialize Socket.IO in Express Server

In your `server/index.ts` or main Express setup file:

```typescript
import { Server } from "socket.io";
import { initializeAlertWebSocketHandlers } from "./server/_core/alertWebSocketHandlers";

// Create Express app and HTTP server
const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: process.env.VITE_FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  },
});

// Initialize alert WebSocket handlers
initializeAlertWebSocketHandlers(io);

// Start server
httpServer.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
```

### 2. Create Alerts from Backend Services

When you need to create an alert (e.g., from API analytics, integration monitoring):

```typescript
import { createAlert } from "./server/alerts";
import { broadcastAlertViaWebSocket } from "./server/_core/alertWebSocketHandlers";

// Create the alert in the database
const alert = await createAlert({
  tenantId: 1,
  userId: 1,
  type: "error_rate",
  severity: "high",
  title: "High Error Rate Detected",
  message: "Error rate exceeded 5% threshold",
});

// Broadcast it to connected clients
await broadcastAlertViaWebSocket({
  id: alert.id,
  tenantId: alert.tenantId,
  userId: alert.userId,
  type: alert.type,
  severity: alert.severity,
  title: alert.title,
  message: alert.message,
  timestamp: alert.timestamp,
  resolved: alert.resolved,
});
```

### 3. Frontend Client Setup

In your React component:

```typescript
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

export function AlertListener() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    // Connect to WebSocket
    const socket = io(window.location.origin, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    // Subscribe to alerts
    socket.emit("alerts:subscribe", {
      userId: user.id,
      tenantId: user.tenantId,
    });

    // Listen for new alerts
    socket.on("alerts:new", (alert: Alert) => {
      setAlerts((prev) => [alert, ...prev]);
      // Show toast notification
      toast.error(alert.title, { description: alert.message });
    });

    // Listen for subscription confirmation
    socket.on("alerts:subscribed", (data) => {
      console.log("Subscribed to alerts:", data);
    });

    // Listen for connection stats
    socket.on("alerts:stats", (stats) => {
      console.log("Alert connection stats:", stats);
    });

    // Health check
    const healthCheckInterval = setInterval(() => {
      socket.emit("alerts:ping", () => {
        console.log("Alert connection healthy");
      });
    }, 30000); // Every 30 seconds

    // Cleanup
    return () => {
      clearInterval(healthCheckInterval);
      socket.emit("alerts:unsubscribe");
      socket.disconnect();
    };
  }, [user]);

  return null; // This is a listener component, no UI
}
```

### 4. Trigger Alerts from Cron Jobs

Example: Monitoring API response times

```typescript
import cron from "node-cron";
import { createAlert } from "./server/alerts";
import { broadcastAlertViaWebSocket } from "./server/_core/alertWebSocketHandlers";

// Run every 5 minutes
cron.schedule("*/5 * * * *", async () => {
  const avgResponseTime = await getAverageResponseTime();

  if (avgResponseTime > 5000) {
    // Response time exceeds 5 seconds
    const alert = await createAlert({
      tenantId: 1,
      userId: 1,
      type: "response_time",
      severity: "high",
      title: "Slow Response Time",
      message: `Average response time: ${avgResponseTime}ms`,
    });

    await broadcastAlertViaWebSocket({
      id: alert.id,
      tenantId: alert.tenantId,
      userId: alert.userId,
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      timestamp: alert.timestamp,
      resolved: alert.resolved,
    });
  }
});
```

## Alert Types

Common alert types to use:

- `error_rate` - High error rate detected
- `response_time` - Slow response times
- `sync_failed` - Data sync operation failed
- `rate_limit` - API rate limit approaching
- `api_degradation` - API service degradation
- `integration_error` - Third-party integration error
- `database_error` - Database connection error
- `payment_failed` - Payment processing failed
- `compliance_issue` - Compliance check failed
- `security_alert` - Security-related alert

## Severity Levels

- `low` - Informational, no immediate action needed
- `medium` - Should be reviewed soon
- `high` - Requires attention
- `critical` - Requires immediate action

## User Preferences

Users can configure:

- **Enabled Alert Types** - Which types of alerts to receive
- **Enabled Severities** - Minimum severity level to receive
- **Notification Channels**:
  - In-app notifications
  - Email notifications
  - Slack notifications
- **Quiet Hours** - Time range to suppress alerts
- **Do-Not-Disturb** - Temporary suppression with expiry
- **Digest Frequency** - Daily/weekly digest or off

## Broadcasting Patterns

### Broadcast to All Users in Tenant

```typescript
await broadcastAlertToTenantViaWebSocket(tenantId, alert);
```

### Broadcast to Specific User

```typescript
await broadcastAlertToUserViaWebSocket(userId, tenantId, alert);
```

### Broadcast to All Connected Clients

```typescript
await broadcastAlertViaWebSocket(alert);
```

## Monitoring

Check connection statistics:

```typescript
const stats = alertBroadcaster.getStats();
console.log(`Total connections: ${stats.totalConnections}`);
console.log(`Connections by tenant:`, stats.connectionsByTenant);
console.log(`Connections by user:`, stats.connectionsByUser);
```

## Error Handling

The system gracefully handles:

- Client disconnections
- Callback errors
- Preference lookup failures
- Multi-tenant isolation

All errors are logged to console for debugging.

## Testing

Run the test suite:

```bash
pnpm test -- server/alerts.test.ts --run
pnpm test -- server/alertBroadcaster.test.ts --run
```

## Performance Considerations

- Alerts are filtered per-client based on preferences (no unnecessary broadcasts)
- Connection management is O(1) for registration/unregistration
- Broadcasting is O(n) where n = number of connected clients in the tenant
- Preference lookups are cached in the database

## Security

- All operations are multi-tenant isolated
- User preferences prevent unwanted alert delivery
- WebSocket connections require valid user context
- Alert history provides audit trail
