/**
 * support-digest-cron.ts  (F3)
 *
 * Daily job at 08:00 that emails the lender a summary of all open support
 * tickets that have exceeded their configured SLA warn threshold.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { borrowerSupportRequests, loans, tenantSettings, tenants } from "../../drizzle/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";

export async function runSupportDigest(): Promise<{ sent: number; errors: string[] }> {
  let sent = 0;
  const errors: string[] = [];
  try {
    const db = await getDb();
    if (!db) return { sent, errors };

    // Get all tenants with their SLA settings
    const settingsRows = await db.select({
      tenantId: tenantSettings.tenantId,
      slaWarnHours: tenantSettings.slaWarnHours,
    }).from(tenantSettings);

    for (const setting of settingsRows) {
      try {
        const cutoff = Date.now() - setting.slaWarnHours * 60 * 60 * 1000;
        const openTickets = await db.select({
          id: borrowerSupportRequests.id,
          subject: borrowerSupportRequests.subject,
          requestType: borrowerSupportRequests.requestType,
          priority: borrowerSupportRequests.priority,
          createdAt: borrowerSupportRequests.createdAt,
          loanNumber: loans.loanNumber,
          borrowerEmail: loans.borrowerEmail,
        })
          .from(borrowerSupportRequests)
          .leftJoin(loans, eq(loans.id, borrowerSupportRequests.loanId))
          .where(and(
            eq(borrowerSupportRequests.tenantId, setting.tenantId),
            inArray(borrowerSupportRequests.status, ["open", "in_progress"]),
            sql`${borrowerSupportRequests.createdAt} < ${cutoff}`,
          ))
          .orderBy(borrowerSupportRequests.createdAt)
          .limit(100);

        if (openTickets.length === 0) continue;

        const [tenant] = await db.select({ name: tenants.name })
          .from(tenants).where(eq(tenants.id, setting.tenantId)).limit(1);

        const rows = openTickets.map(t => {
          const ageH = Math.round((Date.now() - (t.createdAt ?? 0)) / 3600000);
          return `<tr>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${t.id}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${t.loanNumber ?? "—"}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${t.borrowerEmail ?? "—"}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${t.subject}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${t.priority === "urgent" ? "🔴 Urgent" : "Normal"}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${ageH}h</td>
          </tr>`;
        }).join("");

        const html = `<div style="font-family:sans-serif;max-width:700px">
          <h2 style="color:#1e3a5f">Support Ticket SLA Digest — ${tenant?.name ?? "Your Platform"}</h2>
          <p>${openTickets.length} open ticket(s) have exceeded the ${setting.slaWarnHours}h SLA warning threshold.</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <thead><tr style="background:#f3f4f6">
              <th style="padding:8px 10px;text-align:left">ID</th>
              <th style="padding:8px 10px;text-align:left">Loan</th>
              <th style="padding:8px 10px;text-align:left">Borrower</th>
              <th style="padding:8px 10px;text-align:left">Subject</th>
              <th style="padding:8px 10px;text-align:left">Priority</th>
              <th style="padding:8px 10px;text-align:left">Age</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p style="color:#6b7280;font-size:12px;margin-top:16px">Log in to your portal to review and respond to these tickets.</p>
        </div>`;

        await sendEmail({
          to: "owner",
          subject: `[Action Required] ${openTickets.length} support ticket(s) past SLA`,
          html,
        });
        sent++;
      } catch (e) {
        errors.push(`tenant ${setting.tenantId}: ${(e as Error).message}`);
      }
    }
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { sent, errors };
}

export function startSupportDigestCron(): void {
  cron.schedule("0 8 * * *", async () => {
    console.log("[SupportDigest] Running daily SLA digest...");
    const result = await runSupportDigest();
    console.log(`[SupportDigest] sent=${result.sent}, errors=${result.errors.length}`);
  });
  console.log("[SupportDigest] Scheduled (daily at 08:00).");
}
