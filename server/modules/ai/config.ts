/**
 * AI Module Configuration
 * Settings for LLM, credit scoring, document analysis, and risk assessment
 */

export const aiConfig = {
  // LLM Configuration
  llm: {
    model: 'claude-3-5-sonnet-20241022', // Latest Claude model
    maxTokens: 2000,
    temperature: 0.3, // Lower temperature for consistent scoring
    topP: 0.9,
    timeout: 30000, // 30 seconds
  },

  // Credit Scoring Configuration
  creditScoring: {
    enabled: true,
    minConfidence: 0.7, // 70% minimum confidence
    scoreThresholds: {
      low: 70,      // 70+ = Low risk
      medium: 50,   // 50-69 = Medium risk
      high: 30,     // 30-49 = High risk
      critical: 0,  // 0-29 = Critical risk
    },
    weights: {
      financialHealth: 0.35,
      creditHistory: 0.25,
      loanStructure: 0.20,
      collateral: 0.15,
      experience: 0.05,
    },
    riskFactors: {
      highDebtToIncomeRatio: -15,
      poorCreditScore: -20,
      shortBusinessHistory: -10,
      noCollateral: -25,
      previousDefaults: -30,
      lowLiquidity: -12,
      highLoanAmount: -8,
    },
  },

  // Document Analysis Configuration
  documentAnalysis: {
    enabled: true,
    supportedTypes: ['bank_statement', 'tax_return', 'pay_stub', 'property_appraisal'],
    minConfidence: 0.75, // 75% minimum confidence
    maxDocumentSize: 10 * 1024 * 1024, // 10MB
    extractionFields: {
      bank_statement: [
        'account_number',
        'account_balance',
        'average_balance',
        'transaction_history',
        'deposits',
        'withdrawals',
        'account_holder_name',
      ],
      tax_return: [
        'gross_income',
        'net_income',
        'tax_liability',
        'filing_status',
        'business_income',
        'deductions',
        'tax_year',
      ],
      pay_stub: [
        'gross_pay',
        'net_pay',
        'employer_name',
        'employee_name',
        'pay_period',
        'ytd_earnings',
        'deductions',
      ],
      property_appraisal: [
        'property_address',
        'appraised_value',
        'property_type',
        'square_footage',
        'lot_size',
        'condition',
        'comparable_sales',
      ],
    },
  },

  // Risk Assessment Configuration
  riskAssessment: {
    enabled: true,
    ratingThresholds: {
      low: 70,      // 70+ = Low risk
      medium: 50,   // 50-69 = Medium risk
      high: 30,     // 30-49 = High risk
      critical: 0,  // 0-29 = Critical risk
    },
    weights: {
      creditScore: 0.40,
      documentQuality: 0.30,
      financialHealth: 0.20,
      collateralCoverage: 0.10,
    },
    approvalThresholds: {
      autoApprove: 75,           // >= 75 = Auto-approve
      requiresReview: 50,        // 50-74 = Requires review
      autoDecline: 25,           // < 25 = Auto-decline
    },
  },

  // Feature Flags
  features: {
    creditScoring: true,
    documentAnalysis: true,
    riskAssessment: true,
    auditTrail: true,
    scoreOverride: true,
    historicalTracking: true,
  },

  // Caching Configuration
  cache: {
    enabled: true,
    ttl: 24 * 60 * 60 * 1000, // 24 hours
    maxSize: 1000, // Max cached scores
  },

  // Logging Configuration
  logging: {
    enabled: true,
    level: 'info', // 'debug', 'info', 'warn', 'error'
    logScores: true,
    logErrors: true,
    logLatency: true,
  },

  // Rate Limiting
  rateLimit: {
    enabled: true,
    requestsPerMinute: 100,
    requestsPerHour: 5000,
  },

  // Error Handling
  errorHandling: {
    retryAttempts: 3,
    retryDelayMs: 1000,
    fallbackScore: 50, // Default score if LLM fails
  },
};

export type AIConfig = typeof aiConfig;
