/**
 * Tasks Page — Batch 44
 *
 * Two tabs:
 *  1. My Tasks — open tasks assigned to the current user across all deals
 *  2. Escalation History — audit_log entries for action = "priority_escalated"
 */

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, RefreshCw, ClipboardList, TrendingUp, Eye, AlertTriangle } from "lucide-react";
import { useLocation } from "wouter";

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

// ── My Tasks tab ─────────────────────────────────────────────────────────────
function MyTasksTab() {
  const { data: tasks, isLoading, refetch } = trpc.tasks.getMyTasks.useQuery(undefined);
  const [, navigate] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!tasks || tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <ClipboardList className="w-10 h-10 text-muted-foreground/40 mb-3" />
        <p className="font-medium text-muted-foreground">No open tasks assigned to you</p>
        <p className="text-sm text-muted-foreground/70 mt-1">Tasks from deals will appear here once assigned</p>
      </div>
    );
  }

  const now = new Date();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{tasks.length} open task{tasks.length !== 1 ? "s" : ""} assigned to you</p>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>
      <Card className="border shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Deal</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => {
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
    </div>
  );
}

// ── Escalation History tab ────────────────────────────────────────────────────
function EscalationHistoryTab() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<Record<string, unknown> | null>(null);

  const { data, isLoading, refetch } = trpc.audit.list.useQuery({
    tenantId,
    entityType: "deal_task",
    action: "priority_escalated",
    page,
    limit: 50,
  }, { enabled: !!localUser });

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{total} escalation event{total !== 1 ? "s" : ""} recorded</p>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      <Card className="border shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <TrendingUp className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="font-medium text-muted-foreground">No escalation events yet</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                Auto-escalations will appear here once the nightly cron promotes medium tasks to high priority
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead>Before → After</TableHead>
                  <TableHead>Days Overdue</TableHead>
                  <TableHead>Threshold</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const meta = (log.metadata ?? {}) as Record<string, unknown>;
                  const before = (log.before ?? {}) as Record<string, unknown>;
                  const after = (log.after ?? {}) as Record<string, unknown>;
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{String(meta.taskTitle ?? `Task #${log.entityId}`)}</p>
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
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Tasks</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage your open tasks and review escalation history</p>
      </div>

      <Tabs defaultValue="my-tasks">
        <TabsList>
          <TabsTrigger value="my-tasks" className="flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4" />
            My Tasks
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
