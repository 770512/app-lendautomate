/**
 * Pending Deals Digest & Maturity Alert Cron
 *
 * Two jobs run from this module:
 *
 * 1. Pending Deals Digest (configurable per-tenant)
 *    - Checks each tenant's digestEnabled / digestHour / digestStages settings
 *    - Fires a platform-owner notification at the tenant's configured hour (Mon–Fri)
 *    - Defaults: enabled=true, hour=8, stages=[underwriting, approved, conditional_approval]
 *
 * 2. Borrower Maturity Notice (daily at 07:00)
 *    - Finds loans entering the Critical tier (≤7 days to maturity) that have not yet
 *      received a maturity notice (tracked via a simple in-memory set per process restart;
 *      for production, a DB flag would be preferred)
 *    - Logs the notice via notifyOwner so the servicer can follow up with the borrower
 */
import cron from "node-cron";
import { getDb } from "./db";
import { deals, tenants, tenantSettings, loans } from "../drizzle/schema";
import { eq, and, sql, lte, gte } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

// ── Default stages ────────────────────────────────────────────────────────────
const DEFAULT_DIGEST_STAGES = ["underwriting", "approved", "conditional_approval"];

// ── In-memory set to avoid duplicate maturity notices within a process lifetime ──
const notifiedLoanIds = new Set<number>();

// ─────────────────────────────────────────────────────────────────────────────
// PENDING DEALS DIGEST
// ─────────────────────────────────────────────────────────────────────────────

export interface TenantDigestResult {
  tenantId: number;
  tenantName: string;
  totalPending: number;
  byStage: { stage: string; count: number }[];
}

/** Build the digest for a single tenant using its configured stages. */
export async function buildTenantDigest(
  tenantId: number,
  stages: string[] = DEFAULT_DIGEST_STAGES
): Promise<TenantDigestResult | null> {
  const db = await getDb();
  if (!db) return null;

  const stageList = stages.map((s) => `'${s}'`).join(", ");
  const rows = await db
    .select({
      stage: deals.stage,
      count: sql<string>`count(*)`,
    })
    .from(deals)
    .where(
      and(
        eq(deals.tenantId, tenantId),
        sql`${deals.stage} IN (${sql.raw(stageList)})`
      )
    )
    .groupBy(deals.stage);

  const byStage = rows.map((r) => ({ stage: r.stage, count: Number(r.count) }));
  const totalPending = byStage.reduce((s, r) => s + r.count, 0);
  if (totalPending === 0) return null;

  const [tenant] = await db
    .select({ name: tenants.name })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  return {
    tenantId,
    tenantName: tenant?.name ?? `Tenant #${tenantId}`,
    totalPending,
    byStage,
  };
}

/** Run the digest for tenants whose configured digestHour matches the current hour. */
export async function runPendingDealsDigestForHour(currentHour: number): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[PendingDealsDigest] Database unavailable, skipping.");
    return;
  }

  // Get all tenant settings
  const allSettings = await db
    .select({
      tenantId: tenantSettings.tenantId,
      digestEnabled: tenantSettings.digestEnabled,
      digestHour: tenantSettings.digestHour,
      digestStages: tenantSettings.digestStages,
    })
    .from(tenantSettings);

  // Also get tenants that have no settings row (use defaults)
  const allTenants = await db.select({ id: tenants.id }).from(tenants);
  const settingsMap = new Map(allSettings.map((s) => [s.tenantId, s]));

  const results: TenantDigestResult[] = [];

  for (const tenant of allTenants) {
    const cfg = settingsMap.get(tenant.id);
    const enabled = cfg?.digestEnabled ?? true;
    const hour = cfg?.digestHour ?? 8;
    const stages = (cfg?.digestStages as string[] | null) ?? DEFAULT_DIGEST_STAGES;

    if (!enabled || hour !== currentHour) continue;

    try {
      const digest = await buildTenantDigest(tenant.id, stages);
      if (digest) results.push(digest);
    } catch (err: any) {
      console.error(`[PendingDealsDigest] Error for tenant ${tenant.id}:`, err?.message);
    }
  }

  if (results.length === 0) {
    console.log(`[PendingDealsDigest] Hour ${currentHour}: No pending deals for any tenant scheduled at this hour.`);
    return;
  }

  const totalAcrossAll = results.reduce((s, r) => s + r.totalPending, 0);

  const lines: string[] = [
    `Good morning! Here is your daily pending deals digest for ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.`,
    "",
    `**${totalAcrossAll} deal${totalAcrossAll !== 1 ? "s" : ""} are awaiting action across ${results.length} tenant${results.length !== 1 ? "s" : ""}.**`,
    "",
  ];

  for (const r of results) {
    lines.push(`**${r.tenantName}** — ${r.totalPending} pending:`);
    for (const s of r.byStage) {
      const label = s.stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      lines.push(`  • ${label}: ${s.count}`);
    }
    lines.push("");
  }

  lines.push("Log in to review and advance these deals before they stall.");

  try {
    await notifyOwner({
      title: `Daily Digest: ${totalAcrossAll} Pending Deal${totalAcrossAll !== 1 ? "s" : ""} Need Attention`,
      content: lines.join("\n"),
    });
    console.log(`[PendingDealsDigest] Notification sent — ${totalAcrossAll} pending deals across ${results.length} tenants.`);
  } catch (err: any) {
    console.error("[PendingDealsDigest] Failed to send notification:", err?.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// BORROWER MATURITY NOTICE (Critical tier: ≤7 days)
// ─────────────────────────────────────────────────────────────────────────────

export async function runBorrowerMaturityNotices(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const now = new Date();
  const cutoff = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days ahead

  const criticalLoans = await db
    .select({
      id: loans.id,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      borrowerEmail: loans.borrowerEmail,
      maturityDate: loans.maturityDate,
      currentPrincipal: loans.currentPrincipal,
      tenantId: loans.tenantId,
    })
    .from(loans)
    .where(
      and(
        sql`${loans.status} IN ('active', 'delinquent')`,
        gte(loans.maturityDate, now),
        lte(loans.maturityDate, cutoff)
      )
    );

  let notified = 0;
  for (const loan of criticalLoans) {
    if (notifiedLoanIds.has(loan.id)) continue; // already notified this process run

    const daysLeft = Math.ceil((new Date(loan.maturityDate).getTime() - now.getTime()) / 86_400_000);
    const borrowerName = `${loan.borrowerFirstName} ${loan.borrowerLastName}`;
    const principal = parseFloat(loan.currentPrincipal ?? "0");
    const fmtPrincipal = "$" + principal.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    const fmtDate = new Date(loan.maturityDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

    try {
      await notifyOwner({
        title: `⚠️ Maturity Notice Required — ${loan.loanNumber} (${daysLeft} day${daysLeft !== 1 ? "s" : ""})`,
        content: [
          `Loan **${loan.loanNumber}** for borrower **${borrowerName}** matures in **${daysLeft} day${daysLeft !== 1 ? "s" : ""}** on ${fmtDate}.`,
          "",
          `Outstanding principal: **${fmtPrincipal}**`,
          loan.borrowerEmail ? `Borrower email on file: ${loan.borrowerEmail}` : "⚠️ No borrower email on file — contact manually.",
          "",
          "Please contact the borrower immediately to discuss payoff, refinance, or extension options.",
        ].join("\n"),
      });
      notifiedLoanIds.add(loan.id);
      notified++;
    } catch (err: any) {
      console.error(`[MaturityNotice] Failed to notify for loan ${loan.id}:`, err?.message);
    }
  }

  if (notified > 0) {
    console.log(`[MaturityNotice] Sent ${notified} maturity notice${notified !== 1 ? "s" : ""} for Critical tier loans.`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CRON REGISTRATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Starts two cron jobs:
 * - Digest checker: runs every hour on weekdays, fires digests for tenants
 *   whose configured digestHour matches the current hour.
 * - Maturity notice: runs daily at 07:00 to catch Critical tier loans.
 */
export function startPendingDealsDigestCron(): void {
  // Run every hour Mon–Fri to check which tenants are due for their digest
  cron.schedule("0 0 * * * 1-5", async () => {
    const hour = new Date().getHours();
    console.log(`[PendingDealsDigest] Hourly check at hour ${hour}`);
    try {
      await runPendingDealsDigestForHour(hour);
    } catch (err: any) {
      console.error("[PendingDealsDigest] Unhandled error:", err?.message);
    }
  });

  // Maturity notice: daily at 07:00 every day
  cron.schedule("0 0 7 * * *", async () => {
    console.log(`[MaturityNotice] Running Critical tier maturity notice check at ${new Date().toISOString()}`);
    try {
      await runBorrowerMaturityNotices();
    } catch (err: any) {
      console.error("[MaturityNotice] Unhandled error:", err?.message);
    }
  });

  console.log("[PendingDealsDigest] Scheduled — hourly weekday digest check + daily 07:00 maturity notice.");
}
