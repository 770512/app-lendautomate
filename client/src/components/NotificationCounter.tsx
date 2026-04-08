import { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface Alert {
  id: number;
  type: string;
  severity: "high" | "medium" | "low" | "critical";
  title: string;
  message: string;
  resolved: boolean;
  timestamp: Date | number;
  resolvedAt?: Date | number;
}

/**
 * Real-time notification counter component for the dashboard header.
 * Displays unresolved alert count with dropdown menu showing recent alerts.
 * Integrates with WebSocket for live updates.
 */
export function NotificationCounter() {
  const [navigate] = useLocation();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch unresolved alerts
  const { data: alertsData, refetch: refetchAlerts } = trpc.alerts.getUnresolvedAlerts.useQuery(
    { limit: 10 },
    {
      refetchInterval: 30_000, // Refetch every 30 seconds
      retry: false,
    }
  );

  // Resolve alert mutation
  const resolveMutation = trpc.alerts.resolve.useMutation();

  // Update alerts when data changes
  useEffect(() => {
    if (alertsData?.alerts) {
      setAlerts(alertsData.alerts);
      setUnreadCount(alertsData.alerts.length);
    }
  }, [alertsData]);

  // WebSocket listener for real-time alert updates
  useEffect(() => {
    const handleAlertUpdate = (event: CustomEvent) => {
      const newAlert = event.detail as Alert;
      
      if (newAlert.resolved) {
        // Remove resolved alert from list
        setAlerts(prev => prev.filter(a => a.id !== newAlert.id));
        setUnreadCount(prev => Math.max(0, prev - 1));
      } else {
        // Add or update alert
        setAlerts(prev => {
          const existing = prev.findIndex(a => a.id === newAlert.id);
          if (existing >= 0) {
            const updated = [...prev];
            updated[existing] = newAlert;
            return updated;
          }
          return [newAlert, ...prev].slice(0, 10); // Keep only 10 most recent
        });
        setUnreadCount(prev => prev + 1);
      }
    };

    window.addEventListener("alertUpdate", handleAlertUpdate as EventListener);
    return () => window.removeEventListener("alertUpdate", handleAlertUpdate as EventListener);
  }, []);

  const handleResolveAlert = async (alertId: number) => {
    try {
      // Call resolve mutation with correct procedure name
      await resolveMutation.mutateAsync({
        alertId,
        resolutionNotes: "Resolved from notification counter",
      });
      
      // Update local state
      setAlerts(prev => prev.filter(a => a.id !== alertId));
      setUnreadCount(prev => Math.max(0, prev - 1));
      // Refetch to ensure count is accurate
      await refetchAlerts();
    } catch (error) {
      console.error("Failed to resolve alert:", error);
    }
  };

  const handleViewAllAlerts = () => {
    navigate("/alerts");
    setIsOpen(false);
  };

  const getSeverityColor = (severity: "high" | "medium" | "low" | "critical") => {
    switch (severity) {
      case "high":
        return "bg-red-500";
      case "critical":
        return "bg-red-700";
      case "medium":
        return "bg-amber-500";
      case "low":
        return "bg-blue-500";
      default:
        return "bg-gray-500";
    }
  };

  const formatTime = (timestamp: Date | number) => {
    const ts = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
    const now = Date.now();
    const diff = now - ts;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="relative flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent px-2.5 py-1.5 rounded-lg transition-colors"
          title="Notifications"
        >
          <div className="relative">
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <Badge
                className={cn(
                  "absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-[10px] font-bold",
                  "bg-red-500 text-white"
                )}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </div>
          <span className="hidden xl:inline">Alerts</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 max-h-96 overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No active alerts</p>
          </div>
        ) : (
          <>
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
              Recent Alerts ({alerts.length})
            </div>
            {alerts.map((alert) => (
              <div key={alert.id} className="px-2 py-1">
                <button
                  onClick={() => handleResolveAlert(alert.id)}
                  className="w-full text-left p-2 rounded-md hover:bg-accent transition-colors group"
                >
                  <div className="flex items-start gap-2">
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full mt-1.5 flex-shrink-0",
                        getSeverityColor(alert.severity)
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {alert.title}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {alert.message}
                      </p>
                      <p className="text-xs text-muted-foreground/60 mt-0.5">
                        {formatTime(alert.timestamp)}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      ✓
                    </div>
                  </div>
                </button>
              </div>
            ))}
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem onClick={handleViewAllAlerts} className="text-xs">
              View All Alerts
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
