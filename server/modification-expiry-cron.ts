/**
 * Modification Expiry Cron
 *
 * Runs daily at 02:00.
 * For each tenant, finds pending loan modifications whose `expiresAt`
 * timestamp has passed and auto-rejects them, recording a history entry
 * and sending email + owner notifications.
 *
 * The expiry window is configurable per tenant via
 * `tenantSettings.modificationExpiryDays` (default: 30 days).
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  loanModifications,
  modificationHistory,
  loans,
  tenants,
  tenantSettings,
} from "../../drizzle/schema";
import { eq, and, lte, gte, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

const AUTO_REJECT_REASON = "Automatically rejected: modification request expired without a decision.";

// ─── Core logic (exported for testing) ───────────────────────────────────────

export async function runModificationExpiryCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[ModificationExpiryCron] Database unavailable — skipping run.");
    return;
  }

  const now = new Date();

  // Find all pending modifications whose expiresAt has passed
  const expiredMods = await db
    .select()
    .from(loanModifications)
    .where(
      and(
        eq(loanModifications.status, "pending_approval"),
        lte(loanModifications.expiresAt, now),
      )
    );

  if (expiredMods.length === 0) {
    console.log(`[ModificationExpiryCron] No expired modifications found at ${now.toISOString()}.`);
    return;
  }

  console.log(`[ModificationExpiryCron] Found ${expiredMods.length} expired modification(s) to auto-reject.`);

  for (const mod of expiredMods) {
    try {
      // Auto-reject the modification
      await db
        .update(loanModifications)
        .set({
          status: "rejected",
          rejectionReason: AUTO_REJECT_REASON,
          autoRejectedAt: now,
        })
        .where(eq(loanModifications.id, mod.id));

      // Write history entry
      await db.insert(modificationHistory).values({
        loanId: parseInt(mod.loanId, 10),
        modificationId: mod.id,
        tenantId: parseInt(mod.tenantId, 10),
        fieldName: mod.fieldName,
        oldValue: mod.oldValue,
        newValue: mod.newValue,
        changedBy: "System (auto-reject)",
        changedAt: now,
        notes: AUTO_REJECT_REASON,
      });

      // Fetch loan for borrower email
      const [loan] = await db
        .select()
        .from(loans)
        .where(eq(loans.id, parseInt(mod.loanId, 10)))
        .limit(1);

      // Fetch tenant name
      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, mod.tenantId))
        .limit(1);

      const lenderName = tenant?.name ?? "Your Lender";
      const borrowerName = loan
        ? `${loan.borrowerFirstName} ${loan.borrowerLastName}`
        : "Borrower";

      const typeLabel = ({
        rate_change: "Interest Rate Change",
        term_extension: "Term Extension",
        principal_adjustment: "Principal Adjustment",
        forbearance: "Forbearance Agreement",
        other: "Loan Modification",
      } as Record<string, string>)[mod.modType] ?? mod.modType;

      // Email the borrower if they have an email address
      if (loan?.borrowerEmail) {
        try {
          await sendEmail({
            to: loan.borrowerEmail,
            subject: `Loan Modification Expired — ${typeLabel}`,
            html: `
              <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
                <h2 style="color:#b91c1c">Modification Request Expired</h2>
                <p>Dear ${borrowerName},</p>
                <p>Your loan modification request (<strong>${typeLabel}</strong>) for loan <strong>#${mod.loanId}</strong>
                   has expired without a decision and has been automatically closed.</p>
                <p><strong>Reason:</strong> ${AUTO_REJECT_REASON}</p>
                <p>If you still require a modification, please contact ${lenderName} to submit a new request.</p>
              </div>
            `,
          });
        } catch (emailErr) {
          console.error(`[ModificationExpiryCron] Failed to email borrower for mod #${mod.id}:`, emailErr);
        }
      }

      // Notify the platform owner
      try {
        await notifyOwner({
          title: `Modification #${mod.id} Auto-Rejected (Expired)`,
          content: `${typeLabel} for Loan #${mod.loanId} (${borrowerName}) was automatically rejected because it expired on ${mod.expiresAt?.toLocaleDateString() ?? "unknown date"}.`,
        });
      } catch { /* non-fatal */ }

      console.log(`[ModificationExpiryCron] Auto-rejected modification #${mod.id} for loan #${mod.loanId}.`);
    } catch (err) {
      console.error(`[ModificationExpiryCron] Failed to auto-reject modification #${mod.id}:`, err);
    }
  }

  console.log(`[ModificationExpiryCron] Completed run: auto-rejected ${expiredMods.length} modification(s).`);
}

// ─── 1-Day Expiry Alert ───────────────────────────────────────────────────────

/**
 * Sends in-app bell notifications for modifications expiring within the next 24 hours.
 * Exported for testing.
 */
export async function runModificationExpiryAlertCron(): Promise<{ alerted: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[ModificationExpiryAlert] Database unavailable — skipping run.");
    return { alerted: 0 };
  }

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const soonMods = await db
    .select()
    .from(loanModifications)
    .where(
      and(
        eq(loanModifications.status, "pending_approval"),
        gte(loanModifications.expiresAt, now),
        lte(loanModifications.expiresAt, in24h),
      )
    );

  if (soonMods.length === 0) {
    console.log(`[ModificationExpiryAlert] No modifications expiring in next 24h at ${now.toISOString()}.`);
    return { alerted: 0 };
  }

  console.log(`[ModificationExpiryAlert] Found ${soonMods.length} modification(s) expiring within 24h.`);

  for (const mod of soonMods) {
    try {
      const typeLabel = ({
        rate_change: "Interest Rate Change",
        term_extension: "Term Extension",
        principal_adjustment: "Principal Adjustment",
        forbearance: "Forbearance Agreement",
        other: "Loan Modification",
      } as Record<string, string>)[mod.modType] ?? mod.modType;

      const expiresAt = mod.expiresAt ? new Date(mod.expiresAt) : null;
      const hoursLeft = expiresAt ? Math.round((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60)) : null;
      const timeLabel = hoursLeft != null ? `${hoursLeft}h` : "<24h";

      await notifyOwner({
        title: `⏰ Modification Expiring Soon — ${timeLabel} Left`,
        content: `${typeLabel} for Loan #${mod.loanId} (Modification #${mod.id}) expires in ~${timeLabel}. Review and approve or reject before it auto-expires.`,
      });

      console.log(`[ModificationExpiryAlert] Alerted for modification #${mod.id} (expires in ~${timeLabel}).`);
    } catch (err) {
      console.error(`[ModificationExpiryAlert] Failed to alert for modification #${mod.id}:`, err);
    }
  }

  return { alerted: soonMods.length };
}

// ─── Scheduler ───────────────────────────────────────────────────────────────

/**
 * Start the modification expiry cron.
 * Runs daily at 02:00 server time.
 * Also starts the 1-day expiry alert cron (runs daily at 08:00).
 */
export function startModificationExpiryCron(): void {
  // Auto-reject expired modifications — daily at 02:00
  cron.schedule("0 0 2 * * *", async () => {
    console.log(`[ModificationExpiryCron] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await runModificationExpiryCron();
    } catch (err) {
      console.error("[ModificationExpiryCron] Unhandled error during scheduled run:", (err as Error)?.message);
    }
  });
  console.log("[ModificationExpiryCron] Scheduled — runs daily at 02:00.");

  // 1-day expiry alert — daily at 08:00 (business hours)
  cron.schedule("0 0 8 * * *", async () => {
    console.log(`[ModificationExpiryAlert] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await runModificationExpiryAlertCron();
    } catch (err) {
      console.error("[ModificationExpiryAlert] Unhandled error during scheduled run:", (err as Error)?.message);
    }
  });
  console.log("[ModificationExpiryAlert] Scheduled — runs daily at 08:00.");
}
