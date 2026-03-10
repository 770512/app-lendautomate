import { useState, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
}

/**
 * Hook for managing real-time notifications with polling
 * Connects to tRPC backend for real data
 */
export function useNotifications(pollInterval = 30000) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Fetch notifications from tRPC
  const { data: notificationsData, isLoading, refetch } = trpc.notificationCenter.getNotifications.useQuery(
    { limit: 50, offset: 0 },
    {
      refetchInterval: pollInterval,
      retry: false,
    }
  );

  // Get unread count from tRPC
  const { data: statsData } = trpc.notificationCenter.getNotificationStatistics.useQuery(undefined, {
    refetchInterval: pollInterval,
    retry: false,
  });

  // Mark as read mutation
  const markAsReadMutation = trpc.notificationCenter.markAsRead.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = trpc.notificationCenter.markAllAsRead.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  // Delete notification mutation
  const deleteNotificationMutation = trpc.notificationCenter.deleteNotification.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  // Update notifications when data changes
  useEffect(() => {
    if (notificationsData?.notifications) {
      setNotifications(
        notificationsData.notifications.map(n => ({
          ...n,
          timestamp: new Date(n.timestamp),
        }))
      );
    }
  }, [notificationsData]);

  // Mark notification as read
  const markAsRead = useCallback((id: string) => {
    markAsReadMutation.mutate({ notificationId: id });
  }, [markAsReadMutation]);

  // Mark all as read
  const markAllAsRead = useCallback(() => {
    markAllAsReadMutation.mutate();
  }, [markAllAsReadMutation]);

  // Delete notification
  const deleteNotification = useCallback((id: string) => {
    deleteNotificationMutation.mutate({ notificationId: id });
  }, [deleteNotificationMutation]);

  // Get unread count
  const unreadCount = statsData?.unreadCount ?? 0;

  // Get recent notifications
  const recentNotifications = notifications
    .filter(n => !n.read)
    .slice(0, 10);

  return {
    notifications,
    recentNotifications,
    unreadCount,
    isLoading,
    error,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refresh: refetch,
    totalCount: notificationsData?.total ?? 0,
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
