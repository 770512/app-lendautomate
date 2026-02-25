import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, gte, like, or, sql, sum } from "drizzle-orm";
import { z } from "zod";
import {
  brokerCommissions,
  brokerages,
  brokers,
  dealBrokerAssignments,
  deals,
  users,
  tenantSettings,
  brokerDealSubmissions,
  type InsertBroker,
  type InsertBrokerage,
} from "../../drizzle/schema";
import { getDb } from "../db";
import { createAuditLog } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { sendEmail, getSiteUrl } from "../_core/email";
import { logBrokerActivity } from "../broker-activity";
import { tenants } from "../../drizzle/schema";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function calcCommissionAmount(
  feeType: "FLAT" | "PERCENT" | "POINTS",
  feeValue: number,
  fundedPrincipal: number
): number {
  switch (feeType) {
    case "FLAT":
      return feeValue;
    case "PERCENT":
      return (feeValue / 100) * fundedPrincipal;
    case "POINTS":
      // 1 point = 1% of principal
      return (feeValue / 100) * fundedPrincipal;
    default:
      return 0;
  }
}

// ─────────────────────────────────────────────
// BROKER ROUTER
// ─────────────────────────────────────────────

export const brokerRouter = router({
  // ── BROKERAGES ──────────────────────────────────────────────────────────────

  listBrokerages: protectedProcedure
    .input(z.object({
      page: z.number().int().positive().default(1),
      limit: z.number().int().positive().max(100).default(20),
      search: z.string().optional(),
      status: z.enum(["active", "inactive"]).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const offset = (input.page - 1) * input.limit;
      const conditions = [eq(brokerages.tenantId, tenantId)];
      if (input.status) conditions.push(eq(brokerages.status, input.status));
      if (input.search) {
        conditions.push(or(
          like(brokerages.name, `%${input.search}%`),
          like(brokerages.email, `%${input.search}%`),
          like(brokerages.city, `%${input.search}%`),
        )!);
      }

      const data = await db
        .select({
          id: brokerages.id,
          name: brokerages.name,
          city: brokerages.city,
          stateProvince: brokerages.stateProvince,
          country: brokerages.country,
          email: brokerages.email,
          phone: brokerages.phone,
          website: brokerages.website,
          status: brokerages.status,
          defaultFeeType: brokerages.defaultFeeType,
          defaultFeeValue: brokerages.defaultFeeValue,
          bdmUserId: brokerages.bdmUserId,
          createdAt: brokerages.createdAt,
          updatedAt: brokerages.updatedAt,
        })
        .from(brokerages)
        .where(and(...conditions))
        .limit(input.limit)
        .offset(offset)
        .orderBy(asc(brokerages.name));

      const [{ total }] = await db
        .select({ total: count() })
        .from(brokerages)
        .where(and(...conditions));

      return { data, total: Number(total), page: input.page, limit: input.limit };
    }),

  getBrokerage: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [brokerage] = await db
        .select()
        .from(brokerages)
        .where(and(eq(brokerages.id, input.id), eq(brokerages.tenantId, tenantId)))
        .limit(1);

      if (!brokerage) throw new TRPCError({ code: "NOT_FOUND", message: "Brokerage not found" });

      // Get broker count for this brokerage
      const [{ brokerCount }] = await db
        .select({ brokerCount: count() })
        .from(brokers)
        .where(and(eq(brokers.brokerageId, input.id), eq(brokers.tenantId, tenantId)));

      // Get total commissions for this brokerage
      const [{ totalCommissions }] = await db
        .select({ totalCommissions: sum(brokerCommissions.commissionAmount) })
        .from(brokerCommissions)
        .where(and(eq(brokerCommissions.brokerageId, input.id), eq(brokerCommissions.tenantId, tenantId)));

      return { ...brokerage, brokerCount: Number(brokerCount), totalCommissions: Number(totalCommissions ?? 0) };
    }),

  createBrokerage: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200),
      city: z.string().max(100).optional(),
      stateProvince: z.string().max(50).optional(),
      country: z.string().max(10).optional(),
      address: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().max(30).optional(),
      website: z.string().url().optional().or(z.literal("")),
      bdmUserId: z.number().int().positive().optional(),
      defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).optional(),
      defaultFeeValue: z.number().min(0).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [result] = await db.insert(brokerages).values({
        tenantId,
        name: input.name,
        city: input.city ?? null,
        stateProvince: input.stateProvince ?? null,
        country: input.country ?? "US",
        address: input.address ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        website: input.website || null,
        bdmUserId: input.bdmUserId ?? null,
        defaultFeeType: (input.defaultFeeType as InsertBrokerage["defaultFeeType"]) ?? "PERCENT",
        defaultFeeValue: input.defaultFeeValue !== undefined ? String(input.defaultFeeValue) : null,
        notes: input.notes ?? null,
      } as InsertBrokerage);

      const id = result.insertId as number;
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "brokerage", entityId: String(id), action: "create", after: { name: input.name } });
      return { id };
    }),

  updateBrokerage: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      name: z.string().min(1).max(200).optional().nullable(),
      city: z.string().max(100).optional().nullable(),
      stateProvince: z.string().max(50).optional().nullable(),
      country: z.string().max(10).optional().nullable(),
      address: z.string().optional().nullable(),
      email: z.string().email().optional().nullable(),
      phone: z.string().max(30).optional().nullable(),
      website: z.union([z.string().url(), z.literal(""), z.null()]).optional(),
      bdmUserId: z.number().int().positive().nullable().optional(),
      defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).optional().nullable(),
      defaultFeeValue: z.number().min(0).optional().nullable(),
      notes: z.string().optional().nullable(),
      status: z.enum(["active", "inactive"]).optional().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const { id, ...rest } = input;
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (rest.name != null) updateData.name = rest.name;
      if (rest.city !== undefined) updateData.city = rest.city ?? null;
      if (rest.stateProvince !== undefined) updateData.stateProvince = rest.stateProvince ?? null;
      if (rest.country !== undefined) updateData.country = rest.country ?? null;
      if (rest.address !== undefined) updateData.address = rest.address ?? null;
      if (rest.email !== undefined) updateData.email = rest.email ?? null;
      if (rest.phone !== undefined) updateData.phone = rest.phone ?? null;
      if (rest.website !== undefined) updateData.website = rest.website || null;
      if (rest.bdmUserId !== undefined) updateData.bdmUserId = rest.bdmUserId;
      if (rest.defaultFeeType !== undefined) updateData.defaultFeeType = rest.defaultFeeType ?? null;
      if (rest.defaultFeeValue !== undefined) updateData.defaultFeeValue = rest.defaultFeeValue != null ? String(rest.defaultFeeValue) : null;
      if (rest.notes !== undefined) updateData.notes = rest.notes ?? null;
      if (rest.status !== undefined) updateData.status = rest.status ?? null;

      await db.update(brokerages).set(updateData as any).where(and(eq(brokerages.id, id), eq(brokerages.tenantId, tenantId)));
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "brokerage", entityId: String(id), action: "update", after: rest as Record<string, unknown> });
      return { success: true };
    }),

  // ── BROKERS ─────────────────────────────────────────────────────────────────

  listBrokers: protectedProcedure
    .input(z.object({
      page: z.number().int().positive().default(1),
      limit: z.number().int().positive().max(100).default(20),
      search: z.string().optional(),
      status: z.enum(["active", "inactive", "suspended"]).optional(),
      brokerageId: z.number().int().positive().optional(),
      emailOptOut: z.enum(["all", "enabled", "disabled"]).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const offset = (input.page - 1) * input.limit;
      const conditions = [eq(brokers.tenantId, tenantId)];
      if (input.status) conditions.push(eq(brokers.status, input.status));
      if (input.brokerageId) conditions.push(eq(brokers.brokerageId, input.brokerageId));
      if (input.emailOptOut === "enabled") conditions.push(eq(brokers.statusEmailsOptOut, false));
      if (input.emailOptOut === "disabled") conditions.push(eq(brokers.statusEmailsOptOut, true));
      if (input.search) {
        conditions.push(or(
          like(brokers.firstName, `%${input.search}%`),
          like(brokers.lastName, `%${input.search}%`),
          like(brokers.email, `%${input.search}%`),
          like(brokers.nmlsId, `%${input.search}%`),
        )!);
      }

      const data = await db
        .select({
          id: brokers.id,
          firstName: brokers.firstName,
          lastName: brokers.lastName,
          email: brokers.email,
          phone: brokers.phone,
          stateProvince: brokers.stateProvince,
          country: brokers.country,
          nmlsId: brokers.nmlsId,
          licenseNumber: brokers.licenseNumber,
          licenseExpiryDate: brokers.licenseExpiryDate,
          defaultFeeType: brokers.defaultFeeType,
          defaultFeeValue: brokers.defaultFeeValue,
          status: brokers.status,
          brokerageId: brokers.brokerageId,
          createdAt: brokers.createdAt,
          updatedAt: brokers.updatedAt,
          brokerageName: brokerages.name,
          statusEmailsOptOut: brokers.statusEmailsOptOut,
        })
        .from(brokers)
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .limit(input.limit)
        .offset(offset)
        .orderBy(asc(brokers.lastName), asc(brokers.firstName));

      const [{ total }] = await db
        .select({ total: count() })
        .from(brokers)
        .where(and(...conditions));

      return { data, total: Number(total), page: input.page, limit: input.limit };
    }),

  getBroker: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [broker] = await db
        .select({
          id: brokers.id,
          firstName: brokers.firstName,
          lastName: brokers.lastName,
          email: brokers.email,
          phone: brokers.phone,
          stateProvince: brokers.stateProvince,
          country: brokers.country,
          nmlsId: brokers.nmlsId,
          licenseNumber: brokers.licenseNumber,
          licenseExpiryDate: brokers.licenseExpiryDate,
          licenseDocumentUrl: brokers.licenseDocumentUrl,
          defaultFeeType: brokers.defaultFeeType,
          defaultFeeValue: brokers.defaultFeeValue,
          notes: brokers.notes,
          status: brokers.status,
          brokerageId: brokers.brokerageId,
          createdAt: brokers.createdAt,
          updatedAt: brokers.updatedAt,
          brokerageName: brokerages.name,
          statusEmailsOptOut: brokers.statusEmailsOptOut,
        })
        .from(brokers)
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(eq(brokers.id, input.id), eq(brokers.tenantId, tenantId)))
        .limit(1);

      if (!broker) throw new TRPCError({ code: "NOT_FOUND", message: "Broker not found" });

      // Get deal count and total commissions for this broker
      const [{ dealCount }] = await db
        .select({ dealCount: count() })
        .from(dealBrokerAssignments)
        .where(and(eq(dealBrokerAssignments.brokerId, input.id), eq(dealBrokerAssignments.tenantId, tenantId)));

      const [{ totalCommissions, paidCommissions }] = await db
        .select({
          totalCommissions: sum(brokerCommissions.commissionAmount),
          paidCommissions: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
        })
        .from(brokerCommissions)
        .where(and(eq(brokerCommissions.brokerId, input.id), eq(brokerCommissions.tenantId, tenantId)));

      // Get submission stats for this broker
      const [submissionStats] = await db
        .select({
          total: count(),
          approved: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} IN ('approved', 'converted') THEN 1 ELSE 0 END)`,
          declined: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'declined' THEN 1 ELSE 0 END)`,
          underReview: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'under_review' THEN 1 ELSE 0 END)`,
        })
        .from(brokerDealSubmissions)
        .where(and(
          eq(brokerDealSubmissions.brokerId, input.id),
          eq(brokerDealSubmissions.tenantId, tenantId),
          sql`${brokerDealSubmissions.status} != 'draft'`,
        ));
      return {
        ...broker,
        dealCount: Number(dealCount),
        totalCommissions: Number(totalCommissions ?? 0),
        paidCommissions: Number(paidCommissions ?? 0),
        submissionStats: {
          total: Number(submissionStats?.total ?? 0),
          approved: Number(submissionStats?.approved ?? 0),
          declined: Number(submissionStats?.declined ?? 0),
          underReview: Number(submissionStats?.underReview ?? 0),
        },
      };
    }),

  createBroker: protectedProcedure
    .input(z.object({
      firstName: z.string().min(1).max(100),
      lastName: z.string().min(1).max(100),
      email: z.string().email(),
      phone: z.string().max(30).optional(),
      country: z.string().max(10).optional(),
      stateProvince: z.string().max(50).optional(),
      brokerageId: z.number().int().positive().optional(),
      nmlsId: z.string().max(50).optional(),
      licenseNumber: z.string().max(100).optional(),
      licenseExpiryDate: z.string().optional(), // ISO date string
      defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).optional(),
      defaultFeeValue: z.number().min(0).optional(),
      notes: z.string().optional(),
      statusEmailsOptOut: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Check for duplicate email within tenant
      const [existing] = await db
        .select({ id: brokers.id })
        .from(brokers)
        .where(and(eq(brokers.tenantId, tenantId), eq(brokers.email, input.email)))
        .limit(1);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "A broker with this email already exists" });

      const [result] = await db.insert(brokers).values({
        tenantId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone ?? null,
        country: input.country ?? "US",
        stateProvince: input.stateProvince ?? null,
        brokerageId: input.brokerageId ?? null,
        nmlsId: input.nmlsId ?? null,
        licenseNumber: input.licenseNumber ?? null,
        licenseExpiryDate: input.licenseExpiryDate ? new Date(input.licenseExpiryDate) : null,
        defaultFeeType: (input.defaultFeeType as InsertBroker["defaultFeeType"]) ?? null,
        defaultFeeValue: input.defaultFeeValue !== undefined ? String(input.defaultFeeValue) : null,
        notes: input.notes ?? null,
        statusEmailsOptOut: input.statusEmailsOptOut ?? false,
      } as InsertBroker);

       const id = result.insertId as number;
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "broker", entityId: String(id), action: "create", after: { name: `${input.firstName} ${input.lastName}`, email: input.email } });
      // Log activity
      await logBrokerActivity({
        tenantId,
        brokerId: id,
        eventType: "broker_created",
        description: `Broker account created by ${(ctx.user as any).name ?? (ctx.user as any).email ?? 'system'}`,
        actorType: "lender",
        actorId: (ctx.user as any).id,
        actorName: (ctx.user as any).name ?? (ctx.user as any).email,
      });
      // Send onboarding welcome email with portal login link
      try {
        const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
        const siteUrl = await getSiteUrl();
        const portalUrl = `${siteUrl}/broker-portal/login`;
        await sendEmail({
          to: input.email,
          subject: `Welcome to ${tenant?.name ?? 'LendAutomate'} \u2014 Your Broker Portal Access`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px">
              <div style="text-align:center;margin-bottom:28px">
                ${tenant?.logoUrl ? `<img src="${tenant.logoUrl}" alt="${tenant.name}" style="height:44px;object-fit:contain" />` : `<h2 style="color:${tenant?.primaryColor ?? '#1e3a5f'};margin:0">${tenant?.name ?? 'LendAutomate'}</h2>`}
              </div>
              <h1 style="font-size:22px;font-weight:700;color:#111;margin-bottom:8px">Welcome, ${input.firstName}!</h1>
              <p style="color:#555;margin-bottom:16px">You've been added as a broker on <strong>${tenant?.name ?? 'LendAutomate'}</strong>. You can now submit deals, track commissions, and monitor your pipeline through the Broker Portal.</p>
              <h3 style="font-size:15px;font-weight:600;color:#111;margin-bottom:8px">How to get started:</h3>
              <ol style="color:#555;padding-left:20px;margin-bottom:24px">
                <li style="margin-bottom:8px">Visit the Broker Portal and enter your email address.</li>
                <li style="margin-bottom:8px">You'll receive a magic login link \u2014 click it to access your dashboard.</li>
                <li style="margin-bottom:8px">Use the <strong>Submit Deal</strong> button to submit new loan opportunities.</li>
                <li>Track your commissions and leaderboard position in real time.</li>
              </ol>
              <div style="text-align:center;margin-bottom:24px">
                <a href="${portalUrl}" style="background:${tenant?.primaryColor ?? '#1e3a5f'};color:#fff;padding:13px 32px;border-radius:6px;text-decoration:none;font-weight:600;font-size:15px">Access Broker Portal</a>
              </div>
              <p style="color:#888;font-size:12px">If you have questions, reply to this email or contact your lender directly.</p>
              <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
              <p style="color:#aaa;font-size:11px;text-align:center">${tenant?.name ?? 'LendAutomate'} \u00b7 Broker Portal</p>
            </div>`,
        });
        await logBrokerActivity({
          tenantId,
          brokerId: id,
          eventType: "onboarding_email_sent",
          description: `Onboarding welcome email sent to ${input.email}`,
          actorType: "system",
        });
      } catch (e) {
        console.error("[Broker] Failed to send onboarding email:", e);
      }
      return { id };
    }),
  updateBroker: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      firstName: z.string().min(1).max(100).optional().nullable(),
      lastName: z.string().min(1).max(100).optional().nullable(),
      email: z.string().email().optional().nullable(),
      phone: z.string().max(30).optional().nullable(),
      country: z.string().max(10).optional().nullable(),
      stateProvince: z.string().max(50).optional().nullable(),
      brokerageId: z.number().int().positive().nullable().optional(),
      nmlsId: z.string().max(50).optional().nullable(),
      licenseNumber: z.string().max(100).optional().nullable(),
      licenseExpiryDate: z.string().nullable().optional(),
      defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).nullable().optional(),
      defaultFeeValue: z.number().min(0).nullable().optional(),
      notes: z.string().optional().nullable(),
      status: z.enum(["active", "inactive", "suspended"]).optional().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const { id, ...rest } = input;
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (rest.firstName != null) updateData.firstName = rest.firstName;
      if (rest.lastName != null) updateData.lastName = rest.lastName;
      if (rest.email !== undefined) updateData.email = rest.email ?? null;
      if (rest.phone !== undefined) updateData.phone = rest.phone ?? null;
      if (rest.country !== undefined) updateData.country = rest.country ?? null;
      if (rest.stateProvince !== undefined) updateData.stateProvince = rest.stateProvince ?? null;
      if (rest.brokerageId !== undefined) updateData.brokerageId = rest.brokerageId;
      if (rest.nmlsId !== undefined) updateData.nmlsId = rest.nmlsId ?? null;
      if (rest.licenseNumber !== undefined) updateData.licenseNumber = rest.licenseNumber ?? null;
      if (rest.licenseExpiryDate !== undefined) updateData.licenseExpiryDate = rest.licenseExpiryDate ? new Date(rest.licenseExpiryDate) : null;
      if (rest.defaultFeeType !== undefined) updateData.defaultFeeType = rest.defaultFeeType;
      if (rest.defaultFeeValue !== undefined) updateData.defaultFeeValue = rest.defaultFeeValue !== null ? String(rest.defaultFeeValue) : null;
      if (rest.notes !== undefined) updateData.notes = rest.notes;
      if (rest.status !== undefined) updateData.status = rest.status;

      await db.update(brokers).set(updateData as any).where(and(eq(brokers.id, id), eq(brokers.tenantId, tenantId)));
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "broker", entityId: String(id), action: "update", after: rest as Record<string, unknown> });
      return { success: true };
    }),

   // ── EMAIL OPT-OUT MANAGEMENT ─────────────────────────────────────────────────
  /** Set email opt-out flag for one or more brokers (lender-side bulk action) */
  setBrokerEmailOptOut: protectedProcedure
    .input(z.object({
      brokerIds: z.array(z.number().int().positive()).min(1).max(200),
      optOut: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { inArray } = await import("drizzle-orm");
      await db.update(brokers)
        .set({ statusEmailsOptOut: input.optOut, updatedAt: new Date() })
        .where(and(inArray(brokers.id, input.brokerIds), eq(brokers.tenantId, tenantId)));
      for (const brokerId of input.brokerIds) {
        await logBrokerActivity({
          tenantId,
          brokerId,
          eventType: "email_pref_changed",
          description: input.optOut
            ? "Email opt-out set by lender via Brokers list bulk action."
            : "Email opt-in restored by lender via Brokers list bulk action.",
          metadata: { newValue: input.optOut, changedBy: (ctx.user as any).id },
          actorType: "lender",
          actorId: (ctx.user as any).id,
          actorName: (ctx.user as any).name ?? "Lender",
        });
      }
      return { updated: input.brokerIds.length };
    }),
  // ── BROKER IMPORT ────────────────────────────────────────────────────────────
  importBrokers: protectedProcedure
    .input(z.object({
      rows: z.array(z.object({
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        email: z.string().email().optional().nullable(),
        phone: z.string().max(30).optional().nullable(),
        country: z.string().max(10).optional().nullable(),
        stateProvince: z.string().max(50).optional().nullable(),
        nmlsId: z.string().max(50).optional().nullable(),
        licenseNumber: z.string().max(100).optional().nullable(),
        defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).optional().nullable(),
        defaultFeeValue: z.number().min(0).optional().nullable(),
        notes: z.string().optional().nullable(),
        statusEmailsOptOut: z.boolean().optional().nullable(),
      })).min(1).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      let created = 0;
      let skipped = 0;
      const errors: { row: number; email: string; reason: string }[] = [];
      for (let i = 0; i < input.rows.length; i++) {
        const row = input.rows[i];
        try {
          const [existing] = await db
            .select({ id: brokers.id })
            .from(brokers)
            .where(and(eq(brokers.tenantId, tenantId), eq(brokers.email, row.email ?? "")))
            .limit(1);
          if (existing) {
            skipped++;
            errors.push({ row: i + 2, email: row.email ?? "", reason: "Duplicate email — already exists" });
            continue;
          }
          await db.insert(brokers).values({
            tenantId,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email ?? "",
            phone: row.phone ?? null,
            country: row.country ?? "US",
            stateProvince: row.stateProvince ?? null,
            nmlsId: row.nmlsId ?? null,
            licenseNumber: row.licenseNumber ?? null,
            defaultFeeType: (row.defaultFeeType as any) ?? null,
            defaultFeeValue: row.defaultFeeValue != null ? String(row.defaultFeeValue) : null,
            notes: row.notes ?? null,
            statusEmailsOptOut: row.statusEmailsOptOut ?? false,
          } as InsertBroker);
          created++;
        } catch (e: any) {
          errors.push({ row: i + 2, email: row.email ?? "", reason: e?.message ?? "Unknown error" });
        }
      }
      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        entityType: "broker",
        entityId: "bulk_import",
        action: "create",
        after: { created, skipped, total: input.rows.length },
      });
      return { created, skipped, errors };
    }),

  // ── EMAIL OPT-OUT STATS ───────────────────────────────────────────────────────
  getEmailOptOutStats: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [{ total }] = await db
        .select({ total: count() })
        .from(brokers)
        .where(eq(brokers.tenantId, tenantId));
      const [{ optedOut }] = await db
        .select({ optedOut: count() })
        .from(brokers)
        .where(and(eq(brokers.tenantId, tenantId), eq(brokers.statusEmailsOptOut, true)));
      return { total: Number(total), optedOut: Number(optedOut) };
    }),

  // ── DEAL ASSIGNMENT ──────────────────────────────────────────────────────────
  getDealBrokerAssignment: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [assignment] = await db
        .select({
          id: dealBrokerAssignments.id,
          dealId: dealBrokerAssignments.dealId,
          brokerId: dealBrokerAssignments.brokerId,
          brokerageId: dealBrokerAssignments.brokerageId,
          feeType: dealBrokerAssignments.feeType,
          feeValue: dealBrokerAssignments.feeValue,
          feeCurrency: dealBrokerAssignments.feeCurrency,
          overrideFlag: dealBrokerAssignments.overrideFlag,
          notes: dealBrokerAssignments.notes,
          createdAt: dealBrokerAssignments.createdAt,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          brokerageName: brokerages.name,
        })
        .from(dealBrokerAssignments)
        .leftJoin(brokers, eq(dealBrokerAssignments.brokerId, brokers.id))
        .leftJoin(brokerages, eq(dealBrokerAssignments.brokerageId, brokerages.id))
        .where(and(eq(dealBrokerAssignments.dealId, input.dealId), eq(dealBrokerAssignments.tenantId, tenantId)))
        .limit(1);

      return assignment ?? null;
    }),

  assignBrokerToDeal: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      brokerId: z.number().int().positive(),
      feeType: z.enum(["FLAT", "PERCENT", "POINTS"]),
      feeValue: z.number().min(0),
      overrideFlag: z.boolean().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Verify broker belongs to this tenant
      const [broker] = await db
        .select({ id: brokers.id, brokerageId: brokers.brokerageId })
        .from(brokers)
        .where(and(eq(brokers.id, input.brokerId), eq(brokers.tenantId, tenantId)))
        .limit(1);
      if (!broker) throw new TRPCError({ code: "NOT_FOUND", message: "Broker not found" });

      // Upsert assignment
      const existing = await db
        .select({ id: dealBrokerAssignments.id })
        .from(dealBrokerAssignments)
        .where(and(eq(dealBrokerAssignments.dealId, input.dealId), eq(dealBrokerAssignments.tenantId, tenantId)))
        .limit(1);

      if (existing[0]) {
        await db.update(dealBrokerAssignments).set({
          brokerId: input.brokerId,
          brokerageId: broker.brokerageId,
          feeType: input.feeType,
          feeValue: String(input.feeValue),
          overrideFlag: input.overrideFlag ?? false,
          notes: input.notes ?? null,
          updatedAt: new Date(),
        } as any).where(eq(dealBrokerAssignments.id, existing[0].id));
      } else {
        await db.insert(dealBrokerAssignments).values({
          tenantId,
          dealId: input.dealId,
          brokerId: input.brokerId,
          brokerageId: broker.brokerageId,
          feeType: input.feeType,
          feeValue: String(input.feeValue),
          feeCurrency: "USD",
          overrideFlag: input.overrideFlag ?? false,
          notes: input.notes ?? null,
          createdByUserId: (ctx.user as any).id,
        } as any);
      }

      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "deal", entityId: String(input.dealId), action: "update", after: { brokerAssigned: input.brokerId, feeType: input.feeType, feeValue: input.feeValue } });
      return { success: true };
    }),

  removeBrokerFromDeal: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      await db.delete(dealBrokerAssignments).where(and(eq(dealBrokerAssignments.dealId, input.dealId), eq(dealBrokerAssignments.tenantId, tenantId)));
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "deal", entityId: String(input.dealId), action: "update", after: { brokerRemoved: true } });
      return { success: true };
    }),

  // ── COMMISSION ENGINE ────────────────────────────────────────────────────────

  /**
   * Called by the deals router when a deal transitions to "funded".
   * Creates a PENDING commission record based on the deal's broker assignment.
   */
  createCommissionOnFunding: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      fundedPrincipal: z.number().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Check if commission already exists
      const [existing] = await db
        .select({ id: brokerCommissions.id })
        .from(brokerCommissions)
        .where(and(eq(brokerCommissions.dealId, input.dealId), eq(brokerCommissions.tenantId, tenantId)))
        .limit(1);
      if (existing) return { id: existing.id, alreadyExists: true };

      // Get broker assignment
      const [assignment] = await db
        .select()
        .from(dealBrokerAssignments)
        .where(and(eq(dealBrokerAssignments.dealId, input.dealId), eq(dealBrokerAssignments.tenantId, tenantId)))
        .limit(1);

      if (!assignment) return { id: null, noBrokerAssigned: true };

      const commissionAmount = calcCommissionAmount(
        assignment.feeType as "FLAT" | "PERCENT" | "POINTS",
        Number(assignment.feeValue),
        input.fundedPrincipal
      );

      const [result] = await db.insert(brokerCommissions).values({
        tenantId,
        dealId: input.dealId,
        brokerId: assignment.brokerId,
        brokerageId: assignment.brokerageId,
        commissionType: assignment.feeType,
        commissionRateValue: assignment.feeValue,
        commissionAmount: String(commissionAmount.toFixed(2)),
        fundedPrincipalSnapshot: String(input.fundedPrincipal),
        currency: "USD",
        status: "PENDING",
      } as any);

      const id = result.insertId as number;
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "broker_commission", entityId: String(id), action: "create", after: { dealId: input.dealId, commissionAmount, status: "PENDING" } });
      return { id, commissionAmount };
    }),

  listCommissions: protectedProcedure
    .input(z.object({
      page: z.number().int().positive().default(1),
      limit: z.number().int().positive().max(100).default(20),
      brokerId: z.number().int().positive().optional(),
      brokerageId: z.number().int().positive().optional(),
      status: z.enum(["PENDING", "PAID", "REVERSED"]).optional(),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const offset = (input.page - 1) * input.limit;
      const conditions = [eq(brokerCommissions.tenantId, tenantId)];
      if (input.brokerId) conditions.push(eq(brokerCommissions.brokerId, input.brokerId));
      if (input.brokerageId) conditions.push(eq(brokerCommissions.brokerageId, input.brokerageId));
      if (input.status) conditions.push(eq(brokerCommissions.status, input.status));
      if (input.dateFrom) conditions.push(gte(brokerCommissions.createdAt, new Date(input.dateFrom)));

      const data = await db
        .select({
          id: brokerCommissions.id,
          dealId: brokerCommissions.dealId,
          brokerId: brokerCommissions.brokerId,
          brokerageId: brokerCommissions.brokerageId,
          commissionType: brokerCommissions.commissionType,
          commissionRateValue: brokerCommissions.commissionRateValue,
          commissionAmount: brokerCommissions.commissionAmount,
          fundedPrincipalSnapshot: brokerCommissions.fundedPrincipalSnapshot,
          currency: brokerCommissions.currency,
          status: brokerCommissions.status,
          paidAt: brokerCommissions.paidAt,
          createdAt: brokerCommissions.createdAt,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          brokerageName: brokerages.name,
          dealName: sql<string>`CONCAT(${deals.borrowerFirstName}, ' ', ${deals.borrowerLastName})`,
          dealLoanAmount: deals.loanAmount,
        })
        .from(brokerCommissions)
        .leftJoin(brokers, eq(brokerCommissions.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokerCommissions.brokerageId, brokerages.id))
        .leftJoin(deals, eq(brokerCommissions.dealId, deals.id))
        .where(and(...conditions))
        .limit(input.limit)
        .offset(offset)
        .orderBy(desc(brokerCommissions.createdAt));

      const [{ total }] = await db
        .select({ total: count() })
        .from(brokerCommissions)
        .where(and(...conditions));

      const [totals] = await db
        .select({
          totalPending: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          totalPaid: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          totalAll: sum(brokerCommissions.commissionAmount),
        })
        .from(brokerCommissions)
        .where(and(...conditions));

      return {
        data,
        total: Number(total),
        page: input.page,
        limit: input.limit,
        totals: {
          pending: Number(totals.totalPending ?? 0),
          paid: Number(totals.totalPaid ?? 0),
          all: Number(totals.totalAll ?? 0),
        },
      };
    }),

  markCommissionPaid: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      if ((ctx.user as any).role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [commission] = await db
        .select({ id: brokerCommissions.id, status: brokerCommissions.status })
        .from(brokerCommissions)
        .where(and(eq(brokerCommissions.id, input.id), eq(brokerCommissions.tenantId, tenantId)))
        .limit(1);
      if (!commission) throw new TRPCError({ code: "NOT_FOUND", message: "Commission not found" });
      if (commission.status !== "PENDING") throw new TRPCError({ code: "BAD_REQUEST", message: "Only PENDING commissions can be marked as paid" });

      await db.update(brokerCommissions).set({
        status: "PAID",
        paidAt: new Date(),
        paidByUserId: (ctx.user as any).id,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      } as any).where(eq(brokerCommissions.id, input.id));

      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "broker_commission", entityId: String(input.id), action: "update", after: { status: "PAID" } });
      return { success: true };
    }),

  reverseCommission: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      reason: z.string().min(5, "Reason must be at least 5 characters"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      if ((ctx.user as any).role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [commission] = await db
        .select({ id: brokerCommissions.id, status: brokerCommissions.status })
        .from(brokerCommissions)
        .where(and(eq(brokerCommissions.id, input.id), eq(brokerCommissions.tenantId, tenantId)))
        .limit(1);
      if (!commission) throw new TRPCError({ code: "NOT_FOUND", message: "Commission not found" });
      if (commission.status === "REVERSED") throw new TRPCError({ code: "BAD_REQUEST", message: "Commission already reversed" });

      await db.update(brokerCommissions).set({
        status: "REVERSED",
        reversedAt: new Date(),
        reversedByUserId: (ctx.user as any).id,
        reversalReason: input.reason,
        updatedAt: new Date(),
      } as any).where(eq(brokerCommissions.id, input.id));

      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "broker_commission", entityId: String(input.id), action: "update", after: { status: "REVERSED", reason: input.reason } });
      return { success: true };
    }),

  // ── ANALYTICS ───────────────────────────────────────────────────────────────

  getCommissionStats: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [stats] = await db
        .select({
          totalPending: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          totalPaid: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          totalReversed: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'REVERSED' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          countPending: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN 1 ELSE 0 END)`,
          countPaid: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN 1 ELSE 0 END)`,
        })
        .from(brokerCommissions)
        .where(eq(brokerCommissions.tenantId, tenantId));

      const [brokerCount] = await db
        .select({ total: count() })
        .from(brokers)
        .where(and(eq(brokers.tenantId, tenantId), eq(brokers.status, "active")));

      const [brokerageCount] = await db
        .select({ total: count() })
        .from(brokerages)
        .where(and(eq(brokerages.tenantId, tenantId), eq(brokerages.status, "active")));

      return {
        totalPending: Number(stats.totalPending ?? 0),
        totalPaid: Number(stats.totalPaid ?? 0),
        totalReversed: Number(stats.totalReversed ?? 0),
        countPending: Number(stats.countPending ?? 0),
        countPaid: Number(stats.countPaid ?? 0),
        activeBrokers: Number(brokerCount.total),
        activeBrokerages: Number(brokerageCount.total),
      };
    }),

  // Monthly commission trend for chart (last 12 months)
  getMonthlyCommissions: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const rows = await db
        .select({
          month: sql<string>`DATE_FORMAT(${brokerCommissions.createdAt}, '%Y-%m')`,
          paid: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)) ELSE 0 END)`,
          pending: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN CAST(${brokerCommissions.commissionAmount} AS DECIMAL(15,2)) ELSE 0 END)`,
        })
        .from(brokerCommissions)
        .where(and(
          eq(brokerCommissions.tenantId, tenantId),
          sql`${brokerCommissions.createdAt} >= DATE_SUB(NOW(), INTERVAL 12 MONTH)`
        ))
        .groupBy(sql`DATE_FORMAT(${brokerCommissions.createdAt}, '%Y-%m')`);
      const monthMap: Record<string, { paid: number; pending: number }> = {};
      for (const r of rows) monthMap[r.month] = { paid: Number(r.paid), pending: Number(r.pending) };
      const result = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
        result.push({ month: label, paid: monthMap[key]?.paid ?? 0, pending: monthMap[key]?.pending ?? 0 });
      }
      return result;
    }),
  // Delete brokerage
  deleteBrokerage: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.delete(brokerages).where(and(eq(brokerages.id, input.id), eq(brokerages.tenantId, tenantId)));
      return { success: true };
    }),
  // Delete broker
  deleteBroker: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.delete(brokers).where(and(eq(brokers.id, input.id), eq(brokers.tenantId, tenantId)));
      return { success: true };
    }),
  // Get deals for a specific broker
  getBrokerDeals: protectedProcedure
    .input(z.object({ brokerId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      return db
        .select({
          id: dealBrokerAssignments.id,
          dealId: dealBrokerAssignments.dealId,
          loanNumber: deals.loanNumber,
          borrowerFirstName: deals.borrowerFirstName,
          borrowerLastName: deals.borrowerLastName,
          loanAmount: deals.loanAmount,
          stage: deals.stage,
          assignedAt: dealBrokerAssignments.createdAt,
        })
        .from(dealBrokerAssignments)
        .leftJoin(deals, eq(dealBrokerAssignments.dealId, deals.id))
        .where(and(eq(dealBrokerAssignments.brokerId, input.brokerId), eq(dealBrokerAssignments.tenantId, tenantId)));
    }),
  // Get commissions for a specific broker
  getBrokerCommissions: protectedProcedure
    .input(z.object({ brokerId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      return db
        .select({
          id: brokerCommissions.id,
          dealId: brokerCommissions.dealId,
          loanNumber: deals.loanNumber,
          amount: brokerCommissions.commissionAmount,
          rate: brokerCommissions.commissionRateValue,
          commissionType: brokerCommissions.commissionType,
          status: brokerCommissions.status,
          paidAt: brokerCommissions.paidAt,
        })
        .from(brokerCommissions)
        .leftJoin(deals, eq(brokerCommissions.dealId, deals.id))
        .where(and(eq(brokerCommissions.brokerId, input.brokerId), eq(brokerCommissions.tenantId, tenantId)));
    }),
  // Update commission status
  updateCommissionStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["PENDING", "PAID", "REVERSED"]),
      paidAt: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.update(brokerCommissions)
        .set({
          status: input.status,
          paidAt: input.status === "PAID" && input.paidAt ? new Date(input.paidAt) : undefined,
          notes: input.notes ?? undefined,
          updatedAt: new Date(),
        })
        .where(and(eq(brokerCommissions.id, input.id), eq(brokerCommissions.tenantId, tenantId)));
      return { success: true };
    }),
   // Top brokers by commission amount
  getTopBrokers: protectedProcedure
    .input(z.object({
      limit: z.number().int().positive().max(20).default(5),
      period: z.enum(["month", "quarter", "all"]).default("month"),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      // Compute period start date
      const now = new Date();
      let periodStart: Date | null = null;
      if (input.period === "month") {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      } else if (input.period === "quarter") {
        const qMonth = Math.floor(now.getMonth() / 3) * 3;
        periodStart = new Date(now.getFullYear(), qMonth, 1);
      }
      const conditions: ReturnType<typeof and>[] = [
        eq(brokerDealSubmissions.tenantId, tenantId),
        sql`${brokerDealSubmissions.status} != 'draft'`,
      ];
      if (periodStart) conditions.push(gte(brokerDealSubmissions.createdAt, periodStart));
      // Rank brokers by approved+converted submissions (approval rate)
      const rows = await db
        .select({
          brokerId: brokerDealSubmissions.brokerId,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerageName: brokerages.name,
          total: sql<number>`COUNT(*)`,
          approved: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} IN ('approved','converted') THEN 1 ELSE 0 END)`,
          declined: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'declined' THEN 1 ELSE 0 END)`,
          underReview: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'under_review' THEN 1 ELSE 0 END)`,
        })
        .from(brokerDealSubmissions)
        .leftJoin(brokers, eq(brokerDealSubmissions.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .groupBy(brokerDealSubmissions.brokerId, brokers.firstName, brokers.lastName, brokerages.name)
        .orderBy(desc(sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} IN ('approved','converted') THEN 1 ELSE 0 END)`))
        .limit(input.limit);
      return rows.map(r => ({
        brokerId: r.brokerId,
        brokerFirstName: r.brokerFirstName,
        brokerLastName: r.brokerLastName,
        brokerageName: r.brokerageName,
        total: Number(r.total),
        approved: Number(r.approved),
        declined: Number(r.declined),
        underReview: Number(r.underReview),
        approvalRate: Number(r.total) > 0 ? Math.round((Number(r.approved) / Number(r.total)) * 100) : 0,
      }));
    }),

  // ── BROKER PERFORMANCE REPORT ────────────────────────────────────────────────
  getBrokerReport: protectedProcedure
    .input(z.object({
      dateFrom: z.string().optional(), // ISO date
      dateTo: z.string().optional(),   // ISO date
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const dateFrom = input.dateFrom ? new Date(input.dateFrom) : null;
      const dateTo = input.dateTo ? new Date(input.dateTo + "T23:59:59") : null;

      // Build date conditions for deals
      const dealConditions = [eq(dealBrokerAssignments.tenantId, tenantId)];
      if (dateFrom) dealConditions.push(gte(dealBrokerAssignments.createdAt, dateFrom));
      if (dateTo) dealConditions.push(sql`${dealBrokerAssignments.createdAt} <= ${dateTo}`);

      // Get deal volume per broker
      const dealStats = await db
        .select({
          brokerId: dealBrokerAssignments.brokerId,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          brokerEmail: brokers.email,
          brokerageName: brokerages.name,
          totalDeals: count(dealBrokerAssignments.id),
          totalLoanVolume: sum(deals.loanAmount),
          avgLoanSize: sql<number>`AVG(${deals.loanAmount})`,
          fundedDeals: sql<number>`SUM(CASE WHEN ${deals.stage} = 'funded' THEN 1 ELSE 0 END)`,
        })
        .from(dealBrokerAssignments)
        .leftJoin(brokers, eq(dealBrokerAssignments.brokerId, brokers.id))
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .leftJoin(deals, eq(dealBrokerAssignments.dealId, deals.id))
        .where(and(...dealConditions))
        .groupBy(dealBrokerAssignments.brokerId, brokers.firstName, brokers.lastName, brokers.email, brokerages.name);

      // Build date conditions for commissions
      const commConditions = [eq(brokerCommissions.tenantId, tenantId)];
      if (dateFrom) commConditions.push(gte(brokerCommissions.createdAt, dateFrom));
      if (dateTo) commConditions.push(sql`${brokerCommissions.createdAt} <= ${dateTo}`);

      // Get commission totals per broker
      const commStats = await db
        .select({
          brokerId: brokerCommissions.brokerId,
          totalCommissions: sum(brokerCommissions.commissionAmount),
          paidCommissions: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PAID' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
          pendingCommissions: sql<number>`SUM(CASE WHEN ${brokerCommissions.status} = 'PENDING' THEN ${brokerCommissions.commissionAmount} ELSE 0 END)`,
        })
        .from(brokerCommissions)
        .where(and(...commConditions))
        .groupBy(brokerCommissions.brokerId);

      // Get submission stats per broker
      const subConditions = [eq(brokerDealSubmissions.tenantId, tenantId)];
      if (dateFrom) subConditions.push(gte(brokerDealSubmissions.createdAt, dateFrom));
      if (dateTo) subConditions.push(sql`${brokerDealSubmissions.createdAt} <= ${dateTo}`);

      const subStats = await db
        .select({
          brokerId: brokerDealSubmissions.brokerId,
          totalSubmissions: count(brokerDealSubmissions.id),
          convertedSubmissions: sql<number>`SUM(CASE WHEN ${brokerDealSubmissions.status} = 'converted' THEN 1 ELSE 0 END)`,
        })
        .from(brokerDealSubmissions)
        .where(and(...subConditions))
        .groupBy(brokerDealSubmissions.brokerId);

      // Merge all stats by brokerId
      const commMap = new Map(commStats.map(r => [r.brokerId, r]));
      const subMap = new Map(subStats.map(r => [r.brokerId, r]));

      const rows = dealStats.map(d => {
        const comm = commMap.get(d.brokerId!) ?? { totalCommissions: "0", paidCommissions: 0, pendingCommissions: 0 };
        const sub = subMap.get(d.brokerId!) ?? { totalSubmissions: 0, convertedSubmissions: 0 };
        const totalDeals = Number(d.totalDeals);
        const fundedDeals = Number(d.fundedDeals);
        const conversionRate = totalDeals > 0 ? Math.round((fundedDeals / totalDeals) * 100) : 0;
        const totalSubs = Number(sub.totalSubmissions);
        const convertedSubs = Number(sub.convertedSubmissions);
        const subConversionRate = totalSubs > 0 ? Math.round((convertedSubs / totalSubs) * 100) : 0;
        return {
          brokerId: d.brokerId,
          brokerName: `${d.brokerFirstName ?? ""} ${d.brokerLastName ?? ""}`.trim(),
          brokerEmail: d.brokerEmail,
          brokerageName: d.brokerageName,
          totalDeals,
          fundedDeals,
          conversionRate,
          totalLoanVolume: Number(d.totalLoanVolume ?? 0),
          avgLoanSize: Number(d.avgLoanSize ?? 0),
          totalCommissions: Number(comm.totalCommissions ?? 0),
          paidCommissions: Number(comm.paidCommissions ?? 0),
          pendingCommissions: Number(comm.pendingCommissions ?? 0),
          totalSubmissions: totalSubs,
          convertedSubmissions: convertedSubs,
          subConversionRate,
        };
      });

      // Sort by total loan volume desc
      rows.sort((a, b) => b.totalLoanVolume - a.totalLoanVolume);
      return { rows, dateFrom: input.dateFrom, dateTo: input.dateTo };
    }),

  // ── BROKER PORTAL BRANDING ────────────────────────────────────────────────────
  getPortalBranding: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [settings] = await db
        .select({
          brokerPortalEnabled: tenantSettings.brokerPortalEnabled,
          brokerPortalLogoUrl: tenantSettings.brokerPortalLogoUrl,
          brokerPortalPrimaryColor: tenantSettings.brokerPortalPrimaryColor,
          brokerPortalAccentColor: tenantSettings.brokerPortalAccentColor,
          brokerPortalCompanyName: tenantSettings.brokerPortalCompanyName,
          brokerPortalWelcomeMessage: tenantSettings.brokerPortalWelcomeMessage,
          brokerPortalSupportEmail: tenantSettings.brokerPortalSupportEmail,
          brokerPortalCustomDomain: tenantSettings.brokerPortalCustomDomain,
        })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      return settings ?? {
        brokerPortalEnabled: true,
        brokerPortalLogoUrl: null,
        brokerPortalPrimaryColor: null,
        brokerPortalAccentColor: null,
        brokerPortalCompanyName: null,
        brokerPortalWelcomeMessage: null,
        brokerPortalSupportEmail: null,
        brokerPortalCustomDomain: null,
      };
    }),

  updatePortalBranding: protectedProcedure
    .input(z.object({
      brokerPortalEnabled: z.boolean().optional(),
      brokerPortalLogoUrl: z.string().url().optional().nullable(),
      brokerPortalPrimaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
      brokerPortalAccentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
      brokerPortalCompanyName: z.string().max(200).optional().nullable(),
      brokerPortalWelcomeMessage: z.string().max(1000).optional().nullable(),
      brokerPortalSupportEmail: z.string().email().optional().nullable(),
      brokerPortalCustomDomain: z.string().max(255).optional().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      // Upsert tenant settings
      const [existing] = await db.select({ id: tenantSettings.id }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      if (existing) {
        await db.update(tenantSettings).set({ ...input, updatedAt: new Date() } as any).where(eq(tenantSettings.tenantId, tenantId));
      } else {
        await db.insert(tenantSettings).values({ tenantId, ...input } as any);
      }
      await createAuditLog({ tenantId, userId: (ctx.user as any).id, entityType: "tenant_settings", entityId: String(tenantId), action: "update", after: input as Record<string, unknown> });
      return { success: true };
    }),
  // ── BULK IMPORT ──────────────────────────────────────────────────────────────
  importBrokerages: protectedProcedure
    .input(z.object({
      rows: z.array(z.object({
        name: z.string().min(1).max(200),
        city: z.string().max(100).optional().nullable(),
        stateProvince: z.string().max(50).optional().nullable(),
        country: z.string().max(10).optional().nullable(),
        email: z.string().email().optional().nullable(),
        phone: z.string().max(30).optional().nullable(),
        website: z.string().optional().nullable(),
        licenseNumber: z.string().max(100).optional().nullable(),
        defaultFeeType: z.enum(["FLAT", "PERCENT", "POINTS"]).optional().nullable(),
        defaultFeeValue: z.number().min(0).optional().nullable(),
        notes: z.string().optional().nullable(),
      })).min(1).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      let created = 0;
      let skipped = 0;
      const errors: { row: number; name: string; reason: string }[] = [];

      for (let i = 0; i < input.rows.length; i++) {
        const row = input.rows[i];
        try {
          // Check for duplicate name within tenant
          const [existing] = await db
            .select({ id: brokerages.id })
            .from(brokerages)
            .where(and(eq(brokerages.tenantId, tenantId), eq(brokerages.name, row.name)))
            .limit(1);
          if (existing) {
            skipped++;
            errors.push({ row: i + 2, name: row.name, reason: "Duplicate name — already exists" });
            continue;
          }
          await db.insert(brokerages).values({
            tenantId,
            name: row.name,
            city: row.city ?? null,
            stateProvince: row.stateProvince ?? null,
            country: row.country ?? "US",
            email: row.email ?? null,
            phone: row.phone ?? null,
            website: row.website || null,
            licenseNumber: row.licenseNumber ?? null,
            defaultFeeType: (row.defaultFeeType as any) ?? "PERCENT",
            defaultFeeValue: row.defaultFeeValue != null ? String(row.defaultFeeValue) : null,
            notes: row.notes ?? null,
          } as any);
          created++;
        } catch (e: any) {
          errors.push({ row: i + 2, name: row.name, reason: e?.message ?? "Unknown error" });
        }
      }

      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        entityType: "brokerage",
        entityId: "bulk_import",
        action: "create",
        after: { created, skipped, total: input.rows.length },
      });

      return { created, skipped, errors };
    }),


  // Get all deals associated with brokers in a brokerage
  getBrokerageDeals: protectedProcedure
    .input(z.object({ brokerageId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      return db
        .select({
          id: dealBrokerAssignments.id,
          dealId: dealBrokerAssignments.dealId,
          loanNumber: deals.loanNumber,
          borrowerFirstName: deals.borrowerFirstName,
          borrowerLastName: deals.borrowerLastName,
          loanAmount: deals.loanAmount,
          stage: deals.stage,
          propertyAddress: deals.propertyAddress,
          propertyCity: deals.propertyCity,
          propertyState: deals.propertyState,
          applicationDate: deals.applicationDate,
          fundedDate: deals.fundedDate,
          brokerId: dealBrokerAssignments.brokerId,
          brokerFirstName: brokers.firstName,
          brokerLastName: brokers.lastName,
          assignedAt: dealBrokerAssignments.createdAt,
        })
        .from(dealBrokerAssignments)
        .leftJoin(deals, eq(dealBrokerAssignments.dealId, deals.id))
        .leftJoin(brokers, eq(dealBrokerAssignments.brokerId, brokers.id))
        .where(and(
          eq(dealBrokerAssignments.brokerageId, input.brokerageId),
          eq(dealBrokerAssignments.tenantId, tenantId),
        ))
        .orderBy(desc(dealBrokerAssignments.createdAt));
    }),
  // Bulk update brokerage status
  bulkUpdateBrokerageStatus: protectedProcedure
    .input(z.object({
      ids: z.array(z.number().int().positive()).min(1),
      status: z.enum(["active", "inactive"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { inArray } = await import("drizzle-orm");
      await db
        .update(brokerages)
        .set({ status: input.status, updatedAt: new Date() })
        .where(and(inArray(brokerages.id, input.ids), eq(brokerages.tenantId, tenantId)));
      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        entityType: "brokerage",
        entityId: "bulk_status",
        action: "update",
        after: { ids: input.ids, status: input.status },
      });
      return { updated: input.ids.length };
    }),

  // --- Export brokers as CSV data ---
  exportBrokers: protectedProcedure
    .input(z.object({
      search: z.string().optional(),
      status: z.enum(["active", "inactive", "suspended"]).optional(),
      emailOptOut: z.enum(["enabled", "disabled"]).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const conditions: any[] = [eq(brokers.tenantId, tenantId)];
      if (input.status) conditions.push(sql`${brokers.status} = ${input.status}`);
      if (input.search && input.search.trim()) {
        const term = `%${input.search.trim()}%`;
        conditions.push(
          or(
            sql`${brokers.firstName} LIKE ${term}`,
            sql`${brokers.lastName} LIKE ${term}`,
            sql`${brokers.email} LIKE ${term}`,
          )
        );
      }
      if (input.emailOptOut === "enabled") conditions.push(eq(brokers.statusEmailsOptOut, false));
      if (input.emailOptOut === "disabled") conditions.push(eq(brokers.statusEmailsOptOut, true));
      const rows = await db
        .select({
          id: brokers.id,
          firstName: brokers.firstName,
          lastName: brokers.lastName,
          email: brokers.email,
          phone: brokers.phone,
          licenseNumber: brokers.licenseNumber,
          licenseState: brokers.stateProvince,
          licenseExpiresAt: brokers.licenseExpiryDate,
          status: brokers.status,
          statusEmailsOptOut: brokers.statusEmailsOptOut,
          brokerageName: brokerages.name,
          createdAt: brokers.createdAt,
        })
        .from(brokers)
        .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
        .where(and(...conditions))
        .orderBy(brokers.lastName, brokers.firstName)
        .limit(5000);
      return { rows };
    }),
});
