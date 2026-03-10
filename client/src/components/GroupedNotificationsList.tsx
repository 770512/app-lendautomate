import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  DollarSign,
  Settings,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Trash2,
  Check,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

type NotificationCategory = "compliance" | "payments" | "system" | "messages";

interface NotificationGroup {
  category: NotificationCategory;
  label: string;
  icon: string;
  color: string;
  count: number;
  notifications: any[];
  isExpanded: boolean;
}

const CATEGORY_ICONS: Record<NotificationCategory, React.ReactNode> = {
  compliance: <AlertTriangle className="w-5 h-5" />,
  payments: <DollarSign className="w-5 h-5" />,
  system: <Settings className="w-5 h-5" />,
  messages: <MessageSquare className="w-5 h-5" />,
};

const CATEGORY_COLORS: Record<NotificationCategory, string> = {
  compliance: "bg-red-50 border-red-200",
  payments: "bg-green-50 border-green-200",
  system: "bg-blue-50 border-blue-200",
  messages: "bg-purple-50 border-purple-200",
};

export function GroupedNotificationsList() {
  const [expandedGroups, setExpandedGroups] = useState<Set<NotificationCategory>>(
    new Set(["compliance", "payments", "system", "messages"])
  );

  // Fetch grouped notifications
  const { data: groupedData, isLoading, refetch } = trpc.notificationGrouping.getGroupedNotifications.useQuery({
    limit: 50,
    offset: 0,
  });

  // Mark as read mutation
  const markAsReadMutation = trpc.notificationCenter.markAsRead.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  const toggleGroup = (category: NotificationCategory) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedGroups(newExpanded);
  };

  const handleMarkAsRead = (notificationId: number) => {
    markAsReadMutation.mutate({ notificationId });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!groupedData?.groups || groupedData.groups.length === 0) {
    return (
      <div className="text-center py-12">
        <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">No notifications</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groupedData.groups.map(group => (
        <Card
          key={group.category}
          className={`border ${CATEGORY_COLORS[group.category]}`}
        >
          <CardHeader
            className="pb-3 cursor-pointer hover:bg-black/5 transition-colors"
            onClick={() => toggleGroup(group.category)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="text-muted-foreground">{CATEGORY_ICONS[group.category]}</div>
                <div>
                  <CardTitle className="text-base">{group.label}</CardTitle>
                </div>
                <Badge variant="secondary">{group.count}</Badge>
              </div>
              <div className="text-muted-foreground">
                {expandedGroups.has(group.category) ? (
                  <ChevronUp className="w-5 h-5" />
                ) : (
                  <ChevronDown className="w-5 h-5" />
                )}
              </div>
            </div>
          </CardHeader>

          {expandedGroups.has(group.category) && (
            <CardContent className="space-y-3">
              {group.notifications.map(notification => (
                <div
                  key={notification.id}
                  className={`p-3 rounded-lg border transition-colors ${
                    notification.isRead
                      ? "bg-white/50 border-gray-200"
                      : "bg-white border-gray-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{notification.title}</p>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {new Date(notification.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!notification.isRead && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleMarkAsRead(notification.id)}
                          title="Mark as read"
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
}
