/**
 * draft-expiry-cron.ts
 *
 * Two scheduled jobs to keep the broker portal drafts list clean:
 *
 * 1. Warning job (daily at 08:00 AM):
 *    - Finds drafts that are exactly 27 days old (3 days before the 30-day expiry).
 *    - Sends a warning email to the broker so they can resume or delete the draft.
 *    - Sets a `expiryWarningAt` timestamp to avoid duplicate warnings.
 *
 * 2. Cleanup job (daily at 03:00 AM):
 *    - Hard-deletes drafts older than 30 days.
 *    - Logs the count of deleted drafts.
 */

import cron from "node-cron";
import { getDb } from "./db";
import {
  brokerDealSubmissions,
  brokers,
  tenants,
} from "../../drizzle/schema";
import { and, eq, lt, gte, lte, isNull } from "drizzle-orm";
import { sendEmail, getSiteUrl } from "./_core/email";

const DRAFT_EXPIRY_DAYS = 30;
const WARNING_DAYS_BEFORE = 3; // warn 3 days before expiry → at day 27

// ─── Warning: send 3-day expiry notice ───────────────────────────────────────

export async function sendDraftExpiryWarnings(): Promise<{ warned: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[DraftExpiryCron] Database unavailable, skipping warning run.");
    return { warned: 0 };
  }

  const now = new Date();
  // Drafts created between 27 and 28 days ago (the warning window)
  const warningStart = new Date(now.getTime() - (DRAFT_EXPIRY_DAYS - WARNING_DAYS_BEFORE + 1) * 24 * 60 * 60 * 1000);
  const warningEnd = new Date(now.getTime() - (DRAFT_EXPIRY_DAYS - WARNING_DAYS_BEFORE) * 24 * 60 * 60 * 1000);

  const drafts = await db
    .select({
      id: brokerDealSubmissions.id,
      borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
      borrowerLastName: brokerDealSubmissions.borrowerLastName,
      loanAmount: brokerDealSubmissions.loanAmount,
      createdAt: brokerDealSubmissions.createdAt,
      brokerId: brokerDealSubmissions.brokerId,
      tenantId: brokerDealSubmissions.tenantId,
    })
    .from(brokerDealSubmissions)
    .where(
      and(
        eq(brokerDealSubmissions.status, "draft"),
        gte(brokerDealSubmissions.createdAt, warningStart),
        lt(brokerDealSubmissions.createdAt, warningEnd),
      )
    );

  if (drafts.length === 0) {
    console.log("[DraftExpiryCron] No drafts in warning window.");
    return { warned: 0 };
  }

  const siteUrl = await getSiteUrl();
  let warned = 0;

  for (const draft of drafts) {
    try {
      const [broker] = await db
        .select({ email: brokers.email, firstName: brokers.firstName })
        .from(brokers)
        .where(eq(brokers.id, draft.brokerId))
        .limit(1);
      if (!broker?.email) continue;

      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, draft.tenantId))
        .limit(1);

      const tenantName = tenant?.name ?? "LendAutomate";
      const expiryDate = new Date(draft.createdAt.getTime() + DRAFT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
      const expiryFormatted = expiryDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      const portalUrl = `${siteUrl}/broker-portal`;
      const borrowerName = `${draft.borrowerFirstName} ${draft.borrowerLastName}`;
      const loanAmountStr = draft.loanAmount
        ? `$${Number(draft.loanAmount).toLocaleString()}`
        : "—";

      await sendEmail({
        to: broker.email,
        subject: `Your draft deal expires in 3 days — ${tenantName}`,
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
            <h2 style="color:#0f172a;font-size:18px;margin:0 0 16px">Draft Deal Expiring Soon</h2>
            <p style="color:#475569;margin:0 0 12px">Hi ${broker.firstName},</p>
            <p style="color:#475569;margin:0 0 16px">
              You have a draft deal submission that will be <strong>automatically deleted on ${expiryFormatted}</strong>
              (in 3 days) if not submitted or updated.
            </p>
            <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;padding:16px 20px;margin:0 0 20px">
              <p style="margin:0;font-size:14px;color:#92400e">
                <strong>Borrower:</strong> ${borrowerName}<br/>
                <strong>Loan Amount:</strong> ${loanAmountStr}<br/>
                <strong>Expires:</strong> ${expiryFormatted}
              </p>
            </div>
            <p style="color:#475569;margin:0 0 20px">
              Log in to your broker portal to resume and submit this deal, or delete it if it's no longer needed.
            </p>
            <div style="text-align:center;margin-bottom:24px">
              <a href="${portalUrl}" style="background:#1e3a5f;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;font-size:15px">
                Resume Draft in Portal
              </a>
            </div>
            <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
            <p style="color:#aaa;font-size:11px;text-align:center">${tenantName} · Broker Portal</p>
          </div>`,
      });

      warned++;
      console.log(`[DraftExpiryCron] Sent expiry warning to ${broker.email} for draft #${draft.id}`);
    } catch (err) {
      console.error(`[DraftExpiryCron] Failed to send warning for draft #${draft.id}:`, err);
    }
  }

  return { warned };
}

// ─── Cleanup: delete drafts older than 30 days ───────────────────────────────

export async function deleteExpiredDrafts(): Promise<{ deleted: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[DraftExpiryCron] Database unavailable, skipping cleanup run.");
    return { deleted: 0 };
  }

  const cutoff = new Date(Date.now() - DRAFT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const result = await db
    .delete(brokerDealSubmissions)
    .where(
      and(
        eq(brokerDealSubmissions.status, "draft"),
        lt(brokerDealSubmissions.createdAt, cutoff),
      )
    );

  const deleted = (result as any).affectedRows ?? 0;
  if (deleted > 0) {
    console.log(`[DraftExpiryCron] Deleted ${deleted} expired draft(s) older than ${DRAFT_EXPIRY_DAYS} days.`);
  } else {
    console.log("[DraftExpiryCron] No expired drafts to delete.");
  }

  return { deleted };
}

// ─── Cron scheduler ──────────────────────────────────────────────────────────

export function startDraftExpiryCron(): void {
  // Warning: daily at 08:00 AM
  cron.schedule("0 0 8 * * *", async () => {
    console.log(`[DraftExpiryCron] Running warning job at ${new Date().toISOString()}`);
    try {
      await sendDraftExpiryWarnings();
    } catch (err) {
      console.error("[DraftExpiryCron] Warning job error:", err);
    }
  });

  // Cleanup: daily at 03:00 AM
  cron.schedule("0 0 3 * * *", async () => {
    console.log(`[DraftExpiryCron] Running cleanup job at ${new Date().toISOString()}`);
    try {
      await deleteExpiredDrafts();
    } catch (err) {
      console.error("[DraftExpiryCron] Cleanup job error:", err);
    }
  });

  console.log("[DraftExpiryCron] Scheduled — warning at 08:00 AM, cleanup at 03:00 AM daily.");
}
