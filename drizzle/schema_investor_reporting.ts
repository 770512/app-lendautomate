import {
  varchar,
  decimal,
  date,
  timestamp,
  int,
  boolean,
  text,
  mysqlTable,
  primaryKey,
  foreignKey,
  index,
  unique,
} from 'drizzle-orm/mysql-core';

import { tenants, funds, investors } from './schema';

// ============================================================================
// TABLE 1: investor_statements
// Purpose: Store generated investor statements with performance metrics
// ============================================================================

export const investorStatements = mysqlTable(
  'investor_statements',
  {
    // Primary Key
    id: varchar('id', { length: 36 }).primaryKey().notNull(),

    // Foreign Keys
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    fundId: varchar('fundId', { length: 36 }).notNull(),
    investorId: varchar('investorId', { length: 36 }).notNull(),

    // Statement Period
    statementDate: date('statementDate').notNull(),
    statementPeriodStart: date('statementPeriodStart').notNull(),
    statementPeriodEnd: date('statementPeriodEnd').notNull(),

    // Capital Tracking
    capitalContributed: decimal('capitalContributed', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    capitalDistributed: decimal('capitalDistributed', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    currentNAV: decimal('currentNAV', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),

    // Performance Metrics
    totalReturn: decimal('totalReturn', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    irr: decimal('irr', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),

    // Distribution Details
    distributionAmount: decimal('distributionAmount', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    distributionDate: date('distributionDate'),
    distributionType: varchar('distributionType', { length: 50 }),

    // Capital Call Details
    capitalCallAmount: decimal('capitalCallAmount', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    capitalCallDueDate: date('capitalCallDueDate'),
    capitalCallStatus: varchar('capitalCallStatus', { length: 50 }).default('pending'),

    // Tax Information
    taxableIncome: decimal('taxableIncome', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    capitalGains: decimal('capitalGains', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    capitalLosses: decimal('capitalLosses', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),

    // Document Tracking
    statementUrl: text('statementUrl'),
    documentKey: varchar('documentKey', { length: 255 }),
    generatedAt: timestamp('generatedAt'),
    sentAt: timestamp('sentAt'),
    viewedAt: timestamp('viewedAt'),

    // Audit Fields
    createdAt: timestamp('createdAt').defaultNow().notNull(),
    updatedAt: timestamp('updatedAt').defaultNow().notNull().onUpdateNow(),
  },
  (table) => ({
    // Foreign Keys
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'fk_investor_statements_tenant',
    }).onDelete('cascade'),
    fkFund: foreignKey({
      columns: [table.fundId],
      foreignColumns: [funds.id],
      name: 'fk_investor_statements_fund',
    }).onDelete('cascade'),
    fkInvestor: foreignKey({
      columns: [table.investorId],
      foreignColumns: [investors.id],
      name: 'fk_investor_statements_investor',
    }).onDelete('cascade'),

    // Unique Constraints
    uniqueStatementPerPeriod: unique('unique_statement_per_period').on(
      table.fundId,
      table.investorId,
      table.statementDate
    ),

    // Indexes
    idxTenantFundInvestor: index('idx_tenant_fund_investor').on(
      table.tenantId,
      table.fundId,
      table.investorId
    ),
    idxStatementDate: index('idx_statement_date').on(table.statementDate),
    idxFundInvestorDate: index('idx_fund_investor_date').on(
      table.fundId,
      table.investorId,
      table.statementDate
    ),
    idxTenantDate: index('idx_tenant_date').on(table.tenantId, table.statementDate),
    idxSentAt: index('idx_sent_at').on(table.sentAt),
    idxViewedAt: index('idx_viewed_at').on(table.viewedAt),
  })
);

// ============================================================================
// TABLE 2: fund_performance_metrics
// Purpose: Cache fund-level performance metrics
// ============================================================================

export const fundPerformanceMetrics = mysqlTable(
  'fund_performance_metrics',
  {
    // Primary Key
    id: varchar('id', { length: 36 }).primaryKey().notNull(),

    // Foreign Keys
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    fundId: varchar('fundId', { length: 36 }).notNull(),

    // Metric Date
    asOfDate: date('asOfDate').notNull(),

    // Capital Metrics
    totalCapitalContributed: decimal('totalCapitalContributed', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    totalCapitalDistributed: decimal('totalCapitalDistributed', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    currentNAV: decimal('currentNAV', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),

    // Performance Metrics
    totalReturn: decimal('totalReturn', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    irr: decimal('irr', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),

    // Loan Portfolio Metrics
    loansOriginated: int('loansOriginated').notNull().default(0),
    loansActive: int('loansActive').notNull().default(0),
    loansMatured: int('loansMatured').notNull().default(0),
    loansDefaulted: int('loansDefaulted').notNull().default(0),

    // Income Metrics
    totalLoansOutstanding: decimal('totalLoansOutstanding', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    totalInterestEarned: decimal('totalInterestEarned', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    totalFeesEarned: decimal('totalFeesEarned', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),

    // Audit Fields
    createdAt: timestamp('createdAt').defaultNow().notNull(),
    updatedAt: timestamp('updatedAt').defaultNow().notNull().onUpdateNow(),
  },
  (table) => ({
    // Foreign Keys
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'fk_fund_metrics_tenant',
    }).onDelete('cascade'),
    fkFund: foreignKey({
      columns: [table.fundId],
      foreignColumns: [funds.id],
      name: 'fk_fund_metrics_fund',
    }).onDelete('cascade'),

    // Unique Constraints
    uniqueFundMetricsPerDate: unique('unique_fund_metrics_per_date').on(
      table.fundId,
      table.asOfDate
    ),

    // Indexes
    idxFundDate: index('idx_fund_date').on(table.fundId, table.asOfDate),
    idxTenantDate: index('idx_tenant_date').on(table.tenantId, table.asOfDate),
    idxAsOfDate: index('idx_as_of_date').on(table.asOfDate),
  })
);

// ============================================================================
// TABLE 3: statement_schedules
// Purpose: Track recurring statement generation schedules
// ============================================================================

export const statementSchedules = mysqlTable(
  'statement_schedules',
  {
    // Primary Key
    id: varchar('id', { length: 36 }).primaryKey().notNull(),

    // Foreign Keys
    tenantId: varchar('tenantId', { length: 36 }).notNull(),
    fundId: varchar('fundId', { length: 36 }).notNull(),

    // Schedule Configuration
    frequency: varchar('frequency', { length: 50 }).notNull(), // 'monthly', 'quarterly', 'annual'
    dayOfMonth: int('dayOfMonth'),
    dayOfWeek: int('dayOfWeek'),

    // Status
    isActive: boolean('isActive').default(true).notNull(),
    lastGeneratedAt: timestamp('lastGeneratedAt'),
    nextScheduledAt: timestamp('nextScheduledAt'),

    // Metadata
    createdBy: varchar('createdBy', { length: 36 }).notNull(),
    createdAt: timestamp('createdAt').defaultNow().notNull(),
    updatedAt: timestamp('updatedAt').defaultNow().notNull().onUpdateNow(),
  },
  (table) => ({
    // Foreign Keys
    fkTenant: foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'fk_statement_schedule_tenant',
    }).onDelete('cascade'),
    fkFund: foreignKey({
      columns: [table.fundId],
      foreignColumns: [funds.id],
      name: 'fk_statement_schedule_fund',
    }).onDelete('cascade'),

    // Indexes
    idxFundActive: index('idx_fund_active').on(table.fundId, table.isActive),
    idxNextScheduled: index('idx_next_scheduled').on(table.nextScheduledAt),
    idxTenantActive: index('idx_tenant_active').on(table.tenantId, table.isActive),
  })
);

// ============================================================================
// TABLE 4: statement_distributions
// Purpose: Track distributions included in statements
// ============================================================================

export const statementDistributions = mysqlTable(
  'statement_distributions',
  {
    // Primary Key
    id: varchar('id', { length: 36 }).primaryKey().notNull(),

    // Foreign Keys
    statementId: varchar('statementId', { length: 36 }).notNull(),
    fundId: varchar('fundId', { length: 36 }).notNull(),
    investorId: varchar('investorId', { length: 36 }).notNull(),

    // Distribution Details
    distributionDate: date('distributionDate').notNull(),
    distributionType: varchar('distributionType', { length: 50 }).notNull(),
    distributionAmount: decimal('distributionAmount', { precision: 15, scale: 2 }).notNull(),

    // Payment Details
    paymentMethod: varchar('paymentMethod', { length: 50 }),
    paymentStatus: varchar('paymentStatus', { length: 50 }).default('pending'),
    paymentDate: date('paymentDate'),

    // Audit Fields
    createdAt: timestamp('createdAt').defaultNow().notNull(),
  },
  (table) => ({
    // Foreign Keys
    fkStatement: foreignKey({
      columns: [table.statementId],
      foreignColumns: [investorStatements.id],
      name: 'fk_distribution_statement',
    }).onDelete('cascade'),
    fkFund: foreignKey({
      columns: [table.fundId],
      foreignColumns: [funds.id],
      name: 'fk_distribution_fund',
    }).onDelete('cascade'),
    fkInvestor: foreignKey({
      columns: [table.investorId],
      foreignColumns: [investors.id],
      name: 'fk_distribution_investor',
    }).onDelete('cascade'),

    // Indexes
    idxStatementId: index('idx_statement_id').on(table.statementId),
    idxInvestorDate: index('idx_investor_date').on(table.investorId, table.distributionDate),
    idxFundDate: index('idx_fund_date').on(table.fundId, table.distributionDate),
    idxPaymentStatus: index('idx_payment_status').on(table.paymentStatus),
  })
);

// ============================================================================
// TABLE 5: statement_capital_calls
// Purpose: Track capital calls included in statements
// ============================================================================

export const statementCapitalCalls = mysqlTable(
  'statement_capital_calls',
  {
    // Primary Key
    id: varchar('id', { length: 36 }).primaryKey().notNull(),

    // Foreign Keys
    statementId: varchar('statementId', { length: 36 }).notNull(),
    fundId: varchar('fundId', { length: 36 }).notNull(),
    investorId: varchar('investorId', { length: 36 }).notNull(),

    // Capital Call Details
    capitalCallDate: date('capitalCallDate').notNull(),
    capitalCallAmount: decimal('capitalCallAmount', { precision: 15, scale: 2 }).notNull(),
    dueDate: date('dueDate').notNull(),

    // Payment Tracking
    paymentStatus: varchar('paymentStatus', { length: 50 }).default('pending'),
    amountPaid: decimal('amountPaid', { precision: 15, scale: 2 })
      .notNull()
      .default('0'),
    paymentDate: date('paymentDate'),

    // Audit Fields
    createdAt: timestamp('createdAt').defaultNow().notNull(),
  },
  (table) => ({
    // Foreign Keys
    fkStatement: foreignKey({
      columns: [table.statementId],
      foreignColumns: [investorStatements.id],
      name: 'fk_capital_call_statement',
    }).onDelete('cascade'),
    fkFund: foreignKey({
      columns: [table.fundId],
      foreignColumns: [funds.id],
      name: 'fk_capital_call_fund',
    }).onDelete('cascade'),
    fkInvestor: foreignKey({
      columns: [table.investorId],
      foreignColumns: [investors.id],
      name: 'fk_capital_call_investor',
    }).onDelete('cascade'),

    // Indexes
    idxStatementId: index('idx_statement_id').on(table.statementId),
    idxInvestorDate: index('idx_investor_date').on(table.investorId, table.capitalCallDate),
    idxFundDate: index('idx_fund_date').on(table.fundId, table.capitalCallDate),
    idxPaymentStatus: index('idx_payment_status').on(table.paymentStatus),
    idxDueDate: index('idx_due_date').on(table.dueDate),
  })
);

// ============================================================================
// Type Exports for use in application
// ============================================================================

export type InvestorStatement = typeof investorStatements.$inferSelect;
export type NewInvestorStatement = typeof investorStatements.$inferInsert;

export type FundPerformanceMetric = typeof fundPerformanceMetrics.$inferSelect;
export type NewFundPerformanceMetric = typeof fundPerformanceMetrics.$inferInsert;

export type StatementSchedule = typeof statementSchedules.$inferSelect;
export type NewStatementSchedule = typeof statementSchedules.$inferInsert;

export type StatementDistribution = typeof statementDistributions.$inferSelect;
export type NewStatementDistribution = typeof statementDistributions.$inferInsert;

export type StatementCapitalCall = typeof statementCapitalCalls.$inferSelect;
export type NewStatementCapitalCall = typeof statementCapitalCalls.$inferInsert;
