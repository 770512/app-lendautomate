import cron from "node-cron";
import { runAllAlertChecks } from "../services/alertTriggers";
import { runAllIntegrationAlertChecks } from "../services/integrationAlertTriggers";
import { sendDailyAlertDigests, sendWeeklyAlertDigests } from "../services/alertDigestService";
import { requireDb } from "../db";
import { tenants } from "../../drizzle/schema";

/**
 * Initialize all alert-related cron jobs
 */
export function initializeAlertJobs(): void {
  console.log("[AlertJobs] Initializing alert cron jobs");

  // Run API analytics alert checks every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[AlertJobs] Running API analytics alert checks");

      // Get all tenants
      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        // Use tenant admin user (typically user ID 1 for each tenant)
        // In production, you might want to get the actual admin user
        await runAllAlertChecks(tenant.id, 1);
      }
    } catch (error) {
      console.error("[AlertJobs] Error in API analytics alert check: ", error);
    }
  });

  // Run integration status alert checks every 10 minutes
  cron.schedule("*/10 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[AlertJobs] Running integration status alert checks");

      // Get all tenants
      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        // Use tenant admin user
        await runAllIntegrationAlertChecks(tenant.id, 1);
      }
    } catch (error) {
      console.error("[AlertJobs] Error in integration alert check: ", error);
    }
  });

  // Send daily digests at 8 AM UTC
  cron.schedule("0 8 * * *", async () => {
    try {
      console.log("[AlertJobs] Running daily digest job");
      await sendDailyAlertDigests();
    } catch (error) {
      console.error("[AlertJobs] Error in daily digest job: ", error);
    }
  });

  // Send weekly digests every Monday at 8 AM UTC
  cron.schedule("0 8 * * 1", async () => {
    try {
      console.log("[AlertJobs] Running weekly digest job");
      await sendWeeklyAlertDigests();
    } catch (error) {
      console.error("[AlertJobs] Error in weekly digest job: ", error);
    }
  });

  console.log("[AlertJobs] Alert cron jobs initialized successfully");
}
