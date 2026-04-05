import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { io, Socket } from 'socket.io-client';

export interface RealtimeAlert {
  id: string;
  type: 'error_rate' | 'response_time' | 'sync_failed' | 'rate_limit';
  severity: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  timestamp: string;
  resolved?: boolean;
}

interface RealtimeNotificationContextType {
  alerts: RealtimeAlert[];
  isConnected: boolean;
  unreadCount: number;
  dismissAlert: (id: string) => void;
  clearAllAlerts: () => void;
}

const RealtimeNotificationContext = createContext<RealtimeNotificationContextType | undefined>(undefined);

export function RealtimeNotificationProvider({ children }: { children: React.ReactNode }) {
  const [alerts, setAlerts] = useState<RealtimeAlert[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const dismissAlert = useCallback((id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }, []);

  const clearAllAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  useEffect(() => {
    // Connect using Socket.IO client
    const socket: Socket = io(window.location.origin, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('[RealtimeNotification] Socket.IO connected');
      setIsConnected(true);
      // Subscribe to notifications
      socket.emit('subscribe:notifications', { types: ['error_rate', 'response_time', 'sync_failed', 'rate_limit'] });
    });

    socket.on('notification:new', (data: any) => {
      try {
        const alert: RealtimeAlert = {
          id: `${Date.now()}-${Math.random()}`,
          type: data.type || 'error_rate',
          severity: data.priority || data.severity || 'medium',
          title: data.title || 'System Alert',
          message: data.message || 'An alert has been triggered',
          timestamp: new Date().toISOString(),
        };

        setAlerts(prev => [alert, ...prev].slice(0, 50)); // Keep last 50 alerts

        // Show toast notification using sonner
        if (alert.severity === 'high' || alert.severity === 'critical') {
          toast.error(alert.title, { description: alert.message, duration: 5000 });
        } else if (alert.severity === 'medium') {
          toast.warning(alert.title, { description: alert.message, duration: 5000 });
        } else {
          toast.info(alert.title, { description: alert.message, duration: 5000 });
        }

        console.log('[RealtimeNotification] Alert received:', alert);
      } catch (err) {
        console.error('[RealtimeNotification] Error parsing message:', err);
      }
    });

    socket.on('subscribed', (data: any) => {
      console.log('[RealtimeNotification] Subscribed to notification types:', data.types);
    });

    socket.on('disconnect', () => {
      console.log('[RealtimeNotification] Socket.IO disconnected');
      setIsConnected(false);
    });

    socket.on('error', (error: any) => {
      console.error('[RealtimeNotification] Socket.IO error:', error);
      setIsConnected(false);
    });

    socket.on('connect_error', (error: any) => {
      console.error('[RealtimeNotification] Connection error:', error);
      setIsConnected(false);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const unreadCount = alerts.length;

  return (
    <RealtimeNotificationContext.Provider value={{ alerts, isConnected, unreadCount, dismissAlert, clearAllAlerts }}>
      {children}
    </RealtimeNotificationContext.Provider>
  );
}

export function useRealtimeNotifications() {
  const context = useContext(RealtimeNotificationContext);
  if (!context) {
    throw new Error('useRealtimeNotifications must be used within RealtimeNotificationProvider');
  }
  return context;
}
