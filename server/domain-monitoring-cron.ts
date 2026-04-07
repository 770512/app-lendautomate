/**
 * domain-monitoring-cron.ts
 *
 * Nightly job (02:30 AM) that rechecks every tenant's verified borrower-portal
 * custom domain by performing a DNS-over-HTTPS TXT lookup.
 *
 * If the expected TXT record is no longer present the domain is marked stale
 * (borrowerPortalCustomDomainVerified = false, borrowerPortalCustomDomainStaleAt = now).
 * If the record is still present the verifiedAt timestamp is refreshed.
 *
 * Results are logged to the console; no email is sent here — the
 * BorrowerPortalBranding page already surfaces the stale warning badge.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tenantSettings } from "../../drizzle/schema";
import { eq, and, isNotNull } from "drizzle-orm";

export interface DomainCheckResult {
  tenantId: number;
  domain: string;
  status: "verified" | "stale" | "inconclusive";
}

/**
 * Perform a single DNS-over-HTTPS TXT lookup for a custom domain.
 * Returns true if the expected TXT record is found, false if not, null if
 * the lookup itself failed (network error / timeout).
 */
export async function checkDomainTxtRecord(
  domain: string,
  expectedTxtRecord: string,
): Promise<boolean | null> {
  try {
    const url = `https://dns.google/resolve?name=_manus-verify.${domain}&type=TXT`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { Answer?: Array<{ data: string }> };
    const answers = json.Answer ?? [];
    return answers.some((a) => a.data.replace(/"/g, "").trim() === expectedTxtRecord);
  } catch {
    return null;
  }
}

/**
 * Check all verified custom domains across all tenants.
 * Returns a summary of results.
 */
export async function recheckAllCustomDomains(): Promise<{
  checked: number;
  verified: number;
  stale: number;
  inconclusive: number;
  results: DomainCheckResult[];
}> {
  const db = await getDb();
  if (!db) {
    console.warn("[DomainMonitorCron] Database unavailable, skipping run.");
    return { checked: 0, verified: 0, stale: 0, inconclusive: 0, results: [] };
  }

  // Fetch all tenants that have a verified custom domain with a TXT record
  const rows = await db
    .select({
      tenantId: tenantSettings.tenantId,
      customDomain: tenantSettings.borrowerPortalCustomDomain,
      txtRecord: tenantSettings.borrowerPortalCustomDomainTxtRecord,
    })
    .from(tenantSettings)
    .where(
      and(
        eq(tenantSettings.borrowerPortalCustomDomainVerified, true),
        isNotNull(tenantSettings.borrowerPortalCustomDomain),
        isNotNull(tenantSettings.borrowerPortalCustomDomainTxtRecord),
      ),
    );

  const results: DomainCheckResult[] = [];
  let verified = 0;
  let stale = 0;
  let inconclusive = 0;

  for (const row of rows) {
    if (!row.customDomain || !row.txtRecord) continue;

    const found = await checkDomainTxtRecord(row.customDomain, row.txtRecord);

    if (found === null) {
      // Network error — treat as inconclusive, leave current state unchanged
      inconclusive++;
      results.push({ tenantId: row.tenantId, domain: row.customDomain, status: "inconclusive" });
      console.log(`[DomainMonitorCron] Inconclusive check for ${row.customDomain} (tenant ${row.tenantId})`);
    } else if (found) {
      // TXT record still present — refresh verifiedAt
      await db
        .update(tenantSettings)
        .set({
          borrowerPortalCustomDomainVerified: true,
          borrowerPortalCustomDomainVerifiedAt: Date.now(),
          borrowerPortalCustomDomainStaleAt: null,
        })
        .where(eq(tenantSettings.tenantId, row.tenantId));
      verified++;
      results.push({ tenantId: row.tenantId, domain: row.customDomain, status: "verified" });
      console.log(`[DomainMonitorCron] ✓ ${row.customDomain} (tenant ${row.tenantId}) — TXT record confirmed`);
    } else {
      // TXT record missing — mark as stale
      await db
        .update(tenantSettings)
        .set({
          borrowerPortalCustomDomainVerified: false,
          borrowerPortalCustomDomainStaleAt: Date.now(),
        })
        .where(eq(tenantSettings.tenantId, row.tenantId));
      stale++;
      results.push({ tenantId: row.tenantId, domain: row.customDomain, status: "stale" });
      console.warn(`[DomainMonitorCron] ✗ ${row.customDomain} (tenant ${row.tenantId}) — TXT record missing, marked stale`);
    }
  }

  const summary = { checked: rows.length, verified, stale, inconclusive, results };
  console.log(
    `[DomainMonitorCron] Run complete — checked: ${rows.length}, verified: ${verified}, stale: ${stale}, inconclusive: ${inconclusive}`,
  );
  return summary;
}

/**
 * Start the nightly domain monitoring cron.
 * Runs at 02:30 AM every day.
 */
export function startDomainMonitoringCron(): void {
  cron.schedule("0 30 2 * * *", async () => {
    console.log("[DomainMonitorCron] Starting nightly custom domain recheck...");
    try {
      await recheckAllCustomDomains();
    } catch (err) {
      console.error("[DomainMonitorCron] Unhandled error:", err);
    }
  });
  console.log("[DomainMonitorCron] Scheduled — runs nightly at 02:30 AM");
}
