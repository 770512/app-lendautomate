import { createAlert } from "../alerts";
import { broadcastAlertViaWebSocket } from "../_core/alertWebSocketHandlers";
import { db, requireDb } from "../db";
import { integrationStatus, integrationSyncLog } from "../../drizzle/schema";
import { eq, and, gte, desc } from "drizzle-orm";

/**
 * Alert trigger for integration sync failures
 * Checks if recent sync operations have failed
 */
export async function checkIntegrationSyncFailures(
  tenantId: number,
  userId: number,
  failureThreshold: number = 3
): Promise<void> {
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const recentSyncLogs = await db
      .select()
      .from(integrationSyncLog)
      .where(
        and(
          eq(integrationSyncLog.tenantId, tenantId),
          gte(integrationSyncLog.timestamp, oneHourAgo)
        )
      )
      .orderBy(desc(integrationSyncLog.timestamp))
      .limit(100);

    if (recentSyncLogs.length === 0) return;

    const failedSyncs = recentSyncLogs.filter((log: any) => log.status === "failed");

    if (failedSyncs.length >= failureThreshold) {
      const integrationNames = [...new Set(failedSyncs.map((s: any) => s.integrationName))];

      const alert = await createAlert({
        tenantId,
        userId,
        type: "sync_failed",
        severity: failedSyncs.length > 5 ? "critical" : "high",
        title: `Integration Sync Failures: ${integrationNames.join(", ")}`,
        message: `${failedSyncs.length} sync operations have failed in the last hour for integrations: ${integrationNames.join(", ")}. Please review the integration logs.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(
        `[IntegrationAlertTrigger] Sync failure alert created for tenant ${tenantId}`
      );
    }
  } catch (error) {
    console.error(`[IntegrationAlertTrigger] Error checking sync failures: ${error}`);
  }
}

/**
 * Alert trigger for integration status degradation
 * Checks if integration health score has dropped
 */
export async function checkIntegrationDegradation(
  tenantId: number,
  userId: number,
  healthThreshold: number = 0.7
): Promise<void> {
  try {
    const integrations = await db
      .select()
      .from(integrationStatus)
      .where(eq(integrationStatus.tenantId, tenantId));

    if (integrations.length === 0) return;

    const degradedIntegrations = integrations.filter(
      (i: any) => (i.healthScore || 0) < healthThreshold
    );

    if (degradedIntegrations.length > 0) {
      const integrationNames = degradedIntegrations.map((i: any) => i.integrationName);

      const alert = await createAlert({
        tenantId,
        userId,
        type: "integration_error",
        severity:
          degradedIntegrations.some((i: any) => (i.healthScore || 0) < 0.5) ? "critical" : "high",
        title: `Integration Health Degradation: ${integrationNames.join(", ")}`,
        message: `${degradedIntegrations.length} integration(s) have degraded health scores. ${integrationNames.join(", ")} require attention.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(
        `[IntegrationAlertTrigger] Integration degradation alert created for tenant ${tenantId}`
      );
    }
  } catch (error) {
    console.error(`[IntegrationAlertTrigger] Error checking integration degradation: ${error}`);
  }
}

/**
 * Alert trigger for integration connection errors
 * Checks if integration cannot connect to external service
 */
export async function checkIntegrationConnectionErrors(
  tenantId: number,
  userId: number
): Promise<void> {
  try {
    const integrations = await db
      .select()
      .from(integrationStatus)
      .where(
        and(
          eq(integrationStatus.tenantId, tenantId),
          eq(integrationStatus.status, "error")
        )
      );

    if (integrations.length === 0) return;

    const integrationNames = integrations.map((i: any) => i.integrationName);

    const alert = await createAlert({
      tenantId,
      userId,
      type: "integration_error",
      severity: "critical",
      title: `Integration Connection Failed: ${integrationNames.join(", ")}`,
      message: `${integrations.length} integration(s) are unable to connect to their external services: ${integrationNames.join(", ")}. Please verify credentials and network connectivity.`,
    });

    await broadcastAlertViaWebSocket({
      id: alert.id,
      tenantId: alert.tenantId,
      userId: alert.userId,
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      timestamp: alert.timestamp,
      resolved: alert.resolved,
    });

    console.log(
      `[IntegrationAlertTrigger] Integration connection error alert created for tenant ${tenantId}`
    );
  } catch (error) {
    console.error(`[IntegrationAlertTrigger] Error checking connection errors: ${error}`);
  }
}

/**
 * Alert trigger for integration data sync lag
 * Checks if data sync is falling behind schedule
 */
export async function checkIntegrationSyncLag(
  tenantId: number,
  userId: number,
  lagThresholdMinutes: number = 30
): Promise<void> {
  try {
    const integrations = await db
      .select()
      .from(integrationStatus)
      .where(eq(integrationStatus.tenantId, tenantId));

    if (integrations.length === 0) return;

    const now = new Date();
    const lagThreshold = new Date(now.getTime() - lagThresholdMinutes * 60 * 1000);

    const laggedIntegrations = integrations.filter(
      (i: any) =>
        i.lastSyncTime && new Date(i.lastSyncTime) < lagThreshold
    );

    if (laggedIntegrations.length > 0) {
      const integrationNames = laggedIntegrations.map((i: any) => i.integrationName);

      const alert = await createAlert({
        tenantId,
        userId,
        type: "sync_failed",
        severity: "medium",
        title: `Integration Sync Lag: ${integrationNames.join(", ")}`,
        message: `${laggedIntegrations.length} integration(s) have not synced data in over ${lagThresholdMinutes} minutes: ${integrationNames.join(", ")}.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(
        `[IntegrationAlertTrigger] Sync lag alert created for tenant ${tenantId}`
      );
    }
  } catch (error) {
    console.error(`[IntegrationAlertTrigger] Error checking sync lag: ${error}`);
  }
}

/**
 * Run all integration alert checks for a tenant
 */
export async function runAllIntegrationAlertChecks(
  tenantId: number,
  userId: number
): Promise<void> {
  console.log(
    `[IntegrationAlertTrigger] Running all integration alert checks for tenant ${tenantId}`
  );

  await Promise.all([
    checkIntegrationSyncFailures(tenantId, userId),
    checkIntegrationDegradation(tenantId, userId),
    checkIntegrationConnectionErrors(tenantId, userId),
    checkIntegrationSyncLag(tenantId, userId),
  ]);
}
