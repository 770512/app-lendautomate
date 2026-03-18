# Mortgage Automator — Sprint Plan
**Generated:** March 18, 2026  
**Based on:** Pending Work Audit (Mar 18, 2026) + live codebase cross-reference  
**Total remaining items:** 88 (67 items from the original 155 are already implemented)

---

## Codebase Cross-Reference: What the Audit Got Wrong

Before the sprint plan, the following items listed as pending in the audit document have been confirmed **already implemented** in the current codebase:

| Audit Item | Status |
|---|---|
| E-Sign webhook HMAC hardening (`verifyDropboxSignature`) | ✅ Implemented in `server/_core/webhookHandler.ts` |
| `DROPBOX_SIGN_WEBHOOK_SECRET` wiring | ✅ In `ENV`, used via `getIntegrationValue` |
| OTP lockout countdown in BorrowerLogin | ✅ Full `MM:SS` countdown with `lockedUntilMs` state |
| `senderName` wired into OTP SMS helper | ✅ `smsSenderName` passed to `formatOtpSms` in `borrower.ts` |
| Email digest Resend API + cron | ✅ `lenderDigestEmail.ts` fully wired, started in `index.ts` line 126 |
| Notification WebSocket broadcast pipeline | ✅ `notificationDeliveryPipeline.ts` with `broadcastNotificationToUser` |
| Borrower WebSocket events (`borrower:subscribe`, `borrower:payoffStatusChanged`) | ✅ `notificationWebSocket.ts` lines 123–350 |
| `payoff_requests` table in schema | ✅ `drizzle/schema.ts` line 1340 |
| Loan Modification `submitModificationRequest` + `modificationExpiryDays` | ✅ `borrower.ts` line 1491, `loanModifications.ts` line 260 |
| Audit log CSV export toast in `AdminAuditLogs` | ✅ `toast.success` on line 312 |
| `getAuditLogsForDateRange`, `countAuditLogs`, `exportAuditLogsToCSV` | ✅ All 3 present in `auditLog.db.ts` |
| Scheduled Reports delivery history drawer | ✅ `Reports.tsx` line 805 — `getDeliveryHistory` query wired |
| AI Scores tab (`AIScoresTab.tsx`, `AIScoreDisplay.tsx`) | ✅ Components exist |
| Notification sound playback (`NotificationBell.tsx`) | ✅ `soundEnabled` state + `getSoundPreference` query wired |
| `MetricsWidget.tsx` component | ✅ Component exists |
| `sendOtp` / `verifyOtp` procedures in `nativeEsign` router | ✅ Lines 1213 and 1249 |
| Reminder Analytics CSV export | ✅ `csvFetching` state + blob download in `ReminderAnalytics.tsx` |
| `webhook_events` table in schema | ✅ `drizzle/schema.ts` line 3861 |
| Credit Bureau per-deal 24h rate limit | ✅ `isTenantRateLimited` in `creditBureau.ts` |
| Native e-Sign `CreateEnvelopePage` (all 4 steps) | ✅ 663-line component, fully implemented |
| Native e-Sign reminder cron (`esignAutoReminderEnabled` respected) | ✅ Hardened in current sprint |
| `sendManualReminder` procedure + button | ✅ Added in current sprint |

---

## Sprint Plan

Sprints are sequenced by dependency order and business impact. Each sprint is sized for approximately one week of focused development. P1 sprints must be completed before P2 sprints begin.

---

### Sprint 41 — Audit Log Verification & Webhook Event Log UI
**Priority:** P1 | **Effort:** Medium | **Dependency:** None

The audit log real-DB query functions exist in `auditLog.db.ts` but their test suite (`audit-log-db-query.test.ts`) was written as a TDD RED file to verify stubs were removed. The tests need to be run and confirmed passing. Separately, the `webhook_events` table exists in the schema but the Integrations panel has no UI to display stored events.

| Task | File(s) |
|---|---|
| Run `audit-log-db-query.test.ts` and fix any failing assertions | `server/modules/notifications/audit/` |
| Confirm `getAuditLogsForDateRange`, `countAuditLogs`, `exportAuditLogsToCSV` return real rows | `server/modules/notifications/audit/auditLog.db.ts` |
| Add webhook event log panel to Integrations settings (last 20 events, provider badge, status, timestamp) | `client/src/pages/IntegrationSettings.tsx` |
| Add `getWebhookEvents` tRPC procedure (paginated, per-provider filter) | `server/routers/integrations.ts` |
| Add webhook event detail drawer (payload JSON, headers, response code) | `client/src/pages/IntegrationSettings.tsx` |
| Add 90-day prune cron for `webhook_events` table | `server/webhook-events-prune-cron.ts` |
| Write tests: webhook event storage, retrieval, prune logic | `server/webhook-events.test.ts` |

---

### Sprint 42 — Reminder Analytics Enhancements
**Priority:** P2 | **Effort:** Medium | **Dependency:** Sprint 41

The Reminder Analytics page has CSV export and basic filters, but is missing the custom date-range picker (currently fixed 7/30/90-day buttons), the bar-click drill-down filter, and the drill-down empty state.

| Task | File(s) |
|---|---|
| Replace fixed 7/30/90-day buttons with a custom date-range picker (shadcn `DateRangePicker`) | `client/src/pages/ReminderAnalytics.tsx` |
| Bar click on daily volume chart → sets `drillDownDate` state → shows filtered log panel below chart | `client/src/pages/ReminderAnalytics.tsx` |
| Drill-down empty state (no reminders sent on this date) | `client/src/pages/ReminderAnalytics.tsx` |
| E-Sign Queue: bulk clear-snooze confirmation `AlertDialog` before executing | `client/src/pages/ESignQueue.tsx` |
| Borrower Portal SMS OTP test-send button in Integrations (Twilio section) | `client/src/pages/IntegrationSettings.tsx` |
| Write tests for date-range filter logic and drill-down state | `server/reminder-analytics.test.ts` |

---

### Sprint 43 — Native e-Sign Sprint 4: Sequential Signing & Envelope Expiry
**Priority:** P2 | **Effort:** Large | **Dependency:** Sprint 41

The native e-sign core flow is complete. Sprint 4 adds sequential signing order enforcement and envelope expiry lifecycle.

| Task | File(s) |
|---|---|
| Schema: add `signingOrder` int column to `nativeSigners` | `drizzle/schema.ts` |
| Schema: add `expiresAt` datetime column to `nativeEnvelopes` | `drizzle/schema.ts` |
| Apply DB migrations via `webdev_execute_sql` | — |
| Sequential signing: `sendEnvelope` procedure only sends to signer with lowest `signingOrder` whose prior signer has `status = "signed"` | `server/routers/nativeEsign.ts` |
| Sequential signing toggle on `CreateEnvelopePage` Step 3 (Signers) | `client/src/pages/CreateEnvelopePage.tsx` |
| Envelope expiry cron: daily job sets `status = "expired"` where `expiresAt < NOW()` and `status = "sent"` | `server/native-esign-expiry-cron.ts` |
| Wire expiry cron into `server/_core/index.ts` | `server/_core/index.ts` |
| `expiresAt` field on `CreateEnvelopePage` Step 1 (Details) | `client/src/pages/CreateEnvelopePage.tsx` |
| Expired envelope badge and disabled actions on `NativeEnvelopeDetail` | `client/src/pages/NativeEnvelopeDetail.tsx` |
| Write tests: sequential signing gate, expiry cron, expired status transitions | `server/native-esign-sprint4.test.ts` |

---

### Sprint 44 — Native e-Sign Sprint 5: OTP Verification Gate
**Priority:** P2 | **Effort:** Medium | **Dependency:** Sprint 43

The `sendOtp` and `verifyOtp` procedures exist but the `SigningCeremonyPage` has no OTP gate. The schema is also missing `verificationMethod`, `otpCode`, and `otpExpiresAt` on `nativeSigners`.

| Task | File(s) |
|---|---|
| Schema: add `verificationMethod` enum (`"none" \| "otp"`), `otpCode`, `otpExpiresAt` to `nativeSigners` | `drizzle/schema.ts` |
| Apply DB migration | — |
| `SigningCeremonyPage`: show OTP entry gate before signature canvas if `verificationMethod = "otp"` | `client/src/pages/SigningCeremonyPage.tsx` |
| OTP gate calls `trpc.nativeEsign.sendOtp` on mount, `verifyOtp` on submit | `client/src/pages/SigningCeremonyPage.tsx` |
| `getRecentActivity` procedure: last 10 audit events for a given envelope | `server/routers/nativeEsign.ts` |
| Recent Activity panel on `NativeEnvelopeDetail` (uses `getRecentActivity`) | `client/src/pages/NativeEnvelopeDetail.tsx` |
| Write tests: OTP send, verify, expiry, wrong-code rejection | `server/native-esign-sprint5.test.ts` |

---

### Sprint 45 — Credit Bureau Sprint 2: Full Hardening
**Priority:** P1 | **Effort:** Large | **Dependency:** None

The per-tenant rate limit is in place. The remaining Sprint 2 hardening items are SSN masking, timeout/retry on the provider call, a `deleteReport` procedure, and a comprehensive test suite.

| Task | File(s) |
|---|---|
| SSN masking: store only last-4 digits (`ssnLast4`); reject and throw if full SSN is passed in | `server/routers/creditBureau.ts` |
| Harden `callSoftPullSolutions`: add 10s `AbortController` timeout + 1 retry on 5xx | `server/routers/creditBureau.ts` |
| `deleteReport` procedure: admin-only soft delete (`deletedAt` timestamp) | `server/routers/creditBureau.ts` |
| Add `deletedAt` column to `creditReports` schema + migration | `drizzle/schema.ts` |
| Comprehensive `credit-bureau.test.ts`: rate limit, SSN masking, timeout, retry, delete | `server/credit-bureau.test.ts` |
| Fix any remaining static-import issues (confirm no `await import()` in `pullReport`) | `server/routers/creditBureau.ts` |

---

### Sprint 46 — Credit Bureau Sprint 4: Experian + PDF Branding + Consent Gate
**Priority:** P2 | **Effort:** Large | **Dependency:** Sprint 45

| Task | File(s) |
|---|---|
| Schema: `credit_report_consents` table (`id, tenantId, dealId, borrowerName, consentedAt, ipAddress, method`) | `drizzle/schema.ts` |
| Apply migration | — |
| `ConsentModal` component: display consent language, capture signature/checkbox, call `recordConsent` procedure | `client/src/components/ConsentModal.tsx` |
| `recordConsent` tRPC procedure | `server/routers/creditBureau.ts` |
| Gate `pullReport` behind consent check: throw `PRECONDITION_FAILED` if no consent on record | `server/routers/creditBureau.ts` |
| `testExperianConnection` procedure + Test Connection button in Integrations | `server/routers/integrations.ts`, `client/src/pages/IntegrationSettings.tsx` |
| PDF branding: inject tenant logo, lender name, NMLS number, and compliance disclaimer into generated credit report PDF | `server/routers/creditBureau.ts` |
| Write tests: consent gate blocks pull, consent recorded correctly, Experian connection test | `server/credit-bureau-sprint4.test.ts` |

---

### Sprint 47 — Credit Bureau Sprint 5/6: Bulk Pull + Webhook + Dispute Templates
**Priority:** P2 | **Effort:** Large | **Dependency:** Sprint 46

| Task | File(s) |
|---|---|
| `bulkPullCredit` procedure: accepts array of `dealId`, runs sequential pulls with per-deal rate-limit check | `server/routers/creditBureau.ts` |
| Bulk pull UI on Deals list: checkbox selection + "Pull Credit" toolbar button + real-time progress tracker (SSE or polling) | `client/src/pages/Deals.tsx` |
| Credit alert webhook handler: `POST /api/webhooks/credit-alert` with HMAC verification | `server/webhooks.ts` |
| Store credit alert webhook events in `webhook_events` table | `server/webhooks.ts` |
| Webhook Events audit tab in IntegrationSettings with manual retry button | `client/src/pages/IntegrationSettings.tsx` |
| Dispute Letter Template card in TenantConfig (rich-text editor, `{{borrowerName}}` variables) | `client/src/pages/TenantConfig.tsx` |
| Write tests: bulk pull, credit alert webhook HMAC, dispute template save/load | `server/credit-bureau-sprint56.test.ts` |

---

### Sprint 48 — Borrower Portal: Loan Status, Payment History, Document Upload
**Priority:** P2 | **Effort:** Large | **Dependency:** None

The Borrower Portal has OTP login, modifications, and payoff requests. The three core self-service pages are missing.

| Task | File(s) |
|---|---|
| Borrower Portal: Loan Status Overview page — current balance, next payment, maturity date, loan stage badge | `client/src/pages/BorrowerLoanStatus.tsx` |
| `getBorrowerLoanStatus` public procedure (validates borrower session token, returns loan summary) | `server/routers/borrower.ts` |
| Borrower Portal: Payment History page — paginated list of transactions with amount, date, method, status | `client/src/pages/BorrowerPaymentHistory.tsx` |
| `getBorrowerPaymentHistory` public procedure | `server/routers/borrower.ts` |
| Borrower Portal: Document Upload page — upload to S3, store in `borrower_submitted_docs`, notify lender | `client/src/pages/BorrowerDocumentUpload.tsx` |
| `uploadBorrowerDocument` public procedure (multipart → S3 → DB → WebSocket emit) | `server/routers/borrower.ts` |
| Register all three routes in `App.tsx` under borrower portal path prefix | `client/src/App.tsx` |
| Write tests: loan status access control, payment history pagination, document upload | `server/borrower-portal-sprint40.test.ts` |

---

### Sprint 49 — Loan Modification v5: Per-Type Expiry Windows
**Priority:** P2 | **Effort:** Medium | **Dependency:** None

Loan Modification v4 is confirmed implemented. v5 adds per-type expiry windows and borrower-facing UX improvements.

| Task | File(s) |
|---|---|
| Schema: add 5 per-type expiry fields to `tenantSettings` (`modExpiryRateChange`, `modExpiryTermExtension`, `modExpiryPaymentDeferral`, `modExpiryForbearance`, `modExpiryOther`) | `drizzle/schema.ts` |
| Apply migration | — |
| Tenant Settings UI: SLA card with 5 per-type expiry inputs | `client/src/pages/TenantConfig.tsx` |
| Update expiry cron to use per-type windows instead of single `modificationExpiryDays` | `server/loan-modification-expiry-cron.ts` |
| Send borrower email on auto-reject (use `sendEmail` with template) | `server/loan-modification-expiry-cron.ts` |
| Pending-count badge on Borrower Portal Modifications tab trigger | `client/src/pages/BorrowerModifications.tsx` |
| Write tests: per-type expiry, auto-reject email, pending count | `server/loan-modification-v5.test.ts` |

---

### Sprint 50 — Scheduled Reports: Delivery Health & Quarterly Cadence
**Priority:** P2 | **Effort:** Medium | **Dependency:** None

The delivery history drawer exists in `Reports.tsx`. The missing items are the `getDeliveryHistory` backend procedure, the `clearFailures` action, the owner notification on 3+ consecutive failures, and the quarterly cadence option.

| Task | File(s) |
|---|---|
| `getDeliveryHistory` tRPC procedure: returns last 50 delivery attempts per schedule (status, timestamp, error) | `server/routers/scheduledReports.ts` |
| Schema: `acknowledgedAt` column on delivery log table + migration | `drizzle/schema.ts` |
| `clearFailures` procedure: sets `acknowledgedAt` on all failed deliveries for a schedule | `server/routers/scheduledReports.ts` |
| Clear Failures button + failure badge dismissal in Reports UI | `client/src/pages/Reports.tsx` |
| Owner notification when a schedule accumulates 3+ consecutive failures | `server/routers/scheduledReports.ts` |
| Delivery Health summary card on Reports page Scheduled tab header | `client/src/pages/Reports.tsx` |
| Quarterly cadence option for Audit Log Export in TenantConfig | `client/src/pages/TenantConfig.tsx` |
| Enhanced Last Run / Next Run display (relative time + countdown) on schedule cards | `client/src/pages/Reports.tsx` |
| Write tests: delivery history retrieval, clearFailures, consecutive-failure notification | `server/scheduled-reports-sprint50.test.ts` |

---

### Sprint 51 — Investor Statement Enhancements
**Priority:** P2 | **Effort:** Medium | **Dependency:** None

| Task | File(s) |
|---|---|
| Statement History: date-range picker + fund selector filter | `client/src/pages/InvestorStatements.tsx` |
| `getStatementHistory` procedure: accepts `startDate`, `endDate`, `fundId` filters | `server/routers/investorStatements.ts` |
| Bulk statement generation: real-time progress indicator (polling counter showing `X of N generated`) | `client/src/pages/InvestorStatements.tsx` |
| Super Admin Config: configurable audit log export cron schedule (daily/weekly/monthly) | `client/src/pages/SuperAdmin.tsx` |
| Weekly audit log cron: every Monday 08:00, generates CSV and emails to tenant admin | `server/audit-log-weekly-cron.ts` |
| NAV sparkline in Investor Statement PDF: render via Chart.js node canvas (base64 PNG embed) | `server/routers/investorStatements.ts` |
| Write tests: statement history filter, bulk generation progress, weekly cron | `server/investor-statement-sprint51.test.ts` |

---

### Sprint 52 — AI/LLM Integration Verification & Groq Benchmarking
**Priority:** P1 | **Effort:** Medium | **Dependency:** None

The AI model comparison components exist but have never been integration-tested. This sprint confirms they work end-to-end and benchmarks Groq against the default Forge provider.

| Task | File(s) |
|---|---|
| Run `AIScoresTab.tsx` end-to-end: confirm AI score data loads in Deal workspace | `client/src/components/AIScoresTab.tsx` |
| Fix any TypeScript errors in AI model comparison components | `client/src/components/AIScoreDisplay.tsx` |
| Redis caching layer: confirm `getCachedScore` / `setCachedScore` round-trip works | `server/routers/aiScoring.ts` |
| WebSocket real-time score updates: confirm `score:updated` event fires when score recalculates | `server/notificationWebSocket.ts` |
| Analytics dashboard: confirm AI score trend chart renders with real data | `client/src/pages/AIAnalytics.tsx` |
| Alert thresholds: wire `alertThreshold` config into analytics dashboard | `client/src/pages/AIAnalytics.tsx` |
| Benchmark Groq vs Forge: add `provider` field to LLM call logging, run 50-request A/B test | `server/_core/llm.ts` |
| Groq request throttling: enforce 30 req/min limit with in-memory sliding window | `server/_core/llm.ts` |
| Write unit tests: AI score mock data, history, comparison, alert threshold | `server/ai-scoring.test.ts` |

---

### Sprint 53 — Copilot Follow-up: Lead/Broker Adapters & Mobile Sizing
**Priority:** P2 | **Effort:** Large | **Dependency:** None

Module 13 Sprint 5 is complete. The modular copilot architecture supports adapters but only the Loan adapter is built.

| Task | File(s) |
|---|---|
| Lead Copilot adapter: `LeadCopilotContext` that loads lead data (borrower info, activities, notes) as system context | `server/routers/copilot.ts` |
| Broker Copilot adapter: `BrokerCopilotContext` that loads broker profile, submission history, and pipeline | `server/routers/copilot.ts` |
| Fund Copilot adapter: `FundCopilotContext` that loads fund NAV, investor list, capital calls | `server/routers/copilot.ts` |
| Verify `getLoanConversation` + `saveLoanConversation` procedures work end-to-end in Collections page | `server/routers/copilot.ts` |
| Search bar → Copilot end-to-end test: query opens Copilot window and returns AI response | `client/src/pages/CopilotSearch.tsx` |
| Copilot window responsive sizing for mobile screens (max-height, scroll, touch targets) | `client/src/components/AIChatBox.tsx` |
| Write tests: Lead adapter context injection, Broker adapter, Fund adapter | `server/copilot-adapters.test.ts` |

---

### Sprint 54 — Notification System: Sound Preferences & Delivery Logs
**Priority:** P2 | **Effort:** Medium | **Dependency:** None

Notification sound playback is wired in `NotificationBell.tsx` but the investor sound preference UI is missing. The `delivery_logs` table for production logging is also absent.

| Task | File(s) |
|---|---|
| Sound preference UI on investor preferences page: toggle, sound selection dropdown (3 preset sounds), audio test button | `client/src/pages/InvestorPreferences.tsx` |
| `updateSoundPreference` tRPC procedure | `server/routers/notificationSounds.ts` |
| Audio playback test button (plays selected sound on click) | `client/src/pages/InvestorPreferences.tsx` |
| Cross-browser sound playback test (Chrome, Firefox, Safari) | Manual QA |
| Schema: `delivery_logs` table (`id, tenantId, userId, channel, status, error, sentAt`) | `drizzle/schema.ts` |
| Apply migration | — |
| Wire `delivery_logs` inserts into `notificationDeliveryPipeline.ts` on each send attempt | `server/notificationDeliveryPipeline.ts` |
| Webhook configuration UI in Integration Settings (Resend/SendGrid endpoint + API key) | `client/src/pages/IntegrationSettings.tsx` |
| Write tests: sound preference save/load, delivery log insert on send | `server/notification-sound-delivery.test.ts` |

---

### Sprint 55 — MetricsWidget Integration & TypeScript Cleanup
**Priority:** P2/P3 | **Effort:** Medium | **Dependency:** None

`MetricsWidget.tsx` exists but is not integrated into any detail pages. This sprint also clears the remaining TypeScript errors.

| Task | File(s) |
|---|---|
| Integrate `MetricsWidget` into Funds detail page (AUM, investor count, capital deployed KPIs) | `client/src/pages/FundDetail.tsx` |
| Integrate `MetricsWidget` into Broker detail page (submission count, funded volume, pipeline value KPIs) | `client/src/pages/BrokerDetail.tsx` |
| Integrate `MetricsWidget` into Investor portal page (portfolio value, distributions, IRR KPIs) | `client/src/pages/InvestorPortal.tsx` |
| Role-based KPI visibility: hide sensitive KPIs from non-admin roles | `client/src/components/MetricsWidget.tsx` |
| TypeScript cleanup: fix top 20 errors in `investorPortal.ts`, `SyndicationRoomDetail.tsx`, `copilot.ts` | `server/routers/investorPortal.ts`, `client/src/pages/SyndicationRoomDetail.tsx` |
| Fix implicit `any` in `workflowTriggers.ts` lines 272 and 284 | `server/workflowTriggers.ts` |
| Write tests: MetricsWidget KPI data loading, role-based visibility | `server/metrics-widget.test.ts` |

---

### Sprint 56 — Mobile / UX Polish
**Priority:** P2 | **Effort:** Medium | **Dependency:** None

| Task | File(s) |
|---|---|
| Mobile-responsive onboarding modal with touch-friendly button sizing (min 44px tap targets) | `client/src/components/OnboardingModal.tsx` |
| Role-based onboarding tour paths for Loan Officers, Admins, and Investors | `client/src/components/OnboardingModal.tsx` |
| Server-side cron: check onboarding completion < 70% → email tenant admin | `server/onboarding-completion-cron.ts` |
| 300ms hover prefetch hook for Collections loan rows (`trpc.servicing.getLoan.prefetch`) | `client/src/pages/Collections.tsx` |
| Assign loading skeletons to all remaining unassigned routes | `client/src/App.tsx` |
| Add Lighthouse CI config (`lighthouserc.js`) and pre-deploy script | `lighthouserc.js`, `package.json` |
| Write tests: onboarding completion cron, prefetch hook | `server/mobile-ux-sprint56.test.ts` |

---

### Sprint 57 — Compliance Reporting Module
**Priority:** P3 | **Effort:** Extra Large | **Dependency:** Sprint 50, Sprint 51

| Task | File(s) |
|---|---|
| Schema: `compliance_reports` table (`id, tenantId, reportType, generatedAt, fileUrl, status`) | `drizzle/schema.ts` |
| Reports page: report templates list (Monthly Reconciliation, Regulatory Filing, Custom) | `client/src/pages/Reports.tsx` |
| Monthly reconciliation report generator: aggregates payments, fees, and interest for a calendar month | `server/routers/complianceReports.ts` |
| Regulatory filing report generator: HMDA/TILA summary fields per deal | `server/routers/complianceReports.ts` |
| Excel export via `exceljs` npm package | `server/routers/complianceReports.ts` |
| Email distribution: send generated report to configured recipients | `server/routers/complianceReports.ts` |
| Report scheduling: cron-based auto-generation (monthly/quarterly) | `server/compliance-report-cron.ts` |
| Report history and archival: list past reports with download links | `client/src/pages/Reports.tsx` |
| Write tests: reconciliation math, regulatory field extraction, email distribution | `server/compliance-reports.test.ts` |

---

### Sprint 58 — Help System: Remaining Pages
**Priority:** P3 | **Effort:** Large | **Dependency:** None

107 pages are missing help content. This sprint adds help sections to the highest-traffic pages.

| Task | File(s) |
|---|---|
| Add help sections to: E-Sign Queue, Reminder Analytics, Fee Analytics, Delinquent Loans, Maturing Soon | `client/src/pages/*.tsx` |
| Add help sections to: Super Admin, Borrower Portal (all tabs), Investor Portal | `client/src/pages/*.tsx` |
| Test help slider scrolling on Dashboard, Leads, Deals, Loans, Funds, Investors pages | Manual QA |
| Help template injection script: AST-based dry-run that identifies pages missing `<HelpSlider>` | `scripts/audit-help-coverage.ts` |
| Write tests: help slider renders on each target page | `server/help-system.test.ts` |

---

## Summary

| Sprint | Feature Area | Priority | Effort | Items |
|---|---|---|---|---|
| 41 | Audit Log Verification + Webhook Event Log UI | P1 | Medium | 7 |
| 42 | Reminder Analytics Enhancements | P2 | Medium | 6 |
| 43 | Native e-Sign Sprint 4: Sequential Signing + Expiry | P2 | Large | 10 |
| 44 | Native e-Sign Sprint 5: OTP Gate + Recent Activity | P2 | Medium | 7 |
| 45 | Credit Bureau Sprint 2: Full Hardening | P1 | Large | 6 |
| 46 | Credit Bureau Sprint 4: Experian + Consent Gate + PDF Branding | P2 | Large | 8 |
| 47 | Credit Bureau Sprint 5/6: Bulk Pull + Webhook + Dispute Templates | P2 | Large | 7 |
| 48 | Borrower Portal: Loan Status + Payment History + Document Upload | P2 | Large | 8 |
| 49 | Loan Modification v5: Per-Type Expiry Windows | P2 | Medium | 7 |
| 50 | Scheduled Reports: Delivery Health + Quarterly Cadence | P2 | Medium | 9 |
| 51 | Investor Statement Enhancements | P2 | Medium | 6 |
| 52 | AI/LLM Verification + Groq Benchmarking | P1 | Medium | 9 |
| 53 | Copilot: Lead/Broker/Fund Adapters + Mobile | P2 | Large | 7 |
| 54 | Notification: Sound Preferences + Delivery Logs | P2 | Medium | 8 |
| 55 | MetricsWidget Integration + TypeScript Cleanup | P2/P3 | Medium | 6 |
| 56 | Mobile / UX Polish | P2 | Medium | 7 |
| 57 | Compliance Reporting Module | P3 | XL | 9 |
| 58 | Help System: Remaining Pages | P3 | Large | 5 |
| **Total** | | | | **130 tasks** |

---

## Recommended Execution Order

**Immediate (Sprints 41, 45, 52)** — These are P1 items that carry compliance or reliability risk and should be started first, in parallel if possible.

**Next wave (Sprints 42–44, 46–51)** — Core feature completion sprints that make the platform fully usable for lenders. Sprints 43 and 44 depend on each other sequentially; all others are independent.

**Polish wave (Sprints 53–56)** — UX, mobile, and integration quality improvements. These can be interleaved with the next wave.

**Post-v1.0 (Sprints 57–58)** — Compliance reporting and help system completion. These are deferred until the core platform is stable in production.
