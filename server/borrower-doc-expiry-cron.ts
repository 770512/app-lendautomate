/**
 * borrower-doc-expiry-cron.ts  (F7)
 *
 * Daily job at 07:30 that:
 *  - Flags docs within 30 days of expiry with a "warning" in the activity log
 *  - Notifies the lender of any docs that have already expired
 */
import cron from "node-cron";
import { getDb } from "./db";
import { borrowerSubmittedDocs, loans, tenants, borrowerActivityLog } from "../drizzle/schema";
import { eq, and, lt, gte, isNotNull, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

export async function runBorrowerDocExpiryCheck(): Promise<{ warned: number; expired: number; errors: string[] }> {
  let warned = 0;
  let expired = 0;
  const errors: string[] = [];
  try {
    const db = await getDb();
    if (!db) return { warned, expired, errors };

    const now = Date.now();
    const in30Days = now + 30 * 24 * 60 * 60 * 1000;

    // Docs expiring within 30 days (but not yet expired)
    const warnDocs = await db.select({
      id: borrowerSubmittedDocs.id,
      loanId: borrowerSubmittedDocs.loanId,
      tenantId: borrowerSubmittedDocs.tenantId,
      documentName: borrowerSubmittedDocs.documentName,
      expiresAt: borrowerSubmittedDocs.expiresAt,
      loanNumber: loans.loanNumber,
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

    // Docs that have already expired
    const expiredDocs = await db.select({
      id: borrowerSubmittedDocs.id,
      loanId: borrowerSubmittedDocs.loanId,
      tenantId: borrowerSubmittedDocs.tenantId,
      documentName: borrowerSubmittedDocs.documentName,
      expiresAt: borrowerSubmittedDocs.expiresAt,
      loanNumber: loans.loanNumber,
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

    // Write activity log entries for expiring docs
    for (const doc of warnDocs) {
      try {
        const daysLeft = Math.ceil(((doc.expiresAt ?? 0) - now) / 86400000);
        await db.insert(borrowerActivityLog).values({
          loanId: doc.loanId,
          tenantId: doc.tenantId,
          eventType: "document_expiry_warning",
          description: `Document "${doc.documentName}" expires in ${daysLeft} day(s)`,
        });
        warned++;
      } catch (_e) { /* non-fatal */ }
    }

    // Notify owner about expired docs
    if (expiredDocs.length > 0) {
      const rows = expiredDocs.map(d => `• Loan ${d.loanNumber ?? d.loanId} — ${d.documentName} (expired ${new Date(d.expiresAt ?? 0).toLocaleDateString()})`).join("\n");
      await notifyOwner({
        title: `${expiredDocs.length} borrower document(s) have expired`,
        content: `The following accepted borrower documents have passed their expiry date and may need renewal:\n\n${rows}`,
      });
      expired = expiredDocs.length;
    }
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { warned, expired, errors };
}

export function startBorrowerDocExpiryCron(): void {
  cron.schedule("0 30 7 * * *", async () => {
    console.log("[BorrowerDocExpiry] Running daily document expiry check...");
    const result = await runBorrowerDocExpiryCheck();
    console.log(`[BorrowerDocExpiry] warned=${result.warned}, expired=${result.expired}, errors=${result.errors.length}`);
  });
  console.log("[BorrowerDocExpiry] Scheduled (daily at 07:30).");
}
