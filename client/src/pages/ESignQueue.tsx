import { useState, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { toast } from "sonner";
import {
  FileSignature,
  Search,
  RefreshCw,
  MoreHorizontal,
  ExternalLink,
  XCircle,
  RotateCcw,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Users,
  Send,
  Square,
  CheckSquare,
  History,
  Bot,
  User,
  XOctagon,
  Bell,
  BellOff,
  Moon,
  Download,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

type StatusFilter = "all" | "sent" | "delivered" | "completed" | "declined" | "voided";
type AgeFilter = "all" | "overdue" | "mid" | "fresh";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "delivered", label: "Delivered" },
  { value: "completed", label: "Completed" },
  { value: "declined", label: "Declined" },
  { value: "voided", label: "Voided" },
];

const AGE_FILTERS: { value: AgeFilter; label: string; color: string; activeColor: string }[] = [
  {
    value: "all",
    label: "Any Age",
    color: "border-border text-muted-foreground hover:border-slate-400 hover:text-slate-600",
    activeColor: "bg-slate-700 text-white border-slate-700",
  },
  {
    value: "overdue",
    label: "Overdue",
    color: "border-border text-muted-foreground hover:border-red-400 hover:text-red-600",
    activeColor: "bg-red-600 text-white border-red-600",
  },
  {
    value: "mid",
    label: "3–7 days",
    color: "border-border text-muted-foreground hover:border-amber-400 hover:text-amber-600",
    activeColor: "bg-amber-500 text-white border-amber-500",
  },
  {
    value: "fresh",
    label: "< 3 days",
    color: "border-border text-muted-foreground hover:border-emerald-400 hover:text-emerald-600",
    activeColor: "bg-emerald-600 text-white border-emerald-600",
  },
];

function statusBadge(status: string, isOverdue: boolean) {
  if (isOverdue && (status === "sent" || status === "delivered")) {
    return (
      <Badge className="bg-red-100 text-red-700 border-red-200 gap-1"><AlertTriangle className="w-3 h-3" />
        Overdue
      </Badge>
    );
  }
  switch (status) {
    case "sent":
      return <Badge className="bg-blue-100 text-blue-700 border-blue-200">Sent</Badge>;
    case "delivered":
      return <Badge className="bg-violet-100 text-violet-700 border-violet-200">Delivered</Badge>;
    case "completed":
      return (
        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Completed
        </Badge>
      );
    case "declined":
      return <Badge className="bg-red-100 text-red-700 border-red-200">Declined</Badge>;
    case "voided":
      return <Badge className="bg-gray-100 text-gray-600 border-gray-200">Voided</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function signerProgress(pending: number, total: number) {
  if (total === 0) return null;
  const signed = total - pending;
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} className={`w-2 h-2 rounded-full ${i < signed ? "bg-emerald-500" : "bg-gray-300"}`} />
        ))}
      </div>
      <span className="text-xs text-muted-foreground">{signed}/{total}</span>
    </div>
  );
}

// ─── Reminder Log Panel ───────────────────────────────────────────────────────
function ReminderLogPanel({
  envelopeId,
  subject,
  open,
  onClose,
}: {
  envelopeId: number | null;
  subject: string;
  open: boolean;
  onClose: () => void;
}) {
  const [viewMode, setViewMode] = useState<"list" | "timeline">("list");
  const [logSearch, setLogSearch] = useState("");
  const [logDateFrom, setLogDateFrom] = useState("");
  const [logDateTo, setLogDateTo] = useState("");
  const { data: logs, isLoading } = trpc.esign.getESignReminderLog.useQuery(
    { envelopeId: envelopeId! },
    { enabled: open && envelopeId != null }
  );
  const filteredLogs = (logs ?? []).filter((log) => {
    const searchLower = logSearch.toLowerCase();
    if (searchLower) {
      const actorMatch = (log.actorName ?? "").toLowerCase().includes(searchLower);
      const subjectMatch = (log.errorMessage ?? "").toLowerCase().includes(searchLower);
      if (!actorMatch && !subjectMatch) return false;
    }
    if (logDateFrom) {
      const logDate = new Date(log.createdAt).toISOString().slice(0, 10);
      if (logDate < logDateFrom) return false;
    }
    if (logDateTo) {
      const logDate = new Date(log.createdAt).toISOString().slice(0, 10);
      if (logDate > logDateTo) return false;
    }
    return true;
  });
  // CSV export uses the same filters as the current view
  const { refetch: fetchCsv, isFetching: csvFetching } = trpc.esign.getESignReminderLogCsv.useQuery(
    {
      envelopeId: envelopeId!,
      actorSearch: logSearch || undefined,
      dateFrom: logDateFrom || undefined,
      dateTo: logDateTo || undefined,
    },
    { enabled: false }
  );
  const handleDownloadCsv = async () => {
    const result = await fetchCsv();
    const csv = result.data?.csv;
    if (!csv) return;
    const filteredCount = result.data?.filteredCount ?? 0;
    const totalCount = result.data?.totalCount ?? 0;
    const isFiltered = filteredCount !== totalCount;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix = isFiltered ? `-filtered-${filteredCount}of${totalCount}` : "";
    a.download = `reminder-log-${envelopeId}${suffix}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-[400px] sm:w-[480px] overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-start justify-between gap-2">
            <div>
              <SheetTitle className="flex items-center gap-2 text-base">
                <History className="w-4 h-4 text-violet-600" />
                Reminder History
              </SheetTitle>
              <SheetDescription className="text-xs truncate mt-1">{subject}</SheetDescription>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {/* View toggle */}
              {logs && logs.length > 0 && (
                <div className="flex rounded-md border overflow-hidden">
                  <button
                    onClick={() => setViewMode("list")}
                    className={`px-2 py-1 text-xs ${viewMode === "list" ? "bg-violet-600 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}
                    title="List view"
                  >
                    List
                  </button>
                  <button
                    onClick={() => setViewMode("timeline")}
                    className={`px-2 py-1 text-xs ${viewMode === "timeline" ? "bg-violet-600 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}
                    title="Timeline view"
                  >
                    Timeline
                  </button>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadCsv}
                disabled={csvFetching || isLoading || !logs || logs.length === 0}
                className="gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                {csvFetching ? "Exporting…" : "CSV"}
              </Button>
            </div>
          </div>
        </SheetHeader>
        <>

        {viewMode === "list" && <div className="pt-4 space-y-3">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 bg-muted rounded-lg animate-pulse" />
            ))
          ) : !logs || logs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No reminders sent yet</p>
              <p className="text-xs mt-1">Reminders will appear here after you send them.</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Search className="w-6 h-6 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No matching entries</p>
              <p className="text-xs mt-1">Try adjusting your search or date filter.</p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const ts = new Date(log.createdAt);
              const dateStr = ts.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
              const timeStr = ts.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
              return (
                (() => {
                  const isSnoozeEvent = log.errorMessage?.startsWith("[SNOOZED]");
                  // Parse snooze reason from errorMessage: "[SNOOZED] Nd — reason" or "[SNOOZED] Nd"
                  let snoozeDuration = "";
                  let snoozeReason = "";
                  if (isSnoozeEvent && log.errorMessage) {
                    const match = log.errorMessage.match(/\[SNOOZED\] (\d+d)(?:\s*—\s*(.+))?/);
                    if (match) { snoozeDuration = match[1]; snoozeReason = match[2] ?? ""; }
                  }
                  const borderClass = isSnoozeEvent
                    ? "border-amber-100 bg-amber-50/50"
                    : log.success
                      ? "border-emerald-100 bg-emerald-50/50"
                      : "border-red-100 bg-red-50/50";
                  return (
                    <div key={log.id} className={`rounded-lg border p-3 ${borderClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {isSnoozeEvent ? (
                            <BellOff className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                          ) : log.triggeredBy === "auto" ? (
                            <Bot className="w-3.5 h-3.5 text-violet-500 flex-shrink-0 mt-0.5" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="text-xs font-medium text-foreground">
                              {isSnoozeEvent
                                ? (log.actorName ?? "Lender")
                                : log.triggeredBy === "auto"
                                  ? "Auto-scheduler"
                                  : (log.actorName ?? "Lender")}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {isSnoozeEvent
                                ? `Snoozed reminders${snoozeDuration ? ` for ${snoozeDuration}` : ""}`
                                : log.triggeredBy === "auto"
                                  ? "Automated reminder"
                                  : "Manual reminder"}
                              {!isSnoozeEvent && (log.recipientCount ?? 0) > 0 && ` · ${log.recipientCount} recipient${log.recipientCount !== 1 ? "s" : ""}`}
                            </p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          {isSnoozeEvent ? (
                            <BellOff className="w-4 h-4 text-amber-400 ml-auto" />
                          ) : log.success ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 ml-auto" />
                          ) : (
                            <XOctagon className="w-4 h-4 text-red-500 ml-auto" />
                          )}
                          <p className="text-xs text-muted-foreground mt-1">{dateStr}</p>
                          <p className="text-xs text-muted-foreground">{timeStr}</p>
                        </div>
                      </div>
                      {isSnoozeEvent && snoozeReason && (
                        <p className="text-xs text-amber-700 mt-2 pl-5 border-t border-amber-100 pt-2 italic">
                          "{snoozeReason}"
                        </p>
                      )}
                      {!isSnoozeEvent && !log.success && log.errorMessage && (
                        <p className="text-xs text-red-600 mt-2 pl-5 border-t border-red-100 pt-2">{log.errorMessage}</p>
                      )}
                    </div>
                  );
                })()
              );
            })
          )}
        </div>}
        {/* Timeline view */}
        {viewMode === "timeline" && logs && logs.length > 0 && (
          <div className="pt-4 px-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">Reminder Timeline</p>
            <div className="relative pl-5">
              <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />
              {[...logs].reverse().map((log) => {
                const ts = new Date(log.createdAt);
                const isSnooze = log.errorMessage?.startsWith("[SNOOZED]");
                const dotColor = isSnooze
                  ? "bg-amber-400 border-amber-200"
                  : log.success
                    ? "bg-emerald-400 border-emerald-200"
                    : "bg-red-400 border-red-200";
                const label = isSnooze ? "Snoozed" : log.triggeredBy === "auto" ? "Auto" : "Manual";
                const labelColor = isSnooze ? "text-amber-700" : log.triggeredBy === "auto" ? "text-violet-700" : "text-blue-700";
                return (
                  <div key={log.id} className="relative flex items-start gap-3 pb-4">
                    <div className={`absolute -left-3 w-3 h-3 rounded-full border-2 ${dotColor} flex-shrink-0 mt-0.5`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-semibold ${labelColor}`}>{label}</span>
                        <span className="text-xs text-muted-foreground">
                          {ts.toLocaleDateString(undefined, { month: "short", day: "numeric" })} {ts.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {isSnooze
                          ? log.errorMessage?.replace("[SNOOZED] ", "")
                          : log.success
                            ? `Sent to ${log.recipientCount ?? 0} recipient${(log.recipientCount ?? 0) !== 1 ? "s" : ""}`
                            : (log.errorMessage ?? "Failed")}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </>
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ESignQueue() {
  const helpTemplate = useHelpTemplate('default');
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [ageFilter, setAgeFilter] = useState<AgeFilter>("all");
  const [sortBy, setSortBy] = useState<"default" | "reminderCount">("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [voidDialogOpen, setVoidDialogOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<{ id: number; subject: string } | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [overrideRateLimit, setOverrideRateLimit] = useState(false);
  // Reminder log panel
  const [logPanelEnvelope, setLogPanelEnvelope] = useState<{ id: number; subject: string } | null>(null);
  // Snooze dialog
  const [snoozeTarget, setSnoozeTarget] = useState<{ id: number; subject: string } | null>(null);
  const [snoozeDays, setSnoozeDays] = useState(7);
  const [snoozeReason, setSnoozeReason] = useState("");
  // Bulk snooze dialog
  const [bulkSnoozeOpen, setBulkSnoozeOpen] = useState(false);
  const [bulkSnoozeDays, setBulkSnoozeDays] = useState(7);
  const [bulkSnoozeReason, setBulkSnoozeReason] = useState("");
  const [clearSnoozeConfirmOpen, setClearSnoozeConfirmOpen] = useState(false);
  // Reminder filter from URL (set by Dashboard widget tiles)
  const [reminderFilter, setReminderFilter] = useState<"all" | "manual" | "auto" | null>(null);
  // Focused envelope from URL (deep-link from Reminder Analytics)
  const [focusedEnvelopeId, setFocusedEnvelopeId] = useState<number | null>(null);
  // Read ?reminderFilter= and ?envelopeId= from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rf = params.get("reminderFilter");
    if (rf === "all" || rf === "manual" || rf === "auto") {
      setReminderFilter(rf);
    }
    const eid = params.get("envelopeId");
    if (eid && !isNaN(Number(eid))) {
      setFocusedEnvelopeId(Number(eid));
    }
  }, []);

  // Debounce search
  const handleSearchChange = (val: string) => {
    setSearch(val);
    clearTimeout((window as any).__esignSearchTimer);
    (window as any).__esignSearchTimer = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(1);
    }, 350);
  };

  // Map age filter to server-side minDaysOld
  const minDaysOldParam = ageFilter === "overdue" ? 7 : ageFilter === "mid" ? 3 : undefined;

  const utils = trpc.useUtils();

  const { data, isLoading, refetch } = trpc.dashboard.getESignQueue.useQuery(
    { status: statusFilter, search: debouncedSearch, page, pageSize: 50, minDaysOld: minDaysOldParam },
    { refetchOnWindowFocus: false }
  );
  // Scroll focused envelope into view once data loads
  useEffect(() => {
    if (!focusedEnvelopeId || !data?.items) return;
    const el = document.getElementById(`esign-row-${focusedEnvelopeId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedEnvelopeId, data?.items]);

  const syncMutation = trpc.esign.sync.useMutation({
    onSuccess: () => {
      toast.success("Envelope synced");
      utils.dashboard.getESignQueue.invalidate();
      utils.dashboard.getPendingSignaturesCount.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const voidMutation = trpc.esign.void.useMutation({
    onSuccess: () => {
      toast.success("Envelope voided");
      setVoidDialogOpen(false);
      setVoidTarget(null);
      setVoidReason("");
      utils.dashboard.getESignQueue.invalidate();
      utils.dashboard.getPendingSignaturesCount.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkResendMutation = trpc.esign.bulkResendReminder.useMutation({
    onSuccess: (result) => {
      const rateLimited = result.results.filter((r: { rateLimited?: boolean }) => r.rateLimited).length;
      const realFailed = result.failed - rateLimited;
      if (result.succeeded > 0) {
        toast.success(`${result.succeeded} reminder${result.succeeded !== 1 ? "s" : ""} sent successfully`);
      }
      if (rateLimited > 0) {
        toast.warning(`${rateLimited} envelope${rateLimited !== 1 ? "s" : ""} skipped — reminder sent too recently`);
      }
      if (realFailed > 0) {
        toast.error(`${realFailed} reminder${realFailed !== 1 ? "s" : ""} failed to send`);
      }
      setSelectedIds(new Set());
      utils.dashboard.getESignQueue.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkSnoozeMutation = trpc.esign.bulkSnoozeEnvelopes.useMutation({
    onSuccess: (result) => {
      toast.success(`Snoozed ${result.succeeded} envelope${result.succeeded !== 1 ? "s" : ""}`);
      if (result.failed > 0) toast.warning(`${result.failed} could not be snoozed`);
      setBulkSnoozeOpen(false);
      setBulkSnoozeReason("");
      setSelectedIds(new Set());
      utils.dashboard.getESignQueue.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const bulkClearSnoozeMutation = trpc.esign.bulkClearSnooze.useMutation({
    onSuccess: (result) => {
      toast.success(`Cleared snooze for ${result.succeeded} envelope${result.succeeded !== 1 ? "s" : ""}`);
      utils.dashboard.getESignQueue.invalidate();
      setSelectedIds(new Set());
    },
    onError: () => toast.error("Failed to clear snooze"),
  });
  const snoozeMutation = trpc.esign.snoozeEnvelope.useMutation({
    onSuccess: (result) => {
      const until = new Date(result.snoozedUntil).toLocaleDateString();
      toast.success(`Auto-reminders snoozed until ${until}`);
      setSnoozeTarget(null);
      setSnoozeDays(7);
      setSnoozeReason("");
      utils.dashboard.getESignQueue.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const clearSnoozeMutation = trpc.esign.clearSnooze.useMutation({
    onSuccess: () => {
      toast.success("Snooze cleared — auto-reminders resumed");
      utils.dashboard.getESignQueue.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const resendEscalationMutation = trpc.esign.resendEscalationEmail.useMutation({
    onSuccess: (data) => {
      toast.success(`Final notice re-sent to ${data.sentTo}`);
      utils.dashboard.getESignQueue.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const allItems = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Client-side age filter for "fresh" (< 3 days) and "mid" upper bound (< 7d)
  const items = useMemo(() => {
    let filtered = allItems;
    if (ageFilter === "fresh") filtered = allItems.filter(i => i.daysSinceSent < 3);
    else if (ageFilter === "mid") filtered = allItems.filter(i => i.daysSinceSent >= 3 && i.daysSinceSent < 7);
    if (sortBy === "reminderCount") {
      filtered = [...filtered].sort((a, b) => {
        const aCount = (a as any).reminderCount ?? 0;
        const bCount = (b as any).reminderCount ?? 0;
        return sortDir === "desc" ? bCount - aCount : aCount - bCount;
      });
    }
    return filtered;
  }, [allItems, ageFilter, sortBy, sortDir]);
  // Apply reminderFilter (from Dashboard drill-down) — filters to envelopes with reminders sent today
  // The banner is shown when reminderFilter is active; items are not further filtered
  // since per-item reminder metadata is not in the queue response
  const reminderFilteredItems = useMemo(() => items, [items]);

  // Summary stats
  const pendingCount = useMemo(() => items.filter(i => i.status === "sent" || i.status === "delivered").length, [items]);
  const pendingItems = useMemo(() => items.filter(i => i.status === "sent" || i.status === "delivered"), [items]);
  const allPendingSelected = pendingItems.length > 0 && pendingItems.every(i => selectedIds.has(i.id));
  const overdueCount = useMemo(() => items.filter(i => i.isOverdue).length, [items]);

  const toggleSelectAll = () => {
    if (allPendingSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pendingItems.map(i => i.id)));
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <TooltipProvider>
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center">
              <FileSignature className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-2xl font-bold tracking-tight">E-Sign Queue</h1>
                <PageHelpButton />
              </div>
              <p className="text-sm text-muted-foreground">All signature envelopes across deals</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Total</p>
            <p className="text-2xl font-bold mt-1">{total}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Pending</p>
            <p className="text-2xl font-bold mt-1 text-blue-600">{pendingCount}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Overdue (&gt;7d)</p>
            <p className="text-2xl font-bold mt-1 text-red-600">{overdueCount}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Page</p>
            <p className="text-2xl font-bold mt-1">{page} / {totalPages}</p>
          </div>
        </div>

        {/* Filters row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by subject…"
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>
          {/* Status filter chips */}
          <div className="flex gap-1.5 flex-wrap">
            {STATUS_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => { setStatusFilter(f.value); setPage(1); }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === f.value
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-background text-muted-foreground border-border hover:border-violet-400 hover:text-violet-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reminder filter banner (from Dashboard drill-down) */}
        {reminderFilter && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-50 border border-violet-200 text-sm text-violet-800">
            <Bell className="w-4 h-4 text-violet-500 shrink-0" />
            <span className="flex-1">
              Showing envelopes filtered by <strong>{reminderFilter === "all" ? "all reminders" : reminderFilter === "manual" ? "manual reminders" : "auto reminders"}</strong> sent today.
            </span>
            <button
              className="text-xs text-violet-600 hover:text-violet-900 underline shrink-0"
              onClick={() => { setReminderFilter(null); navigate("/esign-queue"); }}
            >
              Clear filter
            </button>
          </div>
        )}
        {/* Age filter chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground font-medium shrink-0">Age:</span>
          {AGE_FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => { setAgeFilter(f.value); setPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                ageFilter === f.value ? f.activeColor : `bg-background ${f.color}`
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-violet-50 border border-violet-200">
            <span className="text-sm font-medium text-violet-700">{selectedIds.size} selected</span>
            <Button
              size="sm"
              className="bg-violet-600 hover:bg-violet-700 text-white gap-1.5"
              onClick={() => bulkResendMutation.mutate({ envelopeIds: Array.from(selectedIds), overrideRateLimit: overrideRateLimit || undefined })}
              disabled={bulkResendMutation.isPending}
            >
              <Send className="w-3.5 h-3.5" />
              {bulkResendMutation.isPending ? "Sending…" : "Resend Reminder"}
            </Button>
            {isAdmin && (
              <label className="flex items-center gap-1.5 text-xs text-violet-700 cursor-pointer select-none ml-2">
                <input
                  type="checkbox"
                  checked={overrideRateLimit}
                  onChange={(e) => setOverrideRateLimit(e.target.checked)}
                  className="w-3.5 h-3.5 accent-violet-600"
                />
                Override rate limit
              </label>
            )}
            <Button
              size="sm"
              variant="outline"
              className="border-violet-300 text-violet-700 hover:bg-violet-100 gap-1.5"
              onClick={() => setBulkSnoozeOpen(true)}
              disabled={bulkSnoozeMutation.isPending}
            >
              <Moon className="w-3.5 h-3.5" />
              Snooze
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 text-amber-700 hover:bg-amber-50 gap-1.5"
              onClick={() => setClearSnoozeConfirmOpen(true)}
              disabled={bulkClearSnoozeMutation.isPending}
            >
              <BellOff className="w-3.5 h-3.5" />
              {bulkClearSnoozeMutation.isPending ? "Clearing…" : "Clear Snooze"}
            </Button>
            <button
              className="text-xs text-violet-500 hover:text-violet-700 ml-auto"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear selection
            </button>
          </div>
        )}

        {/* Table */}
        <div className="rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="w-10">
                  <button onClick={toggleSelectAll} className="flex items-center justify-center w-4 h-4">
                    {allPendingSelected
                      ? <CheckSquare className="w-4 h-4 text-violet-600" />
                      : <Square className="w-4 h-4 text-muted-foreground" />}
                  </button>
                </TableHead>
                <TableHead className="w-[260px]">Subject</TableHead>
                <TableHead>Deal / Borrower</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Signers</TableHead>
                <TableHead>
                  <button
                    className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => {
                      if (sortBy === "reminderCount") {
                        setSortDir(d => d === "desc" ? "asc" : "desc");
                      } else {
                        setSortBy("reminderCount");
                        setSortDir("desc");
                      }
                    }}
                    title="Sort by reminder count"
                  >
                    Reminders
                    {sortBy === "reminderCount"
                      ? (sortDir === "desc"
                          ? <span className="text-violet-500">&#8595;</span>
                          : <span className="text-violet-500">&#8593;</span>)
                      : <span className="opacity-30">&#8597;</span>}
                  </button>
                </TableHead>
                <TableHead>Age</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">
                    <FileSignature className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No envelopes found</p>
                  </TableCell>
                </TableRow>
              ) : (
                items.map(item => (
                  <TableRow
                    key={item.id}
                    id={`esign-row-${item.id}`}
                    className={`hover:bg-muted/30 ${selectedIds.has(item.id) ? "bg-violet-50/50" : ""} ${focusedEnvelopeId === item.id ? "ring-2 ring-inset ring-violet-400 bg-violet-50/60" : ""}`}
                  >
                    <TableCell className="w-10">
                      {(item.status === "sent" || item.status === "delivered") && (
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={() => toggleSelect(item.id)}
                          aria-label="Select envelope"
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-sm leading-snug line-clamp-2">{item.subject}</div>
                      {item.loanNumber && (
                        <div className="text-xs text-muted-foreground mt-0.5">#{item.loanNumber}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.borrowerName ? (
                        <div>
                          <div className="text-sm font-medium">{item.borrowerName}</div>
                          {item.dealStage && (
                            <div className="text-xs text-muted-foreground capitalize">
                              {item.dealStage.replace(/_/g, " ")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {statusBadge(item.status, item.isOverdue)}
                        {item.isSnoozed && (
                          <Badge className="bg-violet-50 text-violet-700 border-violet-200 gap-1 text-[10px] px-1.5 py-0">
                            <Moon className="w-2.5 h-2.5" />
                            Snoozed
                          </Badge>
                        )}
                        {item.escalationSentAt && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge className="bg-orange-100 text-orange-700 border-orange-200 gap-1 text-[10px] px-1.5 py-0 cursor-default">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Final Notice Sent
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              Final notice sent {new Date(item.escalationSentAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="cursor-default">
                            {signerProgress(item.pendingSigners, item.totalSigners)}
                            {item.pendingSignerNames.length > 0 && (
                              <div className="flex items-center gap-1 mt-1">
                                <Users className="w-3 h-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                                  {item.pendingSignerNames.slice(0, 2).join(", ")}
                                  {item.pendingSignerNames.length > 2 && ` +${item.pendingSignerNames.length - 2}`}
                                </span>
                              </div>
                            )}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[220px]">
                          <div className="space-y-1">
                            {item.allSignerNames.map((s, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs">
                                {s.status === "signed" || s.status === "completed"
                                  ? <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                                  : <Clock className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                                <span>{s.name}</span>
                              </div>
                            ))}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const count = (item as any).reminderCount ?? 0;
                        if (count === 0) return <span className="text-xs text-muted-foreground">—</span>;
                        return (
                          <span className={`text-xs font-medium ${count >= 3 ? "text-orange-600" : "text-muted-foreground"}`}>
                            {count} sent
                          </span>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className={
                          item.isOverdue
                            ? "text-red-600 font-medium"
                            : item.daysSinceSent >= 3
                            ? "text-amber-600 font-medium"
                            : "text-muted-foreground"
                        }>
                          {item.daysSinceSent === 0 ? "Today" : `${item.daysSinceSent}d`}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => setLogPanelEnvelope({ id: item.id, subject: item.subject })}
                          >
                            <History className="w-4 h-4 mr-2" />
                            Reminder History
                          </DropdownMenuItem>
                          {item.dealId && (
                            <DropdownMenuItem onClick={() => navigate(`/deals/${item.dealId}`)}>
                              <ExternalLink className="w-4 h-4 mr-2" />
                              View Deal
                            </DropdownMenuItem>
                          )}
                          {(item.status === "sent" || item.status === "delivered") && (
                            <DropdownMenuItem
                              onClick={() => syncMutation.mutate({ envelopeId: item.id })}
                              disabled={syncMutation.isPending}
                            >
                              <RotateCcw className="w-4 h-4 mr-2" />
                              Sync Status
                            </DropdownMenuItem>
                          )}
                          {(item.status === "sent" || item.status === "delivered") && (
                            <DropdownMenuItem
                              className="text-red-600 focus:text-red-600"
                              onClick={() => {
                                setVoidTarget({ id: item.id, subject: item.subject });
                                setVoidDialogOpen(true);
                              }}
                            >
                              <XCircle className="w-4 h-4 mr-2" />
                              Void Envelope
                            </DropdownMenuItem>
                          )}
                          {(item.status === "sent" || item.status === "delivered") && !item.isSnoozed && (
                            <DropdownMenuItem
                              onClick={() => {
                                setSnoozeTarget({ id: item.id, subject: item.subject });
                                setSnoozeDays(7);
                              }}
                            >
                              <Moon className="w-4 h-4 mr-2 text-violet-500" />
                              Snooze Reminders
                            </DropdownMenuItem>
                          )}
                          {(item.status === "sent" || item.status === "delivered") && item.isSnoozed && (
                            <DropdownMenuItem
                              onClick={() => clearSnoozeMutation.mutate({ envelopeId: item.id })}
                              disabled={clearSnoozeMutation.isPending}
                            >
                              <BellOff className="w-4 h-4 mr-2 text-amber-500" />
                              Clear Snooze
                            </DropdownMenuItem>
                          )}
                          {(item.status === "sent" || item.status === "delivered") && item.escalationSentAt && (
                            <DropdownMenuItem
                              onClick={() => resendEscalationMutation.mutate({ envelopeId: item.id })}
                              disabled={resendEscalationMutation.isPending}
                              className="text-orange-600 focus:text-orange-600"
                            >
                              <AlertTriangle className="w-4 h-4 mr-2 text-orange-500" />
                              Re-send Final Notice
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Void confirmation dialog */}
      <Dialog open={voidDialogOpen} onOpenChange={setVoidDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void Envelope</DialogTitle>
            <DialogDescription>
              This will cancel the envelope <strong>"{voidTarget?.subject}"</strong> and notify all signers.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">Reason (optional)</label>
            <Input
              placeholder="e.g. Document updated, please re-sign"
              value={voidReason}
              onChange={e => setVoidReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoidDialogOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() =>
                voidTarget &&
                voidMutation.mutate({ envelopeId: voidTarget.id, reason: voidReason || "Voided by lender" })
              }
              disabled={voidMutation.isPending}
            >
              {voidMutation.isPending ? "Voiding…" : "Void Envelope"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Snooze Dialog */}
      <Dialog open={bulkSnoozeOpen} onOpenChange={(o) => { if (!o) { setBulkSnoozeOpen(false); setBulkSnoozeReason(""); } }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-amber-500" />
              Snooze {selectedIds.size} Envelope{selectedIds.size !== 1 ? "s" : ""}
            </DialogTitle>
            <DialogDescription>Auto-reminders will be paused until the snooze period expires.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Snooze Duration (days)</label>
              <Input type="number" min={1} max={90} value={bulkSnoozeDays} onChange={(e) => setBulkSnoozeDays(Math.max(1, Math.min(90, Number(e.target.value))))} />
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {[3, 7, 14, 30].map((d) => (
                  <button key={d} onClick={() => setBulkSnoozeDays(d)} className={`px-2 py-0.5 rounded text-xs border transition-colors ${bulkSnoozeDays === d ? "bg-amber-500 text-white border-amber-500" : "border-border text-muted-foreground hover:border-amber-400"}`}>{d}d</button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">Resumes: {new Date(Date.now() + bulkSnoozeDays * 86400000).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</p>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Reason <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Textarea placeholder="e.g. Signers traveling until next week" value={bulkSnoozeReason} onChange={(e) => setBulkSnoozeReason(e.target.value)} maxLength={500} rows={2} className="resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBulkSnoozeOpen(false); setBulkSnoozeReason(""); }}>Cancel</Button>
            <Button className="bg-amber-500 hover:bg-amber-600 text-white" onClick={() => bulkSnoozeMutation.mutate({ envelopeIds: Array.from(selectedIds), snoozeDays: bulkSnoozeDays, reason: bulkSnoozeReason || undefined })} disabled={bulkSnoozeMutation.isPending}>
              {bulkSnoozeMutation.isPending ? "Snoozing..." : `Snooze ${selectedIds.size} Envelope${selectedIds.size !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Bulk Clear-Snooze Confirmation Dialog */}
      <AlertDialog open={clearSnoozeConfirmOpen} onOpenChange={setClearSnoozeConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <BellOff className="w-4 h-4 text-amber-500" />
              Clear Snooze for {selectedIds.size} Envelope{selectedIds.size !== 1 ? "s" : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately resume auto-reminders for the {selectedIds.size} selected
              envelope{selectedIds.size !== 1 ? "s" : ""}. Any active snooze periods will be
              cancelled and the envelopes will be eligible for the next scheduled reminder run.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={() => {
                bulkClearSnoozeMutation.mutate({ envelopeIds: Array.from(selectedIds) });
                setClearSnoozeConfirmOpen(false);
              }}
            >
              Clear Snooze
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Snooze Dialog */}
      <Dialog open={snoozeTarget != null} onOpenChange={(v) => { if (!v) { setSnoozeTarget(null); setSnoozeDays(7); setSnoozeReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-violet-500" />
              Snooze Auto-Reminders
            </DialogTitle>
            <DialogDescription>
              Suppress automated reminders for <strong>"{snoozeTarget?.subject}"</strong> for the specified number of days.
              Manual reminders can still be sent at any time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="text-sm font-medium">Snooze duration</label>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                min={1}
                max={90}
                value={snoozeDays}
                onChange={e => setSnoozeDays(Math.max(1, Math.min(90, parseInt(e.target.value) || 1)))}
                className="w-24"
              />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
            <div className="flex gap-2 flex-wrap">
              {[3, 7, 14, 30].map(d => (
                <Button key={d} variant={snoozeDays === d ? "default" : "outline"} size="sm" onClick={() => setSnoozeDays(d)}>
                  {d}d
                </Button>
              ))}
            </div>
            {snoozeDays > 0 && (
              <p className="text-xs text-muted-foreground">
                Auto-reminders will resume on {new Date(Date.now() + snoozeDays * 86400000).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}.
              </p>
            )}
            <div className="space-y-1.5 pt-1">
              <label className="text-sm font-medium">Reason <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Textarea
                placeholder="e.g. Signer traveling until March 5, will follow up then"
                value={snoozeReason}
                onChange={e => setSnoozeReason(e.target.value)}
                maxLength={500}
                rows={2}
                className="resize-none text-sm"
              />
              {snoozeReason.length > 0 && (
                <p className="text-xs text-muted-foreground text-right">{snoozeReason.length}/500</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setSnoozeTarget(null); setSnoozeDays(7); setSnoozeReason(""); }}>Cancel</Button>
            <Button
              onClick={() => snoozeTarget && snoozeMutation.mutate({ envelopeId: snoozeTarget.id, snoozeDays, reason: snoozeReason || undefined })}
              disabled={snoozeMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700 text-white"
            >
              {snoozeMutation.isPending ? "Snoozing…" : `Snooze for ${snoozeDays} day${snoozeDays !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Reminder History Side Panel */}
      <ReminderLogPanel
        envelopeId={logPanelEnvelope?.id ?? null}
        subject={logPanelEnvelope?.subject ?? ""}
        open={logPanelEnvelope != null}
        onClose={() => setLogPanelEnvelope(null)}
      />
    </TooltipProvider>
  );
}
