/**
 * hmda-user-digest-cron.ts  (Batch 64)
 *
 * Daily job (every day at 08:10 AM) that sends a personalised HMDA validation
 * PDF digest to each user who has opted in via hmdaEmailFrequency preference.
 *
 * - "daily"  → runs every day
 * - "weekly" → runs only on Mondays (day-of-week = 1)
 * - "off"    → skipped
 *
 * The email body is a compact HTML summary (no PDF attachment — the full PDF
 * is available on demand via the "Email Report" button in the UI).
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tenants, users, hmdaData, lenderNotificationDigestPrefs } from "../../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";

// ── Validation field map ──────────────────────────────────────────────────────
const VALIDATION_FIELDS: { field: string; label: string; severity: "error" | "warning" }[] = [
  { field: "lei",                label: "LEI",                  severity: "error" },
  { field: "uli",                label: "ULI",                  severity: "error" },
  { field: "applicationDate",    label: "Application Date",     severity: "error" },
  { field: "loanType",           label: "Loan Type",            severity: "error" },
  { field: "loanPurpose",        label: "Loan Purpose",         severity: "error" },
  { field: "occupancyType",      label: "Occupancy Type",       severity: "error" },
  { field: "loanAmount",         label: "Loan Amount",          severity: "error" },
  { field: "actionTaken",        label: "Action Taken",         severity: "error" },
  { field: "actionTakenDate",    label: "Action Taken Date",    severity: "error" },
  { field: "propertyState",      label: "Property State",       severity: "error" },
  { field: "propertyCounty",     label: "County",               severity: "error" },
  { field: "censusTract",        label: "Census Tract",         severity: "error" },
  { field: "applicantEthnicity", label: "Applicant Ethnicity",  severity: "error" },
  { field: "applicantRace",      label: "Applicant Race",       severity: "error" },
  { field: "applicantSex",       label: "Applicant Sex",        severity: "error" },
  { field: "lienStatus",         label: "Lien Status",          severity: "error" },
];

function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  return String(v).trim() === "";
}

function buildUserDigestHtml(opts: {
  userName: string;
  tenantName: string;
  filingYear: number;
  totalRecords: number;
  invalidRecords: number;
  completeness: number;
  topMissingFields: { field: string; count: number }[];
  frequency: "daily" | "weekly";
}): string {
  const { userName, tenantName, filingYear, totalRecords, invalidRecords, completeness, topMissingFields, frequency } = opts;
  const topFieldsHtml = topMissingFields.length > 0
    ? `<ul style="margin:8px 0;padding-left:20px;">${topMissingFields.slice(0, 5).map(f =>
        `<li><strong>${f.field}</strong> — missing in ${f.count} record${f.count !== 1 ? "s" : ""}</li>`
      ).join("")}</ul>`
    : "<p style='color:#16a34a;'>✓ No missing fields detected.</p>";

  const completenessColor = completeness >= 95 ? "#16a34a" : completeness >= 80 ? "#d97706" : "#dc2626";

  return `
<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1a1a1a;">
  <h2 style="color:#1e40af;margin-bottom:4px;">HMDA LAR Validation Update — ${filingYear}</h2>
  <p style="color:#6b7280;margin-top:0;">Hi ${userName}, here is your ${frequency} HMDA summary for ${tenantName}.</p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="padding:12px;background:#f3f4f6;border-radius:4px;text-align:center;width:33%;">
        <div style="font-size:28px;font-weight:700;">${totalRecords}</div>
        <div style="font-size:12px;color:#6b7280;">Total Records</div>
      </td>
      <td style="width:8px;"></td>
      <td style="padding:12px;background:#fef2f2;border-radius:4px;text-align:center;width:33%;">
        <div style="font-size:28px;font-weight:700;color:#dc2626;">${invalidRecords}</div>
        <div style="font-size:12px;color:#6b7280;">With Errors</div>
      </td>
      <td style="width:8px;"></td>
      <td style="padding:12px;background:#f0fdf4;border-radius:4px;text-align:center;width:33%;">
        <div style="font-size:28px;font-weight:700;color:${completenessColor};">${completeness}%</div>
        <div style="font-size:12px;color:#6b7280;">Completeness</div>
      </td>
    </tr>
  </table>
  <h3 style="margin-bottom:4px;">Top Missing Fields</h3>
  ${topFieldsHtml}
  <p style="color:#6b7280;font-size:13px;">
    Log in to LendAutomate and use the <strong>Validation Report</strong> tab to fix records with the inline Fix tool.
  </p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
  <p style="font-size:11px;color:#9ca3af;">
    You are receiving this because your HMDA email digest is set to <strong>${frequency}</strong>.
    You can change this in your Notification Preferences.
  </p>
</body>
</html>`;
}

// ── Main runner ───────────────────────────────────────────────────────────────
export async function runHmdaUserDigest(isMonday: boolean): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[HmdaUserDigest] DB unavailable");
    return;
  }
  const filingYear = new Date().getFullYear();

  // Load all opted-in users: daily always, weekly only on Mondays
  const prefs = await db
    .select({
      userId: lenderNotificationDigestPrefs.userId,
      tenantId: lenderNotificationDigestPrefs.tenantId,
      hmdaEmailFrequency: lenderNotificationDigestPrefs.hmdaEmailFrequency,
    })
    .from(lenderNotificationDigestPrefs)
    .where(
      isMonday
        ? sql`${lenderNotificationDigestPrefs.hmdaEmailFrequency} IN ('daily', 'weekly')`
        : sql`${lenderNotificationDigestPrefs.hmdaEmailFrequency} = 'daily'`
    );

  if (prefs.length === 0) {
    console.log("[HmdaUserDigest] No opted-in users, skipping");
    return;
  }

  let sent = 0;
  let skipped = 0;

  for (const pref of prefs) {
    try {
      // Load user info
      const userRows = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(eq(users.id, pref.userId))
        .limit(1);
      const user = userRows[0];
      if (!user?.email) { skipped++; continue; }

      // Load tenant name
      const tenantRows = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, pref.tenantId))
        .limit(1);
      const tenantName = tenantRows[0]?.name ?? "Your Organization";

      // Load HMDA records for this tenant/year
      const rows = await db
        .select()
        .from(hmdaData)
        .where(
          and(
            eq(hmdaData.tenantId, pref.tenantId),
            eq(hmdaData.filingYear, filingYear),
            sql`${hmdaData.status} IN ('draft', 'submitted')`,
          ),
        );

      if (rows.length === 0) { skipped++; continue; }

      // Validate records
      const validated = rows.map(row => {
        const r = row as Record<string, unknown>;
        const errors: string[] = [];
        for (const { field, label, severity } of VALIDATION_FIELDS) {
          if (severity === "error" && isMissing(r[field])) errors.push(label);
        }
        return { errorCount: errors.length, errors, isValid: errors.length === 0 };
      });

      const invalidCount = validated.filter(r => !r.isValid).length;
      const totalFilled = validated.reduce((sum, r) => {
        return sum + (VALIDATION_FIELDS.filter(f => f.severity === "error").length - r.errorCount);
      }, 0);
      const maxFilled = VALIDATION_FIELDS.filter(f => f.severity === "error").length * rows.length;
      const completeness = maxFilled > 0 ? Math.round((totalFilled / maxFilled) * 100) : 100;

      // Top missing fields
      const fieldCounts: Record<string, number> = {};
      for (const rec of validated) {
        for (const f of rec.errors) {
          fieldCounts[f] = (fieldCounts[f] ?? 0) + 1;
        }
      }
      const topMissingFields = Object.entries(fieldCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([field, count]) => ({ field, count }));

      const frequency = pref.hmdaEmailFrequency as "daily" | "weekly";
      const html = buildUserDigestHtml({
        userName: user.name ?? "Team Member",
        tenantName,
        filingYear,
        totalRecords: rows.length,
        invalidRecords: invalidCount,
        completeness,
        topMissingFields,
        frequency,
      });

      await sendEmail({
        to: user.email,
        subject: `[LendAutomate] Your HMDA LAR ${frequency} update — ${filingYear}`,
        html,
      });

      console.log(`[HmdaUserDigest] Sent to ${user.email} (userId=${pref.userId}, freq=${frequency})`);
      sent++;
    } catch (err) {
      console.error(`[HmdaUserDigest] Error for userId=${pref.userId}:`, err);
      skipped++;
    }
  }

  console.log(`[HmdaUserDigest] Done — ${sent} sent, ${skipped} skipped`);
}

// ── Cron registration ─────────────────────────────────────────────────────────
export function startHmdaUserDigestCron(): void {
  // Every day at 08:10 AM (staggered from other crons)
  cron.schedule("0 10 8 * * *", async () => {
    const now = new Date();
    const isMonday = now.getDay() === 1;
    console.log(`[HmdaUserDigest] Starting daily run at ${now.toISOString()} (isMonday=${isMonday})`);
    try {
      await runHmdaUserDigest(isMonday);
    } catch (err) {
      console.error("[HmdaUserDigest] Fatal error:", err);
      void notifyOwner({
        title: "HMDA User Digest Cron Failed",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });
  console.log("[HmdaUserDigest] Cron registered — runs every day at 08:10 AM");
}
