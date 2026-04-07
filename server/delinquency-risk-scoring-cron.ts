/**
 * AI Delinquency Risk Scoring Cron — Roadmap Item #3
 *
 * Runs nightly at 03:00 AM. For every active/delinquent loan across all tenants,
 * computes a risk score (1–10, 10 = highest risk) based on:
 *   - Days past due (DPD) trend
 *   - Payment consistency (missed / late payments in last 6 months)
 *   - LTV (loan-to-value ratio)
 *   - Loan age (months since funded)
 *   - Loan status
 *
 * The score is stored in loans.riskScore and loans.riskScoredAt.
 * A history entry is also written to loan_risk_history for the 30-day sparkline.
 *
 * Threshold alerts:
 *   - If riskScore >= tenant's loanRiskScoreAlertThreshold (default 7),
 *     a lenderNotification is sent to the assigned servicing specialist.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { loans, paymentTransactions, deals, loanRiskHistory, lenderNotifications, users } from "../../drizzle/schema";
import { eq, and, inArray, gte } from "drizzle-orm";
import { getTenantSettings } from "./db";
import { sendEmail } from "./_core/email";

// ─── Scoring logic ────────────────────────────────────────────────────────────

interface LoanRow {
  id: number;
  tenantId: number;
  loanNumber: string;
  assignedSV: number | null;
  status: string;
  daysDelinquent: number;
  originalPrincipal: string | null;
  currentPrincipal: string | null;
  interestRate: string | null;
  fundedDate: Date | null;
  dealLtv: string | null;
  dealArvLtv: string | null;
}

interface PaymentRow {
  loanId: number;
  type: string;
  createdAt: Date;
}

function computeRiskScore(
  loan: LoanRow,
  recentPayments: PaymentRow[]
): number {
  let score = 1;

  // 1. Status component (0–3 pts)
  if (loan.status === "default" || loan.status === "foreclosure" || loan.status === "charged_off") {
    score += 3;
  } else if (loan.status === "delinquent") {
    score += 2;
  } else if (loan.status === "active") {
    score += 0;
  }

  // 2. Days past due component (0–3 pts)
  const dpd = loan.daysDelinquent ?? 0;
  if (dpd >= 90) score += 3;
  else if (dpd >= 60) score += 2;
  else if (dpd >= 30) score += 1;
  else if (dpd >= 15) score += 0.5;

  // 3. Payment consistency — count missed/NSF payments in last 6 months (0–2 pts)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const loanPayments = recentPayments.filter(p => p.loanId === loan.id);
  const badPayments = loanPayments.filter(
    p => (p.type === "nsf" || p.type === "reversal") && p.createdAt >= sixMonthsAgo
  ).length;
  if (badPayments >= 3) score += 2;
  else if (badPayments >= 1) score += 1;

  // 4. LTV component (0–1.5 pts)
  const ltvRaw = parseFloat(String(loan.dealLtv ?? loan.dealArvLtv ?? 0));
  if (ltvRaw >= 85) score += 1.5;
  else if (ltvRaw >= 75) score += 1;
  else if (ltvRaw >= 65) score += 0.5;

  // 5. Loan age — very new loans (<3 months) carry slightly higher uncertainty (0–0.5 pts)
  if (loan.fundedDate) {
    const ageMonths = (Date.now() - new Date(loan.fundedDate).getTime()) / (1000 * 60 * 60 * 24 * 30);
    if (ageMonths < 3) score += 0.5;
  }

  return Math.min(10, Math.max(1, Math.round(score)));
}

// ─── Main runner ──────────────────────────────────────────────────────────────

export async function runDelinquencyRiskScoringCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[DelinquencyRiskScoring] DB not available, skipping.");
    return;
  }

  // Fetch all active/delinquent/default loans (join deals for LTV)
  const targetLoans = await db
    .select({
      id: loans.id,
      tenantId: loans.tenantId,
      loanNumber: loans.loanNumber,
      assignedSV: loans.assignedSV,
      status: loans.status,
      daysDelinquent: loans.daysDelinquent,
      originalPrincipal: loans.originalPrincipal,
      currentPrincipal: loans.currentPrincipal,
      interestRate: loans.interestRate,
      fundedDate: loans.fundedDate,
      dealLtv: deals.ltv,
      dealArvLtv: deals.arvLtv,
    })
    .from(loans)
    .leftJoin(deals, eq(loans.dealId, deals.id))
    .where(inArray(loans.status, ["active", "delinquent", "default"]));

  if (targetLoans.length === 0) {
    console.log("[DelinquencyRiskScoring] No loans to score.");
    return;
  }

  const loanIds = targetLoans.map(l => l.id);

  // Fetch recent payment transactions for all target loans
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const recentPayments = await db
    .select({
      loanId: paymentTransactions.loanId,
      type: paymentTransactions.type,
      createdAt: paymentTransactions.createdAt,
    })
    .from(paymentTransactions)
    .where(
      and(
        inArray(paymentTransactions.loanId, loanIds),
        gte(paymentTransactions.createdAt, sixMonthsAgo)
      )
    );

  // Cache per-tenant thresholds
  const thresholdCache = new Map<number, number>();
  const getThreshold = async (tenantId: number): Promise<number> => {
    if (thresholdCache.has(tenantId)) return thresholdCache.get(tenantId)!;
    const settings = await getTenantSettings(tenantId);
    const threshold = settings?.loanRiskScoreAlertThreshold ?? 7;
    thresholdCache.set(tenantId, threshold);
    return threshold;
  };

  // Score and update each loan
  let updated = 0;
  let alerted = 0;
  const now = new Date();

  for (const loan of targetLoans) {
    const score = computeRiskScore(loan as LoanRow, recentPayments as PaymentRow[]);
    await db
      .update(loans)
      .set({ riskScore: score, riskScoredAt: now })
      .where(eq(loans.id, loan.id));
    // Record history entry for sparkline
    await db.insert(loanRiskHistory).values({
      loanId: loan.id,
      tenantId: loan.tenantId,
      riskScore: score,
      scoredAt: now,
    }).catch(() => { /* non-fatal */ });
    updated++;

    // Threshold alert: notify assigned SV if risk score crosses threshold
    const threshold = await getThreshold(loan.tenantId);
    if (score >= threshold && loan.assignedSV) {
      await db.insert(lenderNotifications).values({
        tenantId: loan.tenantId,
        userId: loan.assignedSV,
        type: "loan_risk_score_alert",
        title: `Elevated Risk Score: Loan ${loan.loanNumber}`,
        body: `Loan ${loan.loanNumber} has a risk score of ${score}/10, which meets or exceeds your alert threshold of ${threshold}. Immediate review is recommended.`,
        url: `/loans/${loan.id}`,
        priority: score >= 9 ? "high" : "normal",
      }).catch(() => { /* non-fatal */ });
      // Also send email to assigned servicing specialist
      const [sv] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, loan.assignedSV)).limit(1);
      if (sv?.email) {
        await sendEmail({
          to: sv.email,
          subject: `🚨 Elevated Risk Alert: Loan ${loan.loanNumber} (${score}/10)`,
          html: `<p>Hi ${sv.name ?? 'there'},</p><p>Loan <strong>${loan.loanNumber}</strong> has an AI risk score of <strong>${score}/10</strong>, which meets or exceeds your alert threshold of ${threshold}.</p><p><a href="${process.env.VITE_FRONTEND_FORGE_API_URL ?? ''}/loans/${loan.id}">Review this loan →</a></p><p style="color:#888;font-size:12px">This alert was sent by LendAutomate AI Risk Scoring Engine.</p>`,
        }).catch(() => { /* non-fatal */ });
      }
      alerted++;
    }
  }

  console.log(`[DelinquencyRiskScoring] Scored ${updated} loans, sent ${alerted} threshold alerts.`);
}

// ─── Cron registration ────────────────────────────────────────────────────────

export function startDelinquencyRiskScoringCron(): void {
  // Run nightly at 03:00 AM
  cron.schedule("0 3 * * *", async () => {
    console.log("[DelinquencyRiskScoring] Nightly scoring run starting...");
    try {
      await runDelinquencyRiskScoringCron();
    } catch (err) {
      console.error("[DelinquencyRiskScoring] Error:", err);
    }
  });
  console.log("[DelinquencyRiskScoring] Cron scheduled — runs nightly at 03:00 AM.");
}
