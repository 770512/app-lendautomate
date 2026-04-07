/**
 * onboarding-alert-cron.ts
 *
 * Runs daily at 9 AM to check onboarding completion rates.
 * Reads aggregated stats submitted by the frontend via the
 * `onboarding.reportStats` tRPC mutation and stored in the
 * `onboarding_stats` table. Sends a notification to the owner
 * if the 7-day completion rate drops below 70%.
 */

import cron from "node-cron";
import { notifyOwner } from "./_core/notification";
import { getDb } from "./db";
import { onboardingStats } from "../../drizzle/schema";
import { gte, sql, desc, and } from "drizzle-orm";

const COMPLETION_THRESHOLD = 70; // percent
const LOOKBACK_DAYS = 7;

export async function checkOnboardingCompletionRate(): Promise<void> {
  try {
    const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

    // Aggregate stats from the last 7 days
    const db = await getDb();
    if (!db) throw new Error('Database not available');
    let rows: Array<{ totalStarted: number; totalCompleted: number; totalSkipped: number }> = [];
    try {
      rows = await db
        .select({
          totalStarted: sql<number>`SUM(${onboardingStats.sessionsStarted})`.as("totalStarted"),
          totalCompleted: sql<number>`SUM(${onboardingStats.sessionsCompleted})`.as("totalCompleted"),
          totalSkipped: sql<number>`SUM(${onboardingStats.sessionsSkipped})`.as("totalSkipped"),
        })
        .from(onboardingStats)
        .where(gte(onboardingStats.createdAt, since));
    } catch {
      // Table may not exist yet — skip silently
      console.log("[OnboardingAlertCron] onboarding_stats table not ready — skipping.");
      return;
    }

    const started = Number(rows[0]?.totalStarted ?? 0);
    const completed = Number(rows[0]?.totalCompleted ?? 0);
    const skipped = Number(rows[0]?.totalSkipped ?? 0);

    if (started === 0) {
      console.log("[OnboardingAlertCron] No tour sessions in the last 7 days — skipping.");
      return;
    }

    const completionRate = Math.round((completed / started) * 100);
    console.log(
      `[OnboardingAlertCron] 7-day completion rate: ${completionRate}% (${completed}/${started})`
    );

    if (completionRate < COMPLETION_THRESHOLD) {
      // Get the most recent stats row to find the highest drop-off step
      const recentRows = await db
        .select()
        .from(onboardingStats)
        .where(gte(onboardingStats.createdAt, since))
        .orderBy(desc(onboardingStats.createdAt))
        .limit(50);

      // Aggregate step drop-off data from JSON columns
      const stepDropOff: Record<string, { viewed: number; skipped: number }> = {};
      for (const row of recentRows) {
        if (row.stepDropOff) {
          try {
            const parsed = typeof row.stepDropOff === "string"
              ? JSON.parse(row.stepDropOff)
              : row.stepDropOff;
            for (const [step, data] of Object.entries(parsed as Record<string, { viewed?: number; skipped?: number }>)) {
              if (!stepDropOff[step]) stepDropOff[step] = { viewed: 0, skipped: 0 };
              stepDropOff[step].viewed += data.viewed ?? 0;
              stepDropOff[step].skipped += data.skipped ?? 0;
            }
          } catch { /* ignore parse errors */ }
        }
      }

      let highestDropOffStep = "Unknown";
      let highestDropOffRate = 0;
      for (const [step, data] of Object.entries(stepDropOff)) {
        if (data.viewed > 0) {
          const dropRate = Math.round((data.skipped / data.viewed) * 100);
          if (dropRate > highestDropOffRate) {
            highestDropOffRate = dropRate;
            highestDropOffStep = step;
          }
        }
      }

      await notifyOwner({
        title: `⚠️ Onboarding Alert: Completion Rate at ${completionRate}%`,
        content: [
          `The 7-day onboarding tour completion rate has dropped to ${completionRate}%, below the ${COMPLETION_THRESHOLD}% threshold.`,
          ``,
          `📊 Stats (last ${LOOKBACK_DAYS} days):`,
          `• Tours started: ${started}`,
          `• Tours completed: ${completed}`,
          `• Tours skipped: ${skipped}`,
          `• Completion rate: ${completionRate}%`,
          `• Highest drop-off step: "${highestDropOffStep}" (${highestDropOffRate}% skip rate)`,
          ``,
          `💡 Recommended actions:`,
          `• Review the "${highestDropOffStep}" step content in the Help & Guide`,
          `• Consider simplifying or shortening that step`,
          `• Check the Onboarding Analytics section in the Super Admin dashboard for full details`,
        ].join("\n"),
      });

      console.log(
        `[OnboardingAlertCron] Alert sent — completion rate ${completionRate}% below threshold ${COMPLETION_THRESHOLD}%`
      );
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[OnboardingAlertCron] Error during check:", msg);
  }
}

export function startOnboardingAlertCron(): void {
  // Run daily at 9:00 AM
  cron.schedule("0 0 9 * * *", async () => {
    console.log(`[OnboardingAlertCron] Starting scheduled run at ${new Date().toISOString()}`);
    await checkOnboardingCompletionRate();
  });
  console.log("[OnboardingAlertCron] Scheduled — runs daily at 9:00 AM");
}
