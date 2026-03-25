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
} from "../drizzle/schema";
import { eq, and, lte, sql } from "drizzle-orm";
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

// ─── Scheduler ───────────────────────────────────────────────────────────────

/**
 * Start the modification expiry cron.
 * Runs daily at 02:00 server time.
 */
export function startModificationExpiryCron(): void {
  cron.schedule("0 0 2 * * *", async () => {
    console.log(`[ModificationExpiryCron] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await runModificationExpiryCron();
    } catch (err) {
      console.error("[ModificationExpiryCron] Unhandled error during scheduled run:", (err as Error)?.message);
    }
  });
  console.log("[ModificationExpiryCron] Scheduled — runs daily at 02:00.");
}
