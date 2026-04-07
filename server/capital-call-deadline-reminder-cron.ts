/**
 * Feature AI: Capital Call Response Deadline Reminder Cron
 *
 * Nightly cron that emails investors who have not responded to a capital call
 * within a configurable lead-time window before the due date.
 * Lead-time is a tenant setting (capitalCallDeadlineReminderDays, default: 2).
 */

import cron from "node-cron";
import { getDb } from "./db";
import {
  tenants, tenantSettings,
  trancheCapitalCalls, trancheCapitalCallResponses, trancheInvestors,
  capitalCalls, capitalCallResponses, investors,
} from "../../drizzle/schema";
import { eq, and, inArray } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";
import {
  filterCallsNeedingReminder,
  buildDeadlineReminderDigest,
  buildInvestorDeadlineEmail,
  getCapitalCallLeadTimeDays,
} from "./services/capitalCallDeadlineReminderService";

// ─── Main runner ──────────────────────────────────────────────────────────────

export async function runCapitalCallDeadlineReminderCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[CapitalCallDeadlineReminder] DB not available, skipping.");
    return;
  }
  const activeTenants = await db
    .select({ id: tenants.id, name: tenants.name })
    .from(tenants)
    .where(eq(tenants.status, "active"));

  let totalEmailed = 0;

  for (const tenant of activeTenants) {
    try {
      // Load tenant settings for lead-time config
      const tsRows = await db
        .select({ settings: tenantSettings.settings })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenant.id))
        .limit(1);

      const settings = (tsRows[0]?.settings as Record<string, unknown> | null) ?? null;
      const leadTimeDays = getCapitalCallLeadTimeDays(settings);

      // Load open capital calls for this tenant
      const rawCalls = await db
        .select({
          id: trancheCapitalCalls.id,
          referenceCode: trancheCapitalCalls.referenceCode,
          dueDate: trancheCapitalCalls.dueDate,
          status: trancheCapitalCalls.status,
          amountCalled: trancheCapitalCalls.amountCalled,
          loanId: trancheCapitalCalls.loanId,
        })
        .from(trancheCapitalCalls)
        .where(
          and(
            eq(trancheCapitalCalls.tenantId, tenant.id),
          )
        );

      const callsInWindow = filterCallsNeedingReminder(
        rawCalls.map(c => ({
          id: c.id,
          referenceCode: c.referenceCode,
          dueDate: c.dueDate,
          status: c.status,
          amountCalled: Number(c.amountCalled),
          loanNumber: null,
        })),
        leadTimeDays
      );

      if (callsInWindow.length === 0) continue;

      for (const call of callsInWindow) {
        try {
          // Get all investors for this call's tranche
          const investors = await db
            .select({
              id: trancheInvestors.id,
              investorName: trancheInvestors.investorName,
              investorEmail: trancheInvestors.investorEmail,
              trancheId: trancheInvestors.trancheId,
            })
            .from(trancheInvestors)
            .where(
              and(
                eq(trancheInvestors.tenantId, tenant.id),
                eq(trancheInvestors.status, "active"),
              )
            );

          // Get response status for this call
          const responses = await db
            .select({ investorId: trancheCapitalCallResponses.investorId })
            .from(trancheCapitalCallResponses)
            .where(eq(trancheCapitalCallResponses.capitalCallId, call.id));

          const respondedIds = new Set(responses.map(r => r.investorId));

          const investorRows = investors.map(inv => ({
            id: inv.id,
            capitalCallId: call.id,
            investorName: inv.investorName,
            investorEmail: inv.investorEmail ?? null,
            hasResponded: respondedIds.has(inv.id),
          }));

          const digest = buildDeadlineReminderDigest(investorRows, call.referenceCode);

          if (digest.emailableCount === 0) continue;

          // Send reminder to each non-responding investor with an email
          const portalBaseUrl = process.env.VITE_FRONTEND_FORGE_API_URL
            ? process.env.VITE_FRONTEND_FORGE_API_URL.replace("/api", "")
            : "https://app.lendautomate.com";

          for (const investor of investorRows) {
            if (investor.hasResponded || !investor.investorEmail) continue;

            const portalUrl = `${portalBaseUrl}/fund-management/capital-calls?callId=${call.id}`;
            const email = buildInvestorDeadlineEmail({
              investorName: investor.investorName,
              referenceCode: call.referenceCode,
              dueDate: call.dueDate,
              amountCalled: call.amountCalled,
              loanNumber: call.loanNumber,
              portalUrl,
              lenderName: tenant.name ?? "Your Lender",
            });

            void sendEmail({
              to: investor.investorEmail,
              subject: email.subject,
              html: email.html,
            });

            totalEmailed++;
          }
        } catch (callErr) {
          console.error(`[CapitalCallDeadlineReminder] Error for call ${call.id}:`, callErr);
        }
      }
    } catch (tenantErr) {
      console.error(`[CapitalCallDeadlineReminder] Error for tenant ${tenant.id}:`, tenantErr);
    }
  }

  // ─── Fund Management capital_calls (second system) ──────────────────────────
  for (const tenant of activeTenants) {
    try {
      const tsRows = await db
        .select({ settings: tenantSettings.settings })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenant.id))
        .limit(1);
      const settings = (tsRows[0]?.settings as Record<string, unknown> | null) ?? null;
      const leadTimeDays = getCapitalCallLeadTimeDays(settings);

      const rawCalls = await db
        .select({
          id: capitalCalls.id,
          callNumber: capitalCalls.callNumber,
          dueDate: capitalCalls.dueDate,
          status: capitalCalls.status,
          amountCalled: capitalCalls.amountCalled,
          fundId: capitalCalls.fundId,
        })
        .from(capitalCalls)
        .where(and(eq(capitalCalls.tenantId, tenant.id)));

      const callsInWindow = filterCallsNeedingReminder(
        rawCalls.map(c => ({
          id: c.id,
          referenceCode: `CC-${c.callNumber}`,
          dueDate: c.dueDate,
          status: c.status,
          amountCalled: Number(c.amountCalled ?? 0),
          loanNumber: null,
        })),
        leadTimeDays
      );

      if (callsInWindow.length === 0) continue;

      const portalBaseUrl = process.env.VITE_FRONTEND_FORGE_API_URL
        ? process.env.VITE_FRONTEND_FORGE_API_URL.replace("/api", "")
        : "https://app.lendautomate.com";

      for (const call of callsInWindow) {
        try {
          // Get pending responses for this call (investors who haven't paid)
          const responses = await db
            .select({
              investorId: capitalCallResponses.investorId,
              status: capitalCallResponses.status,
              amountDue: capitalCallResponses.amountDue,
            })
            .from(capitalCallResponses)
            .where(eq(capitalCallResponses.capitalCallId, call.id));

          const pendingResponses = responses.filter(r => r.status === "pending" || r.status === "overdue");
          if (pendingResponses.length === 0) continue;

          const investorIds = pendingResponses.map(r => r.investorId);
          const investorRows = await db
            .select({ id: investors.id, name: investors.name, email: investors.email })
            .from(investors)
            .where(and(eq(investors.tenantId, tenant.id), inArray(investors.id, investorIds)));

          for (const inv of investorRows) {
            if (!inv.email) continue;
            const email = buildInvestorDeadlineEmail({
              investorName: inv.name,
              referenceCode: call.referenceCode,
              dueDate: call.dueDate,
              amountCalled: call.amountCalled,
              loanNumber: null,
              portalUrl: `${portalBaseUrl}/fund-management/capital-calls?callId=${call.id}`,
              lenderName: tenant.name ?? "Your Lender",
            });
            void sendEmail({ to: inv.email, subject: email.subject, html: email.html });
            totalEmailed++;
          }
        } catch (callErr) {
          console.error(`[CapitalCallDeadlineReminder][FundMgmt] Error for call ${call.id}:`, callErr);
        }
      }
    } catch (tenantErr) {
      console.error(`[CapitalCallDeadlineReminder][FundMgmt] Error for tenant ${tenant.id}:`, tenantErr);
    }
  }

  console.log(`[CapitalCallDeadlineReminder] Done — sent ${totalEmailed} reminder email(s) across ${activeTenants.length} tenant(s).`);
}

// ─── Cron schedule: nightly at 08:00 AM ──────────────────────────────────────

export function startCapitalCallDeadlineReminderCron(): void {
  cron.schedule("0 0 8 * * *", async () => {
    console.log(`[CapitalCallDeadlineReminder] Starting nightly scan at ${new Date().toISOString()}`);
    try {
      await runCapitalCallDeadlineReminderCron();
    } catch (err) {
      console.error("[CapitalCallDeadlineReminder] Fatal error:", err);
      void notifyOwner({
        title: "Capital Call Deadline Reminder Cron Failed",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });
  console.log("[CapitalCallDeadlineReminder] Scheduled — runs nightly at 08:00 AM.");
}
