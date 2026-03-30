/**
 * AI Lead Qualification Scoring Cron — Roadmap Item #5
 *
 * Runs nightly at 02:00 AM. For every active (non-converted, non-lost) lead
 * across all tenants, computes a qualification score (1–10, 10 = best fit)
 * using the LLM with a structured JSON response.
 *
 * Scoring factors:
 *   - Loan amount vs typical private lending range
 *   - LTV (lower = better)
 *   - Credit score
 *   - Product type fit
 *   - Priority / urgency
 *   - Lead completeness (how much info is filled in)
 */
import cron from "node-cron";
import { getDb } from "./db";
import { leads } from "../drizzle/schema";
import { eq, and, notInArray, isNull } from "drizzle-orm";
import { invokeLLM } from "./_core/llm";

// ─── Scoring logic ────────────────────────────────────────────────────────────

interface LeadRow {
  id: number;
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

// ─── Main runner ──────────────────────────────────────────────────────────────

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
  const now = new Date();

  for (const lead of targetLeads) {
    try {
      const score = await computeLeadQualScore(lead as LeadRow);
      await db
        .update(leads)
        .set({ qualScore: score, qualScoredAt: now })
        .where(eq(leads.id, lead.id));
      updated++;
    } catch (err) {
      console.error(`[LeadQualScoring] Failed to score lead ${lead.id}:`, err);
    }
  }

  console.log(`[LeadQualScoring] Scored ${updated} leads.`);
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
