import { Server as SocketIOServer, Socket } from "socket.io";
import { Server as HTTPServer } from "http";
import { verifyAccessToken } from "./auth.utils";

export interface NotificationPayload {
  id: number;
  userId: string;
  title: string;
  message: string;
  type: string;
  priority: "low" | "medium" | "high" | "critical";
  createdAt: number;
  data?: Record<string, any>;
}

export interface UserSocketMap {
  [userId: string]: Set<string>; // userId -> Set of socket IDs
}

export interface SocketContextData {
  userId?: string;
  tenantId?: string;
  authenticated: boolean;
}

let io: SocketIOServer | null = null;
const userSocketMap: UserSocketMap = {};

/**
 * Initialize WebSocket server
 */
export function initializeWebSocket(httpServer: HTTPServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.VITE_FRONTEND_URL || "*",
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization;

      if (!token) {
        socket.data.authenticated = false;
        return next();
      }

      // Verify JWT access token and extract userId
      try {
        const cleanToken = token.replace("Bearer ", "");
        const payload = await verifyAccessToken(cleanToken);
        if (payload?.sub) {
          socket.data.authenticated = true;
          socket.data.userId = payload.sub; // numeric user id as string (matches lenderNotifications.userId)
          socket.data.tenantId = payload.tenantId ? String(payload.tenantId) : undefined;
        } else {
          socket.data.authenticated = false;
        }
      } catch (error) {
        socket.data.authenticated = false;
      }

      next();
    } catch (error) {
      console.error("[WebSocket] Auth error:", error);
      socket.data.authenticated = false;
      next();
    }
  });

  io.on("connection", (socket: Socket) => {
    const userId = socket.data.userId;
    const authenticated = socket.data.authenticated;

    console.log(`[WebSocket] User ${userId || "anonymous"} connected: ${socket.id}`);

    if (authenticated && userId) {
      // Add socket to user's socket map
      if (!userSocketMap[userId]) {
        userSocketMap[userId] = new Set();
      }
      userSocketMap[userId].add(socket.id);

      // Join user-specific room
      socket.join(`user:${userId}`);
      socket.join(`tenant:${socket.data.tenantId}`);

      // Emit connection success
      socket.emit("connected", {
        userId,
        socketId: socket.id,
        timestamp: Date.now(),
      });
    }

    // Handle subscription to notification updates
    socket.on("subscribe:notifications", (data: { types?: string[] }) => {
      if (authenticated && userId) {
        socket.join(`notifications:${userId}`);
        if (data.types) {
          data.types.forEach(type => {
            socket.join(`notification-type:${userId}:${type}`);
          });
        }
        socket.emit("subscribed", { types: data.types || "all" });
      }
    });

    // Handle unsubscription
    socket.on("unsubscribe:notifications", (data: { types?: string[] }) => {
      if (authenticated && userId) {
        socket.leave(`notifications:${userId}`);
        if (data.types) {
          data.types.forEach(type => {
            socket.leave(`notification-type:${userId}:${type}`);
          });
        }
      }
    });

    // Handle borrower portal subscription (unauthenticated borrowers join by loanId)
    // Borrowers connect without a JWT — they identify themselves by loanId only.
    socket.on("borrower:subscribe", (data: { loanId: number | string }) => {
      if (data?.loanId) {
        const room = `borrower:loan:${data.loanId}`;
        socket.join(room);
        socket.emit("borrower:subscribed", { loanId: data.loanId, room });
        console.log(`[WebSocket] Borrower joined room ${room} (socket ${socket.id})`);
      }
    });

    // Handle ping/heartbeat
    socket.on("ping", () => {
      socket.emit("pong", { timestamp: Date.now() });
    });

    // Handle disconnect
    socket.on("disconnect", () => {
      if (authenticated && userId) {
        // Remove socket from user's socket map
        if (userSocketMap[userId]) {
          userSocketMap[userId].delete(socket.id);
          if (userSocketMap[userId].size === 0) {
            delete userSocketMap[userId];
          }
        }
      }
      console.log(`[WebSocket] User ${userId || "anonymous"} disconnected: ${socket.id}`);
    });

    // Handle errors
    socket.on("error", (error) => {
      console.error(`[WebSocket] Socket error for ${userId}:`, error);
    });
  });

  return io;
}

/**
 * Get WebSocket server instance
 */
export function getWebSocketServer(): SocketIOServer | null {
  return io;
}

/**
 * Alias for getWebSocketServer — used by notificationDeliveryPipeline.ts
 */
export function getWebSocketInstance(): SocketIOServer | null {
  return io;
}

/**
 * Broadcast notification to user
 */
export function broadcastNotificationToUser(
  userId: string,
  notification: NotificationPayload
): boolean {
  if (!io) {
    console.warn("[WebSocket] WebSocket server not initialized");
    return false;
  }

  try {
    io.to(`user:${userId}`).emit("notification:new", {
      ...notification,
      receivedAt: Date.now(),
    });

    // Also emit to specific notification type subscribers
    io.to(`notification-type:${userId}:${notification.type}`).emit("notification:new", {
      ...notification,
      receivedAt: Date.now(),
    });

    console.log(`[WebSocket] Notification sent to user ${userId}`);
    return true;
  } catch (error) {
    console.error("[WebSocket] Error broadcasting notification:", error);
    return false;
  }
}

/**
 * Broadcast notification to tenant
 */
export function broadcastNotificationToTenant(
  tenantId: string,
  notification: NotificationPayload
): boolean {
  if (!io) {
    console.warn("[WebSocket] WebSocket server not initialized");
    return false;
  }

  try {
    io.to(`tenant:${tenantId}`).emit("notification:new", {
      ...notification,
      receivedAt: Date.now(),
    });

    console.log(`[WebSocket] Notification sent to tenant ${tenantId}`);
    return true;
  } catch (error) {
    console.error("[WebSocket] Error broadcasting to tenant:", error);
    return false;
  }
}

/**
 * Broadcast notification to multiple users
 */
export function broadcastNotificationToUsers(
  userIds: string[],
  notification: NotificationPayload
): number {
  if (!io) {
    console.warn("[WebSocket] WebSocket server not initialized");
    return 0;
  }

  let count = 0;
  try {
    userIds.forEach(userId => {
      io!.to(`user:${userId}`).emit("notification:new", {
        ...notification,
        receivedAt: Date.now(),
      });
      count++;
    });

    console.log(`[WebSocket] Notification sent to ${count} users`);
    return count;
  } catch (error) {
    console.error("[WebSocket] Error broadcasting to users:", error);
    return count;
  }
}

/**
 * Update notification status for user
 */
export function notifyNotificationStatusUpdate(
  userId: string,
  notificationId: number,
  status: "read" | "archived" | "snoozed"
): boolean {
  if (!io) {
    console.warn("[WebSocket] WebSocket server not initialized");
    return false;
  }

  try {
    io.to(`user:${userId}`).emit("notification:status-updated", {
      notificationId,
      status,
      timestamp: Date.now(),
    });

    return true;
  } catch (error) {
    console.error("[WebSocket] Error notifying status update:", error);
    return false;
  }
}

/**
 * Get user's connected socket count
 */
export function getUserSocketCount(userId: string): number {
  return userSocketMap[userId]?.size || 0;
}

/**
 * Get total connected users
 */
export function getTotalConnectedUsers(): number {
  return Object.keys(userSocketMap).length;
}

/**
 * Get total connected sockets
 */
export function getTotalConnectedSockets(): number {
  let total = 0;
  Object.values(userSocketMap).forEach(sockets => {
    total += sockets.size;
  });
  return total;
}

/**
 * Check if user is online
 */
export function isUserOnline(userId: string): boolean {
  return (userSocketMap[userId]?.size || 0) > 0;
}

/**
 * Get online users
 */
export function getOnlineUsers(): string[] {
  return Object.keys(userSocketMap);
}

/**
 * Broadcast a real-time event to all borrower portal clients subscribed to a specific loan.
 * Used for doc status changes (borrower:docStatusChanged) and payoff request updates
 * (borrower:payoffStatusChanged). Borrowers subscribe via the borrower:subscribe event.
 */
export function broadcastToBorrower(
  loanId: number | string,
  event: string,
  payload: Record<string, unknown>
): boolean {
  if (!io) {
    console.warn("[WebSocket] WebSocket server not initialized");
    return false;
  }
  try {
    const room = `borrower:loan:${loanId}`;
    io.to(room).emit(event, { ...payload, timestamp: Date.now() });
    console.log(`[WebSocket] Broadcast '${event}' to ${room}`);
    return true;
  } catch (error) {
    console.error("[WebSocket] Error broadcasting to borrower:", error);
    return false;
  }
}

/**
 * Cleanup WebSocket server
 */
export function cleanupWebSocket(): void {
  if (io) {
    io.close();
    io = null;
  }
}
