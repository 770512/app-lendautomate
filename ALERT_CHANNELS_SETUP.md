# Alert Channels Setup Guide

## Overview

This guide explains how to configure Slack, PagerDuty, and Email alert channels for LendAutomate's production monitoring system.

---

## Part 1: Slack Integration

### Step 1: Create a Slack Workspace Webhook

1. Go to [Slack API Apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Name your app: "LendAutomate Alerts"
4. Select your workspace
5. In the left sidebar, click "Incoming Webhooks"
6. Toggle "Activate Incoming Webhooks" to ON
7. Click "Add New Webhook to Workspace"
8. Select the channel where alerts should be posted (e.g., #alerts)
9. Click "Allow"
10. Copy the Webhook URL

### Step 2: Configure Environment Variables

Add these to your `.env` file or deployment configuration:

```bash
# Slack Webhook URL for alert routing
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL

# Optional: Specify the Slack channel (overrides the default channel set in webhook)
SLACK_ALERT_CHANNEL=#alerts
```

### Step 3: Test Slack Integration

Run the test command:

```bash
curl -X POST https://hooks.slack.com/services/YOUR/WEBHOOK/URL \
  -H 'Content-type: application/json' \
  -d '{
    "text":"Test alert from LendAutomate",
    "attachments":[{
      "color":"#ff9900",
      "title":"Test Alert",
      "text":"This is a test alert"
    }]
  }'
```

You should see the message appear in your Slack channel.

---

## Part 2: PagerDuty Integration

### Step 1: Create a PagerDuty Integration

1. Log in to [PagerDuty](https://www.pagerduty.com/)
2. Go to "Services" → Create a new service
3. Name: "LendAutomate Monitoring"
4. Escalation Policy: Select your team's escalation policy
5. Alert Creation: "Create alerts and incidents"
6. In "Integrations", click "Add an integration"
7. Select "Events API v2"
8. Copy the "Integration Key"

### Step 2: Configure Environment Variables

Add these to your `.env` file:

```bash
# PagerDuty Integration Key for event routing
PAGERDUTY_INTEGRATION_KEY=YOUR_INTEGRATION_KEY_HERE
```

### Step 3: Test PagerDuty Integration

```bash
curl -X POST https://events.pagerduty.com/v2/enqueue \
  -H 'Content-Type: application/json' \
  -d '{
    "routing_key": "YOUR_INTEGRATION_KEY",
    "event_action": "trigger",
    "dedup_key": "test-alert-001",
    "payload": {
      "summary": "Test alert from LendAutomate",
      "severity": "warning",
      "source": "LendAutomate Monitoring",
      "custom_details": {
        "message": "This is a test alert"
      }
    }
  }'
```

You should see an incident created in PagerDuty.

---

## Part 3: Email Integration

### Step 1: Configure Email Recipients

Add these to your `.env` file:

```bash
# Comma-separated list of email addresses for alerts
ALERT_EMAIL_RECIPIENTS=alerts@company.com,ops@company.com,devops@company.com
```

### Step 2: Verify Email Service

The system uses the existing email service configured in your application. Ensure you have:

- `RESEND_API_KEY` configured (for Resend email service)
- Or alternative email service credentials configured

### Step 3: Test Email Integration

The email service will automatically send alerts when configured.

---

## Part 4: Alert Channel Routing

### Severity-Based Routing

Alerts are automatically routed based on severity level:

| Severity | Channels | Escalation |
|----------|----------|-----------|
| INFO | Email | None |
| WARNING | Email, Slack | 15 minutes |
| CRITICAL | Email, Slack, PagerDuty | 5 minutes |
| EMERGENCY | Email, Slack, PagerDuty | 1 minute |

### Example Alert Routing

```typescript
import { routeAlert, AlertMessage } from "./server/services/alertChannelService";
import { AlertSeverity } from "./server/config/productionMonitoring";

const alert: AlertMessage = {
  title: "High Error Rate Detected",
  message: "Error rate is 15% (threshold: 10%)",
  severity: AlertSeverity.CRITICAL,
  timestamp: new Date(),
  tenantId: 1,
  metric: "error_rate",
  currentValue: 15,
  threshold: 10,
};

// Routes to: Email, Slack, PagerDuty
await routeAlert(alert);
```

---

## Part 5: Validate Configuration

### Check Alert Channel Configuration

Run this in your server code:

```typescript
import { validateAlertChannelConfig } from "./server/services/alertChannelService";

const validation = validateAlertChannelConfig();

if (!validation.valid) {
  console.error("Alert channel configuration errors:", validation.errors);
}

if (validation.warnings.length > 0) {
  console.warn("Alert channel warnings:", validation.warnings);
}
```

### Test All Channels

```typescript
import { testAlertChannels } from "./server/services/alertChannelService";

const results = await testAlertChannels();

console.log("Slack:", results.slack ? "✓ OK" : "✗ Failed");
console.log("PagerDuty:", results.pagerduty ? "✓ OK" : "✗ Failed");
console.log("Email:", results.email ? "✓ OK" : "✗ Failed");
```

---

## Part 6: Production Deployment

### Environment Variables Checklist

Before deploying to production, ensure these environment variables are set:

- [ ] `SLACK_WEBHOOK_URL` (if using Slack)
- [ ] `SLACK_ALERT_CHANNEL` (optional, defaults to #alerts)
- [ ] `PAGERDUTY_INTEGRATION_KEY` (if using PagerDuty)
- [ ] `ALERT_EMAIL_RECIPIENTS` (if using Email)
- [ ] `NODE_ENV=production` (to enable monitoring jobs)

### Deployment Steps

1. **Set Environment Variables**
   ```bash
   export SLACK_WEBHOOK_URL="https://hooks.slack.com/services/..."
   export PAGERDUTY_INTEGRATION_KEY="..."
   export ALERT_EMAIL_RECIPIENTS="alerts@company.com"
   export NODE_ENV=production
   ```

2. **Restart Server**
   ```bash
   npm run build
   npm start
   ```

3. **Verify Monitoring Jobs**
   ```bash
   # Check logs for:
   # [ProductionMonitoring] Jobs initialized for production environment
   # [APIGateway] Middleware initialized for request logging and rate limiting
   ```

4. **Test Alert Delivery**
   - Trigger a test alert
   - Verify it appears in Slack, PagerDuty, and email
   - Check response times and delivery latency

---

## Part 7: Troubleshooting

### Slack Alerts Not Delivering

**Issue**: Alerts not appearing in Slack

**Solution**:
1. Verify `SLACK_WEBHOOK_URL` is correct
2. Check webhook URL hasn't expired (regenerate if needed)
3. Verify channel exists and bot has permission to post
4. Check server logs for Slack API errors

### PagerDuty Alerts Not Creating Incidents

**Issue**: Incidents not appearing in PagerDuty

**Solution**:
1. Verify `PAGERDUTY_INTEGRATION_KEY` is correct
2. Check PagerDuty service is active
3. Verify escalation policy is configured
4. Check PagerDuty API status
5. Look for dedup_key conflicts (same alert within 1 minute)

### Email Alerts Not Sending

**Issue**: Emails not received

**Solution**:
1. Verify `ALERT_EMAIL_RECIPIENTS` is set correctly
2. Check email service credentials (Resend API key)
3. Verify email addresses are correct
4. Check spam/junk folder
5. Review email service logs for delivery failures

### Monitoring Jobs Not Running

**Issue**: SLA checks not executing

**Solution**:
1. Verify `NODE_ENV=production` or `NODE_ENV=staging`
2. Check server logs for job initialization messages
3. Verify cron job syntax is valid
4. Check database connection is working
5. Review server logs for job execution errors

---

## Part 8: Monitoring Alert Delivery

### Check Alert Channel Health

```typescript
import { getAlertChannelConfig, validateAlertChannelConfig } from "./server/services/alertChannelService";

// Get current configuration
const config = getAlertChannelConfig();
console.log("Slack enabled:", config.slack?.enabled);
console.log("PagerDuty enabled:", config.pagerduty?.enabled);
console.log("Email enabled:", config.email?.enabled);

// Validate configuration
const validation = validateAlertChannelConfig();
console.log("Configuration valid:", validation.valid);
```

### Monitor Alert Delivery Latency

The system tracks alert delivery latency as a metric:

```typescript
import { generateSLAComplianceReport } from "./server/services/productionMonitoringService";

const report = await generateSLAComplianceReport(tenantId, "production");

// Find alert latency metric
const alertLatency = report.metrics.find(m => m.metric === "alert_latency");
console.log(`Alert delivery latency: ${alertLatency?.value}ms`);
```

---

## Part 9: Best Practices

### Alert Fatigue Prevention

1. **Set Conservative Thresholds**: Start with high thresholds to avoid false positives
2. **Use Quiet Hours**: Configure quiet hours in alert preferences to avoid nighttime alerts
3. **Implement Deduplication**: PagerDuty automatically deduplicates alerts within 1 minute
4. **Monitor Alert Volume**: Track number of alerts per day to identify trends

### Alert Response Workflow

1. **Immediate Response** (CRITICAL/EMERGENCY)
   - On-call engineer responds within 5 minutes
   - Investigate root cause
   - Implement fix or mitigation

2. **Timely Response** (WARNING)
   - Team reviews within 15 minutes
   - Assess impact and priority
   - Schedule fix if needed

3. **Scheduled Review** (INFO)
   - Daily digest email
   - Review trends and patterns
   - Plan preventive actions

---

## Summary

Alert channels are now fully configured and integrated:

✅ Slack webhook configured for real-time notifications
✅ PagerDuty integration for incident management
✅ Email alerts for audit trail
✅ Severity-based routing with escalation
✅ Production monitoring jobs active
✅ SLA compliance tracking enabled

For questions or issues, refer to the troubleshooting section or check server logs for detailed error messages.
