import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc, gte } from "drizzle-orm";
import { getDb } from "../db";
import { creditReports, deals } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { getIntegrationValue } from "./integrations";

// ─── Constants ────────────────────────────────────────────────────────────────
/** Maximum one pull per deal per this many milliseconds (24 hours) */
const RATE_LIMIT_MS = 24 * 60 * 60 * 1000;

/** HTTP timeout for live provider calls (30 seconds) */
const PROVIDER_TIMEOUT_MS = 30_000;

// ─── Simulation helper ────────────────────────────────────────────────────────
function simulateCreditReport(borrowerName: string, bureaus: string[]) {
  // Deterministic simulation based on borrower name hash
  const seed = borrowerName.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const baseScore = 580 + (seed % 200); // 580–779 range

  const scores: Record<string, number> = {};
  if (bureaus.includes("experian")) scores.experian = baseScore + (seed % 20) - 10;
  if (bureaus.includes("equifax")) scores.equifax = baseScore + (seed % 15) - 7;
  if (bureaus.includes("transunion")) scores.transunion = baseScore + (seed % 18) - 9;

  const scoreValues = Object.values(scores);
  const recommended = Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length);

  return {
    experianScore: scores.experian ?? null,
    equifaxScore: scores.equifax ?? null,
    transunionScore: scores.transunion ?? null,
    recommendedScore: recommended,
    totalAccounts: 8 + (seed % 12),
    openAccounts: 4 + (seed % 6),
    derogAccounts: seed % 3,
    publicRecords: seed % 2,
    inquiries: seed % 5,
    totalDebt: (45000 + (seed % 80000)) * 100, // cents
    monthlyObligations: (1200 + (seed % 2000)) * 100, // cents
    reportJson: {
      simulation: true,
      generatedAt: new Date().toISOString(),
      scores,
      tradelines: [
        { creditor: "First National Bank", type: "Mortgage", balance: 285000, limit: 320000, status: "Current", opened: "2019-03" },
        { creditor: "Chase Auto", type: "Auto Loan", balance: 18500, limit: 28000, status: "Current", opened: "2022-06" },
        { creditor: "Capital One", type: "Credit Card", balance: 4200, limit: 15000, status: "Current", opened: "2018-01" },
        { creditor: "Discover", type: "Credit Card", balance: 1800, limit: 8000, status: "Current", opened: "2020-09" },
        ...(seed % 3 === 0 ? [{ creditor: "Medical Billing", type: "Collection", balance: 890, limit: 0, status: "Collection", opened: "2023-11" }] : []),
      ],
      inquiries: Array.from({ length: seed % 5 }, (_, i) => ({
        creditor: ["Quicken Loans", "Wells Fargo", "Bank of America", "LendingClub", "SoFi"][i],
        date: new Date(Date.now() - (i + 1) * 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        type: "Hard",
      })),
    },
  };
}

// ─── Live provider call (Soft Pull Solutions) ─────────────────────────────────
async function callSoftPullSolutions(
  apiKey: string,
  borrower: { name: string; ssn?: string; dob?: string; address?: string },
  bureaus: string[]
) {
  // Soft Pull Solutions API — https://www.softpullsolutions.com/
  // POST /api/v1/credit-report
  const [firstName, ...rest] = borrower.name.split(" ");
  const lastName = rest.join(" ") || firstName;

  const body = {
    firstName,
    lastName,
    ssn: borrower.ssn,
    dob: borrower.dob,
    address: borrower.address,
    bureaus: bureaus.map((b) => b.charAt(0).toUpperCase() + b.slice(1)),
    reportType: "SoftPull",
  };

  const res = await fetch("https://api.softpullsolutions.com/v1/credit-report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Soft Pull Solutions API error ${res.status}: ${text}`);
  }

  const data = await res.json();

  return {
    experianScore: data.experian?.score ?? null,
    equifaxScore: data.equifax?.score ?? null,
    transunionScore: data.transunion?.score ?? null,
    recommendedScore: data.recommendedScore ?? null,
    totalAccounts: data.summary?.totalAccounts ?? null,
    openAccounts: data.summary?.openAccounts ?? null,
    derogAccounts: data.summary?.derogAccounts ?? null,
    publicRecords: data.summary?.publicRecords ?? null,
    inquiries: data.summary?.inquiries ?? null,
    totalDebt: data.summary?.totalDebt ? Math.round(data.summary.totalDebt * 100) : null,
    monthlyObligations: data.summary?.monthlyObligations ? Math.round(data.summary.monthlyObligations * 100) : null,
    reportJson: data,
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const creditBureauRouter = router({
  /**
   * Pull a credit report for a deal's borrower.
   * Uses simulation mode if no API key is configured.
   * Rate-limited to 1 pull per deal per 24 hours.
   */
  pullReport: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      borrowerName: z.string().min(2),
      borrowerSsn: z.string().optional(), // last-4 only stored
      borrowerDob: z.string().optional(),
      borrowerAddress: z.string().optional(),
      bureauProvider: z.enum(["soft_pull_solutions", "experian", "simulation"]).default("simulation"),
      pullType: z.enum(["soft", "hard"]).default("soft"),
      bureaus: z.array(z.enum(["experian", "equifax", "transunion"])).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Verify deal belongs to tenant
      const [deal] = await db.select({ id: deals.id }).from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Rate limiting: max 1 pull per deal per 24 hours
      const rateLimitCutoff = new Date(Date.now() - RATE_LIMIT_MS);
      const [recentPull] = await db
        .select({ id: creditReports.id, createdAt: creditReports.createdAt })
        .from(creditReports)
        .where(
          and(
            eq(creditReports.dealId, input.dealId),
            eq(creditReports.tenantId, tenantId),
            gte(creditReports.createdAt, rateLimitCutoff)
          )
        )
        .limit(1);

      if (recentPull) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "A credit pull was already performed for this deal in the last 24 hours. Please wait before pulling again.",
        });
      }

      // Create pending record
      const [inserted] = await db.insert(creditReports).values({
        tenantId,
        dealId: input.dealId,
        borrowerName: input.borrowerName,
        borrowerSsn: input.borrowerSsn ? `***-**-${input.borrowerSsn.slice(-4)}` : null,
        borrowerDob: input.borrowerDob ?? null,
        borrowerAddress: input.borrowerAddress ?? null,
        bureauProvider: input.bureauProvider,
        pullType: input.pullType,
        bureaus: input.bureaus,
        status: "pending",
        requestedBy: ctx.user.id ? Number(ctx.user.id) : null,
      });

      const reportId = (inserted as any).insertId as number;

      try {
        let result;

        if (input.bureauProvider === "simulation") {
          // Simulate a 1-second delay for realism
          await new Promise((r) => setTimeout(r, 1000));
          result = simulateCreditReport(input.borrowerName, input.bureaus);
        } else if (input.bureauProvider === "soft_pull_solutions") {
          // Use getIntegrationValue to safely fetch the API key (checks isEnabled, parses JSON)
          const apiKey = await getIntegrationValue(tenantId, "soft_pull_solutions", "api_key");

          if (!apiKey) {
            throw new Error("Soft Pull Solutions API key not configured. Go to Admin → Integrations to add it.");
          }

          result = await callSoftPullSolutions(apiKey, {
            name: input.borrowerName,
            ssn: input.borrowerSsn,
            dob: input.borrowerDob,
            address: input.borrowerAddress,
          }, input.bureaus);
        } else {
          throw new Error(`Provider "${input.bureauProvider}" not yet integrated. Use simulation mode or configure Soft Pull Solutions.`);
        }

        // Update record with results
        await db.update(creditReports)
          .set({
            status: "completed",
            experianScore: result.experianScore,
            equifaxScore: result.equifaxScore,
            transunionScore: result.transunionScore,
            recommendedScore: result.recommendedScore,
            totalAccounts: result.totalAccounts,
            openAccounts: result.openAccounts,
            derogAccounts: result.derogAccounts,
            publicRecords: result.publicRecords,
            inquiries: result.inquiries,
            totalDebt: result.totalDebt,
            monthlyObligations: result.monthlyObligations,
            reportJson: result.reportJson,
          })
          .where(eq(creditReports.id, reportId));

        const [updated] = await db.select().from(creditReports).where(eq(creditReports.id, reportId));
        return updated;
      } catch (err: any) {
        await db.update(creditReports)
          .set({ status: "error", errorMessage: err?.message ?? "Unknown error" })
          .where(eq(creditReports.id, reportId));

        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: err?.message ?? "Credit pull failed" });
      }
    }),

  /**
   * List all credit reports for a deal.
   */
  listReports: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const rows = await db.select().from(creditReports)
        .where(and(eq(creditReports.dealId, input.dealId), eq(creditReports.tenantId, tenantId)))
        .orderBy(desc(creditReports.createdAt));

      return rows;
    }),

  /**
   * Get a single credit report with full detail.
   */
  getReport: protectedProcedure
    .input(z.object({ reportId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [report] = await db.select().from(creditReports)
        .where(and(eq(creditReports.id, input.reportId), eq(creditReports.tenantId, tenantId)));

      if (!report) throw new TRPCError({ code: "NOT_FOUND" });
      return report;
    }),

  /**
   * Delete a credit report record (admin-only).
   * Enforces tenant isolation — admins can only delete reports within their tenant.
   */
  deleteReport: protectedProcedure
    .input(z.object({ reportId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Only admin or super_admin may delete credit reports
      if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only administrators can delete credit reports." });
      }

      // Verify report belongs to this tenant before deleting
      const [report] = await db
        .select({ id: creditReports.id })
        .from(creditReports)
        .where(and(eq(creditReports.id, input.reportId), eq(creditReports.tenantId, tenantId)));

      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Credit report not found." });

      await db.delete(creditReports).where(eq(creditReports.id, input.reportId));

      return { success: true };
    }),
});
