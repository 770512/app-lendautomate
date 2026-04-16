import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  CheckCircle2,
  Circle,
  Clock,
  XCircle,
  Plus,
  Trash2,
  AlertTriangle,
  Bot,
  Pencil,
  CalendarDays,
  ListChecks,
  UserCog,
  Flag,
  X,
} from "lucide-react";

interface DealTasksTabProps {
  dealId: number;
}

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-red-100 text-red-800 border-red-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  pending: <Circle className="h-4 w-4 text-slate-400" />,
  in_progress: <Clock className="h-4 w-4 text-blue-500" />,
  completed: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
  cancelled: <XCircle className="h-4 w-4 text-slate-300" />,
};

const SOURCE_ICON: Record<string, React.ReactNode> = {
  automation: <Bot className="h-3 w-3 text-purple-500" />,
  screening: <AlertTriangle className="h-3 w-3 text-amber-500" />,
  manual: null,
};

type TaskForm = {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "critical";
  dueDate: string;
};

const EMPTY_FORM: TaskForm = {
  title: "",
  description: "",
  priority: "medium",
  dueDate: "",
};

export function DealTasksTab({ dealId }: DealTasksTabProps) {
  const utils = trpc.useUtils();
  const [showCreate, setShowCreate] = useState(false);
  const [editTask, setEditTask] = useState<null | { id: number; form: TaskForm }>(null);
  const [form, setForm] = useState<TaskForm>(EMPTY_FORM);

  // ── Bulk selection state ─────────────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState<"mark_complete" | "reassign" | "change_priority" | "reset_to_medium" | null>(null);
  const [bulkPriority, setBulkPriority] = useState<"low" | "medium" | "high" | "critical">("medium");

  const { data: tasks = [], isLoading } = trpc.tasks.getDealTasks.useQuery({ dealId });

  const createMutation = trpc.tasks.createDealTask.useMutation({
    onSuccess: () => {
      utils.tasks.getDealTasks.invalidate({ dealId });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      toast.success("Task created");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.tasks.updateDealTask.useMutation({
    onSuccess: () => {
      utils.tasks.getDealTasks.invalidate({ dealId });
      setEditTask(null);
      toast.success("Task updated");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.tasks.deleteDealTask.useMutation({
    onSuccess: () => {
      utils.tasks.getDealTasks.invalidate({ dealId });
      toast.success("Task cancelled");
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkMutation = trpc.tasks.bulkUpdateTasks.useMutation({
    onSuccess: (data) => {
      utils.tasks.getDealTasks.invalidate({ dealId });
      setSelectedIds(new Set());
      setBulkAction(null);
      toast.success(`${data.updated} task${data.updated !== 1 ? "s" : ""} updated`);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleStatusChange = (taskId: number, status: "pending" | "in_progress" | "completed" | "cancelled") => {
    updateMutation.mutate({ taskId, status });
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const activePendingIds = pendingTasks.map((t: any) => t.id);
    if (activePendingIds.every((id: any) => selectedIds.has(id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(activePendingIds));
    }
  };

  const pendingTasks = useMemo(
    () => tasks.filter((t: any) => t.status === "pending" || t.status === "in_progress"),
    [tasks]
  );
  const doneTasks = useMemo(
    () => tasks.filter((t: any) => t.status === "completed" || t.status === "cancelled"),
    [tasks]
  );

  const allActiveSelected =
    pendingTasks.length > 0 && pendingTasks.every((t: any) => selectedIds.has(t.id));
  const someSelected = selectedIds.size > 0;

  const executeBulkAction = () => {
    if (!bulkAction || selectedIds.size === 0) return;
    const taskIds = Array.from(selectedIds);
    if (bulkAction === "mark_complete") {
      bulkMutation.mutate({ taskIds, action: "mark_complete" });
    } else if (bulkAction === "change_priority") {
      bulkMutation.mutate({ taskIds, action: "change_priority", priority: bulkPriority });
    }
  };

  const renderTaskCard = (task: (typeof tasks)[0]) => {
    const isOverdue =
      task.dueDate &&
      task.status !== "completed" &&
      task.status !== "cancelled" &&
      new Date(task.dueDate) < new Date();
    const isActive = task.status === "pending" || task.status === "in_progress";

    return (
      <div
        key={task.id}
        className={`flex items-start gap-3 p-3 rounded-lg border bg-card transition-opacity ${
          task.status === "cancelled" || task.status === "completed" ? "opacity-50" : ""
        } ${selectedIds.has(task.id) ? "ring-2 ring-primary/40 border-primary/30" : ""}`}
      >
        {/* Bulk checkbox (only for active tasks) */}
        {isActive && (
          <Checkbox
            className="mt-0.5 flex-shrink-0"
            checked={selectedIds.has(task.id)}
            onCheckedChange={() => toggleSelect(task.id)}
          />
        )}
        {!isActive && <div className="w-4 flex-shrink-0" />}

        {/* Status toggle */}
        <button
          className="mt-0.5 flex-shrink-0 hover:scale-110 transition-transform"
          title="Cycle status"
          onClick={() => {
            const next =
              task.status === "pending"
                ? "in_progress"
                : task.status === "in_progress"
                ? "completed"
                : "pending";
            handleStatusChange(task.id, next);
          }}
        >
          {STATUS_ICON[task.status]}
        </button>

        {/* Body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-sm font-medium ${
                task.status === "completed" ? "line-through text-muted-foreground" : ""
              }`}
            >
              {task.title}
            </span>
            <Badge variant="outline" className={`text-xs px-1.5 py-0 ${PRIORITY_COLORS[task.priority]}`}>
              {task.priority}
            </Badge>
            {SOURCE_ICON[task.source] && (
              <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                {SOURCE_ICON[task.source]}
                {task.source}
              </span>
            )}
          </div>
          {task.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>
          )}
          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
            {task.assigneeName && <span>→ {task.assigneeName}</span>}
            {task.dueDate && (
              <span className={`flex items-center gap-1 ${isOverdue ? "text-red-500 font-medium" : ""}`}>
                <CalendarDays className="h-3 w-3" />
                {new Date(task.dueDate).toLocaleDateString()}
                {isOverdue && " (overdue)"}
              </span>
            )}
          </div>
        </div>

        {/* Per-row actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() =>
              setEditTask({
                id: task.id,
                form: {
                  title: task.title,
                  description: task.description ?? "",
                  priority: task.priority as TaskForm["priority"],
                  dueDate: task.dueDate
                    ? new Date(task.dueDate).toISOString().split("T")[0]
                    : "",
                },
              })
            }
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-destructive hover:text-destructive"
            onClick={() => deleteMutation.mutate({ taskId: task.id })}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Deal Tasks</h3>
          <p className="text-xs text-muted-foreground">
            {pendingTasks.length} active · {doneTasks.filter((t: any) => t.status === "completed").length} completed
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Task
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
            No tasks yet. Add one manually or run an AI Screening to auto-generate critical-flag tasks.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Active tasks */}
          {pendingTasks.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={allActiveSelected}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all active tasks"
                    />
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                      Active ({pendingTasks.length})
                    </CardTitle>
                  </div>
                  {someSelected && (
                    <span className="text-xs text-muted-foreground">
                      {selectedIds.size} selected
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-2">
                {pendingTasks.map(renderTaskCard)}
              </CardContent>
            </Card>
          )}

          {/* ── Bulk Action Toolbar ──────────────────────────────────────── */}
          {someSelected && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-primary/30 bg-primary/5 flex-wrap">
              <span className="text-sm font-medium text-primary mr-1">
                {selectedIds.size} task{selectedIds.size !== 1 ? "s" : ""} selected
              </span>

              {/* Mark complete */}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => {
                  setBulkAction("mark_complete");
                  bulkMutation.mutate({
                    taskIds: Array.from(selectedIds),
                    action: "mark_complete",
                  });
                }}
                disabled={bulkMutation.isPending}
              >
                <ListChecks className="h-3.5 w-3.5" />
                Mark Complete
              </Button>

              {/* Change priority */}
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => setBulkAction(bulkAction === "change_priority" ? null : "change_priority")}
                >
                  <Flag className="h-3.5 w-3.5" />
                  Set Priority
                </Button>
                {bulkAction === "change_priority" && (
                  <>
                    <Select
                      value={bulkPriority}
                      onValueChange={(v) => setBulkPriority(v as typeof bulkPriority)}
                    >
                      <SelectTrigger className="h-7 w-28 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      onClick={executeBulkAction}
                      disabled={bulkMutation.isPending}
                    >
                      Apply
                    </Button>
                  </>
                )}
              </div>

              {/* Reset to medium */}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1 border-amber-500/40 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30"
                onClick={() => {
                  setBulkAction("reset_to_medium");
                  bulkMutation.mutate({
                    taskIds: Array.from(selectedIds),
                    action: "reset_to_medium",
                  });
                }}
                disabled={bulkMutation.isPending}
              >
                <Flag className="h-3.5 w-3.5" />
                Reset to Medium
              </Button>

              {/* Reassign */}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => toast.info("Reassign: select a user from the Edit dialog for each task")}
              >
                <UserCog className="h-3.5 w-3.5" />
                Reassign
              </Button>

              {/* Clear selection */}
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs ml-auto"
                onClick={() => { setSelectedIds(new Set()); setBulkAction(null); }}
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Clear
              </Button>
            </div>
          )}

          {/* Done tasks */}
          {doneTasks.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Completed / Cancelled ({doneTasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-2">
                {doneTasks.map(renderTaskCard)}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Task</DialogTitle>
          </DialogHeader>
          <TaskFormFields form={form} onChange={setForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                createMutation.mutate({
                  dealId,
                  title: form.title,
                  description: form.description || undefined,
                  priority: form.priority,
                  dueDate: form.dueDate ? new Date(form.dueDate) : undefined,
                  source: "manual",
                })
              }
              disabled={!form.title.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? "Creating…" : "Create Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editTask} onOpenChange={(o) => !o && setEditTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>
          {editTask && (
            <TaskFormFields form={editTask.form} onChange={(f) => setEditTask({ ...editTask, form: f })} />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTask(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editTask) return;
                updateMutation.mutate({
                  taskId: editTask.id,
                  title: editTask.form.title,
                  description: editTask.form.description || undefined,
                  priority: editTask.form.priority,
                  dueDate: editTask.form.dueDate ? new Date(editTask.form.dueDate) : null,
                });
              }}
              disabled={!editTask?.form.title.trim() || updateMutation.isPending}
            >
              {updateMutation.isPending ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TaskFormFields({
  form,
  onChange,
}: {
  form: TaskForm;
  onChange: (f: TaskForm) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="task-title">Title *</Label>
        <Input
          id="task-title"
          value={form.title}
          onChange={(e) => onChange({ ...form, title: e.target.value })}
          placeholder="e.g. Verify rent roll with property manager"
        />
      </div>
      <div>
        <Label htmlFor="task-desc">Description</Label>
        <Textarea
          id="task-desc"
          rows={2}
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          placeholder="Optional details…"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Priority</Label>
          <Select
            value={form.priority}
            onValueChange={(v) => onChange({ ...form, priority: v as TaskForm["priority"] })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="task-due">Due Date</Label>
          <Input
            id="task-due"
            type="date"
            value={form.dueDate}
            onChange={(e) => onChange({ ...form, dueDate: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
