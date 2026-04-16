import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, eq, gte, lte, desc, asc, or, like, sql as drizzleSql, inArray as drizzleInArray } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, listUsers } from "../db";
import { getLoanStats } from "../servicing.db";
import { getFundStats } from "../funds.db";
import { countDealsByStage, listDeals, listDealDocuments } from "../deals.db";
import { getRecentActivity } from "../dashboard.db";
import {
  eSignEnvelopes, dealDocuments, deals, tenantProducts, tenants, users,
  platformConfig, tenantSubscriptions, subscriptionPlans, tenantSettings,
  brokerDealSubmissions, feeReceiptLog, feeReminderLog, onboardingStats, loans,
} from "../../drizzle/schema";
import { sendEmail, buildUserInviteEmail, buildInviteReminderEmail, type EmailAttachment } from "../_core/email";
import { notifyOwner } from "../_core/notification";

export const dashboardRouter = router({
  getRecentActivity: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getRecentActivity(ctx.user.tenantId!, input?.limit ?? 15);
    }),
  getLOWorkload: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    // Fetch all open (non-terminal) deals for this tenant
    const openStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const dealsResult = await listDeals(tenantId, { limit: 500 });
    const openDeals = dealsResult.data.filter((d: { stage?: string | null }) => openStages.includes(d.stage ?? ""));
    // Get all users for name resolution
    const usersResult = await listUsers(tenantId, { limit: 500 });
    const userMap: Record<number, string> = {};
    usersResult.data.forEach((u: { id?: number | null; name?: string | null; email?: string | null }) => { if (u.id) userMap[u.id] = u.name ?? u.email ?? `User #${u.id}`; });
    // Aggregate per LO
    const loMap: Record<string, { loId: number | null; loName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of openDeals) {
      const key = deal.assignedLO != null ? String(deal.assignedLO) : "unassigned";
      if (!loMap[key]) {
        loMap[key] = {
          loId: deal.assignedLO ?? null,
          loName: deal.assignedLO != null ? (userMap[deal.assignedLO] ?? `User #${deal.assignedLO}`) : "Unassigned",
          openDeals: 0,
          pipelineVolume: 0,
        };
      }
      loMap[key].openDeals += 1;
      loMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    return Object.values(loMap).sort((a, b) => b.pipelineVolume - a.pipelineVolume);
  }),
  getUWWorkload: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    const openStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const dealsResult = await listDeals(tenantId, { limit: 500 });
    const openDeals = dealsResult.data.filter((d: { stage?: string | null }) => openStages.includes(d.stage ?? ""));
    const usersResult = await listUsers(tenantId, { limit: 500 });
    const userMap: Record<number, string> = {};
    usersResult.data.forEach((u: { id?: number | null; name?: string | null; email?: string | null }) => { if (u.id) userMap[u.id] = u.name ?? u.email ?? `User #${u.id}`; });
    // Aggregate per UW
    const uwMap: Record<string, { uwId: number | null; uwName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of openDeals) {
      const key = (deal as any).assignedUW != null ? String((deal as any).assignedUW) : "unassigned";
      if (!uwMap[key]) {
        uwMap[key] = {
          uwId: (deal as any).assignedUW ?? null,
          uwName: (deal as any).assignedUW != null ? (userMap[(deal as any).assignedUW] ?? `User #${(deal as any).assignedUW}`) : "Unassigned",
          openDeals: 0,
          pipelineVolume: 0,
        };
      }
      uwMap[key].openDeals += 1;
      uwMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    return Object.values(uwMap).sort((a, b) => b.pipelineVolume - a.pipelineVolume);
  }),
  getPendingSignatures: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) return [];
    // Get sent/delivered envelopes (awaiting signature)
    const envelopes = await db
      .select()
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"])
        )
      )
      .orderBy(asc(eSignEnvelopes.createdAt))
      .limit(10);
    // Enrich with deal borrower name
    const dealIds = envelopes.map(e => e.dealId).filter((id): id is number => id != null);
    const dealMap: Record<number, { borrowerFirstName: string; borrowerLastName: string; loanNumber: string }> = {};
    if (dealIds.length > 0) {
      const dealRows = await db
        .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName, loanNumber: deals.loanNumber })
        .from(deals)
        .where(drizzleInArray(deals.id, dealIds));
      for (const d of dealRows) dealMap[d.id] = d;
    }
    const now = Date.now();
    return envelopes.map(e => {
      const deal = e.dealId ? dealMap[e.dealId] : null;
      const signers: Array<{ name: string; email: string; role: string; order: number; status: string; signedAt?: string }> = (e.signers as any) ?? [];
      const pendingSigners = signers.filter(s => s.status !== "signed" && s.status !== "completed");
      const daysSinceSent = Math.floor((now - new Date(e.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: e.id,
        subject: e.subject,
        status: e.status,
        dealId: e.dealId ?? null,
        loanId: e.loanId ?? null,
        loanNumber: deal?.loanNumber ?? null,
        borrowerName: deal ? `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim() : null,
        totalSigners: signers.length,
        pendingSigners: pendingSigners.length,
        pendingSignerNames: pendingSigners.map(s => s.name),
        daysSinceSent,
        createdAt: e.createdAt,
      };
    });
  }),

  getPendingSignaturesCount: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) return { count: 0 };
    const rows = await db
      .select({ id: eSignEnvelopes.id })
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"])
        )
      );
    return { count: rows.length };
  }),
  getESignQueue: protectedProcedure
    .input(z.object({
      status: z.enum(["sent", "delivered", "completed", "declined", "voided", "all"]).optional().default("all"),
      search: z.string().optional(),
      minDaysOld: z.number().optional(),
      page: z.number().default(1),
      pageSize: z.number().default(50),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      // Fetch tenant esignOverdueDays setting
      const [tSettings] = await db.select({ esignOverdueDays: tenantSettings.esignOverdueDays }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
      const overdueDays = tSettings?.esignOverdueDays ?? 7;
      const conditions: any[] = [eq(eSignEnvelopes.tenantId, tenantId)];
      if (input.status && input.status !== "all") {
        conditions.push(eq(eSignEnvelopes.status, input.status as any));
      }
      if (input.search && input.search.trim()) {
        const term = `%${input.search.trim()}%`;
        conditions.push(drizzleSql`${eSignEnvelopes.subject} LIKE ${term}`);
      }
      if (input.minDaysOld && input.minDaysOld > 0) {
        const cutoff = new Date(Date.now() - input.minDaysOld * 24 * 60 * 60 * 1000);
        conditions.push(drizzleSql`${eSignEnvelopes.createdAt} <= ${cutoff}`);
      }
      const offset = (input.page - 1) * input.pageSize;
      const [rows, countRows] = await Promise.all([
        db.select()
          .from(eSignEnvelopes)
          .where(and(...conditions))
          .orderBy(desc(eSignEnvelopes.createdAt))
          .limit(input.pageSize)
          .offset(offset),
        db.select({ cnt: drizzleSql<number>`COUNT(*)` })
          .from(eSignEnvelopes)
          .where(and(...conditions)),
      ]);
      const dealIds = rows.map(e => e.dealId).filter((id): id is number => id != null);
      const dealMap: Record<number, { borrowerFirstName: string; borrowerLastName: string; loanNumber: string; stage: string }> = {};
      if (dealIds.length > 0) {
        const dealRows = await db
          .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName, loanNumber: deals.loanNumber, stage: deals.stage })
          .from(deals)
          .where(drizzleInArray(deals.id, dealIds));
        for (const d of dealRows) dealMap[d.id] = d;
      }
      const now = Date.now();
      const items = rows.map(e => {
        const deal = e.dealId ? dealMap[e.dealId] : null;
        const signers: Array<{ name: string; email: string; role: string; order: number; status: string; signedAt?: string }> = (e.signers as any) ?? [];
        const pendingSigners = signers.filter(s => s.status !== "signed" && s.status !== "completed");
        const signedSigners = signers.filter(s => s.status === "signed" || s.status === "completed");
        const daysSinceSent = Math.floor((now - new Date(e.createdAt).getTime()) / (1000 * 60 * 60 * 24));
        return {
          id: e.id,
          subject: e.subject,
          status: e.status,
          provider: e.provider,
          dealId: e.dealId ?? null,
          loanId: e.loanId ?? null,
          loanNumber: deal?.loanNumber ?? null,
          borrowerName: deal ? `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim() : null,
          dealStage: deal?.stage ?? null,
          totalSigners: signers.length,
          pendingSigners: pendingSigners.length,
          signedSigners: signedSigners.length,
          pendingSignerNames: pendingSigners.map(s => s.name),
          allSignerNames: signers.map(s => ({ name: s.name, email: s.email, status: s.status, signedAt: s.signedAt ?? null })),
          daysSinceSent,
          isOverdue: daysSinceSent >= overdueDays && (e.status === "sent" || e.status === "delivered"),
          completedAt: e.completedAt ? e.completedAt.toISOString() : null,
          voidedAt: e.voidedAt ? e.voidedAt.toISOString() : null,
          voidReason: e.voidReason ?? null,
          snoozedUntil: e.snoozedUntil ? e.snoozedUntil.toISOString() : null,
          isSnoozed: e.snoozedUntil != null && new Date(e.snoozedUntil) > new Date(),
          createdAt: e.createdAt,
          reminderCount: e.reminderCount ?? 0,
          escalationSentAt: e.escalationSentAt ? e.escalationSentAt.toISOString() : null,
        };
      });
      return { items, total: Number((countRows[0] as any)?.cnt ?? 0) };
    }),
    listAllDocuments: protectedProcedure
    .input(z.object({
      status: z.enum(["required", "pending", "received", "approved", "rejected", "waived", "all"]).optional().default("all"),
      category: z.string().optional(),
      dealId: z.number().optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(200).optional().default(100),
      offset: z.number().int().min(0).optional().default(0),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      const conditions: any[] = [eq(dealDocuments.tenantId, tenantId)];
      if (input.status && input.status !== "all") {
        conditions.push(eq(dealDocuments.status, input.status as any));
      }
      if (input.category) conditions.push(eq(dealDocuments.category, input.category));
      if (input.dealId) conditions.push(eq(dealDocuments.dealId, input.dealId));
      if (input.search) {
        conditions.push(
          or(
            like(dealDocuments.name, `%${input.search}%`),
            like(dealDocuments.documentType, `%${input.search}%`)
          )
        );
      }
      const whereClause = and(...conditions);
      const [rows, countRows] = await Promise.all([
        db.select({
          id: dealDocuments.id,
          dealId: dealDocuments.dealId,
          name: dealDocuments.name,
          documentType: dealDocuments.documentType,
          category: dealDocuments.category,
          status: dealDocuments.status,
          isRequired: dealDocuments.isRequired,
          fileUrl: dealDocuments.fileUrl,
          fileName: dealDocuments.fileName,
          uploadedAt: dealDocuments.uploadedAt,
          reviewedAt: dealDocuments.reviewedAt,
          rejectionReason: dealDocuments.rejectionReason,
          expiresAt: dealDocuments.expiresAt,
          notes: dealDocuments.notes,
          createdAt: dealDocuments.createdAt,
          updatedAt: dealDocuments.updatedAt,
          // Deal fields
          dealLoanNumber: deals.loanNumber,
          dealBorrowerFirst: deals.borrowerFirstName,
          dealBorrowerLast: deals.borrowerLastName,
          dealStage: deals.stage,
        })
        .from(dealDocuments)
        .leftJoin(deals, eq(dealDocuments.dealId, deals.id))
        .where(whereClause)
        .orderBy(desc(dealDocuments.updatedAt))
        .limit(input.limit)
        .offset(input.offset),
        db.select({ total: drizzleSql<number>`count(*)` })
        .from(dealDocuments)
        .where(whereClause),
      ]);
      return {
        items: rows.map(r => ({
          ...r,
          borrowerName: r.dealBorrowerFirst && r.dealBorrowerLast
            ? `${r.dealBorrowerFirst} ${r.dealBorrowerLast}`.trim()
            : null,
        })),
        total: Number(countRows[0]?.total ?? 0),
      };
    }),

  updateDocumentStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["required", "pending", "received", "approved", "rejected", "waived"]),
      rejectionReason: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [existing] = await db.select().from(dealDocuments)
        .where(and(eq(dealDocuments.id, input.id), eq(dealDocuments.tenantId, tenantId)))
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      const updateData: any = {
        status: input.status,
        updatedAt: new Date(),
      };
      if (input.rejectionReason !== undefined) updateData.rejectionReason = input.rejectionReason;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.status === "approved" || input.status === "rejected") {
        updateData.reviewedBy = ctx.user.id;
        updateData.reviewedAt = new Date();
      }
      await db.update(dealDocuments).set(updateData)
        .where(and(eq(dealDocuments.id, input.id), eq(dealDocuments.tenantId, tenantId)));
      return { success: true };
    }),

  getDocumentStats: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) return { total: 0, required: 0, pending: 0, received: 0, approved: 0, rejected: 0, waived: 0 };
    const rows = await db
      .select({ status: dealDocuments.status, count: drizzleSql<number>`count(*)` })
      .from(dealDocuments)
      .where(eq(dealDocuments.tenantId, tenantId))
      .groupBy(dealDocuments.status);
    const stats: Record<string, number> = {};
    let total = 0;
    for (const r of rows) {
      stats[r.status] = Number(r.count);
      total += Number(r.count);
    }
    return {
      total,
      required: stats["required"] ?? 0,
      pending: stats["pending"] ?? 0,
      received: stats["received"] ?? 0,
      approved: stats["approved"] ?? 0,
      rejected: stats["rejected"] ?? 0,
      waived: stats["waived"] ?? 0,
    };
  }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
    const tenantId = ctx.user.tenantId!;
    const [loanStats, fundStats, dealStageCounts] = await Promise.all([
      getLoanStats(tenantId),
      getFundStats(tenantId),
      countDealsByStage(tenantId),
    ]);
    // Pipeline value = sum of loanAmount for non-terminal deals
    const pipelineStages = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing"];
    const pipelineCount = dealStageCounts
      .filter((d) => pipelineStages.includes(d.stage))
      .reduce((s, d) => s + Number(d.count), 0);
    const fundedCount = dealStageCounts.find((d) => d.stage === "funded")?.count ?? "0";
    return {
      loans: {
        total: Number(loanStats?.totalLoans ?? 0),
        active: Number(loanStats?.activeLoans ?? 0),
        delinquent: Number(loanStats?.delinquentLoans ?? 0),
        totalPortfolio: Number(loanStats?.totalPortfolio ?? 0),
        totalAccruedInterest: Number(loanStats?.totalAccruedInterest ?? 0),
      },
      funds: {
        total: fundStats.totalFunds,
        active: fundStats.activeFunds,
        totalAUM: fundStats.totalAUM,
        totalCommitted: fundStats.totalCommitted,
        totalInvestors: fundStats.totalInvestors,
      },
      deals: {
        stageCounts: dealStageCounts,
        pipelineCount,
        fundedCount: Number(fundedCount),
      },
    };
  }),
  getPendingSubmissions: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) return { count: 0 };
    const [row] = await db
      .select({ total: drizzleSql<number>`count(*)` })
      .from(brokerDealSubmissions)
      .where(
        and(
          eq(brokerDealSubmissions.tenantId, tenantId),
          drizzleInArray(brokerDealSubmissions.status, ["submitted", "under_review"])
        )
      );
    return { count: Number(row?.total ?? 0) };
  }),

  getHighResistanceEnvelopes: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) return { envelopes: [], escalationEnabled: false, threshold: 3 };
    const [tSettings] = await db
      .select({
        esignEscalationEnabled: tenantSettings.esignEscalationEnabled,
        esignEscalationAfterReminders: tenantSettings.esignEscalationAfterReminders,
      })
      .from(tenantSettings)
      .where(eq(tenantSettings.tenantId, tenantId))
      .limit(1);
    const threshold = tSettings?.esignEscalationAfterReminders ?? 3;
    // Find envelopes where reminderCount >= threshold AND escalationSentAt is null AND status is active
    const rows = await db
      .select({
        id: eSignEnvelopes.id,
        subject: eSignEnvelopes.subject,
        reminderCount: eSignEnvelopes.reminderCount,
        createdAt: eSignEnvelopes.createdAt,
        status: eSignEnvelopes.status,
      })
      .from(eSignEnvelopes)
      .where(
        and(
          eq(eSignEnvelopes.tenantId, tenantId),
          drizzleInArray(eSignEnvelopes.status, ["sent", "delivered"]),
          drizzleSql`${eSignEnvelopes.reminderCount} >= ${threshold}`,
          drizzleSql`${eSignEnvelopes.escalationSentAt} IS NULL`
        )
      )
      .orderBy(desc(eSignEnvelopes.reminderCount))
      .limit(10);
    return {
      envelopes: rows.map(r => ({
        id: r.id,
        subject: r.subject ?? "",
        reminderCount: r.reminderCount ?? 0,
        daysSinceSent: Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 86400000),
        status: r.status,
      })),
      escalationEnabled: tSettings?.esignEscalationEnabled ?? false,
      threshold,
    };
  }),
  // 3-step onboarding checklist: Account created → First deal → First funded loan
  getOnboardingChecklist: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    const tenantId = ctx.user.tenantId!;
    if (!db || !tenantId) {
      return {
        steps: [
          { id: "account", label: "Account created", done: true },
          { id: "first_deal", label: "Create first deal", done: false },
          { id: "funded_loan", label: "Fund first loan", done: false },
        ],
        allDone: false,
        showChecklist: true,
      };
    }
    // Step 2: Has at least one deal
    const dealRows = await db.select({ id: deals.id })
      .from(deals).where(eq(deals.tenantId, tenantId)).limit(1);
    const hasFirstDeal = dealRows.length > 0;
    // Step 3: Has at least one active loan (funded)
    const fundedLoanRows = await db.select({ id: loans.id })
      .from(loans)
      .where(and(eq(loans.tenantId, tenantId), eq(loans.status, "active")))
      .limit(1);
    const hasFundedLoan = fundedLoanRows.length > 0;
    const steps = [
      { id: "account", label: "Account created", done: true },
      { id: "first_deal", label: "Create first deal", done: hasFirstDeal },
      { id: "funded_loan", label: "Fund first loan", done: hasFundedLoan },
    ];
    const allDone = steps.every(s => s.done);
    // Check if user has permanently dismissed the checklist
    const userRow = await db.select({ onboardingDismissedAt: users.onboardingDismissedAt })
      .from(users).where(eq(users.id, ctx.user.id)).limit(1);
    const dismissed = !!userRow[0]?.onboardingDismissedAt;
    return { steps, allDone, showChecklist: !allDone && !dismissed, dismissed };
  }),

  // Permanently dismiss the onboarding checklist for this user
  dismissOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    await db.update(users)
      .set({ onboardingDismissedAt: new Date() })
      .where(eq(users.id, ctx.user.id));
    return { success: true };
  }),

  // Re-show the onboarding checklist by clearing the dismissed flag
  resetOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    await db.update(users)
      .set({ onboardingDismissedAt: null })
      .where(eq(users.id, ctx.user.id));
    return { success: true };
  }),
});
// ─────────────────────────────────────────────
// PRODUCT FEE DEFAULTS ROUTER

