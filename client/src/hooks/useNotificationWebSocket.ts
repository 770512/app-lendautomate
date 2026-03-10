import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./useAuth";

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

export interface UseNotificationWebSocketOptions {
  enabled?: boolean;
  autoReconnect?: boolean;
  reconnectDelay?: number;
  notificationTypes?: string[];
  onNotification?: (notification: WebSocketNotification) => void;
  onStatusUpdate?: (notificationId: number, status: string) => void;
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
    onConnect,
    onDisconnect,
  } = options;

  const { user, isLoading } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (!enabled || !user || isLoading) {
      return;
    }

    if (socketRef.current?.connected) {
      return;
    }

    try {
      const token = localStorage.getItem("auth_token");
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
  }, [enabled, user, isLoading, notificationTypes, autoReconnect, reconnectDelay, onNotification, onStatusUpdate, onConnect, onDisconnect]);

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

  const isConnected = socketRef.current?.connected ?? false;

  useEffect(() => {
    if (enabled && user && !isLoading) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, user, isLoading, connect, disconnect]);

  return {
    isConnected,
    socket: socketRef.current,
    subscribe,
    unsubscribe,
    disconnect,
  };
}
