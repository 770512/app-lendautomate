/**
 * hmda-validation-snapshot-cron.ts
 *
 * Weekly job (every Monday at 07:00 AM) that writes a completeness snapshot
 * for every tenant that has at least one draft/submitted HMDA record in the
 * current filing year.  This ensures the sparkline on the Validation Report
 * tab fills in continuously even when no user opens the page that week.
 */
import cron from "node-cron";
import { getDb, requireDb } from "./db";
import { hmdaData, tenants, hmdaValidationSnapshots, tenantSettings } from "../drizzle/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { users } from "../drizzle/schema";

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
  const db = await requireDb();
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
      // ── Goal-drop alert (Batch 60) ─────────────────────────────────────────
      try {
        const settingsRows = await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenant.id)).limit(1);
        const goal: number = (settingsRows[0] as any)?.hmdaCompletenessGoal ?? 95;
        if (avgCompleteness < goal) {
          // Fetch admin users for this tenant
          const adminUsers = await db.select({ email: users.email, name: users.name })
            .from(users)
            .where(and(eq(users.tenantId, tenant.id), eq(users.role, "admin")));
          for (const admin of adminUsers) {
            if (!admin.email) continue;
            await sendEmail({
              to: admin.email,
              subject: `⚠️ HMDA Completeness Below Goal — ${avgCompleteness}% (Goal: ${goal}%)`,
              html: `<p>Hi ${admin.name ?? "Admin"},</p>
<p>This week's HMDA LAR completeness for filing year <strong>${filingYear}</strong> is <strong>${avgCompleteness}%</strong>, which is below your configured goal of <strong>${goal}%</strong>.</p>
<p><strong>${invalidRecords}</strong> of <strong>${totalRecords}</strong> records have validation errors. Please log in and review the <em>Validation Report</em> tab to identify and fix the gaps before your filing deadline.</p>
<p>— Mortgage Automator</p>`,
            });
          }
          console.log(`[HmdaSnapshot] Goal-drop alert sent for tenant=${tenant.id} (${avgCompleteness}% < ${goal}%)`);
        }
      } catch (alertErr) {
        console.error(`[HmdaSnapshot] Goal-drop alert error for tenant ${tenant.id}:`, alertErr);
      }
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
