/**
 * Borrower Portal Router
 * Uses a separate token-based auth (not Manus OAuth).
 * All procedures are public but validate a borrower session token.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc";
import {
  borrowerLogin,
  validateBorrowerToken,
  deleteBorrowerSession,
  getBorrowerLoanSummary,
  getBorrowerSchedule,
  getBorrowerTransactions,
} from "../borrower.db";
import { getDb } from "../db";
import { tenants } from "../../drizzle/schema";

// Default tenant id for single-tenant setups — the borrower login uses loanNumber+lastName
// which already scopes to a tenant, but we still need the tenantId for session creation.
// We look it up from the loan itself, so no hardcoding needed.

export const borrowerRouter = router({
  // ── Get default tenant (for login form) ───────────────────────────────────
  getDefaultTenant: publicProcedure
    .query(async () => {
      const db = await getDb();
      if (!db) return null;
      const [tenant] = await db
        .select({ id: tenants.id, name: tenants.name })
        .from(tenants)
        .limit(1);
      return tenant ?? null;
    }),

  // ── Login ──────────────────────────────────────────────────────────────────
  login: publicProcedure
    .input(z.object({
      loanNumber: z.string().min(1).max(50),
      lastName: z.string().min(1).max(100),
      tenantId: z.number().int().positive(),
    }))
    .mutation(async ({ input }) => {
      const token = await borrowerLogin(input.loanNumber, input.lastName, input.tenantId);
      if (!token) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Loan number or last name not found. Please check your details and try again.",
        });
      }
      return { token };
    }),

  // ── Logout ─────────────────────────────────────────────────────────────────
  logout: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      await deleteBorrowerSession(input.token);
      return { success: true };
    }),

  // ── Loan Summary ───────────────────────────────────────────────────────────
  getLoanSummary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await validateBorrowerToken(input.token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
      const loan = await getBorrowerLoanSummary(session.loanId, session.tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      return loan;
    }),

  // ── Payment Schedule ───────────────────────────────────────────────────────
  getSchedule: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await validateBorrowerToken(input.token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
      return getBorrowerSchedule(session.loanId, session.tenantId);
    }),

  // ── Transaction History ────────────────────────────────────────────────────
  getTransactions: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await validateBorrowerToken(input.token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
      return getBorrowerTransactions(session.loanId, session.tenantId);
    }),
});
