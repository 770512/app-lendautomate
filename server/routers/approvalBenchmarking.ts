import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const approvalBenchmarkingRouter = router({
  // Get individual approver benchmarking
  getApproverBenchmark: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        approvers: [
          {
            approverId: 'user_001',
            name: 'John Smith',
            role: 'Compliance Officer',
            metrics: {
              averageTime: 2.1,
              teamAverage: 2.3,
              industryAverage: 2.5,
              percentile: 75,
              trend: 'improving',
            },
            performance: {
              vs_team: -0.2,
              vs_industry: -0.4,
              ranking: 1,
              score: 92,
            },
            recommendations: [
              'Continue current performance - exceeding expectations',
              'Consider mentoring other team members',
            ],
          },
          {
            approverId: 'user_002',
            name: 'Jane Doe',
            role: 'Compliance Manager',
            metrics: {
              averageTime: 2.8,
              teamAverage: 2.3,
              industryAverage: 2.5,
              percentile: 25,
              trend: 'declining',
            },
            performance: {
              vs_team: 0.5,
              vs_industry: 0.3,
              ranking: 3,
              score: 68,
            },
            recommendations: [
              'Review approval process for bottlenecks',
              'Consider additional training or resources',
              'Analyze complex report handling',
            ],
          },
          {
            approverId: 'user_003',
            name: 'Mike Johnson',
            role: 'Admin',
            metrics: {
              averageTime: 2.2,
              teamAverage: 2.3,
              industryAverage: 2.5,
              percentile: 65,
              trend: 'stable',
            },
            performance: {
              vs_team: -0.1,
              vs_industry: -0.3,
              ranking: 2,
              score: 85,
            },
            recommendations: [
              'Performance is solid - maintain current approach',
              'Explore opportunities for efficiency gains',
            ],
          },
        ],
      };
    }),

  // Get team benchmarking
  getTeamBenchmark: protectedProcedure.query(async ({ ctx }) => {
    return {
      teamMetrics: {
        averageApprovalTime: 2.3,
        industryAverage: 2.5,
        variance: -0.2,
        percentile: 72,
        trend: 'improving',
      },
      performance: {
        vs_industry: -0.2,
        ranking: 'Above Average',
        score: 82,
      },
      distribution: {
        excellent: 1,
        good: 1,
        average: 0,
        below_average: 1,
      },
      recommendations: [
        'Team is performing above industry average',
        'Focus on improving lowest performer',
        'Share best practices from top performers',
      ],
    };
  }),

  // Get industry benchmarks
  getIndustryBenchmarks: protectedProcedure
    .input(z.object({ reportType: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        industry: {
          p25: 1.8,
          p50: 2.5,
          p75: 3.2,
          p90: 4.0,
          p95: 4.5,
          average: 2.5,
        },
        byReportType: [
          {
            type: 'Regulatory',
            p50: 2.0,
            average: 2.2,
            your_average: 2.0,
            vs_industry: -0.2,
            ranking: 'Top 25%',
          },
          {
            type: 'Executive',
            p50: 2.8,
            average: 3.0,
            your_average: 2.5,
            vs_industry: -0.5,
            ranking: 'Top 10%',
          },
          {
            type: 'Violations',
            p50: 2.5,
            average: 2.8,
            your_average: 2.4,
            vs_industry: -0.4,
            ranking: 'Top 15%',
          },
        ],
        insights: [
          'Your team excels at regulatory reports',
          'Executive report approval is faster than average',
          'Violation report handling is efficient',
        ],
      };
    }),

  // Get performance improvement recommendations
  getImprovementRecommendations: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        recommendations: [
          {
            priority: 'high',
            category: 'Process Optimization',
            recommendation: 'Implement parallel review process for complex reports',
            expectedImprovement: '0.3d',
            effort: 'medium',
            impact: 'high',
          },
          {
            priority: 'high',
            category: 'Training',
            recommendation: 'Provide advanced training on regulatory report requirements',
            expectedImprovement: '0.2d',
            effort: 'low',
            impact: 'medium',
          },
          {
            priority: 'medium',
            category: 'Resource Allocation',
            recommendation: 'Increase staffing during peak approval periods',
            expectedImprovement: '0.1d',
            effort: 'high',
            impact: 'medium',
          },
        ],
      };
    }),

  // Get peer comparison
  getPeerComparison: protectedProcedure
    .input(z.object({ approverId: z.string() }))
    .query(async ({ input }) => {
      return {
        approver: {
          name: 'Jane Doe',
          averageTime: 2.8,
          ranking: 3,
          score: 68,
        },
        peers: [
          {
            name: 'John Smith',
            averageTime: 2.1,
            ranking: 1,
            score: 92,
            difference: -0.7,
            status: 'exceeding',
          },
          {
            name: 'Mike Johnson',
            averageTime: 2.2,
            ranking: 2,
            score: 85,
            difference: -0.6,
            status: 'exceeding',
          },
        ],
        insights: [
          'You are 25% slower than top performer',
          'Focus on complex report handling',
          'Consider shadowing top performer',
        ],
      };
    }),

  // Export benchmarking report
  exportBenchmarkingReport: protectedProcedure
    .input(z.object({ format: z.enum(['pdf', 'excel']) }))
    .mutation(async ({ ctx, input }) => {
      return {
        reportId: `bench_${Date.now()}`,
        format: input.format,
        fileUrl: `/reports/benchmarking_${input.format}`,
        generatedAt: new Date(),
      };
    }),
});
