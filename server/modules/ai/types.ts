/**
 * AI Module Type Definitions
 * Shared types for credit scoring, document analysis, and risk assessment
 */

export interface CreditScoreInput {
  borrowerId: string;
  loanAmount: number;
  loanTerm: number;
  loanType: 'bridge' | 'construction' | 'rehab' | 'commercial';
  borrowerProfile: {
    name: string;
    email: string;
    phone?: string;
    businessType?: string;
    yearsInBusiness?: number;
    creditHistory?: string;
    previousLoans?: number;
  };
  financialData?: {
    annualIncome?: number;
    netWorth?: number;
    liquidAssets?: number;
    debtToIncomeRatio?: number;
    creditScore?: number;
    bankruptcyHistory?: string;
  };
  propertyData?: {
    address: string;
    propertyType: string;
    estimatedValue: number;
    existingLiens?: number;
  };
}

export interface CreditScoreOutput {
  borrowerId: string;
  creditScore: number; // 0-100
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: RiskFactor[];
  strengths: string[];
  concerns: string[];
  recommendation: 'approve' | 'approve_with_conditions' | 'decline' | 'review';
  confidence: number; // 0-100
  reasoning: string;
  generatedAt: Date;
}

export interface RiskFactor {
  name: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  impact: number; // -10 to -50 (negative impact on score)
}

export interface DocumentAnalysisInput {
  documentId: string;
  documentType: 'bank_statement' | 'tax_return' | 'pay_stub' | 'property_appraisal' | 'other';
  documentUrl: string;
  borrowerId: string;
  documentDate?: Date;
}

export interface DocumentAnalysisOutput {
  documentId: string;
  documentType: string;
  extractedData: Record<string, any>;
  confidence: number; // 0-100
  validationStatus: 'valid' | 'partial' | 'invalid';
  warnings: string[];
  keyMetrics: {
    [key: string]: number | string;
  };
  generatedAt: Date;
}

export interface RiskAssessmentInput {
  borrowerId: string;
  creditScore: CreditScoreOutput;
  documentAnalysis: DocumentAnalysisOutput[];
  loanDetails: {
    amount: number;
    term: number;
    type: string;
  };
}

export interface RiskAssessmentOutput {
  borrowerId: string;
  overallRiskRating: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number; // 0-100
  creditScoreWeight: number;
  documentQualityWeight: number;
  financialHealthWeight: number;
  riskFactors: RiskFactor[];
  mitigatingFactors: string[];
  recommendations: string[];
  approvalProbability: number; // 0-100
  suggestedConditions: string[];
  generatedAt: Date;
}

export interface AIScoreOverride {
  id: string;
  borrowerId: string;
  scoreType: 'credit' | 'document' | 'risk';
  originalScore: number;
  overriddenScore: number;
  reason: string;
  overriddenBy: string;
  overriddenAt: Date;
  notes?: string;
}

export interface AIMetrics {
  totalScoresGenerated: number;
  averageProcessingTime: number; // ms
  averageConfidence: number;
  approvalRate: number;
  declineRate: number;
  conditionRate: number;
  overrideRate: number;
  lastUpdated: Date;
}

export interface LLMResponse {
  success: boolean;
  data?: any;
  error?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}
