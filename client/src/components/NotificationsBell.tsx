import { useState, useMemo } from "react";
import { Bell, Archive, Trash2, CheckCircle, ArrowRight, Settings, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuTrigger,
  DropdownMenuSeparator, DropdownMenuLabel, DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";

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

// Mock notifications - in production, this would come from tRPC
const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: "1",
    type: "payment_confirmation",
    title: "Payment Received",
    message: "Payment of $5,000 received for Loan LN-2026-001",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    read: false,
    archived: false,
    actionUrl: "/loans/LN-2026-001",
  },
  {
    id: "2",
    type: "compliance_reminder",
    title: "Compliance Check Due",
    message: "Annual compliance check due for Fund F-2025-001",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
    read: false,
    archived: false,
    actionUrl: "/funds/F-2025-001",
  },
  {
    id: "3",
    type: "borrower_message",
    title: "New Borrower Message",
    message: "Borrower John Smith sent a message regarding loan modification",
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    read: true,
    archived: false,
    actionUrl: "/borrower-messages",
  },
];

export function NotificationsBell() {
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [, navigate] = useLocation();

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.read && !n.archived).length,
    [notifications]
  );

  const recentNotifications = useMemo(
    () => notifications
      .filter(n => !n.archived)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 5),
    [notifications]
  );

  const handleMarkAsRead = (id: string) => {
    setNotifications(notifications.map(n =>
      n.id === id ? { ...n, read: true } : n
    ));
  };

  const handleMarkAllAsRead = () => {
    setNotifications(notifications.map(n =>
      !n.archived ? { ...n, read: true } : n
    ));
  };

  const handleArchive = (id: string) => {
    setNotifications(notifications.map(n =>
      n.id === id ? { ...n, archived: true } : n
    ));
  };

  const handleDelete = (id: string) => {
    setNotifications(notifications.filter(n => n.id !== id));
  };

  const handleNavigate = (url?: string) => {
    if (url) {
      navigate(url);
    } else {
      navigate("/notifications");
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "system_alert":
        return "🔔";
      case "borrower_message":
        return "💬";
      case "payment_confirmation":
        return "✅";
      case "compliance_reminder":
        return "📋";
      default:
        return "📬";
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80">
        {/* Header */}
        <div className="px-4 py-3 border-b">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm">Notifications</h3>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {unreadCount} unread
              </Badge>
            )}
          </div>
        </div>

        {/* Notifications List */}
        <div className="max-h-96 overflow-y-auto">
          {recentNotifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No notifications</p>
            </div>
          ) : (
            recentNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`px-4 py-3 border-b hover:bg-muted/50 transition-colors ${
                  !notif.read ? "bg-primary/5" : ""
                }`}
              >
                <div className="flex gap-3">
                  {/* Icon */}
                  <div className="text-lg flex-shrink-0 pt-0.5">
                    {getNotificationIcon(notif.type)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className={`text-sm ${!notif.read ? "font-semibold" : "font-medium"}`}>
                          {notif.title}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                          {notif.message}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-1 mt-2">
                      {!notif.read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-xs"
                          onClick={() => handleMarkAsRead(notif.id)}
                        >
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Read
                        </Button>
                      )}
                      {notif.actionUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-xs"
                          onClick={() => handleNavigate(notif.actionUrl)}
                        >
                          <ArrowRight className="h-3 w-3 mr-1" />
                          View
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs"
                        onClick={() => handleArchive(notif.id)}
                      >
                        <Archive className="h-3 w-3 mr-1" />
                        Archive
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                        onClick={() => handleDelete(notif.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <DropdownMenuSeparator />
        {unreadCount > 0 && (
          <DropdownMenuItem onClick={handleMarkAllAsRead}>
            <CheckCheck className="h-4 w-4 mr-2" />
            <span>Mark All as Read</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => handleNavigate()}>
          <ArrowRight className="h-4 w-4 mr-2" />
          <span>View All Notifications</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/notification-settings")}>
          <Settings className="h-4 w-4 mr-2" />
          <span>Notification Settings</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
