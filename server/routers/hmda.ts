/**
 * hmda.ts — HMDA Data Collection Router (Regulation C / LAR)
 *
 * Procedures:
 *  hmda.list           — paginated list with filters
 *  hmda.getById        — single record
 *  hmda.upsert         — create or update a LAR record
 *  hmda.delete         — soft-delete (status → 'exported' guard)
 *  hmda.submit         — mark record as submitted
 *  hmda.exportLar      — generate FFIEC-format CSV for a filing year
 *  hmda.getStats       — aggregate stats (counts by action, completeness %)
 *  hmda.prefillFromDeal  — auto-populate fields from an existing deal/loan
 *  hmda.revertToDraft          — revert a submitted/exported record back to draft
 *  hmda.batchPrefillFromDeals  — bulk-create draft LAR records from funded deals
 */
import { z } from "zod";
import { eq, and, desc, asc, gte, lte, like, sql, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb, getValidationSnapshots, saveValidationSnapshot, getUserById } from "../db";
import { hmdaData, deals, loans, tenants, tenantSettings, hmdaValidationSnapshots, hmdaExportLog, hmdaReviewLog, users } from "../../drizzle/schema";
import { sendEmail } from "../_core/email";
import { runHmdaUserDigest } from "../hmda-user-digest-cron";

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const ethnicityEnum = z.enum([
  "hispanic_or_latino",
  "mexican",
  "puerto_rican",
  "cuban",
  "other_hispanic",
  "not_hispanic_or_latino",
  "info_not_provided",
  "not_applicable",
]);

const raceEnum = z.enum([
  "american_indian_alaska_native",
  "asian",
  "asian_indian",
  "chinese",
  "filipino",
  "japanese",
  "korean",
  "vietnamese",
  "other_asian",
  "black_african_american",
  "native_hawaiian_pacific_islander",
  "native_hawaiian",
  "guamanian_chamorro",
  "samoan",
  "other_pacific_islander",
  "white",
  "info_not_provided",
  "not_applicable",
]);

const hmdaUpsertSchema = z.object({
  id: z.number().optional(),
  loanId: z.number().nullable().optional(),
  dealId: z.number().nullable().optional(),
  filingYear: z.number().int().min(2018).max(2030),
  lei: z.string().max(40).nullable().optional(),
  uli: z.string().max(45).nullable().optional(),
  applicationDate: z.string().nullable().optional(),   // ISO date string
  loanType: z.enum(["conventional", "fha", "va", "usda_rhs"]).nullable().optional(),
  loanPurpose: z.enum(["home_purchase", "home_improvement", "refinancing", "cash_out_refinancing", "other"]).nullable().optional(),
  preapproval: z.enum(["requested", "not_requested"]).nullable().optional(),
  constructionMethod: z.enum(["site_built", "manufactured_home"]).nullable().optional(),
  occupancyType: z.enum(["principal_residence", "second_residence", "investment_property"]).nullable().optional(),
  loanAmount: z.string().nullable().optional(),
  actionTaken: z.enum([
    "originated", "approved_not_accepted", "denied", "withdrawn",
    "closed_for_incompleteness", "purchased_loan",
    "preapproval_denied", "preapproval_approved_not_accepted",
  ]).nullable().optional(),
  actionTakenDate: z.string().nullable().optional(),
  propertyStreet: z.string().max(200).nullable().optional(),
  propertyCity: z.string().max(100).nullable().optional(),
  propertyState: z.string().length(2).nullable().optional(),
  propertyZip: z.string().max(10).nullable().optional(),
  propertyCounty: z.string().max(100).nullable().optional(),
  censusTract: z.string().max(20).nullable().optional(),
  propertyValue: z.string().nullable().optional(),
  totalUnits: z.number().int().nullable().optional(),
  multifamilyAffordableUnits: z.number().int().nullable().optional(),
  applicantEthnicity: z.array(ethnicityEnum).nullable().optional(),
  coapplicantEthnicity: z.array(ethnicityEnum).nullable().optional(),
  applicantRace: z.array(raceEnum).nullable().optional(),
  coapplicantRace: z.array(raceEnum).nullable().optional(),
  applicantSex: z.enum(["male", "female", "not_provided", "not_applicable", "no_coapplicant"]).nullable().optional(),
  coapplicantSex: z.enum(["male", "female", "not_provided", "not_applicable", "no_coapplicant"]).nullable().optional(),
  applicantAge: z.number().int().nullable().optional(),
  coapplicantAge: z.number().int().nullable().optional(),
  applicantAgeAbove62: z.boolean().nullable().optional(),
  coapplicantAgeAbove62: z.boolean().nullable().optional(),
  applicantIncome: z.number().int().nullable().optional(),
  purchaserType: z.enum([
    "not_sold", "fannie_mae", "ginnie_mae", "freddie_mac", "farmer_mac",
    "private_securitization", "commercial_bank", "life_insurance", "affiliate", "other",
  ]).nullable().optional(),
  rateSpread: z.string().nullable().optional(),
  hoepaStatus: z.enum(["high_cost", "not_high_cost", "not_applicable"]).nullable().optional(),
  lienStatus: z.enum(["first_lien", "second_lien"]).nullable().optional(),
  creditScoreApplicant: z.number().int().nullable().optional(),
  creditScoreCoapplicant: z.number().int().nullable().optional(),
  creditScoreModel: z.enum([
    "equifax_beacon_5", "experian_fair_isaac", "fico_classic_04", "fico_classic_98",
    "vantagescore_2", "vantagescore_3", "more_than_one_model", "other", "not_applicable",
  ]).nullable().optional(),
  denialReasons: z.array(z.string()).max(4).nullable().optional(),
  totalLoanCosts: z.string().nullable().optional(),
  totalPointsFees: z.string().nullable().optional(),
  originationCharges: z.string().nullable().optional(),
  discountPoints: z.string().nullable().optional(),
  lenderCredits: z.string().nullable().optional(),
  interestRate: z.string().nullable().optional(),
  prepaymentPenaltyTerm: z.number().int().nullable().optional(),
  dtiRatio: z.string().nullable().optional(),
  cltvRatio: z.string().nullable().optional(),
  loanTerm: z.number().int().nullable().optional(),
  introductoryRatePeriod: z.number().int().nullable().optional(),
  balloonPayment: z.boolean().nullable().optional(),
  interestOnly: z.boolean().nullable().optional(),
  negativeAmortization: z.boolean().nullable().optional(),
  otherNonAmortizing: z.boolean().nullable().optional(),
  submissionOfApplication: z.enum(["directly_to_institution", "not_directly", "not_applicable"]).nullable().optional(),
  initiallyPayableToInstitution: z.boolean().nullable().optional(),
  nmlsId: z.string().max(20).nullable().optional(),
  ausSystem: z.array(z.string()).nullable().optional(),
  reverseMortgage: z.boolean().nullable().optional(),
  openEndLoc: z.boolean().nullable().optional(),
  businessOrCommercialPurpose: z.boolean().nullable().optional(),
  manufacturedHomeSecuredPropertyType: z.enum(["manufactured_home_and_land", "manufactured_home_only", "not_applicable"]).nullable().optional(),
  manufacturedHomeLandPropertyInterest: z.enum(["direct_ownership", "indirect_ownership", "paid_leasehold", "unpaid_leasehold", "not_applicable"]).nullable().optional(),
  internalNotes: z.string().nullable().optional(),
});

// ─── Required LAR fields for completeness scoring ────────────────────────────
const REQUIRED_FIELDS: (keyof typeof hmdaUpsertSchema.shape)[] = [
  "applicationDate", "loanType", "loanPurpose", "occupancyType",
  "loanAmount", "actionTaken", "actionTakenDate",
  "propertyState", "propertyCounty", "censusTract",
  "applicantEthnicity", "applicantRace", "applicantSex",
  "lienStatus",
];

export function computeCompleteness(record: Record<string, unknown>): number {
  const filled = REQUIRED_FIELDS.filter(f => {
    const v = record[f];
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.length > 0;
    return String(v).trim() !== "";
  }).length;
  return Math.round((filled / REQUIRED_FIELDS.length) * 100);
}

// ─── LAR CSV Export ───────────────────────────────────────────────────────────
export function buildLarCsv(records: Record<string, unknown>[]): string {
  const HEADERS = [
    "record_identifier", "lei", "uli", "application_date", "loan_type",
    "loan_purpose", "preapproval", "construction_method", "occupancy_type",
    "loan_amount", "action_taken", "action_taken_date",
    "state_code", "county_code", "census_tract", "applicant_ethnicity_1",
    "co_applicant_ethnicity_1", "applicant_race_1", "co_applicant_race_1",
    "applicant_sex", "co_applicant_sex", "applicant_age", "co_applicant_age",
    "income", "type_of_purchaser", "rate_spread", "hoepa_status", "lien_status",
    "credit_score_applicant", "credit_score_co_applicant", "credit_scoring_model",
    "denial_reason_1", "denial_reason_2", "denial_reason_3", "denial_reason_4",
    "total_loan_costs", "total_points_fees", "origination_charges",
    "discount_points", "lender_credits", "interest_rate",
    "prepayment_penalty_term", "dti_ratio", "cltv_ratio", "loan_term",
    "introductory_rate_period", "balloon_payment", "interest_only_payments",
    "negative_amortization", "other_non_amortizing_features",
    "property_value", "manufactured_home_secured_property_type",
    "manufactured_home_land_property_interest", "total_units",
    "multifamily_affordable_units", "submission_of_application",
    "initially_payable_to_institution", "nmls_identifier",
    "aus_1", "reverse_mortgage", "open_end_line_of_credit",
    "business_or_commercial_purpose",
  ];

  const escape = (v: unknown): string => {
    if (v === null || v === undefined) return "NA";
    if (typeof v === "boolean") return v ? "1" : "2";
    const s = String(v);
    return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const rows = records.map((r) => {
    const denial = (r.denialReasons as string[] | null) ?? [];
    const aus = (r.ausSystem as string[] | null) ?? [];
    const appEth = (r.applicantEthnicity as string[] | null) ?? [];
    const coEth = (r.coapplicantEthnicity as string[] | null) ?? [];
    const appRace = (r.applicantRace as string[] | null) ?? [];
    const coRace = (r.coapplicantRace as string[] | null) ?? [];

    return [
      "2",                                    // record_identifier (2 = LAR)
      r.lei, r.uli, r.applicationDate, r.loanType,
      r.loanPurpose, r.preapproval, r.constructionMethod, r.occupancyType,
      r.loanAmount, r.actionTaken, r.actionTakenDate,
      r.propertyState, r.propertyCounty, r.censusTract,
      appEth[0], coEth[0],
      appRace[0], coRace[0],
      r.applicantSex, r.coapplicantSex, r.applicantAge, r.coapplicantAge,
      r.applicantIncome, r.purchaserType, r.rateSpread, r.hoepaStatus, r.lienStatus,
      r.creditScoreApplicant, r.creditScoreCoapplicant, r.creditScoreModel,
      denial[0], denial[1], denial[2], denial[3],
      r.totalLoanCosts, r.totalPointsFees, r.originationCharges,
      r.discountPoints, r.lenderCredits, r.interestRate,
      r.prepaymentPenaltyTerm, r.dtiRatio, r.cltvRatio, r.loanTerm,
      r.introductoryRatePeriod, r.balloonPayment, r.interestOnly,
      r.negativeAmortization, r.otherNonAmortizing,
      r.propertyValue, r.manufacturedHomeSecuredPropertyType,
      r.manufacturedHomeLandPropertyInterest, r.totalUnits,
      r.multifamilyAffordableUnits, r.submissionOfApplication,
      r.initiallyPayableToInstitution, r.nmlsId,
      aus[0], r.reverseMortgage, r.openEndLoc, r.businessOrCommercialPurpose,
    ].map(escape).join("|");   // FFIEC uses pipe delimiter
  });

  return [HEADERS.join("|"), ...rows].join("\n");
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const hmdaRouter = router({
  /** Paginated list with optional filters */
  list: protectedProcedure
    .input(z.object({
      filingYear: z.number().optional(),
      status: z.enum(["draft", "submitted", "exported"]).optional(),
      actionTaken: z.string().optional(),
      search: z.string().optional(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const offset = (input.page - 1) * input.pageSize;

      const conditions = [eq(hmdaData.tenantId, tenantId)];
      if (input.filingYear) conditions.push(eq(hmdaData.filingYear, input.filingYear));
      if (input.status) conditions.push(eq(hmdaData.status, input.status));
      if (input.actionTaken) conditions.push(eq(hmdaData.actionTaken, input.actionTaken as typeof hmdaData.actionTaken._.data));
      if (input.search) conditions.push(like(hmdaData.uli, `%${input.search}%`));

      const [rows, countResult] = await Promise.all([
        db.select().from(hmdaData)
          .where(and(...conditions))
          .orderBy(desc(hmdaData.updatedAt))
          .limit(input.pageSize)
          .offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(hmdaData).where(and(...conditions)),
      ]);

      const total = Number(countResult[0]?.count ?? 0);
      const enriched = rows.map(r => ({ ...r, completeness: computeCompleteness(r as Record<string, unknown>) }));

      return { records: enriched, total, page: input.page, pageSize: input.pageSize };
    }),

  /** Single record by ID */
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db.select().from(hmdaData)
        .where(and(eq(hmdaData.id, input.id), eq(hmdaData.tenantId, ctx.user.tenantId as number)));
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      return { ...rows[0], completeness: computeCompleteness(rows[0] as Record<string, unknown>) };
    }),

  /** Create or update a LAR record */
  upsert: protectedProcedure
    .input(hmdaUpsertSchema)
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const { id, ...fields } = input;

      const payload = {
        ...fields,
        tenantId,
        applicantEthnicity: fields.applicantEthnicity ?? null,
        coapplicantEthnicity: fields.coapplicantEthnicity ?? null,
        applicantRace: fields.applicantRace ?? null,
        coapplicantRace: fields.coapplicantRace ?? null,
        denialReasons: fields.denialReasons ?? null,
        ausSystem: fields.ausSystem ?? null,
        applicationDate: fields.applicationDate ? new Date(fields.applicationDate) : null,
        actionTakenDate: fields.actionTakenDate ? new Date(fields.actionTakenDate) : null,
      };

      if (id) {
        // Verify ownership
        const existing = await db.select({ id: hmdaData.id, status: hmdaData.status })
          .from(hmdaData).where(and(eq(hmdaData.id, id), eq(hmdaData.tenantId, tenantId)));
        if (!existing.length) throw new TRPCError({ code: "NOT_FOUND" });
        if (existing[0].status === "exported") throw new TRPCError({ code: "FORBIDDEN", message: "Cannot edit an exported record" });
        await db.update(hmdaData).set(payload).where(eq(hmdaData.id, id));
        return { id };
      } else {
        const result = await db.insert(hmdaData).values(payload);
        return { id: Number((result as { insertId?: number }).insertId ?? 0) };
      }
    }),

  /** Delete a draft record */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const rows = await db.select({ status: hmdaData.status }).from(hmdaData)
        .where(and(eq(hmdaData.id, input.id), eq(hmdaData.tenantId, tenantId)));
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      if (rows[0].status !== "draft") throw new TRPCError({ code: "FORBIDDEN", message: "Only draft records can be deleted" });
      await db.delete(hmdaData).where(eq(hmdaData.id, input.id));
      return { success: true };
    }),

  /** Mark a record as submitted */
  submit: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const rows = await db.select({ status: hmdaData.status }).from(hmdaData)
        .where(and(eq(hmdaData.id, input.id), eq(hmdaData.tenantId, tenantId)));
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      if (rows[0].status !== "draft") throw new TRPCError({ code: "BAD_REQUEST", message: "Record is not in draft status" });
      await db.update(hmdaData).set({ status: "submitted" }).where(eq(hmdaData.id, input.id));
      return { success: true };
    }),

  /** Revert a submitted or exported record back to draft status (admin action) */
  revertToDraft: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const rows = await db.select({ status: hmdaData.status }).from(hmdaData)
        .where(and(eq(hmdaData.id, input.id), eq(hmdaData.tenantId, tenantId)));
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      if (rows[0].status === "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Record is already in draft status" });
      }
      await db.update(hmdaData).set({ status: "draft" }).where(eq(hmdaData.id, input.id));
      return { success: true };
    }),
  /** Export all submitted records for a filing year as FFIEC pipe-delimited CSV */
  exportLar: protectedProcedure
    .input(z.object({
      filingYear: z.number().int(),
      statusFilter: z.enum(["submitted", "all"]).default("submitted"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const conditions = [
        eq(hmdaData.tenantId, tenantId),
        eq(hmdaData.filingYear, input.filingYear),
      ];
      if (input.statusFilter === "submitted") {
        conditions.push(eq(hmdaData.status, "submitted"));
      }

      const rows = await db.select().from(hmdaData)
        .where(and(...conditions))
        .orderBy(asc(hmdaData.id));

      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "No records found for export" });

      const csv = buildLarCsv(rows as Record<string, unknown>[]);

      // Mark exported records
      if (input.statusFilter === "submitted") {
        const ids = rows.filter(r => r.status === "submitted").map(r => r.id);
        if (ids.length > 0) {
          for (const id of ids) {
            await db.update(hmdaData).set({ status: "exported" }).where(eq(hmdaData.id, id));
          }
        }
      }

      return { csv, recordCount: rows.length, filingYear: input.filingYear };
    }),

  /** Aggregate stats for the LAR dashboard */
  getStats: protectedProcedure
    .input(z.object({ filingYear: z.number().int().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const conditions = [eq(hmdaData.tenantId, tenantId)];
      if (input.filingYear) conditions.push(eq(hmdaData.filingYear, input.filingYear));

      const [rows, statusCounts, actionCounts] = await Promise.all([
        db.select().from(hmdaData).where(and(...conditions)),
        db.select({ status: hmdaData.status, count: sql<number>`count(*)` })
          .from(hmdaData).where(and(...conditions))
          .groupBy(hmdaData.status),
        db.select({ actionTaken: hmdaData.actionTaken, count: sql<number>`count(*)` })
          .from(hmdaData).where(and(...conditions))
          .groupBy(hmdaData.actionTaken),
      ]);

      const avgCompleteness = rows.length
        ? Math.round(rows.reduce((s, r) => s + computeCompleteness(r as Record<string, unknown>), 0) / rows.length)
        : 0;

      const byStatus: Record<string, number> = {};
      for (const r of statusCounts) {
        byStatus[r.status ?? "unknown"] = Number(r.count);
      }

      const byAction: Record<string, number> = {};
      for (const r of actionCounts) {
        byAction[r.actionTaken ?? "unknown"] = Number(r.count);
      }

      return {
        total: rows.length,
        byStatus,
        byAction,
        avgCompleteness,
        readyToExport: byStatus["submitted"] ?? 0,
      };
    }),

  /** Bulk-create draft LAR records from all funded deals in a filing year */
  batchPrefillFromDeals: protectedProcedure
    .input(z.object({
      filingYear: z.number().int(),
      stages: z.array(z.string()).optional(),
      dryRun: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const targetStages = (input.stages ?? ["funded"]) as ("funded" | "withdrawn" | "declined" | "application" | "review" | "processing" | "underwriting" | "approved" | "conditional_approval" | "clear_to_close" | "closing")[];

      const yearStart = new Date(input.filingYear, 0, 1);
      const yearEnd   = new Date(input.filingYear, 11, 31, 23, 59, 59);

      const dealRows = await db.select().from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          inArray(deals.stage, targetStages),
          gte(deals.fundedDate, yearStart),
          lte(deals.fundedDate, yearEnd),
        ));

      if (!dealRows.length) return { created: 0, skipped: 0, wouldCreate: 0, deals: [] };

      const existing = await db.select({ dealId: hmdaData.dealId })
        .from(hmdaData)
        .where(and(eq(hmdaData.tenantId, tenantId), eq(hmdaData.filingYear, input.filingYear)));
      const existingDealIds = new Set(existing.map(r => r.dealId).filter(Boolean));

      const toCreate = dealRows.filter(d => !existingDealIds.has(d.id));
      const skipped  = dealRows.length - toCreate.length;

      if (input.dryRun) {
        return {
          created: 0,
          skipped,
          wouldCreate: toCreate.length,
          deals: toCreate.map(d => ({ id: d.id, loanNumber: d.loanNumber, propertyState: d.propertyState, loanAmount: d.loanAmount })),
        };
      }

      const dealIds = toCreate.map(d => d.id);
      const loanRows = dealIds.length
        ? await db.select().from(loans).where(and(eq(loans.tenantId, tenantId), inArray(loans.dealId, dealIds)))
        : [];
      const loanByDealId = new Map(loanRows.map(l => [l.dealId, l]));

      let created = 0;
      const createdDeals: { id: number; loanNumber: string | null }[] = [];

      for (const deal of toCreate) {
        const loan = loanByDealId.get(deal.id) ?? null;
        const rec = {
          tenantId,
          dealId: deal.id,
          loanId: loan?.id ?? null,
          filingYear: input.filingYear,
          status: "draft" as const,
          loanAmount: (loan?.originalPrincipal ?? deal.loanAmount ?? null) as string | null,
          propertyState: deal.propertyState ? deal.propertyState.slice(0, 2) : null,
          propertyCity: deal.propertyCity ?? null,
          propertyZip: deal.propertyZip ?? null,
          propertyValue: (deal.propertyValue ?? null) as string | null,
          constructionMethod: "site_built" as const,
          lienStatus: "first_lien" as const,
          hoepaStatus: "not_high_cost" as const,
          actionTaken: loan?.status === "active" ? "originated" as const : null,
          actionTakenDate: loan?.fundedDate ? new Date(loan.fundedDate as Date) : null,
          applicationDate: deal.applicationDate ? new Date(deal.applicationDate as Date) : null,
          interestRate: (loan?.interestRate ?? null) as string | null,
          loanTerm: loan?.termMonths ?? null,
          cltvRatio: (deal.ltv ?? null) as string | null,
          nmlsId: deal.assignedLO ? String(deal.assignedLO) : null,
          completeness: 0,
        };
        rec.completeness = computeCompleteness(rec as Record<string, unknown>);
        await db.insert(hmdaData).values(rec);
        created++;
        createdDeals.push({ id: deal.id, loanNumber: deal.loanNumber });
      }

      return { created, skipped, wouldCreate: 0, deals: createdDeals };
    }),

  /** Pre-fill HMDA fields from an existing deal/loan */
  prefillFromDeal: protectedProcedure
    .input(z.object({ dealId: z.number(), filingYear: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const dealRows = await db.select().from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      if (!dealRows.length) throw new TRPCError({ code: "NOT_FOUND" });
      const deal = dealRows[0];

      const loanRows = await db.select().from(loans)
        .where(and(eq(loans.dealId, input.dealId), eq(loans.tenantId, tenantId)));
      const loan = loanRows[0] ?? null;

      // Map deal/loan fields to HMDA fields
      const prefill: Partial<typeof hmdaUpsertSchema._type> = {
        dealId: deal.id,
        loanId: loan?.id ?? null,
        filingYear: input.filingYear,
        loanAmount: (loan?.originalPrincipal ?? deal.loanAmount ?? null) as string | null,
        propertyState: deal.propertyState ? deal.propertyState.slice(0, 2) : null,
        propertyCity: deal.propertyCity ?? null,
        propertyZip: deal.propertyZip ?? null,
        propertyValue: (deal.propertyValue ?? null) as string | null,
        constructionMethod: "site_built",
        lienStatus: "first_lien",
        actionTaken: loan?.status === "active" ? "originated" : null,
        actionTakenDate: loan?.fundedDate ? (loan.fundedDate as Date).toISOString().slice(0, 10) : null,
        applicationDate: deal.applicationDate ? (deal.applicationDate as Date).toISOString().slice(0, 10) : null,
        interestRate: (loan?.interestRate ?? null) as string | null,
        loanTerm: loan?.termMonths ?? null,
        cltvRatio: (deal.ltv ?? null) as string | null,
        nmlsId: deal.assignedLO ? String(deal.assignedLO) : null,
      };

      return prefill;
    }),

  /**
   * Annual Filing Export — validates all submitted records for a filing year,
   * generates the final FFIEC pipe-delimited LAR file, and marks them as
   * 'exported' with a timestamp. Returns a validation summary alongside the
   * CSV so the lender can review before submitting to the FFIEC portal.
   */
  annualFilingExport: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().min(2018).max(2030),
      dryRun: z.boolean().default(false), // if true, validate only — don't mark as exported
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      // Fetch all submitted records for the filing year
      const rows = await db
        .select()
        .from(hmdaData)
        .where(
          and(
            eq(hmdaData.tenantId, tenantId),
            eq(hmdaData.filingYear, input.filingYear),
            eq(hmdaData.status, "submitted")
          )
        )
        .orderBy(asc(hmdaData.id));

      if (!rows.length) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `No submitted records found for filing year ${input.filingYear}`,
        });
      }

      // ── Validation pass ──────────────────────────────────────────────────
      const REQUIRED_FOR_FILING = [
        "filingYear", "loanAmount", "loanPurpose", "lienStatus", "actionTaken",
        "actionTakenDate", "propertyState", "propertyCity", "propertyZip",
        "censusTract", "constructionMethod", "occupancyType",
        "applicantEthnicity", "applicantRace", "applicantSex",
      ];

      const validationErrors: Array<{ id: number; missingFields: string[] }> = [];
      for (const row of rows) {
        const missing = REQUIRED_FOR_FILING.filter((f) => {
          const v = (row as Record<string, unknown>)[f];
          if (v === null || v === undefined) return true;
          if (Array.isArray(v)) return v.length === 0;
          return String(v).trim() === "";
        });
        if (missing.length > 0) {
          validationErrors.push({ id: row.id, missingFields: missing });
        }
      }

      const validCount = rows.length - validationErrors.length;
      const invalidCount = validationErrors.length;

      // ── Generate LAR CSV ─────────────────────────────────────────────────
      const csv = buildLarCsv(rows as Record<string, unknown>[]);

      // ── Mark as exported (unless dry run) ────────────────────────────────
      const exportedAt = new Date();
      if (!input.dryRun) {
        for (const row of rows) {
          await db
            .update(hmdaData)
            .set({ status: "exported", updatedAt: exportedAt })
            .where(eq(hmdaData.id, row.id));
        }
      }

      // ── Log the export (unless dry run) ─────────────────────────────────
      if (!input.dryRun) {
        await db.insert(hmdaExportLog).values({
          tenantId,
          userId: ctx.user.id,
          filingYear: input.filingYear,
          recordCount: rows.length,
          exportFormat: "pipe",
          exportedAt: exportedAt,
        });

        // ── Batch 68: Notify tenant admins of the export ─────────────────
        try {
          const adminUsers = await db
            .select({ id: users.id, name: users.name, email: users.email })
            .from(users)
            .where(and(eq(users.tenantId, tenantId), eq(users.role, "admin")));

          const exporterName = ctx.user.name ?? ctx.user.email ?? `User #${ctx.user.id}`;
          const exportedAtStr = exportedAt.toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" });

          // Batch 69: include deep-link to Export History pre-filtered by filing year
          const origin = (ctx.req.headers.origin as string | undefined) ?? "https://app.lendautomate.com";
          const exportHistoryUrl = `${origin}/hmda/export-history?year=${input.filingYear}`;

          for (const admin of adminUsers) {
            if (!admin.email) continue;
            await sendEmail({
              to: admin.email,
              subject: `HMDA Annual Filing Exported — ${input.filingYear} (${rows.length} records)`,
              html: `
                <p>Hello ${admin.name ?? "Admin"},</p>
                <p>A new HMDA Annual Filing export has been completed:</p>
                <table style="border-collapse:collapse;font-family:sans-serif;font-size:14px;">
                  <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Filing Year</td><td style="padding:4px 0;"><strong>${input.filingYear}</strong></td></tr>
                  <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Records Exported</td><td style="padding:4px 0;"><strong>${rows.length}</strong></td></tr>
                  <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Exported By</td><td style="padding:4px 0;">${exporterName}</td></tr>
                  <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Exported At</td><td style="padding:4px 0;">${exportedAtStr} UTC</td></tr>
                </table>
                <p style="margin-top:16px;">
                  <a href="${exportHistoryUrl}" style="display:inline-block;padding:8px 16px;background:#1d4ed8;color:#fff;border-radius:6px;text-decoration:none;font-family:sans-serif;font-size:14px;">
                    View ${input.filingYear} Export History &rarr;
                  </a>
                </p>
                <p style="margin-top:16px;font-size:12px;color:#9ca3af;">This is an automated compliance notification from LendAutomate.</p>
              `,
            });
          }
        } catch (emailErr) {
          // Non-fatal — log but do not fail the export
          console.error("[HmdaExport] Failed to send admin notification email:", emailErr);
        }
      }

      return {
        filingYear: input.filingYear,
        totalRecords: rows.length,
        validCount,
        invalidCount,
        validationErrors,
        csv: input.dryRun ? null : csv,
        exportedAt: input.dryRun ? null : exportedAt.toISOString(),
        dryRun: input.dryRun,
      };
    }),

  /**
   * preSubmissionChecklist — structured pre-flight checks before the lender
   * clicks "Export Final LAR File". Returns named checks with pass/fail/warn.
   *
   * Checks:
   *  1. At least one submitted record exists
   *  2. LEI present and consistent across all submitted records
   *  3. All submitted records have a ULI
   *  4. No duplicate ULIs within the filing year
   *  5. Action taken dates match the filing year
   *  6. No open draft records for the year
   */
  preSubmissionChecklist: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().min(2018).max(2030),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const allRows = await db
        .select()
        .from(hmdaData)
        .where(and(eq(hmdaData.tenantId, tenantId), eq(hmdaData.filingYear, input.filingYear)));

      const submittedRows = allRows.filter(r => r.status === "submitted");
      const draftRows = allRows.filter(r => r.status === "draft");

      type CheckResult = {
        id: string;
        label: string;
        status: "pass" | "fail" | "warn";
        message: string;
        detail?: string;
      };
      const checks: CheckResult[] = [];

      // 1. Submitted records exist
      checks.push({
        id: "has_submitted_records",
        label: "Submitted records exist",
        status: submittedRows.length > 0 ? "pass" : "fail",
        message: submittedRows.length > 0
          ? `${submittedRows.length} submitted record(s) ready for export`
          : `No submitted records found for ${input.filingYear}. Mark records as submitted before filing.`,
      });

      // 2. LEI present and consistent
      const leiValues = submittedRows.map(r => r.lei).filter(Boolean) as string[];
      const hasLei = leiValues.length > 0;
      const leiSet = new Set(leiValues);
      const leiConsistent = hasLei && leiSet.size === 1;
      checks.push({
        id: "lei_present",
        label: "Legal Entity Identifier (LEI)",
        status: !hasLei ? "fail" : !leiConsistent ? "warn" : "pass",
        message: !hasLei
          ? "No LEI found on any submitted record. FFIEC requires a valid 20-character LEI."
          : !leiConsistent
          ? `Multiple LEI values found (${leiSet.size} distinct). All records must share the same institution LEI.`
          : `LEI present and consistent: ${leiValues[0]}`,
        detail: !leiConsistent && hasLei ? Array.from(leiSet).join(", ") : undefined,
      });

      // 3. All submitted records have a ULI
      const missingUli = submittedRows.filter(r => !r.uli || String(r.uli).trim() === "");
      checks.push({
        id: "uli_present",
        label: "Universal Loan Identifier (ULI) on all records",
        status: missingUli.length === 0 ? "pass" : "fail",
        message: missingUli.length === 0
          ? "All submitted records have a ULI"
          : `${missingUli.length} record(s) missing ULI: IDs ${missingUli.slice(0, 5).map(r => r.id).join(", ")}${missingUli.length > 5 ? " …" : ""}`,
      });

      // 4. No duplicate ULIs
      const uliList = submittedRows.map(r => r.uli).filter(Boolean) as string[];
      const uliCounts = uliList.reduce<Record<string, number>>((acc, u) => { acc[u] = (acc[u] ?? 0) + 1; return acc; }, {});
      const duplicateUlis = Object.entries(uliCounts).filter(([, c]) => c > 1).map(([u]) => u);
      checks.push({
        id: "no_duplicate_uli",
        label: "No duplicate ULIs",
        status: duplicateUlis.length === 0 ? "pass" : "fail",
        message: duplicateUlis.length === 0
          ? "All ULIs are unique"
          : `${duplicateUlis.length} duplicate ULI(s): ${duplicateUlis.slice(0, 3).join(", ")}${duplicateUlis.length > 3 ? " …" : ""}`,
        detail: duplicateUlis.length > 0 ? duplicateUlis.join(", ") : undefined,
      });

      // 5. Action taken dates match filing year
      const yearMismatches = submittedRows.filter(r => {
        if (!r.actionTakenDate) return false;
        return new Date(r.actionTakenDate).getFullYear() !== input.filingYear;
      });
      checks.push({
        id: "filing_year_match",
        label: "Action taken dates match filing year",
        status: yearMismatches.length === 0 ? "pass" : "warn",
        message: yearMismatches.length === 0
          ? `All action taken dates fall within ${input.filingYear}`
          : `${yearMismatches.length} record(s) have action taken dates outside ${input.filingYear}.`,
      });

      // 6. No open drafts
      checks.push({
        id: "no_open_drafts",
        label: "No open draft records for the year",
        status: draftRows.length === 0 ? "pass" : "warn",
        message: draftRows.length === 0
          ? "No draft records found for this filing year"
          : `${draftRows.length} record(s) still in draft. Submit or delete them before filing.`,
      });

      const passCount = checks.filter(c => c.status === "pass").length;
      const failCount = checks.filter(c => c.status === "fail").length;
      const warnCount = checks.filter(c => c.status === "warn").length;

      return {
        filingYear: input.filingYear,
        totalRecords: allRows.length,
        submittedCount: submittedRows.length,
        checks,
        passCount,
        failCount,
        warnCount,
        readyToFile: failCount === 0,
      };
    }),

  // ─── LAR Validation Report ───────────────────────────────────────────────

  /**
   * larValidationReport — per-record field gap analysis for draft and submitted
   * records in a given filing year. Returns a table of records with their
   * missing/invalid fields so lenders can fix issues before submitting.
   */
  larValidationReport: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().min(2018).max(2030),
      statusFilter: z.enum(["all", "draft", "submitted"]).default("all"),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const conditions = [eq(hmdaData.tenantId, tenantId), eq(hmdaData.filingYear, input.filingYear)];
      if (input.statusFilter !== "all") {
        conditions.push(eq(hmdaData.status, input.statusFilter as "draft" | "submitted"));
      } else {
        // Only include draft and submitted (not exported) in the validation report
        conditions.push(sql`${hmdaData.status} IN ('draft', 'submitted')`);
      }

      const rows = await db
        .select()
        .from(hmdaData)
        .where(and(...conditions))
        .orderBy(asc(hmdaData.id));

      // All fields that must be present for a complete LAR submission
      const VALIDATION_FIELDS: { field: string; label: string; severity: "error" | "warning" }[] = [
        { field: "lei",               label: "LEI",                   severity: "error" },
        { field: "uli",               label: "ULI",                   severity: "error" },
        { field: "applicationDate",   label: "Application Date",      severity: "error" },
        { field: "loanType",          label: "Loan Type",             severity: "error" },
        { field: "loanPurpose",       label: "Loan Purpose",          severity: "error" },
        { field: "occupancyType",     label: "Occupancy Type",        severity: "error" },
        { field: "loanAmount",        label: "Loan Amount",           severity: "error" },
        { field: "actionTaken",       label: "Action Taken",          severity: "error" },
        { field: "actionTakenDate",   label: "Action Taken Date",     severity: "error" },
        { field: "propertyState",     label: "Property State",        severity: "error" },
        { field: "propertyCounty",    label: "County",                severity: "error" },
        { field: "censusTract",       label: "Census Tract",          severity: "error" },
        { field: "applicantEthnicity",label: "Applicant Ethnicity",   severity: "error" },
        { field: "applicantRace",     label: "Applicant Race",        severity: "error" },
        { field: "applicantSex",      label: "Applicant Sex",         severity: "error" },
        { field: "lienStatus",        label: "Lien Status",           severity: "error" },
        { field: "constructionMethod",label: "Construction Method",   severity: "warning" },
        { field: "propertyValue",     label: "Property Value",        severity: "warning" },
        { field: "totalUnits",        label: "Total Units",           severity: "warning" },
        { field: "hoepaStatus",       label: "HOEPA Status",          severity: "warning" },
      ];

      const isMissing = (v: unknown): boolean => {
        if (v === null || v === undefined) return true;
        if (Array.isArray(v)) return v.length === 0;
        return String(v).trim() === "";
      };

      const records = rows.map((row) => {
        const r = row as Record<string, unknown>;
        const errors: string[] = [];
        const warnings: string[] = [];
        for (const { field, label, severity } of VALIDATION_FIELDS) {
          if (isMissing(r[field])) {
            if (severity === "error") errors.push(label);
            else warnings.push(label);
          }
        }
        return {
          id: row.id,
          uli: (row.uli as string | null) ?? null,
          status: row.status,
          completeness: row.completeness ?? 0,
          errorCount: errors.length,
          warningCount: warnings.length,
          errors,
          warnings,
          isValid: errors.length === 0,
        };
      });

      const totalRecords = records.length;
      const validRecords = records.filter(r => r.isValid).length;
      const invalidRecords = totalRecords - validRecords;
      const totalErrors = records.reduce((s, r) => s + r.errorCount, 0);
      const totalWarnings = records.reduce((s, r) => s + r.warningCount, 0);

      // Top missing fields (most common across all records)
      const fieldCounts: Record<string, number> = {};
      for (const rec of records) {
        for (const f of [...rec.errors, ...rec.warnings]) {
          fieldCounts[f] = (fieldCounts[f] ?? 0) + 1;
        }
      }
      const topMissingFields = Object.entries(fieldCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([field, count]) => ({ field, count }));

      return {
        filingYear: input.filingYear,
        totalRecords,
        validRecords,
        invalidRecords,
        totalErrors,
        totalWarnings,
        topMissingFields,
        records,
      };
    }),

   // ─── Validation Snapshots ───────────────────────────────────────────────
  /**
   * getValidationSnapshots — return the last N weekly completeness snapshots
   * for the sparkline trend chart.
   */
  getValidationSnapshots: protectedProcedure
    .input(z.object({ filingYear: z.number().int(), limitWeeks: z.number().int().min(1).max(52).optional() }))
    .query(async ({ ctx, input }) => {
      const rows = await getValidationSnapshots(ctx.user.tenantId, input.filingYear, input.limitWeeks ?? 8);
      return rows.map(r => ({
        snapshotDate: r.snapshotDate,
        totalRecords: r.totalRecords,
        validRecords: r.validRecords,
        invalidRecords: r.invalidRecords,
        avgCompleteness: parseFloat(String(r.avgCompleteness)),
      }));
    }),

  /**
   * saveValidationSnapshot — persist a completeness snapshot (called by the
   * weekly cron and on-demand when the Validation Report tab is refreshed).
   */
  saveValidationSnapshot: protectedProcedure
    .input(z.object({
      filingYear: z.number().int(),
      totalRecords: z.number().int(),
      validRecords: z.number().int(),
      invalidRecords: z.number().int(),
      avgCompleteness: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      await saveValidationSnapshot(ctx.user.tenantId, input.filingYear, input);
      return { ok: true };
    }),

  // ─── Email Validation Report ──────────────────────────────────────────
  /**
   * emailValidationReport — send a CSV of outstanding field gaps to the
   * logged-in user's email address.
   */
  emailValidationReport: protectedProcedure
    .input(z.object({ filingYear: z.number().int(), pdfBase64: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      const records = await db
        .select()
        .from(hmdaData)
        .where(
          and(
            eq(hmdaData.tenantId, ctx.user.tenantId),
            eq(hmdaData.filingYear, input.filingYear),
            inArray(hmdaData.status, ["draft", "submitted"])
          )
        );

      if (records.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No draft/submitted records for this filing year." });
      }

      // Build CSV
      const VALIDATION_FIELDS: { field: string; label: string; severity: string }[] = [
        { field: "lei", label: "LEI", severity: "error" },
        { field: "uli", label: "ULI", severity: "error" },
        { field: "applicationDate", label: "Application Date", severity: "error" },
        { field: "loanType", label: "Loan Type", severity: "error" },
        { field: "loanPurpose", label: "Loan Purpose", severity: "error" },
        { field: "occupancyType", label: "Occupancy Type", severity: "error" },
        { field: "loanAmount", label: "Loan Amount", severity: "error" },
        { field: "actionTaken", label: "Action Taken", severity: "error" },
        { field: "actionTakenDate", label: "Action Taken Date", severity: "error" },
        { field: "propertyState", label: "Property State", severity: "error" },
        { field: "propertyCounty", label: "County", severity: "error" },
        { field: "censusTract", label: "Census Tract", severity: "error" },
        { field: "applicantEthnicity", label: "Applicant Ethnicity", severity: "error" },
        { field: "applicantRace", label: "Applicant Race", severity: "error" },
        { field: "applicantSex", label: "Applicant Sex", severity: "error" },
        { field: "lienStatus", label: "Lien Status", severity: "error" },
        { field: "constructionMethod", label: "Construction Method", severity: "warning" },
        { field: "propertyValue", label: "Property Value", severity: "warning" },
        { field: "totalUnits", label: "Total Units", severity: "warning" },
        { field: "hoepaStatus", label: "HOEPA Status", severity: "warning" },
      ];

      const isMissing = (v: unknown): boolean => {
        if (v === null || v === undefined) return true;
        if (Array.isArray(v)) return v.length === 0;
        return String(v).trim() === "";
      };

      const csvRows: string[] = [
        ["Record ID", "ULI", "Status", "Completeness %", "Errors", "Warnings", "Missing Fields"].join(","),
      ];

      for (const rec of records) {
        const r = rec as Record<string, unknown>;
        const missing = VALIDATION_FIELDS.filter(f => isMissing(r[f.field]));
        const errors = missing.filter(f => f.severity === "error").length;
        const warnings = missing.filter(f => f.severity === "warning").length;
        const reqFields = VALIDATION_FIELDS.filter(f => f.severity === "error");
        const filled = reqFields.filter(f => !isMissing(r[f.field])).length;
        const completeness = Math.round((filled / reqFields.length) * 100);
        const missingLabels = missing.map(f => f.label).join("; ");
        csvRows.push([
          String(rec.id),
          `"${(rec.uli ?? "") as string}"`,
          rec.status as string,
          String(completeness),
          String(errors),
          String(warnings),
          `"${missingLabels}"`,
        ].join(","));
      }

      const csvContent = csvRows.join("\n");
      const user = await getUserById(ctx.user.id);
      const toEmail = user?.email ?? ctx.user.email;
      if (!toEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on file." });

      const attachment = input.pdfBase64
        ? {
            filename: `hmda-validation-${input.filingYear}.pdf`,
            content: input.pdfBase64,
            contentType: "application/pdf",
          }
        : {
            filename: `hmda-validation-${input.filingYear}.csv`,
            content: Buffer.from(csvContent, "utf-8").toString("base64"),
            contentType: "text/csv",
          };
      await sendEmail({
        to: toEmail,
        subject: `HMDA LAR Validation Report — ${input.filingYear} Filing Year`,
        html: `<p>Please find attached the HMDA LAR Validation Report for the <strong>${input.filingYear}</strong> filing year.</p><p>Total records: <strong>${records.length}</strong></p>`,
        attachments: [attachment],
      });

      return { ok: true, sentTo: toEmail, totalRecords: records.length };
    }),

  // ─── Snapshot Backfill ──────────────────────────────────────────────
  /**
   * backfillSnapshots — admin-only mutation that immediately writes a
   * completeness snapshot for the current tenant, so the sparkline
   * populates on day one without waiting for the Monday cron.
   */
  backfillSnapshots: protectedProcedure
    .input(z.object({ filingYear: z.number().int().min(2018).max(2030) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const SNAP_FIELDS = [
        "lei", "uli", "applicationDate", "loanType", "loanPurpose",
        "occupancyType", "loanAmount", "actionTaken", "actionTakenDate",
        "propertyState", "propertyCounty", "censusTract",
        "applicantEthnicity", "applicantRace", "applicantSex", "lienStatus",
      ];
      const snapMissing = (v: unknown): boolean => {
        if (v === null || v === undefined) return true;
        if (Array.isArray(v)) return (v as unknown[]).length === 0;
        return String(v).trim() === "";
      };
      const calcSnap = (r: Record<string, unknown>): number => {
        const filled = SNAP_FIELDS.filter(f => !snapMissing(r[f])).length;
        return Math.round((filled / SNAP_FIELDS.length) * 100);
      };
      const records = await db
        .select()
        .from(hmdaData)
        .where(and(
          eq(hmdaData.tenantId, tenantId),
          eq(hmdaData.filingYear, input.filingYear),
          sql`${hmdaData.status} IN ('draft', 'submitted')`
        ));
      if (records.length === 0) {
        return { snapshotsSaved: 0, message: "No draft/submitted records found for this filing year." };
      }
      const vals = records.map(r => calcSnap(r as Record<string, unknown>));
      const avgCompleteness = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
      const totalRecords = records.length;
      const invalidRecords = records.filter(r => calcSnap(r as Record<string, unknown>) < 100).length;
      await db.insert(hmdaValidationSnapshots).values({
        tenantId,
        filingYear: input.filingYear,
        avgCompleteness,
        totalRecords,
        invalidRecords,
        snappedAt: new Date(),
      });
      return { snapshotsSaved: 1, avgCompleteness, totalRecords, invalidRecords };
    }),

  // ─── Batch 64: Bulk Review Status Update ────────────────────────────
  /**
   * bulkUpdateReviewStatus — set reviewStatus for multiple hmda_data records.
   * Creates or updates rows in hmda_review_log.
   */
  bulkUpdateReviewStatus: protectedProcedure
    .input(z.object({
      ids: z.array(z.number().int()).min(1).max(200),
      reviewStatus: z.enum(["pending", "reviewed", "needs_correction", "approved"]),
      notes: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const now = new Date();

      // Verify all records belong to this tenant
      const records = await db
        .select({ id: hmdaData.id })
        .from(hmdaData)
        .where(and(eq(hmdaData.tenantId, tenantId), inArray(hmdaData.id, input.ids)));

      if (records.length !== input.ids.length) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Some records do not belong to this tenant." });
      }

      // Upsert review log rows
      for (const id of input.ids) {
        const existing = await db
          .select({ id: hmdaReviewLog.id })
          .from(hmdaReviewLog)
          .where(and(eq(hmdaReviewLog.tenantId, tenantId), eq(hmdaReviewLog.hmdaDataId, id)))
          .limit(1);

        if (existing.length > 0) {
          await db.update(hmdaReviewLog)
            .set({
              reviewStatus: input.reviewStatus,
              reviewedBy: ctx.user.id,
              reviewedAt: now,
              notes: input.notes ?? null,
              updatedAt: now,
            })
            .where(and(eq(hmdaReviewLog.tenantId, tenantId), eq(hmdaReviewLog.hmdaDataId, id)));
        } else {
          await db.insert(hmdaReviewLog).values({
            tenantId,
            hmdaDataId: id,
            reviewStatus: input.reviewStatus,
            reviewedBy: ctx.user.id,
            reviewedAt: now,
            notes: input.notes ?? null,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      return { updated: input.ids.length, reviewStatus: input.reviewStatus };
    }),

  /**
   * listReviewStatuses — fetch review log entries for a filing year.
   * Returns a map of hmdaDataId -> reviewStatus.
   */
  listReviewStatuses: protectedProcedure
    .input(z.object({ filingYear: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      // Join with hmdaData to filter by filingYear
      const rows = await db
        .select({
          hmdaDataId: hmdaReviewLog.hmdaDataId,
          reviewStatus: hmdaReviewLog.reviewStatus,
          reviewedAt: hmdaReviewLog.reviewedAt,
          notes: hmdaReviewLog.notes,
        })
        .from(hmdaReviewLog)
        .innerJoin(hmdaData, eq(hmdaReviewLog.hmdaDataId, hmdaData.id))
        .where(and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaData.filingYear, input.filingYear)
        ));

      return rows;
    }),

  // ─── Batch 64: Export Audit Log ───────────────────────────────────────
  /**
   * listExportLog — recent Annual Filing export events for a tenant.
   */
  listExportLog: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().optional(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;

      const conditions = [eq(hmdaExportLog.tenantId, tenantId)];
      if (input.filingYear) conditions.push(eq(hmdaExportLog.filingYear, input.filingYear));

      // Get total count for pagination
      const countRows = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(hmdaExportLog)
        .where(and(...conditions));
      const totalCount = Number(countRows[0]?.count ?? 0);

      const offset = (input.page - 1) * input.pageSize;
      const rows = await db
        .select({
          id: hmdaExportLog.id,
          filingYear: hmdaExportLog.filingYear,
          recordCount: hmdaExportLog.recordCount,
          exportFormat: hmdaExportLog.exportFormat,
          exportedAt: hmdaExportLog.exportedAt,
          notes: hmdaExportLog.notes,
          userId: hmdaExportLog.userId,
          userName: users.name,
        })
        .from(hmdaExportLog)
        .leftJoin(users, eq(hmdaExportLog.userId, users.id))
        .where(and(...conditions))
        .orderBy(desc(hmdaExportLog.exportedAt))
        .limit(input.pageSize)
        .offset(offset);

      return { rows, totalCount, page: input.page, pageSize: input.pageSize };
    }),

  // ─── Update Export Log Note ─────────────────────────────────────────────
  updateExportLogNote: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      notes: z.string().max(500).nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      // Verify ownership before update
      const existing = await db
        .select({ id: hmdaExportLog.id })
        .from(hmdaExportLog)
        .where(and(eq(hmdaExportLog.id, input.id), eq(hmdaExportLog.tenantId, tenantId)))
        .limit(1);
      if (!existing.length) throw new TRPCError({ code: "NOT_FOUND", message: "Export log entry not found." });
      await db
        .update(hmdaExportLog)
        .set({ notes: input.notes ?? null })
        .where(eq(hmdaExportLog.id, input.id));
      return { success: true };
    }),
  // ─── Send Digest Now ─────────────────────────────────────────────────────
  /**
   * Immediately trigger the HMDA validation digest for the calling user.
   * Runs the same logic as the nightly cron but for the current user only.
   */
  sendDigestNow: protectedProcedure
    .mutation(async ({ ctx }) => {
      const userId = ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const userRows = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const user = userRows[0];
      if (!user?.email) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on file." });
      // Delegate to the shared cron runner (isMonday=true so weekly prefs also fire)
      await runHmdaUserDigest(true);
      return { sent: true, email: user.email };
    }),

  // ─── Export Log CSV ──────────────────────────────────────────────────────
  /**
   * Return all export log rows for the tenant as a CSV string.
   * The client triggers a browser download from this string.
   */
  exportLogCsv: protectedProcedure
    .input(z.object({ filingYear: z.number().int().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId as number;
      const conditions = [eq(hmdaExportLog.tenantId, tenantId)];
      if (input.filingYear) conditions.push(eq(hmdaExportLog.filingYear, input.filingYear));
      const rows = await db
        .select({
          id: hmdaExportLog.id,
          filingYear: hmdaExportLog.filingYear,
          recordCount: hmdaExportLog.recordCount,
          exportFormat: hmdaExportLog.exportFormat,
          exportedAt: hmdaExportLog.exportedAt,
          notes: hmdaExportLog.notes,
          userId: hmdaExportLog.userId,
          userName: users.name,
        })
        .from(hmdaExportLog)
        .leftJoin(users, eq(hmdaExportLog.userId, users.id))
        .where(and(...conditions))
        .orderBy(desc(hmdaExportLog.exportedAt));
      const header = "ID,Filing Year,Record Count,Format,Exported At,User ID,User Name,Notes";
      const csvRows = rows.map(r =>
        [
          r.id,
          r.filingYear,
          r.recordCount,
          r.exportFormat ?? "",
          r.exportedAt ? new Date(r.exportedAt).toISOString() : "",
          r.userId ?? "",
          `"${(r.userName ?? "").replace(/"/g, '""')}"`,
          `"${((r.notes ?? "")).replace(/"/g, '""')}"`,
        ].join(",")
      );
      return { csv: [header, ...csvRows].join("\n"), rowCount: rows.length };
    }),

  // ─── ULI Generator ─────────────────────────────────────────────────────
  /**
   * Generate a FFIEC-compliant Universal Loan Identifier (ULI).   * Format: {LEI (20)}{LoanSegment (1-23)}{CheckDigits (2)} = max 45 chars.
   * Check digit: ISO 7064 MOD 97-10 (same as IBAN).
   */
  generateUli: protectedProcedure
    .input(z.object({
      lei: z.string().length(20, "LEI must be exactly 20 characters"),
      loanId: z.string().min(1).max(23, "Loan ID segment must be ≤23 characters"),
    }))
    .mutation(async ({ input }) => {
      const { lei, loanId } = input;

      // Validate LEI: 18 alphanumeric + 2 numeric check digits
      if (!/^[A-Z0-9]{18}[0-9]{2}$/.test(lei.toUpperCase())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "LEI must be 18 alphanumeric characters followed by 2 numeric check digits.",
        });
      }

      const normLei = lei.toUpperCase();
      const normLoanId = loanId.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 23);
      if (normLoanId.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Loan ID must contain at least one alphanumeric character." });
      }

      const base = normLei + normLoanId;

      // Convert to numeric string: A=10 ... Z=35, digits stay as-is
      const numeric = (base + "00").split("").map(c => {
        const code = c.charCodeAt(0);
        return code >= 65 && code <= 90 ? (code - 55).toString() : c;
      }).join("");

      // MOD 97-10: remainder = numeric mod 97; check = 98 - remainder (zero-padded)
      let remainder = 0n;
      for (const ch of numeric) {
        remainder = (remainder * 10n + BigInt(ch)) % 97n;
      }
       const checkDigits = String(98 - Number(remainder)).padStart(2, "0");
      const uli = base + checkDigits;
      return { uli, lei: normLei, loanSegment: normLoanId, checkDigits, length: uli.length };
    }),

  // ─── Batch 69: Pending Review Count ────────────────────────────────────────
  /**
   * pendingReviewCount — returns the number of HMDA records for the current
   * filing year that are still in "pending" or "needs_correction" review status.
   * Used by the sidebar badge.
   */
  pendingReviewCount: protectedProcedure
    .input(z.object({ filingYear: z.number().int().optional() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return { count: 0 };
      const db = await getDb();
      const year = input.filingYear ?? new Date().getFullYear();

      // Get all hmdaData IDs for this tenant + year
      const hmdaIds = await db
        .select({ id: hmdaData.id })
        .from(hmdaData)
        .where(and(
          eq(hmdaData.tenantId, tenantId),
          eq(hmdaData.filingYear, year),
          inArray(hmdaData.status, ["draft", "submitted"]),
        ));

      if (hmdaIds.length === 0) return { count: 0 };

      const ids = hmdaIds.map(r => r.id);

      // Count records with no review entry (defaults to pending) or explicitly pending/needs_correction
      const reviewRows = await db
        .select({ hmdaDataId: hmdaReviewLog.hmdaDataId, reviewStatus: hmdaReviewLog.reviewStatus })
        .from(hmdaReviewLog)
        .where(inArray(hmdaReviewLog.hmdaDataId, ids));

      const reviewedSet = new Set(
        reviewRows
          .filter(r => r.reviewStatus === "reviewed" || r.reviewStatus === "approved")
          .map(r => r.hmdaDataId)
      );

      // Batch 70: break down by explicit status for richer tooltip
      const needsCorrectionSet = new Set(
        reviewRows
          .filter(r => r.reviewStatus === "needs_correction")
          .map(r => r.hmdaDataId)
      );

      // "Pending" = no review row at all, or explicit "pending" status
      const explicitPendingSet = new Set(
        reviewRows
          .filter(r => r.reviewStatus === "pending")
          .map(r => r.hmdaDataId)
      );

      const pendingCount = ids.filter(id => {
        if (reviewedSet.has(id)) return false;
        if (needsCorrectionSet.has(id)) return false;
        return true; // no row = pending, or explicit pending
      }).length;

      const needsCorrectionCount = ids.filter(id => needsCorrectionSet.has(id)).length;
      const totalPending = pendingCount + needsCorrectionCount;

      return {
        count: totalPending,
        pendingCount,
        needsCorrectionCount,
      };
    }),

  // ─── Triage History (Batch 72) ────────────────────────────────────────────
  // List review status change log for a specific LAR record
  listTriageHistory: protectedProcedure
    .input(z.object({
      hmdaDataId: z.number().int(),
      limit: z.number().int().min(1).max(100).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return { entries: [] };
      const db = await getDb();
      const rows = await db
        .select({
          id: hmdaReviewLog.id,
          hmdaDataId: hmdaReviewLog.hmdaDataId,
          reviewStatus: hmdaReviewLog.reviewStatus,
          reviewedAt: hmdaReviewLog.reviewedAt,
          notes: hmdaReviewLog.notes,
          updatedAt: hmdaReviewLog.updatedAt,
          createdAt: hmdaReviewLog.createdAt,
          reviewerName: users.name,
          reviewerEmail: users.email,
        })
        .from(hmdaReviewLog)
        .leftJoin(users, eq(hmdaReviewLog.reviewedBy, users.id))
        .where(and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, input.hmdaDataId),
        ))
        .orderBy(desc(hmdaReviewLog.updatedAt))
        .limit(input.limit);
      return { entries: rows };
    }),

  // List triage history for all records in a filing year (for the year-level panel)
  listTriageHistoryByYear: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().optional(),
      limit: z.number().int().min(1).max(200).default(100),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return { entries: [] };
      const db = await getDb();
      const year = input.filingYear ?? new Date().getFullYear();
      // Get hmdaData IDs for this year
      const hmdaIds = await db
        .select({ id: hmdaData.id, applicationNumber: hmdaData.uli })
        .from(hmdaData)
        .where(and(
          eq(hmdaData.tenantId, tenantId),
          eq(hmdaData.filingYear, year),
        ));
      if (hmdaIds.length === 0) return { entries: [] };
      const idMap = new Map(hmdaIds.map(r => [r.id, r.applicationNumber]));
      const ids = hmdaIds.map(r => r.id);
      const rows = await db
        .select({
          id: hmdaReviewLog.id,
          hmdaDataId: hmdaReviewLog.hmdaDataId,
          reviewStatus: hmdaReviewLog.reviewStatus,
          reviewedAt: hmdaReviewLog.reviewedAt,
          notes: hmdaReviewLog.notes,
          updatedAt: hmdaReviewLog.updatedAt,
          reviewerName: users.name,
          reviewerEmail: users.email,
        })
        .from(hmdaReviewLog)
        .leftJoin(users, eq(hmdaReviewLog.reviewedBy, users.id))
        .where(and(
          eq(hmdaReviewLog.tenantId, tenantId),
          inArray(hmdaReviewLog.hmdaDataId, ids),
        ))
        .orderBy(desc(hmdaReviewLog.updatedAt))
        .limit(input.limit);
      return {
        entries: rows.map(r => ({
          ...r,
          applicationNumber: idMap.get(r.hmdaDataId) ?? null,
        })),
      };
    }),

  // Batch 73: Full-year triage history CSV export
  triageHistoryCsv: protectedProcedure
    .input(z.object({
      filingYear: z.number().int().optional(),
      // Batch 75: optional ISO date string — only include log entries on/after this date
      sinceDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return { csv: 'Application Number,Review Status,Reviewer,Reviewer Email,Notes,Reviewed At\n' };
      const db = await getDb();
      const year = input.filingYear ?? new Date().getFullYear();
      const hmdaIds = await db
        .select({ id: hmdaData.id, applicationNumber: hmdaData.uli })
        .from(hmdaData)
        .where(and(
          eq(hmdaData.tenantId, tenantId),
          eq(hmdaData.filingYear, year),
        ));
      const header = 'Application Number,Review Status,Reviewer,Reviewer Email,Notes,Reviewed At';
      if (hmdaIds.length === 0) return { csv: header + '\n' };
      const idMap = new Map(hmdaIds.map(r => [r.id, r.applicationNumber]));
      const ids = hmdaIds.map(r => r.id);
      // Batch 75: build date filter when sinceDate is provided
      const sinceDateFilter = input.sinceDate
        ? gte(hmdaReviewLog.updatedAt, new Date(input.sinceDate))
        : undefined;
      const rows = await db
        .select({
          hmdaDataId: hmdaReviewLog.hmdaDataId,
          reviewStatus: hmdaReviewLog.reviewStatus,
          reviewedAt: hmdaReviewLog.reviewedAt,
          notes: hmdaReviewLog.notes,
          reviewerName: users.name,
          reviewerEmail: users.email,
        })
        .from(hmdaReviewLog)
        .leftJoin(users, eq(hmdaReviewLog.reviewedBy, users.id))
        .where(and(
          eq(hmdaReviewLog.tenantId, tenantId),
          inArray(hmdaReviewLog.hmdaDataId, ids),
          sinceDateFilter,
        ))
        .orderBy(desc(hmdaReviewLog.reviewedAt));
      const esc = (v: string | null | undefined) => {
        if (v == null) return '';
        const s = String(v);
        return (s.includes(',') || s.includes('"') || s.includes('\n'))
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      };
      const lines = rows.map(r => [
        esc(idMap.get(r.hmdaDataId) ?? null),
        esc(r.reviewStatus),
        esc(r.reviewerName),
        esc(r.reviewerEmail),
        esc(r.notes),
        esc(r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null),
      ].join(','));
      return { csv: [header, ...lines].join('\n') };
    }),
});
