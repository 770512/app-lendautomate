/**
 * borrower-doc-expiry-cron.ts  (F7)
 *
 * Daily job at 07:30 that:
 *  - Flags docs within 30 days of expiry with a "warning" in the activity log
 *  - Sends a 7-day URGENT digest email to the lender for docs expiring within 7 days
 *    (branded with BorrowerPortalBranding logo + company name)
 *  - Notifies the lender (via notifyOwner) of any docs that have already expired
 */
import cron from "node-cron";
import { getDb } from "./db";
import { borrowerSubmittedDocs, loans, tenants, tenantSettings, borrowerActivityLog, borrowerNotificationPrefs } from "../../drizzle/schema";
import { eq, and, lt, gte, isNotNull, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

export async function runBorrowerDocExpiryCheck(): Promise<{ warned: number; urgent: number; expired: number; errors: string[] }> {
  let warned = 0;
  let urgent = 0;
  let expired = 0;
  const errors: string[] = [];
  try {
    const db = await getDb();
    if (!db) return { warned, urgent, expired, errors };

    const now = Date.now();
    const in7Days  = now + 7  * 24 * 60 * 60 * 1000;
    const in30Days = now + 30 * 24 * 60 * 60 * 1000;

    // ── 1. Docs expiring within 30 days (but not yet expired) ────────────────
    const warnDocs = await db.select({
      id:            borrowerSubmittedDocs.id,
      loanId:        borrowerSubmittedDocs.loanId,
      tenantId:      borrowerSubmittedDocs.tenantId,
      documentName:  borrowerSubmittedDocs.documentName,
      expiresAt:     borrowerSubmittedDocs.expiresAt,
      loanNumber:    loans.loanNumber,
      borrowerEmail: loans.borrowerEmail,
    })
      .from(borrowerSubmittedDocs)
      .leftJoin(loans, eq(loans.id, borrowerSubmittedDocs.loanId))
      .where(and(
        isNotNull(borrowerSubmittedDocs.expiresAt),
        gte(borrowerSubmittedDocs.expiresAt, now),
        lt(borrowerSubmittedDocs.expiresAt, in30Days),
        eq(borrowerSubmittedDocs.status, "accepted"),
      ))
      .limit(200);

    // ── 2. Docs expiring within 7 days (subset of warnDocs) ──────────────────
    const urgentDocsRaw = warnDocs.filter(d => (d.expiresAt ?? 0) < in7Days);
    // Batch 28: Filter out borrowers who have opted out of docExpiryAlerts
    const urgentDocLoanIds = [...new Set(urgentDocsRaw.map(d => d.loanId))];
    const notifPrefsRows = urgentDocLoanIds.length > 0
      ? await db.select({ loanId: borrowerNotificationPrefs.loanId, docExpiryAlerts: borrowerNotificationPrefs.docExpiryAlerts })
          .from(borrowerNotificationPrefs)
          .where(sql`${borrowerNotificationPrefs.loanId} IN (${sql.join(urgentDocLoanIds.map(id => sql`${id}`), sql`, `)})`)
      : [];
    const optedOutLoanIds = new Set(notifPrefsRows.filter(r => r.docExpiryAlerts === 0).map(r => r.loanId));
    const urgentDocs = urgentDocsRaw.filter(d => !optedOutLoanIds.has(d.loanId));

    // ── 3. Docs that have already expired ────────────────────────────────────
    const expiredDocs = await db.select({
      id:            borrowerSubmittedDocs.id,
      loanId:        borrowerSubmittedDocs.loanId,
      tenantId:      borrowerSubmittedDocs.tenantId,
      documentName:  borrowerSubmittedDocs.documentName,
      expiresAt:     borrowerSubmittedDocs.expiresAt,
      loanNumber:    loans.loanNumber,
      borrowerEmail: loans.borrowerEmail,
    })
      .from(borrowerSubmittedDocs)
      .leftJoin(loans, eq(loans.id, borrowerSubmittedDocs.loanId))
      .where(and(
        isNotNull(borrowerSubmittedDocs.expiresAt),
        lt(borrowerSubmittedDocs.expiresAt, now),
        eq(borrowerSubmittedDocs.status, "accepted"),
      ))
      .limit(200);

    // ── 4. Write activity log entries for all expiring docs ──────────────────
    for (const doc of warnDocs) {
      try {
        const daysLeft = Math.ceil(((doc.expiresAt ?? 0) - now) / 86400000);
        await db.insert(borrowerActivityLog).values({
          loanId:    doc.loanId,
          tenantId:  doc.tenantId,
          eventType: "document_expiry_warning",
          description: `Document "${doc.documentName}" expires in ${daysLeft} day(s)`,
        });
        warned++;
      } catch (_e) { /* non-fatal */ }
    }

    // ── 5. Send 7-day URGENT digest email per tenant (with branding) ─────────
    if (urgentDocs.length > 0) {
      // Group by tenantId
      const byTenant = new Map<string, typeof urgentDocs>();
      for (const doc of urgentDocs) {
        const tid = doc.tenantId ?? "unknown";
        if (!byTenant.has(tid)) byTenant.set(tid, []);
        byTenant.get(tid)!.push(doc);
      }

      for (const [tenantId, docs] of byTenant) {
        try {
          // Fetch tenant name + portal branding in one query
          const [tenantRow] = await db.select({
            tenantName:    tenants.name,
            tenantLogoUrl: tenants.logoUrl,
            portalLogoUrl:    tenantSettings.borrowerPortalLogoUrl,
            portalCompanyName: tenantSettings.borrowerPortalCompanyName,
            portalPrimaryColor: tenantSettings.borrowerPortalPrimaryColor,
          })
            .from(tenants)
            .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenantId))
            .where(eq(tenants.id, tenantId))
            .limit(1);

          // Resolve branding with fallback chain
          const companyName = tenantRow?.portalCompanyName ?? tenantRow?.tenantName ?? "Your Platform";
          const logoUrl     = tenantRow?.portalLogoUrl ?? tenantRow?.tenantLogoUrl ?? null;
          const accentColor = tenantRow?.portalPrimaryColor ?? "#dc2626";

          // Logo block (only if URL is available)
          const logoBlock = logoUrl
            ? `<img src="${logoUrl}" alt="${companyName}" style="max-height:48px;max-width:180px;object-fit:contain;margin-bottom:8px" />`
            : `<span style="font-size:20px;font-weight:700;color:${accentColor}">${companyName}</span>`;

          const rows = docs.map(d => {
            const daysLeft = Math.ceil(((d.expiresAt ?? 0) - now) / 86400000);
            const urgentColor = daysLeft <= 1 ? "#dc2626" : "#d97706";
            return `<tr>
              <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${d.loanNumber ?? d.loanId}</td>
              <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${d.borrowerEmail ?? "—"}</td>
              <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${d.documentName}</td>
              <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;color:${urgentColor};font-weight:bold">${daysLeft} day(s)</td>
              <td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">${new Date(d.expiresAt ?? 0).toLocaleDateString()}</td>
            </tr>`;
          }).join("");

          const html = `<div style="font-family:sans-serif;max-width:700px">
            <!-- Branded header -->
            <div style="padding:16px 0 12px;border-bottom:3px solid ${accentColor};margin-bottom:20px">
              ${logoBlock}
            </div>

            <h2 style="color:#dc2626;margin-top:0">&#9888;&#65039; Urgent: Documents Expiring Within 7 Days</h2>
            <p style="color:#374151">${docs.length} borrower document(s) are expiring within the next 7 days and require immediate attention.</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px">
              <thead><tr style="background:#fef2f2">
                <th style="padding:8px 10px;text-align:left">Loan</th>
                <th style="padding:8px 10px;text-align:left">Borrower</th>
                <th style="padding:8px 10px;text-align:left">Document</th>
                <th style="padding:8px 10px;text-align:left">Days Left</th>
                <th style="padding:8px 10px;text-align:left">Expires On</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
            <p style="color:#6b7280;font-size:12px;margin-top:16px">
              Log in to your ${companyName} portal to contact borrowers and request updated documents before expiry.
            </p>
            <!-- Branded footer -->
            <div style="margin-top:24px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af">
              ${companyName} — Automated Document Expiry Alert
            </div>
          </div>`;

          await sendEmail({
            to: "owner",
            subject: `[Urgent] ${docs.length} document(s) expiring within 7 days — ${companyName}`,
            html,
          });
          urgent += docs.length;
        } catch (e) {
          errors.push(`urgent digest tenant ${tenantId}: ${(e as Error).message}`);
        }
      }
    }

    // ── 6. Notify owner about already-expired docs ───────────────────────────
    if (expiredDocs.length > 0) {
      const rows = expiredDocs
        .map(d => `• Loan ${d.loanNumber ?? d.loanId} — ${d.documentName} (expired ${new Date(d.expiresAt ?? 0).toLocaleDateString()})`)
        .join("\n");
      await notifyOwner({
        title: `${expiredDocs.length} borrower document(s) have expired`,
        content: `The following accepted borrower documents have passed their expiry date and may need renewal:\n\n${rows}`,
      });
      expired = expiredDocs.length;
    }
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { warned, urgent, expired, errors };
}

export function startBorrowerDocExpiryCron(): void {
  cron.schedule("0 30 7 * * *", async () => {
    console.log("[BorrowerDocExpiry] Running daily document expiry check...");
    const result = await runBorrowerDocExpiryCheck();
    console.log(`[BorrowerDocExpiry] warned=${result.warned}, urgent=${result.urgent}, expired=${result.expired}, errors=${result.errors.length}`);
  });
  console.log("[BorrowerDocExpiry] Scheduled (daily at 07:30).");
}
