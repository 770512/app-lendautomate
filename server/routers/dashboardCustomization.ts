import { router, adminProcedure, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export interface DashboardWidget {
  id: string;
  type: string;
  title: string;
  position: number;
  size: 'small' | 'medium' | 'large';
  config: Record<string, any>;
  enabled: boolean;
}

export interface DashboardLayout {
  id: string;
  userId: string;
  name: string;
  isDefault: boolean;
  widgets: DashboardWidget[];
  createdAt: Date;
  updatedAt: Date;
}

export const dashboardCustomizationRouter = router({
  // Get available widgets
  getAvailableWidgets: protectedProcedure.query(async ({ ctx }) => {
    return {
      widgets: [
        {
          id: 'compliance-rate',
          name: 'Compliance Rate',
          description: 'Overall compliance percentage',
          category: 'metrics',
          sizes: ['small', 'medium'],
          defaultSize: 'small',
          icon: '📊',
        },
        {
          id: 'violations-trend',
          name: 'Violations Trend',
          description: '30-day violation trend chart',
          category: 'charts',
          sizes: ['medium', 'large'],
          defaultSize: 'large',
          icon: '📈',
        },
        {
          id: 'high-risk-loans',
          name: 'High-Risk Loans',
          description: 'Loans flagged as high-risk',
          category: 'alerts',
          sizes: ['medium', 'large'],
          defaultSize: 'medium',
          icon: '⚠️',
        },
        {
          id: 'pending-remediations',
          name: 'Pending Remediations',
          description: 'Errors awaiting remediation',
          category: 'actions',
          sizes: ['small', 'medium'],
          defaultSize: 'small',
          icon: '🔧',
        },
        {
          id: 'officer-performance',
          name: 'Officer Performance',
          description: 'Loan officer compliance metrics',
          category: 'metrics',
          sizes: ['medium', 'large'],
          defaultSize: 'large',
          icon: '👤',
        },
        {
          id: 'state-heat-map',
          name: 'State Heat Map',
          description: 'Geographic compliance visualization',
          category: 'maps',
          sizes: ['large'],
          defaultSize: 'large',
          icon: '🗺️',
        },
        {
          id: 'regulatory-deadlines',
          name: 'Regulatory Deadlines',
          description: 'Upcoming regulatory filing deadlines',
          category: 'alerts',
          sizes: ['medium'],
          defaultSize: 'medium',
          icon: '📅',
        },
        {
          id: 'training-progress',
          name: 'Training Progress',
          description: 'Staff training completion status',
          category: 'metrics',
          sizes: ['small', 'medium'],
          defaultSize: 'small',
          icon: '📚',
        },
        {
          id: 'fair-lending-score',
          name: 'Fair Lending Score',
          description: 'Fair lending compliance score',
          category: 'metrics',
          sizes: ['small', 'medium'],
          defaultSize: 'small',
          icon: '⚖️',
        },
        {
          id: 'disclosure-accuracy',
          name: 'Disclosure Accuracy',
          description: 'Disclosure error rate tracking',
          category: 'metrics',
          sizes: ['small', 'medium'],
          defaultSize: 'small',
          icon: '✅',
        },
      ],
    };
  }),

  // Get user's dashboard layout
  getUserDashboardLayout: protectedProcedure
    .input(z.object({ layoutId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      return {
        layout: {
          id: 'layout-001',
          userId: ctx.user.id,
          name: 'Default Compliance Dashboard',
          isDefault: true,
          widgets: [
            {
              id: 'widget-1',
              type: 'compliance-rate',
              title: 'Overall Compliance Rate',
              position: 1,
              size: 'small',
              config: { timeframe: '30days', showTrend: true },
              enabled: true,
            },
            {
              id: 'widget-2',
              type: 'violations-trend',
              title: 'Violations Trend',
              position: 2,
              size: 'large',
              config: { days: 30, showForecast: true },
              enabled: true,
            },
            {
              id: 'widget-3',
              type: 'high-risk-loans',
              title: 'High-Risk Loans',
              position: 3,
              size: 'medium',
              config: { limit: 10, sortBy: 'severity' },
              enabled: true,
            },
            {
              id: 'widget-4',
              type: 'pending-remediations',
              title: 'Pending Remediations',
              position: 4,
              size: 'small',
              config: { showAll: false },
              enabled: true,
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };
    }),

  // Save dashboard layout
  saveDashboardLayout: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        widgets: z.array(
          z.object({
            id: z.string(),
            type: z.string(),
            title: z.string(),
            position: z.number(),
            size: z.enum(['small', 'medium', 'large']),
            config: z.record(z.string(), z.any()),
            enabled: z.boolean(),
          })
        ),
        isDefault: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: 'layout-' + Date.now(),
        name: input.name,
        widgetCount: input.widgets.length,
        savedAt: new Date(),
        message: 'Dashboard layout saved successfully',
      };
    }),

  // Update widget position (drag-and-drop)
  updateWidgetPosition: protectedProcedure
    .input(
      z.object({
        layoutId: z.string(),
        widgetId: z.string(),
        newPosition: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        newPosition: input.newPosition,
        updatedAt: new Date(),
      };
    }),

  // Update widget size
  updateWidgetSize: protectedProcedure
    .input(
      z.object({
        layoutId: z.string(),
        widgetId: z.string(),
        newSize: z.enum(['small', 'medium', 'large']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        newSize: input.newSize,
        updatedAt: new Date(),
      };
    }),

  // Update widget config
  updateWidgetConfig: protectedProcedure
    .input(
      z.object({
        layoutId: z.string(),
        widgetId: z.string(),
        config: z.record(z.string(), z.any()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        config: input.config,
        updatedAt: new Date(),
      };
    }),

  // Toggle widget visibility
  toggleWidgetVisibility: protectedProcedure
    .input(
      z.object({
        layoutId: z.string(),
        widgetId: z.string(),
        enabled: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        widgetId: input.widgetId,
        enabled: input.enabled,
        updatedAt: new Date(),
      };
    }),

  // Create new dashboard layout
  createDashboardLayout: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        templateId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: 'layout-' + Date.now(),
        name: input.name,
        createdAt: new Date(),
        message: 'Dashboard layout created successfully',
      };
    }),

  // Get dashboard layout templates
  getDashboardTemplates: protectedProcedure.query(async ({ ctx }) => {
    return {
      templates: [
        {
          id: 'template-compliance',
          name: 'Compliance Officer Dashboard',
          description: 'Focus on violations, remediations, and high-risk loans',
          widgets: [
            'compliance-rate',
            'violations-trend',
            'high-risk-loans',
            'pending-remediations',
            'fair-lending-score',
          ],
        },
        {
          id: 'template-executive',
          name: 'Executive Dashboard',
          description: 'High-level metrics and trends for leadership',
          widgets: [
            'compliance-rate',
            'violations-trend',
            'officer-performance',
            'state-heat-map',
            'regulatory-deadlines',
          ],
        },
        {
          id: 'template-training',
          name: 'Training Manager Dashboard',
          description: 'Focus on training progress and certifications',
          widgets: [
            'training-progress',
            'officer-performance',
            'compliance-rate',
            'fair-lending-score',
          ],
        },
        {
          id: 'template-regulatory',
          name: 'Regulatory Compliance Dashboard',
          description: 'Regulatory deadlines and filing status',
          widgets: [
            'regulatory-deadlines',
            'compliance-rate',
            'disclosure-accuracy',
            'fair-lending-score',
            'violations-trend',
          ],
        },
      ],
    };
  }),

  // Apply template to dashboard
  applyTemplate: protectedProcedure
    .input(
      z.object({
        templateId: z.string(),
        layoutName: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: 'layout-' + Date.now(),
        templateId: input.templateId,
        appliedAt: new Date(),
        message: 'Template applied successfully',
      };
    }),

  // Get all user layouts
  getUserLayouts: protectedProcedure.query(async ({ ctx }) => {
    return {
      layouts: [
        {
          id: 'layout-001',
          name: 'Default Compliance Dashboard',
          isDefault: true,
          widgetCount: 4,
          createdAt: new Date(Date.now() - 2592000000),
          updatedAt: new Date(),
        },
        {
          id: 'layout-002',
          name: 'Executive Summary',
          isDefault: false,
          widgetCount: 5,
          createdAt: new Date(Date.now() - 1209600000),
          updatedAt: new Date(Date.now() - 604800000),
        },
        {
          id: 'layout-003',
          name: 'Training Focus',
          isDefault: false,
          widgetCount: 4,
          createdAt: new Date(Date.now() - 604800000),
          updatedAt: new Date(Date.now() - 259200000),
        },
      ],
    };
  }),

  // Delete dashboard layout
  deleteDashboardLayout: protectedProcedure
    .input(z.object({ layoutId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: input.layoutId,
        message: 'Dashboard layout deleted successfully',
      };
    }),

  // Set default layout
  setDefaultLayout: protectedProcedure
    .input(z.object({ layoutId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: input.layoutId,
        message: 'Default layout updated',
      };
    }),

  // Get widget data
  getWidgetData: protectedProcedure
    .input(
      z.object({
        widgetType: z.string(),
        config: z.record(z.string(), z.any()).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      if (input.widgetType === 'compliance-rate') {
        return {
          widgetType: 'compliance-rate',
          data: {
            current: 96.4,
            previous: 95.8,
            change: 0.6,
            trend: 'improving',
          },
        };
      }
      if (input.widgetType === 'violations-trend') {
        return {
          widgetType: 'violations-trend',
          data: [
            { date: '2026-02-01', violations: 12 },
            { date: '2026-02-08', violations: 10 },
            { date: '2026-02-15', violations: 8 },
            { date: '2026-02-22', violations: 6 },
            { date: '2026-03-01', violations: 5 },
            { date: '2026-03-03', violations: 4 },
          ],
        };
      }
      return { widgetType: input.widgetType, data: {} };
    }),

  // Export dashboard as PDF
  exportDashboard: protectedProcedure
    .input(z.object({ layoutId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        success: true,
        downloadUrl: `https://app.mortgageautomator.com/exports/dashboard-${input.layoutId}.pdf`,
        expiresIn: 3600,
        generatedAt: new Date(),
      };
    }),

  // Share dashboard layout
  shareDashboardLayout: protectedProcedure
    .input(
      z.object({
        layoutId: z.string(),
        userIds: z.array(z.string()),
        permission: z.enum(['view', 'edit']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        layoutId: input.layoutId,
        sharedWith: input.userIds.length,
        permission: input.permission,
        sharedAt: new Date(),
      };
    }),
});
