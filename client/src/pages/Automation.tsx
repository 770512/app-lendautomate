import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Play, Trash2, Zap, Clock, CheckCircle2, XCircle, SkipForward } from "lucide-react";
import { toast } from "sonner";

const TRIGGER_LABELS: Record<string, string> = {
  loan_overdue: "Loan Payment Overdue",
  loan_maturity_alert: "Loan Maturing Soon",
  payment_due: "Upcoming Payment Reminder",
  deal_stage_change: "Deal Stage Changed",
  capital_call_due: "Capital Call Due Soon",
  screening_completed_with_critical_flag: "AI Screening: Critical Risk Flagged",
};

const ACTION_LABELS: Record<string, string> = {
  notify_owner: "Notify Owner",
  assess_late_fee: "Assess Late Fee",
  send_borrower_alert: "Log Borrower Alert",
  send_borrower_reminder: "Send Borrower Reminder",
  send_sms: "Send SMS to Borrower",
  create_task: "Create Task for Loan Officer",
  notify_loan_officer: "Notify Loan Officer In-App",
};

const TRIGGER_COLORS: Record<string, string> = {
  loan_overdue: "bg-red-500/10 text-red-600 border-red-500/20",
  loan_maturity_alert: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  payment_due: "bg-green-500/10 text-green-600 border-green-500/20",
  deal_stage_change: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  capital_call_due: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  screening_completed_with_critical_flag: "bg-rose-500/10 text-rose-600 border-rose-500/20",
};

const ACTION_COLORS: Record<string, string> = {
  notify_owner: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  assess_late_fee: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  send_borrower_alert: "bg-teal-500/10 text-teal-600 border-teal-500/20",
  send_borrower_reminder: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  send_sms: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  create_task: "bg-sky-500/10 text-sky-600 border-sky-500/20",
  notify_loan_officer: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
};

const DEAL_STAGES = [
  "application", "processing", "underwriting", "approved",
  "conditional_approval", "clear_to_close", "closing", "funded",
];

type RuleForm = {
  name: string;
  description: string;
  trigger: string;
  triggerConfig: Record<string, any>;
  action: string;
  smsTemplate: string;
  actionConfig: Record<string, any>;
  isActive: boolean;
};

const defaultForm = (): RuleForm => ({
  name: "",
  description: "",
  trigger: "loan_overdue",
  triggerConfig: {},
  action: "notify_owner",
  smsTemplate: "",
  actionConfig: {},
  isActive: true,
});

export default function Automation() {
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<RuleForm>(defaultForm());
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const rulesQ = trpc.automation.listRules.useQuery();
  const logsQ = trpc.automation.getLogs.useQuery({ limit: 100 });
  const cronStatusQ = trpc.automation.getCronStatus.useQuery(undefined, { refetchInterval: 60_000 });

  const createMutation = trpc.automation.createRule.useMutation({
    onSuccess: () => {
      utils.automation.listRules.invalidate();
      utils.automation.getLogs.invalidate();
      setCreateOpen(false);
      setForm(defaultForm());
      toast.success("Automation rule created");
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleMutation = trpc.automation.toggleRule.useMutation({
    onSuccess: () => utils.automation.listRules.invalidate(),
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.automation.deleteRule.useMutation({
    onSuccess: () => {
      utils.automation.listRules.invalidate();
      utils.automation.getLogs.invalidate();
      setDeleteId(null);
      toast.success("Rule deleted");
    },
    onError: (e) => toast.error(e.message),
  });

  const runMutation = trpc.automation.runRules.useMutation({
    onSuccess: (data) => {
      utils.automation.getLogs.invalidate();
      toast.success(`Rules executed: ${data.executed} action(s) triggered across ${data.rulesProcessed} rule(s)`);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleCreate = () => {
    if (!form.name.trim()) { toast.error("Rule name is required"); return; }
    createMutation.mutate({
      name: form.name,
      description: form.description || undefined,
      trigger: form.trigger as any,
      triggerConfig: Object.keys(form.triggerConfig).length ? form.triggerConfig : undefined,
      action: form.action as any,
      smsTemplate: form.action === "send_sms" && form.smsTemplate.trim() ? form.smsTemplate.trim() : undefined,
      actionConfig: Object.keys(form.actionConfig).length ? form.actionConfig : undefined,
      isActive: form.isActive,
    });
  };

  const statusIcon = (status: string) => {
    if (status === "success") return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
    if (status === "failed") return <XCircle className="w-3.5 h-3.5 text-red-500" />;
    return <SkipForward className="w-3.5 h-3.5 text-muted-foreground" />;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Zap className="w-6 h-6 text-amber-500" />Automation Engine</h1>
          <p className="text-muted-foreground text-sm mt-1">Rule-based triggers that fire automatically on loan, deal, and fund events</p>
          <p className="text-xs text-muted-foreground mt-1">
            {cronStatusQ.data?.lastRunAt
              ? <>Last cron run: <strong>{new Date(cronStatusQ.data.lastRunAt).toLocaleString()}</strong> &mdash; {cronStatusQ.data.successCount} success, {cronStatusQ.data.failedCount} failed</>
              : "No cron runs recorded yet (runs daily at midnight)"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => runMutation.mutate()} disabled={runMutation.isPending}>
            <Play className="w-4 h-4 mr-1.5" />{runMutation.isPending ? "Running…" : "Run All Rules Now"}
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />New Rule
          </Button>
          <PageHelpButton />
        </div>
      </div>

      <Tabs defaultValue="rules">
        <TabsList>
          <TabsTrigger value="rules">Rules ({rulesQ.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="logs">Execution Log</TabsTrigger>
        </TabsList>

        {/* ── Rules Tab ──────────────────────────────────────────────────── */}
        <TabsContent value="rules" className="mt-4 space-y-3">
          {rulesQ.isLoading ? (
            [1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)
          ) : (rulesQ.data ?? []).length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Zap className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">No automation rules yet.</p>
                <p className="text-muted-foreground/60 text-xs mt-1">Create a rule to automatically trigger actions on loan, deal, and fund events.</p>
                <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4 mr-1.5" />Create First Rule</Button>
              </CardContent>
            </Card>
          ) : (
            (rulesQ.data ?? []).map(rule => (
              <Card key={rule.id} className={`transition-opacity ${rule.isActive ? "" : "opacity-60"}`}>
                <CardContent className="py-4 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">{rule.name}</span>
                      <Badge variant="outline" className={`text-xs ${TRIGGER_COLORS[rule.trigger] ?? ""}`}>
                        {TRIGGER_LABELS[rule.trigger] ?? rule.trigger}
                      </Badge>
                      <span className="text-muted-foreground text-xs">→</span>
                      <Badge variant="outline" className={`text-xs ${ACTION_COLORS[rule.action] ?? ""}`}>
                        {ACTION_LABELS[rule.action] ?? rule.action}
                      </Badge>
                      {!rule.isActive && <Badge variant="secondary" className="text-xs">Paused</Badge>}
                    </div>
                    {rule.description && <p className="text-xs text-muted-foreground mt-1">{rule.description}</p>}
                    <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>Created {new Date(rule.createdAt).toLocaleDateString()}</span>
                      {(() => {
                        const cfg = rule.triggerConfig as Record<string, unknown> | null;
                        if (!cfg || !Object.keys(cfg).length) return null;
                        return <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-xs">{JSON.stringify(cfg)}</span>;
                      })()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Switch
                      checked={rule.isActive}
                      onCheckedChange={(v) => toggleMutation.mutate({ id: rule.id, isActive: v })}
                    />
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteId(rule.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* ── Execution Log Tab ───────────────────────────────────────────── */}
        <TabsContent value="logs" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Recent Executions</CardTitle></CardHeader>
            <CardContent>
              {logsQ.isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : (logsQ.data ?? []).length === 0 ? (
                <p className="text-center text-muted-foreground text-sm py-10">No executions yet. Run rules to see results here.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs">
                        <th className="text-left py-2 pr-4">Status</th>
                        <th className="text-left py-2 pr-4">Rule</th>
                        <th className="text-left py-2 pr-4">Entity</th>
                        <th className="text-left py-2 pr-4">Message</th>
                        <th className="text-right py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(logsQ.data ?? []).map(log => (
                        <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-2 pr-4">
                            <div className="flex items-center gap-1.5">{statusIcon(log.status)}<span className="capitalize text-xs">{log.status}</span></div>
                          </td>
                          <td className="py-2 pr-4 font-medium text-xs">{log.ruleName ?? `Rule #${log.ruleId}`}</td>
                          <td className="py-2 pr-4 text-xs text-muted-foreground capitalize">{log.entityType} #{log.entityId}</td>
                          <td className="py-2 pr-4 text-xs text-muted-foreground max-w-xs truncate">{log.message}</td>
                          <td className="py-2 text-right text-xs text-muted-foreground">{new Date(log.executedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Create Rule Dialog ──────────────────────────────────────────── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Create Automation Rule</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Rule Name *</Label>
              <Input placeholder="e.g. Late fee on overdue loans" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea placeholder="Optional description" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Trigger</Label>
                <Select value={form.trigger} onValueChange={v => setForm(f => ({ ...f, trigger: v, triggerConfig: {} }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TRIGGER_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Action</Label>
                <Select value={form.action} onValueChange={v => setForm(f => ({ ...f, action: v, actionConfig: {} }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ACTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Trigger Config */}
            {form.trigger === "loan_maturity_alert" && (
              <div className="space-y-1.5">
                <Label>Days Before Maturity</Label>
                <Input type="number" min={1} max={365} placeholder="30"
                  value={form.triggerConfig.daysBeforeMaturity ?? ""}
                  onChange={e => setForm(f => ({ ...f, triggerConfig: { daysBeforeMaturity: Number(e.target.value) } }))} />
              </div>
            )}
            {form.trigger === "payment_due" && (
              <div className="space-y-1.5">
                <Label>Days Before Payment Due</Label>
                <Input type="number" min={1} max={30} placeholder="7"
                  value={form.triggerConfig.daysBeforeDue ?? ""}
                  onChange={e => setForm(f => ({ ...f, triggerConfig: { daysBeforeDue: Number(e.target.value) } }))} />
                <p className="text-xs text-muted-foreground">Sends a reminder to the borrower portal N days before their next payment.</p>
              </div>
            )}
            {form.trigger === "capital_call_due" && (
              <div className="space-y-1.5">
                <Label>Days Before Due</Label>
                <Input type="number" min={1} max={60} placeholder="7"
                  value={form.triggerConfig.daysBeforeDue ?? ""}
                  onChange={e => setForm(f => ({ ...f, triggerConfig: { daysBeforeDue: Number(e.target.value) } }))} />
              </div>
            )}
            {form.trigger === "deal_stage_change" && (
              <div className="space-y-1.5">
                <Label>Target Stage</Label>
                <Select value={form.triggerConfig.stage ?? ""} onValueChange={v => setForm(f => ({ ...f, triggerConfig: { stage: v } }))}>
                  <SelectTrigger><SelectValue placeholder="Select stage" /></SelectTrigger>
                  <SelectContent>
                    {DEAL_STAGES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Action Config */}
            {form.action === "assess_late_fee" && (
              <div className="space-y-1.5">
                <Label>Late Fee Amount ($)</Label>
                <Input type="number" min={1} placeholder="50"
                  value={form.actionConfig.feeAmount ?? ""}
                  onChange={e => setForm(f => ({ ...f, actionConfig: { feeAmount: Number(e.target.value) } }))} />
              </div>
            )}
            {form.action === "send_sms" && (
              <div className="space-y-1.5">
                <Label>SMS Template <span className="text-destructive">*</span></Label>
                <Textarea
                  rows={3}
                  placeholder="Hi {{borrower_name}}, your payment on loan {{loan_number}} is due. Reply STOP to opt out."
                  value={form.smsTemplate}
                  onChange={e => setForm(f => ({ ...f, smsTemplate: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Merge tags: <code className="bg-muted px-1 rounded">&#123;&#123;borrower_name&#125;&#125;</code> <code className="bg-muted px-1 rounded">&#123;&#123;loan_number&#125;&#125;</code> <code className="bg-muted px-1 rounded">&#123;&#123;amount_due&#125;&#125;</code> <code className="bg-muted px-1 rounded">&#123;&#123;due_date&#125;&#125;</code> <code className="bg-muted px-1 rounded">&#123;&#123;company_name&#125;&#125;</code>. A TCPA opt-out footer is appended automatically.</p>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
              <Label>Active (run immediately)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating…" : "Create Rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ───────────────────────────────────────── */}
      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Rule?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete the rule and all its execution logs.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
