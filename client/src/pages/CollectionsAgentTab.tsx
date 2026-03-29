/**
 * CollectionsAgentTab.tsx — Priority 5: Agentic Collections Agent UI
 *
 * Three sub-tabs:
 *  1. Playbooks — CRUD for automation rule sets (with cooldown config)
 *  2. Agent Log — paginated, filterable audit trail
 *  3. Run Now — dry-run preview + live execution button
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
  Zap, Eye, Loader2, AlertTriangle, MessageSquare, Mail,
  ArrowRight, Shield, Timer, TrendingUp, Activity, DollarSign,
  BarChart3, CalendarClock, CheckCircle, AlertCircle,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";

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

const ACTION_ICONS: Record<ActionType, React.ReactNode> = {
  send_sms: <MessageSquare className="w-3.5 h-3.5" />,
  send_email: <Mail className="w-3.5 h-3.5" />,
  change_status: <ArrowRight className="w-3.5 h-3.5" />,
  escalate: <AlertTriangle className="w-3.5 h-3.5" />,
  create_ptp_reminder: <Clock className="w-3.5 h-3.5" />,
  flag_legal: <Shield className="w-3.5 h-3.5" />,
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
    cooldownHours?: number;
    minCasesForDecision?: number;
    steps: PlaybookStep[];
  };
}) {
  const utils = trpc.useUtils();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [cooldownHours, setCooldownHours] = useState(initial?.cooldownHours ?? 24);
  const [minCasesForDecision, setMinCasesForDecision] = useState(initial?.minCasesForDecision ?? 50);
  const [splitPercent, setSplitPercent] = useState((initial as any)?.splitPercent ?? 100);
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
      updateMutation.mutate({ id: initial.id, name, description: description || null, isActive, cooldownHours, minCasesForDecision, splitPercent, steps });
    } else {
      createMutation.mutate({ name, description: description || undefined, isActive, cooldownHours, minCasesForDecision, splitPercent, steps });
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
            <div>
              <Label className="text-xs flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                Cooldown Window (hours)
              </Label>
              <Input
                type="number"
                min={1}
                max={168}
                value={cooldownHours}
                onChange={e => setCooldownHours(parseInt(e.target.value) || 24)}
                className="h-8 text-sm mt-1"
              />
               <p className="text-xs text-muted-foreground mt-1">
                Min hours before re-running the same step for the same case. Default: 24h.
              </p>
            </div>
            <div>
              <Label className="text-xs flex items-center gap-1">
                <BarChart3 className="w-3.5 h-3.5" />
                Min Cases for A/B Decision
              </Label>
              <Input
                type="number"
                min={10}
                max={500}
                value={minCasesForDecision}
                onChange={e => setMinCasesForDecision(parseInt(e.target.value) || 50)}
                className="h-8 text-sm mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Minimum cases evaluated before this playbook is considered statistically ready for A/B winner declaration. Default: 50.
              </p>
            </div>
          </div>
          {/* A/B Split */}
          <div className="border rounded-lg p-3 space-y-2 bg-muted/20">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-purple-500" />
              <Label className="text-sm font-medium">A/B Split Percentage</Label>
              <Badge variant="outline" className="text-xs">{splitPercent}%</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              When multiple playbooks are active, cases are assigned proportionally. E.g. 60% / 40% split between two playbooks.
            </p>
            <Slider
              value={[splitPercent]}
              onValueChange={([v]) => setSplitPercent(v)}
              min={0} max={100} step={5}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>0%</span><span>50%</span><span>100%</span>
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

// ── Run Agent Now Panel ───────────────────────────────────────────────────────

function RunAgentNowPanel() {
  const [dryRunResult, setDryRunResult] = useState<any>(null);
  const [liveResult, setLiveResult] = useState<any>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const utils = trpc.useUtils();
  const runMutation = trpc.collectionsAgent.runAgentNow.useMutation({
    onError: (err) => toast.error(err.message),
  });
  async function handleDryRun() {
    const result = await runMutation.mutateAsync({ dryRun: true });
    setDryRunResult(result);
    setLiveResult(null);
  }
  async function handleLiveRun() {
    setShowConfirm(false);
    const result = await runMutation.mutateAsync({ dryRun: false });
    setLiveResult(result);
    setDryRunResult(null);
    utils.collectionsAgent.listAgentLog.invalidate();
    utils.collectionsAgent.getRunStats30d.invalidate();
    utils.collectionsAgent.getRunHistory.invalidate();
    if ((result as any).successCount > 0) {
      toast.success(`Agent executed ${(result as any).successCount} action(s) successfully`);
    }
  }

  const previewRows = dryRunResult?.preview ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold">Run Agent Now</h3>
        <p className="text-sm text-muted-foreground">
          Trigger the collections agent manually. Use dry-run to preview actions before executing.
        </p>
      </div>

       {/* Controls */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            The agent uses all active playbooks with A/B split assignment, skip overrides, and cooldown deduplication.
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleDryRun}
              disabled={runMutation.isPending}
            >
              {runMutation.isPending && !dryRunResult ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              Dry Run Preview
            </Button>
            <Button
              className="gap-2"
              onClick={() => setShowConfirm(true)}
              disabled={runMutation.isPending}
            >
              <Play className="w-4 h-4" />
              Execute Now
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Dry-run results */}
      {dryRunResult && (
        <Card className="border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-blue-700">
              <Eye className="w-4 h-4" />
              Dry Run Preview — {dryRunResult.actionsPlanned} action(s) would be executed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="border rounded p-2">
                <div className="text-lg font-bold">{dryRunResult.totalCases}</div>
                <div className="text-xs text-muted-foreground">Open Cases</div>
              </div>
              <div className="border rounded p-2 border-green-200 bg-green-50">
                <div className="text-lg font-bold text-green-700">{dryRunResult.actionsPlanned}</div>
                <div className="text-xs text-muted-foreground">Would Execute</div>
              </div>
              <div className="border rounded p-2 border-yellow-200 bg-yellow-50">
                <div className="text-lg font-bold text-yellow-700">{dryRunResult.actionsSkipped}</div>
                <div className="text-xs text-muted-foreground">Skipped</div>
              </div>
            </div>
            {dryRunResult.skippedBreakdown && (
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>Cooldown: {dryRunResult.skippedBreakdown.cooldown}</span>
                <span>Override: {dryRunResult.skippedBreakdown.override}</span>
                <span>No DPD match: {dryRunResult.skippedBreakdown.noDpd}</span>
              </div>
            )}

            {previewRows.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>DPD</TableHead>
                      <TableHead>Step</TableHead>
                      <TableHead>Message Preview</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row: any, i: number) => (
                      <TableRow key={i}>
                        <TableCell className="text-sm font-medium">Case #{row.caseId}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 w-fit ${ACTION_COLORS[row.action as ActionType] ?? "bg-gray-100 text-gray-700"}`}>
                            {ACTION_ICONS[row.action as ActionType]}
                            {ACTION_LABELS[row.action as ActionType] ?? row.action}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">{row.dpdAtExecution}</TableCell>
                        <TableCell className="text-sm">#{row.stepIndex}</TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[220px] truncate">
                          {row.messageBody ?? row.emailSubject ?? row.newStatus ?? row.escalatedTo ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {previewRows.length > 0 && (
              <Button
                className="w-full gap-2"
                onClick={() => setShowConfirm(true)}
                disabled={runMutation.isPending}
              >
                <Play className="w-4 h-4" />
                Execute These {dryRunResult.actionsPlanned} Action(s)
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Live run results */}
      {liveResult && (
        <Card className="border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-green-700">
              <CheckCircle2 className="w-4 h-4" />
              Execution Complete
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="border rounded p-2 border-green-200 bg-green-50">
                <div className="text-lg font-bold text-green-700">{liveResult.successCount ?? 0}</div>
                <div className="text-xs text-muted-foreground">Succeeded</div>
              </div>
              <div className="border rounded p-2 border-red-200 bg-red-50">
                <div className="text-lg font-bold text-red-700">{liveResult.failCount ?? 0}</div>
                <div className="text-xs text-muted-foreground">Failed</div>
              </div>
              <div className="border rounded p-2 border-yellow-200 bg-yellow-50">
                <div className="text-lg font-bold text-yellow-700">{liveResult.actionsSkipped}</div>
                <div className="text-xs text-muted-foreground">Skipped</div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Check the Activity Log tab for the full audit trail.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Confirm live execution dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              Confirm Live Execution
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will immediately execute the agent against all open collection cases using the selected playbook.
            SMS messages and emails will be sent to borrowers. This action cannot be undone.
          </p>
          {dryRunResult && (
            <p className="text-sm font-medium">
              {dryRunResult.actionsPlanned} action(s) will be executed across {dryRunResult.totalCases} case(s).
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button
              onClick={handleLiveRun}
              disabled={runMutation.isPending}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {runMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Yes, Execute Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Playbooks Panel ───────────────────────────────────────────────────────────

function PlaybooksPanel() {
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [showDeclareWinner, setShowDeclareWinner] = useState(false);
  const [abPlaybookA, setAbPlaybookA] = useState<string>("");
  const [abPlaybookB, setAbPlaybookB] = useState<string>("");
  const [abComparison, setAbComparison] = useState<any>(null);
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
  const abComparisonQuery = trpc.collectionsAgent.getAbComparison.useQuery(
    { playbookAId: parseInt(abPlaybookA), playbookBId: parseInt(abPlaybookB) },
    { enabled: !!(abPlaybookA && abPlaybookB && abPlaybookA !== abPlaybookB) }
  );
  const declareWinnerMutation = trpc.collectionsAgent.declareAbWinner.useMutation({
    onSuccess: (result) => {
      utils.collectionsAgent.listPlaybooks.invalidate();
      toast.success(`Winner declared: ${result.winnerName} (${(result.rateA >= result.rateB ? result.rateA : result.rateB * 100).toFixed(1)}% recovery rate)`);
      setShowDeclareWinner(false);
      setAbPlaybookA("");
      setAbPlaybookB("");
    },
    onError: (err) => toast.error(err.message),
  });
  const sendTestWinnerEmailMutation = trpc.collectionsAgent.sendTestWinnerEmail.useMutation({
    onSuccess: () => toast.success("Test winner email sent to your address"),
    onError: (e) => toast.error(`Failed: ${e.message}`),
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
        <div className="flex items-center gap-2">
          {(playbooks as any[]).filter((p: any) => p.isActive).length >= 2 && (
            <Button size="sm" variant="outline" className="gap-1.5 text-purple-700 border-purple-300 hover:bg-purple-50" onClick={() => setShowDeclareWinner(true)}>
              <TrendingUp className="w-4 h-4" /> Declare A/B Winner
            </Button>
          )}
          <Button size="sm" className="gap-1.5" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" /> New Playbook
          </Button>
        </div>
      </div>

      {/* Declare A/B Winner Dialog */}
      <Dialog open={showDeclareWinner} onOpenChange={setShowDeclareWinner}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-purple-600" />
              Declare A/B Winner
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Compare recovery rates between two active playbooks over the last 30 days.
              The winner will be set to 100% split; the loser to 0%.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Playbook A</Label>
                <Select value={abPlaybookA} onValueChange={setAbPlaybookA}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select…" />
                  </SelectTrigger>
                  <SelectContent>
                    {(playbooks as any[]).filter((p: any) => p.isActive).map((p: any) => (
                      <SelectItem key={p.id} value={String(p.id)} disabled={String(p.id) === abPlaybookB}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Playbook B</Label>
                <Select value={abPlaybookB} onValueChange={setAbPlaybookB}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select…" />
                  </SelectTrigger>
                  <SelectContent>
                    {(playbooks as any[]).filter((p: any) => p.isActive).map((p: any) => (
                      <SelectItem key={p.id} value={String(p.id)} disabled={String(p.id) === abPlaybookA}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {abComparisonQuery.data && (
              <div className="rounded-lg border border-border/60 overflow-hidden">
                {/* Statistically Ready badge */}
                {abComparisonQuery.data.statisticallyReady ? (
                  <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border-b border-border/60">
                    <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                    <span className="text-xs text-green-800 font-medium">Statistically ready — both playbooks have met their minimum case threshold.</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border-b border-border/60">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span className="text-xs text-amber-800">
                      Not yet statistically ready. Need at least{" "}
                      <strong>{abComparisonQuery.data.playbookA.minCasesForDecision}</strong> cases for{" "}
                      {abComparisonQuery.data.playbookA.name} ({abComparisonQuery.data.playbookA.casesEvaluated} so far) and{" "}
                      <strong>{abComparisonQuery.data.playbookB.minCasesForDecision}</strong> for{" "}
                      {abComparisonQuery.data.playbookB.name} ({abComparisonQuery.data.playbookB.casesEvaluated} so far).
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-2 divide-x divide-border/60">
                  {[abComparisonQuery.data.playbookA, abComparisonQuery.data.playbookB].map((pb: any, i: number) => (
                    <div key={i} className="p-3">
                      <div className="font-medium text-sm truncate">{pb.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{pb.splitPercent}% split · min {pb.minCasesForDecision} cases</div>
                      <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Recovery rate</span>
                          <span className="font-semibold text-green-700">{(pb.recoveryRate * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Cases evaluated</span>
                          <span className={pb.casesEvaluated >= pb.minCasesForDecision ? "text-green-700 font-semibold" : "text-amber-600"}>
                            {pb.casesEvaluated} / {pb.minCasesForDecision}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Actions succeeded</span>
                          <span>{pb.actionsSuccess}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Runs analyzed</span>
                          <span>{pb.runs}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {abComparisonQuery.data.playbookA.recoveryRate !== abComparisonQuery.data.playbookB.recoveryRate && (
                  <div className="px-3 py-2 bg-purple-50 border-t border-border/60 text-xs text-purple-800">
                    <span className="font-semibold">
                      {abComparisonQuery.data.playbookA.recoveryRate >= abComparisonQuery.data.playbookB.recoveryRate
                        ? abComparisonQuery.data.playbookA.name
                        : abComparisonQuery.data.playbookB.name}
                    </span>{" "}
                    is leading with a higher recovery rate.
                  </div>
                )}
              </div>
            )}
            {abComparisonQuery.isLoading && abPlaybookA && abPlaybookB && (
              <div className="flex justify-center py-3"><Loader2 className="w-4 h-4 animate-spin" /></div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowDeclareWinner(false)} className="sm:mr-auto">Cancel</Button>
            <Button
              variant="outline"
              disabled={!abPlaybookA || !abPlaybookB || abPlaybookA === abPlaybookB || sendTestWinnerEmailMutation.isPending}
              onClick={() => sendTestWinnerEmailMutation.mutate({ playbookAId: parseInt(abPlaybookA), playbookBId: parseInt(abPlaybookB) })}
              className="gap-1.5 text-blue-700 border-blue-300 hover:bg-blue-50"
            >
              {sendTestWinnerEmailMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              Send Test Email
            </Button>
            <Button
              disabled={!abPlaybookA || !abPlaybookB || abPlaybookA === abPlaybookB || declareWinnerMutation.isPending}
              title={abComparisonQuery.data && !abComparisonQuery.data.statisticallyReady ? "Warning: not yet statistically ready — proceed with caution" : undefined}
              onClick={() => declareWinnerMutation.mutate({ playbookAId: parseInt(abPlaybookA), playbookBId: parseInt(abPlaybookB) })}
              className="gap-1.5 bg-purple-600 hover:bg-purple-700"
            >
              {declareWinnerMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
              Declare Winner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

      {(playbooks as any[]).map(pb => (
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
                    <Badge variant="outline" className="text-xs gap-1">
                      <Timer className="w-3 h-3" />
                      {pb.cooldownHours ?? 24}h cooldown
                    </Badge>
                    <Badge variant="outline" className="text-xs gap-1 text-purple-700 border-purple-300">
                      <BarChart3 className="w-3 h-3" />
                      {pb.splitPercent ?? 100}% split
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
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium flex items-center gap-1 ${ACTION_COLORS[step.action]}`}>
                      {ACTION_ICONS[step.action]}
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
            cooldownHours: editTarget.cooldownHours ?? 24,
            minCasesForDecision: editTarget.minCasesForDecision ?? 50,
            splitPercent: editTarget.splitPercent ?? 100,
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
          <p className="text-sm">Use "Run Now" to trigger the agent, or wait for the nightly cron.</p>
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
              {rows.map((row: any) => (
                <TableRow key={row.id}>
                  <TableCell>{OUTCOME_ICONS[row.outcome]}</TableCell>
                  <TableCell className="font-medium text-sm">
                    {row.loanNumber ?? `#${row.loanId}`}
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 w-fit ${ACTION_COLORS[row.action as ActionType] ?? "bg-gray-100 text-gray-700"}`}>
                      {ACTION_ICONS[row.action as ActionType]}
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

// ── Run Stats Dashboard ───────────────────────────────────────────────────────

function RunStatsDashboard() {
  const utils = trpc.useUtils();
  const { data: stats, isLoading: statsLoading } = trpc.collectionsAgent.getRunStats30d.useQuery();
  const { data: history, isLoading: histLoading } = trpc.collectionsAgent.getRunHistory.useQuery({ page: 1, pageSize: 5 });
  const [editRates, setEditRates] = useState(false);
  const [smsRate, setSmsRate] = useState("");
  const [emailRate, setEmailRate] = useState("");
  const updateRatesMutation = trpc.collectionsAgent.updateAgentCostRates.useMutation({
    onSuccess: () => {
      utils.collectionsAgent.getRunStats30d.invalidate();
      toast.success("Cost rates updated");
      setEditRates(false);
    },
    onError: (err) => toast.error(err.message),
  });
  const resubscribeMutation = trpc.collectionsAgent.resubscribeCostReport.useMutation({
    onSuccess: () => toast.success("Monthly cost report emails re-enabled"),
    onError: (e) => toast.error(`Failed: ${e.message}`),
  });
  if (statsLoading) return <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  const s = stats ?? { totalRuns: 0, lastRunAt: null, totalSuccess: 0, totalFailed: 0, totalSkippedCooldown: 0, totalSkippedOverride: 0, totalSms: 0, totalEmails: 0, estimatedCostUsd: 0, smsRateCents: 0.75, emailRateCents: 0.10 };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border border-border/60">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Total Runs (30d)</span>
              <Activity className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold">{s.totalRuns}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {s.lastRunAt ? `Last: ${new Date(s.lastRunAt).toLocaleDateString()}` : "No runs yet"}
            </div>
          </CardContent>
        </Card>
        <Card className="border border-border/60">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Actions Executed</span>
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            </div>
            <div className="text-2xl font-bold">{s.totalSuccess}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.totalFailed} failed</div>
          </CardContent>
        </Card>
        <Card className="border border-border/60">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Skipped (Cooldown)</span>
              <SkipForward className="w-4 h-4 text-yellow-500" />
            </div>
            <div className="text-2xl font-bold">{s.totalSkippedCooldown}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.totalSkippedOverride} collector override</div>
          </CardContent>
        </Card>
        <Card className="border border-border/60">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Est. Cost (30d)</span>
              <DollarSign className="w-4 h-4 text-purple-500" />
            </div>
            <div className="text-2xl font-bold">${s.estimatedCostUsd.toFixed(2)}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.totalSms} SMS · {s.totalEmails} emails</div>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CalendarClock className="w-4 h-4" /> Recent Runs
          </CardTitle>
        </CardHeader>
        <CardContent>
          {histLoading && <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin" /></div>}
          {!histLoading && !history?.rows?.length && (
            <div className="text-center py-6 text-muted-foreground text-sm">
              No runs yet. Use "Run Now" to execute the agent.
            </div>
          )}
          {(history?.rows ?? []).map((run: any) => (
            <div key={run.id} className="flex items-center justify-between py-2.5 border-b border-border/40 last:border-0">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${run.actionsFailed > 0 ? "bg-red-500" : "bg-green-500"}`} />
                <div>
                  <div className="text-sm font-medium">
                    {run.playbookName ?? "Unknown Playbook"}
                    <span className="ml-2 text-xs text-muted-foreground capitalize">({run.triggeredBy})</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(run.startedAt).toLocaleString()}
                    {run.durationMs ? ` · ${(run.durationMs / 1000).toFixed(1)}s` : ""}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-green-600">{run.actionsSuccess} ok</span>
                {run.actionsFailed > 0 && <span className="text-red-600">{run.actionsFailed} failed</span>}
                <span className="text-muted-foreground">{run.casesEvaluated} cases</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Cost Rate Configuration */}
      <Card className="border border-border/60">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-purple-500" /> Agent Cost Rates
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs gap-1 text-green-700 hover:bg-green-50"
                disabled={resubscribeMutation.isPending}
                title="Re-enable monthly cost report emails if you previously unsubscribed"
                onClick={() => resubscribeMutation.mutate()}
              >
                {resubscribeMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mail className="w-3 h-3" />}
                Re-subscribe
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => {
                setSmsRate(String((s as any).smsRateCents ?? 0.75));
                setEmailRate(String((s as any).emailRateCents ?? 0.10));
                setEditRates(true);
              }}>
                <Edit className="w-3 h-3" /> Configure
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!editRates ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-muted-foreground">SMS rate</div>
                <div className="font-semibold">${(((s as any).smsRateCents ?? 0.75) / 100).toFixed(4)}/msg</div>
                <div className="text-xs text-muted-foreground">{(s as any).smsRateCents ?? 0.75}¢ per SMS</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Email rate</div>
                <div className="font-semibold">${(((s as any).emailRateCents ?? 0.10) / 100).toFixed(4)}/msg</div>
                <div className="text-xs text-muted-foreground">{(s as any).emailRateCents ?? 0.10}¢ per email</div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs mb-1 block">SMS Rate (cents/msg)</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    min="0"
                    max="100"
                    value={smsRate}
                    onChange={e => setSmsRate(e.target.value)}
                    className="h-8 text-sm"
                    placeholder="0.7500"
                  />
                  <div className="text-xs text-muted-foreground mt-0.5">${(parseFloat(smsRate || "0") / 100).toFixed(4)}/SMS</div>
                </div>
                <div>
                  <Label className="text-xs mb-1 block">Email Rate (cents/msg)</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    min="0"
                    max="100"
                    value={emailRate}
                    onChange={e => setEmailRate(e.target.value)}
                    className="h-8 text-sm"
                    placeholder="0.1000"
                  />
                  <div className="text-xs text-muted-foreground mt-0.5">${(parseFloat(emailRate || "0") / 100).toFixed(4)}/email</div>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditRates(false)}>Cancel</Button>
                <Button
                  size="sm"
                  className="h-7 text-xs gap-1"
                  disabled={updateRatesMutation.isPending}
                  onClick={() => updateRatesMutation.mutate({
                    smsRateCents: parseFloat(smsRate),
                    emailRateCents: parseFloat(emailRate),
                  })}
                >
                  {updateRatesMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                  Save Rates
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
// ── Main Export ────────────────────────────────────────────────────────────────

export function CollectionsAgentTab() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Bot className="w-5 h-5 text-primary" />
        <div>
          <h2 className="font-semibold text-base">Agentic Collections Agent</h2>
          <p className="text-xs text-muted-foreground">
            Configure playbooks, run the agent on demand, and review the activity log.
          </p>
        </div>
      </div>
      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard" className="gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Dashboard
          </TabsTrigger>
          <TabsTrigger value="playbooks" className="gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Playbooks
          </TabsTrigger>
          <TabsTrigger value="run" className="gap-1.5">
            <Play className="w-3.5 h-3.5" /> Run Now
          </TabsTrigger>
          <TabsTrigger value="log" className="gap-1.5">
            <ListChecks className="w-3.5 h-3.5" /> Activity Log
          </TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="pt-4">
          <RunStatsDashboard />
        </TabsContent>
        <TabsContent value="playbooks" className="pt-4">
          <PlaybooksPanel />
        </TabsContent>
        <TabsContent value="run" className="pt-4">
          <RunAgentNowPanel />
        </TabsContent>
        <TabsContent value="log" className="pt-4">
          <AgentLogPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
