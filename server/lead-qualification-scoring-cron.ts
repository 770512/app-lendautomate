/**
 * AI Lead Qualification Scoring Cron — Roadmap Item #5
 *
 * Runs nightly at 02:00 AM. For every active (non-converted, non-lost) lead
 * across all tenants, computes a qualification score (1–10, 10 = best fit)
 * using rule-based logic.
 *
 * Scoring factors:
 *   - Loan amount vs typical private lending range
 *   - LTV (lower = better)
 *   - Credit score
 *   - Product type fit
 *   - Priority / urgency
 *   - Lead completeness (how much info is filled in)
 *
 * Threshold alert: if score < 4, an in-app lenderNotification is inserted
 * for the assigned loan officer (if any).
 */
import cron from "node-cron";
import { getDb } from "./db";
import { leads, lenderNotifications } from "../drizzle/schema";
import { eq, and, notInArray, isNull } from "drizzle-orm";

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

function computeLeadQualScore(lead: LeadRow): number {
  let completeness = 0;
  if (lead.requestedAmount) completeness++;
  if (lead.propertyValue) completeness++;
  if (lead.ltv) completeness++;
  if (lead.creditScore) completeness++;
  if (lead.email) completeness++;
  if (lead.phone) completeness++;
  if (lead.propertyType) completeness++;
  if (lead.loanPurpose) completeness++;

  const ltvNum = parseFloat(String(lead.ltv ?? 0));
  const creditNum = lead.creditScore ?? 0;
  const amountNum = parseFloat(String(lead.requestedAmount ?? 0));

  let ruleScore = 5;

  if (lead.priority === "urgent") ruleScore += 2;
  else if (lead.priority === "high") ruleScore += 1;
  else if (lead.priority === "low") ruleScore -= 1;

  if (ltvNum > 0) {
    if (ltvNum <= 60) ruleScore += 1.5;
    else if (ltvNum <= 70) ruleScore += 1;
    else if (ltvNum <= 80) ruleScore += 0;
    else if (ltvNum <= 90) ruleScore -= 1;
    else ruleScore -= 2;
  }

  if (creditNum >= 720) ruleScore += 1;
  else if (creditNum >= 680) ruleScore += 0.5;
  else if (creditNum > 0 && creditNum < 600) ruleScore -= 1;

  if (amountNum >= 100000 && amountNum <= 10000000) ruleScore += 0.5;

  if (completeness >= 7) ruleScore += 1;
  else if (completeness <= 2) ruleScore -= 1;

  return Math.min(10, Math.max(1, Math.round(ruleScore)));
}

// ─── Threshold alert helper ───────────────────────────────────────────────────

const QUAL_ALERT_THRESHOLD = 4;

async function sendLeadThresholdAlert(
  db: ReturnType<typeof getDb>,
  lead: LeadRow,
  score: number
): Promise<void> {
  if (score >= QUAL_ALERT_THRESHOLD || !lead.assignedTo) return;
  const borrowerName = `${lead.firstName} ${lead.lastName}`;
  await db.insert(lenderNotifications).values({
    tenantId: lead.tenantId,
    userId: lead.assignedTo,
    type: "lead_qual_score_low",
    title: `Low Qualification Score: ${borrowerName}`,
    body: `Lead "${borrowerName}" has a qualification score of ${score}/10, which is below the alert threshold (${QUAL_ALERT_THRESHOLD}). Review and update the lead profile to improve scoring.`,
    url: `/leads`,
    priority: "high",
  }).catch(() => { /* non-fatal */ });
}

// ─── Tenant-scoped runner (for on-demand bulk re-score) ───────────────────────

export async function runLeadQualificationScoringCronForTenant(
  tenantId: number
): Promise<{ scored: number; alerts: number }> {
  const db = getDb();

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

  let scored = 0;
  let alerts = 0;
  const now = new Date();

  for (const lead of targetLeads) {
    try {
      const score = computeLeadQualScore(lead as LeadRow);
      await db
        .update(leads)
        .set({ qualScore: score, qualScoredAt: now })
        .where(eq(leads.id, lead.id));
      scored++;
      if (score < QUAL_ALERT_THRESHOLD && lead.assignedTo) {
        await sendLeadThresholdAlert(db, lead as LeadRow, score);
        alerts++;
      }
    } catch (err) {
      console.error(`[LeadQualScoring] Failed to score lead ${lead.id}:`, err);
    }
  }

  console.log(`[LeadQualScoring] Tenant ${tenantId}: scored ${scored}, alerts ${alerts}.`);
  return { scored, alerts };
}

// ─── Global runner (nightly cron) ────────────────────────────────────────────

export async function runLeadQualificationScoringCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[LeadQualScoring] DB not available, skipping.");
    return;
  }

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

  let updated = 0;
  let alertsSent = 0;
  const now = new Date();

  for (const lead of targetLeads) {
    try {
      const score = computeLeadQualScore(lead as LeadRow);
      await db
        .update(leads)
        .set({ qualScore: score, qualScoredAt: now })
        .where(eq(leads.id, lead.id));
      updated++;
      if (score < QUAL_ALERT_THRESHOLD && lead.assignedTo) {
        await sendLeadThresholdAlert(db, lead as LeadRow, score);
        alertsSent++;
      }
    } catch (err) {
      console.error(`[LeadQualScoring] Failed to score lead ${lead.id}:`, err);
    }
  }

  console.log(`[LeadQualScoring] Scored ${updated} leads, sent ${alertsSent} threshold alerts.`);
}

// ─── Cron registration ────────────────────────────────────────────────────────

export function startLeadQualificationScoringCron(): void {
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
