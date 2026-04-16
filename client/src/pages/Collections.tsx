import { useState, useMemo, useCallback, useTransition, memo, useEffect, useRef } from 'react';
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
import {
  AlertTriangle, Phone, Mail, FileText, Gavel, DollarSign,
  Plus, ChevronRight, Clock, CheckCircle2, XCircle, Settings,
  TrendingDown, Users, Calendar, CalendarDays, Eye, ShieldAlert,
  Activity, ArrowRight, RefreshCw, Download, BarChart2,
} from "lucide-react"
import { Switch } from '@/components/ui/switch';
import { useLocalAuth } from '@/contexts/AuthContext';
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { usePrefetchOnHover } from '@/hooks/usePrefetchOnHover';
import { HelpSection } from '@/components/HelpSection';
import { FloatingCopilot } from '@/components/FloatingCopilot';
import { Checkbox } from '@/components/ui/checkbox';
import { Users as TeamIcon, Tag, X, Sparkles, History } from 'lucide-react';
import { CollectionsAgentTab } from './CollectionsAgentTab';
import { Bot, Loader2, Shield } from 'lucide-react';
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open: "bg-yellow-100 text-yellow-800",
  in_progress: "bg-blue-100 text-blue-800",
  promise_to_pay: "bg-purple-100 text-purple-800",
  legal: "bg-red-100 text-red-800",
  charge_off: "bg-gray-100 text-gray-800",
  resolved: "bg-green-100 text-green-800",
  closed: "bg-gray-100 text-gray-600",
};

const STAGE_COLORS: Record<string, string> = {
  soft_reminder: "bg-yellow-50 text-yellow-700",
  formal_notice: "bg-orange-100 text-orange-800",
  legal_referral: "bg-red-100 text-red-800",
  charge_off: "bg-gray-200 text-gray-700",
};

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  note: <FileText className="w-4 h-4" />,
  call: <Phone className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  sms: <Mail className="w-4 h-4" />,
  letter: <FileText className="w-4 h-4" />,
  legal_action: <Gavel className="w-4 h-4" />,
  payment_received: <DollarSign className="w-4 h-4" />,
  promise_created: <Calendar className="w-4 h-4" />,
  stage_change: <ChevronRight className="w-4 h-4" />,
  case_opened: <Plus className="w-4 h-4" />,
  case_closed: <CheckCircle2 className="w-4 h-4" />,
};

function fmt(val: string | number | null | undefined) {
  if (val == null) return "—";
  const n = parseFloat(String(val));
  if (isNaN(n)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

// ─── Open Case Dialog ─────────────────────────────────────────────────────────

function OpenCaseDialog({ onClose }: { onClose: () => void }) {
  const [loanId, setLoanId] = useState("");
  const [dpd, setDpd] = useState("0");
  const [owed, setOwed] = useState("");
  const [notes, setNotes] = useState("");

  const utils = trpc.useUtils();
  const openCase = trpc.collections.cases.open.useMutation({
    onSuccess: () => {
      toast.success("Collection case opened");
      utils.collections.cases.list.invalidate();
      utils.collections.cases.summary.invalidate();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}><DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Open Collection Case</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Loan ID</Label>
            <Input placeholder="e.g. 42" value={loanId} onChange={(e) => setLoanId(e.target.value)} />
          </div>
          <div>
            <Label>Days Past Due (DPD)</Label>
            <Input type="number" min={0} value={dpd} onChange={(e) => setDpd(e.target.value)} />
          </div>
          <div>
            <Label>Total Amount Owed ($)</Label>
            <Input placeholder="e.g. 12500.00" value={owed} onChange={(e) => setOwed(e.target.value)} />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => openCase.mutate({
              loanId: parseInt(loanId),
              currentDpd: parseInt(dpd),
              totalOwed: owed || "0.00",
              notes: notes || undefined,
            })}
            disabled={!loanId || openCase.isPending}
          >
            {openCase.isPending ? "Opening…" : "Open Case"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Case Detail Drawer ───────────────────────────────────────────────────────

function CaseDetailDialog({ caseId, onClose }: { caseId: number; onClose: () => void }) {
  const [actType, setActType] = useState<string>("note");
  const [actDesc, setActDesc] = useState("");
  const [actOutcome, setActOutcome] = useState("");
  const [ptpAmount, setPtpAmount] = useState("");
  const [ptpDate, setPtpDate] = useState("");
  const [ptpNotes, setPtpNotes] = useState("");
  const [showPtpForm, setShowPtpForm] = useState(false);
  const [draftNoticeType, setDraftNoticeType] = useState<'first_notice'|'second_notice'|'final_demand'|'workout_proposal'>('first_notice');
  const [draftText, setDraftText] = useState<string | null>(null);
  const draftNoticeMutation = trpc.copilot.draftCollectionsNotice.useMutation({
    onSuccess: (d) => { setDraftText(d.draftText); toast.success(`${d.noticeLabel} drafted`); },
    onError: (e) => toast.error(e.message),
  });

  const { data, isLoading } = trpc.collections.cases.get.useQuery({ id: caseId });
  const utils = trpc.useUtils();

  const addActivity = trpc.collections.cases.addActivity.useMutation({
    onSuccess: () => {
      toast.success("Activity logged");
      setActDesc(""); setActOutcome("");
      utils.collections.cases.get.invalidate({ id: caseId });
    },
    onError: (e) => toast.error(e.message),
  });

  const createPtp = trpc.collections.ptp.create.useMutation({
    onSuccess: () => {
      toast.success("Promise to Pay recorded");
      setPtpAmount(""); setPtpDate(""); setPtpNotes(""); setShowPtpForm(false);
      utils.collections.cases.get.invalidate({ id: caseId });
      utils.collections.cases.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateStatus = trpc.collections.cases.update.useMutation({
    onSuccess: () => {
      toast.success("Case updated");
      utils.collections.cases.get.invalidate({ id: caseId });
      utils.collections.cases.list.invalidate();
      utils.collections.cases.summary.invalidate();
    },
  });

  const updatePtp = trpc.collections.ptp.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("PTP status updated");
      utils.collections.cases.get.invalidate({ id: caseId });
    },
  });

  if (isLoading) return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl"><div className="py-12 text-center text-muted-foreground">Loading…</div></DialogContent>
    </Dialog>
  );
  if (!data) return null;

  const borrowerName = [data.borrowerFirstName, data.borrowerLastName].filter(Boolean).join(" ") || "Unknown Borrower";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span>Case #{caseId} — {borrowerName}</span>
            <Badge className={STATUS_COLORS[data.status]}>{data.status.replace(/_/g, " ")}</Badge>
          </DialogTitle>
          <p className="text-sm text-muted-foreground">Loan {data.loanNumber ?? `#${data.loanId}`} · {data.currentDpd} DPD</p>
        </DialogHeader>

        <Tabs defaultValue="activities">
          <TabsList>
            <TabsTrigger value="activities">Activity Log</TabsTrigger>
            <TabsTrigger value="ptp">Promise to Pay ({data.ptps?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="actions">Actions</TabsTrigger>
            <TabsTrigger value="agent" className="gap-1">
              <Bot className="w-3.5 h-3.5" /> Agent
            </TabsTrigger>
            <TabsTrigger value="ai_notice" className="gap-1">
              <Sparkles className="w-3.5 h-3.5" /> AI Draft
            </TabsTrigger>
          </TabsList>

          {/* Activity Log */}
          <TabsContent value="activities" className="space-y-3 pt-3">
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(data.activities ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">No activities yet.</p>
              )}
              {(data.activities ?? []).map((act) => (
                <div key={act.id} className="flex gap-3 text-sm border-l-2 border-muted pl-3 py-1">
                  <span className="text-muted-foreground mt-0.5">{ACTIVITY_ICONS[act.activityType]}</span>
                  <div className="flex-1">
                    <p>{act.description}</p>
                    {act.outcome && <p className="text-muted-foreground text-xs">Outcome: {act.outcome}</p>}
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {act.performerName ?? "System"} · {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t pt-3 space-y-2">
              <p className="text-sm font-medium">Log Activity</p>
              <div className="flex gap-2">
                <Select value={actType} onValueChange={setActType}>
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["note","call","email","sms","letter","legal_action","payment_received"].map((t) => (
                      <SelectItem key={t} value={t}>{t.replace(/_/g," ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input placeholder="Description" value={actDesc} onChange={(e) => setActDesc(e.target.value)} className="flex-1" />
              </div>
              <Input placeholder="Outcome (optional)" value={actOutcome} onChange={(e) => setActOutcome(e.target.value)} />
              <Button
                size="sm"
                disabled={!actDesc || addActivity.isPending}
                onClick={() => addActivity.mutate({ caseId, activityType: actType as never, description: actDesc, outcome: actOutcome || undefined })}
              >
                {addActivity.isPending ? "Logging…" : "Log Activity"}
              </Button>
            </div>
          </TabsContent>

          {/* Promise to Pay */}
          <TabsContent value="ptp" className="space-y-3 pt-3">
            {(data.ptps ?? []).length === 0 && !showPtpForm && (
              <p className="text-sm text-muted-foreground text-center py-4">No promises recorded.</p>
            )}
            {(data.ptps ?? []).map((ptp) => (
              <div key={ptp.id} className="flex items-center justify-between border rounded-lg px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{fmt(ptp.promisedAmount)} by {String(ptp.promisedDate).slice(0,10)}</p>
                  {ptp.notes && <p className="text-muted-foreground text-xs">{ptp.notes}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={
                    ptp.status === "kept" ? "bg-green-100 text-green-800" :
                    ptp.status === "broken" ? "bg-red-100 text-red-800" :
                    ptp.status === "partial" ? "bg-orange-100 text-orange-800" :
                    "bg-blue-100 text-blue-800"
                  }>{ptp.status}</Badge>
                  {ptp.status === "pending" && (
                    <>
                      <Button size="sm" variant="outline" className="text-green-700 border-green-300 h-7 text-xs"
                        onClick={() => updatePtp.mutate({ id: ptp.id, status: "kept", actualDate: new Date().toISOString().slice(0,10), actualAmount: ptp.promisedAmount })}>
                        Kept
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-700 border-red-300 h-7 text-xs"
                        onClick={() => updatePtp.mutate({ id: ptp.id, status: "broken" })}>
                        Broken
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {showPtpForm ? (
              <div className="border rounded-lg p-4 space-y-3">
                <p className="text-sm font-medium">New Promise to Pay</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Amount ($)</Label>
                    <Input placeholder="5000.00" value={ptpAmount} onChange={(e) => setPtpAmount(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">Promise Date</Label>
                    <Input type="date" value={ptpDate} onChange={(e) => setPtpDate(e.target.value)} />
                  </div>
                </div>
                <Textarea rows={2} placeholder="Notes (optional)" value={ptpNotes} onChange={(e) => setPtpNotes(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowPtpForm(false)}>Cancel</Button>
                  <Button size="sm"
                    disabled={!ptpAmount || !ptpDate || createPtp.isPending}
                    onClick={() => createPtp.mutate({ caseId, loanId: data.loanId, promisedAmount: ptpAmount, promisedDate: ptpDate, notes: ptpNotes || undefined })}>
                    {createPtp.isPending ? "Saving…" : "Record Promise"}
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setShowPtpForm(true)}>
                <Plus className="w-4 h-4 mr-1" /> Record Promise to Pay
              </Button>
            )}
          </TabsContent>

          {/* Actions */}
          <TabsContent value="actions" className="pt-3 space-y-3">
            <p className="text-sm font-medium">Update Case Status</p>
            <div className="flex flex-wrap gap-2">
              {(["open","in_progress","promise_to_pay","legal","charge_off","resolved","closed"] as const).map((s) => (
                <Button key={s} size="sm" variant={data.status === s ? "default" : "outline"}
                  onClick={() => updateStatus.mutate({ id: caseId, status: s })}>
                  {s.replace(/_/g," ")}
                </Button>
              ))}
            </div>
            <p className="text-sm font-medium pt-2">Escalate Stage</p>
            <div className="flex flex-wrap gap-2">
              {(["soft_reminder","formal_notice","legal_referral","charge_off"] as const).map((s) => (
                <Button key={s} size="sm" variant={data.currentStage === s ? "default" : "outline"}
                  onClick={() => updateStatus.mutate({ id: caseId, currentStage: s })}>
                  {s.replace(/_/g," ")}
                </Button>
              ))}
            </div>
          </TabsContent>
          {/* Agent Actions Timeline */}
          <TabsContent value="agent" className="pt-3 space-y-4">
            <SkipCaseControl caseId={caseId} skipUntil={(data as any).agentSkipUntil ?? null} />
            <AgentCaseTimeline caseId={caseId} />
          </TabsContent>

          {/* AI Draft Notice */}
          <TabsContent value="ai_notice" className="pt-3 space-y-4">
            <div className="flex items-center gap-3">
              <Select value={draftNoticeType} onValueChange={(v) => { setDraftNoticeType(v as typeof draftNoticeType); setDraftText(null); }}>
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="first_notice">First Notice of Delinquency</SelectItem>
                  <SelectItem value="second_notice">Second Notice of Delinquency</SelectItem>
                  <SelectItem value="final_demand">Final Demand Letter</SelectItem>
                  <SelectItem value="workout_proposal">Workout / Forbearance Proposal</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0"
                disabled={draftNoticeMutation.isPending}
                onClick={() => draftNoticeMutation.mutate({ loanId: data.loanId, noticeType: draftNoticeType })}
              >
                {draftNoticeMutation.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Drafting…</> : <><Sparkles className="w-4 h-4" /> Draft with AI</>}
              </Button>
              {draftText && (
                <Button size="sm" variant="outline" className="gap-1" onClick={() => { navigator.clipboard.writeText(draftText!); toast.success('Copied to clipboard'); }}>
                  <Download className="w-3.5 h-3.5" /> Copy
                </Button>
              )}
            </div>
            {draftText ? (
              <Textarea
                className="min-h-[320px] font-mono text-xs leading-relaxed"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-muted-foreground/30 py-12 text-center text-sm text-muted-foreground">
                Select a notice type and click <strong>Draft with AI</strong> to generate a pre-filled letter.
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ── Skip Case Control ───────────────────────────────────────────────

function SkipCaseControl({ caseId, skipUntil }: { caseId: number; skipUntil: number | null }) {
  const [hours, setHours] = useState("24");
  const [reason, setReason] = useState("");
  const utils = trpc.useUtils();
  const skipMutation = trpc.collectionsAgent.skipCase.useMutation({
    onSuccess: () => {
      toast.success("Case excluded from next agent run");
      setReason("");
      utils.collections.cases.get.invalidate({ id: caseId });
    },
    onError: (e) => toast.error(e.message),
  });
  const clearMutation = trpc.collectionsAgent.clearSkip.useMutation({
    onSuccess: () => {
      toast.success("Skip override cleared");
      utils.collections.cases.get.invalidate({ id: caseId });
    },
    onError: (e) => toast.error(e.message),
  });

  const isSkipped = skipUntil && skipUntil > Date.now();

  return (
    <div className="border rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-orange-500" />
          <span className="text-sm font-medium">Agent Skip Override</span>
          {isSkipped && (
            <Badge className="bg-orange-100 text-orange-800 text-xs">
              Skipped until {new Date(skipUntil!).toLocaleString()}
            </Badge>
          )}
        </div>
        {isSkipped && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => clearMutation.mutate({ caseId })}
            disabled={clearMutation.isPending}
          >
            Clear Skip
          </Button>
        )}
      </div>
      {!isSkipped && (
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground flex-1">
            Exclude this case from the next agent run(s). Useful when a collector is already in active outreach.
          </p>
          <Select value={hours} onValueChange={setHours}>
            <SelectTrigger className="w-28 h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["12","24","48","72","168"].map(h => (
                <SelectItem key={h} value={h}>{h}h</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="h-7 text-xs bg-orange-600 hover:bg-orange-700"
            onClick={() => {
              const skipUntilDate = new Date(Date.now() + parseInt(hours) * 3600 * 1000);
              skipMutation.mutate({
                caseId,
                skipUntil: skipUntilDate.toISOString(),
                reason: reason.trim() || undefined,
              });
            }}
            disabled={skipMutation.isPending}
          >
            Skip for {hours}h
          </Button>
        </div>
      )}
      {!isSkipped && (
        <div className="space-y-1">
          <Textarea
            rows={2}
            placeholder="Reason (optional) — e.g. Verbal PTP received, calling back Friday"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="text-xs resize-none"
            maxLength={255}
          />
          {reason.length > 0 && (
            <p className="text-xs text-muted-foreground">{255 - reason.length} chars remaining</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Agent Case Timeline ───────────────────────────────────────────────────────

const AGENT_ACTION_LABELS: Record<string, string> = {
  send_sms: "SMS",
  send_email: "Email",
  change_status: "Status Change",
  escalate: "Escalate",
  create_ptp_reminder: "PTP Reminder",
  flag_legal: "Flag Legal",
  skip_override: "Skip Override",
};

const AGENT_ACTION_COLORS: Record<string, string> = {
  send_sms: "bg-blue-100 text-blue-800",
  send_email: "bg-indigo-100 text-indigo-800",
  change_status: "bg-yellow-100 text-yellow-800",
  escalate: "bg-orange-100 text-orange-800",
  create_ptp_reminder: "bg-purple-100 text-purple-800",
  flag_legal: "bg-red-100 text-red-800",
  skip_override: "bg-amber-100 text-amber-800",
};

function AgentCaseTimeline({ caseId }: { caseId: number }) {
  const { data: rows = [], isLoading } = trpc.collectionsAgent.getAgentLogForCase.useQuery(
    { caseId, limit: 20 },
    { enabled: !!caseId }
  );

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-6 justify-center text-muted-foreground text-sm">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading agent history…
      </div>
    );
  }

  if ((rows as any[]).length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Bot className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm font-medium">No agent actions yet</p>
        <p className="text-xs">The agent hasn't acted on this case. Use the AI Agent tab to run it.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
      {(rows as any[]).map((row) => (
        <div key={row.id} className="flex gap-3 text-sm border-l-2 border-muted pl-3 py-1.5">
          <div className="flex-shrink-0 mt-0.5">
            {row.action === "skip_override" ? (
              <Shield className="w-4 h-4 text-amber-600" />
            ) : row.outcome === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            ) : row.outcome === "skipped" ? (
              <Clock className="w-4 h-4 text-yellow-500" />
            ) : (
              <XCircle className="w-4 h-4 text-red-500" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${AGENT_ACTION_COLORS[row.action] ?? "bg-gray-100 text-gray-700"}`}>
                {AGENT_ACTION_LABELS[row.action] ?? row.action}
              </span>
              <Badge variant="outline" className="text-xs h-5">
                {row.triggeredBy === "manual" ? "Manual" : row.triggeredBy === "manual_bulk" ? "Bulk Run" : "Nightly"}
              </Badge>
              {row.action !== "skip_override" && (
                <span className="text-xs text-muted-foreground">Step #{row.stepIndex}</span>
              )}
            </div>
            {row.messageBody && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{row.messageBody}</p>
            )}
            {row.detail && (
              <p className="text-xs text-muted-foreground mt-0.5">{row.detail}</p>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">
              DPD {row.dpdAtExecution ?? "?"} · {new Date(row.executedAt).toLocaleString()}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Strategy Manager ─────────────────────────────────────────────────────────

const StrategiesPanel = memo(function StrategiesPanel() {
  const { data: strategies = [], isLoading } = trpc.collections.strategies.list.useQuery();
  const utils = trpc.useUtils();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [triggerDpd, setTriggerDpd] = useState("1");
  const [posEscalationEnabled, setPosEscalationEnabled] = useState(false);
  const [posEscalationDpd, setPosEscalationDpd] = useState("90");
  const [requireNoActivePtp, setRequireNoActivePtp] = useState(false);
  const [requireLegalStage, setRequireLegalStage] = useState(false);

  const create = trpc.collections.strategies.create.useMutation({
    onSuccess: () => {
      toast.success("Strategy created");
      setName(""); setDesc(""); setTriggerDpd("1");
      setPosEscalationEnabled(false); setPosEscalationDpd("90");
      setRequireNoActivePtp(false); setRequireLegalStage(false);
      setShowForm(false);
      utils.collections.strategies.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const toggle = trpc.collections.strategies.update.useMutation({
    onSuccess: () => utils.collections.strategies.list.invalidate(),
  });

  const del = trpc.collections.strategies.delete.useMutation({
    onSuccess: () => {
      toast.success("Strategy deleted");
      utils.collections.strategies.list.invalidate();
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Collection Strategies</h3>
        <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" />New Strategy</Button>
      </div>

      {showForm && (
        <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
          <p className="text-sm font-medium">New Strategy</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Name</Label>
              <Input placeholder="e.g. Standard 30-Day" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Trigger at DPD</Label>
              <Input type="number" min={1} value={triggerDpd} onChange={(e) => setTriggerDpd(e.target.value)} />
            </div>
          </div>
          <Textarea rows={2} placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
          {/* POS Escalation Rule */}
          <div className="border rounded-lg p-3 space-y-2 bg-orange-50/50 border-orange-200">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-orange-800">Auto-escalate to Power of Sale</Label>
              <Switch checked={posEscalationEnabled} onCheckedChange={setPosEscalationEnabled} />
            </div>
            {posEscalationEnabled && (
              <div className="space-y-2 pt-1">
                <div>
                  <Label className="text-xs">Escalate when DPD exceeds</Label>
                  <Input type="number" min={1} value={posEscalationDpd} onChange={(e) => setPosEscalationDpd(e.target.value)} className="h-8" />
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={requireNoActivePtp} onCheckedChange={setRequireNoActivePtp} />
                  <Label className="text-xs">Only if no active PTP</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={requireLegalStage} onCheckedChange={setRequireLegalStage} />
                  <Label className="text-xs">Only if at Legal Referral stage</Label>
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" disabled={!name || create.isPending}
              onClick={() => create.mutate({
                name,
                description: desc || undefined,
                triggerDpd: parseInt(triggerDpd),
                posEscalationEnabled,
                posEscalationDpd: parseInt(posEscalationDpd),
                requireNoActivePtp,
                requireLegalStage,
              })}>
              {create.isPending ? "Creating…" : "Create"}
            </Button>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground py-4 text-center">Loading…</p>}
      {!isLoading && strategies.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <Settings className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No strategies yet. Create one to automate escalation.</p>
        </div>
      )}

      <div className="space-y-2">
        {strategies.map((s) => (
          <div key={s.id} className="flex items-center justify-between border rounded-lg px-4 py-3">
            <div>
              <p className="font-medium text-sm">{s.name}</p>
              <p className="text-xs text-muted-foreground">
                Triggers at {s.triggerDpd} DPD · Formal notice {s.formalNoticeDpd} DPD · Legal {s.legalReferralDpd} DPD
              </p>
              {s.posEscalationEnabled && (
                <p className="text-xs text-orange-700 mt-0.5">
                  ⚠️ Auto-POS at {s.posEscalationDpd} DPD{s.requireNoActivePtp ? " · No active PTP" : ""}{s.requireLegalStage ? " · Legal stage required" : ""}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Badge className={s.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}>
                {s.isActive ? "Active" : "Inactive"}
              </Badge>
              <Button size="sm" variant="ghost" className="text-xs h-7"
                onClick={() => toggle.mutate({ id: s.id, isActive: !s.isActive })}>
                {s.isActive ? "Disable" : "Enable"}
              </Button>
              <Button size="sm" variant="ghost" className="text-red-600 h-7 text-xs"
                onClick={() => del.mutate({ id: s.id })}>
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
// ─── Main Collections Page ────────────────────────────────────────────────────
// ─── CollectionCaseRow ───────────────────────────────────────────────────────
// Extracted row component so we can call hooks (usePrefetchOnHover) per row.

type CaseItem = {
  id: number;
  loanId: number;
  loanNumber?: string | null;
  borrowerFirstName?: string | null;
  borrowerLastName?: string | null;
  currentDpd: number;
  currentStage: string;
  status: string;
  totalOwed?: string | number | null;
  totalCollected?: string | number | null;
  assigneeName?: string | null;
  latestWorkoutPlan?: string | null;
  openCapitalCallId?: number | null;
};

type CollectionCaseRowProps = {
  c: CaseItem;
  sharedLoanIds: Set<number>;
  selectedRows: Set<number>;
  toggleRow: (loanId: number, e: React.MouseEvent) => void;
  onOpen: (caseId: number, loanId: number) => void;
};
function CollectionCaseRowInner({ c, sharedLoanIds, selectedRows, toggleRow, onOpen }: CollectionCaseRowProps) {
  const prefetch = usePrefetchOnHover("LoanDetail", 300);
  return (
    <TableRow
      className="cursor-pointer hover:bg-muted/50"
      onClick={() => onOpen(c.id, c.loanId)}
      onMouseEnter={prefetch.onMouseEnter}
      onMouseLeave={prefetch.onMouseLeave}
    >
      <TableCell onClick={(e) => toggleRow(c.loanId, e)}>
        <Checkbox checked={selectedRows.has(c.loanId)} aria-label={`Select loan ${c.loanId}`} />
      </TableCell>
      <TableCell className="font-medium">
        <div className="flex items-center gap-2">
          <span>{[c.borrowerFirstName, c.borrowerLastName].filter(Boolean).join(" ") || "—"}</span>
          {sharedLoanIds.has(c.loanId) && (
            <Badge variant="outline" className="text-xs px-1 py-0 h-5 border-blue-300 text-blue-600 bg-blue-50 gap-1 inline-flex items-center">
              <TeamIcon className="w-3 h-3" />
              AI Notes
            </Badge>
          )}
          {c.openCapitalCallId && (
            <Badge variant="outline" className="text-xs px-1 py-0 h-5 border-amber-400 text-amber-700 bg-amber-50 gap-1 inline-flex items-center">
              <DollarSign className="w-3 h-3" />
              Capital Call
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground text-sm">{c.loanNumber ?? `#${c.loanId}`}</TableCell>
      <TableCell>
        <span className={`font-bold ${c.currentDpd >= 60 ? "text-red-600" : c.currentDpd >= 30 ? "text-orange-600" : "text-yellow-600"}`}>
          {c.currentDpd}
        </span>
      </TableCell>
      <TableCell>
        <Badge className={`text-xs ${STAGE_COLORS[c.currentStage]}`}>
          {c.currentStage.replace(/_/g, " ")}
        </Badge>
      </TableCell>
      <TableCell>
        <Badge className={`text-xs ${STATUS_COLORS[c.status]}`}>
          {c.status.replace(/_/g, " ")}
        </Badge>
      </TableCell>
      <TableCell className="text-sm">{fmt(c.totalOwed)}</TableCell>
      <TableCell className="text-sm text-green-700">{fmt(c.totalCollected)}</TableCell>
      <TableCell className="text-sm text-muted-foreground">{c.assigneeName ?? "—"}</TableCell>
      <TableCell className="max-w-[200px]">
        {c.latestWorkoutPlan ? (
          <span
            className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 inline-block max-w-full truncate"
            title={c.latestWorkoutPlan}
          >
            {c.latestWorkoutPlan.length > 60 ? c.latestWorkoutPlan.slice(0, 60) + "…" : c.latestWorkoutPlan}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <Button size="sm" variant="ghost" className="h-7">
          <ChevronRight className="w-4 h-4" />
         </Button>
      </TableCell>
    </TableRow>
  );
}
const CollectionCaseRow = memo(CollectionCaseRowInner);
export default function Collections() {
  const helpTemplate = useHelpTemplate('loans');
  const [showOpenCase, setShowOpenCase] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [showBulkTagDialog, setShowBulkTagDialog] = useState(false);
  const [bulkTagInput, setBulkTagInput] = useState('');
  const [bulkTags, setBulkTags] = useState<string[]>([]);
  const [showBulkReassignDialog, setShowBulkReassignDialog] = useState(false);
  const [bulkReassignUserId, setBulkReassignUserId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [hasWorkoutPlanFilter, setHasWorkoutPlanFilter] = useState(false);
  const [, startTransition] = useTransition();

  const { data: summary } = trpc.collections.cases.summary.useQuery();
  const { data: kpi } = trpc.collections.kpi.summary.useQuery();
  const { data: workload } = trpc.collections.workload.assignees.useQuery();
  // Feature AN: PTP overdue alert threshold from tenant settings
  const { localUser } = useLocalAuth();
  const collectionsTenantId = localUser?.tenantId ?? 1;
  const { data: tenantSettings } = trpc.tenants.getSettings.useQuery({ tenantId: collectionsTenantId });
  const ptpAlertThreshold = (tenantSettings as any)?.ptpOverdueAlertThreshold ?? 3;
  // ── Activity Feed via SSE (replaces 30-second tRPC poll) ─────────────────
  const [activityFeed, setActivityFeed] = useState<Array<{
    id: string; eventType: string; caseId: number; loanNumber: string;
    borrowerName?: string; label: string; occurredAt: string;
    metadata?: Record<string, unknown> | null;
  }>>([]);
  const [feedFetching, setFeedFetching] = useState(false);
  const [sseStatus, setSseStatus] = useState<'connected' | 'reconnecting' | 'idle'>('idle');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const sseRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connectActivitySSE = useCallback(() => {
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    setFeedFetching(true);
    setSseStatus('connected');
    const es = new EventSource('/api/collections/activity-stream?limit=20', { withCredentials: true });
    sseRef.current = es;
    es.addEventListener('activity', (e) => {
      try { setActivityFeed(JSON.parse((e as MessageEvent).data)); } catch { /* ignore */ }
      setFeedFetching(false);
      setSseStatus('connected');
    });
    es.addEventListener('timeout', () => {
      es.close(); sseRef.current = null;
      setSseStatus('reconnecting');
      reconnectTimerRef.current = setTimeout(connectActivitySSE, 2_000);
    });
    es.addEventListener('error', () => {
      es.close(); sseRef.current = null; setFeedFetching(false);
      setSseStatus('reconnecting');
      reconnectTimerRef.current = setTimeout(connectActivitySSE, 10_000);
    });
  }, []);
  useEffect(() => {
    connectActivitySSE();
    return () => {
      if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, [connectActivitySSE]);

  const refetchFeed = useCallback(() => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    connectActivitySSE();
  }, [connectActivitySSE]);
  const { data: cases = [], isLoading } = trpc.collections.cases.list.useQuery(
    statusFilter !== "all" ? { status: statusFilter as never } : undefined
  );
   const { data: upcomingPtps = [] } = trpc.collections.ptp.upcoming.useQuery();
  const { data: sharedData } = trpc.copilot.getSharedConversationLoanIds.useQuery(
    undefined,
    { staleTime: 5 * 60_000, refetchOnWindowFocus: false }
  );

  // ── Popular tags for autocomplete chips ────────────────────────────────────
  const { data: popularTagsData } = trpc.copilot.getPopularTags.useQuery(
    { limit: 8 },
    { enabled: showBulkTagDialog, staleTime: 60_000 }
  );
  const popularTags = (popularTagsData?.tags ?? []).map((t) => t.tag);

  // ── Team members for reassign dropdown ─────────────────────────────────────
  const { data: teamMembers = [] } = trpc.pos.listTeamMembers.useQuery(
    undefined,
    { enabled: showBulkReassignDialog, staleTime: 60_000 }
  );

  // ── Bulk reassign mutation ───────────────────────────────────────────────────
  const bulkReassignMutation = trpc.collections.bulk.reassign.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      setSelectedRows(new Set());
      setBulkReassignUserId("");
      setShowBulkReassignDialog(false);
      trpc.useUtils().collections.cases.list.invalidate();
    },
    onError: (e) => toast.error(`Bulk reassign failed: ${e.message}`),
  });

  const handleBulkReassign = useCallback(() => {
    if (!bulkReassignUserId) { toast.error('Select an assignee'); return; }
    // selectedRows tracks loanId; we need case IDs — get them from the cases list
    const caseIds = cases
      .filter((c) => selectedRows.has(c.loanId))
      .map((c) => c.id);
    if (caseIds.length === 0) { toast.error('No cases selected'); return; }
    bulkReassignMutation.mutate({ caseIds, assignToUserId: Number(bulkReassignUserId) });
  }, [bulkReassignUserId, selectedRows, cases, bulkReassignMutation]);

  // ── Feature AV: Bulk Close mutation ────────────────────────────────────────
  const [showBulkCloseDialog, setShowBulkCloseDialog] = useState(false);
  const [bulkCloseResolution, setBulkCloseResolution] = useState<string>("resolved");
  const bulkCloseMutation = trpc.collections.bulkClose.close.useMutation({
    onSuccess: (data: any) => {
      toast.success(data.message ?? `${data.closed?.length ?? 0} case(s) closed`);
      setSelectedRows(new Set());
      setShowBulkCloseDialog(false);
      trpc.useUtils().collections.cases.list.invalidate();
    },
    onError: (e) => toast.error(`Bulk close failed: ${e.message}`),
  });
  const handleBulkClose = useCallback(() => {
    const caseIds = cases
      .filter((c) => selectedRows.has(c.loanId))
      .map((c) => c.id);
    if (caseIds.length === 0) { toast.error('No cases selected'); return; }
    bulkCloseMutation.mutate({ caseIds, resolution: bulkCloseResolution });
  }, [bulkCloseResolution, selectedRows, cases, bulkCloseMutation]);

  // ── Bulk Skip for Agent ───────────────────────────────────────────────────────────────
  const [showBulkSkipDialog, setShowBulkSkipDialog] = useState(false);
  const [bulkSkipReason, setBulkSkipReason] = useState("");
  const bulkSkipWithReasonMutation = trpc.collectionsAgent.bulkSkipCasesWithReason.useMutation({
    onSuccess: (data: any) => {
      toast.success(`${data.count} case(s) will be skipped by the agent for 24 hours`);
      setSelectedRows(new Set());
      setShowBulkSkipDialog(false);
      setBulkSkipReason("");
    },
    onError: (e) => toast.error(`Bulk skip failed: ${e.message}`),
  });
  // Legacy direct mutation (kept for compatibility)
  const bulkSkipMutation = trpc.collectionsAgent.bulkSkipCases.useMutation({
    onSuccess: (data: any) => {
      toast.success(`${data.count} case(s) will be skipped by the agent for 24 hours`);
      setSelectedRows(new Set());
    },
    onError: (e) => toast.error(`Bulk skip failed: ${e.message}`),
  });
  const handleBulkSkipAgent = useCallback(() => {
    const caseIds = cases
      .filter((c) => selectedRows.has(c.loanId))
      .map((c) => c.id);
    if (caseIds.length === 0) { toast.error('No cases selected'); return; }
    setShowBulkSkipDialog(true);
  }, [selectedRows, cases]);
  const confirmBulkSkipWithReason = useCallback(() => {
    const caseIds = cases
      .filter((c) => selectedRows.has(c.loanId))
      .map((c) => c.id);
    if (caseIds.length === 0) { toast.error('No cases selected'); return; }
    bulkSkipWithReasonMutation.mutate({ caseIds, hours: 24, reason: bulkSkipReason || undefined });
  }, [selectedRows, cases, bulkSkipReason, bulkSkipWithReasonMutation]);

  // ── Feature AT: Workload Rebalance Suggestion ───────────────────────────────
  const [showRebalanceDialog, setShowRebalanceDialog] = useState(false);
  const [rebalanceSuggestion, setRebalanceSuggestion] = useState<any>(null);
  const suggestRebalanceMutation = trpc.collections.workload.suggestRebalance.useMutation({
    onSuccess: (data) => {
      if (data.alreadyBalanced) {
        toast.success('Workload is already balanced — no reassignment needed.');
      } else {
        setRebalanceSuggestion(data.suggestion);
        setShowRebalanceDialog(true);
      }
    },
    onError: (e) => toast.error(`Rebalance suggestion failed: ${e.message}`),
  });
  const applyRebalanceMutation = (trpc as any).collections.bulkReassign.applyRebalanceWithLog.useMutation({
    onSuccess: (data: any) => {
      toast.success(`${data.moved ?? 0} case(s) reassigned to ${data.newAssigneeName}`);
      setShowRebalanceDialog(false);
      setRebalanceSuggestion(null);
      trpc.useUtils().collections.cases.list.invalidate();
      trpc.useUtils().collections.workload.assignees.invalidate();
      trpc.useUtils().collections.bulkReassign.listRebalanceLog.invalidate();
    },
    onError: (e: any) => toast.error(`Reassignment failed: ${e.message}`),
  });
  const handleApplyRebalance = useCallback(() => {
    if (!rebalanceSuggestion) return;
    const matchedCases = cases.filter((c) => rebalanceSuggestion.suggestedLoanIds.includes(c.loanId));
    const caseIds = matchedCases.map((c) => c.id);
    const loanIds = matchedCases.map((c) => c.loanId);
    if (caseIds.length === 0) { toast.error('No matching cases found'); return; }
    applyRebalanceMutation.mutate({
      caseIds,
      assignToUserId: rebalanceSuggestion.toAssigneeId,
      fromAssigneeId: rebalanceSuggestion.fromAssigneeId,
      fromAssigneeName: rebalanceSuggestion.fromAssigneeName,
      toAssigneeName: rebalanceSuggestion.toAssigneeName,
      rationale: rebalanceSuggestion.rationale,
      loanIds,
    });
  }, [rebalanceSuggestion, cases, applyRebalanceMutation]);

  // ── Bulk tag mutation ────────────────────────────────────────────
  const bulkTagMutation = trpc.copilot.bulkTagLoans.useMutation({
    onSuccess: (data) => {
      toast.success(`Tagged ${data.total} loan${data.total !== 1 ? 's' : ''} (${data.updated} updated, ${data.created} new)`);
      setSelectedRows(new Set());
      setBulkTags([]);
      setBulkTagInput('');
      setShowBulkTagDialog(false);
    },
    onError: (e) => toast.error(`Bulk tag failed: ${e.message}`),
  });

  const handleBulkTagAddTag = useCallback(() => {
    const t = bulkTagInput.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30);
    if (!t || bulkTags.includes(t) || bulkTags.length >= 3) return;
    setBulkTags((prev) => [...prev, t]);
    setBulkTagInput('');
  }, [bulkTagInput, bulkTags]);

  const handleBulkTagApply = useCallback(() => {
    if (bulkTags.length === 0) { toast.error('Add at least one tag'); return; }
    bulkTagMutation.mutate({ loanIds: Array.from(selectedRows), tags: bulkTags });
  }, [bulkTags, selectedRows, bulkTagMutation]);

  const toggleRow = useCallback((loanId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(loanId)) next.delete(loanId); else next.add(loanId);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedRows((prev) =>
      prev.size === cases.length ? new Set() : new Set(cases.map((c) => c.loanId))
    );
  }, [cases]);
  const handleOpenCase = useCallback((caseId: number, loanId: number) => {
    setSelectedCaseId(caseId);
    setSelectedLoanId(loanId);
  }, []);
  const sharedLoanIds = useMemo(
    () => new Set(sharedData?.loanIds ?? []),
    [sharedData]
  );
  const [showDryRun, setShowDryRun] = useState(false);
  const { data: dryRunData, isLoading: dryRunLoading, refetch: refetchDryRun } =
    trpc.collections.escalation.preview.useQuery(undefined, { enabled: showDryRun });

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Collections</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm">Manage delinquent loans, collection strategies, and promises to pay.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setShowDryRun(true); refetchDryRun(); }}>
            <Eye className="w-4 h-4 mr-2" /> Preview Escalations
          </Button>
          <Button onClick={() => setShowOpenCase(true)}>
            <Plus className="w-4 h-4 mr-2" /> Open Case
          </Button>
        </div>
      </div>

      {/* Escalation Dry-Run Dialog */}
      <Dialog open={showDryRun} onOpenChange={setShowDryRun}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-500" />
              Escalation Preview (Dry-Run)
            </DialogTitle>
          </DialogHeader>
          {dryRunLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Evaluating active cases…</div>
          ) : dryRunData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <Card><CardContent className="pt-4 text-center">
                  <div className="text-2xl font-bold text-red-600">{dryRunData.summary.escalationCount}</div>
                  <div className="text-xs text-muted-foreground mt-1">Would Escalate to POS</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4 text-center">
                  <div className="text-2xl font-bold text-green-600">{dryRunData.summary.safeCount}</div>
                  <div className="text-xs text-muted-foreground mt-1">Safe (Below Threshold)</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4 text-center">
                  <div className="text-2xl font-bold">{dryRunData.summary.averageDpd.toFixed(0)}</div>
                  <div className="text-xs text-muted-foreground mt-1">Average DPD</div>
                </CardContent></Card>
              </div>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Loan</TableHead>
                      <TableHead>Borrower</TableHead>
                      <TableHead className="text-right">DPD</TableHead>
                      <TableHead>Strategy</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dryRunData.report.cases.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No active collection cases found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      [...dryRunData.report.cases]
                        .sort((a: any, b: any) => (b.wouldEscalate ? 1 : 0) - (a.wouldEscalate ? 1 : 0))
                        .map((c: any) => (
                          <TableRow key={c.caseId}>
                            <TableCell className="font-mono text-xs">{c.loanNumber}</TableCell>
                            <TableCell>{c.borrowerName}</TableCell>
                            <TableCell className="text-right font-medium">
                              <span className={c.currentDpd >= 90 ? "text-red-600" : c.currentDpd >= 60 ? "text-amber-600" : ""}>
                                {c.currentDpd}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs">{c.strategyName}</TableCell>
                            <TableCell>
                              {c.wouldEscalate
                                ? <Badge variant="destructive" className="text-xs">Would Escalate</Badge>
                                : <Badge variant="secondary" className="text-xs">Safe</Badge>}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate" title={c.reason}>
                              {c.reason}
                            </TableCell>
                          </TableRow>
                        ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                Read-only preview. No POS cases will be opened until the daily collections cron runs with the escalation rule enabled.
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDryRun(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feature AN: Overdue PTP Escalation Alert Banner */}
      {kpi && (kpi.casesOverdueForPtp ?? 0) >= ptpAlertThreshold && (kpi.casesOverdueForPtp ?? 0) > 0 && (
        <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-800">
              {kpi.casesOverdueForPtp} overdue PTP {kpi.casesOverdueForPtp === 1 ? "case" : "cases"} — action required
            </p>
            <p className="text-xs text-red-700 mt-0.5">
              The overdue promise-to-pay count has reached the alert threshold ({ptpAlertThreshold}). Review and escalate to prevent further delinquency.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards — Feature AE */}
      {kpi && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="border-blue-200 bg-blue-50/40">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-blue-700">{kpi.totalActiveCases}</p>
                  <p className="text-xs text-muted-foreground">Active Cases</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-orange-200 bg-orange-50/40">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                  <DollarSign className="w-4 h-4 text-orange-600" />
                </div>
                <div>
                  <p className="text-lg font-bold text-orange-700">{fmt(kpi.totalOutstandingBalance)}</p>
                  <p className="text-xs text-muted-foreground">Outstanding Balance</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className={`border-red-200 ${kpi.casesOverdueForPtp > 0 ? "bg-red-50/60" : "bg-muted/20"}`}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${kpi.casesOverdueForPtp > 0 ? "bg-red-100" : "bg-muted"}`}>
                  <Clock className={`w-4 h-4 ${kpi.casesOverdueForPtp > 0 ? "text-red-600" : "text-muted-foreground"}`} />
                </div>
                <div>
                  <p className={`text-2xl font-bold ${kpi.casesOverdueForPtp > 0 ? "text-red-700" : "text-foreground"}`}>{kpi.casesOverdueForPtp}</p>
                  <p className="text-xs text-muted-foreground">Overdue for PTP</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className={`border-purple-200 ${kpi.casesEscalatedToPos > 0 ? "bg-purple-50/60" : "bg-muted/20"}`}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${kpi.casesEscalatedToPos > 0 ? "bg-purple-100" : "bg-muted"}`}>
                  <ArrowRight className={`w-4 h-4 ${kpi.casesEscalatedToPos > 0 ? "text-purple-600" : "text-muted-foreground"}`} />
                </div>
                <div>
                  <p className={`text-2xl font-bold ${kpi.casesEscalatedToPos > 0 ? "text-purple-700" : "text-foreground"}`}>{kpi.casesEscalatedToPos}</p>
                  <p className="text-xs text-muted-foreground">Escalated to POS</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary?.totalOpen ?? 0}</p>
                <p className="text-xs text-muted-foreground">Open Cases</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Gavel className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary?.totalLegal ?? 0}</p>
                <p className="text-xs text-muted-foreground">In Legal</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <p className="text-lg font-bold">{fmt(summary?.totalOwed)}</p>
                <p className="text-xs text-muted-foreground">Total Owed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-lg font-bold">{fmt(summary?.totalCollected)}</p>
                <p className="text-xs text-muted-foreground">Collected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assignee Workload Widget — Feature AH */}
      {workload && workload.rows.length > 0 && (
        <Card className="border-slate-200">
          <CardHeader className="pb-2 pt-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-slate-600" />
                Assignee Workload
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  {workload.totalCases} active case{workload.totalCases !== 1 ? "s" : ""} across {workload.rows.length} assignee{workload.rows.length !== 1 ? "s" : ""}
                </span>
              </CardTitle>
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50"
                disabled={suggestRebalanceMutation.isPending}
                onClick={() => suggestRebalanceMutation.mutate()}
                title="Ask AI to suggest a workload rebalance"
              >
                {suggestRebalanceMutation.isPending ? (
                  <><span className="animate-spin inline-block w-3 h-3 border border-amber-500 border-t-transparent rounded-full" /> Analysing…</>
                ) : (
                  <><Sparkles className="w-3 h-3" /> Suggest rebalance</>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="space-y-2">
              {(() => {
                const maxCount = Math.max(...workload.rows.map(r => r.caseCount), 1);
                return workload.rows.map(row => (
                  <div key={row.assigneeId ?? "unassigned"} className="flex items-center gap-3">
                    <div className="w-28 shrink-0 text-xs text-right truncate text-muted-foreground" title={row.assigneeName}>
                      {row.assigneeName}
                    </div>
                    <div className="flex-1 h-5 bg-muted/40 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.assigneeId === null
                            ? "bg-slate-400"
                            : row.caseCount >= maxCount
                            ? "bg-red-400"
                            : row.caseCount >= maxCount * 0.6
                            ? "bg-amber-400"
                            : "bg-blue-400"
                        }`}
                        style={{ width: `${(row.caseCount / maxCount) * 100}%` }}
                      />
                    </div>
                    <div className="w-8 shrink-0 text-xs font-semibold text-right">{row.caseCount}</div>
                    {row.loanIds && row.loanIds.length > 0 && (
                      <button
                        className="shrink-0 text-xs text-blue-600 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap"
                        title={`Pre-select ${row.caseCount} case${row.caseCount !== 1 ? 's' : ''} assigned to ${row.assigneeName} for bulk tagging`}
                        onClick={() => setSelectedRows(new Set(row.loanIds))}
                      >
                        Tag all
                      </button>
                    )}
                  </div>
                ));
              })()}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Feature AW: Rebalance History Panel */}
      <RebalanceHistoryPanel />

      {/* Upcoming PTPs widget */}
      {upcomingPtps.length > 0 && (
        <Card className="border-purple-200 bg-purple-50/50">
          <CardHeader className="pb-2 pt-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2 text-purple-800">
              <Calendar className="w-4 h-4" /> Promises Due in Next 7 Days ({upcomingPtps.length})
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1 text-purple-700 hover:text-purple-900"
              onClick={() => {
                // Build a minimal ICS from the upcoming PTPs (client-side, no filter needed)
                const lines: string[] = [
                  "BEGIN:VCALENDAR",
                  "VERSION:2.0",
                  "PRODID:-//LendAutomate//PTP Calendar//EN",
                  "CALSCALE:GREGORIAN",
                  "METHOD:PUBLISH",
                ];
                upcomingPtps.forEach((ptp: any) => {
                  const dateStr = String(ptp.promisedDate ?? "").replace(/-/g, "").slice(0, 8);
                  const borrower = [ptp.borrowerFirstName, ptp.borrowerLastName].filter(Boolean).join(" ") || "Unknown";
                  const amount = ptp.promisedAmount ? `$${parseFloat(ptp.promisedAmount).toFixed(2)}` : "N/A";
                  lines.push(
                    "BEGIN:VEVENT",
                    `UID:ptp-${ptp.id}@lendautomate.com`,
                    `DTSTART;VALUE=DATE:${dateStr}`,
                    `DTEND;VALUE=DATE:${dateStr}`,
                    `SUMMARY:PTP: ${ptp.loanNumber ?? ""} \u2014 ${borrower}`,
                    `DESCRIPTION:Promised Amount: ${amount}\\nStatus: ${ptp.status}`,
                    "END:VEVENT",
                  );
                });
                lines.push("END:VCALENDAR");
                const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `ptp-calendar-${new Date().toISOString().slice(0,10)}.ics`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success(`Exported ${upcomingPtps.length} PTP event${upcomingPtps.length !== 1 ? "s" : ""} to calendar`);
              }}
            >
              <CalendarDays className="w-3 h-3" />
              Export to Calendar
            </Button>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="flex flex-wrap gap-2">
              {upcomingPtps.map((ptp) => (
                <div key={ptp.id} className="bg-white border border-purple-200 rounded-lg px-3 py-2 text-xs">
                  <p className="font-medium">{[ptp.borrowerFirstName, ptp.borrowerLastName].filter(Boolean).join(" ")}</p>
                  <p className="text-muted-foreground">{fmt(ptp.promisedAmount)} · {String(ptp.promisedDate).slice(0,10)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Activity Feed Widget */}
      <Card className="border-slate-200">
        <CardHeader className="pb-2 pt-4 flex flex-row items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            Live Portfolio Activity
            <span className="text-xs font-normal text-muted-foreground">(last 20 events)</span>
            {sseStatus === 'reconnecting' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200">
                <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                Reconnecting…
              </span>
            )}
            {sseStatus === 'connected' && !feedFetching && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                Live
              </span>
            )}
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => {
                const filtered = activityFeed.filter(item => activityFilter === 'all' || item.eventType === activityFilter);
                if (filtered.length === 0) return;
                const headers = ['Timestamp', 'Event Type', 'Case ID', 'Borrower', 'Description'];
                const rows = filtered.map(item => [
                  new Date(item.timestamp).toLocaleString(),
                  item.eventType.replace(/_/g, ' '),
                  item.caseId ?? '',
                  item.borrowerName ?? '',
                  item.description ?? '',
                ]);
                const csv = [headers, ...rows]
                  .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
                  .join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `activity-feed-${activityFilter}-${new Date().toISOString().slice(0,10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              title="Export filtered events as CSV"
            >
              <Download className="w-3 h-3" />
              CSV
            </Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => refetchFeed()} disabled={feedFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${feedFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          {/* Event-type filter chips with count badges */}
          {(() => {
            const countMap: Record<string, number> = { all: activityFeed.length };
            for (const item of activityFeed) {
              countMap[item.eventType] = (countMap[item.eventType] ?? 0) + 1;
            }
            return (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {([
                  { key: 'all', label: 'All' },
                  { key: 'stage_change', label: 'Stage Changes' },
                  { key: 'ptp_created', label: 'PTPs Created' },
                  { key: 'ptp_broken', label: 'PTPs Broken' },
                  { key: 'ptp_kept', label: 'PTPs Kept' },
                  { key: 'pos_escalation', label: 'Escalations' },
                ] as const).map(chip => {
                  const count = countMap[chip.key] ?? 0;
                  const isActive = activityFilter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      onClick={() => setActivityFilter(chip.key)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-muted text-muted-foreground border-border hover:border-primary/50'
                      }`}
                    >
                      {chip.label}
                      {count > 0 && (
                        <span className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold ${
                          isActive
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-foreground/10 text-foreground/70'
                        }`}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })()}
          {activityFeed.filter(item => activityFilter === 'all' || item.eventType === activityFilter).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {activityFilter === 'all' ? 'No recent activity across the portfolio.' : `No recent ${activityFilter.replace(/_/g, ' ')} events.`}
            </p>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {activityFeed.filter(item => activityFilter === 'all' || item.eventType === activityFilter).map((item) => {
                const eventColors: Record<string, string> = {
                  stage_change: "text-blue-600 bg-blue-50",
                  ptp_created: "text-purple-600 bg-purple-50",
                  ptp_broken: "text-red-600 bg-red-50",
                  ptp_kept: "text-green-600 bg-green-50",
                  pos_escalation: "text-orange-600 bg-orange-50",
                  unknown: "text-gray-500 bg-gray-50",
                };
                const colorClass = eventColors[item.eventType] ?? eventColors.unknown;
                return (
                  <div key={item.id} className="flex items-start gap-2.5 py-1.5 border-b last:border-0">
                    <span className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs ${colorClass}`}>
                      {item.eventType === 'stage_change' && <ArrowRight className="w-3 h-3" />}
                      {item.eventType === 'ptp_created' && <Calendar className="w-3 h-3" />}
                      {item.eventType === 'ptp_broken' && <XCircle className="w-3 h-3" />}
                      {item.eventType === 'ptp_kept' && <CheckCircle2 className="w-3 h-3" />}
                      {item.eventType === 'pos_escalation' && <ShieldAlert className="w-3 h-3" />}
                      {item.eventType === 'unknown' && <Activity className="w-3 h-3" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs leading-snug">{item.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(item.occurredAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="cases">
        <TabsList>
          <TabsTrigger value="cases">Cases ({cases.length})</TabsTrigger>
          <TabsTrigger value="work-queue">Work Queue</TabsTrigger>
          <TabsTrigger value="strategies">Strategies</TabsTrigger>
          <TabsTrigger value="agent">AI Agent</TabsTrigger>
        </TabsList>

        {/* Cases Tab */}
        <TabsContent value="cases" className="pt-4 space-y-4">
          {/* Bulk action toolbar */}
          {selectedRows.size > 0 && (
            <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
              <span className="text-sm font-medium text-blue-800">{selectedRows.size} selected</span>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowBulkTagDialog(true)}>
                <Tag className="w-3 h-3" /> Tag Selected
              </Button>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowBulkReassignDialog(true)}>
                <Users className="w-3 h-3" /> Reassign Selected
              </Button>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-orange-300 text-orange-700 hover:bg-orange-50" onClick={handleBulkSkipAgent} disabled={bulkSkipMutation.isPending}>
                {bulkSkipMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3" />}
                Skip for Agent (24h)
              </Button>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-red-300 text-red-700 hover:bg-red-50" onClick={() => setShowBulkCloseDialog(true)}>
                Close Selected
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs text-blue-600" onClick={() => setSelectedRows(new Set())}>
                Clear
              </Button>
            </div>
          )}

          {/* Status filter */}
          <div className="flex gap-2 flex-wrap items-center">
            {["all","open","in_progress","promise_to_pay","legal","charge_off","resolved","closed"].map((s) => (
              <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"}
                onClick={() => startTransition(() => setStatusFilter(s))} className="text-xs h-7">
                {s === "all" ? "All" : s.replace(/_/g," ")}
              </Button>
            ))}
            <Button
              size="sm"
              variant={hasWorkoutPlanFilter ? "default" : "outline"}
              className={`text-xs h-7 gap-1 ${hasWorkoutPlanFilter ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700" : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"}`}
              onClick={() => setHasWorkoutPlanFilter((v) => !v)}
            >
              <FileText className="h-3 w-3" />
              Has Workout Plan
            </Button>
          </div>

          {isLoading && <p className="text-sm text-muted-foreground py-8 text-center">Loading cases…</p>}
          {!isLoading && cases.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No collection cases</p>
              <p className="text-sm">Open a case when a loan becomes delinquent to track it here.</p>
            </div>
          )}

          {(hasWorkoutPlanFilter ? cases.filter((c) => !!(c as any).latestWorkoutPlan) : cases).length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={selectedRows.size === cases.length && cases.length > 0}
                        onCheckedChange={toggleAll}
                        aria-label="Select all"
                      />
                    </TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Loan</TableHead>
                    <TableHead>DPD</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Owed</TableHead>
                    <TableHead>Collected</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Workout Plan</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(hasWorkoutPlanFilter ? cases.filter((c) => !!(c as any).latestWorkoutPlan) : cases).map((c) => (
                    <CollectionCaseRow
                      key={c.id}
                      c={c}
                      sharedLoanIds={sharedLoanIds}
                      selectedRows={selectedRows}
                      toggleRow={toggleRow}
                      onOpen={handleOpenCase}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Work Queue Tab */}
        <TabsContent value="work-queue" className="pt-4">
          <CollectionsWorkQueue />
        </TabsContent>

        {/* Strategies Tab */}
        <TabsContent value="strategies" className="pt-4">
          <StrategiesPanel />
        </TabsContent>
        {/* AI Agent Tab */}
        <TabsContent value="agent" className="pt-4">
          <CollectionsAgentTab />
        </TabsContent>
      </Tabs>

      {/* Bulk Tag Dialog */}
      {showBulkTagDialog && (
        <Dialog open onOpenChange={() => setShowBulkTagDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Tag className="w-4 h-4" /> Tag {selectedRows.size} Loan{selectedRows.size !== 1 ? 's' : ''}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">Add up to 3 tags to all selected loans' Copilot conversations.</p>
              {/* Quick-select chips from popular tags */}
              {popularTags.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Popular tags</p>
                  <div className="flex flex-wrap gap-1">
                    {popularTags
                      .filter((t) => !bulkTags.includes(t))
                      .map((t) => (
                        <button
                          key={t}
                          type="button"
                          disabled={bulkTags.length >= 3}
                          onClick={() => {
                            if (!bulkTags.includes(t) && bulkTags.length < 3) {
                              setBulkTags((prev) => [...prev, t]);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-slate-50 px-2 py-0.5 text-xs text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
                        >
                          <Tag className="w-2.5 h-2.5" />{t}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. legal-hold"
                  value={bulkTagInput}
                  onChange={(e) => setBulkTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleBulkTagAddTag(); } }}
                  className="flex-1"
                />
                <Button size="sm" variant="outline" onClick={handleBulkTagAddTag} disabled={bulkTags.length >= 3}>
                  Add
                </Button>
              </div>
              {bulkTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {bulkTags.map((t) => (
                    <Badge key={t} variant="secondary" className="gap-1 text-xs">
                      {t}
                      <button onClick={() => setBulkTags((prev) => prev.filter((x) => x !== t))} className="hover:text-destructive">
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkTagDialog(false)}>Cancel</Button>
              <Button onClick={handleBulkTagApply} disabled={bulkTags.length === 0 || bulkTagMutation.isPending}>
                {bulkTagMutation.isPending ? 'Applying…' : 'Apply Tags'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Bulk Reassign Dialog */}
      {showBulkReassignDialog && (
        <Dialog open onOpenChange={() => setShowBulkReassignDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="w-4 h-4" /> Reassign {selectedRows.size} Case{selectedRows.size !== 1 ? 's' : ''}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                Select a team member to reassign the {selectedRows.size} selected case{selectedRows.size !== 1 ? 's' : ''} to.
              </p>
              <Select value={bulkReassignUserId} onValueChange={setBulkReassignUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select assignee…" />
                </SelectTrigger>
                <SelectContent>
                  {teamMembers.map((m) => (
                    <SelectItem key={m.id} value={String(m.id)}>
                      {m.name ?? m.email ?? `User #${m.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkReassignDialog(false)}>Cancel</Button>
              <Button
                onClick={handleBulkReassign}
                disabled={!bulkReassignUserId || bulkReassignMutation.isPending}
              >
                {bulkReassignMutation.isPending ? 'Reassigning…' : 'Reassign'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Feature AV: Bulk Close Dialog */}
      {showBulkCloseDialog && (
        <Dialog open onOpenChange={() => setShowBulkCloseDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Close {selectedRows.size} Case{selectedRows.size !== 1 ? 's' : ''}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                Select a resolution for the {selectedRows.size} selected case{selectedRows.size !== 1 ? 's' : ''}. Already-closed or resolved cases will be skipped.
              </p>
              <Select value={bulkCloseResolution} onValueChange={setBulkCloseResolution}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="charge_off">Charge Off</SelectItem>
                  <SelectItem value="legal">Legal Referral</SelectItem>
                  <SelectItem value="paid_off">Paid Off</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkCloseDialog(false)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={handleBulkClose}
                disabled={bulkCloseMutation.isPending}
              >
                {bulkCloseMutation.isPending ? 'Closing…' : 'Confirm Close'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Bulk Skip for Agent with Reason Dialog */}
      {showBulkSkipDialog && (
        <Dialog open onOpenChange={() => setShowBulkSkipDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-orange-500" />
                Skip {selectedRows.size} Case{selectedRows.size !== 1 ? 's' : ''} for Agent (24h)
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                The nightly agent will skip these {selectedRows.size} case{selectedRows.size !== 1 ? 's' : ''} for the next 24 hours. Add an optional reason for the audit trail.
              </p>
              <div>
                <Label className="text-xs mb-1 block">Reason (optional)</Label>
                <Textarea
                  value={bulkSkipReason}
                  onChange={e => setBulkSkipReason(e.target.value)}
                  placeholder="e.g. Verbal PTP received — calling back Friday"
                  className="text-sm min-h-[70px]"
                  maxLength={255}
                />
                <p className="text-xs text-muted-foreground mt-1">{bulkSkipReason.length}/255</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkSkipDialog(false)}>Cancel</Button>
              <Button
                className="gap-1.5 bg-orange-600 hover:bg-orange-700"
                onClick={confirmBulkSkipWithReason}
                disabled={bulkSkipWithReasonMutation.isPending}
              >
                {bulkSkipWithReasonMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3" />}
                Confirm Skip
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Feature AT: Rebalance Confirmation Dialog */}
      {showRebalanceDialog && rebalanceSuggestion && (
        <Dialog open onOpenChange={() => setShowRebalanceDialog(false)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                AI Rebalance Suggestion
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">{rebalanceSuggestion.rationale}</p>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">From</span>
                  <span className="font-medium">{rebalanceSuggestion.fromAssigneeName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">To</span>
                  <span className="font-medium">{rebalanceSuggestion.toAssigneeName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cases to move</span>
                  <span className="font-semibold text-amber-700">{rebalanceSuggestion.suggestedLoanIds.length}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Loan IDs: {rebalanceSuggestion.suggestedLoanIds.slice(0, 8).join(', ')}{rebalanceSuggestion.suggestedLoanIds.length > 8 ? ` +${rebalanceSuggestion.suggestedLoanIds.length - 8} more` : ''}
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowRebalanceDialog(false)}>Dismiss</Button>
              <Button
                onClick={handleApplyRebalance}
                disabled={applyRebalanceMutation.isPending}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {applyRebalanceMutation.isPending ? 'Applying…' : 'Apply Rebalance'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Dialogs */}
      {showOpenCase && <OpenCaseDialog onClose={() => setShowOpenCase(false)} />}
      {selectedCaseId !== null && (
        <CaseDetailDialog caseId={selectedCaseId} onClose={() => setSelectedCaseId(null)} />
      )}

      {/* Floating Loan Copilot */}
      {selectedLoanId !== null && (
        <FloatingCopilot loanId={selectedLoanId} />
      )}
    </div>
  );
}

// ─── Collections Work Queue Component ─────────────────────────────────────────

function CollectionsWorkQueue() {
  const [assignedFilter, setAssignedFilter] = useState<"all" | "mine">("all");
  const { data: me } = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();

  const { data: queue = [], isLoading } = trpc.collections.cases.list.useQuery(
    assignedFilter === "mine" && me?.id
      ? { assignedTo: me.id }
      : undefined
  );

  // Sort by DPD descending (proxy for priority) and filter to active cases
  const prioritized = useMemo(() => {
    return [...queue]
      .filter(c => ["open", "in_progress", "promise_to_pay"].includes(c.status))
      .sort((a, b) => b.currentDpd - a.currentDpd);
  }, [queue]);

  const assignMutation = trpc.collections.cases.update.useMutation({
    onSuccess: () => {
      utils.collections.cases.list.invalidate();
      toast.success("Case assigned");
    },
  });

  const handleClaimCase = useCallback((caseId: number) => {
    if (!me?.id) return;
    assignMutation.mutate({ id: caseId, assignedTo: me.id });
  }, [me?.id, assignMutation]);

  const getPriorityBadge = (dpd: number) => {
    if (dpd >= 60) return <Badge className="bg-red-100 text-red-800 text-xs">Critical</Badge>;
    if (dpd >= 15) return <Badge className="bg-orange-100 text-orange-800 text-xs">High</Badge>;
    if (dpd >= 1) return <Badge className="bg-yellow-100 text-yellow-800 text-xs">Medium</Badge>;
    return <Badge className="bg-gray-100 text-gray-600 text-xs">Low</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-base">Agent Work Queue</h3>
          <p className="text-sm text-muted-foreground">
            Active collection cases sorted by days past due — highest priority first
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={assignedFilter === "all" ? "default" : "outline"}
            onClick={() => setAssignedFilter("all")}
            className="text-xs h-7"
          >
            All Cases
          </Button>
          <Button
            size="sm"
            variant={assignedFilter === "mine" ? "default" : "outline"}
            onClick={() => setAssignedFilter("mine")}
            className="text-xs h-7"
          >
            My Cases
          </Button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Total Active", value: prioritized.length, icon: <Users className="w-4 h-4" /> },
          { label: "Critical (60+ DPD)", value: prioritized.filter(c => c.currentDpd >= 60).length, icon: <AlertTriangle className="w-4 h-4 text-red-500" /> },
          { label: "High (15-59 DPD)", value: prioritized.filter(c => c.currentDpd >= 15 && c.currentDpd < 60).length, icon: <TrendingDown className="w-4 h-4 text-orange-500" /> },
          { label: "With PTP", value: prioritized.filter(c => c.status === "promise_to_pay").length, icon: <Calendar className="w-4 h-4 text-purple-500" /> },
        ].map(stat => (
          <Card key={stat.label} className="p-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              {stat.icon}
              <span className="text-xs">{stat.label}</span>
            </div>
            <p className="text-xl font-bold">{stat.value}</p>
          </Card>
        ))}
      </div>

      {/* Queue table */}
      {isLoading && <p className="text-sm text-muted-foreground py-8 text-center">Loading work queue…</p>}
      {!isLoading && prioritized.length === 0 && (
        <div className="text-center py-12 text-muted-foreground border rounded-lg">
          <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Work queue is empty</p>
          <p className="text-sm">No active collection cases to process.</p>
        </div>
      )}

      {prioritized.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Priority</TableHead>
                <TableHead>Loan</TableHead>
                <TableHead className="w-20">DPD</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Amount Owed</TableHead>
                <TableHead>Assigned To</TableHead>
                <TableHead className="w-28">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prioritized.map((c, idx) => (
                <TableRow key={c.id} className={idx === 0 ? "bg-red-50/30" : ""}>
                  <TableCell>{getPriorityBadge(c.currentDpd)}</TableCell>
                  <TableCell>
                    <div className="font-mono text-xs text-muted-foreground">#{c.loanId}</div>
                    <div className="text-xs text-muted-foreground">
                      {c.loanNumber ?? `Loan ${c.loanId}`}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`font-bold text-sm ${c.currentDpd >= 60 ? "text-red-600" : c.currentDpd >= 15 ? "text-orange-600" : "text-yellow-600"}`}>
                      {c.currentDpd}d
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STAGE_COLORS[c.currentStage] ?? "bg-gray-100 text-gray-600"}`}>
                      {c.currentStage?.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[c.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {c.status?.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium text-sm">
                      ${parseFloat(c.totalOwed ?? "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </span>
                  </TableCell>
                  <TableCell>
                    {c.assignedTo ? (
                      <span className="text-xs text-muted-foreground">
                        {c.assignedTo === me?.id ? "You" : `Agent #${c.assignedTo}`}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {!c.assignedTo && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-xs px-2"
                          onClick={() => handleClaimCase(c.id)}
                          disabled={assignMutation.isPending}
                        >
                          Claim
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-xs px-2"
                        onClick={() => {
                          // Re-use the existing case detail dialog by setting selectedCaseId
                          // This is handled by the parent component
                          toast.info("Click the case row in the Cases tab to open details");
                        }}
                      >
                        View
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

// ─── Feature AW: Rebalance History Panel ─────────────────────────────────────

function RebalanceHistoryPanel() {
  const [expanded, setExpanded] = useState(false);
  const { data: logs = [], isLoading } = (trpc as any).collections.bulkReassign.listRebalanceLog.useQuery(
    undefined,
    { enabled: expanded }
  );

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-2 pt-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            Rebalance History
            <Badge variant="outline" className="text-xs font-normal">Feature AW</Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setExpanded(v => !v)}
          >
            {expanded ? "Hide" : "Show"}
          </Button>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="pb-4">
          {isLoading ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : logs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No rebalances applied yet. Use the "Suggest rebalance" button above to get started.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((log: any) => (
                <div key={log.id} className="rounded border border-slate-100 bg-slate-50 px-3 py-2 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">
                      {log.fromAssigneeName ?? "Unknown"} → {log.toAssigneeName ?? "Unknown"}
                    </span>
                    <span className="text-muted-foreground">
                      {log.appliedAt ? new Date(Number(log.appliedAt)).toLocaleString() : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span>{log.caseCount} case{log.caseCount !== 1 ? "s" : ""} moved</span>
                    {log.loanIdsJson && (
                      <span>
                        Loan IDs: {(() => {
                          try {
                            const ids: number[] = JSON.parse(log.loanIdsJson);
                            return ids.slice(0, 5).join(", ") + (ids.length > 5 ? ` +${ids.length - 5} more` : "");
                          } catch { return log.loanIdsJson; }
                        })()}
                      </span>
                    )}
                  </div>
                  {log.rationale && (
                    <p className="text-muted-foreground italic">{log.rationale}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
