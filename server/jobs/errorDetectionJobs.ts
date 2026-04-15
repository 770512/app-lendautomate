import cron from "node-cron";
import {
  detectErrorRateAnomalies,
  detectResponseTimeAnomalies,
  detectErrorPatterns,
  detectEndpointFailures,
  runAllAnomalyDetections,
} from "../services/errorPatternDetection";
import { requireDb } from "../db";
import { tenants } from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";

/**
 * Initialize error detection cron jobs
 */
export function initializeErrorDetectionJobs(): void {
  console.log("[ErrorDetection] Initializing error detection cron jobs");

  // Run error rate detection every 15 minutes
  cron.schedule("*/15 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ErrorDetection] Running error rate anomaly detection");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        // Use tenant admin user (typically user ID 1)
        const anomalies = await detectErrorRateAnomalies(tenant.id, 1, 15);

        if (anomalies.length > 0) {
          console.log(
            `[ErrorDetection] Found ${anomalies.length} error rate anomalies for tenant ${tenant.id}`
          );

          // Notify owner of critical anomalies
          const critical = anomalies.filter((a) => a.severity === "critical");
          if (critical.length > 0) {
            await notifyOwner({
              title: "Critical Error Rate Anomaly Detected",
              content: `Your API error rate has spiked to ${critical[0].currentValue.toFixed(2)}%. Expected: ${critical[0].expectedValue.toFixed(2)}%`,
            });
          }
        }
      }
    } catch (error) {
      console.error("[ErrorDetection] Error in error rate detection job: ", error);
    }
  });

  // Run response time detection every 15 minutes
  cron.schedule("*/15 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ErrorDetection] Running response time anomaly detection");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const anomalies = await detectResponseTimeAnomalies(tenant.id, 1, 15);

        if (anomalies.length > 0) {
          console.log(
            `[ErrorDetection] Found ${anomalies.length} response time anomalies for tenant ${tenant.id}`
          );

          const critical = anomalies.filter((a) => a.severity === "critical");
          if (critical.length > 0) {
            await notifyOwner({
              title: "Critical Response Time Spike",
              content: `Your API response time has spiked to ${critical[0].currentValue.toFixed(0)}ms. Expected: ${critical[0].expectedValue.toFixed(0)}ms`,
            });
          }
        }
      }
    } catch (error) {
      console.error("[ErrorDetection] Error in response time detection job: ", error);
    }
  });

  // Run error pattern detection every hour
  cron.schedule("0 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ErrorDetection] Running error pattern detection");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const patterns = await detectErrorPatterns(tenant.id, 1, 5);

        if (patterns.length > 0) {
          console.log(
            `[ErrorDetection] Found ${patterns.length} error patterns for tenant ${tenant.id}`
          );

          // Notify owner of critical patterns
          const critical = patterns.filter((p) => p.severity === "critical");
          if (critical.length > 0) {
            const pattern = critical[0];
            await notifyOwner({
              title: `Recurring Error Pattern: ${pattern.endpoint}`,
              content: `Endpoint ${pattern.endpoint} has returned ${pattern.errorCode} errors ${pattern.frequency} times. Trend: ${pattern.trend}`,
            });
          }
        }
      }
    } catch (error) {
      console.error("[ErrorDetection] Error in error pattern detection job: ", error);
    }
  });

  // Run endpoint failure detection every 30 minutes
  cron.schedule("*/30 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ErrorDetection] Running endpoint failure detection");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const failures = await detectEndpointFailures(tenant.id, 1, 0.5);

        if (failures.length > 0) {
          console.log(
            `[ErrorDetection] Found ${failures.length} endpoint failures for tenant ${tenant.id}`
          );

          const critical = failures.filter((f) => f.severity === "critical");
          if (critical.length > 0) {
            await notifyOwner({
              title: `Endpoint Failure: ${critical[0].affectedEndpoint}`,
              content: `Endpoint ${critical[0].affectedEndpoint} is failing at ${critical[0].currentValue.toFixed(2)}% rate`,
            });
          }
        }
      }
    } catch (error) {
      console.error("[ErrorDetection] Error in endpoint failure detection job: ", error);
    }
  });

  // Run comprehensive anomaly detection every 6 hours
  cron.schedule("0 */6 * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ErrorDetection] Running comprehensive anomaly detection");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const results = await runAllAnomalyDetections(tenant.id, 1);

        const totalAnomalies =
          results.errorRateAnomalies.length +
          results.responseTimeAnomalies.length +
          results.errorPatterns.length +
          results.endpointFailures.length;

        if (totalAnomalies > 0) {
          console.log(
            `[ErrorDetection] Found ${totalAnomalies} total anomalies for tenant ${tenant.id}`
          );

          // Send summary notification
          await notifyOwner({
            title: "API Health Summary",
            content: `Error rate anomalies: ${results.errorRateAnomalies.length}, Response time anomalies: ${results.responseTimeAnomalies.length}, Error patterns: ${results.errorPatterns.length}, Endpoint failures: ${results.endpointFailures.length}`,
          });
        }
      }
    } catch (error) {
      console.error("[ErrorDetection] Error in comprehensive detection job: ", error);
    }
  });

  console.log("[ErrorDetection] Error detection cron jobs initialized successfully");
}
