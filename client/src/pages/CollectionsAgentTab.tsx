/**
 * CollectionsAgentTab.tsx — Priority 5: Agentic Collections Agent UI
 *
 * Two sub-tabs:
 *  1. Playbooks — CRUD for automation rule sets
 *  2. Agent Log — paginated, filterable audit trail of agent actions
 */

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import {
  Bot, Plus, Trash2, Edit, Play, CheckCircle2, XCircle,
  SkipForward, ListChecks, Clock, ChevronLeft, ChevronRight,
  Zap,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

type ActionType =
  | "send_sms"
  | "send_email"
  | "change_status"
  | "escalate"
  | "create_ptp_reminder"
  | "flag_legal";

interface PlaybookStep {
  stepIndex: number;
  triggerDpd: number;
  action: ActionType;
  smsTemplate?: string;
  emailSubject?: string;
  emailBody?: string;
  newStatus?: string;
  escalateTo?: string;
  notes?: string;
}

const ACTION_LABELS: Record<ActionType, string> = {
  send_sms: "Send SMS",
  send_email: "Send Email",
  change_status: "Change Status",
  escalate: "Escalate",
  create_ptp_reminder: "PTP Reminder",
  flag_legal: "Flag Legal",
};

const ACTION_COLORS: Record<ActionType, string> = {
  send_sms: "bg-blue-100 text-blue-800",
  send_email: "bg-indigo-100 text-indigo-800",
  change_status: "bg-yellow-100 text-yellow-800",
  escalate: "bg-orange-100 text-orange-800",
  create_ptp_reminder: "bg-purple-100 text-purple-800",
  flag_legal: "bg-red-100 text-red-800",
};

const OUTCOME_ICONS: Record<string, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-green-600" />,
  skipped: <SkipForward className="w-4 h-4 text-yellow-500" />,
  failed: <XCircle className="w-4 h-4 text-red-500" />,
};

// ── Step Editor ───────────────────────────────────────────────────────────────

function StepEditor({
  step,
  index,
  onChange,
  onRemove,
}: {
  step: PlaybookStep;
  index: number;
  onChange: (updated: PlaybookStep) => void;
  onRemove: () => void;
}) {
  return (
    <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-muted-foreground">Step {index + 1}</span>
        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-500" onClick={onRemove}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Trigger DPD</Label>
          <Input
            type="number"
            min={0}
            value={step.triggerDpd}
            onChange={e => onChange({ ...step, triggerDpd: parseInt(e.target.value) || 0 })}
            className="h-8 text-sm mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">Action</Label>
          <Select
            value={step.action}
            onValueChange={val => onChange({ ...step, action: val as ActionType })}
          >
            <SelectTrigger className="h-8 text-sm mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ACTION_LABELS).map(([val, label]) => (
                <SelectItem key={val} value={val}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {step.action === "send_sms" && (
        <div>
          <Label className="text-xs">SMS Template</Label>
          <Textarea
            value={step.smsTemplate ?? ""}
            onChange={e => onChange({ ...step, smsTemplate: e.target.value })}
            className="text-sm mt-1 min-h-[60px]"
            placeholder="Hi {{borrower_name}}, your loan {{loan_number}} is {{days_past_due}} DPD..."
          />
          <p className="text-xs text-muted-foreground mt-1">
            Tags: {"{{borrower_name}}"} {"{{loan_number}}"} {"{{amount_due}}"} {"{{days_past_due}}"}
          </p>
        </div>
      )}
      {step.action === "send_email" && (
        <>
          <div>
            <Label className="text-xs">Email Subject</Label>
            <Input
              value={step.emailSubject ?? ""}
              onChange={e => onChange({ ...step, emailSubject: e.target.value })}
              className="h-8 text-sm mt-1"
              placeholder="Urgent: Payment Overdue — Loan {{loan_number}}"
            />
          </div>
          <div>
            <Label className="text-xs">Email Body</Label>
            <Textarea
              value={step.emailBody ?? ""}
              onChange={e => onChange({ ...step, emailBody: e.target.value })}
              className="text-sm mt-1 min-h-[80px]"
              placeholder="Dear {{borrower_name}}, your loan is {{days_past_due}} days past due..."
            />
          </div>
        </>
      )}
      {step.action === "change_status" && (
        <div>
          <Label className="text-xs">New Status</Label>
          <Select
            value={step.newStatus ?? ""}
            onValueChange={val => onChange({ ...step, newStatus: val })}
          >
            <SelectTrigger className="h-8 text-sm mt-1">
              <SelectValue placeholder="Select status..." />
            </SelectTrigger>
            <SelectContent>
              {["open", "in_progress", "promise_to_pay", "legal", "charge_off", "resolved", "closed"].map(s => (
                <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {step.action === "escalate" && (
        <div>
          <Label className="text-xs">Escalate To</Label>
          <Input
            value={step.escalateTo ?? ""}
            onChange={e => onChange({ ...step, escalateTo: e.target.value })}
            className="h-8 text-sm mt-1"
            placeholder="e.g. legal_team, senior_collector"
          />
        </div>
      )}
      <div>
        <Label className="text-xs">Notes (optional)</Label>
        <Input
          value={step.notes ?? ""}
          onChange={e => onChange({ ...step, notes: e.target.value })}
          className="h-8 text-sm mt-1"
          placeholder="Internal note about this step"
        />
      </div>
    </div>
  );
}

// ── Playbook Form Dialog ──────────────────────────────────────────────────────

function PlaybookFormDialog({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: {
    id?: number;
    name: string;
    description?: string | null;
    isActive: boolean;
    steps: PlaybookStep[];
  };
}) {
  const utils = trpc.useUtils();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [steps, setSteps] = useState<PlaybookStep[]>(initial?.steps ?? []);

  const { data: defaultSteps } = trpc.collectionsAgent.getDefaultSteps.useQuery();

  const createMutation = trpc.collectionsAgent.createPlaybook.useMutation({
    onSuccess: () => {
      utils.collectionsAgent.listPlaybooks.invalidate();
      toast.success("Playbook created");
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.collectionsAgent.updatePlaybook.useMutation({
    onSuccess: () => {
      utils.collectionsAgent.listPlaybooks.invalidate();
      toast.success("Playbook updated");
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const isEdit = !!initial?.id;

  function addStep() {
    const maxIndex = steps.reduce((m, s) => Math.max(m, s.stepIndex), 0);
    setSteps([...steps, {
      stepIndex: maxIndex + 1,
      triggerDpd: 0,
      action: "send_sms",
    }]);
  }

  function loadDefaults() {
    if (defaultSteps) setSteps(defaultSteps as PlaybookStep[]);
  }

  function handleSave() {
    if (!name.trim()) { toast.error("Playbook name is required"); return; }
    if (steps.length === 0) { toast.error("At least one step is required"); return; }
    if (isEdit && initial?.id) {
      updateMutation.mutate({ id: initial.id, name, description: description || null, isActive, steps });
    } else {
      createMutation.mutate({ name, description: description || undefined, isActive, steps });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5" />
            {isEdit ? "Edit Playbook" : "New Playbook"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Playbook Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} className="mt-1" placeholder="e.g. Standard Collections Playbook" />
            </div>
            <div className="col-span-2">
              <Label>Description (optional)</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} className="mt-1 min-h-[60px]" placeholder="Describe when this playbook applies..." />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label className="text-sm">Active (runs nightly)</Label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">Steps ({steps.length})</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={loadDefaults}>
                  <Zap className="w-3 h-3" /> Load Defaults
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={addStep}>
                  <Plus className="w-3 h-3" /> Add Step
                </Button>
              </div>
            </div>
            {steps.length === 0 && (
              <div className="text-center py-6 text-muted-foreground text-sm border rounded-lg">
                No steps yet. Click "Load Defaults" for a standard 5-step playbook or "Add Step" to build custom.
              </div>
            )}
            {steps.map((step, i) => (
              <StepEditor
                key={i}
                step={step}
                index={i}
                onChange={updated => setSteps(steps.map((s, idx) => idx === i ? updated : s))}
                onRemove={() => setSteps(steps.filter((_, idx) => idx !== i))}
              />
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
            {isEdit ? "Save Changes" : "Create Playbook"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Playbooks Panel ───────────────────────────────────────────────────────────

function PlaybooksPanel() {
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const utils = trpc.useUtils();

  const { data: playbooks = [], isLoading } = trpc.collectionsAgent.listPlaybooks.useQuery();

  const deleteMutation = trpc.collectionsAgent.deletePlaybook.useMutation({
    onSuccess: () => {
      utils.collectionsAgent.listPlaybooks.invalidate();
      toast.success("Playbook deleted");
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = trpc.collectionsAgent.updatePlaybook.useMutation({
    onSuccess: () => utils.collectionsAgent.listPlaybooks.invalidate(),
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Automation Playbooks</h3>
          <p className="text-sm text-muted-foreground">
            Define step-by-step rules the nightly agent executes for open collection cases.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4" /> New Playbook
        </Button>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground py-6 text-center">Loading playbooks…</p>}

      {!isLoading && playbooks.length === 0 && (
        <div className="text-center py-12 border rounded-lg text-muted-foreground">
          <Bot className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No playbooks yet</p>
          <p className="text-sm mb-4">Create your first playbook to automate collections outreach.</p>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1" /> Create Playbook
          </Button>
        </div>
      )}

      {playbooks.map(pb => (
        <Card key={pb.id} className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Bot className="w-5 h-5 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{pb.name}</span>
                    <Badge variant="outline" className={pb.isActive ? "text-green-700 border-green-300" : "text-gray-500"}>
                      {pb.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  {pb.description && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{pb.description}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Switch
                  checked={pb.isActive}
                  onCheckedChange={val => toggleMutation.mutate({ id: pb.id, isActive: val })}
                  className="scale-90"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0"
                  onClick={() => setEditTarget(pb)}
                >
                  <Edit className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 text-red-500 hover:text-red-600"
                  onClick={() => {
                    if (confirm("Delete this playbook?")) {
                      deleteMutation.mutate({ id: pb.id });
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {((pb.steps as PlaybookStep[]) ?? [])
                .sort((a, b) => a.triggerDpd - b.triggerDpd)
                .map((step, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-xs border rounded px-2 py-1 bg-muted/40">
                    <span className="font-medium text-muted-foreground">DPD {step.triggerDpd}+</span>
                    <span className="text-muted-foreground">→</span>
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${ACTION_COLORS[step.action]}`}>
                      {ACTION_LABELS[step.action]}
                    </span>
                  </div>
                ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {(pb.steps as PlaybookStep[])?.length ?? 0} steps · Created {new Date(pb.createdAt).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>
      ))}

      {showCreate && (
        <PlaybookFormDialog open onClose={() => setShowCreate(false)} />
      )}
      {editTarget && (
        <PlaybookFormDialog
          open
          onClose={() => setEditTarget(null)}
          initial={{
            id: editTarget.id,
            name: editTarget.name,
            description: editTarget.description,
            isActive: editTarget.isActive,
            steps: (editTarget.steps as PlaybookStep[]) ?? [],
          }}
        />
      )}
    </div>
  );
}

// ── Agent Log Panel ───────────────────────────────────────────────────────────

function AgentLogPanel() {
  const [page, setPage] = useState(1);
  const [outcomeFilter, setOutcomeFilter] = useState<"" | "success" | "skipped" | "failed">("");

  const { data, isLoading } = trpc.collectionsAgent.listAgentLog.useQuery({
    page,
    pageSize: 25,
    outcome: outcomeFilter || undefined,
  });

  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Agent Activity Log</h3>
          <p className="text-sm text-muted-foreground">
            Immutable audit trail of every action the nightly agent has taken.
          </p>
        </div>
        <div className="flex gap-2">
          {(["", "success", "skipped", "failed"] as const).map(o => (
            <Button
              key={o}
              size="sm"
              variant={outcomeFilter === o ? "default" : "outline"}
              className="h-7 text-xs"
              onClick={() => { setOutcomeFilter(o); setPage(1); }}
            >
              {o === "" ? "All" : o.charAt(0).toUpperCase() + o.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground py-6 text-center">Loading log…</p>}

      {!isLoading && rows.length === 0 && (
        <div className="text-center py-12 border rounded-lg text-muted-foreground">
          <ListChecks className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No agent activity yet</p>
          <p className="text-sm">The nightly agent will log every action here once it runs.</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Loan</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>DPD</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Detail</TableHead>
                <TableHead>Executed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(row => (
                <TableRow key={row.id}>
                  <TableCell>{OUTCOME_ICONS[row.outcome]}</TableCell>
                  <TableCell className="font-medium text-sm">
                    {row.loanNumber ?? `#${row.loanId}`}
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${ACTION_COLORS[row.action as ActionType] ?? "bg-gray-100 text-gray-700"}`}>
                      {ACTION_LABELS[row.action as ActionType] ?? row.action}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{row.dpdAtExecution ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {row.triggeredBy}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                    {row.detail ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(row.executedAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {(rows.length === 25 || page > 1) && (
        <div className="flex items-center justify-center gap-3">
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1"
            disabled={page === 1}
            onClick={() => setPage(p => p - 1)}
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </Button>
          <span className="text-sm text-muted-foreground">Page {page}</span>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1"
            disabled={rows.length < 25}
            onClick={() => setPage(p => p + 1)}
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Main Export ───────────────────────────────────────────────────────────────

export function CollectionsAgentTab() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Bot className="w-5 h-5 text-primary" />
        <div>
          <h2 className="font-semibold text-base">Agentic Collections Agent</h2>
          <p className="text-xs text-muted-foreground">
            Configure playbooks and review the nightly agent's activity log.
          </p>
        </div>
      </div>
      <Tabs defaultValue="playbooks">
        <TabsList>
          <TabsTrigger value="playbooks" className="gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Playbooks
          </TabsTrigger>
          <TabsTrigger value="log" className="gap-1.5">
            <ListChecks className="w-3.5 h-3.5" /> Activity Log
          </TabsTrigger>
        </TabsList>
        <TabsContent value="playbooks" className="pt-4">
          <PlaybooksPanel />
        </TabsContent>
        <TabsContent value="log" className="pt-4">
          <AgentLogPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
