// Deal Status Constants
export const DEAL_STATUSES = {
  APPLICATION: 'application',
  PROCESSING: 'processing',
  UNDERWRITING: 'underwriting',
  APPROVED: 'approved',
  CONDITIONAL: 'conditional',
  CLEAR_TO_CLOSE: 'clear_to_close',
  CLOSING: 'closing',
  FUNDED: 'funded',
  WITHDRAWN: 'withdrawn',
  DENIED: 'denied',
} as const;

export type DealStatus = (typeof DEAL_STATUSES)[keyof typeof DEAL_STATUSES];

// Condition Types
export const CONDITION_TYPES = {
  PTD: 'ptd', // Prior to Docs
  PTC: 'ptc', // Prior to Closing
  PTP: 'ptp', // Prior to Purchase
  OTHER: 'other',
} as const;

export type ConditionType = (typeof CONDITION_TYPES)[keyof typeof CONDITION_TYPES];

// Delinquency Tiers
export const DPD_TIERS = {
  CURRENT: 'current',
  DPD_30: 'dpd_30',
  DPD_60: 'dpd_60',
  DPD_90_PLUS: 'dpd_90_plus',
} as const;

export type DpdTier = (typeof DPD_TIERS)[keyof typeof DPD_TIERS];

// Collection Call Outcomes
export const COLLECTION_OUTCOMES = {
  CONTACTED: 'contacted',
  NOT_CONTACTED: 'not_contacted',
  LEFT_MESSAGE: 'left_message',
  PROMISED: 'promised',
  PAID: 'paid',
  DISPUTE: 'dispute',
} as const;

export type CollectionOutcome = (typeof COLLECTION_OUTCOMES)[keyof typeof COLLECTION_OUTCOMES];

// Collection Status
export const COLLECTION_STATUSES = {
  OPEN: 'open',
  CONTACTED: 'contacted',
  PROMISED: 'promised',
  PAID: 'paid',
  CLOSED: 'closed',
} as const;

export type CollectionStatus = (typeof COLLECTION_STATUSES)[keyof typeof COLLECTION_STATUSES];

// Document Types
export const DOCUMENT_TYPES = {
  APPRAISAL: 'appraisal',
  TITLE_REPORT: 'title_report',
  CREDIT_REPORT: 'credit_report',
  PAY_STUBS: 'pay_stubs',
  TAX_RETURNS: 'tax_returns',
  BANK_STATEMENTS: 'bank_statements',
  LOAN_APPLICATION: 'loan_application',
  PROMISSORY_NOTE: 'promissory_note',
  MORTGAGE: 'mortgage',
  CLOSING_DISCLOSURE: 'closing_disclosure',
  OTHER: 'other',
} as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[keyof typeof DOCUMENT_TYPES];

// User Roles
export const USER_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  LOAN_OFFICER: 'loan_officer',
  UNDERWRITER: 'underwriter',
  PROCESSOR: 'processor',
  COLLECTIONS_AGENT: 'collections_agent',
  BROKER: 'broker',
  INVESTOR: 'investor',
  BORROWER: 'borrower',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

// Notification Channels
export const NOTIFICATION_CHANNELS = {
  IN_APP: 'in_app',
  EMAIL: 'email',
  SMS: 'sms',
  PUSH: 'push',
  SLACK: 'slack',
} as const;

export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

// Alert Severity Levels
export const ALERT_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;

export type AlertSeverity = (typeof ALERT_SEVERITY)[keyof typeof ALERT_SEVERITY];

// Pagination
export const PAGINATION = {
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  DEFAULT_OFFSET: 0,
} as const;

// Timeouts (in milliseconds)
export const TIMEOUTS = {
  API_REQUEST: 30000,
  SYNC_RETRY: 5000,
  DEBOUNCE: 300,
  THROTTLE: 1000,
} as const;

// Cache Durations (in seconds)
export const CACHE_DURATIONS = {
  SHORT: 5 * 60, // 5 minutes
  MEDIUM: 30 * 60, // 30 minutes
  LONG: 24 * 60 * 60, // 24 hours
} as const;
