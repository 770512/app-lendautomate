import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { createAuditLog, getTenantSettings, getDb, requireDb } from "../db";
import { eligibilityOverrides, underwritingEvaluations, scoringHistory, aiDecisionLog, deals as dealsTable } from "../../drizzle/schema";
import { RiskAssessmentEngine } from "../modules/ai/core/riskAssessment/engine";
import { eq, and, inArray, desc as descOrd } from "drizzle-orm";
import { storagePut } from "../storage";
import { runAutomationEngineForTenant } from "../automation-cron";
import { triggerDripEnrollments } from "../dripTrigger";
import {
  createDeal, listDeals, getDealById, updateDeal, countDealsByStage,
  isValidStageTransition, getAllowedNextStages, generateLoanNumber,
  addDealCondition, listDealConditions, getDealConditionById, updateDealCondition, deleteDealCondition,
  addDealDocument, listDealDocuments, getDealDocumentById, updateDealDocument,
  addDealTimeline, listDealTimeline,
  addDealNote, listDealNotes, updateDealNote, deleteDealNote,
  getDefaultDocumentChecklist, getDefaultConditions,
} from "../deals.db";
import { listProductDocTemplates, listProductCondTemplates, checkProductEligibilityViolations, seedProductFeeDefaultsIntoDeal, listUsers, stampTenantActivity, getUserRoles } from "../db";
import { notifyOwner } from "../_core/notification";
import { sendEmail } from "../_core/email";
import { brokers, dealBrokerAssignments, tenantSettings, tenants, kycVerifications, accessRequests } from "../../drizzle/schema";
import { sendPushToLenderUsers } from "../lenderPush";

// ─── Input Schemas ────────────────────────────────────────────────────────────

const createDealSchema = z.object({
  leadId: z.number().int().positive().optional(),
  borrowerFirstName: z.string().min(1, "First name is required"),
  borrowerLastName: z.string().min(1, "Last name is required"),
  borrowerEmail: z.string().email().optional().or(z.literal("")),
  borrowerPhone: z.string().optional(),
  borrowerCompany: z.string().optional(),
  coBorrowerName: z.string().optional(),
  propertyAddress: z.string().optional(),
  propertyCity: z.string().optional(),
  propertyState: z.string().optional(),
  propertyZip: z.string().optional(),
  propertyType: z.string().optional(),
  propertyValue: z.string().optional(),
  productType: z.string().min(1, "Product type is required"),
  loanPurpose: z.string().optional(),
  loanAmount: z.string().min(1, "Loan amount is required"),
  interestRate: z.string().optional(),
  termMonths: z.number().int().positive().optional(),
  amortizationMonths: z.number().int().positive().optional(),
  ltv: z.string().optional(),
  arv: z.string().optional(),
  arvLtv: z.string().optional(),
  originationFee: z.string().optional(),
  originationFeePercent: z.string().optional(),
  processingFee: z.string().optional(),
  paymentType: z.enum(["interest_only", "amortizing", "balloon"]).optional(),
  prepaymentPenalty: z.boolean().optional(),
  prepaymentMonths: z.number().int().optional(),
  jurisdiction: z.string().optional(),
  currency: z.enum(["USD", "CAD"]).optional(),
  constructionBudget: z.string().optional(),
  numberOfDraws: z.number().int().optional(),
  rehabBudget: z.string().optional(),
  creditScore: z.coerce.number().int().min(300).max(850).optional(),
  targetCloseDate: z.string().optional(),
  seedDefaults: z.boolean().optional().default(true), // auto-seed conditions and documents
  assignedLO: z.coerce.number().int().positive().optional(),
  assignedUW: z.coerce.number().int().positive().optional(),
  assignedBroker: z.coerce.number().int().positive().optional(),
});

const updateDealSchema = z.object({
  id: z.number().int().positive(),
  data: createDealSchema.partial().omit({ leadId: true, seedDefaults: true }),
});

const conditionSchema = z.object({
  dealId: z.number().int().positive(),
  conditionType: z.enum(["ptd", "ptc", "ptp"]).default("ptd"),
  category: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: z.string().optional(),
  assignedTo: z.number().int().positive().optional(),
  notes: z.string().optional(),
});

const documentSchema = z.object({
  dealId: z.number().int().positive(),
  name: z.string().min(1, "Document name is required"),
  documentType: z.string().min(1, "Document type is required"),
  category: z.string().optional(),
  isRequired: z.boolean().optional().default(true),
  notes: z.string().optional(),
  expiresAt: z.string().optional(),
});

// ─── Router ───────────────────────────────────────────────────────────────────

export const dealsRouter = router({

  // ── Create Deal ─────────────────────────────────────────────────────────────
  create: protectedProcedure
    .input(createDealSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const loanNumber = generateLoanNumber(tenantId);

      const dealId = await createDeal({
        tenantId,
        leadId: input.leadId ?? null,
        loanNumber,
        borrowerFirstName: input.borrowerFirstName,
        borrowerLastName: input.borrowerLastName,
        borrowerEmail: input.borrowerEmail || null,
        borrowerPhone: input.borrowerPhone ?? null,
        borrowerCompany: input.borrowerCompany ?? null,
        coBorrowerName: input.coBorrowerName ?? null,
        propertyAddress: input.propertyAddress ?? null,
        propertyCity: input.propertyCity ?? null,
        propertyState: input.propertyState ?? null,
        propertyZip: input.propertyZip ?? null,
        propertyType: input.propertyType ?? null,
        propertyValue: input.propertyValue ?? null,
        productType: input.productType,
        loanPurpose: input.loanPurpose ?? null,
        loanAmount: input.loanAmount,
        interestRate: input.interestRate ?? null,
        termMonths: input.termMonths ?? null,
        amortizationMonths: input.amortizationMonths ?? null,
        ltv: input.ltv ?? null,
        arv: input.arv ?? null,
        arvLtv: input.arvLtv ?? null,
        originationFee: input.originationFee ?? null,
        originationFeePercent: input.originationFeePercent ?? null,
        processingFee: input.processingFee ?? null,
        paymentType: input.paymentType ?? "interest_only",
        prepaymentPenalty: input.prepaymentPenalty ?? false,
        prepaymentMonths: input.prepaymentMonths ?? null,
        jurisdiction: input.jurisdiction ?? null,
        currency: input.currency ?? "USD",
        constructionBudget: input.constructionBudget ?? null,
        numberOfDraws: input.numberOfDraws ?? null,
        rehabBudget: input.rehabBudget ?? null,
        creditScore: input.creditScore ?? null,
        assignedLO: input.assignedLO ?? (ctx.user as any).id,
        assignedUW: input.assignedUW ?? null,
        targetCloseDate: input.targetCloseDate ? new Date(input.targetCloseDate) : null,
        stage: "application",
      });

      // Seed default document checklist
      if (input.seedDefaults !== false) {
        // 1. Try product-specific templates first, fall back to built-in defaults
        const productDocTemplates = await listProductDocTemplates(tenantId, input.productType);
        const productCondTemplates = await listProductCondTemplates(tenantId, input.productType);
        if (productDocTemplates.length > 0) {
          await Promise.all(productDocTemplates.map(t =>
            addDealDocument({ dealId, tenantId, name: t.name, documentType: t.documentType, isRequired: t.isRequired, notes: t.notes ?? undefined })
          ));
        } else {
          const defaultDocs = getDefaultDocumentChecklist(input.productType);
          await Promise.all(defaultDocs.map(doc =>
            addDealDocument({ dealId, tenantId, ...doc })
          ));
        }
        if (productCondTemplates.length > 0) {
          await Promise.all(productCondTemplates.map(t =>
            addDealCondition({ dealId, tenantId, title: t.title, conditionType: t.conditionType, priority: t.priority ?? "medium", category: t.category ?? undefined, description: t.description ?? undefined, createdBy: (ctx.user as any).id })
          ));
        } else {
          const defaultConditions = getDefaultConditions(input.productType);
          await Promise.all(defaultConditions.map(cond =>
            addDealCondition({
              dealId,
              tenantId,
              ...cond,
              createdBy: (ctx.user as any).id,
            })
          ));
        }
        // 3. Seed product fee defaults
        if (input.productType && input.loanAmount) {
          await seedProductFeeDefaultsIntoDeal(dealId, tenantId, input.productType, Number(input.loanAmount));
        }
      }
      // Log timeline event
      await addDealTimeline({
        dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "stage_change",
        title: "Deal Created",
        description: `Loan ${loanNumber} created in Application stage`,
        metadata: { loanNumber, productType: input.productType, loanAmount: input.loanAmount },
      });

      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        entityType: "deal",
        entityId: String(dealId),
        action: "created",
        after: { loanNumber, productType: input.productType, loanAmount: input.loanAmount },
        ipAddress: (ctx.req as any)?.socket?.remoteAddress ?? null,
      });

      // Auto-assign broker if provided
      if (input.assignedBroker) {
        try {
          const db2 = await requireDb();
          if (db2) {
            const { dealBrokerAssignments } = await import("../../drizzle/schema");
            await db2.insert(dealBrokerAssignments).values({
              tenantId, dealId, brokerId: input.assignedBroker,
              assignedBy: (ctx.user as any).id,
              feeType: "PERCENT", feeValue: "1.00",
            } as any);
          }
        } catch (e) {
          console.error("[DealCreate] Broker assignment failed:", e);
        }
      }
      // Fire lender push notification for new deal (non-blocking)
      sendPushToLenderUsers({
        tenantId,
        eventType: "new_deal",
        payload: {
          title: "New Deal Submitted",
          body: `Deal #${loanNumber} has been submitted and is ready for review.`,
          url: `/deals/${dealId}`,
          tag: `new_deal_${dealId}`,
        },
      }).catch(() => {});
      // Stamp tenant activity (fire-and-forget)
      stampTenantActivity(tenantId).catch(() => {});
      return { success: true, dealId, loanNumber };
    }),

  // ── List Deals ──────────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      page: z.number().int().positive().default(1),
      limit: z.number().int().positive().max(100).default(20),
      stage: z.string().optional(),
      productType: z.string().optional(),
      assignedLO: z.number().int().positive().optional(),
      assignedUW: z.number().int().positive().optional(),
      search: z.string().optional(),
      sortBy: z.enum(["createdAt", "loanAmount", "loanNumber", "stage"]).default("createdAt"),
      sortDir: z.enum(["asc", "desc"]).default("desc"),
      eligibilityStatus: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const result = await listDeals(tenantId, input);
      // Resolve LO and UW names in one batch lookup
      const rawIds = [
        ...result.data.map(d => d.assignedLO),
        ...result.data.map(d => d.assignedUW),
      ].filter((id): id is number => id != null);
      const userIds = Array.from(new Set(rawIds));
      const userMap: Record<number, string> = {};
      if (userIds.length > 0) {
        const staff = await listUsers(tenantId, { limit: 200 });
        for (const u of staff.data) {
          userMap[u.id] = u.name ?? u.email ?? String(u.id);
        }
      }
       // Sprint 126: batch-fetch latest evaluation outcome per deal
      const dealIds = result.data.map(d => d.id);
      const uwOutcomeMap: Record<number, string | null> = {};
      if (dealIds.length > 0) {
        const db2 = await requireDb();
        const evals = await db2.select({
          dealId: underwritingEvaluations.dealId,
          outcome: underwritingEvaluations.outcome,
        })
          .from(underwritingEvaluations)
          .where(inArray(underwritingEvaluations.dealId, dealIds))
          .orderBy(descOrd(underwritingEvaluations.createdAt));
        for (const e of evals) {
          if (e.dealId && !uwOutcomeMap[e.dealId]) {
            uwOutcomeMap[e.dealId] = e.outcome;
          }
        }
      }

      // Sprint 137: batch-fetch last 2 scorePercent values per deal from scoring_history
      // to compute uwScoreTrend: "up" | "down" | "flat"
      // Sprint 140: also store uwScoreValues [prev, latest] for tooltip display
      const uwScoreTrendMap: Record<number, "up" | "down" | "flat"> = {};
      const uwScoreValuesMap: Record<number, [number, number]> = {};
      if (dealIds.length > 0) {
        const db3 = await requireDb();
        const scoreRows = await db3.select({
          dealId: scoringHistory.dealId,
          scorePercent: scoringHistory.scorePercent,
          createdAt: scoringHistory.createdAt,
        })
          .from(scoringHistory)
          .where(inArray(scoringHistory.dealId, dealIds))
          .orderBy(descOrd(scoringHistory.createdAt));
        // Group last 2 scores per deal
        const scoresByDeal: Record<number, number[]> = {};
        for (const row of scoreRows) {
          if (!row.dealId) continue;
          if (!scoresByDeal[row.dealId]) scoresByDeal[row.dealId] = [];
          if (scoresByDeal[row.dealId].length < 2) {
            scoresByDeal[row.dealId].push(row.scorePercent ?? 0);
          }
        }
        for (const [dealIdStr, scores] of Object.entries(scoresByDeal)) {
          const dealId = Number(dealIdStr);
          if (scores.length < 2) {
            uwScoreTrendMap[dealId] = "flat";
          } else {
            // scores[0] = latest, scores[1] = previous (desc order)
            const diff = scores[0] - scores[1];
            if (diff > 0) uwScoreTrendMap[dealId] = "up";
            else if (diff < 0) uwScoreTrendMap[dealId] = "down";
            else uwScoreTrendMap[dealId] = "flat";
            // Sprint 140: store [prev, latest] for tooltip e.g. "72 → 85"
            uwScoreValuesMap[dealId] = [scores[1], scores[0]];
          }
        }
      }

      return {
        ...result,
        data: result.data.map(d => ({
          ...d,
          loName: d.assignedLO ? (userMap[d.assignedLO] ?? null) : null,
          uwName: d.assignedUW ? (userMap[d.assignedUW] ?? null) : null,
          uwOutcome: uwOutcomeMap[d.id] ?? null,
          uwScoreTrend: uwScoreTrendMap[d.id] ?? null,
          uwScoreValues: uwScoreValuesMap[d.id] ?? null,
        })),
      };
    }),
  // ── Get Single Deal ─────────────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const result = await getDealById(input.id, tenantId);
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Sprint 105: auto-advance stage application → review on first open
      if (!result.deal.firstOpenedAt && result.deal.stage === "application") {
        const db = await requireDb();
        const { deals: dealsTable, leadActivities } = await import("../../drizzle/schema");
        await db.update(dealsTable)
          .set({ firstOpenedAt: new Date(), stage: "review" })
          .where(and(eq(dealsTable.id, input.id), eq(dealsTable.tenantId, tenantId)));
        // Only insert lead activity if the deal has a valid leadId
        if (result.deal.leadId && result.deal.leadId > 0) {
          await db.insert(leadActivities).values({
            leadId: result.deal.leadId,
            tenantId,
            userId: (ctx.user as any).id,
            eventType: "stage_change",
            description: "Deal stage auto-advanced from application to review on first open",
            createdAt: new Date(),
          });
        }
        result.deal.firstOpenedAt = new Date();
        result.deal.stage = "review";
      }

      const [conditions, documents, timeline, notes] = await Promise.all([
        listDealConditions(input.id, tenantId),
        listDealDocuments(input.id, tenantId),
        listDealTimeline(input.id, tenantId),
        listDealNotes(input.id, tenantId),
      ]);

      return { ...result, conditions, documents, timeline, notes };
    }),

  // ── Update Deal ─────────────────────────────────────────────────────────────
  update: protectedProcedure
    .input(updateDealSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getDealById(input.id, tenantId);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      await updateDeal(input.id, tenantId, input.data as any);

      await addDealTimeline({
        dealId: input.id,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "system",
        title: "Deal Updated",
        description: `Loan details updated by ${ctx.user?.name ?? ctx.user?.email}`,
      });

      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        entityType: "deal",
        entityId: String(input.id),
        action: "updated",
        before: existing.deal as any,
        after: input.data as any,
        ipAddress: (ctx.req as any)?.socket?.remoteAddress ?? null,
      });

      return { success: true };
    }),

  // ── Update Stage ────────────────────────────────────────────────────────────
  updateStage: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      stage: z.enum(["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing", "funded", "withdrawn", "declined"]),
      reason: z.string().optional(),
      kycOverride: z.boolean().optional(),
      kycOverrideJustification: z.string().min(10).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const result = await getDealById(input.id, tenantId);
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const { deal } = result;

      if (!isValidStageTransition(deal.stage, input.stage)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${deal.stage}" to "${input.stage}". Allowed: ${getAllowedNextStages(deal.stage).join(", ")}`,
        });
      }

      // ── KYC completion gate: block progression past underwriting ─────────────
      // Stages that require a fully-verified KYC record (idVerified + selfieVerified)
      const KYC_GATED_STAGES = ["approved", "conditional_approval", "clear_to_close", "closing", "funded"];
      if (KYC_GATED_STAGES.includes(input.stage)) {
        if (input.kycOverride) {
          // Admin-only bypass: requires justification and writes audit + timeline entries
          if (!(["admin", "super_admin"].includes((ctx.user as any).role))) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can override the KYC gate." });
          }
          if (!input.kycOverrideJustification || input.kycOverrideJustification.trim().length < 10) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "A justification of at least 10 characters is required to override the KYC gate." });
          }
          const dbOverride = await getDb();
          if (dbOverride) {
            await createAuditLog({
              tenantId, userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null,
              entityType: "deal", entityId: String(input.id), action: "kyc_gate_override",
              after: { stage: input.stage, justification: input.kycOverrideJustification },
              ipAddress: (ctx.req as any)?.socket?.remoteAddress ?? null,
            });
            await addDealTimeline({
              dealId: input.id, tenantId,
              userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
              eventType: "system",
              title: "KYC Gate Override",
              description: `Admin ${ctx.user?.name ?? ctx.user?.email} bypassed the KYC verification gate to advance to "${input.stage}". Justification: ${input.kycOverrideJustification}`,
              metadata: { stage: input.stage, justification: input.kycOverrideJustification, overriddenBy: (ctx.user as any).id },
            });
          }
        } else {
          const db = await requireDb();
          if (db) {
            const [approvedKyc] = await db
              .select({ id: kycVerifications.id })
              .from(kycVerifications)
              .where(
                and(
                  eq(kycVerifications.dealId, input.id),
                  eq(kycVerifications.tenantId, tenantId),
                  eq(kycVerifications.status, "approved"),
                  eq(kycVerifications.idVerified, true),
                  eq(kycVerifications.selfieVerified, true)
                )
              )
              .limit(1);
            if (!approvedKyc) {
              throw new TRPCError({
                code: "PRECONDITION_FAILED",
                message: `KYC required: the deal must have at least one approved identity verification (ID + selfie verified) before advancing to "${input.stage}". Please complete KYC in the KYC tab.`,
              });
            }
          }
        }
      }

      const updateData: Record<string, unknown> = { stage: input.stage };

      // Set date stamps based on stage
      if (input.stage === "approved" || input.stage === "conditional_approval") {
        updateData.approvalDate = new Date();
      } else if (input.stage === "funded") {
        updateData.fundedDate = new Date();
        // ── Auto-create loan record on funding ────────────────────────────
        (async () => {
          try {
            const db2 = await requireDb();
            if (!db2) return;
            const { loans: loansTable, dealBrokerAssignments, brokerCommissions } = await import("../../drizzle/schema");
            const { and: _and, eq: _eq } = await import("drizzle-orm");
            // Check if loan already exists for this deal
            const [existingLoan] = await db2.select({ id: loansTable.id }).from(loansTable).where(_and(_eq(loansTable.dealId, input.id), _eq(loansTable.tenantId, tenantId))).limit(1);
            if (!existingLoan) {
              const fundedDate = new Date();
              const termMonths = deal.termMonths ?? 12;
              const firstPaymentDate = new Date(fundedDate);
              firstPaymentDate.setMonth(firstPaymentDate.getMonth() + 1);
              const maturityDate = new Date(fundedDate);
              maturityDate.setMonth(maturityDate.getMonth() + termMonths);
              const principal = deal.loanAmount ? String(deal.loanAmount) : "0";
              await db2.insert(loansTable).values({
                dealId: input.id,
                tenantId,
                loanNumber: deal.loanNumber ?? `LN-${tenantId}-${input.id}`,
                borrowerFirstName: deal.borrowerFirstName,
                borrowerLastName: deal.borrowerLastName,
                borrowerEmail: deal.borrowerEmail ?? null,
                productType: deal.productType ?? "bridge",
                paymentType: deal.paymentType ?? "interest_only",
                originalPrincipal: principal,
                currentPrincipal: principal,
                interestRate: deal.interestRate ?? "0.10",
                termMonths,
                paymentFrequency: "monthly",
                fundedDate,
                firstPaymentDate,
                maturityDate,
                status: "active",
              } as any);
              console.log(`[LoanCreate] Auto-created loan for deal ${input.id}`);
            }
            // ── Auto-create broker commission on funding ──────────────────────
            const [assignment] = await db2.select().from(dealBrokerAssignments).where(_and(_eq(dealBrokerAssignments.dealId, input.id), _eq(dealBrokerAssignments.tenantId, tenantId))).limit(1);
            if (!assignment) return;
            const [existing] = await db2.select({ id: brokerCommissions.id }).from(brokerCommissions).where(_and(_eq(brokerCommissions.dealId, input.id), _eq(brokerCommissions.tenantId, tenantId))).limit(1);
            if (existing) return;
            const principal = deal.loanAmount ? Number(deal.loanAmount) : 0;
            if (principal <= 0) return;
            const feeType = assignment.feeType as "FLAT" | "PERCENT" | "POINTS";
            const feeValue = Number(assignment.feeValue);
            const commissionAmount = feeType === "FLAT" ? feeValue : (feeValue / 100) * principal;
            await db2.insert(brokerCommissions).values({ tenantId, dealId: input.id, brokerId: assignment.brokerId, brokerageId: assignment.brokerageId, commissionType: feeType, commissionRateValue: assignment.feeValue, commissionAmount: String(commissionAmount.toFixed(2)), fundedPrincipalSnapshot: String(principal), currency: "USD", status: "PENDING" } as any);
            console.log(`[BrokerCommission] Auto-created commission $${commissionAmount.toFixed(2)} for deal ${input.id}`);
          } catch (e: any) { console.error("[LoanCreate/BrokerCommission] Auto-create failed:", e?.message); }
        })();
      } else if (input.stage === "withdrawn") {
        updateData.withdrawnDate = new Date();
      } else if (input.stage === "declined" && input.reason) {
        updateData.declineReason = input.reason;
      }

      await updateDeal(input.id, tenantId, updateData as any);

      // ── Auto eligibility check when moving to Underwriting ──────────────
      if (input.stage === "underwriting") {
        const settings = await getTenantSettings(tenantId);
        if (settings) {
          const failures: Array<{ field: string; rule: string; value: string; limit: string }> = [];
          const loanAmount = deal.loanAmount ? Number(deal.loanAmount) : undefined;
          const ltv = deal.ltv ? Number(deal.ltv) : undefined;
          const creditScore = deal.creditScore ?? undefined;
          const dscr = deal.dscr ? Number(deal.dscr) : undefined;
          const termMonths = deal.termMonths ?? undefined;
          if (settings.eligMaxLtv !== null && settings.eligMaxLtv !== undefined && ltv !== undefined) {
            if (ltv > Number(settings.eligMaxLtv)) failures.push({ field: "LTV", rule: "Max LTV exceeded", value: `${ltv}%`, limit: `${settings.eligMaxLtv}%` });
          }
          if (settings.eligMinCreditScore !== null && settings.eligMinCreditScore !== undefined && creditScore !== undefined) {
            if (creditScore < settings.eligMinCreditScore) failures.push({ field: "Credit Score", rule: "Below minimum credit score", value: String(creditScore), limit: String(settings.eligMinCreditScore) });
          }
          if (settings.eligMaxLoanAmount !== null && settings.eligMaxLoanAmount !== undefined && loanAmount !== undefined) {
            if (loanAmount > Number(settings.eligMaxLoanAmount)) failures.push({ field: "Loan Amount", rule: "Exceeds maximum loan amount", value: `$${loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMaxLoanAmount).toLocaleString()}` });
          }
          if (settings.eligMinLoanAmount !== null && settings.eligMinLoanAmount !== undefined && loanAmount !== undefined) {
            if (loanAmount < Number(settings.eligMinLoanAmount)) failures.push({ field: "Loan Amount", rule: "Below minimum loan amount", value: `$${loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMinLoanAmount).toLocaleString()}` });
          }
          if (settings.eligMinDscr !== null && settings.eligMinDscr !== undefined && dscr !== undefined) {
            if (dscr < Number(settings.eligMinDscr)) failures.push({ field: "DSCR", rule: "Below minimum DSCR", value: String(dscr), limit: String(settings.eligMinDscr) });
          }
          if (settings.eligApprovedStates && (settings.eligApprovedStates as string[]).length > 0 && deal.propertyState) {
            if (!(settings.eligApprovedStates as string[]).includes(deal.propertyState)) failures.push({ field: "Property State", rule: "State not in approved list", value: deal.propertyState, limit: (settings.eligApprovedStates as string[]).join(", ") });
          }
          if (settings.eligApprovedPropertyTypes && (settings.eligApprovedPropertyTypes as string[]).length > 0 && deal.propertyType) {
            if (!(settings.eligApprovedPropertyTypes as string[]).includes(deal.propertyType)) failures.push({ field: "Property Type", rule: "Property type not approved", value: deal.propertyType, limit: (settings.eligApprovedPropertyTypes as string[]).join(", ") });
          }
          if (settings.eligMinTermMonths !== null && settings.eligMinTermMonths !== undefined && termMonths !== undefined) {
            if (termMonths < settings.eligMinTermMonths) failures.push({ field: "Loan Term", rule: "Below minimum term", value: `${termMonths} months`, limit: `${settings.eligMinTermMonths} months` });
          }
          if (settings.eligMaxTermMonths !== null && settings.eligMaxTermMonths !== undefined && termMonths !== undefined) {
            if (termMonths > settings.eligMaxTermMonths) failures.push({ field: "Loan Term", rule: "Exceeds maximum term", value: `${termMonths} months`, limit: `${settings.eligMaxTermMonths} months` });
          }
          const eligibilityStatus = failures.length === 0 ? "eligible" : "ineligible";
          await updateDeal(input.id, tenantId, { eligibilityStatus, eligibilityCheckedAt: new Date(), eligibilityFailures: failures } as any);
          await addDealTimeline({
            dealId: input.id, tenantId,
            userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
            eventType: "system",
            title: `Eligibility Check: ${eligibilityStatus === "eligible" ? "✓ Eligible" : `✗ Ineligible (${failures.length} failure${failures.length > 1 ? "s" : ""})`}`,
            description: failures.length === 0 ? "Deal passed all eligibility rules." : failures.map(f => `${f.field}: ${f.rule}`).join("; "),
            metadata: { failures },
          });
        }
        // ── Per-product eligibility check ──────────────────────────────────
        if (deal.productType) {
          const productViolations = await checkProductEligibilityViolations({
            productType: deal.productType,
            loanAmount: deal.loanAmount ?? "0",
            ltv: deal.ltv ?? null,
            creditScore: deal.creditScore ?? null,
            termMonths: deal.termMonths ?? null,
          }, tenantId);
          if (productViolations.length > 0) {
            // Auto-create a PTD condition for each product-level violation
            await Promise.all(productViolations.map(v =>
              addDealCondition({
                dealId: input.id, tenantId,
                title: `[Product Rule] ${v}`,
                conditionType: "ptd",
                priority: "high",
                description: `Auto-generated: product eligibility rule violation detected on transition to Underwriting.`,
                createdBy: (ctx.user as any).id,
              })
            ));
            await addDealTimeline({
              dealId: input.id, tenantId,
              userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
              eventType: "system",
              title: `Product Eligibility: ${productViolations.length} violation${productViolations.length > 1 ? "s" : ""} found`,
              description: productViolations.join("; "),
              metadata: { productType: deal.productType, violations: productViolations },
            });
          }
        }
      }

      await addDealTimeline({
        dealId: input.id,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "stage_change",
        title: `Stage Changed: ${deal.stage} → ${input.stage}`,
        description: input.reason ?? `Deal moved to ${input.stage} by ${ctx.user?.name ?? ctx.user?.email}`,
         metadata: { fromStage: deal.stage, toStage: input.stage },
      });
      // ── Inline automation trigger: fire deal_stage_change rules immediately ──
      runAutomationEngineForTenant(tenantId).catch((err: any) =>
        console.error(`[AutomationInline] Error for tenant ${tenantId}:`, err?.message)
      );
      // ── Drip campaign auto-enrollment: deal_stage_change ──────────────────────
      triggerDripEnrollments({
        tenantId,
        triggerType: "deal_stage_change",
        entityType: "deal",
        entityId: input.id,
        stage: input.stage,
      }).catch((err: any) => console.error(`[DripTrigger] deal_stage_change error:`, err?.message));
      // ── Notify assigned brokers of stage change ──────────────────────────────
      (async () => {
        try {
          const db2 = await requireDb();
          if (!db2) return;
          const [settings] = await db2.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
            .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
          if (settings?.brokerSubmissionEmailsEnabled === false) return;
          const [tenant] = await db2.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
          const assignments = await db2
            .select({ brokerId: dealBrokerAssignments.brokerId })
            .from(dealBrokerAssignments)
            .where(and(eq(dealBrokerAssignments.dealId, input.id), eq(dealBrokerAssignments.tenantId, tenantId)));
          if (assignments.length === 0) return;
          const brokerIds = assignments.map((a) => a.brokerId);
          const brokerRows = await db2
            .select({ email: brokers.email, firstName: brokers.firstName, statusEmailsOptOut: brokers.statusEmailsOptOut })
            .from(brokers)
            .where(inArray(brokers.id, brokerIds));
          const stageLabels: Record<string, string> = {
            application: "Application", processing: "Processing", underwriting: "Underwriting",
            approved: "Approved", commitment: "Commitment Issued", closing: "Closing",
            funded: "Funded", declined: "Declined", withdrawn: "Withdrawn",
          };
          const stageColors: Record<string, string> = {
            approved: "#16a34a", funded: "#7c3aed", declined: "#dc2626", withdrawn: "#6b7280",
          };
          const label = stageLabels[input.stage] ?? input.stage;
          const color = stageColors[input.stage] ?? "#1e3a5f";
          const tenantName = tenant?.name ?? "LendAutomate";
          const borrowerName = `${deal.borrowerFirstName} ${deal.borrowerLastName}`;
          await Promise.all(brokerRows.filter((b) => !b.statusEmailsOptOut).map((broker) =>
            sendEmail({
              to: broker.email,
              subject: `Deal Update: ${label} — ${tenantName}`,
              html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
                <h2 style="color:#1e3a5f;margin:0 0 16px">${tenantName}</h2>
                <h1 style="font-size:20px;font-weight:700;color:#111;margin-bottom:8px">Deal Stage Update</h1>
                <p style="color:#555;margin-bottom:16px">Hi ${broker.firstName}, the deal for <strong>${borrowerName}</strong> has moved to a new stage.</p>
                <div style="background:#f8fafc;border-left:4px solid ${color};padding:16px 20px;border-radius:4px;margin-bottom:20px">
                  <p style="margin:0;font-size:15px">New Stage: <strong style="color:${color}">${label}</strong></p>
                  ${deal.loanNumber ? `<p style="margin:4px 0 0;color:#666;font-size:13px">Loan #: ${deal.loanNumber}</p>` : ""}
                  ${input.reason ? `<p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Note:</strong> ${input.reason}</p>` : ""}
                </div>
                <p style="color:#888;font-size:12px">Log in to your broker portal to view full details.</p>
                <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
                <p style="color:#aaa;font-size:11px;text-align:center">${tenantName} · Broker Portal</p>
              </div>`,
            }).catch((e: any) => console.error("[Deals] Broker stage email failed:", e?.message))
          ));
        } catch (e: any) {
          console.error("[Deals] Failed to send broker stage-change emails:", e?.message);
        }
      })();
      return { success: true };
    }),
  // ── Override Eligibility (admin only)) ───────────────────────────────────────
  overrideEligibility: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      justification: z.string().min(10, "Justification must be at least 10 characters"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      if (!(["admin", "super_admin"].includes((ctx.user as any).role))) throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      const result = await getDealById(input.dealId, tenantId);
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      const { deal } = result;
      if (deal.eligibilityStatus !== "ineligible") throw new TRPCError({ code: "BAD_REQUEST", message: "Deal is not ineligible — no override needed" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.insert(eligibilityOverrides).values({
        tenantId,
        dealId: input.dealId,
        overriddenBy: (ctx.user as any).id,
        justification: input.justification,
        failuresSummary: deal.eligibilityFailures ?? [],
      });
      await updateDeal(input.dealId, tenantId, { eligibilityStatus: "overridden" } as any);
      await addDealTimeline({
        dealId: input.dealId, tenantId,
        userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
        eventType: "system",
        title: "Eligibility Override Applied",
        description: `Override by ${ctx.user?.name ?? ctx.user?.email}: ${input.justification}`,
        metadata: { justification: input.justification },
      });
      await createAuditLog({
        tenantId, userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null,
        entityType: "deal", entityId: String(input.dealId), action: "eligibility_override",
        after: { justification: input.justification }, ipAddress: (ctx.req as any)?.socket?.remoteAddress ?? null,
      });
      return { success: true };
    }),

  // ── List Eligibility Overrides ───────────────────────────────────────────────
  listEligibilityOverrides: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const db = await requireDb();
      if (!db) return [];
      const rows = await db.select().from(eligibilityOverrides)
        .where(and(eq(eligibilityOverrides.dealId, input.dealId), eq(eligibilityOverrides.tenantId, tenantId)))
        .orderBy(eligibilityOverrides.createdAt);
      return rows;
    }),


  recheckEligibility: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      const { deal: dealData } = deal;
      const settings = await getTenantSettings(tenantId);
      const failures: Array<{ field: string; rule: string; value: string; limit: string }> = [];
      const loanAmount = dealData.loanAmount ? Number(dealData.loanAmount) : undefined;
      const ltv = dealData.ltv ? Number(dealData.ltv) : undefined;
      const creditScore = dealData.creditScore ?? undefined;
      const dscr = dealData.dscr ? Number(dealData.dscr) : undefined;
      const termMonths = dealData.termMonths ?? undefined;
      if (settings?.eligMaxLtv !== null && settings?.eligMaxLtv !== undefined && ltv !== undefined) {
        if (ltv > Number(settings.eligMaxLtv)) failures.push({ field: "LTV", rule: "Max LTV exceeded", value: `${ltv}%`, limit: `${settings.eligMaxLtv}%` });
      }
      if (settings?.eligMinCreditScore !== null && settings?.eligMinCreditScore !== undefined && creditScore !== undefined) {
        if (creditScore < settings.eligMinCreditScore) failures.push({ field: "Credit Score", rule: "Below minimum credit score", value: String(creditScore), limit: String(settings.eligMinCreditScore) });
      }
      if (settings?.eligMaxLoanAmount !== null && settings?.eligMaxLoanAmount !== undefined && loanAmount !== undefined) {
        if (loanAmount > Number(settings.eligMaxLoanAmount)) failures.push({ field: "Loan Amount", rule: "Exceeds maximum loan amount", value: `$${loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMaxLoanAmount).toLocaleString()}` });
      }
      if (settings?.eligMinLoanAmount !== null && settings?.eligMinLoanAmount !== undefined && loanAmount !== undefined) {
        if (loanAmount < Number(settings.eligMinLoanAmount)) failures.push({ field: "Loan Amount", rule: "Below minimum loan amount", value: `$${loanAmount.toLocaleString()}`, limit: `$${Number(settings.eligMinLoanAmount).toLocaleString()}` });
      }
      if (settings?.eligMinDscr !== null && settings?.eligMinDscr !== undefined && dscr !== undefined) {
        if (dscr < Number(settings.eligMinDscr)) failures.push({ field: "DSCR", rule: "Below minimum DSCR", value: String(dscr), limit: String(settings.eligMinDscr) });
      }
      if (settings?.eligApprovedStates && (settings.eligApprovedStates as string[]).length > 0 && dealData.propertyState) {
        if (!(settings.eligApprovedStates as string[]).includes(dealData.propertyState)) failures.push({ field: "Property State", rule: "State not in approved list", value: dealData.propertyState, limit: (settings.eligApprovedStates as string[]).join(", ") });
      }
      if (settings?.eligApprovedPropertyTypes && (settings.eligApprovedPropertyTypes as string[]).length > 0 && dealData.propertyType) {
        if (!(settings.eligApprovedPropertyTypes as string[]).includes(dealData.propertyType)) failures.push({ field: "Property Type", rule: "Property type not approved", value: dealData.propertyType, limit: (settings.eligApprovedPropertyTypes as string[]).join(", ") });
      }
      if (settings?.eligMinTermMonths !== null && settings?.eligMinTermMonths !== undefined && termMonths !== undefined) {
        if (termMonths < settings.eligMinTermMonths) failures.push({ field: "Loan Term", rule: "Below minimum term", value: `${termMonths} months`, limit: `${settings.eligMinTermMonths} months` });
      }
      if (settings?.eligMaxTermMonths !== null && settings?.eligMaxTermMonths !== undefined && termMonths !== undefined) {
        if (termMonths > settings.eligMaxTermMonths) failures.push({ field: "Loan Term", rule: "Exceeds maximum term", value: `${termMonths} months`, limit: `${settings.eligMaxTermMonths} months` });
      }
      const eligibilityStatus = failures.length === 0 ? "eligible" : "ineligible";
      await updateDeal(input.dealId, tenantId, { eligibilityStatus, eligibilityCheckedAt: new Date(), eligibilityFailures: failures } as any);
      await addDealTimeline({
        dealId: input.dealId, tenantId,
        userId: (ctx.user as any).id, userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
        eventType: "system",
        title: `Manual Re-check: ${eligibilityStatus === "eligible" ? "✓ Eligible" : `✗ Ineligible (${failures.length} failure${failures.length > 1 ? "s" : ""})`}`,
        description: failures.length === 0 ? "Deal passed all eligibility rules." : failures.map((f: any) => `${f.field}: ${f.rule}`).join("; "),
        metadata: { failures },
      });
      return { eligibilityStatus, failures };
    }),

  // ── Assign LO / UW / CL ─────────────────────────────────────────────────────
  assign: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      assignedLO: z.number().int().positive().nullable().optional(),
      assignedUW: z.number().int().positive().nullable().optional(),
      assignedCL: z.number().int().positive().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const result = await getDealById(input.id, tenantId);
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const updateData: Record<string, unknown> = {};
      if (input.assignedLO !== undefined) updateData.assignedLO = input.assignedLO;
      if (input.assignedUW !== undefined) updateData.assignedUW = input.assignedUW;
      if (input.assignedCL !== undefined) updateData.assignedCL = input.assignedCL;

       await updateDeal(input.id, tenantId, updateData as any);
      await addDealTimeline({
        dealId: input.id,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "assigned",
        title: "Deal Assignment Updated",
        description: `Assignment updated by ${ctx.user?.name ?? ctx.user?.email}`,
        metadata: updateData,
      });
      // Send notification for new LO/UW assignments
      const deal = result.deal;
      const assignedByName = ctx.user?.name ?? ctx.user?.email ?? "A team member";
      const dealRef = `${deal.loanNumber ?? `Deal #${deal.id}`} — ${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim();
      const loanAmt = deal.loanAmount ? `$${Number(deal.loanAmount).toLocaleString()}` : "";
      if (input.assignedLO !== undefined && input.assignedLO !== null) {
        const staffList = await listUsers(tenantId, { limit: 200 });
        const lo = staffList.data.find(u => u.id === input.assignedLO);
        const loName = lo?.name ?? lo?.email ?? `User #${input.assignedLO}`;
        await notifyOwner({
          title: `Deal Assigned to LO: ${loName}`,
          content: `${assignedByName} assigned ${dealRef}${loanAmt ? ` (${loanAmt})` : ""} to Loan Officer ${loName}.`,
        }).catch(() => {/* non-critical */});
      }
      if (input.assignedUW !== undefined && input.assignedUW !== null) {
        const staffList = await listUsers(tenantId, { limit: 200 });
        const uw = staffList.data.find(u => u.id === input.assignedUW);
        const uwName = uw?.name ?? uw?.email ?? `User #${input.assignedUW}`;
        await notifyOwner({
          title: `Deal Assigned to UW: ${uwName}`,
          content: `${assignedByName} assigned ${dealRef}${loanAmt ? ` (${loanAmt})` : ""} to Underwriter ${uwName}.`,
        }).catch(() => {/* non-critical */});
      }
      return { success: true };;
    }),

  // ── Pipeline Summary ────────────────────────────────────────────────────────
  pipeline: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const counts = await countDealsByStage(tenantId);
      return counts.map(r => ({ stage: r.stage, count: Number(r.count) }));
    }),

  // ── Allowed Stage Transitions ───────────────────────────────────────────────
  allowedStages: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const result = await getDealById(input.id, tenantId);
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      return getAllowedNextStages(result.deal.stage);
    }),

  // ── Conditions ──────────────────────────────────────────────────────────────
  addCondition: protectedProcedure
    .input(conditionSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const conditionId = await addDealCondition({
        ...input,
        tenantId,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        createdBy: (ctx.user as any).id,
      });

      await addDealTimeline({
        dealId: input.dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "condition_added",
        title: `Condition Added: ${input.title}`,
        description: `${input.conditionType.toUpperCase()} condition added`,
        metadata: { conditionId, conditionType: input.conditionType },
      });

      return { success: true, conditionId };
    }),

  updateCondition: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      dealId: z.number().int().positive(),
      status: z.enum(["outstanding", "received", "waived", "satisfied"]).optional(),
      title: z.string().optional(),
      description: z.string().optional(),
      priority: z.enum(["low", "medium", "high"]).optional(),
      dueDate: z.string().nullable().optional(),
      assignedTo: z.number().int().positive().nullable().optional(),
      notes: z.string().optional(),
      waivedReason: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const condition = await getDealConditionById(input.id, tenantId);
      if (!condition) throw new TRPCError({ code: "NOT_FOUND", message: "Condition not found" });

      const updateData: Record<string, unknown> = {};
      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.priority !== undefined) updateData.priority = input.priority;
      if (input.dueDate !== undefined) updateData.dueDate = input.dueDate ? new Date(input.dueDate) : null;
      if (input.assignedTo !== undefined) updateData.assignedTo = input.assignedTo;
      if (input.notes !== undefined) updateData.notes = input.notes;

      if (input.status && input.status !== condition.status) {
        updateData.status = input.status;
        if (input.status === "satisfied") {
          updateData.satisfiedAt = new Date();
          updateData.satisfiedBy = (ctx.user as any).id;
        } else if (input.status === "waived") {
          updateData.waivedAt = new Date();
          updateData.waivedBy = (ctx.user as any).id;
          updateData.waivedReason = input.waivedReason ?? null;
        }

        const eventType = input.status === "satisfied" ? "condition_satisfied"
          : input.status === "waived" ? "condition_waived"
          : "system";

        await addDealTimeline({
          dealId: input.dealId,
          tenantId,
          userId: (ctx.user as any).id,
          userEmail: ctx.user?.email ?? null,
          userName: ctx.user?.name ?? null,
          eventType: eventType as any,
          title: `Condition ${input.status}: ${condition.title}`,
          description: input.waivedReason ?? `Condition marked as ${input.status}`,
        });
      }

      await updateDealCondition(input.id, tenantId, updateData as any);
      return { success: true };
    }),

  deleteCondition: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const condition = await getDealConditionById(input.id, tenantId);
      if (!condition) throw new TRPCError({ code: "NOT_FOUND", message: "Condition not found" });

      await deleteDealCondition(input.id, tenantId);
      return { success: true };
    }),

  // ── Documents ───────────────────────────────────────────────────────────────
  addDocument: protectedProcedure
    .input(documentSchema)
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const docId = await addDealDocument({
        ...input,
        tenantId,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      });

      await addDealTimeline({
        dealId: input.dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "document_uploaded",
        title: `Document Added: ${input.name}`,
        description: `Document checklist item added`,
        metadata: { docId, documentType: input.documentType },
      });

      return { success: true, docId };
    }),

  updateDocument: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      dealId: z.number().int().positive(),
      status: z.enum(["required", "pending", "received", "approved", "rejected", "waived"]).optional(),
      fileUrl: z.string().url().optional(),
      fileKey: z.string().optional(),
      fileName: z.string().optional(),
      fileSize: z.number().int().optional(),
      mimeType: z.string().optional(),
      notes: z.string().optional(),
      rejectionReason: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const doc = await getDealDocumentById(input.id, tenantId);
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });

      const updateData: Record<string, unknown> = {};
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.fileUrl !== undefined) {
        updateData.fileUrl = input.fileUrl;
        updateData.fileKey = input.fileKey ?? null;
        updateData.fileName = input.fileName ?? null;
        updateData.fileSize = input.fileSize ?? null;
        updateData.mimeType = input.mimeType ?? null;
        updateData.uploadedBy = (ctx.user as any).id;
        updateData.uploadedAt = new Date();
        if (!input.status) updateData.status = "received";
      }

      if (input.status && input.status !== doc.status) {
        updateData.status = input.status;
        if (input.status === "approved" || input.status === "rejected") {
          updateData.reviewedBy = (ctx.user as any).id;
          updateData.reviewedAt = new Date();
          if (input.status === "rejected") updateData.rejectionReason = input.rejectionReason ?? null;
        }

        const eventType = input.status === "approved" ? "document_approved"
          : input.status === "rejected" ? "document_rejected"
          : "document_uploaded";

        await addDealTimeline({
          dealId: input.dealId,
          tenantId,
          userId: (ctx.user as any).id,
          userEmail: ctx.user?.email ?? null,
          userName: ctx.user?.name ?? null,
          eventType: eventType as any,
          title: `Document ${input.status}: ${doc.name}`,
          description: input.rejectionReason ?? `Document marked as ${input.status}`,
        });
      }

      await updateDealDocument(input.id, tenantId, updateData as any);
      return { success: true };
    }),

  // ── Notes ───────────────────────────────────────────────────────────────────
  addNote: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      content: z.string().min(1, "Note content cannot be empty"),
      isPinned: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const noteId = await addDealNote({
        dealId: input.dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        content: input.content,
        isPinned: input.isPinned,
      });

      await addDealTimeline({
        dealId: input.dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: "note_added",
        title: "Note Added",
        description: input.content.slice(0, 100),
      });

      return { success: true, noteId };
    }),

  updateNote: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      dealId: z.number().int().positive(),
      content: z.string().min(1).optional(),
      isPinned: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      await updateDealNote(input.id, tenantId, {
        content: input.content,
        isPinned: input.isPinned,
      });
      return { success: true };
    }),

  deleteNote: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      await deleteDealNote(input.id, tenantId);
      return { success: true };
    }),

  // ── Log Activity ─────────────────────────────────────────────────────────────
  logActivity: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      eventType: z.enum(["call", "email_sent", "email_received", "meeting", "system"]),
      title: z.string().min(1),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const timelineId = await addDealTimeline({
        dealId: input.dealId,
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        userName: ctx.user?.name ?? null,
        eventType: input.eventType,
        title: input.title,
        description: input.description ?? null,
      });

      return { success: true, timelineId };
    }),

  uploadDocument: protectedProcedure
    .input(z.object({
      docId: z.number().int().positive(),
      dealId: z.number().int().positive(),
      fileName: z.string().min(1),
      mimeType: z.string().min(1),
      fileBase64: z.string().min(1),
      fileSize: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const doc = await getDealDocumentById(input.docId, tenantId);
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      if (input.fileSize > 16 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "File exceeds 16 MB" });
      const suffix = Math.random().toString(36).slice(2, 8);
      const ext = input.fileName.split(".").pop() ?? "bin";
      const fileKey = `deal-docs/${tenantId}/${input.dealId}/${input.docId}-${suffix}.${ext}`;
      const { url: fileUrl } = await storagePut(fileKey, Buffer.from(input.fileBase64, "base64"), input.mimeType);
      await updateDealDocument(input.docId, tenantId, {
        fileUrl, fileKey, fileName: input.fileName, fileSize: input.fileSize,
        mimeType: input.mimeType, uploadedBy: (ctx.user as any).id, uploadedAt: new Date(), status: "received",
      });
      await addDealTimeline({
        dealId: input.dealId, tenantId, userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null, userName: ctx.user?.name ?? null,
        eventType: "document_uploaded", title: `File Uploaded: ${input.fileName}`,
        description: `File attached to document checklist item`, metadata: { docId: input.docId },
      });
      return { success: true, fileUrl, fileKey };
    }),

  // ── Staff list for LO / UW assignment dropdowns ──────────────────────────
  // Returns all active users in the tenant — used to populate the Assign LO
  // and Assign UW dropdowns in the Deal form.
  getStaff: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) return [];
    const result = await listUsers(tenantId, { status: "active", limit: 200 });
    return result.data.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  }),

  // Lightweight pending deals count for sidebar badge (review + approved stages)
  getPendingCount: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) return { count: 0 };
    const counts = await countDealsByStage(tenantId);
    const pending = counts
      .filter(r => ["review", "approved", "conditional_approval", "underwriting"].includes(r.stage))
      .reduce((sum, r) => sum + Number(r.count), 0);
    return { count: pending };
  }),

  // Actionable deals count for sidebar amber badge (review + approved stages only)
  // These are deals that require immediate attention from the team.
  getActionableDealsCount: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) return { count: 0 };
    const counts = await countDealsByStage(tenantId);
    const actionable = counts
      .filter(r => ["review", "approved"].includes(r.stage))
      .reduce((sum, r) => sum + Number(r.count), 0);
    return { count: actionable };
  }),

  // ─── Priority 2: AI Deal Scoring ─────────────────────────────────────────
  scoreDeal: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      const deal = await getDealById(input.dealId, tenantId);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });
      // Build minimal credit score object from deal fields
      const creditScore = {
        creditScore: deal.creditScore ?? 650,
        riskFactors: [] as any[],
        recommendations: [] as string[],
        creditUtilization: 0,
        derogatoriesCount: 0,
        inquiriesCount: 0,
        oldestAccountAge: 0,
        averageAccountAge: 0,
        paymentHistoryScore: 0,
        publicRecordsCount: 0,
        collectionAccountsCount: 0,
      };
      const loanDetails = {
        amount: Number(deal.loanAmount) || 0,
        term: deal.termMonths ?? 12,
        type: deal.productType ?? "bridge",
        ltv: Number(deal.ltv) || 0,
        propertyValue: Number(deal.propertyValue) || 0,
        arv: Number(deal.arv) || 0,
      };
      const assessment = await RiskAssessmentEngine.assessRisk({
        borrowerId: String(deal.id),
        creditScore,
        documentAnalysis: [],
        loanDetails,
      });
      // Persist AI score to deals row
      await db.update(dealsTable)
        .set({
          aiRiskScore: assessment.riskScore,
          aiRiskRating: assessment.overallRiskRating,
          aiApprovalProbability: assessment.approvalProbability,
          aiScoredAt: new Date(),
        })
        .where(and(eq(dealsTable.id, input.dealId), eq(dealsTable.tenantId, tenantId)));
      // Persist decision log entry
      const topFactors = (assessment.riskFactors ?? []).slice(0, 5).map((f: any) => ({
        factor: f.factor ?? f.name ?? "Unknown",
        impact: Number(f.impact ?? 0),
        direction: (Number(f.impact ?? 0) >= 0 ? "positive" : "negative") as "positive" | "negative",
        description: f.description ?? "",
      }));
      await db.insert(aiDecisionLog).values({
        tenantId,
        dealId: input.dealId,
        triggeredBy: (ctx.user as any).id ?? null,
        riskScore: assessment.riskScore,
        riskRating: assessment.overallRiskRating,
        approvalProbability: assessment.approvalProbability,
        topFactors,
        recommendations: assessment.recommendations ?? [],
        suggestedConditions: (assessment as any).suggestedConditions ?? [],
        modelVersion: "1.0",
        inputSnapshot: {
          creditScore: deal.creditScore ?? undefined,
          ltv: Number(deal.ltv) || undefined,
          loanAmount: Number(deal.loanAmount) || undefined,
          propertyValue: Number(deal.propertyValue) || undefined,
          termMonths: deal.termMonths ?? undefined,
          productType: deal.productType ?? undefined,
        },
      });
      await createAuditLog({
        tenantId,
        userId: (ctx.user as any).id,
        userEmail: ctx.user?.email ?? null,
        entityType: "deal",
        entityId: String(input.dealId),
        action: "ai_score" as any,
        after: { riskScore: assessment.riskScore, riskRating: assessment.overallRiskRating },
        ipAddress: (ctx.req as any)?.socket?.remoteAddress ?? null,
      });
      return {
        riskScore: assessment.riskScore,
        riskRating: assessment.overallRiskRating,
        approvalProbability: assessment.approvalProbability,
        topFactors,
        recommendations: assessment.recommendations ?? [],
      };
    }),

  // Get AI decision log history for a deal
  getAiDecisionLog: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      const logs = await db.select().from(aiDecisionLog)
        .where(and(eq(aiDecisionLog.dealId, input.dealId), eq(aiDecisionLog.tenantId, tenantId)))
        .orderBy(descOrd(aiDecisionLog.createdAt))
        .limit(20);
      return logs;
    }),

  // Bulk export selected deals as CSV
  bulkExportCsv: protectedProcedure
    .input(z.object({ dealIds: z.array(z.number().int().positive()).min(1).max(500) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      const rows = await db.select().from(dealsTable)
        .where(and(inArray(dealsTable.id, input.dealIds), eq(dealsTable.tenantId, tenantId)));
      const escape = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const headers = ["Loan Number", "Borrower", "Stage", "Product", "Loan Amount", "Property Address", "Loan Officer", "Created At"];
      const csvRows = rows.map(d => [
        escape(d.loanNumber),
        escape(`${d.borrowerFirstName ?? ""} ${d.borrowerLastName ?? ""}`.trim()),
        escape(d.stage),
        escape(d.productType),
        escape(d.loanAmount),
        escape(d.propertyAddress),
        escape((d as any).loanOfficerName),
        escape(d.createdAt ? new Date(d.createdAt).toLocaleDateString("en-US") : ""),
      ].join(","));
      const csv = [headers.join(","), ...csvRows].join("\n");
      const filename = `deals-export-${new Date().toISOString().slice(0, 10)}.csv`;
      return { csv, filename, count: rows.length };
    }),

  // Bulk move selected deals to a new pipeline stage
  bulkUpdateStage: protectedProcedure
    .input(z.object({
      dealIds: z.array(z.number().int().positive()).min(1).max(500),
      stage: z.enum(["application", "review", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing", "funded", "withdrawn", "declined"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      // Stages that require LO or UW role to advance into
      const RESTRICTED_STAGES = new Set(["approved", "conditional_approval", "clear_to_close", "closing", "funded"]);
      if (RESTRICTED_STAGES.has(input.stage)) {
        // Allow admin/super_admin to bypass the role check
        const sysRole = (ctx.user as any).role as string;
        if (sysRole !== "admin" && sysRole !== "super_admin") {
          // Check tenant-level operational roles (LO / UW)
          const userRoleRows = await getUserRoles(userId, tenantId);
          const roleCodes = new Set(userRoleRows.map((r) => r.role.code));
          if (!roleCodes.has("LO") && !roleCodes.has("UW")) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: `Moving deals to '${input.stage}' requires a Loan Officer or Underwriter role`,
            });
          }
        }
      }

      const db = await requireDb();
      // Fetch current stages for undo snapshot
      const before = await db.select({ id: dealsTable.id, stage: dealsTable.stage })
        .from(dealsTable)
        .where(and(inArray(dealsTable.id, input.dealIds), eq(dealsTable.tenantId, tenantId)));
      // Apply bulk update
      await db.update(dealsTable)
        .set({ stage: input.stage, updatedAt: new Date() })
        .where(and(inArray(dealsTable.id, input.dealIds), eq(dealsTable.tenantId, tenantId)));
      return { count: before.length, prevStages: before.map(r => ({ id: r.id, stage: r.stage })) };
    }),

  // Undo a bulk stage update (restore previous stages)
  undoBulkStage: protectedProcedure
    .input(z.object({
      prevStages: z.array(z.object({ id: z.number().int().positive(), stage: z.string() })),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      // Restore each deal to its previous stage
      for (const { id, stage } of input.prevStages) {
        await db.update(dealsTable)
          .set({ stage: stage as any, updatedAt: new Date() })
          .where(and(eq(dealsTable.id, id), eq(dealsTable.tenantId, tenantId)));
      }
      return { count: input.prevStages.length };
    }),

  /**
   * Request access to advance deals past the Underwriting stage.
   * Fires a notifyOwner notification to the tenant admin with the requester's
   * name, email, and an optional justification message.
   */
  requestStageAccess: protectedProcedure
    .input(
      z.object({
        targetStage: z.string().min(1).max(64),
        message: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const user = ctx.user as any;
      const tenantId = user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const requesterName = user.name ?? user.email ?? `User #${user.id}`;
      const requesterEmail = user.email ?? "(no email)";
      const stageLabel = input.targetStage
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c: string) => c.toUpperCase());

      const content = [
        `${requesterName} (${requesterEmail}) is requesting access to advance deals to the "${stageLabel}" stage.`,
        input.message ? `\nMessage from requester: "${input.message}"` : "",
        `\nTo grant access, assign the LO or UW operational role to this user in the IAM settings.`,
      ]
        .filter(Boolean)
        .join("");

      // Persist the request to the database for admin queue tracking
      const db = await requireDb();
      const [inserted] = await db
        .insert(accessRequests)
        .values({
          tenantId,
          requesterId: user.id,
          targetStage: input.targetStage,
          message: input.message ?? null,
          status: "pending",
        });
      const requestId = (inserted as any)?.insertId ?? null;

      await notifyOwner({
        title: `Stage Access Request: ${stageLabel}`,
        content,
      });

      return { success: true, requestId };
    }),
});
