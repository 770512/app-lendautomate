import cron from "node-cron";
import { requireDb } from "../db";
import { tenants } from "../../drizzle/schema";
import {
  checkAllSLACompliance,
  generateSLAComplianceReport,
  getAllMetricSnapshots,
} from "../services/productionMonitoringService";
import { notifyOwner } from "../_core/notification";
import { getMonitoringConfig } from "../config/productionMonitoring";

/**
 * Initialize production monitoring cron jobs
 */
export function initializeProductionMonitoringJobs(): void {
  const environment = process.env.NODE_ENV || "development";
  const config = getMonitoringConfig(environment);

  if (!config.enabled) {
    console.log(
      `[ProductionMonitoring] Monitoring disabled for ${environment} environment`
    );
    return;
  }

  console.log(`[ProductionMonitoring] Initializing monitoring jobs for ${environment}`);

  // Run SLA compliance check every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ProductionMonitoring] Running SLA compliance check");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const violations = await checkAllSLACompliance(tenant.id, 1, environment);

        if (violations.length > 0) {
          console.log(
            `[ProductionMonitoring] Found ${violations.length} SLA violations for tenant ${tenant.id}`
          );

          // Notify owner of critical violations
          const critical = violations.filter((v) => v.severity === "critical");
          if (critical.length > 0) {
            const message = critical
              .map((v) => `${v.metric}: ${v.message}`)
              .join("\n");

            await notifyOwner({
              title: "Critical SLA Violations Detected",
              content: message,
            });
          }
        }
      }
    } catch (error) {
      console.error("[ProductionMonitoring] Error in SLA compliance check: ", error);
    }
  });

  // Generate hourly SLA compliance report
  cron.schedule("0 * * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ProductionMonitoring] Generating hourly SLA compliance report");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const report = await generateSLAComplianceReport(tenant.id, environment);

        console.log(
          `[ProductionMonitoring] Tenant ${tenant.id} SLA Compliance: ${report.overallCompliance}%`
        );

        // Log report to database or external monitoring service
        // TODO: Implement report logging
      }
    } catch (error) {
      console.error("[ProductionMonitoring] Error generating SLA report: ", error);
    }
  });

  // Generate daily SLA compliance summary
  cron.schedule("0 0 * * *", async () => {
    const db = await requireDb();
    try {
      console.log("[ProductionMonitoring] Generating daily SLA compliance summary");

      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const report = await generateSLAComplianceReport(tenant.id, environment);

        const summary = `
Daily SLA Compliance Report
==========================
Tenant: ${tenant.id}
Date: ${new Date().toLocaleDateString()}
Overall Compliance: ${report.overallCompliance}%

Metrics:
${report.metrics.map((m) => `- ${m.metric}: ${m.value}${m.unit} (Severity: ${m.severity})`).join("\n")}

Violations: ${report.violations.length}
${report.violations.map((v) => `- ${v.message}`).join("\n")}
`;

        console.log(summary);

        // Send daily summary to owner
        if (report.violations.length > 0) {
          await notifyOwner({
            title: "Daily SLA Compliance Summary",
            content: summary,
          });
        }
      }
    } catch (error) {
      console.error("[ProductionMonitoring] Error generating daily summary: ", error);
    }
  });

  // Collect metric snapshots every minute
  cron.schedule("* * * * *", async () => {
    const db = await requireDb();
    try {
      const allTenants = await db.select().from(tenants);

      for (const tenant of allTenants) {
        const snapshots = await getAllMetricSnapshots(tenant.id, environment);

        // Log snapshots to time-series database or monitoring service
        // TODO: Implement snapshot logging to time-series DB
        console.log(
          `[ProductionMonitoring] Collected ${snapshots.length} metric snapshots for tenant ${tenant.id}`
        );
      }
    } catch (error) {
      console.error("[ProductionMonitoring] Error collecting metric snapshots: ", error);
    }
  });

  console.log("[ProductionMonitoring] Production monitoring jobs initialized successfully");
}

/**
 * Stop all monitoring jobs
 */
export function stopProductionMonitoringJobs(): void {
  console.log("[ProductionMonitoring] Stopping production monitoring jobs");
  // cron.getTasks() returns all scheduled tasks
  // We would need to track job references to stop them individually
  // For now, jobs will stop when the process exits
}
