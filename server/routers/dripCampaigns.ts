/**
 * dripCampaigns.ts — Drip Campaign Builder Router
 *
 * Procedures:
 *  drip.listCampaigns       — paginated list of campaigns
 *  drip.getCampaign         — single campaign with steps
 *  drip.createCampaign      — create campaign + optional initial steps
 *  drip.updateCampaign      — update campaign metadata
 *  drip.deleteCampaign      — soft-archive a campaign
 *  drip.setCampaignStatus   — activate / pause / archive
 *  drip.upsertStep          — create or update a step
 *  drip.deleteStep          — remove a step
 *  drip.reorderSteps        — reorder steps by ID array
 *  drip.listEnrollments     — list enrollments for a campaign
 *  drip.enroll              — manually enroll a deal/loan/contact
 *  drip.stopEnrollment      — stop an active enrollment
 *  drip.getSendLog          — paginated send log for a campaign
 *  drip.getStats            — aggregate stats per campaign
 */
import { z } from "zod";
import { eq, and, desc, asc, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  dripCampaigns,
  dripCampaignSteps,
  dripEnrollments,
  dripSendLog,
} from "../../drizzle/schema";

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const campaignInputSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  triggerType: z.enum([
    "deal_stage_change",
    "loan_funded",
    "loan_maturity_alert",
    "manual_enroll",
    "contact_tag_added",
  ]),
  triggerConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  stopOnReply: z.boolean().default(true),
  stopOnConversion: z.boolean().default(true),
});

const stepInputSchema = z.object({
  campaignId: z.number(),
  stepOrder: z.number().int().min(1),
  delayDays: z.number().int().min(0).default(0),
  delayHours: z.number().int().min(0).max(23).default(0),
  channelType: z.enum(["email", "sms", "in_app"]),
  subjectA: z.string().max(255).nullable().optional(),
  subjectB: z.string().max(255).nullable().optional(),
  bodyA: z.string().nullable().optional(),
  bodyB: z.string().nullable().optional(),
  smsText: z.string().nullable().optional(),
});

// ─── Router ──────────────────────────────────────────────────────────────────

export const dripCampaignsRouter = router({
  /** List all campaigns for the tenant */
  listCampaigns: protectedProcedure
    .input(z.object({
      status: z.enum(["draft", "active", "paused", "archived"]).optional(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(50).default(20),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;
      const page = input?.page ?? 1;
      const pageSize = input?.pageSize ?? 20;
      const offset = (page - 1) * pageSize;

      const conditions = [eq(dripCampaigns.tenantId, tenantId)];
      if (input?.status) conditions.push(eq(dripCampaigns.status, input.status));

      const [rows, countRows] = await Promise.all([
        db.select().from(dripCampaigns)
          .where(and(...conditions))
          .orderBy(desc(dripCampaigns.updatedAt))
          .limit(pageSize).offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(dripCampaigns)
          .where(and(...conditions)),
      ]);

      // Attach step count per campaign
      const campaignIds = rows.map(r => r.id);
      let stepCounts: Record<number, number> = {};
      if (campaignIds.length > 0) {
        const stepCountRows = await db.select({
          campaignId: dripCampaignSteps.campaignId,
          count: sql<number>`count(*)`,
        }).from(dripCampaignSteps)
          .where(and(
            eq(dripCampaignSteps.tenantId, tenantId),
          ))
          .groupBy(dripCampaignSteps.campaignId);
        stepCounts = Object.fromEntries(stepCountRows.map(r => [r.campaignId, Number(r.count)]));
      }

      return {
        campaigns: rows.map(r => ({ ...r, stepCount: stepCounts[r.id] ?? 0 })),
        total: Number(countRows[0]?.count ?? 0),
        page,
        pageSize,
      };
    }),

  /** Get a single campaign with all its steps */
  getCampaign: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      const [campaign] = await db.select().from(dripCampaigns)
        .where(and(eq(dripCampaigns.id, input.id), eq(dripCampaigns.tenantId, tenantId)));
      if (!campaign) throw new TRPCError({ code: "NOT_FOUND" });

      const steps = await db.select().from(dripCampaignSteps)
        .where(and(eq(dripCampaignSteps.campaignId, input.id), eq(dripCampaignSteps.tenantId, tenantId)))
        .orderBy(asc(dripCampaignSteps.stepOrder));

      return { ...campaign, steps };
    }),

  /** Create a new campaign */
  createCampaign: protectedProcedure
    .input(campaignInputSchema)
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      const [result] = await db.insert(dripCampaigns).values({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        triggerType: input.triggerType,
        triggerConfig: input.triggerConfig ?? null,
        stopOnReply: input.stopOnReply,
        stopOnConversion: input.stopOnConversion,
        createdBy: ctx.user.id,
      });
      return { id: (result as { insertId: number }).insertId };
    }),

  /** Update campaign metadata */
  updateCampaign: protectedProcedure
    .input(campaignInputSchema.partial().extend({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      const { id, ...rest } = input;
      await db.update(dripCampaigns)
        .set({ ...rest, description: rest.description ?? null })
        .where(and(eq(dripCampaigns.id, id), eq(dripCampaigns.tenantId, tenantId)));
      return { success: true };
    }),

  /** Set campaign status (activate / pause / archive) */
  setCampaignStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["draft", "active", "paused", "archived"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      await db.update(dripCampaigns)
        .set({ status: input.status })
        .where(and(eq(dripCampaigns.id, input.id), eq(dripCampaigns.tenantId, tenantId)));
      return { success: true };
    }),

  /** Delete (archive) a campaign */
  deleteCampaign: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      await db.update(dripCampaigns)
        .set({ status: "archived" })
        .where(and(eq(dripCampaigns.id, input.id), eq(dripCampaigns.tenantId, tenantId)));
      return { success: true };
    }),

  /** Create or update a step */
  upsertStep: protectedProcedure
    .input(stepInputSchema.extend({ id: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      // Verify campaign belongs to tenant
      const [camp] = await db.select({ id: dripCampaigns.id }).from(dripCampaigns)
        .where(and(eq(dripCampaigns.id, input.campaignId), eq(dripCampaigns.tenantId, tenantId)));
      if (!camp) throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });

      const values = {
        campaignId: input.campaignId,
        tenantId,
        stepOrder: input.stepOrder,
        delayDays: input.delayDays,
        delayHours: input.delayHours,
        channelType: input.channelType,
        subjectA: input.subjectA ?? null,
        subjectB: input.subjectB ?? null,
        bodyA: input.bodyA ?? null,
        bodyB: input.bodyB ?? null,
        smsText: input.smsText ?? null,
      };

      if (input.id) {
        await db.update(dripCampaignSteps).set(values)
          .where(and(eq(dripCampaignSteps.id, input.id), eq(dripCampaignSteps.tenantId, tenantId)));
        return { id: input.id };
      } else {
        const [result] = await db.insert(dripCampaignSteps).values(values);
        return { id: (result as { insertId: number }).insertId };
      }
    }),

  /** Delete a step */
  deleteStep: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      await db.delete(dripCampaignSteps)
        .where(and(eq(dripCampaignSteps.id, input.id), eq(dripCampaignSteps.tenantId, tenantId)));
      return { success: true };
    }),

  /** Reorder steps — pass ordered array of step IDs */
  reorderSteps: protectedProcedure
    .input(z.object({ campaignId: z.number(), stepIds: z.array(z.number()) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      for (let i = 0; i < input.stepIds.length; i++) {
        await db.update(dripCampaignSteps)
          .set({ stepOrder: i + 1 })
          .where(and(
            eq(dripCampaignSteps.id, input.stepIds[i]),
            eq(dripCampaignSteps.campaignId, input.campaignId),
            eq(dripCampaignSteps.tenantId, tenantId),
          ));
      }
      return { success: true };
    }),

  /** List enrollments for a campaign */
  listEnrollments: protectedProcedure
    .input(z.object({
      campaignId: z.number(),
      status: z.enum(["active", "completed", "stopped", "paused"]).optional(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(50).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;
      const offset = (input.page - 1) * input.pageSize;

      const conditions = [
        eq(dripEnrollments.campaignId, input.campaignId),
        eq(dripEnrollments.tenantId, tenantId),
      ];
      if (input.status) conditions.push(eq(dripEnrollments.status, input.status));

      const [rows, countRows] = await Promise.all([
        db.select().from(dripEnrollments)
          .where(and(...conditions))
          .orderBy(desc(dripEnrollments.enrolledAt))
          .limit(input.pageSize).offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(dripEnrollments)
          .where(and(...conditions)),
      ]);

      return {
        enrollments: rows,
        total: Number(countRows[0]?.count ?? 0),
      };
    }),

  /** Manually enroll an entity in a campaign */
  enroll: protectedProcedure
    .input(z.object({
      campaignId: z.number(),
      entityType: z.enum(["deal", "loan", "contact"]),
      entityId: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      // Verify campaign exists and is active
      const [camp] = await db.select({ id: dripCampaigns.id, status: dripCampaigns.status })
        .from(dripCampaigns)
        .where(and(eq(dripCampaigns.id, input.campaignId), eq(dripCampaigns.tenantId, tenantId)));
      if (!camp) throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
      if (camp.status !== "active") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Campaign must be active to enroll" });
      }

      const [result] = await db.insert(dripEnrollments).values({
        campaignId: input.campaignId,
        tenantId,
        entityType: input.entityType,
        entityId: input.entityId,
        currentStep: 1,
        status: "active",
        nextSendAt: new Date(),
      });
      return { id: (result as { insertId: number }).insertId };
    }),

  /** Stop an active enrollment */
  stopEnrollment: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      await db.update(dripEnrollments)
        .set({ status: "stopped", stopReason: input.reason ?? "manual_stop", completedAt: new Date() })
        .where(and(eq(dripEnrollments.id, input.id), eq(dripEnrollments.tenantId, tenantId)));
      return { success: true };
    }),

  /** Paginated send log for a campaign */
  getSendLog: protectedProcedure
    .input(z.object({
      campaignId: z.number(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(50).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;
      const offset = (input.page - 1) * input.pageSize;

      const [rows, countRows] = await Promise.all([
        db.select().from(dripSendLog)
          .where(and(eq(dripSendLog.campaignId, input.campaignId), eq(dripSendLog.tenantId, tenantId)))
          .orderBy(desc(dripSendLog.sentAt))
          .limit(input.pageSize).offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(dripSendLog)
          .where(and(eq(dripSendLog.campaignId, input.campaignId), eq(dripSendLog.tenantId, tenantId))),
      ]);

      return { logs: rows, total: Number(countRows[0]?.count ?? 0) };
    }),

  /** Per-step analytics: open rate, click rate, unsubscribe rate, A/B breakdown */
  getStepAnalytics: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;
      const steps = await db.select().from(dripCampaignSteps)
        .where(and(eq(dripCampaignSteps.campaignId, input.campaignId), eq(dripCampaignSteps.tenantId, tenantId)))
        .orderBy(asc(dripCampaignSteps.stepOrder));
      const stepMetrics = await db.select({
        stepId: dripSendLog.stepId,
        variant: dripSendLog.variant,
        total:   sql<number>`count(*)`,
        sent:    sql<number>`sum(case when ${dripSendLog.status} = 'sent' then 1 else 0 end)`,
        failed:  sql<number>`sum(case when ${dripSendLog.status} = 'failed' then 1 else 0 end)`,
        opened:  sql<number>`sum(case when ${dripSendLog.openedAt} is not null then 1 else 0 end)`,
        clicked: sql<number>`sum(case when ${dripSendLog.clickedAt} is not null then 1 else 0 end)`,
        unsub:   sql<number>`sum(case when ${dripSendLog.unsubscribedAt} is not null then 1 else 0 end)`,
      }).from(dripSendLog)
        .where(and(eq(dripSendLog.campaignId, input.campaignId), eq(dripSendLog.tenantId, tenantId)))
        .groupBy(dripSendLog.stepId, dripSendLog.variant);
      const analytics = steps.map((step) => {
        const aData = stepMetrics.find(r => r.stepId === step.id && r.variant === "A");
        const bData = stepMetrics.find(r => r.stepId === step.id && r.variant === "B");
        const totalSent = Number(aData?.sent ?? 0) + Number(bData?.sent ?? 0);
        const totalOpened = Number(aData?.opened ?? 0) + Number(bData?.opened ?? 0);
        const totalClicked = Number(aData?.clicked ?? 0) + Number(bData?.clicked ?? 0);
        const totalUnsub = Number(aData?.unsub ?? 0) + Number(bData?.unsub ?? 0);
        const pct = (n: number) => totalSent > 0 ? Math.round((n / totalSent) * 1000) / 10 : 0;
        return {
          stepId: step.id,
          stepOrder: step.stepOrder,
          stepName: step.name,
          channelType: step.channelType,
          delayDays: step.delayDays,
          totalSent,
          totalFailed: Number(aData?.failed ?? 0) + Number(bData?.failed ?? 0),
          openRate: pct(totalOpened),
          clickRate: pct(totalClicked),
          unsubRate: pct(totalUnsub),
          abSplit: step.abTestRatio != null ? {
            aVariant: { sent: Number(aData?.sent ?? 0), opened: Number(aData?.opened ?? 0), clicked: Number(aData?.clicked ?? 0), subject: step.subjectA },
            bVariant: { sent: Number(bData?.sent ?? 0), opened: Number(bData?.opened ?? 0), clicked: Number(bData?.clicked ?? 0), subject: step.subjectB },
          } : null,
        };
      });
      const totals = analytics.reduce((acc, s) => ({
        totalSent: acc.totalSent + s.totalSent,
        totalOpened: acc.totalOpened + Math.round(s.openRate * s.totalSent / 100),
        totalClicked: acc.totalClicked + Math.round(s.clickRate * s.totalSent / 100),
        totalUnsub: acc.totalUnsub + Math.round(s.unsubRate * s.totalSent / 100),
      }), { totalSent: 0, totalOpened: 0, totalClicked: 0, totalUnsub: 0 });
      return { steps: analytics, totals };
    }),

  /** Track open/click/unsubscribe via tracking token */
  trackEngagement: protectedProcedure
    .input(z.object({
      token: z.string(),
      event: z.enum(["open", "click", "unsubscribe"]),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select().from(dripSendLog)
        .where(eq(dripSendLog.trackingToken, input.token)).limit(1);
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      const now = new Date();
      const update: Record<string, Date> = {};
      if (input.event === "open" && !rows[0].openedAt) update.openedAt = now;
      if (input.event === "click" && !rows[0].clickedAt) update.clickedAt = now;
      if (input.event === "unsubscribe" && !rows[0].unsubscribedAt) update.unsubscribedAt = now;
      if (Object.keys(update).length) {
        await db.update(dripSendLog).set(update).where(eq(dripSendLog.id, rows[0].id));
      }
      return { ok: true };
    }),

  /** Aggregate stats for all campaigns */
  getStats: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! as number;

      const [totalCampaigns, activeCampaigns, totalEnrollments, activeEnrollments] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(dripCampaigns)
          .where(eq(dripCampaigns.tenantId, tenantId)),
        db.select({ count: sql<number>`count(*)` }).from(dripCampaigns)
          .where(and(eq(dripCampaigns.tenantId, tenantId), eq(dripCampaigns.status, "active"))),
        db.select({ count: sql<number>`count(*)` }).from(dripEnrollments)
          .where(eq(dripEnrollments.tenantId, tenantId)),
        db.select({ count: sql<number>`count(*)` }).from(dripEnrollments)
          .where(and(eq(dripEnrollments.tenantId, tenantId), eq(dripEnrollments.status, "active"))),
      ]);

      return {
        totalCampaigns: Number(totalCampaigns[0]?.count ?? 0),
        activeCampaigns: Number(activeCampaigns[0]?.count ?? 0),
        totalEnrollments: Number(totalEnrollments[0]?.count ?? 0),
        activeEnrollments: Number(activeEnrollments[0]?.count ?? 0),
      };
    }),
});
