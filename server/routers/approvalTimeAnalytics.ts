import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const approvalTimeAnalyticsRouter = router({
  // Get approval times by approver
  getApprovalTimesByApprover: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
        groupBy: z.enum(['approver', 'role', 'reportType']).default('approver'),
      })
    )
    .query(async ({ input }) => {
      return {
        summary: {
          totalApprovals: 165,
          averageTime: 2.3,
          medianTime: 2.1,
          minTime: 0.5,
          maxTime: 5.2,
        },
        byApprover: [
          {
            approverId: 'user_001',
            approverName: 'John Smith',
            role: 'Compliance Officer',
            totalApprovals: 45,
            averageTime: 2.1,
            medianTime: 2.0,
            minTime: 0.8,
            maxTime: 3.5,
            p25: 1.5,
            p50: 2.0,
            p75: 2.8,
            p90: 3.2,
            p95: 3.5,
            p99: 4.0,
            trend: 'improving',
            trendValue: -0.2,
          },
          {
            approverId: 'user_002',
            approverName: 'Jane Doe',
            role: 'Compliance Manager',
            totalApprovals: 38,
            averageTime: 2.8,
            medianTime: 2.6,
            minTime: 1.2,
            maxTime: 5.2,
            p25: 2.1,
            p50: 2.6,
            p75: 3.4,
            p90: 4.1,
            p95: 4.8,
            p99: 5.1,
            trend: 'declining',
            trendValue: 0.3,
          },
          {
            approverId: 'user_003',
            approverName: 'Mike Johnson',
            role: 'Admin',
            totalApprovals: 82,
            averageTime: 2.2,
            medianTime: 2.0,
            minTime: 0.5,
            maxTime: 4.8,
            p25: 1.4,
            p50: 2.0,
            p75: 2.9,
            p90: 3.5,
            p95: 4.0,
            p99: 4.5,
            trend: 'stable',
            trendValue: 0.0,
          },
        ],
      };
    }),

  // Get approval times by report type
  getApprovalTimesByReportType: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      return {
        byReportType: [
          {
            reportType: 'Regulatory',
            totalApprovals: 52,
            averageTime: 2.0,
            medianTime: 1.9,
            minTime: 0.5,
            maxTime: 3.8,
            p25: 1.3,
            p50: 1.9,
            p75: 2.5,
            p90: 3.0,
            p95: 3.4,
            p99: 3.7,
            complexity: 'high',
            trend: 'improving',
          },
          {
            reportType: 'Executive',
            totalApprovals: 48,
            averageTime: 2.5,
            medianTime: 2.3,
            minTime: 1.0,
            maxTime: 4.5,
            p25: 1.8,
            p50: 2.3,
            p75: 3.1,
            p90: 3.8,
            p95: 4.2,
            p99: 4.4,
            complexity: 'medium',
            trend: 'stable',
          },
          {
            reportType: 'Violations',
            totalApprovals: 65,
            averageTime: 2.4,
            medianTime: 2.2,
            minTime: 0.8,
            maxTime: 5.2,
            p25: 1.6,
            p50: 2.2,
            p75: 3.0,
            p90: 4.0,
            p95: 4.8,
            p99: 5.0,
            complexity: 'high',
            trend: 'declining',
          },
        ],
      };
    }),

  // Get approval time distribution
  getApprovalTimeDistribution: protectedProcedure
    .input(
      z.object({
        approverId: z.string().optional(),
        reportType: z.string().optional(),
        bins: z.number().default(10),
      })
    )
    .query(async ({ input }) => {
      return {
        distribution: [
          { range: '0-0.5d', count: 8, percentage: 4.8 },
          { range: '0.5-1d', count: 22, percentage: 13.3 },
          { range: '1-1.5d', count: 35, percentage: 21.2 },
          { range: '1.5-2d', count: 38, percentage: 23.0 },
          { range: '2-2.5d', count: 28, percentage: 17.0 },
          { range: '2.5-3d', count: 18, percentage: 10.9 },
          { range: '3-3.5d', count: 10, percentage: 6.1 },
          { range: '3.5-4d', count: 4, percentage: 2.4 },
          { range: '4-4.5d', count: 2, percentage: 1.2 },
          { range: '4.5-5.2d', count: 2, percentage: 1.2 },
        ],
        statistics: {
          mean: 2.3,
          median: 2.1,
          stdDev: 0.95,
          skewness: 0.45,
          kurtosis: 0.12,
        },
      };
    }),

  // Get approval time comparison
  getApprovalTimeComparison: protectedProcedure
    .input(
      z.object({
        metric: z.enum(['average', 'median', 'p95', 'p99']).default('average'),
        groupBy: z.enum(['approver', 'reportType', 'role']).default('approver'),
      })
    )
    .query(async ({ input }) => {
      const comparisons =
        input.groupBy === 'approver'
          ? [
              {
                name: 'John Smith',
                value: 2.1,
                target: 2.5,
                variance: -0.4,
                status: 'exceeding',
              },
              {
                name: 'Jane Doe',
                value: 2.8,
                target: 2.5,
                variance: 0.3,
                status: 'missing',
              },
              {
                name: 'Mike Johnson',
                value: 2.2,
                target: 2.5,
                variance: -0.3,
                status: 'exceeding',
              },
            ]
          : [
              {
                name: 'Regulatory',
                value: 2.0,
                target: 2.0,
                variance: 0.0,
                status: 'on_target',
              },
              {
                name: 'Executive',
                value: 2.5,
                target: 2.5,
                variance: 0.0,
                status: 'on_target',
              },
              {
                name: 'Violations',
                value: 2.4,
                target: 2.0,
                variance: 0.4,
                status: 'missing',
              },
            ];

      return {
        metric: input.metric,
        groupBy: input.groupBy,
        comparisons,
        summary: {
          exceeding: 2,
          onTarget: 1,
          missing: 1,
        },
      };
    }),

  // Get approval time trends
  getApprovalTimeTrends: protectedProcedure
    .input(
      z.object({
        approverId: z.string().optional(),
        reportType: z.string().optional(),
        period: z.enum(['daily', 'weekly', 'monthly']).default('weekly'),
      })
    )
    .query(async ({ input }) => {
      return {
        trends: [
          { period: 'Week 1', averageTime: 2.5, approvals: 35, trend: 'up' },
          { period: 'Week 2', averageTime: 2.4, approvals: 38, trend: 'down' },
          { period: 'Week 3', averageTime: 2.2, approvals: 42, trend: 'down' },
          { period: 'Week 4', averageTime: 2.3, approvals: 50, trend: 'up' },
        ],
        summary: {
          overallTrend: 'improving',
          trendValue: -0.2,
          bestPeriod: 'Week 3',
          worstPeriod: 'Week 1',
        },
      };
    }),

  // Get approval time outliers
  getApprovalTimeOutliers: protectedProcedure
    .input(
      z.object({
        threshold: z.number().default(1.5),
        limit: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      return {
        outliers: [
          {
            id: 'apr_001',
            reportType: 'Regulatory',
            approver: 'Jane Doe',
            approvalTime: 5.2,
            expectedTime: 2.0,
            deviation: 3.2,
            reason: 'Pending additional documentation',
            status: 'resolved',
          },
          {
            id: 'apr_002',
            reportType: 'Executive',
            approver: 'Mike Johnson',
            approvalTime: 4.8,
            expectedTime: 2.5,
            deviation: 2.3,
            reason: 'Awaiting stakeholder review',
            status: 'pending',
          },
        ],
        summary: {
          totalOutliers: 12,
          resolvedOutliers: 8,
          pendingOutliers: 4,
          averageDeviation: 2.1,
        },
      };
    }),

  // Get approval time by hour of day
  getApprovalTimeByHourOfDay: protectedProcedure.query(async ({ ctx }) => {
    return {
      hourlyData: [
        { hour: '9 AM', averageTime: 2.1, approvals: 8 },
        { hour: '10 AM', averageTime: 2.0, approvals: 12 },
        { hour: '11 AM', averageTime: 2.2, approvals: 15 },
        { hour: '12 PM', averageTime: 2.4, approvals: 10 },
        { hour: '1 PM', averageTime: 2.3, approvals: 14 },
        { hour: '2 PM', averageTime: 2.1, approvals: 16 },
        { hour: '3 PM', averageTime: 2.5, approvals: 18 },
        { hour: '4 PM', averageTime: 2.6, approvals: 12 },
      ],
      bestHour: '10 AM',
      worstHour: '4 PM',
    };
  }),

  // Get approval time by day of week
  getApprovalTimeByDayOfWeek: protectedProcedure.query(async ({ ctx }) => {
    return {
      dailyData: [
        { day: 'Monday', averageTime: 2.4, approvals: 28 },
        { day: 'Tuesday', averageTime: 2.2, approvals: 32 },
        { day: 'Wednesday', averageTime: 2.1, approvals: 35 },
        { day: 'Thursday', averageTime: 2.3, approvals: 38 },
        { day: 'Friday', averageTime: 2.5, approvals: 32 },
      ],
      bestDay: 'Wednesday',
      worstDay: 'Friday',
    };
  }),

  // Get approval time SLA compliance
  getApprovalTimeSLACompliance: protectedProcedure
    .input(
      z.object({
        approverId: z.string().optional(),
        reportType: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      return {
        slaTarget: 2.5,
        compliance: [
          {
            name: 'John Smith',
            withinSLA: 42,
            exceedingSLA: 3,
            complianceRate: 93.3,
            status: 'compliant',
          },
          {
            name: 'Jane Doe',
            withinSLA: 35,
            exceedingSLA: 3,
            complianceRate: 92.1,
            status: 'at_risk',
          },
          {
            name: 'Mike Johnson',
            withinSLA: 79,
            exceedingSLA: 3,
            complianceRate: 96.3,
            status: 'compliant',
          },
        ],
        summary: {
          totalWithinSLA: 156,
          totalExceedingSLA: 9,
          overallComplianceRate: 94.5,
        },
      };
    }),

  // Export approval time analysis
  exportApprovalTimeAnalysis: protectedProcedure
    .input(
      z.object({
        format: z.enum(['pdf', 'excel', 'csv']),
        includeCharts: z.boolean().default(true),
        includeOutliers: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        exportId: `exp_${Date.now()}`,
        format: input.format,
        fileUrl: `/exports/approval_time_analysis.${input.format}`,
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };
    }),
});
