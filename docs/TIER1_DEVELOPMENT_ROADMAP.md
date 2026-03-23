# LendAutomate — Tier 1 Critical Features: In-Depth Development Roadmap

**Version:** 1.0  
**Date:** March 23, 2026  
**Scope:** Seven revenue-blocking features required for competitive parity with Mortgage Automator and Liquid Logics  
**Architecture:** tRPC + Drizzle ORM + MySQL + React 19 + Tailwind 4  
**Estimated Total Duration:** 14–18 weeks (one developer, sequential delivery)

---

## Executive Summary

The schema audit of the current codebase reveals that LendAutomate already has significant database scaffolding for several Tier 1 features — `achMandates`, `achPayments`, `paymentTransactions`, `paymentLedger`, `loanSchedule`, `collectionStrategies`, `collectionCases`, `promiseToPay`, and `collectionActivities` tables all exist. This means the roadmap is not starting from zero; it is completing partially built systems and adding net-new modules. The seven features are sequenced to minimize dependency risk: payment infrastructure must come first because NSF tracking, collections automation, partial paydowns, and investor replacement all depend on a functioning payment engine.

---

## Dependency Map

```
Feature 1: Payment Processing Engine (ACH/EFT + AutoPay + Recurring Schedules)
    └─► Feature 2: NSF Tracking Module (depends on payment return events)
    └─► Feature 5: Partial Paydown with Automated Distribution (depends on payment posting)
    └─► Feature 4: Investor Replacement Mid-Deal (depends on payment distribution engine)

Feature 3: Collections Automation (depends on payment delinquency detection from Feature 1)

Feature 6: Power of Sale / Foreclosure Module (independent; depends only on loan data)

Feature 7: A/B-Piece (Tranche) Loan Support (independent; extends investor/fund data model)
```

---

## Feature 1: Payment Processing Engine

**Estimated Duration:** 3–4 weeks  
**Priority:** Must ship first — all other Tier 1 features depend on it  
**Current State:** Schema tables `achMandates`, `achPayments`, `paymentTransactions`, `paymentLedger`, and `loanSchedule` exist. The `ach.ts` router has ~292 lines with mandate creation, listing, and simulated payment initiation. The `servicing.ts` router has ~1,341 lines with loan activation and schedule generation. **What is missing:** real Stripe ACH integration (currently simulated), AutoPay enrollment UI, recurring payment scheduler cron, payment posting to ledger, and the borrower-facing payment portal page.

### Phase 1.1 — Stripe ACH Integration (Week 1)

The simulated Stripe helpers in `ach.ts` (lines 19–53) must be replaced with real Stripe SDK calls. The integration requires the Stripe secret key added via `webdev_request_secrets`, then the following procedures must be updated:

**`createMandate`** — Replace the simulated `createStripeCustomer` and `createStripePaymentMethod` with real Stripe API calls: `stripe.customers.create()` and `stripe.paymentMethods.attach()`. Store the real `stripeCustomerId` and `stripePaymentMethodId` in `achMandates`. Add micro-deposit verification flow using `stripe.paymentMethods.verifyMicrodeposits()` for bank account verification.

**`initiatePayment`** — Replace the simulated `createStripePaymentIntent` with `stripe.paymentIntents.create({ payment_method_types: ['us_bank_account'], confirm: true })`. Store the real `stripePaymentIntentId` in `achPayments`. Handle the `processing` → `succeeded` / `failed` status lifecycle via Stripe webhooks.

**Stripe Webhook Handler** — Add a new Express route `/api/webhooks/stripe` in `server/index.ts` that handles:
- `payment_intent.succeeded` → mark `achPayments.status = 'succeeded'`, post to `paymentTransactions` and `paymentLedger`
- `payment_intent.payment_failed` → mark `achPayments.status = 'failed'`, trigger NSF flow (Feature 2)
- `payment_method.automatically_updated` → update stored bank details in `achMandates`

**Schema additions needed:**
```sql
ALTER TABLE ach_payments ADD COLUMN stripeChargeId VARCHAR(100);
ALTER TABLE ach_payments ADD COLUMN failureCode VARCHAR(100);
ALTER TABLE ach_payments ADD COLUMN failureMessage TEXT;
ALTER TABLE ach_payments ADD COLUMN processedAt TIMESTAMP;
```

### Phase 1.2 — Recurring Payment Scheduler (Week 2)

A new cron job `server/payment-scheduler-cron.ts` must be created and registered in `server/index.ts`. It runs daily at 6:00 AM and performs the following:

1. Query `loanSchedule` for all periods where `dueDate = TODAY` and `status = 'scheduled'` and the loan has an active ACH mandate (`achMandates.status = 'active'`).
2. For each matching period, check if AutoPay is enabled on the loan (add `autoPayEnabled: boolean` to the `loans` table).
3. If AutoPay is enabled, call the `initiatePayment` logic to create an `achPayments` record and submit to Stripe.
4. Update `loanSchedule.status = 'processing'` and set `loanSchedule.achPaymentId` (add this FK column).
5. Log the run to `systemJobsLog`.

**Schema additions needed:**
```sql
ALTER TABLE loans ADD COLUMN autoPayEnabled BOOLEAN DEFAULT FALSE;
ALTER TABLE loans ADD COLUMN autoPayMandateId INT REFERENCES ach_mandates(id);
ALTER TABLE loan_schedule ADD COLUMN achPaymentId INT REFERENCES ach_payments(id);
ALTER TABLE loan_schedule ADD COLUMN autoPayAttempts TINYINT DEFAULT 0;
```

### Phase 1.3 — Payment Posting Engine (Week 2)

When a Stripe webhook confirms `payment_intent.succeeded`, the system must post the payment to the loan ledger. This logic belongs in a new helper `server/payment-posting.ts`:

1. Calculate interest accrued since `loan.lastPaymentDate` to `payment.effectiveDate` using the loan's interest rate and day-count convention (actual/365 for most private loans).
2. Allocate the payment amount: first to outstanding fees (`loanFees` where `status = 'outstanding'`), then to accrued interest, then to principal.
3. Insert a `paymentTransactions` record with the full allocation breakdown.
4. Insert corresponding `paymentLedger` entries (double-entry: debit cash received, credit interest income, credit principal reduction).
5. Update `loans.currentPrincipal`, `loans.lastPaymentDate`, `loans.nextPaymentDate`, `loans.nextPaymentAmount`.
6. Update `loanSchedule` period status to `paid`.

### Phase 1.4 — AutoPay Enrollment UI (Week 3)

The Loan Detail page (`client/src/pages/LoanDetail.tsx`) needs an **AutoPay** tab or card containing:

- A list of existing ACH mandates for the loan (from `trpc.ach.listMandates`)
- An "Add Bank Account" form (routing number, account number, account type, borrower consent checkbox)
- An "Enable AutoPay" toggle that sets `loans.autoPayEnabled = true` and links the selected mandate
- A payment schedule preview showing the next 3 upcoming auto-debit dates and amounts
- A mandate status badge (Pending Verification / Verified / Active / Suspended / Cancelled)

### Phase 1.5 — Manual Payment Recording UI (Week 3)

The existing payment recording in Loan Detail must be enhanced to support all payment methods:

- **Check payments:** check number, bank, date received, date deposited
- **Wire payments:** wire reference number, originating bank, wire date
- **Cash payments:** receipt number, received by
- All methods post through the same `payment-posting.ts` helper

### Phase 1.6 — Payment History & Ledger UI (Week 4)

A dedicated **Payments** tab on Loan Detail showing:

- Paginated payment transaction history with allocation breakdown (principal / interest / fees)
- Running balance column
- Reversal capability (admin only) with reason field
- Export to CSV button
- A mini amortization schedule showing paid vs. upcoming periods with color-coded status

**Testing Requirements:** Stripe webhook simulation tests, payment allocation unit tests (verify interest calculation, principal reduction, fee priority), AutoPay cron integration tests, and UI tests for mandate creation flow.

---

## Feature 2: NSF Tracking Module

**Estimated Duration:** 1.5 weeks  
**Dependency:** Feature 1 (Stripe webhook for `payment_intent.payment_failed`)  
**Current State:** `paymentTransactions` has `transactionType: 'nsf_return'`, `nsfFeeAssessed`, and `nsfReturnDate` fields. `loanFees` has `feeType: 'nsf_fee'`. **What is missing:** the NSF workflow orchestrator, NSF letter generation, automated notifications, and the NSF management UI.

### Phase 2.1 — NSF Event Handler (Week 5, Days 1–3)

When Stripe fires `payment_intent.payment_failed` with `failure_code: 'insufficient_funds'` or `'account_closed'`, a new helper `server/nsf-handler.ts` must:

1. Update `achPayments.status = 'returned'` and set `failureCode`, `failureMessage`.
2. Update the original `paymentTransactions` record: set `status = 'returned'`, populate `nsfReturnDate`.
3. Assess an NSF fee: insert a `loanFees` record with `feeType = 'nsf_fee'`, using the tenant's configured NSF fee amount (add `nsfFeeAmount` to `tenantSettings`).
4. Insert a `paymentLedger` entry reversing the original payment allocation.
5. Revert `loanSchedule` period back to `scheduled` status.
6. Update `loans.currentPrincipal` to restore the reversed principal reduction.
7. Trigger the NSF notification sequence (Phase 2.2).

### Phase 2.2 — NSF Letter Generation & Notifications (Week 5, Days 3–5)

**NSF Letter:** Reuse the existing `docTemplates` system. Add a new system template `NSF_LETTER` that merges borrower name, loan number, return date, returned amount, NSF fee assessed, and total amount now due. Generate a PDF using the existing document generation pipeline and store in S3.

**Automated notifications:** On NSF event, trigger:
- Email to borrower with the NSF letter PDF attached (via Resend)
- In-app notification to the assigned loan officer
- SMS to borrower if phone number is on file (placeholder for Feature Tier 2 SMS integration — log the intent but do not send until SMS is built)
- `notifyOwner` alert if the NSF fee exceeds a configurable threshold

**Schema addition:**
```sql
ALTER TABLE tenant_settings ADD COLUMN nsfFeeAmount DECIMAL(10,2) DEFAULT 35.00;
ALTER TABLE tenant_settings ADD COLUMN nsfNotifyBorrower BOOLEAN DEFAULT TRUE;
ALTER TABLE tenant_settings ADD COLUMN nsfNotifyLoanOfficer BOOLEAN DEFAULT TRUE;
```

### Phase 2.3 — NSF Management UI (Week 6, Days 1–3)

A new **NSF Events** section within the Collections page (or as a sub-tab on Loan Detail) showing:

- All NSF events for the tenant, filterable by date range, loan officer, and status (returned / re-presented / resolved)
- Per-event detail: original payment date, returned date, returned amount, NSF fee assessed, letter generated (with download link), re-presentation status
- **Re-present payment** action: allows the loan officer to re-initiate the ACH payment after the borrower confirms funds are available
- **Waive NSF fee** action (admin only) with reason field
- **Bulk NSF entry** for lenders who receive paper NSF notices from their bank and need to record them manually (not via Stripe)

**Testing Requirements:** NSF fee calculation unit tests, letter generation integration test, re-presentation flow test, and ledger reversal accuracy test.

---

## Feature 3: Collections Automation

**Estimated Duration:** 2 weeks  
**Dependency:** Feature 1 (payment delinquency detection)  
**Current State:** `collectionStrategies`, `collectionCases`, `promiseToPay`, and `collectionActivities` tables exist. The `collections.ts` router has ~473 lines with strategy CRUD and case management. The `Collections.tsx` page exists. **What is missing:** the automated collections engine (cron that opens cases and advances them through the sequence), the agent work queue UI, promise-to-pay tracking UI, and automated communication triggers.

### Phase 3.1 — Collections Engine Cron (Week 6, Days 3–5 + Week 7, Days 1–2)

A new cron job `server/collections-engine-cron.ts` runs daily at 7:00 AM:

**Step 1 — Delinquency Detection:** Query all active loans where `nextPaymentDate < TODAY` and `status = 'active'`. Calculate days past due (DPD) for each. For loans with no open collection case, check if DPD ≥ the tenant's strategy `triggerDpd` threshold.

**Step 2 — Case Opening:** For newly delinquent loans, auto-create a `collectionCases` record: assign the loan's loan officer as the primary agent, set `status = 'open'`, link the active `collectionStrategies` record for the tenant, and log a `collectionActivities` entry of type `case_opened`.

**Step 3 — Sequence Advancement:** For existing open cases, evaluate the current DPD against the strategy milestones:
- DPD ≥ `softReminderDpd` and `lastSoftReminderAt IS NULL` → send soft reminder email, update `lastSoftReminderAt`
- DPD ≥ `formalNoticeDpd` and `lastFormalNoticeAt IS NULL` → generate formal demand letter PDF, email to borrower, update `lastFormalNoticeAt`
- DPD ≥ `legalReferralDpd` and `legalReferralAt IS NULL` → flag case for legal review, notify loan officer, update `legalReferralAt`
- DPD ≥ `chargeOffDpd` → flag case for charge-off review

**Schema additions needed:**
```sql
ALTER TABLE collection_cases ADD COLUMN lastSoftReminderAt TIMESTAMP;
ALTER TABLE collection_cases ADD COLUMN lastFormalNoticeAt TIMESTAMP;
ALTER TABLE collection_cases ADD COLUMN legalReferralAt TIMESTAMP;
ALTER TABLE collection_cases ADD COLUMN chargeOffFlaggedAt TIMESTAMP;
ALTER TABLE collection_cases ADD COLUMN currentDpd INT DEFAULT 0;
ALTER TABLE collection_cases ADD COLUMN totalOutstanding DECIMAL(15,2);
```

### Phase 3.2 — Agent Work Queue UI (Week 7, Days 2–5)

The existing `Collections.tsx` page must be transformed from a static list into an active work queue:

**My Queue tab:** Shows only cases assigned to the logged-in user, sorted by DPD descending. Each row shows borrower name, loan number, DPD, total outstanding, last contact date, and next action due. One-click actions: "Log call", "Send reminder", "Record promise to pay", "Escalate".

**All Cases tab:** Full tenant-wide view with filters for DPD range, assigned agent, strategy, and status. Bulk actions: reassign, close, escalate.

**Case Detail drawer:** Opens on row click. Shows the full activity timeline, all communications sent, promise-to-pay history, and a notes field. Inline action buttons for each workflow step.

### Phase 3.3 — Promise-to-Pay Tracking (Week 8, Days 1–2)

The `promiseToPay` table already exists. The UI must surface it:

- "Record Promise to Pay" modal on a collection case: date promised, amount promised, payment method expected
- Cron check: daily at 8:00 AM, check all open promises where `promisedDate = TODAY`. If no payment posted, mark promise as `broken`, log activity, notify agent
- Promise history on case detail: all past promises with kept/broken status
- Dashboard metric: "Promises due today" count on the Collections page header

### Phase 3.4 — Automated Communication Templates (Week 8, Days 3–5)

Add three system document templates to the `docTemplates` table:
1. **Soft Reminder Letter** — friendly payment reminder with outstanding balance and payment options
2. **Formal Demand Letter** — legal-tone demand for payment within 10 days, with acceleration clause language
3. **Legal Referral Notice** — notice that the file has been referred to legal counsel

Each template uses the existing merge-field system. The collections engine cron calls the existing document generation pipeline to produce PDFs and emails them via Resend.

**Testing Requirements:** DPD calculation accuracy tests, case auto-opening integration test, sequence advancement unit tests, promise-to-pay breach detection test.

---

## Feature 4: Investor Replacement (Mid-Deal)

**Estimated Duration:** 2 weeks  
**Dependency:** Feature 1 (payment distribution must be functional)  
**Current State:** `investorSubscriptions`, `syndicationParticipants`, and `distributions` tables exist. The `investorPortal.ts` and `syndication.ts` routers handle investor management. **What is missing:** the investor replacement workflow, interest adjustment calculation, holdback forwarding, and the replacement UI.

### Phase 4.1 — Replacement Data Model (Week 9, Days 1–2)

Add an `investorReplacements` table to track the full audit trail of every replacement event:

```sql
CREATE TABLE investor_replacements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenantId INT NOT NULL REFERENCES tenants(id),
  loanId INT NOT NULL REFERENCES loans(id),
  outgoingInvestorId INT NOT NULL REFERENCES investors(id),
  incomingInvestorId INT NOT NULL REFERENCES investors(id),
  replacementDate TIMESTAMP NOT NULL,
  -- Outgoing investor settlement
  outgoingPrincipalBalance DECIMAL(15,2) NOT NULL,
  outgoingAccruedInterest DECIMAL(15,2) NOT NULL,
  outgoingHoldbackBalance DECIMAL(15,2) NOT NULL DEFAULT 0,
  outgoingTotalSettlement DECIMAL(15,2) NOT NULL,
  -- Incoming investor terms
  incomingPrincipalAmount DECIMAL(15,2) NOT NULL,
  incomingInterestRate DECIMAL(6,4) NOT NULL,
  incomingEffectiveDate TIMESTAMP NOT NULL,
  -- Status
  status ENUM('pending','approved','completed','cancelled') DEFAULT 'pending',
  approvedBy INT REFERENCES users(id),
  approvedAt TIMESTAMP,
  notes TEXT,
  createdBy INT REFERENCES users(id),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Phase 4.2 — Replacement Calculation Engine (Week 9, Days 3–5)

A new helper `server/investor-replacement.ts` must implement:

**Interest Accrual Calculation:** Calculate interest owed to the outgoing investor from their last payment date to the replacement date. Use the loan's day-count convention (actual/365). This becomes the `outgoingAccruedInterest` field.

**Holdback Forwarding:** If the loan is a construction loan with a holdback balance, calculate the outgoing investor's proportional share of the remaining holdback and record it as `outgoingHoldbackBalance`. The incoming investor assumes this holdback obligation.

**Settlement Statement Generation:** Generate a PDF settlement statement for the outgoing investor showing: original investment amount, principal repaid to date, accrued interest through replacement date, holdback balance transferred, and net settlement amount. Store in S3 and link to the replacement record.

**Subscription Update:** Update `investorSubscriptions`: mark the outgoing investor's subscription as `replaced` with `replacedAt` and `replacementId`. Create a new subscription for the incoming investor with the new terms.

### Phase 4.3 — Replacement Workflow UI (Week 10, Days 1–3)

On the Loan Detail page, add an **Investors** tab (or enhance the existing investor section) with:

- Current investor list showing each investor's principal balance, accrued interest to date, and holdback share
- **Replace Investor** button per investor row (admin only)
- Replacement wizard (3 steps):
  1. **Select incoming investor** — search existing investors or create new
  2. **Review settlement** — shows calculated accrued interest, holdback transfer, and settlement amount for the outgoing investor
  3. **Confirm & execute** — requires admin approval, generates settlement statement PDF, updates all records

### Phase 4.4 — Post-Replacement Distribution Routing (Week 10, Days 4–5)

After replacement, all future payment distributions must route to the incoming investor. Update the distribution engine in `server/routers/funds.ts` to check `investorSubscriptions` for `status = 'active'` (not `replaced`) when calculating distribution allocations.

**Testing Requirements:** Interest accrual calculation unit tests (multiple day-count scenarios), holdback forwarding accuracy test, settlement statement generation test, distribution routing post-replacement test.

---

## Feature 5: Partial Paydown with Automated Distribution

**Estimated Duration:** 1.5 weeks  
**Dependency:** Feature 1 (payment posting engine)  
**Current State:** `paymentTransactions` has `transactionType: 'extra_principal'`. The `payoffRequests` table exists for full payoffs. **What is missing:** the partial paydown workflow, investor distribution calculation, collateral discharge tracking, and the UI.

### Phase 5.1 — Partial Paydown Engine (Week 11, Days 1–3)

Extend `server/payment-posting.ts` with a `processPartialPaydown()` function:

1. Accept: loan ID, paydown amount, effective date, payment method, and optional collateral discharge flag.
2. Validate: paydown amount must not exceed `loans.currentPrincipal`.
3. Post to `paymentTransactions` with `transactionType = 'extra_principal'`.
4. Update `loans.currentPrincipal` by subtracting the paydown amount.
5. Recalculate the remaining amortization schedule: update all future `loanSchedule` periods with new payment amounts based on the reduced principal (for amortizing loans) or update the interest-only payment amount (for IO loans).
6. If the loan has investor subscriptions, calculate each investor's proportional share of the paydown and create `distributionAllocations` records.
7. If `collaterlDischarge = true`, flag the loan for collateral/blanket discharge processing (add `partialDischargeRequested: boolean` to `loans`).

### Phase 5.2 — Collateral Discharge Tracking (Week 11, Days 3–4)

Add a `collateralDischarges` table:

```sql
CREATE TABLE collateral_discharges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenantId INT NOT NULL REFERENCES tenants(id),
  loanId INT NOT NULL REFERENCES loans(id),
  paymentTransactionId INT REFERENCES payment_transactions(id),
  propertyAddress TEXT NOT NULL,
  dischargeType ENUM('partial','blanket','full') NOT NULL,
  requestedDate TIMESTAMP NOT NULL,
  approvedDate TIMESTAMP,
  registeredDate TIMESTAMP,
  status ENUM('requested','approved','registered','completed') DEFAULT 'requested',
  notes TEXT,
  createdBy INT REFERENCES users(id),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Phase 5.3 — Partial Paydown UI (Week 11, Days 4–5 + Week 12, Day 1)

On Loan Detail, add a **Record Partial Paydown** action (in the payments section):

- Amount field with validation (must be ≤ current principal)
- Effective date picker
- Payment method selector
- "Request collateral discharge" checkbox (shows property address field when checked)
- Preview panel: shows new principal balance, updated monthly payment amount, and each investor's distribution share
- Confirmation step with summary before posting

**Testing Requirements:** Paydown calculation unit tests, amortization recalculation accuracy test, investor distribution proportionality test, collateral discharge workflow test.

---

## Feature 6: Power of Sale / Foreclosure Module

**Estimated Duration:** 2 weeks  
**Dependency:** None (independent module; reads from `loans` and `collectionCases`)  
**Current State:** No foreclosure-specific tables or UI exist. The collections module provides the upstream delinquency context.

### Phase 6.1 — Foreclosure Data Model (Week 12, Days 2–5)

Create a `foreclosureProceedings` table:

```sql
CREATE TABLE foreclosure_proceedings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenantId INT NOT NULL REFERENCES tenants(id),
  loanId INT NOT NULL REFERENCES loans(id),
  collectionCaseId INT REFERENCES collection_cases(id),
  proceedingType ENUM('power_of_sale','judicial_foreclosure','deed_in_lieu','short_sale') NOT NULL,
  jurisdiction VARCHAR(100) NOT NULL,
  -- Key dates
  initiatedDate TIMESTAMP NOT NULL,
  noticeOfDefaultDate TIMESTAMP,
  noticeOfSaleDate TIMESTAMP,
  redemptionPeriodEndDate TIMESTAMP,
  saleDate TIMESTAMP,
  completedDate TIMESTAMP,
  -- Financial
  outstandingBalance DECIMAL(15,2) NOT NULL,
  accruedInterest DECIMAL(15,2) NOT NULL DEFAULT 0,
  legalFees DECIMAL(15,2) NOT NULL DEFAULT 0,
  totalClaimAmount DECIMAL(15,2) NOT NULL,
  saleProceeds DECIMAL(15,2),
  deficiencyAmount DECIMAL(15,2),
  -- Status
  status ENUM('initiated','notice_issued','sale_scheduled','sale_completed','redeemed','cancelled') DEFAULT 'initiated',
  assignedLegalCounsel VARCHAR(300),
  legalCounselEmail VARCHAR(200),
  notes TEXT,
  createdBy INT REFERENCES users(id),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE foreclosure_timeline (
  id INT AUTO_INCREMENT PRIMARY KEY,
  proceedingId INT NOT NULL REFERENCES foreclosure_proceedings(id),
  tenantId INT NOT NULL REFERENCES tenants(id),
  eventType VARCHAR(100) NOT NULL,
  eventDate TIMESTAMP NOT NULL,
  description TEXT NOT NULL,
  documentUrl TEXT,
  createdBy INT REFERENCES users(id),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Phase 6.2 — Foreclosure Workflow Engine (Week 13, Days 1–3)

A new `server/routers/foreclosure.ts` router with the following procedures:

- **`initiate`** — Create a `foreclosureProceedings` record from a collection case. Calculate total claim amount (outstanding principal + accrued interest + assessed fees). Generate a Notice of Default document using the existing doc template system.
- **`updateStatus`** — Advance the proceeding through its status lifecycle. Each status change logs a `foreclosure_timeline` entry and triggers appropriate notifications.
- **`recordSaleResult`** — Record sale proceeds, calculate deficiency or surplus, update loan status to `foreclosed`, and trigger investor distribution of sale proceeds.
- **`generateNotice`** — Generate jurisdiction-appropriate notice documents (Notice of Default, Notice of Sale) using the doc template system.
- **`list`** — List all active foreclosure proceedings for the tenant with DPD, status, and next action date.

### Phase 6.3 — Foreclosure Management UI (Week 13, Days 3–5 + Week 14, Days 1–2)

A new page `client/src/pages/ForeclosureProceedings.tsx` accessible from the main sidebar:

**List view:** All active proceedings with columns for borrower name, property address, proceeding type, DPD, status, next key date, and assigned counsel. Color-coded status badges. Filterable by status, jurisdiction, and date range.

**Detail view / drawer:** Full proceeding timeline (visual timeline component showing all milestone dates), financial summary (claim amount, legal fees, sale proceeds if applicable), document list with download links, and action buttons for each workflow step.

**Initiate from Collection Case:** On the Collection Case detail, add an "Initiate Foreclosure" button that pre-fills the proceeding form with loan data and collection history.

**Jurisdiction Templates:** A configuration section (in Tenant Config) where admins can set default notice periods and required documents for their primary jurisdiction (e.g., Ontario: 35-day redemption period; California: 21-day notice of sale).

**Testing Requirements:** Proceeding initiation unit test, status lifecycle transition tests, claim amount calculation test, sale proceeds distribution test.

---

## Feature 7: A/B-Piece (Tranche) Loan Support

**Estimated Duration:** 2.5 weeks  
**Dependency:** None (extends the existing investor/fund data model)  
**Current State:** `investorSubscriptions` supports a single investor class per loan. `syndicationParticipants` has `participationPct` but no class hierarchy. **What is missing:** a tranche data model, class-specific interest rates and payment priorities, and the tranche management UI.

### Phase 7.1 — Tranche Data Model (Week 14, Days 3–5)

Create `loanTranches` and `trancheInvestors` tables:

```sql
CREATE TABLE loan_tranches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenantId INT NOT NULL REFERENCES tenants(id),
  loanId INT NOT NULL REFERENCES loans(id),
  trancheName VARCHAR(100) NOT NULL,  -- e.g., "Senior A", "Mezzanine B", "Equity C"
  trancheClass ENUM('senior','mezzanine','subordinate','equity') NOT NULL,
  priority INT NOT NULL,  -- 1 = paid first, 2 = paid second, etc.
  principalAmount DECIMAL(15,2) NOT NULL,
  interestRate DECIMAL(6,4) NOT NULL,  -- annual rate as decimal (e.g. 0.0850 = 8.50%)
  paymentType ENUM('interest_only','amortizing','accruing') NOT NULL DEFAULT 'interest_only',
  -- Accruing tranches (e.g., equity) defer interest until payoff
  accruingInterest DECIMAL(15,2) DEFAULT 0,
  -- Status
  status ENUM('active','paid_off','defaulted') DEFAULT 'active',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE tranche_investors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenantId INT NOT NULL REFERENCES tenants(id),
  trancheId INT NOT NULL REFERENCES loan_tranches(id),
  investorId INT NOT NULL REFERENCES investors(id),
  allocationPct DECIMAL(6,4) NOT NULL,  -- investor's share of this tranche (e.g. 0.50 = 50%)
  allocationAmount DECIMAL(15,2) NOT NULL,
  status ENUM('active','replaced','paid_out') DEFAULT 'active',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Phase 7.2 — Tranche Payment Distribution Engine (Week 15, Days 1–3)

Extend `server/payment-posting.ts` with a `distributeToTranches()` function:

**Waterfall logic:** When a payment is received on a tranche loan, distribute proceeds in priority order:
1. Senior tranche (priority 1): receives interest first, then principal per its payment type
2. Mezzanine tranche (priority 2): receives interest only if senior is current; principal only after senior is paid off
3. Subordinate/Equity (priority 3+): receives remainder

**Accruing interest:** For tranches with `paymentType = 'accruing'`, add daily interest to `accruingInterest` without requiring a cash payment. At payoff, the full accrued amount is due.

**Investor allocation:** After tranche-level distribution, split each tranche's proceeds among its `trancheInvestors` by `allocationPct`. Create `distributionAllocations` records for each investor.

### Phase 7.3 — Tranche Management UI (Week 15, Days 3–5 + Week 16, Days 1–2)

On the Deal Create and Deal Detail pages, add a **Tranche Structure** section:

**Deal Create wizard — new step:** "Loan Structure" step (appears after loan terms). Toggle between "Single Investor" and "Tranche Structure". If tranche is selected, show a dynamic table where the user adds tranches (name, class, priority, principal amount, interest rate, payment type). Validate that tranche principal amounts sum to the total loan amount.

**Deal Detail / Loan Detail — Tranche tab:**
- Visual tranche waterfall diagram (horizontal bar chart showing each tranche's size and priority)
- Per-tranche investor assignment: search and assign investors to each tranche with allocation percentages
- Tranche performance: current balance, accrued interest, payments received to date per tranche
- Waterfall simulation: "What if" calculator showing how a given payment amount would be distributed across tranches

**Investor Portal:** Investors in a tranche loan see only their tranche's data (balance, interest rate, payment history) — not the full loan structure. Add tranche context to `investorSubscriptions` by linking to `trancheInvestors`.

**Testing Requirements:** Waterfall distribution unit tests (multiple payment scenarios including partial payments), accruing interest calculation test, investor portal data isolation test (investor A cannot see tranche B data).

---

## Summary Timeline

| Week | Feature | Deliverable |
|---|---|---|
| 1 | Feature 1 | Stripe ACH integration (real API, webhooks) |
| 2 | Feature 1 | Recurring payment scheduler cron + payment posting engine |
| 3 | Feature 1 | AutoPay enrollment UI + manual payment recording UI |
| 4 | Feature 1 | Payment history & ledger UI + full test suite |
| 5 | Feature 2 | NSF event handler + letter generation + notifications |
| 6 | Feature 2 + 3 | NSF management UI + Collections engine cron (start) |
| 7 | Feature 3 | Collections engine cron (complete) + agent work queue UI |
| 8 | Feature 3 | Promise-to-pay tracking + automated communication templates |
| 9 | Feature 4 | Investor replacement data model + calculation engine |
| 10 | Feature 4 | Replacement workflow UI + post-replacement distribution routing |
| 11 | Feature 5 | Partial paydown engine + collateral discharge tracking + UI |
| 12 | Feature 6 | Foreclosure data model + workflow engine (start) |
| 13 | Feature 6 | Foreclosure workflow engine (complete) + management UI |
| 14 | Feature 6 + 7 | Foreclosure UI complete + Tranche data model |
| 15 | Feature 7 | Tranche payment distribution engine + management UI (start) |
| 16 | Feature 7 | Tranche management UI (complete) + investor portal tranche view |
| 17–18 | All | Integration testing, performance testing, documentation, release |

---

## Schema Change Summary

The following columns and tables must be added across all seven features. All changes should be applied via `webdev_execute_sql` after generating migration SQL with `pnpm drizzle-kit generate`.

| Table | Change | Feature |
|---|---|---|
| `ach_payments` | Add `stripeChargeId`, `failureCode`, `failureMessage`, `processedAt` | F1 |
| `loans` | Add `autoPayEnabled`, `autoPayMandateId`, `partialDischargeRequested` | F1, F5 |
| `loan_schedule` | Add `achPaymentId`, `autoPayAttempts` | F1 |
| `tenant_settings` | Add `nsfFeeAmount`, `nsfNotifyBorrower`, `nsfNotifyLoanOfficer` | F2 |
| `collection_cases` | Add `lastSoftReminderAt`, `lastFormalNoticeAt`, `legalReferralAt`, `chargeOffFlaggedAt`, `currentDpd`, `totalOutstanding` | F3 |
| `investor_replacements` | New table | F4 |
| `collateral_discharges` | New table | F5 |
| `foreclosure_proceedings` | New table | F6 |
| `foreclosure_timeline` | New table | F6 |
| `loan_tranches` | New table | F7 |
| `tranche_investors` | New table | F7 |

---

## Testing Protocol

Each feature must achieve the following before the next feature begins:

1. **Unit tests** covering all calculation logic (interest accrual, payment allocation, waterfall distribution) with ≥ 95% coverage on financial calculation functions.
2. **Integration tests** covering the full happy path and at least two error paths (e.g., insufficient funds, invalid mandate, duplicate payment).
3. **UI smoke test** via browser: create a test loan, execute the feature end-to-end, verify the ledger entries and UI state are correct.
4. **Regression test:** run `pnpm test` and confirm zero new failures before merging.
5. **Checkpoint:** call `webdev_save_checkpoint` after each feature passes all tests.

---

*Roadmap prepared by LendAutomate product team | Next review: June 2026*
