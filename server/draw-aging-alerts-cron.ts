/**
 * Draw Aging Alerts Cron
 *
 * Runs daily at 08:00.
 * For each tenant, finds construction draws that have been stuck in
 * "submitted" or "under_review" status for more than the configured
 * threshold (default: 5 business days).
 *
 * Actions:
 *  1. Sends a platform-owner notification (in-app alert)
 *  2. Sends an email digest to the tenant's admin users
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  constructionDraws,
  loans,
  tenants,
  users,
} from "../../drizzle/schema";
import { eq, and, inArray, sql, asc } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

const DEFAULT_THRESHOLD_DAYS = 5;

// ── In-memory dedup: avoid re-alerting on the same draw within a process lifetime ──
const alertedDrawIds = new Set<number>();

// ─────────────────────────────────────────────────────────────────────────────
// Email template
// ─────────────────────────────────────────────────────────────────────────────
function buildAgingAlertEmail(opts: {
  tenantName: string;
  thresholdDays: number;
  draws: Array<{
    drawNumber: number;
    loanNumber: string;
    borrowerName: string;
    status: string;
    ageDays: number;
    requestedAmount: number;
  }>;
}): string {
  const fmt = (n: number) =>
    n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(2)}M`
      : n >= 1_000
      ? `$${(n / 1_000).toFixed(1)}K`
      : `$${n.toFixed(2)}`;

  const rows = opts.draws
    .map(
      (d) => `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:10px 12px;font-weight:600;">${d.loanNumber}</td>
        <td style="padding:10px 12px;">${d.borrowerName}</td>
        <td style="padding:10px 12px;">Draw #${d.drawNumber}</td>
        <td style="padding:10px 12px;text-transform:capitalize;">${d.status.replace("_", " ")}</td>
        <td style="padding:10px 12px;text-align:right;">${fmt(d.requestedAmount)}</td>
        <td style="padding:10px 12px;text-align:center;color:${d.ageDays >= 10 ? "#dc2626" : "#d97706"};font-weight:700;">${d.ageDays}d</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Draw Aging Alert</title></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:0;">
  <div style="max-width:700px;margin:32px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08);">
    <div style="background:#1e3a5f;padding:24px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;">⚠️ Draw Aging Alert</h1>
      <p style="color:#93c5fd;margin:6px 0 0;font-size:14px;">${opts.tenantName}</p>
    </div>
    <div style="padding:24px 32px;">
      <p style="color:#374151;font-size:15px;margin:0 0 16px;">
        The following <strong>${opts.draws.length} draw${opts.draws.length !== 1 ? "s" : ""}</strong>
        have been pending for more than <strong>${opts.thresholdDays} days</strong>
        without being approved or disbursed.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Loan #</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Borrower</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Draw</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;">Status</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;text-align:right;">Amount</th>
            <th style="padding:10px 12px;color:#6b7280;font-weight:600;text-align:center;">Age</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="color:#6b7280;font-size:13px;margin:20px 0 0;">
        Please review and take action on these draws in your LendAutomate dashboard.
      </p>
    </div>
    <div style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">
        This is an automated alert from LendAutomate. You are receiving this because you are an admin on this account.
      </p>
    </div>
  </div>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Core runner
// ─────────────────────────────────────────────────────────────────────────────
export async function runDrawAgingAlerts(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - DEFAULT_THRESHOLD_DAYS);

  // Find all aging draws across all tenants
  const agingRows = await db
    .select({
      drawId: constructionDraws.id,
      drawNumber: constructionDraws.drawNumber,
      status: constructionDraws.status,
      requestedDate: constructionDraws.requestedDate,
      requestedAmount: constructionDraws.requestedAmount,
      tenantId: constructionDraws.tenantId,
      loanId: constructionDraws.loanId,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
    })
    .from(constructionDraws)
    .innerJoin(loans, eq(constructionDraws.loanId, loans.id))
    .where(
      and(
        inArray(constructionDraws.status, ["submitted", "under_review"]),
        sql`${constructionDraws.requestedDate} <= ${cutoff
          .toISOString()
          .slice(0, 19)
          .replace("T", " ")}`
      )
    )
    .orderBy(asc(constructionDraws.requestedDate))
    .limit(500);

  if (!agingRows.length) {
    console.log("[DrawAgingAlerts] No aging draws found.");
    return;
  }

  // Group by tenant
  const byTenant = new Map<number, typeof agingRows>();
  for (const row of agingRows) {
    if (!byTenant.has(row.tenantId)) byTenant.set(row.tenantId, []);
    byTenant.get(row.tenantId)!.push(row);
  }

  for (const [tenantId, draws] of Array.from(byTenant.entries())) {
    // Filter out already-alerted draws (in-memory dedup)
    const newDraws = draws.filter((d: typeof agingRows[number]) => !alertedDrawIds.has(d.drawId));
    if (!newDraws.length) continue;

    // Get tenant name
    const [tenant] = await db
      .select({ name: tenants.name })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    const tenantName = tenant?.name ?? `Tenant #${tenantId}`;

    const drawList = newDraws.map((d: typeof agingRows[number]) => ({
      drawNumber: d.drawNumber,
      loanNumber: d.loanNumber,
      borrowerName: `${d.borrowerFirstName} ${d.borrowerLastName}`,
      status: d.status,
      ageDays: Math.floor(
        (now.getTime() - new Date(d.requestedDate).getTime()) / 86400000
      ),
      requestedAmount: parseFloat(d.requestedAmount ?? "0"),
    }));

    // 1. In-app notification to owner
    await notifyOwner({
      title: `⚠️ ${newDraws.length} Draw${newDraws.length !== 1 ? "s" : ""} Pending >5 Days`,
      content: `${newDraws.length} construction draw${newDraws.length !== 1 ? "s" : ""} in ${tenantName} have been pending for more than ${DEFAULT_THRESHOLD_DAYS} days without action. Loans: ${drawList.map((d: { loanNumber: string }) => d.loanNumber).join(", ")}`,
    });

    // 2. Email digest to admin users
    const adminUsers = await db
      .select({ email: users.email, name: users.name })
      .from(users)
      .where(and(eq(users.tenantId, tenantId), eq(users.role, "admin")))
      .limit(10);

    const html = buildAgingAlertEmail({
      tenantName,
      thresholdDays: DEFAULT_THRESHOLD_DAYS,
      draws: drawList,
    });

    for (const admin of adminUsers) {
      if (!admin.email) continue;
      try {
        await sendEmail({
          to: admin.email,
          subject: `[LendAutomate] Draw Aging Alert — ${newDraws.length} draw${newDraws.length !== 1 ? "s" : ""} pending >5 days`,
          html,
        });
      } catch (e) {
        console.error(`[DrawAgingAlerts] Failed to email ${admin.email}:`, e);
      }
    }

    // Mark as alerted
    for (const d of newDraws) alertedDrawIds.add(d.drawId);

    console.log(
      `[DrawAgingAlerts] Alerted ${newDraws.length} aging draws for tenant ${tenantId} (${tenantName})`
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Cron starter
// ─────────────────────────────────────────────────────────────────────────────
export function startDrawAgingAlertsCron(): void {
  // Run once on startup
  void runDrawAgingAlerts();
  // Then daily at 08:00
  cron.schedule("0 8 * * *", () => void runDrawAgingAlerts());
  console.log("[DrawAgingAlerts] Cron started — daily at 08:00");
}
