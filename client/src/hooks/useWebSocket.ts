import { useEffect, useRef, useCallback, useState } from "react";

/**
 * WebSocket event types (must match server types)
 */
export enum WebSocketEventType {
  MODEL_CONFIG_INVALIDATED = "model:config:invalidated",
  MODEL_METRICS_INVALIDATED = "model:metrics:invalidated",
  MODEL_SCORES_INVALIDATED = "model:scores:invalidated",
  COMPARISON_INVALIDATED = "comparison:invalidated",
  SCORE_STATS_INVALIDATED = "stats:invalidated",
  TENANT_CACHE_CLEARED = "tenant:cache:cleared",
  CONNECTED = "connected",
  DISCONNECTED = "disconnected",
  SUBSCRIBED = "subscribed",
  UNSUBSCRIBED = "unsubscribed",
  ERROR = "error",
  // Syndication real-time events
  SYNDICATION_COMMITMENT_UPDATED = "syndication:commitment:updated",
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
 * WebSocket connection state
 */
export enum WebSocketState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  ERROR = "error",
}

/**
 * useWebSocket hook options
 */
export interface UseWebSocketOptions {
  tenantId: number;
  userId?: number;
  eventTypes?: WebSocketEventType[];
  autoConnect?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

/**
 * useWebSocket hook return value
 */
export interface UseWebSocketReturn {
  state: WebSocketState;
  isConnected: boolean;
  connect: () => void;
  disconnect: () => void;
  subscribe: (eventTypes: WebSocketEventType[]) => void;
  unsubscribe: (eventTypes: WebSocketEventType[]) => void;
  on: (eventType: WebSocketEventType, handler: (msg: WebSocketMessage) => void) => () => void;
  lastMessage: WebSocketMessage | null;
  error: Error | null;
}

/**
 * React hook for WebSocket connection and event handling
 */
export function useWebSocket(options: UseWebSocketOptions): UseWebSocketReturn {
  const {
    tenantId,
    userId,
    eventTypes = Object.values(WebSocketEventType),
    autoConnect = true,
    reconnectInterval = 3000,
    maxReconnectAttempts = 5,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const [state, setState] = useState<WebSocketState>(WebSocketState.DISCONNECTED);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const handlersRef = useRef<Map<WebSocketEventType, Set<(msg: WebSocketMessage) => void>>>(
    new Map()
  );

  /**
   * Connect to WebSocket server
   */
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setState(WebSocketState.CONNECTING);

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/ws`;

      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("[WebSocket] Connected");
        setState(WebSocketState.CONNECTED);
        setError(null);
        reconnectAttemptsRef.current = 0;

        // Subscribe to events
        ws.send(
          JSON.stringify({
            type: "subscribe",
            tenantId,
            userId,
            eventTypes,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          setLastMessage(message);

          // Call registered handlers
          const handlers = handlersRef.current.get(message.type);
          if (handlers) {
            handlers.forEach((handler) => {
              try {
                handler(message);
              } catch (err) {
                console.error("[WebSocket] Handler error:", err);
              }
            });
          }
        } catch (err) {
          console.error("[WebSocket] Message parse error:", err);
        }
      };

      ws.onerror = (event) => {
        const err = new Error("WebSocket error");
        console.error("[WebSocket] Error:", err);
        setState(WebSocketState.ERROR);
        setError(err);
      };

      ws.onclose = () => {
        console.log("[WebSocket] Disconnected");
        setState(WebSocketState.DISCONNECTED);
        wsRef.current = null;

        // Attempt reconnection
        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          reconnectAttemptsRef.current++;
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log(
              `[WebSocket] Reconnecting (attempt ${reconnectAttemptsRef.current}/${maxReconnectAttempts})`
            );
            connect();
          }, reconnectInterval);
        } else {
          console.error("[WebSocket] Max reconnection attempts reached");
          setError(new Error("Failed to reconnect to WebSocket"));
        }
      };

      wsRef.current = ws;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error("[WebSocket] Connection error:", error);
      setState(WebSocketState.ERROR);
      setError(error);
    }
  }, [tenantId, userId, eventTypes, reconnectInterval, maxReconnectAttempts]);

  /**
   * Disconnect from WebSocket server
   */
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setState(WebSocketState.DISCONNECTED);
    reconnectAttemptsRef.current = 0;
  }, []);

  /**
   * Subscribe to additional event types
   */
  const subscribe = useCallback((newEventTypes: WebSocketEventType[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "subscribe",
          tenantId,
          userId,
          eventTypes: newEventTypes,
        })
      );
    }
  }, [tenantId, userId]);

  /**
   * Unsubscribe from event types
   */
  const unsubscribe = useCallback((eventTypesToRemove: WebSocketEventType[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "unsubscribe",
          eventTypes: eventTypesToRemove,
        })
      );
    }
  }, []);

  /**
   * Register event handler
   */
  const on = useCallback(
    (eventType: WebSocketEventType, handler: (msg: WebSocketMessage) => void) => {
      if (!handlersRef.current.has(eventType)) {
        handlersRef.current.set(eventType, new Set());
      }

      handlersRef.current.get(eventType)!.add(handler);

      // Return unsubscribe function
      return () => {
        const handlers = handlersRef.current.get(eventType);
        if (handlers) {
          handlers.delete(handler);
        }
      };
    },
    []
  );

  /**
   * Auto-connect on mount
   */
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    state,
    isConnected: state === WebSocketState.CONNECTED,
    connect,
    disconnect,
    subscribe,
    unsubscribe,
    on,
    lastMessage,
    error,
  };
}
