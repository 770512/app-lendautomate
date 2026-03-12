import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const officerPerformanceDashboardRouter = router({
  // Get officer performance overview
  getOfficerPerformanceOverview: protectedProcedure
    .input(z.object({ officerId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return {
        officers: [
          {
            id: 'officer-001',
            name: 'John Smith',
            role: 'Compliance Officer',
            loansProcessed: 156,
            violationRate: 0.08,
            remediationTime: 12,
            trainingCompletion: 95,
            certifications: 3,
            performanceScore: 92,
            trend: 'up',
          },
          {
            id: 'officer-002',
            name: 'Jane Doe',
            role: 'Senior Compliance Officer',
            loansProcessed: 203,
            violationRate: 0.05,
            remediationTime: 8,
            trainingCompletion: 100,
            certifications: 5,
            performanceScore: 96,
            trend: 'up',
          },
          {
            id: 'officer-003',
            name: 'Mike Johnson',
            role: 'Compliance Officer',
            loansProcessed: 98,
            violationRate: 0.12,
            remediationTime: 18,
            trainingCompletion: 78,
            certifications: 2,
            performanceScore: 82,
            trend: 'down',
          },
        ],
      };
    }),

  // Get individual officer metrics
  getOfficerMetrics: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        officer: {
          id: input.officerId,
          name: 'John Smith',
          metrics: {
            loansProcessed: 156,
            violationRate: 0.08,
            averageRemediationTime: 12,
            trainingCompletion: 95,
            certifications: 3,
            performanceScore: 92,
            complianceScore: 88,
            fairLendingScore: 94,
            disclosureScore: 90,
          },
          trends: {
            loansProcessedTrend: 'up',
            violationRateTrend: 'down',
            remediationTimeTrend: 'down',
            performanceScoreTrend: 'up',
          },
        },
      };
    }),

  // Get officer violation history
  getOfficerViolationHistory: protectedProcedure
    .input(z.object({ officerId: z.string(), limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      return {
        violations: [
          {
            id: 'viol-001',
            loanId: 'LOAN-2024-001',
            type: 'Disclosure Error',
            severity: 'high',
            date: new Date(Date.now() - 604800000),
            status: 'resolved',
            remediationTime: 10,
          },
          {
            id: 'viol-002',
            loanId: 'LOAN-2024-002',
            type: 'Documentation',
            severity: 'medium',
            date: new Date(Date.now() - 1209600000),
            status: 'resolved',
            remediationTime: 15,
          },
          {
            id: 'viol-003',
            loanId: 'LOAN-2024-003',
            type: 'Fair Lending',
            severity: 'critical',
            date: new Date(Date.now() - 1814400000),
            status: 'resolved',
            remediationTime: 8,
          },
        ],
        total: 3,
      };
    }),

  // Get officer training status
  getOfficerTrainingStatus: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        trainings: [
          {
            id: 'training-001',
            title: 'TRID Compliance Essentials',
            status: 'completed',
            completedDate: new Date(Date.now() - 2592000000),
            expiryDate: new Date(Date.now() + 31536000000),
            score: 92,
          },
          {
            id: 'training-002',
            title: 'Fair Lending Practices',
            status: 'completed',
            completedDate: new Date(Date.now() - 5184000000),
            expiryDate: new Date(Date.now() + 15552000000),
            score: 88,
          },
          {
            id: 'training-003',
            title: 'Anti-Money Laundering',
            status: 'in_progress',
            completedDate: null,
            expiryDate: new Date(Date.now() + 604800000),
            score: null,
          },
        ],
        completionRate: 95,
        expiringCertifications: 1,
      };
    }),

  // Get officer comparative analysis
  getOfficerComparativeAnalysis: protectedProcedure.query(async ({ ctx }) => {
    return {
      comparison: {
        averageViolationRate: 0.083,
        averageRemediationTime: 13,
        averageTrainingCompletion: 91,
        averagePerformanceScore: 90,
        topPerformer: { name: 'Jane Doe', score: 96 },
        needsImprovement: { name: 'Mike Johnson', score: 82 },
      },
    };
  }),

  // Get officer workload
  getOfficerWorkload: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        workload: {
          activeLoans: 45,
          pendingViolations: 3,
          pendingRemediation: 2,
          trainingDue: 1,
          certificationExpiring: 0,
          averageLoansPerDay: 8,
          workloadScore: 85,
        },
      };
    }),

  // Get officer performance trends
  getOfficerPerformanceTrends: protectedProcedure
    .input(z.object({ officerId: z.string(), period: z.enum(['week', 'month', 'quarter', 'year']) }))
    .query(async ({ ctx, input }) => {
      return {
        trends: [
          { date: '2026-03-01', score: 88, violations: 2, remediations: 1 },
          { date: '2026-03-02', score: 90, violations: 1, remediations: 2 },
          { date: '2026-03-03', score: 92, violations: 0, remediations: 1 },
        ],
        averageScore: 90,
        trend: 'up',
        trendPercentage: 4.5,
      };
    }),

  // Get team performance comparison
  getTeamPerformanceComparison: protectedProcedure.query(async ({ ctx }) => {
    return {
      teamComparison: [
        {
          department: 'Compliance',
          averageScore: 90,
          officers: 5,
          violations: 12,
          trend: 'up',
        },
        {
          department: 'Origination',
          averageScore: 85,
          officers: 8,
          violations: 18,
          trend: 'down',
        },
        {
          department: 'Servicing',
          averageScore: 88,
          officers: 6,
          violations: 10,
          trend: 'stable',
        },
      ],
    };
  }),

  // Get officer certifications
  getOfficerCertifications: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        certifications: [
          {
            id: 'cert-001',
            name: 'TRID Certification',
            issuer: 'CFPB',
            issuedDate: new Date(Date.now() - 31536000000),
            expiryDate: new Date(Date.now() + 31536000000),
            status: 'active',
          },
          {
            id: 'cert-002',
            name: 'Fair Lending Certification',
            issuer: 'OCC',
            issuedDate: new Date(Date.now() - 63072000000),
            expiryDate: new Date(Date.now() + 15552000000),
            status: 'active',
          },
          {
            id: 'cert-003',
            name: 'AML Certification',
            issuer: 'FinCEN',
            issuedDate: new Date(Date.now() - 15552000000),
            expiryDate: new Date(Date.now() - 604800000),
            status: 'expired',
          },
        ],
      };
    }),

  // Get officer recommendations
  getOfficerRecommendations: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        recommendations: [
          {
            id: 'rec-001',
            type: 'training',
            title: 'Complete AML Certification Renewal',
            priority: 'high',
            dueDate: new Date(Date.now() + 604800000),
          },
          {
            id: 'rec-002',
            type: 'performance',
            title: 'Reduce Violation Rate by 20%',
            priority: 'medium',
            dueDate: new Date(Date.now() + 2592000000),
          },
          {
            id: 'rec-003',
            type: 'development',
            title: 'Attend Advanced Fair Lending Workshop',
            priority: 'medium',
            dueDate: new Date(Date.now() + 5184000000),
          },
        ],
      };
    }),

  // Get officer scorecard
  getOfficerScorecard: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        scorecard: {
          overallScore: 92,
          categories: [
            { name: 'Compliance', score: 94, weight: 0.3 },
            { name: 'Efficiency', score: 88, weight: 0.2 },
            { name: 'Training', score: 95, weight: 0.2 },
            { name: 'Customer Service', score: 90, weight: 0.15 },
            { name: 'Leadership', score: 92, weight: 0.15 },
          ],
          rating: 'Excellent',
          lastUpdated: new Date(),
        },
      };
    }),

  // Export officer performance report
  exportOfficerPerformanceReport: protectedProcedure
    .input(z.object({ officerId: z.string(), format: z.enum(['pdf', 'excel', 'csv']) }))
    .query(async ({ ctx, input }) => {
      return {
        reportId: 'report-' + Math.random().toString(36).substr(2, 9),
        officerId: input.officerId,
        format: input.format,
        downloadUrl: 'https://storage.example.com/reports/officer-performance.pdf',
        expiresAt: new Date(Date.now() + 604800000),
      };
    }),

  // Get officer feedback
  getOfficerFeedback: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        feedback: [
          {
            id: 'feedback-001',
            from: 'Manager',
            date: new Date(Date.now() - 2592000000),
            rating: 5,
            comment: 'Excellent compliance record and attention to detail',
          },
          {
            id: 'feedback-002',
            from: 'Peer',
            date: new Date(Date.now() - 5184000000),
            rating: 4,
            comment: 'Good team player, always willing to help',
          },
        ],
        averageRating: 4.5,
      };
    }),

  // Get officer goals
  getOfficerGoals: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        goals: [
          {
            id: 'goal-001',
            title: 'Reduce Violation Rate',
            target: 0.05,
            current: 0.08,
            progress: 37,
            dueDate: new Date(Date.now() + 2592000000),
            status: 'in_progress',
          },
          {
            id: 'goal-002',
            title: 'Complete All Certifications',
            target: 5,
            current: 4,
            progress: 80,
            dueDate: new Date(Date.now() + 604800000),
            status: 'in_progress',
          },
          {
            id: 'goal-003',
            title: 'Improve Customer Satisfaction',
            target: 95,
            current: 92,
            progress: 97,
            dueDate: new Date(Date.now() + 1209600000),
            status: 'in_progress',
          },
        ],
      };
    }),
});
