/**
 * Tasks Page — Batch 46
 *
 * Two tabs:
 *  1. My Tasks — open tasks assigned to the current user across all deals
 *     + priority filter chips (All / High / Critical)
 *     + due-date sort toggle (asc / desc)
 *  2. Escalation History — audit_log entries for action = "priority_escalated"
 *     + task-title search box
 *     + checkbox column + bulk "Reset to medium" action
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Loader2, RefreshCw, ClipboardList, TrendingUp, Eye,
  AlertTriangle, TrendingDown, ArrowUpDown, ArrowUp, ArrowDown, Search, X, Download,
} from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

// ── Priority badge colours ────────────────────────────────────────────────────
const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-red-100 text-red-800 border-red-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  low: "bg-gray-100 text-gray-600 border-gray-200",
};
const STATUS_COLORS: Record<string, string> = {
  pending: "bg-blue-100 text-blue-800 border-blue-200",
  in_progress: "bg-indigo-100 text-indigo-800 border-indigo-200",
  completed: "bg-green-100 text-green-800 border-green-200",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

// ── Priority filter chips ─────────────────────────────────────────────────────
type PriorityFilter = "all" | "high" | "critical";
const PRIORITY_CHIPS: { value: PriorityFilter; label: string; className: string }[] = [
  { value: "all", label: "All", className: "bg-muted text-muted-foreground hover:bg-muted/80" },
  { value: "high", label: "High", className: "bg-orange-100 text-orange-800 border border-orange-200 hover:bg-orange-200" },
  { value: "critical", label: "Critical", className: "bg-red-100 text-red-800 border border-red-200 hover:bg-red-200" },
];

// ── CSV export helper ────────────────────────────────────────────────────────
function downloadCsv(rows: Record<string, unknown>[], filename: string) {
  if (rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csv = [keys.join(","), ...rows.map((r) => keys.map((k) => escape(r[k])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── My Tasks tab ─────────────────────────────────────────────────────────────
type DueSortDir = "asc" | "desc" | "none";

function MyTasksTab() {
  const { data: tasks, isLoading, refetch } = trpc.tasks.getMyTasks.useQuery(undefined);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [dueSortDir, setDueSortDir] = useState<DueSortDir>("none");
  const [, navigate] = useLocation();

  // Cycle: none → asc → desc → none
  function cycleDueSort() {
    setDueSortDir((prev) => (prev === "none" ? "asc" : prev === "asc" ? "desc" : "none"));
  }

  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    let result = priorityFilter === "all" ? tasks : tasks.filter((t: any) => t.priority === priorityFilter);
    if (dueSortDir !== "none") {
      result = [...result].sort((a, b) => {
        // Null-last in both directions:
        //   asc  → missing due date = Infinity  (sinks to bottom)
        //   desc → missing due date = -Infinity (sinks to bottom)
        const sentinel = dueSortDir === "asc" ? Infinity : -Infinity;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : sentinel;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : sentinel;
        return dueSortDir === "asc" ? da - db : db - da;
      });
    }
    return result;
  }, [tasks, priorityFilter, dueSortDir]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const now = new Date();

  const DueSortIcon = dueSortDir === "asc" ? ArrowUp : dueSortDir === "desc" ? ArrowDown : ArrowUpDown;

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {filteredTasks.length} task{filteredTasks.length !== 1 ? "s" : ""}
          {priorityFilter !== "all" ? ` with ${priorityFilter} priority` : " assigned to you"}
          {dueSortDir !== "none" && (
            <span className="ml-1 text-xs text-blue-600">
              · sorted by due date {dueSortDir === "asc" ? "(earliest first)" : "(latest first)"}
            </span>
          )}
        </p>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* Filter + sort row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium mr-1">Priority:</span>
          {PRIORITY_CHIPS.map((chip) => (
            <button
              key={chip.value}
              onClick={() => setPriorityFilter(chip.value)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${chip.className} ${
                priorityFilter === chip.value
                  ? "ring-2 ring-offset-1 ring-current opacity-100"
                  : "opacity-70"
              }`}
            >
              {chip.label}
              {chip.value !== "all" && tasks && (
                <span className="ml-1 opacity-60">
                  ({tasks.filter((t: any) => t.priority === chip.value).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Due-date sort toggle */}
        <Button
          variant="outline"
          size="sm"
          onClick={cycleDueSort}
          className={`text-xs gap-1.5 ${dueSortDir !== "none" ? "border-blue-400 text-blue-700 bg-blue-50" : ""}`}
          title={
            dueSortDir === "none"
              ? "Sort by due date (earliest first)"
              : dueSortDir === "asc"
              ? "Sort by due date (latest first)"
              : "Clear due-date sort"
          }
        >
          <DueSortIcon className="w-3.5 h-3.5" />
          Due Date
          {dueSortDir !== "none" && (
            <span className="ml-0.5 text-blue-500">{dueSortDir === "asc" ? "↑" : "↓"}</span>
          )}
        </Button>
      </div>

      {/* Table or empty state */}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <ClipboardList className="w-10 h-10 text-muted-foreground/40 mb-3" />
          <p className="font-medium text-muted-foreground">
            {priorityFilter === "all" ? "No open tasks assigned to you" : `No ${priorityFilter}-priority tasks`}
          </p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            {priorityFilter === "all"
              ? "Tasks from deals will appear here once assigned"
              : "Try selecting a different priority filter above"}
          </p>
        </div>
      ) : (
        <Card className="border shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Deal</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      onClick={cycleDueSort}
                      title="Toggle due-date sort"
                    >
                      Due Date
                      <DueSortIcon className={`w-3 h-3 ${dueSortDir !== "none" ? "text-blue-600" : "text-muted-foreground/50"}`} />
                    </button>
                  </TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTasks.map((task: any) => {
                  const isOverdue = task.dueDate && new Date(task.dueDate) < now;
                  return (
                    <TableRow
                      key={task.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/deals/${task.dealId}`)}
                    >
                      <TableCell>
                        <p className="text-sm font-medium">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{task.description}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-muted-foreground">{task.dealTitle ?? `Deal #${task.dealId}`}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs capitalize ${PRIORITY_COLORS[task.priority] ?? ""}`}>
                          {task.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs capitalize ${STATUS_COLORS[task.status] ?? ""}`}>
                          {task.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {task.dueDate ? (
                          <span className={`text-xs ${isOverdue ? "text-red-600 font-semibold" : "text-muted-foreground"}`}>
                            {isOverdue && <AlertTriangle className="w-3 h-3 inline mr-1" />}
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs capitalize text-muted-foreground">{task.source}</span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Date range preset helpers ────────────────────────────────────────────────
type DatePreset = "7d" | "30d" | "90d" | "custom" | "all";
const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "all",    label: "All time" },
  { value: "7d",    label: "Last 7 days" },
  { value: "30d",   label: "Last 30 days" },
  { value: "90d",   label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

function presetToDates(preset: DatePreset, customFrom: string, customTo: string): { from: Date | null; to: Date | null } {
  const now = new Date();
  if (preset === "7d")  return { from: new Date(now.getTime() - 7  * 86400000), to: now };
  if (preset === "30d") return { from: new Date(now.getTime() - 30 * 86400000), to: now };
  if (preset === "90d") return { from: new Date(now.getTime() - 90 * 86400000), to: now };
  if (preset === "custom") {
    return {
      from: customFrom ? new Date(customFrom) : null,
      to:   customTo   ? new Date(customTo + "T23:59:59") : null,
    };
  }
  return { from: null, to: null }; // "all"
}

// ── Escalation History tab ────────────────────────────────────────────────────
function EscalationHistoryTab() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const utils = trpc.useUtils();

  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLog, setSelectedLog] = useState<Record<string, unknown> | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Date range filter state
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo,   setCustomTo]   = useState("");

  const { data, isLoading, refetch } = trpc.audit.list.useQuery({
    tenantId,
    entityType: "deal_task",
    action: "priority_escalated",
    page,
    limit: 50,
  }, { enabled: !!localUser });

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;

  // Date range filter + client-side task-title search
  const filteredLogs = useMemo(() => {
    const { from, to } = presetToDates(datePreset, customFrom, customTo);
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      // Date range
      if (from || to) {
        const ts = new Date(log.createdAt).getTime();
        if (from && ts < from.getTime()) return false;
        if (to   && ts > to.getTime())   return false;
      }
      // Title search
      if (q) {
        const meta = (log.metadata ?? {}) as Record<string, unknown>;
        const title = String(meta.taskTitle ?? `Task #${log.entityId}`).toLowerCase();
        if (!title.includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchQuery, datePreset, customFrom, customTo]);

  // Bulk reset-to-medium mutation
  const bulkReset = trpc.tasks.bulkUpdateTasks.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.updated} task${result.updated !== 1 ? "s" : ""} reset to medium priority.`);
      setSelectedIds(new Set());
      void refetch();
      void utils.tasks.getMyOpenTaskCount.invalidate();
      void utils.tasks.getMyTasks.invalidate();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  // Derive task IDs from selected audit log entity IDs
  const selectedTaskIds = useMemo(() => {
    return Array.from(selectedIds)
      .map((logId) => {
        const log = filteredLogs.find((l) => l.id === logId);
        return log ? Number(log.entityId) : null;
      })
      .filter((id): id is number => id !== null && !isNaN(id));
  }, [selectedIds, filteredLogs]);

  const allOnPageSelected = filteredLogs.length > 0 && filteredLogs.every((l) => selectedIds.has(l.id));

  function toggleSelectAll() {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLogs.map((l) => l.id)));
    }
  }

  function toggleRow(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleBulkReset() {
    if (selectedTaskIds.length === 0) return;
    bulkReset.mutate({ taskIds: selectedTaskIds, action: "reset_to_medium" });
  }

  function clearSearch() {
    setSearchQuery("");
    setSelectedIds(new Set());
  }

  return (
    <div className="space-y-4">
      {/* Date range filter chips */}
      <div className="flex flex-wrap items-center gap-2">
        {DATE_PRESETS.map((p) => (
          <button
            key={p.value}
            onClick={() => { setDatePreset(p.value); setPage(1); setSelectedIds(new Set()); }}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              datePreset === p.value
                ? "bg-amber-100 border-amber-400 text-amber-800"
                : "bg-muted border-border text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {p.label}
          </button>
        ))}
        {datePreset === "custom" && (
          <div className="flex items-center gap-1.5 ml-1">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => { setCustomFrom(e.target.value); setPage(1); }}
              className="h-7 text-xs border border-border rounded px-2 bg-background text-foreground"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => { setCustomTo(e.target.value); setPage(1); }}
              className="h-7 text-xs border border-border rounded px-2 bg-background text-foreground"
            />
          </div>
        )}
      </div>

      {/* Header row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Search box */}
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search by task title…"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSelectedIds(new Set()); }}
              className="pl-8 h-8 text-sm"
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-sm text-muted-foreground whitespace-nowrap">
            {searchQuery
              ? `${filteredLogs.length} of ${total} event${total !== 1 ? "s" : ""}`
              : `${total} escalation event${total !== 1 ? "s" : ""} recorded`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
              onClick={handleBulkReset}
              disabled={bulkReset.isPending}
            >
              {bulkReset.isPending ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 mr-1.5" />
              )}
              Reset {selectedIds.size} to Medium
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            disabled={filteredLogs.length === 0}
            onClick={() => {
              const rows = filteredLogs.map((log) => {
                const meta = (log.metadata ?? {}) as Record<string, unknown>;
                const before = (log.before ?? {}) as Record<string, unknown>;
                const after = (log.after ?? {}) as Record<string, unknown>;
                return {
                  timestamp: new Date(log.createdAt).toLocaleString(),
                  task_id: log.entityId,
                  task_title: String(meta.taskTitle ?? `Task #${log.entityId}`),
                  deal_id: String(meta.dealId ?? ""),
                  priority_before: String(before.priority ?? "medium"),
                  priority_after: String(after.priority ?? "high"),
                  days_overdue: String(meta.overdueDays ?? ""),
                  threshold_days: String(meta.thresholdDays ?? ""),
                };
              });
              const ts = new Date().toISOString().slice(0, 10);
              downloadCsv(rows as Record<string, unknown>[], `escalation-history-${ts}.csv`);
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </Button>
          <Button variant="ghost" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      <Card className="border shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <TrendingUp className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="font-medium text-muted-foreground">
                {searchQuery ? `No escalation events matching "${searchQuery}"` : "No escalation events yet"}
              </p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                {searchQuery
                  ? "Try a different search term or clear the search"
                  : "Auto-escalations will appear here once the nightly cron promotes medium tasks to high priority"}
              </p>
              {searchQuery && (
                <Button variant="ghost" size="sm" className="mt-3" onClick={clearSearch}>
                  Clear search
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allOnPageSelected}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all on page"
                    />
                  </TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead>Before → After</TableHead>
                  <TableHead>Days Overdue</TableHead>
                  <TableHead>Threshold</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => {
                  const meta = (log.metadata ?? {}) as Record<string, unknown>;
                  const before = (log.before ?? {}) as Record<string, unknown>;
                  const after = (log.after ?? {}) as Record<string, unknown>;
                  const isSelected = selectedIds.has(log.id);
                  const taskTitle = String(meta.taskTitle ?? `Task #${log.entityId}`);

                  // Highlight search match in title
                  const q = searchQuery.trim().toLowerCase();
                  let titleEl: React.ReactNode = taskTitle;
                  if (q) {
                    const idx = taskTitle.toLowerCase().indexOf(q);
                    if (idx !== -1) {
                      titleEl = (
                        <>
                          {taskTitle.slice(0, idx)}
                          <mark className="bg-yellow-200 text-yellow-900 rounded-sm px-0.5">
                            {taskTitle.slice(idx, idx + q.length)}
                          </mark>
                          {taskTitle.slice(idx + q.length)}
                        </>
                      );
                    }
                  }

                  return (
                    <TableRow key={log.id} className={isSelected ? "bg-amber-50/60" : undefined}>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleRow(log.id)}
                          aria-label={`Select escalation ${log.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{titleEl}</p>
                        {meta.dealId && (
                          <p className="text-xs text-muted-foreground">Deal #{String(meta.dealId)}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs">
                          <Badge variant="outline" className={`capitalize ${PRIORITY_COLORS[String(before.priority ?? "")] ?? "bg-gray-100 text-gray-600"}`}>
                            {String(before.priority ?? "medium")}
                          </Badge>
                          <span className="text-muted-foreground">→</span>
                          <Badge variant="outline" className={`capitalize ${PRIORITY_COLORS[String(after.priority ?? "")] ?? "bg-gray-100 text-gray-600"}`}>
                            {String(after.priority ?? "high")}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold text-amber-700">
                          {meta.overdueDays != null ? `${String(meta.overdueDays)}d` : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {meta.thresholdDays != null ? `${String(meta.thresholdDays)}d` : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setSelectedLog(log as unknown as Record<string, unknown>)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {total > 50 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Showing {(page - 1) * 50 + 1}–{Math.min(page * 50, total)} of {total}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * 50 >= total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Escalation Event Detail</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-muted-foreground">Task ID</p><p className="font-medium font-mono">#{String(selectedLog.entityId)}</p></div>
                <div><p className="text-xs text-muted-foreground">Timestamp</p><p className="font-medium">{new Date(String(selectedLog.createdAt)).toLocaleString()}</p></div>
              </div>
              {Boolean(selectedLog.metadata) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Metadata</p>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-40">{JSON.stringify(selectedLog.metadata as object, null, 2)}</pre>
                </div>
              )}
              {Boolean(selectedLog.before) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Before</p>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-24">{JSON.stringify(selectedLog.before as object, null, 2)}</pre>
                </div>
              )}
              {Boolean(selectedLog.after) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">After</p>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-24">{JSON.stringify(selectedLog.after as object, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Tasks() {
  const isLoading = false;
  const { data: myTasksData } = trpc.tasks.getMyTasks.useQuery(undefined);

  const overdueCount = (myTasksData ?? []).filter(
    (t: any) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed" && t.status !== "cancelled"
  ).length;

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Tasks</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground text-sm mt-0.5">Manage your open tasks and review escalation history</p>
      </div>

      <Tabs defaultValue="my-tasks">
        <TabsList>
          <TabsTrigger value="my-tasks" className="flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4" />
            My Tasks
            {overdueCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-red-500 text-white">
                {overdueCount > 99 ? "99+" : overdueCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="escalation-history" className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            Escalation History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="my-tasks" className="mt-4">
          <MyTasksTab />
        </TabsContent>

        <TabsContent value="escalation-history" className="mt-4">
          <EscalationHistoryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
