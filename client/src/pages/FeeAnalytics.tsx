import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { format, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  DollarSign, TrendingUp, TrendingDown, CheckCircle2,
  Clock, AlertCircle, RefreshCw, ChevronDown, Calendar,
  Download, Bell, BellOff, Settings2,
  FilterX, Bookmark, BookmarkCheck, Trash2, Plus,
  Pencil, Pin, PinOff, Upload, Link2, Check,
} from "lucide-react";
import { toast } from "sonner";
import {
import { PageHelpButton } from "@/components/PageHelpButton";
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer, Legend, Cell, PieChart, Pie,
} from "recharts";

// ── Types ─────────────────────────────────────────────────────────────────────
interface PresetFilters {
  activeTab: string;
  startDate: string;
  endDate: string;
  appliedStart: string;
  appliedEnd: string;
  receiptSearch: string;
  receiptStatusFilter: string;
  receiptDateFrom: string;
  receiptDateTo: string;
  reminderSearch: string;
  reminderStatusFilter: string;
  reminderDateFrom: string;
  reminderDateTo: string;
}

interface SavedPreset {
  id: string;
  name: string;
  savedAt: number;
  lastUsedAt?: number;
  useCount?: number;
  labelColor?: string;
  pinned?: boolean;
  description?: string;
  filters: PresetFilters;
}

interface ImportConflict {
  existing: SavedPreset;
  incoming: SavedPreset;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const LS_KEY = "fee_analytics_filters";
const LS_PRESETS_KEY = "feeAnalyticsPresets";
const LS_LINK_EXPIRY_KEY = "feeAnalyticsLinkExpiry";

const VALID_TABS = ["summary", "history", "reminders"] as const;
type TabValue = typeof VALID_TABS[number];

const PRESET_COLOURS = [
  { label: "Red",    value: "#ef4444" },
  { label: "Amber",  value: "#f59e0b" },
  { label: "Green",  value: "#22c55e" },
  { label: "Blue",   value: "#3b82f6" },
  { label: "Purple", value: "#a855f7" },
  { label: "Pink",   value: "#ec4899" },
];

const CHART_COLORS = {
  collected: "#10b981",
  pending:   "#f59e0b",
  waived:    "#94a3b8",
};

const QUICK_RANGES = [
  { label: "Last 30 days",  getRange: () => ({ from: subDays(new Date(), 29), to: new Date() }) },
  { label: "Last 90 days",  getRange: () => ({ from: subDays(new Date(), 89), to: new Date() }) },
  { label: "Last 6 months", getRange: () => ({ from: subDays(new Date(), 179), to: new Date() }) },
  { label: "This month",    getRange: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: "Last month",    getRange: () => { const m = subMonths(new Date(), 1); return { from: startOfMonth(m), to: endOfMonth(m) }; } },
  { label: "All time",      getRange: () => ({ from: new Date("2020-01-01"), to: new Date() }) },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days !== 1 ? "s" : ""} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months !== 1 ? "s" : ""} ago`;
  return `${Math.floor(months / 12)} year${Math.floor(months / 12) !== 1 ? "s" : ""} ago`;
}

// ── URL filter helpers ────────────────────────────────────────────────────────
function buildUrlParams(
  state: { activeTab: string; appliedStart: string; appliedEnd: string },
  defaults: { defaultStart: string; defaultEnd: string }
): string {
  const params = new URLSearchParams();
  if (state.activeTab !== "summary") params.set("tab", state.activeTab);
  if (state.appliedStart !== defaults.defaultStart) params.set("from", state.appliedStart);
  if (state.appliedEnd !== defaults.defaultEnd) params.set("to", state.appliedEnd);
  const str = params.toString();
  return str ? `?${str}` : "";
}

export { buildUrlParams };

function parseUrlFilters(search?: string): Partial<{
  activeTab: TabValue; startDate: string; endDate: string;
  appliedStart: string; appliedEnd: string;
  presetName: string;
}> {
  try {
    const params = new URLSearchParams(search ?? window.location.search);
    const result: Partial<{
      activeTab: TabValue; startDate: string; endDate: string;
      appliedStart: string; appliedEnd: string;
      presetName: string;
    }> = {};
    const tab = params.get("tab");
    if (tab && (VALID_TABS as readonly string[]).includes(tab)) {
      result.activeTab = tab as TabValue;
    }
    const from = params.get("from");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
      result.startDate = from;
      result.appliedStart = from;
    }
    const to = params.get("to");
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      result.endDate = to;
      result.appliedEnd = to;
    }
    // Auto-apply preset by name when shared via copyShareableLink
    const preset = params.get("preset");
    if (preset) result.presetName = preset;
    // Decode the optional expiry timestamp (Unix ms)
    const expires = params.get("expires");
    if (expires) (result as Record<string, unknown>).expiresAt = Number(expires);
    return result;
  } catch {
    return {};
  }
}

// ── localStorage filter helpers ───────────────────────────────────────────────
function loadFilters(): Partial<PresetFilters & { activeTab: string }> | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveFilters(filters: Partial<PresetFilters & { activeTab: string }>) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(filters));
  } catch { /* ignore */ }
}

// ── Preset helpers ────────────────────────────────────────────────────────────
function loadPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(LS_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistPresets(presets: SavedPreset[]) {
  try {
    localStorage.setItem(LS_PRESETS_KEY, JSON.stringify(presets));
  } catch { /* ignore */ }
}

function validateImportedPresets(parsed: unknown): SavedPreset[] {
  if (!Array.isArray(parsed)) throw new Error("Expected a JSON array");
  const valid: SavedPreset[] = (parsed as unknown[]).filter((p: unknown) => {
    if (typeof p !== "object" || p === null) return false;
    const obj = p as Record<string, unknown>;
    return (
      typeof obj.id === "string" &&
      typeof obj.name === "string" &&
      typeof obj.savedAt === "number" &&
      typeof obj.filters === "object"
    );
  }) as SavedPreset[];
  if (valid.length === 0) throw new Error("No valid presets found in file");
  return valid;
}

function detectConflicts(
  existing: SavedPreset[],
  incoming: SavedPreset[]
): { conflicts: ImportConflict[]; noConflict: SavedPreset[] } {
  const conflicts: ImportConflict[] = [];
  const noConflict: SavedPreset[] = [];
  for (const inc of incoming) {
    const ex = existing.find(p => p.id === inc.id);
    // conflict: existing.name !== incoming.name (same id, different names)
    if (ex && ex.name !== inc.name) {
      conflicts.push({ existing: ex, incoming: inc });
    } else {
      noConflict.push(inc);
    }
  }
  return { conflicts, noConflict };
}

function applyConflictResolution(
  base: SavedPreset[],
  conflict: ImportConflict,
  choice: "keep" | "replace" | "both"
): SavedPreset[] {
  if (choice === "keep") return base;
  if (choice === "replace") {
    return base.map(p => p.id === conflict.existing.id ? conflict.incoming : p);
  }
  // both: prepend incoming with new id and "(imported)" suffix
  const newId = `${conflict.incoming.id}-${Date.now()}`;
  return [
    { ...conflict.incoming, id: newId, name: `${conflict.incoming.name} (imported)` },
    ...base,
  ];
}

// ── Default date helpers ──────────────────────────────────────────────────────
function getDefaultDates() {
  const now = new Date();
  const defaultStart = format(startOfMonth(now), "yyyy-MM-dd");
  const defaultEnd = format(now, "yyyy-MM-dd");
  return { defaultStart, defaultEnd };
}

// ── Sub-components ────────────────────────────────────────────────────────────
function StatCard({
  label, value, icon: Icon, iconColor, sub, loading,
}: {
  label: string; value: string; icon: React.ElementType;
  iconColor: string; sub?: string; loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted-foreground text-sm">{label}</p>
            {loading
              ? <Skeleton className="h-8 w-24 mt-1" />
              : <p className="text-2xl font-bold mt-0.5">{value}</p>}
            {sub && !loading && (
              <p className="text-xs text-muted-foreground mt-1">{sub}</p>
            )}
          </div>
          <Icon className={`w-8 h-8 ${iconColor}`} />
        </div>
      </CardContent>
    </Card>
  );
}

function EmailActivityTrendChart() {
  const trendData = trpc.productFeeDefaults.getEmailActivityTrend.useQuery(
    undefined,
    { staleTime: 300_000 }
  );
  if (trendData.isLoading) {
    return <Skeleton className="h-48 w-full" />;
  }
  const months = trendData.data?.months ?? [];
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">6-Month Email Activity Trend</CardTitle>
        <p className="text-xs text-muted-foreground">
          Receipts, reminders, and failures over the last 6 months
        </p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={months} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <RechartsTooltip />
            <Legend />
            <Bar dataKey="receipts"  name="Receipts"  fill="#10b981" radius={[3, 3, 0, 0]} />
            <Bar dataKey="reminders" name="Reminders" fill="#3b82f6" radius={[3, 3, 0, 0]} />
            <Bar dataKey="failures"  name="Failures"  fill="#ef4444" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// ── hasActiveFilters helper (exported for tests) ──────────────────────────────
export function hasActiveFiltersHelper(
  state: {
    startDate: string; endDate: string; appliedStart: string; appliedEnd: string;
    activeTab: string;
    receiptSearch: string; receiptStatusFilter: string;
    receiptDateFrom: string; receiptDateTo: string;
    reminderSearch: string; reminderStatusFilter: string;
    reminderDateFrom: string; reminderDateTo: string;
  },
  defaults: { defaultStart: string; defaultEnd: string }
): boolean {
  return (
    state.startDate !== defaults.defaultStart ||
    state.endDate !== defaults.defaultEnd ||
    state.appliedStart !== defaults.defaultStart ||
    state.appliedEnd !== defaults.defaultEnd ||
    state.activeTab !== "summary" ||
    state.receiptSearch !== "" ||
    state.receiptStatusFilter !== "all" ||
    state.receiptDateFrom !== "" ||
    state.receiptDateTo !== "" ||
    state.reminderSearch !== "" ||
    state.reminderStatusFilter !== "all" ||
    state.reminderDateFrom !== "" ||
    state.reminderDateTo !== ""
  );
}

export function receiptSectionHasFilters(s: {
  receiptSearch: string; receiptStatusFilter: string;
  receiptDateFrom: string; receiptDateTo: string;
}): boolean {
  return (
    s.receiptSearch !== "" ||
    s.receiptStatusFilter !== "all" ||
    s.receiptDateFrom !== "" ||
    s.receiptDateTo !== ""
  );
}

export function reminderSectionHasFilters(s: {
  reminderSearch: string; reminderStatusFilter: string;
  reminderDateFrom: string; reminderDateTo: string;
}): boolean {
  return (
    s.reminderSearch !== "" ||
    s.reminderStatusFilter !== "all" ||
    s.reminderDateFrom !== "" ||
    s.reminderDateTo !== ""
  );
}

export function activeFilterCountHelper(
  state: {
    startDate: string; endDate: string; appliedStart: string; appliedEnd: string;
    activeTab: string;
    receiptSearch: string; receiptStatusFilter: string;
    receiptDateFrom: string; receiptDateTo: string;
    reminderSearch: string; reminderStatusFilter: string;
    reminderDateFrom: string; reminderDateTo: string;
  },
  defaults: { defaultStart: string; defaultEnd: string }
): number {
  return [
    state.startDate !== defaults.defaultStart || state.endDate !== defaults.defaultEnd ||
      state.appliedStart !== defaults.defaultStart || state.appliedEnd !== defaults.defaultEnd,
    state.activeTab !== "summary",
    state.receiptSearch !== "",
    state.receiptStatusFilter !== "all",
    state.receiptDateFrom !== "" || state.receiptDateTo !== "",
    state.reminderSearch !== "",
    state.reminderStatusFilter !== "all",
    state.reminderDateFrom !== "" || state.reminderDateTo !== "",
  ].filter(Boolean).length;
}

// ── Main component ────────────────────────────────────────────────────────────
export default function FeeAnalytics() {
  const { defaultStart, defaultEnd } = getDefaultDates();
  const [, navigate] = useLocation();

  // URL filters take priority over localStorage
  const urlFilters = parseUrlFilters();
  const persisted = loadFilters();

  // ── Filter state ─────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<string>(
    urlFilters.activeTab ?? persisted?.activeTab ?? "summary"
  );
  const [startDate, setStartDate] = useState<string>(
    urlFilters.startDate ?? persisted?.startDate ?? defaultStart
  );
  const [endDate, setEndDate] = useState<string>(
    urlFilters.endDate ?? persisted?.endDate ?? defaultEnd
  );
  const [appliedStart, setAppliedStart] = useState<string>(
    urlFilters.appliedStart ?? persisted?.appliedStart ?? defaultStart
  );
  const [appliedEnd, setAppliedEnd] = useState<string>(
    urlFilters.appliedEnd ?? persisted?.appliedEnd ?? defaultEnd
  );
  const [selectedDealIds, setSelectedDealIds] = useState<Set<number>>(new Set());

  // Receipt section filters
  const [receiptSearch, setReceiptSearch] = useState<string>(persisted?.receiptSearch ?? "");
  const [receiptStatusFilter, setReceiptStatusFilter] = useState<string>(
    persisted?.receiptStatusFilter ?? "all"
  );
  const [receiptDateFrom, setReceiptDateFrom] = useState<string>(persisted?.receiptDateFrom ?? "");
  const [receiptDateTo, setReceiptDateTo] = useState<string>(persisted?.receiptDateTo ?? "");

  // Reminder section filters
  const [reminderSearch, setReminderSearch] = useState<string>(persisted?.reminderSearch ?? "");
  const [reminderStatusFilter, setReminderStatusFilter] = useState<string>(
    persisted?.reminderStatusFilter ?? "all"
  );
  const [reminderDateFrom, setReminderDateFrom] = useState<string>(persisted?.reminderDateFrom ?? "");
  const [reminderDateTo, setReminderDateTo] = useState<string>(persisted?.reminderDateTo ?? "");

  // ── Date picker state ─────────────────────────────────────────────────────
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>(() => ({
    from: new Date(appliedStart),
    to: new Date(appliedEnd),
  }));

  // ── Alert state ───────────────────────────────────────────────────────────
  const [showAlertSettings, setShowAlertSettings] = useState(false);
  const [alertThresholdInput, setAlertThresholdInput] = useState<string>("70");

  // ── Preset state ──────────────────────────────────────────────────────────
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(() => loadPresets());
  const [presetPanelOpen, setPresetPanelOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  // Tracks the name of the last applied preset so copyShareableLink can encode it
  const [activePresetName, setActivePresetName] = useState<string | null>(null);
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [sortByUsage, setSortByUsage] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);

  // Import/export state
  const [importError, setImportError] = useState<string | null>(null);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [importConflicts, setImportConflicts] = useState<ImportConflict[]>([]);
  const [pendingImportNoConflict, setPendingImportNoConflict] = useState<SavedPreset[]>([]);
  const [currentConflictIdx, setCurrentConflictIdx] = useState(0);
  const [mergedSoFar, setMergedSoFar] = useState<SavedPreset[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Copy link state
  const [linkCopied, setLinkCopied] = useState(false);
  // Expiry duration for the shareable link (in days; 0 = never).
  // Initialised from localStorage so the user's last choice persists across sessions.
  const [expiryDays, setExpiryDays] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(LS_LINK_EXPIRY_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if ([0, 1, 7, 30].includes(parsed)) return parsed;
      }
    } catch { /* ignore */ }
    return 7; // default: 7 days
  });
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);

  // Description editing state
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [descValue, setDescValue] = useState("");

  // ── tRPC queries ──────────────────────────────────────────────────────────
  const { data, isLoading, refetch, isFetching } =
    trpc.productFeeDefaults.getFeeCollectionSummary.useQuery(
      { startDate: appliedStart, endDate: appliedEnd },
      { staleTime: 60_000, enabled: !!appliedStart }
    );

  // ── Server-side expiry preference ───────────────────────────────────────────
  // Load the lender's saved expiry preference from the server on mount so it
  // follows them across devices. Falls back to the localStorage value (already
  // loaded in the useState initialiser) until the server responds.
  const notifPrefs = trpc.notificationCenter.getNotificationPreferences.useQuery(undefined, {
    staleTime: 5 * 60_000,
  });
  const updateNotifPrefs = trpc.notificationCenter.updateNotificationPreferences.useMutation();

  // Sync server value into local state once it arrives (only if it differs from
  // the current local value to avoid a render loop).
  useEffect(() => {
    const serverVal = notifPrefs.data?.linkExpiryDays;
    if (serverVal !== undefined && serverVal !== null && [0, 1, 7, 30].includes(serverVal)) {
      setExpiryDays(serverVal);
      try { localStorage.setItem(LS_LINK_EXPIRY_KEY, String(serverVal)); } catch { /* ignore */ }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifPrefs.data?.linkExpiryDays]);

  const persistExpiryDays = useCallback((days: number) => {
    setExpiryDays(days);
    try { localStorage.setItem(LS_LINK_EXPIRY_KEY, String(days)); } catch { /* ignore */ }
    // Fire-and-forget: persist to server so the preference follows the lender
    // across devices. We pass the current digestFrequency unchanged.
    const currentFreq = (notifPrefs.data?.digestFrequency ?? 'disabled') as 'daily' | 'weekly' | 'disabled';
    updateNotifPrefs.mutate({ digestFrequency: currentFreq, linkExpiryDays: days });
  }, [notifPrefs.data?.digestFrequency, updateNotifPrefs]);

  const alertConfig = trpc.productFeeDefaults.getFeeCollectionAlertThreshold.useQuery();
  const setAlertThreshold = trpc.productFeeDefaults.setFeeCollectionAlertThreshold.useMutation({
    onSuccess: (res) => {
      toast.success(`Alert threshold saved: ${res.threshold}% (${res.enabled ? "enabled" : "disabled"})`);
      alertConfig.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const checkAlert = trpc.productFeeDefaults.checkAndAlertCollectionRate.useMutation({
    onSuccess: (res) => {
      if (res.alerted) toast.success(`Alert fired — collection rate ${res.collectionRate}% is below ${res.threshold}% threshold.`);
      else if (res.reason === "above_threshold") toast.info(`Collection rate ${res.collectionRate}% is above threshold (${res.threshold}%).`);
      else if (res.reason === "rate_limited") toast.info("Alert already sent in the last 24 hours.");
      else if (res.reason === "alerts_disabled") toast.info("Collection rate alerts are disabled.");
    },
    onError: (e) => toast.error(e.message),
  });

  const receiptLog = trpc.productFeeDefaults.getFeeReceiptLog.useQuery(
    {
      search: receiptSearch || undefined,
      statusFilter: receiptStatusFilter as "all" | "sent" | "failed",
      dateFrom: receiptDateFrom || undefined,
      dateTo: receiptDateTo || undefined,
    },
    { staleTime: 60_000 }
  );

  const reminderLog = trpc.productFeeDefaults.getFeeReminderLog.useQuery(
    {
      search: reminderSearch || undefined,
      statusFilter: reminderStatusFilter as "all" | "sent" | "failed",
      dateFrom: reminderDateFrom || undefined,
      dateTo: reminderDateTo || undefined,
    },
    { staleTime: 60_000 }
  );

  const utils = trpc.useUtils();
  const retryReminderMutation = trpc.productFeeDefaults.retryFeeReminder.useMutation({
    onSuccess: () => {
      toast.success("Reminder resent successfully");
      utils.productFeeDefaults.getFeeReminderLog.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const retryReceiptMutation = trpc.productFeeDefaults.retryFeeReceipt.useMutation({
    onSuccess: () => {
      toast.success("Receipt resent successfully");
      utils.productFeeDefaults.getFeeReceiptLog.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  function exportReminderLogCsv() {
    const rows = reminderLog.data ?? [];
    if (!rows.length) return;
    const headers = ["Recipient", "Email", "Loan #", "Status", "Sent At"];
    const lines = rows.map(r => [
      r.recipientName ?? "",
      r.recipientEmail ?? "",
      r.loanNumber ?? "",
      r.sent ? "Sent" : "Failed",
      r.sentAt ? new Date(r.sentAt).toLocaleString() : "",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `fee-reminders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  function exportReceiptLogCsv() {
    const rows = receiptLog.data ?? [];
    if (!rows.length) return;
    const headers = ["Recipient", "Email", "Loan #", "Status", "Sent At"];
    const lines = rows.map(r => [
      r.recipientName ?? "",
      r.recipientEmail ?? "",
      r.loanNumber ?? "",
      r.sent ? "Sent" : "Failed",
      r.sentAt ? new Date(r.sentAt).toLocaleString() : "",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `fee-receipts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  const onboardingStatus = trpc.onboarding.getStatus.useQuery(undefined, { staleTime: 300_000 });
  const tenantName = onboardingStatus.data?.tenantName ?? "LendAutomate";

  // ── Sync alert threshold input ────────────────────────────────────────────
  useEffect(() => {
    if (alertConfig.data) setAlertThresholdInput(String(alertConfig.data.threshold));
  }, [alertConfig.data]);

  // ── Auto-apply preset from shared URL (preset=<name> param) ──────────────
  // Runs once on mount. If a `preset` query param is present, find the matching
  // saved preset by name and apply it so the recipient lands on the correct view.
  useEffect(() => {
    const presetNameFromUrl = urlFilters.presetName;
    if (!presetNameFromUrl) return;
    // Check expiry: if the link carries an `expires` timestamp and it has passed,
    // show an expired message instead of applying the preset.
    const expiresAt = (urlFilters as Record<string, unknown>).expiresAt as number | undefined;
    if (expiresAt && Date.now() > expiresAt) {
      toast.warning("This link has expired", {
        description: `The shared preset link for "${presetNameFromUrl}" is no longer valid (links expire after 7 days).`,
        duration: 6000,
      });
      return;
    }
    const match = savedPresets.find(
      p => p.name.toLowerCase() === presetNameFromUrl.toLowerCase()
    );
    if (match) {
      applyPresetFiltersCore(match);
      toast.info(`Preset "${match.name}" applied from shared link`);
    } else {
      toast.warning(`Preset "${presetNameFromUrl}" not found in your saved presets`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally empty — run only once on mount

  // ── Persist filters to localStorage ──────────────────────────────────────
  useEffect(() => {
    saveFilters({
      activeTab, startDate, endDate, appliedStart, appliedEnd,
      receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
      reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo,
    });
  }, [
    activeTab, startDate, endDate, appliedStart, appliedEnd,
    receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
    reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo,
  ]);

  // ── Update URL params ─────────────────────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeTab !== "summary") params.set("tab", activeTab);
    if (appliedStart !== defaultStart) params.set("from", appliedStart);
    if (appliedEnd !== defaultEnd) params.set("to", appliedEnd);
    const qs = params.toString();
    navigate(`/fee-analytics${qs ? `?${qs}` : ""}`, { replace: true });
  }, [activeTab, appliedStart, appliedEnd]);

  // ── Computed values ───────────────────────────────────────────────────────
  const hasActiveFilters = useMemo(() =>
    hasActiveFiltersHelper(
      { startDate, endDate, appliedStart, appliedEnd, activeTab,
        receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
        reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo },
      { defaultStart, defaultEnd }
    ),
    [startDate, endDate, appliedStart, appliedEnd, activeTab,
     receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
     reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo,
     defaultStart, defaultEnd]
  );

  const activeFilterCount = useMemo(() =>
    activeFilterCountHelper(
      { startDate, endDate, appliedStart, appliedEnd, activeTab,
        receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
        reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo },
      { defaultStart, defaultEnd }
    ),
    [startDate, endDate, appliedStart, appliedEnd, activeTab,
     receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
     reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo,
     defaultStart, defaultEnd]
  );

  const receiptSectionActive = useMemo(() =>
    receiptSectionHasFilters({ receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo }),
    [receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo]
  );

  const reminderSectionActive = useMemo(() =>
    reminderSectionHasFilters({ reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo }),
    [reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo]
  );

  const collectionRate = useMemo(() => {
    if (!data) return 0;
    return data.totalBilled > 0
      ? Math.round((data.totalCollected / data.totalBilled) * 100)
      : 0;
  }, [data]);

  const barData = useMemo(() => {
    if (!data) return [];
    return [{ name: "Fees", collected: data.totalCollected, pending: data.totalPending, waived: data.totalWaived }];
  }, [data]);

  const pieData = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Collected", value: data.totalCollected, color: CHART_COLORS.collected },
      { name: "Pending",   value: data.totalPending,   color: CHART_COLORS.pending },
      { name: "Waived",    value: data.totalWaived,    color: CHART_COLORS.waived },
    ].filter(i => i.value > 0);
  }, [data]);

  // ── Sorted presets ────────────────────────────────────────────────────────
  const sortedPresets = useMemo(() => {
    const pinned = savedPresets.filter(p => p.pinned);
    const unpinned = savedPresets.filter(p => !p.pinned);
    const sortedUnpinned = sortByUsage
      ? [...unpinned].sort((a, b) => (b.useCount ?? 0) - (a.useCount ?? 0))
      : unpinned;
    return [...pinned, ...sortedUnpinned];
  }, [savedPresets, sortByUsage]);

  // ── Filter actions ────────────────────────────────────────────────────────
  function clearAllFilters() {
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setAppliedStart(defaultStart);
    setAppliedEnd(defaultEnd);
    setActiveTab("summary");
    setReceiptSearch("");
    setReceiptStatusFilter("all");
    setReceiptDateFrom("");
    setReceiptDateTo("");
    setReminderSearch("");
    setReminderStatusFilter("all");
    setReminderDateFrom("");
    setReminderDateTo("");
    setSelectedDealIds(new Set());
    localStorage.removeItem(LS_KEY);
    toast.success("Filters cleared");
  }

  function clearReceiptSectionFilters() {
    setReceiptSearch("");
    setReceiptStatusFilter("all");
    setReceiptDateFrom("");
    setReceiptDateTo("");
  }

  function clearReminderSectionFilters() {
    setReminderSearch("");
    setReminderStatusFilter("all");
    setReminderDateFrom("");
    setReminderDateTo("");
  }

  // ── Preset actions ────────────────────────────────────────────────────────
  function applyPresetFiltersCore(preset: SavedPreset) {
    const f = preset.filters;
    setActiveTab(f.activeTab);
    setStartDate(f.startDate);
    setEndDate(f.endDate);
    setAppliedStart(f.appliedStart);
    setAppliedEnd(f.appliedEnd);
    setReceiptSearch(f.receiptSearch);
    setReceiptStatusFilter(f.receiptStatusFilter);
    setReceiptDateFrom(f.receiptDateFrom);
    setReceiptDateTo(f.receiptDateTo);
    setReminderSearch(f.reminderSearch);
    setReminderStatusFilter(f.reminderStatusFilter);
    setReminderDateFrom(f.reminderDateFrom);
    setReminderDateTo(f.reminderDateTo);
    // Increment useCount
    const updated = savedPresets.map(p =>
      p.id === preset.id
        ? { ...p, useCount: (p.useCount ?? 0) + 1, lastUsedAt: Date.now() }
        : p
    );
    setSavedPresets(updated);
    persistPresets(updated);
    setActivePresetName(preset.name);
    toast.success(`Applied preset: ${preset.name}`);
  }
  function applyPresetFilters(preset: SavedPreset) {
    applyPresetFiltersCore(preset);
    setPresetPanelOpen(false);
  }

  function applyPresetFiltersAndStay(preset: SavedPreset) {
    applyPresetFiltersCore(preset);
  }

  function savePreset() {
    const name = presetNameInput.trim();
    if (!name) { toast.error("Enter a preset name"); return; }
    const newPreset: SavedPreset = {
      id: `preset-${Date.now()}`,
      name,
      savedAt: Date.now(),
      filters: {
        activeTab, startDate, endDate, appliedStart, appliedEnd,
        receiptSearch, receiptStatusFilter, receiptDateFrom, receiptDateTo,
        reminderSearch, reminderStatusFilter, reminderDateFrom, reminderDateTo,
      },
    };
    const updated = [newPreset, ...savedPresets].slice(0, 10);
    setSavedPresets(updated);
    persistPresets(updated);
    setPresetNameInput("");
    toast.success(`Preset "${name}" saved`);
  }

  function deletePreset(id: string) {
    const updated = savedPresets.filter(p => p.id !== id);
    setSavedPresets(updated);
    persistPresets(updated);
    toast.success("Preset deleted");
  }

  function startRename(preset: SavedPreset) {
    setRenamingPresetId(preset.id);
    setRenameValue(preset.name);
  }

  function commitRename(id: string) {
    const name = renameValue.trim();
    if (!name) { setRenamingPresetId(null); return; }
    const updated = savedPresets.map(p => p.id === id ? { ...p, name } : p);
    setSavedPresets(updated);
    persistPresets(updated);
    setRenamingPresetId(null);
    toast.success("Preset renamed");
  }

  function togglePin(id: string) {
    const updated = savedPresets.map(p => p.id === id ? { ...p, pinned: !p.pinned } : p);
    setSavedPresets(updated);
    persistPresets(updated);
  }

  function setPresetLabelColor(id: string, color: string) {
    const updated = savedPresets.map(p =>
      p.id === id ? { ...p, labelColor: color || undefined } : p
    );
    setSavedPresets(updated);
    persistPresets(updated);
  }

  function incrementUseCount(id: string) {
    const updated = savedPresets.map(p =>
      p.id === id ? { ...p, useCount: (p.useCount ?? 0) + 1, lastUsedAt: Date.now() } : p
    );
    setSavedPresets(updated);
    persistPresets(updated);
  }

  // ── Description editing ───────────────────────────────────────────────────
  function startEditDesc(preset: SavedPreset) {
    setEditingDescId(preset.id);
    setDescValue(preset.description ?? "");
  }

  function commitDesc(id: string, raw: string) {
    const description = raw.trim() || undefined;
    const updated = savedPresets.map(p => p.id === id ? { ...p, description } : p);
    setSavedPresets(updated);
    persistPresets(updated);
    setEditingDescId(null);
  }

  // ── Drag-to-reorder ───────────────────────────────────────────────────────
  function reorderPresets(fromId: string, toId: string) {
    const from = savedPresets.findIndex(p => p.id === fromId);
    const to = savedPresets.findIndex(p => p.id === toId);
    if (from === -1 || to === -1 || from === to) return;
    const reordered = [...savedPresets];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    setSavedPresets(reordered);
    persistPresets(reordered); // persist after reorder
  }

  function handleDragStart(id: string) {
    dragIdRef.current = id;
  }

  function handleDragOver(e: React.DragEvent, id: string) {
    e.preventDefault();
    setDragOverId(id);
  }

  function handleDrop(id: string) {
    const fromId = dragIdRef.current;
    if (!fromId || fromId === id) { setDragOverId(null); return; }
    const from = savedPresets.findIndex(p => p.id === fromId);
    const to = savedPresets.findIndex(p => p.id === id);
    if (from !== -1 && to !== -1 && from !== to) {
      const reordered = [...savedPresets];
      const [moved] = reordered.splice(from, 1);
      reordered.splice(to, 0, moved);
      setSavedPresets(reordered);
      persistPresets(reordered);
    }
    setDragOverId(null);
  }

  function handleDragEnd() {
    dragIdRef.current = null;
    setDragOverId(null);
  }

  // ── Copy shareable link ───────────────────────────────────────────────────
  function copyShareableLink(overrideDays?: number) {
    // Build a full URL encoding all current filter state so the recipient
    // lands on the exact same view, regardless of URL sync timing.
    const params = new URLSearchParams();
    if (activeTab !== "summary") params.set("tab", activeTab);
    if (appliedStart !== defaultStart) params.set("from", appliedStart);
    if (appliedEnd !== defaultEnd) params.set("to", appliedEnd);
    if (receiptSearch) params.set("rSearch", receiptSearch);
    if (receiptStatusFilter && receiptStatusFilter !== "all") params.set("rStatus", receiptStatusFilter);
    if (receiptDateFrom) params.set("rFrom", receiptDateFrom);
    if (receiptDateTo) params.set("rTo", receiptDateTo);
    if (reminderSearch) params.set("mSearch", reminderSearch);
    if (reminderStatusFilter && reminderStatusFilter !== "all") params.set("mStatus", reminderStatusFilter);
    if (reminderDateFrom) params.set("mFrom", reminderDateFrom);
    if (reminderDateTo) params.set("mTo", reminderDateTo);
    // Encode the active preset name + configurable expiry timestamp
    if (activePresetName) {
      params.set("preset", activePresetName);
    }
    // Encode expiry: 0 = never (no expires param), otherwise N days from now
    // overrideDays is passed directly from the popover to avoid async state lag
    const effectiveDays = overrideDays !== undefined ? overrideDays : expiryDays;
    if (effectiveDays > 0) {
      const expiresAt = Date.now() + effectiveDays * 24 * 60 * 60 * 1_000;
      params.set("expires", String(expiresAt));
    }
    const qs = params.toString();
    const url = `${window.location.origin}/fee-analytics${qs ? `?${qs}` : ""}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url)
        .then(() => showCopiedToast(url))
        .catch(() => fallbackCopy(url));
    } else {
      fallbackCopy(url);
    }
  }

  function showCopiedToast(url: string) {
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
    // Show first ~60 chars of the URL so the lender can visually confirm
    // which filters were encoded before sharing.
    const preview = url.length > 60 ? `${url.slice(0, 60)}…` : url;
    toast.success("Link copied!", {
      description: preview,
      duration: 4000,
    });
  }

  function fallbackCopy(text: string) {
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    showCopiedToast(text);
  }

  // ── Export / Import presets ───────────────────────────────────────────────
  function exportPresetsAsJson() {
    const json = JSON.stringify(savedPresets, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-analytics-presets-${format(new Date(), "yyyy-MM-dd")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportPresets(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.readAsText(file);
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        const imported = validateImportedPresets(parsed);
        const { conflicts, noConflict } = detectConflicts(savedPresets, imported);
        if (conflicts.length > 0) {
          // Merge no-conflict items first
          const existingIds = new Set(savedPresets.map(p => p.id));
          const baseMerged: SavedPreset[] = [
            ...noConflict.filter(p => !existingIds.has(p.id)),
            ...savedPresets.map(p => noConflict.find(v => v.id === p.id) ?? p),
          ].slice(0, 10);
          setMergedSoFar(baseMerged);
          setPendingImportNoConflict(noConflict);
          setImportConflicts(conflicts);
          setCurrentConflictIdx(0);
          setConflictDialogOpen(true);
        } else {
          // No conflicts — merge directly
          const existingIds = new Set(savedPresets.map(p => p.id));
          const merged: SavedPreset[] = [
            ...imported.filter(p => !existingIds.has(p.id)),
            ...savedPresets.map(p => imported.find(v => v.id === p.id) ?? p),
          ].slice(0, 10);
          setSavedPresets(merged);
          persistPresets(merged);
          toast.success(`Imported ${imported.length} preset${imported.length !== 1 ? "s" : ""}`);
        }
      } catch (err) {
        const msg = (err as Error).message;
        setImportError(msg);
        toast.error(msg);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
  }

  function resolveConflict(choice: "keep" | "replace" | "both") {
    const conflict = importConflicts[currentConflictIdx];
    const updated = applyConflictResolution(mergedSoFar, conflict, choice);
    const next = currentConflictIdx + 1;
    if (next < importConflicts.length) {
      setMergedSoFar(updated);
      setCurrentConflictIdx(next);
    } else {
      const final = updated.slice(0, 10);
      setSavedPresets(final);
      persistPresets(final);
      setConflictDialogOpen(false);
      setImportConflicts([]);
      setCurrentConflictIdx(0);
      setMergedSoFar([]);
      setPendingImportNoConflict([]);
      toast.success("Presets imported successfully");
    }
  }

  // ── Export CSV ────────────────────────────────────────────────────────────
  function exportCsv() {
    if (!data?.dealSummaries?.length) return;
    const header = "Deal ID,Loan #,Borrower,Product,Total Billed,Collected,Outstanding";
    const rows = data.dealSummaries.map(d =>
      `${d.dealId},${d.loanNumber ?? ""},${d.borrowerName},${d.productType ?? ""},${d.totalFees.toFixed(2)},${d.collected.toFixed(2)},${d.outstanding.toFixed(2)}`
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-analytics-${appliedStart}-to-${appliedEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-6">
      {/* Print-only header */}
      <div className="print-only-header hidden print:block">
        <div className="print-header-logo">
          <span className="print-header-org">{tenantName}</span>
          <span className="print-header-title">Fee Analytics Report</span>
        </div>
        <div className="print-header-meta">
          <span>Date range: {appliedStart} – {appliedEnd}</span>
          <span>Generated: {new Date().toLocaleString()}</span>
        </div>
        <hr className="print-header-rule" />
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Fee Analytics</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Track fee collection, outstanding balances, and waiver rates
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap print:hidden">
          {/* Date range picker */}
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 min-w-[220px] justify-between">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="flex-1 text-left text-sm">
                  {dateRange.from && dateRange.to
                    ? `${format(dateRange.from, "MMM d, yyyy")} – ${format(dateRange.to, "MMM d, yyyy")}`
                    : dateRange.from ? format(dateRange.from, "MMM d, yyyy") : "Pick a date range"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="flex">
                <div className="border-r p-3 flex flex-col gap-1 min-w-[130px]">
                  <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wide">
                    Quick select
                  </p>
                  {QUICK_RANGES.map((qr) => (
                    <button key={qr.label} onClick={() => {
                      const r = qr.getRange();
                      const s = format(r.from, "yyyy-MM-dd");
                      const e = format(r.to, "yyyy-MM-dd");
                      setStartDate(s); setEndDate(e);
                      setAppliedStart(s); setAppliedEnd(e);
                      setDateRange(r);
                      setPickerOpen(false);
                    }}
                      className="text-left text-sm px-2 py-1 rounded hover:bg-muted transition-colors">
                      {qr.label}
                    </button>
                  ))}
                </div>
                <CalendarUI
                  mode="range"
                  selected={dateRange}
                  onSelect={(r) => {
                    if (r) {
                      setDateRange(r);
                      if (r.from) setStartDate(format(r.from, "yyyy-MM-dd"));
                      if (r.to) {
                        setEndDate(format(r.to, "yyyy-MM-dd"));
                        setAppliedStart(r.from ? format(r.from, "yyyy-MM-dd") : appliedStart);
                        setAppliedEnd(format(r.to, "yyyy-MM-dd"));
                        setPickerOpen(false);
                      }
                    }
                  }}
                  numberOfMonths={2}
                  disabled={{ after: new Date() }}
                  className="p-3"
                />
              </div>
            </PopoverContent>
          </Popover>

          {/* Presets button */}
          <Button variant="outline" size="sm" onClick={() => setPresetPanelOpen(true)} className="gap-1.5">
            <Bookmark className="w-4 h-4" />
            Presets
            {savedPresets.length > 0 && (
              <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                {savedPresets.length}
              </span>
            )}
          </Button>

          {/* Copy shareable link with expiry selector */}
          <Popover open={linkPopoverOpen} onOpenChange={setLinkPopoverOpen}>
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5">
                      {linkCopied ? <Check className="w-4 h-4 text-emerald-500" /> : <Link2 className="w-4 h-4" />}
                    </Button>
                  </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent>{linkCopied ? "Copied!" : "Copy shareable link"}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <PopoverContent className="w-52 p-3" align="end">
              <p className="text-xs font-medium mb-2 text-muted-foreground">Link expires in</p>
              <div className="flex flex-col gap-1">
                {([1, 7, 30, 0] as const).map((days) => (
                  <button
                    key={days}
                    onClick={() => {
                      persistExpiryDays(days);
                      setLinkPopoverOpen(false);
                      copyShareableLink(days);
                    }}
                    className={`text-left text-sm px-2 py-1 rounded hover:bg-accent transition-colors ${
                      expiryDays === days ? "bg-primary/10 text-primary font-medium" : ""
                    }`}
                  >
                    {days === 0 ? "Never" : days === 1 ? "1 day" : `${days} days`}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Clear Filters button */}
          {hasActiveFilters && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={clearAllFilters} className="gap-1.5">
                    <FilterX className="w-4 h-4" />
                    Clear Filters
                    {activeFilterCount > 0 && (
                      <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-destructive/15 text-destructive font-medium">
                        {activeFilterCount}
                      </span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="font-medium mb-1">Active filters ({activeFilterCount})</p>
                  {(startDate !== defaultStart || endDate !== defaultEnd) && (
                    <p className="text-xs">Date range: {appliedStart} – {appliedEnd}</p>
                  )}
                  {receiptSearch && <p className="text-xs">Receipt search: {receiptSearch}</p>}
                  {reminderStatusFilter !== "all" && (
                    <p className="text-xs">Reminder status: {reminderStatusFilter}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">Click to reset all</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* Export CSV */}
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.dealSummaries?.length} className="gap-1.5">
            <Download className="w-4 h-4" />
            Export CSV
          </Button>

          {/* Refresh */}
          <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b print:hidden">
        {(["summary", "history", "reminders"] as TabValue[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Summary Tab */}
      {activeTab === "summary" && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              label="Total Billed"
              value={isLoading ? "—" : fmt(data?.totalBilled ?? 0)}
              icon={DollarSign} iconColor="text-blue-500"
              sub={isLoading ? undefined : `${data?.feeCount ?? 0} fee item${data?.feeCount !== 1 ? "s" : ""}`}
              loading={isLoading}
            />
            <StatCard
              label="Collected"
              value={isLoading ? "—" : fmt(data?.totalCollected ?? 0)}
              icon={CheckCircle2} iconColor="text-emerald-500"
              sub={isLoading ? undefined : `${collectionRate}% collection rate`}
              loading={isLoading}
            />
            <StatCard
              label="Pending"
              value={isLoading ? "—" : fmt(data?.totalPending ?? 0)}
              icon={Clock} iconColor="text-amber-500"
              sub={isLoading ? undefined : ((data?.totalBilled ?? 0) > 0
                ? `${Math.round(((data?.totalPending ?? 0) / (data?.totalBilled ?? 1)) * 100)}% of billed`
                : undefined)}
              loading={isLoading}
            />
            <StatCard
              label="Waived"
              value={isLoading ? "—" : fmt(data?.totalWaived ?? 0)}
              icon={AlertCircle} iconColor="text-slate-400"
              sub={isLoading ? undefined : ((data?.totalBilled ?? 0) > 0
                ? `${Math.round(((data?.totalWaived ?? 0) / (data?.totalBilled ?? 1)) * 100)}% waiver rate`
                : undefined)}
              loading={isLoading}
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Fee Collection Breakdown</CardTitle>
                <p className="text-xs text-muted-foreground">Billed amount split by collection status</p>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-48 w-full" /> : !data || data.totalBilled === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                    <DollarSign className="w-10 h-10 mb-2 opacity-20" />
                    <p className="text-sm">No fee data for this period.</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={barData} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" hide />
                      <YAxis tickFormatter={(v) => fmt(v)} width={70} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        formatter={(value: number, name: string) => [fmt(value), name.charAt(0).toUpperCase() + name.slice(1)]}
                        contentStyle={{ fontSize: 12 }}
                      />
                      <Legend formatter={(v) => v.charAt(0).toUpperCase() + v.slice(1)} />
                      <Bar dataKey="collected" stackId="a" fill={CHART_COLORS.collected} />
                      <Bar dataKey="pending"   stackId="a" fill={CHART_COLORS.pending} />
                      <Bar dataKey="waived"    stackId="a" fill={CHART_COLORS.waived} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Status Distribution</CardTitle>
                <p className="text-xs text-muted-foreground">Share of total billed amount</p>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-48 w-full" /> : pieData.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                    <p className="text-sm">No data</p>
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={2} dataKey="value">
                          {pieData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                        </Pie>
                        <RechartsTooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-col gap-1 mt-1">
                      {pieData.map((entry) => (
                        <div key={entry.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: entry.color }} />
                            {entry.name}
                          </span>
                          <span className="font-medium">{fmt(entry.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Collection rate progress bar */}
          {!isLoading && (data?.totalBilled ?? 0) > 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {collectionRate >= 80
                      ? <TrendingUp className="w-4 h-4 text-emerald-500" />
                      : <TrendingDown className="w-4 h-4 text-amber-500" />}
                    <span className="font-medium text-sm">Collection Rate</span>
                  </div>
                  <Badge variant={collectionRate >= 80 ? "default" : collectionRate >= 50 ? "secondary" : "destructive"}>
                    {collectionRate}%
                  </Badge>
                </div>
                <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      collectionRate >= 80 ? "bg-emerald-500" :
                      collectionRate >= 50 ? "bg-amber-500" : "bg-red-500"
                    }`}
                    style={{ width: `${Math.min(100, collectionRate)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {fmt(data!.totalCollected)} collected of {fmt(data!.totalBilled)} billed
                  {data!.totalPending > 0 && ` · ${fmt(data!.totalPending)} still pending`}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Email Activity Trend Chart */}
          <EmailActivityTrendChart />

          {/* Deal summaries */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Top Deals by Outstanding Fees</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Deals with the highest uncollected fee balance in the selected period.
                  </p>
                </div>
                {data?.dealSummaries && data.dealSummaries.length > 0 && (
                  <Badge variant="secondary" className="shrink-0">
                    {data.dealSummaries.length} deal{data.dealSummaries.length !== 1 ? "s" : ""}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : !data?.dealSummaries?.length ? (
                <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                  <CheckCircle2 className="w-10 h-10 mb-2 opacity-20" />
                  <p className="text-sm">No deals with outstanding fees in this period.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Borrower</th>
                        <th className="text-left py-2 pr-4 text-muted-foreground font-medium hidden sm:table-cell">Loan #</th>
                        <th className="text-left py-2 pr-4 text-muted-foreground font-medium hidden md:table-cell">Product</th>
                        <th className="text-right py-2 pr-4 text-muted-foreground font-medium">Billed</th>
                        <th className="text-right py-2 pr-4 text-muted-foreground font-medium">Collected</th>
                        <th className="text-right py-2 text-muted-foreground font-medium">Outstanding</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.dealSummaries.map((deal) => {
                        const outstandingPct = deal.totalFees > 0
                          ? Math.round((deal.outstanding / deal.totalFees) * 100)
                          : 0;
                        return (
                          <tr key={deal.dealId}
                            className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
                            onClick={() => navigate(`/deals/${deal.dealId}?tab=fees`)}
                          >
                            <td className="py-2.5 pr-4">
                              <p className="font-medium line-clamp-1">{deal.borrowerName || "—"}</p>
                              {deal.remindersSuppressed && (
                                <span className="text-xs text-muted-foreground">Reminders off</span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 hidden sm:table-cell">
                              <span className="font-mono text-xs text-muted-foreground">{deal.loanNumber ?? "—"}</span>
                            </td>
                            <td className="py-2.5 pr-4 hidden md:table-cell">
                              <Badge variant="outline" className="text-xs capitalize">{deal.productType ?? "—"}</Badge>
                            </td>
                            <td className="py-2.5 pr-4 text-right font-medium">{fmt(deal.totalFees)}</td>
                            <td className="py-2.5 pr-4 text-right text-emerald-600 dark:text-emerald-400">{fmt(deal.collected)}</td>
                            <td className="py-2.5 text-right">
                              <span className={`font-semibold ${
                                deal.outstanding === 0 ? "text-emerald-600 dark:text-emerald-400" :
                                outstandingPct > 50 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"
                              }`}>{fmt(deal.outstanding)}</span>
                              {deal.outstanding > 0 && (
                                <span className="text-xs text-muted-foreground ml-1">({outstandingPct}%)</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* History Tab (Receipt Log) */}
      {activeTab === "history" && (
        <Card>
          <CardHeader className="pb-3">
            {/* Stats bar */}
            {receiptLog.data && receiptLog.data.length > 0 && (() => {
              const totalSent = receiptLog.data.filter(r => r.sent).length;
              const totalFailed = receiptLog.data.filter(r => !r.sent).length;
              const total = receiptLog.data.length;
              const failRate = total > 0 ? Math.round((totalFailed / total) * 100) : 0;
              return (
                <div className="flex gap-3 mb-3">
                  <div className="flex-1 bg-muted/40 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
                    <p className="text-lg font-bold text-foreground">{total}</p>
                  </div>
                  <div className="flex-1 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">Sent</p>
                    <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{totalSent}</p>
                  </div>
                  <div className="flex-1 bg-red-50 dark:bg-red-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-red-600 dark:text-red-400 uppercase tracking-wide">Failed</p>
                    <p className="text-lg font-bold text-red-700 dark:text-red-300">{totalFailed}</p>
                  </div>
                  <div className="flex-1 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-amber-600 dark:text-amber-400 uppercase tracking-wide">Fail Rate</p>
                    <p className="text-lg font-bold text-amber-700 dark:text-amber-300">{failRate}%</p>
                  </div>
                </div>
              );
            })()}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Fee Receipt Log</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Quick-select date presets */}
                {["Last 7d", "Last 30d", "This month"].map(label => {
                  const getRange = label === "Last 7d"
                    ? () => ({ from: subDays(new Date(), 6), to: new Date() })
                    : label === "Last 30d"
                    ? () => ({ from: subDays(new Date(), 29), to: new Date() })
                    : () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) });
                  return (
                    <Button key={label} variant="outline" size="sm" className="h-7 text-xs px-2"
                      onClick={() => {
                        const r = getRange();
                        setReceiptDateFrom(format(r.from, "yyyy-MM-dd"));
                        setReceiptDateTo(format(r.to, "yyyy-MM-dd"));
                      }}>
                      {label}
                    </Button>
                  );
                })}
                <Input
                  placeholder="Search receipts..."
                  value={receiptSearch}
                  onChange={e => setReceiptSearch(e.target.value)}
                  className="h-8 text-sm w-40"
                />
                <select
                  value={receiptStatusFilter}
                  onChange={e => setReceiptStatusFilter(e.target.value)}
                  className="h-8 text-sm border rounded px-2 bg-background"
                >
                  <option value="all">All status</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
                <Input type="date" value={receiptDateFrom} onChange={e => setReceiptDateFrom(e.target.value)} className="h-8 text-sm w-36" />
                <Input type="date" value={receiptDateTo} onChange={e => setReceiptDateTo(e.target.value)} className="h-8 text-sm w-36" />
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5"
                  disabled={!receiptLog.data?.length}
                  onClick={exportReceiptLogCsv}>
                  <Download className="w-3.5 h-3.5" />Export CSV
                </Button>
{receiptSectionHasFilters && (
                  <Button variant="outline" size="sm" onClick={clearReceiptSectionFilters} className="border-dashed h-8 text-xs">
                    Clear section
                  </Button>
                )}
              </div>
            </div>{/* end filter row */}
          </CardHeader>
          <CardContent className="pt-0">
            {receiptLog.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : !receiptLog.data?.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">No receipt records found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Recipient</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Loan #</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Status</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Sent At</th>
                      <th className="pb-2 font-medium text-muted-foreground"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptLog.data.map((row) => (
                      <tr key={row.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2.5 pr-4">
                          <p className="font-medium">{row.recipientName}</p>
                          <p className="text-xs text-muted-foreground">{row.recipientEmail}</p>
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground">{row.loanNumber ?? "—"}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant={row.sent ? "default" : "destructive"} className="text-xs">
                            {row.sent ? "Sent" : "Failed"}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground text-xs">
                          {row.sentAt ? new Date(row.sentAt).toLocaleString() : "—"}
                        </td>
                        <td className="py-2.5">
                          {!row.sent && (
                            <Button size="sm" variant="outline" className="h-6 text-xs px-2"
                              disabled={retryReceiptMutation.isPending}
                              onClick={() => retryReceiptMutation.mutate({ logId: row.id })}>
                              <RefreshCw className="w-3 h-3 mr-1" />Retry
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reminders Tab */}
      {activeTab === "reminders" && (
        <Card>
          <CardHeader className="pb-3">
            {/* Stats bar */}
            {reminderLog.data && reminderLog.data.length > 0 && (() => {
              const totalSent = reminderLog.data.filter(r => r.sent).length;
              const totalFailed = reminderLog.data.filter(r => !r.sent).length;
              const total = reminderLog.data.length;
              const failRate = total > 0 ? Math.round((totalFailed / total) * 100) : 0;
              return (
                <div className="flex gap-3 mb-3">
                  <div className="flex-1 bg-muted/40 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
                    <p className="text-lg font-bold text-foreground">{total}</p>
                  </div>
                  <div className="flex-1 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">Sent</p>
                    <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{totalSent}</p>
                  </div>
                  <div className="flex-1 bg-red-50 dark:bg-red-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-red-600 dark:text-red-400 uppercase tracking-wide">Failed</p>
                    <p className="text-lg font-bold text-red-700 dark:text-red-300">{totalFailed}</p>
                  </div>
                  <div className="flex-1 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
                    <p className="text-[10px] text-amber-600 dark:text-amber-400 uppercase tracking-wide">Fail Rate</p>
                    <p className="text-lg font-bold text-amber-700 dark:text-amber-300">{failRate}%</p>
                  </div>
                </div>
              );
            })()}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Fee Reminder Log</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Quick-select date presets */}
                {["Last 7d", "Last 30d", "This month"].map(label => {
                  const getRange = label === "Last 7d"
                    ? () => ({ from: subDays(new Date(), 6), to: new Date() })
                    : label === "Last 30d"
                    ? () => ({ from: subDays(new Date(), 29), to: new Date() })
                    : () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) });
                  return (
                    <Button key={label} variant="outline" size="sm" className="h-7 text-xs px-2"
                      onClick={() => {
                        const r = getRange();
                        setReminderDateFrom(format(r.from, "yyyy-MM-dd"));
                        setReminderDateTo(format(r.to, "yyyy-MM-dd"));
                      }}>
                      {label}
                    </Button>
                  );
                })}
                <Input
                  placeholder="Search reminders..."
                  value={reminderSearch}
                  onChange={e => setReminderSearch(e.target.value)}
                  className="h-8 text-sm w-40"
                />
                <select
                  value={reminderStatusFilter}
                  onChange={e => setReminderStatusFilter(e.target.value)}
                  className="h-8 text-sm border rounded px-2 bg-background"
                >
                  <option value="all">All status</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
                <Input type="date" value={reminderDateFrom} onChange={e => setReminderDateFrom(e.target.value)} className="h-8 text-sm w-36" />
                <Input type="date" value={reminderDateTo} onChange={e => setReminderDateTo(e.target.value)} className="h-8 text-sm w-36" />
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5"
                  disabled={!reminderLog.data?.length}
                  onClick={exportReminderLogCsv}>
                  <Download className="w-3.5 h-3.5" />Export CSV
                </Button>
{reminderSectionHasFilters && (
                  <Button variant="outline" size="sm" onClick={clearReminderSectionFilters} className="border-dashed h-8 text-xs">
                    Clear section
                  </Button>
                )}
              </div>
            </div>{/* end filter row */}
          </CardHeader>
          <CardContent className="pt-0">
            {reminderLog.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : !reminderLog.data?.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">No reminder records found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Recipient</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Loan #</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Status</th>
                      <th className="pb-2 pr-4 font-medium text-muted-foreground">Sent At</th>
                      <th className="pb-2 font-medium text-muted-foreground"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {reminderLog.data.map((row) => (
                      <tr key={row.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2.5 pr-4">
                          <p className="font-medium">{row.recipientName}</p>
                          <p className="text-xs text-muted-foreground">{row.recipientEmail}</p>
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground">{row.loanNumber ?? "—"}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant={row.sent ? "default" : "destructive"} className="text-xs">
                            {row.sent ? "Sent" : "Failed"}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground text-xs">
                          {row.sentAt ? new Date(row.sentAt).toLocaleString() : "—"}
                        </td>
                        <td className="py-2.5">
                          {!row.sent && (
                            <Button size="sm" variant="outline" className="h-6 text-xs px-2"
                              disabled={retryReminderMutation.isPending}
                              onClick={() => retryReminderMutation.mutate({ logId: row.id })}>
                              <RefreshCw className="w-3 h-3 mr-1" />Retry
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Collection Rate Alert Settings */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <CardTitle className="text-base">Collection Rate Alert</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowAlertSettings(v => !v)}>
              <Settings2 className="w-4 h-4 mr-1.5" />{showAlertSettings ? "Hide" : "Configure"}
            </Button>
          </div>
          {alertConfig.data && (
            <p className="text-xs text-muted-foreground mt-1">
              {alertConfig.data.enabled
                ? <><Bell className="w-3 h-3 inline mr-1" />Alert fires when collection rate drops below <strong>{alertConfig.data.threshold}%</strong></>
                : <><BellOff className="w-3 h-3 inline mr-1" />Alerts are currently disabled</>}
              {alertConfig.data.lastAlertedAt && (
                <> · Last alerted {new Date(alertConfig.data.lastAlertedAt).toLocaleDateString()} at {alertConfig.data.lastAlertedRate}%</>
              )}
            </p>
          )}
        </CardHeader>
        {showAlertSettings && (
          <CardContent className="pt-0">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="alert-threshold" className="text-xs">Alert threshold (%)</Label>
                <Input
                  id="alert-threshold"
                  type="number" min={0} max={100} step={1}
                  value={alertThresholdInput}
                  onChange={(e) => setAlertThresholdInput(e.target.value)}
                  className="w-24 h-8 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs">Alerts enabled</Label>
                <Switch
                  checked={alertConfig.data?.enabled ?? true}
                  onCheckedChange={(v) => {
                    const t = Number(alertThresholdInput);
                    if (!isNaN(t)) setAlertThreshold.mutate({ threshold: t, enabled: v });
                  }}
                />
              </div>
              <Button size="sm" variant="outline"
                disabled={setAlertThreshold.isPending}
                onClick={() => {
                  const t = Number(alertThresholdInput);
                  if (isNaN(t) || t < 0 || t > 100) { toast.error("Enter a number between 0 and 100"); return; }
                  setAlertThreshold.mutate({ threshold: t, enabled: alertConfig.data?.enabled ?? true });
                }}>
                Save threshold
              </Button>
              <Button size="sm" variant="secondary"
                disabled={checkAlert.isPending}
                onClick={() => checkAlert.mutate()}>
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${checkAlert.isPending ? "animate-spin" : ""}`} />
                Check now
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              The owner will receive an in-app notification when the portfolio collection rate drops below the threshold. Alerts are rate-limited to once per 24 hours.
            </p>
          </CardContent>
        )}
      </Card>

      {/* Presets Sheet */}
      <Sheet open={presetPanelOpen} onOpenChange={setPresetPanelOpen}>
        <SheetContent className="w-[420px] sm:w-[480px] flex flex-col">
          <SheetHeader>
            <SheetTitle>Saved Filter Presets</SheetTitle>
          </SheetHeader>

          {/* Save current filters */}
          <div className="flex gap-2 mt-4">
            <Input
              placeholder="Preset name..."
              value={presetNameInput}
              onChange={e => setPresetNameInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") savePreset(); }}
              className="h-8 text-sm flex-1"
            />
            <Button size="sm" onClick={savePreset} className="gap-1.5">
              <Plus className="w-4 h-4" />
              Save
            </Button>
          </div>

          {/* Sort toggle */}
          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-muted-foreground">
              {sortedPresets.length} preset{sortedPresets.length !== 1 ? "s" : ""}
            </span>
            <button
              onClick={() => setSortByUsage(v => !v)}
              className={`text-xs px-2 py-1 rounded border transition-colors ${
                sortByUsage
                  ? "bg-primary/10 text-primary border-primary/30"
                  : "text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {sortByUsage ? "Most used" : "Sort: manual"}
            </button>
          </div>

          {/* Preset list */}
          <div className="flex-1 overflow-y-auto mt-3 space-y-2">
            {sortedPresets.length === 0 ? (
              <div className="text-center py-12">
                <BookmarkCheck className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-40" />
                <p className="text-sm text-muted-foreground">No presets saved yet</p>
                <p className="text-xs text-muted-foreground mt-1">Save your current filters above</p>
              </div>
            ) : (
              sortedPresets.map(preset => (
                <div
                  key={preset.id}
                  draggable
                  onDragStart={() => handleDragStart(preset.id)}
                  onDragOver={(e) => handleDragOver(e, preset.id)}
                  onDrop={() => handleDrop(preset.id)}
                  onDragEnd={handleDragEnd}
                  className={`rounded-lg border p-3 transition-colors cursor-grab ${
                    dragOverId === preset.id
                      ? "border-primary/60 bg-primary/5"
                      : "border-border hover:bg-muted/30"
                  }`}
                >
                  {/* Preset header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {preset.labelColor && (
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: preset.labelColor }}
                        />
                      )}
                      {preset.pinned && <Pin className="w-3 h-3 text-primary flex-shrink-0" />}
                      {renamingPresetId === preset.id ? (
                        <Input
                          autoFocus
                          value={renameValue}
                          onChange={e => setRenameValue(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter") commitRename(preset.id);
                            if (e.key === "Escape") setRenamingPresetId(null);
                          }}
                          onBlur={() => commitRename(preset.id)}
                          className="h-6 text-sm py-0"
                        />
                      ) : (
                        <span className="font-medium text-sm truncate">{preset.name}</span>
                      )}
                      {(preset.useCount ?? 0) > 0 && (
                        <span className="text-xs text-muted-foreground ml-1">{preset.useCount}×</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {/* Colour picker */}
                      <Popover>
                        <PopoverTrigger asChild>
                          <button
                            className="w-5 h-5 rounded-full border border-border hover:border-primary transition-colors"
                            style={{ backgroundColor: preset.labelColor ?? "transparent" }}
                          />
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-2">
                          <div className="flex gap-1">
                            {PRESET_COLOURS.map(c => (
                              <button
                                key={c.value}
                                title={c.label}
                                onClick={() => setPresetLabelColor(preset.id, c.value)}
                                className="w-5 h-5 rounded-full border-2 transition-all hover:scale-110"
                                style={{
                                  backgroundColor: c.value,
                                  borderColor: preset.labelColor === c.value ? "#000" : "transparent",
                                }}
                              />
                            ))}
                            <button
                              onClick={() => setPresetLabelColor(preset.id, "")}
                              className="w-5 h-5 rounded-full border border-dashed border-muted-foreground text-xs flex items-center justify-center"
                              title="Remove colour"
                            >×</button>
                          </div>
                        </PopoverContent>
                      </Popover>
                      {/* Rename */}
                      <TooltipProvider delayDuration={300}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button onClick={() => startRename(preset)} className="p-1 rounded hover:bg-muted transition-colors">
                              <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>Rename preset</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      {/* Pin */}
                      <TooltipProvider delayDuration={300}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button onClick={() => togglePin(preset.id)} className="p-1 rounded hover:bg-muted transition-colors">
                              {preset.pinned
                                ? <PinOff className="w-3.5 h-3.5 text-primary" />
                                : <Pin className="w-3.5 h-3.5 text-muted-foreground" />}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>{preset.pinned ? "Unpin preset" : "Pin to top"}</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      {/* Delete */}
                      <button
                        onClick={() => deletePreset(preset.id)}
                        className="p-1 rounded hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" />
                      </button>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="mt-1.5">
                    {editingDescId === preset.id ? (
                      <textarea
                        autoFocus
                        value={descValue}
                        onChange={e => setDescValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            commitDesc(preset.id, descValue);
                          }
                          if (e.key === "Escape") setEditingDescId(null);
                        }}
                        onBlur={() => commitDesc(preset.id, descValue)}
                        maxLength={200}
                        placeholder="e.g. Q1 overdue receipts with failed status"
                        className="w-full text-xs border rounded p-1.5 bg-background resize-none h-16"
                      />
                    ) : preset.description ? (
                      <p className="text-xs text-muted-foreground italic">{preset.description}</p>
                    ) : null}
                    <button
                      onClick={() => startEditDesc(preset)}
                      className="text-xs text-muted-foreground hover:text-foreground mt-0.5"
                    >
                      {preset.description ? "Edit note" : "+ Note"}
                    </button>
                    {editingDescId === preset.id && (
                      <button
                        onClick={() => { setDescValue(preset.description ?? ""); setEditingDescId(null); }}
                        className="text-xs text-muted-foreground hover:text-foreground ml-2"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  {/* Last used */}
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Last used: {preset.lastUsedAt ? relativeTime(preset.lastUsedAt) : "Never used"}
                  </p>

                  {/* Apply buttons */}
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" variant="outline" className="h-7 text-xs flex-1"
                      onClick={() => applyPresetFilters(preset)}>
                      Apply &amp; Close
                    </Button>
                    <TooltipProvider delayDuration={300}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-7 text-xs flex-1"
                            onClick={() => applyPresetFiltersAndStay(preset)}>
                            Apply &amp; Stay
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Apply preset and keep panel open</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Sheet footer */}
          <SheetFooter className="flex gap-2 pt-4 border-t">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportPresets}
            />
            <Button size="sm" variant="outline" className="gap-1.5 flex-1"
              onClick={exportPresetsAsJson}
              disabled={savedPresets.length === 0}>
              <Download className="w-4 h-4" />
              Export JSON
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 flex-1"
              onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-4 h-4" />
              Import JSON
            </Button>
          </SheetFooter>
          {importError && (
            <p className="text-xs text-destructive mt-2">{importError}</p>
          )}
        </SheetContent>
      </Sheet>

      {/* Conflict resolution dialog */}
      <Dialog open={conflictDialogOpen} onOpenChange={setConflictDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preset Name Conflict</DialogTitle>
          </DialogHeader>
          {importConflicts.length > 0 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Conflict {currentConflictIdx + 1} of {importConflicts.length}
              </p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="border rounded p-3">
                  <p className="font-medium text-xs text-muted-foreground mb-1">Existing</p>
                  <p className="font-medium">{importConflicts[currentConflictIdx]?.existing.name}</p>
                </div>
                <div className="border rounded p-3">
                  <p className="font-medium text-xs text-muted-foreground mb-1">Incoming</p>
                  <p className="font-medium">{importConflicts[currentConflictIdx]?.incoming.name}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Both presets share the same ID but have different names. How would you like to resolve this?
              </p>
            </div>
          )}
          <DialogFooter className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => resolveConflict("keep")}>
              KEEP existing
            </Button>
            <Button size="sm" variant="outline" onClick={() => resolveConflict("replace")}>
              REPLACE with imported
            </Button>
            <Button size="sm" variant="default" onClick={() => resolveConflict("both")}>
              BOTH (rename imported)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      {data && (
        <p className="text-xs text-muted-foreground text-right print:hidden">
          {appliedStart} – {appliedEnd}
          {" · "}{data.feeCount} fee item{data.feeCount !== 1 ? "s" : ""} across {data.dealSummaries.length} deal{data.dealSummaries.length !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
