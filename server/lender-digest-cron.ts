/**
 * lender-digest-cron.ts
 *
 * Hourly job that sends notification digest emails to lenders based on their
 * configured frequency (daily or weekly). Checks each hour if any lender should
 * receive their digest and sends it if they have unread notifications.
 *
 * Runs every hour at :00 minutes.
 */
import cron from "node-cron";
import { sendLenderNotificationDigests } from "./_core/lenderDigestEmail";

/**
 * Start the lender notification digest cron.
 * Runs every hour at :00 minutes (e.g., 1:00, 2:00, 3:00, etc.)
 */
export function startLenderDigestCron(): void {
  // "0 * * * * *" = every hour at :00 minutes
  cron.schedule("0 0 * * * *", async () => {
    console.log(
      `[LenderDigestCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendLenderNotificationDigests();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[LenderDigestCron] Unhandled error:", message);
    }
  });
  console.log(
    `[LenderDigestCron] Scheduled — runs every hour at :00 to send notification digest emails to lenders.`
  );
}
