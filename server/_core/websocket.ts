import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { logger } from "./logger";

/**
 * WebSocket event types
 */
export enum WebSocketEventType {
  // Cache invalidation events
  MODEL_CONFIG_INVALIDATED = "model:config:invalidated",
  MODEL_METRICS_INVALIDATED = "model:metrics:invalidated",
  MODEL_SCORES_INVALIDATED = "model:scores:invalidated",
  COMPARISON_INVALIDATED = "comparison:invalidated",
  SCORE_STATS_INVALIDATED = "stats:invalidated",
  TENANT_CACHE_CLEARED = "tenant:cache:cleared",

  // Syndication real-time events
  SYNDICATION_COMMITMENT_UPDATED = "syndication:commitment:updated",

  // Connection events
  CONNECTED = "connected",
  DISCONNECTED = "disconnected",
  SUBSCRIBED = "subscribed",
  UNSUBSCRIBED = "unsubscribed",

  // Error events
  ERROR = "error",
}

/**
 * WebSocket message format
 */
export interface WebSocketMessage {
  type: WebSocketEventType;
  tenantId: number;
  userId?: number;
  data?: Record<string, any>;
  timestamp: number;
}

/**
 * Client subscription
 */
interface ClientSubscription {
  tenantId: number;
  userId?: number;
  eventTypes: Set<WebSocketEventType>;
}

/**
 * WebSocket server manager
 */
class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, ClientSubscription> = new Map();
  private eventListeners: Map<WebSocketEventType, Set<(msg: WebSocketMessage) => void>> =
    new Map();

  /**
   * Initialize WebSocket server
   */
  initialize(server: Server): WebSocketServer {
    if (this.wss) {
      return this.wss;
    }

    this.wss = new WebSocketServer({ server, path: "/api/ws" });

    this.wss.on("connection", (ws: WebSocket) => {
      this.handleConnection(ws);
    });

    logger.info("[WebSocket] Server initialized on /api/ws");
    return this.wss;
  }

  /**
   * Handle new WebSocket connection
   */
  private handleConnection(ws: WebSocket): void {
    const clientId = this.generateClientId();
    logger.info(`[WebSocket] Client connected: ${clientId}`);

    // Initialize client subscription
    const subscription: ClientSubscription = {
      tenantId: 0,
      eventTypes: new Set(),
    };
    this.clients.set(ws, subscription);

    // Handle incoming messages
    ws.on("message", (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(ws, message);
      } catch (error) {
        logger.warn(`[WebSocket] Invalid message from ${clientId}:`, error);
        this.sendError(ws, "Invalid message format");
      }
    });

    // Handle client disconnect
    ws.on("close", () => {
      this.clients.delete(ws);
      logger.info(`[WebSocket] Client disconnected: ${clientId}`);
    });

    // Handle errors
    ws.on("error", (error) => {
      logger.error(`[WebSocket] Client error (${clientId}):`, error);
    });

    // Send connection confirmation
    this.sendMessage(ws, {
      type: WebSocketEventType.CONNECTED,
      tenantId: 0,
      timestamp: Date.now(),
    });
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleMessage(
    ws: WebSocket,
    message: { type: string; tenantId?: number; userId?: number; eventTypes?: string[] }
  ): void {
    const subscription = this.clients.get(ws);
    if (!subscription) return;

    switch (message.type) {
      case "subscribe":
        this.handleSubscribe(ws, subscription, message);
        break;
      case "unsubscribe":
        this.handleUnsubscribe(ws, subscription, message);
        break;
      case "ping":
        this.sendMessage(ws, {
          type: "pong" as any,
          tenantId: subscription.tenantId,
          timestamp: Date.now(),
        });
        break;
      default:
        logger.warn(`[WebSocket] Unknown message type: ${message.type}`);
    }
  }

  /**
   * Handle subscription request
   */
  private handleSubscribe(
    ws: WebSocket,
    subscription: ClientSubscription,
    message: { tenantId?: number; userId?: number; eventTypes?: string[] }
  ): void {
    if (!message.tenantId) {
      this.sendError(ws, "tenantId is required");
      return;
    }

    subscription.tenantId = message.tenantId;
    subscription.userId = message.userId;

    // Subscribe to event types
    if (message.eventTypes && Array.isArray(message.eventTypes)) {
      message.eventTypes.forEach((eventType) => {
        if (Object.values(WebSocketEventType).includes(eventType as any)) {
          subscription.eventTypes.add(eventType as WebSocketEventType);
        }
      });
    } else {
      // Subscribe to all events by default
      Object.values(WebSocketEventType).forEach((eventType) => {
        subscription.eventTypes.add(eventType);
      });
    }

    logger.info(
      `[WebSocket] Client subscribed to tenant ${message.tenantId} with ${subscription.eventTypes.size} event types`
    );

    this.sendMessage(ws, {
      type: WebSocketEventType.SUBSCRIBED,
      tenantId: message.tenantId,
      data: { eventTypes: Array.from(subscription.eventTypes) },
      timestamp: Date.now(),
    });
  }

  /**
   * Handle unsubscription request
   */
  private handleUnsubscribe(
    ws: WebSocket,
    subscription: ClientSubscription,
    message: { eventTypes?: string[] }
  ): void {
    if (message.eventTypes && Array.isArray(message.eventTypes)) {
      message.eventTypes.forEach((eventType) => {
        subscription.eventTypes.delete(eventType as WebSocketEventType);
      });
    } else {
      subscription.eventTypes.clear();
    }

    logger.info(
      `[WebSocket] Client unsubscribed from ${message.eventTypes?.length || "all"} event types`
    );

    this.sendMessage(ws, {
      type: WebSocketEventType.UNSUBSCRIBED,
      tenantId: subscription.tenantId,
      data: { eventTypes: message.eventTypes || [] },
      timestamp: Date.now(),
    });
  }

  /**
   * Broadcast message to subscribed clients
   */
  broadcast(message: WebSocketMessage): void {
    this.clients.forEach((subscription, ws) => {
      // Check if client is subscribed to this event type
      if (
        subscription.tenantId === message.tenantId &&
        subscription.eventTypes.has(message.type)
      ) {
        this.sendMessage(ws, message);
      }
    });
  }

  /**
   * Send message to specific client
   */
  private sendMessage(ws: WebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Send error message to client
   */
  private sendError(ws: WebSocket, error: string): void {
    this.sendMessage(ws, {
      type: WebSocketEventType.ERROR,
      tenantId: 0,
      data: { error },
      timestamp: Date.now(),
    });
  }

  /**
   * Get client count
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Get connected clients for a tenant
   */
  getTenantClientCount(tenantId: number): number {
    let count = 0;
    this.clients.forEach((subscription) => {
      if (subscription.tenantId === tenantId) {
        count++;
      }
    });
    return count;
  }

  /**
   * Close all connections
   */
  closeAll(): void {
    this.clients.forEach((_, ws) => {
      ws.close();
    });
    this.clients.clear();
    logger.info("[WebSocket] All connections closed");
  }

  /**
   * Generate unique client ID
   */
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Global WebSocket manager instance
 */
export const wsManager = new WebSocketManager();

/**
 * Initialize WebSocket server
 */
export function initializeWebSocket(server: Server): WebSocketServer {
  return wsManager.initialize(server);
}

/**
 * Broadcast WebSocket message
 */
export function broadcastWebSocketMessage(message: WebSocketMessage): void {
  wsManager.broadcast(message);
}

/**
 * Get WebSocket statistics
 */
export function getWebSocketStats(): {
  totalClients: number;
  clientsByTenant: Record<number, number>;
} {
  const stats = {
    totalClients: wsManager.getClientCount(),
    clientsByTenant: {} as Record<number, number>,
  };

  return stats;
}
