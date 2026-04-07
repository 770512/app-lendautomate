/**
 * maturing-loans-alert-cron.ts
 *
 * Daily job that emails the tenant admin a list of loans maturing within
 * the tenant's configured `maturityAlertDays` window (default: 30 days).
 *
 * Runs every day at 08:00 server time.
 * Recipients: all users with role = 'admin' in each tenant that has maturing loans.
 *
 * Mirrors the pattern used by draw-aging-alerts-cron.ts.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tenants, tenantSettings, users } from "../../drizzle/schema";
import { eq, and, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { getMaturityAlerts } from "./servicing.db";

// ── Currency formatter ─────────────────────────────────────────────────────────
function fmtCurrency(n: number, currency = "USD"): string {
  if (n >= 1_000_000) return `${currency === "CAD" ? "C" : ""}$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${currency === "CAD" ? "C" : ""}$${(n / 1_000).toFixed(1)}K`;
  return `${currency === "CAD" ? "C" : ""}$${n.toFixed(0)}`;
}

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildMaturityAlertEmail(opts: {
  tenantName: string;
  adminName: string;
  maturityAlertDays: number;
  loans: Array<{
    loanNumber: string;
    borrowerName: string;
    currentPrincipal: number;
    maturityDate: Date;
    daysToMaturity: number;
    status: string;
    interestRate: number;
  }>;
}): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  const urgencyColor = (days: number) => {
    if (days <= 7) return "#dc2626";   // red — critical
    if (days <= 14) return "#d97706";  // amber — warning
    return "#2563eb";                  // blue — informational
  };

  const rows = opts.loans
    .map(
      (l) => `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:10px 12px;font-weight:600;color:#1e3a5f;">${l.loanNumber}</td>
        <td style="padding:10px 12px;">${l.borrowerName}</td>
        <td style="padding:10px 12px;text-align:right;">${fmtCurrency(l.currentPrincipal)}</td>
        <td style="padding:10px 12px;">${fmt(new Date(l.maturityDate))}</td>
        <td style="padding:10px 12px;text-align:center;font-weight:700;color:${urgencyColor(l.daysToMaturity)};">${l.daysToMaturity}d</td>
        <td style="padding:10px 12px;text-align:right;">${(l.interestRate * 100).toFixed(2)}%</td>
        <td style="padding:10px 12px;text-transform:capitalize;">${l.status}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Maturing Loans Alert</title></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:0;">
  <div style="max-width:750px;margin:32px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08);">
    <div style="background:#1e3a5f;padding:24px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;">Maturing Loans Alert</h1>
      <p style="color:#93c5fd;margin:6px 0 0;font-size:14px;">${opts.tenantName}</p>
    </div>
    <div style="padding:24px 32px;">
      <p style="color:#374151;font-size:15px;margin:0 0 8px;">Hi ${opts.adminName},</p>
      <p style="color:#374151;font-size:15px;margin:0 0 16px;">
        The following <strong>${opts.loans.length} loan${opts.loans.length !== 1 ? "s" : ""}</strong>
        are maturing within the next <strong>${opts.maturityAlertDays} days</strong> and require your attention.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Loan #</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Borrower</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;text-align:right;">Balance</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Maturity Date</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;text-align:center;">Days Left</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;text-align:right;">Rate</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="color:#6b7280;font-size:13px;margin:20px 0 0;">
        Please review these loans in your LendAutomate dashboard and take appropriate action
        (renewal, extension, or payoff coordination).
      </p>
    </div>
    <div style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">
        This is an automated daily alert from LendAutomate. You are receiving this because you are
        an admin on this account. The alert window is configured to <strong>${opts.maturityAlertDays} days</strong>
        and can be adjusted in <em>Settings → Loan Servicing</em>.
      </p>
    </div>
  </div>
</body>
</html>`;
}

// ── Core job function (exported for unit testing) ─────────────────────────────
export async function sendMaturingLoansAlert(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[MaturingLoansAlert] Database not available");
    return;
  }

  try {
    // 1. Fetch all active tenants
    const allTenants = await db
      .select({ id: tenants.id, name: tenants.name })
      .from(tenants)
      .where(eq(tenants.status, "active"));

    if (allTenants.length === 0) {
      console.log("[MaturingLoansAlert] No active tenants — skipping");
      return;
    }

    for (const tenant of allTenants) {
      try {
        // 2. Load tenant settings to get maturityAlertDays
        const settingsRows = await db
          .select({
            maturityAlertDays: tenantSettings.maturityAlertDays,
          })
          .from(tenantSettings)
          .where(eq(tenantSettings.tenantId, tenant.id))
          .limit(1);

        const maturityAlertDays = settingsRows[0]?.maturityAlertDays ?? 30;

        // 3. Get maturing loans for this tenant
        const maturingLoans = await getMaturityAlerts(tenant.id, maturityAlertDays);

        if (maturingLoans.length === 0) {
          console.log(`[MaturingLoansAlert] No maturing loans for tenant ${tenant.id} (${tenant.name}) — skipping`);
          continue;
        }

        // 4. Find admin users for this tenant
        const adminUsers = await db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(
            and(
              eq(users.tenantId, tenant.id),
              or(eq(users.role, "admin"), eq(users.role, "super_admin"))
            )
          )
          .limit(10);

        if (adminUsers.length === 0) {
          console.warn(`[MaturingLoansAlert] No admin users found for tenant ${tenant.id} (${tenant.name})`);
          continue;
        }

        // 5. Send email to each admin
        for (const admin of adminUsers) {
          if (!admin.email) continue;
          try {
            await sendEmail({
              to: admin.email,
              subject: `[LendAutomate] ${maturingLoans.length} Loan${maturingLoans.length !== 1 ? "s" : ""} Maturing Within ${maturityAlertDays} Days — ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`,
              html: buildMaturityAlertEmail({
                tenantName: tenant.name,
                adminName: admin.name ?? "Admin",
                maturityAlertDays,
                loans: maturingLoans,
              }),
            });
            console.log(
              `[MaturingLoansAlert] Sent alert to ${admin.email} (tenant ${tenant.id}, ${maturingLoans.length} loans maturing within ${maturityAlertDays} days)`
            );
          } catch (emailErr) {
            console.error(`[MaturingLoansAlert] Failed to send to ${admin.email}:`, emailErr);
          }
        }
      } catch (tenantErr) {
        console.error(`[MaturingLoansAlert] Error processing tenant ${tenant.id}:`, tenantErr);
      }
    }
  } catch (err) {
    console.error("[MaturingLoansAlert] Unhandled error:", err);
  }
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the maturing loans alert cron.
 * Runs every day at 08:00 server time.
 * Cron expression: 0 8 * * *  (min hour dom month dow)
 */
export function startMaturingLoansAlertCron(): void {
  cron.schedule("0 8 * * *", () => void sendMaturingLoansAlert());
  console.log("[MaturingLoansAlert] Cron started — daily at 08:00");
}
