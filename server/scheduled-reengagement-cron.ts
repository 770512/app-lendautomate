/**
 * Batch 33: Scheduled Re-engagement Campaign Dispatcher
 * Runs every 15 minutes — dispatches campaigns whose scheduledForMs has passed.
 */
import { sendEmail } from "./_core/email";

export async function runScheduledReengagementCron() {
  const { db } = await import("./db");
  const { scheduledReengagementCampaigns, borrowerReengagementLog, loans, borrowerPortalBranding } =
    await import("../drizzle/schema");
  const { eq, and, lte } = await import("drizzle-orm");

  const now = Date.now();
  const pending = await db.select().from(scheduledReengagementCampaigns)
    .where(and(
      eq(scheduledReengagementCampaigns.status, "pending"),
      lte(scheduledReengagementCampaigns.scheduledForMs, now),
    ));

  for (const campaign of pending) {
    try {
      const cutoffMs = now - campaign.rangeDays * 24 * 60 * 60 * 1000;
      const allLoans = await db.select().from(loans)
        .where(and(eq(loans.tenantId, campaign.tenantId), eq(loans.status, "active")));

      const branding = await db.select().from(borrowerPortalBranding)
        .where(eq(borrowerPortalBranding.tenantId, campaign.tenantId)).limit(1);
      const companyName = branding[0]?.companyName ?? "Your Lender";
      const logoUrl = branding[0]?.logoUrl ?? "";
      const primaryColor = branding[0]?.primaryColor ?? "#2563eb";
      const portalDomain = branding[0]?.customDomain
        ? `https://${branding[0].customDomain}`
        : `https://app.lendautomate.com`;

      let sentCount = 0;
      for (const loan of allLoans) {
        if (!loan.borrowerEmail) continue;
        const { borrowerAccessLog } = await import("../drizzle/schema");
        const lastLogin = await db.select({ loggedInAt: borrowerAccessLog.loggedInAt })
          .from(borrowerAccessLog)
          .where(eq(borrowerAccessLog.loanId, loan.id))
          .limit(1);
        const lastLoginMs = lastLogin[0]?.loggedInAt ?? 0;
        if (lastLoginMs >= cutoffMs) continue;

        const portalUrl = `${portalDomain}/borrower-portal?loan=${loan.loanNumber}`;
        const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
          ${logoUrl ? `<img src="${logoUrl}" alt="${companyName}" style="height:48px;margin-bottom:16px">` : `<h2 style="color:${primaryColor}">${companyName}</h2>`}
          <h2 style="color:${primaryColor}">We miss you!</h2>
          <p>Hi ${loan.borrowerName ?? "there"},</p>
          <p>It has been a while since you last visited your loan portal. Log in to check your balance, upload documents, or request a payment plan.</p>
          <p><a href="${portalUrl}" style="background:${primaryColor};color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin:16px 0">Visit Your Portal</a></p>
          <p style="color:#888;font-size:12px">&copy; ${new Date().getFullYear()} ${companyName}. This email was sent to ${loan.borrowerEmail}.</p>
        </body></html>`;

        await sendEmail({
          to: loan.borrowerEmail,
          subject: `${companyName}: Your loan portal is waiting for you`,
          html,
        });

        await db.insert(borrowerReengagementLog).values({
          tenantId: campaign.tenantId,
          loanId: loan.id,
          borrowerEmail: loan.borrowerEmail,
          borrowerName: loan.borrowerName ?? "",
          sentByUserId: campaign.createdByUserId ?? 0,
          sentAt: Date.now(),
          emailDelivered: 1,
        });
        sentCount++;
      }

      await db.update(scheduledReengagementCampaigns)
        .set({ status: "sent", sentAt: Date.now(), sentCount, totalRecipients: sentCount })
        .where(eq(scheduledReengagementCampaigns.id, campaign.id));

      console.log(`[ScheduledReengagement] Campaign ${campaign.id}: sent ${sentCount} emails`);
    } catch (err) {
      console.error(`[ScheduledReengagement] Campaign ${campaign.id} failed:`, err);
    }
  }
}
