import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { underwritingRules } from '../../drizzle/schema';
import { TRPCError } from '@trpc/server';

/**
 * Rule Templates Router
 * 
 * Features:
 * - Preset rule templates (Conservative, Balanced, Aggressive)
 * - One-click template application
 * - Custom template creation
 * - Template cloning and modification
 */

export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  category: 'preset' | 'custom';
  rules: Array<{
    name: string;
    description: string;
    ruleType: 'auto_approve' | 'auto_reject' | 'manual_review';
    conditions: Record<string, any>;
    priority: number;
  }>;
  createdBy?: string;
  createdAt?: Date;
}

const PRESET_TEMPLATES: Record<string, RuleTemplate> = {
  conservative: {
    id: 'template_conservative',
    name: 'Conservative',
    description: 'Strict approval criteria with high risk thresholds',
    category: 'preset',
    rules: [
      {
        name: 'Auto-Approve Very Low Risk',
        description: 'Only approve applications with minimal risk',
        ruleType: 'auto_approve',
        conditions: {
          minRiskScore: 0,
          maxRiskScore: 15,
          minCreditScore: 750,
          maxLoanAmount: 300000,
        },
        priority: 1,
      },
      {
        name: 'Manual Review Low-Medium Risk',
        description: 'Route most applications to manual review',
        ruleType: 'manual_review',
        conditions: {
          minRiskScore: 15,
          maxRiskScore: 50,
          minCreditScore: 700,
          maxLoanAmount: 500000,
        },
        priority: 2,
      },
      {
        name: 'Auto-Reject High Risk',
        description: 'Automatically reject high-risk applications',
        ruleType: 'auto_reject',
        conditions: {
          minRiskScore: 50,
          maxRiskScore: 100,
        },
        priority: 3,
      },
    ],
  },
  balanced: {
    id: 'template_balanced',
    name: 'Balanced',
    description: 'Moderate approval criteria balancing risk and volume',
    category: 'preset',
    rules: [
      {
        name: 'Auto-Approve Low Risk',
        description: 'Approve low-risk applications automatically',
        ruleType: 'auto_approve',
        conditions: {
          minRiskScore: 0,
          maxRiskScore: 30,
          minCreditScore: 700,
          maxLoanAmount: 500000,
        },
        priority: 1,
      },
      {
        name: 'Manual Review Medium Risk',
        description: 'Route medium-risk applications to review',
        ruleType: 'manual_review',
        conditions: {
          minRiskScore: 30,
          maxRiskScore: 70,
          minCreditScore: 650,
          maxLoanAmount: 750000,
        },
        priority: 2,
      },
      {
        name: 'Auto-Reject Very High Risk',
        description: 'Reject applications with excessive risk',
        ruleType: 'auto_reject',
        conditions: {
          minRiskScore: 80,
          maxRiskScore: 100,
        },
        priority: 3,
      },
    ],
  },
  aggressive: {
    id: 'template_aggressive',
    name: 'Aggressive',
    description: 'Lenient approval criteria to maximize volume',
    category: 'preset',
    rules: [
      {
        name: 'Auto-Approve Medium Risk',
        description: 'Approve medium-risk applications automatically',
        ruleType: 'auto_approve',
        conditions: {
          minRiskScore: 0,
          maxRiskScore: 50,
          minCreditScore: 650,
          maxLoanAmount: 1000000,
        },
        priority: 1,
      },
      {
        name: 'Manual Review High Risk',
        description: 'Route high-risk applications to review',
        ruleType: 'manual_review',
        conditions: {
          minRiskScore: 50,
          maxRiskScore: 85,
          minCreditScore: 600,
          maxLoanAmount: 1500000,
        },
        priority: 2,
      },
      {
        name: 'Auto-Reject Extreme Risk',
        description: 'Only reject extreme-risk applications',
        ruleType: 'auto_reject',
        conditions: {
          minRiskScore: 85,
          maxRiskScore: 100,
        },
        priority: 3,
      },
    ],
  },
};

export const ruleTemplatesRouter = router({
  /**
   * Get all available templates
   */
  getTemplates: protectedProcedure.query(async ({ ctx }) => {
    try {
      const presetTemplates = Object.values(PRESET_TEMPLATES);

      // Get custom templates from database
      const customTemplates = await db.query.ruleTemplates.findMany({
        where: (templates, { eq }) => eq(templates.category, 'custom'),
      });

      const allTemplates = [
        ...presetTemplates,
        ...customTemplates.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          category: t.category,
          rules: JSON.parse(t.rules || '[]'),
          createdBy: t.createdBy,
          createdAt: t.createdAt,
        })),
      ];

      return {
        success: true,
        templates: allTemplates,
      };
    } catch (error) {
      console.error('[Rule Templates] Error getting templates:', error);
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to get templates',
      });
    }
  }),

  /**
   * Get a specific template
   */
  getTemplate: protectedProcedure
    .input(z.object({ templateId: z.string() }))
    .query(async ({ input }) => {
      try {
        // Check preset templates first
        if (PRESET_TEMPLATES[input.templateId]) {
          return {
            success: true,
            template: PRESET_TEMPLATES[input.templateId],
          };
        }

        // Check custom templates
        const template = await db.query.ruleTemplates.findFirst({
          where: (templates, { eq }) => eq(templates.id, input.templateId),
        });

        if (!template) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Template not found',
          });
        }

        return {
          success: true,
          template: {
            id: template.id,
            name: template.name,
            description: template.description,
            category: template.category,
            rules: JSON.parse(template.rules || '[]'),
            createdBy: template.createdBy,
            createdAt: template.createdAt,
          },
        };
      } catch (error) {
        console.error('[Rule Templates] Error getting template:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get template',
        });
      }
    }),

  /**
   * Apply a template (creates all rules from template)
   */
  applyTemplate: adminProcedure
    .input(
      z.object({
        templateId: z.string(),
        clearExisting: z.boolean().default(false),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        let template: RuleTemplate | null = null;

        // Get template
        if (PRESET_TEMPLATES[input.templateId]) {
          template = PRESET_TEMPLATES[input.templateId];
        } else {
          const customTemplate = await db.query.ruleTemplates.findFirst({
            where: (templates, { eq }) => eq(templates.id, input.templateId),
          });

          if (customTemplate) {
            template = {
              id: customTemplate.id,
              name: customTemplate.name,
              description: customTemplate.description,
              category: customTemplate.category as 'preset' | 'custom',
              rules: JSON.parse(customTemplate.rules || '[]'),
            };
          }
        }

        if (!template) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Template not found',
          });
        }

        // Clear existing rules if requested
        if (input.clearExisting) {
          await db.delete(underwritingRules).where((rules) => rules.isActive === true);
        }

        // Create rules from template
        const createdRules = [];
        for (const rule of template.rules) {
          const ruleId = `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

          await db.insert(underwritingRules).values({
            id: ruleId,
            name: rule.name,
            description: rule.description,
            ruleType: rule.ruleType,
            conditions: JSON.stringify(rule.conditions),
            priority: rule.priority,
            isActive: true,
            createdBy: ctx.user?.id,
            createdAt: new Date(),
            updatedAt: new Date(),
          });

          createdRules.push(ruleId);
        }

        console.log(`[Rule Templates] Applied template: ${input.templateId}, created ${createdRules.length} rules`);

        return {
          success: true,
          message: `Applied template "${template.name}" with ${createdRules.length} rules`,
          rulesCreated: createdRules,
        };
      } catch (error) {
        console.error('[Rule Templates] Error applying template:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to apply template',
        });
      }
    }),

  /**
   * Create a custom template from current rules
   */
  createTemplateFromRules: adminProcedure
    .input(
      z.object({
        name: z.string().min(1),
        description: z.string(),
        ruleIds: z.array(z.string()),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Fetch rules
        const rules = await db.query.underwritingRules.findMany({
          where: (rules, { inArray }) => inArray(rules.id, input.ruleIds),
        });

        if (rules.length === 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'No rules found',
          });
        }

        const templateId = `template_${Date.now()}`;
        const templateRules = rules.map((r) => ({
          name: r.name,
          description: r.description,
          ruleType: r.ruleType,
          conditions: JSON.parse(r.conditions || '{}'),
          priority: r.priority,
        }));

        await db.insert(ruleTemplates).values({
          id: templateId,
          name: input.name,
          description: input.description,
          category: 'custom',
          rules: JSON.stringify(templateRules),
          createdBy: ctx.user?.id,
          createdAt: new Date(),
        });

        console.log(`[Rule Templates] Created custom template: ${templateId}`);

        return {
          success: true,
          templateId,
          message: `Created template "${input.name}"`,
        };
      } catch (error) {
        console.error('[Rule Templates] Error creating template:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create template',
        });
      }
    }),

  /**
   * Delete a custom template
   */
  deleteTemplate: adminProcedure
    .input(z.object({ templateId: z.string() }))
    .mutation(async ({ input }) => {
      try {
        // Prevent deletion of preset templates
        if (PRESET_TEMPLATES[input.templateId]) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Cannot delete preset templates',
          });
        }

        await db.delete(ruleTemplates).where((templates) => templates.id === input.templateId);

        console.log(`[Rule Templates] Deleted template: ${input.templateId}`);

        return {
          success: true,
          message: 'Template deleted',
        };
      } catch (error) {
        console.error('[Rule Templates] Error deleting template:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete template',
        });
      }
    }),

  /**
   * Compare two templates
   */
  compareTemplates: protectedProcedure
    .input(
      z.object({
        templateId1: z.string(),
        templateId2: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        const getTemplate = async (id: string) => {
          if (PRESET_TEMPLATES[id]) return PRESET_TEMPLATES[id];

          const custom = await db.query.ruleTemplates.findFirst({
            where: (templates, { eq }) => eq(templates.id, id),
          });

          return custom
            ? {
                id: custom.id,
                name: custom.name,
                description: custom.description,
                category: custom.category,
                rules: JSON.parse(custom.rules || '[]'),
              }
            : null;
        };

        const template1 = await getTemplate(input.templateId1);
        const template2 = await getTemplate(input.templateId2);

        if (!template1 || !template2) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'One or both templates not found',
          });
        }

        return {
          success: true,
          comparison: {
            template1: {
              name: template1.name,
              ruleCount: template1.rules.length,
              rules: template1.rules,
            },
            template2: {
              name: template2.name,
              ruleCount: template2.rules.length,
              rules: template2.rules,
            },
            differences: {
              ruleCountDiff: template1.rules.length - template2.rules.length,
              uniqueInTemplate1: template1.rules.filter(
                (r) => !template2.rules.some((r2) => r2.name === r.name)
              ),
              uniqueInTemplate2: template2.rules.filter(
                (r) => !template1.rules.some((r2) => r2.name === r.name)
              ),
            },
          },
        };
      } catch (error) {
        console.error('[Rule Templates] Error comparing templates:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to compare templates',
        });
      }
    }),
});
