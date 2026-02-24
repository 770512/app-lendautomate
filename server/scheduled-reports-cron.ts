/**
 * Scheduled Reports Cron
 * Runs every hour, finds due reports, generates content, and emails recipients.
 * Currently handles: broker_report (Submissions Queue CSV digest)
 */

import { and, eq, lte, or, isNull } from "drizzle-orm";
import { getDb } from "./db";
import { scheduledReports, brokerDealSubmissions, brokers, brokerages } from "../drizzle/schema";
import { sendEmail } from "./_core/email";

function buildSubmissionsHtmlTable(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "<p>No submissions found for this period.</p>";
  const headers = ["Borrower", "Broker", "Brokerage", "Loan Amount", "Product", "Property", "Status", "Submitted"];
  const headerHtml = headers.map(h => `<th style="padding:6px 10px;background:#1e3a5f;color:#fff;text-align:left;font-size:12px;">${h}</th>`).join("");
  const rowsHtml = rows.map((r, i) => {
    const bg = i % 2 === 0 ? "#f8fafc" : "#ffffff";
    const status = String(r.status ?? "").replace(/_/g, " ");
    const amount = r.loanAmount ? `$${Number(r.loanAmount).toLocaleString()}` : "—";
    const submitted = r.createdAt ? new Date(r.createdAt as string).toLocaleDateString() : "—";
    const property = [r.propertyAddress, r.propertyCity].filter(Boolean).join(", ") || "—";
    const broker = [r.brokerFirstName, r.brokerLastName].filter(Boolean).join(" ") || "—";
    return `<tr style="background:${bg};">
      <td style="padding:5px 10px;font-size:12px;">${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}</td>
      <td style="padding:5px 10px;font-size:12px;">${broker}</td>
      <td style="padding:5px 10px;font-size:12px;">${r.brokerageName ?? "—"}</td>
      <td style="padding:5px 10px;font-size:12px;">${amount}</td>
      <td style="padding:5px 10px;font-size:12px;">${r.productType ?? "—"}</td>
      <td style="padding:5px 10px;font-size:12px;">${property}</td>
      <td style="padding:5px 10px;font-size:12px;text-transform:capitalize;">${status}</td>
      <td style="padding:5px 10px;font-size:12px;">${submitted}</td>
    </tr>`;
  }).join("");
  return `<table style="border-collapse:collapse;width:100%;font-family:sans-serif;">
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>`;
}

export async function runBrokerReport(report: typeof scheduledReports.$inferSelect): Promise<void> {
  const db = await getDb();
  if (!db) return;

  // Determine period start based on frequency
  const now = new Date();
  let periodStart: Date | null = null;
  if (report.frequency === "weekly") {
    periodStart = new Date(now);
    periodStart.setDate(now.getDate() - 7);
  } else if (report.frequency === "monthly") {
    periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  } else if (report.frequency === "daily") {
    periodStart = new Date(now);
    periodStart.setDate(now.getDate() - 1);
  }

  const conditions: ReturnType<typeof eq>[] = [
    eq(brokerDealSubmissions.tenantId, report.tenantId),
  ];
  // Exclude drafts
  const rows = await db
    .select({
      borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
      borrowerLastName: brokerDealSubmissions.borrowerLastName,
      loanAmount: brokerDealSubmissions.loanAmount,
      productType: brokerDealSubmissions.productType,
      propertyAddress: brokerDealSubmissions.propertyAddress,
      propertyCity: brokerDealSubmissions.propertyCity,
      status: brokerDealSubmissions.status,
      createdAt: brokerDealSubmissions.createdAt,
      brokerFirstName: brokers.firstName,
      brokerLastName: brokers.lastName,
      brokerageName: brokerages.name,
    })
    .from(brokerDealSubmissions)
    .leftJoin(brokers, eq(brokerDealSubmissions.brokerId, brokers.id))
    .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
    .where(and(
      eq(brokerDealSubmissions.tenantId, report.tenantId),
      // Exclude drafts
      ...([] as ReturnType<typeof eq>[]),
    ))
    .orderBy(brokerDealSubmissions.createdAt)
    .limit(500);

  // Filter out drafts in JS (simpler than adding sql`` condition here)
  const filtered = rows.filter(r => r.status !== "draft");

  const periodLabel = report.frequency === "weekly"
    ? `Last 7 Days (${periodStart?.toLocaleDateString()} – ${now.toLocaleDateString()})`
    : report.frequency === "monthly"
      ? `Last Month`
      : `Last 24 Hours`;

  const tableHtml = buildSubmissionsHtmlTable(filtered as Array<Record<string, unknown>>);
  const html = `
    <div style="font-family:sans-serif;max-width:900px;margin:0 auto;">
      <div style="background:#1e3a5f;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="margin:0;color:#fff;font-size:18px;">Broker Submissions Digest</h2>
        <p style="margin:4px 0 0;color:#93c5fd;font-size:13px;">${report.name} · ${periodLabel}</p>
      </div>
      <div style="background:#f1f5f9;padding:16px 24px;">
        <p style="margin:0;font-size:13px;color:#475569;">
          <strong>${filtered.length}</strong> submission${filtered.length !== 1 ? "s" : ""} in this period.
          Log in to the admin portal to download the full CSV or take action.
        </p>
      </div>
      <div style="padding:0;overflow-x:auto;">
        ${tableHtml}
      </div>
      <div style="padding:16px 24px;background:#f8fafc;border-radius:0 0 8px 8px;border-top:1px solid #e2e8f0;">
        <p style="margin:0;font-size:11px;color:#94a3b8;">
          This is an automated report from LendAutomate. To manage report settings, visit Admin → Broker Submissions.
        </p>
      </div>
    </div>
  `;

  let recipients: string[] = [];
  try { recipients = JSON.parse(report.recipients); } catch { recipients = []; }

  for (const to of recipients) {
    await sendEmail({ to, subject: `[LendAutomate] ${report.name} — ${periodLabel}`, html });
  }
}

export function startScheduledReportsCron(): void {
  // Run once on startup (in case server was down during a scheduled window)
  void runDueReports();
  // Then run every hour
  setInterval(() => void runDueReports(), 60 * 60 * 1000);
  console.log("[ScheduledReports] Cron started — checking every hour");
}

async function runDueReports(): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    const now = new Date();
    const due = await db
      .select()
      .from(scheduledReports)
      .where(and(
        eq(scheduledReports.isActive, true),
        or(
          isNull(scheduledReports.nextRunAt),
          lte(scheduledReports.nextRunAt, now),
        ),
      ));

    for (const report of due) {
      try {
        if (report.reportType === "broker_report") {
          await runBrokerReport(report);
        }
        // Compute next run time
        const next = computeNextRunAt(report.frequency, report.dayOfWeek, report.dayOfMonth);
        await db
          .update(scheduledReports)
          .set({ lastRunAt: now, nextRunAt: next })
          .where(eq(scheduledReports.id, report.id));
        console.log(`[ScheduledReports] Ran report "${report.name}" (id=${report.id}), next run: ${next.toISOString()}`);
      } catch (e) {
        console.error(`[ScheduledReports] Failed to run report id=${report.id}:`, e);
      }
    }
  } catch (e) {
    console.error("[ScheduledReports] Cron error:", e);
  }
}

function computeNextRunAt(frequency: string, dayOfWeek?: number | null, dayOfMonth?: number | null): Date {
  const now = new Date();
  const next = new Date(now);
  if (frequency === "daily") {
    next.setDate(next.getDate() + 1);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "weekly") {
    const targetDay = dayOfWeek ?? 1;
    const daysUntil = (targetDay - now.getDay() + 7) % 7 || 7;
    next.setDate(next.getDate() + daysUntil);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "monthly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 1);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "quarterly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 3);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  }
  return next;
}
