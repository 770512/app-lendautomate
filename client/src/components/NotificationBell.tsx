import { useState, useCallback } from "react";
import { Bell, BellOff, Check, CheckCheck, Archive, Clock, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";

// ── Snooze options ────────────────────────────────────────────────────────────
const SNOOZE_OPTIONS = [
  { label: "15 minutes", minutes: 15 },
  { label: "1 hour", minutes: 60 },
  { label: "4 hours", minutes: 240 },
  { label: "Tomorrow (8 h)", minutes: 480 },
  { label: "1 week", minutes: 10080 },
];

// ── Priority badge ────────────────────────────────────────────────────────────
function PriorityDot({ priority }: { priority: string }) {
  const colour =
    priority === "urgent" ? "bg-red-500" :
    priority === "high" ? "bg-orange-500" :
    priority === "medium" ? "bg-yellow-500" :
    "bg-muted-foreground/40";
  return <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${colour}`} />;
}

// ── Relative time ─────────────────────────────────────────────────────────────
function relativeTime(ms: number) {
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

// ── Notification row ──────────────────────────────────────────────────────────
interface NotifItem {
  id: number;
  type: string;
  title: string;
  body: string;
  url: string | null;
  isRead: boolean;
  isArchived: boolean;
  priority: string;
  snoozeUntil: number | null;
  createdAt: number;
}

function NotificationRow({
  notif,
  onMarkRead,
  onArchive,
  onSnooze,
}: {
  notif: NotifItem;
  onMarkRead: (id: number) => void;
  onArchive: (id: number) => void;
  onSnooze: (id: number, minutes: number) => void;
}) {
  const [, navigate] = useLocation();

  return (
    <div
      className={`group relative flex gap-3 px-4 py-3 transition-colors hover:bg-muted/50 ${
        !notif.isRead ? "bg-primary/5" : ""
      }`}
    >
      {/* Unread dot */}
      {!notif.isRead && (
        <span className="absolute left-1.5 top-4 w-1.5 h-1.5 rounded-full bg-primary" />
      )}

      {/* Priority dot */}
      <div className="pt-1 flex-shrink-0">
        <PriorityDot priority={notif.priority} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug ${!notif.isRead ? "font-semibold" : "font-medium"}`}>
          {notif.title}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.body}</p>
        <p className="text-xs text-muted-foreground/70 mt-1">{relativeTime(notif.createdAt)}</p>
      </div>

      {/* Actions (visible on hover) */}
      <div className="flex-shrink-0 flex items-start gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {notif.url && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Open"
            onClick={() => navigate(notif.url!)}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
        )}
        {!notif.isRead && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Mark as read"
            onClick={() => onMarkRead(notif.id)}
          >
            <Check className="w-3.5 h-3.5" />
          </Button>
        )}
        {/* Snooze dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" title="Snooze">
              <Clock className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Snooze for…</p>
            <DropdownMenuSeparator />
            {SNOOZE_OPTIONS.map(opt => (
              <DropdownMenuItem key={opt.minutes} onClick={() => onSnooze(notif.id, opt.minutes)}>
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          title="Archive"
          onClick={() => onArchive(notif.id)}
        >
          <Archive className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const utils = trpc.useUtils();

  // Queries
  const { data: unreadData } = trpc.notificationCenter.getUnreadCount.useQuery(undefined, {
    refetchInterval: 30_000,
  });
  const { data: notifData, isLoading } = trpc.notificationCenter.getNotificationsFull.useQuery(
    { limit: 50, includeArchived: showArchived },
    { enabled: open }
  );

  const unreadCount = unreadData?.count ?? 0;
  const notifications: NotifItem[] = notifData?.notifications ?? [];

  // Mutations
  const markRead = trpc.notificationCenter.markRead.useMutation({
    onSuccess: () => {
      utils.notificationCenter.getNotificationsFull.invalidate();
      utils.notificationCenter.getUnreadCount.invalidate();
    },
  });

  const markAllRead = trpc.notificationCenter.markAllRead.useMutation({
    onSuccess: () => {
      utils.notificationCenter.getNotificationsFull.invalidate();
      utils.notificationCenter.getUnreadCount.invalidate();
    },
  });

  const archive = trpc.notificationCenter.archive.useMutation({
    onSuccess: () => utils.notificationCenter.getNotificationsFull.invalidate(),
  });

  const snooze = trpc.notificationCenter.snooze.useMutation({
    onSuccess: () => utils.notificationCenter.getNotificationsFull.invalidate(),
  });

  const handleMarkRead = useCallback((id: number) => markRead.mutate({ id }), [markRead]);
  const handleArchive = useCallback((id: number) => archive.mutate({ id }), [archive]);
  const handleSnooze = useCallback(
    (id: number, snoozeMinutes: number) => snooze.mutate({ id, snoozeMinutes }),
    [snooze]
  );

  // Group notifications by priority
  const urgent = notifications.filter(n => n.priority === "urgent" || n.priority === "high");
  const rest = notifications.filter(n => n.priority !== "urgent" && n.priority !== "high");

  return (
    <>
      {/* Bell button */}
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9"
        onClick={() => setOpen(true)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 text-[10px] flex items-center justify-center"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </Badge>
        )}
      </Button>

      {/* Notification drawer */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[420px] sm:w-[420px] p-0 flex flex-col">
          {/* Header */}
          <SheetHeader className="px-4 pt-4 pb-3 border-b flex-shrink-0">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-base font-semibold flex items-center gap-2">
                <Bell className="w-4 h-4" />
                Notifications
                {unreadCount > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {unreadCount} unread
                  </Badge>
                )}
              </SheetTitle>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => markAllRead.mutate()}
                    disabled={markAllRead.isPending}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setOpen(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <SheetDescription className="sr-only">
              Manage your notifications — mark as read, archive, or snooze
            </SheetDescription>
            {/* Archive toggle */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant={showArchived ? "default" : "outline"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowArchived(v => !v)}
              >
                <Archive className="w-3 h-3 mr-1" />
                {showArchived ? "Hide archived" : "Show archived"}
              </Button>
            </div>
          </SheetHeader>

          {/* Body */}
          <ScrollArea className="flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
                <BellOff className="w-8 h-8 opacity-40" />
                <p className="text-sm">No notifications</p>
              </div>
            ) : (
              <div>
                {/* Urgent / High priority */}
                {urgent.length > 0 && (
                  <>
                    <div className="px-4 py-2 bg-destructive/5 border-b">
                      <p className="text-xs font-semibold text-destructive uppercase tracking-wide">
                        High priority ({urgent.length})
                      </p>
                    </div>
                    {urgent.map(n => (
                      <NotificationRow
                        key={n.id}
                        notif={n}
                        onMarkRead={handleMarkRead}
                        onArchive={handleArchive}
                        onSnooze={handleSnooze}
                      />
                    ))}
                    {rest.length > 0 && <Separator />}
                  </>
                )}

                {/* Normal priority */}
                {rest.length > 0 && (
                  <>
                    {urgent.length > 0 && (
                      <div className="px-4 py-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Other ({rest.length})
                        </p>
                      </div>
                    )}
                    {rest.map(n => (
                      <NotificationRow
                        key={n.id}
                        notif={n}
                        onMarkRead={handleMarkRead}
                        onArchive={handleArchive}
                        onSnooze={handleSnooze}
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          </ScrollArea>

          {/* Footer */}
          <div className="border-t px-4 py-2 flex-shrink-0">
            <p className="text-xs text-muted-foreground text-center">
              {notifications.length} notification{notifications.length !== 1 ? "s" : ""} shown
              {showArchived ? " (including archived)" : ""}
            </p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
