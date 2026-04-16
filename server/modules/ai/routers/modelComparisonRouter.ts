import { z } from "zod";
import { protectedProcedure, router } from "../../../_core/trpc";
import { ModelComparisonEngine } from "../core/modelComparisonEngine";
import { TRPCError } from "@trpc/server";

export const modelComparisonRouter = router({
  /**
   * Register a new model version
   */
  registerModel: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1, "Model name required"),
        modelType: z.enum([
          "credit_scoring",
          "document_analysis",
          "risk_assessment",
          "fraud_detection",
        ]),
        version: z.string().min(1, "Version required"),
        description: z.string().optional(),
        parameters: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const result = await engine.registerModel(input);
        return {
          success: true,
          modelId: result.insertId,
          message: `Model "${input.name}" v${input.version} registered successfully`,
        };
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to register model: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * List all models for the tenant
   */
  listModels: protectedProcedure
    .input(
      z.object({
        modelType: z.string().optional(),
        status: z.string().optional(),
        isProduction: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const models = await engine.listModels({
          modelType: input.modelType,
          status: input.status,
          isProduction: input.isProduction,
        });
        return models;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to list models: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Get a specific model
   */
  getModel: protectedProcedure
    .input(z.object({ modelId: z.number() }))
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const model = await engine.getModel(input.modelId);
        if (!model) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Model not found",
          });
        }
        return model;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to get model: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Set a model as production
   */
  setAsProduction: protectedProcedure
    .input(z.object({ modelId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        await engine.setAsProduction(input.modelId);
        return {
          success: true,
          message: "Model set as production successfully",
        };
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to set model as production: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Compare multiple models
   */
  compareModels: protectedProcedure
    .input(
      z.object({
        modelIds: z.array(z.number()).min(2, "At least 2 models required"),
        comparisonName: z.string().optional(),
        periodStart: z.date().optional(),
        periodEnd: z.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const result = await engine.compareModels(input.modelIds, {
          comparisonName: input.comparisonName,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
        });
        return result;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to compare models: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Get comparison history
   */
  getComparisonHistory: protectedProcedure
    .input(
      z.object({
        limit: z.number().optional(),
        offset: z.number().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const history = await engine.getComparisonHistory({
          limit: input.limit,
          offset: input.offset,
        });
        return history;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to get comparison history: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Get model metrics
   */
  getModelMetrics: protectedProcedure
    .input(z.object({ modelId: z.number() }))
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const metrics = await engine.getLatestMetrics(input.modelId);
        return metrics;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to get model metrics: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Get model metrics history
   */
  getMetricsHistory: protectedProcedure
    .input(
      z.object({
        modelId: z.number(),
        limit: z.number().optional(),
        offset: z.number().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const history = await engine.getMetricsHistory(input.modelId, {
          limit: input.limit,
          offset: input.offset,
        });
        return history;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to get metrics history: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),

  /**
   * Get score statistics for a model
   */
  getScoreStats: protectedProcedure
    .input(
      z.object({
        modelId: z.number(),
        periodStart: z.date().optional(),
        periodEnd: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const engine = new ModelComparisonEngine(ctx.user.tenantId!, ctx.user.id);
        const stats = await engine.getScoreStats(input.modelId, {
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
        });
        return stats;
      } catch (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to get score statistics: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }),
});
