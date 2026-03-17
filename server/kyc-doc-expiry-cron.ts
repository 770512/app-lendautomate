/**
 * kyc-doc-expiry-cron.ts
 *
 * Daily job that:
 * 1. Finds kyc_documents whose expiresAt is in the past and whose parent
 *    kyc_verification is still "approved" or "in_progress".
 * 2. Marks those verifications as "expired".
 * 3. Notifies the tenant owner so they can re-initiate KYC.
 *
 * Runs every day at 07:00 server time.
 */

import cron from "node-cron";
import { getDb } from "./db";
import { kycDocuments, kycVerifications, tenants, users } from "../drizzle/schema";
import { eq, and, lt, inArray, or } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ExpiredVerificationSummary {
  verificationId: number;
  tenantId: number;
  subjectName: string;
  dealId: number | null;
  loanId: number | null;
  expiredDocTypes: string[];
}

// ── Core logic (exported for testing) ────────────────────────────────────────

export async function runKycDocExpiryCheck(): Promise<{
  processed: number;
  expired: number;
  errors: string[];
}> {
  const db = await getDb();
  if (!db) return { processed: 0, expired: 0, errors: ["DB unavailable"] };

  const now = new Date();
  const errors: string[] = [];
  let processed = 0;
  let expired = 0;

  try {
    // 1. Find all documents that have passed their expiry date
    const expiredDocs = await db
      .select({
        id: kycDocuments.id,
        verificationId: kycDocuments.verificationId,
        tenantId: kycDocuments.tenantId,
        documentType: kycDocuments.documentType,
        expiresAt: kycDocuments.expiresAt,
      })
      .from(kycDocuments)
      .where(
        and(
          lt(kycDocuments.expiresAt, now),
          // Only ID-bearing documents have meaningful expiry dates
          inArray(kycDocuments.documentType, ["id_front", "id_back", "passport", "drivers_license"])
        )
      );

    if (expiredDocs.length === 0) {
      console.log("[KycDocExpiry] No expired documents found.");
      return { processed: 0, expired: 0, errors: [] };
    }

    // 2. Group by verificationId
    const byVerification = new Map<number, ExpiredVerificationSummary>();
    for (const doc of expiredDocs) {
      if (!byVerification.has(doc.verificationId)) {
        byVerification.set(doc.verificationId, {
          verificationId: doc.verificationId,
          tenantId: doc.tenantId,
          subjectName: "",
          dealId: null,
          loanId: null,
          expiredDocTypes: [],
        });
      }
      byVerification.get(doc.verificationId)!.expiredDocTypes.push(doc.documentType);
    }

    const verificationIds = Array.from(byVerification.keys());
    processed = verificationIds.length;

    // 3. Fetch the verification rows to check current status
    const verifications = await db
      .select({
        id: kycVerifications.id,
        tenantId: kycVerifications.tenantId,
        status: kycVerifications.status,
        subjectName: kycVerifications.subjectName,
        dealId: kycVerifications.dealId,
        loanId: kycVerifications.loanId,
      })
      .from(kycVerifications)
      .where(
        and(
          inArray(kycVerifications.id, verificationIds),
          // Only flag verifications that are still active
          or(
            eq(kycVerifications.status, "approved"),
            eq(kycVerifications.status, "in_progress"),
            eq(kycVerifications.status, "needs_review")
          )
        )
      );

    if (verifications.length === 0) {
      console.log("[KycDocExpiry] No active verifications with expired documents.");
      return { processed, expired: 0, errors: [] };
    }

    // 4. Mark those verifications as expired
    const toExpireIds = verifications.map((v) => v.id);
    await db
      .update(kycVerifications)
      .set({ status: "expired" })
      .where(inArray(kycVerifications.id, toExpireIds));

    expired = toExpireIds.length;
    console.log(`[KycDocExpiry] Marked ${expired} verification(s) as expired.`);

    // 5. Enrich summary with subject names
    for (const v of verifications) {
      const entry = byVerification.get(v.id);
      if (entry) {
        entry.subjectName = v.subjectName;
        entry.dealId = v.dealId ?? null;
        entry.loanId = v.loanId ?? null;
      }
    }

    // 6. Group by tenant and send one notification per tenant
    const byTenant = new Map<number, ExpiredVerificationSummary[]>();
    for (const v of verifications) {
      if (!byTenant.has(v.tenantId)) byTenant.set(v.tenantId, []);
      byTenant.get(v.tenantId)!.push(byVerification.get(v.id)!);
    }

    for (const [tenantId, summaries] of byTenant) {
      try {
        const rows = summaries
          .map(
            (s) =>
              `• ${s.subjectName} (Verification #${s.verificationId}${s.dealId ? `, Deal #${s.dealId}` : ""}${s.loanId ? `, Loan #${s.loanId}` : ""}) — expired doc(s): ${s.expiredDocTypes.join(", ")}`
          )
          .join("\n");

        await notifyOwner({
          title: `KYC Alert: ${summaries.length} verification(s) expired`,
          content: `The following KYC verifications have been automatically marked as expired because one or more identity documents have passed their expiry date. Please re-initiate KYC for each subject.\n\n${rows}`,
        });
        console.log(`[KycDocExpiry] Notified owner for tenant ${tenantId} (${summaries.length} expired).`);
      } catch (notifyErr) {
        const msg = `Failed to notify tenant ${tenantId}: ${(notifyErr as Error).message}`;
        errors.push(msg);
        console.error(`[KycDocExpiry] ${msg}`);
      }
    }
  } catch (err) {
    const msg = `Unexpected error: ${(err as Error).message}`;
    errors.push(msg);
    console.error(`[KycDocExpiry] ${msg}`);
  }

  return { processed, expired, errors };
}

// ── Cron registration ─────────────────────────────────────────────────────────

export function startKycDocExpiryCron(): void {
  // Every day at 07:00 server time
  cron.schedule("0 7 * * *", async () => {
    console.log("[KycDocExpiry] Running daily document expiry check...");
    const result = await runKycDocExpiryCheck();
    console.log(
      `[KycDocExpiry] Done — processed: ${result.processed}, expired: ${result.expired}, errors: ${result.errors.length}`
    );
  });
  console.log("[KycDocExpiry] Cron scheduled (daily at 07:00).");
}
