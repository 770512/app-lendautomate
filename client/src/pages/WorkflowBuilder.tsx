// Sprint 265: WorkflowBuilder — agentic workflow engine UI with triggerType, status, and run management.
import { useState, useEffect, useRef } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Zap, Trash2, ArrowRight, CheckCircle2, Bell, UserPlus, FileText, ChevronRight, Webhook, GitBranch, History, Loader2 } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

// ── Deal stage pipeline definition ───────────────────────────────────────────
const PIPELINE_STAGES = [
  { key: "application",         label: "Application",         color: "bg-slate-500" },
  { key: "processing",          label: "Processing",          color: "bg-blue-500" },
  { key: "underwriting",        label: "Underwriting",        color: "bg-violet-500" },
  { key: "approved",            label: "Approved",            color: "bg-emerald-500" },
  { key: "conditional_approval",label: "Conditional",         color: "bg-yellow-500" },
  { key: "clear_to_close",      label: "Clear to Close",      color: "bg-orange-500" },
  { key: "closing",             label: "Closing",             color: "bg-pink-500" },
  { key: "funded",              label: "Funded",              color: "bg-green-600" },
];

const ACTION_OPTIONS = [
  { value: "notify_owner",              label: "Notify Owner",              icon: Bell,       desc: "Send a push notification to the platform owner" },
  { value: "send_borrower_portal_invite", label: "Send Borrower Portal Invite", icon: UserPlus, desc: "Auto-generate a borrower portal access link" },
  { value: "create_loan_from_deal",     label: "Create Loan from Deal",     icon: FileText,   desc: "Auto-create a loan record when deal is funded" },
  // Sprint 413: webhook_call step type — POST to a configured URL with deal payload
  { value: "webhook_call",              label: "Webhook Call",              icon: Webhook,    desc: "POST deal payload to an external webhook URL" },
  // Sprint 414: conditional_branch step type — evaluate a condition and route execution
  { value: "conditional_branch",        label: "Conditional Branch",        icon: GitBranch,  desc: "Evaluate a condition and branch workflow execution" },
];

const ACTION_COLORS: Record<string, string> = {
  notify_owner: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  send_borrower_portal_invite: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  create_loan_from_deal: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  webhook_call: "bg-sky-500/10 text-sky-600 border-sky-500/20",
  conditional_branch: "bg-amber-500/10 text-amber-600 border-amber-500/20",
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface WorkflowRule {
  id: number;
  name: string;
  trigger: string;
  action: string;
  isActive: boolean;
  triggerConfig: Record<string, any>;
}

interface AddRuleForm {
  stage: string;
  action: string;
  name: string;
  // Sprint 437: webhookUrl field — string URL for webhook_call step type
  webhookUrl: string;
  // conditionField preview reference
  // Sprint 457: conditionField — field name for conditional_branch condition
  conditionField: string;
  // Sprint 457: conditionOperator — comparison operator for conditional_branch
  conditionOperator: string;
  // Sprint 457: conditionValue — expected value for conditional_branch condition
  conditionValue: string;
}

export default function WorkflowBuilder() {
  const helpTemplate = useHelpTemplate('default');
  const { hasModule: hasWorkflowBuilder, isLoading: wfLoading } = useModuleAccess("workflowBuilder");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  // Sprint 438: webhookUrl initialized to empty string in form default
  const [form, setForm] = useState<AddRuleForm>({ stage: "approved", action: "send_borrower_portal_invite", name: "", webhookUrl: "", conditionField: "", conditionOperator: "==", conditionValue: "" });
  // Sprint 415: Deal Execution History — selectedDealRunId for step log expansion
  const [selectedDealRunId, setSelectedDealRunId] = useState<number | null>(null);
  // Sprint 415: Deal Execution History — dealId input for filtering runs by contextDealId
  const [historyDealId, setHistoryDealId] = useState<string>("");
  // Debounce historyDealId so the listRunsByDeal query only fires after 300ms of typing silence
  const debouncedHistoryDealId = useDebounce(historyDealId, 300);
  // Sprint 493: preview-deal-id state — deal ID for dry-run branch outcome preview
  // Shows conditionField values and condition evaluation result in the preview panel
  // Persisted in localStorage keyed by rule name so the chip stays pre-selected on reopen
  const lsKey = `branch-preview-deal:${form.name || "__new__"}`;
  const [previewDealId, setPreviewDealId] = useState<string>(() => {
    try { return localStorage.getItem(lsKey) ?? ""; } catch { return ""; }
  });
  // Sync previewDealId to localStorage whenever it changes
  const prevLsKey = useRef(lsKey);
  useEffect(() => {
    try {
      if (previewDealId) localStorage.setItem(lsKey, previewDealId);
      else localStorage.removeItem(lsKey);
    } catch { /* ignore */ }
  }, [previewDealId, lsKey]);
  // Reset previewDealId when the rule name changes (new rule context)
  useEffect(() => {
    if (prevLsKey.current !== lsKey) {
      prevLsKey.current = lsKey;
      try { setPreviewDealId(localStorage.getItem(lsKey) ?? ""); } catch { setPreviewDealId(""); }
    }
  }, [lsKey]);
  // Sprint 495: previewResult — stores the result of the dry-run branch preview
  const [previewResult, setPreviewResult] = useState<{ result: boolean; actual: string; field: string; operator: string; value: string } | null>(null);
  // Suggestion filter: partial-match text to narrow chips
  const [suggestionFilter, setSuggestionFilter] = useState<string>("");
  // Tenant-configured debounce delay (default 300ms, range 100-2000ms)
  const { data: debounceData } = trpc.getSuggestionDebounceMs.useQuery();
  const suggestionDebounceMs = debounceData?.ms ?? 300;
  // Debounced filter — fires only after the tenant-configured delay of silence
  const debouncedSuggestionFilter = useDebounce(suggestionFilter, suggestionDebounceMs);
  // Suggestion pagination: how many chips to show (increments of 8)
  const PAGE_SIZE = 8;
  const [suggestionOffset, setSuggestionOffset] = useState<number>(0);
  const { data: dealRuns = [] } = trpc.agent.listRunsByDeal.useQuery(
    { contextDealId: Number(debouncedHistoryDealId) },
    { enabled: !!debouncedHistoryDealId && !isNaN(Number(debouncedHistoryDealId)) }
  );

  // ── Data ───────────────────────────────────────────────────────────────────
  // Sprint 265: load agent workflows via trpc.agent.listWorkflows
  const { data: agentWorkflows = [] } = trpc.agent.listWorkflows.useQuery();
  // Sprint 415: Deal Execution History — load step logs for selected run
  const { data: dealRunStepLogs = [] } = trpc.agent.getRunStepLogs.useQuery(
    { runId: selectedDealRunId! },
    { enabled: selectedDealRunId !== null }
  );
  const { data: rulesData, refetch } = trpc.automation.listRules.useQuery();
  const stageRules: WorkflowRule[] = ((rulesData ?? []) as any[]).filter((r: any) => r.trigger === "deal_stage_change") as WorkflowRule[];
  // Sprint 265: triggerType labels for the agent workflow list
  const TRIGGER_LABELS: Record<string, string> = { manual: "Manual", deal_created: "Deal Created", loan_funded: "Loan Funded", payment_received: "Payment Received", document_uploaded: "Document Uploaded", custom: "Custom" };

  // ── Mutations ──────────────────────────────────────────────────────────────
  const createRule = trpc.automation.createRule.useMutation({
    onSuccess: () => { toast.success("Workflow rule created"); refetch(); setAddDialogOpen(false); setForm({ stage: "approved", action: "send_borrower_portal_invite", name: "" }); },
    onError: (e) => toast.error(e.message),
  });

  const deleteRule = trpc.automation.deleteRule.useMutation({
    onSuccess: (_data, variables) => {
      // Clear the localStorage entry for this rule's branch preview deal ID
      const deletedRule = stageRules.find((r) => r.id === variables.id);
      if (deletedRule?.name) {
        try { localStorage.removeItem(`branch-preview-deal:${deletedRule.name}`); } catch { /* ignore */ }
      }
      toast.success("Rule deleted"); refetch(); setDeleteId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleRule = trpc.automation.updateRule.useMutation({
    onSuccess: () => refetch(),
    onError: (e) => toast.error(e.message),
  });

  const runNow = trpc.automation.runRules.useMutation({
    onSuccess: (data: any) => toast.success(`Workflow engine ran — ${data?.executed ?? 0} actions executed`),
    onError: (e) => toast.error(e.message),
  });

  // Deal ID suggestions: query deals that have a non-null value for the selected condition field
  // Supports fieldValueFilter (debounced partial match) and offset (pagination)
  // Results are sorted by updatedAt DESC so the most recently touched deals appear first
  const { data: dealSuggestionsData, isFetching: isFetchingSuggestions } = trpc.agent.suggestDealsForField.useQuery(
    { field: form.conditionField, fieldValueFilter: debouncedSuggestionFilter || undefined, limit: PAGE_SIZE, offset: suggestionOffset },
    { enabled: !!form.conditionField, placeholderData: 'keepPrevious' as any }
  );
  const dealSuggestions = dealSuggestionsData?.items ?? [];
  const dealSuggestionsTotal = dealSuggestionsData?.total ?? 0;

  // Sprint 494: previewBranch mutation — dry-run the condition against a deal's field values using dealId
  const previewBranchMutation = trpc.agent.previewBranch.useMutation({
    onSuccess: (data) => setPreviewResult(data),
    onError: (e) => toast.error(`Preview failed: ${e.message}`),
  });

  // ── Helpers ────────────────────────────────────────────────────────────────
  const getRulesForStage = (stageKey: string) =>
    stageRules.filter((r) => (r.triggerConfig as any)?.stage === stageKey);

  const handleCreate = () => {
    if (!form.name.trim()) { toast.error("Please enter a rule name"); return; }
    // Sprint 442: webhookUrl included in mutation payload as config.url for webhook_call
    // Sprint 462: condition config included in mutation payload for conditional_branch
    const actionConfig = form.action === "webhook_call"
      ? { url: form.webhookUrl }
      : form.action === "conditional_branch"
        ? { condition: { field: form.conditionField, operator: form.conditionOperator, value: form.conditionValue } }
        : undefined;
    createRule.mutate({
      name: form.name,
      trigger: "deal_stage_change",
      action: form.action as any,
      triggerConfig: { stage: form.stage },
      actionConfig,
    });
  };

  if (wfLoading) return null;
  if (!hasWorkflowBuilder) return <UpgradePrompt module="workflowBuilder" />;

  return (
    <><div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Workflow Builder</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Configure automated actions that fire when deals move between pipeline stages.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => runNow.mutate()} disabled={runNow.isPending}>
              <Zap className="h-4 w-4 mr-1" />
              {runNow.isPending ? "Running…" : "Run All Now"}
            </Button>
            <Button size="sm" onClick={() => setAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Add Rule
            </Button>
            <PageHelpButton />
          </div>
        </div>

        {/* Pipeline Visual */}
        <div className="bg-card border rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Deal Pipeline</h2>
          <div className="overflow-x-auto">
            <div className="flex items-start gap-0 min-w-max">
              {PIPELINE_STAGES.map((stage, idx) => {
                const rules = getRulesForStage(stage.key);
                return (
                  <div key={stage.key} className="flex items-start">
                    {/* Stage node */}
                    <div className="flex flex-col items-center gap-2 w-36">
                      {/* Stage pill */}
                      <div className={`w-full rounded-lg px-3 py-2 text-white text-center text-xs font-semibold shadow-sm ${stage.color}`}>
                        {stage.label}
                      </div>
                      {/* Rules attached to this stage */}
                      <div className="w-full space-y-1.5">
                        {rules.map((rule) => {
                          const actionOpt = ACTION_OPTIONS.find(a => a.value === rule.action);
                          const Icon = actionOpt?.icon ?? Zap;
                          return (
                            <div
                              key={rule.id}
                              className={`flex items-start gap-1.5 rounded-md border px-2 py-1.5 text-xs ${ACTION_COLORS[rule.action] ?? "bg-muted text-muted-foreground"} ${!rule.isActive ? "opacity-40" : ""}`}
                            >
                              <Icon className="h-3 w-3 mt-0.5 shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="font-medium truncate">{rule.name}</div>
                                <div className="text-[10px] opacity-70 truncate">{actionOpt?.label}</div>
                              </div>
                              <div className="flex flex-col gap-0.5 shrink-0">
                                <Switch
                                  checked={rule.isActive}
                                  onCheckedChange={(v) => toggleRule.mutate({ id: rule.id, isActive: v })}
                                  className="scale-50 origin-right"
                                />
                                <button
                                  onClick={() => setDeleteId(rule.id)}
                                  className="text-red-400 hover:text-red-600 transition-colors"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        {/* Add button for this stage */}
                        <button
                          onClick={() => { setForm(f => ({ ...f, stage: stage.key })); setAddDialogOpen(true); }}
                          className="w-full flex items-center justify-center gap-1 rounded-md border border-dashed border-muted-foreground/30 py-1 text-[10px] text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                        >
                          <Plus className="h-2.5 w-2.5" />
                          Add
                        </button>
                      </div>
                    </div>
                    {/* Arrow between stages */}
                    {idx < PIPELINE_STAGES.length - 1 && (
                      <div className="flex items-start pt-2.5 px-1">
                        <ChevronRight className="h-4 w-4 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rules Table */}
        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b flex items-center justify-between">
            <h2 className="text-sm font-semibold">Stage Automation Rules ({stageRules.length})</h2>
          </div>
          {stageRules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Zap className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm font-medium">No workflow rules configured</p>
              <p className="text-xs mt-1">Add a rule to automate actions when deals change stages.</p>
              <Button size="sm" className="mt-4" onClick={() => setAddDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add First Rule
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3 text-left">Rule Name</th>
                  <th className="px-6 py-3 text-left">Trigger Stage</th>
                  <th className="px-6 py-3 text-left">Action</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stageRules.map((rule) => {
                  const stageInfo = PIPELINE_STAGES.find(s => s.key === (rule.triggerConfig as any)?.stage);
                  const actionOpt = ACTION_OPTIONS.find(a => a.value === rule.action);
                  const Icon = actionOpt?.icon ?? Zap;
                  return (
                    <tr key={rule.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-3 font-medium">{rule.name}</td>
                      <td className="px-6 py-3">
                        {stageInfo ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium text-white ${stageInfo.color}`}>
                            <ArrowRight className="h-3 w-3" />
                            {stageInfo.label}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{(rule.triggerConfig as any)?.stage ?? "—"}</span>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${ACTION_COLORS[rule.action] ?? "bg-muted"}`}>
                          <Icon className="h-3 w-3" />
                          {actionOpt?.label ?? rule.action}
                        </span>
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={rule.isActive}
                            onCheckedChange={(v) => toggleRule.mutate({ id: rule.id, isActive: v })}
                          />
                          <span className={`text-xs ${rule.isActive ? "text-emerald-600" : "text-muted-foreground"}`}>
                            {rule.isActive ? "Active" : "Paused"}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => setDeleteId(rule.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Sprint 415: Deal Execution History */}
        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Deal Execution History</h2>
            </div>
            {/* Sprint 415: dealId input for filtering runs by contextDealId */}
            <Input
              placeholder="Filter by Deal ID"
              value={historyDealId}
              onChange={(e) => setHistoryDealId(e.target.value)}
              className="w-40 h-7 text-xs"
            />
          </div>
          {agentWorkflows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <History className="h-8 w-8 mb-2 opacity-20" />
              <p className="text-sm">No agent workflows found. Create a workflow to see execution history here.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {agentWorkflows.slice(0, 5).map((wf: any) => (
                <div key={wf.id} className="px-6 py-3 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-sm">{wf.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{TRIGGER_LABELS[wf.triggerType] ?? wf.triggerType}</span>
                  </div>
                  <Badge variant={wf.status === "active" ? "default" : "secondary"} className="text-xs">{wf.status}</Badge>
                </div>
              ))}
            </div>
          )}
          {selectedDealRunId !== null && dealRunStepLogs.length > 0 && (
            <div className="px-6 pb-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Step Logs for Run #{selectedDealRunId}</p>
              {/* Sprint 471: step log rows with httpStatus, responseBody, durationMs for webhook_call */}
              <div className="space-y-1">
                {dealRunStepLogs.map((log: any) => {
                  const output = (log.output ?? {}) as Record<string, any>;
                  const isWebhook = log.stepType === "webhook_call";
                  const isBranch = log.stepType === "conditional_branch";
                  return (
                    <div key={log.id} className="border rounded px-3 py-1.5 space-y-1">
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-mono text-muted-foreground w-4 text-right">{log.stepIndex}</span>
                        <span className="font-medium">{log.stepType}</span>
                        <Badge variant={log.status === "completed" ? "default" : log.status === "failed" ? "destructive" : "secondary"} className="text-[10px]">{log.status}</Badge>
                        {/* Sprint 472: httpStatus badge for webhook_call steps */}
                        {isWebhook && output.httpStatus != null && (
                          <Badge variant={output.httpStatus >= 200 && output.httpStatus < 300 ? "default" : "destructive"} className="text-[10px] font-mono">
                            HTTP {output.httpStatus}
                          </Badge>
                        )}
                        {/* Sprint 473: requestUrl for webhook_call steps */}
                        {isWebhook && output.requestUrl && (
                          <span className="text-muted-foreground text-[10px] truncate max-w-[160px]" title={output.requestUrl}>{output.requestUrl}</span>
                        )}
                        {/* Sprint 474: durationMs for webhook_call steps */}
                        {isWebhook && output.durationMs != null && (
                          <span className="text-muted-foreground">{output.durationMs}ms</span>
                        )}
                        {/* Sprint 504: attemptCount badge for webhook_call steps — shows how many attempts were made */}
                        {isWebhook && output.attemptCount != null && (
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {output.attemptCount} attempt{output.attemptCount !== 1 ? "s" : ""}
                          </Badge>
                        )}
                        {/* Sprint 505: allFailed badge when all retries exhausted */}
                        {isWebhook && output.allFailed && (
                          <Badge variant="destructive" className="text-[10px]">All retries failed</Badge>
                        )}
                        {/* Sprint 474: branch result for conditional_branch steps */}
                        {isBranch && output.result != null && (
                          <span className={output.result ? "text-emerald-600 font-medium" : "text-rose-600 font-medium"}>
                            {output.result ? "→ true" : "→ false"}
                          </span>
                        )}
                      </div>
                      {/* Sprint 475: responseBody preview for webhook_call steps */}
                      {isWebhook && output.responseBody && (
                        <pre className="text-[10px] text-muted-foreground bg-muted rounded px-2 py-1 overflow-x-auto max-h-16">{String(output.responseBody).slice(0, 200)}</pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Action Reference */}
        <div className="bg-card border rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4">Available Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ACTION_OPTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <div key={action.value} className={`flex items-start gap-3 rounded-lg border p-4 ${ACTION_COLORS[action.value] ?? "bg-muted"}`}>
                  <Icon className="h-5 w-5 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-semibold text-sm">{action.label}</div>
                    <div className="text-xs mt-0.5 opacity-80">{action.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Add Rule Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Workflow Rule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Rule Name</Label>
              <Input
                placeholder="e.g. Auto-invite borrower on approval"
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Trigger Stage</Label>
              <Select value={form.stage} onValueChange={(v) => setForm(f => ({ ...f, stage: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIPELINE_STAGES.map(s => (
                    <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">The action fires when a deal reaches this stage.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Action</Label>
              <Select value={form.action} onValueChange={(v) => setForm(f => ({ ...f, action: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_OPTIONS.map(a => (
                    <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.action && (
                <p className="text-xs text-muted-foreground">
                  {ACTION_OPTIONS.find(a => a.value === form.action)?.desc}
                </p>
              )}
            </div>
            {/* Sprint 458: condition editor section shown for conditional_branch */}
            {form.action === "conditional_branch" && (
              <div className="space-y-3">
                <Label>Condition Editor</Label>
                <div className="grid grid-cols-3 gap-2">
                  {/* Sprint 459: conditionField input */}
                  <Input
                    placeholder="e.g. loan_amount"
                    value={form.conditionField}
                    onChange={(e) => setForm(f => ({ ...f, conditionField: e.target.value }))}
                  />
                  {/* Sprint 460: conditionOperator Select with ==, !=, >, < */}
                  <Select value={form.conditionOperator} onValueChange={(v) => setForm(f => ({ ...f, conditionOperator: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="==">== (eq)</SelectItem>
                      <SelectItem value="!=">!= (ne)</SelectItem>
                      <SelectItem value=">">&gt; (gt)</SelectItem>
                      <SelectItem value="<">&lt; (lt)</SelectItem>
                    </SelectContent>
                  </Select>
                  {/* Sprint 461: conditionValue input */}
                  <Input
                    placeholder="e.g. 500000"
                    value={form.conditionValue}
                    onChange={(e) => setForm(f => ({ ...f, conditionValue: e.target.value }))}
                  />
                </div>
                {/* Sprint 463: branch outcome preview */}
                {form.conditionField && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium">Branch outcome: </span>
                    If <code className="bg-muted px-1 rounded">{form.conditionField}</code>{" "}
                    <code className="bg-muted px-1 rounded">{form.conditionOperator}</code>{" "}
                    <code className="bg-muted px-1 rounded">{form.conditionValue || "…"}</code>
                    {" → "}<span className="text-emerald-600 font-medium">true</span>{" / "}<span className="text-rose-600 font-medium">false</span>
                  </p>
                )}
                {/* Sprint 491-495: dry-run branch outcome against a real deal (see Preview button below) */}
                {form.conditionField && (
                  <div className="space-y-2 pt-1">
                    {/* Deal ID suggestion chips — quick-pick deals with a non-null value for the selected field */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                          {/* Loading spinner — shown while debounced query is in-flight */}
                          {isFetchingSuggestions && (
                            <Loader2 className="w-3 h-3 animate-spin text-muted-foreground suggestion-chips-spinner" />
                          )}
                          Suggested deals with a <code className="bg-muted px-0.5 rounded">{form.conditionField}</code> value
                          {dealSuggestionsTotal > 0 && <span className="ml-1 opacity-60">({dealSuggestionsTotal} total)</span>}:
                        </p>
                        {/* Field-value filter input — narrows chips by partial match on the field value */}
                        <div className="relative shrink-0">
                          <Input
                            placeholder={`Filter by ${form.conditionField}…`}
                            value={suggestionFilter}
                            onChange={(e) => { setSuggestionFilter(e.target.value); setSuggestionOffset(0); }}
                            className="h-6 text-xs w-40 pr-5"
                          />
                          {/* Clear filter × button — resets filter and pagination in one click */}
                          {suggestionFilter && (
                            <button
                              type="button"
                              aria-label="Clear filter"
                              onClick={() => { setSuggestionFilter(""); setSuggestionOffset(0); }}
                              className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs leading-none"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </div>
                      {dealSuggestions.length > 0 ? (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {dealSuggestions.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                title={`Deal #${s.id} — ${s.borrowerName} — ${form.conditionField}: ${s.fieldValue}`}
                                onClick={() => {
                                  setPreviewDealId(String(s.id));
                                  setPreviewResult(null);
                                  // Auto-run the preview when a chip is clicked
                                  previewBranchMutation.mutate({
                                    dealId: s.id,
                                    field: form.conditionField,
                                    operator: form.conditionOperator as "==" | "!=" | ">" | "<",
                                    value: form.conditionValue,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs transition-colors ${
                                  previewDealId === String(s.id)
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-muted hover:bg-accent border-border text-foreground"
                                }`}
                              >
                                <span className="font-medium">#{s.id}</span>
                                <span className="text-muted-foreground truncate max-w-[90px]">{s.borrowerName}</span>
                                <span className="opacity-60">·</span>
                                <span className="font-mono truncate max-w-[80px]">{s.fieldValue}</span>
                              </button>
                            ))}
                          </div>
                          {/* Pagination controls: Show more / Show less */}
                          <div className="flex items-center gap-2">
                            {suggestionOffset + PAGE_SIZE < dealSuggestionsTotal && (
                              <button
                                type="button"
                                onClick={() => setSuggestionOffset(o => o + PAGE_SIZE)}
                                className="text-xs text-primary hover:underline"
                              >
                                Show more ({dealSuggestionsTotal - suggestionOffset - PAGE_SIZE} remaining)
                              </button>
                            )}
                            {suggestionOffset > 0 && (
                              <button
                                type="button"
                                onClick={() => setSuggestionOffset(o => Math.max(0, o - PAGE_SIZE))}
                                className="text-xs text-muted-foreground hover:underline"
                              >
                                Show less
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          {suggestionFilter ? `No deals match “${suggestionFilter}” for ${form.conditionField}` : `No deals found with a ${form.conditionField} value`}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 items-center">
                      {/* Sprint 493: previewDealId input */}
                      <Input
                        placeholder="Deal ID for preview"
                        value={previewDealId}
                        onChange={(e) => { setPreviewDealId(e.target.value); setPreviewResult(null); }}
                        className="h-7 text-xs w-36"
                      />
                      {/* Sprint 491-492: "Preview with Deal" Button — only shown when conditionField is set */}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        disabled={!previewDealId || previewBranchMutation.isPending}
                        onClick={() => {
                          if (!previewDealId) return;
                          // Sprint 494: call trpc.agent.previewBranch with dealId + condition
                          previewBranchMutation.mutate({
                            dealId: Number(previewDealId),
                            field: form.conditionField,
                            operator: form.conditionOperator as "==" | "!=" | ">" | "<",
                            value: form.conditionValue,
                          });
                        }}
                      >
                        {previewBranchMutation.isPending ? "Previewing…" : "Preview with Deal"}
                      </Button>
                    </div>
                    {/* Sprint 495: preview result — shows true/false outcome and actual value */}
                    {previewResult && (
                      <div className="rounded bg-muted/50 border px-3 py-2 text-xs space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Branch will take:</span>
                          {previewResult.result
                            ? <span className="text-emerald-600 font-bold">YES path</span>
                            : <span className="text-rose-600 font-bold">NO path</span>}
                        </div>
                        <div className="text-muted-foreground">
                          Actual value of <code className="bg-muted px-0.5 rounded">{previewResult.field}</code>: <code className="bg-muted px-0.5 rounded">{previewResult.actual}</code>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* Sprint 439: conditional URL input shown when webhook_call is selected */}
            {/* Sprint 436: config.url for webhook_call steps stored in actionConfig */}
            {form.action === "webhook_call" && (
              <div className="space-y-1.5">
                {/* Sprint 441: label 'Webhook URL' for the URL input */}
                <Label htmlFor="webhook-url">Webhook URL</Label>
                {/* Sprint 440: placeholder 'https://example.com/webhook' */}
                {/* Sprint 445: id='webhook-url' for accessibility */}
                <Input
                  id="webhook-url"
                  aria-label="webhook-url"
                  placeholder="https://example.com/webhook"
                  value={form.webhookUrl}
                  onChange={(e) => setForm(f => ({ ...f, webhookUrl: e.target.value }))}
                />
              </div>
            )}
            {/* Preview */}
            <div className="rounded-lg bg-muted/40 border p-3 flex items-center gap-3 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>
                When a deal reaches <strong>{PIPELINE_STAGES.find(s => s.key === form.stage)?.label}</strong>,
                automatically <strong>{ACTION_OPTIONS.find(a => a.value === form.action)?.label?.toLowerCase()}</strong>.
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createRule.isPending}>
              {createRule.isPending ? "Creating…" : "Create Rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Rule</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This workflow rule will be permanently deleted and will no longer fire.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteId && deleteRule.mutate({ id: deleteId })}
              disabled={deleteRule.isPending}
            >
              {deleteRule.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
