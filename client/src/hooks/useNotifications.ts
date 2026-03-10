import { useState, useEffect, useCallback } from "react";

interface Notification {
  id: string;
  type: "system_alert" | "borrower_message" | "payment_confirmation" | "compliance_reminder";
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  archived: boolean;
  actionUrl?: string;
}

/**
 * Hook for managing real-time notifications with polling
 * In production, this would connect to WebSocket or use Server-Sent Events (SSE)
 */
export function useNotifications(pollInterval = 30000) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Simulate fetching notifications from server
  const fetchNotifications = useCallback(async () => {
    try {
      // In production, this would be a tRPC call:
      // const data = await trpc.notifications.list.query();
      // setNotifications(data);
      
      // For now, we'll just set connected status
      setIsConnected(true);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch notifications");
      setIsConnected(false);
    }
  }, []);

  // Set up polling
  useEffect(() => {
    // Initial fetch
    fetchNotifications();

    // Set up polling interval
    const interval = setInterval(fetchNotifications, pollInterval);

    return () => clearInterval(interval);
  }, [fetchNotifications, pollInterval]);

  // Mark notification as read
  const markAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
    // In production, call tRPC mutation:
    // await trpc.notifications.markAsRead.mutate({ id });
  }, []);

  // Archive notification
  const archive = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, archived: true } : n)
    );
    // In production, call tRPC mutation:
    // await trpc.notifications.archive.mutate({ id });
  }, []);

  // Delete notification
  const deleteNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    // In production, call tRPC mutation:
    // await trpc.notifications.delete.mutate({ id });
  }, []);

  // Get unread count
  const unreadCount = notifications.filter(n => !n.read && !n.archived).length;

  // Get recent notifications
  const recentNotifications = notifications
    .filter(n => !n.archived)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 10);

  return {
    notifications,
    recentNotifications,
    unreadCount,
    isConnected,
    error,
    markAsRead,
    archive,
    deleteNotification,
    refresh: fetchNotifications,
  };
}

/**
 * WebSocket connection manager for real-time updates
 * To be implemented when WebSocket infrastructure is available
 */
export class NotificationWebSocketManager {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private listeners: Set<(notification: Notification) => void> = new Set();

  constructor(wsUrl: string) {
    this.url = wsUrl;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          console.log("WebSocket connected");
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const notification = JSON.parse(event.data) as Notification;
            this.listeners.forEach(listener => listener(notification));
          } catch (err) {
            console.error("Failed to parse notification:", err);
          }
        };

        this.ws.onerror = (error) => {
          console.error("WebSocket error:", error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log("WebSocket disconnected");
          this.attemptReconnect();
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  private attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(`Attempting to reconnect in ${delay}ms...`);
      setTimeout(() => this.connect().catch(console.error), delay);
    } else {
      console.error("Max reconnection attempts reached");
    }
  }

  subscribe(listener: (notification: Notification) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  send(event: string, data: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, data }));
    } else {
      console.warn("WebSocket is not connected");
    }
  }
}
