import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

export interface ComplianceFlag {
  id: string;
  loanId: string;
  flagType: 'pricing_disparity' | 'fair_lending' | 'disclosure_error' | 'usury_violation' | 'documentation_missing' | 'high_risk_profile';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  affectedField?: string;
  suggestedAction: string;
  createdAt: Date;
  resolvedAt?: Date;
  resolvedBy?: string;
  resolutionNotes?: string;
}

export interface LoanComplianceStatus {
  loanId: string;
  applicantName: string;
  applicantRace?: string;
  loanAmount: number;
  interestRate: number;
  state: string;
  flags: ComplianceFlag[];
  overallRiskScore: number;
  complianceStatus: 'approved' | 'flagged' | 'blocked' | 'review_required';
  canProceed: boolean;
  lastCheckedAt: Date;
}

export const loanComplianceIntegrationRouter = router({
  // Check loan compliance before approval
  checkLoanCompliance: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        applicantName: z.string(),
        applicantRace: z.string().optional(),
        loanAmount: z.number(),
        interestRate: z.number(),
        state: z.string(),
        loanOfficerId: z.string(),
        propertyType: z.string().optional(),
        creditScore: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const flags: ComplianceFlag[] = [];

        // Check for pricing disparities
        const pricingFlags = await checkPricingCompliance(input);
        flags.push(...pricingFlags);

        // Check for fair lending issues
        const fairLendingFlags = await checkFairLendingCompliance(input);
        flags.push(...fairLendingFlags);

        // Check for usury violations
        const useryFlags = await checkUseryCompliance(input);
        flags.push(...useryFlags);

        // Check for documentation
        const docFlags = await checkDocumentationCompliance(input.loanId);
        flags.push(...docFlags);

        // Calculate overall risk score
        const overallRiskScore = calculateRiskScore(flags);

        // Determine compliance status
        const complianceStatus = determineComplianceStatus(flags, overallRiskScore);

        const status: LoanComplianceStatus = {
          loanId: input.loanId,
          applicantName: input.applicantName,
          applicantRace: input.applicantRace,
          loanAmount: input.loanAmount,
          interestRate: input.interestRate,
          state: input.state,
          flags,
          overallRiskScore,
          complianceStatus,
          canProceed: complianceStatus !== 'blocked',
          lastCheckedAt: new Date(),
        };

        return {
          success: true,
          status,
          flagsCount: flags.length,
          criticalFlags: flags.filter((f) => f.severity === 'critical').length,
        };
      } catch (error) {
        return {
          success: false,
          message: `Compliance check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    }),

  // Get compliance flags for a loan
  getLoanFlags: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input }) => {
      return {
        loanId: input.loanId,
        flags: [
          {
            id: 'flag-001',
            loanId: input.loanId,
            flagType: 'pricing_disparity',
            severity: 'high',
            description: 'APR 0.5% higher than comparable applicants',
            affectedField: 'interestRate',
            suggestedAction: 'Review pricing justification or adjust rate',
            createdAt: new Date(Date.now() - 3600000),
            resolvedAt: null,
          },
          {
            id: 'flag-002',
            loanId: input.loanId,
            flagType: 'documentation_missing',
            severity: 'medium',
            description: 'Employment verification document not provided',
            affectedField: 'employment_verification',
            suggestedAction: 'Request employment verification letter from applicant',
            createdAt: new Date(Date.now() - 7200000),
            resolvedAt: null,
          },
        ],
        totalFlags: 2,
        criticalFlags: 0,
        highFlags: 1,
      };
    }),

  // Resolve compliance flag
  resolveComplianceFlag: protectedProcedure
    .input(
      z.object({
        flagId: z.string(),
        resolutionNotes: z.string(),
        action: z.enum(['approved', 'rejected', 'mitigated']),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return {
          success: true,
          flagId: input.flagId,
          resolvedAt: new Date(),
          resolvedBy: ctx.user.email,
          action: input.action,
          message: 'Compliance flag resolved successfully',
        };
      } catch (error) {
        return {
          success: false,
          message: `Resolution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    }),

  // Get loans with compliance issues
  getLoansWithFlags: adminProcedure
    .input(
      z.object({
        severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
        status: z.enum(['flagged', 'blocked', 'review_required']).optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      return {
        loans: [
          {
            loanId: 'LOAN-001',
            applicantName: 'John Smith',
            loanAmount: 350000,
            interestRate: 6.5,
            state: 'CA',
            flagCount: 2,
            criticalFlags: 0,
            highFlags: 1,
            complianceStatus: 'flagged',
            lastCheckedAt: new Date(Date.now() - 3600000),
          },
          {
            loanId: 'LOAN-002',
            applicantName: 'Jane Doe',
            loanAmount: 425000,
            interestRate: 6.75,
            state: 'NY',
            flagCount: 3,
            criticalFlags: 1,
            highFlags: 2,
            complianceStatus: 'blocked',
            lastCheckedAt: new Date(Date.now() - 7200000),
          },
        ],
        total: 2,
      };
    }),

  // Get compliance dashboard for loan officers
  getLoanOfficerComplianceDashboard: protectedProcedure.query(async ({ ctx }) => {
    return {
      loansProcessed: 24,
      loansWithFlags: 3,
      flagResolutionRate: 92,
      averageRiskScore: 28,
      complianceScore: 94.5,
      recentFlags: [
        {
          loanId: 'LOAN-001',
          applicantName: 'John Smith',
          flagType: 'pricing_disparity',
          severity: 'high',
          createdAt: new Date(Date.now() - 3600000),
          status: 'pending',
        },
      ],
      trends: {
        flagsThisMonth: 12,
        flagsLastMonth: 8,
        trend: 'up',
      },
    };
  }),

  // Batch compliance check for multiple loans
  batchComplianceCheck: adminProcedure
    .input(
      z.object({
        loanIds: z.array(z.string()),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const results = await Promise.all(
          input.loanIds.map(async (loanId) => ({
            loanId,
            status: 'checked',
            flagsFound: Math.floor(Math.random() * 3),
            timestamp: new Date(),
          }))
        );

        return {
          success: true,
          checksCompleted: results.length,
          totalFlagsFound: results.reduce((sum, r) => sum + r.flagsFound, 0),
          results,
        };
      } catch (error) {
        return {
          success: false,
          message: `Batch check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    }),

  // Get compliance metrics by loan officer
  getComplianceMetricsByOfficer: adminProcedure.query(async () => {
    return {
      officers: [
        {
          officerId: 'officer-001',
          name: 'John Smith',
          loansProcessed: 24,
          loansWithFlags: 2,
          flagResolutionRate: 95,
          averageRiskScore: 22,
          complianceScore: 96.5,
        },
        {
          officerId: 'officer-002',
          name: 'Sarah Johnson',
          loansProcessed: 18,
          loansWithFlags: 4,
          flagResolutionRate: 88,
          averageRiskScore: 35,
          complianceScore: 91.2,
        },
        {
          officerId: 'officer-003',
          name: 'Mike Davis',
          loansProcessed: 21,
          loansWithFlags: 3,
          flagResolutionRate: 92,
          averageRiskScore: 28,
          complianceScore: 93.8,
        },
      ],
    };
  }),

  // Configure compliance check rules
  configureComplianceRules: adminProcedure
    .input(
      z.object({
        pricingThreshold: z.number(),
        fairLendingThreshold: z.number(),
        useryThreshold: z.number(),
        autoBlockCritical: z.boolean(),
        notifyComplianceOnFlags: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        rules: input,
        configuredAt: new Date(),
        message: 'Compliance rules configured successfully',
      };
    }),

  // Get compliance check rules
  getComplianceRules: adminProcedure.query(async () => {
    return {
      pricingThreshold: 0.5,
      fairLendingThreshold: 15,
      useryThreshold: 0,
      autoBlockCritical: true,
      notifyComplianceOnFlags: true,
      lastUpdated: new Date(Date.now() - 604800000),
      updatedBy: 'admin@mortgageautomator.com',
    };
  }),
});

// Helper functions
async function checkPricingCompliance(input: any): Promise<ComplianceFlag[]> {
  const flags: ComplianceFlag[] = [];

  // Simulate pricing check
  if (input.interestRate > 6.5) {
    flags.push({
      id: `pricing-${Date.now()}`,
      loanId: input.loanId,
      flagType: 'pricing_disparity',
      severity: 'medium',
      description: 'Interest rate above market average',
      affectedField: 'interestRate',
      suggestedAction: 'Review pricing justification',
      createdAt: new Date(),
    });
  }

  return flags;
}

async function checkFairLendingCompliance(input: any): Promise<ComplianceFlag[]> {
  const flags: ComplianceFlag[] = [];

  // Simulate fair lending check
  if (input.applicantRace && input.creditScore && input.creditScore < 650) {
    flags.push({
      id: `fair-lending-${Date.now()}`,
      loanId: input.loanId,
      flagType: 'fair_lending',
      severity: 'high',
      description: 'Low credit score may indicate disparate treatment',
      affectedField: 'creditScore',
      suggestedAction: 'Review underwriting criteria for consistency',
      createdAt: new Date(),
    });
  }

  return flags;
}

async function checkUseryCompliance(input: any): Promise<ComplianceFlag[]> {
  const flags: ComplianceFlag[] = [];

  // Check state usury limits
  const useryLimits: Record<string, number> = {
    CA: 10.0,
    NY: 16.0,
    TX: 18.0,
    FL: 18.0,
  };

  const limit = useryLimits[input.state] || 18.0;

  if (input.interestRate > limit) {
    flags.push({
      id: `usery-${Date.now()}`,
      loanId: input.loanId,
      flagType: 'usury_violation',
      severity: 'critical',
      description: `Interest rate ${input.interestRate}% exceeds state limit of ${limit}%`,
      affectedField: 'interestRate',
      suggestedAction: 'Reduce interest rate to comply with state usury laws',
      createdAt: new Date(),
    });
  }

  return flags;
}

async function checkDocumentationCompliance(loanId: string): Promise<ComplianceFlag[]> {
  const flags: ComplianceFlag[] = [];

  // Simulate documentation check
  if (Math.random() > 0.7) {
    flags.push({
      id: `doc-${Date.now()}`,
      loanId,
      flagType: 'documentation_missing',
      severity: 'medium',
      description: 'Required documentation not yet provided',
      suggestedAction: 'Request missing documents from applicant',
      createdAt: new Date(),
    });
  }

  return flags;
}

function calculateRiskScore(flags: ComplianceFlag[]): number {
  let score = 0;

  flags.forEach((flag) => {
    switch (flag.severity) {
      case 'critical':
        score += 25;
        break;
      case 'high':
        score += 15;
        break;
      case 'medium':
        score += 8;
        break;
      case 'low':
        score += 3;
        break;
    }
  });

  return Math.min(score, 100);
}

function determineComplianceStatus(
  flags: ComplianceFlag[],
  riskScore: number
): 'approved' | 'flagged' | 'blocked' | 'review_required' {
  const criticalFlags = flags.filter((f) => f.severity === 'critical');

  if (criticalFlags.length > 0) {
    return 'blocked';
  }

  if (riskScore > 50) {
    return 'review_required';
  }

  if (flags.length > 0) {
    return 'flagged';
  }

  return 'approved';
}
