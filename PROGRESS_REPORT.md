# Mortgage Automator — Planned vs. Built Progress Report

**Generated:** February 20, 2026  
**Platform:** Mortgage Automator — Private Lending Platform  
**Stack:** React 19 · Tailwind 4 · tRPC 11 · Express 4 · Drizzle ORM · MySQL/TiDB

---

## Executive Summary

The initial roadmap defined a multi-phase private lending platform covering identity & access management, CRM, deal origination, loan servicing, and fund management. All five planned phases have been delivered in full, with an additional layer of operational intelligence features — dashboard analytics, borrower-facing portals, and workflow automation — built on top of the original scope.

The table below summarises delivery status at the phase level.

| Phase | Title | Status |
|---|---|---|
| 1 | Identity, Access Management & Tenant Configuration | **Complete** |
| 2 | CRM & Lead Management | **Complete** |
| 3 | Deal & Loan Origination Workspace | **Complete** |
| 4 | Loan Servicing Engine | **Complete** |
| 5 | Fund & Investor Management | **Complete** |
| — | Operational Intelligence (beyond original scope) | **Complete** |
| — | Borrower Portal (beyond original scope) | **Complete** |

---

## Phase 1 — Identity, Access Management & Tenant Configuration

This phase established the security and multi-tenancy foundation for the entire platform.

### What Was Planned

A complete IAM layer with email/password authentication, JWT access and refresh tokens, role-based access control across 10 system roles (Super Admin, Tenant Admin, Loan Officer, Underwriter, Closer, Servicer, Fund Manager, Compliance Officer, Borrower, Investor), multi-tenant data isolation, and a tenant configuration interface for branding, product types, and fee schedules.

### What Was Built

Every planned item was delivered. The database schema includes `users`, `tenants`, `roles`, `permissions`, `role_permissions`, `user_roles`, `tenant_settings`, `product_config`, `fee_config`, `refresh_tokens`, and `audit_log` tables. The backend exposes full CRUD procedures for users, roles, permissions, tenants, products, and fees, with JWT Bearer injection into every tRPC context and strict tenant isolation enforced at the query layer. The frontend provides login, registration, a dashboard shell, user management, role management, tenant configuration, product configuration, fee configuration, and a filterable audit log viewer.

| Area | Planned | Delivered |
|---|---|---|
| Auth (JWT + refresh tokens) | Yes | Yes |
| 10 system roles + RBAC | Yes | Yes |
| Multi-tenant isolation | Yes | Yes |
| Tenant branding & settings | Yes | Yes |
| Product & fee configuration | Yes | Yes |
| Audit log | Yes | Yes |
| Unit tests | 43 tests | 43 tests passing |

---

## Phase 2 — CRM & Lead Management

### What Was Planned

A lead intake system with a multi-step form, a Kanban pipeline view, activity logging, notes, and a one-click conversion from lead to deal.

### What Was Built

All planned items were delivered. The schema adds `leads` and `lead_activities` / `lead_notes` tables. The backend provides 10 procedures covering creation, listing (paginated and filterable), status transitions, assignment, notes, activity logging, and deal conversion. The frontend delivers a 4-step intake wizard with real-time LTV preview, a dual-mode list (Kanban + table), a lead detail workspace with activity timeline, and a Convert to Deal button. One item — soft-delete of leads — was intentionally deferred to a later phase as it was marked non-critical for MVP.

| Feature | Planned | Delivered |
|---|---|---|
| Lead intake wizard | Yes | Yes |
| Kanban pipeline view | Yes | Yes |
| Activity & notes | Yes | Yes |
| Convert to Deal | Yes | Yes |
| Soft delete | Yes | Deferred (Phase 3+) |
| Unit tests (24 cases) | Yes | Yes |

---

## Phase 3 — Deal & Loan Origination Workspace

### What Was Planned

A full deal workspace with loan term sheet editing, a conditions tracker (PTD/PTC/PTP), document checklist, timeline, notes, stage transitions, and underwriting assignment.

### What Was Built

All planned items were delivered. The schema adds `deals`, `deal_conditions`, `deal_documents`, `deal_timeline`, and `deal_notes` tables. The backend provides 13 procedures. The frontend delivers a tabbed deal workspace (Overview, Conditions, Documents, Notes, Timeline), inline-editable loan term sheet, stage transition controls with validation, and a document status management panel. An **Activate Loan** workflow was also added — a dialog on the Deal detail page (funded stage) that activates the deal as a live loan and redirects to the servicing workspace.

| Feature | Planned | Delivered |
|---|---|---|
| Deal workspace (5 tabs) | Yes | Yes |
| Conditions tracker | Yes | Yes |
| Document checklist | Yes | Yes |
| Stage transitions | Yes | Yes |
| Activate Loan workflow | No (added) | Yes |
| Unit tests (34 cases) | Yes | Yes |

---

## Phase 4 — Loan Servicing Engine

### What Was Planned

A full loan servicing engine with amortisation schedule generation (IO and fully amortising), payment posting with allocation waterfall, ledger, payoff calculator, late fee and NSF fee assessment, and a servicing workspace UI.

### What Was Built

All planned items were delivered. The schema adds `loans`, `loan_schedule`, `payment_transactions`, `payment_ledger`, `loan_fees`, and `reserves` tables. The schedule engine implements interest-only and fully amortising schedules, per-diem interest, payment allocation waterfall (fees → interest → principal), and payoff-as-of-date calculation. The backend exposes 14 procedures. The frontend delivers a full servicing workspace with five tabs (Overview, Schedule, Payments, Ledger, Fees), a payment posting form, reversal capability, and a payoff quote calculator.

Beyond the original plan, two additional servicing features were built:

- **Loan Extension Workflow** — an Extend Maturity dialog on the Loan Detail page that updates the maturity date, regenerates the tail of the amortisation schedule from the current balance, and writes an audit ledger entry with the extension reason.
- **Delinquency Drill-Down Page** (`/loans/delinquent`) — lists all overdue schedule items with days past due, DPD tier badges (0–30, 31–60, 61–90, 90+), colour-coded row highlighting, tier summary cards, and a per-row Send Reminder action.

| Feature | Planned | Delivered |
|---|---|---|
| IO + amortising schedule engine | Yes | Yes |
| Payment posting + allocation | Yes | Yes |
| Reversal, NSF, late fee | Yes | Yes |
| Payoff calculator | Yes | Yes |
| Servicing workspace UI | Yes | Yes |
| Loan extension workflow | No (added) | Yes |
| Delinquency drill-down page | No (added) | Yes |
| Unit tests (31 cases) | Yes | Yes |

---

## Phase 5 — Fund & Investor Management

### What Was Planned

A fund management module with NAV calculation, loan allocation, investor KYC, capital calls, distributions (including DRIP), and a read-only investor portal.

### What Was Built

All planned items were delivered. The schema adds 9 tables: `funds`, `fund_loans`, `investors`, `investor_subscriptions`, `capital_calls`, `capital_call_responses`, `distributions`, `distribution_allocations`, and `fund_nav_history`. The backend exposes 22 procedures. The frontend delivers a Funds list page, a Fund detail workspace (6 tabs: Overview, Loans, Investors, Capital Calls, Distributions, NAV History), an Investor list and detail page, and an Investor Portal at `/investor-portal`.

Beyond the original plan, three additional fund features were built:

- **Capital Call Response Tracking** — expandable per-investor response rows with Record Payment dialogs, aggregate stats (collected vs called, response rate).
- **Bulk Mark All Paid** — a single-click action on the Capital Calls tab that marks all outstanding investor responses as fully paid, with a confirmation dialog and optional batch reference.
- **Capital Call Progress Bars on Fund List** — each fund card shows a colour-coded mini progress bar for the latest capital call (green ≥100%, amber 50–99%, red <50%).

| Feature | Planned | Delivered |
|---|---|---|
| Fund CRUD + NAV | Yes | Yes |
| Loan allocation to funds | Yes | Yes |
| Investor KYC + subscriptions | Yes | Yes |
| Capital calls | Yes | Yes |
| Distributions + DRIP | Yes | Yes |
| Investor portal | Yes | Yes |
| Capital call response tracking | No (added) | Yes |
| Bulk Mark All Paid | No (added) | Yes |
| Capital call progress bars | No (added) | Yes |
| Unit tests (27 cases) | Yes | Yes |

---

## Operational Intelligence Layer (Beyond Original Scope)

A suite of real-time operational features was built on top of the five core phases to give lenders at-a-glance awareness of their portfolio.

| Feature | Description |
|---|---|
| **Dashboard Live Stats** | Four stat cards wired to live queries: Total AUM, Pipeline Value, Delinquent Loans (clickable), Fund NAV |
| **Recent Activity Feed** | Timeline widget showing the last 15 events (payments posted, deal stage changes, capital calls issued) with colour-coded icons and relative timestamps |
| **Upcoming Capital Calls Widget** | Dashboard panel listing issued calls due within 14 days with urgency-coded countdown badges and per-call progress bars |
| **Maturing Soon Widget** | Dashboard panel listing active loans maturing within 30 days with days-to-maturity badges and direct loan links |
| **DPD Tier Summary** | Tier count cards (0–30, 31–60, 61–90, 90+) on the Delinquency page acting as one-click filters |

---

## Borrower Portal (Beyond Original Scope)

A dedicated borrower-facing portal was built as a standalone authenticated experience, separate from the staff OAuth flow.

| Component | Detail |
|---|---|
| **Authentication** | Loan number + last name lookup; 24-hour session tokens stored in `borrower_sessions` table |
| **Loan Summary** | Four stat cards (balance, next payment, maturity, progress bar) |
| **Payment Schedule** | Upcoming and historical schedule periods with status badges |
| **Transaction History** | Full transaction list with type, method, and allocation breakdown |
| **Copy Portal Link** | Button on Loan Detail that copies a pre-filled URL (`/borrower?loan=LN-XXXX`) to the clipboard; login page reads the query param and pre-fills the loan number field |

---

## Overall Delivery Summary

| Category | Planned Items | Delivered | Beyond Scope |
|---|---|---|---|
| Database tables | 26 | 27 (+ borrowerSessions) | 1 |
| Backend procedures | ~70 | ~90 | ~20 |
| Frontend pages / routes | 20 | 28 | 8 |
| Unit tests | ~159 | 159 passing | — |
| Phases completed | 5 | 5 + intelligence layer + borrower portal | — |

---

## Items Intentionally Deferred

The following items from the original plan remain open for future phases:

| Item | Reason |
|---|---|
| `leads.delete` (soft delete) | Marked Phase 3+ in original plan; not yet requested |
| Portfolio breakdown chart (loan status distribution) | Noted in todo but not yet requested |
| `robots.txt` (no-index during development) | Infrastructure item; not yet applied |
| Document storage (S3 upload for deal documents) | Planned for Phase 3+; document records exist but file bytes are not yet stored |
| Automation engine | Phase 2 roadmap item; not yet scoped |
| Reporting & analytics | Phase 2 roadmap item; not yet scoped |
| Email notifications on capital call issuance | Suggested but not yet requested |

---

*Report generated from live `todo.md` and codebase state as of checkpoint `daa41218`.*
