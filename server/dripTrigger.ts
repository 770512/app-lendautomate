/**
 * dripTrigger.ts — Shared helper for auto-enrolling entities in drip campaigns
 *
 * Called from:
 *  - deals.updateStage  → fires "deal_stage_change" campaigns matching the new stage
 *  - servicing.ts       → fires "loan_funded" campaigns when a loan is created/activated
 */
import { eq, and, inArray } from "drizzle-orm";
import { dripCampaigns, dripEnrollments } from "../../drizzle/schema";
import { getDb } from "./db";

/**
 * Enroll an entity in all active drip campaigns that match the given trigger.
 * Silently skips duplicates (already-enrolled entities).
 */
export async function triggerDripEnrollments(params: {
  tenantId: number;
  triggerType: "deal_stage_change" | "loan_funded";
  entityType: "deal" | "loan";
  entityId: number;
  /** For deal_stage_change: the new stage value */
  stage?: string;
}): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;

    // Find all active campaigns for this tenant + trigger type
    const campaigns = await db.select()
      .from(dripCampaigns)
      .where(and(
        eq(dripCampaigns.tenantId, params.tenantId),
        eq(dripCampaigns.status, "active"),
        eq(dripCampaigns.triggerType, params.triggerType),
      ));

    if (!campaigns.length) return;

    // Filter by triggerConfig.stage for deal_stage_change
    const matching = campaigns.filter(c => {
      if (params.triggerType === "deal_stage_change") {
        const cfg = c.triggerConfig as { stage?: string } | null;
        // If no stage configured, match all stage changes; otherwise match exact stage
        return !cfg?.stage || cfg.stage === params.stage;
      }
      // loan_funded: match all active campaigns of this type
      return true;
    });

    if (!matching.length) return;

    // Check for existing active enrollments to avoid duplicates
    const campaignIds = matching.map(c => c.id);
    const existing = await db.select({ campaignId: dripEnrollments.campaignId })
      .from(dripEnrollments)
      .where(and(
        eq(dripEnrollments.tenantId, params.tenantId),
        eq(dripEnrollments.entityType, params.entityType),
        eq(dripEnrollments.entityId, params.entityId),
        inArray(dripEnrollments.campaignId, campaignIds),
        eq(dripEnrollments.status, "active"),
      ));
    const alreadyEnrolled = new Set(existing.map(e => e.campaignId));

    const toEnroll = matching.filter(c => !alreadyEnrolled.has(c.id));
    if (!toEnroll.length) return;

    for (const campaign of toEnroll) {
      await db.insert(dripEnrollments).values({
        campaignId: campaign.id,
        tenantId: params.tenantId,
        entityType: params.entityType,
        entityId: params.entityId,
        currentStep: 1,
        status: "active",
        nextSendAt: new Date(),
      });
      console.log(`[DripTrigger] Enrolled ${params.entityType} #${params.entityId} in campaign "${campaign.name}" (${params.triggerType})`);
    }
  } catch (err: unknown) {
    // Non-fatal — log and continue
    console.error("[DripTrigger] Auto-enrollment error:", (err as Error)?.message);
  }
}
