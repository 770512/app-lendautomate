# Mortgage Automator - Comprehensive Functional Documentation

**Project:** Lend Automate - Private Lending Platform  
**Version:** 4a5e2b57 (Latest Checkpoint: 0fd1cf94)  
**Technology Stack:** React 19 + Tailwind 4 + Express 4 + tRPC 11 + Drizzle ORM + MySQL  
**Codebase Size:** 117,469 lines (server) + 133,236 lines (client) = 250,705 total lines of code

---

## Executive Summary

Mortgage Automator is a comprehensive private lending platform designed to automate and streamline the entire loan lifecycle from origination through servicing. The platform manages complex workflows for deal management, investor relations, collections, compliance, and financial operations across multiple business units and stakeholder roles.

### Core Business Capabilities
- **Loan Origination:** Lead management, deal creation, underwriting, and credit decisioning
- **Loan Servicing:** Payment processing, collections, loan modifications, and compliance
- **Fund Management:** Investor relations, capital calls, tranches, and syndication
- **Automation:** Workflow builder, drip campaigns, and scheduled operations
- **Compliance & Reporting:** HMDA reporting, audit logs, and regulatory documentation
- **Analytics & Intelligence:** AI-powered copilot, risk dashboards, and performance metrics

---

# MAJOR MODULES (Core Business Functions)

## 1. DEAL MANAGEMENT MODULE
**Business Importance:** CRITICAL  
**Router:** `deals.ts` (77,616 lines)  
**Pages:** `DealDetail.tsx`, `Deals.tsx`, `DealCreate.tsx`

### Purpose
Manages the complete deal lifecycle from application through funding, including property details, borrower information, loan terms, conditions, documents, and deal status tracking.

### Key Features
- **Deal Creation & Pipeline Management**
  - Multi-stage deal workflow (Application → Processing → Underwriting → Approved → Conditional → Clear to Close → Closing → Funded)
  - Deal status transitions with validation
  - Bulk deal operations (export, credit pull, stage advance)
  - Deal search and filtering by borrower name, email, loan number, product, stage, LO, UW

- **Deal Detail Panel**
  - Borrower information (name, email, phone, company)
  - Property details (address, type, value, location)
  - Loan terms (amount, rate, term, payment type, origination fee)
  - Team assignment (Loan Officer, Underwriter, Broker)
  - LTV calculation and property valuation
  - Conditions tracking (PTD, PTC, PTP) with satisfaction status
  - Document management and approval workflow
  - Deal notes and timeline audit trail
  - Investment memo generation

- **Deal Conditions Management**
  - Add/edit/delete conditions with type classification
  - Track condition satisfaction status
  - Audit trail of condition changes
  - Bulk condition operations

- **Deal Documents**
  - Document upload and management
  - Document approval workflow
  - Generated document templates
  - E-signature integration
  - Document compliance tracking

- **Deal Screening**
  - Fraud detection integration
  - Risk assessment
  - Compliance screening results
  - Sanctions list checking

- **Deal Structuring**
  - Loan structure configuration
  - Draw schedule management
  - Escrow account setup
  - Payment terms customization

- **Deal Tasks**
  - Task creation and assignment
  - Task priority and due dates
  - Task completion tracking
  - Automated task reminders

### Data Models
- `deals` - Core deal records with status, amounts, rates, terms
- `dealConditions` - Deal conditions (PTD, PTC, PTP) with satisfaction tracking
- `dealDocuments` - Document references and approval status
- `dealNotes` - Deal notes with timestamps and user attribution
- `dealTimeline` - Audit trail of deal status changes

### Integrations
- Credit Bureau API (credit pulls, credit monitoring)
- E-signature system (document signing)
- Document generation (templates, PDFs)
- AI Copilot (deal analysis, memo generation)

---

## 2. LOAN SERVICING MODULE
**Business Importance:** CRITICAL  
**Router:** `servicing.ts` (71,600 lines)  
**Pages:** `LoanDetail.tsx`, `Loans.tsx`, `DelinquentLoans.tsx`, `MaturingSoon.tsx`, `PayoffRequests.tsx`

### Purpose
Manages post-funding loan operations including payment processing, collections, modifications, payoffs, and borrower communications.

### Key Features
- **Loan Portfolio Management**
  - Loan search and filtering (status, maturity, delinquency)
  - Loan detail view with complete history
  - Loan status tracking (current, delinquent, maturing, paid off)
  - Portfolio analytics and KPIs
  - Bulk loan operations

- **Payment Processing**
  - Payment recording and application
  - Payment method management (ACH, wire, check)
  - Payment scheduling and automation
  - Payment history and reconciliation
  - Late payment tracking and fees

- **Collections Management**
  - Delinquent loan tracking
  - Collection case management
  - Payment plans and workout agreements
  - Collection activity logging
  - Escalation workflows
  - Agent workload balancing
  - KPI tracking and reporting

- **Loan Modifications**
  - Modification request workflow
  - Rate/term adjustment calculations
  - Modification approval process
  - Borrower notification
  - Modification expiry tracking
  - Bulk modification operations

- **Payoff Management**
  - Payoff quote generation
  - Payoff request processing
  - Payoff calculation (principal, interest, fees)
  - Payoff statement generation
  - Loan closure workflow

- **Maturing Loans**
  - Maturity date tracking
  - Renewal/refinance workflow
  - Maturity notifications
  - Prepayment tracking

- **Loan Modifications**
  - Rate/term modifications
  - Payment plan adjustments
  - Forbearance agreements
  - Modification approval workflow
  - Expiry and auto-rejection

### Data Models
- `loans` - Core loan records with status, amounts, rates, terms
- `loanPayments` - Payment records with amounts, dates, methods
- `loanModifications` - Modification requests with status tracking
- `collectionsCases` - Collection case management
- `payoffRequests` - Payoff request tracking

### Integrations
- Payment processing (ACH, wire transfers)
- Collections workflow automation
- Borrower portal notifications
- Accounting system (QB integration)

---

## 3. ORIGINATION & LEADS MODULE
**Business Importance:** CRITICAL  
**Router:** `leads.ts` (31,082 lines)  
**Pages:** `Leads.tsx`, `LeadDetail.tsx`, `LeadIntake.tsx`

### Purpose
Manages lead capture, qualification, intake, and conversion to deals.

### Key Features
- **Lead Management**
  - Lead capture from multiple sources
  - Lead scoring and qualification
  - Lead status tracking (new, qualified, converted, lost)
  - Lead assignment to LOs
  - Lead search and filtering
  - Bulk lead operations

- **Lead Intake**
  - Intake form builder
  - Public intake form hosting
  - Form submission tracking
  - Lead data validation
  - Automatic deal creation from qualified leads

- **Lead Scoring**
  - AI-powered lead scoring
  - Qualification criteria configuration
  - Score-based lead routing
  - Lead quality metrics

- **Lead Analytics**
  - Conversion funnel tracking
  - Lead source attribution
  - LO performance metrics
  - Lead aging reports

### Data Models
- `leads` - Lead records with scoring and status
- `leadIntakeForms` - Form definitions and submissions
- `leadScores` - Scoring history and calculations

### Integrations
- Lead source integrations (API, forms, imports)
- AI scoring engine
- CRM systems
- Email marketing platforms

---

## 4. INVESTOR RELATIONS & FUND MANAGEMENT MODULE
**Business Importance:** CRITICAL  
**Router:** `funds.ts` (39,573 lines), `syndication.ts` (57,884 lines), `tranches.ts` (31,443 lines), `investorPortal.ts` (112,383 lines)  
**Pages:** `Funds.tsx`, `FundDetail.tsx`, `Investors.tsx`, `SyndicationRooms.tsx`, `Tranches.tsx`, `InvestorPortal.tsx`

### Purpose
Manages investor relationships, capital calls, fund operations, syndication, and investor communications through dedicated portal.

### Key Features
- **Fund Management**
  - Fund creation and configuration
  - Fund status tracking (open, closed, mature)
  - Fund performance metrics
  - Fund documents and disclosures
  - Investor list management

- **Investor Management**
  - Investor onboarding
  - Investor accreditation verification
  - Investor communication preferences
  - Investor performance tracking
  - Investor portal access

- **Capital Calls**
  - Capital call creation and scheduling
  - Capital call notifications
  - Investor response tracking
  - Payment collection
  - Capital call history and reporting
  - Deadline reminders
  - Response summary emails

- **Tranches**
  - Tranche creation and configuration
  - Tranche allocation to investors
  - Tranche performance tracking
  - Tranche maturity management
  - Tranche preferences (reinvestment, distribution)

- **Syndication**
  - Deal syndication workflow
  - Syndication room management
  - Investor participation tracking
  - Syndication documents
  - Syndication deadlines and reminders

- **Investor Portal**
  - Dashboard with fund performance
  - Document library access
  - Capital call response interface
  - Payment history and statements
  - Distribution tracking
  - Investor communications
  - Branding customization

### Data Models
- `funds` - Fund records with status and performance
- `investors` - Investor records with accreditation status
- `capitalCalls` - Capital call records with response tracking
- `tranches` - Tranche allocation and performance
- `syndicationRooms` - Deal syndication management
- `investorPortalUsers` - Portal access and preferences

### Integrations
- Payment processing (ACH, wire)
- Document management
- Email communications
- Investor portal frontend
- Financial reporting

---

## 5. COLLECTIONS & DELINQUENCY MANAGEMENT MODULE
**Business Importance:** CRITICAL  
**Router:** `collections.ts` (41,259 lines), `collectionsAgent.ts` (56,572 lines)  
**Pages:** `Collections.tsx`, `CollectionsAgentTab.tsx`

### Purpose
Manages delinquent accounts, collection activities, payment plans, and collector workload.

### Key Features
- **Collections Case Management**
  - Delinquent account identification
  - Collection case creation and assignment
  - Case status tracking (open, resolved, escalated)
  - Collection activity logging
  - Payment plan management
  - Collector workload balancing

- **Collection Activities**
  - Activity type tracking (call, email, letter, visit)
  - Activity notes and outcomes
  - Next action scheduling
  - Activity history and audit trail

- **Payment Plans**
  - Payment plan creation
  - Payment plan terms (amount, frequency, duration)
  - Payment plan tracking
  - Default handling

- **Escalation Management**
  - Escalation rules and triggers
  - Escalation workflow
  - Escalation notifications
  - Escalation reporting

- **Collections Analytics**
  - Collection KPIs (recovery rate, days to resolution)
  - Collector performance metrics
  - Aging analysis
  - Trend reporting

- **Collections Automation**
  - Automatic case creation
  - Automatic escalation
  - Reminder notifications
  - Bulk operations

### Data Models
- `collectionsCases` - Collection case records
- `collectionsActivities` - Activity logging
- `paymentPlans` - Payment plan records
- `collectionsAgents` - Agent assignments and performance

### Integrations
- Loan servicing system
- Payment processing
- Dialer integration (call tracking)
- Email automation
- SMS notifications

---

## 6. COMPLIANCE & REGULATORY MODULE
**Business Importance:** CRITICAL  
**Router:** `hmda.ts` (67,352 lines), `disclosures.ts` (13,733 lines), `taxForms.ts` (31,443 lines)  
**Pages:** `HmdaLar.tsx`, `HmdaExportHistory.tsx`, `TaxForms.tsx`, `AdminComplianceReports.tsx`

### Purpose
Manages regulatory compliance including HMDA reporting, disclosures, tax forms, and compliance documentation.

### Key Features
- **HMDA Reporting**
  - HMDA LAR (Loan Application Register) management
  - HMDA data collection and validation
  - HMDA submission preparation
  - HMDA export and filing
  - HMDA validation rules
  - HMDA edit checks and corrections

- **Disclosures**
  - Disclosure document generation
  - Disclosure delivery tracking
  - Disclosure acknowledgment
  - Disclosure compliance verification

- **Tax Forms**
  - 1098 form generation
  - 1099 form generation
  - Tax form delivery
  - Tax form tracking and reconciliation

- **Compliance Reporting**
  - Compliance audit trails
  - Compliance metrics
  - Compliance exception reporting
  - Regulatory change tracking

### Data Models
- `hmdaRecords` - HMDA LAR records
- `disclosures` - Disclosure documents and tracking
- `taxForms` - Tax form records and delivery status

### Integrations
- HMDA submission system
- Regulatory databases
- Document generation
- Audit logging

---

## 7. AUTOMATION & WORKFLOW MODULE
**Business Importance:** HIGH  
**Router:** `automation.ts`, `workflowBuilder.ts`, `dripCampaigns.ts` (20,525 lines)  
**Pages:** `Automation.tsx`, `WorkflowBuilder.tsx`, `DripCampaigns.tsx`

### Purpose
Enables business process automation through workflow builder, drip campaigns, and scheduled operations.

### Key Features
- **Workflow Builder**
  - Visual workflow designer
  - Workflow triggers and conditions
  - Workflow actions (email, SMS, task creation, status change)
  - Workflow scheduling
  - Workflow testing and deployment
  - Workflow versioning and rollback

- **Drip Campaigns**
  - Campaign creation and scheduling
  - Campaign targeting and segmentation
  - Email/SMS sequence management
  - Campaign performance tracking
  - Unsubscribe management
  - Campaign analytics

- **Automation Rules**
  - Rule creation and configuration
  - Rule triggers (time-based, event-based, condition-based)
  - Rule actions (notifications, status changes, assignments)
  - Rule testing and deployment
  - Rule performance monitoring

- **Scheduled Jobs**
  - Job scheduling (cron-based)
  - Job execution monitoring
  - Job failure handling and retry
  - Job logging and audit trail

### Data Models
- `workflows` - Workflow definitions
- `workflowExecutions` - Workflow execution history
- `dripCampaigns` - Campaign definitions
- `automationRules` - Automation rule definitions

### Integrations
- Email system
- SMS system
- Task management
- Notification system
- Scheduling engine

---

## 8. DOCUMENT MANAGEMENT & E-SIGNATURE MODULE
**Business Importance:** HIGH  
**Router:** `docTemplates.ts` (29,695 lines), `esign.ts` (74,618 lines), `nativeEsign.ts` (81,281 lines)  
**Pages:** `DocTemplates.tsx`, `ESignQueue.tsx`, `NativeEnvelopes.tsx`, `EnvelopeTemplateLibrary.tsx`

### Purpose
Manages document templates, generation, delivery, and electronic signature workflows.

### Key Features
- **Document Templates**
  - Template creation and management
  - Template versioning
  - Template categories (loan docs, disclosures, tax forms)
  - Template field mapping
  - Template preview

- **Document Generation**
  - Automatic document generation from templates
  - Data field population
  - PDF generation
  - Document delivery

- **E-Signature Integration**
  - E-signature envelope creation
  - Signer management
  - Signature workflow tracking
  - Signed document retrieval
  - Compliance with e-signature regulations

- **Native E-Sign**
  - In-app e-signature capability
  - Signing ceremony management
  - Signer authentication
  - Audit trail of signatures

- **Document Compliance**
  - Document expiration tracking
  - Document renewal workflows
  - Document compliance verification

### Data Models
- `docTemplates` - Template definitions
- `generatedDocuments` - Generated document records
- `esignEnvelopes` - E-signature envelope tracking
- `esignSignatures` - Signature records

### Integrations
- E-signature provider (DocuSign, Adobe Sign)
- PDF generation
- Document storage (S3)
- Compliance verification

---

## 9. CREDIT & UNDERWRITING MODULE
**Business Importance:** HIGH  
**Router:** `creditBureau.ts` (43,820 lines), `creditDecisioning.ts` (18,472 lines), `uwPolicy.ts` (17,334 lines)  
**Pages:** `CreditDecisioning.tsx`, `PolicyBuilder.tsx`

### Purpose
Manages credit analysis, underwriting decisions, and credit policy management.

### Key Features
- **Credit Bureau Integration**
  - Credit pull requests
  - Credit report retrieval and caching
  - Credit score tracking
  - Credit monitoring
  - Credit dispute management

- **Credit Decisioning**
  - Automatic credit decisioning rules
  - Manual credit review workflows
  - Credit decision documentation
  - Credit decision appeals

- **Underwriting Policy**
  - Policy creation and management
  - Policy rules and conditions
  - Policy versioning
  - Policy testing and deployment
  - Policy exception handling

- **Underwriting Evaluation**
  - Automated evaluation execution
  - Evaluation results (approve, conditional, decline)
  - Evaluation documentation
  - Evaluation history and audit trail

### Data Models
- `creditReports` - Credit report caching
- `creditDecisions` - Credit decision records
- `uwPolicies` - Underwriting policy definitions
- `uwEvaluations` - Evaluation records and results

### Integrations
- Credit bureau APIs (Equifax, Experian, TransUnion)
- Credit decisioning engine
- Policy management system

---

## 10. REPORTING & ANALYTICS MODULE
**Business Importance:** HIGH  
**Router:** `reports.ts` (29,484 lines), `dashboard.ts` (24,134 lines), `performanceAnalyticsDashboard.ts` (25,409 lines)  
**Pages:** `Reports.tsx`, `Dashboard.tsx`, `RiskDashboard.tsx`, `PerformanceAnalyticsDashboard.tsx`

### Purpose
Provides comprehensive reporting and analytics across all business functions.

### Key Features
- **Dashboard & KPIs**
  - Executive dashboard with key metrics
  - Real-time KPI tracking
  - Customizable dashboards
  - Dashboard drill-down capabilities

- **Risk Dashboard**
  - Portfolio risk metrics
  - Risk concentration analysis
  - Risk trend reporting
  - Risk alerts and notifications

- **Performance Analytics**
  - LO performance tracking
  - UW performance tracking
  - Portfolio performance metrics
  - Trend analysis and forecasting

- **Custom Reports**
  - Report builder
  - Report scheduling
  - Report distribution
  - Report export (CSV, PDF, Excel)

- **Scheduled Reports**
  - Report scheduling (daily, weekly, monthly)
  - Automated report distribution
  - Report delivery tracking
  - Report archival

### Data Models
- `reports` - Report definitions
- `reportSchedules` - Scheduled report configuration
- `dashboards` - Dashboard definitions

### Integrations
- Data warehouse
- Business intelligence tools
- Email distribution
- Report generation engine

---

## 11. PAYMENT & FINANCIAL OPERATIONS MODULE
**Business Importance:** HIGH  
**Router:** `paymentVault.ts` (20,927 lines), `draws.ts` (57,196 lines), `escrow.ts` (30,349 lines)  
**Pages:** `PaymentVault.tsx`, `Documents.tsx` (draw management), `ExpiringDocuments.tsx`

### Purpose
Manages payment processing, draw management, escrow accounts, and financial transactions.

### Key Features
- **Payment Processing**
  - Payment method management
  - Payment authorization
  - Payment processing (ACH, wire, check)
  - Payment reconciliation
  - Payment failure handling

- **Draw Management**
  - Draw request creation
  - Draw approval workflow
  - Draw disbursement
  - Draw reconciliation
  - Draw documentation

- **Escrow Management**
  - Escrow account setup
  - Escrow fund tracking
  - Escrow release management
  - Escrow reconciliation

- **Payment Vault**
  - Secure payment method storage
  - PCI compliance
  - Payment method validation
  - Payment method expiration tracking

### Data Models
- `payments` - Payment records
- `draws` - Draw records
- `escrowAccounts` - Escrow account records
- `paymentMethods` - Stored payment methods

### Integrations
- Payment processor (Stripe, ACH provider)
- Bank integration
- Accounting system
- Compliance system

---

## 12. INTEGRATION & THIRD-PARTY SYSTEMS MODULE
**Business Importance:** HIGH  
**Router:** `integrations.ts` (43,617 lines), `plaid.ts` (14,145 lines), `qb.ts` (30,713 lines)  
**Pages:** `IntegrationSettings.tsx`, `QBFieldMappingPage.tsx`

### Purpose
Manages integrations with third-party systems and APIs.

### Key Features
- **Integration Management**
  - Integration configuration
  - Credential management
  - Integration testing
  - Integration monitoring
  - Integration error handling

- **Plaid Integration**
  - Bank account linking
  - Transaction data retrieval
  - Account verification
  - Income verification

- **QuickBooks Integration**
  - Transaction sync
  - Account mapping
  - GL posting
  - Reconciliation

- **Third-Party APIs**
  - API credential management
  - API rate limiting
  - API error handling
  - API logging and monitoring

### Data Models
- `integrations` - Integration configurations
- `integrationCredentials` - Credential storage
- `integrationLogs` - Integration activity logs

### Integrations
- Plaid API
- QuickBooks API
- Various third-party APIs

---

# MINOR MODULES (Supporting Functions)

## 13. USER & ROLE MANAGEMENT MODULE
**Business Importance:** MEDIUM  
**Router:** `users.ts` (in superAdmin.ts), `roles.ts` (in superAdmin.ts)  
**Pages:** `Users.tsx`, `Roles.tsx`

### Purpose
Manages user accounts, roles, permissions, and access control.

### Key Features
- User creation and management
- Role-based access control (RBAC)
- Permission management
- User status management (active, inactive, pending)
- User invitations and onboarding
- Password management
- Multi-tenant user isolation

### Data Models
- `users` - User records
- `roles` - Role definitions
- `permissions` - Permission definitions
- `rolePermissions` - Role-permission mappings

---

## 14. AUDIT LOG & COMPLIANCE TRACKING MODULE
**Business Importance:** MEDIUM  
**Router:** `auditLog.ts` (in superAdmin.ts)  
**Pages:** `AdminAuditLogs.tsx`, `AuditLog.tsx`

### Purpose
Tracks all system activities for compliance and audit purposes.

### Key Features
- Activity logging
- Change tracking
- User action audit trail
- Compliance reporting
- Data retention policies
- Audit log search and filtering

### Data Models
- `auditLogs` - Audit log records

---

## 15. NOTIFICATION & COMMUNICATION MODULE
**Business Importance:** MEDIUM  
**Router:** `notificationCenter.ts` (12,437 lines), `notificationHistory.ts` (6,752 lines)  
**Pages:** `NotificationSettings.tsx`, `NotificationHistory.tsx`

### Purpose
Manages in-app notifications, email communications, and SMS messages.

### Key Features
- In-app notification delivery
- Email notification management
- SMS notification management
- Notification preferences
- Notification history and tracking
- Notification grouping and snoozing
- Notification sounds

### Data Models
- `notifications` - Notification records
- `notificationPreferences` - User notification preferences
- `emailQueue` - Email delivery queue
- `smsQueue` - SMS delivery queue

### Integrations
- Email service (Resend)
- SMS service (Twilio)
- Notification system

---

## 16. HELP & SUPPORT MODULE
**Business Importance:** MEDIUM  
**Router:** `helpAnalytics.ts` (13,606 lines), `helpSearchAnalytics.ts` (6,859 lines), `helpVideos.ts` (4,235 lines), `helpPreferences.ts` (9,387 lines)  
**Pages:** `AdminHelpAnalytics.tsx`, `AdminHelpVideos.tsx`, `HelpAnalyticsDashboard.tsx`, `HelpContentManagementCMS.tsx`

### Purpose
Provides in-app help, tutorials, and support content to users.

### Key Features
- Help content management
- Video tutorials (Loom integration)
- Help search analytics
- User help preferences
- Content gap analysis
- Help content tours and guided experiences
- Help feedback and ratings

### Data Models
- `helpContent` - Help article records
- `helpVideos` - Video tutorial records
- `helpSearchAnalytics` - Search analytics
- `helpPreferences` - User help preferences

### Integrations
- Loom video platform
- Help content CMS
- Analytics system

---

## 17. TENANT & CONFIGURATION MODULE
**Business Importance:** MEDIUM  
**Router:** `tenantConfig.ts` (in superAdmin.ts)  
**Pages:** `TenantConfig.tsx`

### Purpose
Manages tenant-specific configuration and customization.

### Key Features
- Tenant branding (logo, colors)
- Feature flag management
- Configuration settings
- Tenant status management
- Tenant onboarding checklist

### Data Models
- `tenants` - Tenant records
- `tenantProducts` - Feature flags per tenant
- `tenantConfig` - Tenant configuration

---

## 18. BORROWER PORTAL MODULE
**Business Importance:** MEDIUM  
**Router:** `investorPortal.ts` (used for borrower portal)  
**Pages:** `BorrowerPortal.tsx`, `BorrowerMessages.tsx`, `BorrowerAccessLog.tsx`

### Purpose
Provides borrowers with access to their loan information and communications.

### Key Features
- Loan information access
- Payment history
- Document access
- Message center
- Loan modification requests
- Payment setup
- Portal branding customization

### Data Models
- `borrowerPortalUsers` - Portal user records
- `borrowerMessages` - Message records

---

## 19. BROKER MANAGEMENT MODULE
**Business Importance:** MEDIUM  
**Router:** `brokers.ts` (in superAdmin.ts)  
**Pages:** `Brokers.tsx`, `Brokerages.tsx`, `BrokerSubmissions.tsx`, `BrokerPortalApp.tsx`

### Purpose
Manages broker relationships, submissions, and broker portal access.

### Key Features
- Broker registration and management
- Brokerage management
- Broker submissions tracking
- Broker performance metrics
- Broker portal access
- Commission tracking

### Data Models
- `brokers` - Broker records
- `brokerages` - Brokerage records
- `brokerSubmissions` - Submission records

---

## 20. TASK MANAGEMENT MODULE
**Business Importance:** MEDIUM  
**Router:** `dealTasks.ts` (26,418 lines)  
**Pages:** `Tasks.tsx`

### Purpose
Manages tasks and to-do items across the platform.

### Key Features
- Task creation and assignment
- Task priority and due dates
- Task status tracking
- Task reminders
- Task bulk operations
- Task analytics

### Data Models
- `tasks` - Task records

---

## 21. KYC & COMPLIANCE VERIFICATION MODULE
**Business Importance:** MEDIUM  
**Router:** `kyc.ts` (28,480 lines)  
**Pages:** `AdminComplianceReports.tsx`

### Purpose
Manages Know Your Customer (KYC) and compliance verification.

### Key Features
- KYC data collection
- Identity verification
- Accreditation verification
- Sanctions list checking
- KYC status tracking
- KYC compliance reporting

### Data Models
- `kycRecords` - KYC data records
- `kycVerifications` - Verification records

---

## 22. DEAL SCREENING & FRAUD DETECTION MODULE
**Business Importance:** MEDIUM  
**Router:** `dealScreening.ts` (23,359 lines)  
**Pages:** `AdminComplianceReports.tsx`

### Purpose
Screens deals for fraud and compliance issues.

### Key Features
- Fraud detection rules
- Compliance screening
- Risk assessment
- Screening results tracking
- Screening alerts and notifications

### Data Models
- `dealScreeningResults` - Screening result records

---

## 23. INVESTOR REPLACEMENT MODULE
**Business Importance:** LOW  
**Router:** `investorReplacements.ts` (10,477 lines)  
**Pages:** `InvestorReplacements.tsx`

### Purpose
Manages investor replacement workflows.

### Key Features
- Replacement request creation
- Replacement approval workflow
- Replacement documentation
- Replacement tracking

### Data Models
- `investorReplacements` - Replacement records

---

## 24. NOTE SALES MODULE
**Business Importance:** LOW  
**Router:** `noteSales.ts` (11,194 lines)  
**Pages:** `NoteSales.tsx`

### Purpose
Manages loan note sales and portfolio sales.

### Key Features
- Note sale creation
- Sale documentation
- Buyer management
- Sale tracking and reconciliation

### Data Models
- `noteSales` - Note sale records

---

## 25. POWER OF SALE MODULE
**Business Importance:** LOW  
**Router:** `pos.ts` (54,687 lines)  
**Pages:** `PowerOfSale.tsx`

### Purpose
Manages power of sale foreclosure processes.

### Key Features
- POS case management
- POS documentation
- POS timeline tracking
- POS notifications
- POS reporting

### Data Models
- `posRecords` - POS case records

---

## 26. PARTIAL PAYDOWN & NSF MANAGEMENT MODULE
**Business Importance:** LOW  
**Router:** `partialPaydowns.ts` (12,689 lines), `nsf.ts` (8,589 lines)  
**Pages:** `PartialPaydowns.tsx`

### Purpose
Manages partial loan paydowns and NSF (non-sufficient funds) handling.

### Key Features
- Partial paydown processing
- Paydown calculation
- NSF tracking and handling
- NSF notification

### Data Models
- `partialPaydowns` - Paydown records
- `nsfRecords` - NSF records

---

## 27. MENTORSHIP PROGRAM MODULE
**Business Importance:** LOW  
**Router:** `mentorshipProgram.ts` (14,145 lines)  
**Pages:** `MentorshipProgram.tsx`

### Purpose
Manages mentorship and training programs.

### Key Features
- Mentor assignment
- Mentee tracking
- Program progress
- Program reporting

### Data Models
- `mentorshipPrograms` - Program records

---

## 28. FIRE SUBMISSIONS MODULE
**Business Importance:** LOW  
**Router:** `fireSubmissions.ts` (11,843 lines)  
**Pages:** `FireSubmissions.tsx` (if exists)

### Purpose
Manages FIRE (Fraud Incident Reporting Entity) submissions.

### Key Features
- Fraud incident reporting
- FIRE submission creation
- Submission tracking
- Compliance reporting

### Data Models
- `fireSubmissions` - Submission records

---

## 29. LENDER PUSH & NOTIFICATIONS MODULE
**Business Importance:** LOW  
**Router:** `lenderPush.ts` (9,717 lines)

### Purpose
Manages push notifications to lenders.

### Key Features
- Push notification creation
- Push notification delivery
- Push notification tracking

### Data Models
- `pushNotifications` - Notification records

---

## 30. LLM MONITORING MODULE
**Business Importance:** LOW  
**Router:** `llmMonitoring.ts` (10,006 lines)  
**Pages:** `LLMMonitoringDashboard.tsx`

### Purpose
Monitors LLM (Large Language Model) usage and performance.

### Key Features
- LLM request tracking
- LLM performance monitoring
- LLM cost tracking
- LLM error handling

### Data Models
- `llmRequests` - Request records
- `llmMonitoring` - Monitoring records

---

# SUPPORTING SERVICES & UTILITIES

## Background Jobs & Cron Services

### Capital Call Services
- `capitalCallService.ts` - Capital call workflow management
- `capitalCallEmailService.ts` - Capital call email notifications
- `capitalCallBulkReminderService.ts` - Bulk reminder sending
- `capitalCallDeadlineReminderService.ts` - Deadline reminders
- `capitalCallResponseEmailService.ts` - Response tracking emails
- `capitalCallResponseSummaryEmailService.ts` - Summary reports

### Collections Services
- `collectionsService.ts` - Collections workflow
- `collectionsAgentService.ts` - Agent management
- `collectionsActivityService.ts` - Activity tracking
- `collectionsBulkCloseService.ts` - Bulk case closure
- `collectionsBulkReassignService.ts` - Bulk reassignment
- `collectionsEscalationService.ts` - Escalation handling
- `collectionsKpiService.ts` - KPI calculation
- `collectionsPtpAlertService.ts` - Payment plan alerts
- `collectionsRebalanceService.ts` - Workload rebalancing
- `collectionsWorkloadService.ts` - Workload management

### Payment & Financial Services
- `paymentEngine.ts` - Payment processing core
- `partialPaydownService.ts` - Partial paydown processing
- `nsfService.ts` - NSF handling
- `stripeAch.ts` - Stripe ACH integration

### Loan & Servicing Services
- `loanTapeService.ts` - Loan tape import/export
- `investorReplacementService.ts` - Investor replacement workflow

### Portfolio & Analytics Services
- `portfolioGeoService.ts` - Geographic portfolio analysis
- `posAuditService.ts` - POS audit tracking
- `posAuditCsvService.ts` - POS audit CSV export
- `posBulkCloseService.ts` - Bulk POS closure
- `posBulkReassignService.ts` - Bulk POS reassignment
- `posBulkStageAdvanceService.ts` - Bulk stage advancement
- `posCaseExportService.ts` - POS case export
- `posCaseNotesService.ts` - POS case notes
- `posDocService.ts` - POS documentation
- `posService.ts` - POS core functionality
- `posSlaEscalationService.ts` - SLA escalation
- `posStageDurationHeatmapService.ts` - Stage duration analysis

### Tranche & Syndication Services
- `trancheService.ts` - Tranche management
- `trancheCapitalCallService.ts` - Tranche capital calls
- `trancheNotificationService.ts` - Tranche notifications
- `tranchePortalService.ts` - Tranche portal
- `tranchePreferencesService.ts` - Tranche preferences

### Other Services
- `copilotService.ts` - AI copilot functionality
- `escalationDryRunService.ts` - Escalation testing
- `escalationWeeklyReportService.ts` - Weekly escalation reports
- `ptpCalendarExportService.ts` - Payment plan calendar export
- `smsTemplateRenderer.ts` - SMS template rendering

### Scheduled Cron Jobs
- `sla-escalation-cron.ts` - SLA escalation scheduling
- `support-auto-close-cron.ts` - Auto-close support tickets
- `support-digest-cron.ts` - Support digest emails
- `suspicious-login-digest-cron.ts` - Security alerts
- `syndication-deadline-cron.ts` - Syndication deadline reminders
- `syndication-reminder-cron.ts` - Syndication reminders
- `task-due-reminder-cron.ts` - Task reminders
- `task-priority-escalation-cron.ts` - Task escalation
- `tutorial-requests-digest-cron.ts` - Tutorial request digests
- `vault-recurring-cron.ts` - Recurring vault operations
- `webhook-events-purge-cron.ts` - Webhook cleanup
- `content-gap-digest-cron.ts` - Help content gap analysis (Round 9)
- `subscription-expiry-cron.ts` - Subscription expiration handling

## Database & ORM
- `db.ts` - Database query helpers
- `servicing.db.ts` - Servicing-specific queries
- `schema.ts` - Drizzle ORM schema definitions

## Core Infrastructure
- `storage.ts` - S3 file storage
- `webhooks.ts` - Webhook handling
- `webhooks/stripeWebhook.ts` - Stripe webhook integration
- `webhooks/stripeVaultWebhook.ts` - Stripe vault webhooks
- `webhooks/addonWebhook.ts` - Add-on webhook handling
- `sms.ts` - SMS service integration
- `webhookLogger.ts` - Webhook logging

## Utilities
- `helpTemplateInjector.ts` - Help content injection

---

# FRONTEND COMPONENTS & UI ARCHITECTURE

## Layout Components
- `DashboardLayout.tsx` - Main dashboard sidebar layout
- `DashboardLayoutSkeleton.tsx` - Loading skeleton
- `Map.tsx` - Google Maps integration
- `AIChatBox.tsx` - AI chat interface
- `FloatingCopilot.tsx` - Floating copilot widget
- `DealCopilot.tsx` - Deal-specific copilot

## Shared UI Components
- Form components (Input, Textarea, Select, etc.)
- Data table components
- Modal/Dialog components
- Card and layout components
- Badge and status indicators
- Tabs and navigation components

## Feature-Specific Components
- Deal detail panels and tabs
- Loan servicing views
- Collections case management
- Investor portal components
- Borrower portal components
- Broker portal components

---

# TECHNOLOGY STACK & ARCHITECTURE

## Backend
- **Runtime:** Node.js
- **Framework:** Express 4
- **API:** tRPC 11 (type-safe RPC)
- **Database:** MySQL with Drizzle ORM
- **Authentication:** Manus OAuth
- **File Storage:** AWS S3
- **Email:** Resend
- **SMS:** Twilio
- **Payments:** Stripe
- **AI/LLM:** Groq API

## Frontend
- **Framework:** React 19
- **Styling:** Tailwind CSS 4
- **Routing:** Wouter
- **UI Components:** shadcn/ui
- **State Management:** React Query (tRPC)
- **Build:** Vite
- **Type Safety:** TypeScript

## DevOps & Infrastructure
- **Deployment:** Cloud Run
- **Database:** TiDB (MySQL-compatible)
- **Hosting:** Manus platform
- **Version Control:** Git/GitHub

---

# SECURITY & COMPLIANCE FEATURES

- Multi-tenant isolation
- Role-based access control (RBAC)
- Audit logging for all operations
- Data encryption in transit and at rest
- PCI compliance for payment data
- HIPAA compliance considerations
- Regulatory compliance (HMDA, etc.)
- Webhook signature verification
- API rate limiting
- CORS protection

---

# PERFORMANCE OPTIMIZATIONS

- Database query optimization with indexes
- Caching strategies for frequently accessed data
- Pagination for large datasets
- Lazy loading of components
- Code splitting with Vite
- CDN delivery of static assets
- Optimistic UI updates
- Background job processing

---

# TESTING & QUALITY ASSURANCE

- Unit tests with Vitest
- Integration tests
- End-to-end testing
- Type safety with TypeScript
- Linting and code formatting
- Comprehensive error handling
- Logging and monitoring

---

# DEPLOYMENT & RELEASE MANAGEMENT

- Automated deployment pipeline
- Environment-specific configurations
- Database migrations with Drizzle Kit
- Checkpoint-based version management
- Rollback capabilities
- Health checks and monitoring

---

# FUTURE EXTENSIBILITY

The platform is designed for extensibility through:
- Modular architecture with clear separation of concerns
- Plugin-based integration system
- Feature flag system for gradual rollouts
- Tenant-specific customization
- API-first design for third-party integrations
- Webhook system for event-driven integrations

---

# CONCLUSION

Mortgage Automator is a comprehensive, enterprise-grade private lending platform with 250,000+ lines of production code. It provides complete automation and management of the loan lifecycle from origination through servicing, with robust compliance, reporting, and integration capabilities. The platform is designed for scalability, security, and extensibility to support growing business needs.

**Total Modules:** 30 major and minor modules  
**Total Routers:** 80+ tRPC routers  
**Total Pages:** 100+ React pages  
**Total Services:** 50+ background services and utilities  
**Database Tables:** 200+ tables  

The modular architecture enables teams to work independently on different business functions while maintaining data consistency and security across the entire platform.
