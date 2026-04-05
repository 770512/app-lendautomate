import React from 'react';
import { useRealtimeNotifications } from '@/contexts/RealtimeNotificationContext';
import { Bell, X, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function NotificationBell() {
  const { unreadCount, isConnected } = useRealtimeNotifications();

  return (
    <div className="relative">
      <Bell className="w-5 h-5" />
      {unreadCount > 0 && (
        <Badge className="absolute -top-2 -right-2 bg-red-600 text-white text-xs">
          {unreadCount > 99 ? '99+' : unreadCount}
        </Badge>
      )}
      {isConnected && (
        <div className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 rounded-full" />
      )}
    </div>
  );
}

export function NotificationPanel() {
  const { alerts, dismissAlert, clearAllAlerts, isConnected } = useRealtimeNotifications();

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      case 'medium':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />;
      default:
        return <Info className="w-4 h-4 text-blue-600" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'border-l-4 border-red-600 bg-red-50';
      case 'medium':
        return 'border-l-4 border-yellow-600 bg-yellow-50';
      default:
        return 'border-l-4 border-blue-600 bg-blue-50';
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-lg shadow-lg border border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          <h3 className="font-semibold text-gray-900">Notifications</h3>
          {isConnected && (
            <span className="text-xs text-green-600 font-medium">● Live</span>
          )}
        </div>
        {alerts.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAllAlerts}
            className="text-xs"
          >
            Clear All
          </Button>
        )}
      </div>

      {/* Alerts List */}
      <div className="max-h-96 overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No notifications yet</p>
            {!isConnected && (
              <p className="text-xs text-red-600 mt-2">Connecting...</p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 ${getSeverityColor(alert.severity)} flex gap-3 items-start`}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {getSeverityIcon(alert.severity)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 text-sm">{alert.title}</p>
                  <p className="text-gray-700 text-xs mt-1">{alert.message}</p>
                  <p className="text-gray-500 text-xs mt-2">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </p>
                </div>
                <button
                  onClick={() => dismissAlert(alert.id)}
                  className="flex-shrink-0 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 text-xs text-gray-500 text-center">
        {isConnected ? 'Real-time notifications enabled' : 'Reconnecting...'}
      </div>
    </div>
  );
}
