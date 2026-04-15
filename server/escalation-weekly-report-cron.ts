/**
 * Escalation Weekly Report Cron
 *
 * Runs every Monday at 08:02 AM (staggered from other hourly crons).
 * For each tenant:
 *  1. Load all active collection cases with their strategies
 *  2. Run the dry-run escalation engine (no DB writes)
 *  3. Build the HTML + plain-text report
 *  4. Email all admin users of that tenant
 */
import cron from "node-cron";
import { getDb, requireDb } from "./db";
import {
  tenants,
  users,
  loans,
  collectionCases,
  collectionStrategies,
} from "../drizzle/schema";
import { eq, and, inArray } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";
import {
  runEscalationDryRun,
  type DryRunCaseInput,
  type DryRunResult,
} from "./services/escalationDryRunService";
import {
  buildReportSummary,
  buildReportHtml,
  buildReportText,
  formatReportSubject,
  type EscalationPreviewItem,
} from "./services/escalationWeeklyReportService";

// ── Cron schedule: every Monday at 08:02 AM ──────────────────────────────────
export function startEscalationWeeklyReportCron(): void {
  cron.schedule("0 2 8 * * 1", async () => {
    console.log("[EscalationWeeklyReport] Starting weekly escalation report run...");
    try {
      await runEscalationWeeklyReport();
    } catch (err) {
      console.error("[EscalationWeeklyReport] Fatal error:", err);
      void notifyOwner({
        title: "Escalation Weekly Report Cron Failed",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });
  console.log("[EscalationWeeklyReport] Cron registered — runs every Monday at 08:02 AM");
}

// ── Main runner ───────────────────────────────────────────────────────────────

async function runEscalationWeeklyReport(): Promise<void> {
  const db = await requireDb() as any;
  const reportDate = new Date();

  // 1. Load all active tenants
  const activeTenants = await db
    .select({ id: tenants.id, name: tenants.name })
    .from(tenants)
    .where(eq(tenants.status, "active"));

  let totalReportsSent = 0;

  for (const tenant of activeTenants) {
    try {
      await runReportForTenant(db, tenant.id, tenant.name, reportDate);
      totalReportsSent++;
    } catch (err) {
      console.error(`[EscalationWeeklyReport] Error for tenant ${tenant.id}:`, err);
    }
  }

  console.log(`[EscalationWeeklyReport] Done — sent ${totalReportsSent} reports`);
  void notifyOwner({
    title: "Escalation Weekly Report Sent",
    content: `Weekly escalation risk reports sent to ${totalReportsSent} tenant(s).`,
  });
}

// ── Per-tenant runner ─────────────────────────────────────────────────────────

async function runReportForTenant(
  db: ReturnType<typeof getDb>,
  tenantId: number,
  tenantName: string,
  reportDate: Date,
): Promise<void> {
  // 1. Load all open collection cases for this tenant
  const openCases = await db
    .select({
      caseId: collectionCases.id,
      loanId: collectionCases.loanId,
      strategyId: collectionCases.strategyId,
      dpd: collectionCases.currentDpd,
      stage: collectionCases.currentStage,
      lastEscalatedAt: collectionCases.lastEscalatedAt,
    })
    .from(collectionCases)
    .where(
      and(
        eq(collectionCases.tenantId, tenantId),
        eq(collectionCases.status, "open"),
      ),
    );

  if (openCases.length === 0) {
    console.log(`[EscalationWeeklyReport] Tenant ${tenantId}: no open cases, skipping`);
    return;
  }

  // 2. Load strategies for these cases
  const strategyIds = [...new Set(openCases.map((c: any) => c.strategyId).filter(Boolean))] as number[];
  const strategies = strategyIds.length > 0
    ? await db
        .select({
          id: collectionStrategies.id,
          name: collectionStrategies.name,
          posEscalationEnabled: collectionStrategies.posEscalationEnabled,
          posEscalationDpd: collectionStrategies.posEscalationDpd,
        })
        .from(collectionStrategies)
        .where(inArray(collectionStrategies.id, strategyIds))
    : [];

  const strategyMap = new Map(strategies.map((s: any) => [s.id, s]));

  // 3. Load loan numbers and borrower names
  const loanIds = [...new Set(openCases.map((c: any) => c.loanId))];
  const loanDetails = loanIds.length > 0
    ? await db
        .select({
          id: loans.id,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
        })
        .from(loans)
        .where(inArray(loans.id, loanIds))
    : [];

  const loanMap = new Map(loanDetails.map((l: any) => [l.id, {
    ...l,
    borrowerName: `${l.borrowerFirstName} ${l.borrowerLastName}`.trim(),
  }]));

  // 4. Build dry-run inputs
  const dryRunInputs: DryRunCaseInput[] = openCases
    .filter((c: any) => c.strategyId && strategyMap.has(c.strategyId!))
    .map((c: any) => {
      const strategy = strategyMap.get(c.strategyId!)!;
      const loan = loanMap.get(c.loanId);
      return {
        caseId: c.caseId,
        loanId: c.loanId,
        loanNumber: loan?.loanNumber ?? `LOAN-${c.loanId}`,
        borrowerName: loan?.borrowerName ?? "Unknown",
        currentDpd: c.dpd ?? 0,
        currentStage: c.stage ?? "soft_collections",
        strategyId: c.strategyId!,
        strategyName: strategy.name,
        posEscalationEnabled: strategy.posEscalationEnabled ?? false,
        posEscalationDpdThreshold: strategy.posEscalationDpd ?? 90,
        lastEscalatedAt: c.lastEscalatedAt ?? null,
        posAlreadyOpen: false, // simplified — we don't check existing POS cases here
      };
    });

  // 5. Run the dry-run engine
  const preview: DryRunResult[] = runEscalationDryRun(dryRunInputs);

  // 6. Build report items with loan details
  const reportItems: EscalationPreviewItem[] = preview.map(p => {
    const strategy = strategyMap.get(p.strategyId);
    return {
      caseId: p.caseId,
      loanId: p.loanId,
      loanNumber: p.loanNumber,
      borrowerName: p.borrowerName,
      dpd: p.currentDpd,
      threshold: (p.posEscalationDpdThreshold as number | null) ?? 90,
      strategyName: strategy?.name ?? "Default Strategy",
      currentStage: p.currentStage,
      wouldEscalate: p.wouldEscalate,
      daysUntilEscalation: Math.max(0, ((p.posEscalationDpdThreshold as number | null) ?? 90) - p.currentDpd),
    };
  });

  // 7. Build summary
  const summary = buildReportSummary(reportItems, reportDate);

  // Skip sending if nothing at risk (all low risk, no escalations)
  const atRiskCount = summary.wouldEscalateCount + summary.highRiskCount + summary.mediumRiskCount;
  if (atRiskCount === 0) {
    console.log(`[EscalationWeeklyReport] Tenant ${tenantId}: no at-risk loans, skipping email`);
    return;
  }

  // 8. Load admin emails for this tenant
  const adminUsers = await db
    .select({ email: users.email, name: users.name })
    .from(users)
    .where(
      and(
        eq(users.tenantId, tenantId),
        eq(users.role, "admin"),
      ),
    );

  if (adminUsers.length === 0) {
    console.log(`[EscalationWeeklyReport] Tenant ${tenantId}: no admin users found, skipping`);
    return;
  }

  // 9. Build and send the report
  const subject = formatReportSubject({ atRiskCount, tenantName, reportDate });
  const html = buildReportHtml({ items: reportItems, summary, tenantName, reportDate });
  const text = buildReportText({ items: reportItems, summary, tenantName, reportDate });

  for (const admin of adminUsers) {
    if (!admin.email) continue;
    try {
      await sendEmail({
        to: admin.email,
        subject,
        html,
      });
      console.log(`[EscalationWeeklyReport] Sent to ${admin.email} for tenant ${tenantId}`);
    } catch (err) {
      console.error(`[EscalationWeeklyReport] Failed to send to ${admin.email}:`, err);
    }
  }

  console.log(
    `[EscalationWeeklyReport] Tenant ${tenantId} (${tenantName}): ` +
    `${atRiskCount} at-risk loans, ${adminUsers.length} admin(s) notified`,
  );
}
