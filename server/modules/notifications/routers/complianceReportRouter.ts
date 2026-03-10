/**
 * Compliance Report tRPC Router
 */

import { router, protectedProcedure } from "../../../_core/trpc";
import { z } from "zod";
import { createComplianceReportBuilder } from "../reports/complianceReportBuilder";

const reportBuilder = createComplianceReportBuilder();

export const complianceReportRouter = router({
  /**
   * Generate compliance report
   */
  generateReport: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
        format: z.enum(["pdf", "html", "json"]).default("html"),
      })
    )
    .mutation(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined, // Convert to 0-11
        year: input.year,
      });

      let content: string;
      switch (input.format) {
        case "html":
          content = reportBuilder.buildHtmlReport(report);
          break;
        case "json":
          content = reportBuilder.buildJsonReport(report);
          break;
        case "pdf":
          // In production, would use PDF library (e.g., puppeteer, pdfkit)
          content = reportBuilder.buildHtmlReport(report);
          break;
      }

      return {
        success: true,
        reportId: report.reportId,
        month: report.month,
        year: report.year,
        generatedAt: report.generatedAt,
        format: input.format,
        contentLength: content.length,
        // In production, would return URL to downloaded file or stream
      };
    }),

  /**
   * Get report data
   */
  getReportData: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return report;
    }),

  /**
   * Get HTML report
   */
  getHtmlReport: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return reportBuilder.buildHtmlReport(report);
    }),

  /**
   * Get JSON report
   */
  getJsonReport: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return JSON.parse(reportBuilder.buildJsonReport(report));
    }),

  /**
   * Get report metrics only
   */
  getMetrics: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return {
        metrics: report.metrics,
        channels: report.channels,
        trends: report.trends,
      };
    }),

  /**
   * Get compliance status
   */
  getComplianceStatus: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return {
        compliance: report.compliance,
        recommendations: report.recommendations,
      };
    }),

  /**
   * Get recommendations
   */
  getRecommendations: protectedProcedure
    .input(
      z.object({
        month: z.number().min(1).max(12).optional(),
        year: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      const report = await reportBuilder.generateReport({
        month: input.month ? input.month - 1 : undefined,
        year: input.year,
      });

      return report.recommendations;
    }),
});
