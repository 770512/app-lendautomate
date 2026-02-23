# LendAutomate — User Manual

**Version:** 2.0 | **Last Updated:** February 2026 | **Platform:** Private Lending Management System

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Getting Started](#2-getting-started)
3. [Dashboard](#3-dashboard)
4. [Lead Management](#4-lead-management)
5. [Deal Origination](#5-deal-origination)
6. [Loan Servicing](#6-loan-servicing)
7. [Fund Management](#7-fund-management)
8. [Investor Management](#8-investor-management)
9. [Broker Management](#9-broker-management)
10. [Broker Portal (Broker-Facing)](#10-broker-portal-broker-facing)
11. [Underwriting & Compliance](#11-underwriting--compliance)
12. [eSign & Documents](#12-esign--documents)
13. [Reports & Analytics](#13-reports--analytics)
14. [Administration & Configuration](#14-administration--configuration)
15. [Roles & Permissions](#15-roles--permissions)
16. [Notifications & Alerts](#16-notifications--alerts)
17. [Audit Log](#17-audit-log)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. Introduction

LendAutomate is a comprehensive private lending platform designed for mortgage companies, bridge lenders, hard money lenders, and private credit funds. It covers the full lifecycle of a private loan — from lead intake through origination, underwriting, funding, servicing, and investor reporting — in a single integrated system.

### Key Capabilities

| Module | Description |
|---|---|
| Lead Management | Capture and qualify borrower inquiries before formal origination |
| Deal Origination | Full pipeline management from application to funding |
| Loan Servicing | Payment tracking, delinquency management, and payoff processing |
| Fund Management | Capital deployment, capital calls, and fund performance |
| Investor Portal | Self-service investor access to subscriptions, distributions, and tax documents |
| Broker Management | Broker onboarding, commission tracking, and deal submission review |
| Broker Portal | Broker-facing deal submission wizard, commission statements, and leaderboard |
| Underwriting | Automated eligibility checks, conditions management, and decision memos |
| eSign | DocuSign-compatible envelope management for loan documents |
| Reports | Pipeline, portfolio, fund, and broker performance reports |

---

## 2. Getting Started

### 2.1 Logging In

Navigate to your LendAutomate URL (e.g., `https://app.lendautomate.com`). Click **Sign In** and authenticate via the Manus OAuth portal. On first login, you will be assigned the **Admin** role if you are the account owner, or the **User** role if invited by an admin.

### 2.2 Navigation

The sidebar on the left organises all modules into logical sections:

- **Origination** — Leads, Deals
- **Servicing** — Loans, Delinquent Loans, Maturing Soon, Payoff Requests
- **Fund Management** — Funds, Investors, Tax Forms
- **Broker Management** — Brokers, Brokerages, Commission Ledger, Broker Portal
- **Operations** — Reports, eSign, Audit Log
- **Admin** — Users, Tenant Configuration, Setup

Click the **?** button in the sidebar footer to open the context-sensitive help panel for the current page.

### 2.3 First-Time Setup

After logging in for the first time, the **Setup Incomplete** banner appears on the Dashboard. Click **Complete Setup** to configure:

1. **Company Profile** — Name, address, and branding
2. **Loan Products** — Define your custom product types with rate ranges, LTV limits, and fee defaults
3. **Document & Condition Templates** — Set the standard checklist that auto-populates on new deals
4. **Email Configuration** — Connect your email provider (Resend, SendGrid, Mailgun, or SMTP) for notifications
5. **Users** — Invite your team members

---

## 3. Dashboard

The Dashboard is the central command center, providing an at-a-glance view of the entire portfolio.

### 3.1 KPI Cards

Five stat cards appear at the top of the Dashboard:

| Card | Description |
|---|---|
| **Total AUM** | Combined value of all active loans and fund assets under management |
| **Pipeline Deals** | Count of deals currently in origination stages (not yet funded) |
| **Delinquent Loans** | Count of loans with missed payments; turns amber/red when non-zero |
| **Fund Investors** | Total investor count across all active funds |
| **Pending Submissions** | Count of broker portal submissions awaiting review; turns amber when non-zero |

Clicking any card navigates directly to the relevant list.

### 3.2 Deal Pipeline Chart

A horizontal bar chart shows deal counts by stage. Click any stage label to filter the Deals list to that stage.

### 3.3 Recent Activity Feed

The feed shows the latest 12 events across the platform: payments received, deal stage changes, capital calls issued, and loan activations. Each entry is timestamped and links to the relevant record.

### 3.4 Quick Actions

Six shortcut cards provide one-click access to the most common workflows: New Lead, New Deal, Loans, Funds, Investors, and Audit Log.

---

## 4. Lead Management

### 4.1 Creating a Lead

Navigate to **Leads → + New Lead**. Complete the intake form:

- **Borrower Name, Email, Phone** — Primary contact details
- **Requested Loan Amount** — Approximate amount; refined later in the deal
- **Product Type** — Bridge, construction, rehab, commercial, etc.
- **Source** — Referral, website, broker, cold outreach, etc.
- **Notes** — Internal notes visible to the origination team

Leads do not require a property address at this stage.

### 4.2 Lead Statuses

Leads progress through the following statuses:

| Status | Meaning |
|---|---|
| **New** | Just captured; not yet contacted |
| **Contacted** | Initial outreach made |
| **Qualified** | Borrower meets basic criteria; ready for deal creation |
| **Converted** | Converted to a formal deal |
| **Disqualified** | Does not meet criteria; archived but retained for reporting |

### 4.3 Converting a Lead to a Deal

Open the lead detail page and click **Convert to Deal**. The borrower's name, email, and phone are pre-filled in the deal creation form. Complete the property and loan details, then save.

---

## 5. Deal Origination

### 5.1 Creating a Deal

Navigate to **Deals → + New Deal** (or convert from a lead). The deal form collects:

**Borrower Information**
- First name, last name, email, phone, company
- Co-borrower name (optional)
- Credit score

**Property Details**
- Full address (street, city, state, ZIP)
- Property type: SFR, Multi-Family, Commercial, Condo, Land, Mixed-Use
- As-is value (used to calculate LTV in real time)
- ARV (After Repair Value) — for bridge and rehab loans

**Loan Parameters**
- Product type, loan purpose, loan amount
- Interest rate, term (months), payment type (Interest Only or Amortizing)
- LTV is calculated automatically
- Construction/rehab budget and draw count (for applicable products)

**Assignment**
- Assigned Loan Officer
- **Broker** — Select from registered brokers to assign at origination

**Seed Defaults** — When checked (default), the system auto-creates the standard document checklist and conditions for the selected product.

### 5.2 Deal Stages

Deals advance through the following pipeline stages:

| Stage | Description |
|---|---|
| **Application** | Initial deal created |
| **Processing** | Documents being collected |
| **Underwriting** | Credit and property analysis |
| **Approved** | Deal approved for funding |
| **Conditional Approval** | Approved subject to conditions |
| **Clear to Close** | All conditions satisfied |
| **Closing** | Loan documents being executed |
| **Funded** | Loan disbursed; automatically converts to an active Loan |
| **Withdrawn** | Borrower withdrew |
| **Declined** | Lender declined the application |

### 5.3 Deal Detail Page

The deal detail page contains the following tabs:

- **Overview** — Core loan parameters, LTV, ARV, and key dates
- **Documents** — Upload and track required documents with status (Pending / Received / Approved)
- **Conditions** — PTD (Prior to Draw) and PTC (Prior to Close) conditions checklist
- **Fees** — Origination fees, processing fees, and other charges
- **Notes** — Internal team notes with timestamps
- **eSign** — DocuSign envelope management
- **Credit Bureau** — Soft/hard pull requests and credit report storage
- **Broker** — Assigned broker, fee type, and commission amount

### 5.4 Assigning a Broker to a Deal

On the Deal Create or Deal Edit form, use the **Broker** dropdown to assign a registered broker. The broker's default fee type and value are pre-filled but can be overridden. The assignment is also visible in the Broker Management section.

---

## 6. Loan Servicing

### 6.1 Loan Activation

When a deal is moved to **Funded** stage, the system automatically creates an active Loan record. The loan inherits all deal parameters: borrower, property, loan amount, rate, term, and product type.

### 6.2 Loan Statuses

| Status | Description |
|---|---|
| **Active** | Current and performing |
| **Delinquent** | One or more payments past due |
| **Matured** | Reached maturity date without payoff |
| **Paid Off** | Fully repaid |
| **Defaulted** | In formal default |

### 6.3 Recording Payments

Open a loan's detail page and click **Record Payment**. Enter the payment date, amount, and type (regular, partial, or interest-only). The system updates the next due date and payment history automatically.

### 6.4 Delinquency Management

The **Delinquent Loans** sidebar link is a pre-filtered view showing all loans with missed payments. The **Days Past Due** column shows how long each loan has been delinquent. Use this view for daily collections monitoring.

### 6.5 Maturity Alerts

The **Maturing Soon** view shows loans within 90 days of their maturity date. Proactively contact borrowers for extension agreements or payoff arrangements before maturity.

### 6.6 Payoff Requests

Navigate to **Loans → Payoff Requests** to manage borrower payoff requests. Click **Request Payoff** on a loan detail page to generate a payoff statement with per-diem interest calculation. Share the statement with the borrower directly from the platform.

---

## 7. Fund Management

### 7.1 Creating a Fund

Navigate to **Funds → + New Fund**. Define the fund name, target size, strategy (bridge, construction, etc.), management fee, and performance fee. Set the fund's open/close dates.

### 7.2 Capital Calls

Issue capital calls from the fund detail page. Specify the call amount, due date, and purpose. Investors receive email notifications automatically. Track funding status (Pending / Partially Funded / Fully Funded) from the capital call list.

### 7.3 Distributions

Record distributions from the fund detail page. Specify the distribution date, amount per unit, and distribution type (income, return of capital, etc.). Investors receive email notifications and can view distributions in the Investor Portal.

### 7.4 Fund Performance

The fund detail page shows: committed vs deployed capital, investor count, average subscription size, and target vs actual returns. Use **Reports → Fund Reports** to generate quarterly investor statements.

---

## 8. Investor Management

### 8.1 Onboarding an Investor

Navigate to **Investors → + New Investor**. Complete the KYC form: name, entity type, email, phone, address, tax ID, and accreditation status. Upload supporting documents (ID, accreditation certificate, subscription agreement).

### 8.2 Subscriptions

Link an investor to a fund via the **Subscriptions** tab on the investor detail page. Enter the committed amount and subscription date. The investor's capital call obligations are calculated automatically.

### 8.3 Investor Portal

Investors access a self-service portal at `/investor-portal`. They log in via a secure link sent to their registered email. The portal shows: fund subscriptions, capital call history, distribution history, and tax documents.

### 8.4 Tax Forms

Navigate to **Tax Forms** to generate annual 1099-INT and K-1 forms. Click **Send to Investors** to email forms directly. Track delivery status (Sent / Downloaded / Not Sent) from the distribution log.

---

## 9. Broker Management

### 9.1 Adding a Broker

Navigate to **Brokers → + New Broker**. Complete the broker profile:

- **Name, Email, Phone** — Primary contact details
- **NMLS ID** — National Mortgage Licensing System identifier
- **State/Province** — Licensing jurisdiction
- **Brokerage** — Link to a registered brokerage (optional)
- **Default Fee Type** — Flat dollar amount, Percentage of loan, or Points
- **Default Fee Value** — Pre-filled when assigning the broker to a deal

### 9.2 Broker Detail Page Tabs

| Tab | Description |
|---|---|
| **Overview** | Profile, contact details, and performance summary |
| **Deals** | All deals assigned to this broker |
| **Commissions** | Commission ledger with paid/pending totals and 12-month bar chart |
| **Submissions** | Deals submitted via the Broker Portal |

### 9.3 Commission Ledger

The **Commissions** tab shows all commissions linked to a broker. The monthly bar chart displays paid vs pending commissions over the last 12 months, giving management a quick view of broker cost trends. Use **Record Commission** to manually log a commission entry.

### 9.4 Reviewing Broker Portal Submissions

The **Submissions** tab shows all deals submitted by the broker through the Broker Portal. Each submission includes borrower details, loan parameters, and the broker's notes.

Use the **Review** dropdown to update a submission's status:

| Status | Action |
|---|---|
| **Under Review** | Lender is evaluating the submission |
| **Approved** | Submission approved; broker notified by email |
| **Declined** | Submission declined; broker notified by email |
| **Converted** | Submission converted to a Deal; a new Deal record is automatically created and pre-populated with the borrower and loan details from the submission |

The broker receives an email notification whenever the status changes.

---

## 10. Broker Portal (Broker-Facing)

The Broker Portal is a separate interface for brokers to submit deals, track commissions, and view their performance — without access to the internal lending platform.

### 10.1 Accessing the Portal

Brokers navigate to `/broker-portal/login` and enter their registered email address. A **magic link** is sent to their inbox — clicking it logs them in instantly. No password is required. Sessions are valid for **24 hours**. Brokers receive an automated reminder email approximately 1 hour before their session expires.

### 10.2 Dashboard

The broker portal dashboard shows:
- Total submissions, approved deals, and pending commissions
- Recent submission activity
- Broker profile summary

### 10.3 Submitting a Deal

Click **Submit a Deal** on the Dashboard or My Deals tab. The 3-step wizard collects:

**Step 1 — Borrower Information**
- First name, last name, email, phone
- Credit score

**Step 2 — Property & Loan Details**
- Property address, city, state, ZIP
- Property type, loan purpose, product type
- Loan amount, LTV, ARV (optional)
- Broker notes

**Step 3 — Review & Submit**
- Summary of all entered data
- Option to save as draft or submit

Drafts are saved automatically and can be resumed at any time from the My Deals tab.

### 10.4 Tracking Submissions

The **My Deals** tab shows all submissions with their current status. Brokers receive email notifications when a lender updates the status of their submission.

### 10.5 Commission Statements

The **Commissions** tab shows the broker's full commission history with paid and pending totals. Use the **From/To** date pickers to filter by date range, then click **Statement** to download a print-ready HTML document. Use the browser's Print function (Ctrl+P / Cmd+P) to save as PDF.

### 10.6 Leaderboard

The **Leaderboard** tab shows broker rankings by total deal volume. Switch between **YTD**, **MTD**, and **All-Time** views. The broker's own rank is highlighted with a medal icon.

---

## 11. Underwriting & Compliance

### 11.1 Eligibility Checks

When a deal is advanced to **Underwriting** stage, the system automatically runs an eligibility check against the per-product rules configured in Tenant Configuration. Violations appear as an amber banner on the deal detail page and auto-generate conditions.

Eligibility rules include: maximum LTV, minimum credit score, loan amount range, minimum DSCR, maximum term, and insurance requirements.

### 11.2 Conditions Management

Conditions are categorised as **PTD** (Prior to Draw) or **PTC** (Prior to Close). Each condition has a status: Open, Waived, or Satisfied. The conditions checklist is auto-seeded from the product template when a deal is created.

### 11.3 Decision Memos

Generate a formal decision memo from the deal detail page. The memo includes the borrower summary, property details, loan parameters, LTV analysis, and the underwriter's recommendation. Download as PDF for file retention.

---

## 12. eSign & Documents

### 12.1 Document Checklist

The **Documents** tab on a deal detail page shows the required document checklist. Upload documents directly by clicking the upload icon next to each item. Set the status to Received or Approved as documents are reviewed.

### 12.2 eSign Envelopes

The **eSign** tab allows you to create DocuSign-compatible envelopes for loan documents. Select the signatories, upload the document, and send for signature. Track envelope status (Sent / Delivered / Signed / Completed / Declined) in real time.

---

## 13. Reports & Analytics

Navigate to **Reports** to access the following report categories:

| Report | Description |
|---|---|
| **Pipeline Report** | All active deals by stage, LO, and product type |
| **Funded Loans Report** | Loans funded in a date range with key metrics |
| **Portfolio Report** | Active loan portfolio with status, LTV, and performance |
| **Delinquency Report** | All delinquent loans with days past due |
| **Fund Report** | Fund performance, capital deployment, and investor summary |
| **Broker Report** | Broker volume, commissions paid, and submission conversion rate |
| **Commission Report** | All commissions by broker, status, and date range |

All reports have an **Export** button that downloads the data as a CSV file.

---

## 14. Administration & Configuration

### 14.1 Tenant Configuration

Navigate to **Admin → Tenant Configuration** to manage:

- **Custom Products** — Define loan products with rate ranges, LTV limits, and fee defaults
- **Document & Condition Templates** — Set the standard checklist auto-seeded on new deals
- **Eligibility Rules** — Per-product underwriting limits
- **Fee Defaults** — Default fees auto-seeded when a deal is created
- **Email Configuration** — Connect your email provider
- **Branding** — Platform name and logo

### 14.2 User Management

Navigate to **Admin → Users** to invite team members. Assign roles (Admin or User) and manage access. Admins can promote users to Admin from the user detail page.

### 14.3 Setup Wizard

The **Setup** page guides new accounts through the initial configuration checklist. The Dashboard banner disappears once all setup steps are complete.

---

## 15. Roles & Permissions

| Role | Capabilities |
|---|---|
| **Admin** | Full access to all modules, including tenant configuration, user management, and all reports |
| **User** | Access to origination, servicing, and broker modules; cannot access tenant configuration or user management |

Role-based navigation filtering hides irrelevant sections for non-admin users. Sensitive operations (tenant config, user promotion) are gated to Admin role only.

---

## 16. Notifications & Alerts

LendAutomate sends automated email notifications for the following events:

| Event | Recipient |
|---|---|
| New user invited | Invited user |
| Deal stage changed | Assigned Loan Officer |
| Capital call issued | All fund investors |
| Distribution recorded | All fund investors |
| Broker submission status changed | Broker |
| Broker portal session expiring | Broker (1 hour before expiry) |
| Maturity alert (30 days) | Assigned Loan Officer |
| Delinquency alert | Assigned Loan Officer |

Notification settings can be configured in **Admin → Tenant Configuration → Notifications**.

---

## 17. Audit Log

Navigate to **Audit Log** to view a complete, tamper-proof record of all actions taken in the platform. Each entry includes:

- Timestamp (UTC)
- User who performed the action
- Action type (created, updated, deleted, stage changed, etc.)
- Entity type and ID
- Before/after values for field changes

The audit log is read-only and cannot be modified or deleted. Use the search and date filters to find specific events.

---

## 18. Troubleshooting

### Common Issues

**The + New Broker dialog crashes with a Select error**
This was a known issue in earlier versions (empty Select.Item value). It has been fixed in version 2.0. If you encounter it, refresh the page and try again.

**Broker portal magic link not arriving**
Check your spam folder. Magic links expire after 24 hours. If the link has expired, return to `/broker-portal/login` and request a new one.

**Deal eligibility check shows violations**
Review the per-product eligibility rules in Tenant Configuration. Violations are informational — they generate conditions but do not block stage advancement. Waive conditions with a note if they do not apply.

**Commission statement shows no data**
Ensure the date range selected includes periods when commissions were recorded. Commissions must be linked to a deal to appear on the statement.

**Broker submission not appearing in Submissions tab**
Submissions are linked to the broker by their email address. Ensure the broker's email in the portal matches their registered email in the Brokers list.

### Getting Help

Click the **?** button in the sidebar footer on any page to open the context-sensitive help panel. Each page has a dedicated help entry with section explanations, pro tips, and video tutorials.

For technical support, contact your system administrator or visit the support portal.

---

*LendAutomate User Manual — Version 2.0 — February 2026*
