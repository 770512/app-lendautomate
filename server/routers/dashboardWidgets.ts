import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const dashboardWidgetsRouter = router({
  // Get available widgets
  getAvailableWidgets: protectedProcedure.query(async ({ ctx }) => {
    return {
      widgets: [
        {
          id: 'widget-compliance-metrics',
          name: 'Compliance Metrics',
          category: 'compliance',
          description: 'Real-time compliance violations and metrics',
          size: 'medium',
          icon: '📊',
          dataRefreshInterval: 3600000,
        },
        {
          id: 'widget-trending-violations',
          name: 'Trending Violations',
          category: 'compliance',
          description: 'Top violations this month',
          size: 'small',
          icon: '📈',
          dataRefreshInterval: 86400000,
        },
        {
          id: 'widget-regulatory-deadlines',
          name: 'Regulatory Deadlines',
          category: 'regulatory',
          description: 'Upcoming compliance deadlines',
          size: 'medium',
          icon: '📅',
          dataRefreshInterval: 3600000,
        },
        {
          id: 'widget-officer-workload',
          name: 'Officer Workload',
          category: 'team',
          description: 'Compliance officer task distribution',
          size: 'medium',
          icon: '👥',
          dataRefreshInterval: 1800000,
        },
        {
          id: 'widget-risk-distribution',
          name: 'Risk Distribution',
          category: 'risk',
          description: 'Portfolio risk score distribution',
          size: 'large',
          icon: '⚠️',
          dataRefreshInterval: 3600000,
        },
        {
          id: 'widget-recent-activity',
          name: 'Recent Activity',
          category: 'activity',
          description: 'Latest compliance activities',
          size: 'medium',
          icon: '🔔',
          dataRefreshInterval: 300000,
        },
        {
          id: 'widget-training-progress',
          name: 'Training Progress',
          category: 'training',
          description: 'Staff training completion status',
          size: 'small',
          icon: '📚',
          dataRefreshInterval: 86400000,
        },
        {
          id: 'widget-audit-trail',
          name: 'Audit Trail',
          category: 'audit',
          description: 'Recent audit events',
          size: 'medium',
          icon: '📋',
          dataRefreshInterval: 1800000,
        },
      ],
    };
  }),

  // Get user dashboard configuration
  getUserDashboardConfig: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      dashboardLayout: {
        columns: 3,
        rowHeight: 300,
        widgets: [
          {
            id: 'widget-compliance-metrics',
            position: { x: 0, y: 0, w: 2, h: 2 },
            enabled: true,
            settings: { showChart: true, period: 'month' },
          },
          {
            id: 'widget-trending-violations',
            position: { x: 2, y: 0, w: 1, h: 1 },
            enabled: true,
            settings: { limit: 5 },
          },
          {
            id: 'widget-regulatory-deadlines',
            position: { x: 0, y: 2, w: 2, h: 1 },
            enabled: true,
            settings: { daysAhead: 30 },
          },
          {
            id: 'widget-risk-distribution',
            position: { x: 2, y: 1, w: 1, h: 2 },
            enabled: true,
            settings: { showLegend: true },
          },
        ],
      },
      roleBasedWidgets: {
        admin: [
          'widget-compliance-metrics',
          'widget-trending-violations',
          'widget-regulatory-deadlines',
          'widget-officer-workload',
          'widget-risk-distribution',
          'widget-audit-trail',
        ],
        complianceOfficer: [
          'widget-compliance-metrics',
          'widget-trending-violations',
          'widget-regulatory-deadlines',
          'widget-recent-activity',
        ],
        loanOfficer: [
          'widget-risk-distribution',
          'widget-training-progress',
          'widget-recent-activity',
        ],
      },
    };
  }),

  // Save dashboard configuration
  saveDashboardConfig: protectedProcedure
    .input(
      z.object({
        layout: z.object({
          columns: z.number(),
          rowHeight: z.number(),
          widgets: z.array(
            z.object({
              id: z.string(),
              position: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
              enabled: z.boolean(),
              settings: z.record(z.string(), z.any()).optional(),
            })
          ),
        }),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        userId: ctx.user.id,
        configSaved: true,
        widgetCount: input.layout.widgets.length,
        savedAt: new Date(),
      };
    }),

  // Get widget data
  getWidgetData: protectedProcedure
    .input(z.object({ widgetId: z.string() }))
    .query(async ({ ctx, input }) => {
      const widgetDataMap: Record<string, any> = {
        'widget-compliance-metrics': {
          totalViolations: 45,
          criticalViolations: 3,
          resolvedThisMonth: 12,
          pendingReview: 8,
          trend: 'down',
          trendPercentage: 5.2,
        },
        'widget-trending-violations': {
          violations: [
            { type: 'Disclosure Error', count: 15, percentage: 33 },
            { type: 'Fair Lending', count: 12, percentage: 27 },
            { type: 'Documentation', count: 10, percentage: 22 },
            { type: 'Usury', count: 5, percentage: 11 },
            { type: 'Other', count: 3, percentage: 7 },
          ],
        },
        'widget-regulatory-deadlines': {
          deadlines: [
            {
              deadline: 'CFPB Report Submission',
              dueDate: new Date(Date.now() + 604800000),
              daysRemaining: 7,
              priority: 'critical',
            },
            {
              deadline: 'OCC Compliance Audit',
              dueDate: new Date(Date.now() + 1209600000),
              daysRemaining: 14,
              priority: 'high',
            },
            {
              deadline: 'State Regulator Filing',
              dueDate: new Date(Date.now() + 1814400000),
              daysRemaining: 21,
              priority: 'medium',
            },
          ],
        },
        'widget-risk-distribution': {
          lowRisk: 145,
          mediumRisk: 78,
          highRisk: 27,
          totalLoans: 250,
        },
      };

      return {
        widgetId: input.widgetId,
        data: widgetDataMap[input.widgetId] || {},
        lastUpdated: new Date(),
      };
    }),

  // Update widget settings
  updateWidgetSettings: protectedProcedure
    .input(
      z.object({
        widgetId: z.string(),
        settings: z.record(z.string(), z.any()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        settings: input.settings,
        updatedAt: new Date(),
      };
    }),

  // Reset dashboard to default
  resetDashboardToDefault: protectedProcedure.mutation(async ({ ctx }) => {
    return {
      success: true,
      userId: ctx.user.id,
      resetAt: new Date(),
      message: 'Dashboard reset to default configuration',
    };
  }),

  // Get dashboard templates
  getDashboardTemplates: protectedProcedure.query(async ({ ctx }) => {
    return {
      templates: [
        {
          id: 'template-admin',
          name: 'Admin Dashboard',
          description: 'Complete compliance overview for administrators',
          role: 'admin',
          widgets: [
            'widget-compliance-metrics',
            'widget-trending-violations',
            'widget-regulatory-deadlines',
            'widget-officer-workload',
            'widget-risk-distribution',
            'widget-audit-trail',
          ],
        },
        {
          id: 'template-compliance-officer',
          name: 'Compliance Officer Dashboard',
          description: 'Focused view for compliance officers',
          role: 'complianceOfficer',
          widgets: [
            'widget-compliance-metrics',
            'widget-trending-violations',
            'widget-regulatory-deadlines',
            'widget-recent-activity',
          ],
        },
        {
          id: 'template-loan-officer',
          name: 'Loan Officer Dashboard',
          description: 'Risk and training focused view',
          role: 'loanOfficer',
          widgets: [
            'widget-risk-distribution',
            'widget-training-progress',
            'widget-recent-activity',
          ],
        },
      ],
    };
  }),

  // Apply dashboard template
  applyDashboardTemplate: protectedProcedure
    .input(z.object({ templateId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        templateId: input.templateId,
        appliedAt: new Date(),
        message: 'Dashboard template applied successfully',
      };
    }),

  // Get widget refresh status
  getWidgetRefreshStatus: protectedProcedure.query(async ({ ctx }) => {
    return {
      widgets: [
        {
          id: 'widget-compliance-metrics',
          lastRefresh: new Date(Date.now() - 300000),
          nextRefresh: new Date(Date.now() + 3300000),
          status: 'healthy',
        },
        {
          id: 'widget-trending-violations',
          lastRefresh: new Date(Date.now() - 86400000),
          nextRefresh: new Date(Date.now() + 86400000),
          status: 'healthy',
        },
        {
          id: 'widget-recent-activity',
          lastRefresh: new Date(Date.now() - 60000),
          nextRefresh: new Date(Date.now() + 240000),
          status: 'healthy',
        },
      ],
    };
  }),

  // Manually refresh widget
  refreshWidget: protectedProcedure
    .input(z.object({ widgetId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        refreshedAt: new Date(),
        dataUpdated: true,
      };
    }),

  // Export dashboard as PDF
  exportDashboardAsPDF: protectedProcedure.query(async ({ ctx }) => {
    return {
      exportId: 'export-' + Math.random().toString(36).substr(2, 9),
      format: 'pdf',
      fileSize: 5000000,
      downloadUrl: 'https://storage.example.com/exports/dashboard.pdf',
      expiresAt: new Date(Date.now() + 604800000),
      generatedAt: new Date(),
    };
  }),

  // Get widget usage statistics
  getWidgetUsageStats: protectedProcedure.query(async ({ ctx }) => {
    return {
      stats: {
        'widget-compliance-metrics': { views: 1245, avgTimeSpent: 45, users: 87 },
        'widget-trending-violations': { views: 892, avgTimeSpent: 30, users: 65 },
        'widget-regulatory-deadlines': { views: 756, avgTimeSpent: 25, users: 54 },
        'widget-risk-distribution': { views: 634, avgTimeSpent: 60, users: 45 },
        'widget-recent-activity': { views: 1089, avgTimeSpent: 20, users: 76 },
      },
      mostUsedWidget: 'widget-compliance-metrics',
      leastUsedWidget: 'widget-risk-distribution',
    };
  }),

  // Create custom widget
  createCustomWidget: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        description: z.string(),
        dataSource: z.string(),
        visualization: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: 'widget-custom-' + Math.random().toString(36).substr(2, 9),
        name: input.name,
        createdBy: ctx.user.name,
        createdAt: new Date(),
        isPublic: false,
      };
    }),
});
