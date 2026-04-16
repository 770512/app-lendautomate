import { useState, useCallback, useEffect, useRef } from "react";
import { useNotificationWebSocket } from "@/hooks/useNotificationWebSocket";
import {
  Bell, BellOff, Check, CheckCheck, Archive, Clock,
  ExternalLink, X, Settings, ChevronLeft,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";

// ── Notification preference types ─────────────────────────────────────────────
const LS_NOTIF_PREFS_KEY = "lenderNotifPrefs";

interface NotifPrefs {
  digestFrequency: "daily" | "weekly" | "disabled";
  quietHours: { enabled: boolean; startHour: number; endHour: number };
  eventTypes: Record<string, { inApp: boolean; email: boolean }>;
  /** Preferred expiry for shareable fee-analytics links (days). 0 = never, null = not set (UI default: 7). */
  linkExpiryDays: number | null;
}

const DEFAULT_EVENT_TYPES: Record<string, { label: string; inApp: boolean; email: boolean }> = {
  payment_received:  { label: "Payment received",       inApp: true,  email: true  },
  payment_overdue:   { label: "Payment overdue",         inApp: true,  email: true  },
  loan_maturity:     { label: "Loan maturity reminder",  inApp: true,  email: true  },
  capital_call:      { label: "Capital call issued",     inApp: true,  email: true  },
  distribution:      { label: "Distribution declared",   inApp: true,  email: true  },
  document_uploaded: { label: "Document uploaded",       inApp: true,  email: false },
  deal_stage_change: { label: "Deal stage change",       inApp: true,  email: false },
  fee_reminder:      { label: "Fee reminder",            inApp: true,  email: true  },
  system:            { label: "System alerts",           inApp: true,  email: false },
};

function loadNotifPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(LS_NOTIF_PREFS_KEY);
    if (raw) return JSON.parse(raw) as NotifPrefs;
  } catch { /* ignore */ }
  return {
    digestFrequency: "disabled",
    quietHours: { enabled: false, startHour: 22, endHour: 8 },
    eventTypes: Object.fromEntries(
      Object.entries(DEFAULT_EVENT_TYPES).map(([k, v]) => [k, { inApp: v.inApp, email: v.email }])
    ),
    linkExpiryDays: null,
  };
}

function saveNotifPrefs(prefs: NotifPrefs) {
  try { localStorage.setItem(LS_NOTIF_PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

// ── Snooze options ────────────────────────────────────────────────────────────
const SNOOZE_OPTIONS = [
  { label: "15 minutes", minutes: 15 },
  { label: "1 hour",     minutes: 60 },
  { label: "4 hours",    minutes: 240 },
  { label: "Tomorrow (8 h)", minutes: 480 },
  { label: "1 week",     minutes: 10080 },
];

// ── Priority dot ──────────────────────────────────────────────────────────────
function PriorityDot({ priority }: { priority: string }) {
  const colour =
    priority === "urgent" ? "bg-red-500" :
    priority === "high"   ? "bg-orange-500" :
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
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-muted-foreground/70">{relativeTime(notif.createdAt)}</span>
          {notif.isArchived && (
            <Badge variant="outline" className="text-[10px] h-4 px-1">Archived</Badge>
          )}
          {notif.snoozeUntil && notif.snoozeUntil > Date.now() && (
            <Badge variant="outline" className="text-[10px] h-4 px-1 gap-0.5">
              <Clock className="w-2.5 h-2.5" />
              Snoozed
            </Badge>
          )}
        </div>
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

// ── Preferences panel ─────────────────────────────────────────────────────────
function PreferencesPanel({
  onBack,
  initialPrefs,
  onSave,
}: {
  onBack: () => void;
  initialPrefs: NotifPrefs;
  onSave: (prefs: NotifPrefs) => void;
}) {
  const [prefs, setPrefs] = useState<NotifPrefs>(initialPrefs);
  const [saving, setSaving] = useState(false);
  // Used to invalidate the shared getNotificationPreferences cache so that any
  // open FeeAnalytics tab re-fetches and syncs its expiryDays state without a
  // page reload when the lender changes linkExpiryDays here.
  const utils = trpc.useUtils();

  const updatePrefs = trpc.notificationCenter.updateNotificationPreferences.useMutation({
    onSuccess: () => {
      saveNotifPrefs(prefs);
      onSave(prefs);
      // Invalidate the shared prefs cache so FeeAnalytics (and any other
      // consumer) re-fetches and picks up the new linkExpiryDays immediately.
      utils.notificationCenter.getNotificationPreferences.invalidate();
      toast.success("Notification preferences saved");
    },
    onError: () => {
      toast.error("Failed to save preferences");
      setSaving(false);
    },
    onSettled: () => setSaving(false),
  });

  function handleSave() {
    setSaving(true);
    updatePrefs.mutate({
      digestFrequency: prefs.digestFrequency,
      // Send numeric hours (0-23) — the procedure now persists these to the DB
      quietHours: {
        enabled: prefs.quietHours.enabled,
        start: prefs.quietHours.startHour,
        end: prefs.quietHours.endHour,
      },
      notificationTypes: Object.fromEntries(
        Object.entries(prefs.eventTypes).map(([k, v]) => [k, { enabled: v.inApp || v.email }])
      ),
      // Persist the lender's preferred fee-analytics link expiry to the server
      // so it follows them across devices and browsers.
      linkExpiryDays: prefs.linkExpiryDays,
    });
  }

  function toggleEventType(key: string, channel: "inApp" | "email") {
    setPrefs(p => ({
      ...p,
      eventTypes: {
        ...p.eventTypes,
        [key]: { ...p.eventTypes[key], [channel]: !p.eventTypes[key]?.[channel] },
      },
    }));
  }

  const HOURS = Array.from({ length: 24 }, (_, i) => i);
  function fmtHour(h: number) {
    const ampm = h < 12 ? "AM" : "PM";
    const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${h12}:00 ${ampm}`;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Preferences header */}
      <div className="px-4 pt-4 pb-3 border-b flex-shrink-0 flex items-center gap-2">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onBack} title="Back">
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Notification Preferences
        </h2>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-4 py-4 space-y-6">

          {/* Browser push notifications */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Browser Push Notifications</h3>
              <Switch
                id="push-toggle"
                checked={false /* pushEnabled */}
                onCheckedChange={(v) => {
                  if (v) requestPushPermission();
                  else setPushEnabled(false);
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Receive notifications even when the app is not open.
            </p>
          </section>

          <Separator />

          {/* Digest frequency */}
          <section>
            <h3 className="text-sm font-semibold mb-3">Email Digest</h3>
            <div className="space-y-1.5">
              <Label htmlFor="digest-freq" className="text-xs text-muted-foreground">
                Digest frequency
              </Label>
              <Select
                value={prefs.digestFrequency}
                onValueChange={(v) =>
                  setPrefs(p => ({ ...p, digestFrequency: v as NotifPrefs["digestFrequency"] }))
                }
              >
                <SelectTrigger id="digest-freq" className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="disabled">Disabled (no digest)</SelectItem>
                  <SelectItem value="daily">Daily digest</SelectItem>
                  <SelectItem value="weekly">Weekly digest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <Separator />

          {/* Quiet hours */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Quiet Hours</h3>
              <Switch
                id="quiet-hours-toggle"
                checked={prefs.quietHours.enabled}
                onCheckedChange={(v) =>
                  setPrefs(p => ({ ...p, quietHours: { ...p.quietHours, enabled: v } }))
                }
              />
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Suppress non-urgent notifications during these hours.
            </p>
            <div
              className={`grid grid-cols-2 gap-3 ${
                !prefs.quietHours.enabled ? "opacity-40 pointer-events-none" : ""
              }`}
            >
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Start</Label>
                <Select
                  value={String(prefs.quietHours.startHour)}
                  onValueChange={(v) =>
                    setPrefs(p => ({ ...p, quietHours: { ...p.quietHours, startHour: Number(v) } }))
                  }
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HOURS.map(h => (
                      <SelectItem key={h} value={String(h)}>{fmtHour(h)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">End</Label>
                <Select
                  value={String(prefs.quietHours.endHour)}
                  onValueChange={(v) =>
                    setPrefs(p => ({ ...p, quietHours: { ...p.quietHours, endHour: Number(v) } }))
                  }
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HOURS.map(h => (
                      <SelectItem key={h} value={String(h)}>{fmtHour(h)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <Separator />

          {/* Fee link expiry */}
          <section>
            <h3 className="text-sm font-semibold mb-1">Fee Analytics Links</h3>
            <p className="text-xs text-muted-foreground mb-3">
              Default expiry for shareable fee-analytics links you generate.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="link-expiry" className="text-xs text-muted-foreground">
                Link expires after
              </Label>
              <Select
                value={String(prefs.linkExpiryDays ?? 7)}
                onValueChange={(v) =>
                  setPrefs(p => ({ ...p, linkExpiryDays: Number(v) }))
                }
              >
                <SelectTrigger id="link-expiry" className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="7">7 days (default)</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="0">Never (permanent link)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <Separator />

          {/* Event type toggles */}
          <section>
            <h3 className="text-sm font-semibold mb-1">Event Types</h3>
            <p className="text-xs text-muted-foreground mb-3">
              Choose which channels each event type uses.
            </p>
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_52px_52px] gap-2 mb-1 px-1">
              <span className="text-xs font-medium text-muted-foreground">Event</span>
              <span className="text-xs font-medium text-muted-foreground text-center">In-app</span>
              <span className="text-xs font-medium text-muted-foreground text-center">Email</span>
            </div>
            <div className="space-y-0.5">
              {Object.entries(DEFAULT_EVENT_TYPES).map(([key, meta]) => {
                const cur = prefs.eventTypes[key] ?? { inApp: meta.inApp, email: meta.email };
                return (
                  <div
                    key={key}
                    className="grid grid-cols-[1fr_52px_52px] gap-2 items-center px-1 py-1.5 rounded hover:bg-muted/40"
                  >
                    <span className="text-sm">{meta.label}</span>
                    <div className="flex justify-center">
                      <Switch
                        checked={cur.inApp}
                        onCheckedChange={() => toggleEventType(key, "inApp")}
                        className="scale-75 origin-center"
                      />
                    </div>
                    <div className="flex justify-center">
                      <Switch
                        checked={cur.email}
                        onCheckedChange={() => toggleEventType(key, "email")}
                        className="scale-75 origin-center"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t px-4 py-3 flex-shrink-0 flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onBack} className="h-8">
          Cancel
        </Button>
        <Button size="sm" onClick={handleSave} disabled={saving} className="h-8">
          {saving ? "Saving…" : "Save preferences"}
        </Button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function NotificationBell() {
  const [pushEnabled, setPushEnabled] = [false, (_: any) => {}] as const;
  const requestPushPermission = async () => {};
  const [open, setOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>(loadNotifPrefs);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const utils = trpc.useUtils();

  // Sound preference from server
  const { data: soundPref } = trpc.notificationSounds.getSoundPreference.useQuery();
  useEffect(() => {
    if (soundPref) setSoundEnabled(soundPref.enabled !== false);
  }, [soundPref]);

  // Push subscription mutation
  const savePushSubscription = trpc.lenderPush.subscribe.useMutation();

  // Play notification sound
  const playSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
    } catch { /* audio not available */ }
  }, [soundEnabled]);

  // Request browser push permission and save subscription
  const requestPushPermission = useCallback(async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const { data: vapidData } = await utils.lenderPush.getVapidPublicKey.fetch();
      const vapidKey = vapidData?.vapidPublicKey ?? "";
      if (!vapidKey) return;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });
      const subJson = sub.toJSON();
      await savePushSubscription.mutateAsync({
        endpoint: subJson.endpoint ?? "",
        p256dh: subJson.keys?.p256dh ?? "",
        auth: subJson.keys?.auth ?? "",
      });
      setPushEnabled(true);
      toast.success("Browser push notifications enabled");
    } catch { /* push not available */ }
  }, [utils, savePushSubscription]);

  // Sync digestFrequency from server on mount (login) — NOT gated on drawer open.
  // This ensures a lender on a new device sees their server-saved digest setting
  // immediately, before they ever open the notification drawer. The effect only
  // updates state when the server value differs from localStorage to avoid
  // overwriting other local prefs (quiet hours, event-type toggles).
  const { data: serverPrefs } = trpc.notificationCenter.getNotificationPreferences.useQuery(
    undefined,
    { staleTime: 5 * 60_000 } // cache 5 min; re-fetches on window focus
  );
  useEffect(() => {
    if (!serverPrefs) return;
    const freq = serverPrefs.digestFrequency as NotifPrefs["digestFrequency"];
    // The server now returns quietHours.start and quietHours.end as numeric hours.
    // Merge both digestFrequency and quiet hours so a new-device login sees all
    // server-persisted settings immediately without overwriting local event-type toggles.
    const serverQH = (serverPrefs as unknown as { quietHours?: { enabled?: boolean; start?: number; end?: number } }).quietHours;
    setNotifPrefs(p => {
      const freqSame = p.digestFrequency === freq;
      const qhSame =
        !serverQH ||
        (p.quietHours.enabled === !!serverQH.enabled &&
          p.quietHours.startHour === (serverQH.start ?? 22) &&
          p.quietHours.endHour === (serverQH.end ?? 8));
      if (freqSame && qhSame) return p; // no-op if already in sync
      // Also sync linkExpiryDays from server if it differs from local state.
      const serverLinkExpiry = (serverPrefs as unknown as { linkExpiryDays?: number | null }).linkExpiryDays;
      const merged: NotifPrefs = {
        ...p,
        digestFrequency: freq,
        quietHours: serverQH
          ? {
              enabled: !!serverQH.enabled,
              startHour: serverQH.start ?? 22,
              endHour: serverQH.end ?? 8,
            }
          : p.quietHours,
        linkExpiryDays: serverLinkExpiry !== undefined ? serverLinkExpiry : p.linkExpiryDays,
      };
      saveNotifPrefs(merged); // write back so next cold-start is correct
      return merged;
    });
  }, [serverPrefs]);

  // Queries
  const { data: unreadData } = trpc.notificationCenter.getUnreadCount.useQuery(undefined, {
    refetchInterval: 30_000,
  });
  const { data: notifData, isLoading } = trpc.notificationCenter.getNotificationsFull.useQuery(
    { limit: 50, includeArchived: showArchived },
    { enabled: open && !showPrefs }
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

  // WebSocket: when the quiet-hours cron emits `notification:wake`, immediately
  // invalidate the bell queries so snoozed notifications surface without waiting
  // for the 30-second poll interval.
  //
  // Toast deduplication: we use a stable ID so that if the cron fires a second
  // `notification:wake` event before the 4-second toast window expires (e.g.
  // two quiet-hours windows end close together), the previous toast is dismissed
  // and replaced by the new one rather than stacking two identical toasts.
  const WAKE_TOAST_ID = "notification-wake";
  const NEW_NOTIF_TOAST_ID = "notification-new";
  const CAMPAIGN_TOAST_ID = "campaign-dispatched"; // Batch 36
  // Batching: accumulate rapid notifications into a single toast
  const pendingCountRef = useRef(0);
  const batchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Clean up batch timer on unmount
  useEffect(() => {
    return () => {
      if (batchTimerRef.current) clearTimeout(batchTimerRef.current);
    };
  }, []);
  const { isReconnecting } = useNotificationWebSocket({
    onNotification: useCallback((notification: any) => {
      // Invalidate queries so the bell count and list update instantly
      utils.notificationCenter.getNotificationsFull.invalidate();
      utils.notificationCenter.getUnreadCount.invalidate();
      // Play sound
      playSound();
      // Batching: increment pending count and reset the debounce timer so
      // rapid back-to-back notifications coalesce into a single toast.
      pendingCountRef.current += 1;
      if (batchTimerRef.current) clearTimeout(batchTimerRef.current);
      batchTimerRef.current = setTimeout(() => {
        const count = pendingCountRef.current;
        pendingCountRef.current = 0;
        batchTimerRef.current = null;
        toast.dismiss(NEW_NOTIF_TOAST_ID);
        if (count === 1) {
          toast.info(notification.title || "New notification", {
            id: NEW_NOTIF_TOAST_ID,
            description: notification.message,
            duration: 5000,
            action: { label: "View", onClick: () => setOpen(true) },
          });
        } else {
          toast.info(`${count} new notifications`, {
            id: NEW_NOTIF_TOAST_ID,
            description: "You have new activity in your notification center.",
            duration: 5000,
            action: { label: "View", onClick: () => setOpen(true) },
          });
        }
      }, 400);
    }, [utils, playSound]),
    onWake: useCallback((payload: any) => {
      utils.notificationCenter.getNotificationsFull.invalidate();
      utils.notificationCenter.getUnreadCount.invalidate();
      // Dismiss any existing wake toast before showing the new one so rapid
      // back-to-back events don't stack duplicate toasts.
      toast.dismiss(WAKE_TOAST_ID);
      const n = payload.count;
      toast.info(
        n === 1
          ? "1 snoozed notification is now available"
          : `${n} snoozed notifications are now available`,
        {
          id: WAKE_TOAST_ID,
          duration: 4000,
          action: {
            label: "View",
            onClick: () => setOpen(true),
          },
        }
      );
    }, [utils]),
    // Batch 36: campaign dispatched toast for lender
    onCampaignDispatched: useCallback((payload: any) => {
      toast.dismiss(CAMPAIGN_TOAST_ID);
      toast.success(
        `Campaign #${payload.campaignId} sent`,
        {
          id: CAMPAIGN_TOAST_ID,
          description: `${payload.emailsSent} email${payload.emailsSent !== 1 ? "s" : ""} dispatched successfully.`,
          duration: 6000,
        }
      );
    }, []),
  });

  const handleMarkRead = useCallback((id: number) => markRead.mutate({ id }), [markRead]);
  const handleArchive  = useCallback((id: number) => archive.mutate({ id }), [archive]);
  const handleSnooze   = useCallback(
    (id: number, snoozeMinutes: number) => snooze.mutate({ id, snoozeMinutes }),
    [snooze]
  );

  // Group notifications by priority
  const urgent = notifications.filter(n => n.priority === "urgent" || n.priority === "high");
  const rest    = notifications.filter(n => n.priority !== "urgent" && n.priority !== "high");

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (!v) setShowPrefs(false);
  }

  return (
    <>
      {/* Bell button */}
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9"
        onClick={() => { setOpen(true); setShowPrefs(false); }}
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
        {/* Pulsing amber dot — visible while the WebSocket backoff-retry loop
             is running after a token rotation. Disappears once the socket
             reconnects successfully or all attempts are exhausted. */}
        {isReconnecting && (
          <span
            className="absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full bg-amber-400 animate-pulse"
            aria-label="Reconnecting…"
          />
        )}
      </Button>

      {/* Notification drawer */}
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent side="right" className="w-[420px] sm:w-[420px] p-0 flex flex-col">
          {showPrefs ? (
            <PreferencesPanel
              onBack={() => setShowPrefs(false)}
              initialPrefs={notifPrefs}
              onSave={(p) => { setNotifPrefs(p); setShowPrefs(false); }}
            />
          ) : (
            <>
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
                    {/* Gear icon — opens preferences panel */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Notification preferences"
                      onClick={() => setShowPrefs(true)}
                    >
                      <Settings className="w-4 h-4" />
                    </Button>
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
              <div className="border-t px-4 py-2 flex-shrink-0 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  {notifications.length} notification{notifications.length !== 1 ? "s" : ""} shown
                  {showArchived ? " (including archived)" : ""}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 text-muted-foreground"
                  onClick={() => setShowPrefs(true)}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Preferences
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
