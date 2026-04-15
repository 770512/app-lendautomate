/**
 * globalSearch router
 *
 * Single procedure that searches across Loans, Deals, and Leads in parallel
 * and returns a unified result list for the Command Palette.
 */

import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { loans, deals, leads } from "../../drizzle/schema";
import { and, eq, like, or } from "drizzle-orm";

export const globalSearchRouter = router({
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().min(1).max(100),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) return { results: [] };
      const tenantId = ctx.user.tenantId!;
      const q = `%${input.query}%`;
      const db = await getDb();
      if (!db) return { results: [] };

      const [loanRows, dealRows, leadRows] = await Promise.all([
        // Loans — search by loan number or borrower name
        db
          .select({
            id: loans.id,
            loanNumber: loans.loanNumber,
            borrowerFirstName: loans.borrowerFirstName,
            borrowerLastName: loans.borrowerLastName,
            status: loans.status,
            currentPrincipal: loans.currentPrincipal,
          })
          .from(loans)
          .where(
            and(
              eq(loans.tenantId, tenantId),
              or(
                like(loans.loanNumber, q),
                like(loans.borrowerFirstName, q),
                like(loans.borrowerLastName, q),
                like(loans.borrowerEmail, q)
              )
            )
          )
          .limit(8),

        // Deals — search by loan number or borrower name
        db
          .select({
            id: deals.id,
            loanNumber: deals.loanNumber,
            borrowerFirstName: deals.borrowerFirstName,
            borrowerLastName: deals.borrowerLastName,
            stage: deals.stage,
            loanAmount: deals.loanAmount,
          })
          .from(deals)
          .where(
            and(
              eq(deals.tenantId, tenantId),
              or(
                like(deals.loanNumber, q),
                like(deals.borrowerFirstName, q),
                like(deals.borrowerLastName, q),
                like(deals.borrowerEmail, q)
              )
            )
          )
          .limit(8),

        // Leads — search by name, email, or company
        db
          .select({
            id: leads.id,
            firstName: leads.firstName,
            lastName: leads.lastName,
            email: leads.email,
            companyName: leads.companyName,
            status: leads.status,
          })
          .from(leads)
          .where(
            and(
              eq(leads.tenantId, tenantId),
              or(
                like(leads.firstName, q),
                like(leads.lastName, q),
                like(leads.email, q),
                like(leads.companyName, q)
              )
            )
          )
          .limit(6),
      ]);

      const results: Array<{
        type: "loan" | "deal" | "lead";
        id: number;
        title: string;
        subtitle: string;
        href: string;
        badge?: string;
      }> = [
        ...loanRows.map(l => ({
          type: "loan" as const,
          id: l.id,
          title: `${l.borrowerFirstName} ${l.borrowerLastName}`.trim(),
          subtitle: l.loanNumber,
          href: `/loans/${l.id}`,
          badge: l.status ?? undefined,
        })),
        ...dealRows.map(d => ({
          type: "deal" as const,
          id: d.id,
          title: `${d.borrowerFirstName} ${d.borrowerLastName}`.trim(),
          subtitle: d.loanNumber ?? `Deal #${d.id}`,
          href: `/deals/${d.id}`,
          badge: d.stage ?? undefined,
        })),
        ...leadRows.map(l => ({
          type: "lead" as const,
          id: l.id,
          title: `${l.firstName} ${l.lastName}`.trim(),
          subtitle: l.email ?? l.companyName ?? `Lead #${l.id}`,
          href: `/leads`,
          badge: l.status ?? undefined,
        })),
      ];

      return { results };
    }),
});
