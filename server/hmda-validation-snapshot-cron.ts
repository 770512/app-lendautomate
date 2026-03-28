/**
 * hmda-validation-snapshot-cron.ts
 *
 * Weekly job (every Monday at 07:00 AM) that writes a completeness snapshot
 * for every tenant that has at least one draft/submitted HMDA record in the
 * current filing year.  This ensures the sparkline on the Validation Report
 * tab fills in continuously even when no user opens the page that week.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { hmdaData, tenants, hmdaValidationSnapshots } from "../drizzle/schema";
import { eq, and, inArray, sql } from "drizzle-orm";

// ── Validation field list (mirrors larValidationReport) ──────────────────────
const REQUIRED_FIELDS = [
  "lei", "uli", "applicationDate", "loanType", "loanPurpose",
  "occupancyType", "loanAmount", "actionTaken", "actionTakenDate",
  "propertyState", "propertyCounty", "censusTract",
  "applicantEthnicity", "applicantRace", "applicantSex", "lienStatus",
];

function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string" && v.trim() === "") return true;
  return false;
}

function calcCompleteness(record: Record<string, unknown>): number {
  const filled = REQUIRED_FIELDS.filter(f => !isMissing(record[f])).length;
  return Math.round((filled / REQUIRED_FIELDS.length) * 100);
}

async function runHmdaValidationSnapshot() {
  const db = getDb();
  const filingYear = new Date().getFullYear();

  // Fetch all tenants
  const allTenants = await db.select({ id: tenants.id }).from(tenants);

  for (const tenant of allTenants) {
    try {
      const records = await db
        .select()
        .from(hmdaData)
        .where(
          and(
            eq(hmdaData.tenantId, tenant.id),
            eq(hmdaData.filingYear, filingYear),
            inArray(hmdaData.status, ["draft", "submitted"])
          )
        );

      if (records.length === 0) continue;

      const completenessValues = records.map(r => calcCompleteness(r as Record<string, unknown>));
      const avgCompleteness = Math.round(
        completenessValues.reduce((a, b) => a + b, 0) / completenessValues.length
      );
      const totalRecords = records.length;
      const invalidRecords = records.filter(r => {
        const pct = calcCompleteness(r as Record<string, unknown>);
        return pct < 100;
      }).length;

      // Upsert snapshot for this week (keyed by tenantId + filingYear + snappedAt week)
      await db.insert(hmdaValidationSnapshots).values({
        tenantId: tenant.id,
        filingYear,
        avgCompleteness,
        totalRecords,
        invalidRecords,
        snappedAt: new Date(),
      });

      console.log(`[HmdaSnapshot] tenant=${tenant.id} year=${filingYear} completeness=${avgCompleteness}% records=${totalRecords}`);
    } catch (err) {
      console.error(`[HmdaSnapshot] Error for tenant ${tenant.id}:`, err);
    }
  }
}

export function startHmdaValidationSnapshotCron() {
  // Every Monday at 07:00 AM
  cron.schedule("0 7 * * 1", async () => {
    console.log("[HmdaSnapshot] Running weekly validation snapshot cron...");
    try {
      await runHmdaValidationSnapshot();
      console.log("[HmdaSnapshot] Done.");
    } catch (err) {
      console.error("[HmdaSnapshot] Fatal error:", err);
    }
  });
  console.log("[HmdaSnapshot] Cron scheduled: every Monday at 07:00");
}
