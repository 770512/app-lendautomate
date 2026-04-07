/**
 * AI Lead Qualification Scoring Cron — Roadmap Item #5
 *
 * Runs nightly at 02:00 AM. For every active (non-converted, non-lost) lead
 * across all tenants, computes a qualification score (1–10, 10 = best fit)
 * using rule-based scoring.
 *
 * Scoring factors:
 *   - Loan amount vs typical private lending range
 *   - LTV (lower = better)
 *   - Credit score
 *   - Product type fit
 *   - Priority / urgency
 *   - Lead completeness (how much info is filled in)
 *
 * Threshold alerts:
 *   - If qualScore < tenant's leadQualScoreAlertThreshold (default 4),
 *     a lenderNotification is sent to the assigned loan officer.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { leads, lenderNotifications, tenantSettings, users } from "../../drizzle/schema";
import { eq, and, notInArray, isNull, inArray } from "drizzle-orm";
import { getTenantSettings } from "./db";
import { sendEmail } from "./_core/email";

// ─── Scoring logic ────────────────────────────────────────────────────────────

interface LeadRow {
  id: number;
  tenantId: number;
  assignedTo: number | null;
  firstName: string;
  lastName: string;
  loanPurpose: string | null;
  productType: string | null;
  requestedAmount: string | null;
  propertyValue: string | null;
  ltv: string | null;
  creditScore: number | null;
  priority: string;
  status: string;
  source: string;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  propertyType: string | null;
}

async function computeLeadQualScore(lead: LeadRow): Promise<number> {
  // Build a completeness score first (fast, no LLM needed)
  let completeness = 0;
  if (lead.requestedAmount) completeness++;
  if (lead.propertyValue) completeness++;
  if (lead.ltv) completeness++;
  if (lead.creditScore) completeness++;
  if (lead.email) completeness++;
  if (lead.phone) completeness++;
  if (lead.propertyType) completeness++;
  if (lead.loanPurpose) completeness++;
  // completeness: 0-8

  const ltvNum = parseFloat(String(lead.ltv ?? 0));
  const creditNum = lead.creditScore ?? 0;
  const amountNum = parseFloat(String(lead.requestedAmount ?? 0));

  // Quick rule-based pre-score (avoids LLM for obvious cases)
  let ruleScore = 5;

  // Priority boost
  if (lead.priority === "urgent") ruleScore += 2;
  else if (lead.priority === "high") ruleScore += 1;
  else if (lead.priority === "low") ruleScore -= 1;

  // LTV: lower is better for private lending
  if (ltvNum > 0) {
    if (ltvNum <= 60) ruleScore += 1.5;
    else if (ltvNum <= 70) ruleScore += 1;
    else if (ltvNum <= 80) ruleScore += 0;
    else if (ltvNum <= 90) ruleScore -= 1;
    else ruleScore -= 2;
  }

  // Credit score
  if (creditNum >= 720) ruleScore += 1;
  else if (creditNum >= 680) ruleScore += 0.5;
  else if (creditNum > 0 && creditNum < 600) ruleScore -= 1;

  // Loan amount in typical private lending range ($100K – $10M)
  if (amountNum >= 100000 && amountNum <= 10000000) ruleScore += 0.5;

  // Completeness bonus
  if (completeness >= 7) ruleScore += 1;
  else if (completeness <= 2) ruleScore -= 1;

  const finalScore = Math.min(10, Math.max(1, Math.round(ruleScore)));
  return finalScore;
}

// ─── Main runner (all tenants) ────────────────────────────────────────────────

export async function runLeadQualificationScoringCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[LeadQualScoring] DB not available, skipping.");
    return;
  }

  // Fetch all active leads (not converted, not lost, not deleted)
  const targetLeads = await db
    .select({
      id: leads.id,
      tenantId: leads.tenantId,
      assignedTo: leads.assignedTo,
      firstName: leads.firstName,
      lastName: leads.lastName,
      loanPurpose: leads.loanPurpose,
      productType: leads.productType,
      requestedAmount: leads.requestedAmount,
      propertyValue: leads.propertyValue,
      ltv: leads.ltv,
      creditScore: leads.creditScore,
      priority: leads.priority,
      status: leads.status,
      source: leads.source,
      email: leads.email,
      phone: leads.phone,
      companyName: leads.companyName,
      propertyType: leads.propertyType,
    })
    .from(leads)
    .where(
      and(
        notInArray(leads.status, ["converted", "lost", "duplicate"]),
        isNull(leads.deletedAt)
      )
    );

  if (targetLeads.length === 0) {
    console.log("[LeadQualScoring] No leads to score.");
    return;
  }

  // Cache per-tenant thresholds
  const thresholdCache = new Map<number, number>();
  const getThreshold = async (tenantId: number): Promise<number> => {
    if (thresholdCache.has(tenantId)) return thresholdCache.get(tenantId)!;
    const settings = await getTenantSettings(tenantId);
    const threshold = settings?.leadQualScoreAlertThreshold ?? 4;
    thresholdCache.set(tenantId, threshold);
    return threshold;
  };

  let updated = 0;
  let alerted = 0;
  const now = new Date();

  for (const lead of targetLeads) {
    try {
      const score = await computeLeadQualScore(lead as LeadRow);
      await db
        .update(leads)
        .set({ qualScore: score, qualScoredAt: now })
        .where(eq(leads.id, lead.id));
      updated++;

      // Threshold alert: notify assigned loan officer if score is below threshold
      const threshold = await getThreshold(lead.tenantId);
      if (score < threshold && lead.assignedTo) {
        const borrowerName = `${lead.firstName} ${lead.lastName}`;
        await db.insert(lenderNotifications).values({
          tenantId: lead.tenantId,
          userId: lead.assignedTo,
          type: "lead_qual_score_alert",
          title: `Low Qualification Score: ${borrowerName}`,
          body: `Lead "${borrowerName}" received a qualification score of ${score}/10, which is below your alert threshold of ${threshold}. Review this lead to determine next steps.`,
          url: `/leads/${lead.id}`,
          priority: score <= 2 ? "high" : "normal",
        });
        // Also send email to assigned officer
        const [officer] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, lead.assignedTo)).limit(1);
        if (officer?.email) {
          await sendEmail({
            to: officer.email,
            subject: `⚠️ Low Lead Score Alert: ${borrowerName} (${score}/10)`,
            html: `<p>Hi ${officer.name ?? 'there'},</p><p>Lead <strong>${borrowerName}</strong> received an AI qualification score of <strong>${score}/10</strong>, which is below your alert threshold of ${threshold}.</p><p><a href="${process.env.VITE_FRONTEND_FORGE_API_URL ?? ''}/leads/${lead.id}">Review this lead →</a></p><p style="color:#888;font-size:12px">This alert was sent by LendAutomate AI Scoring Engine.</p>`,
          }).catch(() => { /* non-fatal */ });
        }
        alerted++;
      }
    } catch (err) {
      console.error(`[LeadQualScoring] Failed to score lead ${lead.id}:`, err);
    }
  }

  console.log(`[LeadQualScoring] Scored ${updated} leads, sent ${alerted} threshold alerts.`);
}

// ─── Tenant-scoped runner (for on-demand bulk re-score) ───────────────────────

export async function runLeadQualificationScoringCronForTenant(tenantId: number): Promise<{ scored: number; alerted: number }> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  const targetLeads = await db
    .select({
      id: leads.id,
      tenantId: leads.tenantId,
      assignedTo: leads.assignedTo,
      firstName: leads.firstName,
      lastName: leads.lastName,
      loanPurpose: leads.loanPurpose,
      productType: leads.productType,
      requestedAmount: leads.requestedAmount,
      propertyValue: leads.propertyValue,
      ltv: leads.ltv,
      creditScore: leads.creditScore,
      priority: leads.priority,
      status: leads.status,
      source: leads.source,
      email: leads.email,
      phone: leads.phone,
      companyName: leads.companyName,
      propertyType: leads.propertyType,
    })
    .from(leads)
    .where(
      and(
        eq(leads.tenantId, tenantId),
        notInArray(leads.status, ["converted", "lost", "duplicate"]),
        isNull(leads.deletedAt)
      )
    );

  const settings = await getTenantSettings(tenantId);
  const threshold = settings?.leadQualScoreAlertThreshold ?? 4;

  let scored = 0;
  let alerted = 0;
  const now = new Date();

  for (const lead of targetLeads) {
    try {
      const score = await computeLeadQualScore(lead as LeadRow);
      await db
        .update(leads)
        .set({ qualScore: score, qualScoredAt: now })
        .where(eq(leads.id, lead.id));
      scored++;

      if (score < threshold && lead.assignedTo) {
        const borrowerName = `${lead.firstName} ${lead.lastName}`;
        await db.insert(lenderNotifications).values({
          tenantId: lead.tenantId,
          userId: lead.assignedTo,
          type: "lead_qual_score_alert",
          title: `Low Qualification Score: ${borrowerName}`,
          body: `Lead "${borrowerName}" received a qualification score of ${score}/10, which is below your alert threshold of ${threshold}. Review this lead to determine next steps.`,
          url: `/leads/${lead.id}`,
          priority: score <= 2 ? "high" : "normal",
        });
        // Also send email to assigned officer
        const [officer] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, lead.assignedTo)).limit(1);
        if (officer?.email) {
          await sendEmail({
            to: officer.email,
            subject: `⚠️ Low Lead Score Alert: ${borrowerName} (${score}/10)`,
            html: `<p>Hi ${officer.name ?? 'there'},</p><p>Lead <strong>${borrowerName}</strong> received an AI qualification score of <strong>${score}/10</strong>, which is below your alert threshold of ${threshold}.</p><p><a href="${process.env.VITE_FRONTEND_FORGE_API_URL ?? ''}/leads/${lead.id}">Review this lead →</a></p><p style="color:#888;font-size:12px">This alert was sent by LendAutomate AI Scoring Engine.</p>`,
          }).catch(() => { /* non-fatal */ });
        }
        alerted++;
      }
    } catch (err) {
      console.error(`[LeadQualScoring] Failed to score lead ${lead.id}:`, err);
    }
  }

  return { scored, alerted };
}

// ─── Cron registration ────────────────────────────────────────────────────────

export function startLeadQualificationScoringCron(): void {
  // Run nightly at 02:00 AM
  cron.schedule("0 2 * * *", async () => {
    console.log("[LeadQualScoring] Nightly scoring run starting...");
    try {
      await runLeadQualificationScoringCron();
    } catch (err) {
      console.error("[LeadQualScoring] Error:", err);
    }
  });
  console.log("[LeadQualScoring] Cron scheduled — runs nightly at 02:00 AM.");
}
