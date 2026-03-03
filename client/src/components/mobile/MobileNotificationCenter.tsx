import { useState, useRef, useEffect } from 'react';
import { X, Bell, CheckCircle, AlertCircle, Info, Trash2 } from 'lucide-react';
import { useTouchGestures, useHapticFeedback } from '@/hooks/useTouchGestures';

/**
 * Mobile Notification Center Component
 * 
 * Features:
 * - Swipe-to-dismiss notifications
 * - Notification history
 * - Multiple notification types
 * - Haptic feedback
 * - Persistent storage
 */

export interface Notification {
  id: string;
  type: 'approval' | 'payment_reminder' | 'rate_alert' | 'info';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  actionUrl?: string;
  actionLabel?: string;
}

interface MobileNotificationCenterProps {
  notifications?: Notification[];
  onNotificationDismiss?: (id: string) => void;
  onNotificationAction?: (id: string, actionUrl?: string) => void;
}

export default function MobileNotificationCenter({
  notifications: initialNotifications = [],
  onNotificationDismiss,
  onNotificationAction,
}: MobileNotificationCenterProps) {
  const [notifications, setNotifications] = useState<Notification[]>(initialNotifications);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [showHistory, setShowHistory] = useState(false);
  const { triggerHaptic } = useHapticFeedback();
  const containerRef = useRef<HTMLDivElement>(null);

  // Load notifications from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('notifications');
    if (stored) {
      try {
        setNotifications(JSON.parse(stored));
      } catch (error) {
        console.error('Failed to load notifications:', error);
      }
    }
  }, []);

  // Save notifications to localStorage
  useEffect(() => {
    localStorage.setItem('notifications', JSON.stringify(notifications));
  }, [notifications]);

  const handleDismissNotification = (id: string) => {
    triggerHaptic('light');
    setDismissedIds((prev) => new Set([...prev, id]));
    onNotificationDismiss?.(id);

    // Remove after animation
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 300);
  };

  const handleNotificationAction = (notification: Notification) => {
    triggerHaptic('medium');
    markAsRead(notification.id);
    onNotificationAction?.(notification.id, notification.actionUrl);
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: false } : n))
    );
  };

  const clearHistory = () => {
    triggerHaptic('medium');
    setNotifications([]);
    setShowHistory(false);
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'approval':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'payment_reminder':
        return <AlertCircle className="w-5 h-5 text-orange-600" />;
      case 'rate_alert':
        return <Info className="w-5 h-5 text-blue-600" />;
      default:
        return <Bell className="w-5 h-5 text-gray-600" />;
    }
  };

  const getNotificationColor = (type: Notification['type']) => {
    switch (type) {
      case 'approval':
        return 'bg-green-50 border-green-200';
      case 'payment_reminder':
        return 'bg-orange-50 border-orange-200';
      case 'rate_alert':
        return 'bg-blue-50 border-blue-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const unreadCount = notifications.filter((n) => n.read).length;
  const visibleNotifications = notifications.filter((n) => !dismissedIds.has(n.id));

  return (
    <div ref={containerRef} className="w-full">
      {/* Notification Header */}
      <div className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-gray-700" />
            <h2 className="font-semibold text-gray-900">Notifications</h2>
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="text-xs text-blue-600 font-semibold active:opacity-70"
          >
            {showHistory ? 'Hide' : 'History'}
          </button>
        </div>
      </div>

      {/* Active Notifications */}
      {!showHistory && visibleNotifications.length > 0 && (
        <div className="space-y-2 p-4">
          {visibleNotifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onDismiss={() => handleDismissNotification(notification.id)}
              onAction={() => handleNotificationAction(notification)}
              isDismissed={dismissedIds.has(notification.id)}
              getIcon={getNotificationIcon}
              getColor={getNotificationColor}
            />
          ))}
        </div>
      )}

      {/* History View */}
      {showHistory && (
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Notification History</h3>
            {notifications.length > 0 && (
              <button
                onClick={clearHistory}
                className="text-xs text-red-600 font-semibold active:opacity-70 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>

          {notifications.length > 0 ? (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3 rounded-lg border ${getNotificationColor(notification.type)} opacity-75`}
                >
                  <div className="flex items-start gap-2">
                    {getNotificationIcon(notification.type)}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-gray-900">{notification.title}</div>
                      <div className="text-xs text-gray-600 mt-1">{notification.message}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {new Date(notification.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-600">No notifications yet</p>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!showHistory && visibleNotifications.length === 0 && (
        <div className="text-center py-12 px-4">
          <Bell className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-600">No new notifications</p>
        </div>
      )}
    </div>
  );
}

/**
 * Individual Notification Card with Swipe-to-Dismiss
 */
interface NotificationCardProps {
  notification: Notification;
  onDismiss: () => void;
  onAction: () => void;
  isDismissed: boolean;
  getIcon: (type: Notification['type']) => React.ReactNode;
  getColor: (type: Notification['type']) => string;
}

function NotificationCard({
  notification,
  onDismiss,
  onAction,
  isDismissed,
  getIcon,
  getColor,
}: NotificationCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [translateX, setTranslateX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const { triggerHaptic } = useHapticFeedback();

  const { isTouching } = useTouchGestures(cardRef, {
    onSwipeLeft: () => {
      triggerHaptic('medium');
      onDismiss();
    },
    onSwipeRight: () => {
      triggerHaptic('medium');
      onDismiss();
    },
  });

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    const startX = e.currentTarget.getBoundingClientRect().left;
    const currentX = touch.clientX;
    const diff = currentX - startX;

    // Limit drag distance
    if (Math.abs(diff) < 100) {
      setTranslateX(diff);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);

    // If dragged more than 50px, dismiss
    if (Math.abs(translateX) > 50) {
      onDismiss();
    } else {
      setTranslateX(0);
    }
  };

  if (isDismissed) {
    return null;
  }

  return (
    <div
      ref={cardRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        transform: `translateX(${translateX}px)`,
        opacity: 1 - Math.abs(translateX) / 100,
        transition: isDragging ? 'none' : 'all 0.2s ease-out',
      }}
      className={`p-3 rounded-lg border ${getColor(notification.type)} cursor-grab active:cursor-grabbing`}
    >
      <div className="flex items-start gap-3">
        {getIcon(notification.type)}

        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm text-gray-900">{notification.title}</div>
          <div className="text-xs text-gray-600 mt-1">{notification.message}</div>

          {notification.actionLabel && (
            <button
              onClick={onAction}
              className="text-xs font-semibold text-blue-600 mt-2 active:opacity-70"
            >
              {notification.actionLabel} →
            </button>
          )}
        </div>

        <button
          onClick={onDismiss}
          className="p-1 -mr-1 -mt-1 text-gray-400 active:text-gray-600 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Swipe Hint */}
      {isTouching && (
        <div className="mt-2 text-xs text-gray-500 text-center">
          Swipe to dismiss
        </div>
      )}
    </div>
  );
}
