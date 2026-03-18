# Mortgage Automator — Pending Work Audit

> Generated: Mar 18, 2026. Based on full review of `todo.md`, sprint history, source code stubs, and inline test assertions.

---

## How to read this document

Each section maps to a feature area. Items are grouped by **priority tier**:

- **P1 — Blocking / Incomplete core workflow**: functionality that is partially built and leaves a user-facing flow broken or missing a critical step.
- **P2 — Planned next sprint**: items explicitly listed as the next sprint in `todo.md` with no completed counterpart.
- **P3 — Deferred / Stretch**: items that were explicitly deferred, or are "nice to have" roadmap entries with no sprint assigned.

---

## 1. E-Sign / Reminder Analytics

### P1 — Incomplete

| Item | Location | Notes |
|---|---|---|
| E-Sign webhook HMAC hardening — `verifyDropboxSignature` helper | `server/esign*.ts` | Test suite written (TDD RED), implementation not confirmed complete. `DROPBOX_SIGN_WEBHOOK_SECRET` not yet wired via secrets manager. |
| `DROPBOX_SIGN_WEBHOOK_SECRET` secret wiring | Secrets / Integrations | Explicitly deferred in Sprint follow-up. |
| OTP lockout countdown in Borrower Portal OTP entry screen | `BorrowerLogin.tsx` | Listed as pending in Sprint — OTP Countdown sprint. |
| `senderName` wired into OTP send helper (SMS From: field) | `server/borrower*.ts` | Field added to catalogue but not wired into the send call. |

### P2 — Next sprint

| Item | Notes |
|---|---|
| Reminder Analytics CSV export for daily volume table | Sprint — OTP Countdown, CSV Export, Webhook Event Log |
| `webhook_events` DB table + store verified Dropbox Sign events | Same sprint |
| Show last 20 webhook events in Integrations panel | Same sprint |
| Webhook event detail drawer in IntegrationSettings | Sprint — Webhook Drawer, Chart Drill-down, SMS Test |
| Reminder Analytics chart bar click drill-down filter | Same sprint |
| Borrower Portal SMS OTP test send button | Same sprint |
| Daily cron to prune `webhook_events` rows older than 90 days | Sprint — Webhook Retention |
| Replace fixed 7/30/90-day buttons with custom date-range picker in Reminder Analytics | Same sprint |
| Drill-down empty state in Reminder Analytics leaderboard | Same sprint |
| ReminderAnalytics: bar click → `drillDownDate` state → filtered log panel | Sprint — Chart Drill-Down, Audit DB, NAV Sparkline |
| E-Sign Queue: bulk clear-snooze confirmation dialog before executing | Sprint 24 (partial — still listed `[ ]`) |

---

## 2. Audit Log (Real DB Queries)

### P1 — Incomplete

| Item | Location | Notes |
|---|---|---|
| `getAuditLogsForDateRange` — real DB query | `server/modules/notifications/audit/auditLog.db.ts` | Function exists and appears real, but the test file `audit-log-db-query.test.ts` was written specifically to verify stubs were removed. Needs test run confirmation. |
| `countAuditLogs` — real DB query | Same file | Sprint — Chart Drill-Down listed this as pending. |
| `exportAuditLogsToCSV` — real DB rows (not stub) | Same file | Same sprint. |
| AdminAuditLogs — success/error toast after CSV export | `AdminAuditLogs.tsx` | Listed `[ ]` in Sprint 35 (partially completed in Sprint 37 but the `[ ]` entry at line 3017 was never marked done). |

---

## 3. Investor Statement / PDF

### P2 — Next sprint (Sprint 38+)

| Item | Notes |
|---|---|
| Statement History: date-range picker + fund selector filter | Sprint 38 — listed `[ ]` |
| Bulk statement generation: real-time progress indicator (polling-based counter) | Sprint 38 Enhancements `[ ]` |
| Super Admin Config: configurable audit log export cron schedule (daily/weekly/monthly) | Sprint 38 Enhancements `[ ]` |
| Weekly audit log cron (every Monday 08:00, CSV email to tenant admin) | Sprint 38 `[ ]` |
| Investor Statement PDF: NAV sparkline rendered via Chart.js node canvas (base64 PNG) | Sprint — Chart Drill-Down `[ ]` |

---

## 4. Scheduled Reports

### P2 — Next sprint

| Item | Notes |
|---|---|
| Enhanced Last Run / Next Run display on schedule cards (relative time + countdown) | Sprint — Scheduled Reports UX Polish `[ ]` |
| Delivery History drawer — schema, DB helpers, tRPC procedure, drawer UI | Same sprint `[ ]` |
| Quarterly cadence option for Audit Log Export in TenantConfig | Same sprint `[ ]` |
| Clear Failures action: `acknowledgedAt` column, `clearFailures` procedure, badge dismissal | Sprint — Delivery Monitoring Polish `[ ]` (appears twice) |
| Owner notification when schedule accumulates 3+ consecutive failures | Same sprint `[ ]` |
| Delivery Health summary card on Reports page Scheduled tab header | Sprint — Delivery Health UX Polish `[ ]` |
| Scheduled Reports UI: Schedule button, subscription management, delivery settings | Sprint 40 `[ ]` |

---

## 5. Borrower Portal

### P1 — Incomplete

| Item | Location | Notes |
|---|---|---|
| `payoff_requests` table + `reviewedBy/reviewedAt/reviewNote/status` columns on `borrower_submitted_docs` | DB schema | Listed in Sprint: Admin Doc Review sprint as `[ ]` — however a later sprint marks some of these done. Needs verification. |
| WebSocket server (Socket.io) wired to Express for borrower events | `server/main.ts` | Listed in same sprint `[ ]` — a separate Socket.io integration was done for notifications, but borrower-specific events may not be wired. |

### P2 — Next sprint

| Item | Notes |
|---|---|
| Borrower Portal: Loan status overview page | Sprint 40 `[ ]` |
| Borrower Portal: Payment history page | Sprint 40 `[ ]` |
| Borrower Portal: Document upload page | Sprint 40 `[ ]` |

---

## 6. Loan Modification Workflow

### P2 — Next sprint (v4 enhancements)

| Item | Notes |
|---|---|
| Backend: expose `modificationExpiryDays` in `updateTenantSettings` | Sprint v4 `[ ]` — v4 was partially re-done in Round 4 but the original `[ ]` items at lines 3390–3394 were never explicitly marked done |
| Backend: `submitModificationRequest` procedure in borrower router | Same sprint — Round 4 marks this done but the original `[ ]` block at line 3391 is still present |
| Frontend: `modificationExpiryDays` field in Tenant Settings UI | Verify against Round 4 completion |
| Frontend: "Request Modification" form in borrower portal Modifications tab | Verify against Round 4 completion |
| Frontend: expiry warning amber badge on LoanModifications list page | Verify against Round 4 completion |
| Per-type expiry windows (5 fields): add to Tenant Settings UI SLA card | Sprint v5 `[ ]` |
| Update expiry cron to use per-type windows + send borrower email on auto-reject | Sprint v5 `[ ]` |
| Add pending-count badge to borrower portal Modifications tab trigger | Sprint v5 `[ ]` |

---

## 7. Native e-Sign

### P1 — Incomplete (Sprint 2 items never completed)

| Item | Notes |
|---|---|
| Backend: `addSigner` procedure | Sprint 2 `[ ]` |
| Backend: `addSignatureField` procedure | Sprint 2 `[ ]` |
| Backend: PDF upload endpoint (multipart → S3) | Sprint 2 `[ ]` |
| Backend: signing reminder cron (daily, 48h default, configurable) | Sprint 2 `[ ]` |
| Backend: `esignReminderIntervalHours` field in `tenant_settings` | Sprint 2 `[ ]` |
| Frontend: `CreateEnvelopePage` multi-step form (`/native-esign/new`) — all 4 steps | Sprint 2 `[ ]` |
| Frontend: PDF.js signature field placement on `NativeEnvelopeDetail` | Sprint 2 `[ ]` |
| App.tsx: `/native-esign/new` route registered | Sprint 2 `[ ]` |
| Tenant Config UI: `esignReminderIntervalHours` field | Sprint 2 `[ ]` |

### P2 — Sprint 4 / 5 items

| Item | Notes |
|---|---|
| Sequential signing order toggle on `CreateEnvelopePage` | Sprint 4 `[ ]` |
| Schema: `expiresAt` on `nativeEnvelopes` | Sprint 5 `[ ]` |
| Schema: `verificationMethod`, `otpCode`, `otpExpiresAt` on `nativeSigners` | Sprint 5 `[ ]` |
| Backend: envelope-expiry-cron (daily auto-void) | Sprint 5 `[ ]` |
| Backend: `sendOtp` procedure | Sprint 5 `[ ]` |
| Backend: `verifyOtp` procedure | Sprint 5 `[ ]` |
| Backend: `getRecentActivity` procedure | Sprint 5 `[ ]` |
| Frontend: OTP verification gate on `SigningCeremonyPage` | Sprint 5 `[ ]` |

---

## 8. Credit Bureau

### P1 — Hardening incomplete (Sprint 2)

| Item | Notes |
|---|---|
| Comprehensive vitest test suite: `credit-bureau.test.ts` | Sprint 2 `[ ]` (listed twice) |
| Fix dynamic imports in `pullReport` (move to static top-level imports) | Sprint 2 `[ ]` |
| Fix `decryptValue` usage: use `getIntegrationValue` instead | Sprint 2 `[ ]` |
| Rate limiting: max 1 pull per deal per 24h | Sprint 2 `[ ]` |
| SSN masking validation: only store last-4 digits | Sprint 2 `[ ]` |
| Harden `callSoftPullSolutions`: timeout, retry on 5xx | Sprint 2 `[ ]` |
| `deleteReport` procedure (admin only, soft delete) | Sprint 2 `[ ]` |

### P2 — Sprint 4 / 5 / 6

| Item | Notes |
|---|---|
| Experian sandbox test: `testExperianConnection` procedure + Test Connection button | Sprint 4 `[ ]` (listed twice) |
| PDF branding: logo, lender name, NMLS, compliance disclaimer | Sprint 4 `[ ]` |
| Hard-pull consent gate: `ConsentModal` + `credit_report_consents` table | Sprint 4 `[ ]` |
| Bulk credit pull: `bulkPullCredit` procedure + UI on Deals list | Sprint 5 `[ ]` |
| Credit alert webhook: POST `/api/webhooks/credit-alert` with HMAC | Sprint 5 `[ ]` |
| `webhook_events` table for credit-alert handler | Sprint 6 `[ ]` |
| Webhook Events audit tab in IntegrationSettings with manual retry | Sprint 6 `[ ]` |
| Dispute Letter Template card in TenantConfig | Sprint 6 `[ ]` |
| Live bulk pull progress tracker on Deals page | Sprint 6 `[ ]` |

---

## 9. Tax Module / FIRE Submissions

### P2 — Sprint 7 UX

| Item | Notes |
|---|---|
| FIRE Submissions Tracking — schema, migration, router, UI | Sprint 6 listed `[ ]` — but Sprint 6 (COMPLETED) block at line 3597 marks all done. **Verify no regression.** |
| Bulk mark-filed prompt after FIRE export | Sprint 7 `[ ]` — but Sprint 7 completed block at line 3614 marks done. **Verify.** |
| Correction reason templates dropdown in `CorrectionDialog` | Same — marked done in Sprint 7 completed block. **Verify.** |
| FIRE status widget on Dashboard | Same — marked done. **Verify.** |

> **Note:** Sprint 7 has both a `[ ]` planning block and a `[x]` completion block. The completion block appears authoritative, but a quick test run is recommended to confirm.

---

## 10. AI / LLM / Model Comparison

### P1 — Integration not verified

| Item | Notes |
|---|---|
| AI Model Comparison: test integration, verify no TypeScript errors | Phase 1.6 `[ ]` |
| Redis caching layer: test integration, verify performance improvements | Phase 1.6.1 `[ ]` |
| WebSocket real-time updates: test integration, verify real-time updates | Phase 1.6.2 `[ ]` |
| Analytics dashboard: test integration, verify dashboard functionality | Phase 1.6.3 `[ ]` |
| Alert thresholds: integrate alerts into analytics dashboard | Phase 1.6.4 `[ ]` |
| AI Scores Tab: test displays correctly in deal workspace | Phase 1.6.5 `[ ]` |
| Alert routing / audit trail / predictive scoring: integrate all into admin dashboard | Phase 1.6.6 `[ ]` |
| AI Scores Tab mock data, history, comparison: write unit tests | Phase 1.6.5 `[ ]` |

### P2 — LLM Groq integration

| Item | Notes |
|---|---|
| Benchmark Groq vs Forge provider (cost/speed/quality) | `[ ]` |
| Deploy Groq integration to production | `[ ]` |
| Set up Groq usage monitoring and alerts | `[ ]` |
| Add usage metrics to database schema (optional) | `[ ]` |
| Weekly comparison report generation (optional) | `[ ]` |
| Integrate cost alerts into monitoring dashboard UI | Phase 5 `[ ]` |
| Set up weekly A/B test report scheduling (cron job) | Phase 5 `[ ]` |
| Email notification for weekly reports | Phase 5 `[ ]` |

---

## 11. Copilot (Module 13 Sprint 5 — current sprint boundary)

### P2 — Sprint 5 (last sprint, items superseded by completion block)

> Sprint 5 planning `[ ]` items at lines 3818–3835 were all completed in the Sprint 5 completion block at lines 3837–3846. **No pending items in Sprint 5.**

### P2 — No Sprint 6 planned yet

The following were mentioned as natural next steps but have no sprint assigned:

| Item | Notes |
|---|---|
| Copilot: Lead, Broker, Fund module adapters (modular copilot system) | Architecture complete, adapters not built |
| Copilot: `LoanCopilot` — verify real loan data loads end-to-end in Collections page | Line 2809 `[ ]` |
| Copilot: `copilot_conversations` table — `getLoanConversation` + `saveLoanConversation` procedures | Line 2811–2815 `[ ]` |
| Search bar → copilot → end-to-end test (search query → opens → AI response) | Line 2766 `[ ]` |
| Copilot window responsive sizing for mobile screens | Line 2749 `[ ]` |

---

## 12. Notification System

### P1 — Delivery pipeline not fully wired

| Item | Notes |
|---|---|
| Email Digest Delivery (Tier 1): Resend API integration, `emailDigestJob` cron, retry logic, preference enforcement | Tier 1 Phase 1–4 all `[ ]` |
| Socket.io notification delivery pipeline: connect notification creation events to WebSocket broadcasts | `[ ]` |
| Notification sound playback on new notifications (end-to-end) | `[ ]` |
| Browser notifications integrated with WebSocket events | `[ ]` |
| SMS Service Integration (Twilio) for notification delivery | Next Steps `[ ]` |
| `delivery_logs` DB table for production logging | Next Steps `[ ]` |

### P2

| Item | Notes |
|---|---|
| Webhook configuration UI in Integration Settings (Resend/SendGrid) | `[ ]` |
| Email delivery analytics dashboard (frontend) | `[ ]` |
| Bounce/open rate metrics in admin settings | `[ ]` |
| Notification History & Search: `NotificationHistory` page | Listed as `[ ]` in v1.2.0 planning — but also listed as `[x]` in v1.2.0 Features section. **Verify route is registered in App.tsx.** |

---

## 13. Investor Notification Sound (Feature 3)

### P2

| Item | Notes |
|---|---|
| Sound preference UI on investor preferences page | `[ ]` |
| Audio playback test button | `[ ]` |
| Sound selection dropdown with preset sounds | `[ ]` |
| Frontend notification sound playback | `[ ]` |
| Test sound playback on different browsers | `[ ]` |
| Add tests for notification sound feature | `[ ]` |

---

## 14. MetricsWidget Integration

### P3 — Deferred

| Item | Notes |
|---|---|
| Integrate MetricsWidget into Funds detail page | `[ ]` |
| Integrate MetricsWidget into Broker detail page | `[ ]` |
| Integrate MetricsWidget into Investor portal page | `[ ]` |
| Test role-based KPI visibility on all pages | `[ ]` |

---

## 15. Compliance Reporting

### P3 — Deferred

| Item | Notes |
|---|---|
| Reports page with report templates | `[ ]` |
| Monthly reconciliation report generator | `[ ]` |
| Regulatory filing report generator | `[ ]` |
| Excel export functionality | `[ ]` |
| Email distribution system | `[ ]` |
| Report scheduling and automation | `[ ]` |
| Report history and archival | `[ ]` |

---

## 16. Real-Time Notifications Dashboard (WebSocket)

### P3 — Deferred

| Item | Notes |
|---|---|
| WebSocket connection manager | `[ ]` |
| Real-time notification push events | `[ ]` |
| Payment confirmation real-time updates | `[ ]` |
| Approval/rejection real-time updates | `[ ]` |
| Reconnection logic with exponential backoff | `[ ]` |

---

## 17. Help System

### P3 — Stretch

| Item | Notes |
|---|---|
| Test help slider scrolling on Dashboard, Leads, Deals, Loans, Funds, Investors, Broker Portal, Borrower Portal, TenantConfig pages | `[ ]` |
| Add help sections to E-Sign Queue, Reminder Analytics, Fee Analytics, Delinquent Loans, Maturing Soon, Super Admin pages | `[ ]` |
| Audit all pages for help sections (107 pages missing as of Phase 3) | `[ ]` |
| Add help content to remaining missing pages using templates | `[ ]` |
| Phase 6: Robust help template injection with AST parsing, dry-run, rollback | `[ ]` |

---

## 18. TypeScript / Code Quality

### P1 — Known errors

| Item | Notes |
|---|---|
| Fix TypeScript implicit `any` errors in `workflowTriggers.ts` (lines 272, 284) | Sprint: Mobile, TS Fixes `[ ]` |
| TypeScript cleanup: first batch 50–100 errors in server core files | Sprint 40 `[ ]` |

---

## 19. Mobile / UX Polish

### P2

| Item | Notes |
|---|---|
| Mobile-responsive onboarding modal with touch-friendly button sizing | Sprint: Mobile, TS Fixes `[ ]` |
| Server-side cron check + email notification when onboarding completion < 70% | Same sprint `[ ]` |
| Role-based tour paths for Loan Officers, Admins, and Investors | Same sprint `[ ]` |
| Search bar → copilot: test on different pages | `[ ]` |
| Copilot window: responsive sizing for mobile screens | `[ ]` |
| Performance Polish: 300ms hover prefetch hook for Collections loan rows | `[ ]` |
| Performance Polish: assign skeletons to all remaining unassigned routes | `[ ]` |
| Performance Polish: add Lighthouse CI config and pre-deploy script | `[ ]` |

---

## 20. Strategic / Post-v1.0

### P3 — Deferred

| Item | Notes |
|---|---|
| SOC 2 Type II Certification: begin audit process | `[ ]` |
| Strategic Partnerships: identify 3–5 complementary platform partners | `[ ]` |
| Verify cron job executes successfully after server restart (digest emails) | `[ ]` |
| Monitoring Dashboard for notification metrics (admin) | Next Steps `[ ]` |
| Alerting System for high failure rates | Next Steps `[ ]` |
| API documentation for notification system | Next Steps `[ ]` |
| User training docs for notification settings | Next Steps `[ ]` |

---

## Summary Table

| Priority | Feature Area | Pending Item Count |
|---|---|---|
| P1 | E-Sign / Webhook HMAC | 4 |
| P1 | Audit Log real DB queries | 4 |
| P1 | Borrower Portal WebSocket | 2 |
| P1 | Native e-Sign Sprint 2 | 9 |
| P1 | Credit Bureau hardening | 7 |
| P1 | AI/LLM integration verification | 8 |
| P1 | Notification delivery pipeline | 6 |
| P1 | TypeScript errors | 2 |
| **P1 Total** | | **42** |
| P2 | E-Sign / Reminder Analytics | 11 |
| P2 | Investor Statement | 5 |
| P2 | Scheduled Reports | 7 |
| P2 | Borrower Portal (Sprint 40) | 3 |
| P2 | Loan Modification v4/v5 | 8 |
| P2 | Native e-Sign Sprint 4/5 | 8 |
| P2 | Credit Bureau Sprint 4/5/6 | 9 |
| P2 | LLM/Groq | 8 |
| P2 | Copilot follow-up | 5 |
| P2 | Notification system | 4 |
| P2 | Investor sound feature | 6 |
| P2 | Mobile / UX polish | 8 |
| **P2 Total** | | **82** |
| P3 | MetricsWidget | 4 |
| P3 | Compliance Reporting | 7 |
| P3 | WebSocket real-time | 5 |
| P3 | Help system | 7 |
| P3 | Strategic / Post-v1.0 | 8 |
| **P3 Total** | | **31** |
| **Grand Total** | | **155** |

---

## Recommended Next Sprint (P1 focus)

Based on the audit, the highest-value P1 sprint would address:

1. **Native e-Sign Sprint 2** — the `CreateEnvelopePage` multi-step form and `addSigner`/`addSignatureField` procedures are the most user-visible gap (users cannot create new envelopes from the UI).
2. **Credit Bureau Sprint 2 hardening** — `pullReport` has dynamic import issues and missing rate limiting that could cause production failures.
3. **Notification email digest** — the delivery pipeline is architecturally complete but the actual Resend API wiring and cron job are missing, meaning no emails are sent.
4. **TypeScript errors in `workflowTriggers.ts`** — implicit `any` errors are a build-time risk.
