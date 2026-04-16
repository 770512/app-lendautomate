import {
  boolean,
  int,
  bigint,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  longtext,
  timestamp,
  varchar,
  decimal,
  date,
  index,
  uniqueIndex,
  tinyint,
} from "drizzle-orm/mysql-core";

// ─────────────────────────────────────────────
// TENANTS
// ─────────────────────────────────────────────
export const tenants = mysqlTable("tenants", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  subdomain: varchar("subdomain", { length: 100 }).notNull().unique(),
  status: mysqlEnum("status", ["active", "suspended", "trial"]).default("trial").notNull(),
  country: mysqlEnum("country", ["US", "CA"]).default("US").notNull(),
  currency: mysqlEnum("currency", ["USD", "CAD"]).default("USD").notNull(),
  logoUrl: text("logoUrl"),
  primaryColor: varchar("primaryColor", { length: 7 }).default("#1e3a5f"),
  secondaryColor: varchar("secondaryColor", { length: 7 }).default("#0d9488"),
  portalSubdomain: varchar("portalSubdomain", { length: 100 }),
  onboardingComplete: boolean("onboardingComplete").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastActiveAt: timestamp("lastActiveAt"),
});

export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = typeof tenants.$inferInsert;

// ─────────────────────────────────────────────
// TENANT PRODUCTS (feature flags per tenant)
// ─────────────────────────────────────────────
export const tenantProducts = mysqlTable("tenantProducts", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id).unique(),
  // Core modules (always on)
  deals: boolean("deals").default(true).notNull(),
  loans: boolean("loans").default(true).notNull(),
  leads: boolean("leads").default(true).notNull(),
  // Optional modules
  funds: boolean("funds").default(true).notNull(),
  investors: boolean("investors").default(true).notNull(),
  syndication: boolean("syndication").default(true).notNull(),
  collections: boolean("collections").default(true).notNull(),
  documents: boolean("documents").default(true).notNull(),
  reports: boolean("reports").default(true).notNull(),
  automation: boolean("automation").default(true).notNull(),
  workflowBuilder: boolean("workflowBuilder").default(true).notNull(),
  integrations: boolean("integrations").default(true).notNull(),
  taxForms: boolean("taxForms").default(true).notNull(),
  investorPortal: boolean("investorPortal").default(true).notNull(),
  creditDecisioning: boolean("creditDecisioning").default(true).notNull(),
  // Admin modules
  userManagement: boolean("userManagement").default(true).notNull(),
  rolesPermissions: boolean("rolesPermissions").default(true).notNull(),
  auditLog: boolean("auditLog").default(true).notNull(),
  // ── Tier-gated feature flags (Lend tier) ──────────────────────────────────
  drawsAccess: boolean("drawsAccess").default(true).notNull(),       // Draw management
  escrowAccess: boolean("escrowAccess").default(true).notNull(),     // Escrow management
  copilotAccess: boolean("copilotAccess").default(true).notNull(),   // Copilot AI Search
  docAnnotation: boolean("docAnnotation").default(true).notNull(),   // PDF annotation layer
  // ── Add-on modules ────────────────────────────────────────────────────────
  aiCredit: boolean("aiCredit").default(false).notNull(),           // AI Credit Intelligence add-on
  smsAutomation: boolean("smsAutomation").default(false).notNull(), // SMS & Campaign Automation add-on
  compliancePack: boolean("compliancePack").default(false).notNull(), // Compliance Pack add-on
  whiteLabelAddon: boolean("whiteLabelAddon").default(false).notNull(), // White Label add-on (Lend tier)
  // ── Usage limits ─────────────────────────────────────────────────────────
  automationRuleLimit: int("automationRuleLimit").default(0).notNull(), // 0 = unlimited; 5 = Originate tier cap
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TenantProducts = typeof tenantProducts.$inferSelect;
export type InsertTenantProducts = typeof tenantProducts.$inferInsert;

// ─────────────────────────────────────────────
// USERS (extended)
// ─────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  tenantId: int("tenantId").references(() => tenants.id),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  avatarUrl: text("avatarUrl"),
  loginMethod: varchar("loginMethod", { length: 64 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  role: mysqlEnum("role", ["user", "admin", "super_admin"]).default("user").notNull(),
  status: mysqlEnum("status", ["active", "inactive", "pending"]).default("active").notNull(),
  mfaEnabled: boolean("mfaEnabled").default(false).notNull(),
  inviteToken: varchar("inviteToken", { length: 128 }),
  inviteTokenExpiresAt: timestamp("inviteTokenExpiresAt"),
  invitedAt: timestamp("invitedAt"),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  drawEmailNotificationsEnabled: boolean("drawEmailNotificationsEnabled").default(true).notNull(),
  digestEmailEnabled: boolean("digestEmailEnabled").default(true).notNull(),
  lastDigestSentAt: timestamp("lastDigestSentAt"),
  digestSendStatus: mysqlEnum("digestSendStatus", ["sent", "failed", "skipped"]),
  onboardingRole: varchar("onboardingRole", { length: 50 }),
  onboardingDismissedAt: timestamp("onboardingDismissedAt"),
  pinnedHelpSections: text("pinnedHelpSections"), // JSON array of pinned help section keys
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_users_tenantId").on(t.tenantId),
  index("idx_users_email").on(t.email),
]);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─────────────────────────────────────────────
// SYSTEM ROLES (10 defined roles)
// ─────────────────────────────────────────────
export const roles = mysqlTable("roles", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").references(() => tenants.id), // null = system-wide
  name: varchar("name", { length: 100 }).notNull(),
  code: varchar("code", { length: 50 }).notNull(),
  description: text("description"),
  isSystem: boolean("isSystem").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_roles_tenantId").on(t.tenantId),
  index("idx_roles_code").on(t.code),
]);

export type Role = typeof roles.$inferSelect;
export type InsertRole = typeof roles.$inferInsert;

// ─────────────────────────────────────────────
// PERMISSIONS
// ─────────────────────────────────────────────
export const permissions = mysqlTable("permissions", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  code: varchar("code", { length: 100 }).notNull().unique(),
  module: varchar("module", { length: 50 }).notNull(), // origination, servicing, fund, admin, config
  action: mysqlEnum("action", ["read", "create", "update", "delete", "execute", "approve"]).notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_permissions_module").on(t.module),
  index("idx_permissions_code").on(t.code),
]);

export type Permission = typeof permissions.$inferSelect;
export type InsertPermission = typeof permissions.$inferInsert;

// ─────────────────────────────────────────────
// ROLE PERMISSIONS (many-to-many)
// ─────────────────────────────────────────────
export const rolePermissions = mysqlTable("role_permissions", {
  id: int("id").autoincrement().primaryKey(),
  roleId: int("roleId").notNull().references(() => roles.id),
  permissionId: int("permissionId").notNull().references(() => permissions.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  uniqueIndex("idx_role_perm_unique").on(t.roleId, t.permissionId),
]);

export type RolePermission = typeof rolePermissions.$inferSelect;

// ─────────────────────────────────────────────
// USER ROLES (many-to-many with scope)
// ─────────────────────────────────────────────
export const userRoles = mysqlTable("user_roles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  roleId: int("roleId").notNull().references(() => roles.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  scopeType: mysqlEnum("scopeType", ["global", "team", "branch", "fund"]).default("global").notNull(),
  scopeId: varchar("scopeId", { length: 100 }), // team/branch/fund id
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_user_roles_userId").on(t.userId),
  index("idx_user_roles_tenantId").on(t.tenantId),
]);

export type UserRole = typeof userRoles.$inferSelect;

// ─────────────────────────────────────────────
// PRODUCT CONFIGURATION
// ─────────────────────────────────────────────
export const productConfig = mysqlTable("product_config", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  productType: mysqlEnum("productType", ["bridge", "construction", "rehab", "commercial"]).notNull(),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  defaultRate: decimal("defaultRate", { precision: 5, scale: 3 }),
  minRate: decimal("minRate", { precision: 5, scale: 3 }),
  maxRate: decimal("maxRate", { precision: 5, scale: 3 }),
  defaultTermMonths: int("defaultTermMonths"),
  minTermMonths: int("minTermMonths"),
  maxTermMonths: int("maxTermMonths"),
  defaultAmortizationMonths: int("defaultAmortizationMonths"),
  maxLtv: decimal("maxLtv", { precision: 5, scale: 2 }),
  defaultFees: json("defaultFees").$type<Record<string, number>>(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_product_config_tenant_type").on(t.tenantId, t.productType),
]);

export type ProductConfig = typeof productConfig.$inferSelect;
export type InsertProductConfig = typeof productConfig.$inferInsert;

// ─────────────────────────────────────────────
// FEE CONFIGURATION
// ─────────────────────────────────────────────
export const feeConfig = mysqlTable("fee_config", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  feeType: varchar("feeType", { length: 50 }).notNull(), // origination, processing, underwriting, appraisal, title, legal, etc.
  name: varchar("name", { length: 150 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  isPercentage: boolean("isPercentage").default(false).notNull(),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  appliesTo: json("appliesTo").$type<string[]>(), // product types this fee applies to
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_fee_config_tenantId").on(t.tenantId),
]);

export type FeeConfig = typeof feeConfig.$inferSelect;
export type InsertFeeConfig = typeof feeConfig.$inferInsert;

// ─────────────────────────────────────────────
// TENANT SETTINGS (branding + jurisdiction)
// ─────────────────────────────────────────────
export const tenantSettings = mysqlTable("tenant_settings", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id).unique(),
  // Jurisdiction
  jurisdictions: json("jurisdictions").$type<string[]>(), // US states or CA provinces
  defaultJurisdiction: varchar("defaultJurisdiction", { length: 10 }),
  // Compliance
  compliancePack: varchar("compliancePack", { length: 50 }), // TRID, HMDA, FSRA, BCFSA, etc.
  // Notifications
  emailFromName: varchar("emailFromName", { length: 100 }),
  emailFromAddress: varchar("emailFromAddress", { length: 255 }),
  // Intake Form Branding (Sprint 82) — white-label the public intake form embed
  intakeFormLogoUrl: text("intakeFormLogoUrl"),
  intakeFormBrandColor: varchar("intakeFormBrandColor", { length: 20 }),
  // Sprint 95: minimum character difference before a field is highlighted amber in the submission diff drawer (0 = any diff)
  intakeDiffThreshold: int("intakeDiffThreshold").notNull().default(0),
  // Portal
  borrowerPortalEnabled: boolean("borrowerPortalEnabled").default(false).notNull(),
  investorPortalEnabled: boolean("investorPortalEnabled").default(false).notNull(),
  // Borrower Portal Branding
  borrowerPortalLogoUrl: text("borrowerPortalLogoUrl"),
  borrowerPortalPrimaryColor: varchar("borrowerPortalPrimaryColor", { length: 7 }),
  borrowerPortalAccentColor: varchar("borrowerPortalAccentColor", { length: 7 }),
  borrowerPortalCompanyName: varchar("borrowerPortalCompanyName", { length: 200 }),
  borrowerPortalWelcomeMessage: text("borrowerPortalWelcomeMessage"),
  borrowerPortalSupportEmail: varchar("borrowerPortalSupportEmail", { length: 320 }),
  borrowerPortalFooterText: text("borrowerPortalFooterText"),
  borrowerPortalCustomDomain: varchar("borrowerPortalCustomDomain", { length: 253 }),
  borrowerPortalCustomDomainVerified: boolean("borrowerPortalCustomDomainVerified").default(false).notNull(),
  borrowerPortalCustomDomainVerifiedAt: bigint("borrowerPortalCustomDomainVerifiedAt", { mode: "number" }),
  borrowerPortalCustomDomainTxtRecord: varchar("borrowerPortalCustomDomainTxtRecord", { length: 100 }),
  borrowerPortalCustomDomainStaleAt: bigint("borrowerPortalCustomDomainStaleAt", { mode: "number" }),
  // SMS OTP (Twilio)
  twilioAccountSid: varchar("twilioAccountSid", { length: 100 }),
  twilioAuthToken: varchar("twilioAuthToken", { length: 100 }),
  twilioFromNumber: varchar("twilioFromNumber", { length: 30 }),
  smsOtpEnabled: boolean("smsOtpEnabled").default(false).notNull(),
  smsOtpSenderName: varchar("smsOtpSenderName", { length: 200 }),
  // Broker Portal Branding
  brokerPortalEnabled: boolean("brokerPortalEnabled").default(true).notNull(),
  brokerPortalLogoUrl: text("brokerPortalLogoUrl"),
  brokerPortalPrimaryColor: varchar("brokerPortalPrimaryColor", { length: 7 }),
  brokerPortalAccentColor: varchar("brokerPortalAccentColor", { length: 7 }),
  brokerPortalCompanyName: varchar("brokerPortalCompanyName", { length: 200 }),
  brokerPortalWelcomeMessage: text("brokerPortalWelcomeMessage"),
  brokerPortalSupportEmail: varchar("brokerPortalSupportEmail", { length: 320 }),
  brokerPortalCustomDomain: varchar("brokerPortalCustomDomain", { length: 255 }),
  // Investor Portal Branding
  investorPortalLogoUrl: text("investorPortalLogoUrl"),
  investorPortalPrimaryColor: varchar("investorPortalPrimaryColor", { length: 7 }),
  investorPortalAccentColor: varchar("investorPortalAccentColor", { length: 7 }),
  investorPortalCompanyName: varchar("investorPortalCompanyName", { length: 200 }),
  investorPortalWelcomeMessage: text("investorPortalWelcomeMessage"),
  investorPortalSupportEmail: varchar("investorPortalSupportEmail", { length: 320 }),
  investorPortalFooterText: text("investorPortalFooterText"),
  investorPortalCustomDomain: varchar("investorPortalCustomDomain", { length: 253 }),
  investorPortalCustomDomainVerified: boolean("investorPortalCustomDomainVerified").default(false).notNull(),
  investorPortalCustomDomainVerifiedAt: bigint("investorPortalCustomDomainVerifiedAt", { mode: "number" }),
  investorPortalCustomDomainTxtRecord: varchar("investorPortalCustomDomainTxtRecord", { length: 100 }),
  investorPortalCustomDomainStaleAt: bigint("investorPortalCustomDomainStaleAt", { mode: "number" }),
  // Digest schedule
  digestEnabled: boolean("digestEnabled").default(true).notNull(),
  digestHour: int("digestHour").default(8).notNull(), // 0-23 in server timezone
  digestStages: json("digestStages").$type<string[]>(), // null = use default stages
  // Wire / Payment Instructions (used in payoff letters)
  wireBank: varchar("wireBank", { length: 255 }),
  wireRoutingNumber: varchar("wireRoutingNumber", { length: 20 }),
  wireAccountNumber: varchar("wireAccountNumber", { length: 50 }),
  wireAccountName: varchar("wireAccountName", { length: 255 }),
  wireSwiftCode: varchar("wireSwiftCode", { length: 20 }),
  wireReference: varchar("wireReference", { length: 255 }), // e.g. "Include loan number in memo"
  // Loan Eligibility Rules
  eligMaxLtv: decimal("eligMaxLtv", { precision: 5, scale: 2 }),           // e.g. 75.00 = 75%
  eligMinCreditScore: int("eligMinCreditScore"),                            // e.g. 620
  eligMaxLoanAmount: decimal("eligMaxLoanAmount", { precision: 15, scale: 2 }),
  eligMinLoanAmount: decimal("eligMinLoanAmount", { precision: 15, scale: 2 }),
  eligMinDscr: decimal("eligMinDscr", { precision: 5, scale: 2 }),          // e.g. 1.25
  eligApprovedStates: json("eligApprovedStates").$type<string[]>(),         // ["CA", "TX", "FL"]
  eligApprovedPropertyTypes: json("eligApprovedPropertyTypes").$type<string[]>(), // ["SFR", "Multi-Family"]
  eligMinTermMonths: int("eligMinTermMonths"),
  eligMaxTermMonths: int("eligMaxTermMonths"),
  eligMaxExposurePerBorrower: decimal("eligMaxExposurePerBorrower", { precision: 15, scale: 2 }),
  eligRequireAppraisal: boolean("eligRequireAppraisal").default(true).notNull(),
  eligRequireTitleInsurance: boolean("eligRequireTitleInsurance").default(true).notNull(),
  eligRequireHazardInsurance: boolean("eligRequireHazardInsurance").default(true).notNull(),
  // Construction Draw Settings
  drawAgingThresholdDays: int("drawAgingThresholdDays").default(5).notNull(),
  drawBudgetVarianceThreshold: decimal("drawBudgetVarianceThreshold", { precision: 5, scale: 2 }).default("90.00").notNull(),
  // E-Sign Settings
  esignOverdueDays: int("esignOverdueDays").default(7).notNull(),
  esignAutoReminderEnabled: boolean("esignAutoReminderEnabled").default(false).notNull(),
  esignAutoReminderHour: int("esignAutoReminderHour").default(9).notNull(), // 0-23 UTC
  esignMinReminderIntervalHours: int("esignMinReminderIntervalHours").default(24).notNull(), // min hours between reminders per envelope
  // E-Sign Escalation Tier (second-tier "final notice" after N standard reminders)
  esignEscalationEnabled: boolean("esignEscalationEnabled").default(false).notNull(),
  esignEscalationAfterReminders: int("esignEscalationAfterReminders").default(3).notNull(), // send escalation after this many standard reminders
  esignEscalationSubject: varchar("esignEscalationSubject", { length: 500 }),
  esignEscalationBody: text("esignEscalationBody"),
  // Fee Collection Alerts
  feePendingAlertDays: int("feePendingAlertDays").default(30).notNull(), // alert when fees pending > this many days
  feePendingAlertEnabled: boolean("feePendingAlertEnabled").default(true).notNull(),
  // Fee Collection Reminders (auto-email borrowers before alert threshold)
  feeReminderEnabled: boolean("feeReminderEnabled").default(false).notNull(),
  feeReminderDays: int("feeReminderDays").default(7).notNull(), // send reminder this many days before alert threshold
  feeReminderIntervalDays: int("feeReminderIntervalDays").default(7).notNull(), // min days between reminders per deal (frequency cap)
  feeReminderEmailSubject: varchar("feeReminderEmailSubject", { length: 500 }).default("Reminder: Outstanding Fees — Loan {{loanNumber}}"),
  feeReminderEmailBody: text("feeReminderEmailBody"),
  // Delinquent Loan SLA
  overdueThresholdDays: int("overdueThresholdDays").default(1).notNull(), // loans with daysPastDue >= this value are flagged as SLA-breached
  // Maturity Alert
  maturityAlertDays: int("maturityAlertDays").default(30).notNull(), // show amber banner when a loan matures within this many days
  // Broker Notifications
  brokerSubmissionEmailsEnabled: boolean("brokerSubmissionEmailsEnabled").default(true).notNull(),
  // Loan Modification Expiry (global fallback + per-type overrides)
  modificationExpiryDays: int("modificationExpiryDays").default(30).notNull(), // global fallback
  modExpiryRateChange: int("modExpiryRateChange").default(30).notNull(),       // rate_change
  modExpiryTermExtension: int("modExpiryTermExtension").default(30).notNull(), // term_extension
  modExpiryPrincipalAdj: int("modExpiryPrincipalAdj").default(30).notNull(),   // principal_adjustment
  modExpiryForbearance: int("modExpiryForbearance").default(14).notNull(),      // forbearance (shorter SLA)
  modExpiryOther: int("modExpiryOther").default(30).notNull(),                  // other
  // Scheduled Report Failure Alerts
  consecutiveFailureThreshold: int("consecutiveFailureThreshold").default(3).notNull(), // notify owner after this many consecutive failures
  // Audit Log Export Schedule
  auditLogExportEnabled: boolean("auditLogExportEnabled").default(true).notNull(),
  /** Cadence: daily | weekly | monthly */
  auditLogExportCadence: varchar("auditLogExportCadence", { length: 20 }).default("weekly").notNull(),
  /** Hour of day (0-23) to send the export email */
  auditLogExportHour: int("auditLogExportHour").default(7).notNull(),
  /** Audit log retention period in days. Logs older than this are deleted by the nightly cron. Default: 90 days. */
  auditLogRetentionDays: int("auditLogRetentionDays").default(90).notNull(),
  // PDF Report Branding
  pdfLenderName: varchar("pdfLenderName", { length: 200 }),
  pdfNmlsNumber: varchar("pdfNmlsNumber", { length: 50 }),
  pdfLogoUrl: text("pdfLogoUrl"),
  pdfDisclaimerText: text("pdfDisclaimerText"),
  // Dispute Letter Template
  disputeLetterBureauAddress: text("disputeLetterBureauAddress"),
  disputeLetterOpening: text("disputeLetterOpening"),
  disputeLetterClosing: text("disputeLetterClosing"),
  // Fraud Detection (per-channel thresholds — Sprint 55)
  suspiciousIpThresholdOtp: int("suspiciousIpThresholdOtp").default(5).notNull(), // alert threshold for email_otp / sms_otp channels
  suspiciousIpThresholdLastName: int("suspiciousIpThresholdLastName").default(2).notNull(), // alert threshold for last_name channel (higher risk)
  // Suspicious Login Digest opt-out toggle (Sprint 62) — when false, daily digest emails are suppressed
  suspiciousLoginDigestEnabled: boolean("suspiciousLoginDigestEnabled").default(true).notNull(),
  // Copilot Search Analytics — per-tenant zero-result alert threshold override (null = use global platform default)
  copilotZeroResultThreshold: int("copilotZeroResultThreshold"),
  // ─── Payment Processing (Stripe ACH) ─────────────────────────────────────
  stripeSecretKey: text("stripeSecretKey"),            // encrypted at app layer before storage
  stripeWebhookSecret: text("stripeWebhookSecret"),    // Stripe webhook signing secret
  stripePublishableKey: varchar("stripePublishableKey", { length: 200 }),
  // NSF configuration
  nsfFeeAmount: decimal("nsfFeeAmount", { precision: 10, scale: 2 }).default("35.00").notNull(),
  nsfMaxPerYear: int("nsfMaxPerYear").default(3).notNull(),
  nsfAutoAssessFee: boolean("nsfAutoAssessFee").default(true).notNull(),
  nsfAutoSendLetter: boolean("nsfAutoSendLetter").default(true).notNull(),
  // AutoPay global toggle (tenant-level master switch)
  autoPayEnabled: boolean("autoPayEnabled").default(false).notNull(),
  // Feature AL: Capital call deadline reminder lead-time (days before due date, default 2)
  capitalCallDeadlineReminderDays: int("capitalCallDeadlineReminderDays").default(2).notNull(),
  // Syndication closing deadline reminder lead-time (days before deadline, default 5)
  syndicationReminderDays: int("syndicationReminderDays").default(5).notNull(),
  // Feature AN: Collections overdue PTP escalation alert threshold (default 3)
  ptpOverdueAlertThreshold: int("ptpOverdueAlertThreshold").default(3).notNull(),
  // Agent Cost Rates (per-unit, stored as fractional cents for precision)
  agentSmsRateCents: decimal("agentSmsRateCents", { precision: 10, scale: 4 }).default("0.7500").notNull(), // default $0.0075/SMS
  agentEmailRateCents: decimal("agentEmailRateCents", { precision: 10, scale: 4 }).default("0.1000").notNull(), // default $0.001/email
  costReportEmailOptOut: boolean("costReportEmailOptOut").default(false).notNull(),
  costReportUnsubscribeToken: varchar("costReportUnsubscribeToken", { length: 128 }),
  // Extra settings as JSON
  settings: json("settings").$type<Record<string, unknown>>(),
  // Support SLA thresholds (hours)
  slaWarnHours: int("slaWarnHours").default(24).notNull(),
  slaEscalateHours: int("slaEscalateHours").default(72).notNull(),
  // Support ticket auto-close (days after resolved)
  supportAutoCloseDays: int("supportAutoCloseDays").default(7).notNull(),
  // Batch 31: Payment request SLA threshold (business days before overdue badge)
  paymentRequestSlaDays: int("paymentRequestSlaDays").default(3).notNull(),
  // Batch 41: Configurable task due-date reminder window (hours before due date; default 24)
  taskReminderHours: int("taskReminderHours").default(24).notNull(),
  // Batch 42: Per-source override — screening tasks get a shorter reminder window (0 = use taskReminderHours)
  screeningTaskReminderHours: int("screeningTaskReminderHours").default(0).notNull(),
  // Batch 41: Task priority escalation — auto-escalate medium→high after N overdue days (default 2)
  taskEscalationOverdueDays: int("taskEscalationOverdueDays").default(2).notNull(),
  // Batch 45: Scheduled escalation digest email — daily / weekly / off (default off)
  scheduleEscalationDigest: varchar("scheduleEscalationDigest", { length: 16 }).default("off").notNull(),
  // Batch 58: HMDA LAR completeness goal percentage (0-100, default 95)
  hmdaCompletenessGoal: int("hmdaCompletenessGoal").default(95).notNull(),
  // Batch 61: HMDA filing deadline (ISO date string "YYYY-MM-DD", empty = not set)
  hmdaFilingDeadline: varchar("hmdaFilingDeadline", { length: 10 }).default("").notNull(),
  // Add-on Stripe Price IDs (set by Super Admin in Platform Config -> Payment Settings)
  addonPriceAiCredit: varchar("addonPriceAiCredit", { length: 200 }).default("").notNull(),
  addonPriceSmsAutomation: varchar("addonPriceSmsAutomation", { length: 200 }).default("").notNull(),
  addonPriceCompliancePack: varchar("addonPriceCompliancePack", { length: 200 }).default("").notNull(),
  // AI Scoring alert thresholds (configurable per-tenant)
  leadQualScoreAlertThreshold: int("leadQualScoreAlertThreshold").default(4).notNull(), // alert when lead qualScore < this
  loanRiskScoreAlertThreshold: int("loanRiskScoreAlertThreshold").default(7).notNull(), // alert when loan riskScore >= this
   // Preset Auto-Renewal Policy (Round 5g)
  // When a shared preset is 1 day from expiry, auto-renew it if it has been applied
  // at least this many times in the past 30 days. Set to 0 to disable auto-renewal.
  presetAutoRenewThreshold: int("presetAutoRenewThreshold").notNull().default(0),
  // UX-48 (Round 5k): Access Request SLA threshold — pending requests older than this many days trigger the daily escalation alert
  accessRequestSlaDays: int("accessRequestSlaDays").notNull().default(3),
  // UX-52 (Round 5L): Configurable escalation check hour (0-23, UTC) — SLA cron fires at this hour for this tenant
  escalationCheckHour: int("escalationCheckHour").notNull().default(8),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TenantSettings = typeof tenantSettings.$inferSelect;
export type InsertTenantSettings = typeof tenantSettings.$inferInsert;

// ─────────────────────────────────────────────
// AUDIT LOG
// ─────────────────────────────────────────────
export const auditLog = mysqlTable("audit_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }), // denormalized for log integrity
  entityType: varchar("entityType", { length: 50 }).notNull(), // user, role, tenant, product_config, fee_config, etc.
  entityId: varchar("entityId", { length: 100 }),
  action: varchar("action", { length: 50 }).notNull(), // created, updated, deleted, login, logout, permission_assigned, etc.
  before: json("before").$type<Record<string, unknown>>(),
  after: json("after").$type<Record<string, unknown>>(),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: text("userAgent"),
  metadata: json("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_audit_log_tenantId").on(t.tenantId),
  index("idx_audit_log_userId").on(t.userId),
  index("idx_audit_log_entityType").on(t.entityType),
  index("idx_audit_log_createdAt").on(t.createdAt),
  // Composite index: tenant-scoped date-range queries (retention cron + admin date filter)
  index("idx_audit_log_tenantId_createdAt").on(t.tenantId, t.createdAt),
]);

export type AuditLog = typeof auditLog.$inferSelect;
export type InsertAuditLog = typeof auditLog.$inferInsert;

// ─────────────────────────────────────────────
// REFRESH TOKENS
// ─────────────────────────────────────────────
export const refreshTokens = mysqlTable("refresh_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  isRevoked: boolean("isRevoked").default(false).notNull(),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_refresh_tokens_userId").on(t.userId),
]);

export type RefreshToken = typeof refreshTokens.$inferSelect;

// ─────────────────────────────────────────────
// LEADS (CRM)
// ─────────────────────────────────────────────
export const leads = mysqlTable("leads", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  assignedTo: int("assignedTo").references(() => users.id), // Loan Officer

  // Borrower Info
  firstName: varchar("firstName", { length: 100 }).notNull(),
  lastName: varchar("lastName", { length: 100 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  companyName: varchar("companyName", { length: 200 }),

  // Loan Request
  loanPurpose: varchar("loanPurpose", { length: 100 }), // purchase, refinance, cash-out, construction, etc.
  productType: mysqlEnum("productType", ["bridge", "construction", "rehab", "commercial"]),
  requestedAmount: decimal("requestedAmount", { precision: 15, scale: 2 }),
  propertyAddress: text("propertyAddress"),
  propertyType: varchar("propertyType", { length: 100 }), // SFR, Multi-Family, Commercial, Land, etc.
  propertyValue: decimal("propertyValue", { precision: 15, scale: 2 }),
  ltv: decimal("ltv", { precision: 5, scale: 2 }), // computed or entered
  creditScore: int("creditScore"),

  // Lead Metadata
  source: mysqlEnum("source", ["website", "referral", "broker", "direct", "social", "email_campaign", "phone", "other"]).default("website").notNull(),
  referredBy: varchar("referredBy", { length: 200 }),
  status: mysqlEnum("status", ["new", "contacted", "qualified", "proposal_sent", "negotiating", "converted", "lost", "duplicate"]).default("new").notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high", "urgent"]).default("medium").notNull(),
  tags: json("tags").$type<string[]>(),

  // Additional
  notes: text("notes"), // quick intake notes
  lostReason: varchar("lostReason", { length: 255 }),
  convertedDealId: int("convertedDealId"), // populated when converted to deal

  // AI Qualification Score
  qualScore: tinyint("qualScore"),           // 1-10, AI-generated
  qualScoredAt: timestamp("qualScoredAt"),   // when score was last computed

  // Timestamps
  lastContactedAt: timestamp("lastContactedAt"),
  followUpAt: timestamp("followUpAt"),
  convertedAt: timestamp("convertedAt"),
  smsConsentAt: timestamp("smsConsentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
}, (t) => [
  index("idx_leads_tenantId").on(t.tenantId),
  index("idx_leads_assignedTo").on(t.assignedTo),
  index("idx_leads_status").on(t.status),
  index("idx_leads_createdAt").on(t.createdAt),
]);

export type Lead = typeof leads.$inferSelect;
export type InsertLead = typeof leads.$inferInsert;

// ─────────────────────────────────────────────
// LEAD ACTIVITIES (timeline)
// ─────────────────────────────────────────────
export const leadActivities = mysqlTable("lead_activities", {
  id: int("id").autoincrement().primaryKey(),
  leadId: int("leadId").notNull().references(() => leads.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 200 }),
  activityType: mysqlEnum("activityType", ["status_change", "note_added", "call", "email_sent", "email_received", "meeting", "assigned", "converted", "document_uploaded", "system"]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  metadata: json("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_lead_activities_leadId").on(t.leadId),
  index("idx_lead_activities_tenantId").on(t.tenantId),
]);

export type LeadActivity = typeof leadActivities.$inferSelect;
export type InsertLeadActivity = typeof leadActivities.$inferInsert;

// ─────────────────────────────────────────────
// LEAD NOTES
// ─────────────────────────────────────────────
export const leadNotes = mysqlTable("lead_notes", {
  id: int("id").autoincrement().primaryKey(),
  leadId: int("leadId").notNull().references(() => leads.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 200 }),
  content: text("content").notNull(),
  isPinned: boolean("isPinned").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_lead_notes_leadId").on(t.leadId),
]);

export type LeadNote = typeof leadNotes.$inferSelect;
export type InsertLeadNote = typeof leadNotes.$inferInsert;

// ─────────────────────────────────────────────
// DEALS (Loan Origination)
// ─────────────────────────────────────────────
export const deals = mysqlTable("deals", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  leadId: int("leadId").references(() => leads.id),

  // Loan Identification
  loanNumber: varchar("loanNumber", { length: 50 }).notNull(),

  // Borrower Info (copied/updated from lead)
  borrowerFirstName: varchar("borrowerFirstName", { length: 100 }).notNull(),
  borrowerLastName: varchar("borrowerLastName", { length: 100 }).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }),
  borrowerPhone: varchar("borrowerPhone", { length: 30 }),
  borrowerCompany: varchar("borrowerCompany", { length: 200 }),
  coBorrowerName: varchar("coBorrowerName", { length: 200 }),

  // Property Info
  propertyAddress: text("propertyAddress"),
  propertyCity: varchar("propertyCity", { length: 100 }),
  propertyState: varchar("propertyState", { length: 50 }),
  propertyZip: varchar("propertyZip", { length: 20 }),
  propertyType: varchar("propertyType", { length: 100 }),
  propertyValue: decimal("propertyValue", { precision: 15, scale: 2 }),

  // Loan Terms
  productType: varchar("productType", { length: 100 }).notNull().default("bridge"),
  loanPurpose: varchar("loanPurpose", { length: 100 }),
  loanAmount: decimal("loanAmount", { precision: 15, scale: 2 }).notNull(),
  interestRate: decimal("interestRate", { precision: 6, scale: 4 }),
  termMonths: int("termMonths"),
  amortizationMonths: int("amortizationMonths"),
  ltv: decimal("ltv", { precision: 5, scale: 2 }),
  arv: decimal("arv", { precision: 15, scale: 2 }), // After Repair Value
  arvLtv: decimal("arvLtv", { precision: 5, scale: 2 }),
  originationFee: decimal("originationFee", { precision: 10, scale: 2 }),
  originationFeePercent: decimal("originationFeePercent", { precision: 5, scale: 3 }),
  processingFee: decimal("processingFee", { precision: 10, scale: 2 }),
  otherFees: json("otherFees").$type<Array<{ name: string; amount: number; isPercent: boolean }>>(),
  dealFeeStatuses: json("dealFeeStatuses").$type<Array<{ feeName: string; status: string; collectedAt?: number }>>(),
  feeReminderOptOut: boolean("feeReminderOptOut").default(false),
  paymentType: mysqlEnum("paymentType", ["interest_only", "amortizing", "balloon"]).default("interest_only"),
  prepaymentPenalty: boolean("prepaymentPenalty").default(false),
  prepaymentMonths: int("prepaymentMonths"),
  jurisdiction: varchar("jurisdiction", { length: 10 }),
  currency: mysqlEnum("currency", ["USD", "CAD"]).default("USD"),

  // Construction-specific
  constructionBudget: decimal("constructionBudget", { precision: 15, scale: 2 }),
  numberOfDraws: int("numberOfDraws"),
  rehabBudget: decimal("rehabBudget", { precision: 15, scale: 2 }),
  // Sprint 105: track first open for auto-stage progression (application → review)
  firstOpenedAt: timestamp("firstOpenedAt"),

  // Pipeline Stage & Status
  stage: mysqlEnum("stage", [
    "application",
    "review",
    "processing",
    "underwriting",
    "approved",
    "conditional_approval",
    "clear_to_close",
    "closing",
    "funded",
    "withdrawn",
    "declined"
  ]).default("application").notNull(),
  // Assignment
  assignedLO: int("assignedLO").references(() => users.id),   // Loan Officer
  assignedUW: int("assignedUW").references(() => users.id),   // Underwriter
  assignedCL: int("assignedCL").references(() => users.id),   // Closer

  // Dates
  applicationDate: timestamp("applicationDate").defaultNow(),
  targetCloseDate: timestamp("targetCloseDate"),
  approvalDate: timestamp("approvalDate"),
  fundedDate: timestamp("fundedDate"),
  withdrawnDate: timestamp("withdrawnDate"),

  // Underwriting
  creditScore: int("creditScore"),
  dscr: decimal("dscr", { precision: 5, scale: 2 }),
  uwNotes: text("uwNotes"),
  declineReason: text("declineReason"),

  // Eligibility
  eligibilityStatus: mysqlEnum("eligibilityStatus", ["pending", "eligible", "ineligible", "overridden"]).default("pending"),
  eligibilityCheckedAt: timestamp("eligibilityCheckedAt"),
  eligibilityFailures: json("eligibilityFailures").$type<Array<{ field: string; rule: string; value: string; limit: string }>>(),
  // Compliance
  compliancePack: varchar("compliancePack", { length: 50 }),
  smsConsentAt: timestamp("smsConsentAt"),
  // AI Deal Scoring (Priority 2)
  aiRiskScore: int("aiRiskScore"),                                       // 0-100
  aiRiskRating: varchar("aiRiskRating", { length: 20 }),                 // low/medium/high/critical
  aiApprovalProbability: int("aiApprovalProbability"),                   // 0-100
  aiScoredAt: timestamp("aiScoredAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_deals_tenantId").on(t.tenantId),
  index("idx_deals_leadId").on(t.leadId),
  index("idx_deals_stage").on(t.stage),
  index("idx_deals_assignedLO").on(t.assignedLO),
  index("idx_deals_assignedUW").on(t.assignedUW),
  index("idx_deals_loanNumber").on(t.loanNumber),
  // Composite covering index for deal list: WHERE tenantId=? ORDER BY createdAt DESC
  index("idx_deals_tenant_createdAt").on(t.tenantId, t.createdAt),
]);

export type Deal = typeof deals.$inferSelect;
export type InsertDeal = typeof deals.$inferInsert;

// ─────────────────────────────────────────────
// DEAL CONDITIONS (PTD / PTC)
// ─────────────────────────────────────────────
export const dealConditions = mysqlTable("deal_conditions", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  conditionType: mysqlEnum("conditionType", ["ptd", "ptc", "ptp"]).default("ptd").notNull(), // prior to docs, prior to close, prior to purchase
  category: varchar("category", { length: 100 }), // credit, income, property, title, insurance, legal, etc.
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["outstanding", "received", "waived", "satisfied"]).default("outstanding").notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high"]).default("medium"),
  dueDate: timestamp("dueDate"),
  assignedTo: int("assignedTo").references(() => users.id),
  satisfiedAt: timestamp("satisfiedAt"),
  satisfiedBy: int("satisfiedBy").references(() => users.id),
  waivedAt: timestamp("waivedAt"),
  waivedBy: int("waivedBy").references(() => users.id),
  waivedReason: text("waivedReason"),
  notes: text("notes"),

  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_deal_conditions_dealId").on(t.dealId),
  index("idx_deal_conditions_status").on(t.status),
]);

export type DealCondition = typeof dealConditions.$inferSelect;
export type InsertDealCondition = typeof dealConditions.$inferInsert;

// ─────────────────────────────────────────────
// DEAL DOCUMENTS
// ─────────────────────────────────────────────
export const dealDocuments = mysqlTable("deal_documents", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  name: varchar("name", { length: 255 }).notNull(),
  documentType: varchar("documentType", { length: 100 }).notNull(), // appraisal, title_report, insurance, tax_return, bank_statement, etc.
  category: varchar("category", { length: 100 }), // borrower, property, legal, financial, compliance
  status: mysqlEnum("status", ["required", "pending", "received", "approved", "rejected", "waived"]).default("required").notNull(),
  isRequired: boolean("isRequired").default(true).notNull(),

  // File info (stored in S3)
  fileUrl: text("fileUrl"),
  fileKey: varchar("fileKey", { length: 500 }),
  fileName: varchar("fileName", { length: 255 }),
  fileSize: int("fileSize"),
  mimeType: varchar("mimeType", { length: 100 }),

  uploadedBy: int("uploadedBy").references(() => users.id),
  uploadedAt: timestamp("uploadedAt"),
  reviewedBy: int("reviewedBy").references(() => users.id),
  reviewedAt: timestamp("reviewedAt"),
  rejectionReason: text("rejectionReason"),
  expiresAt: timestamp("expiresAt"),
  notes: text("notes"),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_deal_documents_dealId").on(t.dealId),
  index("idx_deal_documents_status").on(t.status),
]);

export type DealDocument = typeof dealDocuments.$inferSelect;
export type InsertDealDocument = typeof dealDocuments.$inferInsert;

// ─────────────────────────────────────────────
// DEAL TIMELINE (activity log)
// ─────────────────────────────────────────────
export const dealTimeline = mysqlTable("deal_timeline", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 200 }),

  eventType: mysqlEnum("eventType", [
    "stage_change", "condition_added", "condition_satisfied", "condition_waived",
    "document_uploaded", "document_approved", "document_rejected",
    "note_added", "assigned", "call", "email_sent", "email_received",
    "meeting", "approval", "decline", "funded", "system"
  ]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  metadata: json("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_deal_timeline_dealId").on(t.dealId),
  index("idx_deal_timeline_createdAt").on(t.createdAt),
]);

export type DealTimeline = typeof dealTimeline.$inferSelect;
export type InsertDealTimeline = typeof dealTimeline.$inferInsert;

// ─────────────────────────────────────────────
// DEAL NOTES
// ─────────────────────────────────────────────
export const dealNotes = mysqlTable("deal_notes", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 200 }),
  content: text("content").notNull(),
  isPinned: boolean("isPinned").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_deal_notes_dealId").on(t.dealId),
]);

export type DealNote = typeof dealNotes.$inferSelect;
export type InsertDealNote = typeof dealNotes.$inferInsert;

// ─────────────────────────────────────────────
// LOANS (Active Servicing - created when deal is funded)
// ─────────────────────────────────────────────
export const loans = mysqlTable("loans", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id).unique(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  // Loan Identification
  loanNumber: varchar("loanNumber", { length: 50 }).notNull(),

  // Borrower
  borrowerFirstName: varchar("borrowerFirstName", { length: 100 }).notNull(),
  borrowerLastName: varchar("borrowerLastName", { length: 100 }).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }),
  borrowerPhone: varchar("borrowerPhone", { length: 30 }),

  // Loan Terms (locked at funding)
  productType: varchar("productType", { length: 100 }).notNull().default("bridge"),
  paymentType: mysqlEnum("paymentType", ["interest_only", "amortizing", "balloon"]).default("interest_only").notNull(),
  originalPrincipal: decimal("originalPrincipal", { precision: 15, scale: 2 }).notNull(),
  currentPrincipal: decimal("currentPrincipal", { precision: 15, scale: 2 }).notNull(),
  interestRate: decimal("interestRate", { precision: 6, scale: 4 }).notNull(), // annual rate, e.g. 10.5000
  termMonths: int("termMonths").notNull(),
  amortizationMonths: int("amortizationMonths"), // null = IO
  paymentFrequency: mysqlEnum("paymentFrequency", ["monthly", "quarterly", "semi_annual", "annual"]).default("monthly").notNull(),
  currency: mysqlEnum("currency", ["USD", "CAD"]).default("USD").notNull(),
  jurisdiction: varchar("jurisdiction", { length: 10 }),

  // Dates
  fundedDate: timestamp("fundedDate").notNull(),
  firstPaymentDate: timestamp("firstPaymentDate").notNull(),
  maturityDate: timestamp("maturityDate").notNull(),
  lastPaymentDate: timestamp("lastPaymentDate"),
  paidOffDate: timestamp("paidOffDate"),

  // Balances (updated on each payment)
  accruedInterest: decimal("accruedInterest", { precision: 15, scale: 2 }).default("0.00").notNull(),
  totalInterestPaid: decimal("totalInterestPaid", { precision: 15, scale: 2 }).default("0.00").notNull(),
  totalPrincipalPaid: decimal("totalPrincipalPaid", { precision: 15, scale: 2 }).default("0.00").notNull(),
  totalFeesPaid: decimal("totalFeesPaid", { precision: 15, scale: 2 }).default("0.00").notNull(),
  reserveBalance: decimal("reserveBalance", { precision: 15, scale: 2 }).default("0.00").notNull(),

  // Status
  status: mysqlEnum("status", ["active", "delinquent", "default", "paid_off", "foreclosure", "charged_off"]).default("active").notNull(),
  daysDelinquent: int("daysDelinquent").default(0).notNull(),
  lastPaymentAmount: decimal("lastPaymentAmount", { precision: 15, scale: 2 }),
  nextPaymentDate: timestamp("nextPaymentDate"),
  nextPaymentAmount: decimal("nextPaymentAmount", { precision: 15, scale: 2 }),

   // Prepayment
  prepaymentPenalty: boolean("prepaymentPenalty").default(false).notNull(),
  prepaymentMonths: int("prepaymentMonths"),
  // Construction / Rehab (copied from deal at activation)
  constructionBudget: decimal("constructionBudget", { precision: 15, scale: 2 }),
  numberOfDraws: int("numberOfDraws"),
  holdbackBalance: decimal("holdbackBalance", { precision: 15, scale: 2 }),
  // Assignment
  assignedSV: int("assignedSV").references(() => users.id), // Servicing Specialist
  // ─── AutoPay (Stripe ACH) ─────────────────────────────────────────────────────────────────────
  autoPayEnabled: boolean("autoPayEnabled").default(false).notNull(),
  autoPayMandateId: int("autoPayMandateId").references(() => achMandates.id),
  nsfCountThisYear: int("nsfCountThisYear").default(0).notNull(),
  // SMS opt-out (TCPA compliance)
  smsOptedOut: boolean("smsOptedOut").default(false).notNull(),
  smsOptedOutAt: timestamp("smsOptedOutAt"),
  // AI Delinquency Risk Score (1 = lowest risk, 10 = highest risk)
  riskScore: tinyint("riskScore"),
  riskScoredAt: timestamp("riskScoredAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_loans_tenantId").on(t.tenantId),
  index("idx_loans_dealId").on(t.dealId),
  index("idx_loans_status").on(t.status),
  index("idx_loans_loanNumber").on(t.loanNumber),
  index("idx_loans_nextPaymentDate").on(t.nextPaymentDate),
  index("idx_loans_autoPayEnabled").on(t.autoPayEnabled),
]);

export type Loan = typeof loans.$inferSelect;
export type InsertLoan = typeof loans.$inferInsert;

// ─────────────────────────────────────────────
// LOAN SCHEDULE (Payment Schedule)
// ─────────────────────────────────────────────
export const loanSchedule = mysqlTable("loan_schedule", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  periodNumber: int("periodNumber").notNull(), // 1-based payment number
  dueDate: timestamp("dueDate").notNull(),
  openingBalance: decimal("openingBalance", { precision: 15, scale: 2 }).notNull(),
  principalDue: decimal("principalDue", { precision: 15, scale: 2 }).notNull(),
  interestDue: decimal("interestDue", { precision: 15, scale: 2 }).notNull(),
  totalDue: decimal("totalDue", { precision: 15, scale: 2 }).notNull(),
  closingBalance: decimal("closingBalance", { precision: 15, scale: 2 }).notNull(),

  // Payment tracking
  status: mysqlEnum("status", ["upcoming", "due", "paid", "partial", "late", "missed"]).default("upcoming").notNull(),
  paidDate: timestamp("paidDate"),
  paidAmount: decimal("paidAmount", { precision: 15, scale: 2 }),
  paidPrincipal: decimal("paidPrincipal", { precision: 15, scale: 2 }),
  paidInterest: decimal("paidInterest", { precision: 15, scale: 2 }),
  lateFeeAssessed: decimal("lateFeeAssessed", { precision: 10, scale: 2 }),
  lateFeeWaived: boolean("lateFeeWaived").default(false),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_loan_schedule_loanId").on(t.loanId),
  index("idx_loan_schedule_dueDate").on(t.dueDate),
  index("idx_loan_schedule_status").on(t.status),
  // Composite covering index for delinquent items: WHERE tenantId=? AND status IN ('late','missed') ORDER BY dueDate ASC
  index("idx_loan_schedule_tenant_status_dueDate").on(t.tenantId, t.status, t.dueDate),
]);

export type LoanSchedule = typeof loanSchedule.$inferSelect;
export type InsertLoanSchedule = typeof loanSchedule.$inferInsert;

// ─────────────────────────────────────────────
// PAYMENT TRANSACTIONS
// ─────────────────────────────────────────────
export const paymentTransactions = mysqlTable("payment_transactions", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  transactionType: mysqlEnum("transactionType", [
    "payment",          // regular payment
    "extra_principal",  // additional principal payment
    "fee_payment",      // fee-only payment
    "nsf_return",       // returned payment
    "reversal",         // manual reversal
    "payoff",           // final payoff
    "advance",          // construction draw
    "adjustment",       // manual adjustment
  ]).notNull(),

  paymentMethod: mysqlEnum("paymentMethod", ["ach", "check", "wire", "card", "cash", "internal"]).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentDate: timestamp("paymentDate").notNull(),
  effectiveDate: timestamp("effectiveDate").notNull(), // date interest is calculated to

  // Allocation
  allocatedPrincipal: decimal("allocatedPrincipal", { precision: 15, scale: 2 }).default("0.00").notNull(),
  allocatedInterest: decimal("allocatedInterest", { precision: 15, scale: 2 }).default("0.00").notNull(),
  allocatedFees: decimal("allocatedFees", { precision: 15, scale: 2 }).default("0.00").notNull(),
  allocatedEscrow: decimal("allocatedEscrow", { precision: 15, scale: 2 }).default("0.00").notNull(),
  unallocated: decimal("unallocated", { precision: 15, scale: 2 }).default("0.00").notNull(),

  // Status
  status: mysqlEnum("status", ["pending", "posted", "reversed", "returned", "voided"]).default("pending").notNull(),
  referenceNumber: varchar("referenceNumber", { length: 100 }),
  checkNumber: varchar("checkNumber", { length: 50 }),
  bankAccount: varchar("bankAccount", { length: 50 }),

  // Reversal tracking
  reversedById: int("reversedById"),  // transaction id that reversed this
  reversalReason: text("reversalReason"),
  reversedAt: timestamp("reversedAt"),

  // NSF tracking
  nsfFeeAssessed: decimal("nsfFeeAssessed", { precision: 10, scale: 2 }),
  nsfReturnDate: timestamp("nsfReturnDate"),

  notes: text("notes"),
  postedBy: int("postedBy").references(() => users.id),
  scheduleId: int("scheduleId").references(() => loanSchedule.id), // which period this satisfies

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_payment_tx_loanId").on(t.loanId),
  index("idx_payment_tx_tenantId").on(t.tenantId),
  index("idx_payment_tx_paymentDate").on(t.paymentDate),
  index("idx_payment_tx_status").on(t.status),
]);

export type PaymentTransaction = typeof paymentTransactions.$inferSelect;
export type InsertPaymentTransaction = typeof paymentTransactions.$inferInsert;

// ─────────────────────────────────────────────
// PAYMENT LEDGER (Double-Entry)
// ─────────────────────────────────────────────
export const paymentLedger = mysqlTable("payment_ledger", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  transactionId: int("transactionId").references(() => paymentTransactions.id),

  entryType: mysqlEnum("entryType", [
    "payment_received",
    "interest_accrual",
    "principal_reduction",
    "fee_assessed",
    "fee_paid",
    "fee_waived",
    "nsf_fee",
    "late_fee",
    "reversal",
    "payoff",
    "advance",
    "adjustment",
  ]).notNull(),

  debit: decimal("debit", { precision: 15, scale: 2 }).default("0.00").notNull(),
  credit: decimal("credit", { precision: 15, scale: 2 }).default("0.00").notNull(),
  runningBalance: decimal("runningBalance", { precision: 15, scale: 2 }).notNull(), // principal balance after entry
  description: varchar("description", { length: 500 }).notNull(),
  entryDate: timestamp("entryDate").notNull(),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_ledger_loanId").on(t.loanId),
  index("idx_ledger_transactionId").on(t.transactionId),
  index("idx_ledger_entryDate").on(t.entryDate),
]);

export type PaymentLedger = typeof paymentLedger.$inferSelect;
export type InsertPaymentLedger = typeof paymentLedger.$inferInsert;

// ─────────────────────────────────────────────
// LOAN FEES (Assessed fees on active loans)
// ─────────────────────────────────────────────
export const loanFees = mysqlTable("loan_fees", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  feeType: mysqlEnum("feeType", ["late_fee", "nsf_fee", "modification_fee", "extension_fee", "prepayment_penalty", "other"]).notNull(),
  description: varchar("description", { length: 255 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  assessedDate: timestamp("assessedDate").notNull(),
  dueDate: timestamp("dueDate"),

  status: mysqlEnum("status", ["outstanding", "paid", "waived", "partial"]).default("outstanding").notNull(),
  paidAmount: decimal("paidAmount", { precision: 10, scale: 2 }).default("0.00"),
  paidDate: timestamp("paidDate"),
  waivedAmount: decimal("waivedAmount", { precision: 10, scale: 2 }).default("0.00"),
  waivedDate: timestamp("waivedDate"),
  waivedBy: int("waivedBy").references(() => users.id),
  waivedReason: text("waivedReason"),

  assessedBy: int("assessedBy").references(() => users.id),
  transactionId: int("transactionId").references(() => paymentTransactions.id),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_loan_fees_loanId").on(t.loanId),
  index("idx_loan_fees_status").on(t.status),
]);

export type LoanFee = typeof loanFees.$inferSelect;
export type InsertLoanFee = typeof loanFees.$inferInsert;

// ─────────────────────────────────────────────
// FUNDS
// ─────────────────────────────────────────────
export const funds = mysqlTable("funds", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  fundType: mysqlEnum("fundType", ["mortgage_fund", "syndication", "reit", "private_credit", "mortgage_investment_corporation"]).default("mortgage_fund").notNull(),
  status: mysqlEnum("status", ["active", "closed", "winding_down", "pending"]).default("pending").notNull(),
  currency: mysqlEnum("currency", ["USD", "CAD"]).default("USD").notNull(),
  jurisdiction: mysqlEnum("jurisdiction", ["US", "CA"]).default("US").notNull(),
  targetSize: decimal("targetSize", { precision: 15, scale: 2 }).notNull(),
  committedCapital: decimal("committedCapital", { precision: 15, scale: 2 }).default("0.00").notNull(),
  calledCapital: decimal("calledCapital", { precision: 15, scale: 2 }).default("0.00").notNull(),
  navPerUnit: decimal("navPerUnit", { precision: 15, scale: 6 }).default("1.000000").notNull(),
  totalUnits: decimal("totalUnits", { precision: 15, scale: 6 }).default("0.000000").notNull(),
  totalNav: decimal("totalNav", { precision: 15, scale: 2 }).default("0.00").notNull(),
  managementFeeRate: decimal("managementFeeRate", { precision: 5, scale: 4 }).default("0.0200"),
  performanceFeeRate: decimal("performanceFeeRate", { precision: 5, scale: 4 }).default("0.2000"),
  hurdleRate: decimal("hurdleRate", { precision: 5, scale: 4 }).default("0.0800"),
  inceptionDate: timestamp("inceptionDate").notNull(),
  closingDate: timestamp("closingDate"),
  managedBy: int("managedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_funds_tenantId").on(t.tenantId),
  index("idx_funds_status").on(t.status),
]);
export type Fund = typeof funds.$inferSelect;
export type InsertFund = typeof funds.$inferInsert;

// ─────────────────────────────────────────────
// FUND LOANS (Loan allocations to funds)
// ─────────────────────────────────────────────
export const fundLoans = mysqlTable("fund_loans", {
  id: int("id").autoincrement().primaryKey(),
  fundId: int("fundId").notNull().references(() => funds.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  allocationPct: decimal("allocationPct", { precision: 5, scale: 4 }).notNull(),
  allocatedAmount: decimal("allocatedAmount", { precision: 15, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["active", "paid_off", "removed"]).default("active").notNull(),
  addedAt: timestamp("addedAt").defaultNow().notNull(),
  removedAt: timestamp("removedAt"),
  addedBy: int("addedBy").references(() => users.id),
}, (t) => [
  index("idx_fund_loans_fundId").on(t.fundId),
  index("idx_fund_loans_loanId").on(t.loanId),
  uniqueIndex("idx_fund_loans_unique").on(t.fundId, t.loanId),
]);
export type FundLoan = typeof fundLoans.$inferSelect;
export type InsertFundLoan = typeof fundLoans.$inferInsert;

// ─────────────────────────────────────────────
// INVESTORS
// ─────────────────────────────────────────────
export const investors = mysqlTable("investors", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  investorType: mysqlEnum("investorType", ["individual", "joint", "corporate", "trust", "ira", "pension"]).default("individual").notNull(),
  accreditedStatus: mysqlEnum("accreditedStatus", ["accredited", "non_accredited", "pending_review", "expired"]).default("pending_review").notNull(),
  kycStatus: mysqlEnum("kycStatus", ["pending", "approved", "rejected", "expired"]).default("pending").notNull(),
  kycApprovedAt: timestamp("kycApprovedAt"),
  kycExpiresAt: timestamp("kycExpiresAt"),
  taxId: varchar("taxId", { length: 20 }),
  taxCountry: mysqlEnum("taxCountry", ["US", "CA", "other"]).default("US").notNull(),
  withholdingRate: decimal("withholdingRate", { precision: 5, scale: 4 }).default("0.0000"),
  bankName: varchar("bankName", { length: 255 }),
  bankAccountNumber: varchar("bankAccountNumber", { length: 50 }),
  bankRoutingNumber: varchar("bankRoutingNumber", { length: 20 }),
  address: text("address"),
  notes: text("notes"),
  statusEmailsOptOut: boolean("statusEmailsOptOut").default(false).notNull(),
  // Per-event notification preferences (true = opted in, false = opted out)
  notifLoanFunded: boolean("notifLoanFunded").default(true).notNull(),
  notifLoanPaidOff: boolean("notifLoanPaidOff").default(true).notNull(),
  notifLoanDefault: boolean("notifLoanDefault").default(true).notNull(),
  notificationSoundEnabled: boolean("notificationSoundEnabled").default(true).notNull(),
  notificationSoundType: varchar("notificationSoundType", { length: 50 }).default("default").notNull(),
  status: mysqlEnum("status", ["active", "inactive", "suspended"]).default("active").notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_investors_tenantId").on(t.tenantId),
  index("idx_investors_email").on(t.email),
  index("idx_investors_kycStatus").on(t.kycStatus),
]);
export type Investor = typeof investors.$inferSelect;
export type InsertInvestor = typeof investors.$inferInsert;

// ─────────────────────────────────────────────
// INVESTOR SUBSCRIPTIONS
// ─────────────────────────────────────────────
export const investorSubscriptions = mysqlTable("investor_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  fundId: int("fundId").notNull().references(() => funds.id),
  committedAmount: decimal("committedAmount", { precision: 15, scale: 2 }).notNull(),
  fundedAmount: decimal("fundedAmount", { precision: 15, scale: 2 }).default("0.00").notNull(),
  unitsOwned: decimal("unitsOwned", { precision: 15, scale: 6 }).default("0.000000").notNull(),
  ownershipPct: decimal("ownershipPct", { precision: 8, scale: 6 }).default("0.000000").notNull(),
  status: mysqlEnum("status", ["pending", "active", "redeemed", "cancelled"]).default("pending").notNull(),
  subscriptionDate: timestamp("subscriptionDate").notNull(),
  fundedDate: timestamp("fundedDate"),
  redemptionDate: timestamp("redemptionDate"),
  dripEnabled: boolean("dripEnabled").default(false).notNull(),
  preferredReturnRate: decimal("preferredReturnRate", { precision: 5, scale: 4 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_subscriptions_investorId").on(t.investorId),
  index("idx_subscriptions_fundId").on(t.fundId),
]);
export type InvestorSubscription = typeof investorSubscriptions.$inferSelect;
export type InsertInvestorSubscription = typeof investorSubscriptions.$inferInsert;

// ─────────────────────────────────────────────
// CAPITAL CALLS
// ─────────────────────────────────────────────
export const capitalCalls = mysqlTable("capital_calls", {
  id: int("id").autoincrement().primaryKey(),
  fundId: int("fundId").notNull().references(() => funds.id),
  tenantId: int("tenantId").references(() => tenants.id),
  callNumber: int("callNumber").notNull(),
  callDate: timestamp("callDate"),
  dueDate: timestamp("dueDate").notNull(),
  amountCalled: decimal("amountCalled", { precision: 15, scale: 2 }),
  amountPaid: decimal("amountPaid", { precision: 15, scale: 2 }).default("0.00").notNull(),
  description: varchar("description", { length: 500 }),
  totalAmount: decimal("totalAmount", { precision: 15, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["draft", "issued", "partially_funded", "fully_funded", "cancelled"]).default("draft").notNull(),
  notes: text("notes"),
  issuedAt: timestamp("issuedAt"),
  issuedBy: int("issuedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_capital_calls_fundId").on(t.fundId),
  index("idx_capital_calls_status").on(t.status),
]);
export type CapitalCall = typeof capitalCalls.$inferSelect;
export type InsertCapitalCall = typeof capitalCalls.$inferInsert;

// ─────────────────────────────────────────────
// CAPITAL CALL RESPONSES (per-investor obligations)
// ─────────────────────────────────────────────
export const capitalCallResponses = mysqlTable("capital_call_responses", {
  id: int("id").autoincrement().primaryKey(),
  capitalCallId: int("capitalCallId").notNull().references(() => capitalCalls.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  subscriptionId: int("subscriptionId").notNull().references(() => investorSubscriptions.id),
  amountDue: decimal("amountDue", { precision: 15, scale: 2 }).notNull(),
  amountPaid: decimal("amountPaid", { precision: 15, scale: 2 }).default("0.00").notNull(),
  paidDate: timestamp("paidDate"),
  status: mysqlEnum("status", ["pending", "paid", "partial", "overdue", "waived"]).default("pending").notNull(),
  paymentReference: varchar("paymentReference", { length: 100 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_cc_responses_capitalCallId").on(t.capitalCallId),
  index("idx_cc_responses_investorId").on(t.investorId),
]);
export type CapitalCallResponse = typeof capitalCallResponses.$inferSelect;
export type InsertCapitalCallResponse = typeof capitalCallResponses.$inferInsert;

// ─────────────────────────────────────────────
// DISTRIBUTIONS
// ─────────────────────────────────────────────
export const distributions = mysqlTable("distributions", {
  id: int("id").autoincrement().primaryKey(),
  fundId: int("fundId").notNull().references(() => funds.id),
  distributionType: mysqlEnum("distributionType", ["interest", "principal_return", "capital_gain", "return_of_capital", "special"]).default("interest").notNull(),
  periodStart: timestamp("periodStart").notNull(),
  periodEnd: timestamp("periodEnd").notNull(),
  totalAmount: decimal("totalAmount", { precision: 15, scale: 2 }).notNull(),
  totalDripAmount: decimal("totalDripAmount", { precision: 15, scale: 2 }).default("0.00").notNull(),
  totalCashAmount: decimal("totalCashAmount", { precision: 15, scale: 2 }).default("0.00").notNull(),
  status: mysqlEnum("status", ["draft", "calculated", "approved", "processing", "paid", "cancelled"]).default("draft").notNull(),
  declaredDate: timestamp("declaredDate").notNull(),
  paymentDate: timestamp("paymentDate"),
  approvedBy: int("approvedBy").references(() => users.id),
  approvedAt: timestamp("approvedAt"),
  notes: text("notes"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_distributions_fundId").on(t.fundId),
  index("idx_distributions_status").on(t.status),
]);
export type Distribution = typeof distributions.$inferSelect;
export type InsertDistribution = typeof distributions.$inferInsert;

// ─────────────────────────────────────────────
// DISTRIBUTION ALLOCATIONS (per-investor)
// ─────────────────────────────────────────────
export const distributionAllocations = mysqlTable("distribution_allocations", {
  id: int("id").autoincrement().primaryKey(),
  distributionId: int("distributionId").notNull().references(() => distributions.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  subscriptionId: int("subscriptionId").notNull().references(() => investorSubscriptions.id),
  ownershipPct: decimal("ownershipPct", { precision: 8, scale: 6 }).notNull(),
  grossAmount: decimal("grossAmount", { precision: 15, scale: 2 }).notNull(),
  taxWithheld: decimal("taxWithheld", { precision: 15, scale: 2 }).default("0.00").notNull(),
  netAmount: decimal("netAmount", { precision: 15, scale: 2 }).notNull(),
  dripUnits: decimal("dripUnits", { precision: 15, scale: 6 }).default("0.000000").notNull(),
  dripAmount: decimal("dripAmount", { precision: 15, scale: 2 }).default("0.00").notNull(),
  cashAmount: decimal("cashAmount", { precision: 15, scale: 2 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["ach", "wire", "check", "drip"]).default("ach").notNull(),
  status: mysqlEnum("status", ["pending", "processing", "paid", "failed", "cancelled"]).default("pending").notNull(),
  paidDate: timestamp("paidDate"),
  paymentReference: varchar("paymentReference", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_dist_alloc_distributionId").on(t.distributionId),
  index("idx_dist_alloc_investorId").on(t.investorId),
]);
export type DistributionAllocation = typeof distributionAllocations.$inferSelect;
export type InsertDistributionAllocation = typeof distributionAllocations.$inferInsert;

// ─────────────────────────────────────────────
// FUND NAV HISTORY
// ─────────────────────────────────────────────
export const fundNavHistory = mysqlTable("fund_nav_history", {
  id: int("id").autoincrement().primaryKey(),
  fundId: int("fundId").notNull().references(() => funds.id),
  navPerUnit: decimal("navPerUnit", { precision: 15, scale: 6 }).notNull(),
  totalNav: decimal("totalNav", { precision: 15, scale: 2 }).notNull(),
  totalUnits: decimal("totalUnits", { precision: 15, scale: 6 }).notNull(),
  totalLoans: int("totalLoans").default(0).notNull(),
  totalLoanBalance: decimal("totalLoanBalance", { precision: 15, scale: 2 }).default("0.00").notNull(),
  accruedInterest: decimal("accruedInterest", { precision: 15, scale: 2 }).default("0.00").notNull(),
  outstandingFees: decimal("outstandingFees", { precision: 15, scale: 2 }).default("0.00").notNull(),
  calculatedAt: timestamp("calculatedAt").defaultNow().notNull(),
  notes: text("notes"),
  calculatedBy: int("calculatedBy").references(() => users.id),
}, (t) => [
  index("idx_nav_history_fundId").on(t.fundId),
  index("idx_nav_history_calculatedAt").on(t.calculatedAt),
]);
export type FundNavHistory = typeof fundNavHistory.$inferSelect;
export type InsertFundNavHistory = typeof fundNavHistory.$inferInsert;

// ─────────────────────────────────────────────
// BORROWER PORTAL SESSIONS
// ─────────────────────────────────────────────
export const borrowerSessions = mysqlTable("borrower_sessions", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  token: varchar("token", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_borrower_sessions_token").on(t.token),
  index("idx_borrower_sessions_loanId").on(t.loanId),
]);
export type BorrowerSession = typeof borrowerSessions.$inferSelect;
export type InsertBorrowerSession = typeof borrowerSessions.$inferInsert;

// OTP codes for email-based borrower login (Sprint B)
export const borrowerOtpCodes = mysqlTable("borrower_otp_codes", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  email: varchar("email", { length: 255 }).notNull(),
  code: varchar("code", { length: 10 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  attempts: int("attempts").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  resendAfter: timestamp("resendAfter"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_borrower_otp_loanId").on(t.loanId),
  index("idx_borrower_otp_email").on(t.email),
]);
export type BorrowerOtpCode = typeof borrowerOtpCodes.$inferSelect;
export type InsertBorrowerOtpCode = typeof borrowerOtpCodes.$inferInsert;

// ─────────────────────────────────────────────
// AUTOMATION RULES
// ─────────────────────────────────────────────
export const automationRules = mysqlTable("automation_rules", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  trigger: mysqlEnum("trigger", [
    "loan_overdue",          // schedule item becomes overdue
    "loan_maturity_alert",   // loan matures within N days
    "deal_stage_change",     // deal moves to a new stage
    "capital_call_due",      // capital call due within N days
    "payment_due",           // upcoming payment within N days (borrower reminder)
    "screening_completed_with_critical_flag", // AI deal screening completed with ≥1 critical risk flag
  ]).notNull(),
  triggerConfig: json("triggerConfig"), // e.g. { daysBeforeMaturity: 30 } or { stage: "funded" }
  action: mysqlEnum("action", [
    "notify_owner",           // push notification to platform owner
    "assess_late_fee",        // add a late fee to the loan
    "send_borrower_alert",    // log a reminder (borrower portal)
    "send_borrower_reminder", // insert a borrower portal notification for upcoming payment
    "send_borrower_portal_invite", // auto-send a borrower portal invite link when deal reaches a stage
    "create_loan_from_deal",  // auto-create a loan record when deal reaches funded stage
    "send_sms",               // send SMS to borrower via Twilio (requires TCPA consent)
    "create_task",            // create a task assigned to the deal's loan officer
    "notify_loan_officer",    // send in-app notification to the assigned loan officer
  ]).notNull(),
  smsTemplate: text("smsTemplate"),
  actionConfig: json("actionConfig"), // e.g. { feeAmount: 50, feeType: "late_fee" }
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_automation_rules_tenantId").on(t.tenantId),
  index("idx_automation_rules_trigger").on(t.trigger),
]);
export type AutomationRule = typeof automationRules.$inferSelect;
export type InsertAutomationRule = typeof automationRules.$inferInsert;

// ─────────────────────────────────────────────
// AUTOMATION LOGS
// ─────────────────────────────────────────────
export const automationLogs = mysqlTable("automation_logs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  ruleId: int("ruleId").notNull().references(() => automationRules.id),
  entityType: mysqlEnum("entityType", ["loan", "deal", "capital_call"]).notNull(),
  entityId: int("entityId").notNull(),
  status: mysqlEnum("status", ["success", "failed", "skipped"]).default("success").notNull(),
  message: text("message"),
  executedAt: timestamp("executedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_automation_logs_tenantId").on(t.tenantId),
  index("idx_automation_logs_ruleId").on(t.ruleId),
  index("idx_automation_logs_executedAt").on(t.executedAt),
]);
export type AutomationLog = typeof automationLogs.$inferSelect;
export type InsertAutomationLog = typeof automationLogs.$inferInsert;

// ─────────────────────────────────────────────
// PAYOFF REQUESTS
// ─────────────────────────────────────────────
export const payoffRequests = mysqlTable("payoff_requests", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  requestedBy: int("requestedBy").references(() => users.id),
  status: mysqlEnum("status", ["pending", "quoted", "accepted", "cancelled", "completed"]).default("pending").notNull(),
  requestedPayoffDate: timestamp("requestedPayoffDate").notNull(),
  // Snapshot of the payoff quote at time of request
  payoffAmount: decimal("payoffAmount", { precision: 15, scale: 2 }),
  principalBalance: decimal("principalBalance", { precision: 15, scale: 2 }),
  accruedInterest: decimal("accruedInterest", { precision: 15, scale: 2 }),
  outstandingFees: decimal("outstandingFees", { precision: 15, scale: 2 }),
  perDiem: decimal("perDiem", { precision: 10, scale: 4 }),
  notes: text("notes"),
  completedAt: timestamp("completedAt"),
  // Auto-generated payoff letter PDF
  letterUrl: varchar("letterUrl", { length: 1024 }),
  letterEmailedAt: timestamp("letterEmailedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_payoff_requests_tenantId").on(t.tenantId),
  index("idx_payoff_requests_loanId").on(t.loanId),
  index("idx_payoff_requests_status").on(t.status),
]);
export type PayoffRequest = typeof payoffRequests.$inferSelect;
export type InsertPayoffRequest = typeof payoffRequests.$inferInsert;

// ─── Eligibility Overrides ────────────────────────────────────────────────────
export const eligibilityOverrides = mysqlTable("eligibility_overrides", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  overriddenBy: int("overriddenBy").notNull().references(() => users.id),
  justification: text("justification").notNull(),
  failuresSummary: json("failuresSummary").$type<Array<{ field: string; rule: string; value: string; limit: string }>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_eligibility_overrides_tenantId").on(t.tenantId),
  index("idx_eligibility_overrides_dealId").on(t.dealId),
]);
export type EligibilityOverride = typeof eligibilityOverrides.$inferSelect;
export type InsertEligibilityOverride = typeof eligibilityOverrides.$inferInsert;

// ─── Loan Products (custom tenant-defined products) ───────────────────────────
export const loanProducts = mysqlTable("loan_products", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 100 }).notNull(),
  code: varchar("code", { length: 40 }).notNull(),
  category: mysqlEnum("category", ["bridge", "construction", "rehab", "commercial", "residential", "mezzanine", "other"]).notNull().default("other"),
  description: text("description"),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  // Rate parameters
  defaultRate: decimal("defaultRate", { precision: 5, scale: 3 }),
  minRate: decimal("minRate", { precision: 5, scale: 3 }),
  maxRate: decimal("maxRate", { precision: 5, scale: 3 }),
  // Term parameters (months)
  defaultTermMonths: int("defaultTermMonths"),
  minTermMonths: int("minTermMonths"),
  maxTermMonths: int("maxTermMonths"),
  // Amortization
  defaultAmortizationMonths: int("defaultAmortizationMonths"),
  paymentType: mysqlEnum("paymentType", ["interest_only", "amortizing", "balloon"]).default("interest_only"),
  // LTV / underwriting limits
  maxLtv: decimal("maxLtv", { precision: 5, scale: 2 }),
  minLoanAmount: decimal("minLoanAmount", { precision: 15, scale: 2 }),
  maxLoanAmount: decimal("maxLoanAmount", { precision: 15, scale: 2 }),
  // Fees
  originationFeeDefault: decimal("originationFeeDefault", { precision: 5, scale: 3 }),
  processingFeeDefault: decimal("processingFeeDefault", { precision: 10, scale: 2 }),
  // Extra config stored as JSON
  customFields: json("customFields").$type<Record<string, unknown>>(),
  notes: text("notes"),
  sortOrder: int("sortOrder").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_loan_products_tenantId").on(t.tenantId),
  uniqueIndex("idx_loan_products_tenant_code").on(t.tenantId, t.code),
]);
export type LoanProduct = typeof loanProducts.$inferSelect;
export type InsertLoanProduct = typeof loanProducts.$inferInsert;

// ─── Product Document Templates ───────────────────────────────────────────────
// Default document checklist items for a loan product (custom or built-in code)
export const productDocumentTemplates = mysqlTable("product_document_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  productCode: varchar("productCode", { length: 100 }).notNull(), // matches deals.productType
  name: varchar("name", { length: 200 }).notNull(),
  documentType: varchar("documentType", { length: 100 }).notNull(),
  category: varchar("category", { length: 100 }),
  isRequired: boolean("isRequired").default(true).notNull(),
  notes: text("notes"),
  sortOrder: int("sortOrder").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_product_doc_templates_tenant_code").on(t.tenantId, t.productCode),
]);
export type ProductDocumentTemplate = typeof productDocumentTemplates.$inferSelect;
export type InsertProductDocumentTemplate = typeof productDocumentTemplates.$inferInsert;

// ─── Product Condition Templates ─────────────────────────────────────────────
// Default PTD/PTC/PTP conditions for a loan product
export const productConditionTemplates = mysqlTable("product_condition_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  productCode: varchar("productCode", { length: 100 }).notNull(),
  conditionType: mysqlEnum("conditionType", ["ptd", "ptc", "ptp"]).default("ptd").notNull(),
  category: varchar("category", { length: 100 }),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  priority: mysqlEnum("priority", ["low", "medium", "high"]).default("medium"),
  sortOrder: int("sortOrder").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_product_cond_templates_tenant_code").on(t.tenantId, t.productCode),
]);
export type ProductConditionTemplate = typeof productConditionTemplates.$inferSelect;
export type InsertProductConditionTemplate = typeof productConditionTemplates.$inferInsert;

// ─── Product Eligibility Rules ────────────────────────────────────────────────
// Per-product eligibility overrides — take precedence over tenant-wide settings
export const productEligibilityRules = mysqlTable("product_eligibility_rules", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  productCode: varchar("productCode", { length: 100 }).notNull(),
  // LTV
  maxLtv: decimal("maxLtv", { precision: 5, scale: 2 }),
  // Credit
  minCreditScore: int("minCreditScore"),
  // Loan amounts
  minLoanAmount: decimal("minLoanAmount", { precision: 15, scale: 2 }),
  maxLoanAmount: decimal("maxLoanAmount", { precision: 15, scale: 2 }),
  // DSCR
  minDscr: decimal("minDscr", { precision: 5, scale: 3 }),
  // Term
  minTermMonths: int("minTermMonths"),
  maxTermMonths: int("maxTermMonths"),
  // Approved states & property types (JSON arrays)
  approvedStates: json("approvedStates").$type<string[]>(),
  approvedPropertyTypes: json("approvedPropertyTypes").$type<string[]>(),
  // Required docs flags
  requireAppraisal: boolean("requireAppraisal"),
  requireTitleInsurance: boolean("requireTitleInsurance"),
  requireHazardInsurance: boolean("requireHazardInsurance"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_product_elig_rules_tenant_code").on(t.tenantId, t.productCode),
  uniqueIndex("idx_product_elig_rules_unique").on(t.tenantId, t.productCode),
]);
export type ProductEligibilityRule = typeof productEligibilityRules.$inferSelect;
export type InsertProductEligibilityRule = typeof productEligibilityRules.$inferInsert;

// ─── Product Fee Defaults ─────────────────────────────────────────────────────
// Per-product default fee schedule — auto-seeded into deal fees on creation
export const productFeeDefaults = mysqlTable("product_fee_defaults", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  productCode: varchar("productCode", { length: 100 }).notNull(),
  feeName: varchar("feeName", { length: 200 }).notNull(),
  feeType: mysqlEnum("feeType", ["percent", "flat"]).default("percent").notNull(),
  // For percent fees: value is the percentage (e.g. 1.5 = 1.5%)
  // For flat fees: value is the dollar amount
  feeValue: decimal("feeValue", { precision: 10, scale: 4 }).notNull(),
  feeCategory: mysqlEnum("feeCategory", ["origination", "processing", "doc_prep", "underwriting", "appraisal", "title", "other"]).default("other").notNull(),
  isRequired: boolean("isRequired").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  notes: text("notes"),
  updatedByUserId: int("updatedByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_product_fee_defaults_tenant_code").on(t.tenantId, t.productCode),
]);
export type ProductFeeDefault = typeof productFeeDefaults.$inferSelect;
export type InsertProductFeeDefault = typeof productFeeDefaults.$inferInsert;

// ─────────────────────────────────────────────
// E-SIGNATURE ENVELOPES (Sprint 1)
// ─────────────────────────────────────────────
export const eSignEnvelopes = mysqlTable("esign_envelopes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").references(() => deals.id),
  loanId: int("loanId").references(() => loans.id),
  provider: mysqlEnum("provider", ["dropbox_sign", "docusign", "adobe_sign"]).default("dropbox_sign").notNull(),
  externalEnvelopeId: varchar("externalEnvelopeId", { length: 255 }),
  status: mysqlEnum("status", ["draft", "sent", "delivered", "completed", "declined", "voided"]).default("draft").notNull(),
  subject: varchar("subject", { length: 500 }).notNull(),
  message: text("message"),
  signers: json("signers").notNull().$type<Array<{
    name: string;
    email: string;
    role: string;
    order: number;
    status: string;
    signedAt?: string;
    signingUrl?: string;
  }>>(),
  documentUrls: json("documentUrls").notNull().$type<Array<{
    name: string;
    s3Key?: string;
    url: string;
  }>>(),
  sentAt: timestamp("sentAt"),
  expiresAt: timestamp("expiresAt"),
  completedAt: timestamp("completedAt"),
  voidedAt: timestamp("voidedAt"),
  voidReason: text("voidReason"),
  snoozedUntil: timestamp("snoozedUntil"),
  snoozeReason: text("snoozeReason"),
  reminderCount: int("reminderCount").default(0).notNull(), // total successful auto/manual reminders sent
  escalationSentAt: timestamp("escalationSentAt"), // when the escalation email was sent
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_esign_tenantId").on(t.tenantId),
  index("idx_esign_dealId").on(t.dealId),
  index("idx_esign_loanId").on(t.loanId),
  index("idx_esign_status").on(t.status),
  index("idx_esign_externalId").on(t.externalEnvelopeId),
]);
export type ESignEnvelope = typeof eSignEnvelopes.$inferSelect;
export type InsertESignEnvelope = typeof eSignEnvelopes.$inferInsert;

// ─────────────────────────────────────────────
// INTEGRATION SETTINGS (Admin-configurable API keys)
// ─────────────────────────────────────────────
export const integrationSettings = mysqlTable("integration_settings", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  // Integration identifier — unique per tenant
  integrationKey: varchar("integrationKey", { length: 100 }).notNull(),
  // Encrypted API key / secret value
  encryptedValue: text("encryptedValue"),
  // Additional config fields (e.g. environment: sandbox/production, webhook URL, etc.)
  config: json("config").$type<Record<string, string>>(),
  isEnabled: boolean("isEnabled").default(false).notNull(),
  // Last connection test result
  lastTestedAt: timestamp("lastTestedAt"),
  testStatus: mysqlEnum("testStatus", ["untested", "success", "failed"]).default("untested").notNull(),
  testMessage: text("testMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_integration_tenantId").on(t.tenantId),
  uniqueIndex("idx_integration_tenant_key").on(t.tenantId, t.integrationKey),
]);
export type IntegrationSetting = typeof integrationSettings.$inferSelect;
export type InsertIntegrationSetting = typeof integrationSettings.$inferInsert;

// ─────────────────────────────────────────────
// CREDIT REPORTS (Sprint 2 — Credit Bureau Pull)
// ─────────────────────────────────────────────
export const creditReports = mysqlTable("credit_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").references(() => deals.id),
  // Borrower info at time of pull
  borrowerName: varchar("borrowerName", { length: 255 }).notNull(),
  borrowerSsn: varchar("borrowerSsn", { length: 11 }), // last-4 only stored, e.g. "***-**-1234"
  borrowerDob: varchar("borrowerDob", { length: 10 }), // YYYY-MM-DD
  borrowerAddress: text("borrowerAddress"),
  // Pull configuration
  bureauProvider: mysqlEnum("bureauProvider", ["soft_pull_solutions", "experian", "equifax", "transunion", "simulation"]).notNull(),
  pullType: mysqlEnum("pullType", ["soft", "hard"]).notNull().default("soft"),
  bureaus: json("bureaus").$type<("experian" | "equifax" | "transunion")[]>().notNull(),
  // Result
  status: mysqlEnum("status", ["pending", "completed", "failed", "error"]).notNull().default("pending"),
  // Scores per bureau
  experianScore: int("experianScore"),
  equifaxScore: int("equifaxScore"),
  transunionScore: int("transunionScore"),
  // Composite / recommended score
  recommendedScore: int("recommendedScore"),
  // Summary counts from report
  totalAccounts: int("totalAccounts"),
  openAccounts: int("openAccounts"),
  derogAccounts: int("derogAccounts"),
  publicRecords: int("publicRecords"),
  inquiries: int("inquiries"),
  totalDebt: int("totalDebt"), // in cents
  monthlyObligations: int("monthlyObligations"), // in cents
  // Full report JSON (from provider) — stored for audit/compliance
  reportJson: json("reportJson"),
  // Error info
  errorMessage: text("errorMessage"),
  // Audit
  requestedBy: int("requestedBy").references(() => users.id),
  // Hard-pull consent gate — recorded when underwriter confirms written borrower consent
  hardPullConsentAt: timestamp("hardPullConsentAt"),
  hardPullConsentIp: varchar("hardPullConsentIp", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_credit_reports_tenantId").on(t.tenantId),
  index("idx_credit_reports_dealId").on(t.dealId),
  index("idx_credit_reports_status").on(t.status),
]);
export type CreditReport = typeof creditReports.$inferSelect;
export type InsertCreditReport = typeof creditReports.$inferInsert;

// ─── Document Templates (Auto-Assembly) ──────────────────────────────────────
export const docTemplates = mysqlTable("doc_templates", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  category: mysqlEnum("category", [
    "commitment_letter",
    "loan_agreement",
    "promissory_note",
    "deed_of_trust",
    "closing_disclosure",
    "payoff_letter",
    "extension_agreement",
    "modification_agreement",
    "forbearance_agreement",
    "other",
  ]).notNull().default("other"),
  // The template body — plain text or HTML with {{merge_field}} placeholders
  bodyHtml: text("bodyHtml").notNull(),
  // JSON array of merge fields used in this template (for UI hints)
  mergeFields: json("mergeFields").$type<string[]>(),
  isActive: boolean("isActive").notNull().default(true),
  isDefault: boolean("isDefault").notNull().default(false),
  createdBy: int("createdBy").references(() => users.id),
  updatedBy: int("updatedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_doc_templates_tenantId").on(t.tenantId),
  index("idx_doc_templates_category").on(t.category),
]);
export type DocTemplate = typeof docTemplates.$inferSelect;
export type InsertDocTemplate = typeof docTemplates.$inferInsert;

// ─── Generated Documents ──────────────────────────────────────────────────────
export const generatedDocs = mysqlTable("generated_docs", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  templateId: int("templateId").notNull().references(() => docTemplates.id),
  // Source entity — either a deal or a loan
  dealId: int("dealId").references(() => deals.id),
  loanId: int("loanId").references(() => loans.id),
  // Rendered output
  name: varchar("name", { length: 300 }).notNull(),
  renderedHtml: text("renderedHtml").notNull(),
  // Snapshot of the merge context used (for audit)
  mergeContext: json("mergeContext"),
  generatedBy: int("generatedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_generated_docs_tenantId").on(t.tenantId),
  index("idx_generated_docs_dealId").on(t.dealId),
  index("idx_generated_docs_loanId").on(t.loanId),
  index("idx_generated_docs_templateId").on(t.templateId),
]);
export type GeneratedDoc = typeof generatedDocs.$inferSelect;
export type InsertGeneratedDoc = typeof generatedDocs.$inferInsert;

// ─── Tax Forms (1098 / 1099-INT) ─────────────────────────────────────────────
export const taxForms = mysqlTable("tax_forms", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  taxYear: int("taxYear").notNull(),
  formType: varchar("formType", { length: 20 }).notNull(), // '1098' | '1099-INT'
  // Borrower / Payer info
  borrowerName: varchar("borrowerName", { length: 200 }).notNull(),
  borrowerTin: varchar("borrowerTin", { length: 20 }), // SSN/EIN (last 4 stored only)
  borrowerAddress: varchar("borrowerAddress", { length: 500 }),
  // Lender / Recipient info
  lenderName: varchar("lenderName", { length: 200 }).notNull(),
  lenderTin: varchar("lenderTin", { length: 20 }),
  lenderAddress: varchar("lenderAddress", { length: 500 }),
  // 1098 fields
  mortgageInterestReceived: varchar("mortgageInterestReceived", { length: 20 }), // Box 1
  outstandingPrincipal: varchar("outstandingPrincipal", { length: 20 }),         // Box 2
  originationDate: varchar("originationDate", { length: 20 }),                   // Box 3
  refundOfOverpaidInterest: varchar("refundOfOverpaidInterest", { length: 20 }), // Box 4
  mortgageInsurancePremiums: varchar("mortgageInsurancePremiums", { length: 20 }),// Box 5
  pointsPaid: varchar("pointsPaid", { length: 20 }),                             // Box 6
  propertyAddress: varchar("propertyAddress", { length: 500 }),                  // Box 8
  // 1099-INT fields
  interestIncome: varchar("interestIncome", { length: 20 }),                     // Box 1
  earlyWithdrawalPenalty: varchar("earlyWithdrawalPenalty", { length: 20 }),     // Box 2
  usSavingsBondInterest: varchar("usSavingsBondInterest", { length: 20 }),       // Box 3
  federalIncomeTaxWithheld: varchar("federalIncomeTaxWithheld", { length: 20 }), // Box 4
  // Status
  status: varchar("status", { length: 20 }).notNull().default("draft"), // draft | ready | filed | corrected
  filedAt: timestamp("filedAt"),
  filedBy: int("filedBy").references(() => users.id),
  // Computed totals snapshot
  totalInterestPaid: varchar("totalInterestPaid", { length: 20 }),
  totalPrincipalPaid: varchar("totalPrincipalPaid", { length: 20 }),
  paymentCount: int("paymentCount"),
  generatedBy: int("generatedBy").references(() => users.id),
  // Correction workflow — links a corrected form back to the original filed form
  correctedFormId: int("correctedFormId"),                  // FK to original filed form (self-ref)
  correctionReason: text("correctionReason"),               // Mandatory reason for the correction
  // IRS FIRE export tracking
  exportedAt: timestamp("exportedAt"),                      // When last exported to FIRE format
  exportFormat: varchar("exportFormat", { length: 20 }),    // 'pub1220'
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_tax_forms_tenantId").on(t.tenantId),
  index("idx_tax_forms_loanId").on(t.loanId),
  index("idx_tax_forms_taxYear").on(t.taxYear),
  index("idx_tax_forms_formType").on(t.formType),
  index("idx_tax_forms_correctedFormId").on(t.correctedFormId),
]);
export type TaxForm = typeof taxForms.$inferSelect;
export type InsertTaxForm = typeof taxForms.$inferInsert;

// ─── Debt Collection ──────────────────────────────────────────────────────────

export const collectionStrategies = mysqlTable("collection_strategies", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  triggerDpd: int("triggerDpd").notNull().default(1),       // days past due to activate
  isActive: boolean("isActive").notNull().default(true),
  // Escalation thresholds (dpd)
  softReminderDpd: int("softReminderDpd").default(1),
  formalNoticeDpd: int("formalNoticeDpd").default(15),
  legalReferralDpd: int("legalReferralDpd").default(60),
  chargeOffDpd: int("chargeOffDpd").default(120),
  // Auto-actions
  autoSendReminder: boolean("autoSendReminder").notNull().default(false),
  autoSuspendPortalAccess: boolean("autoSuspendPortalAccess").notNull().default(false),
  // POS Escalation rule (Feature B)
  posEscalationEnabled: boolean("posEscalationEnabled").notNull().default(false),
  posEscalationDpd: int("posEscalationDpd").default(90),
  requireNoActivePtp: boolean("requireNoActivePtp").notNull().default(false),
  requireLegalStage: boolean("requireLegalStage").notNull().default(false),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_coll_strategies_tenantId").on(t.tenantId),
]);
export type CollectionStrategy = typeof collectionStrategies.$inferSelect;
export type InsertCollectionStrategy = typeof collectionStrategies.$inferInsert;

export const collectionCases = mysqlTable("collection_cases", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  strategyId: int("strategyId").references(() => collectionStrategies.id),
  assignedTo: int("assignedTo").references(() => users.id),
  status: mysqlEnum("status", [
    "open", "in_progress", "promise_to_pay", "legal", "charge_off", "resolved", "closed"
  ]).notNull().default("open"),
  currentDpd: int("currentDpd").notNull().default(0),
  currentStage: mysqlEnum("currentStage", [
    "soft_reminder", "formal_notice", "legal_referral", "charge_off"
  ]).notNull().default("soft_reminder"),
  totalOwed: decimal("totalOwed", { precision: 15, scale: 2 }).notNull().default("0.00"),
  totalCollected: decimal("totalCollected", { precision: 15, scale: 2 }).notNull().default("0.00"),
  notes: text("notes"),
  /** When set, the collections agent will skip this case until this timestamp */
  agentSkipUntil: timestamp("agentSkipUntil"),
  /** Optional reason the collector provided when skipping the case */
  agentSkipReason: varchar("agentSkipReason", { length: 255 }),
  openedAt: timestamp("openedAt").defaultNow().notNull(),
  resolvedAt: timestamp("resolvedAt"),
  lastEscalatedAt: timestamp("lastEscalatedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_coll_cases_tenantId").on(t.tenantId),
  index("idx_coll_cases_loanId").on(t.loanId),
  index("idx_coll_cases_status").on(t.status),
  index("idx_coll_cases_assignedTo").on(t.assignedTo),
]);
export type CollectionCase = typeof collectionCases.$inferSelect;
export type InsertCollectionCase = typeof collectionCases.$inferInsert;

export const promiseToPay = mysqlTable("promise_to_pay", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => collectionCases.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  promisedAmount: decimal("promisedAmount", { precision: 15, scale: 2 }).notNull(),
  promisedDate: date("promisedDate").notNull(),
  status: mysqlEnum("status", ["pending", "kept", "broken", "partial"]).notNull().default("pending"),
  actualAmount: decimal("actualAmount", { precision: 15, scale: 2 }),
  actualDate: date("actualDate"),
  notes: text("notes"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ptp_tenantId").on(t.tenantId),
  index("idx_ptp_caseId").on(t.caseId),
  index("idx_ptp_loanId").on(t.loanId),
  index("idx_ptp_status").on(t.status),
]);
export type PromiseToPay = typeof promiseToPay.$inferSelect;
export type InsertPromiseToPay = typeof promiseToPay.$inferInsert;

export const collectionActivities = mysqlTable("collection_activities", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => collectionCases.id),
  activityType: mysqlEnum("activityType", [
    "note", "call", "email", "sms", "letter", "legal_action",
    "payment_received", "promise_created", "stage_change", "case_opened", "case_closed"
  ]).notNull(),
  description: text("description").notNull(),
  outcome: varchar("outcome", { length: 200 }),
  performedBy: int("performedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_coll_activities_caseId").on(t.caseId),
  index("idx_coll_activities_tenantId").on(t.tenantId),
]);
export type CollectionActivity = typeof collectionActivities.$inferSelect;
export type InsertCollectionActivity = typeof collectionActivities.$inferInsert;

// ─── Sprint 6: Credit Decisioning Engine ─────────────────────────────────────

export const creditScorecards = mysqlTable("credit_scorecards", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  productType: varchar("productType", { length: 100 }),
  isActive: boolean("isActive").default(true).notNull(),
  isDefault: boolean("isDefault").default(false).notNull(),
  // Rules stored as JSON array: [{field, operator, value, weight, hardStop}]
  rules: text("rules").notNull().default("[]"),
  // Thresholds: {approve: 80, conditional: 60, decline: 0}
  thresholds: text("thresholds").notNull().default('{"approve":80,"conditional":60}'),
  // Alert threshold: email assigned loan officer when scorePercent drops below this value (null = no alert)
  alertThresholdPercent: decimal("alertThresholdPercent", { precision: 5, scale: 2 }),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_scorecards_tenantId").on(t.tenantId),
  index("idx_scorecards_isActive").on(t.isActive),
]);
export type CreditScorecard = typeof creditScorecards.$inferSelect;
export type InsertCreditScorecard = typeof creditScorecards.$inferInsert;

export const scorecardDecisions = mysqlTable("scorecard_decisions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  scorecardId: int("scorecardId").notNull().references(() => creditScorecards.id),
  dealId: int("dealId").references(() => deals.id),
  loanId: int("loanId").references(() => loans.id),
  // Recommendation: approve | conditional | decline
  recommendation: mysqlEnum("recommendation", ["approve", "conditional", "decline"]).notNull(),
  totalScore: decimal("totalScore", { precision: 5, scale: 2 }).notNull(),
  maxScore: decimal("maxScore", { precision: 5, scale: 2 }).notNull(),
  scorePercent: decimal("scorePercent", { precision: 5, scale: 2 }).notNull(),
  hardStopTriggered: boolean("hardStopTriggered").default(false).notNull(),
  hardStopReason: text("hardStopReason"),
  // Rule results stored as JSON: [{field, label, value, passed, score, maxScore, hardStop}]
  ruleResults: text("ruleResults").notNull().default("[]"),
  // Snapshot of input data used for this decision
  inputSnapshot: text("inputSnapshot").notNull().default("{}"),
  runBy: int("runBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_decisions_tenantId").on(t.tenantId),
  index("idx_decisions_dealId").on(t.dealId),
  index("idx_decisions_scorecardId").on(t.scorecardId),
  // Composite covering index for sparkline batch query: WHERE tenantId=? AND dealId IN (...) ORDER BY createdAt DESC
  index("idx_decisions_tenant_deal_createdAt").on(t.tenantId, t.dealId, t.createdAt),
]);
export type ScorecardDecision = typeof scorecardDecisions.$inferSelect;
export type InsertScorecardDecision = typeof scorecardDecisions.$inferInsert;

// ─────────────────────────────────────────────
// ACH / DIRECT DEBIT (Sprint 7)
// ─────────────────────────────────────────────
export const achMandates = mysqlTable("ach_mandates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  borrowerName: varchar("borrowerName", { length: 200 }).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 200 }),
  // Stripe customer / payment method IDs (null until linked)
  stripeCustomerId: varchar("stripeCustomerId", { length: 100 }),
  stripePaymentMethodId: varchar("stripePaymentMethodId", { length: 100 }),
  bankName: varchar("bankName", { length: 100 }),
  accountLast4: varchar("accountLast4", { length: 4 }),
  routingNumber: varchar("routingNumber", { length: 9 }),
  accountType: mysqlEnum("accountType", ["checking", "savings"]).default("checking"),
  // Status lifecycle: pending_verification → verified → active → suspended → cancelled
  status: mysqlEnum("status", ["pending_verification", "verified", "active", "suspended", "cancelled"]).default("pending_verification").notNull(),
  mandateReference: varchar("mandateReference", { length: 100 }),
  // Consent tracking
  consentGivenAt: timestamp("consentGivenAt"),
  consentIpAddress: varchar("consentIpAddress", { length: 45 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ach_mandates_tenantId").on(t.tenantId),
  index("idx_ach_mandates_loanId").on(t.loanId),
]);
export type AchMandate = typeof achMandates.$inferSelect;
export type InsertAchMandate = typeof achMandates.$inferInsert;

export const achPayments = mysqlTable("ach_payments", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  mandateId: int("mandateId").notNull().references(() => achMandates.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  // Stripe PaymentIntent or Charge ID
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 100 }),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  // Payment type: scheduled | manual | retry
  paymentType: mysqlEnum("paymentType", ["scheduled", "manual", "retry"]).default("scheduled").notNull(),
  // Status: pending | processing | succeeded | failed | cancelled | refunded
  status: mysqlEnum("status", ["pending", "processing", "succeeded", "failed", "cancelled", "refunded"]).default("pending").notNull(),
  scheduledDate: date("scheduledDate"),
  processedAt: timestamp("processedAt"),
  failureReason: text("failureReason"),
  retryCount: int("retryCount").default(0).notNull(),
  // Breakdown
  principalAmount: decimal("principalAmount", { precision: 12, scale: 2 }).default("0"),
  interestAmount: decimal("interestAmount", { precision: 12, scale: 2 }).default("0"),
  feesAmount: decimal("feesAmount", { precision: 12, scale: 2 }).default("0"),
  description: varchar("description", { length: 300 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ach_payments_tenantId").on(t.tenantId),
  index("idx_ach_payments_mandateId").on(t.mandateId),
  index("idx_ach_payments_loanId").on(t.loanId),
  index("idx_ach_payments_scheduledDate").on(t.scheduledDate),
]);
export type AchPayment = typeof achPayments.$inferSelect;
export type InsertAchPayment = typeof achPayments.$inferInsert;

// ─── KYC / Identity Verification ─────────────────────────────────────────────
export const kycVerifications = mysqlTable("kyc_verifications", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  dealId: int("dealId"),
  loanId: int("loanId"),
  // Subject
  subjectType: mysqlEnum("subjectType", ["borrower", "co_borrower", "guarantor", "entity"]).default("borrower").notNull(),
  subjectName: varchar("subjectName", { length: 200 }).notNull(),
  subjectEmail: varchar("subjectEmail", { length: 200 }),
  subjectPhone: varchar("subjectPhone", { length: 30 }),
  subjectDob: varchar("subjectDob", { length: 20 }),
  subjectSsnLast4: varchar("subjectSsnLast4", { length: 4 }),
  subjectAddress: text("subjectAddress"),
  // Provider
  provider: mysqlEnum("provider", ["persona", "manual", "jumio", "onfido"]).default("persona").notNull(),
  providerInquiryId: varchar("providerInquiryId", { length: 200 }),
  providerSessionToken: text("providerSessionToken"),
  providerReportUrl: text("providerReportUrl"),
  // Status & result
  status: mysqlEnum("status", ["pending", "in_progress", "approved", "declined", "needs_review", "expired"]).default("pending").notNull(),
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high", "unknown"]).default("unknown"),
  watchlistHit: boolean("watchlistHit").default(false).notNull(),
  idVerified: boolean("idVerified").default(false).notNull(),
  selfieVerified: boolean("selfieVerified").default(false).notNull(),
  addressVerified: boolean("addressVerified").default(false).notNull(),
  // Checks detail (JSON)
  checksDetail: text("checksDetail"), // JSON array of check results
  declineReasons: text("declineReasons"), // JSON array of strings
  // Metadata
  initiatedBy: int("initiatedBy").notNull(),
  reviewedBy: int("reviewedBy"),
  reviewNotes: text("reviewNotes"),
  expiresAt: timestamp("expiresAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_kyc_tenantId").on(t.tenantId),
  index("idx_kyc_dealId").on(t.dealId),
  index("idx_kyc_loanId").on(t.loanId),
  index("idx_kyc_status").on(t.status),
]);
export type KycVerification = typeof kycVerifications.$inferSelect;
export type InsertKycVerification = typeof kycVerifications.$inferInsert;

// ─── KYC Documents (ID scans, selfies, supporting docs) ──────────────────────
export const kycDocuments = mysqlTable("kyc_documents", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  verificationId: int("verificationId").notNull(), // FK → kyc_verifications.id
  documentType: mysqlEnum("documentType", [
    "id_front", "id_back", "passport", "drivers_license",
    "selfie", "liveness_video", "proof_of_address", "other",
  ]).notNull(),
  // Storage
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileName: varchar("fileName", { length: 300 }),
  mimeType: varchar("mimeType", { length: 100 }),
  fileSizeBytes: int("fileSizeBytes"),
  // Verification result for this document
  status: mysqlEnum("status", ["pending", "processing", "passed", "failed", "review"]).default("pending").notNull(),
  confidenceScore: int("confidenceScore"), // 0-100
  extractedData: text("extractedData"), // JSON: name, dob, expiry, doc number, etc.
  failureReason: text("failureReason"),
  // Liveness check fields
  livenessScore: int("livenessScore"), // 0-100
  livenessCheckId: varchar("livenessCheckId", { length: 200 }),
  // Metadata
  uploadedBy: int("uploadedBy").notNull(),
  reviewedBy: int("reviewedBy"),
  reviewNotes: text("reviewNotes"),
  // Document expiry date extracted from the ID (passport, driver's licence)
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_kyc_docs_tenantId").on(t.tenantId),
  index("idx_kyc_docs_verificationId").on(t.verificationId),
  index("idx_kyc_docs_type").on(t.documentType),
  index("idx_kyc_docs_status").on(t.status),
  index("idx_kyc_docs_expiresAt").on(t.expiresAt),
]);
export type KycDocument = typeof kycDocuments.$inferSelect;
export type InsertKycDocument = typeof kycDocuments.$inferInsert;

// ─── Sprint 9: Open Banking (Plaid) ────────────────────────────────────────
export const plaidItems = mysqlTable("plaid_items", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  dealId: int("dealId"),
  loanId: int("loanId"),
  borrowerName: varchar("borrowerName", { length: 200 }),
  borrowerEmail: varchar("borrowerEmail", { length: 200 }),
  // Plaid credentials
  accessToken: text("accessToken"), // encrypted in app layer
  itemId: varchar("itemId", { length: 200 }),
  institutionId: varchar("institutionId", { length: 100 }),
  institutionName: varchar("institutionName", { length: 200 }),
  // Status
  status: mysqlEnum("status", ["pending", "active", "error", "disconnected"]).default("pending").notNull(),
  consentExpiresAt: timestamp("consentExpiresAt"),
  lastRefreshed: timestamp("lastRefreshed"),
  errorCode: varchar("errorCode", { length: 100 }),
  errorMessage: text("errorMessage"),
  // Metadata
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_plaid_items_tenantId").on(t.tenantId),
  index("idx_plaid_items_dealId").on(t.dealId),
  index("idx_plaid_items_loanId").on(t.loanId),
]);
export type PlaidItem = typeof plaidItems.$inferSelect;
export type InsertPlaidItem = typeof plaidItems.$inferInsert;

export const plaidAccounts = mysqlTable("plaid_accounts", {
  id: int("id").primaryKey().autoincrement(),
  plaidItemId: int("plaidItemId").notNull(),
  tenantId: int("tenantId").notNull(),
  // Plaid account fields
  plaidAccountId: varchar("plaidAccountId", { length: 200 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  officialName: varchar("officialName", { length: 200 }),
  mask: varchar("mask", { length: 10 }),
  type: mysqlEnum("type", ["depository", "credit", "loan", "investment", "other"]).notNull(),
  subtype: varchar("subtype", { length: 100 }),
  // Balances (in cents)
  balanceCurrent: int("balanceCurrent"),
  balanceAvailable: int("balanceAvailable"),
  balanceLimit: int("balanceLimit"),
  isoCurrencyCode: varchar("isoCurrencyCode", { length: 10 }).default("USD"),
  // Verification
  verificationStatus: mysqlEnum("verificationStatus", ["pending", "verified", "failed", "manually_verified"]).default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_plaid_accounts_itemId").on(t.plaidItemId),
  index("idx_plaid_accounts_tenantId").on(t.tenantId),
]);
export type PlaidAccount = typeof plaidAccounts.$inferSelect;
export type InsertPlaidAccount = typeof plaidAccounts.$inferInsert;

export const plaidTransactions = mysqlTable("plaid_transactions", {
  id: int("id").primaryKey().autoincrement(),
  plaidAccountId: int("plaidAccountId").notNull(),
  tenantId: int("tenantId").notNull(),
  // Plaid transaction fields
  plaidTransactionId: varchar("plaidTransactionId", { length: 200 }).notNull(),
  name: varchar("name", { length: 500 }).notNull(),
  merchantName: varchar("merchantName", { length: 300 }),
  amountCents: int("amountCents").notNull(), // positive = debit, negative = credit
  isoCurrencyCode: varchar("isoCurrencyCode", { length: 10 }).default("USD"),
  date: varchar("date", { length: 20 }).notNull(), // YYYY-MM-DD
  pending: boolean("pending").default(false).notNull(),
  category: varchar("category", { length: 200 }),
  categoryId: varchar("categoryId", { length: 100 }),
  paymentChannel: varchar("paymentChannel", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_plaid_txn_accountId").on(t.plaidAccountId),
  index("idx_plaid_txn_tenantId").on(t.tenantId),
  index("idx_plaid_txn_date").on(t.date),
]);
export type PlaidTransaction = typeof plaidTransactions.$inferSelect;
export type InsertPlaidTransaction = typeof plaidTransactions.$inferInsert;

// ─── Sprint 10: Deal Syndication / Co-Lending Rooms ──────────────────────────

export const dealSyndications = mysqlTable("deal_syndications", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  dealId: int("dealId").notNull(),
  // Room metadata
  roomName: varchar("roomName", { length: 300 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["open", "soft_closed", "closed", "cancelled"]).default("open").notNull(),
  // Capital stack
  totalDealSize: int("totalDealSize"),
  totalLoanAmount: int("totalLoanAmount").notNull(), // cents
  leadLenderAmount: int("leadLenderAmount").notNull(), // cents — amount retained by originator
  syndicatedAmount: int("syndicatedAmount").default(0).notNull(), // cents — total committed by co-lenders
  targetSyndicatedAmount: int("targetSyndicatedAmount").notNull(), // cents — target to raise
  // Dates
  closingDeadline: timestamp("closingDeadline"),
  closedAt: timestamp("closedAt"),
  // Ownership
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_syndications_tenantId").on(t.tenantId),
  index("idx_syndications_dealId").on(t.dealId),
]);
export type DealSyndication = typeof dealSyndications.$inferSelect;
export type InsertDealSyndication = typeof dealSyndications.$inferInsert;

export const syndicationParticipants = mysqlTable("syndication_participants", {
  id: int("id").primaryKey().autoincrement(),
  syndicationId: int("syndicationId").notNull(),
  tenantId: int("tenantId").notNull(),
  // Co-lender identity (can be internal user or external contact)
  userId: int("userId"), // null if external
  lenderName: varchar("lenderName", { length: 300 }).notNull(),
  lenderEmail: varchar("lenderEmail", { length: 300 }),
  lenderPhone: varchar("lenderPhone", { length: 50 }),
  lenderType: mysqlEnum("lenderType", ["individual", "fund", "bank", "family_office", "other"]).default("individual").notNull(),
  role: mysqlEnum("role", ["lead", "co_lender", "observer"]).default("co_lender").notNull(),
  // Participation
  participationPct: int("participationPct").notNull(), // basis points (e.g. 2500 = 25.00%)
  commitmentAmount: int("commitmentAmount").notNull(), // cents
  fundedAmount: int("fundedAmount").default(0).notNull(), // cents — actual wired amount
  // Status
  status: mysqlEnum("status", ["invited", "reviewing", "committed", "funded", "declined", "withdrawn"]).default("invited").notNull(),
  invitedAt: timestamp("invitedAt").defaultNow().notNull(),
  committedAt: timestamp("committedAt"),
  fundedAt: timestamp("fundedAt"),
  declinedAt: timestamp("declinedAt"),
  declineReason: text("declineReason"),
  // Reminder tracking
  lastReminderSentAt: timestamp("lastReminderSentAt"),
  // Email blast reply tracking
  blastRepliedAt: timestamp("blastRepliedAt"),
  blastMessageId: varchar("blast_message_id", { length: 255 }),
  // Notes
  notes: text("notes"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_synd_participants_syndicationId").on(t.syndicationId),
  index("idx_synd_participants_tenantId").on(t.tenantId),
]);
export type SyndicationParticipant = typeof syndicationParticipants.$inferSelect;
export type InsertSyndicationParticipant = typeof syndicationParticipants.$inferInsert;

export const syndicationActivity = mysqlTable("syndication_activity", {
  id: int("id").primaryKey().autoincrement(),
  syndicationId: int("syndicationId").notNull(),
  tenantId: int("tenantId").notNull(),
  participantId: int("participantId"), // null for system events
  userId: int("userId"), // who performed the action
  activityType: mysqlEnum("activityType", [
    "room_created", "participant_invited", "participant_committed",
    "participant_funded", "participant_declined", "participant_withdrawn",
    "participant_removed", "status_updated", "note_posted",
    "document_shared", "room_closed", "room_cancelled",
  ]).notNull(),
  description: text("description").notNull(),
  metadata: json("metadata"), // extra context (amounts, old/new status, etc.)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_synd_activity_syndicationId").on(t.syndicationId),
  index("idx_synd_activity_tenantId").on(t.tenantId),
]);
export type SyndicationActivityEntry = typeof syndicationActivity.$inferSelect;
export type InsertSyndicationActivity = typeof syndicationActivity.$inferInsert;

export const syndicationDocuments = mysqlTable("syndication_documents", {
  id: int("id").primaryKey().autoincrement(),
  syndicationId: int("syndicationId").notNull(),
  tenantId: int("tenantId").notNull(),
  uploadedByUserId: int("uploadedByUserId"),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  fileSize: int("fileSize"),
  mimeType: varchar("mimeType", { length: 100 }),
  docType: mysqlEnum("docType", ["agreement", "term_sheet", "due_diligence", "appraisal", "financial", "other"]).notNull().default("other"),
  visibleToAll: boolean("visibleToAll").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_synd_docs_syndicationId").on(t.syndicationId),
]);
export type SyndicationDocument = typeof syndicationDocuments.$inferSelect;
export type InsertSyndicationDocument = typeof syndicationDocuments.$inferInsert;

export const syndicationMessages = mysqlTable("syndication_messages", {
  id: int("id").primaryKey().autoincrement(),
  syndicationId: int("syndicationId").notNull(),
  tenantId: int("tenantId").notNull(),
  senderUserId: int("senderUserId"),
  senderId: int("senderId"),
  senderName: varchar("senderName", { length: 255 }).notNull(),
  body: text("body").notNull(),
  content: text("content"),
  isSystem: boolean("isSystem").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_synd_msgs_syndicationId").on(t.syndicationId),
]);
export type SyndicationMessage = typeof syndicationMessages.$inferSelect;
export type InsertSyndicationMessage = typeof syndicationMessages.$inferInsert;

// ─── Borrower Portal: Messagess ────────────────────────────────────────────────
export const borrowerMessages = mysqlTable("borrower_messages", {
  id: int("id").primaryKey().autoincrement(),
  loanId: int("loanId").notNull(),
  tenantId: int("tenantId").notNull(),
  // sender: "borrower" or "lender" (userId set for lender messages)
  senderType: mysqlEnum("senderType", ["borrower", "lender"]).notNull(),
  senderUserId: int("senderUserId"), // null for borrower messages
  senderName: varchar("senderName", { length: 200 }).notNull(),
  subject: varchar("subject", { length: 300 }),
  body: text("body").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_borrower_messages_loanId").on(t.loanId),
  index("idx_borrower_messages_tenantId").on(t.tenantId),
]);
export type BorrowerMessage = typeof borrowerMessages.$inferSelect;
export type InsertBorrowerMessage = typeof borrowerMessages.$inferInsert;

// ─── Borrower Portal: Document Requests ──────────────────────────────────────
// Allows lenders to request specific docs from borrowers via the portal
export const borrowerDocRequests = mysqlTable("borrower_doc_requests", {
  id: int("id").primaryKey().autoincrement(),
  loanId: int("loanId").notNull(),
  dealId: int("dealId"), // optional — linked to deal if pre-funding
  tenantId: int("tenantId").notNull(),
  requestedBy: int("requestedBy").notNull(), // lender userId
  documentName: varchar("documentName", { length: 300 }).notNull(),
  description: text("description"),
  dueDate: timestamp("dueDate"),
  status: mysqlEnum("status", ["pending", "uploaded", "approved", "rejected", "waived"]).default("pending").notNull(),
  // Uploaded file info
  fileUrl: text("fileUrl"),
  fileKey: text("fileKey"),
  fileName: varchar("fileName", { length: 300 }),
  fileMimeType: varchar("fileMimeType", { length: 100 }),
  fileSize: int("fileSize"),
  uploadedAt: timestamp("uploadedAt"),
  reviewedAt: timestamp("reviewedAt"),
  reviewNote: text("reviewNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_borrower_doc_requests_loanId").on(t.loanId),
  index("idx_borrower_doc_requests_tenantId").on(t.tenantId),
]);
export type BorrowerDocRequest = typeof borrowerDocRequests.$inferSelect;
export type InsertBorrowerDocRequest = typeof borrowerDocRequests.$inferInsert;

// ─── Borrower Portal: Notifications ──────────────────────────────────────────
export const borrowerNotifications = mysqlTable("borrower_notifications", {
  id: int("id").primaryKey().autoincrement(),
  loanId: int("loanId").notNull(),
  tenantId: int("tenantId").notNull(),
  type: mysqlEnum("type", [
    "payment_due", "payment_received", "document_requested",
    "document_approved", "document_rejected", "message_received",
    "loan_status_change", "maturity_reminder", "general",
    "payment_request_reviewed",
    "document_request_created",  // Batch 36: lender created a new doc request
    "payment_due_reminder",      // Batch 36: upcoming payment within N days
    "task_assigned",              // Batch 40: deal task assigned to a user
    "task_due_reminder"           // Batch 40: deal task due within 24 hours
  ]).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  body: text("body").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_borrower_notifications_loanId").on(t.loanId),
  index("idx_borrower_notifications_tenantId").on(t.tenantId),
]);
export type BorrowerNotification = typeof borrowerNotifications.$inferSelect;
export type InsertBorrowerNotification = typeof borrowerNotifications.$inferInsert;
// ─── Scheduled Reports ───────────────────────────────────────────────────────
export const scheduledReports = mysqlTable("scheduled_reports", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  createdBy: int("createdBy").notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  reportType: mysqlEnum("reportType", [
    "portfolio_summary", "origination_trend", "pipeline_funnel",
    "lo_performance", "fund_performance", "delinquency_report", "broker_report",
    "construction_draws"
  ]).notNull(),
  frequency: mysqlEnum("frequency", ["daily", "weekly", "monthly", "quarterly"]).notNull(),
  dayOfWeek: int("dayOfWeek"), // 0-6 for weekly (0=Sunday)
  dayOfMonth: int("dayOfMonth"), // 1-31 for monthly/quarterly
  recipients: text("recipients").notNull(), // JSON array of email addresses
  format: mysqlEnum("format", ["csv", "pdf"]).default("csv").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  lastRunAt: timestamp("lastRunAt"),
  nextRunAt: timestamp("nextRunAt"),
  mutedUntil: timestamp("mutedUntil"), // when set, suppresses failure badge until this time
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_scheduled_reports_tenantId").on(t.tenantId),
  index("idx_scheduled_reports_nextRunAt").on(t.nextRunAt),
]);
export type ScheduledReport = typeof scheduledReports.$inferSelect;
export type InsertScheduledReport = typeof scheduledReports.$inferInsert;

// ─── Scheduled Report Delivery History ───────────────────────────────────────
export const scheduledReportDeliveries = mysqlTable("scheduled_report_deliveries", {
  id: int("id").autoincrement().primaryKey(),
  scheduleId: int("scheduleId").notNull(),
  tenantId: int("tenantId").notNull(),
  status: mysqlEnum("status", ["success", "failure"]).notNull(),
  recipients: text("recipients").notNull(), // JSON array of email strings
  rowCount: int("rowCount").default(0),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  acknowledgedAt: timestamp("acknowledgedAt"),
}, (t) => [
  index("idx_srd_scheduleId").on(t.scheduleId),
  index("idx_srd_tenantId").on(t.tenantId),
  index("idx_srd_sentAt").on(t.sentAt),
  index("idx_srd_scheduleId_sentAt").on(t.scheduleId, t.sentAt),
]);
export type ScheduledReportDelivery = typeof scheduledReportDeliveries.$inferSelect;
export type InsertScheduledReportDelivery = typeof scheduledReportDeliveries.$inferInsert;

// ─────────────────────────────────────────────────────────────────────────────
// SUPER ADMIN — PLATFORM-LEVEL TABLES
// ─────────────────────────────────────────────────────────────────────────────

// ─── Subscription Plans ──────────────────────────────────────────────────────
export const subscriptionPlans = mysqlTable("subscription_plans", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 100 }).notNull(),          // Starter, Professional, Enterprise
  code: varchar("code", { length: 50 }).notNull().unique(),  // starter, professional, enterprise
  monthlyPrice: decimal("monthlyPrice", { precision: 10, scale: 2 }).notNull(),
  annualPrice: decimal("annualPrice", { precision: 10, scale: 2 }).notNull(),
  maxUsers: int("maxUsers").notNull(),
  maxLoans: int("maxLoans").notNull(),
  maxFunds: int("maxFunds").notNull(),
  maxStorageGb: int("maxStorageGb").notNull(),
  features: json("features").notNull(),   // JSON array of feature keys enabled
  isActive: boolean("isActive").default(true).notNull(),
  stripePriceId: varchar("stripePriceId", { length: 200 }).default("").notNull(), // Stripe Price ID for this plan
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type InsertSubscriptionPlan = typeof subscriptionPlans.$inferInsert;

// ─── Tenant Subscriptions ─────────────────────────────────────────────────────
export const tenantSubscriptions = mysqlTable("tenant_subscriptions", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  planId: int("planId").notNull().references(() => subscriptionPlans.id),
  status: mysqlEnum("status", ["active", "trialing", "past_due", "cancelled", "paused"]).default("trialing").notNull(),
  billingCycle: mysqlEnum("billingCycle", ["monthly", "annual"]).default("monthly").notNull(),
  currentPeriodStart: timestamp("currentPeriodStart").notNull(),
  currentPeriodEnd: timestamp("currentPeriodEnd").notNull(),
  trialEndsAt: timestamp("trialEndsAt"),
  cancelledAt: timestamp("cancelledAt"),
  notes: text("notes"),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 200 }).default("").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 200 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_tenant_subs_tenantId").on(t.tenantId),
  index("idx_tenant_subs_status").on(t.status),
]);
export type TenantSubscription = typeof tenantSubscriptions.$inferSelect;
export type InsertTenantSubscription = typeof tenantSubscriptions.$inferInsert;

// ─── Platform Config ──────────────────────────────────────────────────────────
export const platformConfig = mysqlTable("platform_config", {
  id: int("id").primaryKey().autoincrement(),
  configKey: varchar("configKey", { length: 100 }).notNull().unique(),
  configValue: text("configValue").notNull(),
  valueType: mysqlEnum("valueType", ["string", "number", "boolean", "json"]).default("string").notNull(),
  category: varchar("category", { length: 50 }).notNull(),   // email, integrations, features, limits
  label: varchar("label", { length: 200 }).notNull(),
  description: text("description"),
  isSecret: boolean("isSecret").default(false).notNull(),    // mask value in UI
  updatedBy: int("updatedBy"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PlatformConfig = typeof platformConfig.$inferSelect;
export type InsertPlatformConfig = typeof platformConfig.$inferInsert;

// ─── System Jobs Log ──────────────────────────────────────────────────────────
export const systemJobsLog = mysqlTable("system_jobs_log", {
  id: int("id").primaryKey().autoincrement(),
  jobName: varchar("jobName", { length: 100 }).notNull(),
  jobType: mysqlEnum("jobType", ["scheduled", "manual", "triggered"]).default("scheduled").notNull(),
  status: mysqlEnum("status", ["running", "completed", "failed", "skipped"]).notNull(),
  tenantId: int("tenantId"),   // null = platform-wide job
  startedAt: timestamp("startedAt").notNull(),
  completedAt: timestamp("completedAt"),
  durationMs: int("durationMs"),
  recordsProcessed: int("recordsProcessed").default(0),
  errorMessage: text("errorMessage"),
  triggeredBy: int("triggeredBy"),  // userId if manual
  metadata: json("metadata"),
}, (t) => [
  index("idx_sys_jobs_jobName").on(t.jobName),
  index("idx_sys_jobs_startedAt").on(t.startedAt),
  index("idx_sys_jobs_status").on(t.status),
]);
export type SystemJobLog = typeof systemJobsLog.$inferSelect;
export type InsertSystemJobLog = typeof systemJobsLog.$inferInsert;

// ─── Impersonation Sessions ───────────────────────────────────────────────────
export const impersonationSessions = mysqlTable("impersonation_sessions", {
  id: int("id").primaryKey().autoincrement(),
  superAdminId: int("superAdminId").notNull().references(() => users.id),
  targetTenantId: int("targetTenantId").notNull().references(() => tenants.id),
  targetUserId: int("targetUserId").notNull().references(() => users.id),
  reason: text("reason").notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  endedAt: timestamp("endedAt"),
  ipAddress: varchar("ipAddress", { length: 45 }),
}, (t) => [
  index("idx_impersonate_superAdminId").on(t.superAdminId),
  index("idx_impersonate_targetTenantId").on(t.targetTenantId),
]);
export type ImpersonationSession = typeof impersonationSessions.$inferSelect;
export type InsertImpersonationSession = typeof impersonationSessions.$inferInsert;

// ─── Tenant Invites ───────────────────────────────────────────────────────────
export const tenantInvites = mysqlTable("tenant_invites", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenant_id"),
  companyName: varchar("company_name", { length: 255 }).notNull(),
  contactName: varchar("contact_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  planId: int("plan_id"),
  status: mysqlEnum("status", ["pending", "accepted", "expired", "revoked"]).default("pending").notNull(),
  message: text("message"),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdBy: int("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export type TenantInvite = typeof tenantInvites.$inferSelect;
export type InsertTenantInvite = typeof tenantInvites.$inferInsert;

// ─────────────────────────────────────────────
// BROKER MODULE — Phase 1
// ─────────────────────────────────────────────

// ─── Brokerages ───────────────────────────────────────────────────────────────
export const brokerages = mysqlTable("brokerages", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  parentBrokerageId: int("parentBrokerageId"),
  country: varchar("country", { length: 10 }).default("US"),
  stateProvince: varchar("stateProvince", { length: 50 }),
  city: varchar("city", { length: 100 }),
  address: text("address"),
  phone: varchar("phone", { length: 30 }),
  email: varchar("email", { length: 320 }),
  website: varchar("website", { length: 500 }),
  bdmUserId: int("bdmUserId").references(() => users.id),
  defaultFeeType: mysqlEnum("defaultFeeType", ["FLAT", "PERCENT", "POINTS"]).default("PERCENT"),
  defaultFeeValue: decimal("defaultFeeValue", { precision: 10, scale: 4 }),
  notes: text("notes"),
  status: mysqlEnum("status", ["active", "inactive"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_brokerages_tenantId").on(t.tenantId),
  index("idx_brokerages_status").on(t.status),
  index("idx_brokerages_parentBrokerageId").on(t.parentBrokerageId),
  uniqueIndex("uq_brokerages_tenantId_name").on(t.tenantId, t.name),
]);
export type Brokerage = typeof brokerages.$inferSelect;
export type InsertBrokerage = typeof brokerages.$inferInsert;

// ─── Brokers ──────────────────────────────────────────────────────────────────
export const brokers = mysqlTable("brokers", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  brokerageId: int("brokerageId").references(() => brokerages.id),
  firstName: varchar("firstName", { length: 100 }).notNull(),
  lastName: varchar("lastName", { length: 100 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  country: varchar("country", { length: 10 }).default("US"),
  stateProvince: varchar("stateProvince", { length: 50 }),
  nmlsId: varchar("nmlsId", { length: 50 }),
  licenseNumber: varchar("licenseNumber", { length: 100 }),
  licenseExpiryDate: date("licenseExpiryDate"),
  licenseDocumentUrl: varchar("licenseDocumentUrl", { length: 1000 }),
  profilePictureUrl: varchar("profilePictureUrl", { length: 1000 }),
  statusEmailsOptOut: boolean("statusEmailsOptOut").default(false).notNull(),
  defaultFeeType: mysqlEnum("defaultFeeType", ["FLAT", "PERCENT", "POINTS"]),
  defaultFeeValue: decimal("defaultFeeValue", { precision: 10, scale: 4 }),
  notes: text("notes"),
  status: mysqlEnum("status", ["active", "inactive", "suspended"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_brokers_tenantId").on(t.tenantId),
  index("idx_brokers_brokerageId").on(t.brokerageId),
  index("idx_brokers_status").on(t.status),
  uniqueIndex("uq_brokers_tenantId_email").on(t.tenantId, t.email),
]);
export type Broker = typeof brokers.$inferSelect;
export type InsertBroker = typeof brokers.$inferInsert;

// ─── Deal Broker Assignments ──────────────────────────────────────────────────
export const dealBrokerAssignments = mysqlTable("deal_broker_assignments", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  brokerageId: int("brokerageId").references(() => brokerages.id),
  feeType: mysqlEnum("feeType", ["FLAT", "PERCENT", "POINTS"]).notNull().default("PERCENT"),
  feeValue: decimal("feeValue", { precision: 10, scale: 4 }).notNull(),
  feeCurrency: varchar("feeCurrency", { length: 3 }).default("USD"),
  overrideFlag: boolean("overrideFlag").default(false).notNull(),
  notes: text("notes"),
  createdByUserId: int("createdByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_dba_tenantId").on(t.tenantId),
  index("idx_dba_brokerId").on(t.brokerId),
  index("idx_dba_brokerageId").on(t.brokerageId),
  uniqueIndex("uq_dba_tenantId_dealId").on(t.tenantId, t.dealId),
]);
export type DealBrokerAssignment = typeof dealBrokerAssignments.$inferSelect;
export type InsertDealBrokerAssignment = typeof dealBrokerAssignments.$inferInsert;

// ─── Broker Commissions ───────────────────────────────────────────────────────
export const brokerCommissions = mysqlTable("broker_commissions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  brokerageId: int("brokerageId").references(() => brokerages.id),
  commissionType: mysqlEnum("commissionType", ["FLAT", "PERCENT", "POINTS"]).notNull(),
  commissionRateValue: decimal("commissionRateValue", { precision: 10, scale: 4 }).notNull(),
  commissionAmount: decimal("commissionAmount", { precision: 15, scale: 2 }).notNull(),
  fundedPrincipalSnapshot: decimal("fundedPrincipalSnapshot", { precision: 15, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  status: mysqlEnum("status", ["PENDING", "PAID", "REVERSED"]).default("PENDING").notNull(),
  paidAt: timestamp("paidAt"),
  paidByUserId: int("paidByUserId").references(() => users.id),
  reversedAt: timestamp("reversedAt"),
  reversedByUserId: int("reversedByUserId").references(() => users.id),
  reversalReason: text("reversalReason"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_bc_tenantId").on(t.tenantId),
  index("idx_bc_brokerId").on(t.brokerId),
  index("idx_bc_brokerageId").on(t.brokerageId),
  index("idx_bc_status").on(t.status),
  uniqueIndex("uq_bc_tenantId_dealId").on(t.tenantId, t.dealId),
]);
export type BrokerCommission = typeof brokerCommissions.$inferSelect;
export type InsertBrokerCommission = typeof brokerCommissions.$inferInsert;

// ─── Broker Portal Sessions ───────────────────────────────────────────────────
export const brokerPortalSessions = mysqlTable("broker_portal_sessions", {
  id: int("id").autoincrement().primaryKey(),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  token: varchar("token", { length: 128 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  reminderSentAt: timestamp("reminderSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_bps_token").on(t.token),
  index("idx_bps_brokerId").on(t.brokerId),
]);
export type BrokerPortalSession = typeof brokerPortalSessions.$inferSelect;

// ─── Broker Deal Submissions ──────────────────────────────────────────────────
export const brokerDealSubmissions = mysqlTable("broker_deal_submissions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  dealId: int("dealId").references(() => deals.id),
  status: mysqlEnum("status", ["draft", "submitted", "under_review", "approved", "declined", "converted"]).default("draft").notNull(),
  borrowerFirstName: varchar("borrowerFirstName", { length: 100 }).notNull(),
  borrowerLastName: varchar("borrowerLastName", { length: 100 }).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }),
  borrowerPhone: varchar("borrowerPhone", { length: 30 }),
  propertyAddress: varchar("propertyAddress", { length: 500 }),
  propertyCity: varchar("propertyCity", { length: 100 }),
  propertyState: varchar("propertyState", { length: 50 }),
  propertyZip: varchar("propertyZip", { length: 20 }),
  propertyType: varchar("propertyType", { length: 100 }),
  loanAmount: decimal("loanAmount", { precision: 15, scale: 2 }),
  loanPurpose: varchar("loanPurpose", { length: 100 }),
  productType: varchar("productType", { length: 100 }),
  ltv: decimal("ltv", { precision: 5, scale: 2 }),
  creditScore: int("creditScore"),
  brokerNotes: text("brokerNotes"),
  lenderNotes: text("lenderNotes"),
  reviewedByUserId: int("reviewedByUserId").references(() => users.id),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_bds_tenantId").on(t.tenantId),
  index("idx_bds_brokerId").on(t.brokerId),
  index("idx_bds_status").on(t.status),
]);
export type BrokerDealSubmission = typeof brokerDealSubmissions.$inferSelect;
export type InsertBrokerDealSubmission = typeof brokerDealSubmissions.$inferInsert;

// ── Broker Activity Log ──────────────────────────────────────────────────────
export const brokerActivityLog = mysqlTable("broker_activity_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  eventType: mysqlEnum("eventType", [
    "portal_login",
    "portal_logout",
    "submission_created",
    "submission_updated",
    "status_changed",
    "broker_created",
    "broker_updated",
    "portal_access_revoked",
    "magic_link_sent",
    "onboarding_email_sent",
    "commission_dispute",
    "email_pref_changed",
    "esign_completed_cc",
  ]).notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  metadata: json("metadata"),
  actorType: mysqlEnum("actorType", ["broker", "lender", "system"]).default("system").notNull(),
  actorId: int("actorId"),
  actorName: varchar("actorName", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_bal_tenantId").on(t.tenantId),
  index("idx_bal_brokerId").on(t.brokerId),
  index("idx_bal_eventType").on(t.eventType),
  index("idx_bal_createdAt").on(t.createdAt),
]);
export type BrokerActivityLog = typeof brokerActivityLog.$inferSelect;
export type InsertBrokerActivityLog = typeof brokerActivityLog.$inferInsert;

// ── Broker Submission Attachments ────────────────────────────────────────────
export const brokerSubmissionAttachments = mysqlTable("broker_submission_attachments", {
  id: int("id").autoincrement().primaryKey(),
  submissionId: int("submissionId").notNull().references(() => brokerDealSubmissions.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 1000 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }).notNull(),
  fileSize: int("fileSize").notNull(),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  viewedAt: timestamp("viewedAt"),
  viewedByUserId: int("viewedByUserId"),
}, (t) => [
  index("idx_bsa_submissionId").on(t.submissionId),
  index("idx_bsa_tenantId").on(t.tenantId),
]);
export type BrokerSubmissionAttachment = typeof brokerSubmissionAttachments.$inferSelect;

// ── Broker Portal Notifications ──────────────────────────────────────────────
export const brokerPortalNotifications = mysqlTable("broker_portal_notifications", {
  id: int("id").autoincrement().primaryKey(),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  submissionId: int("submissionId").references(() => brokerDealSubmissions.id),
  type: mysqlEnum("type", ["status_update", "lender_note", "general", "document_viewed"]).default("status_update").notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body"),
  isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_bpn_brokerId").on(t.brokerId),
  index("idx_bpn_tenantId").on(t.tenantId),
  index("idx_bpn_isRead").on(t.isRead),
]);
export type BrokerPortalNotification = typeof brokerPortalNotifications.$inferSelect;

// ── Tradeline Disputes ──────────────────────────────────────────────────────
export const tradelineDisputes = mysqlTable("tradeline_disputes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  creditReportId: int("creditReportId").notNull().references(() => creditReports.id),
  tradelineCreditor: varchar("tradelineCreditor", { length: 255 }).notNull(),
  tradelineAccountNumber: varchar("tradelineAccountNumber", { length: 100 }),
  tradelineBalance: varchar("tradelineBalance", { length: 50 }),
  disputeReason: text("disputeReason").notNull(),
  status: mysqlEnum("status", ["open", "resolved", "withdrawn"]).default("open").notNull(),
  disputeLetterUrl: varchar("disputeLetterUrl", { length: 1024 }),
  flaggedBy: int("flaggedBy").references(() => users.id),
  flaggedByName: varchar("flaggedByName", { length: 200 }),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_td_tenantId").on(t.tenantId),
  index("idx_td_dealId").on(t.dealId),
  index("idx_td_creditReportId").on(t.creditReportId),
  index("idx_td_status").on(t.status),
]);
export type TradelineDispute = typeof tradelineDisputes.$inferSelect;
export type InsertTradelineDispute = typeof tradelineDisputes.$inferInsert;

// ── Commission Disputes ──────────────────────────────────────────────────────
export const commissionDisputes = mysqlTable("commission_disputes", {
  id: int("id").autoincrement().primaryKey(),
  commissionId: int("commissionId").notNull().references(() => brokerCommissions.id),
  brokerId: int("brokerId").notNull().references(() => brokers.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  reason: text("reason").notNull(),
  status: mysqlEnum("status", ["open", "under_review", "resolved", "rejected"]).default("open").notNull(),
  brokerNotes: text("brokerNotes"),
  adminNotes: text("adminNotes"),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_cd_commissionId").on(t.commissionId),
  index("idx_cd_brokerId").on(t.brokerId),
  index("idx_cd_tenantId").on(t.tenantId),
  index("idx_cd_status").on(t.status),
]);
export type CommissionDispute = typeof commissionDisputes.$inferSelect;
export type InsertCommissionDispute = typeof commissionDisputes.$inferInsert;

// ── Email Delivery Log ──────────────────────────────────────────────────────
export const emailLog = mysqlTable("email_log", {
  id: int("id").autoincrement().primaryKey(),
  toAddress: varchar("toAddress", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 500 }).notNull(),
  provider: varchar("provider", { length: 50 }).notNull(),
  status: mysqlEnum("status", ["sent", "failed", "skipped"]).notNull(),
  messageId: varchar("messageId", { length: 255 }),
  errorMessage: text("errorMessage"),
  tenantId: int("tenantId"),
  category: varchar("category", { length: 100 }),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (t) => [
  index("idx_el_toAddress").on(t.toAddress),
  index("idx_el_status").on(t.status),
  index("idx_el_sentAt").on(t.sentAt),
  index("idx_el_tenantId").on(t.tenantId),
]);
export type EmailLog = typeof emailLog.$inferSelect;

// ─────────────────────────────────────────────
// CONSTRUCTION DRAWS
// ─────────────────────────────────────────────
export const constructionDraws = mysqlTable("construction_draws", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull().references(() => loans.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  drawNumber: int("drawNumber").notNull(), // 1-based
  requestedAmount: decimal("requestedAmount", { precision: 15, scale: 2 }).notNull(),
  approvedAmount: decimal("approvedAmount", { precision: 15, scale: 2 }),
  disbursedAmount: decimal("disbursedAmount", { precision: 15, scale: 2 }),
  status: mysqlEnum("status", [
    "draft",
    "submitted",
    "under_review",
    "approved",
    "disbursed",
    "rejected",
  ]).default("draft").notNull(),
  requestedDate: timestamp("requestedDate").notNull(),
  inspectionDate: timestamp("inspectionDate"),
  inspectorName: varchar("inspectorName", { length: 200 }),
  inspectorReport: text("inspectorReport"),
  approvedBy: int("approvedBy").references(() => users.id),
  approvedDate: timestamp("approvedDate"),
  disbursedDate: timestamp("disbursedDate"),
  disbursementMethod: mysqlEnum("disbursementMethod", ["wire", "check", "ach", "internal"]),
  referenceNumber: varchar("referenceNumber", { length: 100 }),
  notes: text("notes"),
  rejectionReason: text("rejectionReason"),
  transactionId: int("transactionId"), // FK to paymentTransactions after disbursement
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_cd_loanId").on(t.loanId),
  index("idx_cd_dealId").on(t.dealId),
  index("idx_cd_tenantId").on(t.tenantId),
  index("idx_cd_status").on(t.status),
]);
export type ConstructionDraw = typeof constructionDraws.$inferSelect;
export type InsertConstructionDraw = typeof constructionDraws.$inferInsert;

// ─── Draw Attachments ─────────────────────────────────────────────────────────
export const drawAttachments = mysqlTable("draw_attachments", {
  id: int("id").autoincrement().primaryKey(),
  drawId: int("drawId").notNull().references(() => constructionDraws.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  uploadedBy: int("uploadedBy").references(() => users.id),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 1000 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }).notNull(),
  fileSize: int("fileSize").notNull(),
  category: mysqlEnum("category", ["inspection_report", "draw_request", "invoice", "photo", "other"]).default("other").notNull(),
  notes: text("notes"),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_da_drawId").on(t.drawId),
  index("idx_da_loanId").on(t.loanId),
  index("idx_da_tenantId").on(t.tenantId),
]);
export type DrawAttachment = typeof drawAttachments.$inferSelect;
export type InsertDrawAttachment = typeof drawAttachments.$inferInsert;

// ─── Draw Schedule Templates ──────────────────────────────────────────────────
// Per-product pre-defined draw schedule (e.g. 5 draws at 20% each)
export const drawScheduleTemplates = mysqlTable("draw_schedule_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanProductId: int("loanProductId").notNull().references(() => loanProducts.id),
  drawNumber: int("drawNumber").notNull(),           // 1-based position
  label: varchar("label", { length: 100 }),          // e.g. "Foundation"
  percentageOfBudget: decimal("percentageOfBudget", { precision: 5, scale: 2 }).notNull(), // e.g. 20.00
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_dst_tenantId").on(t.tenantId),
  index("idx_dst_productId").on(t.loanProductId),
]);
export type DrawScheduleTemplate = typeof drawScheduleTemplates.$inferSelect;
export type InsertDrawScheduleTemplate = typeof drawScheduleTemplates.$inferInsert;
// ─── Draw Status History ──────────────────────────────────────────────────────
// Audit trail for every status change on a construction draw
export const drawStatusHistory = mysqlTable("draw_status_history", {
  id: int("id").autoincrement().primaryKey(),
  drawId: int("drawId").notNull().references(() => constructionDraws.id, { onDelete: "cascade" }),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fromStatus: varchar("fromStatus", { length: 50 }),
  toStatus: varchar("toStatus", { length: 50 }).notNull(),
  changedBy: int("changedBy").references(() => users.id),
  changedByName: varchar("changedByName", { length: 200 }),
  notes: text("notes"),
  changedAt: timestamp("changedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_dsh_drawId").on(t.drawId),
  index("idx_dsh_tenantId").on(t.tenantId),
]);
export type DrawStatusHistory = typeof drawStatusHistory.$inferSelect;
export type InsertDrawStatusHistory = typeof drawStatusHistory.$inferInsert;
// ─── Draw Comments ────────────────────────────────────────────────────────────
// Threaded comments/notes tied to a specific construction draw
export const drawComments = mysqlTable("draw_comments", {
  id: int("id").autoincrement().primaryKey(),
  drawId: int("drawId").notNull().references(() => constructionDraws.id, { onDelete: "cascade" }),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  userName: varchar("userName", { length: 200 }),
  body: text("body").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_dc_drawId").on(t.drawId),
  index("idx_dc_tenantId").on(t.tenantId),
]);
export type DrawComment = typeof drawComments.$inferSelect;
export type InsertDrawComment = typeof drawComments.$inferInsert;

// ─── Draw Comment Reactions ───────────────────────────────────────────────────
export const drawCommentReactions = mysqlTable("draw_comment_reactions", {
  id: int("id").primaryKey().autoincrement(),
  commentId: int("commentId").notNull().references(() => drawComments.id, { onDelete: "cascade" }),
  drawId: int("drawId").notNull(),
  tenantId: int("tenantId").notNull(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  emoji: varchar("emoji", { length: 10 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_dcr_commentId").on(t.commentId),
  index("idx_dcr_tenantId").on(t.tenantId),
]);
export type DrawCommentReaction = typeof drawCommentReactions.$inferSelect;
export type InsertDrawCommentReaction = typeof drawCommentReactions.$inferInsert;

// ─── E-Sign Reminder Log ──────────────────────────────────────────────────────
// Tracks every reminder sent for an e-sign envelope (manual bulk resend or auto-scheduler)
export const esignReminderLog = mysqlTable("esign_reminder_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  envelopeId: int("envelopeId").notNull().references(() => eSignEnvelopes.id, { onDelete: "cascade" }),
  // Who triggered the reminder
  triggeredBy: mysqlEnum("triggeredBy", ["manual", "auto"]).notNull().default("manual"),
  actorId: int("actorId"),           // userId if manual, null if auto-scheduler
  actorName: varchar("actorName", { length: 200 }),
  // Outcome
  success: boolean("success").notNull().default(true),
  errorMessage: text("errorMessage"),
  // Denormalised snapshot for log integrity
  envelopeSubject: varchar("envelopeSubject", { length: 500 }),
  recipientCount: int("recipientCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_erl_envelopeId").on(t.envelopeId),
  index("idx_erl_tenantId").on(t.tenantId),
  index("idx_erl_createdAt").on(t.createdAt),
]);
export type ESignReminderLog = typeof esignReminderLog.$inferSelect;
export type InsertESignReminderLog = typeof esignReminderLog.$inferInsert;

// ─── Fee Receipt Log ──────────────────────────────────────────────────────────
export const feeReceiptLog = mysqlTable("fee_receipt_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id, { onDelete: "cascade" }),
  // Denormalised snapshot
  loanNumber: varchar("loanNumber", { length: 100 }),
  recipientEmail: varchar("recipientEmail", { length: 320 }).notNull(),
  recipientName: varchar("recipientName", { length: 300 }),
  // Trigger: manual single send, bulk send, or auto-reminder
  triggeredBy: mysqlEnum("triggeredBy", ["manual", "bulk", "reminder"]).notNull().default("manual"),
  actorId: int("actorId"),       // userId who triggered (null for auto-reminder)
  actorName: varchar("actorName", { length: 200 }),
  // Outcome
  sent: boolean("sent").notNull().default(false),
  errorMessage: text("errorMessage"),
  // PDF storage reference
  pdfUrl: text("pdfUrl"),
  // Timestamps
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (t) => [
  index("idx_frl_dealId").on(t.dealId),
  index("idx_frl_tenantId").on(t.tenantId),
  index("idx_frl_sentAt").on(t.sentAt),
]);
export type FeeReceiptLog = typeof feeReceiptLog.$inferSelect;
export type InsertFeeReceiptLog = typeof feeReceiptLog.$inferInsert;

// ── Fee Reminder Log ───────────────────────────────────────────────────────
export const feeReminderLog = mysqlTable("fee_reminder_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  dealId: int("dealId").notNull(),
  loanNumber: varchar("loanNumber", { length: 50 }),
  recipientEmail: varchar("recipientEmail", { length: 320 }).notNull(),
  recipientName: varchar("recipientName", { length: 300 }),
  triggeredBy: mysqlEnum("triggeredBy", ["cron", "manual"]).notNull().default("cron"),
  sent: boolean("sent").notNull().default(false),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (t) => [
  index("idx_frml_dealId").on(t.dealId),
  index("idx_frml_tenantId").on(t.tenantId),
  index("idx_frml_sentAt").on(t.sentAt),
]);
export type FeeReminderLog = typeof feeReminderLog.$inferSelect;
export type InsertFeeReminderLog = typeof feeReminderLog.$inferInsert;

// ── Borrower Access Log ────────────────────────────────────────────────────
export const borrowerAccessLog = mysqlTable("borrower_access_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  loanNumber: varchar("loanNumber", { length: 50 }),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }).notNull(),
  borrowerName: varchar("borrowerName", { length: 300 }),
  method: mysqlEnum("method", ["email_otp", "sms_otp", "last_name", "session_renewal"]).notNull().default("email_otp"),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: varchar("userAgent", { length: 500 }),
  sessionToken: varchar("sessionToken", { length: 120 }),
  loggedInAt: bigint("loggedInAt", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_bal_tenantId").on(t.tenantId),
  index("idx_bal_loanId").on(t.loanId),
  index("idx_bal_loggedInAt").on(t.loggedInAt),
  index("idx_bal_borrowerEmail").on(t.borrowerEmail),
]);
export type BorrowerAccessLog = typeof borrowerAccessLog.$inferSelect;
export type InsertBorrowerAccessLog = typeof borrowerAccessLog.$inferInsert;

// ─────────────────────────────────────────────────────────────────────────────
// INVESTOR PORTAL — Sprint IP-1
// ─────────────────────────────────────────────────────────────────────────────

// Investor portal sessions (mirrors borrower_sessions)
export const investorSessions = mysqlTable("investor_sessions", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  token: varchar("token", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_investor_sessions_token").on(t.token),
  index("idx_investor_sessions_investorId").on(t.investorId),
]);
export type InvestorSession = typeof investorSessions.$inferSelect;
export type InsertInvestorSession = typeof investorSessions.$inferInsert;

// OTP codes for investor portal email-based login (mirrors borrower_otp_codes)
export const investorOtpCodes = mysqlTable("investor_otp_codes", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  email: varchar("email", { length: 255 }).notNull(),
  code: varchar("code", { length: 10 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  attempts: int("attempts").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_investor_otp_investorId").on(t.investorId),
  index("idx_investor_otp_email").on(t.email),
]);
export type InvestorOtpCode = typeof investorOtpCodes.$inferSelect;
export type InsertInvestorOtpCode = typeof investorOtpCodes.$inferInsert;

// Investor portal access log (mirrors borrower_access_log)
export const investorAccessLog = mysqlTable("investor_access_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  investorId: int("investorId").notNull(),
  investorEmail: varchar("investorEmail", { length: 320 }).notNull(),
  investorName: varchar("investorName", { length: 300 }),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: varchar("userAgent", { length: 500 }),
  sessionToken: varchar("sessionToken", { length: 120 }),
  loggedInAt: bigint("loggedInAt", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_ial_tenantId").on(t.tenantId),
  index("idx_ial_investorId").on(t.investorId),
  index("idx_ial_loggedInAt").on(t.loggedInAt),
  index("idx_ial_investorEmail").on(t.investorEmail),
]);
export type InvestorAccessLog = typeof investorAccessLog.$inferSelect;
export type InsertInvestorAccessLog = typeof investorAccessLog.$inferInsert;

// ─────────────────────────────────────────────────────────────────────────────
// INVESTOR PORTAL — Sprint IP-3/IP-4
// ─────────────────────────────────────────────────────────────────────────────

// Investor KYC / accreditation documents (uploaded via investor portal)
export const investorDocuments = mysqlTable("investor_documents", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  docType: mysqlEnum("docType", ["government_id", "accreditation", "tax_id", "void_cheque", "bank_statement", "other"]).notNull(),
  fileName: varchar("fileName", { length: 500 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 1000 }).notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }),
  fileSizeBytes: int("fileSizeBytes"),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  reviewNotes: text("reviewNotes"),
  reviewedBy: int("reviewedBy").references(() => users.id),
  reviewedAt: timestamp("reviewedAt"),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_inv_docs_tenantId").on(t.tenantId),
  index("idx_inv_docs_investorId").on(t.investorId),
  index("idx_inv_docs_status").on(t.status),
]);
export type InvestorDocument = typeof investorDocuments.$inferSelect;
export type InsertInvestorDocument = typeof investorDocuments.$inferInsert;

// Investor lifecycle notification log
export const investorNotifications = mysqlTable("investor_notifications", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  loanId: int("loanId").references(() => loans.id),
  eventType: mysqlEnum("eventType", ["loan_funded", "loan_paid_off", "loan_default", "distribution_paid", "capital_call_issued"]).notNull(),
  subject: varchar("subject", { length: 500 }).notNull(),
  sentTo: varchar("sentTo", { length: 320 }).notNull(),
  status: mysqlEnum("status", ["sent", "failed", "skipped"]).default("sent").notNull(),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  readAt: timestamp("readAt"),
}, (t) => [
  index("idx_inv_notif_tenantId").on(t.tenantId),
  index("idx_inv_notif_investorId").on(t.investorId),
  index("idx_inv_notif_loanId").on(t.loanId),
  index("idx_inv_notif_eventType").on(t.eventType),
]);
export type InvestorNotification = typeof investorNotifications.$inferSelect;
export type InsertInvestorNotification = typeof investorNotifications.$inferInsert;

// ── Investor Web Push subscriptions ──────────────────────────────────────────
export const investorPushSubscriptions = mysqlTable("investor_push_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  notifyDistributions: boolean("notifyDistributions").default(true).notNull(),
  notifyCapitalCalls: boolean("notifyCapitalCalls").default(true).notNull(),
  notifyNavUpdates: boolean("notifyNavUpdates").default(false).notNull(),
  quietHoursEnabled: tinyint("quietHoursEnabled").default(0).notNull(),
  quietHoursStart: int("quietHoursStart").default(22).notNull(), // 0-23 hour in user's local time
  quietHoursEnd: int("quietHoursEnd").default(8).notNull(),   // 0-23 hour in user's local time
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_push_subs_tenantId").on(t.tenantId),
  index("idx_push_subs_investorId").on(t.investorId),
]);
export type InvestorPushSubscription = typeof investorPushSubscriptions.$inferSelect;
export type InsertInvestorPushSubscription = typeof investorPushSubscriptions.$inferInsert;

// ── WebAuthn / Passkey credentials for investor portal biometric login ────────
export const investorPasskeys = mysqlTable("investor_passkeys", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  credentialId: varchar("credentialId", { length: 512 }).notNull().unique(),
  publicKey: text("publicKey").notNull(),
  counter: int("counter").default(0).notNull(),
  deviceLabel: varchar("deviceLabel", { length: 128 }).default("Passkey").notNull(),
  aaguid: varchar("aaguid", { length: 64 }),
  transports: varchar("transports", { length: 128 }),
  lastUsedAt: timestamp("lastUsedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_passkeys_investorId").on(t.investorId),
  index("idx_passkeys_tenantId").on(t.tenantId),
  index("idx_passkeys_credentialId").on(t.credentialId),
]);
export type InvestorPasskey = typeof investorPasskeys.$inferSelect;
export type InsertInvestorPasskey = typeof investorPasskeys.$inferInsert;

// WebAuthn registration/authentication challenges (short-lived, one-time use)
export const investorWebAuthnChallenges = mysqlTable("investor_webauthn_challenges", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  challenge: varchar("challenge", { length: 256 }).notNull().unique(),
  type: varchar("type", { length: 16 }).notNull(), // "registration" | "authentication"
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_webauthn_challenges_investorId").on(t.investorId),
  index("idx_webauthn_challenges_challenge").on(t.challenge),
]);
export type InvestorWebAuthnChallenge = typeof investorWebAuthnChallenges.$inferSelect;
export type InsertInvestorWebAuthnChallenge = typeof investorWebAuthnChallenges.$inferInsert;

// ── Lender Web Push subscriptions ────────────────────────────────────────────
// Stores Web Push subscriptions for lender-side users (staff/admins).
export const lenderPushSubscriptions = mysqlTable("lender_push_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: varchar("auth", { length: 512 }).notNull(),
  notifyNewDeals: tinyint("notifyNewDeals").default(1).notNull(),
  notifyLoanPayments: tinyint("notifyLoanPayments").default(1).notNull(),
  notifyCapitalCallFunded: tinyint("notifyCapitalCallFunded").default(1).notNull(),
  notifyDocUploads: tinyint("notifyDocUploads").default(0).notNull(),
  quietHoursEnabled: tinyint("quietHoursEnabled").default(0).notNull(),
  quietHoursStart: int("quietHoursStart").default(22).notNull(), // 0-23 hour in user's local time
  quietHoursEnd: int("quietHoursEnd").default(8).notNull(),   // 0-23 hour in user's local time
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_lender_push_userId").on(t.userId),
  index("idx_lender_push_tenantId").on(t.tenantId),
]);
export type LenderPushSubscription = typeof lenderPushSubscriptions.$inferSelect;
export type InsertLenderPushSubscription = typeof lenderPushSubscriptions.$inferInsert;

// ── Lender-side notification history ─────────────────────────────────────────
export const lenderNotifications = mysqlTable("lender_notifications", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body").notNull(),
  url: varchar("url", { length: 512 }),
  readAt: timestamp("readAt"),
  isRead: boolean("isRead").default(false).notNull(),
  isArchived: boolean("isArchived").default(false).notNull(),
  priority: varchar("priority", { length: 16 }).default("normal"),
  snoozeUntil: bigint("snoozeUntil", { mode: "number" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_lender_notif_userId").on(t.userId),
  index("idx_lender_notif_tenantId").on(t.tenantId),
  // Composite covering index for notification inbox: WHERE userId=? AND tenantId=? AND isArchived=0 ORDER BY createdAt DESC
  index("idx_lender_notif_user_tenant_archived_created").on(t.userId, t.tenantId, t.isArchived, t.createdAt),
]);
export type LenderNotification = typeof lenderNotifications.$inferSelect;
export type InsertLenderNotification = typeof lenderNotifications.$inferInsert;

// ── Per-fund investor push notification preferences ───────────────────────────
export const investorFundNotificationPrefs = mysqlTable("investor_fund_notification_prefs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  investorId: int("investorId").notNull().references(() => investors.id),
  fundId: int("fundId").notNull().references(() => funds.id),
  notifyDistributions: boolean("notifyDistributions").default(true).notNull(),
  notifyCapitalCalls: boolean("notifyCapitalCalls").default(true).notNull(),
  notifyNavUpdates: boolean("notifyNavUpdates").default(false).notNull(),
  snoozedUntil: timestamp("snoozedUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_fund_notif_prefs_unique").on(t.investorId, t.fundId),
  index("idx_fund_notif_prefs_tenantId").on(t.tenantId),
]);
export type InvestorFundNotificationPref = typeof investorFundNotificationPrefs.$inferSelect;
export type InsertInvestorFundNotificationPref = typeof investorFundNotificationPrefs.$inferInsert;

// ── Lender Notification Digest Preferences ──────────────────────────────────────
// Stores digest email frequency preferences for lenders (daily, weekly, or disabled)
export const lenderNotificationDigestPrefs = mysqlTable("lender_notification_digest_prefs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  digestFrequency: mysqlEnum("digestFrequency", ["daily", "weekly", "disabled"]).default("disabled").notNull(),
  quietHoursEnabled: tinyint("quietHoursEnabled").default(0).notNull(),
  quietHoursStart: int("quietHoursStart").default(22).notNull(), // 0-23 hour in user's local time
  quietHoursEnd: int("quietHoursEnd").default(8).notNull(),     // 0-23 hour in user's local time
  /**
   * Preferred link expiry for shareable fee-analytics links.
   * 0 = never expires, 1 = 1 day, 7 = 7 days, 30 = 30 days.
   * NULL means the user has not set a preference (UI falls back to 7).
   */
  linkExpiryDays: int("linkExpiryDays"),
  hmdaEmailFrequency: mysqlEnum("hmdaEmailFrequency", ["daily", "weekly", "off"]).default("off").notNull(),
  lastDigestSentAt: timestamp("lastDigestSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_digest_prefs_unique").on(t.userId, t.tenantId),
  index("idx_digest_prefs_tenantId").on(t.tenantId),
  index("idx_digest_prefs_frequency").on(t.digestFrequency),
]);
export type LenderNotificationDigestPref = typeof lenderNotificationDigestPrefs.$inferSelect;
export type InsertLenderNotificationDigestPref = typeof lenderNotificationDigestPrefs.$inferInsert;


// ── Email Delivery Events ────────────────────────────────────────────────────
// Tracks email delivery events (sent, opened, clicked, bounced, etc.)
export const emailDeliveryEvents = mysqlTable("email_delivery_events", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  campaignId: int("campaignId").references(() => emailCampaigns.id),
  emailId: varchar("emailId", { length: 255 }).notNull(), // External email service ID
  recipientEmail: varchar("recipientEmail", { length: 255 }).notNull(),
  eventType: mysqlEnum("eventType", ["sent", "delivered", "opened", "clicked", "bounced", "complained", "unsubscribed"]).notNull(),
  timestamp: timestamp("timestamp").notNull(),
  metadata: json("metadata"), // Additional event data (bounce reason, click URL, etc.)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_delivery_events_tenantId").on(t.tenantId),
  index("idx_delivery_events_campaignId").on(t.campaignId),
  index("idx_delivery_events_emailId").on(t.emailId),
  index("idx_delivery_events_eventType").on(t.eventType),
  index("idx_delivery_events_timestamp").on(t.timestamp),
]);
export type EmailDeliveryEvent = typeof emailDeliveryEvents.$inferSelect;
export type InsertEmailDeliveryEvent = typeof emailDeliveryEvents.$inferInsert;

// ── Email Campaigns ─────────────────────────────────────────────────────────
// Tracks email campaigns (digest emails, notifications, etc.)
export const emailCampaigns = mysqlTable("email_campaigns", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  campaignType: mysqlEnum("campaignType", ["digest", "notification", "reminder", "alert", "marketing"]).notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  sentCount: int("sentCount").default(0).notNull(),
  deliveredCount: int("deliveredCount").default(0).notNull(),
  bounceCount: int("bounceCount").default(0).notNull(),
  openCount: int("openCount").default(0).notNull(),
  clickCount: int("clickCount").default(0).notNull(),
  complaintCount: int("complaintCount").default(0).notNull(),
  unsubscribeCount: int("unsubscribeCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_campaigns_tenantId").on(t.tenantId),
  index("idx_campaigns_campaignType").on(t.campaignType),
  index("idx_campaigns_createdAt").on(t.createdAt),
]);
export type EmailCampaign = typeof emailCampaigns.$inferSelect;
export type InsertEmailCampaign = typeof emailCampaigns.$inferInsert;


// ── Performance Analytics ────────────────────────────────────────────────────
// Tracks officer performance metrics and analytics for predictive coaching
export const performanceAnalytics = mysqlTable("performance_analytics", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  officerId: int("officerId").notNull().references(() => users.id),
  metricType: mysqlEnum("metricType", ["approval_speed", "quality_score", "bonus_earned", "error_rate", "rework_count"]).notNull(),
  baseline: decimal("baseline", { precision: 10, scale: 2 }).notNull(),
  current: decimal("current", { precision: 10, scale: 2 }).notNull(),
  trend: decimal("trend", { precision: 5, scale: 2 }), // Percentage change
  interventionType: mysqlEnum("interventionType", ["training", "mentorship", "coaching", "process_review", "none"]).default("none"),
  interventionStatus: mysqlEnum("interventionStatus", ["recommended", "active", "completed", "declined"]).default("recommended"),
  predictedImprovement: decimal("predictedImprovement", { precision: 5, scale: 2 }), // Expected improvement percentage
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_analytics_tenantId").on(t.tenantId),
  index("idx_analytics_officerId").on(t.officerId),
  index("idx_analytics_metricType").on(t.metricType),
  index("idx_analytics_interventionStatus").on(t.interventionStatus),
  uniqueIndex("idx_analytics_unique").on(t.tenantId, t.officerId, t.metricType),
]);
export type PerformanceAnalytic = typeof performanceAnalytics.$inferSelect;
export type InsertPerformanceAnalytic = typeof performanceAnalytics.$inferInsert;

// ── Coaching Interventions ──────────────────────────────────────────────────
// Tracks coaching interventions recommended for officers
export const coachingInterventions = mysqlTable("coaching_interventions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  officerId: int("officerId").notNull().references(() => users.id),
  coachId: int("coachId").references(() => users.id), // Manager/coach assigned
  interventionType: mysqlEnum("interventionType", ["training", "mentorship", "coaching", "process_review"]).notNull(),
  recommendedTraining: varchar("recommendedTraining", { length: 255 }),
  expectedImprovement: decimal("expectedImprovement", { precision: 5, scale: 2 }), // Expected improvement percentage
  status: mysqlEnum("status", ["recommended", "accepted", "in_progress", "completed", "declined"]).default("recommended"),
  startDate: timestamp("startDate"),
  completionDate: timestamp("completionDate"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_interventions_tenantId").on(t.tenantId),
  index("idx_interventions_officerId").on(t.officerId),
  index("idx_interventions_coachId").on(t.coachId),
  index("idx_interventions_status").on(t.status),
]);
export type CoachingIntervention = typeof coachingInterventions.$inferSelect;
export type InsertCoachingIntervention = typeof coachingInterventions.$inferInsert;

// ── Mentorship Programs ─────────────────────────────────────────────────────
// Tracks mentorship relationships between officers
export const mentorshipPrograms = mysqlTable("mentorship_programs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  mentorId: int("mentorId").notNull().references(() => users.id),
  menteeId: int("menteeId").notNull().references(() => users.id),
  status: mysqlEnum("status", ["active", "completed", "paused", "cancelled"]).default("active"),
  focusArea: varchar("focusArea", { length: 255 }), // e.g., "Quality Improvement", "Speed Optimization"
  startDate: timestamp("startDate").defaultNow().notNull(),
  endDate: timestamp("endDate"),
  expectedDuration: int("expectedDuration"), // Days
  knowledgeTransferScore: decimal("knowledgeTransferScore", { precision: 5, scale: 2 }), // 0-100
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_mentorship_tenantId").on(t.tenantId),
  index("idx_mentorship_mentorId").on(t.mentorId),
  index("idx_mentorship_menteeId").on(t.menteeId),
  index("idx_mentorship_status").on(t.status),
  uniqueIndex("idx_mentorship_unique").on(t.tenantId, t.mentorId, t.menteeId),
]);
export type MentorshipProgram = typeof mentorshipPrograms.$inferSelect;
export type InsertMentorshipProgram = typeof mentorshipPrograms.$inferInsert;

// ── Mentorship Sessions ─────────────────────────────────────────────────────
// Tracks individual mentorship sessions
export const mentorshipSessions = mysqlTable("mentorship_sessions", {
  id: int("id").autoincrement().primaryKey(),
  programId: int("programId").notNull().references(() => mentorshipPrograms.id),
  sessionDate: timestamp("sessionDate").notNull(),
  duration: int("duration").notNull(), // Minutes
  topic: varchar("topic", { length: 255 }).notNull(),
  notes: text("notes"),
  knowledgeTransferScore: decimal("knowledgeTransferScore", { precision: 5, scale: 2 }), // 0-100
  // Reminder tracking: set to the timestamp when the 24-hour reminder was sent
  reminderSentAt: timestamp("reminderSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_sessions_programId").on(t.programId),
  index("idx_sessions_sessionDate").on(t.sessionDate),
]);
export type MentorshipSession = typeof mentorshipSessions.$inferSelect;
export type InsertMentorshipSession = typeof mentorshipSessions.$inferInsert;

// ── Mentorship Feedback ─────────────────────────────────────────────────────
// Tracks feedback on mentorship sessions
export const mentorshipFeedback = mysqlTable("mentorship_feedback", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull().references(() => mentorshipSessions.id),
  feedbackType: mysqlEnum("feedbackType", ["mentor_to_mentee", "mentee_to_mentor", "manager_review"]).notNull(),
  rating: int("rating").notNull(), // 1-5
  comments: text("comments"),
  createdBy: int("createdBy").notNull().references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_feedback_sessionId").on(t.sessionId),
  index("idx_feedback_feedbackType").on(t.feedbackType),
  index("idx_feedback_createdBy").on(t.createdBy),
]);
export type MentorshipFeedback = typeof mentorshipFeedback.$inferSelect;
export type InsertMentorshipFeedback = typeof mentorshipFeedback.$inferInsert;

// ── Bonus Payroll Batches ───────────────────────────────────────────────────
// Tracks bonus payroll batch processing
export const bonusPayrollBatches = mysqlTable("bonus_payroll_batches", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  batchDate: timestamp("batchDate").notNull(),
  totalAmount: decimal("totalAmount", { precision: 15, scale: 2 }).notNull(),
  totalTaxWithholding: decimal("totalTaxWithholding", { precision: 15, scale: 2 }).notNull(),
  totalNetAmount: decimal("totalNetAmount", { precision: 15, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["draft", "pending_approval", "approved", "processing", "completed", "failed"]).default("draft"),
  payrollIntegrationId: varchar("payrollIntegrationId", { length: 255 }), // Reference to external payroll system
  payrollProvider: mysqlEnum("payrollProvider", ["adp", "guidepoint", "bamboohr", "rippling", "manual"]).default("manual"),
  processedAt: timestamp("processedAt"),
  notes: text("notes"),
  createdBy: int("createdBy").notNull().references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_batches_tenantId").on(t.tenantId),
  index("idx_batches_batchDate").on(t.batchDate),
  index("idx_batches_status").on(t.status),
  index("idx_batches_payrollProvider").on(t.payrollProvider),
]);
export type BonusPayrollBatch = typeof bonusPayrollBatches.$inferSelect;
export type InsertBonusPayrollBatch = typeof bonusPayrollBatches.$inferInsert;

// ── Bonus Payroll Items ─────────────────────────────────────────────────────
// Individual bonus items in a payroll batch
export const bonusPayrollItems = mysqlTable("bonus_payroll_items", {
  id: int("id").autoincrement().primaryKey(),
  batchId: int("batchId").notNull().references(() => bonusPayrollBatches.id),
  officerId: int("officerId").notNull().references(() => users.id),
  bonusAmount: decimal("bonusAmount", { precision: 15, scale: 2 }).notNull(),
  federalTaxWithholding: decimal("federalTaxWithholding", { precision: 15, scale: 2 }).default("0"),
  stateTaxWithholding: decimal("stateTaxWithholding", { precision: 15, scale: 2 }).default("0"),
  ficaWithholding: decimal("ficaWithholding", { precision: 15, scale: 2 }).default("0"),
  totalTaxWithholding: decimal("totalTaxWithholding", { precision: 15, scale: 2 }).notNull(),
  netAmount: decimal("netAmount", { precision: 15, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "processing", "completed", "failed", "reversed"]).default("pending"),
  paymentMethod: mysqlEnum("paymentMethod", ["direct_deposit", "check", "wire_transfer"]).default("direct_deposit"),
  processedAt: timestamp("processedAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_items_batchId").on(t.batchId),
  index("idx_items_officerId").on(t.officerId),
  index("idx_items_status").on(t.status),
]);
export type BonusPayrollItem = typeof bonusPayrollItems.$inferSelect;
export type InsertBonusPayrollItem = typeof bonusPayrollItems.$inferInsert;

// ── W2 Tax Records ──────────────────────────────────────────────────────────
// Tracks W2 tax records for bonus payouts
export const w2TaxRecords = mysqlTable("w2_tax_records", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  officerId: int("officerId").notNull().references(() => users.id),
  taxYear: int("taxYear").notNull(),
  grossBonusAmount: decimal("grossBonusAmount", { precision: 15, scale: 2 }).notNull(),
  federalTaxWithheld: decimal("federalTaxWithheld", { precision: 15, scale: 2 }).notNull(),
  stateTaxWithheld: decimal("stateTaxWithheld", { precision: 15, scale: 2 }).notNull(),
  ficaWithheld: decimal("ficaWithheld", { precision: 15, scale: 2 }).notNull(),
  totalTaxWithheld: decimal("totalTaxWithheld", { precision: 15, scale: 2 }).notNull(),
  w2FormGenerated: boolean("w2FormGenerated").default(false),
  w2FiledDate: timestamp("w2FiledDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_w2_tenantId").on(t.tenantId),
  index("idx_w2_officerId").on(t.officerId),
  index("idx_w2_taxYear").on(t.taxYear),
  uniqueIndex("idx_w2_unique").on(t.tenantId, t.officerId, t.taxYear),
]);
export type W2TaxRecord = typeof w2TaxRecords.$inferSelect;
export type InsertW2TaxRecord = typeof w2TaxRecords.$inferInsert;


// ─────────────────────────────────────────────
// AI MODEL COMPARISON
// ─────────────────────────────────────────────

// Model Configurations - Register and track different AI model versions


// Model Scores - Score results per model for each borrower/deal


// Model Metrics - Performance metrics for each model (calculated periodically)


// Model Comparisons - Snapshots of model comparisons for analysis



// ─────────────────────────────────────────────
// ALERT THRESHOLDS & NOTIFICATIONS
// ─────────────────────────────────────────────

// Alert threshold configurations
export const alertThresholds = mysqlTable("alert_thresholds", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  
  // Cache hit rate threshold
  cacheHitRateMin: decimal("cacheHitRateMin", { precision: 5, scale: 2 }).default("80"), // Minimum acceptable hit rate (%)
  cacheHitRateEnabled: boolean("cacheHitRateEnabled").default(true),
  
  // Response time thresholds
  responseTimeP95Max: int("responseTimeP95Max").default(500), // Maximum acceptable P95 response time (ms)
  responseTimeP99Max: int("responseTimeP99Max").default(1000), // Maximum acceptable P99 response time (ms)
  responseTimeEnabled: boolean("responseTimeEnabled").default(true),
  
  // Slow request threshold
  slowRequestsMax: int("slowRequestsMax").default(10), // Maximum acceptable slow requests per period
  slowRequestsEnabled: boolean("slowRequestsEnabled").default(true),
  
  // Alert frequency (to prevent alert spam)
  alertCooldownMinutes: int("alertCooldownMinutes").default(60), // Minimum minutes between alerts of same type
  
  // Notification settings
  emailRecipients: text("emailRecipients").notNull(), // Comma-separated email addresses
  enableEmailNotifications: boolean("enableEmailNotifications").default(true),
  
  // Metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_alert_thresholds_tenantId").on(t.tenantId),
]);

export type AlertThreshold = typeof alertThresholds.$inferSelect;
export type InsertAlertThreshold = typeof alertThresholds.$inferInsert;

// Alert history/log


// Alert notification history


// Alert suppression rules (temporarily disable alerts)



// ─────────────────────────────────────────────
// HELP ANALYTICS
// ─────────────────────────────────────────────
export const helpAnalytics = mysqlTable("help_analytics", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  
  // Help section information
  pageId: varchar("pageId", { length: 100 }).notNull(), // e.g., "dashboard", "leads", "deals"
  helpSectionId: varchar("helpSectionId", { length: 100 }).notNull(), // e.g., "default", "admin", "compliance"
  
  // Event tracking
  eventType: mysqlEnum("eventType", ["view", "expand", "click", "close", "search"]).notNull(),
  
  // Engagement metrics
  timeSpent: int("timeSpent").default(0), // seconds
  searchQuery: varchar("searchQuery", { length: 255 }),
  
  // Metadata
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_help_analytics_tenantId").on(t.tenantId),
  index("idx_help_analytics_userId").on(t.userId),
  index("idx_help_analytics_pageId").on(t.pageId),
  index("idx_help_analytics_eventType").on(t.eventType),
  index("idx_help_analytics_createdAt").on(t.createdAt),
]);

export type HelpAnalytic = typeof helpAnalytics.$inferSelect;
export type InsertHelpAnalytic = typeof helpAnalytics.$inferInsert;

// ─────────────────────────────────────────────
// HELP CONTENT MANAGEMENT
// ─────────────────────────────────────────────
export const helpContentManagement = mysqlTable("help_content_management", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  
  // Template identification
  templateId: varchar("templateId", { length: 100 }).notNull(), // e.g., "default", "admin", "compliance"
  pageId: varchar("pageId", { length: 100 }).notNull(), // e.g., "dashboard", "leads", "deals"
  
  // Content
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  tips: json("tips").$type<string[]>().default([]), // Array of tip strings
  shortcuts: json("shortcuts").$type<Array<{ key: string; description: string }>>().default([]),
  relatedResources: json("relatedResources").$type<Array<{ title: string; url: string; type: string }>>().default([]),
  
  // Media
  videoUrl: varchar("videoUrl", { length: 500 }),
  videoTitle: varchar("videoTitle", { length: 255 }),
  documentationUrl: varchar("documentationUrl", { length: 500 }),
  
  // Status
  isActive: boolean("isActive").default(true).notNull(),
  
  // Metadata
  createdBy: int("createdBy").references(() => users.id),
  updatedBy: int("updatedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_help_content_tenantId").on(t.tenantId),
  index("idx_help_content_templateId").on(t.templateId),
  index("idx_help_content_pageId").on(t.pageId),
  index("idx_help_content_isActive").on(t.isActive),
]);

export type HelpContentManagement = typeof helpContentManagement.$inferSelect;
export type InsertHelpContentManagement = typeof helpContentManagement.$inferInsert;

// ─────────────────────────────────────────────
// COPILOT USAGE ANALYTICS
// ─────────────────────────────────────────────


// ─────────────────────────────────────────────
// CUSTOM PROMPT LIBRARY
// ─────────────────────────────────────────────
export const customPromptLibrary = mysqlTable("custom_prompt_library", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  createdBy: int("createdBy").notNull().references(() => users.id),
  
  // Prompt information
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  promptText: text("promptText").notNull(),
  
  // Categorization
  category: varchar("category", { length: 100 }).notNull(), // e.g., "collection", "underwriting", "risk"
  contextType: mysqlEnum("contextType", ["loan", "deal", "lead", "collection", "bulk"]).notNull(),
  
  // Sharing and visibility
  isPublic: boolean("isPublic").default(false).notNull(), // Shared with team
  usageCount: int("usageCount").default(0).notNull(),
  averageRating: decimal("averageRating", { precision: 3, scale: 2 }).default("0"),
  
  // Metadata
  tags: json("tags").$type<string[]>().default([]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_prompt_library_tenantId").on(t.tenantId),
  index("idx_prompt_library_createdBy").on(t.createdBy),
  index("idx_prompt_library_category").on(t.category),
  index("idx_prompt_library_contextType").on(t.contextType),
  index("idx_prompt_library_isPublic").on(t.isPublic),
]);

export type CustomPromptLibrary = typeof customPromptLibrary.$inferSelect;
export type InsertCustomPromptLibrary = typeof customPromptLibrary.$inferInsert;


// ─────────────────────────────────────────────
// DEAL STRUCTURING AUDIT TRAIL
// ─────────────────────────────────────────────
export const dealStructuringAuditTrail = mysqlTable("deal_structuring_audit_trail", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  userId: int("userId").notNull().references(() => users.id),
  
  // Structure changes
  changeType: mysqlEnum("changeType", ["principal_modified", "rate_modified", "term_modified", "structure_applied", "recommendation_viewed"]).notNull(),
  previousValue: json("previousValue"), // Previous structure parameters
  newValue: json("newValue"), // New structure parameters
  
  // AI recommendation context
  recommendationType: varchar("recommendationType", { length: 100 }), // e.g., "conservative", "mezzanine", "extended_term"
  approvalOddsImprovement: decimal("approvalOddsImprovement", { precision: 5, scale: 2 }), // Percentage improvement
  
  // Metadata
  reason: text("reason"), // Why the change was made
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_structuring_audit_tenantId").on(t.tenantId),
  index("idx_structuring_audit_dealId").on(t.dealId),
  index("idx_structuring_audit_userId").on(t.userId),
  index("idx_structuring_audit_changeType").on(t.changeType),
  index("idx_structuring_audit_createdAt").on(t.createdAt),
]);

export type DealStructuringAuditTrail = typeof dealStructuringAuditTrail.$inferSelect;
export type InsertDealStructuringAuditTrail = typeof dealStructuringAuditTrail.$inferInsert;

// ─────────────────────────────────────────────
// ONBOARDING ANALYTICS STATS
// ─────────────────────────────────────────────
export const onboardingStats = mysqlTable("onboarding_stats", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  tourName: varchar("tourName", { length: 100 }).notNull(),
  sessionsStarted: int("sessionsStarted").default(0).notNull(),
  sessionsCompleted: int("sessionsCompleted").default(0).notNull(),
  sessionsSkipped: int("sessionsSkipped").default(0).notNull(),
  stepDropOff: json("stepDropOff"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_onboarding_stats_tenantId").on(t.tenantId),
  index("idx_onboarding_stats_userId").on(t.userId),
  index("idx_onboarding_stats_tourName").on(t.tourName),
  index("idx_onboarding_stats_createdAt").on(t.createdAt),
]);
export type OnboardingStats = typeof onboardingStats.$inferSelect;
export type InsertOnboardingStats = typeof onboardingStats.$inferInsert;

// ─────────────────────────────────────────────
// COPILOT CONVERSATION PERSISTENCE
// ─────────────────────────────────────────────
export const copilotConversations = mysqlTable("copilot_conversations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  /** The entity this conversation is about: 'loan' | 'deal' */
  contextType: varchar("contextType", { length: 20 }).notNull().default("loan"),
  /** ID of the loan or deal */
  contextId: int("contextId").notNull(),
  /** Full message history as JSON array of {role, content} objects */
  messages: json("messages").notNull().$type<Array<{ role: string; content: string }>>(),
  /** Total number of user turns in the conversation */
  turnCount: int("turnCount").notNull().default(0),
  /** Whether this conversation is visible to all team members in the same tenant */
  sharedWithTenant: boolean("sharedWithTenant").notNull().default(false),
  /** User who last toggled sharing on (for attribution in shared view) */
  sharedByUserId: int("sharedByUserId").references(() => users.id),
  /** Timestamp when sharing was last toggled on */
  sharedAt: timestamp("sharedAt"),
  /** User-defined tags for filtering/search, max 3, e.g. ['payment-plan', 'legal-hold', 'settled'] */
  tags: json("tags").$type<string[]>().default([]),
  /** LLM-generated or user-set title for the conversation */
  title: varchar("title", { length: 120 }).default("Untitled Conversation"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  /** Optional expiry timestamp — when set, the conversation auto-unshares at this time */
  sharedUntil: timestamp("sharedUntil"),
  /** When true, this conversation is pinned to the top of the list for the owner */
  isPinned: boolean("isPinned").notNull().default(false),
}, (t) => [
  index("idx_copilot_conv_tenantId").on(t.tenantId),
  index("idx_copilot_conv_userId").on(t.userId),
  index("idx_copilot_conv_contextType_contextId").on(t.contextType, t.contextId),
  index("idx_copilot_conv_updatedAt").on(t.updatedAt),
]);
export type CopilotConversation = typeof copilotConversations.$inferSelect;
export type InsertCopilotConversation = typeof copilotConversations.$inferInsert;

// ─────────────────────────────────────────────
// COPILOT EXPORT LOGS
// ─────────────────────────────────────────────
export const copilotExportLogs = mysqlTable("copilot_export_logs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  conversationId: int("conversationId").notNull().references(() => copilotConversations.id),
  /** The loan or deal ID the conversation is about */
  contextId: int("contextId").notNull(),
  contextType: varchar("contextType", { length: 20 }).notNull().default("loan"),
  /** Filename of the exported PDF */
  filename: varchar("filename", { length: 255 }).notNull(),
  /** Number of turns in the exported conversation */
  turnCount: int("turnCount").notNull().default(0),
  exportedAt: timestamp("exportedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_copilot_export_tenantId").on(t.tenantId),
  index("idx_copilot_export_userId").on(t.userId),
  index("idx_copilot_export_conversationId").on(t.conversationId),
  index("idx_copilot_export_exportedAt").on(t.exportedAt),
]);
export type CopilotExportLog = typeof copilotExportLogs.$inferSelect;
export type InsertCopilotExportLog = typeof copilotExportLogs.$inferInsert;


// ─── Webhook Events Log ───────────────────────────────────────────────────────
// Stores verified incoming webhook events (e.g. Dropbox Sign) for audit/debug.
export const webhookEvents = mysqlTable("webhook_events", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").references(() => tenants.id),
  provider: varchar("provider", { length: 50 }).notNull().default("dropbox_sign"),
  eventType: varchar("eventType", { length: 100 }).notNull(),
  envelopeId: varchar("envelopeId", { length: 255 }),
  dealId: int("dealId"),
  scoreDelta: int("scoreDelta"),
  signatureStatus: mysqlEnum("signatureStatus", ["verified", "missing", "invalid", "skipped"]).default("skipped"),
  retryCount: int("retryCount").default(0).notNull(),
  payload: json("payload"),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_webhook_events_tenantId").on(t.tenantId),
  index("idx_webhook_events_provider").on(t.provider),
  index("idx_webhook_events_receivedAt").on(t.receivedAt),
]);
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type InsertWebhookEvent = typeof webhookEvents.$inferInsert;

// ─── Investor Statement History ───────────────────────────────────────────────
// Persists each generated PDF statement so investors can re-download past statements.
export const investorStatementHistory = mysqlTable("investor_statement_history", {
  id: int("id").autoincrement().primaryKey(),
  investorId: int("investorId").notNull().references(() => investors.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  /** ISO date string for the statement period start */
  fromDate: varchar("fromDate", { length: 32 }).notNull(),
  /** ISO date string for the statement period end */
  toDate: varchar("toDate", { length: 32 }).notNull(),
  /** Public S3 URL to the generated PDF */
  s3Url: text("s3Url").notNull(),
  /** S3 key for the file */
  s3Key: varchar("s3Key", { length: 512 }).notNull(),
  /** Original filename suggested for download */
  filename: varchar("filename", { length: 255 }).notNull(),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_stmt_history_investorId").on(t.investorId),
  index("idx_stmt_history_tenantId").on(t.tenantId),
  index("idx_stmt_history_generatedAt").on(t.generatedAt),
]);
export type InvestorStatementHistory = typeof investorStatementHistory.$inferSelect;
export type InsertInvestorStatementHistory = typeof investorStatementHistory.$inferInsert;

// ─── Bulk Statement Jobs ───────────────────────────────────────────────────────
// Tracks background bulk-statement-generation jobs so the UI can poll for progress.
export const bulkStatementJobs = mysqlTable("bulk_statement_jobs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fromDate: varchar("fromDate", { length: 32 }).notNull(),
  toDate: varchar("toDate", { length: 32 }).notNull(),
  total: int("total").notNull().default(0),
  succeeded: int("succeeded").notNull().default(0),
  failed: int("failed").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  errors: json("errors").$type<string[]>(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
}, (t) => [
  index("idx_bulk_stmt_jobs_tenantId").on(t.tenantId),
  index("idx_bulk_stmt_jobs_status").on(t.status),
]);
export type BulkStatementJob = typeof bulkStatementJobs.$inferSelect;
export type InsertBulkStatementJob = typeof bulkStatementJobs.$inferInsert;

// ─── Borrower Portal: Borrower-Initiated Document Submissions ─────────────────
// Tracks documents proactively submitted by borrowers (not in response to a lender request).
export const borrowerSubmittedDocs = mysqlTable("borrower_submitted_docs", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull(),
  tenantId: int("tenantId").notNull(),
  documentType: varchar("documentType", { length: 100 }).notNull(), // e.g. "insurance", "tax_return", "bank_statement", "other"
  documentName: varchar("documentName", { length: 300 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  fileName: varchar("fileName", { length: 300 }).notNull(),
  fileMimeType: varchar("fileMimeType", { length: 100 }).notNull(),
  fileSize: int("fileSize").notNull(),
  status: mysqlEnum("status", ["submitted", "under_review", "accepted", "rejected"]).default("submitted").notNull(),
  reviewNote: text("reviewNote"),
  reviewedAt: timestamp("reviewedAt"),
  expiresAt: bigint("expiresAt", { mode: "number" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_borrower_submitted_docs_loanId").on(t.loanId),
  index("idx_borrower_submitted_docs_tenantId").on(t.tenantId),
]);
export type BorrowerSubmittedDoc = typeof borrowerSubmittedDocs.$inferSelect;
export type InsertBorrowerSubmittedDoc = typeof borrowerSubmittedDocs.$inferInsert;

// ─── Loan Modification Workflow ───────────────────────────────────────────────
// Tracks formal modification requests (rate change, term extension, principal
// adjustment, forbearance, other) with a full approval workflow and PDF generation.
export const loanModifications = mysqlTable("loan_modifications", {
  id: varchar("id", { length: 36 }).primaryKey(),
  loanId: varchar("loanId", { length: 36 }).notNull(),
  tenantId: varchar("tenantId", { length: 36 }).notNull(),
  modType: mysqlEnum("modificationType", [
    "rate_change",
    "term_extension",
    "payment_modification",
    "forbearance",
    "deferment",
    "refinance",
    "restructure",
  ]).notNull(),
  status: mysqlEnum("status", [
    "draft",
    "pending_approval",
    "approved",
    "rejected",
    "active",
    "completed",
    "cancelled",
  ]).default("draft").notNull(),
  fieldName: varchar("fieldName", { length: 100 }).notNull().default(""),
  oldValue: text("oldValue"),
  newValue: text("newValue"),
  effectiveDate: date("effectiveDate").notNull(),
  forbearanceEndDate: timestamp("forbearanceEndDate"),
  reason: text("reason"),
  requestedBy: varchar("requestedBy", { length: 255 }).notNull().default(""),
  approvedBy: varchar("approvedBy", { length: 255 }),
  approvedAt: timestamp("approvedAt"),
  rejectionReason: text("rejectionReason"),
  expiresAt: timestamp("expiresAt"),
  autoRejectedAt: timestamp("autoRejectedAt"),
  pdfUrl: text("pdfUrl"),
  pdfGeneratedAt: timestamp("pdfGeneratedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_loan_modifications_loanId").on(t.loanId),
  index("idx_loan_modifications_tenantId").on(t.tenantId),
  index("idx_loan_modifications_status").on(t.status),
]);
export type LoanModification = typeof loanModifications.$inferSelect;
export type InsertLoanModification = typeof loanModifications.$inferInsert;

// ─── Modification History Ledger ─────────────────────────────────────────────
// Immutable audit trail of every field change applied to a loan via a modification.
export const modificationHistory = mysqlTable("modification_history", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull(),
  modificationId: varchar("modificationId", { length: 36 }).notNull(),
  tenantId: int("tenantId").notNull(),
  fieldName: varchar("fieldName", { length: 100 }).notNull(),
  oldValue: text("oldValue").notNull(),
  newValue: text("newValue").notNull(),
  changedBy: varchar("changedBy", { length: 255 }).notNull(),
  changedAt: timestamp("changedAt").defaultNow().notNull(),
  notes: text("notes"),
}, (t) => [
  index("idx_mod_history_loanId").on(t.loanId),
  index("idx_mod_history_modificationId").on(t.modificationId),
  index("idx_mod_history_tenantId").on(t.tenantId),
]);
export type ModificationHistory = typeof modificationHistory.$inferSelect;
export type InsertModificationHistory = typeof modificationHistory.$inferInsert;

// ─────────────────────────────────────────────────────────────────────────────
// NATIVE E-SIGNATURE (Sprint 1)
// In-app signature capture, signing ceremony, certificate of completion
// ─────────────────────────────────────────────────────────────────────────────

export const nativeEnvelopes = mysqlTable("native_envelopes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").references(() => deals.id),
  loanId: int("loanId").references(() => loans.id),
  title: varchar("title", { length: 500 }).notNull(),
  message: text("message"),
  status: mysqlEnum("status", ["draft", "sent", "in_progress", "completed", "voided", "expired"])
    .default("draft").notNull(),
  routingMode: mysqlEnum("routingMode", ["all_at_once", "sequential"])
    .default("all_at_once").notNull(),
  signingToken: varchar("signingToken", { length: 128 }).notNull(),
  certificateUrl: text("certificateUrl"),
  documentUrls: json("documentUrls").notNull().$type<Array<{ name: string; s3Key?: string; url: string }>>(),
  sentAt: timestamp("sentAt"),
  expiresAt: timestamp("expiresAt"),
  completedAt: timestamp("completedAt"),
  voidedAt: timestamp("voidedAt"),
  voidReason: text("voidReason"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_native_env_tenantId").on(t.tenantId),
  index("idx_native_env_dealId").on(t.dealId),
  index("idx_native_env_loanId").on(t.loanId),
  index("idx_native_env_status").on(t.status),
  index("idx_native_env_token").on(t.signingToken),
]);
export type NativeEnvelope = typeof nativeEnvelopes.$inferSelect;
export type InsertNativeEnvelope = typeof nativeEnvelopes.$inferInsert;

export const nativeSigners = mysqlTable("native_signers", {
  id: int("id").autoincrement().primaryKey(),
  envelopeId: int("envelopeId").notNull().references(() => nativeEnvelopes.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phoneNumber: varchar("phoneNumber", { length: 30 }),
  role: varchar("role", { length: 100 }).default("signer").notNull(),
  signingOrder: int("signingOrder").default(1).notNull(),
  status: mysqlEnum("status", ["pending", "sent", "viewed", "signed", "declined"])
    .default("pending").notNull(),
  signerToken: varchar("signerToken", { length: 128 }).notNull(),
  signatureDataUrl: text("signatureDataUrl"),
  initialsDataUrl: text("initialsDataUrl"),
  lastReminderAt: timestamp("lastReminderAt"),
  signedAt: timestamp("signedAt"),
  declinedAt: timestamp("declinedAt"),
  declineReason: text("declineReason"),
  verificationMethod: mysqlEnum("verificationMethod", ["none", "email_otp", "sms_otp"])
    .default("none").notNull(),
  otpCode: varchar("otpCode", { length: 10 }),
  otpExpiresAt: timestamp("otpExpiresAt"),
  otpAttempts: int("otpAttempts").default(0).notNull(),
  otpLockedUntil: timestamp("otpLockedUntil"),
  otpResendAfter: timestamp("otpResendAfter"),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_native_signer_envelopeId").on(t.envelopeId),
  index("idx_native_signer_tenantId").on(t.tenantId),
  index("idx_native_signer_token").on(t.signerToken),
  index("idx_native_signer_status").on(t.status),
]);
export type NativeSigner = typeof nativeSigners.$inferSelect;
export type InsertNativeSigner = typeof nativeSigners.$inferInsert;

export const nativeSignatureFields = mysqlTable("native_signature_fields", {
  id: int("id").autoincrement().primaryKey(),
  envelopeId: int("envelopeId").notNull().references(() => nativeEnvelopes.id),
  signerId: int("signerId").references(() => nativeSigners.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fieldType: mysqlEnum("fieldType", ["signature", "initials", "date", "text", "checkbox"]).notNull(),
  pageNumber: int("pageNumber").default(1).notNull(),
  xPos: decimal("xPos", { precision: 7, scale: 4 }).notNull(),
  yPos: decimal("yPos", { precision: 7, scale: 4 }).notNull(),
  width: decimal("width", { precision: 7, scale: 4 }).notNull(),
  height: decimal("height", { precision: 7, scale: 4 }).notNull(),
  value: text("value"),
  required: boolean("required").default(true).notNull(),
  label: varchar("label", { length: 255 }),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_native_field_envelopeId").on(t.envelopeId),
  index("idx_native_field_signerId").on(t.signerId),
  index("idx_native_field_tenantId").on(t.tenantId),
]);
export type NativeSignatureField = typeof nativeSignatureFields.$inferSelect;
export type InsertNativeSignatureField = typeof nativeSignatureFields.$inferInsert;

export const nativeAuditEvents = mysqlTable("native_audit_events", {
  id: int("id").autoincrement().primaryKey(),
  envelopeId: int("envelopeId").notNull().references(() => nativeEnvelopes.id),
  signerId: int("signerId").references(() => nativeSigners.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  eventType: mysqlEnum("eventType", [
    "envelope_created", "envelope_sent", "signer_viewed", "signer_signed",
    "signer_declined", "field_completed", "envelope_completed",
    "envelope_voided", "certificate_generated", "audit_trail_exported",
    "reminder_sent", "document_uploaded", "signer_added", "envelope_expired",
    "otp_sent", "otp_verified", "otp_failed",
  ]).notNull(),
  description: text("description"),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: text("userAgent"),
  metadata: json("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_native_audit_envelopeId").on(t.envelopeId),
  index("idx_native_audit_tenantId").on(t.tenantId),
  index("idx_native_audit_signerId").on(t.signerId),
]);
export type NativeAuditEvent = typeof nativeAuditEvents.$inferSelect;
export type InsertNativeAuditEvent = typeof nativeAuditEvents.$inferInsert;

// ─── Envelope Templates ───────────────────────────────────────────────────────
export const envelopeTemplates = mysqlTable("envelope_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  signerRoles: json("signerRoles").$type<Array<{ role: string; label: string }>>(),
  sourceEnvelopeId: int("sourceEnvelopeId").references(() => nativeEnvelopes.id),
  createdBy: int("createdBy").references(() => users.id),
  usageCount: int("usageCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_env_tmpl_tenantId").on(t.tenantId),
  index("idx_env_tmpl_createdBy").on(t.createdBy),
]);
export type EnvelopeTemplate = typeof envelopeTemplates.$inferSelect;
export type InsertEnvelopeTemplate = typeof envelopeTemplates.$inferInsert;

export const envelopeTemplateFields = mysqlTable("envelope_template_fields", {
  id: int("id").autoincrement().primaryKey(),
  templateId: int("templateId").notNull().references(() => envelopeTemplates.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fieldType: mysqlEnum("fieldType", ["signature", "initials", "date", "text"]).notNull(),
  signerRole: varchar("signerRole", { length: 100 }).notNull(),
  pageNumber: int("pageNumber").default(1).notNull(),
  xPos: decimal("xPos", { precision: 8, scale: 4 }).notNull(),
  yPos: decimal("yPos", { precision: 8, scale: 4 }).notNull(),
  width: decimal("width", { precision: 8, scale: 4 }),
  height: decimal("height", { precision: 8, scale: 4 }),
  documentIndex: int("documentIndex").default(0).notNull(),
  label: varchar("label", { length: 255 }),
  required: boolean("required").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_env_tmpl_field_templateId").on(t.templateId),
  index("idx_env_tmpl_field_tenantId").on(t.tenantId),
]);
export type EnvelopeTemplateField = typeof envelopeTemplateFields.$inferSelect;
export type InsertEnvelopeTemplateField = typeof envelopeTemplateFields.$inferInsert;

// ─── FIRE Submissions ──────────────────────────────────────────────────────────
export const fireSubmissions = mysqlTable("fire_submissions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  taxYear: int("taxYear").notNull(),
  formType: mysqlEnum("formType", ["1098", "1099-INT"]).notNull(),
  // Submission metadata
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "rejected", "acknowledged"]).default("pending").notNull(),
  confirmationNumber: varchar("confirmationNumber", { length: 50 }),
  rejectionReason: text("rejectionReason"),
  acknowledgedAt: timestamp("acknowledgedAt"),
  // Export details
  recordCount: int("recordCount").notNull(),
  isTest: boolean("isTest").default(false).notNull(),
  transmitterTin: varchar("transmitterTin", { length: 9 }).notNull(),
  transmitterName: varchar("transmitterName", { length: 255 }).notNull(),
  filename: varchar("filename", { length: 255 }).notNull(),
  // Audit
  exportedBy: int("exportedBy").references(() => users.id),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_fire_sub_tenantId").on(t.tenantId),
  index("idx_fire_sub_taxYear").on(t.taxYear),
  index("idx_fire_sub_formType").on(t.formType),
  index("idx_fire_sub_status").on(t.status),
  index("idx_fire_sub_exportedBy").on(t.exportedBy),
]);
export type FireSubmission = typeof fireSubmissions.$inferSelect;
export type InsertFireSubmission = typeof fireSubmissions.$inferInsert;

// ── Payroll Webhook Log ─────────────────────────────────────────────────────
// Records inbound webhook events from external payroll providers (ADP, Gusto, etc.)
// Used to auto-complete batches and provide an audit trail of provider callbacks.
export const payrollWebhookLog = mysqlTable("payroll_webhook_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  batchId: int("batchId").references(() => bonusPayrollBatches.id),
  provider: mysqlEnum("provider", ["adp", "guidepoint", "bamboohr", "rippling", "manual"]).notNull(),
  externalTransactionId: varchar("externalTransactionId", { length: 255 }),
  eventType: varchar("eventType", { length: 100 }).notNull(), // e.g. "batch.completed", "batch.failed"
  status: mysqlEnum("status", ["received", "processed", "failed", "pending"]).default("received").notNull(),
  payload: text("payload"), // Raw JSON payload from provider
  errorMessage: text("errorMessage"),
  processedAt: timestamp("processedAt"),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
  retryCount: int("retryCount").default(0).notNull(),
  lastRetriedAt: timestamp("lastRetriedAt"),
}, (t) => [
  index("idx_pwl_tenantId").on(t.tenantId),
  index("idx_pwl_batchId").on(t.batchId),
  index("idx_pwl_provider").on(t.provider),
  index("idx_pwl_receivedAt").on(t.receivedAt),
]);
export type PayrollWebhookLog = typeof payrollWebhookLog.$inferSelect;
export type InsertPayrollWebhookLog = typeof payrollWebhookLog.$inferInsert;

// ── Payroll Webhook Secrets ─────────────────────────────────────────────────
// Stores per-provider HMAC-SHA256 secrets for validating inbound webhook
// X-Signature headers. When a secret is active for a provider, any webhook
// request without a valid signature is rejected with 401.
export const payrollWebhookSecrets = mysqlTable("payroll_webhook_secrets", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  provider: mysqlEnum("provider", ["adp", "guidepoint", "bamboohr", "rippling", "manual"]).notNull(),
  // Raw secret stored server-side only; never returned to the client
  secret: varchar("secret", { length: 512 }).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  description: varchar("description", { length: 255 }),
  lastUsedAt: timestamp("lastUsedAt"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_pws_tenantId").on(t.tenantId),
  index("idx_pws_provider").on(t.provider),
  uniqueIndex("uq_pws_tenant_provider").on(t.tenantId, t.provider),
]);
export type PayrollWebhookSecret = typeof payrollWebhookSecrets.$inferSelect;
export type InsertPayrollWebhookSecret = typeof payrollWebhookSecrets.$inferInsert;

// ── Lead Intake Forms ───────────────────────────────────────────────────────
// Sprint 75: Configurable application intake form builder.
// Lenders can create branded forms that feed directly into the Leads pipeline.
export const leadIntakeForms = mysqlTable("lead_intake_forms", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull(),
  description: text("description"),
  isPublished: boolean("isPublished").default(false).notNull(),
  submitButtonLabel: varchar("submitButtonLabel", { length: 100 }).default("Submit Application"),
  successMessage: text("successMessage"),
  // Sprint 77: publicToken — unique shareable token for the public embed URL
  // Borrowers access the form at /forms/:publicToken without logging in
  publicToken: varchar("publicToken", { length: 64 }),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_lif_tenantId").on(t.tenantId),
  uniqueIndex("uq_lif_tenant_slug").on(t.tenantId, t.slug),
  uniqueIndex("uq_lif_publicToken").on(t.publicToken),
]);
export type LeadIntakeForm = typeof leadIntakeForms.$inferSelect;
export type InsertLeadIntakeForm = typeof leadIntakeForms.$inferInsert;

// ── Lead Intake Form Fields ─────────────────────────────────────────────────
// Each row represents one field in a lead_intake_forms form.
// fieldType drives the rendered input; options is a JSON array for select/radio.
export const leadIntakeFormFields = mysqlTable("lead_intake_form_fields", {
  id: int("id").autoincrement().primaryKey(),
  formId: int("formId").notNull().references(() => leadIntakeForms.id, { onDelete: "cascade" }),
  fieldType: mysqlEnum("fieldType", [
    "text", "email", "phone", "number",
    "select", "textarea", "checkbox", "date",
  ]).notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  placeholder: varchar("placeholder", { length: 255 }),
  helpText: varchar("helpText", { length: 500 }),
  required: boolean("required").default(false).notNull(),
  options: text("options"), // JSON array of strings for select/radio
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_liff_formId").on(t.formId),
  index("idx_liff_sortOrder").on(t.sortOrder),
]);
export type LeadIntakeFormField = typeof leadIntakeFormFields.$inferSelect;
export type InsertLeadIntakeFormField = typeof leadIntakeFormFields.$inferInsert;

// ─── Intake Form Submissions (Sprint 80) ──────────────────────────────────────
// Each row stores the raw answers submitted via the public intake form embed URL.
// This gives loan officers a full audit trail of what the borrower originally entered.
export const intakeFormSubmissions = mysqlTable("intake_form_submissions", {
  id: int("id").autoincrement().primaryKey(),
  formId: int("formId").notNull().references(() => leadIntakeForms.id, { onDelete: "cascade" }),
  leadId: int("leadId").references(() => leads.id, { onDelete: "set null" }),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  // answers: map of fieldId (string) → submitted value
  answers: json("answers").$type<Record<string, string>>().notNull(),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
  // Sprint 85: reviewedAt — null = unreviewed; set when a loan officer opens the submission
  reviewedAt: timestamp("reviewedAt"),
}, (t) => [
  index("idx_ifs_formId").on(t.formId),
  index("idx_ifs_leadId").on(t.leadId),
  index("idx_ifs_tenantId").on(t.tenantId),
]);
export type IntakeFormSubmission = typeof intakeFormSubmissions.$inferSelect;
export type InsertIntakeFormSubmission = typeof intakeFormSubmissions.$inferInsert;

// ─── Intake Form Export Schedules (Sprint 88) ─────────────────────────────────
// Each row configures a recurring CSV export for a given intake form.
// The cron job checks this table hourly and fires notifyOwner when the cadence matches.
export const intakeFormExportSchedules = mysqlTable("intake_form_export_schedules", {
  id: int("id").autoincrement().primaryKey(),
  formId: int("formId").notNull().references(() => leadIntakeForms.id, { onDelete: "cascade" }),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  // cadence: "daily" fires every day at 07:00 UTC; "weekly" fires every Monday at 07:00 UTC
  cadence: varchar("cadence", { length: 16 }).notNull().default("weekly"),
  // lastRunAt: updated by the cron after each successful delivery to prevent double-sends
  lastRunAt: timestamp("lastRunAt"),
  // Sprint 94: paused flag — cron skips rows where paused = true
  paused: boolean("paused").notNull().default(false),
  // Sprint 96: pauseUntil — when set, cron auto-resumes the schedule after this timestamp
  pauseUntil: timestamp("pauseUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_ifes_formId").on(t.formId),
  index("idx_ifes_tenantId").on(t.tenantId),
]);
export type IntakeFormExportSchedule = typeof intakeFormExportSchedules.$inferSelect;
export type InsertIntakeFormExportSchedule = typeof intakeFormExportSchedules.$inferInsert;

// ─── Underwriting Policies (Sprint 124) ───────────────────────────────────────
// Each row is a named policy with a JSON rules array and pass/fail thresholds.
// The evaluate procedure runs a deal's metrics against the active policy and
// persists the result to underwriting_evaluations.
// underwriting_evaluations fields: dealId, ruleResults, outcome (approve/conditional/decline)
export const underwritingPolicies = mysqlTable("underwriting_policies", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  // JSON array of policy rules: [{id, field, operator, value, hardStop, label}]
  rules: json("rules").$type<Array<{
    id: string;
    field: string;
    operator: string;
    value: string | number | string[];
    hardStop: boolean;
    label?: string;
  }>>().notNull(),
  // Pass threshold (0-100 score percent) — deals above this are approved
  approveThreshold: int("approveThreshold").notNull().default(80),
  // Conditional threshold — deals between conditional and approve are conditional
  conditionalThreshold: int("conditionalThreshold").notNull().default(60),
  isActive: boolean("isActive").notNull().default(true),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_uw_policies_tenantId").on(t.tenantId),
  index("idx_uw_policies_isActive").on(t.isActive),
]);
export type UnderwritingPolicy = typeof underwritingPolicies.$inferSelect;
export type InsertUnderwritingPolicy = typeof underwritingPolicies.$inferInsert;

// ─── Underwriting Evaluations (Sprint 124) ────────────────────────────────────
// Persisted result of running a deal through an underwriting policy.
// One row per evaluation run — multiple runs per deal are allowed.
export const underwritingEvaluations = mysqlTable("underwriting_evaluations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  policyId: int("policyId").references(() => underwritingPolicies.id),
  // Outcome of the evaluation
  outcome: mysqlEnum("outcome", ["approve", "conditional", "decline"]).notNull(),
  // Numeric score (0-100 percent)
  scorePercent: decimal("scorePercent", { precision: 5, scale: 2 }),
  // Whether a hard-stop rule was triggered
  hardStopTriggered: boolean("hardStopTriggered").notNull().default(false),
  hardStopReason: text("hardStopReason"),
  // Per-rule results: [{field, label, value, passed, hardStop}]
  ruleResults: json("ruleResults").$type<Array<{
    field: string;
    label: string;
    value: unknown;
    passed: boolean;
    hardStop: boolean;
  }>>(),
  // Snapshot of deal metrics used for this evaluation
  inputSnapshot: json("inputSnapshot").$type<Record<string, unknown>>(),
  // FICO and KYC status injected at evaluation time (Sprint 128)
  ficoScore: int("ficoScore"),
  kycStatus: varchar("kycStatus", { length: 50 }),
  runBy: int("runBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_uw_evals_tenantId").on(t.tenantId),
  index("idx_uw_evals_dealId").on(t.dealId),
  index("idx_uw_evals_outcome").on(t.outcome),
]);
export type UnderwritingEvaluation = typeof underwritingEvaluations.$inferSelect;
export type InsertUnderwritingEvaluation = typeof underwritingEvaluations.$inferInsert;

// ─────────────────────────────────────────────
// DISCLOSURE TEMPLATES  (Sprint 129)
// ─────────────────────────────────────────────
export const disclosureTemplates = mysqlTable("disclosure_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  // HTML body with {{merge_field}} placeholders
  bodyHtml: text("bodyHtml").notNull(),
  // Type of disclosure (e.g. "loan_estimate", "closing_disclosure", "privacy_notice", "custom")
  disclosureType: varchar("disclosureType", { length: 100 }).default("custom"),
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_disclosure_templates_tenantId").on(t.tenantId),
]);
export type DisclosureTemplate = typeof disclosureTemplates.$inferSelect;
export type InsertDisclosureTemplate = typeof disclosureTemplates.$inferInsert;

// ─────────────────────────────────────────────
// DEAL DISCLOSURES  (Sprint 129)
// ─────────────────────────────────────────────
export const dealDisclosures = mysqlTable("deal_disclosures", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  templateId: int("templateId").notNull().references(() => disclosureTemplates.id),
  // Rendered HTML after merge-field substitution
  generatedHtml: text("generatedHtml").notNull(),
  // Delivery status lifecycle
  status: mysqlEnum("status", ["pending", "sent", "acknowledged", "expired"]).default("pending").notNull(),
  // Acknowledgement token for the borrower link
  ackToken: varchar("ackToken", { length: 128 }),
  acknowledgedAt: timestamp("acknowledgedAt"),
  // Email delivery tracking
  sentAt: timestamp("sentAt"),
  sentTo: varchar("sentTo", { length: 255 }),
  // Sprint 151: resendCount tracks how many times the disclosure has been re-sent (capped at 3)
  resendCount: int("resendCount").default(0).notNull(),
  generatedBy: int("generatedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_deal_disclosures_tenantId").on(t.tenantId),
  index("idx_deal_disclosures_dealId").on(t.dealId),
  index("idx_deal_disclosures_status").on(t.status),
]);
export type DealDisclosure = typeof dealDisclosures.$inferSelect;
export type InsertDealDisclosure = typeof dealDisclosures.$inferInsert;

// ─── Scoring History (Sprint 131) ────────────────────────────────────────────
// Stores one row per uwPolicy.evaluate call so AIScoresTab can show a timeline.
// Fields: dealId, outcome (approve/conditional/decline), scorePercent (0-100),
//         policyId, inputSnapshot (JSON), ruleResults (JSON), createdAt.
export const scoringHistory = mysqlTable("scoring_history", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  policyId: int("policyId").references(() => underwritingPolicies.id),
  outcome: mysqlEnum("outcome", ["approve", "conditional", "decline"]).notNull(),
  scorePercent: int("scorePercent").notNull().default(0),
  inputSnapshot: json("inputSnapshot"),
  ruleResults: json("ruleResults"),
  evaluatedBy: int("evaluatedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_scoring_history_tenantId").on(t.tenantId),
  index("idx_scoring_history_dealId").on(t.dealId),
  index("idx_scoring_history_createdAt").on(t.createdAt),
]);
export type ScoringHistory = typeof scoringHistory.$inferSelect;
export type InsertScoringHistory = typeof scoringHistory.$inferInsert;

// ─── QuickBooks Integration (Sprint 216) ─────────────────────────────────────
// Sprint 216: qbIntegration — per-tenant QB OAuth credentials and sync state.
// Stores accessToken, refreshToken, realmId, tokenExpiresAt, isActive, lastSyncAt.
export const qbIntegration = mysqlTable("qb_integration", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  realmId: varchar("realmId", { length: 100 }).notNull(),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken").notNull(),
  tokenExpiresAt: bigint("tokenExpiresAt", { mode: "number" }),
  isActive: boolean("isActive").default(true).notNull(),
  lastSyncAt: bigint("lastSyncAt", { mode: "number" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_qb_integration_tenantId").on(t.tenantId),
]);
export type QbIntegration = typeof qbIntegration.$inferSelect;
export type InsertQbIntegration = typeof qbIntegration.$inferInsert;

// ─── QuickBooks Sync Log (Sprint 224) ────────────────────────────────────────
// Sprint 224: qbSyncLog — audit trail of every QB sync operation.
// Stores entityType (customer|invoice|payment), entityId, direction, status, errorMessage, syncedAt.
export const qbSyncLog = mysqlTable("qb_sync_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  entityType: varchar("entityType", { length: 50 }).notNull(),
  entityId: varchar("entityId", { length: 100 }).notNull(),
  direction: mysqlEnum("direction", ["push", "pull"]).default("push").notNull(),
  status: mysqlEnum("status", ["success", "error", "pending"]).default("pending").notNull(),
  errorMessage: text("errorMessage"),
  syncedAt: bigint("syncedAt", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_qb_sync_log_tenantId").on(t.tenantId),
  index("idx_qb_sync_log_syncedAt").on(t.syncedAt),
]);
export type QbSyncLog = typeof qbSyncLog.$inferSelect;
export type InsertQbSyncLog = typeof qbSyncLog.$inferInsert;

// ─── Escrow Account (Sprint 231) ─────────────────────────────────────────────
// Sprint 231: escrowAccount — per-loan escrow/impound account.
// Tracks balance, targetBalance, type (taxes|insurance|hoa|other), and status.
export const escrowAccount = mysqlTable("escrow_account", {
  id: int("id").primaryKey().autoincrement(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  type: mysqlEnum("type", ["taxes", "insurance", "hoa", "other"]).default("taxes").notNull(),
  balance: decimal("balance", { precision: 15, scale: 2 }).default("0.00").notNull(),
  targetBalance: decimal("targetBalance", { precision: 15, scale: 2 }).default("0.00").notNull(),
  status: mysqlEnum("status", ["active", "closed"]).default("active").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_escrow_account_loanId").on(t.loanId),
  index("idx_escrow_account_tenantId").on(t.tenantId),
]);
export type EscrowAccount = typeof escrowAccount.$inferSelect;
export type InsertEscrowAccount = typeof escrowAccount.$inferInsert;

// ─── Escrow Transaction (Sprint 232) ─────────────────────────────────────────
// Sprint 232: escrowTransaction — individual escrow movements (deposits, disbursements, adjustments).
export const escrowTransaction = mysqlTable("escrow_transaction", {
  id: int("id").primaryKey().autoincrement(),
  escrowAccountId: int("escrowAccountId").notNull().references(() => escrowAccount.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  type: mysqlEnum("type", ["deposit", "disbursement", "adjustment"]).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  description: text("description"),
  transactionDate: timestamp("transactionDate").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_escrow_txn_accountId").on(t.escrowAccountId),
  index("idx_escrow_txn_tenantId").on(t.tenantId),
]);
export type EscrowTransaction = typeof escrowTransaction.$inferSelect;
export type InsertEscrowTransaction = typeof escrowTransaction.$inferInsert;

// ─── Escrow Disbursement (Sprint 233) ────────────────────────────────────────
// Sprint 233: escrowDisbursement — scheduled payments from escrow (taxes, insurance premiums, HOA dues).
export const escrowDisbursement = mysqlTable("escrow_disbursement", {
  id: int("id").primaryKey().autoincrement(),
  escrowAccountId: int("escrowAccountId").notNull().references(() => escrowAccount.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  payee: varchar("payee", { length: 255 }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  dueDate: timestamp("dueDate").notNull(),
  status: mysqlEnum("status", ["pending", "paid", "cancelled"]).default("pending").notNull(),
  paidAt: timestamp("paidAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_escrow_disb_accountId").on(t.escrowAccountId),
  index("idx_escrow_disb_tenantId").on(t.tenantId),
  index("idx_escrow_disb_dueDate").on(t.dueDate),
]);
export type EscrowDisbursement = typeof escrowDisbursement.$inferSelect;
export type InsertEscrowDisbursement = typeof escrowDisbursement.$inferInsert;

// ─── Agent Workflow (Sprint 251) ─────────────────────────────────────────────
// Sprint 251: agentWorkflow — workflow definitions for the agentic automation engine.
// Stores triggerType, steps (JSON), status, and metadata per tenant.
export const agentWorkflow = mysqlTable("agent_workflow", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  triggerType: mysqlEnum("triggerType", [
    "manual", "deal_created", "loan_funded", "payment_received", "document_uploaded", "custom"
  ]).default("manual").notNull(),
  triggerConfig: json("triggerConfig").$type<Record<string, unknown>>(),
  steps: json("steps").$type<Array<Record<string, unknown>>>().notNull(),
  status: mysqlEnum("status", ["active", "paused", "archived"]).default("active").notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_agent_workflow_tenantId").on(t.tenantId),
  index("idx_agent_workflow_status").on(t.status),
]);
export type AgentWorkflow = typeof agentWorkflow.$inferSelect;
export type InsertAgentWorkflow = typeof agentWorkflow.$inferInsert;

// ─── Agent Workflow Run (Sprint 252) ─────────────────────────────────────────
// Sprint 252: agentWorkflowRun — execution instances of a workflow.
// Tracks triggeredBy, triggerPayload, status, and timing.
export const agentWorkflowRun = mysqlTable("agent_workflow_run", {
  id: int("id").primaryKey().autoincrement(),
  workflowId: int("workflowId").notNull().references(() => agentWorkflow.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  triggeredBy: int("triggeredBy").references(() => users.id),
  // Sprint 408: contextDealId — optional deal context for per-deal execution history.
  contextDealId: int("contextDealId").references(() => deals.id),
  triggerPayload: json("triggerPayload").$type<Record<string, unknown>>(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed"]).default("pending").notNull(),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_agent_run_workflowId").on(t.workflowId),
  index("idx_agent_run_tenantId").on(t.tenantId),
  index("idx_agent_run_status").on(t.status),
]);
export type AgentWorkflowRun = typeof agentWorkflowRun.$inferSelect;
export type InsertAgentWorkflowRun = typeof agentWorkflowRun.$inferInsert;

// ─── Agent Workflow Step Log (Sprint 253) ────────────────────────────────────
// Sprint 253: agentWorkflowStepLog — per-step execution logs for each workflow run.
// Stores stepType, input/output (JSON), status, and timing per step.
// Sprint 406: supported stepTypes include webhook_call (HTTP POST to config.url, stores status + body).
// Sprint 407: supported stepTypes include conditional_branch (evaluates config.condition, routes execution).
// Sprint 503: webhook_call steps include retry metadata in output: attemptCount, retryDelays, allFailed.
export const agentWorkflowStepLog = mysqlTable("agent_workflow_step_log", {
  id: int("id").primaryKey().autoincrement(),
  runId: int("runId").notNull().references(() => agentWorkflowRun.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  stepIndex: int("stepIndex").notNull(),
  stepType: varchar("stepType", { length: 100 }).notNull(),
  input: json("input").$type<Record<string, unknown>>(),
  output: json("output").$type<Record<string, unknown>>(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed", "skipped"]).default("pending").notNull(),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_agent_step_runId").on(t.runId),
  index("idx_agent_step_tenantId").on(t.tenantId),
]);
export type AgentWorkflowStepLog = typeof agentWorkflowStepLog.$inferSelect;
export type InsertAgentWorkflowStepLog = typeof agentWorkflowStepLog.$inferInsert;

// ─── Doc Ingestion Job (Sprint 266) ──────────────────────────────────────────
// Sprint 266: docIngestionJob — stores AI document ingestion jobs per tenant.
// Tracks fileUrl, fileName, mimeType, status, extractedData, and confidence.
export const docIngestionJob = mysqlTable("doc_ingestion_job", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").references(() => loans.id),
  dealId: int("dealId").references(() => deals.id),
  fileUrl: text("fileUrl").notNull(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }).notNull(),
  status: mysqlEnum("status", ["queued", "processing", "completed", "failed"]).default("queued").notNull(),
  extractedData: json("extractedData").$type<Record<string, unknown>>(),
  confidence: decimal("confidence", { precision: 5, scale: 4 }),
  errorMessage: text("errorMessage"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_doc_ingestion_job_tenantId").on(t.tenantId),
  index("idx_doc_ingestion_job_loanId").on(t.loanId),
  index("idx_doc_ingestion_job_dealId").on(t.dealId),
  index("idx_doc_ingestion_job_status").on(t.status),
]);
export type DocIngestionJob = typeof docIngestionJob.$inferSelect;
export type InsertDocIngestionJob = typeof docIngestionJob.$inferInsert;

// ─── Doc Ingestion Field (Sprint 267) ────────────────────────────────────────
// Sprint 267: docIngestionField — per-field extraction results for each ingestion job.
// Stores fieldName, fieldValue, confidence, pageNumber, and boundingBox.
export const docIngestionField = mysqlTable("doc_ingestion_field", {
  id: int("id").primaryKey().autoincrement(),
  jobId: int("jobId").notNull().references(() => docIngestionJob.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fieldName: varchar("fieldName", { length: 255 }).notNull(),
  fieldValue: text("fieldValue"),
  confidence: decimal("confidence", { precision: 5, scale: 4 }),
  pageNumber: int("pageNumber"),
  // Sprint 296: boundingBox — JSON field storing page, x, y, w, h for PDF overlay highlighting
  boundingBox: json("boundingBox").$type<Record<string, number>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_doc_ingestion_field_jobId").on(t.jobId),
  index("idx_doc_ingestion_field_tenantId").on(t.tenantId),
]);
export type DocIngestionField = typeof docIngestionField.$inferSelect;
export type InsertDocIngestionField = typeof docIngestionField.$inferInsert;

// ─── QB Field Mapping (Sprint 276) ───────────────────────────────────────────
// Sprint 276: qbFieldMapping — per-tenant configurable mapping of LendAutomate
// fields to QuickBooks account codes and class names.
// Each row maps one LendAutomate fieldName → qbAccountCode + qbClassName.
export const qbFieldMapping = mysqlTable("qb_field_mapping", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fieldName: varchar("fieldName", { length: 100 }).notNull(),
  qbAccountCode: varchar("qbAccountCode", { length: 100 }).default("").notNull(),
  qbClassName: varchar("qbClassName", { length: 100 }).default("").notNull(),
  // Sprint 311: QB account ID from the live autocomplete (qbAccountCache.accountId)
  accountId: varchar("accountId", { length: 64 }).default(""),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_qb_field_mapping_tenantId").on(t.tenantId),
  index("idx_qb_field_mapping_fieldName").on(t.fieldName),
]);
export type QbFieldMapping = typeof qbFieldMapping.$inferSelect;
export type InsertQbFieldMapping = typeof qbFieldMapping.$inferInsert;

// ─── Escrow Schedule (Sprint 286) ────────────────────────────────────────────
// Sprint 286: escrowSchedule — cron-driven disbursement schedule per escrow account.
// Stores cronExpression, disbursementType, amount, payee, isActive, and nextRunAt.
export const escrowSchedule = mysqlTable("escrow_schedule", {
  id: int("id").primaryKey().autoincrement(),
  escrowAccountId: int("escrowAccountId").notNull().references(() => escrowAccount.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  disbursementType: mysqlEnum("disbursementType", ["taxes", "insurance", "hoa", "other"]).default("taxes").notNull(),
  payee: varchar("payee", { length: 255 }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  cronExpression: varchar("cronExpression", { length: 100 }).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  nextRunAt: timestamp("nextRunAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_escrow_schedule_accountId").on(t.escrowAccountId),
  index("idx_escrow_schedule_tenantId").on(t.tenantId),
  index("idx_escrow_schedule_nextRunAt").on(t.nextRunAt),
]);
export type EscrowSchedule = typeof escrowSchedule.$inferSelect;
export type InsertEscrowSchedule = typeof escrowSchedule.$inferInsert;

// ─── Escrow Schedule Log (Sprint 287) ────────────────────────────────────────
// Sprint 287: escrowScheduleLog — audit trail of every scheduler run.
// Records scheduleId, disbursementId created (if any), status, and errorMessage.
export const escrowScheduleLog = mysqlTable("escrow_schedule_log", {
  id: int("id").primaryKey().autoincrement(),
  scheduleId: int("scheduleId").notNull().references(() => escrowSchedule.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  disbursementId: int("disbursementId").references(() => escrowDisbursement.id),
  status: mysqlEnum("status", ["success", "error", "skipped"]).default("success").notNull(),
  errorMessage: text("errorMessage"),
  ranAt: timestamp("ranAt").defaultNow().notNull(),
}, (t) => [
  index("idx_escrow_sched_log_scheduleId").on(t.scheduleId),
  index("idx_escrow_sched_log_tenantId").on(t.tenantId),
]);
export type EscrowScheduleLog = typeof escrowScheduleLog.$inferSelect;
export type InsertEscrowScheduleLog = typeof escrowScheduleLog.$inferInsert;

// ─── Sprint 306: qbAccountCache table ────────────────────────────────────────
// Sprint 306: qbAccountCache — caches QB chart-of-accounts entries per tenant
// for the live account-code autocomplete feature (Sprints 306-315).
export const qbAccountCache = mysqlTable("qb_account_cache", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: varchar("tenant_id", { length: 64 }).notNull(),
  accountId: varchar("account_id", { length: 64 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  accountType: varchar("account_type", { length: 100 }),
  accountSubType: varchar("account_sub_type", { length: 100 }),
  fullyQualifiedName: varchar("fully_qualified_name", { length: 512 }),
  active: boolean("active").default(true),
  fetchedAt: bigint("fetched_at", { mode: "number" }).notNull(),
});

// ─── Sprint 316: escrowDigestPrefs table ─────────────────────────────────────
// Sprint 316: escrowDigestPrefs — per-tenant digest email preferences for the
// escrow disbursement scheduler. Stores recipient email, digest window (days),
// enabled flag, and lastSentAt timestamp.
export const escrowDigestPrefs = mysqlTable("escrow_digest_prefs", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id).unique(),
  recipientEmail: varchar("recipientEmail", { length: 320 }).notNull(),
  digestDays: int("digestDays").default(7).notNull(),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  lastSentAt: timestamp("lastSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type EscrowDigestPrefs = typeof escrowDigestPrefs.$inferSelect;
export type InsertEscrowDigestPrefs = typeof escrowDigestPrefs.$inferInsert;

// ─── Sprint 376: escrowDigestLog table ─────────────────────────────────────
// Sprint 376: escrowDigestLog — tracks each digest send attempt per tenant.
// Sprint 377: columns: id, tenantId, sentAt, resendMessageId, status, errorMessage.
// Sprint 386: added deliveredAt (timestamp, nullable) and confirmedStatus (varchar, nullable)
//   confirmedStatus values: "delivered" | "bounced" | "complained" | null
export const escrowDigestLog = mysqlTable("escrow_digest_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  resendMessageId: varchar("resendMessageId", { length: 255 }),
  status: varchar("status", { length: 32 }).notNull().default("sent"),
  errorMessage: text("errorMessage"),
  // Sprint 386: webhook confirmation columns
  deliveredAt: timestamp("deliveredAt"),
  confirmedStatus: varchar("confirmedStatus", { length: 32 }),
  // Sprint 416: retryCount — number of retry attempts made for this log row
  retryCount: int("retryCount").default(0).notNull(),
  // Sprint 417: retriedFromId — FK to the original failed log row (nullable)
  retriedFromId: int("retriedFromId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EscrowDigestLog = typeof escrowDigestLog.$inferSelect;
export type InsertEscrowDigestLog = typeof escrowDigestLog.$inferInsert;

// --- Sprint 336: qbCacheRefreshSchedule --- per-tenant nightly refresh scheduler config
export const qbCacheRefreshSchedule = mysqlTable('qb_cache_refresh_schedule', {
  id: int('id').autoincrement().primaryKey(),
  tenantId: varchar('tenant_id', { length: 64 }).notNull().unique(),
  isEnabled: boolean('is_enabled').default(false).notNull(),
  cronHour: int('cron_hour').default(2).notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().onUpdateNow().notNull(),
});
export type QbCacheRefreshSchedule = typeof qbCacheRefreshSchedule.$inferSelect;
export type InsertQbCacheRefreshSchedule = typeof qbCacheRefreshSchedule.$inferInsert;

// --- Sprint 337: qbCacheRefreshLog --- run history with status and error
export const qbCacheRefreshLog = mysqlTable('qb_cache_refresh_log', {
  id: int('id').autoincrement().primaryKey(),
  tenantId: varchar('tenant_id', { length: 64 }).notNull(),
  status: varchar('status', { length: 16 }).notNull(),
  accountsRefreshed: int('accounts_refreshed').default(0).notNull(),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export type QbCacheRefreshLog = typeof qbCacheRefreshLog.$inferSelect;
export type InsertQbCacheRefreshLog = typeof qbCacheRefreshLog.$inferInsert;

// ─── Document Annotation (Sprint 506-510) ────────────────────────────────────
// Sprint 506: documentAnnotation — stores highlight/comment annotations per document.
// Sprint 507: each annotation is linked to a docIngestionJob by jobId.
// Sprint 508: stores annotationType (highlight|comment), page number, position (x/y/w/h), and text.
// Sprint 509: stores optional comment text for comment-type annotations.
// Sprint 510: registered in schema exports.
export const documentAnnotation = mysqlTable("document_annotation", {
  id: int("id").primaryKey().autoincrement(),
  jobId: int("jobId").notNull().references(() => docIngestionJob.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  createdBy: int("createdBy").notNull().references(() => users.id),
  // Sprint 508: annotationType — 'highlight' or 'comment'
  annotationType: mysqlEnum("annotationType", ["highlight", "comment"]).notNull().default("highlight"),
  // Sprint 508: page — 1-based page number within the PDF (also aliased as pageNumber in router input)
  // Sprint 506: pageNumber — alias used in router input schema for clarity
  page: int("page").notNull().default(1),
  // Sprint 508: position — bounding box as {x, y, width, height} in percentage of page dimensions
  position: json("position").$type<{ x: number; y: number; width: number; height: number }>().notNull(),
  // Sprint 508: selectedText — the highlighted text content
  selectedText: text("selectedText"),
  // Sprint 509: comment — optional comment text for comment-type annotations
  comment: text("comment"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_doc_annotation_jobId").on(t.jobId),
  index("idx_doc_annotation_tenantId").on(t.tenantId),
]);
export type DocumentAnnotation = typeof documentAnnotation.$inferSelect;
export type InsertDocumentAnnotation = typeof documentAnnotation.$inferInsert;

// ─── Copilot Search Analytics (Click-through Tracking) ───────────────────────
// Logs each search query submitted via the Copilot Search bar.
export const copilotSearchQueryLog = mysqlTable("copilot_search_query_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  query: text("query").notNull(),
  resultCount: int("resultCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_copilot_query_tenantId").on(t.tenantId),
  index("idx_copilot_query_userId").on(t.userId),
  index("idx_copilot_query_createdAt").on(t.createdAt),
]);
export type CopilotSearchQueryLog = typeof copilotSearchQueryLog.$inferSelect;
export type InsertCopilotSearchQueryLog = typeof copilotSearchQueryLog.$inferInsert;

// Logs each result click from the Copilot Search results page.
export const copilotClickEvent = mysqlTable("copilot_click_event", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  queryLogId: int("queryLogId").references(() => copilotSearchQueryLog.id),
  query: varchar("query", { length: 500 }).notNull(),
  resultType: varchar("resultType", { length: 50 }).notNull(),
  resultId: int("resultId").notNull(),
  resultTitle: varchar("resultTitle", { length: 255 }).notNull(),
  resultUrl: varchar("resultUrl", { length: 500 }).notNull(),
  clickedAt: timestamp("clickedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_copilot_click_tenantId").on(t.tenantId),
  index("idx_copilot_click_userId").on(t.userId),
  index("idx_copilot_click_query").on(t.query),
  index("idx_copilot_click_resultType").on(t.resultType),
  index("idx_copilot_click_clickedAt").on(t.clickedAt),
]);
export type CopilotClickEvent = typeof copilotClickEvent.$inferSelect;
export type InsertCopilotClickEvent = typeof copilotClickEvent.$inferInsert;

// Records every change to plan module defaults made by a Super Admin.
export const planModuleChangeLog = mysqlTable("plan_module_change_log", {
  id: int("id").primaryKey().autoincrement(),
  planId: int("planId").notNull().references(() => subscriptionPlans.id),
  changedByUserId: int("changedByUserId").notNull().references(() => users.id),
  moduleName: varchar("moduleName", { length: 100 }).notNull(),
  fromValue: tinyint("fromValue").notNull(),
  toValue: tinyint("toValue").notNull(),
  changedAt: timestamp("changedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_plan_module_log_planId").on(t.planId),
  index("idx_plan_module_log_changedAt").on(t.changedAt),
  index("idx_plan_module_log_userId").on(t.changedByUserId),
]);
export type PlanModuleChangeLog = typeof planModuleChangeLog.$inferSelect;
export type InsertPlanModuleChangeLog = typeof planModuleChangeLog.$inferInsert;

// Records every "Request this tutorial" click from the Help Panel.
export const tutorialRequests = mysqlTable("tutorial_requests", {
  id: int("id").primaryKey().autoincrement(),
  userId: int("userId").references(() => users.id),
  tenantId: int("tenantId"),
  pageRoute: varchar("pageRoute", { length: 255 }).notNull(),
  videoTitle: varchar("videoTitle", { length: 255 }).notNull(),
  requestedAt: timestamp("requestedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_tutorial_req_userId").on(t.userId),
  index("idx_tutorial_req_tenantId").on(t.tenantId),
  index("idx_tutorial_req_pageRoute").on(t.pageRoute),
  index("idx_tutorial_req_requestedAt").on(t.requestedAt),
]);
export type TutorialRequest = typeof tutorialRequests.$inferSelect;
export type InsertTutorialRequest = typeof tutorialRequests.$inferInsert;

// Tracks every digest email send attempt per user for full delivery history.
export const digestSendLog = mysqlTable("digest_send_log", {
  id: int("id").primaryKey().autoincrement(),
  userId: int("userId").notNull().references(() => users.id),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  status: mysqlEnum("status", ["sent", "failed", "skipped"]).notNull(),
  errorMessage: text("errorMessage"),
}, (t) => [
  index("idx_digest_send_log_userId").on(t.userId),
  index("idx_digest_send_log_sentAt").on(t.sentAt),
  index("idx_digest_send_log_status").on(t.status),
]);
export type DigestSendLog = typeof digestSendLog.$inferSelect;
export type InsertDigestSendLog = typeof digestSendLog.$inferInsert;

// ── NSF Tracking ─────────────────────────────────────────────────────────────
// Records every NSF event (returned payment) with full lifecycle tracking.
export const nsfEvents = mysqlTable("nsf_events", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  achPaymentId: int("achPaymentId").references(() => achPayments.id),
  paymentTransactionId: int("paymentTransactionId").references(() => paymentTransactions.id),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  failureReason: varchar("failureReason", { length: 255 }),
  stripeFailureCode: varchar("stripeFailureCode", { length: 100 }),
  status: mysqlEnum("status", ["pending", "fee_assessed", "re_presented", "resolved", "waived", "charged_off"]).default("pending").notNull(),
  feeAmount: decimal("feeAmount", { precision: 10, scale: 2 }).default("0.00").notNull(),
  feeWaived: boolean("feeWaived").default(false).notNull(),
  feeWaivedBy: int("feeWaivedBy").references(() => users.id),
  feeWaivedAt: timestamp("feeWaivedAt"),
  feeWaivedReason: text("feeWaivedReason"),
  representAttempt: int("representAttempt").default(0).notNull(),
  rePresentAt: timestamp("rePresentAt"),
  rePresentedAt: timestamp("rePresentedAt"),
  resolvedAt: timestamp("resolvedAt"),
  occurredAt: timestamp("occurredAt").defaultNow().notNull(),
  notificationSentAt: timestamp("notificationSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_nsf_events_loanId").on(t.loanId),
  index("idx_nsf_events_tenantId").on(t.tenantId),
  index("idx_nsf_events_status").on(t.status),
  index("idx_nsf_events_occurredAt").on(t.occurredAt),
]);
export type NsfEvent = typeof nsfEvents.$inferSelect;
export type InsertNsfEvent = typeof nsfEvents.$inferInsert;

// Stores generated NSF letter PDFs with metadata.
export const nsfLetters = mysqlTable("nsf_letters", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  nsfEventId: int("nsfEventId").notNull().references(() => nsfEvents.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  letterType: mysqlEnum("letterType", ["initial_nsf", "re_presentation", "final_demand"]).notNull(),
  s3Key: varchar("s3Key", { length: 500 }),
  s3Url: varchar("s3Url", { length: 1000 }),
  emailedTo: varchar("emailedTo", { length: 255 }),
  emailedAt: timestamp("emailedAt"),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_nsf_letters_nsfEventId").on(t.nsfEventId),
  index("idx_nsf_letters_loanId").on(t.loanId),
]);
export type NsfLetter = typeof nsfLetters.$inferSelect;
export type InsertNsfLetter = typeof nsfLetters.$inferInsert;

// ─── Feature 4: Investor Replacement Mid-Deal ─────────────────────────────────

/**
 * Tracks a request to replace one investor in a syndication with another.
 * Covers both direct syndication participants and fund investor subscriptions.
 */
export const investorReplacements = mysqlTable("investor_replacements", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),

  // Source: either a syndication participant or a fund investor subscription
  sourceType: mysqlEnum("sourceType", ["syndication_participant", "fund_subscription"]).notNull(),
  syndicationParticipantId: int("syndicationParticipantId").references(() => syndicationParticipants.id),
  investorSubscriptionId: int("investorSubscriptionId").references(() => investorSubscriptions.id),

  // The exiting investor
  exitingInvestorId: int("exitingInvestorId").references(() => investors.id),
  exitingInvestorName: varchar("exitingInvestorName", { length: 300 }).notNull(),

  // The incoming investor
  incomingInvestorId: int("incomingInvestorId").references(() => investors.id),
  incomingInvestorName: varchar("incomingInvestorName", { length: 300 }).notNull(),

  // Transfer details
  transferAmount: decimal("transferAmount", { precision: 15, scale: 2 }).notNull(),
  transferPct: decimal("transferPct", { precision: 8, scale: 4 }),
  effectiveDate: date("effectiveDate").notNull(),

  // Workflow status
  status: mysqlEnum("status", [
    "pending_approval",
    "approved",
    "docs_sent",
    "docs_signed",
    "completed",
    "rejected",
    "cancelled",
  ]).notNull().default("pending_approval"),

  // Approval
  approvedBy: int("approvedBy").references(() => users.id),
  approvedAt: timestamp("approvedAt"),
  rejectionReason: text("rejectionReason"),

  // Document tracking
  assignmentAgreementUrl: varchar("assignmentAgreementUrl", { length: 1000 }),
  assignmentAgreementSignedAt: timestamp("assignmentAgreementSignedAt"),

  notes: text("notes"),
  requestedBy: int("requestedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_inv_replacements_tenantId").on(t.tenantId),
  index("idx_inv_replacements_status").on(t.status),
  index("idx_inv_replacements_syndicationParticipantId").on(t.syndicationParticipantId),
  index("idx_inv_replacements_investorSubscriptionId").on(t.investorSubscriptionId),
]);
export type InvestorReplacement = typeof investorReplacements.$inferSelect;
export type InsertInvestorReplacement = typeof investorReplacements.$inferInsert;

/**
 * Audit trail for each status transition in an investor replacement workflow.
 */
export const investorReplacementAudit = mysqlTable("investor_replacement_audit", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  replacementId: int("replacementId").notNull().references(() => investorReplacements.id),
  fromStatus: varchar("fromStatus", { length: 50 }),
  toStatus: varchar("toStatus", { length: 50 }).notNull(),
  performedBy: int("performedBy").references(() => users.id),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_inv_repl_audit_replacementId").on(t.replacementId),
  index("idx_inv_repl_audit_tenantId").on(t.tenantId),
]);
export type InvestorReplacementAudit = typeof investorReplacementAudit.$inferSelect;
export type InsertInvestorReplacementAudit = typeof investorReplacementAudit.$inferInsert;

// ─── Feature 5: Partial Paydown with Automated Distribution ──────────────────

/**
 * Records each partial paydown event on a loan.
 * Distributions to syndication participants / fund investors are stored in
 * partialPaydownDistributions.
 */
export const partialPaydowns = mysqlTable("partial_paydowns", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  paydownAmount: decimal("paydownAmount", { precision: 15, scale: 2 }).notNull(),
  principalReduction: decimal("principalReduction", { precision: 15, scale: 2 }).notNull(),
  interestApplied: decimal("interestApplied", { precision: 15, scale: 2 }).notNull().default("0.00"),
  feesApplied: decimal("feesApplied", { precision: 15, scale: 2 }).notNull().default("0.00"),
  newPrincipalBalance: decimal("newPrincipalBalance", { precision: 15, scale: 2 }).notNull(),
  paydownDate: date("paydownDate").notNull(),
  source: varchar("source", { length: 50 }).notNull().default("manual"),
  status: varchar("status", { length: 30 }).notNull().default("pending"),
  distributionMethod: varchar("distributionMethod", { length: 30 }).notNull().default("pro_rata"),
  distributedAt: timestamp("distributedAt"),
  notes: text("notes"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_pp_tenantId").on(t.tenantId),
  index("idx_pp_loanId").on(t.loanId),
  index("idx_pp_status").on(t.status),
  index("idx_pp_paydownDate").on(t.paydownDate),
]);
export type PartialPaydown = typeof partialPaydowns.$inferSelect;
export type InsertPartialPaydown = typeof partialPaydowns.$inferInsert;

/**
 * Per-investor distribution line items for a partial paydown.
 */
export const partialPaydownDistributions = mysqlTable("partial_paydown_distributions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  paydownId: int("paydownId").notNull().references(() => partialPaydowns.id),
  investorName: varchar("investorName", { length: 255 }).notNull(),
  investorId: int("investorId").references(() => users.id),
  syndicationParticipantId: int("syndicationParticipantId").references(() => syndicationParticipants.id),
  investorSubscriptionId: int("investorSubscriptionId").references(() => investorSubscriptions.id),
  participationPct: decimal("participationPct", { precision: 8, scale: 4 }).notNull(),
  distributionAmount: decimal("distributionAmount", { precision: 15, scale: 2 }).notNull(),
  principalReturn: decimal("principalReturn", { precision: 15, scale: 2 }).notNull(),
  interestReturn: decimal("interestReturn", { precision: 15, scale: 2 }).notNull().default("0.00"),
  newPositionBalance: decimal("newPositionBalance", { precision: 15, scale: 2 }).notNull(),
  status: varchar("status", { length: 30 }).notNull().default("pending"),
  paidAt: timestamp("paidAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_ppd_paydownId").on(t.paydownId),
  index("idx_ppd_tenantId").on(t.tenantId),
  index("idx_ppd_investorId").on(t.investorId),
]);
export type PartialPaydownDistribution = typeof partialPaydownDistributions.$inferSelect;
export type InsertPartialPaydownDistribution = typeof partialPaydownDistributions.$inferInsert;

// ─── Feature 6: Power of Sale / Foreclosure Module ───────────────────────────

/**
 * Tracks the full lifecycle of a Power of Sale or Foreclosure action on a loan.
 * Supports both Canadian (Power of Sale) and US (Foreclosure) jurisdictions.
 */
export const posCases = mysqlTable("pos_cases", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  caseType: varchar("caseType", { length: 30 }).notNull().default("power_of_sale"), // power_of_sale | foreclosure | deed_in_lieu
  stage: varchar("stage", { length: 50 }).notNull().default("notice_of_default"), // notice_of_default | demand_letter | legal_filing | court_proceedings | sale_scheduled | sold | redeemed | dismissed
  jurisdiction: varchar("jurisdiction", { length: 10 }).notNull().default("CA"), // CA | US
  province: varchar("province", { length: 50 }), // Ontario, BC, etc.
  state: varchar("state", { length: 50 }), // US state
  assignedLawyerName: varchar("assignedLawyerName", { length: 255 }),
  assignedLawyerEmail: varchar("assignedLawyerEmail", { length: 320 }),
  assignedLawyerPhone: varchar("assignedLawyerPhone", { length: 30 }),
  lawFirm: varchar("lawFirm", { length: 255 }),
  noticeOfDefaultDate: date("noticeOfDefaultDate"),
  redemptionPeriodDays: int("redemptionPeriodDays").default(35), // Ontario default 35 days
  redemptionDeadline: date("redemptionDeadline"),
  saleDate: date("saleDate"),
  salePrice: decimal("salePrice", { precision: 15, scale: 2 }),
  estimatedRecovery: decimal("estimatedRecovery", { precision: 15, scale: 2 }),
  totalOutstanding: decimal("totalOutstanding", { precision: 15, scale: 2 }),
  legalCosts: decimal("legalCosts", { precision: 15, scale: 2 }).default("0.00"),
  netRecovery: decimal("netRecovery", { precision: 15, scale: 2 }),
  outcome: varchar("outcome", { length: 30 }), // sold | redeemed | dismissed | in_progress
  notes: text("notes"),
  assignedTo: int("assignedTo").references(() => users.id),
  stageEnteredAt: bigint("stageEnteredAt", { mode: "number" }), // epoch ms when current stage was entered
  slaConfigJson: text("slaConfigJson"), // JSON: per-stage SLA day overrides
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_pos_tenantId").on(t.tenantId),
  index("idx_pos_loanId").on(t.loanId),
  index("idx_pos_stage").on(t.stage),
  index("idx_pos_assignedTo").on(t.assignedTo),
]);
export type PosCase = typeof posCases.$inferSelect;
export type InsertPosCase = typeof posCases.$inferInsert;

/**
 * Milestone / event log for a POS/Foreclosure case.
 * Each stage transition or key event is recorded here.
 */
export const posMilestones = mysqlTable("pos_milestones", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => posCases.id),
  milestone: varchar("milestone", { length: 100 }).notNull(), // e.g. "Notice of Default Issued", "Redemption Period Expired"
  completedDate: date("completedDate").notNull(),
  completedBy: int("completedBy").references(() => users.id),
  notes: text("notes"),
  documentUrl: text("documentUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_posm_caseId").on(t.caseId),
  index("idx_posm_tenantId").on(t.tenantId),
]);
export type PosMilestone = typeof posMilestones.$inferSelect;
export type InsertPosMilestone = typeof posMilestones.$inferInsert;

/**
 * Documents attached to a POS/Foreclosure case.
 */
export const posDocuments = mysqlTable("pos_documents", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => posCases.id),
  docType: varchar("docType", { length: 50 }).notNull(), // notice_of_default | demand_letter | court_filing | sale_notice | other
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: varchar("fileKey", { length: 500 }),
  uploadedBy: int("uploadedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_posd_caseId").on(t.caseId),
  index("idx_posd_tenantId").on(t.tenantId),
]);
export type PosDocument = typeof posDocuments.$inferSelect;
export type InsertPosDocument = typeof posDocuments.$inferInsert;

/**
 * Officer notes for a POS/Foreclosure case.
 * Free-text internal observations logged by assigned officers.
 */
export const posCaseNotes = mysqlTable("pos_case_notes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => posCases.id),
  content: text("content").notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_posn_caseId").on(t.caseId),
  index("idx_posn_tenantId").on(t.tenantId),
]);
export type PosCaseNote = typeof posCaseNotes.$inferSelect;
export type InsertPosCaseNote = typeof posCaseNotes.$inferInsert;

// ─── Feature 7: A/B-Piece (Tranche) Loan Support ─────────────────────────────

/**
 * Defines the tranche structure for a loan.
 * A loan can have multiple tranches (A-piece, B-piece, C-piece, etc.)
 * each with different priority, rate, and investor allocation.
 */
export const loanTranches = mysqlTable("loan_tranches", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  trancheLabel: varchar("trancheLabel", { length: 10 }).notNull(), // A, B, C, Mezzanine, etc.
  priority: int("priority").notNull().default(1), // 1 = senior (A), 2 = mezzanine (B), 3 = junior (C)
  principalAmount: decimal("principalAmount", { precision: 15, scale: 2 }).notNull(),
  interestRate: decimal("interestRate", { precision: 7, scale: 4 }).notNull(), // annual %
  paymentType: varchar("paymentType", { length: 20 }).notNull().default("interest_only"), // interest_only | amortizing | bullet
  ltvCap: decimal("ltvCap", { precision: 7, scale: 4 }), // max LTV for this tranche
  status: varchar("status", { length: 20 }).notNull().default("active"), // active | paid_off | defaulted
  notes: text("notes"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_lt_tenantId").on(t.tenantId),
  index("idx_lt_loanId").on(t.loanId),
  index("idx_lt_priority").on(t.priority),
]);
export type LoanTranche = typeof loanTranches.$inferSelect;
export type InsertLoanTranche = typeof loanTranches.$inferInsert;

/**
 * Investor allocations per tranche.
 * Tracks which investor holds what amount in each tranche.
 */
export const trancheInvestors = mysqlTable("tranche_investors", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  trancheId: int("trancheId").notNull().references(() => loanTranches.id),
  investorId: int("investorId").references(() => users.id),
  investorName: varchar("investorName", { length: 255 }).notNull(),
  investorEmail: varchar("investorEmail", { length: 320 }),
  allocationAmount: decimal("allocationAmount", { precision: 15, scale: 2 }).notNull(),
  allocationPct: decimal("allocationPct", { precision: 7, scale: 4 }).notNull(), // % of tranche
  status: varchar("status", { length: 20 }).notNull().default("active"), // active | exited
  notificationPreferences: text("notification_preferences"), // JSON-serialized TrancheNotificationPreferences
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ti_trancheId").on(t.trancheId),
  index("idx_ti_tenantId").on(t.tenantId),
  index("idx_ti_investorId").on(t.investorId),
]);
export type TrancheInvestor = typeof trancheInvestors.$inferSelect;
export type InsertTrancheInvestor = typeof trancheInvestors.$inferInsert;

/**
 * Payment distribution records for each tranche payment event.
 * Tracks how a payment was split across tranches (waterfall order).
 */
export const tranchePayments = mysqlTable("tranche_payments", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  trancheId: int("trancheId").notNull().references(() => loanTranches.id),
  paymentDate: date("paymentDate").notNull(),
  totalPaymentAmount: decimal("totalPaymentAmount", { precision: 15, scale: 2 }).notNull(),
  trancheAmount: decimal("trancheAmount", { precision: 15, scale: 2 }).notNull(), // amount allocated to this tranche
  interestPortion: decimal("interestPortion", { precision: 15, scale: 2 }).notNull().default("0.00"),
  principalPortion: decimal("principalPortion", { precision: 15, scale: 2 }).notNull().default("0.00"),
  paymentType: varchar("paymentType", { length: 30 }).default("regular"), // regular | partial_paydown | payoff
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_tp_loanId").on(t.loanId),
  index("idx_tp_trancheId").on(t.trancheId),
  index("idx_tp_tenantId").on(t.tenantId),
  index("idx_tp_paymentDate").on(t.paymentDate),
]);
export type TranchePayment = typeof tranchePayments.$inferSelect;
export type InsertTranchePayment = typeof tranchePayments.$inferInsert;

// ─── Escalation columns added for Feature B ────────────────────────────────
// NOTE: Applied via migration 0005 — see drizzle/0005_escalation_columns.sql

// ── POS Audit Log ─────────────────────────────────────────────────────────────
export const posAuditLog = mysqlTable("pos_audit_log", {
  id:                bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  tenantId:          int("tenantId").notNull(),
  caseId:            bigint("caseId", { mode: "number" }).notNull(),
  action:            varchar("action", { length: 40 }).notNull(),
  fromStage:         varchar("fromStage", { length: 60 }),
  toStage:           varchar("toStage", { length: 60 }),
  actorId:           int("actorId").notNull(),
  actorName:         varchar("actorName", { length: 200 }),
  actorRole:         varchar("actorRole", { length: 20 }).notNull().default("admin"),
  documentGenerated: varchar("documentGenerated", { length: 100 }),
  documentUrl:       text("documentUrl"),
  notes:             text("notes"),
  occurredAt:        bigint("occurredAt", { mode: "number" }).notNull(),
  createdAt:         bigint("createdAt", { mode: "number" }).notNull(),
}, (t) => ({
  idxTenantCase:  index("idx_pal_tenantCase").on(t.tenantId, t.caseId),
  idxOccurredAt:  index("idx_pal_occurredAt").on(t.occurredAt),
}));

// ─── Tranche Capital Calls (Feature K) ────────────────────────────────────────
export const trancheCapitalCalls = mysqlTable("tranche_capital_calls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  trancheId: int("trancheId").notNull().references(() => loanTranches.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  referenceCode: varchar("referenceCode", { length: 50 }).notNull().unique(),
  amountCalled: decimal("amountCalled", { precision: 15, scale: 2 }).notNull(),
  status: varchar("status", { length: 30 }).notNull().default("pending"),
  dueDate: date("dueDate").notNull(),
  issuedBy: int("issuedBy").references(() => users.id),
  issuedAt: bigint("issuedAt", { mode: "number" }).notNull(),
  totalCommitted: decimal("totalCommitted", { precision: 15, scale: 2 }).default("0.00"),
  shortfallRemaining: decimal("shortfallRemaining", { precision: 15, scale: 2 }),
  notes: text("notes"),
  lastRemindedAt: bigint("lastRemindedAt", { mode: "number" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_tcc_tenantId").on(t.tenantId),
  index("idx_tcc_trancheId").on(t.trancheId),
  index("idx_tcc_status").on(t.status),
]);
export type TrancheCapitalCall = typeof trancheCapitalCalls.$inferSelect;

export const trancheCapitalCallResponses = mysqlTable("tranche_capital_call_responses", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  capitalCallId: int("capitalCallId").notNull().references(() => trancheCapitalCalls.id),
  investorId: int("investorId").notNull().references(() => trancheInvestors.id),
  decision: varchar("decision", { length: 20 }).notNull(),
  amountCommitted: decimal("amountCommitted", { precision: 15, scale: 2 }).notNull().default("0.00"),
  respondedAt: bigint("respondedAt", { mode: "number" }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_tccr_capitalCallId").on(t.capitalCallId),
  index("idx_tccr_investorId").on(t.investorId),
]);
export type TrancheCapitalCallResponse = typeof trancheCapitalCallResponses.$inferSelect;

// ─── Feature AU: Capital Call Revoked Tokens ──────────────────────────────────
/**
 * Records HMAC tokens that have been explicitly revoked (e.g. after an investor
 * responds to a capital call).  The token fingerprint (first 16 chars of the
 * base64url token) is stored so the validation service can reject replays
 * without storing the full token value.
 */
export const capitalCallRevokedTokens = mysqlTable("capital_call_revoked_tokens", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  capitalCallId: int("capitalCallId").notNull().references(() => trancheCapitalCalls.id),
  investorId: int("investorId").notNull().references(() => trancheInvestors.id),
  tokenFingerprint: varchar("tokenFingerprint", { length: 64 }).notNull(), // first 32 chars of base64url token
  revokedAt: bigint("revokedAt", { mode: "number" }).notNull(),
  revokedReason: varchar("revokedReason", { length: 100 }).notNull().default("investor_responded"),
}, (t) => [
  index("idx_ccrt_tenantId").on(t.tenantId),
  index("idx_ccrt_capitalCallId").on(t.capitalCallId),
  index("idx_ccrt_tokenFingerprint").on(t.tokenFingerprint),
  uniqueIndex("uq_ccrt_fingerprint").on(t.tokenFingerprint),
]);
export type CapitalCallRevokedToken = typeof capitalCallRevokedTokens.$inferSelect;

// ─── Feature AV: POS SLA Escalation Config ───────────────────────────────────
/**
 * Per-tenant SLA escalation thresholds.  When a POS case has been in a stage
 * for escalationMultiplier × the primary SLA days, a CC email is sent to the
 * branch manager email configured here.
 *
 * Stored as a separate table (one row per tenant) to avoid bloating
 * tenantSettings JSON with structured escalation data.
 */
export const posSlaEscalationConfig = mysqlTable("pos_sla_escalation_config", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id).unique(),
  branchManagerEmail: varchar("branchManagerEmail", { length: 320 }),
  escalationMultiplier: decimal("escalationMultiplier", { precision: 4, scale: 2 }).notNull().default("2.00"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_psec_tenantId").on(t.tenantId),
]);
export type PosSlaEscalationConfig = typeof posSlaEscalationConfig.$inferSelect;

// ─── Feature AW: Collections Rebalance History Log ───────────────────────────
/**
 * Records every AI-suggested rebalance that was applied by a user.
 * Provides a full audit trail of who moved which cases, when, and why.
 */
export const collectionsRebalanceLog = mysqlTable("collections_rebalance_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  fromAssigneeId: int("fromAssigneeId").references(() => users.id),
  fromAssigneeName: varchar("fromAssigneeName", { length: 255 }),
  toAssigneeId: int("toAssigneeId").references(() => users.id),
  toAssigneeName: varchar("toAssigneeName", { length: 255 }),
  loanIdsJson: text("loanIdsJson").notNull(), // JSON array of loan IDs moved
  caseCount: int("caseCount").notNull().default(0),
  rationale: text("rationale"),
  appliedBy: int("appliedBy").references(() => users.id),
  appliedAt: bigint("appliedAt", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_crl_tenantId").on(t.tenantId),
  index("idx_crl_appliedAt").on(t.appliedAt),
  index("idx_crl_fromAssigneeId").on(t.fromAssigneeId),
  index("idx_crl_toAssigneeId").on(t.toAssigneeId),
]);
export type CollectionsRebalanceLog = typeof collectionsRebalanceLog.$inferSelect;

// ─────────────────────────────────────────────
// AI DECISION LOG (Priority 2 — Deal Scoring Explainability)
// ─────────────────────────────────────────────
/**
 * Persists every AI risk assessment run against a deal.
 * Provides a full audit trail of scores, factors, and recommendations
 * for regulatory explainability and model drift monitoring.
 */
export const aiDecisionLog = mysqlTable("ai_decision_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").notNull().references(() => deals.id),
  triggeredBy: int("triggeredBy").references(() => users.id), // null = auto-triggered
  riskScore: int("riskScore").notNull(),                      // 0-100
  riskRating: varchar("riskRating", { length: 20 }).notNull(), // low/medium/high/critical
  approvalProbability: int("approvalProbability").notNull(),   // 0-100
  topFactors: json("topFactors").$type<Array<{
    factor: string;
    impact: number;
    direction: "positive" | "negative";
    description: string;
  }>>(),
  recommendations: json("recommendations").$type<string[]>(),
  suggestedConditions: json("suggestedConditions").$type<string[]>(),
  modelVersion: varchar("modelVersion", { length: 50 }).default("1.0"),
  inputSnapshot: json("inputSnapshot").$type<{
    creditScore?: number;
    ltv?: number;
    loanAmount?: number;
    propertyValue?: number;
    termMonths?: number;
    productType?: string;
  }>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_adl_dealId").on(t.dealId),
  index("idx_adl_tenantId").on(t.tenantId),
  index("idx_adl_createdAt").on(t.createdAt),
]);
export type AiDecisionLog = typeof aiDecisionLog.$inferSelect;
export type InsertAiDecisionLog = typeof aiDecisionLog.$inferInsert;

// ─── Priority 3b: Note Sale Workflow ─────────────────────────────────────────
export const noteSales = mysqlTable("note_sales", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenant_id").notNull(),
  referenceNumber: varchar("reference_number", { length: 64 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  // status: draft | due_diligence | loi_signed | purchase_agreement | closed | cancelled
  buyerName: varchar("buyer_name", { length: 255 }),
  buyerEmail: varchar("buyer_email", { length: 255 }),
  buyerPhone: varchar("buyer_phone", { length: 64 }),
  askingPrice: decimal("asking_price", { precision: 15, scale: 2 }),
  agreedPrice: decimal("agreed_price", { precision: 15, scale: 2 }),
  closingDate: date("closing_date"),
  loiSignedAt: timestamp("loi_signed_at"),
  purchaseAgreementSignedAt: timestamp("purchase_agreement_signed_at"),
  closedAt: timestamp("closed_at"),
  notes: text("notes"),
  createdByUserId: int("created_by_user_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ns_tenantId").on(t.tenantId),
  index("idx_ns_status").on(t.status),
  index("idx_ns_referenceNumber").on(t.referenceNumber),
]);
export type NoteSale = typeof noteSales.$inferSelect;
export type InsertNoteSale = typeof noteSales.$inferInsert;

export const noteSaleLoans = mysqlTable("note_sale_loans", {
  id: int("id").primaryKey().autoincrement(),
  noteSaleId: int("note_sale_id").notNull(),
  loanId: int("loan_id").notNull(),
  tenantId: int("tenant_id").notNull(),
  currentUpb: decimal("current_upb", { precision: 15, scale: 2 }),
  allocatedPrice: decimal("allocated_price", { precision: 15, scale: 2 }),
  addedAt: timestamp("added_at").defaultNow().notNull(),
}, (t) => [
  index("idx_nsl_noteSaleId").on(t.noteSaleId),
  index("idx_nsl_loanId").on(t.loanId),
]);
export type NoteSaleLoan = typeof noteSaleLoans.$inferSelect;
export type InsertNoteSaleLoan = typeof noteSaleLoans.$inferInsert;

// ── Priority 5: Agentic Collections Agent ─────────────────────────────────────
/**
 * collections_agent_playbooks
 * Defines the rule set for the agentic collections engine.
 * Each playbook is a tenant-scoped ordered list of steps that the nightly
 * cron evaluates for every open collection case.
 */
export const collectionsAgentPlaybooks = mysqlTable("collections_agent_playbooks", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  isActive: boolean("isActive").default(true).notNull(),
  steps: json("steps").notNull().$type<Array<{
    stepIndex: number;
    triggerDpd: number;
    action: "send_sms" | "send_email" | "change_status" | "escalate" | "create_ptp_reminder" | "flag_legal";
    smsTemplate?: string;
    emailSubject?: string;
    emailBody?: string;
    newStatus?: string;
    escalateTo?: string;
    notes?: string;
  }>>(),
  /** Minimum hours between re-running the same step for the same case (deduplication window) */
  cooldownHours: int("cooldownHours").default(24).notNull(),
  /**
   * A/B testing split percentage (0-100). When two playbooks are both isActive,
   * the agent assigns each case proportionally by splitPercent.
   * E.g. playbook A = 60, playbook B = 40 -> 60% of cases go to A.
   */
  splitPercent: int("splitPercent").default(100).notNull(),
  /**
   * Minimum cases each playbook must evaluate before the A/B winner
   * declaration is considered statistically reliable.
   */
  minCasesForDecision: int("minCasesForDecision").default(50).notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_cap_tenantId").on(t.tenantId),
  index("idx_cap_isActive").on(t.isActive),
]);
export type CollectionsAgentPlaybook = typeof collectionsAgentPlaybooks.$inferSelect;
export type InsertCollectionsAgentPlaybook = typeof collectionsAgentPlaybooks.$inferInsert;

/**
 * collections_agent_log
 * Immutable audit trail of every action the agentic engine takes.
 */
export const collectionsAgentLog = mysqlTable("collections_agent_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  caseId: int("caseId").notNull().references(() => collectionCases.id),
  loanId: int("loanId").notNull().references(() => loans.id),
  playbookId: int("playbookId").references(() => collectionsAgentPlaybooks.id),
  stepIndex: int("stepIndex"),
  action: varchar("action", { length: 60 }).notNull(),
  outcome: mysqlEnum("outcome", ["success", "skipped", "failed"]).notNull().default("success"),
  detail: text("detail"),
  dpdAtExecution: int("dpdAtExecution"),
  messageBody: text("messageBody"),
  escalatedTo: varchar("escalatedTo", { length: 120 }),
  triggeredBy: mysqlEnum("triggeredBy", ["cron", "manual"]).notNull().default("cron"),
  executedAt: timestamp("executedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_cal_tenantId").on(t.tenantId),
  index("idx_cal_caseId").on(t.caseId),
  index("idx_cal_loanId").on(t.loanId),
  index("idx_cal_executedAt").on(t.executedAt),
  index("idx_cal_action").on(t.action),
  index("idx_cal_outcome").on(t.outcome),
]);
export type CollectionsAgentLogEntry = typeof collectionsAgentLog.$inferSelect;
export type InsertCollectionsAgentLogEntry = typeof collectionsAgentLog.$inferInsert;

// ── Collections Agent Run Summary ─────────────────────────────────────────────

/**
 * One row per agent execution run (nightly cron or manual trigger).
 * Aggregated stats for the run history dashboard.
 */
export const collectionsAgentRunSummary = mysqlTable("collections_agent_run_summary", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  triggeredBy: mysqlEnum("triggeredBy", ["cron", "manual", "manual_bulk"]).notNull().default("cron"),
  triggeredByUserId: int("triggeredByUserId").references(() => users.id),
  playbookId: int("playbookId").references(() => collectionsAgentPlaybooks.id),
  /** Total cases evaluated in this run */
  casesEvaluated: int("casesEvaluated").notNull().default(0),
  /** Cases skipped due to cooldown */
  casesSkippedCooldown: int("casesSkippedCooldown").notNull().default(0),
  /** Cases skipped due to agentSkipUntil override */
  casesSkippedOverride: int("casesSkippedOverride").notNull().default(0),
  /** Cases skipped because no step triggered at current DPD */
  casesSkippedNoDpd: int("casesSkippedNoDpd").notNull().default(0),
  /** Actions successfully executed */
  actionsSuccess: int("actionsSuccess").notNull().default(0),
  /** Actions that failed */
  actionsFailed: int("actionsFailed").notNull().default(0),
  /** SMS messages sent (for cost estimation) */
  smsSent: int("smsSent").notNull().default(0),
  /** Emails sent (for cost estimation) */
  emailsSent: int("emailsSent").notNull().default(0),
  /** Run duration in milliseconds */
  durationMs: int("durationMs"),
  /** Estimated cost in fractional cents (smsSent * smsRate + emailsSent * emailRate) */
  estimatedCostCents: decimal("estimatedCostCents", { precision: 12, scale: 4 }),
  /** SMS rate used for this run (snapshot from tenant settings at run time) */
  smsRateCentsSnapshot: decimal("smsRateCentsSnapshot", { precision: 10, scale: 4 }),
  /** Email rate used for this run (snapshot from tenant settings at run time) */
  emailRateCentsSnapshot: decimal("emailRateCentsSnapshot", { precision: 10, scale: 4 }),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
}, (t) => [
  index("idx_cars_tenantId").on(t.tenantId),
  index("idx_cars_startedAt").on(t.startedAt),
  index("idx_cars_triggeredBy").on(t.triggeredBy),
]);
export type CollectionsAgentRunSummary = typeof collectionsAgentRunSummary.$inferSelect;
export type InsertCollectionsAgentRunSummary = typeof collectionsAgentRunSummary.$inferInsert;


// ── Borrower Support / Callback Requests ─────────────────────────────────────
export const borrowerSupportRequests = mysqlTable("borrower_support_requests", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  requestType: varchar("requestType", { length: 32 }).notNull().default("general"),
  // "general" | "callback" | "payment_issue" | "document" | "modification"
  subject: varchar("subject", { length: 255 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  // "open" | "in_progress" | "resolved" | "closed"
  preferredCallbackTime: varchar("preferredCallbackTime", { length: 100 }),
  preferredCallbackPhone: varchar("preferredCallbackPhone", { length: 50 }),
  resolvedAt: bigint("resolvedAt", { mode: "number" }),
  resolvedBy: varchar("resolvedBy", { length: 255 }),
  resolutionNote: text("resolutionNote"),
  priority: varchar("priority", { length: 16 }).notNull().default("normal"),
  internalNotes: text("internalNotes"),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
}, (t) => [
  index("idx_bsr_tenantId").on(t.tenantId),
  index("idx_bsr_loanId").on(t.loanId),
  index("idx_bsr_status").on(t.status),
  index("idx_bsr_priority").on(t.priority),
]);
export type BorrowerSupportRequest = typeof borrowerSupportRequests.$inferSelect;
export type InsertBorrowerSupportRequest = typeof borrowerSupportRequests.$inferInsert;

// ─── Borrower Support Replies ─────────────────────────────────────────────────
export const borrowerSupportReplies = mysqlTable("borrower_support_replies", {
  id: int("id").autoincrement().primaryKey(),
  requestId: int("requestId").notNull(),
  tenantId: int("tenantId").notNull(),
  authorRole: varchar("authorRole", { length: 32 }).notNull().default("lender"),
  // "lender" | "system"
  authorName: varchar("authorName", { length: 255 }).notNull(),
  body: text("body").notNull(),
  emailDelivered: boolean("emailDelivered").notNull().default(false),
  seenAt: bigint("seenAt", { mode: "number" }),
  sentAt: bigint("sentAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
}, (t) => [
  index("idx_bsreply_requestId").on(t.requestId),
  index("idx_bsreply_tenantId").on(t.tenantId),
]);
export type BorrowerSupportReply = typeof borrowerSupportReplies.$inferSelect;
export type InsertBorrowerSupportReply = typeof borrowerSupportReplies.$inferInsert;

// --- Borrower Statements (F4) ---
export const borrowerStatements = mysqlTable("borrower_statements", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull(),
  tenantId: int("tenantId").notNull(),
  s3Url: text("s3Url").notNull(),
  s3Key: text("s3Key").notNull(),
  generatedAt: bigint("generatedAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
}, (t) => [
  index("idx_bstmt_loanId").on(t.loanId),
  index("idx_bstmt_tenantId").on(t.tenantId),
]);
export type BorrowerStatement = typeof borrowerStatements.$inferSelect;
export type InsertBorrowerStatement = typeof borrowerStatements.$inferInsert;

// --- Borrower Activity Log (F9) ---
export const borrowerActivityLog = mysqlTable("borrower_activity_log", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loanId").notNull(),
  tenantId: int("tenantId").notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
}, (t) => [
  index("idx_bal_loanId").on(t.loanId),
  index("idx_bal_tenantId").on(t.tenantId),
]);
export type BorrowerActivityLog = typeof borrowerActivityLog.$inferSelect;
export type InsertBorrowerActivityLog = typeof borrowerActivityLog.$inferInsert;

// ─── Batch 28: Borrower Payment Requests ─────────────────────────────────────
export const borrowerPaymentRequests = mysqlTable("borrower_payment_requests", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }).notNull(),
  requestType: varchar("requestType", { length: 64 }).notNull(), // "make_payment" | "payment_plan" | "defer_payment" | "payoff_quote" | "other"
  requestedAmount: int("requestedAmount"), // in cents, optional
  preferredDate: varchar("preferredDate", { length: 32 }), // ISO date string, optional
  notes: text("notes"),
  status: varchar("status", { length: 32 }).notNull().default("pending"), // "pending" | "in_review" | "approved" | "declined" | "completed"
  lenderNote: text("lenderNote"),
  linkedSupportRequestId: int("linkedSupportRequestId"),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
  resolvedAt: bigint("resolvedAt", { mode: "number" }),
}, (t) => [
  index("idx_bpr_loanId").on(t.loanId),
  index("idx_bpr_tenantId").on(t.tenantId),
  index("idx_bpr_status").on(t.status),
]);
export type BorrowerPaymentRequest = typeof borrowerPaymentRequests.$inferSelect;
export type InsertBorrowerPaymentRequest = typeof borrowerPaymentRequests.$inferInsert;

// ─── Batch 28: Borrower Notification Preferences ─────────────────────────────
export const borrowerNotificationPrefs = mysqlTable("borrower_notification_prefs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }).notNull(),
  paymentReminders: tinyint("paymentReminders").notNull().default(1),
  docExpiryAlerts: tinyint("docExpiryAlerts").notNull().default(1),
  supportReplies: tinyint("supportReplies").notNull().default(1),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
}, (t) => [
  index("idx_bnp_loanId").on(t.loanId),
  index("idx_bnp_tenantId").on(t.tenantId),
  uniqueIndex("idx_bnp_unique").on(t.loanId, t.borrowerEmail),
]);
export type BorrowerNotificationPref = typeof borrowerNotificationPrefs.$inferSelect;
export type InsertBorrowerNotificationPref = typeof borrowerNotificationPrefs.$inferInsert;

// ─── Batch 29: Borrower Re-engagement Log ─────────────────────────────────────
export const borrowerReengagementLog = mysqlTable("borrower_reengagement_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 320 }).notNull(),
  sentByUserId: int("sentByUserId").notNull(),
  sentAt: bigint("sentAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
  emailDelivered: tinyint("emailDelivered").notNull().default(0),
}, (t) => [
  index("idx_brl_loanId").on(t.loanId),
  index("idx_brl_tenantId").on(t.tenantId),
]);
export type BorrowerReengagementLog = typeof borrowerReengagementLog.$inferSelect;
export type InsertBorrowerReengagementLog = typeof borrowerReengagementLog.$inferInsert;

// ─── Batch 33: Scheduled Re-engagement Campaigns ────────────────────────────
export const scheduledReengagementCampaigns = mysqlTable("scheduled_reengagement_campaigns", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull(),
  scheduledForMs: bigint("scheduledForMs", { mode: "number" }).notNull(),
  rangeDays: int("rangeDays").notNull().default(30),
  status: mysqlEnum("status", ["pending", "sent", "cancelled"]).notNull().default("pending"),
  totalRecipients: int("totalRecipients").notNull().default(0),
  sentCount: int("sentCount").notNull().default(0),
  createdByUserId: int("createdByUserId"),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().$defaultFn(() => Date.now()),
  sentAt: bigint("sentAt", { mode: "number" }),
  cancelledAt: bigint("cancelledAt", { mode: "number" }),
}, (t) => [
  index("idx_src_tenantId").on(t.tenantId),
  index("idx_src_status").on(t.status),
  index("idx_src_scheduledFor").on(t.scheduledForMs),
]);
export type ScheduledReengagementCampaign = typeof scheduledReengagementCampaigns.$inferSelect;
export type InsertScheduledReengagementCampaign = typeof scheduledReengagementCampaigns.$inferInsert;

// ─────────────────────────────────────────────
// AI Deal Screenings (CRE Underwriting Copilot)
// ─────────────────────────────────────────────
export const dealScreenings = mysqlTable("deal_screenings", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  status: mysqlEnum("status", ["pending", "processing", "completed", "failed"]).default("pending").notNull(),
  extractedData: json("extractedData").$type<{
    noi?: number;
    capRate?: number;
    dscr?: number;
    occupancyRate?: number;
    grossRentalIncome?: number;
    operatingExpenses?: number;
    propertyValue?: number;
    loanAmount?: number;
    ltv?: number;
    debtService?: number;
    rentRollSummary?: string;
    borrowerTrackRecord?: string;
    propertyType?: string;
    propertyAddress?: string;
    numberOfUnits?: number;
    marketCapRate?: number;
    vacancyRate?: number;
    expenseRatio?: number;
  }>(),
  aiMemo: text("aiMemo"),
  riskFlags: json("riskFlags").$type<Array<{
    severity: "critical" | "high" | "medium" | "low";
    category: string;
    description: string;
    recommendation?: string;
  }>>(),
  documentsAnalysed: int("documentsAnalysed").default(0),
  modelUsed: varchar("modelUsed", { length: 100 }),
  processingTimeMs: int("processingTimeMs"),
  errorMessage: text("errorMessage"),
  triggeredBy: int("triggeredBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_ds_dealId").on(t.dealId),
  index("idx_ds_tenantId").on(t.tenantId),
  index("idx_ds_status").on(t.status),
  index("idx_ds_createdAt").on(t.createdAt),
]);
export type DealScreening = typeof dealScreenings.$inferSelect;
export type InsertDealScreening = typeof dealScreenings.$inferInsert;

// ─── Deal Tasks ───────────────────────────────────────────────────────────────
export const dealTasks = mysqlTable("deal_tasks", {
  id: int("id").autoincrement().primaryKey(),
  dealId: int("dealId").notNull().references(() => deals.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["pending", "in_progress", "completed", "cancelled"]).default("pending").notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  assignedTo: int("assignedTo").references(() => users.id),
  createdBy: int("createdBy").references(() => users.id),
  dueDate: timestamp("dueDate"),
  completedAt: timestamp("completedAt"),
  source: mysqlEnum("source", ["manual", "automation", "screening"]).default("manual").notNull(),
  screeningId: int("screeningId").references(() => dealScreenings.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_dt_dealId").on(t.dealId),
  index("idx_dt_tenantId").on(t.tenantId),
  index("idx_dt_assignedTo").on(t.assignedTo),
  index("idx_dt_status").on(t.status),
  index("idx_dt_dueDate").on(t.dueDate),
]);
export type DealTask = typeof dealTasks.$inferSelect;
export type InsertDealTask = typeof dealTasks.$inferInsert;

// ─────────────────────────────────────────────
// SMS LOG (Twilio delivery tracking)
// ─────────────────────────────────────────────
export const smsLog = mysqlTable("sms_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").references(() => loans.id),
  dealId: int("dealId").references(() => deals.id),
  automationRuleId: int("automationRuleId"),
  to: varchar("to", { length: 30 }).notNull(),
  body: text("body").notNull(),
  status: mysqlEnum("status", ["sent", "failed", "opted_out", "skipped"]).default("sent").notNull(),
  twilioSid: varchar("twilioSid", { length: 64 }),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (t) => [
  index("idx_sms_log_tenantId").on(t.tenantId),
  index("idx_sms_log_loanId").on(t.loanId),
  index("idx_sms_log_dealId").on(t.dealId),
  index("idx_sms_log_sentAt").on(t.sentAt),
]);
export type SmsLog = typeof smsLog.$inferSelect;
export type InsertSmsLog = typeof smsLog.$inferInsert;

// ─────────────────────────────────────────────
// HMDA DATA (Loan Application Register — Regulation C)
// ─────────────────────────────────────────────
export const hmdaData = mysqlTable("hmda_data", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  loanId: int("loanId").references(() => loans.id),
  dealId: int("dealId").references(() => deals.id),
  filingYear: int("filingYear").notNull(),
  status: mysqlEnum("status", ["draft", "submitted", "exported"]).default("draft").notNull(),
  lei: varchar("lei", { length: 40 }),
  uli: varchar("uli", { length: 45 }),
  applicationDate: date("applicationDate"),
  loanType: mysqlEnum("loanType", ["conventional", "fha", "va", "usda_rhs"]),
  loanPurpose: mysqlEnum("loanPurpose", ["home_purchase", "home_improvement", "refinancing", "cash_out_refinancing", "other"]),
  preapproval: mysqlEnum("preapproval", ["requested", "not_requested"]),
  constructionMethod: mysqlEnum("constructionMethod", ["site_built", "manufactured_home"]),
  occupancyType: mysqlEnum("occupancyType", ["principal_residence", "second_residence", "investment_property"]),
  loanAmount: decimal("loanAmount", { precision: 15, scale: 2 }),
  actionTaken: mysqlEnum("actionTaken", [
    "originated",
    "approved_not_accepted",
    "denied",
    "withdrawn",
    "closed_for_incompleteness",
    "purchased_loan",
    "preapproval_denied",
    "preapproval_approved_not_accepted",
  ]),
  actionTakenDate: date("actionTakenDate"),
  propertyStreet: varchar("propertyStreet", { length: 200 }),
  propertyCity: varchar("propertyCity", { length: 100 }),
  propertyState: varchar("propertyState", { length: 2 }),
  propertyZip: varchar("propertyZip", { length: 10 }),
  propertyCounty: varchar("propertyCounty", { length: 100 }),
  censusTract: varchar("censusTract", { length: 20 }),
  propertyValue: decimal("propertyValue", { precision: 15, scale: 2 }),
  totalUnits: int("totalUnits"),
  multifamilyAffordableUnits: int("multifamilyAffordableUnits"),
  applicantEthnicity: json("applicantEthnicity"),
  coapplicantEthnicity: json("coapplicantEthnicity"),
  applicantRace: json("applicantRace"),
  coapplicantRace: json("coapplicantRace"),
  applicantSex: mysqlEnum("applicantSex", ["male", "female", "not_provided", "not_applicable", "no_coapplicant"]),
  coapplicantSex: mysqlEnum("coapplicantSex", ["male", "female", "not_provided", "not_applicable", "no_coapplicant"]),
  applicantAge: int("applicantAge"),
  coapplicantAge: int("coapplicantAge"),
  applicantAgeAbove62: boolean("applicantAgeAbove62"),
  coapplicantAgeAbove62: boolean("coapplicantAgeAbove62"),
  applicantIncome: int("applicantIncome"),
  purchaserType: mysqlEnum("purchaserType", [
    "not_sold", "fannie_mae", "ginnie_mae", "freddie_mac", "farmer_mac",
    "private_securitization", "commercial_bank", "life_insurance", "affiliate", "other",
  ]),
  rateSpread: decimal("rateSpread", { precision: 5, scale: 3 }),
  hoepaStatus: mysqlEnum("hoepaStatus", ["high_cost", "not_high_cost", "not_applicable"]),
  lienStatus: mysqlEnum("lienStatus", ["first_lien", "second_lien"]),
  creditScoreApplicant: int("creditScoreApplicant"),
  creditScoreCoapplicant: int("creditScoreCoapplicant"),
  creditScoreModel: mysqlEnum("creditScoreModel", [
    "equifax_beacon_5", "experian_fair_isaac", "fico_classic_04", "fico_classic_98",
    "vantagescore_2", "vantagescore_3", "more_than_one_model", "other", "not_applicable",
  ]),
  denialReasons: json("denialReasons"),
  totalLoanCosts: decimal("totalLoanCosts", { precision: 15, scale: 2 }),
  totalPointsFees: decimal("totalPointsFees", { precision: 15, scale: 2 }),
  originationCharges: decimal("originationCharges", { precision: 15, scale: 2 }),
  discountPoints: decimal("discountPoints", { precision: 5, scale: 3 }),
  lenderCredits: decimal("lenderCredits", { precision: 15, scale: 2 }),
  interestRate: decimal("interestRate", { precision: 6, scale: 4 }),
  prepaymentPenaltyTerm: int("prepaymentPenaltyTerm"),
  dtiRatio: decimal("dtiRatio", { precision: 5, scale: 2 }),
  cltvRatio: decimal("cltvRatio", { precision: 5, scale: 2 }),
  loanTerm: int("loanTerm"),
  introductoryRatePeriod: int("introductoryRatePeriod"),
  balloonPayment: boolean("balloonPayment"),
  interestOnly: boolean("interestOnly"),
  negativeAmortization: boolean("negativeAmortization"),
  otherNonAmortizing: boolean("otherNonAmortizing"),
  submissionOfApplication: mysqlEnum("submissionOfApplication", ["directly_to_institution", "not_directly", "not_applicable"]),
  initiallyPayableToInstitution: boolean("initiallyPayableToInstitution"),
  nmlsId: varchar("nmlsId", { length: 20 }),
  ausSystem: json("ausSystem"),
  reverseMortgage: boolean("reverseMortgage"),
  openEndLoc: boolean("openEndLoc"),
  businessOrCommercialPurpose: boolean("businessOrCommercialPurpose"),
  manufacturedHomeSecuredPropertyType: mysqlEnum("manufacturedHomeSecuredPropertyType", [
    "manufactured_home_and_land", "manufactured_home_only", "not_applicable",
  ]),
  manufacturedHomeLandPropertyInterest: mysqlEnum("manufacturedHomeLandPropertyInterest", [
    "direct_ownership", "indirect_ownership", "paid_leasehold", "unpaid_leasehold", "not_applicable",
  ]),
  internalNotes: text("internalNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_hmda_tenantId").on(t.tenantId),
  index("idx_hmda_loanId").on(t.loanId),
  index("idx_hmda_dealId").on(t.dealId),
  index("idx_hmda_filingYear").on(t.filingYear),
  index("idx_hmda_status").on(t.status),
  index("idx_hmda_actionTaken").on(t.actionTaken),
]);
export type HmdaData = typeof hmdaData.$inferSelect;
export type InsertHmdaData = typeof hmdaData.$inferInsert;

// ─────────────────────────────────────────────
// DRIP CAMPAIGNS
// ─────────────────────────────────────────────
export const dripCampaigns = mysqlTable("drip_campaigns", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["draft", "active", "paused", "archived"]).default("draft").notNull(),
  triggerType: mysqlEnum("triggerType", [
    "deal_stage_change",
    "loan_funded",
    "loan_maturity_alert",
    "manual_enroll",
    "contact_tag_added",
  ]).notNull(),
  triggerConfig: json("triggerConfig"),        // e.g. { stage: "approved" }
  stopOnReply: boolean("stopOnReply").default(true).notNull(),
  stopOnConversion: boolean("stopOnConversion").default(true).notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_drip_campaigns_tenantId").on(t.tenantId),
  index("idx_drip_campaigns_status").on(t.status),
]);
export type DripCampaign = typeof dripCampaigns.$inferSelect;
export type InsertDripCampaign = typeof dripCampaigns.$inferInsert;

// ─────────────────────────────────────────────
// DRIP CAMPAIGN STEPS
// ─────────────────────────────────────────────
export const dripCampaignSteps = mysqlTable("drip_campaign_steps", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaignId").notNull().references(() => dripCampaigns.id, { onDelete: "cascade" }),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  stepOrder: int("stepOrder").notNull(),          // 1-based ordering
  delayDays: int("delayDays").notNull().default(0),
  delayHours: int("delayHours").notNull().default(0),
  channelType: mysqlEnum("channelType", ["email", "sms", "in_app"]).notNull(),
  subjectA: varchar("subjectA", { length: 255 }),  // A/B subject line A
  subjectB: varchar("subjectB", { length: 255 }),  // A/B subject line B (optional)
  bodyA: text("bodyA"),                             // Body / template A
  bodyB: text("bodyB"),                             // Body / template B (optional)
  smsText: text("smsText"),                         // Used when channelType = sms
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_drip_steps_campaignId").on(t.campaignId),
  index("idx_drip_steps_tenantId").on(t.tenantId),
]);
export type DripCampaignStep = typeof dripCampaignSteps.$inferSelect;
export type InsertDripCampaignStep = typeof dripCampaignSteps.$inferInsert;

// ─────────────────────────────────────────────
// DRIP CAMPAIGN ENROLLMENTS
// ─────────────────────────────────────────────
export const dripEnrollments = mysqlTable("drip_enrollments", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaignId").notNull().references(() => dripCampaigns.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  entityType: mysqlEnum("entityType", ["deal", "loan", "contact"]).notNull(),
  entityId: int("entityId").notNull(),
  currentStep: int("currentStep").notNull().default(1),
  status: mysqlEnum("status", ["active", "completed", "stopped", "paused"]).default("active").notNull(),
  stopReason: varchar("stopReason", { length: 100 }),
  enrolledAt: timestamp("enrolledAt").defaultNow().notNull(),
  nextSendAt: timestamp("nextSendAt"),
  completedAt: timestamp("completedAt"),
}, (t) => [
  index("idx_drip_enrollments_campaignId").on(t.campaignId),
  index("idx_drip_enrollments_tenantId").on(t.tenantId),
  index("idx_drip_enrollments_nextSendAt").on(t.nextSendAt),
  index("idx_drip_enrollments_status").on(t.status),
]);
export type DripEnrollment = typeof dripEnrollments.$inferSelect;
export type InsertDripEnrollment = typeof dripEnrollments.$inferInsert;

// ─────────────────────────────────────────────
// DRIP CAMPAIGN SEND LOG
// ─────────────────────────────────────────────
export const dripSendLog = mysqlTable("drip_send_log", {
  id: int("id").autoincrement().primaryKey(),
  enrollmentId: int("enrollmentId").notNull().references(() => dripEnrollments.id),
  campaignId: int("campaignId").notNull().references(() => dripCampaigns.id),
  stepId: int("stepId").notNull().references(() => dripCampaignSteps.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  channelType: mysqlEnum("channelType", ["email", "sms", "in_app"]).notNull(),
  subjectUsed: varchar("subjectUsed", { length: 255 }),
  variant: mysqlEnum("variant", ["A", "B"]).default("A").notNull(),
  status: mysqlEnum("status", ["sent", "failed", "skipped"]).default("sent").notNull(),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  // Engagement tracking columns
  openedAt: timestamp("openedAt"),
  clickedAt: timestamp("clickedAt"),
  unsubscribedAt: timestamp("unsubscribedAt"),
  trackingToken: varchar("trackingToken", { length: 64 }),
}, (t) => [
  index("idx_drip_send_log_enrollmentId").on(t.enrollmentId),
  index("idx_drip_send_log_campaignId").on(t.campaignId),
  index("idx_drip_send_log_tenantId").on(t.tenantId),
]);
export type DripSendLog = typeof dripSendLog.$inferSelect;
export type InsertDripSendLog = typeof dripSendLog.$inferInsert;

// ─────────────────────────────────────────────
// PAYMENT VAULT (PCI-Compliant Stripe Tokenisation)
// Stores ONLY Stripe token IDs — never raw card/bank data.
// ─────────────────────────────────────────────
export const paymentVault = mysqlTable("payment_vault", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  dealId: int("dealId").references(() => deals.id, { onDelete: "set null" }),
  stripeCustomerId: varchar("stripeCustomerId", { length: 64 }).notNull(),
  stripePaymentMethodId: varchar("stripePaymentMethodId", { length: 64 }).notNull(),
  label: varchar("label", { length: 128 }),
  methodType: mysqlEnum("methodType", ["card", "us_bank_account"]).notNull().default("card"),
  isDefault: boolean("isDefault").default(false).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 255 }),
  borrowerName: varchar("borrowerName", { length: 255 }),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_payment_vault_tenantId").on(t.tenantId),
  index("idx_payment_vault_dealId").on(t.dealId),
  index("idx_payment_vault_stripeCustomerId").on(t.stripeCustomerId),
]);
export type PaymentVaultEntry = typeof paymentVault.$inferSelect;
export type InsertPaymentVaultEntry = typeof paymentVault.$inferInsert;

// ─── Vault Charge Log ─────────────────────────────────────────────────────────
// Tracks every charge attempt against a vaulted payment method.
// Populated by the Stripe webhook handler when payment_intent events arrive.
export const vaultChargeLog = mysqlTable("vault_charge_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  vaultId: int("vaultId").notNull().references(() => paymentVault.id, { onDelete: "cascade" }),
  dealId: int("dealId").references(() => deals.id, { onDelete: "set null" }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 64 }).notNull().unique(),
  amountCents: int("amountCents").notNull(),
  currency: varchar("currency", { length: 8 }).notNull().default("usd"),
  status: mysqlEnum("status", ["pending", "succeeded", "failed", "cancelled"]).notNull().default("pending"),
  failureCode: varchar("failureCode", { length: 128 }),
  failureMessage: varchar("failureMessage", { length: 512 }),
  description: varchar("description", { length: 512 }),
  webhookReceivedAt: timestamp("webhookReceivedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_vcl_tenantId").on(t.tenantId),
  index("idx_vcl_vaultId").on(t.vaultId),
  index("idx_vcl_stripePaymentIntentId").on(t.stripePaymentIntentId),
]);
export type VaultChargeLog = typeof vaultChargeLog.$inferSelect;
export type InsertVaultChargeLog = typeof vaultChargeLog.$inferInsert;

// ─── Vault Recurring Charge Schedule ─────────────────────────────────────────
export const vaultChargeSchedule = mysqlTable("vault_charge_schedule", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  vaultId: int("vaultId").notNull().references(() => paymentVault.id, { onDelete: "cascade" }),
  dealId: int("dealId").references(() => deals.id, { onDelete: "set null" }),
  loanId: int("loanId").references(() => loans.id, { onDelete: "set null" }),
  // Frequency: monthly, weekly, biweekly, quarterly, annually
  frequency: mysqlEnum("frequency", ["weekly", "biweekly", "monthly", "quarterly", "annually"]).notNull().default("monthly"),
  amountCents: int("amountCents").notNull(),
  currency: varchar("currency", { length: 8 }).notNull().default("usd"),
  description: varchar("description", { length: 512 }),
  // Scheduling
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate"),
  nextChargeAt: timestamp("nextChargeAt").notNull(),
  // Status
  status: mysqlEnum("status", ["active", "paused", "cancelled", "completed"]).notNull().default("active"),
  // Tracking
  totalCharges: int("totalCharges").notNull().default(0),
  successfulCharges: int("successfulCharges").notNull().default(0),
  failedCharges: int("failedCharges").notNull().default(0),
  lastChargedAt: timestamp("lastChargedAt"),
  lastChargeStatus: mysqlEnum("lastChargeStatus", ["succeeded", "failed", "pending"]),
  // Metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_vcs_tenantId").on(t.tenantId),
  index("idx_vcs_vaultId").on(t.vaultId),
  index("idx_vcs_nextChargeAt").on(t.nextChargeAt),
  index("idx_vcs_status").on(t.status),
]);
export type VaultChargeSchedule = typeof vaultChargeSchedule.$inferSelect;
export type InsertVaultChargeSchedule = typeof vaultChargeSchedule.$inferInsert;

// ─── HMDA Validation Snapshots (weekly completeness trend) ───────────────────
export const hmdaValidationSnapshots = mysqlTable("hmda_validation_snapshots", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  filingYear: int("filingYear").notNull(),
  snapshotDate: timestamp("snapshotDate").notNull(),
  totalRecords: int("totalRecords").notNull().default(0),
  validRecords: int("validRecords").notNull().default(0),
  invalidRecords: int("invalidRecords").notNull().default(0),
  avgCompleteness: decimal("avgCompleteness", { precision: 5, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_hvs_tenantId_filingYear").on(t.tenantId, t.filingYear),
  index("idx_hvs_snapshotDate").on(t.snapshotDate),
]);
export type HmdaValidationSnapshot = typeof hmdaValidationSnapshots.$inferSelect;
export type InsertHmdaValidationSnapshot = typeof hmdaValidationSnapshots.$inferInsert;

// ─────────────────────────────────────────────
// HMDA EXPORT LOG (Batch 64 — audit trail)
// Records every Annual Filing export event.
// ─────────────────────────────────────────────
export const hmdaExportLog = mysqlTable("hmda_export_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").references(() => users.id),
  filingYear: int("filingYear").notNull(),
  recordCount: int("recordCount").notNull().default(0),
  exportFormat: mysqlEnum("exportFormat", ["csv", "pipe"]).default("pipe").notNull(),
  exportedAt: timestamp("exportedAt").defaultNow().notNull(),
  notes: text("notes"),
}, (t) => [
  index("idx_hel_tenantId_filingYear").on(t.tenantId, t.filingYear),
  index("idx_hel_exportedAt").on(t.exportedAt),
]);
export type HmdaExportLog = typeof hmdaExportLog.$inferSelect;
export type InsertHmdaExportLog = typeof hmdaExportLog.$inferInsert;

// ─────────────────────────────────────────────
// HMDA LAR REVIEW LOG (Batch 64 — bulk status)
// Tracks per-record review status separate from the main hmdaData table.
// ─────────────────────────────────────────────
export const hmdaReviewLog = mysqlTable("hmda_review_log", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  hmdaDataId: int("hmdaDataId").notNull().references(() => hmdaData.id, { onDelete: "cascade" }),
  reviewStatus: mysqlEnum("reviewStatus", ["pending", "reviewed", "needs_correction", "approved"]).default("pending").notNull(),
  reviewedBy: int("reviewedBy").references(() => users.id),
  reviewedAt: timestamp("reviewedAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_hrl_unique").on(t.tenantId, t.hmdaDataId),
  index("idx_hrl_tenantId").on(t.tenantId),
  index("idx_hrl_reviewStatus").on(t.reviewStatus),
]);
export type HmdaReviewLog = typeof hmdaReviewLog.$inferSelect;
export type InsertHmdaReviewLog = typeof hmdaReviewLog.$inferInsert;

// ─────────────────────────────────────────────
// TENANT ADD-ON SUBSCRIPTIONS (Stripe billing)
// Tracks Stripe subscription IDs per add-on per tenant.
// ─────────────────────────────────────────────
export const tenantAddonSubscriptions = mysqlTable("tenant_addon_subscriptions", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  addon: mysqlEnum("addon", ["aiCredit", "smsAutomation", "compliancePack"]).notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 100 }).notNull(),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 100 }).notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 200 }),
  status: mysqlEnum("status", ["active", "cancelled", "pending"]).default("pending").notNull(),
  cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").default(false).notNull(),
  cancelAt: timestamp("cancelAt"),
  activatedAt: timestamp("activatedAt"),
  cancelledAt: timestamp("cancelledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_tas_tenantId").on(t.tenantId),
  index("idx_tas_addon").on(t.addon),
  index("idx_tas_stripeSubscriptionId").on(t.stripeSubscriptionId),
  uniqueIndex("idx_tas_tenant_addon").on(t.tenantId, t.addon),
]);
export type TenantAddonSubscription = typeof tenantAddonSubscriptions.$inferSelect;
export type InsertTenantAddonSubscription = typeof tenantAddonSubscriptions.$inferInsert;

// ─────────────────────────────────────────────
// STRIPE WEBHOOK EVENTS (audit log)
// Records every incoming Stripe webhook event for debugging.
// ─────────────────────────────────────────────
export const stripeWebhookEvents = mysqlTable("stripe_webhook_events", {
  id: int("id").primaryKey().autoincrement(),
  stripeEventId: varchar("stripeEventId", { length: 100 }).notNull(),
  eventType: varchar("eventType", { length: 100 }).notNull(),
  status: mysqlEnum("status", ["processed", "failed", "skipped"]).notNull(),
  livemode: boolean("livemode").default(false).notNull(),
  summary: text("summary"),
  errorMessage: text("errorMessage"),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_swe_stripeEventId").on(t.stripeEventId),
  index("idx_swe_eventType").on(t.eventType),
  index("idx_swe_status").on(t.status),
  index("idx_swe_receivedAt").on(t.receivedAt),
]);
export type StripeWebhookEvent = typeof stripeWebhookEvents.$inferSelect;
export type InsertStripeWebhookEvent = typeof stripeWebhookEvents.$inferInsert;

// ─────────────────────────────────────────────
// APP SETTINGS (platform-wide key/value store)
// Managed by Super Admins. One row per setting key.
// Keys: "demoMode" (value: "true" | "false")
// ─────────────────────────────────────────────
export const appSettings = mysqlTable("app_settings", {
  id: int("id").primaryKey().autoincrement(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  updatedBy: varchar("updatedBy", { length: 255 }),
});
export type AppSetting = typeof appSettings.$inferSelect;
export type InsertAppSetting = typeof appSettings.$inferInsert;

// ─────────────────────────────────────────────
// DELINQUENCY NOTICES (audit trail for sent notices)
// One row per notice sent via sendDelinquencyReminder.
// ─────────────────────────────────────────────
export const delinquencyNotices = mysqlTable("delinquency_notices", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  loanId: int("loanId").notNull(),
  loanNumber: varchar("loanNumber", { length: 50 }).notNull(),
  borrowerName: varchar("borrowerName", { length: 200 }).notNull(),
  borrowerEmail: varchar("borrowerEmail", { length: 255 }),
  outstanding: decimal("outstanding", { precision: 15, scale: 2 }).notNull(),
  daysPastDue: int("daysPastDue").notNull(),
  sentBy: varchar("sentBy", { length: 255 }).notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  notes: text("notes"),
  workoutPlan: text("workoutPlan"),
}, (t) => [
  index("idx_dn_loanId").on(t.loanId),
  index("idx_dn_tenantId").on(t.tenantId),
  index("idx_dn_sentAt").on(t.sentAt),
]);
export type DelinquencyNotice = typeof delinquencyNotices.$inferSelect;
export type InsertDelinquencyNotice = typeof delinquencyNotices.$inferInsert;

// ─── Deal Memos ──────────────────────────────────────────────────────────────
export const dealMemos = mysqlTable("deal_memos", {
  id: int("id").primaryKey().autoincrement(),
  dealId: int("deal_id").notNull(),
  tenantId: int("tenant_id").notNull(),
  generatedBy: int("generated_by").notNull(),
  memoUrl: text("memo_url").notNull(),
  dealStage: varchar("deal_stage", { length: 50 }),
  loanAmount: decimal("loan_amount", { precision: 15, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("idx_deal_memos_deal").on(t.dealId, t.tenantId),
  index("idx_deal_memos_tenant").on(t.tenantId),
]);
export type DealMemo = typeof dealMemos.$inferSelect;
export type InsertDealMemo = typeof dealMemos.$inferInsert;

// ─────────────────────────────────────────────
// LOAN RISK HISTORY (sparkline data)
// One row per scoring event (nightly cron or on-demand re-score).
// ─────────────────────────────────────────────
export const loanRiskHistory = mysqlTable("loan_risk_history", {
  id: int("id").primaryKey().autoincrement(),
  loanId: int("loanId").notNull().references(() => loans.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  riskScore: tinyint("riskScore").notNull(),
  scoredAt: timestamp("scoredAt").defaultNow().notNull(),
}, (t) => [
  index("idx_lrh_loanId").on(t.loanId),
  index("idx_lrh_tenantId").on(t.tenantId),
  index("idx_lrh_scoredAt").on(t.scoredAt),
]);
export type LoanRiskHistory = typeof loanRiskHistory.$inferSelect;
export type InsertLoanRiskHistory = typeof loanRiskHistory.$inferInsert;

// ─────────────────────────────────────────────
// LEAD IMPORT LOGS
// One row per bulk CSV import. Tracks imported/failed counts and error details.
// ─────────────────────────────────────────────
export const leadImportLogs = mysqlTable("lead_import_logs", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  filename: varchar("filename", { length: 255 }).notNull().default(""),
  importedCount: int("importedCount").notNull().default(0),
  failedCount: int("failedCount").notNull().default(0),
  errors: text("errors"), // JSON array of { row, message } error objects
  rawRows: longtext("rawRows"), // JSON array of all original CSV row objects
  failedRows: longtext("failedRows"), // JSON array of row objects that failed to import
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_lil_tenantId").on(t.tenantId),
  index("idx_lil_userId").on(t.userId),
  index("idx_lil_createdAt").on(t.createdAt),
]);
export type LeadImportLog = typeof leadImportLogs.$inferSelect;
export type InsertLeadImportLog = typeof leadImportLogs.$inferInsert;

// ─────────────────────────────────────────────
// FILTER PRESETS
// Named filter combinations saved per user per page
// ─────────────────────────────────────────────
export const filterPresets = mysqlTable("filter_presets", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  page: varchar("page", { length: 64 }).notNull(), // e.g. "loans", "deals", "leads"
  name: varchar("name", { length: 128 }).notNull(),
  filters: text("filters").notNull(), // JSON blob of filter state
  isShared: boolean("isShared").default(false).notNull(), // when true, visible to all tenant officers
  sharedWithTeamIds: text("sharedWithTeamIds").default(null), // JSON array of team IDs; null = all tenant, [] = no teams
  expiresAt: timestamp("expiresAt").default(null), // optional expiry for shared presets
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_fp_tenantId_userId_page").on(t.tenantId, t.userId, t.page),
  index("idx_fp_tenantId_page_shared").on(t.tenantId, t.page, t.isShared),
]);
export type FilterPreset = typeof filterPresets.$inferSelect;
export type InsertFilterPreset = typeof filterPresets.$inferInsert;

// ─────────────────────────────────────────────
// FILTER PRESET USES
// ─────────────────────────────────────────────
export const filterPresetUses = mysqlTable("filter_preset_uses", {
  id: int("id").primaryKey().autoincrement(),
  presetId: int("presetId").notNull().references(() => filterPresets.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  usedAt: timestamp("usedAt").defaultNow().notNull(),
}, (t) => [
  index("idx_fpu_presetId").on(t.presetId),
  index("idx_fpu_tenantId_userId").on(t.tenantId, t.userId),
]);
export type FilterPresetUse = typeof filterPresetUses.$inferSelect;
export type InsertFilterPresetUse = typeof filterPresetUses.$inferInsert;

// ─────────────────────────────────────────────
// ACCESS REQUESTS (stage gate override requests)
// ─────────────────────────────────────────────
export const accessRequests = mysqlTable("access_requests", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  requesterId: int("requesterId").notNull().references(() => users.id),
  targetStage: varchar("targetStage", { length: 64 }).notNull(),
  message: text("message"),
  status: mysqlEnum("status", ["pending", "approved", "dismissed"]).default("pending").notNull(),
  resolvedById: int("resolvedById").references(() => users.id),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_ar_tenantId_status").on(t.tenantId, t.status),
  index("idx_ar_requesterId").on(t.requesterId),
]);
export type AccessRequest = typeof accessRequests.$inferSelect;
export type InsertAccessRequest = typeof accessRequests.$inferInsert;

// ─────────────────────────────────────────────
// AUDIT LOG EXPORT RUNS (UX-53 Round 5L)
// Tracks every streaming CSV export for compliance audit trail.
// ─────────────────────────────────────────────
export const auditLogExportRuns = mysqlTable("audit_log_export_runs", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id),
  userId: int("userId").notNull().references(() => users.id),
  filterEntityType: varchar("filterEntityType", { length: 64 }),
  filterAction: varchar("filterAction", { length: 128 }),
  filterSearch: varchar("filterSearch", { length: 255 }),
  rowCount: int("rowCount").default(0).notNull(),
  status: mysqlEnum("status", ["success", "cancelled", "error"]).default("success").notNull(),
  errorMessage: text("errorMessage"),
  // UX-54 (Round 5M): delivery status tracking via Resend webhook
  deliveryStatus: mysqlEnum("deliveryStatus", ["pending", "delivered", "bounced"]).default("pending"),
  resendEmailId: varchar("resendEmailId", { length: 128 }),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
}, (t) => [
  index("idx_aler_tenantId").on(t.tenantId),
  index("idx_aler_userId").on(t.userId),
  index("idx_aler_startedAt").on(t.startedAt),
]);
export type AuditLogExportRun = typeof auditLogExportRuns.$inferSelect;
export type InsertAuditLogExportRun = typeof auditLogExportRuns.$inferInsert;

// ─────────────────────────────────────────────
// HELP VIDEOS (UX-94 Round 7)
// Admin-configurable video tutorial embed URLs that override VIDEO_COMING_SOON
// placeholders in the HelpPanel. Scoped per tenant.
// ─────────────────────────────────────────────
export const helpVideos = mysqlTable("help_videos", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  route: varchar("route", { length: 128 }).notNull(),
  sectionTitle: varchar("sectionTitle", { length: 255 }),
  embedUrl: varchar("embedUrl", { length: 1024 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  duration: varchar("duration", { length: 16 }),
  thumbnailUrl: varchar("thumbnailUrl", { length: 1024 }),
  displayOrder: int("displayOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_hv_tenantId_route").on(t.tenantId, t.route),
]);
export type HelpVideo = typeof helpVideos.$inferSelect;
export type InsertHelpVideo = typeof helpVideos.$inferInsert;

// ─────────────────────────────────────────────
// HELP SEARCH ANALYTICS (UX-95 Round 7)
// ─────────────────────────────────────────────
export const helpSearchAnalytics = mysqlTable("help_search_analytics", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: int("userId").references(() => users.id, { onDelete: "set null" }),
  query: varchar("query", { length: 512 }).notNull(),
  resultCount: int("resultCount").default(0).notNull(),
  clickedRoute: varchar("clickedRoute", { length: 128 }),
  clickedSection: varchar("clickedSection", { length: 255 }),
  source: varchar("source", { length: 32 }).default("guide").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (t) => [
  index("idx_hsa_tenantId_timestamp").on(t.tenantId, t.timestamp),
  index("idx_hsa_tenantId_query").on(t.tenantId, t.query),
]);
export type HelpSearchAnalytic = typeof helpSearchAnalytics.$inferSelect;
export type InsertHelpSearchAnalytic = typeof helpSearchAnalytics.$inferInsert;


// ─────────────────────────────────────────────
// ALERTS & ALERT SYSTEM (Phase 1.1)
// ─────────────────────────────────────────────
export const alerts = mysqlTable("alerts", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(), // error_rate, response_time, sync_failed, rate_limit, api_degradation, etc.
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  message: longtext("message").notNull(),
  resolved: boolean("resolved").default(false).notNull(),
  resolvedAt: timestamp("resolvedAt"),
  resolvedBy: int("resolvedBy").references(() => users.id, { onDelete: "set null" }),
  resolutionNotes: longtext("resolutionNotes"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_alerts_tenantId_userId").on(t.tenantId, t.userId),
  index("idx_alerts_tenantId_resolved").on(t.tenantId, t.resolved),
  index("idx_alerts_tenantId_severity").on(t.tenantId, t.severity),
  index("idx_alerts_tenantId_type").on(t.tenantId, t.type),
  index("idx_alerts_timestamp").on(t.timestamp),
]);
export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = typeof alerts.$inferInsert;

export const alertPreferences = mysqlTable("alert_preferences", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  // Alert type preferences (comma-separated or JSON array)
  enabledAlertTypes: longtext("enabledAlertTypes").notNull(), // JSON array: ["error_rate", "response_time", "sync_failed", "rate_limit"]
  // Severity level preferences
  enabledSeverities: longtext("enabledSeverities").notNull(), // JSON array: ["high", "critical"] or ["low", "medium", "high", "critical"]
  // Notification channels
  inAppNotifications: boolean("inAppNotifications").default(true).notNull(),
  emailNotifications: boolean("emailNotifications").default(true).notNull(),
  slackNotifications: boolean("slackNotifications").default(false).notNull(),
  // Slack webhook URL (encrypted in production)
  slackWebhookUrl: text("slackWebhookUrl"),
  // Email digest preferences
  digestFrequency: mysqlEnum("digestFrequency", ["off", "daily", "weekly"]).default("daily").notNull(),
  lastDigestSentAt: timestamp("lastDigestSentAt"),
  // Quiet hours (don't send notifications between these times)
  quietHoursStart: varchar("quietHoursStart", { length: 5 }), // HH:MM format
  quietHoursEnd: varchar("quietHoursEnd", { length: 5 }), // HH:MM format
  quietHoursTimezone: varchar("quietHoursTimezone", { length: 50 }), // e.g., "America/New_York"
  // Do not disturb mode
  dndEnabled: boolean("dndEnabled").default(false).notNull(),
  dndUntil: timestamp("dndUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_alertPrefs_tenantId_userId").on(t.tenantId, t.userId),
  uniqueIndex("idx_alertPrefs_unique").on(t.tenantId, t.userId),
]);
export type AlertPreference = typeof alertPreferences.$inferSelect;
export type InsertAlertPreference = typeof alertPreferences.$inferInsert;

export const alertHistory = mysqlTable("alert_history", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  alertId: int("alertId").notNull().references(() => alerts.id, { onDelete: "cascade" }),
  action: varchar("action", { length: 50 }).notNull(), // created, viewed, resolved, dismissed, escalated
  performedBy: int("performedBy").references(() => users.id, { onDelete: "set null" }),
  notes: longtext("notes"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (t) => [
  index("idx_alertHistory_tenantId_alertId").on(t.tenantId, t.alertId),
  index("idx_alertHistory_timestamp").on(t.timestamp),
]);
export type AlertHistory = typeof alertHistory.$inferSelect;
export type InsertAlertHistory = typeof alertHistory.$inferInsert;

export const alertTemplates = mysqlTable("alert_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  alertType: varchar("alertType", { length: 100 }).notNull(), // error_rate, response_time, sync_failed, rate_limit, etc.
  title: varchar("title", { length: 255 }).notNull(),
  messageTemplate: longtext("messageTemplate").notNull(), // Template with {{variable}} placeholders
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).notNull(),
  description: text("description"),
  variables: longtext("variables"), // JSON array of variable names: ["loanId", "borrowerName", "amount"]
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  createdBy: int("createdBy").notNull().references(() => users.id, { onDelete: "set null" }),
  updatedBy: int("updatedBy").notNull().references(() => users.id, { onDelete: "set null" }),
}, (t) => [
  index("idx_alertTemplates_tenantId_alertType").on(t.tenantId, t.alertType),
  index("idx_alertTemplates_tenantId_enabled").on(t.tenantId, t.enabled),
  uniqueIndex("idx_alertTemplates_unique").on(t.tenantId, t.alertType),
]);
export type AlertTemplate = typeof alertTemplates.$inferSelect;
export type InsertAlertTemplate = typeof alertTemplates.$inferInsert;


// ─── API Rate Limiting & Usage Tables ─────────────────────────────────────────

export const apiUsageLogs = mysqlTable("api_usage_logs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: int("userId").references(() => users.id, { onDelete: "set null" }),
  endpoint: varchar("endpoint", { length: 500 }).notNull(),
  method: varchar("method", { length: 10 }).notNull(),
  statusCode: int("statusCode"),
  responseTime: int("responseTime"),
  requestSize: int("requestSize"),
  responseSize: int("responseSize"),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: varchar("userAgent", { length: 500 }),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (t) => [
  index("idx_apiUsageLogs_tenantId_timestamp").on(t.tenantId, t.timestamp),
  index("idx_apiUsageLogs_tenantId_statusCode").on(t.tenantId, t.statusCode),
]);
export type ApiUsageLog = typeof apiUsageLogs.$inferSelect;
export type InsertApiUsageLog = typeof apiUsageLogs.$inferInsert;

export const apiQuotas = mysqlTable("api_quotas", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  planType: varchar("planType", { length: 50 }).notNull().default("free"),
  requestsPerDay: int("requestsPerDay").notNull().default(1000),
  requestsPerMonth: int("requestsPerMonth").notNull().default(30000),
  concurrentRequests: int("concurrentRequests").notNull().default(10),
  storageGBPerMonth: int("storageGBPerMonth").notNull().default(5),
  customIntegrationsAllowed: int("customIntegrationsAllowed").notNull().default(0),
  advancedReportingEnabled: boolean("advancedReportingEnabled").notNull().default(false),
  prioritySupportEnabled: boolean("prioritySupportEnabled").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_apiQuotas_tenantId").on(t.tenantId),
]);
export type ApiQuota = typeof apiQuotas.$inferSelect;
export type InsertApiQuota = typeof apiQuotas.$inferInsert;

export const apiQuotaUsage = mysqlTable("api_quota_usage", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  date: varchar("date", { length: 10 }).notNull(),
  requestsUsed: int("requestsUsed").notNull().default(0),
  errorCount: int("errorCount").notNull().default(0),
  averageResponseTime: int("averageResponseTime").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_apiQuotaUsage_tenantId_date").on(t.tenantId, t.date),
]);
export type ApiQuotaUsage = typeof apiQuotaUsage.$inferSelect;
export type InsertApiQuotaUsage = typeof apiQuotaUsage.$inferInsert;

export const apiQuotaUsageMonthly = mysqlTable("api_quota_usage_monthly", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  year: int("year").notNull(),
  month: int("month").notNull(),
  totalRequests: int("totalRequests").notNull().default(0),
  totalErrors: int("totalErrors").notNull().default(0),
  averageResponseTime: int("averageResponseTime").default(0),
  peakConcurrency: int("peakConcurrency").default(0),
  storageUsedGB: decimal("storageUsedGB", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("idx_apiQuotaUsageMonthly_tenantId_year_month").on(t.tenantId, t.year, t.month),
]);
export type ApiQuotaUsageMonthly = typeof apiQuotaUsageMonthly.$inferSelect;
export type InsertApiQuotaUsageMonthly = typeof apiQuotaUsageMonthly.$inferInsert;

export const rateLimitEvents = mysqlTable("rate_limit_events", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: int("userId").references(() => users.id, { onDelete: "set null" }),
  eventType: varchar("eventType", { length: 50 }).notNull(),
  quotaType: varchar("quotaType", { length: 50 }).notNull(),
  currentUsage: int("currentUsage").notNull().default(0),
  quotaLimit: int("quotaLimit").notNull().default(0),
  percentageUsed: decimal("percentageUsed", { precision: 5, scale: 2 }).default("0"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (t) => [
  index("idx_rateLimitEvents_tenantId_timestamp").on(t.tenantId, t.timestamp),
  index("idx_rateLimitEvents_eventType").on(t.eventType),
]);
export type RateLimitEvent = typeof rateLimitEvents.$inferSelect;
export type InsertRateLimitEvent = typeof rateLimitEvents.$inferInsert;

export const pricingPlans = mysqlTable("pricing_plans", {
  id: int("id").autoincrement().primaryKey(),
  planType: varchar("planType", { length: 50 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  monthlyPrice: decimal("monthlyPrice", { precision: 10, scale: 2 }).notNull().default("0"),
  annualPrice: decimal("annualPrice", { precision: 10, scale: 2 }).notNull().default("0"),
  requestsPerDay: int("requestsPerDay").notNull().default(1000),
  requestsPerMonth: int("requestsPerMonth").notNull().default(30000),
  concurrentRequests: int("concurrentRequests").notNull().default(10),
  storageGBPerMonth: int("storageGBPerMonth").notNull().default(5),
  customIntegrationsAllowed: int("customIntegrationsAllowed").notNull().default(0),
  advancedReportingEnabled: boolean("advancedReportingEnabled").notNull().default(false),
  prioritySupportEnabled: boolean("prioritySupportEnabled").notNull().default(false),
  isActive: boolean("isActive").notNull().default(true),
  displayOrder: int("displayOrder").notNull().default(0),
  features: longtext("features"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_pricingPlans_isActive").on(t.isActive),
  uniqueIndex("idx_pricingPlans_planType").on(t.planType),
]);
export type PricingPlan = typeof pricingPlans.$inferSelect;
export type InsertPricingPlan = typeof pricingPlans.$inferInsert;

export const upgradeRecommendations = mysqlTable("upgrade_recommendations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  currentPlan: varchar("currentPlan", { length: 50 }).notNull(),
  recommendedPlan: varchar("recommendedPlan", { length: 50 }).notNull(),
  reason: text("reason"),
  triggerMetric: varchar("triggerMetric", { length: 100 }),
  triggerValue: decimal("triggerValue", { precision: 10, scale: 2 }),
  triggerThreshold: decimal("triggerThreshold", { precision: 10, scale: 2 }),
  status: mysqlEnum("status", ["pending", "viewed", "accepted", "dismissed"]).notNull().default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_upgradeRecommendations_tenantId").on(t.tenantId),
]);
export type UpgradeRecommendation = typeof upgradeRecommendations.$inferSelect;
export type InsertUpgradeRecommendation = typeof upgradeRecommendations.$inferInsert;

// ─── Alert Module Tables ──────────────────────────────────────────────────────

export const alertLogs = mysqlTable("alert_logs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  alertType: varchar("alertType", { length: 100 }).notNull(),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).notNull().default("medium"),
  metricName: varchar("metricName", { length: 100 }),
  currentValue: decimal("currentValue", { precision: 15, scale: 4 }),
  thresholdValue: decimal("thresholdValue", { precision: 15, scale: 4 }),
  message: text("message"),
  emailSent: boolean("emailSent").notNull().default(false),
  acknowledged: boolean("acknowledged").notNull().default(false),
  acknowledgedBy: int("acknowledgedBy").references(() => users.id, { onDelete: "set null" }),
  acknowledgedAt: timestamp("acknowledgedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_alertLogs_tenantId_alertType").on(t.tenantId, t.alertType),
  index("idx_alertLogs_tenantId_createdAt").on(t.tenantId, t.createdAt),
]);
export type AlertLog = typeof alertLogs.$inferSelect;
export type InsertAlertLog = typeof alertLogs.$inferInsert;

export const alertSuppressions = mysqlTable("alert_suppressions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  alertType: varchar("alertType", { length: 100 }).notNull(),
  startTime: timestamp("startTime").notNull(),
  endTime: timestamp("endTime").notNull(),
  reason: text("reason"),
  createdBy: int("createdBy").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_alertSuppressions_tenantId_alertType").on(t.tenantId, t.alertType),
  index("idx_alertSuppressions_timeRange").on(t.startTime, t.endTime),
]);
export type AlertSuppression = typeof alertSuppressions.$inferSelect;
export type InsertAlertSuppression = typeof alertSuppressions.$inferInsert;

export const alertNotifications = mysqlTable("alert_notifications", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  alertLogId: int("alertLogId").references(() => alertLogs.id, { onDelete: "cascade" }),
  recipientEmail: varchar("recipientEmail", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["pending", "sent", "failed", "bounced"]).notNull().default("pending"),
  attemptCount: int("attemptCount").notNull().default(0),
  lastError: text("lastError"),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_alertNotifications_tenantId_status").on(t.tenantId, t.status),
  index("idx_alertNotifications_alertLogId").on(t.alertLogId),
]);
export type AlertNotification = typeof alertNotifications.$inferSelect;
export type InsertAlertNotification = typeof alertNotifications.$inferInsert;

// ─── Notification Module Tables ───────────────────────────────────────────────

export const notificationDeliveryLog = mysqlTable("notification_delivery_log", {
  id: int("id").autoincrement().primaryKey(),
  notificationId: int("notificationId").notNull().references(() => lenderNotifications.id, { onDelete: "cascade" }),
  channel: varchar("channel", { length: 50 }).notNull(),
  status: mysqlEnum("status", ["pending", "sent", "failed", "delivered", "bounced"]).notNull().default("pending"),
  attemptCount: int("attemptCount").notNull().default(0),
  lastError: text("lastError"),
  nextRetryAt: timestamp("nextRetryAt"),
  sentAt: timestamp("sentAt"),
  deliveredAt: timestamp("deliveredAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_notificationDeliveryLog_notificationId").on(t.notificationId),
  index("idx_notificationDeliveryLog_status_nextRetry").on(t.status, t.nextRetryAt),
]);
export type NotificationDeliveryLogEntry = typeof notificationDeliveryLog.$inferSelect;
export type InsertNotificationDeliveryLogEntry = typeof notificationDeliveryLog.$inferInsert;

export const notificationAuditLog = mysqlTable("notification_audit_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  notificationId: int("notificationId").references(() => lenderNotifications.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  channel: varchar("channel", { length: 50 }),
  status: varchar("status", { length: 50 }),
  metadata: longtext("metadata"),
  performedBy: int("performedBy").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_notificationAuditLog_tenantId_createdAt").on(t.tenantId, t.createdAt),
  index("idx_notificationAuditLog_notificationId").on(t.notificationId),
]);
export type NotificationAuditLogEntry = typeof notificationAuditLog.$inferSelect;
export type InsertNotificationAuditLogEntry = typeof notificationAuditLog.$inferInsert;
