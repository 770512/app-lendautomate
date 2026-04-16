import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { scheduledReports, scheduledReportDeliveries } from "../../drizzle/schema";
import { eq, and, desc, gte, isNull, gt, lte, max } from "drizzle-orm";
import { runBrokerReport, runConstructionDrawsReport, runGenericReport } from "../scheduled-reports-cron";

function computeNextRunAt(frequency: string, dayOfWeek?: number | null, dayOfMonth?: number | null): Date {
  const now = new Date();
  const next = new Date(now);
  if (frequency === "daily") {
    next.setDate(next.getDate() + 1);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "weekly") {
    const targetDay = dayOfWeek ?? 1; // Monday default
    const daysUntil = (targetDay - now.getDay() + 7) % 7 || 7;
    next.setDate(next.getDate() + daysUntil);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "monthly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 1);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "quarterly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 3);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  }
  return next;
}

export const scheduledReportsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    return db
      .select()
      .from(scheduledReports)
      .where(eq(scheduledReports.tenantId, Number(ctx.user.tenantId!)))
      .orderBy(desc(scheduledReports.createdAt));
  }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200),
      reportType: z.enum(["portfolio_summary", "origination_trend", "pipeline_funnel", "lo_performance", "fund_performance", "delinquency_report", "broker_report", "construction_draws"]),
      frequency: z.enum(["daily", "weekly", "monthly", "quarterly"]),
      dayOfWeek: z.number().min(0).max(6).optional(),
      dayOfMonth: z.number().min(1).max(31).optional(),
      recipients: z.array(z.string().email()).min(1),
      format: z.enum(["csv", "pdf"]).default("csv"),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const nextRunAt = computeNextRunAt(input.frequency, input.dayOfWeek, input.dayOfMonth);
      const [result] = await db.insert(scheduledReports).values({
        tenantId: ctx.user.tenantId!,
        createdBy: ctx.user.id,
        name: input.name,
        reportType: input.reportType,
        frequency: input.frequency,
        dayOfWeek: input.dayOfWeek ?? null,
        dayOfMonth: input.dayOfMonth ?? null,
        recipients: JSON.stringify(input.recipients),
        format: input.format ?? "csv",
        isActive: true,
        nextRunAt,
      });
      return { id: (result as any).insertId };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      name: z.string().min(1).max(200).optional(),
      reportType: z.enum(["portfolio_summary", "origination_trend", "pipeline_funnel", "lo_performance", "fund_performance", "delinquency_report", "broker_report", "construction_draws"]).optional(),
      frequency: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
      dayOfWeek: z.number().min(0).max(6).nullable().optional(),
      dayOfMonth: z.number().min(1).max(31).nullable().optional(),
      recipients: z.array(z.string().email()).min(1).optional(),
      format: z.enum(["csv", "pdf"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...fields } = input;
      const patch: Record<string, unknown> = {};
      if (fields.name !== undefined) patch.name = fields.name;
      if (fields.reportType !== undefined) patch.reportType = fields.reportType;
      if (fields.format !== undefined) patch.format = fields.format;
      if (fields.recipients !== undefined) patch.recipients = JSON.stringify(fields.recipients);
      // Recompute nextRunAt if scheduling fields changed
      if (fields.frequency !== undefined || fields.dayOfWeek !== undefined || fields.dayOfMonth !== undefined) {
        // Fetch current record to fill in unchanged fields
        const [current] = await db
          .select()
          .from(scheduledReports)
          .where(and(eq(scheduledReports.id, id), eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))));
        if (!current) throw new TRPCError({ code: "NOT_FOUND", message: "Schedule not found" });
        const freq = fields.frequency ?? current.frequency;
        const dow = fields.dayOfWeek !== undefined ? fields.dayOfWeek : current.dayOfWeek;
        const dom = fields.dayOfMonth !== undefined ? fields.dayOfMonth : current.dayOfMonth;
        if (fields.frequency !== undefined) patch.frequency = fields.frequency;
        if (fields.dayOfWeek !== undefined) patch.dayOfWeek = fields.dayOfWeek;
        if (fields.dayOfMonth !== undefined) patch.dayOfMonth = fields.dayOfMonth;
        patch.nextRunAt = computeNextRunAt(freq, dow, dom);
      }
      if (Object.keys(patch).length === 0) return { success: true };
      await db
        .update(scheduledReports)
        .set(patch as any)
        .where(and(eq(scheduledReports.id, id), eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))));
      return { success: true };
    }),

  toggle: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .update(scheduledReports)
        .set({ isActive: input.isActive })
        .where(and(eq(scheduledReports.id, input.id), eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))));
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .delete(scheduledReports)
        .where(and(eq(scheduledReports.id, input.id), eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))));
      return { success: true };
    }),

  /**
   * Send a one-off test email immediately using the current recipient list.
   * Useful for verifying email format and delivery before the first scheduled run.
   */
  /**
   * Run a scheduled report immediately (on-demand execution).
   * Triggers the same delivery logic as the cron job but fires right now.
   */
  runNow: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [schedule] = await db
        .select()
        .from(scheduledReports)
        .where(and(eq(scheduledReports.id, input.id), eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))));
      if (!schedule) throw new TRPCError({ code: "NOT_FOUND", message: "Schedule not found" });
      const recipients: string[] = JSON.parse(schedule.recipients || "[]");
      if (!recipients.length) throw new TRPCError({ code: "BAD_REQUEST", message: "No recipients configured" });
      // Fire the appropriate report runner
      if (schedule.reportType === "construction_draws") {
        await runConstructionDrawsReport(schedule);
      } else if (schedule.reportType === "broker_report") {
        await runBrokerReport(schedule);
      } else {
        await runGenericReport(schedule);
      }
      // Update lastRunAt
      await db
        .update(scheduledReports)
        .set({ lastRunAt: new Date() })
        .where(eq(scheduledReports.id, input.id));
      // Record delivery history
      await db.insert(scheduledReportDeliveries).values({
        scheduleId: input.id,
        tenantId: ctx.user.tenantId!,
        status: "success",
        recipients: schedule.recipients,
        rowCount: 0,
      });
      return { success: true, sentTo: recipients };
    }),

  getDeliveryHistory: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      return db
        .select()
        .from(scheduledReportDeliveries)
        .where(
          and(
            eq(scheduledReportDeliveries.scheduleId, input.scheduleId),
            eq(scheduledReportDeliveries.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .orderBy(desc(scheduledReportDeliveries.sentAt))
        .limit(10);
    }),

  sendTestDigest: protectedProcedure
    .input(z.object({
      recipients: z.array(z.string().email()).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Build a synthetic report object so we can reuse runBrokerReport
      const syntheticReport: typeof scheduledReports.$inferSelect = {
        id: 0,
        tenantId: ctx.user.tenantId!,
        createdBy: ctx.user.id,
        name: "Test Digest",
        reportType: "broker_report",
        frequency: "weekly",
        dayOfWeek: null,
        dayOfMonth: null,
        recipients: JSON.stringify(input.recipients),
        format: "csv",
        isActive: true,
        lastRunAt: null,
        nextRunAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await runBrokerReport(syntheticReport);
      return { success: true, sentTo: input.recipients };
    }),

  // Returns a map of scheduleId → failure count for the last 7 days
  getRecentFailureCounts: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    // Get all schedules for this tenant to check mutedUntil
    const allSchedules = await db
      .select({ id: scheduledReports.id, mutedUntil: scheduledReports.mutedUntil })
      .from(scheduledReports)
      .where(eq(scheduledReports.tenantId, Number(ctx.user.tenantId!)));
    const mutedIds = new Set(allSchedules.filter(s => s.mutedUntil && s.mutedUntil > now).map(s => s.id));
    const rows = await db
      .select()
      .from(scheduledReportDeliveries)
      .where(
        and(
          eq(scheduledReportDeliveries.tenantId, Number(ctx.user.tenantId!)),
          eq(scheduledReportDeliveries.status, "failure"),
          gte(scheduledReportDeliveries.sentAt, sevenDaysAgo),
          isNull(scheduledReportDeliveries.acknowledgedAt)
        )
      );
    // Aggregate by scheduleId, excluding muted schedules
    const counts: Record<number, number> = {};
    for (const row of rows) {
      if (!mutedIds.has(row.scheduleId)) {
        counts[row.scheduleId] = (counts[row.scheduleId] ?? 0) + 1;
      }
    }
    return counts;
  }),

  // Global delivery health summary for the Reports page header card
  getDeliveryHealth: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    // Count active schedules
    const allSchedules = await db
      .select({ id: scheduledReports.id, isActive: scheduledReports.isActive })
      .from(scheduledReports)
      .where(eq(scheduledReports.tenantId, Number(ctx.user.tenantId!)));
    const totalActive = allSchedules.filter(s => s.isActive).length;
    // Get recent failures per schedule
    const recentFailures = await db
      .select({ scheduleId: scheduledReportDeliveries.scheduleId })
      .from(scheduledReportDeliveries)
      .where(
        and(
          eq(scheduledReportDeliveries.tenantId, Number(ctx.user.tenantId!)),
          eq(scheduledReportDeliveries.status, "failure"),
          gte(scheduledReportDeliveries.sentAt, sevenDaysAgo),
          isNull(scheduledReportDeliveries.acknowledgedAt)
        )
      );
    const schedulesWithFailures = new Set(recentFailures.map(r => r.scheduleId)).size;
    // Get last successful delivery timestamp
    const lastSuccessRows = await db
      .select({ sentAt: scheduledReportDeliveries.sentAt })
      .from(scheduledReportDeliveries)
      .where(
        and(
          eq(scheduledReportDeliveries.tenantId, Number(ctx.user.tenantId!)),
          eq(scheduledReportDeliveries.status, "success")
        )
      )
      .orderBy(desc(scheduledReportDeliveries.sentAt))
      .limit(1);
    const lastSuccessAt = lastSuccessRows[0]?.sentAt ?? null;
    return { totalActive, schedulesWithFailures, lastSuccessAt };
  }),

  // Mute the failure badge for a schedule for 24 hours
  muteSchedule: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const mutedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
      await db
        .update(scheduledReports)
        .set({ mutedUntil })
        .where(
          and(
            eq(scheduledReports.id, input.scheduleId),
            eq(scheduledReports.tenantId, Number(ctx.user.tenantId!))
          )
        );
      return { mutedUntil };
    }),

  // Mark all unacknowledged failure records for a schedule as acknowledged,
  // dismissing the badge without deleting delivery history.
  clearFailures: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .update(scheduledReportDeliveries)
        .set({ acknowledgedAt: new Date() })
        .where(
          and(
            eq(scheduledReportDeliveries.scheduleId, input.scheduleId),
            eq(scheduledReportDeliveries.tenantId, Number(ctx.user.tenantId!)),
            eq(scheduledReportDeliveries.status, "failure"),
            isNull(scheduledReportDeliveries.acknowledgedAt)
          )
        );
      return { success: true };
    }),
});
