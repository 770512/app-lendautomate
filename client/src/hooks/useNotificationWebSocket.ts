import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@/_core/hooks/useAuth";
import { useAccessToken } from "@/contexts/AuthContext";

export interface WebSocketNotification {
  id: number;
  userId: string;
  title: string;
  message: string;
  type: string;
  priority: "low" | "medium" | "high" | "critical";
  createdAt: number;
  receivedAt: number;
  data?: Record<string, any>;
}

export interface NotificationWakePayload {
  /** Unix-ms timestamp when the cron released the snoozed notifications */
  releasedAt: number;
  /** Number of notifications released for this user in this cron tick */
  count: number;
}

export interface UseNotificationWebSocketOptions {
  enabled?: boolean;
  autoReconnect?: boolean;
  reconnectDelay?: number;
  notificationTypes?: string[];
  onNotification?: (notification: WebSocketNotification) => void;
  onStatusUpdate?: (notificationId: number, status: string) => void;
  /**
   * Called when the quiet-hours delivery cron emits `notification:wake`,
   * indicating that previously snoozed notifications are now visible.
   * Use this to invalidate the bell-drawer query without waiting for the
   * next 30-second poll.
   */
  onWake?: (payload: NotificationWakePayload) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

export function useNotificationWebSocket(options: UseNotificationWebSocketOptions = {}) {
  const {
    enabled = true,
    autoReconnect = true,
    reconnectDelay = 3000,
    notificationTypes,
    onNotification,
    onStatusUpdate,
    onWake,
    onConnect,
    onDisconnect,
  } = options;

  const { user, loading } = useAuth();
  // Subscribe to the React-state access token so we detect silent refreshes.
  // When main.tsx calls setLocalAuth() with a new token, this value changes
  // and the reconnect effect below fires.
  const accessToken = useAccessToken();
  const socketRef = useRef<Socket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (!enabled || !user || loading) {
      return;
    }

    if (socketRef.current?.connected) {
      return;
    }

    try {
      // Always read the freshest token from localStorage at connect time
      // (the React-state accessToken may be one render behind the storage write).
      const token = localStorage.getItem("ma_access_token");
      if (!token) {
        console.warn("[WebSocket] No auth token available");
        return;
      }

      const socket = io(window.location.origin, {
        auth: {
          token,
        },
        transports: ["websocket", "polling"],
        reconnection: autoReconnect,
        reconnectionDelay: reconnectDelay,
      });

      socket.on("connect", () => {
        console.log("[WebSocket] Connected:", socket.id);

        // Subscribe to notifications
        socket.emit("subscribe:notifications", {
          types: notificationTypes || [],
        });

        onConnect?.();
      });

      socket.on("notification:new", (notification: WebSocketNotification) => {
        console.log("[WebSocket] New notification:", notification);
        onNotification?.(notification);
      });

      socket.on("notification:status-updated", (data: any) => {
        console.log("[WebSocket] Status updated:", data);
        onStatusUpdate?.(data.notificationId, data.status);
      });

      // Fired by the quiet-hours delivery cron when snoozed notifications are
      // released at quietHoursEnd — lets the bell drawer refresh immediately
      // without waiting for the next 30-second poll.
      socket.on("notification:wake", (payload: NotificationWakePayload) => {
        console.log("[WebSocket] Quiet-hours wake — releasing", payload.count, "notification(s)");
        onWake?.(payload);
      });

      socket.on("disconnect", () => {
        console.log("[WebSocket] Disconnected");
        onDisconnect?.();
      });

      socket.on("error", (error) => {
        console.error("[WebSocket] Error:", error);
      });

      socketRef.current = socket;
    } catch (error) {
      console.error("[WebSocket] Connection error:", error);
    }
  }, [enabled, user, loading, notificationTypes, autoReconnect, reconnectDelay, onNotification, onStatusUpdate, onWake, onConnect, onDisconnect]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const subscribe = useCallback((types: string[]) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("subscribe:notifications", { types });
    }
  }, []);

  const unsubscribe = useCallback((types: string[]) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("unsubscribe:notifications", { types });
    }
  }, []);

  // Primary connection lifecycle: connect when user is authenticated, disconnect on unmount.
  useEffect(() => {
    if (enabled && user && !loading) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, user, loading, connect, disconnect]);

  // Token-refresh reconnect: when AuthContext issues a new access token (silent
  // refresh), tear down the current socket and reconnect with the fresh token
  // so the server's JWT verification does not reject the next handshake.
  useEffect(() => {
    if (!enabled || !user || loading) return;
    if (!accessToken) return;

    const currentSocket = socketRef.current;
    if (!currentSocket) return; // not yet connected — primary effect will handle it

    // Check whether the socket's auth token matches the new token.
    // Socket.IO stores the auth object on socket.auth.
    const socketToken = (currentSocket.auth as { token?: string })?.token;
    if (socketToken === accessToken) return; // same token, nothing to do

    console.log("[WebSocket] Access token rotated — reconnecting with fresh token");
    disconnect();
    // Small delay to let the disconnect propagate before opening a new connection.
    reconnectTimeoutRef.current = setTimeout(() => {
      connect();
    }, 200);
  // accessToken is the key dependency — fires whenever the token rotates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const isConnected = socketRef.current?.connected ?? false;

  return {
    isConnected,
    socket: socketRef.current,
    subscribe,
    unsubscribe,
    disconnect,
  };
}
