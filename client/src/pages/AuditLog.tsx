import { useState, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { Activity, RefreshCw, Loader2, Eye, Zap, Download, ShieldCheck, X } from "lucide-react";
import { PageSkeleton } from '@/components/PageSkeleton';

const ACTION_COLORS: Record<string, string> = {
  created: "bg-green-100 text-green-800 border-green-200",
  updated: "bg-blue-100 text-blue-800 border-blue-200",
  deleted: "bg-red-100 text-red-800 border-red-200",
  login: "bg-teal-100 text-teal-800 border-teal-200",
  login_failed: "bg-orange-100 text-orange-800 border-orange-200",
  disabled: "bg-gray-100 text-gray-600 border-gray-200",
  role_assigned: "bg-purple-100 text-purple-800 border-purple-200",
  role_removed: "bg-yellow-100 text-yellow-800 border-yellow-200",
  permissions_assigned: "bg-indigo-100 text-indigo-800 border-indigo-200",
};

const ENTITY_TYPES = ["user", "user_role", "role", "role_permissions", "tenant", "tenant_settings", "product_config", "fee_config", "deal_task"];

// Quick-filter presets: { label, entityType, action }
const QUICK_FILTERS = [
  { label: "Task Auto-Escalations", entityType: "deal_task", action: "priority_escalated", color: "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200" },
  { label: "Task Created", entityType: "deal_task", action: "created", color: "bg-green-100 text-green-800 border-green-300 hover:bg-green-200" },
  { label: "User Logins", entityType: "user", action: "login", color: "bg-teal-100 text-teal-800 border-teal-300 hover:bg-teal-200" },
  { label: "Role Changes", entityType: "user_role", action: "role_assigned", color: "bg-purple-100 text-purple-800 border-purple-300 hover:bg-purple-200" },
];

/** Access-request specific quick-filters — shown as a dedicated group */
const ACCESS_REQUEST_FILTERS = [
  { label: "Request Resolved", entityType: "access_request", action: "ACCESS_REQUEST_RESOLVED", color: "bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200" },
  { label: "Bulk Resolved", entityType: "access_request", action: "ACCESS_REQUEST_BULK_RESOLVED", color: "bg-indigo-100 text-indigo-800 border-indigo-300 hover:bg-indigo-200" },
  { label: "Role Granted", entityType: "access_request", action: "ACCESS_REQUEST_ROLE_GRANTED", color: "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200" },
];

/** SSE export state */
interface ExportState {
  status: "idle" | "running" | "done" | "error";
  percent: number | null;
  message: string;
  totalRows: number | null;
}

export default function AuditLog() {
  const { localUser } = useLocalAuth();
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState<string>("");
  const [action, setAction] = useState<string>("");
  const [selectedLog, setSelectedLog] = useState<Record<string, unknown> | null>(null);
  const [exportState, setExportState] = useState<ExportState>({
    status: "idle",
    percent: null,
    message: "",
    totalRows: null,
  });
  const esRef = useRef<EventSource | null>(null);

  const tenantId = localUser?.tenantId ?? 1;

  const { data, isLoading, refetch } = trpc.audit.list.useQuery({
    tenantId,
    entityType: entityType || undefined,
    action: action || undefined,
    page,
    limit: 50,
  }, { enabled: !!localUser });

  function applyPreset(preset: typeof QUICK_FILTERS[number]) {
    const isActive = entityType === preset.entityType && action === preset.action;
    if (isActive) {
      setEntityType("");
      setAction("");
    } else {
      setEntityType(preset.entityType);
      setAction(preset.action);
    }
    setPage(1);
  }

  /**
   * Stream the CSV export via the SSE endpoint.
   * Uses EventSource for streaming progress, then triggers a browser download
   * when the "done" event arrives with the base64-encoded CSV.
   */
  const startSseExport = useCallback(() => {
    // Close any existing SSE connection
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }

    setExportState({ status: "running", percent: 0, message: "Starting export...", totalRows: null });

    // Build the SSE URL with active filters
    const params = new URLSearchParams();
    if (entityType) params.set("entityType", entityType);
    if (action) params.set("action", action);

    const sseUrl = `/api/audit-log-export-progress${params.toString() ? `?${params.toString()}` : ""}`;
    const es = new EventSource(sseUrl, { withCredentials: true });
    esRef.current = es;

    es.addEventListener("progress", (e) => {
      try {
        const d = JSON.parse(e.data) as { percent: number | null; processed: number | null; total: number | null; message: string };
        setExportState((prev) => ({
          ...prev,
          status: "running",
          percent: d.percent ?? prev.percent,
          message: d.message ?? "Exporting...",
        }));
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener("done", (e) => {
      try {
        const d = JSON.parse(e.data) as { csv: string; totalRows: number };
        es.close();
        esRef.current = null;

        // Decode base64 CSV and trigger download
        const csvText = atob(d.csv);
        const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const ts = new Date().toISOString().slice(0, 10);
        const filterSlug = entityType
          ? `${entityType}${action ? `-${action}` : ""}-`
          : "";
        a.href = url;
        a.download = `audit-log-${filterSlug}${ts}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        setExportState({ status: "done", percent: 100, message: `Exported ${d.totalRows} row${d.totalRows !== 1 ? "s" : ""}`, totalRows: d.totalRows });

        const filterDesc = entityType
          ? ` (filtered: ${entityType}${action ? ` / ${action}` : ""})`
          : "";
        toast.success(`Exported ${d.totalRows} audit event${d.totalRows !== 1 ? "s" : ""}${filterDesc}`);

        // Reset to idle after 3 seconds
        setTimeout(() => setExportState({ status: "idle", percent: null, message: "", totalRows: null }), 3000);
      } catch {
        setExportState({ status: "error", percent: null, message: "Failed to decode export", totalRows: null });
        toast.error("Export failed — could not decode CSV");
      }
    });

    es.addEventListener("error", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data ?? "{}") as { message?: string };
        const msg = d.message ?? "Export failed";
        setExportState({ status: "error", percent: null, message: msg, totalRows: null });
        toast.error(msg);
      } catch {
        setExportState({ status: "error", percent: null, message: "Export failed", totalRows: null });
        toast.error("Export failed");
      }
      es.close();
      esRef.current = null;
    });

    // Handle connection errors (e.g. network drop, 401)
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) {
        // Only show error if we haven't already completed
        setExportState((prev) => {
          if (prev.status === "running") {
            toast.error("Export connection lost");
            return { status: "error", percent: null, message: "Connection lost", totalRows: null };
          }
          return prev;
        });
        esRef.current = null;
      }
    };
  }, [entityType, action]);

  const cancelExport = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    setExportState({ status: "idle", percent: null, message: "", totalRows: null });
    toast.info("Export cancelled");
  }, []);

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} total audit events</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />Refresh
          </Button>
          {exportState.status === "running" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={cancelExport}
              className="text-destructive border-destructive/40 hover:bg-destructive/10"
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={exportState.status === "running"}
              onClick={startSseExport}
            >
              <Download className="w-4 h-4 mr-2" />
              Download CSV
            </Button>
          )}
        </div>
      </div>

      {/* SSE Export progress bar */}
      {(exportState.status === "running" || exportState.status === "done") && (
        <Card className="border shadow-sm">
          <CardContent className="p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground flex items-center gap-2">
                  {exportState.status === "running" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {exportState.message}
                </span>
                {exportState.percent !== null && (
                  <span className="text-xs font-medium tabular-nums">{exportState.percent}%</span>
                )}
              </div>
              <Progress
                value={exportState.percent ?? 0}
                className="h-1.5"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick-filter presets */}
      <div className="flex flex-wrap gap-2">
        <span className="flex items-center gap-1 text-xs text-muted-foreground self-center">
          <Zap className="w-3 h-3" /> Quick filters:
        </span>
        {QUICK_FILTERS.map((preset) => {
          const isActive = entityType === preset.entityType && action === preset.action;
          return (
            <button
              key={preset.label}
              onClick={() => applyPreset(preset)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                isActive ? preset.color + " ring-2 ring-offset-1 ring-current" : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
              }`}
            >
              {preset.label}
              {isActive && <span className="ml-1 opacity-60">✕</span>}
            </button>
          );
        })}
      </div>

      {/* Access Request audit filters */}
      <div className="flex flex-wrap gap-2">
        <span className="flex items-center gap-1 text-xs text-muted-foreground self-center">
          <ShieldCheck className="w-3 h-3" /> Access requests:
        </span>
        {ACCESS_REQUEST_FILTERS.map((preset) => {
          const isActive = entityType === preset.entityType && action === preset.action;
          return (
            <button
              key={preset.label}
              onClick={() => applyPreset(preset)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                isActive ? preset.color + " ring-2 ring-offset-1 ring-current" : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
              }`}
            >
              {preset.label}
              {isActive && <span className="ml-1 opacity-60">✕</span>}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card className="border shadow-sm">
        <CardContent className="p-4">
          <div className="flex gap-3 flex-wrap">
            <Select value={entityType || "all"} onValueChange={(v) => { setEntityType(v === "all" ? "" : v); setPage(1); }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All entity types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entity types</SelectItem>
                {ENTITY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Filter by action (e.g. priority_escalated)"
              value={action}
              onChange={(e) => { setAction(e.target.value); setPage(1); }}
              className="w-64 h-9 text-sm"
            />
            {(entityType || action) && (
              <button
                onClick={() => { setEntityType(""); setAction(""); setPage(1); }}
                className="text-xs text-muted-foreground hover:text-foreground underline self-center"
              >
                Clear filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Activity className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="font-medium text-muted-foreground">No audit events found</p>
              <p className="text-sm text-muted-foreground/70 mt-1">Events will appear here as actions are taken</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-xs ${ACTION_COLORS[log.action] ?? "bg-gray-100 text-gray-600"}`}>
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium capitalize">{log.entityType.replace(/_/g, " ")}</p>
                      {log.entityId && <p className="text-xs text-muted-foreground font-mono">#{log.entityId}</p>}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{log.userEmail ?? "System"}</p>
                      {log.userId && <p className="text-xs text-muted-foreground">ID: {log.userId}</p>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {log.ipAddress ?? "—"}
                    </TableCell>
                    <TableCell>
                      {(log.before || log.after) && (
                        <Button variant="ghost" size="icon" className="h-8 w-8"
                          onClick={() => setSelectedLog(log as unknown as Record<string, unknown>)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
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
            <DialogTitle>Audit Event Detail</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-muted-foreground">Action</p><p className="font-medium">{String(selectedLog.action)}</p></div>
                <div><p className="text-xs text-muted-foreground">Entity</p><p className="font-medium capitalize">{String(selectedLog.entityType)}</p></div>
                <div><p className="text-xs text-muted-foreground">User</p><p className="font-medium">{String(selectedLog.userEmail ?? "System")}</p></div>
                <div><p className="text-xs text-muted-foreground">Timestamp</p><p className="font-medium">{new Date(String(selectedLog.createdAt)).toLocaleString()}</p></div>
              </div>
              {Boolean(selectedLog.before) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Before</p>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-32">{JSON.stringify(selectedLog.before as object, null, 2)}</pre>
                </div>
              )}
              {Boolean(selectedLog.after) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">After</p>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-32">{JSON.stringify(selectedLog.after as object, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
