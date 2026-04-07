/**
 * notif-pref-digest-cron.ts  (Batch 29 — F3)
 *
 * Weekly job (Monday 08:00) that:
 *  - For each tenant with active loans, counts how many borrowers have opted out
 *    of each notification type (paymentReminders, docExpiryAlerts, supportReplies)
 *  - Sends a branded digest email to the tenant owner/admin summarising the opt-out counts
 *    so lenders know which borrowers may be missing critical communications
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  borrowerNotificationPrefs,
  loans,
  tenants,
  tenantSettings,
  users,
} from "../../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";

export async function runNotifPrefDigest(): Promise<{ tenantsProcessed: number; errors: string[] }> {
  let tenantsProcessed = 0;
  const errors: string[] = [];

  try {
    const db = await getDb();
    if (!db) return { tenantsProcessed, errors };

    // 1. Get all active tenants
    const activeTenants = await db
      .select({ id: tenants.id, name: tenants.name })
      .from(tenants)
      .where(eq(tenants.status, "active"))
      .limit(500);

    for (const tenant of activeTenants) {
      try {
        // 2. Count active loans for this tenant
        const [loanCount] = await db
          .select({ count: sql<number>`COUNT(*)`.as("count") })
          .from(loans)
          .where(and(eq(loans.tenantId, tenant.id), eq(loans.status, "active")));
        const totalActiveLoans = Number(loanCount?.count ?? 0);
        if (totalActiveLoans === 0) continue;

        // 3. Count opt-outs per notification type
        const [optOutCounts] = await db
          .select({
            paymentRemindersOptOut: sql<number>`SUM(CASE WHEN paymentReminders = 0 THEN 1 ELSE 0 END)`.as("paymentRemindersOptOut"),
            docExpiryAlertsOptOut:  sql<number>`SUM(CASE WHEN docExpiryAlerts = 0 THEN 1 ELSE 0 END)`.as("docExpiryAlertsOptOut"),
            supportRepliesOptOut:   sql<number>`SUM(CASE WHEN supportReplies = 0 THEN 1 ELSE 0 END)`.as("supportRepliesOptOut"),
            totalPrefsRows:         sql<number>`COUNT(*)`.as("totalPrefsRows"),
          })
          .from(borrowerNotificationPrefs)
          .where(eq(borrowerNotificationPrefs.tenantId, tenant.id));

        const paymentRemindersOptOut = Number(optOutCounts?.paymentRemindersOptOut ?? 0);
        const docExpiryAlertsOptOut  = Number(optOutCounts?.docExpiryAlertsOptOut  ?? 0);
        const supportRepliesOptOut   = Number(optOutCounts?.supportRepliesOptOut   ?? 0);
        const totalPrefsRows         = Number(optOutCounts?.totalPrefsRows         ?? 0);

        // Skip if no borrowers have ever set prefs (nothing meaningful to report)
        if (totalPrefsRows === 0) continue;

        // 4. Fetch branding
        const [branding] = await db
          .select({
            companyName:  sql<string>`COALESCE(ts.companyName, t.name)`.as("companyName"),
            logoUrl:      sql<string>`COALESCE(ts.logoUrl, t.logoUrl)`.as("logoUrl"),
            primaryColor: sql<string>`COALESCE(ts.primaryColor, t.primaryColor)`.as("primaryColor"),
          })
          .from(tenants)
          .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
          .where(eq(tenants.id, tenant.id))
          .limit(1);

        const companyName  = branding?.companyName  ?? tenant.name;
        const logoUrl      = branding?.logoUrl      ?? "";
        const primaryColor = branding?.primaryColor ?? "#1e3a5f";

        // 5. Find tenant admin email
        const [adminUser] = await db
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(and(eq(users.tenantId, tenant.id), eq(users.role, "admin")))
          .limit(1);

        if (!adminUser?.email) continue;

        // 6. Build and send digest email
        const year = new Date().getFullYear();
        const logoHtml = logoUrl
          ? `<img src="${logoUrl}" alt="${companyName}" height="40" style="max-height:40px;display:block;margin:0 auto 8px;"/>`
          : "";

        const rowStyle = "padding:12px 16px;border-bottom:1px solid #eee;";
        const labelStyle = "color:#555;font-size:14px;";
        const valueStyle = "color:#1a1a1a;font-size:14px;font-weight:600;text-align:right;";
        const warnStyle  = "color:#dc2626;font-size:14px;font-weight:600;text-align:right;";

        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
<body style="font-family:Arial,sans-serif;background:#f5f5f5;margin:0;padding:0;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
      <tr><td style="background:${primaryColor};padding:24px 32px;text-align:center;">
        ${logoHtml}
        <span style="color:#ffffff;font-size:20px;font-weight:700;">${companyName}</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <h2 style="color:#1a1a1a;margin:0 0 8px;">Weekly Borrower Notification Opt-Out Digest</h2>
        <p style="color:#666;font-size:14px;margin:0 0 24px;">Here is a summary of borrowers who have opted out of specific notification types in your portfolio. Borrowers who opt out may miss important communications — consider reaching out directly.</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eee;border-radius:6px;overflow:hidden;margin-bottom:24px;">
          <tr style="background:#f9f9f9;">
            <td style="padding:10px 16px;font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Notification Type</td>
            <td style="padding:10px 16px;font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:right;">Opted Out</td>
            <td style="padding:10px 16px;font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:right;">Active Loans</td>
          </tr>
          <tr>
            <td style="${rowStyle}${labelStyle}">Payment Reminders</td>
            <td style="${rowStyle}${paymentRemindersOptOut > 0 ? warnStyle : valueStyle}">${paymentRemindersOptOut}</td>
            <td style="${rowStyle}${valueStyle}">${totalActiveLoans}</td>
          </tr>
          <tr>
            <td style="${rowStyle}${labelStyle}">Document Expiry Alerts</td>
            <td style="${rowStyle}${docExpiryAlertsOptOut > 0 ? warnStyle : valueStyle}">${docExpiryAlertsOptOut}</td>
            <td style="${rowStyle}${valueStyle}">${totalActiveLoans}</td>
          </tr>
          <tr>
            <td style="padding:12px 16px;${labelStyle}">Support Reply Notifications</td>
            <td style="padding:12px 16px;${supportRepliesOptOut > 0 ? warnStyle : valueStyle}">${supportRepliesOptOut}</td>
            <td style="padding:12px 16px;${valueStyle}">${totalActiveLoans}</td>
          </tr>
        </table>
        <p style="color:#888;font-size:13px;margin:0;">Borrowers can update their notification preferences at any time from their portal Overview tab. Log into your lender dashboard to view individual borrower preferences.</p>
      </td></tr>
      <tr><td style="background:#f9f9f9;padding:16px 32px;text-align:center;border-top:1px solid #eee;">
        <p style="color:#aaa;font-size:12px;margin:0;">&copy; ${year} ${companyName} via LendAutomate. This is an automated weekly digest.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

        await sendEmail({
          to:      adminUser.email,
          subject: `[${companyName}] Weekly Borrower Notification Opt-Out Digest`,
          html,
        });

        tenantsProcessed++;
      } catch (err: any) {
        errors.push(`Tenant ${tenant.id}: ${err?.message ?? String(err)}`);
      }
    }
  } catch (err: any) {
    errors.push(`Fatal: ${err?.message ?? String(err)}`);
  }

  return { tenantsProcessed, errors };
}

export function startNotifPrefDigestCron(): void {
  // Run every Monday at 08:00
  cron.schedule("0 8 * * 1", async () => {
    console.log("[notif-pref-digest] Running weekly notification preference digest...");
    const result = await runNotifPrefDigest();
    console.log(`[notif-pref-digest] Done — ${result.tenantsProcessed} tenants processed, ${result.errors.length} errors`);
    if (result.errors.length > 0) {
      console.error("[notif-pref-digest] Errors:", result.errors);
    }
  });
  console.log("[notif-pref-digest] Scheduled for every Monday at 08:00");
}
