import { useEffect, useState } from 'react';
import { X, AlertTriangle, AlertCircle, CheckCircle, Info } from 'lucide-react';

export interface AlertNotification {
  id: string;
  type: 'warning' | 'critical' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: number;
  autoDismissMs?: number;
}

interface AlertNotificationToastProps {
  alert: AlertNotification;
  onDismiss: (id: string) => void;
}

/**
 * Individual Alert Toast Component
 */
export function AlertNotificationToast({ alert, onDismiss }: AlertNotificationToastProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const autoDismissMs = alert.autoDismissMs || (alert.type === 'critical' ? 0 : 5000);

    if (autoDismissMs > 0) {
      const timer = setTimeout(() => {
        handleDismiss();
      }, autoDismissMs);

      return () => clearTimeout(timer);
    }
  }, [alert]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onDismiss(alert.id);
    }, 300);
  };

  if (!isVisible) return null;

  const getStyles = () => {
    const baseStyles = 'flex items-start gap-3 p-4 rounded-lg shadow-lg border backdrop-blur-sm';
    const transitionStyles = `transition-all duration-300 ${isExiting ? 'opacity-0 translate-x-full' : 'opacity-100 translate-x-0'}`;

    switch (alert.type) {
      case 'critical':
        return `${baseStyles} ${transitionStyles} bg-red-50 border-red-200 text-red-900`;
      case 'warning':
        return `${baseStyles} ${transitionStyles} bg-yellow-50 border-yellow-200 text-yellow-900`;
      case 'success':
        return `${baseStyles} ${transitionStyles} bg-green-50 border-green-200 text-green-900`;
      case 'info':
      default:
        return `${baseStyles} ${transitionStyles} bg-blue-50 border-blue-200 text-blue-900`;
    }
  };

  const getIcon = () => {
    switch (alert.type) {
      case 'critical':
        return <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />;
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />;
      case 'info':
      default:
        return <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className={getStyles()}>
      {getIcon()}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">{alert.title}</p>
        <p className="text-xs mt-1 opacity-90">{alert.message}</p>
      </div>
      <button
        onClick={handleDismiss}
        className="flex-shrink-0 p-1 hover:bg-black/10 rounded transition-colors"
        aria-label="Dismiss alert"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

/**
 * Alert Toast Container Component
 */
interface AlertNotificationContainerProps {
  alerts: AlertNotification[];
  onDismiss: (id: string) => void;
  maxVisible?: number;
}

export function AlertNotificationContainer({
  alerts,
  onDismiss,
  maxVisible = 5,
}: AlertNotificationContainerProps) {
  const visibleAlerts = alerts.slice(0, maxVisible);
  const hiddenCount = Math.max(0, alerts.length - maxVisible);

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm pointer-events-none">
      {visibleAlerts.map((alert) => (
        <div key={alert.id} className="pointer-events-auto">
          <AlertNotificationToast alert={alert} onDismiss={onDismiss} />
        </div>
      ))}

      {/* Hidden Alerts Badge */}
      {hiddenCount > 0 && (
        <div className="flex items-center justify-center p-2 bg-gray-900 text-white text-xs rounded-lg">
          +{hiddenCount} more alerts
        </div>
      )}
    </div>
  );
}

/**
 * Hook for managing alert notifications
 */
export function useAlertNotifications() {
  const [alerts, setAlerts] = useState<AlertNotification[]>([]);

  const addAlert = (
    type: AlertNotification['type'],
    title: string,
    message: string,
    autoDismissMs?: number
  ) => {
    const id = `${Date.now()}-${Math.random()}`;
    const alert: AlertNotification = {
      id,
      type,
      title,
      message,
      timestamp: Date.now(),
      autoDismissMs,
    };

    setAlerts((prev) => [alert, ...prev].slice(0, 50)); // Keep last 50 alerts
    return id;
  };

  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const dismissAll = () => {
    setAlerts([]);
  };

  const addCritical = (title: string, message: string) => {
    return addAlert('critical', title, message, 0); // No auto-dismiss for critical
  };

  const addWarning = (title: string, message: string) => {
    return addAlert('warning', title, message, 5000); // 5s auto-dismiss
  };

  const addSuccess = (title: string, message: string) => {
    return addAlert('success', title, message, 3000); // 3s auto-dismiss
  };

  const addInfo = (title: string, message: string) => {
    return addAlert('info', title, message, 4000); // 4s auto-dismiss
  };

  return {
    alerts,
    addAlert,
    dismissAlert,
    dismissAll,
    addCritical,
    addWarning,
    addSuccess,
    addInfo,
  };
}

/**
 * Provider Component for Global Alert Notifications
 */
import { createContext, useContext, ReactNode } from 'react';

const AlertNotificationContext = createContext<ReturnType<typeof useAlertNotifications> | null>(null);

export function AlertNotificationProvider({ children }: { children: ReactNode }) {
  const notifications = useAlertNotifications();

  return (
    <AlertNotificationContext.Provider value={notifications}>
      {children}
      <AlertNotificationContainer alerts={notifications.alerts} onDismiss={notifications.dismissAlert} />
    </AlertNotificationContext.Provider>
  );
}

/**
 * Hook to use alert notifications from anywhere in the app
 */
export function useAlerts() {
  const context = useContext(AlertNotificationContext);
  if (!context) {
    throw new Error('useAlerts must be used within AlertNotificationProvider');
  }
  return context;
}
