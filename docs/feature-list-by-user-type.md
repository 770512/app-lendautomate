# LendAutomate — Feature List by User Type

**Platform:** LendAutomate v1.1.0 — Private Lending Platform  
**Document Date:** March 2026  
**Scope:** All features developed across Sprints 1–204

---

## Overview

LendAutomate serves five distinct user types, each with a dedicated surface area and access scope. The table below summarises the user types and their primary entry points.

| User Type | Entry Point | Access Scope |
|---|---|---|
| **Loan Officer / Staff (LO)** | `/dashboard` — authenticated internal user | Origination, Servicing, Analytics, Fund Management |
| **Admin** | Same as LO + Admin section | All LO features plus configuration, policy, and user management |
| **Super Admin** | `/super-admin` — platform operator | Cross-tenant management, monitoring, billing, and AI governance |
| **Investor** | `/investor-portal` — token-authenticated portal | Fund statements, distributions, capital calls, documents, preferences |
| **Borrower** | `/borrower` — OTP-authenticated portal | Loan summary, payments, documents, messages, modification requests |
| **Broker** | `/broker-portal/login` — token-authenticated portal | Deal submissions, commission tracking, leaderboard, profile |
| **Anonymous / Public** | `/intake/:slug` — public URL | Intake form submission (no login required) |

---

## 1. Loan Officer / Staff (LO)

All authenticated internal users have access to the following features. Admin-only items are excluded from this section.

### 1.1 Dashboard

The main dashboard provides a real-time operational overview of the lending portfolio.

- **KPI stat cards** — Total AUM, Pipeline Deals, Delinquent Loans, Fund Investors, Pending Submissions, Pending Capital Calls, and Suspicious Logins, each with a "View details" deep-link.
- **Quick Actions panel** — One-click shortcuts to New Lead, New Deal, Record Payment, and New Fund.
- **LO Workload panel** — Per-officer open deal count and pipeline breakdown.
- **Maturing Soon widget** — Loans maturing within a configurable horizon, surfaced directly on the dashboard.
- **Delinquent Loans badge** — Live count badge on the Loans sidebar link showing delinquent loan count.
- **Deals badge** — Teal count badge on the Deals sidebar link showing deals in Review or Approved stages awaiting action.

### 1.2 Origination — Leads

The Leads module manages the top of the origination funnel.

- **Lead list** with search, status filter, and paginated table view.
- **Lead detail page** with full borrower profile, activity log, and notes.
- **New lead intake form** (`/leads/new`) — structured multi-field form capturing borrower name, contact, property address, loan purpose, and credit score.
- **Lead activity timeline** — chronological log of all interactions and status changes.
- **Lead notes** — free-text notes attached to each lead record.
- **Intake Form Builder** — drag-and-drop configurable form builder that publishes a public URL (`/intake/:slug`) for self-service borrower applications; submissions feed directly into the Leads pipeline.
- **Owner notification on new submission** — automatic in-app and push notification when a new intake form submission arrives.

### 1.3 Origination — Deals

The Deals module is the core origination workspace.

- **Deal list** — searchable, filterable table with stage pipeline view; live-refreshing Review chip showing count of deals awaiting review (with tooltip listing oldest 3 deal names as clickable links).
- **Deal create form** (`/deals/new`) — structured multi-step form.
- **Deal detail page** with the following tabs:
  - **Overview** — borrower summary, assigned LO and Underwriter selectors, deal stage controls, and property details.
  - **Conditions** — checklist of deal conditions with status tracking.
  - **Documents** — file upload and document management per deal.
  - **Timeline** — auto-generated chronological event log.
  - **Notes** — internal notes with author and timestamp.
  - **Credit** — credit report integration and score display.
  - **Decision** — underwriting decision record with approve/conditional/decline outcome.
  - **KYC** — Know Your Customer verification status and document review.
  - **Open Banking** — open banking data connection and financial summary.
  - **Syndication** — deal syndication status and room linkage.
  - **E-Sign** — DocuSign envelope status and document signing workflow.
  - **AI Scores** — AI-generated risk scores, document anomaly flags, and score history timeline.
  - **Gen Docs** — generated document list with download links.
  - **Copilot** — AI-powered deal analysis chat panel (see §1.10).
- **Underwriting evaluation badge** — per-deal badge showing approve/conditional/decline outcome from the active policy.
- **Score trend badge** — per-deal ↑/↓/→ badge showing score movement; clicking opens the Score Trend History Modal.
- **Score Trend History Modal** — area chart of all evaluation runs for a deal, with:
  - Date-formatted X-axis and tooltip.
  - Zoom selector: Last 5 / Last 10 / All (persisted to `localStorage`).
  - Expandable evaluation notes rows showing failed rules per run (keyboard navigable: Enter/Space to expand, Arrow keys to move focus).
  - Score drop summary badge showing "N of M runs showed a score drop."
  - Configurable drop threshold (default 10 points, persisted to `localStorage`).
  - Red TrendingDown icon on rows where score dropped vs. previous run.
  - Expanded row state persisted to `sessionStorage`.
  - **Download CSV** — exports visible (zoomed) chart data as a CSV file prefixed with the deal's loan number, including date, scorePercent, failedRules, scoreDrop, runCount, dropThreshold, and exportedAt columns.
  - **Copy CSV to clipboard** — copies the same CSV string to the clipboard with a confirmation flash, safety-net timer (cleared on fast success via `copyTimeoutRef`), and execCommand fallback for older browsers.
  - Last-exported timestamp label displayed below the export buttons.
- **E-Sign Queue** (`/esign-queue`) — list of all pending DocuSign envelopes across all deals with status and action links.
- **Reminder Analytics** (`/reminder-analytics`) — email reminder log with search, date range filters, quick-select presets, status filter, summary statistics (total sent, failed, success rate), Retry button for failed reminders, Export CSV, and print view.
- **Fee Analytics** (`/fee-analytics`) — fee receipt log with the same filter/export capabilities, plus an Email Activity stat card (with month picker) showing combined receipts and reminders sent.

### 1.4 Origination — Syndication Rooms

- **Syndication Rooms list** (`/syndication`) — all active syndication rooms with live count badge on the sidebar link.
- **Syndication Room detail** — participant list, deal terms, and discussion thread.

### 1.5 Origination — Native E-Sign

The native e-signature module provides a built-in signing workflow without requiring DocuSign.

- **Envelope list** (`/native-esign`) — all native envelopes with status, signer count, and actions.
- **Create envelope** (`/native-esign/new`) — multi-step form: title, message, PDF document upload to S3, signer list (name, email, role), Save as Draft / Send Now.
- **Envelope detail** (`/native-esign/:id`) — signer status, audit trail, and document viewer.
- **Signature field placement panel** — drag-and-drop placement of signature, initials, date, and text fields on the uploaded PDF.
- **Envelope Template Library** (`/native-esign/templates`) — reusable envelope templates with field layouts.
- **Signing Ceremony Page** (`/sign/:token`) — public, token-authenticated page for signers to review and sign documents without logging in.
- **Daily reminder cron job** — automatically emails signers who have not signed within a configurable interval (tenant setting).

### 1.6 Servicing — Loans

The Loans module manages the full loan servicing lifecycle.

- **Loan list** (`/loans`) — searchable table with status, product type, and maturity filters; amber badge on sidebar for loans maturing within the configured horizon.
- **Loan detail page** with the following tabs:
  - **Schedule** — full amortisation schedule with payment-by-payment breakdown.
  - **Transactions** — payment transaction history.
  - **Ledger** — double-entry payment ledger.
  - **Fees** — fee schedule and outstanding fee tracking.
  - **Loan Details** — core loan parameters (rate, term, product, LTV, etc.).
  - **E-Sign** — DocuSign envelope management for the loan.
  - **ACH / Payments** — ACH mandate setup and payment recording (multiple methods: ACH, check, wire, card, cash, internal).
  - **Borrower Portal** — per-loan borrower portal access management and OTP login settings.
  - **Tax Summary** — annual interest and principal summary for tax reporting.
  - **Payoff Requests** — payoff request log and processing.
  - **Borrower Submissions** — documents submitted by the borrower via their portal.
  - **Loan Modifications** — modification request history and approval drawer.
  - **Construction Draws** — draw request list, approval workflow, and draw comments with reactions.
- **Delinquent Loans** (`/loans/delinquent`) — filtered view of all delinquent loans with days-past-due and action shortcuts.
- **Maturing Soon** (`/loans/maturing`) — loans maturing within the configured horizon.
- **Payoff Requests** (`/loans/payoff-requests`) — platform-wide payoff request queue.
- **Loan Modifications** (`/loans/modifications`) — platform-wide modification queue with bulk-approve, Export CSV, amber sidebar badge for pending count, and mandatory rejection reason enforcement.
- **Documents** (`/documents`) — platform-wide document repository with search and filter.
- **Collections** (`/collections`) — collection strategy management, case tracking, promise-to-pay records, and activity log; bulk tag operations with multi-select.

### 1.7 Fund Management

- **Funds list** (`/funds`) — card-grid view of all funds with AUM, investor count, and NAV.
- **Fund detail** — fund parameters, loan allocations, NAV history chart, and investor subscription list.
- **Investors** (`/investors`) — investor directory with KYC status and subscription history.
- **Investor Portal management** (`/investor-portal`) — internal view of the investor portal configuration and access log.
- **Borrower Portal** (`/borrower`) — internal management view of borrower portal access.
- **Borrower Messages** (`/borrower-messages`) — internal inbox for messages sent by borrowers via their portal.
- **Portal Branding** (`/borrower-portal-branding`) — custom logo, colours, and domain configuration for the borrower portal.
- **Borrower Access Log** (`/borrower-access-log`) — login audit log (timestamp, IP, method, location) for compliance and fraud monitoring.

### 1.8 Broker Management

- **Brokerages** (`/brokerages`) — brokerage company directory.
- **Brokers** (`/brokers`) — individual broker directory with commission rate and deal history.
- **Broker detail** — broker profile, deal list, and commission ledger.
- **Commission Ledger** (`/commissions`) — platform-wide commission tracking and payout management.
- **Submissions Queue** (`/broker-submissions`) — inbound broker deal submissions with status workflow (Draft → Submitted → Under Review → Approved / Declined → Converted), bulk actions, attachment management, and email notification on status changes.

### 1.9 Analytics & Automation

- **Reports** (`/reports`) — configurable report builder for portfolio, origination, and servicing metrics.
- **Automation** (`/automation`) — automation rule list with trigger/action configuration.
- **Workflow Builder** (`/workflow-builder`) — visual node-based workflow editor for multi-step automation with Yes/No/Else branching.
- **Email Analytics** (`/email-analytics`) — email delivery event log with open/click tracking.
- **Performance Analytics** (`/performance-analytics`) — LO performance dashboard with deal velocity, conversion rates, and coaching intervention tracking.
- **Reminder Analytics** and **Fee Analytics** — see §1.3.

### 1.10 Copilot Search

- **Copilot Search** (`/copilot-search`) — AI-powered full-text search across all deals and loans; amber badge on sidebar when pinned conversations exist.
- **Copilot panel** (embedded in Deal Detail) — AI chat interface for deal-specific analysis, with:
  - Persistent conversation history per deal.
  - Tag attachment (1–3 tags per conversation) with autocomplete from most-used tags.
  - Shared-with-tenant flag for collaborative notes visible to all colleagues.
  - Export to PDF — generates a formatted PDF of the chat history for compliance audit trails; each export is logged in `copilot_export_logs`.
  - Deep-link auto-open via `?openCopilot=1` URL parameter.
- **Weekly export summary job** — emails tenant admins a CSV of all Copilot PDF exports from the past 7 days.

### 1.11 Help System

Every page in the application has a contextual help panel accessible via the **?** button in the top navigation bar.

- **Page-level help sections** — each page has a dedicated help template with structured content (overview, step-by-step instructions, FAQs).
- **Deep-link to section** — `?section=` URL parameter auto-opens the help panel at a specific section.
- **Keyboard shortcut cheat sheet** — accessible from the help panel.
- **Onboarding checklist** (`/setup`) — guided setup checklist for new tenants.

### 1.12 Notification Centre

- **In-app notifications** — real-time push notifications for key events (new submission, deal status change, payment received, etc.).
- **Notification history** (`/notification-history`) — full log of all received notifications.
- **Lender notification settings** (`/lender-notification-settings`) — per-user notification preferences.
- **Push notification subscriptions** — Web Push (VAPID) subscription management for browser notifications.
- **Digest preferences** — configurable daily/weekly digest email settings.

---

## 2. Admin

Admins have all LO features plus the following configuration and governance capabilities.

### 2.1 User & Role Management

- **Users** (`/users`) — full user directory with invite, role assignment, and deactivation. Role toggle UI (admin vs. user) on the user detail page.
- **Roles & Permissions** (`/roles`) — custom role creation with granular permission assignment.
- **Invite flow** — email invitation with secure token-based account setup (`/invite/accept`, `/set-password`).

### 2.2 Tenant Configuration

- **Tenant Config** (`/tenants`) — per-tenant settings including:
  - Product module toggles (enable/disable Leads, Loans, Funds, Collections, etc.).
  - Fee configuration (origination fee, servicing fee, late fee, draw fee).
  - Loan product catalogue management (add/edit/remove products with eligibility rules, fee defaults, document templates, and condition templates).
  - Configurable overdue thresholds (days before a loan is flagged delinquent).
  - Configurable modification expiry days.
  - Configurable e-sign reminder interval.
  - Borrower portal branding (logo, accent colour, custom domain with TXT record verification).

### 2.3 Integrations

- **Integration Settings** (`/integrations`) — management of third-party service credentials:
  - DocuSign (e-sign envelope sending).
  - Stripe (ACH payment processing).
  - Twilio (SMS OTP for borrower/investor portals; real number search and purchase).
  - OpenAI (AI scoring and Copilot).
  - Credit bureau (credit report pull).
  - Payroll webhook (W-2 / FIRE submission integration).
- **Secret rotation alerts** — warning badge when a stored API key has not been validated in 30+ days.
- **Validate Key button** — live credential test that updates `lastValidatedAt` and clears the rotation warning.

### 2.4 Document & Template Management

- **Doc Templates** (`/doc-templates`) — Jinja-style document template library for auto-generating loan documents.
- **Tax Forms** (`/tax-forms`) — 1099-INT / FIRE submission management with bulk generation and IRS export.
- **Disclosure Templates** — configurable disclosure templates attached to deal stages.
- **Prompt Library** (`/prompt-library`) — custom LLM prompt library for Copilot and AI scoring, with tag management.

### 2.5 Credit Decisioning & Policy Builder

- **Credit Decisioning** (`/credit-decisioning`) — AI scorecard management with rule-based scoring engine.
- **Policy Builder** (`/policy-builder`) — visual underwriting policy editor with:
  - Named policy templates with version tracking (e.g., v1.0 → v1.1 via Bump Version button).
  - Pre-built rule template library with HoverCard previews (name, description, version badge).
  - Template search with keyword filter and "No templates match" empty state.
  - Template usage count and last-used timestamp (both persisted to `localStorage`).
  - Per-template reset statistics (total resets, last reset timestamp).
  - Reset history log per template — expandable section showing individual reset events; "No resets recorded yet." empty state when log is empty; Export log to CSV; admin-only Clear all with confirmation dialog.
  - Configurable drop threshold for score-drop alerts.

### 2.6 Audit & Compliance

- **Audit Log** (`/audit`) — full platform audit trail with actor, action, resource, and timestamp.
- **Admin Audit Trail** (`/admin/audit-logs`) — admin-specific action log.
- **Admin Compliance Reports** (`/admin/compliance-reports`) — pre-built compliance report templates.
- **Admin Metrics Dashboard** (`/admin/metrics`) — platform health KPIs for the tenant.
- **Admin Alert Configuration** — configurable alert thresholds for key metrics (delinquency rate, LTV breach, etc.).
- **Admin Alert Routing** — routing rules for alert delivery (email, Slack, in-app).

### 2.7 AI Governance

- **Model Comparison** (`/admin/model-comparison`) — side-by-side comparison of AI model outputs for underwriting decisions.
- **LLM Monitoring Dashboard** (`/admin/llm-monitoring`) — token usage, latency, error rate, and cost tracking for all LLM calls.

### 2.8 Notifications

- **Notification Settings** (`/notifications`) — platform-wide notification configuration (event triggers, delivery channels, templates).

### 2.9 Help Content Management

- **Help Content CMS** (`/help-content-management`) — admin editor for all in-app help templates (create, edit, publish, archive).
- **Help Analytics Dashboard** (`/help-analytics`) — page-level help engagement metrics (views, searches, unhelpful ratings).

---

## 3. Super Admin (Platform Operator)

Super Admins operate the multi-tenant platform infrastructure. All pages are under `/super-admin`.

| Feature | Path | Description |
|---|---|---|
| **Super Admin Dashboard** | `/super-admin` | Cross-tenant KPI overview: active tenants, MRR, total loans, total AUM. |
| **Tenant Management** | `/super-admin/tenants` | Full tenant directory with create, suspend, and delete actions. |
| **Tenant Detail** | `/super-admin/tenants/:id` | Per-tenant configuration, product toggles, billing, and usage metrics. |
| **User Management** | `/super-admin/users` | Cross-tenant user directory with impersonation and role override. |
| **Subscription Management** | `/super-admin/subscriptions` | Subscription plan management, billing cycle, and invoice history per tenant. |
| **Platform Monitoring** | `/super-admin/monitoring` | Real-time infrastructure health: server uptime, DB query latency, error rates, and queue depths. |
| **Platform Config** | `/super-admin/config` | Global platform settings: default tenant limits, feature flags, and maintenance mode. |
| **Support Tools** | `/super-admin/support` | Impersonation, session inspection, and manual data correction tools. |
| **Copilot Audit Log** | `/super-admin/copilot-audit` | Cross-tenant log of all Copilot PDF exports (user, tenant, loan, timestamp). |
| **Copilot Tag Manager** | `/super-admin/copilot-tags` | Platform-wide tag governance for Copilot conversation tags. |
| **KYC Overrides Audit** | `/super-admin/kyc-overrides` | Audit trail of all manual KYC eligibility overrides with actor and reason. |

---

## 4. Investor

Investors access a dedicated, branded portal authenticated via OTP (email or SMS). The portal is accessible at `/investor-portal` (internal management view) and rendered as a standalone experience for the investor.

### 4.1 Portal Authentication

- **OTP login** — 6-digit code delivered via email (or SMS via Twilio if configured).
- **Passkey / WebAuthn** — biometric or hardware key authentication as an alternative to OTP.
- **Session management** — persistent session with configurable timeout.
- **Access log** — every login is recorded (`investorAccessLog`) with timestamp, IP, and method.
- **Push notification subscription** — investors can opt in to Web Push notifications for capital calls and distributions.

### 4.2 Portal Tabs

| Tab | Key Features |
|---|---|
| **Overview** | Portfolio summary: total invested, current NAV, distributions received, unrealised gain/loss. |
| **Funds** | List of subscribed funds with NAV per unit, subscription amount, and current value. |
| **Distributions** | Distribution history with date, amount, fund, and payment method. |
| **Capital Calls** | Open capital calls with amount due, due date, and one-click response (fund / decline). |
| **Tax Docs** | Annual K-1 / 1099 documents available for download. |
| **My Docs** | Investor-specific documents uploaded by the lender (subscription agreements, etc.). |
| **Statement** | Filterable account statement with date range and fund filters; paginated history. |
| **Notifications** | In-app notification log; per-fund notification preference toggles. |
| **Preferences** | Communication preferences, distribution reinvestment election, and contact details. |

### 4.3 Investor Document Management

- Lender-uploaded investor documents stored in S3 with metadata in `investorDocuments`.
- Bulk statement generation job (`bulkStatementJobs`) for period-end investor statements.
- Statement history archive (`investorStatementHistory`) with download links.

---

## 5. Borrower

Borrowers access a dedicated, branded portal authenticated via OTP. The portal is accessible at `/borrower`.

### 5.1 Portal Authentication

- **OTP login** — 6-digit code delivered via email or SMS (Twilio, with lender's company name as sender ID).
- **Session management** — persistent session with configurable timeout.
- **Access log** — every login recorded (`borrowerAccessLog`) with timestamp, IP, method, and location.

### 5.2 Portal Tabs

| Tab | Key Features |
|---|---|
| **Overview** | Loan summary: outstanding balance, next payment date, interest rate, maturity date. Amber alert for pending documents; teal alert for unread messages. |
| **Payments** | Payment history table; upcoming payment schedule. |
| **Documents** | Documents shared by the lender; borrower document upload (`borrowerSubmittedDocs`). |
| **Messages** | Two-way messaging thread with the lender. |
| **FAQ** | Lender-configured frequently asked questions. |
| **Modifications** | Modification request history; **Request Modification form** for borrowers to initiate rate/term change requests. Approved modifications surfaced in the loan summary. |

### 5.3 Borrower Notifications

- Amber warning on the Overview tab for pending document requests.
- Teal indicator for unread lender messages.
- Modification status change notifications (email to borrower on approval/rejection).

---

## 6. Broker

Brokers access a dedicated portal authenticated via token-based login at `/broker-portal/login`.

### 6.1 Portal Tabs

| Tab | Key Features |
|---|---|
| **Dashboard** | Personal performance summary: deals submitted, deals approved, total commission earned, conversion rate. |
| **My Deals** | List of all submitted deals with status tracking (Draft → Submitted → Under Review → Approved / Declined / Converted). |
| **Commissions** | Commission ledger with deal-level breakdown and payout status. |
| **Leaderboard** | Ranked leaderboard of brokers by deal volume and commission earned. |
| **Drafts** | Saved draft submissions with amber badge showing draft count. |
| **Profile** | Personal profile, contact details, and brokerage affiliation. |

### 6.2 Deal Submission Form

The broker deal submission form captures:

- Borrower details (name, email, phone, credit score).
- Property details (address, city, state, zip, property type).
- Loan details (amount, purpose, product type, LTV).
- Broker notes.

Submitted deals appear immediately in the lender's Submissions Queue with `submitted` status.

---

## 7. Anonymous / Public User

### 7.1 Public Intake Form

- **URL:** `/intake/:slug` — unique public URL per published intake form.
- **Form fields:** configurable via the Intake Form Builder (§1.2); supports text, number, select, date, and file upload field types.
- **Submission flow:** form data is validated, stored in `intakeFormSubmissions`, and a new Lead record is created in the pipeline automatically.
- **Owner notification:** in-app and push notification sent to the lender on each new submission.
- **No login required** — accessible to any borrower with the link.

### 7.2 Signing Ceremony

- **URL:** `/sign/:token` — unique token-authenticated URL per signer.
- **Flow:** signer reviews the document, completes all required signature/initials/date fields, and submits; the envelope status updates in real time.
- **No login required** — accessible to any signer with the emailed link.

---

## 8. Cross-Cutting Features

The following features apply across multiple user types and are not specific to a single role.

### 8.1 Multi-Tenancy

- Full tenant isolation at the database and API layer.
- Per-tenant product module toggles (enable/disable Leads, Loans, Funds, Collections, etc.).
- Per-tenant branding (logo, accent colour, custom domain).
- Per-tenant fee and product configuration.
- Per-tenant configurable thresholds (overdue days, modification expiry, e-sign reminder interval).

### 8.2 Role-Based Access Control

- `admin` and `user` roles enforced at both the API (`adminProcedure`) and UI (sidebar filtering) layers.
- Custom role creation with granular permission assignment.
- Super Admin impersonation for cross-tenant support.

### 8.3 AI & LLM Infrastructure

- **Copilot** — deal-level AI chat powered by the built-in LLM helper.
- **Underwriting Policy Engine** — rule-based scoring with configurable thresholds and pre-built templates.
- **AI Scorecard** — credit scoring with score history, anomaly detection, and trend analysis.
- **LLM Monitoring** — token usage, latency, cost, and error rate tracking.
- **Model Comparison** — side-by-side evaluation of model outputs.
- **Prompt Library** — reusable, tagged prompt templates for consistent LLM interactions.

### 8.4 Document Generation & E-Sign

- **DocuSign integration** — envelope creation, status tracking, and reminder automation.
- **Native E-Sign** — built-in signing workflow with drag-and-drop field placement, template library, and signing ceremony page.
- **Doc Templates** — Jinja-style templates for auto-generating loan documents.
- **Tax Forms** — 1099-INT / FIRE submission generation and IRS export.

### 8.5 Automation & Workflow

- **Automation Rules** — event-triggered automation (e.g., send reminder on payment due, update status on condition met).
- **Workflow Builder** — visual multi-step workflow editor with Yes/No/Else branching.
- **Scheduled Jobs** — cron-based background jobs for e-sign reminders, modification expiry, Copilot export summaries, and investor statement generation.

### 8.6 Notifications & Communications

- **In-app notifications** — real-time push notifications via Web Push (VAPID).
- **Email delivery** — transactional email via Resend API with delivery event tracking.
- **SMS** — OTP and status notifications via Twilio.
- **Alert routing** — configurable routing of threshold-based alerts to email, Slack, or in-app channels.
- **Digest emails** — configurable daily/weekly digest for lender staff.

### 8.7 Audit & Compliance

- **Platform audit log** — every write operation is logged with actor, action, resource, and timestamp.
- **Copilot export log** — every AI chat PDF export is recorded for compliance.
- **KYC override audit** — all manual KYC eligibility overrides are logged.
- **Borrower access log** — all borrower portal logins are recorded.
- **Investor access log** — all investor portal logins are recorded.
- **E-sign audit events** — full signing ceremony audit trail per envelope.

### 8.8 Performance & UX

- **Contextual help system** — every page has a dedicated help panel with structured content, accessible via the **?** button or `?section=` deep-link.
- **Keyboard shortcuts** — cheat sheet accessible from the help panel; keyboard navigation in data tables and modals.
- **Optimistic UI updates** — instant feedback for list operations, toggles, and profile edits.
- **Infinite scroll** — IntersectionObserver-based infinite scroll on high-volume lists (access logs, etc.).
- **Skeleton loading states** — page-level and component-level skeletons for all data-fetching surfaces.
- **Live count badges** — real-time count badges on sidebar navigation items for actionable queues.
- **LocalStorage / SessionStorage persistence** — user preferences (zoom level, drop threshold, expanded rows, last-used templates) persist across page reloads and tab refreshes.
- **CSV export** — available on all major list views (deals, loans, collections, reminder log, fee log, audit log, commissions, modifications).
- **Responsive design** — mobile-first layouts with collapsible sidebar and responsive filter bars.

---

*Document generated from codebase analysis of the mortgage-automator project, Sprints 1–204.*
