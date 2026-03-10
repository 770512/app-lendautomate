import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Bell, AlertCircle, CheckCircle, MessageSquare, DollarSign, FileText,
  Archive, Trash2, Search, Filter, Clock
} from "lucide-react";
import { toast } from "sonner";
import { HelpSection } from "@/components/HelpSection";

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

export function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([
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
    {
      id: "4",
      type: "system_alert",
      title: "System Maintenance",
      message: "Scheduled maintenance completed successfully",
      timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      read: true,
      archived: true,
    },
  ]);

  const [filterType, setFilterType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      if (showArchived !== n.archived) return false;
      if (filterType !== "all" && n.type !== filterType) return false;
      if (searchQuery && !n.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !n.message.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [notifications, filterType, searchQuery, showArchived]);

  const unreadCount = notifications.filter(n => !n.read && !n.archived).length;

  const handleMarkAsRead = (id: string) => {
    setNotifications(notifications.map(n =>
      n.id === id ? { ...n, read: true } : n
    ));
  };

  const handleMarkAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
    toast.success("All notifications marked as read");
  };

  const handleArchive = (id: string) => {
    setNotifications(notifications.map(n =>
      n.id === id ? { ...n, archived: true } : n
    ));
    toast.success("Notification archived");
  };

  const handleDelete = (id: string) => {
    setNotifications(notifications.filter(n => n.id !== id));
    toast.success("Notification deleted");
  };

  const handleUnarchive = (id: string) => {
    setNotifications(notifications.map(n =>
      n.id === id ? { ...n, archived: false } : n
    ));
    toast.success("Notification restored");
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "system_alert":
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case "borrower_message":
        return <MessageSquare className="w-5 h-5 text-blue-500" />;
      case "payment_confirmation":
        return <DollarSign className="w-5 h-5 text-green-500" />;
      case "compliance_reminder":
        return <FileText className="w-5 h-5 text-purple-500" />;
      default:
        return <Bell className="w-5 h-5 text-gray-500" />;
    }
  };

  const getNotificationBadge = (type: string) => {
    switch (type) {
      case "system_alert":
        return "bg-yellow-100 text-yellow-800";
      case "borrower_message":
        return "bg-blue-100 text-blue-800";
      case "payment_confirmation":
        return "bg-green-100 text-green-800";
      case "compliance_reminder":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="text-muted-foreground mt-2">
            {unreadCount > 0 ? `${unreadCount} unread notifications` : "All caught up!"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button onClick={handleMarkAllAsRead} variant="outline">
            Mark all as read
          </Button>
        )}
      </div>

      {/* Search and Filter */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-64 relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            <option value="all">All Types</option>
            <option value="system_alert">System Alerts</option>
            <option value="borrower_message">Messages</option>
            <option value="payment_confirmation">Payments</option>
            <option value="compliance_reminder">Compliance</option>
          </select>
          <Button
            variant={showArchived ? "default" : "outline"}
            onClick={() => setShowArchived(!showArchived)}
            className="gap-2"
          >
            <Archive className="w-4 h-4" />
            {showArchived ? "Archived" : "Active"}
          </Button>
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-2">
        {filteredNotifications.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Bell className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                {showArchived ? "No archived notifications" : "No notifications"}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredNotifications.map(notification => (
            <Card
              key={notification.id}
              className={`cursor-pointer transition-all ${
                !notification.read ? "border-primary bg-primary/5" : ""
              }`}
            >
              <CardContent className="p-4">
                <div className="flex gap-4">
                  {/* Icon */}
                  <div className="flex-shrink-0 pt-1">
                    {getNotificationIcon(notification.type)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className={`font-medium ${!notification.read ? "font-bold" : ""}`}>
                            {notification.title}
                          </h3>
                          <Badge className={getNotificationBadge(notification.type)}>
                            {notification.type.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                          <Clock className="w-3 h-3" />
                          {formatTime(notification.timestamp)}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 flex-shrink-0">
                        {!notification.read && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleMarkAsRead(notification.id)}
                          >
                            <CheckCircle className="w-4 h-4" />
                          </Button>
                        )}
                        {notification.archived ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleUnarchive(notification.id)}
                          >
                            <Archive className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleArchive(notification.id)}
                          >
                            <Archive className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(notification.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Help Section */}
      <HelpSection
        title="Notifications Help"
        content="Manage system alerts, borrower messages, payment confirmations, and compliance reminders. Mark notifications as read, archive for later, or delete. Use search and filters to find specific notifications."
        documentationUrl="https://docs.lendautomate.com/notifications"
      />
    </div>
  );
}
