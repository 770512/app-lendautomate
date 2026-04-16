/**
 * Alert Templates tRPC Router
 * Provides procedures for managing alert templates
 */

import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { z } from "zod";
import * as alertTemplatesDb from "../alertTemplates";

export const alertTemplatesRouter = router({
  /**
   * Create or update an alert template
   */
  createOrUpdate: adminProcedure
    .input(
      z.object({
        alertType: z.string().min(1).max(100),
        title: z.string().min(1).max(255),
        messageTemplate: z.string().min(1),
        severity: z.enum(["low", "medium", "high", "critical"]),
        description: z.string().optional(),
        variables: z.array(z.string()).optional(),
        enabled: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return await alertTemplatesDb.createOrUpdateAlertTemplate(
        ctx.user.tenantId!,
        ctx.user.id,
        input
      );
    }),

  /**
   * Get all alert templates for the tenant
   */
  getAll: protectedProcedure
    .input(
      z.object({
        enabledOnly: z.boolean().optional().default(false),
      })
    )
    .query(async ({ ctx, input }) => {
      return await alertTemplatesDb.getAlertTemplates(
        ctx.user.tenantId!,
        input.enabledOnly
      );
    }),

  /**
   * Get a specific alert template by type
   */
  getByType: protectedProcedure
    .input(
      z.object({
        alertType: z.string().min(1),
      })
    )
    .query(async ({ ctx, input }) => {
      return await alertTemplatesDb.getAlertTemplate(
        ctx.user.tenantId!,
        input.alertType
      );
    }),

  /**
   * Delete an alert template
   */
  delete: adminProcedure
    .input(
      z.object({
        alertType: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const success = await alertTemplatesDb.deleteAlertTemplate(
        ctx.user.tenantId!,
        input.alertType
      );
      return { success };
    }),

  /**
   * Get template preview with sample data
   */
  getPreview: protectedProcedure
    .input(
      z.object({
        alertType: z.string().min(1),
        sampleData: z.record(z.union([z.string(), z.number(), z.boolean()])),
      })
    )
    .query(async ({ ctx, input }) => {
      const template = await alertTemplatesDb.getAlertTemplate(
        ctx.user.tenantId!,
        input.alertType
      );

      if (!template) {
        throw new Error(`Template not found for alert type: ${input.alertType}`);
      }

      // Validate template has required variables
      const validation = alertTemplatesDb.validateTemplate(
        template,
        input.sampleData
      );

      if (!validation.valid) {
        throw new Error(
          `Missing required variables: ${validation.missingVars.join(", ")}`
        );
      }

      return alertTemplatesDb.getTemplatePreview(template, input.sampleData);
    }),

  /**
   * Extract variables from a template string
   */
  extractVariables: protectedProcedure
    .input(
      z.object({
        template: z.string().min(1),
      })
    )
    .query(({ input }) => {
      return alertTemplatesDb.extractVariablesFromTemplate(input.template);
    }),

  /**
   * Validate template syntax
   */
  validate: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1),
        messageTemplate: z.string().min(1),
        variables: z.array(z.string()).optional(),
      })
    )
    .query(({ input }) => {
      const titleVars = alertTemplatesDb.extractVariablesFromTemplate(
        input.title
      );
      const messageVars = alertTemplatesDb.extractVariablesFromTemplate(
        input.messageTemplate
      );

      const allVars = [...new Set([...titleVars, ...messageVars])];
      const configuredVars = input.variables || [];
      const missingVars = allVars.filter((v) => !configuredVars.includes(v));
      const unusedVars = configuredVars.filter((v) => !allVars.includes(v));

      return {
        valid: missingVars.length === 0,
        missingVars,
        unusedVars,
        extractedVariables: allVars,
      };
    }),
});
