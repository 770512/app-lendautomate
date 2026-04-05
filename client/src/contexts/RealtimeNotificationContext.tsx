import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';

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
    // Connect to existing WebSocket at ws://localhost:3000
    const ws = new WebSocket(`ws://${window.location.host}`);

    ws.onopen = () => {
      console.log('[RealtimeNotification] WebSocket connected');
      setIsConnected(true);
      // Subscribe to alert channel
      ws.send(JSON.stringify({ type: 'subscribe', channel: 'alerts' }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'alert') {
          const alert: RealtimeAlert = {
            id: `${Date.now()}-${Math.random()}`,
            type: data.alertType || 'error_rate',
            severity: data.severity || 'medium',
            title: data.title || 'System Alert',
            message: data.message || 'An alert has been triggered',
            timestamp: new Date().toISOString(),
          };

          setAlerts(prev => [alert, ...prev].slice(0, 50)); // Keep last 50 alerts

          // Show toast notification using sonner
          if (alert.severity === 'high') {
            toast.error(alert.title, { description: alert.message, duration: 5000 });
          } else if (alert.severity === 'medium') {
            toast.warning(alert.title, { description: alert.message, duration: 5000 });
          } else {
            toast.info(alert.title, { description: alert.message, duration: 5000 });
          }

          console.log('[RealtimeNotification] Alert received:', alert);
        }
      } catch (err) {
        console.error('[RealtimeNotification] Error parsing message:', err);
      }
    };

    ws.onerror = (error) => {
      console.error('[RealtimeNotification] WebSocket error:', error);
      setIsConnected(false);
    };

    ws.onclose = () => {
      console.log('[RealtimeNotification] WebSocket disconnected');
      setIsConnected(false);
      // Attempt reconnection after 3 seconds
      setTimeout(() => {
        console.log('[RealtimeNotification] Attempting reconnection...');
      }, 3000);
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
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
