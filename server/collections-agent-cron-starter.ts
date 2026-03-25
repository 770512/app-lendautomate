/**
 * collections-agent-cron-starter.ts
 *
 * Registers the nightly collections agent cron.
 * Runs at 02:00 UTC every day.
 */

import { runCollectionsAgentCron } from "./collections-agent-cron";

export function startCollectionsAgentCron() {
  // Run immediately on startup (for development/testing visibility)
  // In production the first run happens at the next scheduled hour.
  const CRON_HOUR_UTC = parseInt(process.env.COLLECTIONS_AGENT_CRON_HOUR ?? "2", 10);

  function scheduleNext() {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(CRON_HOUR_UTC, 0, 0, 0);
    if (next <= now) {
      // Already past today's window — schedule for tomorrow
      next.setUTCDate(next.getUTCDate() + 1);
    }
    const msUntilNext = next.getTime() - now.getTime();
    setTimeout(async () => {
      try {
        await runCollectionsAgentCron();
      } catch (err: any) {
        console.error("[CollectionsAgentCron] Unhandled error:", err?.message);
      }
      scheduleNext();
    }, msUntilNext);
    console.log(
      `[CollectionsAgentCron] Next run scheduled at ${next.toISOString()} (in ${Math.round(msUntilNext / 60000)} min)`
    );
  }

  scheduleNext();
}
