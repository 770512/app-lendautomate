/**
 * suspicious-login-digest-cron.ts
 *
 * Daily job that emails each tenant's admin users a summary of loans that
 * triggered the suspicious-login alert (3+ distinct IPs within 24 hours).
 *
 * Schedule: every day at 07:00 server time.
 * Recipients: all users with role = 'admin' or 'super_admin' in each tenant.
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  borrowerAccessLog,
  loans,
  tenants,
  tenantSettings,
  users,
} from "../../drizzle/schema";
import { and, eq, gte, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ── HTML email builder ────────────────────────────────────────────────────────
export interface SuspiciousLoan {
  loanId: number;
  loanNumber: string;
  borrowerName: string;
  ipCount: number;
}

export function buildHtmlEmail(
  adminName: string,
  tenantName: string,
  suspiciousLoans: SuspiciousLoan[],
  reportDate: Date,
): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const rows = suspiciousLoans
    .map(
      (l) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb">${l.loanNumber}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb">${l.borrowerName}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:center">
          <strong style="color:#dc2626">${l.ipCount}</strong>
        </td>
      </tr>`,
    )
    .join("");

  return `
    <div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1a1a1a">
      <div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0">
        <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.5px">
          🛡 Suspicious Login Alert — ${tenantName}
        </span>
      </div>
      <div style="padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <p>Hi ${adminName},</p>
        <p>
          The following <strong>${suspiciousLoans.length} loan(s)</strong> triggered the
          suspicious-login alert on <strong>${fmt(reportDate)}</strong> — each had
          <strong>3 or more distinct IP addresses</strong> log into the borrower portal
          within the past 24 hours.
        </p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0">
          <thead>
            <tr style="background:#f3f4f6">
              <th style="padding:8px 12px;text-align:left;font-size:13px">Loan Number</th>
              <th style="padding:8px 12px;text-align:left;font-size:13px">Borrower Name</th>
              <th style="padding:8px 12px;text-align:center;font-size:13px">Distinct IPs (24 h)</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p>
          Please review the <em>Access History</em> card on each loan's detail page
          for the full login timeline and IP geolocation data.
        </p>
        <p style="color:#6b7280;font-size:12px;margin-top:32px">
          This digest is sent automatically every day at 07:00 by LendAutomate.
          To adjust the suspicious-login IP threshold, visit
          <em>Settings → Borrower Portal → Fraud Detection</em>.
        </p>
      </div>
    </div>
  `;
}

// ── Core job function ─────────────────────────────────────────────────────────
export async function sendSuspiciousLoginDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[SuspiciousLoginDigest] Database not available");
    return;
  }

  const now = new Date();
  const windowStart = Date.now() - 24 * 60 * 60 * 1000;

  try {
    // 1. Fetch all access log rows in the 24-hour window across all tenants
    const logRows = await db
      .select({
        tenantId: borrowerAccessLog.tenantId,
        loanId: borrowerAccessLog.loanId,
        ipAddress: borrowerAccessLog.ipAddress,
      })
      .from(borrowerAccessLog)
      .where(gte(borrowerAccessLog.loggedInAt, windowStart));

    if (logRows.length === 0) {
      console.log("[SuspiciousLoginDigest] No access log entries in the past 24 hours — skipping");
      return;
    }

    // 2. Group by tenantId → loanId → distinct IPs
    const tenantLoanIpMap = new Map<number, Map<number, Set<string>>>();
    for (const row of logRows) {
      if (!row.tenantId || !row.loanId || !row.ipAddress) continue;
      if (!tenantLoanIpMap.has(row.tenantId)) {
        tenantLoanIpMap.set(row.tenantId, new Map());
      }
      const loanIpMap = tenantLoanIpMap.get(row.tenantId)!;
      if (!loanIpMap.has(row.loanId)) loanIpMap.set(row.loanId, new Set());
      loanIpMap.get(row.loanId)!.add(row.ipAddress);
    }

    // 3. For each tenant, determine threshold and find suspicious loans
    for (const [tenantId, loanIpMap] of tenantLoanIpMap) {
      // Read per-channel thresholds and digest opt-out flag
      const [settings] = await db
        .select({
          otp: tenantSettings.suspiciousIpThresholdOtp,
          ln: tenantSettings.suspiciousIpThresholdLastName,
          suspiciousLoginDigestEnabled: tenantSettings.suspiciousLoginDigestEnabled,
        })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      // Sprint 62: skip digest if tenant has opted out
      if (settings?.suspiciousLoginDigestEnabled === false) {
        console.log(`[SuspiciousLoginDigest] Digest disabled for tenant ${tenantId} — skipping`);
        continue;
      }
      const ipThreshold = Math.min(settings?.otp ?? 5, settings?.ln ?? 2);

      const suspiciousLoanIds = [...loanIpMap.entries()]
        .filter(([, ips]) => ips.size >= ipThreshold)
        .map(([loanId, ips]) => ({ loanId, ipCount: ips.size }));

      if (suspiciousLoanIds.length === 0) continue;

      // 4. Fetch loan details (loanNumber, borrowerName)
      const loanDetails = await db
        .select({
          id: loans.id,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
        })
        .from(loans)
        .where(eq(loans.tenantId, tenantId));

      const loanMap = new Map(loanDetails.map((l) => [l.id, l]));

      const suspiciousLoans: SuspiciousLoan[] = suspiciousLoanIds.map(({ loanId, ipCount }) => {
        const loan = loanMap.get(loanId);
        return {
          loanId,
          loanNumber: loan?.loanNumber ?? `#${loanId}`,
          borrowerName: loan
            ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Unknown"
            : "Unknown",
          ipCount,
        };
      });

      // 5. Fetch tenant name for email branding
      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);
      const tenantName = tenant?.name ?? "Your Platform";

      // 6. Fetch admin users for this tenant
      const admins = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenantId),
            or(eq(users.role, "admin"), eq(users.role, "super_admin")),
          ),
        );

      if (admins.length === 0) {
        console.warn(`[SuspiciousLoginDigest] No admin users for tenant ${tenantId}`);
        continue;
      }

      // 7. Send digest email to each admin
      for (const admin of admins) {
        if (!admin.email) continue;
        try {
          await sendEmail({
            to: admin.email,
            subject: `[LendAutomate] Suspicious Login Alert — ${suspiciousLoans.length} loan(s) flagged — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
            html: buildHtmlEmail(admin.name ?? "Admin", tenantName, suspiciousLoans, now),
          });
          console.log(
            `[SuspiciousLoginDigest] Sent to ${admin.email} (tenant ${tenantId}, ${suspiciousLoans.length} flagged loans)`,
          );
        } catch (err) {
          console.error(`[SuspiciousLoginDigest] Failed to send to ${admin.email}:`, err);
        }
      }
    }
  } catch (err) {
    console.error("[SuspiciousLoginDigest] Unhandled error:", err);
  }
}

// ── Cron registration ─────────────────────────────────────────────────────────
/**
 * Start the suspicious-login digest cron.
 * Runs every day at 07:00 server time.
 * Cron expression: 0 0 7 * * *  (sec min hour dom month dow)
 */
export function startSuspiciousLoginDigestCron(): void {
  cron.schedule("0 0 7 * * *", async () => {
    console.log(
      `[SuspiciousLoginDigestCron] Starting scheduled run at ${new Date().toISOString()}`,
    );
    try {
      await sendSuspiciousLoginDigest();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[SuspiciousLoginDigestCron] Unhandled error:", message);
    }
  });
  console.log(
    "[SuspiciousLoginDigestCron] Scheduled — runs every day at 07:00 to send suspicious-login digest emails.",
  );
}
