# Mortgage Automator — Packaging Strategy & Feature-Gating Recommendation

**Prepared by:** Manus AI  
**Date:** March 2026  
**Context:** Strategic response to the question: *"Not all clients will need all the features. How do we accommodate that need once we launch?"*

---

## How the Market Handles This Problem

The private lending software market has converged on a well-established answer: **tiered subscription plans with optional add-on modules**. Every major competitor uses a variation of this model, and the broader B2B SaaS industry has decades of evidence that it is the right structure for platforms of this complexity.

LendingWise offers four named tiers — Starter ($119/month for brokers only), Pro ($600/month for broker-lender teams), Elite ($1,595/month for direct lenders), and Enterprise (custom pricing for banks and large private lenders). Each tier unlocks progressively more features, and several capabilities — loan servicing, draw management, pricing engine, white label, and concierge support — are sold as paid add-ons on top of any tier. [1]

LoanPro takes a different approach: a single enterprise-grade platform with transparent module-based pricing, where each functional area (loan origination, servicing, payment processing, collections, reporting) is priced as a component. Customers assemble the modules they need and pay only for what they use. [2]

Blooma AI and DigiFi both use a pure enterprise model with custom pricing negotiated per client, which works well when the average contract value is high enough to justify a sales-led motion but creates friction for smaller lenders who want to self-serve. [3]

The industry consensus, validated by OpenView Partners' research across hundreds of B2B SaaS companies, is that **Good-Better-Best (GBB) tiering is the de-facto starting point** for platforms of this type. [4] Two-thirds of SaaS companies use it because it makes purchase decisions easy for buyers, differentiates pricing by customer sophistication and willingness-to-pay, and creates a clear upsell path as customers grow.

---

## The Recommended Model for Mortgage Automator

Given the breadth of features already built and the diverse customer segments the platform serves — from single-officer brokers to large private lending funds managing hundreds of millions in AUM — the recommended model is a **three-tier GBB subscription with four optional add-on modules**. This mirrors the LendingWise structure (which is the closest direct competitor) but is calibrated to Mortgage Automator's unique strengths.

### The Three Tiers

The following table defines the three tiers, their target customer, and their included feature set.

| | **Originate** | **Lend** | **Fund** |
|---|---|---|---|
| **Target customer** | Mortgage brokers, loan officers | Direct private lenders, hard money lenders | Private lending funds, family offices, multi-fund operators |
| **Indicative price** | ~$149/mo (1 user) | ~$699/mo (up to 10 users) | ~$1,999/mo (up to 25 users) |
| **Deals & Pipeline** | ✅ Full CRM + Kanban | ✅ Full CRM + Kanban | ✅ Full CRM + Kanban |
| **Loan Origination** | ✅ Application, docs, underwriting | ✅ Full LOS | ✅ Full LOS |
| **Borrower Portal** | ✅ | ✅ | ✅ |
| **Broker Portal** | ✅ | ✅ | ✅ |
| **Document Management** | ✅ Upload, OCR, field extraction | ✅ + PDF annotation layer | ✅ + PDF annotation layer |
| **Basic Automation** | ✅ Up to 5 rules | ✅ Unlimited rules | ✅ Unlimited rules |
| **Loan Servicing** | ❌ | ✅ Payment schedules, late fees | ✅ Full servicing |
| **Escrow Management** | ❌ | ✅ | ✅ |
| **Draw Management** | ❌ | ✅ | ✅ |
| **Workflow Builder (AI)** | ❌ | ✅ | ✅ |
| **Copilot AI Search** | ❌ | ✅ | ✅ |
| **Investor Portal** | ❌ | ❌ | ✅ |
| **Fund Management** | ❌ | ❌ | ✅ Capital calls, syndication |
| **Multi-Fund / Multi-Tenant** | ❌ | ❌ | ✅ |
| **White Label** | ❌ | Add-on | ✅ Included |
| **API Access** | ❌ | ✅ Read-only | ✅ Full read/write |
| **Support** | Self-serve KB | Email + 1 onboarding session | Dedicated CSM |

The **Originate** tier is designed to win brokers who are currently using spreadsheets or a basic CRM. The goal is low friction entry — a price point that requires no procurement approval, a self-serve onboarding flow, and a feature set that is immediately useful without overwhelming a single-person operation. The constraint on automation rules (5 maximum) creates a natural upgrade trigger.

The **Lend** tier is the commercial core of the business. It targets the typical direct private lender: a team of 3–15 people originating and servicing a portfolio of bridge, fix-and-flip, and rental loans. This is where the majority of revenue will come from and where the platform's competitive moat — the AI Workflow Builder, Copilot Search, and full servicing engine — is fully unlocked.

The **Fund** tier is the premium offering for the most sophisticated segment: funds managing multiple capital sources, investor LP relationships, and large portfolios. The Investor Portal, Fund Management module, and multi-tenant architecture are unique capabilities that no competitor offers, and they justify a significant price premium. White label is included because fund operators almost universally require it.

---

## The Four Add-On Modules

Beyond the three tiers, four capabilities are well-suited to be sold as optional add-ons rather than bundled into any tier. Each meets the criteria identified by OpenView Partners for a good add-on: it is polarising (some clients need it urgently, others never will), it appeals to a different budget, and it could be sourced from a third-party vendor. [4]

| Add-On | Price (indicative) | Available on | Description |
|---|---|---|---|
| **AI Credit Intelligence** | +$299/mo | Lend + Fund | AI deal scoring, risk rating, predictive default alerts, decision explainability log |
| **White Label** | +$199/mo | Lend only | Custom domain, remove branding, custom email domain |
| **SMS & Campaign Automation** | +$149/mo | Lend + Fund | Twilio SMS integration, two-way conversation agent, drip campaign builder |
| **Compliance Pack** | +$399/mo | Lend + Fund | HMDA data collection, loan tape export, audit trail export, regulatory report templates |

The **AI Credit Intelligence** add-on is polarising by design: sophisticated lenders who underwrite dozens of deals per month will pay a premium for AI-assisted scoring and predictive risk alerts; smaller operators who do 2–3 deals per month will not see the value. Keeping it as an add-on avoids inflating the base Lend tier price for customers who do not need it.

The **SMS & Campaign Automation** add-on taps into a different budget — marketing and borrower communications — that is separate from the core LOS budget in larger organisations. It also competes directly with standalone tools like Mailchimp and Twilio, meaning the customer may already have a budget line for this capability.

The **Compliance Pack** is needed at a different time: typically 12–18 months after a lender first adopts the platform, when they are preparing for their first regulatory examination or beginning to sell loans to institutional buyers. Selling it as an add-on rather than bundling it avoids the perception that the base platform is overpriced for lenders who are not yet at that stage.

---

## How to Implement Feature Gating in the Platform

The existing `tenant_modules` table in the database is already the right foundation for this model. The recommended implementation has three layers.

**Layer 1 — Module flags in `tenant_modules`:** Each row in `tenant_modules` maps a tenant to a module key (e.g., `investor_portal`, `fund_management`, `ai_credit_intelligence`, `sms_automation`, `compliance_pack`, `white_label`). The `isEnabled` boolean controls access. This table is already wired to the sidebar navigation, so disabling a module automatically hides its navigation entry.

**Layer 2 — Server-side procedure guards:** Every tRPC procedure that belongs to a gated module should check the tenant's module access at the top of the handler, before any business logic executes. A reusable `requireModule(ctx, 'module_key')` helper should be added to `server/_core/context.ts` that throws a `TRPCError({ code: 'FORBIDDEN' })` if the module is not enabled for the tenant. This prevents API-level access even if a user navigates directly to a URL.

**Layer 3 — Frontend upgrade prompts:** When a user navigates to a page that belongs to a disabled module, instead of a 404 or a blank screen, show an **upgrade prompt** — a full-page card explaining what the module does, what tier or add-on unlocks it, and a "Upgrade Plan" CTA button that opens a Stripe checkout or a "Contact Sales" form. This transforms every locked feature into a revenue conversion opportunity rather than a dead end.

The following table maps each major feature area to its module key and the tier/add-on that unlocks it.

| Feature Area | Module Key | Unlocked By |
|---|---|---|
| Loan Servicing | `loan_servicing` | Lend tier |
| Escrow Management | `escrow` | Lend tier |
| Draw Management | `draw_management` | Lend tier |
| AI Workflow Builder | `workflow_builder` | Lend tier |
| Copilot AI Search | `copilot` | Lend tier |
| PDF Annotation Layer | `doc_annotation` | Lend tier |
| Investor Portal | `investor_portal` | Fund tier |
| Fund Management | `fund_management` | Fund tier |
| Multi-Fund / Multi-Tenant | `multi_tenant` | Fund tier |
| White Label | `white_label` | Fund tier or add-on |
| AI Deal Scoring | `ai_credit` | AI Credit Intelligence add-on |
| Predictive Risk Alerts | `ai_credit` | AI Credit Intelligence add-on |
| SMS Automation | `sms_automation` | SMS & Campaign add-on |
| Drip Campaign Builder | `sms_automation` | SMS & Campaign add-on |
| HMDA Module | `compliance_pack` | Compliance Pack add-on |
| Loan Tape Export | `compliance_pack` | Compliance Pack add-on |

---

## The Automation Rule Limit as a Usage Paywall

The 5-rule limit on the Originate tier is a deliberate **usage paywall** — a mechanism that OpenView Partners identifies as producing "notoriously high conversion rates" because users already know the value of the product when they hit the limit. [4] The pattern is well-established: Zoom's 40-minute free meeting limit, DocuSign's 5-envelope Personal tier, Airtable's 100 automation runs on the free plan.

When an Originate-tier user tries to create their 6th automation rule, the platform should show a modal: *"You've reached the 5-rule limit on your current plan. Upgrade to Lend to create unlimited automation rules and unlock the full Workflow Builder."* This is the single highest-leverage upsell trigger in the platform because automation rules are the feature most likely to drive daily engagement and stickiness.

---

## Pricing Philosophy: What the Market Teaches

Three principles from the competitive analysis and SaaS research should guide pricing decisions.

**Price on value, not cost.** LendingWise charges $1,595/month for their Elite tier — a price that reflects the value of running a lending operation, not the cost of hosting the software. Mortgage Automator's Fund tier, with its unique Investor Portal and Fund Management capabilities, justifies a similar or higher price point because it replaces capabilities that would otherwise require a custom-built investor relations platform costing $50,000–$200,000 to build.

**Do not force annual contracts at launch.** LendingWise explicitly states: *"We do not believe in forcing annual contracts on our clients."* [1] Month-to-month pricing with discounts for quarterly (10%) and annual (20%) commitments is the right starting model. It reduces the perceived risk for new customers and accelerates adoption.

**Plan six months out.** The packaging decisions made at launch should reflect the platform's capabilities in six months, not just today. Features that are currently in development (FedNow disbursement, SMS automation, HMDA module) can be listed as "coming soon" on the pricing page — this is standard practice and creates forward-looking value perception. [4]

---

## The Super-Admin Provisioning Workflow

From an operational standpoint, the Super Admin panel (already built in the platform) should be the single place where plan and module assignments are managed. The recommended workflow is:

1. When a new tenant signs up, the Super Admin assigns them to a tier (Originate / Lend / Fund) and optionally enables add-on modules.
2. The `tenant_modules` table is updated accordingly, automatically enabling or disabling navigation items and API access.
3. When a tenant upgrades (either self-serve via Stripe or sales-assisted), the Super Admin updates the tier assignment and the new modules are immediately available without any deployment or restart.
4. The tenant's billing is managed in Stripe, with the tier and add-on selections mapped to Stripe product/price IDs. Webhook events from Stripe (`customer.subscription.updated`, `customer.subscription.deleted`) automatically update the `tenant_modules` table to reflect the current subscription state.

This architecture means that feature access is always in sync with billing, and the Super Admin never needs to manually toggle individual feature flags — the tier assignment does all the work.

---

## Summary Recommendation

The market has a clear answer to the question of how to accommodate clients who need different feature sets: **tiered plans with optional add-ons, enforced by tenant-level module flags**. Mortgage Automator already has the technical foundation (the `tenant_modules` table and sidebar wiring) to implement this immediately.

The three tiers — Originate, Lend, Fund — map cleanly to the three distinct customer segments the platform serves. The four add-on modules (AI Credit Intelligence, White Label, SMS & Campaign Automation, Compliance Pack) capture the polarising capabilities that some clients will pay a premium for and others will never need. The 5-rule automation limit on the entry tier creates a high-conversion upsell trigger. And the Super Admin provisioning workflow keeps billing and feature access in sync automatically via Stripe webhooks.

The result is a packaging model that is simple enough for a buyer to understand in 60 seconds, flexible enough to serve a solo broker and a $500M fund on the same platform, and structured to generate predictable upsell revenue as customers grow.

---

## References

[1]: https://www.lendingwise.com/pricing/ "LendingWise Pricing — Starter, Pro, Elite, Enterprise tiers with add-ons"  
[2]: https://www.loanpro.io/loan-management-software/ "LoanPro Loan Management Software — module-based transparent pricing"  
[3]: https://www.blooma.ai/ "Blooma AI — CRE lending intelligence platform, enterprise custom pricing"  
[4]: https://openviewpartners.com/blog/better-saas-packaging/ "SaaS Packaging 201: 9 Advanced Lessons for Better SaaS Packaging — OpenView Partners, Kyle Poyar"  
