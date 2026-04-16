import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Gavel, Plus, ChevronRight, AlertTriangle, CheckCircle2,
  Clock, ArrowRight, DollarSign, Scale, FileText, Building2,
  RefreshCw, ExternalLink, History, MessageSquare, Send, Download,
  UserCheck, Timer, ShieldAlert, StickyNote, Trash2,
} from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Stage Config ─────────────────────────────────────────────────────────────

const STAGE_CONFIG: Record<string, { label: string; color: string }> = {
  notice_of_default: { label: "Notice of Default", color: "bg-yellow-100 text-yellow-800" },
  demand_letter: { label: "Demand Letter", color: "bg-orange-100 text-orange-800" },
  legal_filing: { label: "Legal Filing", color: "bg-blue-100 text-blue-800" },
  court_proceedings: { label: "Court Proceedings", color: "bg-purple-100 text-purple-800" },
  sale_scheduled: { label: "Sale Scheduled", color: "bg-red-100 text-red-800" },
  sold: { label: "Sold", color: "bg-gray-100 text-gray-700" },
  redeemed: { label: "Redeemed", color: "bg-green-100 text-green-800" },
  dismissed: { label: "Dismissed", color: "bg-gray-100 text-gray-600" },
};

const STAGE_PROGRESSION = [
  "notice_of_default",
  "demand_letter",
  "legal_filing",
  "court_proceedings",
  "sale_scheduled",
  "sold",
];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PowerOfSalePage() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [stageFilter, setStageFilter] = useState<string>("all");

  const { data: summary } = (trpc as any).pos.summary.useQuery();
  const [showSlaPreview, setShowSlaPreview] = useState(false);
  const [showSlaConfig, setShowSlaConfig] = useState(false);
  const [slaConfigDraft, setSlaConfigDraft] = useState<Record<string, number>>({});
  const { data: slaConfigData, refetch: refetchSlaConfig } = (trpc as any).pos.getSlaConfig.useQuery();
  const updateSlaConfigMut = (trpc as any).pos.updateSlaConfig.useMutation({
    onSuccess: () => { toast.success("SLA thresholds saved"); void refetchSlaConfig(); },
    onError: (e: any) => toast.error(e.message),
  });
  useEffect(() => { if (slaConfigData) setSlaConfigDraft(slaConfigData); }, [slaConfigData]);
  // Feature AV: Escalation config
  const { data: escalationConfig, refetch: refetchEscalation } = (trpc as any).pos.getEscalationConfig.useQuery();
  const [escalationDraft, setEscalationDraft] = useState({ branchManagerEmail: "", escalationMultiplier: 2.0, enabled: true });
  useEffect(() => {
    if (escalationConfig) {
      setEscalationDraft({
        branchManagerEmail: escalationConfig.branchManagerEmail ?? "",
        escalationMultiplier: escalationConfig.escalationMultiplier,
        enabled: escalationConfig.enabled,
      });
    }
  }, [escalationConfig]);
  const upsertEscalationMut = (trpc as any).pos.upsertEscalationConfig.useMutation({
    onSuccess: () => { toast.success("Escalation config saved"); void refetchEscalation(); },
    onError: (e: any) => toast.error(e.message),
  });
  const { data: slaPreview, isFetching: slaFetching, refetch: refetchSla } = (trpc as any).pos.slaPreviewOverdue.useQuery(
    undefined,
    { enabled: showSlaPreview }
  );
  const { data: cases = [], isLoading, refetch } = (trpc as any).pos.list.useQuery({
    stage: stageFilter !== "all" ? (stageFilter as never) : undefined,
  });
  const { data: heatmapData } = (trpc as any).pos.stageDurationHeatmap.useQuery();

  // Feature AM: Bulk Close
  const [selectedCaseIds, setSelectedCaseIds] = useState<Set<number>>(new Set());
  const [showBulkCloseDialog, setShowBulkCloseDialog] = useState(false);
  const [bulkCloseOutcome, setBulkCloseOutcome] = useState<"sold" | "redeemed" | "dismissed">("sold");
  const bulkCloseMut = (trpc as any).pos.bulkClose.useMutation({
    onSuccess: (res: any) => {
      toast.success(res.message);
      setSelectedCaseIds(new Set());
      setShowBulkCloseDialog(false);
      void refetch();
    },
    onError: (e: any) => toast.error(e.message),
  });
  // Feature AU: Bulk Stage Advance
  const [showBulkAdvanceDialog, setShowBulkAdvanceDialog] = useState(false);
  const [bulkAdvanceStage, setBulkAdvanceStage] = useState<string>("demand_letter");
  const bulkAdvanceMut = (trpc as any).pos.bulkStageAdvance.useMutation({
    onSuccess: (res: any) => {
      toast.success(res.message ?? `${res.advanced?.length ?? 0} case(s) advanced`);
      setSelectedCaseIds(new Set());
      setShowBulkAdvanceDialog(false);
      void refetch();
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Feature AS: Bulk Reassign
  const [showBulkReassignDialog, setShowBulkReassignDialog] = useState(false);
  const [bulkReassignUserId, setBulkReassignUserId] = useState("");
  const { data: teamMembers = [] } = (trpc as any).pos.listTeamMembers.useQuery();
  const bulkReassignMut = (trpc as any).pos.bulkReassign.useMutation({
    onSuccess: (res: any) => {
      toast.success(res.message);
      setSelectedCaseIds(new Set());
      setShowBulkReassignDialog(false);
      setBulkReassignUserId("");
      void refetch();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleCaseSelect = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCaseIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleAllCases = () => {
    if (selectedCaseIds.size === cases.length) setSelectedCaseIds(new Set());
    else setSelectedCaseIds(new Set(cases.map((c: any) => c.id)));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold flex items-center gap-2">
            <Gavel className="w-5 h-5 text-primary" />
            Power of Sale / Foreclosure
          </h2>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground">
            Manage enforcement actions across your loan portfolio
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Open Case
        </Button>
      </div>

      {/* Summary Stats */}
      {summary && (
        <div className="grid grid-cols-5 gap-3">
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Cases</p>
            <p className="text-2xl font-bold mt-0.5">{summary.total}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Active</p>
            <p className="text-2xl font-bold mt-0.5 text-orange-600">{summary.active}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Sold</p>
            <p className="text-2xl font-bold mt-0.5 text-gray-700">{summary.sold}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Redeemed</p>
            <p className="text-2xl font-bold mt-0.5 text-green-600">{summary.redeemed}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Recovered</p>
            <p className="text-lg font-bold mt-0.5 text-blue-600">
              ${summary.totalRecovered.toLocaleString("en-US", { minimumFractionDigits: 0 })}
            </p>
          </Card>
        </div>
      )}

      {/* SLA Threshold Configuration Panel */}
      <div className="border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-blue-50 border-b">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-semibold text-blue-800">SLA Threshold Configuration</span>
            <Badge className="bg-blue-100 text-blue-800 text-xs">Per-Tenant</Badge>
          </div>
          <Button size="sm" variant={showSlaConfig ? "default" : "outline"} className="h-7 text-xs" onClick={() => setShowSlaConfig(v => !v)}>
            {showSlaConfig ? "Hide Settings" : "Configure Thresholds"}
          </Button>
        </div>
        {showSlaConfig && (
          <div className="p-4 space-y-4">
            <p className="text-xs text-muted-foreground">Set the maximum number of days a case can remain in each stage before it is flagged as overdue in the nightly SLA digest. Changes apply to all cases in your tenant.</p>
            {(() => {
              // Compute per-stage overdue counts from the SLA preview data
              const stageOverdue: Record<string, number> = {};
              if (slaPreview?.cases) {
                for (const c of slaPreview.cases as Array<{ stage: string; daysOverdue: number }>) {
                  stageOverdue[c.stage] = (stageOverdue[c.stage] ?? 0) + 1;
                }
              }
              return (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(slaConfigDraft).map(([stage, days]) => {
                    const overdueCount = stageOverdue[stage] ?? 0;
                    const rowColor =
                      overdueCount === 0
                        ? "bg-green-50 border-green-200"
                        : overdueCount <= 2
                        ? "bg-amber-50 border-amber-200"
                        : "bg-red-50 border-red-200";
                    const labelColor =
                      overdueCount === 0
                        ? "text-green-700"
                        : overdueCount <= 2
                        ? "text-amber-700"
                        : "text-red-700";
                    const badge =
                      overdueCount === 0 ? null : (
                        <span className={`ml-1 text-[10px] font-semibold px-1 py-0.5 rounded ${overdueCount <= 2 ? "bg-amber-200 text-amber-800" : "bg-red-200 text-red-800"}`}>
                          {overdueCount} overdue
                        </span>
                      );
                    return (
                      <div key={stage} className={`space-y-1 border rounded p-2 ${rowColor}`}>
                        <Label className={`text-xs font-medium capitalize flex items-center flex-wrap gap-1 ${labelColor}`}>
                          {stage.replace(/_/g, " ")}{badge}
                        </Label>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={1}
                            max={365}
                            value={days}
                            onChange={e => setSlaConfigDraft(d => ({ ...d, [stage]: Math.max(1, Math.min(365, parseInt(e.target.value) || 1)) }))}
                            className="h-8 text-sm w-20"
                          />
                          <span className="text-xs text-muted-foreground">days</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
            <div className="flex items-center gap-2 pt-2">
              <Button size="sm" onClick={() => updateSlaConfigMut.mutate(slaConfigDraft)} disabled={updateSlaConfigMut.isPending}>
                {updateSlaConfigMut.isPending ? "Saving…" : "Save Thresholds"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { if (slaConfigData) setSlaConfigDraft(slaConfigData); }}>
                Reset to Saved
              </Button>
            </div>
            {/* Feature AV: Escalation Threshold Row */}
            <div className="border-t pt-4 mt-2">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-semibold text-red-700">Escalation Threshold (Branch Manager CC)</span>
                <Badge className="bg-red-100 text-red-800 text-xs">Feature AV</Badge>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                When a case has been in a stage for longer than <strong>Primary SLA × Multiplier</strong> days, a CC email is sent to the branch manager. Default multiplier is 2×.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Branch Manager Email</Label>
                  <Input
                    type="email"
                    placeholder="manager@lender.com"
                    value={escalationDraft.branchManagerEmail}
                    onChange={e => setEscalationDraft(d => ({ ...d, branchManagerEmail: e.target.value }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Escalation Multiplier</Label>
                  <Input
                    type="number"
                    min={1.0}
                    max={10.0}
                    step={0.5}
                    value={escalationDraft.escalationMultiplier}
                    onChange={e => setEscalationDraft(d => ({ ...d, escalationMultiplier: parseFloat(e.target.value) || 2.0 }))}
                    className="h-8 text-sm w-24"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Enabled</Label>
                  <div className="flex items-center gap-2 h-8">
                    <input
                      type="checkbox"
                      checked={escalationDraft.enabled}
                      onChange={e => setEscalationDraft(d => ({ ...d, enabled: e.target.checked }))}
                      className="w-4 h-4"
                    />
                    <span className="text-xs text-muted-foreground">Send escalation emails</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-3">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => upsertEscalationMut.mutate({
                    branchManagerEmail: escalationDraft.branchManagerEmail || null,
                    escalationMultiplier: escalationDraft.escalationMultiplier,
                    enabled: escalationDraft.enabled,
                  })}
                  disabled={upsertEscalationMut.isPending}
                >
                  {upsertEscalationMut.isPending ? "Saving…" : "Save Escalation Config"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SLA Digest Preview Panel */}
      <div className="border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-amber-50 border-b">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-800">SLA Digest Dry-Run Preview</span>
            {slaPreview && (
              <Badge className="bg-amber-100 text-amber-800 text-xs">
                {slaPreview.overdueCount} overdue
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {showSlaPreview && (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => refetchSla()} disabled={slaFetching}>
                <RefreshCw className={`w-3 h-3 mr-1 ${slaFetching ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            )}
            <Button size="sm" variant={showSlaPreview ? "default" : "outline"} className="h-7 text-xs" onClick={() => setShowSlaPreview(v => !v)}>
              {showSlaPreview ? "Hide Preview" : "Run Dry-Run Preview"}
            </Button>
          </div>
        </div>
        {showSlaPreview && (
          <div className="p-4">
            {slaFetching && <p className="text-sm text-muted-foreground text-center py-4">Scanning cases…</p>}
            {!slaFetching && slaPreview && (
              <>
                <p className="text-xs text-muted-foreground mb-3 italic">{slaPreview.previewNote}</p>
                {slaPreview.overdueCount === 0 ? (
                  <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded-lg px-4 py-3">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="text-sm font-medium">No overdue cases — all cases are within SLA.</span>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Case</TableHead>
                        <TableHead className="text-xs">Borrower</TableHead>
                        <TableHead className="text-xs">Stage</TableHead>
                        <TableHead className="text-xs">Days in Stage</TableHead>
                        <TableHead className="text-xs">SLA Limit</TableHead>
                        <TableHead className="text-xs">Days Overdue</TableHead>
                        <TableHead className="text-xs">Assigned To</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(slaPreview.cases as Array<{ id: number; loanNumber: string; borrowerName: string; stage: string; daysInStage: number; slaDays: number; daysOverdue: number; assignedToName: string | null }>).map(c => (
                        <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedId(c.id)}>
                          <TableCell className="font-mono text-xs">{c.loanNumber || `POS-${c.id}`}</TableCell>
                          <TableCell className="text-xs">{c.borrowerName || "—"}</TableCell>
                          <TableCell>
                            <Badge className={`text-xs ${STAGE_CONFIG[c.stage]?.color ?? "bg-gray-100 text-gray-700"}`}>
                              {STAGE_CONFIG[c.stage]?.label ?? c.stage}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-center">{c.daysInStage}d</TableCell>
                          <TableCell className="text-xs text-center">{c.slaDays}d</TableCell>
                          <TableCell><Badge className="bg-red-100 text-red-700 text-xs">+{c.daysOverdue}d</Badge></TableCell>
                          <TableCell className="text-xs text-muted-foreground">{c.assignedToName || "Unassigned"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Stage Duration Heatmap */}
      {heatmapData && heatmapData.rows.some((r: any) => r.caseCount > 0) && (
        <div className="border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-purple-50 border-b">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-purple-600" />
              <span className="text-sm font-semibold text-purple-800">Stage Duration Heatmap</span>
              <Badge className="bg-purple-100 text-purple-800 text-xs">Active Cases Only</Badge>
            </div>
            {heatmapData.bottleneck && (
              <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded">
                <AlertTriangle className="w-3 h-3" />
                Bottleneck: <span className="font-semibold">{STAGE_CONFIG[heatmapData.bottleneck]?.label ?? heatmapData.bottleneck}</span>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-2 font-medium text-muted-foreground">Stage</th>
                  <th className="text-center px-3 py-2 font-medium text-muted-foreground">Cases</th>
                  <th className="text-center px-3 py-2 font-medium text-muted-foreground">Avg Days</th>
                  <th className="text-center px-3 py-2 font-medium text-muted-foreground">Min</th>
                  <th className="text-center px-3 py-2 font-medium text-muted-foreground">Max</th>
                  <th className="px-4 py-2 font-medium text-muted-foreground">Heat</th>
                </tr>
              </thead>
              <tbody>
                {heatmapData.rows.map((row: any) => {
                  const heatColors = ["", "bg-green-50 text-green-700", "bg-amber-50 text-amber-700", "bg-red-50 text-red-700"];
                  const heatLabels = ["", "Low", "Medium", "High"];
                  const isBottleneck = row.stage === heatmapData.bottleneck;
                  return (
                    <tr key={row.stage} className={`border-b last:border-0 ${isBottleneck ? "bg-amber-50/60" : "hover:bg-muted/20"}`}>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <Badge className={`text-xs ${STAGE_CONFIG[row.stage]?.color ?? "bg-gray-100 text-gray-700"}`}>
                            {STAGE_CONFIG[row.stage]?.label ?? row.stage}
                          </Badge>
                          {isBottleneck && <AlertTriangle className="w-3 h-3 text-amber-500" />}
                        </div>
                      </td>
                      <td className="text-center px-3 py-2 font-semibold">{row.caseCount}</td>
                      <td className="text-center px-3 py-2 font-semibold">{row.avgDays > 0 ? `${row.avgDays}d` : "—"}</td>
                      <td className="text-center px-3 py-2 text-muted-foreground">{row.minDays > 0 ? `${row.minDays}d` : "—"}</td>
                      <td className="text-center px-3 py-2 text-muted-foreground">{row.maxDays > 0 ? `${row.maxDays}d` : "—"}</td>
                      <td className="px-4 py-2">
                        {row.heatLevel > 0 ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${heatColors[row.heatLevel]}`}>
                            {heatLabels[row.heatLevel]}
                          </span>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 bg-muted/20 text-xs text-muted-foreground">
            Heat levels: <span className="text-green-700 font-medium">Low</span> ≤7d &nbsp;·&nbsp; <span className="text-amber-700 font-medium">Medium</span> 8–21d &nbsp;·&nbsp; <span className="text-red-700 font-medium">High</span> &gt;21d
          </div>
        </div>
      )}

      {/* Feature AM: Bulk Close Toolbar */}
      {selectedCaseIds.size > 0 && (
        <div className="flex items-center gap-3 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
          <span className="text-sm font-medium text-blue-800">{selectedCaseIds.size} case{selectedCaseIds.size !== 1 ? "s" : ""} selected</span>
          <Button size="sm" variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-100" onClick={() => setShowBulkCloseDialog(true)}>
            Close Selected
          </Button>
          <Button size="sm" variant="outline" className="border-green-300 text-green-700 hover:bg-green-50" onClick={() => setShowBulkAdvanceDialog(true)}>
            Advance Stage
          </Button>
          <Button size="sm" variant="outline" className="border-indigo-300 text-indigo-700 hover:bg-indigo-50" onClick={() => setShowBulkReassignDialog(true)}>
            Reassign Selected
          </Button>
          <Button size="sm" variant="ghost" className="text-blue-600" onClick={() => setSelectedCaseIds(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {/* Filter + Export */}
      <div className="flex items-center gap-3 flex-wrap">
        <Label className="text-sm">Filter by Stage:</Label>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {Object.entries(STAGE_CONFIG).map(([key, cfg]) => (
              <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto flex items-center gap-1.5"
          onClick={() => {
            const stageParam = stageFilter !== "all" ? stageFilter : undefined;
            (trpc as any).pos.exportCasesCsv.query({ stageFilter: stageParam }).then(({ csv, filename }) => {
              const blob = new Blob([csv], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = filename;
              a.click();
              URL.revokeObjectURL(url);
              toast.success("CSV exported");
            }).catch(() => toast.error("Export failed"));
          }}
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </Button>
      </div>

      {/* Cases Table */}
      {isLoading && <p className="text-sm text-muted-foreground text-center py-8">Loading…</p>}
      {!isLoading && cases.length === 0 && (
        <div className="text-center py-12 border rounded-lg text-muted-foreground">
          <Gavel className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No enforcement cases found</p>
          <p className="text-sm mt-1">Open a case when a borrower is in default and enforcement is required.</p>
        </div>
      )}

      {cases.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300"
                    checked={selectedCaseIds.size === cases.length && cases.length > 0}
                    onChange={toggleAllCases}
                    title="Select all"
                  />
                </TableHead>
                <TableHead>Case ID</TableHead>
                <TableHead>Loan ID</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Jurisdiction</TableHead>
                <TableHead>Redemption Deadline</TableHead>
                <TableHead>Outstanding</TableHead>
                <TableHead>Law Firm</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cases.map((c: any) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedId(c.id)}
                >
                  <TableCell onClick={e => e.stopPropagation()} className="w-8">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300"
                      checked={selectedCaseIds.has(c.id)}
                      onChange={() => {}}
                      onClick={e => toggleCaseSelect(c.id, e)}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs">POS-{c.id.toString().padStart(4, "0")}</TableCell>
                  <TableCell className="text-sm">#{c.loanId}</TableCell>
                  <TableCell className="text-xs capitalize text-muted-foreground">
                    {c.caseType.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-xs ${STAGE_CONFIG[c.stage]?.color ?? "bg-gray-100 text-gray-700"}`}>
                      {STAGE_CONFIG[c.stage]?.label ?? c.stage}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.jurisdiction} {c.province ?? c.state ?? ""}
                  </TableCell>
                  <TableCell className="text-xs">
                    {c.redemptionDeadline ? (
                      <span className={new Date(c.redemptionDeadline) < new Date() ? "text-red-600 font-medium" : ""}>
                        {c.redemptionDeadline}
                      </span>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {c.totalOutstanding
                      ? `$${parseFloat(String(c.totalOutstanding)).toLocaleString("en-US", { minimumFractionDigits: 0 })}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.lawFirm ?? c.assignedLawyerName ?? "—"}
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialogs */}
      {showCreate && (
        <CreateCaseDialog
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); refetch(); }}
        />
      )}
      {selectedId !== null && (
        <CaseDetailDialog
          id={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdate={() => refetch()}
        />
      )}

      {/* Feature AU: Bulk Stage Advance Dialog */}
      {showBulkAdvanceDialog && (
        <Dialog open onOpenChange={open => !open && setShowBulkAdvanceDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Advance Stage for {selectedCaseIds.size} Case{selectedCaseIds.size !== 1 ? "s" : ""}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Select the target stage. Cases already at or past this stage will be skipped.</p>
              <div className="space-y-1.5">
                <Label>Target Stage</Label>
                <Select value={bulkAdvanceStage} onValueChange={setBulkAdvanceStage}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STAGE_CONFIG).map(([key, cfg]) => (
                      <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkAdvanceDialog(false)}>Cancel</Button>
              <Button
                onClick={() => bulkAdvanceMut.mutate({ caseIds: Array.from(selectedCaseIds), targetStage: bulkAdvanceStage as any })}
                disabled={bulkAdvanceMut.isPending}
              >
                {bulkAdvanceMut.isPending ? "Advancing…" : "Confirm Advance"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Feature AS: Bulk Reassign Dialog */}
      {showBulkReassignDialog && (
        <Dialog open onOpenChange={open => !open && setShowBulkReassignDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Reassign {selectedCaseIds.size} Case{selectedCaseIds.size !== 1 ? "s" : ""}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Select the officer to reassign all selected cases to.</p>
              <div className="space-y-1.5">
                <Label>Assign To</Label>
                <Select value={bulkReassignUserId} onValueChange={setBulkReassignUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select officer…" />
                  </SelectTrigger>
                  <SelectContent>
                    {(teamMembers as any[]).map((m: any) => (
                      <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkReassignDialog(false)}>Cancel</Button>
              <Button
                onClick={() => bulkReassignMut.mutate({ caseIds: Array.from(selectedCaseIds), assignToUserId: Number(bulkReassignUserId) })}
                disabled={bulkReassignMut.isPending || !bulkReassignUserId}
              >
                {bulkReassignMut.isPending ? "Reassigning…" : "Confirm Reassign"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Feature AM: Bulk Close Dialog */}
      {showBulkCloseDialog && (
        <Dialog open onOpenChange={open => !open && setShowBulkCloseDialog(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Close {selectedCaseIds.size} Case{selectedCaseIds.size !== 1 ? "s" : ""}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">Select the outcome for all selected cases. Already-closed cases will be skipped automatically.</p>
              <div className="space-y-1.5">
                <Label>Outcome</Label>
                <Select value={bulkCloseOutcome} onValueChange={v => setBulkCloseOutcome(v as typeof bulkCloseOutcome)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sold">Sold</SelectItem>
                    <SelectItem value="redeemed">Redeemed</SelectItem>
                    <SelectItem value="dismissed">Dismissed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkCloseDialog(false)}>Cancel</Button>
              <Button
                onClick={() => bulkCloseMut.mutate({ caseIds: Array.from(selectedCaseIds), outcome: bulkCloseOutcome })}
                disabled={bulkCloseMut.isPending}
              >
                {bulkCloseMut.isPending ? "Closing…" : "Confirm Close"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ─── Create Case Dialog ───────────────────────────────────────────────────────

function CreateCaseDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({
    loanId: "",
    caseType: "power_of_sale" as "power_of_sale" | "foreclosure" | "deed_in_lieu",
    jurisdiction: "CA" as "CA" | "US",
    province: "Ontario",
    state: "",
    noticeOfDefaultDate: new Date().toISOString().split("T")[0],
    redemptionPeriodDays: "35",
    assignedLawyerName: "",
    assignedLawyerEmail: "",
    lawFirm: "",
    totalOutstanding: "",
    estimatedRecovery: "",
    notes: "",
  });

  const jurisdictionQuery = (trpc as any).pos.getJurisdictionDefaults.useQuery(
    { jurisdiction: form.jurisdiction, province: form.province || undefined },
    { enabled: true }
  );

  // Auto-fill defaults when jurisdiction changes
  const defaults = jurisdictionQuery.data;

  const create = (trpc as any).pos.create.useMutation({
    onSuccess: () => { toast.success("POS/Foreclosure case opened"); onSuccess(); },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!form.loanId || isNaN(parseInt(form.loanId))) {
      toast.error("Enter a valid Loan ID");
      return;
    }
    create.mutate({
      loanId: parseInt(form.loanId),
      caseType: form.caseType,
      jurisdiction: form.jurisdiction,
      province: form.jurisdiction === "CA" ? form.province : undefined,
      state: form.jurisdiction === "US" ? form.state : undefined,
      noticeOfDefaultDate: form.noticeOfDefaultDate || undefined,
      redemptionPeriodDays: parseInt(form.redemptionPeriodDays) || 35,
      assignedLawyerName: form.assignedLawyerName || undefined,
      assignedLawyerEmail: form.assignedLawyerEmail || undefined,
      lawFirm: form.lawFirm || undefined,
      totalOutstanding: form.totalOutstanding ? parseFloat(form.totalOutstanding) : undefined,
      estimatedRecovery: form.estimatedRecovery ? parseFloat(form.estimatedRecovery) : undefined,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gavel className="w-4 h-4" /> Open Enforcement Case
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Loan ID *</Label>
              <Input
                type="number"
                placeholder="123"
                value={form.loanId}
                onChange={e => setForm(f => ({ ...f, loanId: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Case Type</Label>
              <Select value={form.caseType} onValueChange={v => setForm(f => ({ ...f, caseType: v as never }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="power_of_sale">Power of Sale</SelectItem>
                  <SelectItem value="foreclosure">Foreclosure</SelectItem>
                  <SelectItem value="deed_in_lieu">Deed in Lieu</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Jurisdiction</Label>
              <Select value={form.jurisdiction} onValueChange={v => setForm(f => ({ ...f, jurisdiction: v as never }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CA">Canada</SelectItem>
                  <SelectItem value="US">United States</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.jurisdiction === "CA" ? (
              <div className="space-y-1">
                <Label>Province</Label>
                <Select value={form.province} onValueChange={v => setForm(f => ({ ...f, province: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Ontario", "British Columbia", "Alberta", "Quebec", "Manitoba", "Saskatchewan", "Nova Scotia", "New Brunswick"].map(p => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>State</Label>
                <Input
                  placeholder="California"
                  value={form.state}
                  onChange={e => setForm(f => ({ ...f, state: e.target.value }))}
                />
              </div>
            )}
            <div className="space-y-1">
              <Label>Notice of Default Date</Label>
              <Input
                type="date"
                value={form.noticeOfDefaultDate}
                onChange={e => setForm(f => ({ ...f, noticeOfDefaultDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Redemption Period (days)</Label>
              <Input
                type="number"
                value={form.redemptionPeriodDays}
                onChange={e => setForm(f => ({ ...f, redemptionPeriodDays: e.target.value }))}
              />
              {defaults && (
                <p className="text-xs text-muted-foreground">
                  Jurisdiction default: {defaults.redemptionPeriodDays} days
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label>Law Firm</Label>
              <Input
                placeholder="Smith & Associates"
                value={form.lawFirm}
                onChange={e => setForm(f => ({ ...f, lawFirm: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Assigned Lawyer</Label>
              <Input
                placeholder="John Smith"
                value={form.assignedLawyerName}
                onChange={e => setForm(f => ({ ...f, assignedLawyerName: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Total Outstanding ($)</Label>
              <Input
                type="number"
                placeholder="450000"
                value={form.totalOutstanding}
                onChange={e => setForm(f => ({ ...f, totalOutstanding: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Estimated Recovery ($)</Label>
              <Input
                type="number"
                placeholder="400000"
                value={form.estimatedRecovery}
                onChange={e => setForm(f => ({ ...f, estimatedRecovery: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              placeholder="Reason for enforcement action…"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? "Opening…" : "Open Case"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Case Detail Dialog ───────────────────────────────────────────────────────

function CaseDetailDialog({
  id,
  onClose,
  onUpdate,
}: {
  id: number;
  onClose: () => void;
  onUpdate: () => void;
}) {
  const { data, isLoading, refetch } = (trpc as any).pos.get.useQuery({ id });
  const [showAdvance, setShowAdvance] = useState(false);
  const [showMilestone, setShowMilestone] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [officerNoteText, setOfficerNoteText] = useState("");
  const { data: auditLog, refetch: refetchAudit } = (trpc as any).pos.listAuditLog.useQuery({ caseId: id });
  const { data: officerNotes, refetch: refetchOfficerNotes } = (trpc as any).pos.listNotes.useQuery({ caseId: id });
  const { data: slaStatus } = (trpc as any).pos.getSlaStatus.useQuery({ caseId: id });
  const { data: teamMembers } = (trpc as any).pos.listTeamMembers.useQuery();
  const [selectedAssignee, setSelectedAssignee] = useState("");
  const addOfficerNote = (trpc as any).pos.addNote.useMutation({
    onSuccess: () => { setOfficerNoteText(""); refetchOfficerNotes(); toast.success("Note saved"); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteOfficerNote = (trpc as any).pos.deleteNote.useMutation({
    onSuccess: () => { refetchOfficerNotes(); toast.success("Note deleted"); },
    onError: (e: any) => toast.error(e.message),
  });
  const addNote = (trpc as any).pos.addAuditNote.useMutation({
    onSuccess: () => { setNoteText(""); refetchAudit(); toast.success("Note added"); },
    onError: (e: any) => toast.error(e.message),
  });
  const regenerate = (trpc as any).pos.regenerateDocument.useMutation({
    onSuccess: () => { toast.success("Document regenerated"); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const assignCase = (trpc as any).pos.assignCase.useMutation({
    onSuccess: (res: any) => {
      toast.success(res.isReassignment ? "Case reassigned" : "Case assigned");
      refetch(); refetchAudit(); onUpdate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return null;

  const currentStageIdx = STAGE_PROGRESSION.indexOf(data.stage);
  const isTerminal = ["sold", "redeemed", "dismissed"].includes(data.stage);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gavel className="w-4 h-4" />
            POS-{data.id.toString().padStart(4, "0")} — Loan #{data.loanId}
            <Badge className={`ml-2 text-xs ${STAGE_CONFIG[data.stage]?.color ?? "bg-gray-100 text-gray-700"}`}>
              {STAGE_CONFIG[data.stage]?.label ?? data.stage}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Stage Progress */}
          {!isTerminal && (
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {STAGE_PROGRESSION.map((stage, idx) => (
                <div key={stage} className="flex items-center gap-1 shrink-0">
                  <div className={`px-2 py-1 rounded text-xs font-medium ${
                    idx < currentStageIdx ? "bg-green-100 text-green-700" :
                    idx === currentStageIdx ? "bg-primary text-primary-foreground" :
                    "bg-muted text-muted-foreground"
                  }`}>
                    {STAGE_CONFIG[stage]?.label ?? stage}
                  </div>
                  {idx < STAGE_PROGRESSION.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-muted-foreground" />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Case Info */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Type</p>
              <p className="font-medium text-sm capitalize">{data.caseType.replace(/_/g, " ")}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Jurisdiction</p>
              <p className="font-medium text-sm">{data.jurisdiction} — {data.province ?? data.state ?? "—"}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Redemption Deadline</p>
              <p className={`font-medium text-sm ${data.redemptionDeadline && new Date(data.redemptionDeadline) < new Date() ? "text-red-600" : ""}`}>
                {data.redemptionDeadline ?? "—"}
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Total Outstanding</p>
              <p className="font-medium text-sm">
                {data.totalOutstanding ? `$${parseFloat(String(data.totalOutstanding)).toLocaleString()}` : "—"}
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Net Recovery</p>
              <p className="font-medium text-sm text-green-600">
                {data.netRecovery ? `$${parseFloat(String(data.netRecovery)).toLocaleString()}` : "—"}
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Law Firm</p>
              <p className="font-medium text-sm">{data.lawFirm ?? data.assignedLawyerName ?? "—"}</p>
            </div>
          </div>

          {/* Assignment & SLA */}
          <div className="border rounded-lg p-4 space-y-3">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              Assignment & SLA
              {slaStatus?.status === "overdue" && (
                <Badge className="ml-2 bg-red-100 text-red-700 text-xs">
                  <ShieldAlert className="w-3 h-3 mr-1" />
                  Overdue by {slaStatus.daysOverdue}d
                </Badge>
              )}
              {slaStatus?.status === "warning" && (
                <Badge className="ml-2 bg-yellow-100 text-yellow-700 text-xs">
                  <Timer className="w-3 h-3 mr-1" />
                  {slaStatus.daysRemaining}d remaining
                </Badge>
              )}
              {slaStatus?.status === "ok" && (
                <Badge className="ml-2 bg-green-100 text-green-700 text-xs">
                  On track
                </Badge>
              )}
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Assigned to</p>
                <Select
                  value={selectedAssignee || (data.assignedTo ? String(data.assignedTo) : "")}
                  onValueChange={setSelectedAssignee}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    {(teamMembers ?? []).map((m: any) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name ?? m.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                size="sm"
                className="mt-5"
                disabled={!selectedAssignee || assignCase.isPending}
                onClick={() => {
                  if (selectedAssignee) {
                    assignCase.mutate({ caseId: data.id, assigneeId: parseInt(selectedAssignee) });
                  }
                }}
              >
                {assignCase.isPending ? "Saving…" : "Assign"}
              </Button>
            </div>
            {slaStatus && (
              <p className="text-xs text-muted-foreground">
                Stage SLA: {slaStatus.slaLimitDays}d limit — {slaStatus.daysInStage}d elapsed
              </p>
            )}
          </div>

          {/* Auto-Generated Documents */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600" />
                Documents ({data.documents?.length ?? 0})
              </p>
              <Button
                size="sm" variant="outline"
                onClick={() => regenerate.mutate({ caseId: id, docType: "demand_letter" })}
                disabled={regenerate.isPending}
                className="gap-1 text-xs"
              >
                <RefreshCw className={`w-3 h-3 ${regenerate.isPending ? "animate-spin" : ""}`} />
                Regenerate
              </Button>
            </div>
            {data.documents && data.documents.length > 0 ? (
              <div className="space-y-1.5">
                {data.documents.map((doc: any) => (
                  <div key={doc.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{doc.fileName}</p>
                        <p className="text-xs text-muted-foreground">
                          {doc.docType?.replace(/_/g, " ")} · {new Date(doc.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="ghost" className="gap-1 text-xs h-7">
                        <ExternalLink className="w-3 h-3" /> View
                      </Button>
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-3">No documents yet. Advance the stage to auto-generate.</p>
            )}
          </div>

          {/* Audit Timeline */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium flex items-center gap-1.5">
                <History className="w-4 h-4 text-violet-600" />
                Audit Timeline ({auditLog?.length ?? 0})
              </p>
              <Button
                size="sm" variant="outline"
                className="gap-1 text-xs h-7"
                onClick={() => {
                  (trpc as any).pos.exportAuditCsv.query({ caseId: id }).then(({ csv, filename }) => {
                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = filename;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success("Audit log exported");
                  }).catch(() => toast.error("Export failed"));
                }}
              >
                <Download className="w-3 h-3" /> Download CSV
              </Button>
            </div>
            {/* Add note */}
            <div className="flex gap-2 mb-3">
              <input
                className="flex-1 text-sm border rounded-md px-3 py-1.5 bg-background"
                placeholder="Add a compliance note…"
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && noteText.trim()) addNote.mutate({ caseId: id, notes: noteText.trim() }); }}
              />
              <Button
                size="sm" variant="outline"
                disabled={!noteText.trim() || addNote.isPending}
                onClick={() => addNote.mutate({ caseId: id, notes: noteText.trim() })}
                className="gap-1 text-xs"
              >
                <Send className="w-3 h-3" /> Add
              </Button>
            </div>
            {auditLog && auditLog.length > 0 ? (
              <div className="relative">
                <div className="absolute left-3.5 top-0 bottom-0 w-px bg-border" />
                <div className="space-y-3">
                  {auditLog.map((entry: any, idx: any) => {
                    const actionColors: Record<string, string> = {
                      case_created: "bg-green-100 text-green-700",
                      stage_advance: "bg-blue-100 text-blue-700",
                      document_generated: "bg-purple-100 text-purple-700",
                      note_added: "bg-gray-100 text-gray-700",
                      case_closed: "bg-red-100 text-red-700",
                      case_reopened: "bg-amber-100 text-amber-700",
                    };
                    const actionLabels: Record<string, string> = {
                      case_created: "Case Created",
                      stage_advance: "Stage Advanced",
                      document_generated: "Document Generated",
                      note_added: "Note Added",
                      case_closed: "Case Closed",
                      case_reopened: "Case Reopened",
                    };
                    return (
                      <div key={idx} className="flex gap-3 pl-8 relative">
                        <div className="absolute left-2 top-1.5 w-3 h-3 rounded-full border-2 border-background bg-border" />
                        <div className="flex-1 bg-muted/30 rounded-lg p-2.5">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${actionColors[entry.action] ?? "bg-gray-100 text-gray-700"}`}>
                                {actionLabels[entry.action] ?? entry.action}
                              </span>
                              {entry.fromStage && entry.toStage && (
                                <span className="text-xs text-muted-foreground">
                                  {entry.fromStage.replace(/_/g, " ")} → {entry.toStage.replace(/_/g, " ")}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              {new Date(entry.occurredAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            by <span className="font-medium">{entry.actorName ?? "System"}</span>
                            {" "}<span className="capitalize opacity-60">({entry.actorRole})</span>
                          </p>
                          {entry.notes && (
                            <p className="text-xs mt-1 text-foreground/80 flex items-start gap-1">
                              <MessageSquare className="w-3 h-3 mt-0.5 shrink-0" />
                              {entry.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-3">No audit entries yet.</p>
            )}
          </div>

          {/* Officer Notes */}
          <div className="border rounded-lg p-4">
            <p className="text-sm font-semibold flex items-center gap-1.5 mb-3">
              <StickyNote className="w-4 h-4 text-amber-600" />
              Officer Notes ({officerNotes?.length ?? 0})
            </p>
            <div className="flex gap-2 mb-3">
              <Textarea
                className="flex-1 text-sm min-h-[60px] resize-none"
                placeholder="Log an internal observation (max 2000 chars)…"
                value={officerNoteText}
                maxLength={2000}
                onChange={e => setOfficerNoteText(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                className="self-end gap-1 text-xs"
                disabled={!officerNoteText.trim() || addOfficerNote.isPending}
                onClick={() => addOfficerNote.mutate({ caseId: id, content: officerNoteText.trim() })}
              >
                <Send className="w-3 h-3" /> Save
              </Button>
            </div>
            {officerNotes && officerNotes.length > 0 ? (
              <div className="space-y-2">
                {officerNotes.map((note: any) => (
                  <div key={note.id} className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-foreground/90 flex-1">{note.content}</p>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="w-6 h-6 shrink-0 text-muted-foreground hover:text-red-600"
                        onClick={() => deleteOfficerNote.mutate({ noteId: note.id })}
                        disabled={deleteOfficerNote.isPending}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {note.authorName ?? "Unknown"} · {new Date(note.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-3">No officer notes yet. Add one above.</p>
            )}
          </div>

          {/* Milestones */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium">Milestones ({data.milestones?.length ?? 0})</p>
              {!isTerminal && (
                <Button size="sm" variant="outline" onClick={() => setShowMilestone(true)} className="gap-1 text-xs">
                  <Plus className="w-3 h-3" /> Add Milestone
                </Button>
              )}
            </div>
            {data.milestones && data.milestones.length > 0 ? (
              <div className="space-y-2">
                {data.milestones.map((m: any) => (
                  <div key={m.id} className="flex items-start gap-3 p-2 bg-muted/30 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{m.milestone}</p>
                      <p className="text-xs text-muted-foreground">{m.completedDate}</p>
                      {m.notes && <p className="text-xs text-muted-foreground mt-0.5">{m.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-3">No milestones recorded yet.</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          {!isTerminal && (
            <Button onClick={() => setShowAdvance(true)} className="gap-2">
              <ArrowRight className="w-4 h-4" /> Advance Stage
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      {showAdvance && (
        <AdvanceStageDialog
          caseId={id}
          currentStage={data.stage}
          onClose={() => setShowAdvance(false)}
          onSuccess={() => { setShowAdvance(false); refetch(); onUpdate(); }}
        />
      )}
      {showMilestone && (
        <AddMilestoneDialog
          caseId={id}
          onClose={() => setShowMilestone(false)}
          onSuccess={() => { setShowMilestone(false); refetch(); }}
        />
      )}
    </Dialog>
  );
}

// ─── Advance Stage Dialog ─────────────────────────────────────────────────────

function AdvanceStageDialog({
  caseId,
  currentStage,
  onClose,
  onSuccess,
}: {
  caseId: number;
  currentStage: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const currentIdx = STAGE_PROGRESSION.indexOf(currentStage);
  const nextStages = [
    ...STAGE_PROGRESSION.slice(currentIdx + 1),
    "redeemed",
    "dismissed",
  ];

  const [targetStage, setTargetStage] = useState(nextStages[0] ?? "sold");
  const [salePrice, setSalePrice] = useState("");
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split("T")[0]);
  const [legalCosts, setLegalCosts] = useState("");
  const [notes, setNotes] = useState("");

  const advance = (trpc as any).pos.advanceStage.useMutation({
    onSuccess: () => { toast.success("Stage advanced"); onSuccess(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Advance Stage</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Target Stage</Label>
            <Select value={targetStage} onValueChange={setTargetStage}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {nextStages.map(s => (
                  <SelectItem key={s} value={s}>{STAGE_CONFIG[s]?.label ?? s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {targetStage === "sold" && (
            <>
              <div className="space-y-1">
                <Label>Sale Price ($)</Label>
                <Input type="number" placeholder="450000" value={salePrice} onChange={e => setSalePrice(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Sale Date</Label>
                <Input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Legal Costs ($)</Label>
                <Input type="number" placeholder="15000" value={legalCosts} onChange={e => setLegalCosts(e.target.value)} />
              </div>
            </>
          )}

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea placeholder="Reason for stage advance…" value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => advance.mutate({
              id: caseId,
              targetStage: targetStage as never,
              salePrice: salePrice ? parseFloat(salePrice) : undefined,
              saleDate: saleDate || undefined,
              legalCosts: legalCosts ? parseFloat(legalCosts) : undefined,
              notes: notes || undefined,
            })}
            disabled={advance.isPending}
          >
            {advance.isPending ? "Advancing…" : "Advance"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Add Milestone Dialog ─────────────────────────────────────────────────────

function AddMilestoneDialog({
  caseId,
  onClose,
  onSuccess,
}: {
  caseId: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [milestone, setMilestone] = useState("");
  const [completedDate, setCompletedDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const add = (trpc as any).pos.addMilestone.useMutation({
    onSuccess: () => { toast.success("Milestone added"); onSuccess(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Milestone</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Milestone *</Label>
            <Input
              placeholder="e.g. Notice of Default Issued"
              value={milestone}
              onChange={e => setMilestone(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Completed Date</Label>
            <Input type="date" value={completedDate} onChange={e => setCompletedDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea placeholder="Additional details…" value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => {
              if (!milestone.trim()) { toast.error("Enter a milestone name"); return; }
              add.mutate({ caseId, milestone: milestone.trim(), completedDate, notes: notes || undefined });
            }}
            disabled={add.isPending}
          >
            {add.isPending ? "Adding…" : "Add Milestone"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
