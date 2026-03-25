# LendAutomate — Next Major Functionality Roadmap
**Prepared by:** Manus AI  
**Date:** March 2026  
**Basis:** Competitive analysis vs. LendingWise, LoanPro, Blooma AI, DigiFi, Encompass, and Calyx Point; full codebase audit of 60+ tRPC routers and 80+ pages across 515 completed sprints

---

## Executive Summary

The platform is in a strong competitive position for the private lending segment. Fund management, AI architecture, workflow automation, and the triple-portal model (borrower, broker, investor) are genuine category-defining differentiators that no single competitor replicates in full. The codebase audit confirms that several roadmap items from the original competitive analysis have already been partially or fully delivered: AutoPay enrollment is live, Twilio SMS infrastructure is wired (pending tenant credential configuration), a service worker is registered on the Investor Portal, and AI risk rating is computed by the model comparison engine.

The gaps that remain are commercially significant. The five initiatives below represent the highest-impact, most actionable next development themes — sequenced by the likelihood of appearing as a blocker in an enterprise procurement evaluation and by the effort-to-impact ratio.

---

## Current Gap Summary

The table below maps each major competitive gap identified in the analysis against its current implementation status in the codebase.

| Roadmap Initiative | Competitive Gap | Current Status |
|---|---|:---:|
| PCI-compliant payment vault | vs. LoanPro Adaptive Wallet | ❌ Not started |
| FedNow / RTP same-day disbursement | Unique differentiator | ❌ Not started |
| AutoPay enrollment & recurring scheduling | vs. LoanPro, LendingWise | ✅ Already live |
| Twilio SMS as automation action type | vs. LendingWise, LoanPro | 🟡 Infrastructure wired, UI incomplete |
| AI-powered SMS conversation agent | Unique differentiator | ❌ Not started |
| Drip campaign builder | vs. LendingWise CRM | ❌ Not started |
| Email open / click tracking | vs. LendingWise analytics | ❌ Not started |
| HMDA data collection module | vs. Encompass, Calyx Point | ❌ Not started (UI placeholder only) |
| Loan tape export (MISMO-aligned) | Opens secondary market | ❌ Not started (upgrade prompt only) |
| Note sale workflow | Unique differentiator | ❌ Not started |
| AI decision explainability layer | Regulatory readiness | ❌ Not started |
| AI deal scoring & risk rating (on DealDetail) | vs. Blooma AI | 🟡 Engine built, not surfaced on deals |
| Geographic portfolio heat map | vs. LendingWise, Blooma AI | ❌ Not started |
| Bulk import wizard (deals & contacts) | Onboarding friction | ❌ Not started |
| Progressive Web App (PWA) | vs. Encompass mobile | 🟡 Service worker registered on Investor Portal only |
| Agentic collections agent | Unique differentiator | ❌ Not started |
| Agentic document request agent | Reduces LO admin burden | ❌ Not started |
| Predictive maturity & default risk alerts | Unique differentiator | ❌ Not started |
| CFPB Section 1033 open banking ingestion | Thin-file underwriting | ❌ Not started |
| Loan Estimate & Closing Disclosure generator | vs. Encompass, Calyx Point | ❌ Not started |

---

## Priority 1 — Twilio SMS Automation (Complete the Partial Implementation)

**Why now:** The Twilio helper (`server/_core/sms.ts`) and the `smsAutomation` module guard are already in place. The notification preference engine has SMS channel stubs. The gap is purely at the automation rule engine and UI layer — adding `sms` as an action type in the visual workflow builder and exposing a per-tenant Twilio credential form in Settings → Integrations. This is the single highest-ROI initiative because the infrastructure cost has already been paid; only the surface area remains.

**What to build:**
- Add `send_sms` as a new action type in the `automation_rules` engine alongside `notify_owner` and `assess_late_fee`. The executor calls `sendSms()` from `server/_core/sms.ts`.
- Add a TCPA consent field (`smsConsentAt` timestamp) to the `borrowers` table and gate all outbound SMS on consent being present.
- Add a Twilio credential form (Account SID, Auth Token, From Number) to Settings → Integrations, stored in the existing `integration_settings` table.
- Add an SMS template editor to the Automation page with merge-tag support (`{{borrower_name}}`, `{{loan_number}}`, `{{amount_due}}`).
- Wire SMS notifications into the Collections delinquency workflow as a pre-built automation template.

**Competitive impact:** Closes the omni-channel gap vs. LendingWise and LoanPro. Directly addresses the highest-ROI automation opportunity identified in 2026 private lending research.

**Estimated effort:** 3–4 sprints (infrastructure already done; UI and executor wiring only).

---

## Priority 2 — AI Deal Scoring & Decision Explainability (Surface the Existing Engine)

**Why now:** The AI risk assessment engine (`server/modules/ai/core/riskAssessment/engine.ts`) already computes `overallRiskRating` (low/medium/high/critical) and generates recommendations and suggested conditions. The model comparison engine stores `riskRating` in the `modelScores` table. The gap is that this intelligence is not surfaced on the DealDetail page, not stored in a dedicated `aiDecisionLog` table with structured rationale, and not visible to loan officers during the underwriting workflow. Regulators in 2026 require AI systems to explain their recommendations — this initiative simultaneously closes the Blooma AI competitive gap and addresses regulatory readiness.

**What to build:**
- Create an `aiDecisionLog` table: `dealId`, `modelUsed`, `score` (0–100), `riskRating`, `topFactors` (JSON array of up to 5 factors with direction and weight), `confidenceScore`, `humanOverride` (boolean), `createdAt`.
- Add a `getDealAiScore` tRPC procedure that runs the existing risk assessment engine against a deal and persists the result to `aiDecisionLog`.
- Add an "AI Score" badge to the DealDetail header (green/amber/red based on rating) with a click-to-expand panel showing the top 5 contributing factors and the model's recommendation.
- Add an "AI Decision Audit" tab to the DealDetail page listing all historical score runs with timestamps and human override flags.
- Surface the AI score in the Kanban pipeline cards as a small coloured indicator.

**Competitive impact:** Closes the deal intelligence gap vs. Blooma AI; satisfies the 2026 regulatory expectation of AI explainability; differentiates from all six benchmarked competitors on transparency.

**Estimated effort:** 4–5 sprints.

---

## Priority 3 — Loan Tape Export & Note Sale Workflow

**Why now:** The upgrade prompt in the UI already references "Loan tape CSV/Excel export" as a compliance pack feature, confirming this was planned. The `reports.ts` router has the infrastructure for scheduled and on-demand exports. A loan tape is the minimum viable entry point for the secondary market — private lenders who want to sell loans to institutional buyers need a standardised portfolio extract as their first step. The note sale workflow then closes the loop, making Mortgage Automator the only platform that handles the full loan lifecycle from origination through note sale.

**What to build (Loan Tape — 2–3 sprints):**
- Add a `generateLoanTape` tRPC procedure that queries all active loans for the tenant and produces an Excel/CSV with MISMO-aligned fields: loan ID, borrower name, property address, original balance, current balance, interest rate, maturity date, LTV, DSCR, payment status, DPD tier, collateral description, and lien position.
- Add a "Download Loan Tape" button on the Reports page with an "as-of date" selector.
- Include a data dictionary sheet in the Excel export explaining each column.

**What to build (Note Sale Workflow — 5–6 sprints):**
- Add a `noteSales` table: `loanId`, `buyerName`, `buyerEmail`, `saleDate`, `originalBalance`, `salePrice`, `discountRate`, `servicingRetained` (boolean), `transferLetterUrl`, `status` (draft/executed/closed).
- Build a Note Sale wizard on LoanDetail: select loans → set pricing → generate term sheet PDF → record closing.
- After closing, update `loans.servicingStatus` to `sold_servicing_retained` or `sold_servicing_released`.
- Generate a loan transfer letter using the existing document template engine.
- Add a "Note Sales" section to the Reports page with a pipeline view of all active and closed note sales.

**Competitive impact:** Opens the secondary market segment; no direct competitor offers this natively at the application layer.

**Estimated effort:** 7–9 sprints combined.

---

## Priority 4 — Geographic Portfolio Heat Map

**Why now:** The Google Maps integration is already fully wired in the platform (`client/src/components/Map.tsx`). The `loans` table already stores property addresses. The gap is purely a new analytics view — a choropleth map on the Reports page that plots loan volume, average LTV, and DPD tier by US state and county. LendingWise and Blooma AI both offer this view; its absence is a visible gap in any demo to a lender with a multi-state portfolio. This is the lowest-effort initiative on the roadmap relative to its competitive visibility.

**What to build:**
- Add a `getPortfolioGeographicSummary` tRPC procedure that groups active loans by US state (extracted from property address), returning: state code, loan count, total balance, average LTV, average DPD, and count by DPD tier.
- Add a "Geographic Concentration" tab to the Reports page using the existing `MapView` component with a choropleth overlay. Colour states by loan count (white → light blue → dark blue) with a tooltip showing the summary on hover.
- Add a concentration risk alert panel below the map: flag any state where the tenant's exposure exceeds a configurable percentage of total AUM (default 30%).
- Add a county-level drill-down when a state is clicked, using the same data grouped by county.

**Competitive impact:** Closes the geographic analytics gap vs. LendingWise and Blooma AI; adds a risk management tool that loan officers and credit committees will use daily.

**Estimated effort:** 2–3 sprints.

---

## Priority 5 — Agentic Collections Agent

**Why now:** The Collections module is already one of the platform's strongest areas — bulk actions, workload widget, SLA tracking, PTP management, and AI rebalance suggestions are all live. The logical next step is to close the loop with autonomous agent-driven outreach. Research from Pennant Technologies confirms that agentic AI for collections follow-up is the highest-ROI automation opportunity for private lenders in 2026. No benchmarked competitor offers this natively. Building it now, while the Collections infrastructure is fresh, is significantly more efficient than retrofitting it later.

**What to build:**
- Create a `collectionsAgent` cron that runs nightly against all delinquent loans (DPD > 0).
- For each delinquent borrower, the agent: (1) reads the contact history to determine the last outreach date and channel, (2) selects the next action from a configurable playbook (SMS reminder → email → phone call note → escalation to collections queue), (3) executes the action autonomously using the existing `sendSms` and `sendEmail` helpers, and (4) logs every step in a new `agentWorkflowStepLog` table.
- Add a "Collections Agent" toggle to the Collections settings tab, with a configurable playbook editor (delay between steps, max outreach attempts, escalation threshold).
- Add an "Agent Activity" feed to the Collections page showing the last 50 agent actions with timestamps, borrower names, and action types.
- Human override is always available — any agent action can be cancelled or modified from the Collections page before it executes (a 1-hour pre-execution window).

**Competitive impact:** Unique differentiator — no benchmarked competitor offers autonomous collections agents. Directly reduces manual follow-up overhead for loan officers managing large delinquent portfolios.

**Estimated effort:** 5–6 sprints.

---

## Consolidated Delivery Sequence

The table below presents the five priority initiatives in recommended delivery order, with effort estimates and the competitive gap each closes.

| # | Initiative | Effort (Sprints) | Competitive Gap Closed | Impact |
|:---:|---|:---:|---|:---:|
| 1 | Twilio SMS as automation action type | 3–4 | vs. LendingWise + LoanPro omni-channel | 🔴 Critical |
| 2 | AI deal scoring & decision explainability | 4–5 | vs. Blooma AI; regulatory readiness | 🔴 Critical |
| 3a | Loan tape export (MISMO-aligned) | 2–3 | Opens secondary market | 🟠 High |
| 3b | Note sale workflow | 5–6 | Unique capability; full loan lifecycle | 🟠 High |
| 4 | Geographic portfolio heat map | 2–3 | vs. LendingWise + Blooma AI analytics | 🟡 Medium |
| 5 | Agentic collections agent | 5–6 | Unique differentiator; highest-ROI AI use case | 🔴 Critical |

**Total estimated effort:** 21–27 sprints across the next 3–4 months.

---

## What This Unlocks

Completing these five initiatives would make LendAutomate the only private lending platform that simultaneously offers: a complete triple-portal model with white-label branding, autonomous agentic collections with human override, AI deal scoring with full decision explainability, a secondary market workflow from origination through note sale, and geographic concentration risk analytics. No single benchmarked competitor — including LoanPro, LendingWise, Blooma AI, DigiFi, Encompass, or Calyx Point — offers all of these capabilities in a single platform.

The payment vault (PCI-compliant tokenisation via Stripe or Spreedly) remains the highest-effort gap vs. LoanPro and should be scoped as a sixth initiative immediately following this sequence, given its 3–4 sprint estimate and its likelihood of appearing as a procurement blocker with enterprise lenders managing high payment volumes.

---

## References

[1] Pennant Technologies, "Agentic AI in Lending 2026: Transforming Loan Origination Systems," January 2026 — https://www.pennanttech.com/blog/ai-in-lending-2026-transforming-loan-origination-systems-loan-management-debt-collections/  
[2] Bryt Software, "8 Fintech Trends Private Lenders Must Know in 2026," March 2026 — https://www.brytsoftware.com/fintech-trends-private-lenders-must-know/  
[3] Retail Insider, "What Are the Best AI SMS Platforms for Mortgage Lenders?", March 2026 — https://retail-insider.com/articles/2026/03/what-are-the-best-ai-sms-platforms-for-mortgage-lenders/  
[4] LendingWise, "Lending CRM Platform" — https://www.lendingwise.com/crm/  
[5] LoanPro, "Loan Management System and Lending Platform" — https://www.loanpro.io/loan-management-software/  
[6] Blooma AI, "AI-Powered CRE Lending Platform" — https://www.blooma.ai/  
