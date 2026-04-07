import { EventEmitter } from "events";
import { shouldSendAlert, getOrCreateAlertPreferences } from "../alerts";

/**
 * Alert event that is broadcast to connected clients
 */
export interface AlertBroadcastEvent {
  id: number;
  tenantId: number;
  userId: number;
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
  timestamp: Date;
  resolved: boolean;
}

/**
 * Connected client information
 */
interface ConnectedClient {
  userId: number;
  tenantId: number;
  sendMessage: (event: AlertBroadcastEvent) => void;
}

/**
 * Alert Broadcaster Service
 * Manages WebSocket connections and broadcasts alerts to connected clients
 * based on their preferences
 */
class AlertBroadcasterService extends EventEmitter {
  private connectedClients: Map<string, ConnectedClient> = new Map();
  private clientCounter: number = 0;

  /**
   * Register a new client connection
   */
  registerClient(
    userId: number,
    tenantId: number,
    sendMessage: (event: AlertBroadcastEvent) => void
  ): string {
    const clientId = `client_${this.clientCounter++}_${Date.now()}`;
    this.connectedClients.set(clientId, {
      userId,
      tenantId,
      sendMessage,
    });

    console.log(
      `[AlertBroadcaster] Client registered: ${clientId} (User: ${userId}, Tenant: ${tenantId})`
    );

    return clientId;
  }

  /**
   * Unregister a client connection
   */
  unregisterClient(clientId: string): void {
    const client = this.connectedClients.get(clientId);
    if (client) {
      this.connectedClients.delete(clientId);
      console.log(
        `[AlertBroadcaster] Client unregistered: ${clientId} (User: ${client.userId}, Tenant: ${client.tenantId})`
      );
    }
  }

  /**
   * Get count of connected clients
   */
  getConnectedClientCount(): number {
    return this.connectedClients.size;
  }

  /**
   * Get count of connected clients for a specific user
   */
  getConnectedClientCountForUser(userId: number, tenantId: number): number {
    let count = 0;
    for (const client of this.connectedClients.values()) {
      if (client.userId === userId && client.tenantId === tenantId) {
        count++;
      }
    }
    return count;
  }

  /**
   * Broadcast an alert to all connected clients
   * Respects user preferences for alert filtering
   */
  async broadcastAlert(alert: AlertBroadcastEvent): Promise<void> {
    console.log(
      `[AlertBroadcaster] Broadcasting alert: ${alert.type} (${alert.severity}) to ${this.connectedClients.size} connected clients`
    );

    const clientsToNotify: ConnectedClient[] = [];

    // Filter clients based on alert preferences
    for (const client of this.connectedClients.values()) {
      // Only send to clients in the same tenant
      if (client.tenantId !== alert.tenantId) {
        continue;
      }

      // Check if this client should receive this alert
      const shouldSend = await shouldSendAlert({
        tenantId: alert.tenantId,
        userId: client.userId,
        alertType: alert.type,
        severity: alert.severity,
      });

      if (shouldSend) {
        clientsToNotify.push(client);
      }
    }

    console.log(
      `[AlertBroadcaster] Sending alert to ${clientsToNotify.length} clients after filtering`
    );

    // Send alert to all qualifying clients
    for (const client of clientsToNotify) {
      try {
        client.sendMessage(alert);
      } catch (error) {
        console.error(
          `[AlertBroadcaster] Error sending alert to client: ${error}`
        );
      }
    }

    // Emit event for logging/monitoring
    this.emit("alert_broadcast", {
      alert,
      clientsNotified: clientsToNotify.length,
      totalClients: this.connectedClients.size,
    });
  }

  /**
   * Broadcast an alert to a specific user
   */
  async broadcastAlertToUser(
    userId: number,
    tenantId: number,
    alert: AlertBroadcastEvent
  ): Promise<void> {
    console.log(
      `[AlertBroadcaster] Broadcasting alert to specific user: ${userId} (Tenant: ${tenantId})`
    );

    const shouldSend = await shouldSendAlert({
      tenantId,
      userId,
      alertType: alert.type,
      severity: alert.severity,
    });

    if (!shouldSend) {
      console.log(
        `[AlertBroadcaster] Alert filtered out for user ${userId} based on preferences`
      );
      return;
    }

    let notifiedCount = 0;
    for (const client of this.connectedClients.values()) {
      if (client.userId === userId && client.tenantId === tenantId) {
        try {
          client.sendMessage(alert);
          notifiedCount++;
        } catch (error) {
          console.error(
            `[AlertBroadcaster] Error sending alert to client: ${error}`
          );
        }
      }
    }

    console.log(
      `[AlertBroadcaster] Sent alert to ${notifiedCount} client connections for user ${userId}`
    );
  }

  /**
   * Broadcast an alert to all users in a tenant
   */
  async broadcastAlertToTenant(
    tenantId: number,
    alert: AlertBroadcastEvent
  ): Promise<void> {
    console.log(
      `[AlertBroadcaster] Broadcasting alert to all users in tenant: ${tenantId}`
    );

    const userIds = new Set<number>();
    for (const client of this.connectedClients.values()) {
      if (client.tenantId === tenantId) {
        userIds.add(client.userId);
      }
    }

    console.log(
      `[AlertBroadcaster] Found ${userIds.size} unique users in tenant ${tenantId}`
    );

    for (const userId of userIds) {
      await this.broadcastAlertToUser(userId, tenantId, alert);
    }
  }

  /**
   * Get connection statistics
   */
  getStats(): {
    totalConnections: number;
    connectionsByTenant: Record<number, number>;
    connectionsByUser: Record<string, number>;
  } {
    const stats = {
      totalConnections: this.connectedClients.size,
      connectionsByTenant: {} as Record<number, number>,
      connectionsByUser: {} as Record<string, number>,
    };

    for (const client of this.connectedClients.values()) {
      // Count by tenant
      if (!stats.connectionsByTenant[client.tenantId]) {
        stats.connectionsByTenant[client.tenantId] = 0;
      }
      stats.connectionsByTenant[client.tenantId]++;

      // Count by user
      const userKey = `${client.tenantId}:${client.userId}`;
      if (!stats.connectionsByUser[userKey]) {
        stats.connectionsByUser[userKey] = 0;
      }
      stats.connectionsByUser[userKey]++;
    }

    return stats;
  }

  /**
   * Clear all connections (useful for testing or shutdown)
   */
  clearAllConnections(): void {
    console.log(
      `[AlertBroadcaster] Clearing all ${this.connectedClients.size} connections`
    );
    this.connectedClients.clear();
  }
}

// Export singleton instance
export const alertBroadcaster = new AlertBroadcasterService();
