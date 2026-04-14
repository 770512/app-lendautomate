import { useEffect, useRef, useCallback, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@/contexts/AuthContext";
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
  /** Batch 36: Called when campaign:dispatched fires — lender gets a toast */
  onCampaignDispatched?: (payload: { campaignId: number; emailsSent: number; tenantId: number }) => void;
}

// ── Exponential backoff with full jitter ──────────────────────────────────────
// Computes the next reconnect delay using the "Full Jitter" strategy:
//   delay = random(0, min(cap, base * 2^attempt))
// This prevents thundering-herd reconnects when many clients rotate tokens at
// the same time (e.g. after a coordinated token refresh cycle).
//
// Parameters:
//   attempt  – 0-based attempt counter (0 = first retry)
//   base     – initial delay in ms (default 200 ms)
//   cap      – maximum delay in ms (default 8 000 ms)
function backoffWithJitter(attempt: number, base = 200, cap = 8_000): number {
  const ceiling = Math.min(cap, base * Math.pow(2, attempt));
  return Math.floor(Math.random() * ceiling);
}

const MAX_RECONNECT_ATTEMPTS = 6; // 200 → ~400 → ~800 → ~1600 → ~3200 → ~6400 ms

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
    onCampaignDispatched,
  } = options;

  const { user, loading } = useAuth();
  // Subscribe to the React-state access token so we detect silent refreshes.
  // When main.tsx calls setLocalAuth() with a new token, this value changes
  // and the reconnect effect below fires.
  const accessToken = useAccessToken();
  const socketRef = useRef<Socket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Tracks how many consecutive reconnect attempts have been made for the
  // current token-rotation cycle so we can apply increasing backoff.
  const reconnectAttemptRef = useRef<number>(0);

  // ── isReconnecting state ──────────────────────────────────────────────────
  // True while the backoff-retry loop is running (between token rotation and
  // a successful connect or giving up). Consumers can use this to show a
  // visual indicator (e.g. a pulsing amber dot on the bell button).
  const [isReconnecting, setIsReconnecting] = useState(false);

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
        // Successful connection — reset the backoff counter and clear the
        // reconnecting indicator for the next token-rotation cycle.
        reconnectAttemptRef.current = 0;
        setIsReconnecting(false);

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

      // Batch 36: campaign dispatched by the 15-min cron — lender gets a toast
      socket.on("campaign:dispatched", (payload: { campaignId: number; emailsSent: number; tenantId: number }) => {
        console.log("[WebSocket] Campaign dispatched:", payload);
        onCampaignDispatched?.(payload);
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
  }, [enabled, user, loading, notificationTypes, autoReconnect, reconnectDelay, onNotification, onStatusUpdate, onWake, onConnect, onDisconnect, onCampaignDispatched]);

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

  // Token-refresh reconnect with exponential backoff + full jitter.
  //
  // When AuthContext issues a new access token (silent refresh), tear down the
  // current socket and schedule a reconnect. If the server is briefly
  // unreachable (e.g. during a rolling deploy that coincides with the refresh),
  // each failed attempt doubles the ceiling of the random delay window up to
  // MAX_RECONNECT_ATTEMPTS, preventing a thundering herd.
  //
  // isReconnecting is set to true when the loop starts and cleared to false
  // either on a successful connect (in the "connect" event handler above) or
  // when all attempts are exhausted.
  useEffect(() => {
    if (!enabled || !user || loading) return;
    if (!accessToken) return;

    const currentSocket = socketRef.current;
    if (!currentSocket) return; // not yet connected — primary effect will handle it

    // Check whether the socket's auth token matches the new token.
    // Socket.IO stores the auth object on socket.auth.
    const socketToken = (currentSocket.auth as { token?: string })?.token;
    if (socketToken === accessToken) return; // same token, nothing to do

    // Reset the attempt counter for this new token-rotation cycle and signal
    // the UI that a reconnect is in progress.
    reconnectAttemptRef.current = 0;
    setIsReconnecting(true);

    function scheduleReconnect() {
      const attempt = reconnectAttemptRef.current;
      if (attempt >= MAX_RECONNECT_ATTEMPTS) {
        console.warn("[WebSocket] Max reconnect attempts reached after token rotation — giving up.");
        // Clear the reconnecting indicator so the amber dot disappears.
        setIsReconnecting(false);
        return;
      }

      const delay = backoffWithJitter(attempt);
      console.log(
        `[WebSocket] Access token rotated — reconnect attempt ${attempt + 1}/${MAX_RECONNECT_ATTEMPTS} in ${delay} ms`
      );

      reconnectTimeoutRef.current = setTimeout(() => {
        disconnect();
        // After disconnect, try to connect. If the server is still unreachable
        // the socket will emit "error" and we increment the attempt counter for
        // the next scheduled retry.
        const token = localStorage.getItem("ma_access_token");
        if (!token) {
          setIsReconnecting(false);
          return; // token was revoked — abort
        }

        // Temporarily create a probe socket to test connectivity.
        // If it connects successfully, connect() will be called and the
        // reconnectAttemptRef will be reset to 0 on the "connect" event.
        connect();

        // If the socket fails to connect within the next backoff window, retry.
        // We detect this by checking socketRef after a short grace period.
        const graceMs = Math.min(2_000, backoffWithJitter(attempt + 1, 500, 2_000));
        const graceTimer = setTimeout(() => {
          if (!socketRef.current?.connected) {
            reconnectAttemptRef.current = attempt + 1;
            scheduleReconnect();
          }
        }, graceMs);

        // Store the grace timer so it can be cleared on unmount.
        reconnectTimeoutRef.current = graceTimer;
      }, delay);
    }

    scheduleReconnect();
  // accessToken is the key dependency — fires whenever the token rotates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const isConnected = socketRef.current?.connected ?? false;

  return {
    isConnected,
    /** True while the backoff-retry loop is running after a token rotation. */
    isReconnecting,
    socket: socketRef.current,
    subscribe,
    unsubscribe,
    disconnect,
  };
}
