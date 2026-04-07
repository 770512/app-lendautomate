/**
 * hmda-validation-digest-cron.ts
 *
 * Weekly job (every Monday at 08:05 AM) that emails each tenant's admin users
 * a CSV summary of outstanding HMDA LAR field gaps for the current filing year.
 *
 * Only runs if the tenant has at least one draft or submitted record with errors.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tenants, users, hmdaData } from "../../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";

// ── Validation field map (mirrors larValidationReport procedure) ──────────────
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
  { field: "constructionMethod", label: "Construction Method",  severity: "warning" },
  { field: "propertyValue",      label: "Property Value",       severity: "warning" },
  { field: "totalUnits",         label: "Total Units",          severity: "warning" },
  { field: "hoepaStatus",        label: "HOEPA Status",         severity: "warning" },
];

function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  return String(v).trim() === "";
}

// ── CSV builder ───────────────────────────────────────────────────────────────
function buildCsvAttachment(
  records: Array<{
    id: number;
    uli: string | null;
    status: string;
    completeness: number;
    errorCount: number;
    warningCount: number;
    errors: string[];
    warnings: string[];
  }>,
): string {
  const header = [
    "Record ID",
    "ULI",
    "Status",
    "Completeness %",
    "Error Count",
    "Warning Count",
    "Missing Fields (Errors)",
    "Missing Fields (Warnings)",
  ];
  const rows = records.map(r => [
    r.id,
    r.uli ?? "",
    r.status,
    r.completeness,
    r.errorCount,
    r.warningCount,
    r.errors.join(" | "),
    r.warnings.join(" | "),
  ]);
  return [header, ...rows]
    .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

// ── HTML email body ───────────────────────────────────────────────────────────
function buildDigestHtml(opts: {
  tenantName: string;
  filingYear: number;
  totalRecords: number;
  invalidRecords: number;
  totalErrors: number;
  topMissingFields: { field: string; count: number }[];
}): string {
  const { tenantName, filingYear, totalRecords, invalidRecords, totalErrors, topMissingFields } = opts;
  const topFieldsHtml = topMissingFields.length > 0
    ? `<ul style="margin:8px 0;padding-left:20px;">${topMissingFields.map(f =>
        `<li><strong>${f.field}</strong> — missing in ${f.count} record${f.count !== 1 ? "s" : ""}</li>`
      ).join("")}</ul>`
    : "<p>No missing fields detected.</p>";
  return `
<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;color:#1a1a1a;">
  <h2 style="color:#1e40af;margin-bottom:4px;">HMDA LAR Validation Digest — ${filingYear}</h2>
  <p style="color:#6b7280;margin-top:0;">${tenantName} &bull; Weekly Summary</p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="padding:8px 12px;background:#f3f4f6;border-radius:4px;text-align:center;">
        <div style="font-size:24px;font-weight:700;">${totalRecords}</div>
        <div style="font-size:12px;color:#6b7280;">Total Records</div>
      </td>
      <td style="padding:8px 12px;background:#fef2f2;border-radius:4px;text-align:center;">
        <div style="font-size:24px;font-weight:700;color:#dc2626;">${invalidRecords}</div>
        <div style="font-size:12px;color:#6b7280;">With Errors</div>
      </td>
      <td style="padding:8px 12px;background:#fffbeb;border-radius:4px;text-align:center;">
        <div style="font-size:24px;font-weight:700;color:#d97706;">${totalErrors}</div>
        <div style="font-size:12px;color:#6b7280;">Total Field Gaps</div>
      </td>
    </tr>
  </table>
  <h3 style="margin-bottom:4px;">Most Common Missing Fields</h3>
  ${topFieldsHtml}
  <p style="color:#6b7280;font-size:13px;">
    A detailed CSV of all records with field gaps is attached. Log in to LendAutomate to fix records
    using the <strong>Validation Report</strong> tab on the HMDA LAR page.
  </p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
  <p style="font-size:11px;color:#9ca3af;">
    This digest is sent weekly every Monday. It covers draft and submitted records for the ${filingYear} filing year.
  </p>
</body>
</html>`;
}

// ── Main runner ───────────────────────────────────────────────────────────────
async function runHmdaValidationDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[HmdaValidationDigest] DB unavailable");
    return;
  }
  const filingYear = new Date().getFullYear();

  // 1. Load all active tenants
  const activeTenants = await db
    .select({ id: tenants.id, name: tenants.name })
    .from(tenants)
    .where(eq(tenants.status, "active"));

  let digestsSent = 0;
  let digestsSkipped = 0;

  for (const tenant of activeTenants) {
    try {
      // 2. Load draft + submitted records for this tenant/year
      const rows = await db
        .select()
        .from(hmdaData)
        .where(
          and(
            eq(hmdaData.tenantId, tenant.id),
            eq(hmdaData.filingYear, filingYear),
            sql`${hmdaData.status} IN ('draft', 'submitted')`,
          ),
        );

      if (rows.length === 0) {
        digestsSkipped++;
        continue;
      }

      // 3. Validate each record
      const validated = rows.map(row => {
        const r = row as Record<string, unknown>;
        const errors: string[] = [];
        const warnings: string[] = [];
        for (const { field, label, severity } of VALIDATION_FIELDS) {
          if (isMissing(r[field])) {
            if (severity === "error") errors.push(label);
            else warnings.push(label);
          }
        }
        return {
          id: row.id,
          uli: (row.uli as string | null) ?? null,
          status: row.status,
          completeness: (row.completeness as number) ?? 0,
          errorCount: errors.length,
          warningCount: warnings.length,
          errors,
          warnings,
          isValid: errors.length === 0,
        };
      });

      const invalidRecords = validated.filter(r => !r.isValid);
      if (invalidRecords.length === 0) {
        digestsSkipped++;
        continue; // All clean — no need to send
      }

      // 4. Compute top missing fields
      const fieldCounts: Record<string, number> = {};
      for (const rec of invalidRecords) {
        for (const f of [...rec.errors, ...rec.warnings]) {
          fieldCounts[f] = (fieldCounts[f] ?? 0) + 1;
        }
      }
      const topMissingFields = Object.entries(fieldCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([field, count]) => ({ field, count }));

      const totalErrors = invalidRecords.reduce((s, r) => s + r.errorCount, 0);

      // 5. Build CSV attachment (only invalid records)
      const csvContent = buildCsvAttachment(invalidRecords);

      // 6. Build HTML email
      const html = buildDigestHtml({
        tenantName: tenant.name,
        filingYear,
        totalRecords: rows.length,
        invalidRecords: invalidRecords.length,
        totalErrors,
        topMissingFields,
      });

      // 7. Load admin users for this tenant
      const adminUsers = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenant.id),
            eq(users.role, "admin"),
          ),
        );

      if (adminUsers.length === 0) {
        console.log(`[HmdaValidationDigest] Tenant ${tenant.id}: no admin users, skipping`);
        digestsSkipped++;
        continue;
      }

      // 8. Send email to each admin
      const subject = `[LendAutomate] HMDA LAR Validation Digest — ${invalidRecords.length} record${invalidRecords.length !== 1 ? "s" : ""} need attention (${filingYear})`;
      for (const admin of adminUsers) {
        if (!admin.email) continue;
        try {
          await sendEmail({
            to: admin.email,
            subject,
            html,
            attachments: [
              {
                filename: `hmda-validation-gaps-${filingYear}-${new Date().toISOString().slice(0, 10)}.csv`,
                content: csvContent,
                contentType: "text/csv",
              },
            ],
          });
          console.log(`[HmdaValidationDigest] Sent to ${admin.email} (tenant ${tenant.id})`);
        } catch (err) {
          console.error(`[HmdaValidationDigest] Failed to send to ${admin.email}:`, err);
        }
      }
      digestsSent++;
    } catch (err) {
      console.error(`[HmdaValidationDigest] Error for tenant ${tenant.id}:`, err);
    }
  }

  console.log(`[HmdaValidationDigest] Done — ${digestsSent} sent, ${digestsSkipped} skipped (no gaps)`);
  void notifyOwner({
    title: "HMDA Validation Digest Sent",
    content: `Weekly HMDA LAR validation digest sent to ${digestsSent} tenant(s) with outstanding field gaps.`,
  });
}

// ── Cron registration ─────────────────────────────────────────────────────────
export function startHmdaValidationDigestCron(): void {
  // Every Monday at 08:05 AM (staggered from other Monday crons)
  cron.schedule("0 5 8 * * 1", async () => {
    console.log(`[HmdaValidationDigest] Starting weekly run at ${new Date().toISOString()}`);
    try {
      await runHmdaValidationDigest();
    } catch (err) {
      console.error("[HmdaValidationDigest] Fatal error:", err);
      void notifyOwner({
        title: "HMDA Validation Digest Cron Failed",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });
  console.log("[HmdaValidationDigest] Cron registered — runs every Monday at 08:05 AM");
}
