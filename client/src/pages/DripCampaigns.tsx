/**
 * DripCampaigns.tsx — Drip Campaign Builder
 *
 * Features:
 *  - Campaign list with status badges, step count, and enrollment counts
 *  - Campaign create/edit dialog with trigger config
 *  - Step sequence editor: add/edit/delete/reorder steps with delay, channel, A/B subjects
 *  - Enrollment list with stop action
 *  - Send log per campaign
 *  - Aggregate stats header
 */
import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Mail, MessageSquare, Bell, Plus, Pencil, Trash2, Play, Pause,
  ChevronUp, ChevronDown, RefreshCw, Users, Send, BarChart3,
  Zap, Clock, ArrowRight, StopCircle, Archive,
} from "lucide-react";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Types ────────────────────────────────────────────────────────────────────

type Campaign = {
  id: number;
  name: string;
  description?: string | null;
  status: "draft" | "active" | "paused" | "archived";
  triggerType: string;
  stopOnReply: boolean;
  stopOnConversion: boolean;
  stepCount: number;
  createdAt: Date;
  updatedAt: Date;
};

type Step = {
  id: number;
  campaignId: number;
  stepOrder: number;
  delayDays: number;
  delayHours: number;
  channelType: "email" | "sms" | "in_app";
  subjectA?: string | null;
  subjectB?: string | null;
  bodyA?: string | null;
  bodyB?: string | null;
  smsText?: string | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const TRIGGER_LABELS: Record<string, string> = {
  deal_stage_change: "Deal Stage Change",
  loan_funded: "Loan Funded",
  loan_maturity_alert: "Loan Maturity Alert",
  manual_enroll: "Manual Enrollment",
  contact_tag_added: "Contact Tag Added",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  active: "bg-green-100 text-green-800",
  paused: "bg-amber-100 text-amber-800",
  archived: "bg-red-100 text-red-700",
};

const CHANNEL_ICONS = {
  email: <Mail className="h-3.5 w-3.5" />,
  sms: <MessageSquare className="h-3.5 w-3.5" />,
  in_app: <Bell className="h-3.5 w-3.5" />,
};

// ─── Stats Header ─────────────────────────────────────────────────────────────

function StatsHeader() {
  const { data } = trpc.drip.getStats.useQuery();
  const stats = [
    { label: "Total Campaigns", value: data?.totalCampaigns ?? 0, icon: <Zap className="h-4 w-4 text-primary" /> },
    { label: "Active Campaigns", value: data?.activeCampaigns ?? 0, icon: <Play className="h-4 w-4 text-green-600" /> },
    { label: "Total Enrollments", value: data?.totalEnrollments ?? 0, icon: <Users className="h-4 w-4 text-blue-600" /> },
    { label: "Active Enrollments", value: data?.activeEnrollments ?? 0, icon: <ArrowRight className="h-4 w-4 text-amber-600" /> },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map(s => (
        <Card key={s.label} className="py-3">
          <CardContent className="px-4 flex items-center gap-3">
            {s.icon}
            <div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="text-xl font-bold">{s.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ─── Step Editor Dialog ───────────────────────────────────────────────────────

type StepForm = {
  id?: number;
  campaignId: number;
  stepOrder: number;
  delayDays: number;
  delayHours: number;
  channelType: "email" | "sms" | "in_app";
  subjectA: string;
  subjectB: string;
  bodyA: string;
  bodyB: string;
  smsText: string;
};

function StepDialog({
  campaignId,
  step,
  nextOrder,
  onClose,
}: {
  campaignId: number;
  step?: Step;
  nextOrder: number;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState<StepForm>({
    id: step?.id,
    campaignId,
    stepOrder: step?.stepOrder ?? nextOrder,
    delayDays: step?.delayDays ?? 0,
    delayHours: step?.delayHours ?? 0,
    channelType: step?.channelType ?? "email",
    subjectA: step?.subjectA ?? "",
    subjectB: step?.subjectB ?? "",
    bodyA: step?.bodyA ?? "",
    bodyB: step?.bodyB ?? "",
    smsText: step?.smsText ?? "",
  });

  const set = (k: keyof StepForm, v: unknown) => setForm(prev => ({ ...prev, [k]: v }));

  const upsertMutation = trpc.drip.upsertStep.useMutation({
    onSuccess: () => {
      toast.success(step ? "Step updated" : "Step added");
      utils.drip.getCampaign.invalidate({ id: campaignId });
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const save = () => {
    upsertMutation.mutate({
      id: form.id,
      campaignId: form.campaignId,
      stepOrder: form.stepOrder,
      delayDays: form.delayDays,
      delayHours: form.delayHours,
      channelType: form.channelType,
      subjectA: form.subjectA || null,
      subjectB: form.subjectB || null,
      bodyA: form.bodyA || null,
      bodyB: form.bodyB || null,
      smsText: form.smsText || null,
    });
  };

  return (
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{step ? "Edit Step" : "Add Step"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4 pt-2">
        {/* Delay */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>Step Order</Label>
            <Input type="number" min={1} value={form.stepOrder}
              onChange={e => set("stepOrder", parseInt(e.target.value) || 1)} />
          </div>
          <div>
            <Label>Delay (Days)</Label>
            <Input type="number" min={0} value={form.delayDays}
              onChange={e => set("delayDays", parseInt(e.target.value) || 0)} />
          </div>
          <div>
            <Label>Delay (Hours)</Label>
            <Input type="number" min={0} max={23} value={form.delayHours}
              onChange={e => set("delayHours", parseInt(e.target.value) || 0)} />
          </div>
        </div>
        {/* Channel */}
        <div>
          <Label>Channel *</Label>
          <Select value={form.channelType} onValueChange={v => set("channelType", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
              <SelectItem value="in_app">In-App Notification</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {/* Email fields */}
        {form.channelType === "email" && (
          <>
            <div className="rounded-md border p-3 space-y-3 bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Variant A (required)</p>
              <div>
                <Label>Subject Line A *</Label>
                <Input value={form.subjectA} onChange={e => set("subjectA", e.target.value)}
                  placeholder="e.g. Your loan application update" />
              </div>
              <div>
                <Label>Body A *</Label>
                <Textarea value={form.bodyA} onChange={e => set("bodyA", e.target.value)}
                  rows={4} placeholder="Email body — supports plain text or HTML" />
              </div>
            </div>
            <div className="rounded-md border border-dashed p-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Variant B (A/B test — optional)</p>
              <div>
                <Label>Subject Line B</Label>
                <Input value={form.subjectB} onChange={e => set("subjectB", e.target.value)}
                  placeholder="Alternative subject for A/B test" />
              </div>
              <div>
                <Label>Body B</Label>
                <Textarea value={form.bodyB} onChange={e => set("bodyB", e.target.value)}
                  rows={4} placeholder="Alternative body for A/B test" />
              </div>
            </div>
          </>
        )}
        {/* SMS field */}
        {form.channelType === "sms" && (
          <div>
            <Label>SMS Text *</Label>
            <Textarea value={form.smsText} onChange={e => set("smsText", e.target.value)}
              rows={3} placeholder="SMS message (160 chars recommended)" maxLength={320} />
            <p className="text-xs text-muted-foreground mt-1">{form.smsText.length}/320 chars</p>
          </div>
        )}
        {/* In-app */}
        {form.channelType === "in_app" && (
          <div>
            <Label>Notification Title *</Label>
            <Input value={form.subjectA} onChange={e => set("subjectA", e.target.value)}
              placeholder="Notification title" />
            <Label className="mt-2 block">Notification Body *</Label>
            <Textarea value={form.bodyA} onChange={e => set("bodyA", e.target.value)}
              rows={3} placeholder="Notification body text" />
          </div>
        )}
      </div>
      <DialogFooter className="gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={upsertMutation.isPending}>
          {step ? "Save Changes" : "Add Step"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

// ─── Campaign Detail (steps + enrollments + send log) ────────────────────────

function CampaignDetail({ campaignId, onBack }: { campaignId: number; onBack: () => void }) {
  const utils = trpc.useUtils();
  const [tab, setTab] = useState("steps");
  const [showStepDialog, setShowStepDialog] = useState(false);
  const [editStep, setEditStep] = useState<Step | undefined>(undefined);
  const [enrollPage, setEnrollPage] = useState(1);
  const [logPage, setLogPage] = useState(1);

  const { data: campaign, isLoading } = trpc.drip.getCampaign.useQuery({ id: campaignId });
  const { data: enrollData } = trpc.drip.listEnrollments.useQuery({ campaignId, page: enrollPage, pageSize: 20 });
  const { data: logData } = trpc.drip.getSendLog.useQuery({ campaignId, page: logPage, pageSize: 20 });
  const { data: analyticsData } = trpc.drip.getStepAnalytics.useQuery({ campaignId }, { enabled: tab === "analytics" });

  const deleteStepMutation = trpc.drip.deleteStep.useMutation({
    onSuccess: () => { toast.success("Step deleted"); utils.drip.getCampaign.invalidate({ id: campaignId }); },
    onError: (e) => toast.error(e.message),
  });

  const reorderMutation = trpc.drip.reorderSteps.useMutation({
    onSuccess: () => utils.drip.getCampaign.invalidate({ id: campaignId }),
    onError: (e) => toast.error(e.message),
  });

  const stopEnrollMutation = trpc.drip.stopEnrollment.useMutation({
    onSuccess: () => { toast.success("Enrollment stopped"); utils.drip.listEnrollments.invalidate({ campaignId }); },
    onError: (e) => toast.error(e.message),
  });

  const setStatusMutation = trpc.drip.setCampaignStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); utils.drip.getCampaign.invalidate({ id: campaignId }); utils.drip.listCampaigns.invalidate(); utils.drip.getStats.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const moveStep = (steps: Step[], idx: number, dir: -1 | 1) => {
    const newSteps = [...steps];
    const target = idx + dir;
    if (target < 0 || target >= newSteps.length) return;
    [newSteps[idx], newSteps[target]] = [newSteps[target], newSteps[idx]];
    reorderMutation.mutate({ campaignId, stepIds: newSteps.map(s => s.id) });
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
  if (!campaign) return <div className="p-8 text-center text-destructive">Campaign not found</div>;

  const steps = (campaign.steps ?? []) as Step[];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack}>← Back</Button>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{campaign.name}</h2>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground">{TRIGGER_LABELS[campaign.triggerType] ?? campaign.triggerType}</p>
          </div>
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[campaign.status]}`}>
            {campaign.status}
          </span>
        </div>
        <div className="flex gap-2">
          {campaign.status === "draft" && (
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => setStatusMutation.mutate({ id: campaignId, status: "active" })}>
              <Play className="h-3.5 w-3.5 mr-1" /> Activate
            </Button>
          )}
          {campaign.status === "active" && (
            <Button size="sm" variant="outline"
              onClick={() => setStatusMutation.mutate({ id: campaignId, status: "paused" })}>
              <Pause className="h-3.5 w-3.5 mr-1" /> Pause
            </Button>
          )}
          {campaign.status === "paused" && (
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => setStatusMutation.mutate({ id: campaignId, status: "active" })}>
              <Play className="h-3.5 w-3.5 mr-1" /> Resume
            </Button>
          )}
          {campaign.status !== "archived" && (
            <Button size="sm" variant="outline" className="text-destructive"
              onClick={() => { if (confirm("Archive this campaign?")) setStatusMutation.mutate({ id: campaignId, status: "archived" }); }}>
              <Archive className="h-3.5 w-3.5 mr-1" /> Archive
            </Button>
          )}
        </div>
      </div>

      {/* Campaign meta */}
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1"><StopCircle className="h-3.5 w-3.5" />Stop on reply: <strong>{campaign.stopOnReply ? "Yes" : "No"}</strong></span>
        <span className="flex items-center gap-1"><StopCircle className="h-3.5 w-3.5" />Stop on conversion: <strong>{campaign.stopOnConversion ? "Yes" : "No"}</strong></span>
        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{steps.length} step{steps.length !== 1 ? "s" : ""}</span>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="steps">Sequence Steps</TabsTrigger>
          <TabsTrigger value="enrollments">Enrollments</TabsTrigger>
          <TabsTrigger value="log">Send Log</TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-1"><BarChart3 className="h-3.5 w-3.5" />Analytics</TabsTrigger>
        </TabsList>

        {/* Steps tab */}
        <TabsContent value="steps" className="space-y-3 pt-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => { setEditStep(undefined); setShowStepDialog(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Step
            </Button>
          </div>
          {steps.length === 0 && (
            <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg">
              <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p>No steps yet. Add the first step to build your sequence.</p>
            </div>
          )}
          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div key={step.id} className="flex items-start gap-3 p-3 rounded-md border bg-card">
                {/* Order controls */}
                <div className="flex flex-col gap-0.5 pt-0.5">
                  <Button variant="ghost" size="icon" className="h-5 w-5"
                    onClick={() => moveStep(steps, idx, -1)} disabled={idx === 0}>
                    <ChevronUp className="h-3 w-3" />
                  </Button>
                  <span className="text-xs font-bold text-center text-muted-foreground">{step.stepOrder}</span>
                  <Button variant="ghost" size="icon" className="h-5 w-5"
                    onClick={() => moveStep(steps, idx, 1)} disabled={idx === steps.length - 1}>
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </div>
                {/* Step info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="flex items-center gap-1 text-xs font-medium">
                      {CHANNEL_ICONS[step.channelType]}
                      {step.channelType === "email" ? "Email" : step.channelType === "sms" ? "SMS" : "In-App"}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {step.delayDays > 0 || step.delayHours > 0
                        ? `Wait ${step.delayDays}d ${step.delayHours}h`
                        : "Send immediately"}
                    </span>
                    {step.subjectB && (
                      <Badge variant="outline" className="text-xs">A/B</Badge>
                    )}
                  </div>
                  {step.channelType === "email" && step.subjectA && (
                    <p className="text-sm font-medium mt-1 truncate">{step.subjectA}</p>
                  )}
                  {step.channelType === "sms" && step.smsText && (
                    <p className="text-sm mt-1 truncate text-muted-foreground">{step.smsText}</p>
                  )}
                  {step.channelType === "in_app" && step.subjectA && (
                    <p className="text-sm font-medium mt-1 truncate">{step.subjectA}</p>
                  )}
                </div>
                {/* Actions */}
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={() => { setEditStep(step); setShowStepDialog(true); }}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={() => { if (confirm("Delete this step?")) deleteStepMutation.mutate({ id: step.id }); }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Enrollments tab */}
        <TabsContent value="enrollments" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entity</TableHead>
                <TableHead>Step</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead>Next Send</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(enrollData?.enrollments ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No enrollments yet</TableCell>
                </TableRow>
              )}
              {(enrollData?.enrollments ?? []).map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium capitalize">{e.entityType} #{e.entityId}</TableCell>
                  <TableCell>Step {e.currentStep}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[e.status] ?? "bg-slate-100 text-slate-700"}`}>
                      {e.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(e.enrolledAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {e.nextSendAt ? new Date(e.nextSendAt).toLocaleString() : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {e.status === "active" && (
                      <Button variant="ghost" size="sm" className="text-destructive h-7"
                        onClick={() => { if (confirm("Stop this enrollment?")) stopEnrollMutation.mutate({ id: e.id, reason: "manual_stop" }); }}>
                        <StopCircle className="h-3.5 w-3.5 mr-1" /> Stop
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {(enrollData?.total ?? 0) > 20 && (
            <div className="flex justify-center gap-2 pt-3">
              <Button variant="outline" size="sm" disabled={enrollPage <= 1} onClick={() => setEnrollPage(p => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={enrollPage * 20 >= (enrollData?.total ?? 0)} onClick={() => setEnrollPage(p => p + 1)}>Next</Button>
            </div>
          )}
        </TabsContent>

        {/* Send log tab */}
        <TabsContent value="log" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sent At</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(logData?.logs ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No sends yet</TableCell>
                </TableRow>
              )}
              {(logData?.logs ?? []).map(l => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs text-muted-foreground">{new Date(l.sentAt).toLocaleString()}</TableCell>
                  <TableCell className="flex items-center gap-1 capitalize">{CHANNEL_ICONS[l.channelType]}{l.channelType}</TableCell>
                  <TableCell className="text-sm">{l.subjectUsed ?? "—"}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{l.variant}</Badge></TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${l.status === "sent" ? "bg-green-100 text-green-800" : l.status === "failed" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"}`}>
                      {l.status}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {(logData?.total ?? 0) > 20 && (
            <div className="flex justify-center gap-2 pt-3">
              <Button variant="outline" size="sm" disabled={logPage <= 1} onClick={() => setLogPage(p => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={logPage * 20 >= (logData?.total ?? 0)} onClick={() => setLogPage(p => p + 1)}>Next</Button>
            </div>
          )}
        </TabsContent>

        {/* Analytics tab */}
        <TabsContent value="analytics" className="pt-3">
          {!analyticsData ? (
            <div className="text-center py-12 text-muted-foreground">Loading analytics...</div>
          ) : analyticsData.steps.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg">
              <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p>No steps or sends yet. Analytics will appear once the campaign has sent messages.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Campaign totals */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: "Total Sent", value: analyticsData.totals.totalSent, icon: <Send className="h-4 w-4" />, color: "" },
                  { label: "Total Opened", value: analyticsData.totals.totalOpened, icon: <Mail className="h-4 w-4" />, color: "text-blue-600" },
                  { label: "Total Clicked", value: analyticsData.totals.totalClicked, icon: <ArrowRight className="h-4 w-4" />, color: "text-green-600" },
                  { label: "Unsubscribed", value: analyticsData.totals.totalUnsub, icon: <StopCircle className="h-4 w-4" />, color: "text-red-600" },
                ].map(stat => (
                  <Card key={stat.label}>
                    <CardContent className="pt-4 pb-3">
                      <div className={`flex items-center gap-2 text-muted-foreground text-xs mb-1 ${stat.color}`}>{stat.icon}{stat.label}</div>
                      <div className="text-2xl font-bold">{stat.value.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {/* Per-step breakdown */}
              <div className="space-y-3">
                {analyticsData.steps.map((step, idx) => (
                  <Card key={step.stepId}>
                    <CardHeader className="pb-2 pt-3 px-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono bg-muted rounded px-1.5 py-0.5">Step {idx + 1}</span>
                          {CHANNEL_ICONS[step.channelType as keyof typeof CHANNEL_ICONS]}
                          <span className="font-medium text-sm">{step.stepName || `Step ${idx + 1}`}</span>
                          {step.delayDays > 0 && <span className="text-xs text-muted-foreground flex items-center gap-0.5"><Clock className="h-3 w-3" />+{step.delayDays}d</span>}
                        </div>
                        <span className="text-xs text-muted-foreground">{step.totalSent.toLocaleString()} sent · {step.totalFailed} failed</span>
                      </div>
                    </CardHeader>
                    <CardContent className="px-4 pb-3">
                      <div className="grid grid-cols-3 gap-4">
                        {[
                          { label: "Open Rate", value: step.openRate, barColor: "bg-blue-500" },
                          { label: "Click Rate", value: step.clickRate, barColor: "bg-green-500" },
                          { label: "Unsub Rate", value: step.unsubRate, barColor: step.unsubRate > 2 ? "bg-red-500" : "bg-slate-400" },
                        ].map(m => (
                          <div key={m.label}>
                            <div className="flex justify-between items-baseline mb-1">
                              <span className="text-xs text-muted-foreground">{m.label}</span>
                              <span className="text-sm font-semibold">{m.value.toFixed(1)}%</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-1.5">
                              <div className={`${m.barColor} rounded-full h-1.5 transition-all`} style={{ width: `${Math.min(m.value, 100)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      {step.abSplit && (
                        <div className="mt-3 pt-3 border-t">
                          <div className="text-xs font-medium text-muted-foreground mb-2">A/B Split Performance</div>
                          <div className="grid grid-cols-2 gap-3">
                            {(["aVariant", "bVariant"] as const).map((v, vi) => {
                              const variant = step.abSplit![v];
                              return (
                                <div key={v} className="bg-muted/50 rounded p-2">
                                  <div className="flex items-center gap-1 mb-1">
                                    <Badge variant="outline" className="text-xs h-4">{vi === 0 ? "A" : "B"}</Badge>
                                    <span className="text-xs text-muted-foreground truncate">{variant.subject ?? "(no subject)"}</span>
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {variant.sent} sent · {variant.opened} opened · {variant.clicked} clicked
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Step dialog */}
      <Dialog open={showStepDialog} onOpenChange={setShowStepDialog}>
        <StepDialog
          campaignId={campaignId}
          step={editStep}
          nextOrder={steps.length + 1}
          onClose={() => { setShowStepDialog(false); setEditStep(undefined); }}
        />
      </Dialog>
    </div>
  );
}

// ─── Campaign Form Dialog ─────────────────────────────────────────────────────

type CampaignForm = {
  id?: number;
  name: string;
  description: string;
  triggerType: string;
  stopOnReply: boolean;
  stopOnConversion: boolean;
};

function CampaignFormDialog({
  campaign,
  onClose,
}: {
  campaign?: Campaign;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState<CampaignForm>({
    id: campaign?.id,
    name: campaign?.name ?? "",
    description: campaign?.description ?? "",
    triggerType: campaign?.triggerType ?? "manual_enroll",
    stopOnReply: campaign?.stopOnReply ?? true,
    stopOnConversion: campaign?.stopOnConversion ?? true,
  });
  const set = (k: keyof CampaignForm, v: unknown) => setForm(prev => ({ ...prev, [k]: v }));

  const createMutation = trpc.drip.createCampaign.useMutation({
    onSuccess: () => { toast.success("Campaign created"); utils.drip.listCampaigns.invalidate(); utils.drip.getStats.invalidate(); onClose(); },
    onError: (e) => toast.error(e.message),
  });
  const updateMutation = trpc.drip.updateCampaign.useMutation({
    onSuccess: () => { toast.success("Campaign updated"); utils.drip.listCampaigns.invalidate(); onClose(); },
    onError: (e) => toast.error(e.message),
  });

  const save = () => {
    const payload = {
      name: form.name,
      description: form.description || null,
      triggerType: form.triggerType as CampaignForm["triggerType"] & ("deal_stage_change" | "loan_funded" | "loan_maturity_alert" | "manual_enroll" | "contact_tag_added"),
      stopOnReply: form.stopOnReply,
      stopOnConversion: form.stopOnConversion,
    };
    if (form.id) {
      updateMutation.mutate({ id: form.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>{campaign ? "Edit Campaign" : "New Drip Campaign"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4 pt-2">
        <div>
          <Label>Campaign Name *</Label>
          <Input value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Post-Application Follow-up" />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea value={form.description} onChange={e => set("description", e.target.value)}
            rows={2} placeholder="Optional — describe the campaign goal" />
        </div>
        <div>
          <Label>Trigger *</Label>
          <Select value={form.triggerType} onValueChange={v => set("triggerType", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(TRIGGER_LABELS).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-6">
          <div className="flex items-center gap-2">
            <Checkbox id="stopOnReply" checked={form.stopOnReply}
              onCheckedChange={v => set("stopOnReply", !!v)} />
            <Label htmlFor="stopOnReply" className="cursor-pointer">Stop on reply</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="stopOnConversion" checked={form.stopOnConversion}
              onCheckedChange={v => set("stopOnConversion", !!v)} />
            <Label htmlFor="stopOnConversion" className="cursor-pointer">Stop on conversion</Label>
          </div>
        </div>
      </div>
      <DialogFooter className="gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={isPending || !form.name}>
          {campaign ? "Save Changes" : "Create Campaign"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DripCampaigns() {
  const utils = trpc.useUtils();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editCampaign, setEditCampaign] = useState<Campaign | undefined>(undefined);
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = trpc.drip.listCampaigns.useQuery({
    status: statusFilter !== "all" ? (statusFilter as "draft" | "active" | "paused" | "archived") : undefined,
    page,
    pageSize: 20,
  });

  const deleteMutation = trpc.drip.deleteCampaign.useMutation({
    onSuccess: () => { toast.success("Campaign archived"); utils.drip.listCampaigns.invalidate(); utils.drip.getStats.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const setStatusMutation = trpc.drip.setCampaignStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); utils.drip.listCampaigns.invalidate(); utils.drip.getStats.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const totalPages = data ? Math.ceil(data.total / 20) : 1;

  if (selectedCampaignId !== null) {
  if (isLoading) return <PageSkeleton variant="cards" />;
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <CampaignDetail campaignId={selectedCampaignId} onBack={() => setSelectedCampaignId(null)} />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Zap className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Drip Campaign Builder</h1>
            <p className="text-sm text-muted-foreground">
              Multi-step automated sequences with A/B subject lines and stop-on-reply logic
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
          <Button size="sm" onClick={() => { setEditCampaign(undefined); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-1" /> New Campaign
          </Button>
        </div>
      </div>

      {/* Stats */}
      <StatsHeader />

      {/* Filters */}
      <div className="flex gap-2 items-center">
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{data?.total ?? 0} campaign{(data?.total ?? 0) !== 1 ? "s" : ""}</span>
      </div>

      {/* Campaign list */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading campaigns...</div>
      ) : (data?.campaigns ?? []).length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-lg text-muted-foreground">
          <Zap className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No campaigns yet</p>
          <p className="text-sm">Create your first drip campaign to start automating borrower outreach.</p>
          <Button className="mt-4" onClick={() => { setEditCampaign(undefined); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-1" /> New Campaign
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {(data?.campaigns ?? []).map(c => (
            <div key={c.id}
              className="flex items-center gap-4 p-4 rounded-md border bg-card hover:bg-accent/30 cursor-pointer transition-colors"
              onClick={() => setSelectedCampaignId(c.id)}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold truncate">{c.name}</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[c.status]}`}>
                    {c.status}
                  </span>
                </div>
                <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Zap className="h-3 w-3" />{TRIGGER_LABELS[c.triggerType] ?? c.triggerType}</span>
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{c.stepCount} step{c.stepCount !== 1 ? "s" : ""}</span>
                  {c.stopOnReply && <span className="flex items-center gap-1"><StopCircle className="h-3 w-3" />Stop on reply</span>}
                </div>
              </div>
              <div className="flex gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                {c.status === "draft" && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600"
                    title="Activate"
                    onClick={() => setStatusMutation.mutate({ id: c.id, status: "active" })}>
                    <Play className="h-4 w-4" />
                  </Button>
                )}
                {c.status === "active" && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600"
                    title="Pause"
                    onClick={() => setStatusMutation.mutate({ id: c.id, status: "paused" })}>
                    <Pause className="h-4 w-4" />
                  </Button>
                )}
                {c.status === "paused" && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600"
                    title="Resume"
                    onClick={() => setStatusMutation.mutate({ id: c.id, status: "active" })}>
                    <Play className="h-4 w-4" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8"
                  title="Edit"
                  onClick={() => { setEditCampaign(c as Campaign); setShowForm(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                {c.status !== "archived" && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                    title="Archive"
                    onClick={() => { if (confirm("Archive this campaign?")) deleteMutation.mutate({ id: c.id }); }}>
                    <Archive className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span className="text-sm text-muted-foreground self-center">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}

      {/* Campaign form dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <CampaignFormDialog
          campaign={editCampaign}
          onClose={() => { setShowForm(false); setEditCampaign(undefined); }}
        />
      </Dialog>
    </div>
  );
}
