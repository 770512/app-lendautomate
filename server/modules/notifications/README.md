# Notifications Module

A self-contained, production-ready notification system for Lend Automate with support for multiple channels (in-app, email, SMS), real-time delivery, retry logic, and comprehensive admin monitoring.

## Module Structure

```
server/modules/notifications/
├── README.md                          # This file
├── index.ts                           # Module exports
├── types.ts                           # TypeScript interfaces
├── config.ts                          # Configuration and constants
├── core/
│   ├── notificationEngine.ts          # Core notification creation and delivery
│   ├── preferenceEngine.ts            # User preference enforcement
│   └── retryEngine.ts                 # Retry logic with exponential backoff
├── channels/
│   ├── inAppChannel.ts                # In-app notification delivery
│   ├── emailChannel.ts                # Email digest delivery via Resend
│   ├── smsChannel.ts                  # SMS delivery via Twilio (future)
│   └── webSocketChannel.ts            # Real-time WebSocket delivery
├── database/
│   ├── queries.ts                     # Database query helpers
│   ├── schema.ts                      # Notification-related schema
│   └── migrations.ts                  # Database migrations
├── admin/
│   ├── metricsEngine.ts               # Metrics and monitoring
│   ├── dashboardQueries.ts            # Admin dashboard queries
│   └── exportService.ts               # CSV export and reporting
├── email/
│   ├── templates.ts                   # Email HTML/text templates
│   ├── resendService.ts               # Resend API integration
│   └── digestScheduler.ts             # Scheduled digest sending
├── routers/
│   ├── notificationRouter.ts          # Main notification tRPC router
│   ├── emailDigestRouter.ts           # Email digest tRPC router
│   ├── preferencesRouter.ts           # User preferences tRPC router
│   ├── adminRouter.ts                 # Admin metrics tRPC router
│   └── index.ts                       # Router exports
├── hooks/
│   ├── useNotifications.ts            # React hook for notifications
│   └── useNotificationWebSocket.ts    # React hook for real-time updates
├── utils/
│   ├── validators.ts                  # Input validation
│   ├── formatters.ts                  # Data formatting helpers
│   └── logger.ts                      # Logging utilities
└── tests/
    ├── notificationEngine.test.ts
    ├── emailChannel.test.ts
    ├── retryEngine.test.ts
    ├── preferenceEngine.test.ts
    ├── metricsEngine.test.ts
    └── integration.test.ts
```

## Key Features

### 1. Multi-Channel Delivery
- **In-App**: Real-time notifications with badge counts and grouping
- **Email**: Scheduled digests (daily/weekly) with HTML templates
- **SMS**: High-priority alerts (future)
- **WebSocket**: Real-time push across multiple tabs/devices

### 2. User Preferences
- Channel selection (email, SMS, in-app, push)
- Digest frequency (immediate, daily, weekly, disabled)
- Notification type filtering (compliance, payment, system, messages)
- Quiet hours and snooze functionality

### 3. Reliability
- Exponential backoff retry logic (1s → 5s → 30s)
- Delivery status tracking and audit trail
- Bounce handling and email validation
- Fallback mechanisms for failed deliveries

### 4. Admin Monitoring
- Real-time delivery metrics (sent, delivered, failed)
- System health status (WebSocket, database, email service)
- Failure analysis and trend detection
- CSV export for compliance reporting

### 5. Performance
- Batch email sending
- Efficient database queries with indexing
- Cron job scheduling for digests
- WebSocket connection pooling

## Usage

### Creating Notifications

```typescript
import { notificationEngine } from '@/server/modules/notifications';

// Create a notification
await notificationEngine.createNotification({
  userId: 'user-123',
  tenantId: 'tenant-456',
  title: 'Compliance Alert',
  description: 'Document XYZ requires review',
  type: 'compliance',
  priority: 'high',
  data: { documentId: 'doc-789' }
});
```

### Sending Email Digests

```typescript
import { emailDigestService } from '@/server/modules/notifications';

// Send test digest
await emailDigestService.sendTestDigest(userId, tenantId);

// Send scheduled digests
await emailDigestService.sendScheduledDigests('daily');
```

### Managing User Preferences

```typescript
import { preferenceEngine } from '@/server/modules/notifications';

// Update preferences
await preferenceEngine.updatePreferences(userId, {
  emailDigestEnabled: true,
  emailDigestFrequency: 'daily',
  emailDigestTime: '09:00',
  notificationTypes: ['compliance', 'payment']
});
```

### Monitoring Metrics

```typescript
import { metricsEngine } from '@/server/modules/notifications';

// Get delivery metrics
const metrics = await metricsEngine.getDeliveryMetrics({
  startDate: Date.now() - 7 * 24 * 60 * 60 * 1000,
  endDate: Date.now()
});

// Get system health
const health = await metricsEngine.getSystemHealth();
```

## Configuration

### Environment Variables

```env
# Resend Email Service
RESEND_API_KEY=re_xxxxx

# Twilio SMS (future)
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_PHONE_NUMBER=+1234567890

# WebSocket
WEBSOCKET_URL=ws://localhost:3000

# Email Configuration
EMAIL_FROM=notifications@lendautomate.com
EMAIL_REPLY_TO=support@lendautomate.com
```

### Feature Flags

```typescript
// server/modules/notifications/config.ts
export const NOTIFICATION_CONFIG = {
  // Channels
  channels: {
    inApp: true,
    email: true,
    sms: false,  // Disabled until Twilio integration
    webSocket: true
  },
  
  // Retry Logic
  retry: {
    maxAttempts: 3,
    backoffDelays: [1000, 5000, 30000], // ms
    retryableErrors: ['NETWORK_ERROR', 'TIMEOUT']
  },
  
  // Email Digest
  emailDigest: {
    enabled: true,
    batchSize: 100,
    maxNotificationsPerDigest: 50
  },
  
  // Metrics
  metrics: {
    trackingEnabled: true,
    retentionDays: 90
  }
};
```

## Database Schema

The module uses the following tables:

- `lenderNotifications` - Core notification records
- `lenderNotificationDigestPrefs` - User preferences
- `notificationDeliveryLog` - Delivery attempt tracking
- `notificationMetrics` - Aggregated metrics

See `database/schema.ts` for full schema definition.

## API Endpoints (tRPC)

### Notification Router
- `notification.getNotifications()` - Fetch user notifications
- `notification.markAsRead(id)` - Mark notification as read
- `notification.markAllAsRead()` - Mark all as read
- `notification.archive(id)` - Archive notification
- `notification.delete(id)` - Delete notification

### Email Digest Router
- `emailDigest.sendTestDigest()` - Send test digest
- `emailDigest.sendDigestForUser(userId, type)` - Send digest for user
- `emailDigest.sendScheduledDigests(type)` - Send all scheduled digests (admin)
- `emailDigest.getStatistics(days)` - Get digest statistics

### Preferences Router
- `preferences.getPreferences()` - Get user preferences
- `preferences.updatePreferences(data)` - Update preferences
- `preferences.getNotificationTypes()` - Get available types

### Admin Router
- `admin.getDeliveryMetrics(range)` - Get delivery metrics
- `admin.getSystemHealth()` - Get system health status
- `admin.getFailureAnalysis()` - Get failure analysis
- `admin.exportMetricsCSV()` - Export metrics as CSV

## Testing

Run tests with:

```bash
pnpm test server/modules/notifications
```

Test coverage includes:
- Unit tests for each engine (notification, email, retry, preference)
- Integration tests for end-to-end flows
- Performance tests for batch operations
- Mock tests for external services (Resend, Twilio)

## Deployment

### Pre-Deployment Checklist
- [ ] All tests passing (120+ unit tests)
- [ ] Email service configured (RESEND_API_KEY set)
- [ ] Database migrations applied
- [ ] Admin dashboard tested
- [ ] Staging deployment verified
- [ ] Monitoring and alerts configured

### Deployment Steps
1. Run database migrations: `pnpm drizzle-kit generate && pnpm drizzle-kit migrate`
2. Deploy code to staging
3. Run smoke tests
4. Deploy to production
5. Monitor metrics for 24 hours

## Monitoring & Alerts

The module includes built-in monitoring for:
- Email delivery failures
- Retry success rate drops
- Bounce rate spikes
- WebSocket connection issues
- Database query performance

Configure alerts in `admin/monitoring.ts`.

## Future Enhancements

- [ ] SMS integration via Twilio
- [ ] Push notifications for mobile apps
- [ ] Notification webhooks for third-party systems
- [ ] Advanced scheduling (timezone-aware, recurring)
- [ ] A/B testing for email templates
- [ ] Machine learning for optimal send times
- [ ] Notification templates with dynamic variables

## Support

For issues or questions about the notification module:
1. Check the test files for usage examples
2. Review the API documentation in `routers/`
3. Check logs in `.manus-logs/`
4. Contact the development team

## License

Part of Lend Automate - Private Lending Platform
