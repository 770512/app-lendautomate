import { useState, useRef, useEffect } from "react";
import { useLocation, useParams, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { useWebSocket, WebSocketEventType } from "@/hooks/useWebSocket";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, Share2, Users, MessageSquare, FileText, BarChart2,
  Plus, Send, Trash2, Download, Upload, UserPlus, RefreshCw,
  DollarSign, Calendar, Percent, Building2, CheckCircle2, Clock,
  XCircle, FileDown, TrendingUp, AlertTriangle, Mail,
} from "lucide-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: string | number | null | undefined): string {
  if (n == null || n === "") return "—";
  const num = typeof n === "string" ? parseFloat(n) : n;
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(num);
}

function fmtDate(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

function fmtDateTime(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const STATUS_COLORS: Record<string, string> = {
  open: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const PART_STATUS_ICONS: Record<string, React.ReactNode> = {
  invited: <Clock className="w-3.5 h-3.5 text-amber-500" />,
  accepted: <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />,
  declined: <XCircle className="w-3.5 h-3.5 text-red-500" />,
  committed: <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />,
  funded: <DollarSign className="w-3.5 h-3.5 text-emerald-500" />,
  withdrawn: <XCircle className="w-3.5 h-3.5 text-gray-400" />,
};

// ─── Fundraising Progress Bar ─────────────────────────────────────────────────

function FundraisingProgressBar({ room }: { room: NonNullable<ReturnType<typeof trpc.syndication.getRoom.useQuery>["data"]> }) {
  {/* <TabsTrigger value="participants">Participants <Badge>{count}</Badge></TabsTrigger> */}
  const rawParticipants = (room.participants as Array<{
    status: string;
    commitmentAmount?: number | string | null;
  }>) ?? [];

  // Sum committed + funded participants commitment amounts (in cents)
  const committedCents = rawParticipants
    .filter(p => p.status === "committed" || p.status === "funded")
    .reduce((sum, p) => sum + (p.commitmentAmount != null ? Number(p.commitmentAmount) : 0), 0);

  const targetCents = room.targetAmount != null ? Number(room.targetAmount) * 100 : null;
  const fundedCents = room.fundedAmount != null ? Number(room.fundedAmount) * 100 : null;

  // Use fundedAmount if available, otherwise use committed sum
  const raisedCents = (fundedCents != null && fundedCents > 0) ? fundedCents : committedCents;
  const pct = targetCents && targetCents > 0 ? Math.min(100, Math.round((raisedCents / targetCents) * 100)) : null;

  if (pct === null && raisedCents === 0) return null;

  const barColor = pct === null ? "bg-primary" : pct >= 75 ? "bg-green-500" : pct >= 50 ? "bg-blue-500" : "bg-amber-500";
  const labelColor = pct === null ? "text-primary" : pct >= 75 ? "text-green-600 dark:text-green-400" : pct >= 50 ? "text-blue-600 dark:text-blue-400" : "text-amber-600 dark:text-amber-400";

  return (
    <div className="bg-card border rounded-lg px-5 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Fundraising Progress</span>
          {pct !== null && (
            <span className={`text-sm font-bold ${labelColor}`}>{pct}%</span>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{fmt(raisedCents / 100)}</span>
          {targetCents && <span> of {fmt(targetCents / 100)} target</span>}
        </div>
      </div>
      {pct !== null && (
        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {pct !== null && pct < 50 && (
        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" />
          Less than 50% funded — consider reaching out to more investors
        </p>
      )}
    </div>
  );
}

// ─── Invite Participant Dialog ────────────────────────────────────────────────

function InviteDialog({
  open,
  roomId,
  onClose,
}: {
  open: boolean;
  roomId: number;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    participantEmail: "",
    participantName: "",
    participationPct: "",
    commitmentAmount: "",
    notes: "",
  });
  const utils = trpc.useUtils();

  const inviteMutation = trpc.syndication.inviteParticipant.useMutation({
    onSuccess: () => {
      toast.success("Participant invited");
      utils.syndication.getRoom.invalidate({ roomId });
      onClose();
      setForm({ participantEmail: "", participantName: "", participationPct: "", commitmentAmount: "", notes: "" });
    },
    onError: (err) => toast.error(err.message || "Failed to invite participant"),
  });

  const handleSubmit = () => {
    if (!form.participantEmail.trim()) { toast.error("Email is required"); return; }
    inviteMutation.mutate({
      roomId,
      participantEmail: form.participantEmail.trim(),
      participantName: form.participantName || undefined,
      participationPct: form.participationPct ? parseFloat(form.participationPct) : undefined,
      commitmentAmount: form.commitmentAmount ? parseFloat(form.commitmentAmount) : undefined,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Invite Participant
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Email <span className="text-destructive">*</span></Label>
            <Input className="mt-1" type="email" placeholder="lender@example.com"
              value={form.participantEmail}
              onChange={(e) => setForm(f => ({ ...f, participantEmail: e.target.value }))} />
          </div>
          <div>
            <Label>Name</Label>
            <Input className="mt-1" placeholder="Participant name"
              value={form.participantName}
              onChange={(e) => setForm(f => ({ ...f, participantName: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Participation %</Label>
              <Input className="mt-1" type="number" min="0" max="100" step="0.01" placeholder="e.g. 25"
                value={form.participationPct}
                onChange={(e) => setForm(f => ({ ...f, participationPct: e.target.value }))} />
            </div>
            <div>
              <Label>Commitment (CAD)</Label>
              <Input className="mt-1" type="number" min="0" placeholder="e.g. 500000"
                value={form.commitmentAmount}
                onChange={(e) => setForm(f => ({ ...f, commitmentAmount: e.target.value }))} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea className="mt-1 resize-none" rows={2} placeholder="Optional notes for this participant…"
              value={form.notes}
              onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={inviteMutation.isPending}>
            {inviteMutation.isPending ? "Inviting…" : "Send Invite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Participant Status Chart ────────────────────────────────────────────────

const STATUS_CHART_COLORS: Record<string, string> = {
  invited:   "#f59e0b",
  reviewing: "#3b82f6",
  committed: "#8b5cf6",
  funded:    "#10b981",
  declined:  "#ef4444",
  withdrawn: "#9ca3af",
};

function ParticipantStatusChart({ participants }: { participants: Array<{ status: string }> }) {
  const counts: Record<string, number> = {};
  for (const p of participants) {
    counts[p.status] = (counts[p.status] ?? 0) + 1;
  }
  const labels = Object.keys(counts);
  const colors = labels.map(l => STATUS_CHART_COLORS[l] ?? "#6b7280");
  const total  = participants.length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <BarChart2 className="w-4 h-4" />
          Participant Status Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-3 mb-4">
          {labels.map(status => (
            <div key={status} className="flex items-center gap-1.5 text-sm">
              <span className="w-3 h-3 rounded-full inline-block" style={{ background: STATUS_CHART_COLORS[status] ?? "#6b7280" }} />
              <span className="capitalize text-muted-foreground">{status}</span>
              <span className="font-semibold">{counts[status]}</span>
              <span className="text-muted-foreground text-xs">({Math.round((counts[status] / total) * 100)}%)</span>
            </div>
          ))}
        </div>
        {/* Horizontal stacked bar */}
        <div className="h-5 rounded-full overflow-hidden flex">
          {labels.map((status, i) => (
            <div
              key={status}
              title={`${status}: ${counts[status]} (${Math.round((counts[status] / total) * 100)}%)`}
              style={{ width: `${(counts[status] / total) * 100}%`, background: colors[i] }}
            />
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">{total} participant{total !== 1 ? "s" : ""} total</p>
      </CardContent>
    </Card>
  );
}

// ─── Commitment Timeline Chart ──────────────────────────────────────────────
type TimelineRange = "30" | "90" | "all";
function CommitmentTimeline({ participants, targetAmount, roomName }: { participants: Array<{ committedAt?: string | Date | null; commitmentAmount?: number | null; status: string }>; targetAmount?: number | string | null; roomName?: string }) {
  const [range, setRange] = useState<TimelineRange>("all");
  const svgRef = useRef<SVGSVGElement>(null);
  const [pngTheme, setPngTheme] = useState<"dark" | "light">("dark");
  const handleDownloadPng = () => {
    const bgColor = pngTheme === "dark" ? "#1e293b" : "#ffffff";
    const svg = svgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const canvas = document.createElement("canvas");
    canvas.width = 800; canvas.height = 200;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const img = new Image();
    const blob = new Blob([svgStr], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      const slug = roomName ? roomName.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase() : "room";
      a.download = `${slug}-commitment-timeline-${new Date().toISOString().slice(0,10)}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    img.src = url;
  };
  const allCommitted = participants
    .filter(p => (p.status === "committed" || p.status === "funded") && p.committedAt && p.commitmentAmount)
    .map(p => ({
      date: new Date(p.committedAt as string | Date).toISOString().split("T")[0],
      amount: (p.commitmentAmount ?? 0) / 100,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (allCommitted.length === 0) return null;
  // Apply date range filter
  const cutoff = range !== "all"
    ? new Date(Date.now() - Number(range) * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
    : null;
  const committed = cutoff ? allCommitted.filter(p => p.date >= cutoff) : allCommitted;
  // Build cumulative points — if filtered, start from the running total before the cutoff
  const preTotal = cutoff
    ? allCommitted.filter(p => p.date < cutoff).reduce((s, p) => s + p.amount, 0)
    : 0;
  let running = preTotal;
  const points = committed.length > 0
    ? committed.map(p => { running += p.amount; return { date: p.date, cumulative: running }; })
    : [{ date: new Date().toISOString().split("T")[0], cumulative: preTotal }];
  const targetVal = targetAmount != null ? Number(targetAmount) : null;
  const maxVal = Math.max(points[points.length - 1]?.cumulative ?? 1, targetVal ?? 0) || 1;
  const chartH = 80, chartW = 400;
  const pad = { l: 48, r: 12, t: 8, b: 24 };
  const innerW = chartW - pad.l - pad.r, innerH = chartH - pad.t - pad.b;
  const xScale = (i: number) => pad.l + (i / Math.max(points.length - 1, 1)) * innerW;
  const yScale = (v: number) => pad.t + innerH - (v / maxVal) * innerH;
  const polyline = points.map((p, i) => `${xScale(i)},${yScale(p.cumulative)}`).join(" ");
  const area = `M${xScale(0)},${yScale(points[0].cumulative)} ` +
    points.slice(1).map((p, i) => `L${xScale(i + 1)},${yScale(p.cumulative)}`).join(" ") +
    ` L${xScale(points.length - 1)},${pad.t + innerH} L${xScale(0)},${pad.t + innerH} Z`;
  const fmtK = (v: number) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v.toFixed(0)}`;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Commitment Timeline
          </CardTitle>
          <div className="flex items-center gap-1 text-xs">
            {(["30", "90", "all"] as TimelineRange[]).map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                  range === r
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {r === "all" ? "All" : `${r}d`}
              </button>
            ))}
            <div className="flex items-center rounded border border-border overflow-hidden ml-1">
              <button
                className={`px-1.5 py-0.5 text-[10px] font-medium transition-colors ${pngTheme === "dark" ? "bg-slate-700 text-white" : "bg-transparent text-muted-foreground hover:bg-muted"}`}
                onClick={() => setPngTheme("dark")}
                title="Dark background for PNG export"
              >Dark</button>
              <button
                className={`px-1.5 py-0.5 text-[10px] font-medium transition-colors border-l border-border ${pngTheme === "light" ? "bg-white text-slate-900" : "bg-transparent text-muted-foreground hover:bg-muted"}`}
                onClick={() => setPngTheme("light")}
                title="Light background for PNG export"
              >Light</button>
            </div>
            <button
              onClick={handleDownloadPng}
              className="ml-1 p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title={`Download PNG (${pngTheme} background)`}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <svg ref={svgRef} viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" style={{ height: chartH }}>
          <text x={pad.l - 4} y={pad.t + 4} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.5}>{fmtK(maxVal)}</text>
          <text x={pad.l - 4} y={pad.t + innerH} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.5}>$0</text>
          <line x1={pad.l} y1={pad.t} x2={pad.l + innerW} y2={pad.t} stroke="currentColor" strokeOpacity={0.1} />
          <line x1={pad.l} y1={pad.t + innerH} x2={pad.l + innerW} y2={pad.t + innerH} stroke="currentColor" strokeOpacity={0.1} />
          <path d={area} fill="#3b82f6" fillOpacity={0.12} />
          <polyline points={polyline} fill="none" stroke="#3b82f6" strokeWidth={2} strokeLinejoin="round" />
          {targetVal != null && targetVal > 0 && (
            <>
              <line
                x1={pad.l} y1={yScale(targetVal)}
                x2={pad.l + innerW} y2={yScale(targetVal)}
                stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="5,3"
              />
              <text x={pad.l + innerW + 2} y={yScale(targetVal) + 3} fontSize={8} fill="#f59e0b" textAnchor="start">Target</text>
            </>
          )}
          {points.map((p, i) => (
            <circle key={i} cx={xScale(i)} cy={yScale(p.cumulative)} r={3} fill="#3b82f6">
              <title>{p.date}: {fmtK(p.cumulative)}</title>
            </circle>
          ))}
          <text x={xScale(0)} y={chartH - 2} textAnchor="middle" fontSize={8} fill="currentColor" opacity={0.5}>{points[0].date}</text>
          {points.length > 1 && (
            <text x={xScale(points.length - 1)} y={chartH - 2} textAnchor="middle" fontSize={8} fill="currentColor" opacity={0.5}>{points[points.length - 1].date}</text>
          )}
        </svg>
        <p className="text-xs text-muted-foreground mt-1">{points.length} commitment event{points.length !== 1 ? "s" : ""} · Total: {fmtK(points[points.length - 1]?.cumulative ?? 0)}</p>
        {points.length > 0 && (
          <details className="mt-2">
            <summary className="text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors">Show data legend ({points.length} events)</summary>
            <div className="mt-1 overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-0.5 pr-4 font-medium text-muted-foreground">Date</th>
                    <th className="text-right py-0.5 font-medium text-muted-foreground">Cumulative</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((p, i) => (
                    <tr key={i} className="border-b border-border/40">
                      <td className="py-0.5 pr-4 text-muted-foreground">{p.date}</td>
                      <td className="py-0.5 text-right font-mono">{fmtK(p.cumulative)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab({ room }: { room: NonNullable<ReturnType<typeof trpc.syndication.getRoom.useQuery>["data"]> }) {
  const utils = trpc.useUtils();
  const updateStatusMutation = trpc.syndication.updateRoomStatus.useMutation({
    onSuccess: () => {
      toast.success("Room status updated");
      utils.syndication.getRoom.invalidate({ roomId: room.id });
    },
    onError: (err) => toast.error(err.message || "Failed to update status"),
  });

  const pct = room.targetAmount && room.fundedAmount
    ? Math.min(100, Math.round((parseFloat(room.fundedAmount as string) / parseFloat(room.targetAmount as string)) * 100))
    : null;

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Target</p>
            <p className="text-xl font-bold mt-1">{fmt(room.targetAmount as string)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Funded</p>
            <p className="text-xl font-bold mt-1 text-green-600 dark:text-green-400">{fmt(room.fundedAmount as string)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Participants</p>
            <p className="text-xl font-bold mt-1">{(room.participants as unknown[])?.length ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Closing</p>
            <p className="text-lg font-bold mt-1">{fmtDate(room.closingDeadline as number)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Funding progress */}
      {pct !== null && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium">Funding Progress</span>
              <span className="text-muted-foreground">{pct}% — {fmt(room.fundedAmount as string)} of {fmt(room.targetAmount as string)}</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Room Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {room.description && <p className="text-muted-foreground">{room.description as string}</p>}
          <div className="grid grid-cols-2 gap-3">
            {(room.minParticipation || room.maxParticipation) && (
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-primary/60" />
                <span className="text-muted-foreground">Participation range:</span>
                <span className="font-medium">{room.minParticipation ?? "—"}% – {room.maxParticipation ?? "—"}%</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary/60" />
              <span className="text-muted-foreground">Created:</span>
              <span className="font-medium">{fmtDate(room.createdAt as number)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Participant Status Breakdown */}
      {(room.participants as unknown[])?.length > 0 && (
        <ParticipantStatusChart participants={room.participants as Array<{ status: string }> ?? []} />
      )}

      {/* Commitment Timeline */}
      {(room.participants as unknown[])?.length > 0 && (
        <CommitmentTimeline
          participants={room.participants as Array<{ committedAt?: string | Date | null; commitmentAmount?: number | null; status: string }> ?? []}
          targetAmount={room.targetAmount}
          roomName={room.name as string}
        />
      )}

      {/* Status management */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Room Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Badge className={STATUS_COLORS[room.status as string] ?? "bg-gray-100 text-gray-700"}>
              {room.status as string}
            </Badge>
            <Select
              value={room.status as string}
              onValueChange={(v) => updateStatusMutation.mutate({ roomId: room.id, status: v as "open" | "in_progress" | "closed" | "cancelled" })}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Participants Tab ─────────────────────────────────────────────────────────

function ParticipantsTab({ room }: { room: NonNullable<ReturnType<typeof trpc.syndication.getRoom.useQuery>["data"]> }) {
  const [showInvite, setShowInvite] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const search = useSearch();
  const searchParams = new URLSearchParams(search);
  const roomId = room.id;
  const STATUS_FILTERS = ["all", "invited", "reviewing", "committed", "funded", "declined", "withdrawn"] as const;
  const statusFilter = searchParams.get("status") ?? "all";
  const setStatusFilter = (val: string) => {
    const params = new URLSearchParams(search);
    if (val === "all") params.delete("status"); else params.set("status", val);
    navigate(`/syndication/${roomId}?${params.toString()}`, { replace: true });
  };
  const [showBulkStatusConfirm, setShowBulkStatusConfirm] = useState<"reviewing" | "declined" | null>(null);
  const [bulkDeclineReason, setBulkDeclineReason] = useState("");
  const utils = trpc.useUtils();

  const resetReminderMutation = trpc.syndication.resetReminderTimer.useMutation({
    onSuccess: (result) => {
      toast.success(`Reminder timer reset for ${result.reset} participant${result.reset !== 1 ? 's' : ''}. They will receive a reminder on the next cron run.`);
      setSelectedIds(new Set());
      utils.syndication.getRoom.invalidate({ roomId: room.id });
    },
    onError: (err) => toast.error(err.message || "Failed to reset reminder timers"),
  });

  const bulkStatusMutation = trpc.syndication.bulkUpdateParticipantStatus.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.updated} participant${result.updated !== 1 ? "s" : ""} updated successfully.`);
      setSelectedIds(new Set());
      setShowBulkStatusConfirm(null);
      setBulkDeclineReason("");
      utils.syndication.getRoom.invalidate({ roomId: room.id });
    },
    onError: (err) => toast.error(err.message || "Failed to update participants"),
  });

  const removeMutation = trpc.syndication.removeParticipant.useMutation({
    onSuccess: () => {
      toast.success("Participant removed");
      utils.syndication.getRoom.invalidate({ roomId: room.id });
    },
    onError: (err) => toast.error(err.message || "Failed to remove participant"),
  });

  const updateMutation = trpc.syndication.updateParticipant.useMutation({
    onSuccess: () => {
      toast.success("Participant updated");
      utils.syndication.getRoom.invalidate({ roomId: room.id });
    },
    onError: (err) => toast.error(err.message || "Failed to update participant"),
  });

  // Email blast mutation
  const blastMutation = trpc.syndication.emailBlastParticipants.useMutation({
    onSuccess: (result) => {
      toast.success(`Email sent to ${result.sent} participant${result.sent !== 1 ? "s" : ""}${result.errors > 0 ? ` (${result.errors} failed)` : ""}.`);
      setShowEmailBlast(false);
      setBlastSubject("");
      setBlastBody("");
    },
    onError: (err) => toast.error(err.message || "Failed to send email blast"),
  });

  // CSV export — lazy fetch triggered by button click
  const [exportEnabled, setExportEnabled] = useState(false);
  const [showEmailBlast, setShowEmailBlast] = useState(false);
  const [blastSubject, setBlastSubject] = useState("");
  const [blastBody, setBlastBody] = useState("");
  const { data: csvData, isFetching: csvLoading } = trpc.syndication.exportParticipantsCSV.useQuery(
    { roomId: room.id },
    { enabled: exportEnabled }
  );
  useEffect(() => {
    if (!csvData) return;
    const blob = new Blob([csvData.csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvData.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${csvData.count} participant${csvData.count !== 1 ? "s" : ""} to CSV.`);
    setExportEnabled(false);
  }, [csvData]);

  // Map server fields to display-friendly names
  const rawParticipants = (room.participants as Array<{
    id: number;
    lenderEmail?: string | null; participantEmail?: string | null;
    lenderName?: string | null; participantName?: string | null;
    status: string;
    participationPct?: number | string | null; // basis points from server
    commitmentAmount?: number | string | null; // cents from server
    notes?: string | null;
  }>) ?? [];

  const participants = rawParticipants.map(p => ({
    ...p,
    displayName: p.lenderName ?? p.participantName ?? p.lenderEmail ?? p.participantEmail ?? "Unknown",
    displayEmail: p.lenderEmail ?? p.participantEmail ?? "",
    // participationPct from server is in basis points (e.g. 2500 = 25%)
    displayPct: p.participationPct != null ? (Number(p.participationPct) / 100).toFixed(2) : null,
    // commitmentAmount from server is in cents
    displayAmount: p.commitmentAmount != null ? (Number(p.commitmentAmount) / 100).toFixed(2) : null,
  }));

  return (
    <div className="space-y-4">
      {/* Toolbar: status filter + bulk actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">{participants.length} participant{participants.length !== 1 ? "s" : ""}</p>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-7 w-36 text-xs">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="invited">Invited</SelectItem>
              <SelectItem value="accepted">Accepted</SelectItem>
              <SelectItem value="reviewing">Reviewing</SelectItem>
              <SelectItem value="committed">Committed</SelectItem>
              <SelectItem value="funded">Funded</SelectItem>
              <SelectItem value="declined">Declined</SelectItem>
              <SelectItem value="withdrawn">Withdrawn</SelectItem>
              <SelectItem value="replied">Replied to Blast{replyCount > 0 ? ` (${replyCount})` : ""}</SelectItem>
            </SelectContent>
          </Select>
          {/* Filter chips with count badges */}
          <div className="flex flex-wrap gap-1">
            {STATUS_FILTERS.map((f) => {
              const count = f === "all" ? participants.length : participants.filter(p => p.status === f).length;
              return (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                    statusFilter === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <span className="capitalize">{f}</span>
                  <span className="ml-1 opacity-70">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="text-blue-700 border-blue-300 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-700"
                disabled={bulkStatusMutation.isPending}
                onClick={() => setShowBulkStatusConfirm("reviewing")}
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                Mark Reviewing ({selectedIds.size})
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-700 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700"
                disabled={bulkStatusMutation.isPending}
                onClick={() => setShowBulkStatusConfirm("declined")}
              >
                <XCircle className="w-3.5 h-3.5 mr-1" />
                Mark Declined ({selectedIds.size})
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-amber-700 border-amber-300 hover:bg-amber-50"
                disabled={resetReminderMutation.isPending}
                onClick={() => setShowResetConfirm(true)}
              >
                <Clock className="w-3.5 h-3.5 mr-1" />
                Reset Reminder ({selectedIds.size})
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={csvLoading}
            onClick={() => setExportEnabled(true)}
            title="Export participants to CSV"
          >
            <Download className="w-4 h-4 mr-1" />
            {csvLoading ? "Exporting…" : "Export CSV"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowEmailBlast(true)}
            title="Send email to all invited/reviewing participants"
          >
            <Mail className="w-4 h-4 mr-1" />
            Message All
          </Button>
          <Button size="sm" onClick={() => setShowInvite(true)}>
            <UserPlus className="w-4 h-4 mr-1" />
            Invite Participant
          </Button>
        </div>
      </div>

      {(() => {
        const filtered = statusFilter === "all"
          ? participants
          : statusFilter === "replied"
            ? participants.filter(p => !!(p as any).blastRepliedAt)
            : participants.filter(p => p.status === statusFilter);
        const filteredParticipants = filtered;
        return filteredParticipants.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
            {statusFilter === "all"
              ? <><p className="font-medium">No participants yet</p><p className="text-sm mt-1">Invite co-lenders to join this syndication room.</p></>
              : statusFilter === "replied"
                ? <><p className="font-medium">No participants have replied to a blast</p><p className="text-sm mt-1">Replied participants will appear here after they respond to an email blast.</p></>
                : <><p className="font-medium">No participants with status &ldquo;{statusFilter}&rdquo;</p><p className="text-sm mt-1">Try a different status filter.</p><button className="text-sm text-primary underline mt-2" onClick={() => setStatusFilter('all')}>Show all participants</button></>
            }
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => (
            <Card key={p.id} className={selectedIds.has(p.id) ? "ring-2 ring-amber-400" : ""}>
              <CardContent className="pt-4 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-amber-500 cursor-pointer shrink-0"
                      checked={selectedIds.has(p.id)}
                      onChange={(e) => {
                        setSelectedIds(prev => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(p.id); else next.delete(p.id);
                          return next;
                        });
                      }}
                    />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {PART_STATUS_ICONS[p.status] ?? <Clock className="w-3.5 h-3.5 text-muted-foreground" />}
                      <span className="font-medium text-sm">{p.displayName}</span>
                      <Badge variant="outline" className="text-xs">{p.status}</Badge>
                      {(p as any).blastRepliedAt && (
                        <>
                          <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400" title={`Replied on ${new Date((p as any).blastRepliedAt).toLocaleString()}`}>
                            <Mail className="w-2.5 h-2.5 mr-1" />Replied
                          </Badge>
                          {(p as any).blastMessageId && (
                            <a
                              href={`https://resend.com/emails/${(p as any).blastMessageId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-xs text-primary hover:underline"
                              title="View email thread in Resend"
                            >
                              <ExternalLink className="w-3 h-3" />
                              View thread
                            </a>
                          )}
                        </>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{p.displayEmail}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      {p.displayPct && <span><Percent className="w-3 h-3 inline mr-0.5" />{p.displayPct}%</span>}
                      {p.displayAmount && <span><DollarSign className="w-3 h-3 inline mr-0.5" />${parseFloat(p.displayAmount).toLocaleString()}</span>}
                    </div>
                    {p.notes && <p className="text-xs text-muted-foreground mt-1 italic">{p.notes}</p>}
                  </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Select
                      value={p.status}
                      onValueChange={(v) => updateMutation.mutate({
                        participantId: p.id,
                        status: v as "invited" | "accepted" | "declined" | "committed" | "funded" | "withdrawn",
                      })}
                    >
                      <SelectTrigger className="w-32 h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="invited">Invited</SelectItem>
                        <SelectItem value="accepted">Accepted</SelectItem>
                        <SelectItem value="declined">Declined</SelectItem>
                        <SelectItem value="committed">Committed</SelectItem>
                        <SelectItem value="funded">Funded</SelectItem>
                        <SelectItem value="withdrawn">Withdrawn</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      onClick={() => removeMutation.mutate({ participantId: p.id })}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          </div>
        );
      })()}

      <InviteDialog open={showInvite} roomId={room.id} onClose={() => setShowInvite(false)} />

            {/* Email Blast Dialog */}
      <Dialog open={showEmailBlast} onOpenChange={setShowEmailBlast}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              Message All Participants
            </DialogTitle>
            <DialogDescription>
              Send an email to all <strong>invited</strong> and <strong>reviewing</strong> participants in this syndication room.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Subject</label>
              <Input
                placeholder="e.g. Update on Deal XYZ — Action Required"
                value={blastSubject}
                onChange={e => setBlastSubject(e.target.value)}
                maxLength={200}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Message</label>
              <Textarea
                placeholder="Write your message here…"
                value={blastBody}
                onChange={e => setBlastBody(e.target.value)}
                rows={6}
                maxLength={4000}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground mt-1">{blastBody.length}/4000</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailBlast(false)}>Cancel</Button>
            <Button
              disabled={!blastSubject.trim() || !blastBody.trim() || blastMutation.isPending}
              onClick={() => blastMutation.mutate({ roomId: room.id, subject: blastSubject.trim(), body: blastBody.trim(), targetStatuses: ["invited", "reviewing"] })}
            >
              <Mail className="w-4 h-4 mr-1" />
              {blastMutation.isPending ? "Sending…" : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Status Update Confirmation Dialog */}
      <Dialog open={showBulkStatusConfirm !== null} onOpenChange={(open) => { if (!open) { setShowBulkStatusConfirm(null); setBulkDeclineReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {showBulkStatusConfirm === "reviewing" ? "Mark as Reviewing" : "Mark as Declined"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Update {selectedIds.size} participant{selectedIds.size !== 1 ? "s" : ""} to{" "}
              <span className="font-semibold text-foreground">
                {showBulkStatusConfirm === "reviewing" ? "Reviewing" : "Declined"}
              </span>?
            </p>
            {showBulkStatusConfirm === "declined" && (
              <div className="space-y-1.5">
                <Label className="text-xs">Decline Reason (optional)</Label>
                <Textarea
                  placeholder="e.g. Does not meet investment criteria..."
                  value={bulkDeclineReason}
                  onChange={(e) => setBulkDeclineReason(e.target.value)}
                  rows={3}
                  className="text-sm"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowBulkStatusConfirm(null); setBulkDeclineReason(""); }}>
              Cancel
            </Button>
            <Button
              className={showBulkStatusConfirm === "declined" ? "bg-red-600 hover:bg-red-700 text-white" : "bg-blue-600 hover:bg-blue-700 text-white"}
              disabled={bulkStatusMutation.isPending}
              onClick={() => {
                if (!showBulkStatusConfirm) return;
                bulkStatusMutation.mutate({
                  participantIds: Array.from(selectedIds),
                  status: showBulkStatusConfirm,
                  reason: bulkDeclineReason || undefined,
                });
              }}
            >
              {showBulkStatusConfirm === "reviewing" ? (
                <><CheckCircle2 className="w-4 h-4 mr-1" />Confirm Reviewing</>
              ) : (
                <><XCircle className="w-4 h-4 mr-1" />Confirm Declined</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Reminder Confirmation Dialog */}
      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Reminder Timer</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              The following {selectedIds.size} participant{selectedIds.size !== 1 ? 's' : ''} will receive a reminder email on the next daily cron run:
            </p>
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {participants
                .filter(p => selectedIds.has(p.id))
                .map(p => (
                  <li key={p.id} className="flex items-center gap-2 text-sm">
                    <div className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center text-xs font-semibold text-amber-800 shrink-0">
                      {(p.displayName ?? '?')[0]?.toUpperCase()}
                    </div>
                    <span className="font-medium">{p.displayName}</span>
                    {p.displayEmail && <span className="text-muted-foreground text-xs truncate">({p.displayEmail})</span>}
                  </li>
                ))}
            </ul>
            <p className="text-xs text-muted-foreground border-t pt-2">
              Their 24-hour de-duplication window will be cleared immediately.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white"
              disabled={resetReminderMutation.isPending}
              onClick={() => {
                resetReminderMutation.mutate({ participantIds: Array.from(selectedIds) });
                setShowResetConfirm(false);
              }}
            >
              <Clock className="w-4 h-4 mr-1" />
              Confirm Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Workspace Tab ────────────────────────────────────────────────────────────

function WorkspaceTab({ roomId }: { roomId: number }) {
  const [message, setMessage] = useState("");
  const utils = trpc.useUtils();

  const { data: messagesData, isLoading } = trpc.syndication.getMessages.useQuery(
    { roomId, page: 1, pageSize: 50 },
    { refetchInterval: 15_000 }
  );
  const messages = (messagesData?.messages ?? []) as Array<{
    id: number; senderId: number; senderName: string | null; content: string; createdAt: number;
  }>;

  const postMutation = trpc.syndication.postMessage.useMutation({
    onSuccess: () => {
      utils.syndication.getMessages.invalidate({ roomId });
      setMessage("");
    },
    onError: (err) => toast.error(err.message || "Failed to send message"),
  });

  const handleSend = () => {
    if (!message.trim()) return;
    postMutation.mutate({ roomId, content: message.trim() });
  };

  return (
    <div className="space-y-4">
      <div className="border rounded-lg overflow-hidden">
        <div className="bg-muted/30 px-4 py-2 border-b flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Shared Workspace Chat</span>
          <span className="text-xs text-muted-foreground ml-auto">Visible to all participants</span>
        </div>
        <div className="h-96 overflow-y-auto p-4 space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Loading messages…</div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm">
              <MessageSquare className="w-8 h-8 mb-2 opacity-30" />
              <p>No messages yet. Start the conversation.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary shrink-0">
                  {(msg.senderName ?? "?")[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium">{msg.senderName ?? "Unknown"}</span>
                    <span className="text-xs text-muted-foreground">{fmtDateTime(msg.createdAt)}</span>
                  </div>
                  <p className="text-sm text-foreground mt-0.5 whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="border-t p-3 flex items-center gap-2">
          <Input
            placeholder="Type a message…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          />
          <Button size="sm" onClick={handleSend} disabled={!message.trim() || postMutation.isPending}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Documents Tab ────────────────────────────────────────────────────────────

function DocumentsTab({ roomId }: { roomId: number }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();

  const { data: docsData, isLoading } = trpc.syndication.getRoom.useQuery({ roomId });
  const docs = (docsData?.documents as Array<{
    id: number; fileName: string; fileUrl: string; uploadedBy: number;
    uploaderName: string | null; fileSize: number | null; createdAt: number;
  }> | undefined) ?? [];

  const uploadMutation = trpc.syndication.uploadDocument.useMutation({
    onSuccess: () => {
      toast.success("Document uploaded");
      utils.syndication.getRoom.invalidate({ roomId });
    },
    onError: (err) => toast.error(err.message || "Upload failed"),
  });

  const deleteMutation = trpc.syndication.deleteDocument.useMutation({
    onSuccess: () => {
      toast.success("Document deleted");
      utils.syndication.getRoom.invalidate({ roomId });
    },
    onError: (err) => toast.error(err.message || "Delete failed"),
  });

  const generateMutation = trpc.syndication.generateAgreement.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        window.open(data.url, "_blank");
        toast.success("Syndication agreement generated");
        utils.syndication.getRoom.invalidate({ roomId });
      }
    },
    onError: (err) => toast.error(err.message || "Failed to generate agreement"),
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadMutation.mutate({
        roomId,
        fileName: file.name,
        fileData: base64,
        mimeType: file.type,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  function fmtSize(bytes: number | null): string {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{docs.length} document{docs.length !== 1 ? "s" : ""}</p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => generateMutation.mutate({ roomId })}
            disabled={generateMutation.isPending}
          >
            <FileDown className="w-4 h-4 mr-1" />
            {generateMutation.isPending ? "Generating…" : "Generate Agreement"}
          </Button>
          <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploadMutation.isPending}>
            <Upload className="w-4 h-4 mr-1" />
            {uploadMutation.isPending ? "Uploading…" : "Upload"}
          </Button>
          <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />)}
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No documents yet</p>
          <p className="text-sm mt-1">Upload syndication agreements, term sheets, or supporting documents.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => fileRef.current?.click()}>
            <Upload className="w-4 h-4 mr-1" />
            Upload First Document
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {docs.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/30 transition-colors">
              <FileText className="w-5 h-5 text-primary/60 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{doc.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {doc.uploaderName ?? "Unknown"} · {fmtDate(doc.createdAt)}
                  {doc.fileSize ? ` · ${fmtSize(doc.fileSize)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" asChild>
                  <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                  onClick={() => deleteMutation.mutate({ documentId: doc.id })}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SyndicationRoomDetail() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const roomId = parseInt(params.id ?? "0", 10);
  const utils = trpc.useUtils();
  const { data: room, isLoading, refetch } = trpc.syndication.getRoom.useQuery(
    { roomId },
    { enabled: !!roomId }
  );

  // ── Real-time: invalidate room query when a commitment update is broadcast ──
  const tenantId = (room as any)?.tenantId ?? 0;
  const { on } = useWebSocket({
    tenantId,
    autoConnect: !!tenantId,
    eventTypes: [WebSocketEventType.SYNDICATION_COMMITMENT_UPDATED],
  });
  useEffect(() => {
    const unsubscribe = on(WebSocketEventType.SYNDICATION_COMMITMENT_UPDATED, (msg) => {
      if (msg.data?.syndicationId === roomId) {
        utils.syndication.getRoom.invalidate({ roomId });
      }
    });
    return unsubscribe;
  }, [on, roomId, utils]);;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-muted rounded animate-pulse" />
        <div className="h-48 bg-muted rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="text-center py-20">
        <Share2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
        <h2 className="text-xl font-semibold text-muted-foreground">Room not found</h2>
        <Button className="mt-4" variant="outline" onClick={() => navigate("/syndication")}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Rooms
        </Button>
      </div>
    );
  }

  // Compute reply count from participants for the tab badge
  const replyCount = ((room.participants as Array<{ blastRepliedAt?: number | null }>) ?? [])
    .filter(p => !!p.blastRepliedAt).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="sm" className="mt-0.5" onClick={() => navigate("/syndication")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{room.name as string}</h1>
              <Badge className={STATUS_COLORS[room.status as string] ?? "bg-gray-100 text-gray-700"}>
                {room.status as string}
              </Badge>
            </div>
            {(room as { dealTitle?: string | null }).dealTitle && (
              <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                {(room as { dealTitle?: string | null }).dealTitle}
              </p>
            )}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-1" />
          Refresh
        </Button>
      </div>

      {/* Fundraising Progress Bar — always visible above tabs */}
      <FundraisingProgressBar room={room} />

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList className="grid grid-cols-4 w-full max-w-lg">
          <TabsTrigger value="overview" className="flex items-center gap-1.5">
            <BarChart2 className="w-3.5 h-3.5" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="participants" className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Participants
            {replyCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center rounded-full bg-emerald-500 text-white text-[10px] font-bold leading-none w-4 h-4" title={`${replyCount} replied to blast`}>
                {replyCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="workspace" className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            Workspace
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab room={room} />
        </TabsContent>
        <TabsContent value="participants" className="mt-6">
          <ParticipantsTab room={room} />
        </TabsContent>
        <TabsContent value="workspace" className="mt-6">
          <WorkspaceTab roomId={roomId} />
        </TabsContent>
        <TabsContent value="documents" className="mt-6">
          <DocumentsTab roomId={roomId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
