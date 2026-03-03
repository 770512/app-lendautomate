import { useEffect, useRef, useCallback, useState } from 'react';

/**
 * WebSocket Hook for Real-Time Deployment Monitoring
 * 
 * Features:
 * - Auto-reconnect with exponential backoff
 * - Message queuing during disconnection
 * - Type-safe event handling
 * - Connection state tracking
 */

export interface DeploymentUpdate {
  type: 'status_change' | 'metrics_update' | 'error' | 'warning' | 'completion';
  deploymentId: string;
  data: any;
  timestamp: number;
}

export interface UseDeploymentWebSocketOptions {
  url?: string;
  autoConnect?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

export function useDeploymentWebSocket(options: UseDeploymentWebSocketOptions = {}) {
  const {
    url = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/ws/deployments`,
    autoConnect = true,
    reconnectInterval = 3000,
    maxReconnectAttempts = 5,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const messageQueueRef = useRef<DeploymentUpdate[]>([]);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<DeploymentUpdate | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(url);

      ws.onopen = () => {
        console.log('[WebSocket] Connected to deployment monitoring');
        setIsConnected(true);
        setError(null);
        reconnectAttemptsRef.current = 0;

        // Flush message queue
        while (messageQueueRef.current.length > 0) {
          const message = messageQueueRef.current.shift();
          if (message) {
            ws.send(JSON.stringify(message));
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const update: DeploymentUpdate = JSON.parse(event.data);
          setLastUpdate(update);
          console.log('[WebSocket] Received update:', update);
        } catch (err) {
          console.error('[WebSocket] Failed to parse message:', err);
        }
      };

      ws.onerror = (event) => {
        const errorMsg = `WebSocket error: ${event.type}`;
        console.error('[WebSocket]', errorMsg);
        setError(errorMsg);
      };

      ws.onclose = () => {
        console.log('[WebSocket] Disconnected');
        setIsConnected(false);
        wsRef.current = null;

        // Attempt to reconnect
        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          reconnectAttemptsRef.current += 1;
          const delay = reconnectInterval * Math.pow(2, reconnectAttemptsRef.current - 1);
          console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current})`);

          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, delay);
        } else {
          setError('Max reconnection attempts reached');
        }
      };

      wsRef.current = ws;
    } catch (err) {
      const errorMsg = `Failed to connect: ${err}`;
      console.error('[WebSocket]', errorMsg);
      setError(errorMsg);
    }
  }, [url, reconnectInterval, maxReconnectAttempts]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const send = useCallback((message: DeploymentUpdate) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      // Queue message if not connected
      messageQueueRef.current.push(message);
      console.log('[WebSocket] Message queued (not connected)');
    }
  }, []);

  const subscribe = useCallback((deploymentId: string) => {
    send({
      type: 'status_change',
      deploymentId,
      data: { action: 'subscribe' },
      timestamp: Date.now(),
    });
  }, [send]);

  const unsubscribe = useCallback((deploymentId: string) => {
    send({
      type: 'status_change',
      deploymentId,
      data: { action: 'unsubscribe' },
      timestamp: Date.now(),
    });
  }, [send]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    isConnected,
    lastUpdate,
    error,
    connect,
    disconnect,
    send,
    subscribe,
    unsubscribe,
  };
}

/**
 * Hook for listening to specific deployment updates
 */
export function useDeploymentUpdates(deploymentId: string) {
  const { lastUpdate, subscribe, unsubscribe } = useDeploymentWebSocket();
  const [updates, setUpdates] = useState<DeploymentUpdate[]>([]);

  useEffect(() => {
    subscribe(deploymentId);
    return () => unsubscribe(deploymentId);
  }, [deploymentId, subscribe, unsubscribe]);

  useEffect(() => {
    if (lastUpdate && lastUpdate.deploymentId === deploymentId) {
      setUpdates((prev) => [lastUpdate, ...prev].slice(0, 100)); // Keep last 100 updates
    }
  }, [lastUpdate, deploymentId]);

  return updates;
}

/**
 * Hook for real-time metrics updates
 */
export function useDeploymentMetrics(deploymentId: string) {
  const updates = useDeploymentUpdates(deploymentId);
  const [metrics, setMetrics] = useState({
    approvalRate: 0,
    processingTime: 0,
    errorRate: 0,
    throughput: 0,
    lastUpdate: Date.now(),
  });

  useEffect(() => {
    const metricsUpdate = updates.find((u) => u.type === 'metrics_update');
    if (metricsUpdate) {
      setMetrics({
        ...metricsUpdate.data,
        lastUpdate: metricsUpdate.timestamp,
      });
    }
  }, [updates]);

  return metrics;
}

/**
 * Hook for deployment status tracking
 */
export function useDeploymentStatus(deploymentId: string) {
  const updates = useDeploymentUpdates(deploymentId);
  const [status, setStatus] = useState<{
    current: string;
    progress: number;
    errors: string[];
    warnings: string[];
  }>({
    current: 'pending',
    progress: 0,
    errors: [],
    warnings: [],
  });

  useEffect(() => {
    const statusUpdate = updates.find((u) => u.type === 'status_change');
    const errorUpdate = updates.find((u) => u.type === 'error');
    const warningUpdate = updates.find((u) => u.type === 'warning');

    setStatus({
      current: statusUpdate?.data?.status || status.current,
      progress: statusUpdate?.data?.progress || status.progress,
      errors: errorUpdate ? [...status.errors, errorUpdate.data.message] : status.errors,
      warnings: warningUpdate ? [...status.warnings, warningUpdate.data.message] : status.warnings,
    });
  }, [updates]);

  return status;
}
