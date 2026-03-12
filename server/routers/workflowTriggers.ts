import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const workflowTriggersRouter = router({
  // Create workflow trigger
  createWorkflowTrigger: protectedProcedure
    .input(
      z.object({
        triggerEvent: z.string(),
        triggerCondition: z.string(),
        actions: z.array(z.string()),
        enabled: z.boolean().default(true),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: 'trigger-' + Math.random().toString(36).substr(2, 9),
        triggerEvent: input.triggerEvent,
        createdAt: new Date(),
        createdBy: ctx.user.name,
      };
    }),

  // Get workflow triggers
  getWorkflowTriggers: protectedProcedure.query(async ({ ctx }) => {
    return {
      triggers: [
        {
          id: 'trigger-001',
          event: 'Violation Detected',
          condition: 'severity = critical',
          actions: ['Send Alert', 'Create Task', 'Update Loan Status'],
          enabled: true,
          executions: 45,
          lastExecution: new Date(Date.now() - 300000),
        },
        {
          id: 'trigger-002',
          event: 'Remediation Completed',
          condition: 'status = resolved',
          actions: ['Send Notification', 'Update Dashboard', 'Log Activity'],
          enabled: true,
          executions: 32,
          lastExecution: new Date(Date.now() - 600000),
        },
        {
          id: 'trigger-003',
          event: 'Training Expiry',
          condition: 'expiryDate <= 30 days',
          actions: ['Send Reminder', 'Create Task', 'Flag Officer'],
          enabled: true,
          executions: 8,
          lastExecution: new Date(Date.now() - 86400000),
        },
      ],
    };
  }),

  // Get available trigger events
  getAvailableTriggerEvents: protectedProcedure.query(async ({ ctx }) => {
    return {
      events: [
        { event: 'Violation Detected', description: 'When a compliance violation is detected' },
        { event: 'Violation Resolved', description: 'When a violation is marked as resolved' },
        { event: 'Remediation Completed', description: 'When remediation is completed' },
        { event: 'Training Expiry', description: 'When training certification is about to expire' },
        { event: 'Loan Approved', description: 'When a loan is approved' },
        { event: 'Loan Rejected', description: 'When a loan is rejected' },
        { event: 'Alert Escalated', description: 'When an alert is escalated' },
        { event: 'Report Generated', description: 'When a compliance report is generated' },
      ],
    };
  }),

  // Get available actions
  getAvailableActions: protectedProcedure.query(async ({ ctx }) => {
    return {
      actions: [
        { action: 'Send Alert', description: 'Send alert to specified recipients' },
        { action: 'Send Notification', description: 'Send in-app notification' },
        { action: 'Send Email', description: 'Send email to recipients' },
        { action: 'Create Task', description: 'Create a task in the system' },
        { action: 'Update Loan Status', description: 'Update the loan status' },
        { action: 'Update Dashboard', description: 'Update dashboard metrics' },
        { action: 'Log Activity', description: 'Log activity in audit trail' },
        { action: 'Flag Officer', description: 'Flag officer for action' },
        { action: 'Escalate Alert', description: 'Escalate alert to higher level' },
        { action: 'Generate Report', description: 'Generate compliance report' },
      ],
    };
  }),

  // Execute workflow trigger
  executeWorkflowTrigger: protectedProcedure
    .input(z.object({ triggerId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: input.triggerId,
        executedAt: new Date(),
        actionsExecuted: 3,
        status: 'completed',
      };
    }),

  // Get trigger execution history
  getTriggerExecutionHistory: protectedProcedure
    .input(z.object({ triggerId: z.string(), limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      return {
        executions: [
          {
            id: 'exec-001',
            triggerId: input.triggerId,
            executedAt: new Date(Date.now() - 300000),
            status: 'completed',
            actionsExecuted: 3,
            duration: 1200,
          },
          {
            id: 'exec-002',
            triggerId: input.triggerId,
            executedAt: new Date(Date.now() - 600000),
            status: 'completed',
            actionsExecuted: 3,
            duration: 1100,
          },
          {
            id: 'exec-003',
            triggerId: input.triggerId,
            executedAt: new Date(Date.now() - 900000),
            status: 'failed',
            actionsExecuted: 1,
            duration: 500,
            error: 'Email service unavailable',
          },
        ],
        total: 3,
      };
    }),

  // Update workflow trigger
  updateWorkflowTrigger: protectedProcedure
    .input(
      z.object({
        triggerId: z.string(),
        triggerEvent: z.string().optional(),
        actions: z.array(z.string()).optional(),
        enabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: input.triggerId,
        updatedAt: new Date(),
        updatedBy: ctx.user.name,
      };
    }),

  // Delete workflow trigger
  deleteWorkflowTrigger: protectedProcedure
    .input(z.object({ triggerId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: input.triggerId,
        deletedAt: new Date(),
      };
    }),

  // Test workflow trigger
  testWorkflowTrigger: protectedProcedure
    .input(z.object({ triggerId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: input.triggerId,
        testExecutedAt: new Date(),
        testResults: {
          actionsExecuted: 3,
          status: 'completed',
          logs: [
            'Action 1: Send Alert - Success',
            'Action 2: Create Task - Success',
            'Action 3: Update Loan Status - Success',
          ],
        },
      };
    }),

  // Get workflow statistics
  getWorkflowStatistics: protectedProcedure.query(async ({ ctx }) => {
    return {
      stats: {
        totalTriggers: 15,
        activeTriggers: 12,
        disabledTriggers: 3,
        totalExecutions: 245,
        successfulExecutions: 238,
        failedExecutions: 7,
        successRate: 0.971,
        averageExecutionTime: 1150,
        topTrigger: { name: 'Violation Detected', executions: 45 },
      },
    };
  }),

  // Get trigger performance
  getTriggerPerformance: protectedProcedure
    .input(z.object({ period: z.enum(['day', 'week', 'month']) }))
    .query(async ({ ctx, input }) => {
      return {
        performance: [
          { date: '2026-03-01', executions: 8, successful: 8, failed: 0 },
          { date: '2026-03-02', executions: 12, successful: 11, failed: 1 },
          { date: '2026-03-03', executions: 10, successful: 10, failed: 0 },
        ],
        totalExecutions: 30,
        successRate: 0.967,
      };
    }),

  // Get trigger conditions
  getTriggerConditions: protectedProcedure.query(async ({ ctx }) => {
    return {
      conditions: [
        { condition: 'severity = critical', description: 'Violation severity is critical' },
        { condition: 'severity = high', description: 'Violation severity is high' },
        { condition: 'status = resolved', description: 'Status is resolved' },
        { condition: 'expiryDate <= 30 days', description: 'Expiry date within 30 days' },
        { condition: 'loanAmount > 500000', description: 'Loan amount exceeds $500k' },
        { condition: 'officer = specific', description: 'Specific officer' },
      ],
    };
  }),

  // Get workflow templates
  getWorkflowTemplates: protectedProcedure.query(async ({ ctx }) => {
    return {
      templates: [
        {
          id: 'template-001',
          name: 'Critical Violation Response',
          description: 'Automatically respond to critical violations',
          event: 'Violation Detected',
          actions: ['Send Alert', 'Create Task', 'Escalate'],
        },
        {
          id: 'template-002',
          name: 'Training Expiry Reminder',
          description: 'Remind officers about expiring training',
          event: 'Training Expiry',
          actions: ['Send Reminder', 'Create Task', 'Flag Officer'],
        },
        {
          id: 'template-003',
          name: 'Remediation Completion',
          description: 'Actions when remediation is completed',
          event: 'Remediation Completed',
          actions: ['Send Notification', 'Update Dashboard', 'Log Activity'],
        },
      ],
    };
  }),

  // Create trigger from template
  createTriggerFromTemplate: protectedProcedure
    .input(z.object({ templateId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        triggerId: 'trigger-' + Math.random().toString(36).substr(2, 9),
        templateId: input.templateId,
        createdAt: new Date(),
      };
    }),

  // Get trigger audit trail
  getTriggerAuditTrail: protectedProcedure
    .input(z.object({ triggerId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        auditTrail: [
          {
            action: 'created',
            actor: 'Admin User',
            timestamp: new Date(Date.now() - 604800000),
            details: 'Trigger created from template',
          },
          {
            action: 'enabled',
            actor: 'Admin User',
            timestamp: new Date(Date.now() - 604800000),
            details: 'Trigger enabled for production',
          },
          {
            action: 'executed',
            actor: 'System',
            timestamp: new Date(Date.now() - 300000),
            details: '3 actions executed successfully',
          },
        ],
      };
    }),
});
