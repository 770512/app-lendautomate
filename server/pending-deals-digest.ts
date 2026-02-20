/**
 * Pending Deals Digest Cron
 * Runs every weekday morning at 08:00 (server time).
 * For each tenant, it counts deals in actionable stages
 * (underwriting, approved, conditional_approval) and sends a
 * summary notification to the platform owner so nothing stalls
 * in the pipeline over a weekend.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { deals, tenants } from "../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

const PENDING_STAGES = ["underwriting", "approved", "conditional_approval"] as const;

export interface TenantDigestResult {
  tenantId: number;
  tenantName: string;
  totalPending: number;
  byStage: { stage: string; count: number }[];
}

/** Build the digest for a single tenant. Returns null if nothing is pending. */
export async function buildTenantDigest(tenantId: number): Promise<TenantDigestResult | null> {
  const db = await getDb();
  if (!db) return null;

  const rows = await db
    .select({
      stage: deals.stage,
      count: sql<string>`count(*)`,
    })
    .from(deals)
    .where(
      and(
        eq(deals.tenantId, tenantId),
        sql`${deals.stage} IN ('underwriting', 'approved', 'conditional_approval')`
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

/** Run the digest across all tenants and fire a single owner notification. */
export async function runPendingDealsDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[PendingDealsDigest] Database unavailable, skipping.");
    return;
  }

  const allTenants = await db.select({ id: tenants.id }).from(tenants);
  const results: TenantDigestResult[] = [];

  for (const tenant of allTenants) {
    try {
      const digest = await buildTenantDigest(tenant.id);
      if (digest) results.push(digest);
    } catch (err: any) {
      console.error(`[PendingDealsDigest] Error for tenant ${tenant.id}:`, err?.message);
    }
  }

  if (results.length === 0) {
    console.log("[PendingDealsDigest] No pending deals across any tenant — skipping notification.");
    return;
  }

  const totalAcrossAll = results.reduce((s, r) => s + r.totalPending, 0);

  // Build a readable summary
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

/** Schedule the digest to run every weekday at 08:00 server time. */
export function startPendingDealsDigestCron(): void {
  // "0 0 8 * * 1-5" = Monday–Friday at 08:00:00
  cron.schedule("0 0 8 * * 1-5", async () => {
    console.log(`[PendingDealsDigest] Starting daily digest at ${new Date().toISOString()}`);
    try {
      await runPendingDealsDigest();
    } catch (err: any) {
      console.error("[PendingDealsDigest] Unhandled error:", err?.message);
    }
  });
  console.log("[PendingDealsDigest] Scheduled — runs weekdays at 08:00.");
}
