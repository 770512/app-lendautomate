/**
 * Fee Reminder Cron — Sprint 33
 *
 * Runs daily at 08:00 UTC. For each tenant that has `feeReminderEnabled = true`,
 * finds deals with pending fees older than (feePendingAlertDays - feeReminderDays) days
 * and emails the borrower using the tenant's customised subject/body template.
 *
 * Token substitution in subject/body:
 *   {{borrowerName}}  — borrower's full name
 *   {{loanNumber}}    — deal loan number
 *   {{amount}}        — total pending fee amount (formatted $X,XXX.XX)
 *   {{daysOverdue}}   — number of days fees have been pending
 */
import cron from "node-cron";
import { eq, and, sql, gte } from "drizzle-orm";
import { getDb } from "./db";
import { tenantSettings, deals, feeReminderLog } from "../../drizzle/schema";
import { sendEmail } from "./_core/email";

const DEFAULT_SUBJECT = "Reminder: Outstanding Fees — Loan {{loanNumber}}";
const DEFAULT_BODY = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
  <div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0">
    <h1 style="color:white;margin:0;font-size:22px">Fee Payment Reminder</h1>
  </div>
  <div style="background:#f8fafc;padding:24px 32px">
    <p>Dear {{borrowerName}},</p>
    <p>This is a reminder that you have outstanding fees totalling <strong>{{amount}}</strong> on loan <strong>{{loanNumber}}</strong>.</p>
    <p>These fees have been pending for <strong>{{daysOverdue}} day(s)</strong>. Please contact your lender to arrange payment at your earliest convenience.</p>
    <p style="color:#64748b;font-size:12px;margin-top:24px">This is an automated reminder. Please do not reply to this email.</p>
  </div>
</div>`;

function substituteTokens(
  template: string,
  tokens: Record<string, string>
): string {
  return Object.entries(tokens).reduce(
    (t, [key, val]) => t.replaceAll(`{{${key}}}`, val),
    template
  );
}

async function runFeeReminderCron(): Promise<void> {
  console.log("[FeeReminderCron] Starting daily fee reminder run");
  const db = await getDb();
  if (!db) {
    console.error("[FeeReminderCron] Database not available");
    return;
  }

  // Load all tenants that have reminders enabled
  const tenants = await db
    .select()
    .from(tenantSettings)
    .where(eq(tenantSettings.feeReminderEnabled, true));

  if (!tenants.length) {
    console.log("[FeeReminderCron] No tenants with reminders enabled");
    return;
  }

  for (const settings of tenants) {
    const tenantId = settings.tenantId;
    const alertDays = settings.feePendingAlertDays ?? 30;
    const reminderDays = settings.feeReminderDays ?? 7;
    const intervalDays = settings.feeReminderIntervalDays ?? 7;
    const reminderThreshold = alertDays - reminderDays;

    if (reminderThreshold <= 0) {
      console.log(
        `[FeeReminderCron] Tenant ${tenantId}: invalid threshold (alertDays=${alertDays}, reminderDays=${reminderDays}), skipping`
      );
      continue;
    }

    const cutoff = new Date(Date.now() - reminderThreshold * 24 * 60 * 60 * 1000);
    const cutoffStr = cutoff.toISOString().slice(0, 19).replace("T", " ");

    // Find deals with pending fees created before the cutoff
    const dealRows = await db
      .select({
        id: deals.id,
        loanNumber: deals.loanNumber,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
        borrowerEmail: deals.borrowerEmail,
        otherFees: (deals as any).otherFees,
        dealFeeStatuses: (deals as any).dealFeeStatuses,
        createdAt: deals.createdAt,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId),
          sql`${deals.createdAt} <= ${cutoffStr}`
        )
      )
      .limit(100);

    // Build a set of deal IDs that received a reminder within the interval window
    const intervalCutoff = new Date(Date.now() - intervalDays * 24 * 60 * 60 * 1000);
    const intervalCutoffStr = intervalCutoff.toISOString().slice(0, 19).replace("T", " ");
    const recentLogs = await db
      .select({ dealId: feeReminderLog.dealId })
      .from(feeReminderLog)
      .where(
        and(
          eq(feeReminderLog.tenantId, tenantId),
          sql`${feeReminderLog.sentAt} >= ${intervalCutoffStr}`,
          eq(feeReminderLog.sent, true)
        )
      );
    const recentlySentDealIds = new Set(recentLogs.map((r) => r.dealId));

    let sent = 0;
    for (const deal of dealRows) {
      if (!deal.borrowerEmail) continue;
      // Frequency cap: skip if a reminder was already sent within the interval window
      if (recentlySentDealIds.has(deal.id)) {
        console.log(`[FeeReminderCron] Tenant ${tenantId}: deal #${deal.id} skipped (frequency cap — last sent within ${intervalDays} days)`);
        continue;
      }

      // Calculate pending fee amount
      const otherFees: Array<{ name: string; amount: number }> =
        (deal.otherFees as any) ?? [];
      const feeStatuses: Record<string, string> =
        (deal.dealFeeStatuses as any) ?? {};
      const pendingFees = otherFees.filter(
        (f) => (feeStatuses[f.name] ?? "pending") === "pending"
      );
      if (!pendingFees.length) continue;

      const pendingAmount = pendingFees.reduce((s, f) => s + (f.amount ?? 0), 0);
      const borrowerName =
        [deal.borrowerFirstName, deal.borrowerLastName].filter(Boolean).join(" ") ||
        "Borrower";
      const daysOverdue = Math.floor(
        (Date.now() - new Date(deal.createdAt).getTime()) / 86400000
      );

      const tokens: Record<string, string> = {
        borrowerName,
        loanNumber: deal.loanNumber ?? "N/A",
        amount: `$${pendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
        daysOverdue: String(daysOverdue),
      };

      const subject = substituteTokens(
        settings.feeReminderEmailSubject ?? DEFAULT_SUBJECT,
        tokens
      );
      const html = substituteTokens(
        settings.feeReminderEmailBody ?? DEFAULT_BODY,
        tokens
      );

      try {
        const result = await sendEmail({ to: deal.borrowerEmail, subject, html });
        await db.insert(feeReminderLog).values({
          tenantId,
          dealId: deal.id,
          loanNumber: deal.loanNumber ?? null,
          recipientEmail: deal.borrowerEmail,
          recipientName: borrowerName,
          triggeredBy: "cron",
          sent: result.sent,
          errorMessage: result.error ?? null,
        });
        if (result.sent) sent++;
        console.log(
          `[FeeReminderCron] Tenant ${tenantId}: reminder sent to ${deal.borrowerEmail} for deal #${deal.id}`
        );
      } catch (err) {
        console.error(
          `[FeeReminderCron] Tenant ${tenantId}: failed for deal #${deal.id}: ${err}`
        );
      }
    }

    console.log(
      `[FeeReminderCron] Tenant ${tenantId}: ${sent} reminder(s) sent`
    );
  }

  console.log("[FeeReminderCron] Daily run complete");
}

// ─── Cron starter ─────────────────────────────────────────────────────────────
export function startFeeReminderCron(): void {
  // Run daily at 08:00 UTC
  cron.schedule("0 8 * * *", () => void runFeeReminderCron());
  console.log("[FeeReminderCron] Cron started — runs daily at 08:00 UTC");
}
