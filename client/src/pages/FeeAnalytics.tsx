import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Loader2, DollarSign, TrendingUp, CheckCircle2, XCircle, Download, ChevronRight, Clock, Mail, AlertCircle, History, RefreshCw, FileDown, BellOff, Printer, FilterX, Bookmark, BookmarkCheck, Trash2, Plus, Link2, Check, Upload, Pin, PinOff } from "lucide-react";
import { Link, useLocation } from "wouter";
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Cell, Legend } from "recharts";
import { toast } from "sonner";

// ── localStorage helpers ──────────────────────────────────────────────────────
const LS_KEY = "feeAnalyticsFilters";
const LS_PRESETS_KEY = "feeAnalyticsPresets";

interface PersistedFilters {
  activeTab: "summary" | "history" | "reminders";
  startDate: string;
  endDate: string;
  appliedStart: string;
  appliedEnd: string;
}

interface SavedPreset {
  id: string;
  name: string;
  filters: PersistedFilters & {
    receiptSearch: string;
    receiptStatusFilter: string;
    receiptDateFrom: string;
    receiptDateTo: string;
    reminderSearch: string;
    reminderStatusFilter: string;
    reminderDateFrom: string;
    reminderDateTo: string;
  };
  savedAt: number;
  lastUsedAt?: number;  // undefined = never used
  useCount?: number;    // number of times applied
  labelColor?: string;  // hex or named colour, e.g. "#ef4444"
  pinned?: boolean;     // pinned presets always sort to the top
  description?: string; // optional free-text note about the preset's purpose
}

function loadFilters(): PersistedFilters | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as PersistedFilters) : null;
  } catch {
    return null;
  }
}

function saveFilters(f: PersistedFilters) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(f));
  } catch {
    // ignore quota errors
  }
}

function loadPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(LS_PRESETS_KEY);
    return raw ? (JSON.parse(raw) as SavedPreset[]) : [];
  } catch {
    return [];
  }
}

function persistPresets(presets: SavedPreset[]) {
  try {
    localStorage.setItem(LS_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore quota errors
  }
}

// ── URL query-string helpers ──────────────────────────────────────────────────
const VALID_TABS = ["summary", "history", "reminders"] as const;
type TabValue = typeof VALID_TABS[number];

function parseUrlFilters(): Partial<PersistedFilters> {
  try {
    const params = new URLSearchParams(window.location.search);
    const result: Partial<PersistedFilters> = {};
    const tab = params.get("tab");
    if (tab && (VALID_TABS as readonly string[]).includes(tab)) result.activeTab = tab as TabValue;
    const from = params.get("from");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) { result.startDate = from; result.appliedStart = from; }
    const to = params.get("to");
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) { result.endDate = to; result.appliedEnd = to; }
    return result;
  } catch {
    return {};
  }
}

function buildUrlParams(filters: { activeTab: string; appliedStart: string; appliedEnd: string }, defaults: { defaultStart: string; defaultEnd: string }): string {
  const params = new URLSearchParams();
  if (filters.activeTab !== "summary") params.set("tab", filters.activeTab);
  if (filters.appliedStart !== defaults.defaultStart) params.set("from", filters.appliedStart);
  if (filters.appliedEnd !== defaults.defaultEnd) params.set("to", filters.appliedEnd);
  const str = params.toString();
  return str ? `?${str}` : "";
}

// ── Relative-time helper ──────────────────────────────────────────────────────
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

// ── Fee drill-down slide-over ─────────────────────────────────────────────────
function FeeDrillDown({ dealId, onClose }: { dealId: number | null; onClose: () => void }) {
  const { data, isLoading } = trpc.productFeeDefaults.getDealFeeDetails.useQuery(
    { dealId: dealId! },
    { enabled: dealId !== null }
  );

  const fmt = (n: number) =>
    "$" + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const statusBadge = (status: string) => {
    if (status === "collected") return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 text-xs">Collected</Badge>;
    if (status === "waived") return <Badge className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-0 text-xs">Waived</Badge>;
    return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-0 text-xs">Pending</Badge>;
  };

  const totalCollected = data?.lineItems.filter(f => f.status === "collected").reduce((s, f) => s + f.amount, 0) ?? 0;
  const totalPending = data?.lineItems.filter(f => f.status === "pending").reduce((s, f) => s + f.amount, 0) ?? 0;
  const totalWaived = data?.lineItems.filter(f => f.status === "waived").reduce((s, f) => s + f.amount, 0) ?? 0;
  const totalAll = data?.lineItems.reduce((s, f) => s + f.amount, 0) ?? 0;

  return (
    <Sheet open={dealId !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <SheetTitle className="text-base">
            {isLoading ? "Loading…" : data ? `Fee Details — ${data.loanNumber}` : "Fee Details"}
          </SheetTitle>
          {data && (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm text-muted-foreground">{data.borrowerName}</span>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-xs text-muted-foreground capitalize">{data.productType}</span>
            </div>
          )}
        </SheetHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : data ? (
          <div className="pt-4 space-y-5">
            {/* Mini stat row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 p-3 text-center">
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Collected</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">{fmt(totalCollected)}</p>
              </div>
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-center">
                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Pending</p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-400 mt-0.5">{fmt(totalPending)}</p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/40 p-3 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Waived</p>
                <p className="text-lg font-bold text-slate-500 dark:text-slate-400 mt-0.5">{fmt(totalWaived)}</p>
              </div>
            </div>

            {/* Line items */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Fee Line Items</h3>
              <div className="rounded-lg border overflow-hidden">
                {data.lineItems.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">No fee line items</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Fee</th>
                        <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Amount</th>
                        <th className="text-center px-3 py-2 text-xs font-medium text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {data.lineItems.map((item, i) => (
                        <tr key={i} className="hover:bg-muted/20">
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-sm">{item.name}</p>
                            {item.collectedAt && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" />
                                {new Date(item.collectedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-sm">
                            {item.isPercent ? `${item.amount}%` : fmt(item.amount)}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {statusBadge(item.status)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-muted/30 border-t">
                      <tr>
                        <td className="px-3 py-2 text-xs font-semibold text-muted-foreground">Total</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-sm">{fmt(totalAll)}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </div>
            </div>

            {/* Link to full deal */}
            <div className="pt-1">
              <Link href={`/deals/${data.dealId}?tab=fees`}>
                <Button variant="outline" size="sm" className="w-full">
                  Open Full Deal
                  <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

// ── Bulk receipt confirmation dialog ─────────────────────────────────────────
interface BulkReceiptDialogProps {
  open: boolean;
  onClose: () => void;
  selectedDeals: Array<{ dealId: number; loanNumber: string; borrowerEmail: string | null }>;
  onConfirm: () => void;
  isSending: boolean;
}

function BulkReceiptDialog({ open, onClose, selectedDeals, onConfirm, isSending }: BulkReceiptDialogProps) {
  const dealsWithEmail = selectedDeals.filter(d => d.borrowerEmail);
  const dealsWithoutEmail = selectedDeals.filter(d => !d.borrowerEmail);

  return (
    <Dialog open={open} onOpenChange={v => { if (!v && !isSending) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-500" />
            Send Fee Collection Receipts
          </DialogTitle>
          <DialogDescription>
            A PDF receipt will be generated and emailed to each borrower for their collected fees.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          {/* Recipient list */}
          <div className="rounded-lg border overflow-hidden">
            <div className="bg-muted/50 px-3 py-2 border-b">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recipients ({dealsWithEmail.length})
              </p>
            </div>
            <div className="divide-y max-h-48 overflow-y-auto">
              {dealsWithEmail.map(d => (
                <div key={d.dealId} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{d.loanNumber}</span>
                  <span className="text-sm truncate">{d.borrowerEmail}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Deals without email — warning */}
          {dealsWithoutEmail.length > 0 && (
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  {dealsWithoutEmail.length} deal{dealsWithoutEmail.length > 1 ? "s" : ""} skipped — no borrower email
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                  {dealsWithoutEmail.map(d => d.loanNumber).join(", ")}
                </p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSending}>Cancel</Button>
          <Button
            onClick={onConfirm}
            disabled={isSending || dealsWithEmail.length === 0}
            className="gap-1.5"
          >
            {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            {isSending ? "Sending…" : `Send ${dealsWithEmail.length} Receipt${dealsWithEmail.length !== 1 ? "s" : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 6-month Email Activity Trend Chart ───────────────────────────────────────
function EmailActivityTrendChart() {
  const { data, isLoading } = trpc.productFeeDefaults.getEmailActivityTrend.useQuery();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const months = data?.months ?? [];
  const hasData = months.some(m => m.receipts + m.reminders + m.failures > 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-500" />
            <CardTitle className="text-sm font-medium">Email Activity — Last 6 Months</CardTitle>
          </div>
          <div className="hidden md:flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-500"></span>Receipts</span>
            <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>Reminders</span>
            <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-red-400"></span>Failures</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
            <Mail className="w-7 h-7 mb-2 opacity-30" />
            <p className="text-sm">No email activity in the last 6 months</p>
          </div>
        ) : (
          <div style={{ height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ left: 0, right: 8, top: 4, bottom: 4 }} barGap={2}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                <RechartsTooltip
                  contentStyle={{ fontSize: 12 }}
                  formatter={(value: number, name: string) => [value, name.charAt(0).toUpperCase() + name.slice(1)]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                  formatter={(value: string) => value.charAt(0).toUpperCase() + value.slice(1)}
                />
                <Bar dataKey="receipts" fill="#3b82f6" radius={[2, 2, 0, 0]} name="receipts" />
                <Bar dataKey="reminders" fill="#10b981" radius={[2, 2, 0, 0]} name="reminders" />
                <Bar dataKey="failures" fill="#f87171" radius={[2, 2, 0, 0]} name="failures" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function FeeAnalytics() {
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [, navigate] = useLocation();

  // ── Load filters: URL params take priority over localStorage ─────────────
  const urlFilters = useMemo(() => parseUrlFilters(), []);
  const persisted = useMemo(() => loadFilters(), []);

  // Default date range values (used for reset)
  const defaultStart = firstOfMonth.toISOString().slice(0, 10);
  const defaultEnd = today.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(
    urlFilters.startDate ?? persisted?.startDate ?? firstOfMonth.toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(
    urlFilters.endDate ?? persisted?.endDate ?? today.toISOString().slice(0, 10)
  );
  const [appliedStart, setAppliedStart] = useState(
    urlFilters.appliedStart ?? persisted?.appliedStart ?? firstOfMonth.toISOString().slice(0, 10)
  );
  const [appliedEnd, setAppliedEnd] = useState(
    urlFilters.appliedEnd ?? persisted?.appliedEnd ?? today.toISOString().slice(0, 10)
  );
  const [activeTab, setActiveTab] = useState<"summary" | "history" | "reminders">(
    urlFilters.activeTab ?? persisted?.activeTab ?? "summary"
  );

  // Persist filters to localStorage whenever they change
  useEffect(() => {
    saveFilters({ activeTab, startDate, endDate, appliedStart, appliedEnd });
  }, [activeTab, startDate, endDate, appliedStart, appliedEnd]);

  // Sync applied filters to URL query string (shareable deep links)
  useEffect(() => {
    const newSearch = buildUrlParams({ activeTab, appliedStart, appliedEnd }, { defaultStart, defaultEnd });
    const current = window.location.search;
    if (newSearch !== current) {
      navigate(`/fee-analytics${newSearch}`, { replace: true });
    }
  }, [activeTab, appliedStart, appliedEnd, defaultStart, defaultEnd, navigate]);

  const [drillDownDealId, setDrillDownDealId] = useState<number | null>(null);

  // Bulk selection state
  const [selectedDealIds, setSelectedDealIds] = useState<Set<number>>(new Set());
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [suppressDialogOpen, setSuppressDialogOpen] = useState(false);
  const [reEnableDialogOpen, setReEnableDialogOpen] = useState(false);

  // Receipt history — search/filter state
  const [receiptSearchInput, setReceiptSearchInput] = useState("");
  const [receiptSearch, setReceiptSearch] = useState("");
  const [receiptStatusFilter, setReceiptStatusFilter] = useState<"all" | "sent" | "failed">("all");
  const [receiptDateFrom, setReceiptDateFrom] = useState("");
  const [receiptDateTo, setReceiptDateTo] = useState("");
  const [receiptOffset, setReceiptOffset] = useState(0);
  const RECEIPT_LOG_PAGE = 10;
  const { data: receiptLog, isLoading: logLoading, refetch: refetchLog } =
    trpc.productFeeDefaults.getFeeReceiptLog.useQuery({
      limit: RECEIPT_LOG_PAGE,
      offset: receiptOffset,
      search: receiptSearch || undefined,
      statusFilter: receiptStatusFilter,
      dateFrom: receiptDateFrom || undefined,
      dateTo: receiptDateTo || undefined,
    });

  const handleReceiptSearch = () => { setReceiptSearch(receiptSearchInput); setReceiptOffset(0); };

  // Reminder log
  const [reminderLogOffset, setReminderLogOffset] = useState(0);
  const [reminderSearch, setReminderSearch] = useState("");
  const [reminderSearchInput, setReminderSearchInput] = useState("");
  const [reminderStatusFilter, setReminderStatusFilter] = useState<"all" | "sent" | "failed">("all");
  const [reminderDateFrom, setReminderDateFrom] = useState("");
  const [reminderDateTo, setReminderDateTo] = useState("");
  const REMINDER_LOG_PAGE = 10;
  const { data: reminderLog, isLoading: reminderLogLoading, refetch: refetchReminderLog } =
    trpc.productFeeDefaults.getFeeReminderLog.useQuery({
      limit: REMINDER_LOG_PAGE,
      offset: reminderLogOffset,
      search: reminderSearch || undefined,
      statusFilter: reminderStatusFilter,
      dateFrom: reminderDateFrom || undefined,
      dateTo: reminderDateTo || undefined,
    });

  const retryReminderMutation = trpc.productFeeDefaults.retryFeeReminder.useMutation({
    onSuccess: () => { toast.success("Reminder resent successfully"); refetchReminderLog(); },
    onError: (err) => toast.error(`Retry failed: ${err.message}`),
  });

  const handleReminderSearch = () => {
    setReminderSearch(reminderSearchInput);
    setReminderLogOffset(0);
  };

  // Date range preset helper
  function applyPreset(preset: "7d" | "30d" | "month", setter: { from: (v: string) => void; to: (v: string) => void; resetOffset: () => void }) {
    const now = new Date();
    const to = now.toISOString().slice(0, 10);
    let from: string;
    if (preset === "7d") {
      const d = new Date(now); d.setDate(d.getDate() - 6);
      from = d.toISOString().slice(0, 10);
    } else if (preset === "30d") {
      const d = new Date(now); d.setDate(d.getDate() - 29);
      from = d.toISOString().slice(0, 10);
    } else {
      from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    }
    setter.from(from);
    setter.to(to);
    setter.resetOffset();
  }

  // Receipt history CSV export
  function handleExportReceiptCsv() {
    if (!receiptLog || receiptLog.length === 0) { toast.error("No data to export"); return; }
    const headers = ["Loan #", "Recipient Name", "Recipient Email", "Trigger", "Actor", "Status", "Error", "Date"];
    const rows = receiptLog.map(e => [
      e.loanNumber ?? "",
      e.recipientName ?? "",
      e.recipientEmail,
      e.triggeredBy,
      e.actorName ?? "",
      e.sent ? "Sent" : "Failed",
      e.errorMessage ?? "",
      new Date(e.sentAt).toLocaleString(),
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `receipt-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Receipt log exported");
  }

  const handleExportReminderCsv = () => {
    if (!reminderLog || reminderLog.length === 0) { toast.error("No data to export"); return; }
    const headers = ["Loan #", "Recipient Name", "Recipient Email", "Trigger", "Status", "Error", "Date"];
    const rows = reminderLog.map(e => [
      e.loanNumber ?? "",
      e.recipientName ?? "",
      e.recipientEmail,
      e.triggeredBy,
      e.sent ? "Sent" : "Failed",
      e.errorMessage ?? "",
      new Date(e.sentAt).toLocaleString(),
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reminder-log-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Reminder log exported");
  };

  const retryMutation = trpc.productFeeDefaults.retryFeeReceipt.useMutation({
    onSuccess: () => { toast.success("Receipt resent successfully"); refetchLog(); },
    onError: (err) => toast.error(`Retry failed: ${err.message}`),
  });

  // Export PDF
  const exportPdfMutation = trpc.productFeeDefaults.exportFeeAnalyticsPdf.useMutation({
    onSuccess: (res) => {
      const a = document.createElement("a");
      a.href = res.url;
      a.download = `fee-analytics-${appliedStart}-${appliedEnd}.pdf`;
      a.target = "_blank";
      a.click();
      toast.success("PDF report downloaded");
    },
    onError: (err) => toast.error(`Export failed: ${err.message}`),
  });

  const { data, isLoading } = trpc.productFeeDefaults.getFeeCollectionSummary.useQuery({
    startDate: appliedStart,
    endDate: appliedEnd,
  });

  // Tenant name for print header
  const { data: onboardingStatus } = trpc.onboarding.getStatus.useQuery();
  const tenantName = onboardingStatus?.tenantName ?? "LendAutomate";

  const utils = trpc.useUtils();
  const bulkOptOutMutation = trpc.productFeeDefaults.bulkSetFeeReminderOptOut.useMutation({
    onSuccess: (res, vars) => {
      setSuppressDialogOpen(false);
      setReEnableDialogOpen(false);
      setSelectedDealIds(new Set());
      utils.productFeeDefaults.getFeeCollectionSummary.invalidate();
      toast.success(vars.optOut
        ? `Reminders suppressed for ${res.updated} deal${res.updated !== 1 ? 's' : ''}`
        : `Reminders re-enabled for ${res.updated} deal${res.updated !== 1 ? 's' : ''}`);
    },
    onError: (err) => toast.error(`Failed: ${err.message}`),
  });
  const sendBulkMutation = trpc.productFeeDefaults.sendBulkFeeReceipts.useMutation({
    onSuccess: (result) => {
      setBulkDialogOpen(false);
      setSelectedDealIds(new Set());
      if (result.failedCount === 0) {
        toast.success(`${result.sentCount} receipt${result.sentCount !== 1 ? "s" : ""} sent successfully`);
      } else {
        toast.warning(`${result.sentCount} sent, ${result.failedCount} failed. Check borrower email addresses.`);
      }
    },
    onError: (err) => {
      toast.error(`Failed to send receipts: ${err.message}`);
    },
  });

  // ── Clear all filters back to defaults ───────────────────────────────────
  function clearAllFilters() {
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setAppliedStart(defaultStart);
    setAppliedEnd(defaultEnd);
    setActiveTab("summary");
    setReceiptSearchInput("");
    setReceiptSearch("");
    setReceiptStatusFilter("all");
    setReceiptDateFrom("");
    setReceiptDateTo("");
    setReceiptOffset(0);
    setReminderSearchInput("");
    setReminderSearch("");
    setReminderStatusFilter("all");
    setReminderDateFrom("");
    setReminderDateTo("");
    setReminderLogOffset(0);
    setSelectedDealIds(new Set());
    try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
    toast.success("Filters cleared");
  }

  // Show button only when something differs from defaults
  const hasActiveFilters =
    startDate !== defaultStart ||
    endDate !== defaultEnd ||
    appliedStart !== defaultStart ||
    appliedEnd !== defaultEnd ||
    activeTab !== "summary" ||
    receiptSearch !== "" ||
    receiptStatusFilter !== "all" ||
    receiptDateFrom !== "" ||
    receiptDateTo !== "" ||
    reminderSearch !== "" ||
    reminderStatusFilter !== "all" ||
    reminderDateFrom !== "" ||
    reminderDateTo !== "";

  // Count how many individual filter dimensions are non-default (for badge)
  const activeFilterCount = [
    startDate !== defaultStart || endDate !== defaultEnd || appliedStart !== defaultStart || appliedEnd !== defaultEnd,
    activeTab !== "summary",
    receiptSearch !== "",
    receiptStatusFilter !== "all",
    receiptDateFrom !== "" || receiptDateTo !== "",
    reminderSearch !== "",
    reminderStatusFilter !== "all",
    reminderDateFrom !== "" || reminderDateTo !== "",
  ].filter(Boolean).length;

  // ── Saved filter presets ──────────────────────────────────────────────────
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(() => loadPresets());
  const [presetPanelOpen, setPresetPanelOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");

  function captureCurrentFilters(): SavedPreset["filters"] {
    return {
      activeTab,
      startDate,
      endDate,
      appliedStart,
      appliedEnd,
      receiptSearch,
      receiptStatusFilter,
      receiptDateFrom,
      receiptDateTo,
      reminderSearch,
      reminderStatusFilter,
      reminderDateFrom,
      reminderDateTo,
    };
  }

  function savePreset() {
    const name = newPresetName.trim();
    if (!name) { toast.error("Enter a preset name"); return; }
    const preset: SavedPreset = {
      id: Date.now().toString(),
      name,
      filters: captureCurrentFilters(),
      savedAt: Date.now(),
    };
    const updated = [preset, ...savedPresets].slice(0, 10); // cap at 10
    setSavedPresets(updated);
    persistPresets(updated);
    setNewPresetName("");
    toast.success(`Preset “${name}” saved`);
  }

  function applyPresetFiltersCore(preset: SavedPreset) {
    const f = preset.filters;
    setStartDate(f.startDate);
    setEndDate(f.endDate);
    setAppliedStart(f.appliedStart);
    setAppliedEnd(f.appliedEnd);
    setActiveTab(f.activeTab);
    setReceiptSearchInput(f.receiptSearch);
    setReceiptSearch(f.receiptSearch);
    setReceiptStatusFilter(f.receiptStatusFilter as "all" | "sent" | "failed");
    setReceiptDateFrom(f.receiptDateFrom);
    setReceiptDateTo(f.receiptDateTo);
    setReceiptOffset(0);
    setReminderSearchInput(f.reminderSearch);
    setReminderSearch(f.reminderSearch);
    setReminderStatusFilter(f.reminderStatusFilter as "all" | "sent" | "failed");
    setReminderDateFrom(f.reminderDateFrom);
    setReminderDateTo(f.reminderDateTo);
    setReminderLogOffset(0);
    // Stamp lastUsedAt and increment useCount
    setSavedPresets(prev => {
      const updated = prev.map(p =>
        p.id === preset.id
          ? { ...p, lastUsedAt: Date.now(), useCount: (p.useCount ?? 0) + 1 }
          : p
      );
      persistPresets(updated);
      return updated;
    });
  }

  function applyPresetFilters(preset: SavedPreset) {
    applyPresetFiltersCore(preset);
    setPresetPanelOpen(false);
    toast.success(`Preset "${preset.name}" applied`);
  }

  function applyPresetFiltersAndStay(preset: SavedPreset) {
    applyPresetFiltersCore(preset);
    toast.success(`Preset "${preset.name}" applied`);
  }

  // Copy-link: copy the current shareable URL to clipboard
  const [linkCopied, setLinkCopied] = useState(false);

  function copyShareableLink() {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setLinkCopied(false), 2000);
    }).catch(() => {
      // Fallback: select a temporary input
      const el = document.createElement("input");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      toast.success("Link copied to clipboard");
    });
  }

  function deletePreset(id: string) {
    const updated = savedPresets.filter(p => p.id !== id);
    setSavedPresets(updated);
    persistPresets(updated);
    toast.success("Preset deleted");
  }

  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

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

  // ── Preset description editing ────────────────────────────────────────────────────
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [descValue, setDescValue] = useState("");

  function startEditDesc(preset: SavedPreset) {
    setEditingDescId(preset.id);
    setDescValue(preset.description ?? "");
  }

  function commitDesc(id: string) {
    const description = descValue.trim() || undefined;
    const updated = savedPresets.map(p => p.id === id ? { ...p, description } : p);
    setSavedPresets(updated);
    persistPresets(updated);
    setEditingDescId(null);
  }

  // ── Preset pin / colour / useCount helpers ─────────────────────────────────
  const PRESET_COLOURS = [
    { label: "None",   value: "" },
    { label: "Red",    value: "#ef4444" },
    { label: "Amber",  value: "#f59e0b" },
    { label: "Green",  value: "#22c55e" },
    { label: "Blue",   value: "#3b82f6" },
    { label: "Purple", value: "#a855f7" },
  ];

  function togglePin(id: string) {
    const updated = savedPresets.map(p => p.id === id ? { ...p, pinned: !p.pinned } : p);
    setSavedPresets(updated);
    persistPresets(updated);
  }

  function setPresetLabelColor(id: string, color: string) {
    const updated = savedPresets.map(p => p.id === id ? { ...p, labelColor: color || undefined } : p);
    setSavedPresets(updated);
    persistPresets(updated);
  }

  // ── Preset sort state ──────────────────────────────────────────────────────
  const [sortByUsage, setSortByUsage] = useState(false);

  // Pinned presets always sort to the top.
  // Within the unpinned group, optionally sort by useCount descending.
  const sortedPresets = (() => {
    const pinned = savedPresets.filter(p => p.pinned);
    const unpinned = savedPresets.filter(p => !p.pinned);
    const sortedUnpinned = sortByUsage
      ? [...unpinned].sort((a, b) => (b.useCount ?? 0) - (a.useCount ?? 0))
      : unpinned;
    return [...pinned, ...sortedUnpinned];
  })();

  // ── Preset JSON export / import ──────────────────────────────────────────
  function exportPresetsAsJson() {
    if (savedPresets.length === 0) { toast.error("No presets to export"); return; }
    const json = JSON.stringify(savedPresets, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-analytics-presets-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${savedPresets.length} preset${savedPresets.length !== 1 ? "s" : ""}`);
  }

  const [importError, setImportError] = useState<string | null>(null);

  // ── Drag-to-reorder state ────────────────────────────────────────────────
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  // Use a plain object ref to avoid stale closures in drag handlers (not a React ref to avoid re-renders)
  const dragSrcRef = { current: null as string | null };

  function handleDragStart(id: string) {
    dragSrcRef.current = id;
  }

  function handleDragOver(e: React.DragEvent, id: string) {
    e.preventDefault();
    setDragOverId(id);
  }

  function handleDrop(targetId: string) {
    const srcId = dragSrcRef.current;
    if (!srcId || srcId === targetId) { setDragOverId(null); return; }
    const from = savedPresets.findIndex(p => p.id === srcId);
    const to = savedPresets.findIndex(p => p.id === targetId);
    if (from === -1 || to === -1) { setDragOverId(null); return; }
    const reordered = [...savedPresets];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    setSavedPresets(reordered);
    persistPresets(reordered);
    setDragOverId(null);
    dragSrcRef.current = null;
  }

  function handleDragEnd() {
    setDragOverId(null);
    dragSrcRef.current = null;
  }

  // ── Import conflict resolution dialog ─────────────────────────────────────
  interface ImportConflict { existing: SavedPreset; incoming: SavedPreset; }
  const [importConflicts, setImportConflicts] = useState<ImportConflict[]>([]);
  const [currentConflictIdx, setCurrentConflictIdx] = useState(0);
  const [pendingImportNoConflict, setPendingImportNoConflict] = useState<SavedPreset[]>([]);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);

  function resolveConflict(choice: "keep" | "replace" | "both") {
    const conflict = importConflicts[currentConflictIdx];
    if (!conflict) return;
    setPendingImportNoConflict(prev => {
      let updated = [...prev];
      if (choice === "replace") {
        // Replace the existing with the incoming
        updated = updated.map(p => p.id === conflict.existing.id ? conflict.incoming : p);
      } else if (choice === "both") {
        // Keep existing, add incoming with a new id
        const newId = `${conflict.incoming.id}-${Date.now().toString(36)}`;
        updated = [{ ...conflict.incoming, id: newId, name: `${conflict.incoming.name} (imported)` }, ...updated];
      }
      // "keep" → do nothing, existing stays
      return updated;
    });
    const nextIdx = currentConflictIdx + 1;
    if (nextIdx < importConflicts.length) {
      setCurrentConflictIdx(nextIdx);
    } else {
      // All conflicts resolved — commit
      setConflictDialogOpen(false);
      setPendingImportNoConflict(final => {
        const capped = final.slice(0, 10);
        setSavedPresets(capped);
        persistPresets(capped);
        toast.success(`Import complete`);
        return [];
      });
      setImportConflicts([]);
      setCurrentConflictIdx(0);
    }
  }

  function handleImportPresets(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!Array.isArray(parsed)) throw new Error("Expected a JSON array");
        const valid: SavedPreset[] = (parsed as unknown[]).filter((p: unknown) => {
          if (typeof p !== "object" || p === null) return false;
          const obj = p as Record<string, unknown>;
          return typeof obj.id === "string" && typeof obj.name === "string" && typeof obj.savedAt === "number" && typeof obj.filters === "object";
        }) as SavedPreset[];
        if (valid.length === 0) throw new Error("No valid presets found in file");

        // Detect conflicts: same id but different name
        const conflicts: { existing: SavedPreset; incoming: SavedPreset }[] = [];
        const noConflict: SavedPreset[] = [];
        for (const incoming of valid) {
          const existing = savedPresets.find(p => p.id === incoming.id);
          if (existing && existing.name !== incoming.name) {
            conflicts.push({ existing, incoming });
          } else {
            noConflict.push(incoming);
          }
        }

        // Build the base merged list (non-conflicting imports applied)
        const existingIds = new Set(savedPresets.map(p => p.id));
        const baseMerged: SavedPreset[] = [
          ...noConflict.filter(p => !existingIds.has(p.id)),
          ...savedPresets.map(p => noConflict.find(v => v.id === p.id) ?? p),
        ];

        if (conflicts.length > 0) {
          // Open conflict resolution dialog
          setPendingImportNoConflict(baseMerged);
          setImportConflicts(conflicts);
          setCurrentConflictIdx(0);
          setConflictDialogOpen(true);
        } else {
          const capped = baseMerged.slice(0, 10);
          setSavedPresets(capped);
          persistPresets(capped);
          toast.success(`Imported ${valid.length} preset${valid.length !== 1 ? "s" : ""}`);
        }
      } catch (err) {
        setImportError(err instanceof Error ? err.message : "Invalid file");
        toast.error("Import failed: " + (err instanceof Error ? err.message : "Invalid file"));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // Per-section clear helpers
  function clearReceiptSectionFilters() {
    setReceiptSearchInput("");
    setReceiptSearch("");
    setReceiptStatusFilter("all");
    setReceiptDateFrom("");
    setReceiptDateTo("");
    setReceiptOffset(0);
  }

  function clearReminderSectionFilters() {
    setReminderSearchInput("");
    setReminderSearch("");
    setReminderStatusFilter("all");
    setReminderDateFrom("");
    setReminderDateTo("");
    setReminderLogOffset(0);
  }

  const receiptSectionHasFilters =
    receiptSearch !== "" || receiptStatusFilter !== "all" || receiptDateFrom !== "" || receiptDateTo !== "";

  const reminderSectionHasFilters =
    reminderSearch !== "" || reminderStatusFilter !== "all" || reminderDateFrom !== "" || reminderDateTo !== "";

  const fmt = (n: number) =>
    "$" + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const collectionRate = data?.collectionRate ?? 0;

  const chartData = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Collected", value: data.totalCollected, color: "#10b981" },
      { label: "Pending", value: data.totalPending, color: "#f59e0b" },
      { label: "Waived", value: data.totalWaived, color: "#94a3b8" },
    ];
  }, [data]);

  const dealSummaries = data?.dealSummaries ?? [];
  const allSelected = dealSummaries.length > 0 && dealSummaries.every(d => selectedDealIds.has(d.dealId));
  const someSelected = selectedDealIds.size > 0;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedDealIds(new Set());
    } else {
      setSelectedDealIds(new Set(dealSummaries.map(d => d.dealId)));
    }
  }

  function toggleDeal(dealId: number) {
    setSelectedDealIds(prev => {
      const next = new Set(prev);
      if (next.has(dealId)) next.delete(dealId); else next.add(dealId);
      return next;
    });
  }

  function handleApply() {
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
    setSelectedDealIds(new Set());
  }

  function handleExportCsv() {
    if (!data) return;
    const rows = [
      ["Loan Number", "Borrower", "Product", "Total Fees", "Collected", "Outstanding", "Reminders Suppressed"],
      ...data.dealSummaries.map(d => [
        d.loanNumber ?? "",
        d.borrowerName ?? "",
        d.productType ?? "",
        d.totalFees.toFixed(2),
        d.collected.toFixed(2),
        d.outstanding.toFixed(2),
        (d as any).remindersSuppressed ? "Yes" : "No",
      ]),
    ];
    const csv = [
      `"Period: ${appliedStart} to ${appliedEnd}"`,
      rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n"),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fee-collection-${appliedStart}-to-${appliedEnd}.csv`;
    a.click();
  }

  // Build selected deal info for confirmation dialog
  const selectedDealsInfo = useMemo(() =>
    dealSummaries
      .filter(d => selectedDealIds.has(d.dealId))
      .map(d => ({ dealId: d.dealId, loanNumber: d.loanNumber ?? "", borrowerEmail: d.borrowerEmail ?? null })),
    [dealSummaries, selectedDealIds]
  );

  function handleSendReceipts() {
    sendBulkMutation.mutate({ dealIds: Array.from(selectedDealIds) });
  }

  return (
    <div className="space-y-6">
      {/* Drill-down slide-over */}
      <FeeDrillDown dealId={drillDownDealId} onClose={() => setDrillDownDealId(null)} />

      {/* Bulk receipt confirmation dialog */}
      <BulkReceiptDialog
        open={bulkDialogOpen}
        onClose={() => setBulkDialogOpen(false)}
        selectedDeals={selectedDealsInfo}
        onConfirm={handleSendReceipts}
        isSending={sendBulkMutation.isPending}
      />

      {/* ── Print-only header branding ───────────────────────────────────────── */}
      <div className="print-only-header hidden" aria-hidden="true">
        <div className="print-header-logo">
          <span className="print-header-org">{tenantName}</span>
          <span className="print-header-title">Fee Analytics Report</span>
        </div>
        <div className="print-header-meta">
          <span>Period: {appliedStart} — {appliedEnd}</span>
          <span>Generated: {new Date().toLocaleString()}</span>
          <span>Tab: {activeTab === "summary" ? "Summary" : activeTab === "history" ? "Receipt History" : "Reminder Log"}</span>
        </div>
        <hr className="print-header-rule" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Fee Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Track fee collection across all active deals</p>
        </div>
        <div className="flex items-center gap-2">
          {someSelected && (
            <Button
              size="sm"
              variant="default"
              className="gap-1.5"
              onClick={() => setBulkDialogOpen(true)}
            >
              <Mail className="w-3.5 h-3.5" />
              Send Receipts ({selectedDealIds.size})
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={() => setPresetPanelOpen(true)}
            title="Saved filter presets"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Presets
            {savedPresets.length > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-semibold w-4 h-4">
                {savedPresets.length}
              </span>
            )}
          </Button>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`h-8 w-8 p-0 text-muted-foreground hover:text-foreground transition-colors ${linkCopied ? "text-emerald-600 hover:text-emerald-600" : ""}`}
                  onClick={copyShareableLink}
                  aria-label="Copy shareable link"
                >
                  {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {linkCopied ? "Copied!" : "Copy shareable link"}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {hasActiveFilters && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-muted-foreground hover:text-foreground"
                    onClick={clearAllFilters}
                  >
                    <FilterX className="w-3.5 h-3.5" />
                    Clear Filters
                    <span className="inline-flex items-center justify-center rounded-full bg-destructive/15 text-destructive text-[10px] font-semibold w-4 h-4">
                      {activeFilterCount}
                    </span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs text-xs space-y-1 p-3">
                  <p className="font-semibold text-foreground mb-1">Active filters ({activeFilterCount})</p>
                  {(appliedStart !== defaultStart || appliedEnd !== defaultEnd) && (
                    <p>Date range: {appliedStart} – {appliedEnd}</p>
                  )}
                  {activeTab !== "summary" && (
                    <p>Tab: {activeTab === "history" ? "Receipt History" : "Reminder Log"}</p>
                  )}
                  {receiptSearch !== "" && <p>Receipt search: “{receiptSearch}”</p>}
                  {receiptStatusFilter !== "all" && <p>Receipt status: {receiptStatusFilter}</p>}
                  {(receiptDateFrom !== "" || receiptDateTo !== "") && (
                    <p>Receipt dates: {receiptDateFrom || "…"} – {receiptDateTo || "…"}</p>
                  )}
                  {reminderSearch !== "" && <p>Reminder search: “{reminderSearch}”</p>}
                  {reminderStatusFilter !== "all" && <p>Reminder status: {reminderStatusFilter}</p>}
                  {(reminderDateFrom !== "" || reminderDateTo !== "") && (
                    <p>Reminder dates: {reminderDateFrom || "…"} – {reminderDateTo || "…"}</p>
                  )}
                  <p className="text-muted-foreground mt-1">Click to reset all</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!data || data.dealSummaries.length === 0}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPdfMutation.mutate({ startDate: appliedStart, endDate: appliedEnd })}
            disabled={exportPdfMutation.isPending || !data || data.dealSummaries.length === 0}
          >
            {exportPdfMutation.isPending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5 mr-1.5" />}
            Export PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            Print
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b print:hidden">
        <button
          onClick={() => setActiveTab("summary")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "summary"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Summary
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === "history"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Receipt History
          {receiptLog && receiptLog.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-muted text-xs font-medium">{receiptLog.length}</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("reminders")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === "reminders"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <BellOff className="w-3.5 h-3.5" />
          Reminder Log
          {reminderLog && reminderLog.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-muted text-xs font-medium">{reminderLog.length}</span>
          )}
        </button>
      </div>

      {/* Date range filter */}
      <div className="flex items-center gap-2 flex-wrap print:hidden">
        <Input type="date" className="w-40 text-sm" value={startDate} onChange={e => setStartDate(e.target.value)} />
        <span className="text-sm text-muted-foreground">to</span>
        <Input type="date" className="w-40 text-sm" value={endDate} onChange={e => setEndDate(e.target.value)} />
        <Button size="sm" onClick={handleApply}>Apply</Button>
        <Button size="sm" variant="ghost" onClick={() => {
          const s = firstOfMonth.toISOString().slice(0, 10);
          const e = today.toISOString().slice(0, 10);
          setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e);
        }}>This Month</Button>
        <Button size="sm" variant="ghost" onClick={() => {
          const s = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString().slice(0, 10);
          const e = new Date(today.getFullYear(), today.getMonth(), 0).toISOString().slice(0, 10);
          setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e);
        }}>Last Month</Button>
        <Button size="sm" variant="ghost" onClick={() => {
          const s = new Date(today.getFullYear(), 0, 1).toISOString().slice(0, 10);
          const e = today.toISOString().slice(0, 10);
          setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e);
        }}>YTD</Button>
      </div>

      {/* Receipt History Tab */}
      {activeTab === "history" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-sm font-semibold">Receipt Dispatch Log</CardTitle>
              <div className="flex items-center gap-2 flex-wrap print:hidden">
                {/* Search */}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="Search loan #, name, email…"
                    value={receiptSearchInput}
                    onChange={e => setReceiptSearchInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleReceiptSearch()}
                    className="h-7 text-xs px-2 rounded border border-input bg-background w-44 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleReceiptSearch}>Search</Button>
                  {receiptSearch && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setReceiptSearch(""); setReceiptSearchInput(""); setReceiptOffset(0); }}>Clear</Button>
                  )}
                </div>
                {/* Status filter */}
                <select
                  value={receiptStatusFilter}
                  onChange={e => { setReceiptStatusFilter(e.target.value as "all" | "sent" | "failed"); setReceiptOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="all">All</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
                {/* Date range */}
                <input
                  type="date"
                  value={receiptDateFrom}
                  onChange={e => { setReceiptDateFrom(e.target.value); setReceiptOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  title="From date"
                />
                <span className="text-xs text-muted-foreground">–</span>
                <input
                  type="date"
                  value={receiptDateTo}
                  onChange={e => { setReceiptDateTo(e.target.value); setReceiptOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  title="To date"
                />
                {/* Date presets — buttons on md+, dropdown on mobile */}
                <div className="hidden md:flex items-center gap-1">
                  {(["7d", "30d", "month"] as const).map(p => (
                    <Button key={p} variant="outline" size="sm" className="h-7 text-xs" onClick={() => applyPreset(p, { from: setReceiptDateFrom, to: setReceiptDateTo, resetOffset: () => setReceiptOffset(0) })}>
                      {p === "7d" ? "7d" : p === "30d" ? "30d" : "Month"}
                    </Button>
                  ))}
                </div>
                <select
                  className="md:hidden h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  defaultValue=""
                  onChange={e => { if (e.target.value) { applyPreset(e.target.value as "7d" | "30d" | "month", { from: setReceiptDateFrom, to: setReceiptDateTo, resetOffset: () => setReceiptOffset(0) }); e.target.value = ""; } }}
                >
                  <option value="" disabled>Preset…</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="month">This month</option>
                </select>
                {(receiptDateFrom || receiptDateTo) && (
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setReceiptDateFrom(""); setReceiptDateTo(""); setReceiptOffset(0); }}>Clear dates</Button>
                )}
                {receiptSectionHasFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground border border-dashed border-muted-foreground/40"
                    onClick={clearReceiptSectionFilters}
                    title="Clear all Receipt Log filters"
                  >
                    <FilterX className="w-3 h-3" />
                    Clear section
                  </Button>
                )}
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={handleExportReceiptCsv} disabled={!receiptLog || receiptLog.length === 0}>
                  <FileDown className="w-3 h-3" />CSV
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setReceiptOffset(0); refetchLog(); }} className="h-7 text-xs gap-1">
                  <RefreshCw className="w-3 h-3" />Refresh
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {logLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : !receiptLog || receiptLog.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No receipts match the current filters</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Loan #</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Recipient</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Trigger</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Sent By</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Status</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground print:hidden">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receiptLog.map(entry => (
                        <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-4 py-2.5 font-mono text-xs">{entry.loanNumber ?? "—"}</td>
                          <td className="px-4 py-2.5">
                            <div className="text-sm">{entry.recipientName ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">{entry.recipientEmail}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="outline" className="text-xs capitalize">{entry.triggeredBy}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">{entry.actorName ?? "—"}</td>
                          <td className="px-4 py-2.5">
                            {entry.sent
                              ? <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 text-xs">Sent</Badge>
                              : <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0 text-xs" title={entry.errorMessage ?? ""}>Failed</Badge>
                            }
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">{new Date(entry.sentAt).toLocaleString()}</td>
                          <td className="px-4 py-2.5 print:hidden">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs"
                                onClick={() => setDrillDownDealId(entry.dealId)}
                              >
                                View<ChevronRight className="w-3 h-3 ml-0.5" />
                              </Button>
                              {!entry.sent && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-6 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
                                  disabled={retryMutation.isPending}
                                  onClick={() => retryMutation.mutate({ logId: entry.id })}
                                >
                                  {retryMutation.isPending ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <RefreshCw className="w-2.5 h-2.5" />}
                                  Retry
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* Pagination */}
                <div className="flex items-center justify-between px-4 py-3 border-t print:hidden">
                  <p className="text-xs text-muted-foreground">
                    Showing {receiptOffset + 1}–{receiptOffset + (receiptLog?.length ?? 0)}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={receiptOffset === 0}
                      onClick={() => setReceiptOffset(Math.max(0, receiptOffset - RECEIPT_LOG_PAGE))}
                    >Previous</Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={(receiptLog?.length ?? 0) < RECEIPT_LOG_PAGE}
                      onClick={() => setReceiptOffset(receiptOffset + RECEIPT_LOG_PAGE)}
                    >Next</Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reminder Log Tab */}
      {activeTab === "reminders" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-sm font-semibold">Reminder Dispatch Log</CardTitle>
              <div className="flex items-center gap-2 flex-wrap print:hidden">
                {/* Search */}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="Search loan #, name, email…"
                    value={reminderSearchInput}
                    onChange={e => setReminderSearchInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleReminderSearch()}
                    className="h-7 text-xs px-2 rounded border border-input bg-background w-44 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleReminderSearch}>Search</Button>
                  {reminderSearch && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setReminderSearch(""); setReminderSearchInput(""); setReminderLogOffset(0); }}>Clear</Button>
                  )}
                </div>
                {/* Status filter */}
                <select
                  value={reminderStatusFilter}
                  onChange={e => { setReminderStatusFilter(e.target.value as "all" | "sent" | "failed"); setReminderLogOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="all">All</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
                {/* Date range */}
                <input
                  type="date"
                  value={reminderDateFrom}
                  onChange={e => { setReminderDateFrom(e.target.value); setReminderLogOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  title="From date"
                />
                <span className="text-xs text-muted-foreground">–</span>
                <input
                  type="date"
                  value={reminderDateTo}
                  onChange={e => { setReminderDateTo(e.target.value); setReminderLogOffset(0); }}
                  className="h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  title="To date"
                />
                {/* Date presets — buttons on md+, dropdown on mobile */}
                <div className="hidden md:flex items-center gap-1">
                  {(["7d", "30d", "month"] as const).map(p => (
                    <Button key={p} variant="outline" size="sm" className="h-7 text-xs" onClick={() => applyPreset(p, { from: setReminderDateFrom, to: setReminderDateTo, resetOffset: () => setReminderLogOffset(0) })}>
                      {p === "7d" ? "7d" : p === "30d" ? "30d" : "Month"}
                    </Button>
                  ))}
                </div>
                <select
                  className="md:hidden h-7 text-xs px-2 rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                  defaultValue=""
                  onChange={e => { if (e.target.value) { applyPreset(e.target.value as "7d" | "30d" | "month", { from: setReminderDateFrom, to: setReminderDateTo, resetOffset: () => setReminderLogOffset(0) }); e.target.value = ""; } }}
                >
                  <option value="" disabled>Preset…</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="month">This month</option>
                </select>
                {(reminderDateFrom || reminderDateTo) && (
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setReminderDateFrom(""); setReminderDateTo(""); setReminderLogOffset(0); }}>Clear dates</Button>
                )}
                {reminderSectionHasFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground border border-dashed border-muted-foreground/40"
                    onClick={clearReminderSectionFilters}
                    title="Clear all Reminder Log filters"
                  >
                    <FilterX className="w-3 h-3" />
                    Clear section
                  </Button>
                )}
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={handleExportReminderCsv} disabled={!reminderLog || reminderLog.length === 0}>
                  <FileDown className="w-3 h-3" />CSV
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setReminderLogOffset(0); refetchReminderLog(); }} className="h-7 text-xs gap-1">
                  <RefreshCw className="w-3 h-3" />Refresh
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {reminderLogLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : !reminderLog || reminderLog.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <BellOff className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No reminders match the current filters</p>
              </div>
            ) : (
              <>
                {/* Summary stat bar */}
                {reminderLog.length > 0 && (() => {
                  const sent = reminderLog.filter(e => e.sent).length;
                  const failed = reminderLog.filter(e => !e.sent).length;
                  const rate = reminderLog.length > 0 ? ((sent / reminderLog.length) * 100).toFixed(0) : "0";
                  return (
                    <div className="flex items-center gap-4 px-4 py-2.5 bg-muted/30 border-b text-xs text-muted-foreground">
                      <span>Showing {reminderLog.length} entries</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">{sent} sent</span>
                      {failed > 0 && <span className="text-red-500 font-medium">{failed} failed</span>}
                      <span>{rate}% success rate</span>
                    </div>
                  );
                })()}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Loan #</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Recipient</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Trigger</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Status</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground print:hidden">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reminderLog.map(entry => (
                        <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-4 py-2.5 font-mono text-xs">{entry.loanNumber ?? "—"}</td>
                          <td className="px-4 py-2.5">
                            <div className="text-sm">{entry.recipientName ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">{entry.recipientEmail}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="outline" className="text-xs capitalize">{entry.triggeredBy}</Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            {entry.sent
                              ? <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 text-xs">Sent</Badge>
                              : <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0 text-xs" title={entry.errorMessage ?? ""}>Failed</Badge>
                            }
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {new Date(entry.sentAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 print:hidden">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs"
                                onClick={() => setDrillDownDealId(entry.dealId)}
                              >
                                View<ChevronRight className="w-3 h-3 ml-0.5" />
                              </Button>
                              {!entry.sent && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-6 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
                                  disabled={retryReminderMutation.isPending}
                                  onClick={() => retryReminderMutation.mutate({ logId: entry.id })}
                                >
                                  {retryReminderMutation.isPending ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <RefreshCw className="w-2.5 h-2.5" />}
                                  Retry
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* Pagination */}
                <div className="flex items-center justify-between px-4 py-3 border-t print:hidden">
                  <p className="text-xs text-muted-foreground">
                    Showing {reminderLogOffset + 1}–{reminderLogOffset + (reminderLog?.length ?? 0)}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={reminderLogOffset === 0}
                      onClick={() => setReminderLogOffset(Math.max(0, reminderLogOffset - REMINDER_LOG_PAGE))}
                    >Previous</Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={(reminderLog?.length ?? 0) < REMINDER_LOG_PAGE}
                      onClick={() => setReminderLogOffset(reminderLogOffset + REMINDER_LOG_PAGE)}
                    >Next</Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "summary" && (
        isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Total Billed</p>
                    <p className="text-2xl font-bold mt-1">{fmt(data?.totalBilled ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{data?.feeCount ?? 0} fee line items</p>
                  </div>
                  <DollarSign className="w-5 h-5 text-muted-foreground mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Collected</p>
                    <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">{fmt(data?.totalCollected ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{collectionRate.toFixed(1)}% collection rate</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Pending</p>
                    <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">{fmt(data?.totalPending ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Outstanding balance</p>
                  </div>
                  <TrendingUp className="w-5 h-5 text-amber-500 mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Waived</p>
                    <p className="text-2xl font-bold mt-1 text-slate-500">{fmt(data?.totalWaived ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Forgiven fees</p>
                  </div>
                  <XCircle className="w-5 h-5 text-slate-400 mt-0.5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 6-month Email Activity Trend Chart */}
          <EmailActivityTrendChart />

          {/* Collection rate bar + chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex-1 h-4 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.min(collectionRate, 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold w-12 text-right">{collectionRate.toFixed(1)}%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {fmt(data?.totalCollected ?? 0)} collected of {fmt(data?.totalBilled ?? 0)} billed
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Fee Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ height: 120 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 16, top: 4, bottom: 4 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="label" width={64} tick={{ fontSize: 11 }} />
                      <RechartsTooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Deal-level table */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Top Deals by Outstanding Fees</CardTitle>
                {someSelected && (
                  <div className="flex items-center gap-2 print:hidden">
                    <p className="text-xs text-muted-foreground">{selectedDealIds.size} selected</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                      onClick={() => setReEnableDialogOpen(true)}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Re-enable Reminders ({selectedDealIds.size})
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/30"
                      onClick={() => setSuppressDialogOpen(true)}
                    >
                      <BellOff className="w-3 h-3" />
                      Suppress Reminders ({selectedDealIds.size})
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() => setBulkDialogOpen(true)}
                    >
                      <Mail className="w-3 h-3" />
                      Send Receipts ({selectedDealIds.size})
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {dealSummaries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <DollarSign className="w-7 h-7 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No deals with fee data in this period</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b border-t">
                      <tr>
                        <th className="px-4 py-2.5 w-10 print:hidden">
                          <Checkbox
                            checked={allSelected}
                            onCheckedChange={toggleSelectAll}
                            aria-label="Select all deals"
                          />
                        </th>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Loan #</th>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Borrower</th>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Product</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Total Fees</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Collected</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Outstanding</th>
                        <th className="px-4 py-2.5 print:hidden"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {dealSummaries.map(d => (
                        <tr
                          key={d.dealId}
                          className={`hover:bg-muted/30 transition-colors cursor-pointer ${selectedDealIds.has(d.dealId) ? "bg-blue-50/50 dark:bg-blue-950/20" : ""}`}
                          onClick={() => setDrillDownDealId(d.dealId)}
                        >
                          <td className="px-4 py-3 print:hidden" onClick={e => e.stopPropagation()}>
                            <Checkbox
                              checked={selectedDealIds.has(d.dealId)}
                              onCheckedChange={() => toggleDeal(d.dealId)}
                              aria-label={`Select ${d.loanNumber}`}
                            />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{d.loanNumber ?? "—"}</td>
                          <td className="px-4 py-3">{d.borrowerName || "—"}</td>
                          <td className="px-4 py-3 capitalize text-xs text-muted-foreground">{d.productType ?? "—"}</td>
                          <td className="px-4 py-3 text-right font-mono">{fmt(d.totalFees)}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">{fmt(d.collected)}</td>
                          <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">{fmt(d.outstanding)}</td>
                          <td className="px-4 py-3 text-right print:hidden">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={e => { e.stopPropagation(); setDrillDownDealId(d.dealId); }}
                            >
                              Details
                              <ChevronRight className="w-3 h-3 ml-0.5" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
           </>
        )
      )}

      {/* Suppress Reminders confirmation dialog */}
      <Dialog open={suppressDialogOpen} onOpenChange={setSuppressDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suppress Automated Reminders</DialogTitle>
            <DialogDescription>
              This will disable automated fee reminder emails for the {selectedDealIds.size} selected deal{selectedDealIds.size !== 1 ? 's' : ''}.
              Loan officers can re-enable reminders per deal from the Deal Detail page.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <div className="rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-sm text-amber-800 dark:text-amber-300">
              <BellOff className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              {selectedDealIds.size} deal{selectedDealIds.size !== 1 ? 's' : ''} will stop receiving automated fee reminders.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuppressDialogOpen(false)} disabled={bulkOptOutMutation.isPending}>Cancel</Button>
            <Button
              variant="default"
              className="gap-1.5"
              disabled={bulkOptOutMutation.isPending}
              onClick={() => bulkOptOutMutation.mutate({ dealIds: Array.from(selectedDealIds), optOut: true })}
            >
              {bulkOptOutMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellOff className="w-3.5 h-3.5" />}
              {bulkOptOutMutation.isPending ? 'Suppressing…' : `Suppress ${selectedDealIds.size} Deal${selectedDealIds.size !== 1 ? 's' : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Saved Filter Presets Sheet ──────────────────────────────────────────── */}
      <Sheet open={presetPanelOpen} onOpenChange={setPresetPanelOpen}>
        <SheetContent side="right" className="w-80 sm:w-96 flex flex-col gap-0 p-0">
          <SheetHeader className="px-5 pt-5 pb-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4 text-primary" />
              Saved Filter Presets
            </SheetTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Save the current filter state as a named preset to quickly restore it later.
            </p>
          </SheetHeader>

          {/* Save new preset */}
          <div className="px-5 py-4 border-b bg-muted/30">
            <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Save Current Filters</p>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Q1 Overdue"
                value={newPresetName}
                onChange={e => setNewPresetName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && savePreset()}
                className="h-8 text-sm flex-1"
                maxLength={40}
              />
              <Button size="sm" className="h-8 gap-1.5" onClick={savePreset} disabled={!newPresetName.trim()}>
                <Plus className="w-3.5 h-3.5" />
                Save
              </Button>
            </div>
            {!hasActiveFilters && (
              <p className="text-xs text-muted-foreground mt-2">
                No active filters — apply filters first to save a meaningful preset.
              </p>
            )}
          </div>

          {/* Preset list */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {savedPresets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Bookmark className="w-8 h-8 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No presets saved yet.</p>
                <p className="text-xs text-muted-foreground mt-1">Apply filters above and save them here.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {savedPresets.length} saved preset{savedPresets.length !== 1 ? "s" : ""}
                  </p>
                  <button
                    onClick={() => setSortByUsage(v => !v)}
                    className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border transition-colors ${
                      sortByUsage
                        ? "bg-primary/10 text-primary border-primary/30"
                        : "text-muted-foreground border-muted-foreground/20 hover:border-muted-foreground/40"
                    }`}
                    title={sortByUsage ? "Currently sorted by most used — click to restore manual order" : "Sort by most used"}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M7 12h10M11 18h2"/></svg>
                    {sortByUsage ? "Most used" : "Sort: manual"}
                  </button>
                </div>
                {sortedPresets.map(preset => (
                  <div
                    key={preset.id}
                    draggable
                    onDragStart={() => handleDragStart(preset.id)}
                    onDragOver={(e) => handleDragOver(e, preset.id)}
                    onDrop={() => handleDrop(preset.id)}
                    onDragEnd={handleDragEnd}
                    className={`group flex items-start justify-between rounded-lg border bg-card p-3 hover:bg-muted/40 transition-colors cursor-grab active:cursor-grabbing ${
                      dragOverId === preset.id ? "border-primary/60 bg-primary/5" : ""
                    }`}
                  >
                    {renamingPresetId === preset.id ? (
                      /* ── Inline rename mode ── */
                      <div className="flex-1 flex gap-1.5 items-center" onClick={e => e.stopPropagation()}>
                        <Input
                          autoFocus
                          value={renameValue}
                          onChange={e => setRenameValue(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter") commitRename(preset.id);
                            if (e.key === "Escape") setRenamingPresetId(null);
                          }}
                          className="h-7 text-sm flex-1"
                          maxLength={40}
                        />
                        <Button size="sm" className="h-7 px-2 text-xs" onClick={() => commitRename(preset.id)}>Save</Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setRenamingPresetId(null)}>Cancel</Button>
                      </div>
                    ) : (
                      /* ── Normal view mode ── */
                      <>
                        {/* Colour dot */}
                        {preset.labelColor && (
                          <span
                            className="mt-1 mr-2 shrink-0 w-2.5 h-2.5 rounded-full"
                            style={{ background: preset.labelColor }}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <button
                            className="w-full text-left"
                            onClick={() => applyPresetFilters(preset)}
                            title="Apply preset and close panel"
                          >
                            <div className="flex items-center gap-1.5">
                              {preset.pinned && <Pin className="w-3 h-3 text-primary shrink-0" />}
                              <p className="text-sm font-medium text-foreground truncate">{preset.name}</p>
                              {(preset.useCount ?? 0) > 0 && (
                                <span className="ml-auto shrink-0 text-[10px] font-semibold bg-primary/10 text-primary rounded-full px-1.5 py-0.5 leading-none">
                                  {preset.useCount}×
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {preset.filters.activeTab === "summary" ? "Summary" : preset.filters.activeTab === "history" ? "Receipt History" : "Reminder Log"}
                              {" · "}
                              {preset.filters.appliedStart} – {preset.filters.appliedEnd}
                            </p>
                            <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                              Saved {new Date(preset.savedAt).toLocaleDateString()}
                              {preset.lastUsedAt ? (
                                <span className="ml-2 text-muted-foreground/50">· Last used {relativeTime(preset.lastUsedAt)}</span>
                              ) : (
                                <span className="ml-2 text-muted-foreground/40">· Never used</span>
                              )}
                            </p>
                          </button>
                          {/* Description — display or inline edit */}
                          {editingDescId === preset.id ? (
                            <div className="mt-2 flex gap-1.5 items-start" onClick={e => e.stopPropagation()}>
                              <textarea
                                autoFocus
                                rows={2}
                                maxLength={200}
                                value={descValue}
                                onChange={e => setDescValue(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commitDesc(preset.id); }
                                  if (e.key === "Escape") setEditingDescId(null);
                                }}
                                placeholder="e.g. Q1 overdue — check before board meeting"
                                className="flex-1 text-xs rounded border bg-background px-2 py-1 resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
                              />
                              <div className="flex flex-col gap-1">
                                <Button size="sm" className="h-6 px-2 text-[11px]" onClick={() => commitDesc(preset.id)}>Save</Button>
                                <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => setEditingDescId(null)}>Cancel</Button>
                              </div>
                            </div>
                          ) : preset.description ? (
                            <button
                              className="mt-1.5 w-full text-left text-[11px] text-muted-foreground italic leading-relaxed hover:text-foreground transition-colors"
                              onClick={e => { e.stopPropagation(); startEditDesc(preset); }}
                              title="Click to edit description"
                            >
                              {preset.description}
                            </button>
                          ) : null}
                          <div className="mt-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[11px] bg-transparent"
                              onClick={() => applyPresetFilters(preset)}
                            >
                              Apply &amp; Close
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                              onClick={() => applyPresetFiltersAndStay(preset)}
                              title="Apply preset and keep panel open to compare"
                            >
                              Apply &amp; Stay
                            </Button>
                            {/* Add / edit description */}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                              onClick={e => { e.stopPropagation(); startEditDesc(preset); }}
                              title={preset.description ? "Edit note" : "Add a note"}
                            >
                              {preset.description ? "Edit note" : "+ Note"}
                            </Button>
                            {/* Colour label picker */}
                            <div className="flex gap-0.5 ml-1">
                              {PRESET_COLOURS.map(c => (
                                <button
                                  key={c.value || "none"}
                                  title={c.label}
                                  onClick={() => setPresetLabelColor(preset.id, c.value)}
                                  className={`w-3.5 h-3.5 rounded-full border transition-transform hover:scale-110 ${
                                    (preset.labelColor ?? "") === c.value
                                      ? "border-foreground scale-110"
                                      : "border-muted-foreground/30"
                                  }`}
                                  style={{ background: c.value || "transparent" }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-0.5 ml-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          {/* Pin toggle */}
                          <Button
                            variant="ghost"
                            size="sm"
                            className={`h-7 w-7 p-0 ${
                              preset.pinned
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                            onClick={() => togglePin(preset.id)}
                            title={preset.pinned ? "Unpin preset" : "Pin to top"}
                          >
                            {preset.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => startRename(preset)}
                            title="Rename preset"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => deletePreset(preset.id)}
                            title="Delete preset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Export / Import footer ── */}
          <div className="border-t mt-auto pt-4 px-6 pb-6 space-y-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Backup &amp; Restore</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 gap-1.5 text-xs bg-transparent"
                onClick={exportPresetsAsJson}
                disabled={savedPresets.length === 0}
              >
                <FileDown className="w-3.5 h-3.5" />
                Export JSON
              </Button>
              <label className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-1.5 text-xs bg-transparent cursor-pointer"
                  asChild
                >
                  <span>
                    <Upload className="w-3.5 h-3.5" />
                    Import JSON
                  </span>
                </Button>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={handleImportPresets}
                />
              </label>
            </div>
            {importError && (
              <p className="text-xs text-destructive">{importError}</p>
            )}
            <p className="text-[10px] text-muted-foreground/60">
              Export saves all presets as a JSON file. Import merges presets from a previously exported file (max 10 total).
            </p>
          </div>
        </SheetContent>
      </Sheet>

      {/* Import conflict resolution dialog */}
      <Dialog open={conflictDialogOpen} onOpenChange={setConflictDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Preset Name Conflict</DialogTitle>
            <DialogDescription>
              {importConflicts.length > 0 && (
                <>Conflict {currentConflictIdx + 1} of {importConflicts.length}: the imported preset has the same ID as an existing one but a different name.</>
              )}
            </DialogDescription>
          </DialogHeader>
          {importConflicts[currentConflictIdx] && (
            <div className="space-y-3 py-1">
              <div className="rounded-lg border bg-muted/40 p-3 space-y-1">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Existing</p>
                <p className="text-sm font-medium">{importConflicts[currentConflictIdx].existing.name}</p>
                <p className="text-xs text-muted-foreground">
                  {importConflicts[currentConflictIdx].existing.filters.appliedStart} – {importConflicts[currentConflictIdx].existing.filters.appliedEnd}
                </p>
              </div>
              <div className="rounded-lg border bg-primary/5 border-primary/20 p-3 space-y-1">
                <p className="text-xs text-primary font-medium uppercase tracking-wide">Incoming</p>
                <p className="text-sm font-medium">{importConflicts[currentConflictIdx].incoming.name}</p>
                <p className="text-xs text-muted-foreground">
                  {importConflicts[currentConflictIdx].incoming.filters.appliedStart} – {importConflicts[currentConflictIdx].incoming.filters.appliedEnd}
                </p>
              </div>
            </div>
          )}
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent" onClick={() => resolveConflict("keep")}>
              <span className="text-xs font-semibold w-12 shrink-0 text-muted-foreground">KEEP</span>
              Keep existing, discard incoming
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent" onClick={() => resolveConflict("replace")}>
              <span className="text-xs font-semibold w-12 shrink-0 text-primary">REPLACE</span>
              Replace existing with incoming
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent" onClick={() => resolveConflict("both")}>
              <span className="text-xs font-semibold w-12 shrink-0 text-emerald-600">BOTH</span>
              Keep both (incoming renamed)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Re-enable Reminders confirmation dialog */}
      <Dialog open={reEnableDialogOpen} onOpenChange={setReEnableDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Re-enable Automated Reminders</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Automated fee reminders will be re-enabled for the following {selectedDealIds.size} deal{selectedDealIds.size !== 1 ? 's' : ''}:
            </p>
            <div className="max-h-40 overflow-y-auto rounded border p-3 space-y-1">
              {Array.from(selectedDealIds).map(id => {
                const d = dealSummaries.find(x => x.dealId === id);
                return (
                  <div key={id} className="flex items-center justify-between text-sm">
                    <span className="font-mono text-xs">{d?.loanNumber ?? `Deal #${id}`}</span>
                    <span className="text-muted-foreground text-xs">{d?.borrowerName ?? ""}</span>
                  </div>
                );
              })}
            </div>
            <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-sm text-emerald-800 dark:text-emerald-300">
              <RefreshCw className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              {selectedDealIds.size} deal{selectedDealIds.size !== 1 ? 's' : ''} will resume receiving automated fee reminders.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReEnableDialogOpen(false)} disabled={bulkOptOutMutation.isPending}>Cancel</Button>
            <Button
              variant="default"
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
              disabled={bulkOptOutMutation.isPending}
              onClick={() => bulkOptOutMutation.mutate({ dealIds: Array.from(selectedDealIds), optOut: false })}
            >
              {bulkOptOutMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {bulkOptOutMutation.isPending ? 'Updating…' : `Re-enable ${selectedDealIds.size} Deal${selectedDealIds.size !== 1 ? 's' : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
