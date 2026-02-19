import {
  boolean,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  index,
  uniqueIndex,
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
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = typeof tenants.$inferInsert;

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
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  status: mysqlEnum("status", ["active", "inactive", "pending"]).default("active").notNull(),
  mfaEnabled: boolean("mfaEnabled").default(false).notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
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
  // Portal
  borrowerPortalEnabled: boolean("borrowerPortalEnabled").default(false).notNull(),
  investorPortalEnabled: boolean("investorPortalEnabled").default(false).notNull(),
  // Extra settings as JSON
  settings: json("settings").$type<Record<string, unknown>>(),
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

  // Timestamps
  lastContactedAt: timestamp("lastContactedAt"),
  followUpAt: timestamp("followUpAt"),
  convertedAt: timestamp("convertedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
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
