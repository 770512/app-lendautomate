import { Server, Socket } from "socket.io";
import { alertBroadcaster, AlertBroadcastEvent } from "./alertBroadcaster";
import { getOrCreateAlertPreferences } from "../alerts";

/**
 * Initialize WebSocket handlers for alert subscriptions
 */
export function initializeAlertWebSocketHandlers(io: Server): void {
  io.on("connection", (socket: Socket) => {
    console.log(`[AlertWebSocket] Client connected: ${socket.id}`);

    /**
     * Subscribe to alerts
     * Expects: { userId: number, tenantId: number }
     */
    socket.on("alerts:subscribe", (data: { userId: number; tenantId: number }) => {
      const { userId, tenantId } = data;

      console.log(
        `[AlertWebSocket] Subscribe request from ${socket.id} (User: ${userId}, Tenant: ${tenantId})`
      );

      // Register the client with the broadcaster
      const clientId = alertBroadcaster.registerClient(
        userId,
        tenantId,
        (alert: AlertBroadcastEvent) => {
          socket.emit("alerts:new", alert);
        }
      );

      // Store client ID on socket for later cleanup
      (socket as any).alertClientId = clientId;
      (socket as any).userId = userId;
      (socket as any).tenantId = tenantId;

      // Send confirmation
      socket.emit("alerts:subscribed", {
        success: true,
        clientId,
        message: "Successfully subscribed to alerts",
      });

      // Notify about connection stats
      const stats = alertBroadcaster.getStats();
      socket.emit("alerts:stats", stats);
    });

    /**
     * Unsubscribe from alerts
     */
    socket.on("alerts:unsubscribe", () => {
      const clientId = (socket as any).alertClientId;
      if (clientId) {
        alertBroadcaster.unregisterClient(clientId);
        console.log(`[AlertWebSocket] Unsubscribed: ${socket.id}`);
      }

      socket.emit("alerts:unsubscribed", {
        success: true,
        message: "Successfully unsubscribed from alerts",
      });
    });

    /**
     * Get alert preferences
     */
    socket.on(
      "alerts:getPreferences",
      async (
        data: { userId: number; tenantId: number },
        callback: (prefs: any) => void
      ) => {
        try {
          const prefs = await getOrCreateAlertPreferences({
            tenantId: data.tenantId,
            userId: data.userId,
          });

          callback({
            success: true,
            preferences: prefs,
          });
        } catch (error) {
          console.error(`[AlertWebSocket] Error getting preferences: ${error}`);
          callback({
            success: false,
            error: "Failed to get preferences",
          });
        }
      }
    );

    /**
     * Get connection statistics
     */
    socket.on("alerts:getStats", (callback: (stats: any) => void) => {
      const stats = alertBroadcaster.getStats();
      callback(stats);
    });

    /**
     * Ping/Pong for connection health check
     */
    socket.on("alerts:ping", (callback: () => void) => {
      callback();
    });

    /**
     * Handle disconnection
     */
    socket.on("disconnect", () => {
      const clientId = (socket as any).alertClientId;
      if (clientId) {
        alertBroadcaster.unregisterClient(clientId);
      }

      console.log(`[AlertWebSocket] Client disconnected: ${socket.id}`);
    });

    /**
     * Handle connection errors
     */
    socket.on("error", (error: any) => {
      console.error(`[AlertWebSocket] Socket error: ${socket.id} - ${error}`);
    });
  });

  console.log("[AlertWebSocket] WebSocket handlers initialized");
}

/**
 * Broadcast an alert through WebSocket
 * This is called from tRPC procedures or other server-side code
 */
export async function broadcastAlertViaWebSocket(
  alert: AlertBroadcastEvent
): Promise<void> {
  await alertBroadcaster.broadcastAlert(alert);
}

/**
 * Broadcast an alert to a specific user
 */
export async function broadcastAlertToUserViaWebSocket(
  userId: number,
  tenantId: number,
  alert: AlertBroadcastEvent
): Promise<void> {
  await alertBroadcaster.broadcastAlertToUser(userId, tenantId, alert);
}

/**
 * Broadcast an alert to all users in a tenant
 */
export async function broadcastAlertToTenantViaWebSocket(
  tenantId: number,
  alert: AlertBroadcastEvent
): Promise<void> {
  await alertBroadcaster.broadcastAlertToTenant(tenantId, alert);
}
