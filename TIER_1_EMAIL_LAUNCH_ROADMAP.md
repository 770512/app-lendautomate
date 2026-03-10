# Tier 1 Implementation Roadmap: Email Digest Launch
**Target:** Production-ready email digest system with retry logic and preference enforcement  
**Timeline:** 3-4 days  
**Effort:** Medium (2-3 developers)

---

## Phase 1: Email Digest Integration with Resend API (1 Day)

### Objectives
- Connect Resend API for actual email sending
- Build HTML/text email templates
- Implement digest scheduling and sending
- Add bounce handling and delivery tracking

### Tasks

#### 1.1 Setup Resend Integration
- [ ] Add `resend` npm package to dependencies
- [ ] Store `RESEND_API_KEY` in environment (already available in template)
- [ ] Create `server/email/resend.ts` helper with send functions
- [ ] Implement error handling and retry on transient failures

#### 1.2 Build Email Templates
- [ ] Create `server/email/templates/digestEmail.ts` with HTML template
- [ ] Add text fallback for email clients without HTML support
- [ ] Include notification grouping in email (Compliance, Payments, System, Messages)
- [ ] Add unsubscribe link and preference management link
- [ ] Style with brand colors and responsive design

#### 1.3 Implement Digest Sending
- [ ] Update `emailDigest.db.ts` to use Resend API
- [ ] Create `sendNotificationDigest` procedure that actually sends email
- [ ] Add delivery status tracking (sent, bounced, failed)
- [ ] Implement cron job for scheduled digest delivery
- [ ] Add logging for audit trail

#### 1.4 Add Bounce Handling
- [ ] Track bounced email addresses
- [ ] Auto-disable email notifications for hard bounces
- [ ] Alert admins of bounce spikes
- [ ] Create bounce management UI (optional for v1)

### Files to Create/Modify
```
server/email/resend.ts (NEW)
server/email/templates/digestEmail.ts (NEW)
server/emailDigest.db.ts (MODIFY)
server/routers/emailDigest.ts (MODIFY)
drizzle/schema.ts (MODIFY - add bounce tracking)
```

### Success Criteria
- [ ] Test digest email sends successfully via Resend
- [ ] Email contains all notifications grouped by type
- [ ] Unsubscribe link works and disables email notifications
- [ ] Bounce handling prevents re-sending to invalid addresses
- [ ] Cron job runs on schedule and sends digests

---

## Phase 2: Notification Retry Logic (1 Day)

### Objectives
- Implement exponential backoff for failed notifications
- Track delivery attempts and failures
- Auto-retry failed notifications up to 3 times
- Improve overall delivery rate from ~90% to ~99%

### Tasks

#### 2.1 Add Retry Tracking to Database
- [ ] Add `notificationDeliveryLog` table to schema
  - `id`, `notificationId`, `attempt`, `status`, `error`, `nextRetryAt`, `createdAt`
- [ ] Add `deliveryAttempts` and `lastAttemptAt` columns to `lenderNotifications`
- [ ] Create migration SQL

#### 2.2 Implement Retry Logic
- [ ] Create `server/notifications/retryEngine.ts` with retry logic
- [ ] Implement exponential backoff (1s, 5s, 30s delays)
- [ ] Track delivery attempts in database
- [ ] Create retry cron job that runs every minute
- [ ] Add max retry limit (3 attempts)

#### 2.3 Update Notification Creation
- [ ] Modify notification creation to log initial attempt
- [ ] Add error handling that doesn't throw on delivery failure
- [ ] Queue failed notifications for retry instead of failing silently
- [ ] Add metrics for retry success rate

#### 2.4 Add Monitoring
- [ ] Create `getRetryMetrics` procedure for admin dashboard
- [ ] Track retry success rate (% of retries that succeed)
- [ ] Alert admins if retry success rate drops below 80%
- [ ] Log all retry attempts for audit trail

### Files to Create/Modify
```
server/notifications/retryEngine.ts (NEW)
drizzle/schema.ts (MODIFY - add retry tracking)
server/notifications.db.ts (MODIFY)
server/routers/notificationCenter.ts (MODIFY)
server/adminMetrics.db.ts (MODIFY - add retry metrics)
```

### Success Criteria
- [ ] Failed notifications are retried automatically
- [ ] Exponential backoff prevents overwhelming the system
- [ ] Max 3 retry attempts per notification
- [ ] Retry metrics visible in admin dashboard
- [ ] Delivery rate improves to 95%+ (measured over 24 hours)

---

## Phase 3: User Preference Enforcement (1 Day)

### Objectives
- Respect user notification preferences when creating notifications
- Prevent sending to disabled channels
- Add preference validation on notification creation
- Improve user trust and satisfaction

### Tasks

#### 3.1 Validate Preferences on Creation
- [ ] Modify notification creation procedures to check user preferences
- [ ] Skip email notification if user has email disabled
- [ ] Skip SMS notification if user has SMS disabled
- [ ] Skip in-app notification if user has in-app disabled
- [ ] Log preference checks for audit trail

#### 3.2 Add Preference Enforcement Middleware
- [ ] Create `enforceNotificationPreferences` middleware
- [ ] Check user's `lender_notification_digest_prefs` before sending
- [ ] Check notification type preferences (compliance, payment, system, message)
- [ ] Check digest frequency (immediate, daily, weekly, disabled)

#### 3.3 Update Notification Procedures
- [ ] Modify `createNotification` to enforce preferences
- [ ] Modify `sendNotificationDigest` to respect email preference
- [ ] Modify WebSocket broadcast to respect in-app preference
- [ ] Add logging when notifications are skipped due to preferences

#### 3.4 Add Preference Audit Trail
- [ ] Log all preference changes with timestamp and user
- [ ] Track when notifications are skipped due to preferences
- [ ] Create audit report for compliance
- [ ] Add preference history to user profile (optional)

### Files to Create/Modify
```
server/notifications/preferenceEnforcement.ts (NEW)
server/notifications.db.ts (MODIFY)
server/routers/notificationCenter.ts (MODIFY)
server/emailDigest.ts (MODIFY)
drizzle/schema.ts (MODIFY - add preference audit log)
```

### Success Criteria
- [ ] Notifications respect user preferences
- [ ] Users who disable email don't receive email
- [ ] Users who disable SMS don't receive SMS
- [ ] Preference changes take effect immediately
- [ ] Audit trail shows all preference enforcement decisions
- [ ] User satisfaction improves (measured via feedback)

---

## Phase 4: Testing, QA, and Deployment (1 Day)

### Objectives
- Comprehensive testing of all three features
- Production readiness verification
- Deployment to staging and production
- Monitoring and alerting setup

### Tasks

#### 4.1 Unit Testing
- [ ] Add 50+ unit tests for email integration
- [ ] Add 40+ unit tests for retry logic
- [ ] Add 30+ unit tests for preference enforcement
- [ ] Achieve 90%+ code coverage for new code
- [ ] Run full test suite and verify all pass

#### 4.2 Integration Testing
- [ ] Test end-to-end email digest flow
- [ ] Test retry logic with simulated failures
- [ ] Test preference enforcement with various user settings
- [ ] Test interaction between all three features
- [ ] Test with high notification volume (1000+ notifications)

#### 4.3 Manual Testing
- [ ] Send test email digest and verify formatting
- [ ] Verify unsubscribe link works
- [ ] Simulate delivery failure and verify retry
- [ ] Disable email preference and verify no email sent
- [ ] Test with multiple users and tenants

#### 4.4 Performance Testing
- [ ] Measure email sending latency
- [ ] Measure retry engine CPU/memory usage
- [ ] Test with 10,000+ notifications
- [ ] Verify no database query performance degradation
- [ ] Load test cron jobs

#### 4.5 Deployment
- [ ] Create database migrations
- [ ] Deploy to staging environment
- [ ] Run smoke tests on staging
- [ ] Get stakeholder approval
- [ ] Deploy to production
- [ ] Monitor metrics for 24 hours
- [ ] Have rollback plan ready

#### 4.6 Monitoring & Alerting
- [ ] Setup alerts for email delivery failures
- [ ] Setup alerts for retry success rate drops
- [ ] Setup alerts for bounce rate spikes
- [ ] Create admin dashboard for email metrics
- [ ] Add logging for all email operations

### Files to Create/Modify
```
server/emailIntegration.test.ts (NEW)
server/retryLogic.test.ts (NEW)
server/preferenceEnforcement.test.ts (NEW)
server/adminMetrics.db.ts (MODIFY - add email metrics)
drizzle/migrations/add-email-retry-tracking.sql (NEW)
```

### Success Criteria
- [ ] All unit tests pass (120+ new tests)
- [ ] All integration tests pass
- [ ] Manual testing completed successfully
- [ ] Performance meets SLA (email < 5s, retry < 1s)
- [ ] Deployment to production successful
- [ ] No critical bugs in first 24 hours
- [ ] Email delivery rate 95%+
- [ ] Bounce rate < 2%
- [ ] User preference enforcement 100% accurate

---

## Implementation Order

### Day 1: Email Integration
1. Setup Resend API integration
2. Build email templates
3. Implement digest sending
4. Add bounce handling
5. Write unit tests

### Day 2: Retry Logic
1. Add retry tracking to database
2. Implement exponential backoff
3. Create retry cron job
4. Add monitoring and metrics
5. Write unit tests

### Day 3: Preference Enforcement
1. Add preference validation
2. Create enforcement middleware
3. Update notification procedures
4. Add audit trail
5. Write unit tests

### Day 4: Testing & Deployment
1. Integration testing
2. Manual testing
3. Performance testing
4. Staging deployment
5. Production deployment
6. Monitoring setup

---

## Risk Mitigation

### Potential Issues & Solutions

| Issue | Risk | Mitigation |
|-------|------|-----------|
| Email API rate limiting | Medium | Implement queue with backoff, monitor Resend quota |
| High bounce rate | High | Validate emails before sending, monitor bounce trends |
| Retry logic causes duplicate sends | High | Use idempotency keys, track delivery status carefully |
| Preference enforcement breaks existing flows | Medium | Comprehensive testing, gradual rollout, feature flag |
| Database migration fails | High | Test migration on staging first, have rollback plan |
| Cron job failures cause missed digests | Medium | Add monitoring and alerting, manual retry capability |

### Rollback Plan
- Keep email digest preview-only mode as fallback
- Disable retry logic if causing issues (revert to immediate send)
- Disable preference enforcement if causing notification gaps
- Rollback database migrations if schema issues

---

## Success Metrics

### Email Integration
- Email delivery rate: 95%+ (measured over 24 hours)
- Bounce rate: < 2%
- Email send latency: < 5 seconds
- User satisfaction: 4.5+/5 stars

### Retry Logic
- Retry success rate: 80%+
- Overall delivery rate: 99%+
- Retry latency: < 1 second
- No duplicate sends: 0%

### Preference Enforcement
- Preference enforcement accuracy: 100%
- User satisfaction: 4.5+/5 stars
- Support tickets related to unwanted notifications: 0

### Overall
- Production deployment successful
- No critical bugs in first 24 hours
- All stakeholders sign off
- Ready for general availability

---

## Resource Requirements

### Team
- 1 Backend Engineer (email integration + retry logic)
- 1 Backend Engineer (preference enforcement + testing)
- 1 QA Engineer (testing + deployment)

### Tools
- Resend API account (already available in template)
- Staging environment for testing
- Monitoring/alerting tools (already available)
- Database migration tools (already available)

### Timeline
- **Day 1:** Email Integration (8 hours)
- **Day 2:** Retry Logic (8 hours)
- **Day 3:** Preference Enforcement (8 hours)
- **Day 4:** Testing & Deployment (8 hours)
- **Total:** 32 hours (~4 days for 1 engineer, 2 days for 2 engineers)

---

## Next Steps

1. **Approve this roadmap** — Confirm priorities and timeline
2. **Allocate resources** — Assign engineers to phases
3. **Setup Resend account** — Verify API key is configured
4. **Create feature branch** — Start implementation on separate branch
5. **Daily standups** — Track progress and blockers
6. **Staging deployment** — Test before production
7. **Production deployment** — Roll out to users
8. **Monitor metrics** — Track success indicators

---

**Ready to start Phase 1: Email Integration?**
