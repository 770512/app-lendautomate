import { useState, useMemo, useEffect } from "react";
import { useLocalAuth } from "@/contexts/AuthContext";

/** Returns a human-readable relative time string, e.g. "2 hours ago" or "in 3 days" */
function relativeTime(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = d.getTime() - Date.now();
  const absSec = Math.abs(diffMs) / 1000;
  const future = diffMs > 0;
  if (absSec < 60) return future ? "in less than a minute" : "just now";
  if (absSec < 3600) { const m = Math.round(absSec / 60); return future ? `in ${m} min` : `${m} min ago`; }
  if (absSec < 86400) { const h = Math.round(absSec / 3600); return future ? `in ${h}h` : `${h}h ago`; }
  if (absSec < 86400 * 7) { const d2 = Math.round(absSec / 86400); return future ? `in ${d2}d` : `${d2}d ago`; }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
}
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area, ComposedChart,
} from "recharts";
import {
  TrendingUp, TrendingDown, DollarSign, Percent, Clock, AlertTriangle,
  Download, BarChart2, Activity, MapPin, ArrowUpRight, ArrowDownRight,
  Minus, GitCompare, Users, Medal, Trophy, CalendarClock, Plus, Trash2, Send,
  Pencil, Settings, History, BellOff, CheckCircle2, XCircle,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

// ── Helpers ──────────────────────────────────────────────────────────────────
const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const STAGE_COLORS: Record<string, string> = {
  application: "#94a3b8", processing: "#60a5fa", underwriting: "#a78bfa",
  approved: "#34d399", conditional_approval: "#fbbf24", clear_to_close: "#fb923c",
  closing: "#f472b6", funded: "#22c55e",
};
const STAGE_LABELS: Record<string, string> = {
  application: "Application", processing: "Processing", underwriting: "Underwriting",
  approved: "Approved", conditional_approval: "Cond. Approval", clear_to_close: "CTC",
  closing: "Closing", funded: "Funded", withdrawn: "Withdrawn", declined: "Declined",
};

function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}
function pct(n: number) { return `${n.toFixed(1)}%`; }
function num(n: number) { return n.toLocaleString(); }

function exportCsv(rows: Record<string, any>[], filename: string) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(","), ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Delta badge ───────────────────────────────────────────────────────────────
type DeltaProps = {
  current: number;
  prior: number;
  format?: "money" | "pct" | "num" | "rate";
  invertColor?: boolean; // true = lower is better (e.g. delinquency)
};
function Delta({ current, prior, format = "num", invertColor = false }: DeltaProps) {
  if (prior === 0 && current === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const diff = current - prior;
  const relPct = prior !== 0 ? (diff / Math.abs(prior)) * 100 : null;
  const isUp = diff > 0;
  const isGood = invertColor ? !isUp : isUp;
  const colorClass = diff === 0 ? "text-muted-foreground" : isGood ? "text-emerald-600" : "text-red-500";
  const Icon = diff === 0 ? Minus : isUp ? ArrowUpRight : ArrowDownRight;

  let absStr: string;
  if (format === "money") absStr = fmt(Math.abs(diff));
  else if (format === "pct" || format === "rate") absStr = `${Math.abs(diff).toFixed(1)}%`;
  else absStr = num(Math.abs(diff));

  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${colorClass}`}><Icon className="w-3 h-3" />
      {absStr}
      {relPct !== null && <span className="opacity-70">({Math.abs(relPct).toFixed(0)}%)</span>}
    </span>
  );
}

// ── Comparison KPI card ───────────────────────────────────────────────────────
type CompareCardProps = {
  label: string;
  currentLabel: string;
  priorLabel: string;
  current: number;
  prior: number;
  format?: "money" | "pct" | "num" | "rate";
  icon: React.ReactNode;
  color?: string;
  invertColor?: boolean;
  loading?: boolean;
};
function CompareCard({ label, currentLabel, priorLabel, current, prior, format = "num", icon, color = "text-indigo-500", invertColor = false, loading }: CompareCardProps) {
  function display(v: number) {
    if (format === "money") return fmt(v);
    if (format === "pct") return `${v.toFixed(1)}%`;
    if (format === "rate") return `${v.toFixed(2)}%`;
    return num(v);
  }
  return (
    <Card>
      <CardContent className="pt-4 pb-3">
        <div className="flex items-start justify-between mb-3">
          <p className="text-xs text-muted-foreground font-medium">{label}</p>
          <div className={`p-1.5 rounded-lg bg-muted/50 ${color} shrink-0`}>{icon}</div>
        </div>
        {loading ? <Skeleton className="h-28 w-full" /> : (
          <div className="grid grid-cols-2 gap-3">
            {/* Current period */}
            <div className="rounded-lg bg-indigo-500/8 border border-indigo-500/20 p-2.5">
              <p className="text-[10px] text-indigo-400 font-medium uppercase tracking-wide truncate">{currentLabel}</p>
              <p className={`text-xl font-bold mt-1 ${color}`}>{display(current)}</p>
            </div>
            {/* Prior period */}
            <div className="rounded-lg bg-muted/40 border border-border p-2.5">
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide truncate">{priorLabel}</p>
              <p className="text-xl font-bold mt-1 text-muted-foreground">{display(prior)}</p>
            </div>
          </div>
        )}
        {!loading && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">Change:</span>
            <Delta current={current} prior={prior} format={format} invertColor={invertColor} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Simple KPI card (non-comparison) ─────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  trend?: "up" | "down" | "neutral";
  color?: string;
  loading?: boolean;
}
function KpiCard({ label, value, sub, icon, trend, color = "text-indigo-500", loading }: KpiCardProps) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground font-medium">{label}</p>
            {loading ? <Skeleton className="h-7 w-24 mt-1" /> : <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>}
            {sub && !loading && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={`p-2 rounded-lg bg-muted/50 ${color} shrink-0 ml-2`}>{icon}</div>
        </div>
        {trend && !loading && (
          <div className={`flex items-center gap-1 mt-2 text-xs ${trend === "up" ? "text-emerald-600" : trend === "down" ? "text-red-500" : "text-muted-foreground"}`}>
            {trend === "up" ? <ArrowUpRight className="w-3 h-3" /> : trend === "down" ? <ArrowDownRight className="w-3 h-3" /> : null}
            <span>{trend === "up" ? "Healthy" : trend === "down" ? "Needs attention" : "Stable"}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Preset helpers ────────────────────────────────────────────────────────────
function isoDate(d: Date) { return d.toISOString().slice(0, 10); }

type Preset = { label: string; currentFrom: string; currentTo: string; priorFrom: string; priorTo: string };
function buildPresets(): Preset[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based

  // MTD vs prior month
  const mtdFrom = isoDate(new Date(y, m, 1));
  const mtdTo = isoDate(now);
  const priorMStart = new Date(y, m - 1, 1);
  const priorMEnd = new Date(y, m, 0);
  const mtdPreset: Preset = { label: "MTD vs Prior Month", currentFrom: mtdFrom, currentTo: mtdTo, priorFrom: isoDate(priorMStart), priorTo: isoDate(priorMEnd) };

  // QTD vs prior quarter
  const qStart = Math.floor(m / 3) * 3;
  const qtdFrom = isoDate(new Date(y, qStart, 1));
  const qtdTo = isoDate(now);
  const priorQStart = new Date(y, qStart - 3, 1);
  const priorQEnd = new Date(y, qStart, 0);
  const qtdPreset: Preset = { label: "QTD vs Prior Quarter", currentFrom: qtdFrom, currentTo: qtdTo, priorFrom: isoDate(priorQStart), priorTo: isoDate(priorQEnd) };

  // YTD vs prior year
  const ytdFrom = `${y}-01-01`;
  const ytdTo = isoDate(now);
  const priorYFrom = `${y - 1}-01-01`;
  const priorYTo = `${y - 1}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const ytdPreset: Preset = { label: "YTD vs Prior Year", currentFrom: ytdFrom, currentTo: ytdTo, priorFrom: priorYFrom, priorTo: priorYTo };

  // Last 30d vs prior 30d
  const l30From = isoDate(new Date(now.getTime() - 30 * 86400000));
  const l30To = isoDate(now);
  const p30From = isoDate(new Date(now.getTime() - 60 * 86400000));
  const p30To = isoDate(new Date(now.getTime() - 31 * 86400000));
  const l30Preset: Preset = { label: "Last 30d vs Prior 30d", currentFrom: l30From, currentTo: l30To, priorFrom: p30From, priorTo: p30To };

  return [mtdPreset, qtdPreset, ytdPreset, l30Preset];
}

// ── Broker Report Tab component ─────────────────────────────────────────────
function BrokerReportTab() {
  const currentYear = new Date().getFullYear();
  const [dateFrom, setDateFrom] = useState(`${currentYear}-01-01`);
  const [dateTo, setDateTo] = useState(`${currentYear}-12-31`);
  const [showSchedule, setShowSchedule] = useState(false);
  const [schedName, setSchedName] = useState("Broker Performance Report");
  const [schedFreq, setSchedFreq] = useState("monthly");
  const [schedDay, setSchedDay] = useState("1");
  const [schedRecipients, setSchedRecipients] = useState("");
  const utils = trpc.useUtils();
  const createSchedule = trpc.scheduledReports.create.useMutation({
    onSuccess: () => {
      utils.scheduledReports.list.invalidate();
      setShowSchedule(false);
      toast.success("Broker report scheduled — recipients will receive it automatically");
    },
    onError: (e) => toast.error(e.message),
  });
  function handleScheduleSave() {
    const emails = schedRecipients.split(/[,\n]+/).map(e => e.trim()).filter(Boolean);
    if (!emails.length) { toast.error("Enter at least one recipient email"); return; }
    createSchedule.mutate({
      name: schedName || "Broker Performance Report",
      reportType: "broker_report",
      frequency: schedFreq as "daily" | "weekly" | "monthly" | "quarterly",
      dayOfMonth: (schedFreq === "monthly" || schedFreq === "quarterly") ? (Number(schedDay) || 1) : undefined,
      dayOfWeek: schedFreq === "weekly" ? (Number(schedDay) || 1) : undefined,
      recipients: emails,
    });
  }
  const { data, isLoading } = trpc.broker.getBrokerReport.useQuery({ dateFrom, dateTo });

  function exportBrokerCsv() {
    if (!data?.rows.length) return;
    exportCsv(data.rows.map(r => ({
      Broker: r.brokerName,
      Email: r.brokerEmail ?? "",
      Brokerage: r.brokerageName ?? "",
      "Total Deals": r.totalDeals,
      "Funded Deals": r.fundedDeals,
      "Conversion Rate %": r.conversionRate,
      "Loan Volume": r.totalLoanVolume,
      "Avg Loan Size": r.avgLoanSize,
      "Total Commissions": r.totalCommissions,
      "Paid Commissions": r.paidCommissions,
      "Pending Commissions": r.pendingCommissions,
      "Portal Submissions": r.totalSubmissions,
      "Converted Submissions": r.convertedSubmissions,
      "Submission Conversion %": r.subConversionRate,
    })), `broker-report-${dateFrom}-${dateTo}.csv`);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-base font-semibold">Broker Performance Report</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Volume, conversion rate, commissions, and portal activity per broker</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Label className="text-xs whitespace-nowrap">From</Label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36 h-8 text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-xs whitespace-nowrap">To</Label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36 h-8 text-sm" />
          </div>
          <Button size="sm" variant="outline" onClick={exportBrokerCsv} disabled={!data?.rows.length}>
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowSchedule(true)}>
            <CalendarClock className="w-3.5 h-3.5 mr-1.5" /> Schedule
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : !data?.rows.length ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No broker data for this period</p>
            <p className="text-xs text-muted-foreground mt-1">Assign brokers to deals or log commissions to see data here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Broker</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Brokerage</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Deals</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Funded</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Conv %</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Loan Volume</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Avg Size</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Total Comm.</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Paid</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Pending</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Submissions</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={r.brokerId ?? i} className="border-b hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.brokerName}</p>
                    <p className="text-xs text-muted-foreground">{r.brokerEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{r.brokerageName ?? "—"}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{r.totalDeals}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-emerald-600">{r.fundedDeals}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`text-xs font-medium ${r.conversionRate >= 50 ? "text-emerald-600" : r.conversionRate >= 25 ? "text-amber-600" : "text-red-500"}`}>
                      {r.conversionRate}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{fmt(r.totalLoanVolume)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{fmt(r.avgLoanSize)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{fmt(r.totalCommissions)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-emerald-600">{fmt(r.paidCommissions)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-amber-600">{fmt(r.pendingCommissions)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className="text-xs">{r.totalSubmissions}</span>
                    {r.totalSubmissions > 0 && (
                      <span className="text-xs text-muted-foreground ml-1">({r.subConversionRate}% conv)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* Schedule Report Dialog */}
      <Dialog open={showSchedule} onOpenChange={setShowSchedule}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Broker Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Report Name</Label>
              <Input className="mt-1.5" value={schedName} onChange={e => setSchedName(e.target.value)} placeholder="Broker Performance Report" />
            </div>
            <div>
              <Label>Frequency</Label>
              <Select value={schedFreq} onValueChange={setSchedFreq}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {schedFreq === "weekly" && (
              <div>
                <Label>Day of Week</Label>
                <Select value={schedDay} onValueChange={setSchedDay}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((d, i) => (
                      <SelectItem key={i} value={String(i)}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(schedFreq === "monthly" || schedFreq === "quarterly") && (
              <div>
                <Label>Day of Month</Label>
                <Input type="number" min={1} max={28} className="mt-1.5" value={schedDay} onChange={e => setSchedDay(e.target.value)} placeholder="1" />
              </div>
            )}
            <div>
              <Label>Recipients (comma-separated emails)</Label>
              <textarea
                className="mt-1.5 w-full border rounded-md px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                rows={3}
                placeholder="alice@company.com, bob@company.com"
                value={schedRecipients}
                onChange={e => setSchedRecipients(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSchedule(false)}>Cancel</Button>
            <Button onClick={handleScheduleSave} disabled={createSchedule.isPending}>
              {createSchedule.isPending ? "Saving…" : "Save Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Construction Draws Report Tab ───────────────────────────────────────────
function ConstructionDrawsReportTab() {
  const { data, isLoading } = trpc.draws.disbursementReport.useQuery();
  const { data: historyData } = trpc.draws.disbursementReportWithHistory.useQuery();
  const { data: trendData } = trpc.draws.disbursementTrend.useQuery();
  const [search, setSearch] = useState("");
  const [trendRange, setTrendRange] = useState<"6m" | "12m" | "all">("12m");

  const summary = data?.summary;
  const loans = data?.loans ?? [];

  const filtered = loans.filter(l =>
    !search ||
    l.loanNumber.toLowerCase().includes(search.toLowerCase()) ||
    l.borrowerName.toLowerCase().includes(search.toLowerCase())
  );

  function fmtMoney(n: number) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(2)}`;
  }

  function exportDrawsCsv() {
    if (!filtered.length) return;
    exportCsv(filtered.map(l => ({
      "Loan #": l.loanNumber,
      "Borrower": l.borrowerName,
      "Product Type": l.productType,
      "Loan Status": l.loanStatus,
      "Construction Budget": l.constructionBudget,
      "Total Disbursed": l.totalDisbursed,
      "Holdback Remaining": l.holdbackBalance,
      "Pending Approval": l.totalApproved,
      "% Disbursed": l.pctDisbursed,
      "Total Draws": l.drawCount,
      "Disbursed Draws": l.disbursedCount,
      "Pending Draws": l.pendingCount,
      "Max Draws": l.maxDraws ?? "Unlimited",
      "Last Disbursed": l.lastDisbursedDate ? new Date(l.lastDisbursedDate).toLocaleDateString() : "",
    })), `construction-draws-report-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function exportWithHistory() {
    if (!historyData?.length) return;
    // Flatten: one row per status history entry, with draw info repeated
    const rows: Record<string, any>[] = [];
    for (const draw of historyData) {
      if (draw.statusHistory.length === 0) {
        rows.push({
          "Loan #": draw.loanNumber,
          "Borrower": draw.borrowerName,
          "Product Type": draw.productType,
          "Draw #": draw.drawNumber,
          "Draw Status": draw.drawStatus,
          "Requested Amount": draw.requestedAmount ?? "",
          "Approved Amount": draw.approvedAmount ?? "",
          "Disbursed Amount": draw.disbursedAmount ?? "",
          "Requested Date": draw.requestedDate ? new Date(draw.requestedDate).toLocaleDateString() : "",
          "Approved Date": draw.approvedDate ? new Date(draw.approvedDate).toLocaleDateString() : "",
          "Disbursed Date": draw.disbursedDate ? new Date(draw.disbursedDate).toLocaleDateString() : "",
          "History From": "",
          "History To": "",
          "Changed By": "",
          "Changed At": "",
          "History Notes": "",
          "Comments": (draw.comments ?? []).map((c: any) => `[${c.userName}] ${c.body}`).join(" | "),
        });
      } else {
        for (const h of draw.statusHistory) {
          rows.push({
            "Loan #": draw.loanNumber,
            "Borrower": draw.borrowerName,
            "Product Type": draw.productType,
            "Draw #": draw.drawNumber,
            "Draw Status": draw.drawStatus,
            "Requested Amount": draw.requestedAmount ?? "",
            "Approved Amount": draw.approvedAmount ?? "",
            "Disbursed Amount": draw.disbursedAmount ?? "",
            "Requested Date": draw.requestedDate ? new Date(draw.requestedDate).toLocaleDateString() : "",
            "Approved Date": draw.approvedDate ? new Date(draw.approvedDate).toLocaleDateString() : "",
            "Disbursed Date": draw.disbursedDate ? new Date(draw.disbursedDate).toLocaleDateString() : "",
            "History From": h.fromStatus ?? "",
            "History To": h.toStatus,
            "Changed By": h.changedBy,
            "Changed At": h.changedAt ? new Date(h.changedAt).toLocaleString() : "",
            "History Notes": h.notes ?? "",
            "Comments": (draw.comments ?? []).map((c: any) => `[${c.userName}] ${c.body}`).join(" | "),
          });
        }
      }
    }
    exportCsv(rows, `construction-draws-full-history-${new Date().toISOString().slice(0, 10)}.csv`);
  }
  const PRODUCT_LABELS: Record<string, string> = {
    construction: "Construction",
    rehab: "Rehab",
    fix_and_flip: "Fix & Flip",
    bridge_construction: "Bridge Construction",
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-base font-semibold">Construction Draw Disbursement Report</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Portfolio-level view of all construction loans — budget vs. disbursed vs. holdback</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportDrawsCsv} disabled={!filtered.length}>
            <Download className="w-4 h-4 mr-1.5" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportWithHistory} disabled={!historyData?.length}>
            <Download className="w-4 h-4 mr-1.5" /> Export with History
          </Button>
        </div>
      </div>

      {/* Summary KPI cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Active Construction Loans</p>
            <p className="text-2xl font-bold mt-1">{summary?.activeLoanCount ?? 0}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Total Budget</p>
            <p className="text-2xl font-bold mt-1 text-indigo-500">{fmtMoney(summary?.totalBudget ?? 0)}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Total Disbursed</p>
            <p className="text-2xl font-bold mt-1 text-green-600">{fmtMoney(summary?.totalDisbursed ?? 0)}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Holdback Remaining</p>
            <p className="text-2xl font-bold mt-1 text-amber-500">{fmtMoney(summary?.totalHoldback ?? 0)}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Pending Approval</p>
            <p className="text-2xl font-bold mt-1 text-blue-500">{fmtMoney(summary?.totalApproved ?? 0)}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Disbursements Made</p>
            <p className="text-2xl font-bold mt-1">{summary?.disbursedCount ?? 0}</p>
          </CardContent></Card>
        </div>
      )}

      {/* Budget utilization bar chart */}
      {!isLoading && loans.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm font-semibold">Budget Utilization by Loan</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={Math.max(120, loans.length * 36)}>
              <BarChart data={loans.slice(0, 15).map(l => ({ name: l.loanNumber, disbursed: l.totalDisbursed, holdback: l.holdbackBalance, approved: l.totalApproved }))} layout="vertical" margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={v => fmtMoney(v)} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={70} />
                <Tooltip formatter={(v: number) => fmtMoney(v)} />
                <Legend />
                <Bar dataKey="disbursed" name="Disbursed" fill="#22c55e" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="approved" name="Approved (Pending)" fill="#3b82f6" stackId="a" />
                <Bar dataKey="holdback" name="Holdback Remaining" fill="#f59e0b" stackId="a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Cumulative Disbursement Trend Chart */}
      {trendData && trendData.length > 0 && (() => {
        const now = new Date();
        const cutoff = trendRange === "6m"
          ? `${now.getFullYear()}-${String(now.getMonth() - 5 < 0 ? 12 + now.getMonth() - 5 : now.getMonth() - 5 + 1).padStart(2, "0")}`
          : trendRange === "12m"
          ? `${now.getFullYear() - 1}-${String(now.getMonth() + 1).padStart(2, "0")}`
          : "0000-00";
        const allMonths = Array.from(new Set(trendData.flatMap(l => l.points.map(p => p.month)))).sort().filter(m => m >= cutoff);
        const TREND_COLORS = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#f97316","#84cc16"];
        const chartData = allMonths.map(month => {
          const entry: Record<string, any> = { month };
          for (const loan of trendData) {
            const pt = loan.points.find(p => p.month === month);
            if (pt) entry[loan.loanLabel] = pt.cumulative;
          }
          return entry;
        });
        return (
          <Card>
            <CardHeader className="pb-2 pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-semibold">Cumulative Disbursements Over Time</CardTitle>
                  <p className="text-xs text-muted-foreground">Monthly cumulative disbursed amounts per construction loan</p>
                </div>
                <div className="flex gap-1">
                  {(["6m", "12m", "all"] as const).map(r => (
                    <button
                      key={r}
                      onClick={() => setTrendRange(r)}
                      className={`text-xs px-2.5 py-1 rounded border transition-colors ${trendRange === r ? "bg-primary text-primary-foreground border-primary" : "bg-transparent border-border hover:bg-accent"}`}
                    >
                      {r === "6m" ? "6 Months" : r === "12m" ? "12 Months" : "All Time"}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div style={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={v => v >= 1_000_000 ? `$${(v/1_000_000).toFixed(1)}M` : v >= 1_000 ? `$${(v/1_000).toFixed(0)}K` : `$${v}`} tick={{ fontSize: 11 }} width={60} />
                    <Tooltip formatter={(v: any) => [`$${Number(v).toLocaleString()}`, ""]} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {trendData.map((loan, i) => (
                      <Line key={loan.loanId} type="monotone" dataKey={loan.loanLabel} stroke={TREND_COLORS[i % TREND_COLORS.length]} strokeWidth={2} dot={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Drill-down table */}
      <Card>
        <CardHeader className="pb-2 pt-4">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-sm font-semibold">Per-Loan Breakdown</CardTitle>
            <Input
              className="w-52 h-8 text-sm"
              placeholder="Search loan # or borrower…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {loans.length === 0 ? "No construction loans found in the portfolio." : "No loans match your search."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Loan #</th>
                    <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Borrower</th>
                    <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Product</th>
                    <th className="text-right px-4 py-2.5 font-medium text-xs text-muted-foreground">Budget</th>
                    <th className="text-right px-4 py-2.5 font-medium text-xs text-muted-foreground">Disbursed</th>
                    <th className="text-right px-4 py-2.5 font-medium text-xs text-muted-foreground">Holdback</th>
                    <th className="text-right px-4 py-2.5 font-medium text-xs text-muted-foreground">% Done</th>
                    <th className="text-center px-4 py-2.5 font-medium text-xs text-muted-foreground">Draws</th>
                    <th className="text-center px-4 py-2.5 font-medium text-xs text-muted-foreground">Pending</th>
                    <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Last Disbursed</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l, i) => (
                    <tr key={l.loanId} className={`border-b border-border/50 ${i % 2 === 0 ? "" : "bg-muted/20"}`}>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">{l.loanNumber}</td>
                      <td className="px-4 py-2.5">{l.borrowerName}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className="text-xs">{PRODUCT_LABELS[l.productType] ?? l.productType}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium">{fmtMoney(l.constructionBudget)}</td>
                      <td className="px-4 py-2.5 text-right text-green-600 font-medium">{fmtMoney(l.totalDisbursed)}</td>
                      <td className="px-4 py-2.5 text-right text-amber-500 font-medium">{fmtMoney(l.holdbackBalance)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full bg-green-500 rounded-full" style={{ width: `${Math.min(100, l.pctDisbursed)}%` }} />
                          </div>
                          <span className="text-xs font-medium w-8 text-right">{l.pctDisbursed}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs">
                        {l.disbursedCount}/{l.maxDraws ?? l.drawCount} <span className="text-muted-foreground">({l.drawCount} total)</span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {l.pendingCount > 0 ? <Badge variant="secondary" className="text-xs">{l.pendingCount}</Badge> : <span className="text-muted-foreground text-xs">—</span>}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {l.lastDisbursedDate ? new Date(l.lastDisbursedDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Reports() {
  const helpTemplate = useHelpTemplate('analytics');
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const currentYear = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${currentYear}-01-01`);
  const [toDate, setToDate] = useState(`${currentYear}-12-31`);

  // Comparison state
  const [compareEnabled, setCompareEnabled] = useState(false);
  const presets = useMemo(() => buildPresets(), []);
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);

  // Derive comparison dates from preset or manual
  const [manualPriorFrom, setManualPriorFrom] = useState(() => `${currentYear - 1}-01-01`);
  const [manualPriorTo, setManualPriorTo] = useState(() => `${currentYear - 1}-12-31`);

  const compDates = useMemo(() => {
    if (selectedPreset !== null) {
      const p = presets[selectedPreset];
      return { currentFrom: p.currentFrom, currentTo: p.currentTo, priorFrom: p.priorFrom, priorTo: p.priorTo };
    }
    return { currentFrom: fromDate, currentTo: toDate, priorFrom: manualPriorFrom, priorTo: manualPriorTo };
  }, [selectedPreset, presets, fromDate, toDate, manualPriorFrom, manualPriorTo]);

  // Current-period label
  const currentLabel = selectedPreset !== null ? "Current" : `${fromDate} → ${toDate}`;
  const priorLabel   = selectedPreset !== null ? "Prior"   : `${manualPriorFrom} → ${manualPriorTo}`;

  // Queries
  const portfolioQ   = (trpc as any).reports.loanPortfolio.useQuery({ fromDate, toDate });
  const fundsQ       = (trpc as any).reports.fundPerformance.useQuery();
  const funnelQ      = (trpc as any).reports.pipelineFunnel.useQuery({ fromDate, toDate });
  const kpisQ        = (trpc as any).reports.portfolioKpis.useQuery();
  const trendQ       = (trpc as any).reports.originationTrend.useQuery();
  const conversionQ  = (trpc as any).reports.conversionRates.useQuery({ fromDate, toDate });
  const geoQ         = (trpc as any).reports.geographyBreakdown.useQuery();
  const productMixQ  = (trpc as any).reports.productMixTrend.useQuery();
  const compareQ     = (trpc as any).reports.periodComparison.useQuery(compDates, { enabled: compareEnabled });
  const loPerformanceQ = (trpc as any).reports.loanOfficerPerformance.useQuery({
    currentFrom: compDates.currentFrom,
    currentTo:   compDates.currentTo,
    priorFrom:   compareEnabled ? compDates.priorFrom : undefined,
    priorTo:     compareEnabled ? compDates.priorTo   : undefined,
  });

  // Scheduled Reports state
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [schedName, setSchedName] = useState("");
  const [schedType, setSchedType] = useState<string>("portfolio_summary");
  const [schedFreq, setSchedFreq] = useState<string>("weekly");
  const [schedDayOfWeek, setSchedDayOfWeek] = useState<string>("1");
  const [schedDayOfMonth, setSchedDayOfMonth] = useState<string>("1");
  const [schedRecipients, setSchedRecipients] = useState("");
  const [schedFormat, setSchedFormat] = useState<"csv" | "pdf">("csv");
  const [runningNowId, setRunningNowId] = useState<number | null>(null);
  // Delivery history drawer state
  const [historyScheduleId, setHistoryScheduleId] = useState<number | null>(null);
  const deliveryHistoryQ = trpc.scheduledReports.getDeliveryHistory.useQuery(
    { scheduleId: historyScheduleId! },
    { enabled: historyScheduleId !== null }
  );
  // Recent failure counts for badge display (last 7 days)
  const recentFailureCountsQ = trpc.scheduledReports.getRecentFailureCounts.useQuery();
  const failCounts = recentFailureCountsQ.data ?? {};
  // Edit schedule state
  const [editScheduleId, setEditScheduleId] = useState<number | null>(null);
  const [editSchedName, setEditSchedName] = useState("");
  const [editSchedType, setEditSchedType] = useState<string>("portfolio_summary");
  const [editSchedFreq, setEditSchedFreq] = useState<string>("weekly");
  const [editSchedRecipients, setEditSchedRecipients] = useState("");
  const [editSchedFormat, setEditSchedFormat] = useState<"csv" | "pdf">("csv");
  const scheduledQ = trpc.scheduledReports.list.useQuery();
  const tenantSettingsQ = trpc.tenants.getSettings.useQuery({ tenantId });
  const utils = trpc.useUtils();
  const createSchedule = trpc.scheduledReports.create.useMutation({
    onSuccess: () => { utils.scheduledReports.list.invalidate(); setShowScheduleDialog(false); setSchedName(""); setSchedRecipients(""); setSchedFormat("csv"); toast.success("Scheduled report created"); },
    onError: (e) => toast.error(e.message),
  });
  const toggleSchedule = trpc.scheduledReports.toggle.useMutation({
    onSuccess: () => utils.scheduledReports.list.invalidate(),
  });
  const deleteSchedule = trpc.scheduledReports.delete.useMutation({
    onSuccess: () => { utils.scheduledReports.list.invalidate(); toast.success("Schedule deleted"); },
  });
  const runNowMutation = trpc.scheduledReports.runNow.useMutation({
    onSuccess: (r) => { toast.success(`Report sent to ${r.sentTo.join(", ")}`); setRunningNowId(null); utils.scheduledReports.list.invalidate(); },
    onError: (e) => { toast.error(e.message); setRunningNowId(null); },
  });
  const updateSchedule = trpc.scheduledReports.update.useMutation({
    onSuccess: () => { utils.scheduledReports.list.invalidate(); setEditScheduleId(null); toast.success("Schedule updated"); },
    onError: (e) => toast.error(e.message),
  });
  const sendTestDigest = trpc.scheduledReports.sendTestDigest.useMutation({
    onSuccess: (r) => toast.success(`Test email sent to ${r.sentTo.join(", ")}`),
    onError: (e) => toast.error(e.message),
  });
  const clearFailuresMutation = trpc.scheduledReports.clearFailures.useMutation({
    onSuccess: () => { utils.scheduledReports.getRecentFailureCounts.invalidate(); toast.success("Failures cleared"); },
    onError: (e) => toast.error(e.message),
  });
  const muteScheduleMutation = trpc.scheduledReports.muteSchedule.useMutation({
    onSuccess: () => { utils.scheduledReports.list.invalidate(); utils.scheduledReports.getRecentFailureCounts.invalidate(); toast.success("Schedule muted for 24 hours"); },
    onError: (e) => toast.error(e.message),
  });
  // Delivery Health summary
  const deliveryHealthQ = trpc.scheduledReports.getDeliveryHealth.useQuery();
  const deliveryHealth = deliveryHealthQ.data;

  const totalFundNAV = useMemo(() => (fundsQ.data ?? []).reduce((s: any, f: any) => s + f.totalNav, 0), [fundsQ.data]);
  const kpis = kpisQ.data;
  const loading = kpisQ.isLoading;

  const cur = compareQ.data?.current;
  const pri = compareQ.data?.prior;
  const cmpLoading = compareQ.isLoading;

  // Comparison bar chart data
  const compareChartData = useMemo(() => {
    if (!cur || !pri) return [];
    return [
      { metric: "Originations", current: cur.loansOriginated, prior: pri.loansOriginated },
      { metric: "Deals Created", current: cur.dealsCreated, prior: pri.dealsCreated },
      { metric: "Deals Funded", current: cur.dealsFunded, prior: pri.dealsFunded },
    ];
  }, [cur, pri]);

  const compareVolumeData = useMemo(() => {
    if (!cur || !pri) return [];
    return [
      { metric: "Orig. Volume", current: cur.originationVolume, prior: pri.originationVolume },
      { metric: "Pipeline", current: cur.pipelineValue, prior: pri.pipelineValue },
      { metric: "Collected", current: cur.totalCollected, prior: pri.totalCollected },
    ];
  }, [cur, pri]);

  // Helper: open schedule dialog pre-filled for a specific report type
  function openScheduleFor(type: string, name: string) {
    setSchedType(type);
    setSchedName(name);
    setShowScheduleDialog(true);
  }

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart2 className="w-6 h-6 text-indigo-500" />
            Reports & Analytics
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Portfolio intelligence, origination trends, and performance metrics</p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex justify-end"><PageHelpButton /></div>
          {/* Current period pickers */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Label className="text-xs whitespace-nowrap">Current From</Label>
              <Input type="date" value={selectedPreset !== null ? presets[selectedPreset].currentFrom : fromDate}
                onChange={e => { setFromDate(e.target.value); setSelectedPreset(null); }}
                className="w-36 h-8 text-sm" />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs whitespace-nowrap">To</Label>
              <Input type="date" value={selectedPreset !== null ? presets[selectedPreset].currentTo : toDate}
                onChange={e => { setToDate(e.target.value); setSelectedPreset(null); }}
                className="w-36 h-8 text-sm" />
            </div>
            {/* Compare toggle */}
            <div className="flex items-center gap-2 pl-2 border-l border-border">
              <GitCompare className="w-4 h-4 text-muted-foreground" />
              <Label className="text-xs cursor-pointer" htmlFor="compare-toggle">Compare</Label>
              <Switch id="compare-toggle" checked={compareEnabled} onCheckedChange={v => setCompareEnabled(v)} />
            </div>
          </div>

          {/* Prior period row — only shown when compare is on */}
          {compareEnabled && (
            <div className="flex items-center gap-3 flex-wrap bg-muted/40 border border-border rounded-lg px-3 py-2">
              <span className="text-xs font-medium text-muted-foreground">Prior period:</span>
              {/* Presets */}
              <div className="flex gap-1.5 flex-wrap">
                {presets.map((p, i) => (
                  <button key={i} onClick={() => setSelectedPreset(i)}
                    className={`text-[11px] px-2 py-0.5 rounded-full border transition-colors ${selectedPreset === i ? "bg-indigo-500 text-white border-indigo-500" : "bg-background border-border text-muted-foreground hover:border-indigo-400 hover:text-indigo-400"}`}>
                    {p.label}
                  </button>
                ))}
                <button onClick={() => setSelectedPreset(null)}
                  className={`text-[11px] px-2 py-0.5 rounded-full border transition-colors ${selectedPreset === null ? "bg-indigo-500 text-white border-indigo-500" : "bg-background border-border text-muted-foreground hover:border-indigo-400 hover:text-indigo-400"}`}>
                  Custom
                </button>
              </div>
              {/* Manual pickers — only when Custom selected */}
              {selectedPreset === null && (
                <>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs whitespace-nowrap">From</Label>
                    <Input type="date" value={manualPriorFrom} onChange={e => setManualPriorFrom(e.target.value)} className="w-36 h-8 text-sm" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs whitespace-nowrap">To</Label>
                    <Input type="date" value={manualPriorTo} onChange={e => setManualPriorTo(e.target.value)} className="w-36 h-8 text-sm" />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── KPI Scorecards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KpiCard label="Total AUM" value={fmt(kpis?.totalAUM ?? 0)} sub={`${num(kpis?.activeLoans ?? 0)} active loans`}
          icon={<DollarSign className="w-4 h-4" />} color="text-indigo-500" loading={loading} trend="up" />
        <KpiCard label="Avg LTV" value={kpis ? `${kpis.avgLtv.toFixed(1)}%` : "—"} sub="Across all deals"
          icon={<Percent className="w-4 h-4" />} color={kpis && kpis.avgLtv > 75 ? "text-amber-500" : "text-emerald-500"}
          loading={loading} trend={kpis && kpis.avgLtv > 75 ? "down" : "up"} />
        <KpiCard label="WAIR" value={kpis ? `${kpis.wair.toFixed(2)}%` : "—"} sub="Weighted avg interest rate"
          icon={<TrendingUp className="w-4 h-4" />} color="text-sky-500" loading={loading} trend="neutral" />
        <KpiCard label="WAM" value={kpis ? `${kpis.wam.toFixed(0)} mo` : "—"} sub="Weighted avg maturity"
          icon={<Clock className="w-4 h-4" />} color="text-violet-500" loading={loading} trend="neutral" />
        <KpiCard label="Portfolio Yield" value={kpis ? `${kpis.portfolioYield.toFixed(2)}%` : "—"} sub="Interest paid / orig principal"
          icon={<Activity className="w-4 h-4" />} color="text-emerald-500" loading={loading} trend="up" />
        <KpiCard label="Delinquency Rate" value={kpis ? `${kpis.delinquencyRate.toFixed(1)}%` : "—"} sub={`${num(kpis?.delinquentLoans ?? 0)} delinquent loans`}
          icon={<AlertTriangle className="w-4 h-4" />} color={kpis && kpis.delinquencyRate > 5 ? "text-red-500" : "text-emerald-500"}
          loading={loading} trend={kpis && kpis.delinquencyRate > 5 ? "down" : "up"} />
        <KpiCard label="Fund NAV" value={fmt(totalFundNAV)} sub={`${(fundsQ.data ?? []).length} funds`}
          icon={<DollarSign className="w-4 h-4" />} color="text-amber-500" loading={fundsQ.isLoading} trend="up" />
        <KpiCard label="Conversion Rate" value={kpis ? `${kpis.conversionRate.toFixed(1)}%` : "—"} sub="Deals → Funded"
          icon={<TrendingUp className="w-4 h-4" />} color="text-pink-500" loading={loading} trend={kpis && kpis.conversionRate > 30 ? "up" : "down"} />
      </div>

      <Tabs defaultValue={compareEnabled ? "comparison" : "overview"} key={compareEnabled ? "cmp" : "std"}>
        <TabsList className="flex-wrap h-auto gap-1">
          {compareEnabled && (
            <TabsTrigger value="comparison" className="gap-1.5">
              <GitCompare className="w-3.5 h-3.5" /> Period Comparison
            </TabsTrigger>
          )}
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="portfolio">Loan Portfolio</TabsTrigger>
          <TabsTrigger value="origination">Origination Trend</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline Funnel</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="funds">Fund Performance</TabsTrigger>
          <TabsTrigger value="scheduled" className="gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            Scheduled
          </TabsTrigger>
          <TabsTrigger value="brokers" className="gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Broker Report
          </TabsTrigger>
          <TabsTrigger value="construction_draws" className="gap-1.5">
            <BarChart2 className="w-3.5 h-3.5" />
            Construction Draws
          </TabsTrigger>
          <TabsTrigger value="loan_tape" className="gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Loan Tape
          </TabsTrigger>
          <TabsTrigger value="geo_map" className="gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            Geographic Map
          </TabsTrigger>
        </TabsList>

        {/* ── Period Comparison Tab ─────────────────────────────────────────── */}
        {compareEnabled && (
          <TabsContent value="comparison" className="space-y-6 mt-4">
            {/* Period labels banner */}
            <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/40 border border-border text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-sm bg-indigo-500" />
                <span className="font-medium">Current:</span>
                <span className="text-muted-foreground">{selectedPreset !== null ? presets[selectedPreset].currentFrom : fromDate} → {selectedPreset !== null ? presets[selectedPreset].currentTo : toDate}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-sm bg-slate-400" />
                <span className="font-medium">Prior:</span>
                <span className="text-muted-foreground">{selectedPreset !== null ? presets[selectedPreset].priorFrom : manualPriorFrom} → {selectedPreset !== null ? presets[selectedPreset].priorTo : manualPriorTo}</span>
              </div>
            </div>

            {/* Compare KPI cards — 3 columns × 2 rows */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <CompareCard label="Loans Originated" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.loansOriginated ?? 0} prior={pri?.loansOriginated ?? 0}
                format="num" icon={<DollarSign className="w-4 h-4" />} color="text-indigo-500" loading={cmpLoading} />
              <CompareCard label="Origination Volume" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.originationVolume ?? 0} prior={pri?.originationVolume ?? 0}
                format="money" icon={<TrendingUp className="w-4 h-4" />} color="text-emerald-500" loading={cmpLoading} />
              <CompareCard label="Deals Created" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.dealsCreated ?? 0} prior={pri?.dealsCreated ?? 0}
                format="num" icon={<Activity className="w-4 h-4" />} color="text-sky-500" loading={cmpLoading} />
              <CompareCard label="Deals Funded" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.dealsFunded ?? 0} prior={pri?.dealsFunded ?? 0}
                format="num" icon={<TrendingUp className="w-4 h-4" />} color="text-violet-500" loading={cmpLoading} />
              <CompareCard label="Conversion Rate" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.conversionRate ?? 0} prior={pri?.conversionRate ?? 0}
                format="pct" icon={<Percent className="w-4 h-4" />} color="text-pink-500" loading={cmpLoading} />
              <CompareCard label="Total Collected" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.totalCollected ?? 0} prior={pri?.totalCollected ?? 0}
                format="money" icon={<DollarSign className="w-4 h-4" />} color="text-amber-500" loading={cmpLoading} />
              <CompareCard label="Avg Interest Rate" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.avgRate ?? 0} prior={pri?.avgRate ?? 0}
                format="rate" icon={<Percent className="w-4 h-4" />} color="text-sky-500" loading={cmpLoading} />
              <CompareCard label="Avg LTV" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.avgLtv ?? 0} prior={pri?.avgLtv ?? 0}
                format="pct" icon={<Percent className="w-4 h-4" />} color="text-amber-500"
                invertColor loading={cmpLoading} />
              <CompareCard label="Avg Term (months)" currentLabel={currentLabel} priorLabel={priorLabel}
                current={cur?.avgTermMonths ?? 0} prior={pri?.avgTermMonths ?? 0}
                format="num" icon={<Clock className="w-4 h-4" />} color="text-violet-500" loading={cmpLoading} />
            </div>

            {/* Side-by-side bar charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-sm">Deal Activity Comparison</CardTitle></CardHeader>
                <CardContent>
                  {cmpLoading ? <Skeleton className="h-52 w-full" /> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={compareChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="current" fill="#6366f1" radius={[4, 4, 0, 0]} name={currentLabel} />
                        <Bar dataKey="prior" fill="#94a3b8" radius={[4, 4, 0, 0]} name={priorLabel} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Volume Comparison ($)</CardTitle></CardHeader>
                <CardContent>
                  {cmpLoading ? <Skeleton className="h-52 w-full" /> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={compareVolumeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} />
                        <Legend />
                        <Bar dataKey="current" fill="#22c55e" radius={[4, 4, 0, 0]} name={currentLabel} />
                        <Bar dataKey="prior" fill="#94a3b8" radius={[4, 4, 0, 0]} name={priorLabel} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Delta summary table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Full Metric Delta Table</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => {
                    if (!cur || !pri) return;
                    const rows = [
                      { metric: "Loans Originated", current: cur.loansOriginated, prior: pri.loansOriginated, delta: cur.loansOriginated - pri.loansOriginated },
                      { metric: "Origination Volume ($)", current: cur.originationVolume, prior: pri.originationVolume, delta: cur.originationVolume - pri.originationVolume },
                      { metric: "Deals Created", current: cur.dealsCreated, prior: pri.dealsCreated, delta: cur.dealsCreated - pri.dealsCreated },
                      { metric: "Deals Funded", current: cur.dealsFunded, prior: pri.dealsFunded, delta: cur.dealsFunded - pri.dealsFunded },
                      { metric: "Conversion Rate (%)", current: cur.conversionRate, prior: pri.conversionRate, delta: cur.conversionRate - pri.conversionRate },
                      { metric: "Total Collected ($)", current: cur.totalCollected, prior: pri.totalCollected, delta: cur.totalCollected - pri.totalCollected },
                      { metric: "Avg Rate (%)", current: cur.avgRate, prior: pri.avgRate, delta: cur.avgRate - pri.avgRate },
                      { metric: "Avg LTV (%)", current: cur.avgLtv, prior: pri.avgLtv, delta: cur.avgLtv - pri.avgLtv },
                      { metric: "Avg Term (mo)", current: cur.avgTermMonths, prior: pri.avgTermMonths, delta: cur.avgTermMonths - pri.avgTermMonths },
                    ];
                    exportCsv(rows, "period-comparison.csv");
                  }}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {cmpLoading ? <Skeleton className="h-40 w-full" /> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-xs">
                          <th className="text-left py-2 pr-4">Metric</th>
                          <th className="text-right py-2 pr-4">Current Period</th>
                          <th className="text-right py-2 pr-4">Prior Period</th>
                          <th className="text-right py-2 pr-4">Change</th>
                          <th className="text-right py-2">% Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { label: "Loans Originated", cur: cur?.loansOriginated ?? 0, pri: pri?.loansOriginated ?? 0, fmt: "num" as const },
                          { label: "Origination Volume", cur: cur?.originationVolume ?? 0, pri: pri?.originationVolume ?? 0, fmt: "money" as const },
                          { label: "Deals Created", cur: cur?.dealsCreated ?? 0, pri: pri?.dealsCreated ?? 0, fmt: "num" as const },
                          { label: "Deals Funded", cur: cur?.dealsFunded ?? 0, pri: pri?.dealsFunded ?? 0, fmt: "num" as const },
                          { label: "Conversion Rate", cur: cur?.conversionRate ?? 0, pri: pri?.conversionRate ?? 0, fmt: "pct" as const },
                          { label: "Total Collected", cur: cur?.totalCollected ?? 0, pri: pri?.totalCollected ?? 0, fmt: "money" as const },
                          { label: "Interest Collected", cur: cur?.totalInterest ?? 0, pri: pri?.totalInterest ?? 0, fmt: "money" as const },
                          { label: "Principal Collected", cur: cur?.totalPrincipal ?? 0, pri: pri?.totalPrincipal ?? 0, fmt: "money" as const },
                          { label: "Avg Interest Rate", cur: cur?.avgRate ?? 0, pri: pri?.avgRate ?? 0, fmt: "rate" as const },
                          { label: "Avg LTV", cur: cur?.avgLtv ?? 0, pri: pri?.avgLtv ?? 0, fmt: "pct" as const },
                          { label: "Avg Term (months)", cur: cur?.avgTermMonths ?? 0, pri: pri?.avgTermMonths ?? 0, fmt: "num" as const },
                        ].map(row => {
                          const diff = row.cur - row.pri;
                          const relPct = row.pri !== 0 ? (diff / Math.abs(row.pri)) * 100 : null;
                          const isUp = diff > 0;
                          const colorClass = diff === 0 ? "text-muted-foreground" : isUp ? "text-emerald-600" : "text-red-500";
                          function disp(v: number) {
                            if (row.fmt === "money") return fmt(v);
                            if (row.fmt === "pct") return `${v.toFixed(1)}%`;
                            if (row.fmt === "rate") return `${v.toFixed(2)}%`;
                            return num(v);
                          }
                          return (
                            <tr key={row.label} className="border-b last:border-0 hover:bg-muted/30">
                              <td className="py-2 pr-4 font-medium">{row.label}</td>
                              <td className="py-2 pr-4 text-right text-indigo-500 font-semibold">{disp(row.cur)}</td>
                              <td className="py-2 pr-4 text-right text-muted-foreground">{disp(row.pri)}</td>
                              <td className={`py-2 pr-4 text-right font-medium ${colorClass}`}>
                                {diff >= 0 ? "+" : ""}{disp(diff)}
                              </td>
                              <td className={`py-2 text-right font-medium ${colorClass}`}>
                                {relPct !== null ? `${relPct >= 0 ? "+" : ""}${relPct.toFixed(1)}%` : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── Overview Tab ──────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          <div className="flex justify-end mb-2"><Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => openScheduleFor("portfolio_summary", "Portfolio Summary")}><CalendarClock className="w-3.5 h-3.5" /> Schedule This Report</Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Origination Volume (12 Months)</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => exportCsv(trendQ.data ?? [], "origination-trend.csv")}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {trendQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <ComposedChart data={trendQ.data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis yAxisId="left" tickFormatter={fmt} tick={{ fontSize: 10 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v: number, name: string) => name === "Amount" ? fmt(v) : name === "Rate" ? `${v.toFixed(2)}%` : v} />
                      <Legend />
                      <Bar yAxisId="left" dataKey="totalAmount" fill="#6366f1" radius={[4, 4, 0, 0]} name="Amount" />
                      <Line yAxisId="right" type="monotone" dataKey="count" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} name="Loans" />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Portfolio by Status</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => exportCsv(portfolioQ.data?.statusBreakdown ?? [], "portfolio-status.csv")}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {portfolioQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={portfolioQ.data?.statusBreakdown ?? []} dataKey="totalPrincipal" nameKey="status"
                        cx="50%" cy="50%" outerRadius={80} innerRadius={40}
                        label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}>
                        {(portfolioQ.data?.statusBreakdown ?? []).map((_: any, i: any) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Delinquency by DPD Bucket</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { bucket: "1-30", label: "1–30 Days", color: "bg-amber-500/10 border-amber-500/30 text-amber-600" },
                    { bucket: "31-60", label: "31–60 Days", color: "bg-orange-500/10 border-orange-500/30 text-orange-600" },
                    { bucket: "61-90", label: "61–90 Days", color: "bg-red-500/10 border-red-500/30 text-red-600" },
                    { bucket: "90+", label: "90+ Days", color: "bg-rose-900/10 border-rose-900/30 text-rose-700" },
                  ].map(b => {
                    const row = (portfolioQ.data?.delinquencyBuckets ?? []).find((r: any) => r.bucket === b.bucket);
                    return (
                      <div key={b.bucket} className={`rounded-lg border p-3 ${b.color}`}>
                        <p className="text-xs font-medium">{b.label}</p>
                        <p className="text-2xl font-bold mt-1">{portfolioQ.isLoading ? "—" : (row?.count ?? 0)}</p>
                        <p className="text-xs mt-0.5 opacity-80">{fmt(row?.totalOutstanding ?? 0)}</p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Active Pipeline Value</CardTitle></CardHeader>
              <CardContent>
                {funnelQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart
                      data={(funnelQ.data?.funnel ?? [])
                        .filter(r => !["withdrawn", "declined"].includes(r.stage))
                        .map((r: any) => ({ ...r, stage: STAGE_LABELS[r.stage] ?? r.stage }))}
                      margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="stage" tick={{ fontSize: 9 }} />
                      <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="totalAmount" radius={[4, 4, 0, 0]} name="Value">
                        {(funnelQ.data?.funnel ?? [])
                          .filter(r => !["withdrawn", "declined"].includes(r.stage))
                          .map((r: any, i: any) => <Cell key={i} fill={STAGE_COLORS[r.stage] ?? COLORS[i % COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Loan Portfolio Tab ─────────────────────────────────────────── */}
        <TabsContent value="portfolio" className="space-y-6 mt-4">
          {portfolioQ.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Loan Status Breakdown</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(portfolioQ.data?.statusBreakdown ?? [], "loan-status.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={portfolioQ.data?.statusBreakdown ?? []} dataKey="totalPrincipal" nameKey="status"
                        cx="50%" cy="50%" outerRadius={80}
                        label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}>
                        {(portfolioQ.data?.statusBreakdown ?? []).map((_: any, i: any) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Portfolio by Product Type</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(portfolioQ.data?.productBreakdown ?? [], "product-breakdown.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={portfolioQ.data?.productBreakdown ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="productType" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="totalPrincipal" fill="#6366f1" radius={[4, 4, 0, 0]} name="Principal" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Monthly Originations</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(portfolioQ.data?.monthlyOriginations ?? [], "monthly-originations.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={portfolioQ.data?.monthlyOriginations ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="totalAmount" fill="#22c55e" radius={[4, 4, 0, 0]} name="Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Monthly Collections</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(portfolioQ.data?.monthlyCollections ?? [], "monthly-collections.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={portfolioQ.data?.monthlyCollections ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Line type="monotone" dataKey="totalCollected" stroke="#f59e0b" strokeWidth={2} dot={false} name="Collected" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader><CardTitle className="text-sm">Delinquency by DPD Bucket</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { bucket: "1-30", label: "1–30 Days", color: "bg-amber-500/10 border-amber-500/30 text-amber-600" },
                      { bucket: "31-60", label: "31–60 Days", color: "bg-orange-500/10 border-orange-500/30 text-orange-600" },
                      { bucket: "61-90", label: "61–90 Days", color: "bg-red-500/10 border-red-500/30 text-red-600" },
                      { bucket: "90+", label: "90+ Days", color: "bg-rose-900/10 border-rose-900/30 text-rose-700" },
                    ].map(b => {
                      const row = (portfolioQ.data?.delinquencyBuckets ?? []).find((r: any) => r.bucket === b.bucket);
                      return (
                        <div key={b.bucket} className={`rounded-lg border p-4 ${b.color}`}>
                          <p className="text-xs font-medium">{b.label}</p>
                          <p className="text-2xl font-bold mt-1">{row?.count ?? 0}</p>
                          <p className="text-xs mt-1 opacity-80">{fmt(row?.totalOutstanding ?? 0)} outstanding</p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* ── Origination Trend Tab ──────────────────────────────────────────── */}
        <TabsContent value="origination" className="space-y-6 mt-4">
          <div className="flex justify-end mb-2"><Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => openScheduleFor("origination_trend", "Origination Trend Report")}><CalendarClock className="w-3.5 h-3.5" /> Schedule This Report</Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Monthly Origination Volume & Count (Last 12 Months)</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => exportCsv(trendQ.data ?? [], "origination-trend.csv")}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {trendQ.isLoading ? <Skeleton className="h-64 w-full" /> : (
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={trendQ.data ?? []} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="left" tickFormatter={fmt} tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number, name: string) => name === "Amount" ? fmt(v) : name === "Avg Rate" ? `${v.toFixed(2)}%` : v} />
                      <Legend />
                      <Bar yAxisId="left" dataKey="totalAmount" fill="#6366f1" radius={[4, 4, 0, 0]} name="Amount" />
                      <Line yAxisId="right" type="monotone" dataKey="count" stroke="#22c55e" strokeWidth={2} dot={{ r: 4 }} name="Loans" />
                      <Line yAxisId="right" type="monotone" dataKey="avgRate" stroke="#f59e0b" strokeWidth={2} dot={false} strokeDasharray="4 2" name="Avg Rate %" />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Average LTV Trend</CardTitle></CardHeader>
              <CardContent>
                {trendQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={trendQ.data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <defs>
                        <linearGradient id="ltvGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                      <Area type="monotone" dataKey="avgLtv" stroke="#8b5cf6" fill="url(#ltvGrad)" strokeWidth={2} name="Avg LTV" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Product Mix Over Time</CardTitle></CardHeader>
              <CardContent>
                {productMixQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={productMixQ.data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Legend />
                      {["bridge", "construction", "term", "heloc", "mezzanine"].map((p, i) => (
                        <Bar key={p} dataKey={p} stackId="a" fill={COLORS[i % COLORS.length]} name={p} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Pipeline Funnel Tab ─────────────────────────────────────────── */}
        <TabsContent value="pipeline" className="space-y-6 mt-4">
          {funnelQ.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="md:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Deal Pipeline Funnel</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(funnelQ.data?.funnel ?? [], "pipeline-funnel.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={(funnelQ.data?.funnel ?? []).map((r: any) => ({ ...r, stage: STAGE_LABELS[r.stage] ?? r.stage }))}
                      margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" tickFormatter={fmt} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number, name: string) => name === "Amount" ? fmt(v) : v} />
                      <Legend />
                      <Bar yAxisId="left" dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Deals" />
                      <Bar yAxisId="right" dataKey="totalAmount" fill="#22c55e" radius={[4, 4, 0, 0]} name="Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Pipeline by Product Type</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={funnelQ.data?.productDist ?? []} dataKey="totalAmount" nameKey="productType"
                        cx="50%" cy="50%" outerRadius={80}
                        label={({ productType, percent }) => `${productType} ${(percent * 100).toFixed(0)}%`}>
                        {(funnelQ.data?.productDist ?? []).map((_: any, i: any) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Monthly New Deals</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={funnelQ.data?.monthlyDeals ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} dot={false} name="Deals" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* ── Analytics Tab ──────────────────────────────────────────────── */}
        <TabsContent value="analytics" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Deal Stage Conversion Rates</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => exportCsv(conversionQ.data ?? [], "conversion-rates.csv")}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {conversionQ.isLoading ? <Skeleton className="h-16 w-full" /> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-xs">
                          <th className="text-left py-2 pr-4">Stage</th>
                          <th className="text-right py-2 pr-4">Deals</th>
                          <th className="text-right py-2 pr-4">Total Value</th>
                          <th className="text-right py-2 pr-4">Avg Days</th>
                          <th className="text-right py-2">% of Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(conversionQ.data ?? []).map((r: any) => (
                          <tr key={r.stage} className="border-b last:border-0 hover:bg-muted/30">
                            <td className="py-2 pr-4">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full" style={{ background: STAGE_COLORS[r.stage] ?? "#94a3b8" }} />
                                <span className="font-medium">{STAGE_LABELS[r.stage] ?? r.stage}</span>
                              </div>
                            </td>
                            <td className="py-2 pr-4 text-right">{r.count}</td>
                            <td className="py-2 pr-4 text-right">{fmt(r.totalAmount)}</td>
                            <td className="py-2 pr-4 text-right">{r.avgDaysInStage.toFixed(0)}d</td>
                            <td className="py-2 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 bg-muted rounded-full h-1.5">
                                  <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${r.conversionPct}%` }} />
                                </div>
                                <span className="text-xs font-medium w-8 text-right">{r.conversionPct}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MapPin className="w-4 h-4" /> Loans by State
                </CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => exportCsv(geoQ.data ?? [], "geography.csv")}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {geoQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  (geoQ.data ?? []).length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <MapPin className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No state data available</p>
                      <p className="text-xs mt-1">Add property state to deals to see geography</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={(geoQ.data ?? []).slice(0, 10)} layout="vertical" margin={{ top: 5, right: 10, left: 30, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 10 }} />
                        <YAxis type="category" dataKey="state" tick={{ fontSize: 11 }} width={30} />
                        <Tooltip formatter={(v: number) => fmt(v)} />
                        <Bar dataKey="totalAmount" fill="#6366f1" radius={[0, 4, 4, 0]} name="Volume">
                          {(geoQ.data ?? []).slice(0, 10).map((_: any, i: any) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Avg LTV by State</CardTitle></CardHeader>
              <CardContent>
                {geoQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  (geoQ.data ?? []).length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <p className="text-sm">No LTV data available</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={(geoQ.data ?? []).slice(0, 10)} layout="vertical" margin={{ top: 5, right: 10, left: 30, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fontSize: 10 }} />
                        <YAxis type="category" dataKey="state" tick={{ fontSize: 11 }} width={30} />
                        <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                        <Bar dataKey="avgLtv" fill="#8b5cf6" radius={[0, 4, 4, 0]} name="Avg LTV %" />
                      </BarChart>
                    </ResponsiveContainer>
                  )
                )}
              </CardContent>
            </Card>

            {/* ── Loan Officer Performance ─────────────────────────────── */}
            <Card className="md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-500" /> Loan Officer Performance
                  {compareEnabled && (
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      — comparing {selectedPreset !== null ? presets[selectedPreset].label : `${fromDate} vs ${manualPriorFrom}`}
                    </span>
                  )}
                </CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => {
                    const rows = (loPerformanceQ.data?.current ?? []).map((r: any) => ({
                      name: r.userName, email: r.userEmail,
                      totalDeals: r.totalDeals, fundedDeals: r.fundedDeals,
                      conversionRate: r.conversionRate.toFixed(1) + "%",
                      totalVolume: r.totalVolume, fundedVolume: r.fundedVolume,
                      avgLtv: r.avgLtv.toFixed(1) + "%",
                      avgRate: r.avgRate.toFixed(2) + "%",
                      avgLoanAmt: r.avgLoanAmt,
                    }));
                    exportCsv(rows, "loan-officer-performance.csv");
                  }}>
                  <Download className="w-3 h-3" /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {loPerformanceQ.isLoading ? <Skeleton className="h-32 w-full" /> : (
                  (loPerformanceQ.data?.current ?? []).length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                      <Users className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No loan officer data for this period</p>
                      <p className="text-xs mt-1">Assign deals to loan officers to see performance</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-muted-foreground text-xs">
                            <th className="text-left py-2 pr-3">Loan Officer</th>
                            <th className="text-right py-2 pr-3">Deals</th>
                            <th className="text-right py-2 pr-3">Funded</th>
                            <th className="text-right py-2 pr-3">Conv. Rate</th>
                            <th className="text-right py-2 pr-3">Total Volume</th>
                            <th className="text-right py-2 pr-3">Funded Vol.</th>
                            <th className="text-right py-2 pr-3">Avg LTV</th>
                            <th className="text-right py-2 pr-3">Avg Rate</th>
                            {compareEnabled && loPerformanceQ.data?.prior && (
                              <th className="text-right py-2 pr-3 text-indigo-400">vs Prior</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {(loPerformanceQ.data?.current ?? []).map((r: any, idx: any) => {
                            const priorRow = loPerformanceQ.data?.prior?.find((p: any) => p.userId === r.userId);
                            const rank = idx + 1;
                            const rankIcon = rank === 1 ? <Trophy className="w-3.5 h-3.5 text-amber-500" /> :
                                            rank === 2 ? <Medal className="w-3.5 h-3.5 text-slate-400" /> :
                                            rank === 3 ? <Medal className="w-3.5 h-3.5 text-amber-700" /> : null;
                            const volDiff = priorRow ? r.fundedVolume - priorRow.fundedVolume : null;
                            const convDiff = priorRow ? r.conversionRate - priorRow.conversionRate : null;
                            return (
                              <tr key={r.userId ?? r.userName} className="border-b last:border-0 hover:bg-muted/30">
                                <td className="py-2 pr-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-full bg-indigo-500/15 flex items-center justify-center text-xs font-bold text-indigo-500 shrink-0">
                                      {r.userName.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-1 font-medium">
                                        {rankIcon}
                                        {r.userName}
                                      </div>
                                      {r.userEmail && <div className="text-xs text-muted-foreground">{r.userEmail}</div>}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2 pr-3 text-right">{r.totalDeals}</td>
                                <td className="py-2 pr-3 text-right font-medium text-emerald-600">{r.fundedDeals}</td>
                                <td className="py-2 pr-3 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <div className="w-12 bg-muted rounded-full h-1.5">
                                      <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${Math.min(r.conversionRate, 100)}%` }} />
                                    </div>
                                    <span className="text-xs font-medium w-8 text-right">{r.conversionRate.toFixed(0)}%</span>
                                  </div>
                                </td>
                                <td className="py-2 pr-3 text-right">{fmt(r.totalVolume)}</td>
                                <td className="py-2 pr-3 text-right font-semibold">{fmt(r.fundedVolume)}</td>
                                <td className="py-2 pr-3 text-right">{r.avgLtv.toFixed(1)}%</td>
                                <td className="py-2 pr-3 text-right">{r.avgRate.toFixed(2)}%</td>
                                {compareEnabled && loPerformanceQ.data?.prior && (
                                  <td className="py-2 pr-3 text-right">
                                    {priorRow ? (
                                      <div className="flex flex-col items-end gap-0.5">
                                        {volDiff !== null && (
                                          <span className={`text-xs font-medium ${volDiff >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                                            {volDiff >= 0 ? "↑" : "↓"} {fmt(Math.abs(volDiff))}
                                          </span>
                                        )}
                                        {convDiff !== null && (
                                          <span className={`text-[10px] ${convDiff >= 0 ? "text-emerald-500" : "text-red-400"}`}>
                                            conv {convDiff >= 0 ? "+" : ""}{convDiff.toFixed(1)}%
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">New</span>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader><CardTitle className="text-sm">Portfolio KPI Summary</CardTitle></CardHeader>
              <CardContent>
                {kpisQ.isLoading ? <Skeleton className="h-32 w-full" /> : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "Total AUM", value: fmt(kpis?.totalAUM ?? 0), desc: "Active loan principal" },
                      { label: "Avg LTV", value: `${(kpis?.avgLtv ?? 0).toFixed(1)}%`, desc: "Across all deals" },
                      { label: "WAIR", value: `${(kpis?.wair ?? 0).toFixed(2)}%`, desc: "Weighted avg interest rate" },
                      { label: "WAM", value: `${(kpis?.wam ?? 0).toFixed(0)} months`, desc: "Weighted avg maturity" },
                      { label: "Portfolio Yield", value: `${(kpis?.portfolioYield ?? 0).toFixed(2)}%`, desc: "Interest paid / orig principal" },
                      { label: "Delinquency Rate", value: `${(kpis?.delinquencyRate ?? 0).toFixed(1)}%`, desc: `${kpis?.delinquentLoans ?? 0} delinquent loans` },
                      { label: "Conversion Rate", value: `${(kpis?.conversionRate ?? 0).toFixed(1)}%`, desc: "Deals that funded" },
                      { label: "Active Loans", value: num(kpis?.activeLoans ?? 0), desc: `of ${num(kpis?.totalLoans ?? 0)} total` },
                    ].map(item => (
                      <div key={item.label} className="border rounded-lg p-3 bg-muted/20">
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                        <p className="text-lg font-bold mt-1">{item.value}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Fund Performance Tab ────────────────────────────────────────── */}
        <TabsContent value="funds" className="space-y-4 mt-4">
          <div className="flex justify-end mb-2"><Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => openScheduleFor("fund_performance", "Fund Performance Report")}><CalendarClock className="w-3.5 h-3.5" /> Schedule This Report</Button></div>
          {fundsQ.isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader><CardTitle className="text-sm">Fund NAV Comparison</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={fundsQ.data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} />
                        <Bar dataKey="totalNav" fill="#6366f1" radius={[4, 4, 0, 0]} name="NAV" />
                        <Bar dataKey="targetSize" fill="#e2e8f0" radius={[4, 4, 0, 0]} name="Target" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-sm">Capital Call Collection Rate</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={fundsQ.data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} tickFormatter={pct} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => pct(v)} />
                        <Bar dataKey="collectionRate" fill="#22c55e" radius={[4, 4, 0, 0]} name="Collection %" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Fund Summary Table</CardTitle>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => exportCsv(fundsQ.data ?? [], "fund-performance.csv")}>
                    <Download className="w-3 h-3" /> Export
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-xs">
                          <th className="text-left py-2 pr-4">Fund</th>
                          <th className="text-left py-2 pr-4">Status</th>
                          <th className="text-right py-2 pr-4">Target</th>
                          <th className="text-right py-2 pr-4">NAV</th>
                          <th className="text-right py-2 pr-4">Investors</th>
                          <th className="text-right py-2 pr-4">Committed</th>
                          <th className="text-right py-2 pr-4">Called</th>
                          <th className="text-right py-2">Collection %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(fundsQ.data ?? []).map((f: any) => (
                          <tr key={f.id} className="border-b last:border-0 hover:bg-muted/30">
                            <td className="py-2 pr-4 font-medium">{f.name}</td>
                            <td className="py-2 pr-4">
                              <Badge variant={f.status === "active" ? "default" : "secondary"} className="text-xs">{f.status}</Badge>
                            </td>
                            <td className="py-2 pr-4 text-right">{fmt(f.targetSize)}</td>
                            <td className="py-2 pr-4 text-right font-medium">{fmt(f.totalNav)}</td>
                            <td className="py-2 pr-4 text-right">{f.investorCount}</td>
                            <td className="py-2 pr-4 text-right">{fmt(f.totalCommitted)}</td>
                            <td className="py-2 pr-4 text-right">{fmt(f.totalCapitalCalled)}</td>
                            <td className="py-2 text-right">
                              <span className={f.collectionRate >= 80 ? "text-emerald-600 font-semibold" : f.collectionRate >= 50 ? "text-amber-600 font-semibold" : "text-red-600 font-semibold"}>
                                {f.collectionRate}%
                              </span>
                            </td>
                          </tr>
                        ))}
                        {(fundsQ.data ?? []).length === 0 && (
                          <tr><td colSpan={8} className="py-8 text-center text-muted-foreground text-sm">No funds found</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ── Scheduled Reports Tab ─────────────────────────────────────── */}
        <TabsContent value="scheduled" className="space-y-6 mt-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Scheduled Reports</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Automate report delivery to your team via email</p>
            </div>
            <Button size="sm" className="gap-1.5" onClick={() => setShowScheduleDialog(true)}>
              <Plus className="w-4 h-4" /> New Schedule
            </Button>
          </div>

          {/* ── Delivery Health Summary Card ──────────────────────────────── */}
          {deliveryHealth && (
            <div className="grid grid-cols-3 gap-3">
              <Card className="border shadow-sm">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Active Schedules</p>
                      <p className="text-lg font-semibold leading-tight">{deliveryHealth.totalActive}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border shadow-sm">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2">
                    <XCircle className={`w-4 h-4 flex-shrink-0 ${deliveryHealth.schedulesWithFailures > 0 ? "text-destructive" : "text-muted-foreground"}`} />
                    <div>
                      <p className="text-xs text-muted-foreground">With Recent Failures</p>
                      <p className={`text-lg font-semibold leading-tight ${deliveryHealth.schedulesWithFailures > 0 ? "text-destructive" : ""}`}>{deliveryHealth.schedulesWithFailures}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border shadow-sm">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Last Successful Run</p>
                      <p className="text-sm font-medium leading-tight">{deliveryHealth.lastSuccessfulRun ? relativeTime(deliveryHealth.lastSuccessfulRun) : "No runs yet"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {scheduledQ.isLoading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
          ) : !scheduledQ.data || scheduledQ.data.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CalendarClock className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm font-medium text-muted-foreground">No scheduled reports yet</p>
                <p className="text-xs text-muted-foreground mt-1">Create a schedule to automatically deliver reports to your team</p>
                <Button size="sm" className="mt-4 gap-1.5" onClick={() => setShowScheduleDialog(true)}>
                  <Plus className="w-4 h-4" /> Create First Schedule
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {scheduledQ.data.map((s) => {
                const recipients: string[] = JSON.parse(s.recipients || "[]");
                const reportLabels: Record<string, string> = {
                  portfolio_summary: "Portfolio Summary",
                  origination_trend: "Origination Trend",
                  pipeline_funnel: "Pipeline Funnel",
                  lo_performance: "LO Performance",
                  fund_performance: "Fund Performance",
                  delinquency_report: "Delinquency Report",
                  construction_draws: "Construction Draws",
                };
                return (
                  <Card key={s.id} className={`border ${s.isActive ? "" : "opacity-60"}` }>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-semibold truncate">{s.name}</p>
                            <Badge variant={s.isActive ? "default" : "secondary"} className="text-[10px] px-1.5 py-0">
                              {s.isActive ? "Active" : "Paused"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {reportLabels[s.reportType] ?? s.reportType} · {s.frequency.charAt(0).toUpperCase() + s.frequency.slice(1)}
                            {s.format && <span className="ml-1.5"><Badge variant="outline" className="text-[10px] px-1 py-0 uppercase">{s.format}</Badge></span>}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Recipients: {recipients.join(", ") || "—"}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            <span className="font-medium">Last run:</span>{" "}
                            {s.lastRunAt
                              ? <span title={new Date(s.lastRunAt).toLocaleString()}>{relativeTime(s.lastRunAt)}</span>
                              : <span className="italic">Never run</span>
                            }
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            <span className="font-medium">Next run:</span>{" "}
                            {s.nextRunAt && s.isActive
                              ? <span title={new Date(s.nextRunAt).toLocaleString()}>{relativeTime(s.nextRunAt)}</span>
                              : <span className="italic">Not scheduled</span>
                            }
                          </p>
                          {/* Muted indicator */}
                          {s.mutedUntil && new Date(s.mutedUntil) > new Date() && (
                            <p className="mt-1 flex items-center gap-1">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-amber-600 border-amber-300">
                                <BellOff className="w-2.5 h-2.5 mr-1" /> Muted until {relativeTime(s.mutedUntil)}
                              </Badge>
                            </p>
                          )}
                          {/* Failure badge — hidden when muted */}
                          {(failCounts[s.id] ?? 0) > 0 && !(s.mutedUntil && new Date(s.mutedUntil) > new Date()) && (
                            <p className="mt-1 flex items-center gap-1.5">
                              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                                {failCounts[s.id]} failed in last 7 days
                              </Badge>
                              <Button
                                size="sm" variant="ghost"
                                className="h-5 text-[10px] px-1.5 py-0 text-muted-foreground hover:text-destructive"
                                title="Acknowledge and dismiss failure badge"
                                onClick={() => clearFailuresMutation.mutate({ scheduleId: s.id })}
                              >
                                Clear
                              </Button>
                              <Button
                                size="sm" variant="ghost"
                                className="h-5 text-[10px] px-1.5 py-0 text-muted-foreground hover:text-amber-600"
                                title="Mute failure badge for 24 hours while investigating"
                                onClick={() => muteScheduleMutation.mutate({ scheduleId: s.id })}
                              >
                                <BellOff className="w-2.5 h-2.5 mr-0.5" /> Mute 24h
                              </Button>
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Button
                            size="sm" variant="ghost" className="h-8 text-xs"
                            onClick={() => toggleSchedule.mutate({ id: s.id, isActive: !s.isActive })}
                          >
                            {s.isActive ? "Pause" : "Resume"}
                          </Button>
                          <Button
                            size="sm" variant="ghost" className="h-8 text-xs gap-1 text-indigo-600 hover:text-indigo-700"
                            title="Run this report now and send to recipients"
                            disabled={runningNowId === s.id}
                            onClick={() => { setRunningNowId(s.id); runNowMutation.mutate({ id: s.id }); }}
                          >
                            {runningNowId === s.id ? <><Activity className="w-3.5 h-3.5 animate-spin" /> Running…</> : <><Activity className="w-3.5 h-3.5" /> Run Now</>}
                          </Button>
                          <Button
                            size="sm" variant="ghost" className="h-8 text-xs gap-1"
                            title="Send a test email now"
                            onClick={() => {
                              const recips = (() => { try { return JSON.parse(s.recipients) as string[]; } catch { return []; } })();
                              if (!recips.length) { toast.error("No recipients configured"); return; }
                              sendTestDigest.mutate({ recipients: recips });
                            }}
                          >
                            <Send className="w-3.5 h-3.5" /> Test
                          </Button>
                          <Button
                            size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            title="Edit schedule"
                            onClick={() => {
                              const recips = (() => { try { return (JSON.parse(s.recipients) as string[]).join(", "); } catch { return ""; } })();
                              setEditScheduleId(s.id);
                              setEditSchedName(s.name);
                              setEditSchedType(s.reportType);
                              setEditSchedFreq(s.frequency);
                              setEditSchedRecipients(recips);
                              setEditSchedFormat((s.format ?? "csv") as "csv" | "pdf");
                            }}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            title="Delivery history"
                            onClick={() => setHistoryScheduleId(s.id)}
                          >
                            <History className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
                            onClick={() => { if (confirm("Delete this schedule?")) deleteSchedule.mutate({ id: s.id }); }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* ── Audit Log Export Settings Card ─────────────────────────── */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Audit Log Export</h3>
            <Card className="border">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Automated Audit Log Delivery</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {tenantSettingsQ.data?.auditLogExportEnabled
                        ? <>
                            <Badge variant="default" className="text-[10px] px-1.5 py-0 mr-1.5">Active</Badge>
                            Cadence: <span className="font-medium capitalize">{tenantSettingsQ.data?.auditLogExportCadence ?? "weekly"}</span>
                            {" · "}
                            Delivery hour: <span className="font-medium">{tenantSettingsQ.data?.auditLogExportHour ?? 7}:00</span>
                          </>
                        : <><Badge variant="secondary" className="text-[10px] px-1.5 py-0 mr-1.5">Disabled</Badge>Audit log export is currently off</>
                      }
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Configure recipients and cadence in Tenant Settings.
                    </p>
                  </div>
                  <Button
                    size="sm" variant="outline" className="gap-1.5 flex-shrink-0"
                    onClick={() => window.location.href = "/tenants"}
                  >
                    <Settings className="w-3.5 h-3.5" /> Configure in Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
         {/* ── Broker Report Tab ────────────────────────────────────────── */}
        <TabsContent value="brokers" className="space-y-6 mt-4">
          <BrokerReportTab />
        </TabsContent>
        {/* ── Construction Draws Report Tab ──────────────────────────────── */}
        <TabsContent value="construction_draws" className="space-y-6 mt-4">
          <ConstructionDrawsReportTab />
        </TabsContent>
        {/* ── Loan Tape Export Tab ─────────────────────────────────────────── */}
        <TabsContent value="loan_tape" className="space-y-6 mt-4">
          <LoanTapeExportTab />
        </TabsContent>
        {/* ── Geographic Portfolio Heat Map Tab ──────────────────────────────────────────────────────────────────── */}
        <TabsContent value="geo_map" className="space-y-6 mt-4">
          <GeoMapTab />
        </TabsContent>
      </Tabs>
      {/* ── Create Schedule Dialog ─────────────────────────────────────────── */}
      <Dialog open={showScheduleDialog} onOpenChange={setShowScheduleDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Scheduled Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs mb-1 block">Report Name</Label>
              <Input placeholder="e.g. Weekly Portfolio Summary" value={schedName} onChange={e => setSchedName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Report Type</Label>
              <Select value={schedType} onValueChange={setSchedType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="portfolio_summary">Portfolio Summary</SelectItem>
                  <SelectItem value="origination_trend">Origination Trend</SelectItem>
                  <SelectItem value="pipeline_funnel">Pipeline Funnel</SelectItem>
                  <SelectItem value="lo_performance">LO Performance</SelectItem>
                  <SelectItem value="fund_performance">Fund Performance</SelectItem>
                  <SelectItem value="delinquency_report">Delinquency Report</SelectItem>
                  <SelectItem value="construction_draws">Construction Draws</SelectItem>
                  <SelectItem value="broker_report">Broker Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Frequency</Label>
              <Select value={schedFreq} onValueChange={setSchedFreq}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {schedFreq === "weekly" && (
              <div>
                <Label className="text-xs mb-1 block">Day of Week</Label>
                <Select value={schedDayOfWeek} onValueChange={setSchedDayOfWeek}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((d, i) => (
                      <SelectItem key={i} value={String(i)}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(schedFreq === "monthly" || schedFreq === "quarterly") && (
              <div>
                <Label className="text-xs mb-1 block">Day of Month</Label>
                <Select value={schedDayOfMonth} onValueChange={setSchedDayOfMonth}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map(d => (
                      <SelectItem key={d} value={String(d)}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs mb-1 block">Recipients (comma-separated emails)</Label>
              <Input placeholder="alice@example.com, bob@example.com" value={schedRecipients} onChange={e => setSchedRecipients(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Delivery Format</Label>
              <Select value={schedFormat} onValueChange={(v) => setSchedFormat(v as "csv" | "pdf")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV (spreadsheet attachment)</SelectItem>
                  <SelectItem value="pdf">PDF (formatted report)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowScheduleDialog(false)}>Cancel</Button>
            <Button
              disabled={createSchedule.isPending || !schedName.trim() || !schedRecipients.trim()}
              onClick={() => {
                const emails = schedRecipients.split(",").map(e => e.trim()).filter(Boolean);
                createSchedule.mutate({
                  name: schedName.trim(),
                  reportType: schedType as any,
                  frequency: schedFreq as any,
                  dayOfWeek: schedFreq === "weekly" ? Number(schedDayOfWeek) : undefined,
                  dayOfMonth: (schedFreq === "monthly" || schedFreq === "quarterly") ? Number(schedDayOfMonth) : undefined,
                  recipients: emails,
                  format: schedFormat,
                });
              }}
            >
              {createSchedule.isPending ? "Creating..." : "Create Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* ── Edit Schedule Dialog ─────────────────────────────────────────── */}
      <Dialog open={editScheduleId !== null} onOpenChange={(open) => { if (!open) setEditScheduleId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Scheduled Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs mb-1 block">Report Name</Label>
              <Input placeholder="e.g. Weekly Portfolio Summary" value={editSchedName} onChange={e => setEditSchedName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Report Type</Label>
              <Select value={editSchedType} onValueChange={setEditSchedType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="portfolio_summary">Portfolio Summary</SelectItem>
                  <SelectItem value="origination_trend">Origination Trend</SelectItem>
                  <SelectItem value="pipeline_funnel">Pipeline Funnel</SelectItem>
                  <SelectItem value="lo_performance">LO Performance</SelectItem>
                  <SelectItem value="fund_performance">Fund Performance</SelectItem>
                  <SelectItem value="delinquency_report">Delinquency Report</SelectItem>
                  <SelectItem value="construction_draws">Construction Draws</SelectItem>
                  <SelectItem value="broker_report">Broker Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Frequency</Label>
              <Select value={editSchedFreq} onValueChange={setEditSchedFreq}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Recipients (comma-separated emails)</Label>
              <Input placeholder="alice@example.com, bob@example.com" value={editSchedRecipients} onChange={e => setEditSchedRecipients(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Delivery Format</Label>
              <Select value={editSchedFormat} onValueChange={(v) => setEditSchedFormat(v as "csv" | "pdf")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV (spreadsheet attachment)</SelectItem>
                  <SelectItem value="pdf">PDF (formatted report)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditScheduleId(null)}>Cancel</Button>
            <Button
              disabled={updateSchedule.isPending || !editSchedName.trim() || !editSchedRecipients.trim()}
              onClick={() => {
                if (!editScheduleId) return;
                const emails = editSchedRecipients.split(",").map(e => e.trim()).filter(Boolean);
                updateSchedule.mutate({
                  id: editScheduleId,
                  name: editSchedName.trim(),
                  reportType: editSchedType as any,
                  frequency: editSchedFreq as any,
                  recipients: emails,
                  format: editSchedFormat,
                });
              }}
            >
              {updateSchedule.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delivery History Sheet */}
      <Sheet open={historyScheduleId !== null} onOpenChange={(open) => { if (!open) setHistoryScheduleId(null); }}>
        <SheetContent className="w-[480px] sm:max-w-[480px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Delivery History</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            {deliveryHistoryQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!deliveryHistoryQ.isLoading && (!deliveryHistoryQ.data || deliveryHistoryQ.data.length === 0) && (
              <p className="text-sm text-muted-foreground italic">No delivery attempts recorded yet.</p>
            )}
            {deliveryHistoryQ.data && deliveryHistoryQ.data.length > 0 && (
              <div className="space-y-2">
                {deliveryHistoryQ.data.map((d) => {
                  const recips: string[] = (() => { try { return JSON.parse(d.recipients); } catch { return []; } })();
                  return (
                    <div key={d.id} className="border rounded p-3 text-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-semibold ${d.status === "success" ? "text-green-600" : "text-red-600"}`}>
                          {d.status === "success" ? "✓ Success" : "✗ Failed"}
                        </span>
                        <span className="text-xs text-muted-foreground" title={new Date(d.sentAt).toLocaleString()}>
                          {relativeTime(d.sentAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">Recipients: {recips.join(", ") || "—"}</p>
                      {d.rowCount != null && d.rowCount > 0 && (
                        <p className="text-xs text-muted-foreground">{d.rowCount} rows</p>
                      )}
                      {d.errorMessage && (
                        <p className="text-xs text-red-500 mt-1">{d.errorMessage}</p>
                      )}
                      {d.status === "failure" && historyScheduleId !== null && (
                        <Button
                          size="sm" variant="outline" className="mt-2 h-7 text-xs gap-1"
                          disabled={runningNowId === historyScheduleId}
                          onClick={() => {
                            setRunningNowId(historyScheduleId);
                            runNowMutation.mutate({ id: historyScheduleId });
                          }}
                        >
                          <Activity className="w-3 h-3" /> Resend
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ── Loan Tape Export Tab ──────────────────────────────────────────────────────
function LoanTapeExportTab() {
  const [statuses, setStatuses] = useState<string[]>([]);
  const [minPrincipal, setMinPrincipal] = useState("");
  const [maxPrincipal, setMaxPrincipal] = useState("");
  const [fundedAfter, setFundedAfter] = useState("");
  const [fundedBefore, setFundedBefore] = useState("");
  const [maturingBefore, setMaturingBefore] = useState("");
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [enabled, setEnabled] = useState(false);

  const { data: summary, isLoading: summaryLoading } = trpc.loans.getLoanTapeSummary.useQuery();

  const { data: tape, isFetching } = trpc.loans.generateLoanTape.useQuery(
    {
      statuses: statuses.length ? statuses : undefined,
      minPrincipal: minPrincipal ? parseFloat(minPrincipal) : undefined,
      maxPrincipal: maxPrincipal ? parseFloat(maxPrincipal) : undefined,
      fundedAfter: fundedAfter || undefined,
      fundedBefore: fundedBefore || undefined,
      maturingBefore: maturingBefore || undefined,
      format,
    },
    { enabled }
  );

  function handleGenerate() {
    setEnabled(true);
  }

  function handleDownload() {
    if (!tape) return;
    if (tape.format === "csv" && tape.csv) {
      const blob = new Blob([tape.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `loan-tape-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } else if (tape.format === "json" && tape.rows) {
      const blob = new Blob([JSON.stringify(tape.rows, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `loan-tape-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    toast.success(`Loan tape downloaded (${tape.count} loans)`);
  }

  const STATUS_OPTIONS = ["active", "delinquent", "default", "paid_off", "foreclosure", "in_workout"];

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground font-medium">Total Loans</p>
            {summaryLoading ? <Skeleton className="h-7 w-16 mt-1" /> : <p className="text-2xl font-bold text-indigo-500 mt-1">{summary?.totalCount ?? 0}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground font-medium">Total UPB</p>
            {summaryLoading ? <Skeleton className="h-7 w-24 mt-1" /> : <p className="text-2xl font-bold text-emerald-500 mt-1">{fmt(summary?.totalUPB ?? 0)}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground font-medium">Avg LTV</p>
            {summaryLoading ? <Skeleton className="h-7 w-16 mt-1" /> : <p className="text-2xl font-bold text-amber-500 mt-1">{pct(summary?.avgLtv ?? 0)}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground font-medium">Avg Rate</p>
            {summaryLoading ? <Skeleton className="h-7 w-16 mt-1" /> : <p className="text-2xl font-bold text-purple-500 mt-1">{pct(summary?.avgRate ?? 0)}</p>}
          </CardContent>
        </Card>
      </div>

      {/* Filter panel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Export Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs mb-1 block">Loan Statuses</Label>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_OPTIONS.map(s => (
                  <Badge
                    key={s}
                    variant={statuses.includes(s) ? "default" : "outline"}
                    className="cursor-pointer text-xs capitalize"
                    onClick={() => setStatuses(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
                  >
                    {s.replace(/_/g, " ")}
                  </Badge>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">Leave blank for all statuses</p>
            </div>
            <div className="space-y-2">
              <div>
                <Label className="text-xs mb-1 block">Min Principal ($)</Label>
                <Input type="number" placeholder="0" value={minPrincipal} onChange={e => setMinPrincipal(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Max Principal ($)</Label>
                <Input type="number" placeholder="No limit" value={maxPrincipal} onChange={e => setMaxPrincipal(e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-2">
              <div>
                <Label className="text-xs mb-1 block">Funded After</Label>
                <Input type="date" value={fundedAfter} onChange={e => setFundedAfter(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Funded Before</Label>
                <Input type="date" value={fundedBefore} onChange={e => setFundedBefore(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Maturing Before</Label>
                <Input type="date" value={maturingBefore} onChange={e => setMaturingBefore(e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 pt-2">
            <div>
              <Label className="text-xs mb-1 block">Format</Label>
              <Select value={format} onValueChange={v => setFormat(v as "csv" | "json")}>
                <SelectTrigger className="h-8 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 mt-4">
              <Button size="sm" onClick={() => { setEnabled(false); setTimeout(handleGenerate, 50); }} disabled={isFetching} className="gap-1.5">
                {isFetching ? <><Activity className="w-3.5 h-3.5 animate-spin" /> Generating…</> : <><BarChart2 className="w-3.5 h-3.5" /> Generate</>}
              </Button>
              {tape && (
                <Button size="sm" variant="outline" onClick={handleDownload} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" /> Download ({tape.count} loans)
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preview table */}
      {tape && tape.format === "json" && tape.rows && tape.rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Preview — first 10 rows</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="text-xs w-full border-collapse">
                <thead>
                  <tr>
                    {Object.keys(tape.rows[0]).slice(0, 12).map(k => (
                      <th key={k} className="text-left px-2 py-1.5 border-b border-border font-medium text-muted-foreground whitespace-nowrap">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tape.rows.slice(0, 10).map((row, i) => (
                    <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                      {Object.values(row).slice(0, 12).map((v, j) => (
                        <td key={j} className="px-2 py-1.5 whitespace-nowrap">{String(v ?? "")}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Geographic Portfolio Heat Map Tab ────────────────────────────────────────
// State abbreviation → full name map for tooltip labels
const STATE_NAMES: Record<string, string> = {
  AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",
  CO:"Colorado",CT:"Connecticut",DE:"Delaware",FL:"Florida",GA:"Georgia",
  HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",
  KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",
  MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",
  MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",
  NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",
  OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",
  SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",
  VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming",
  DC:"Washington D.C.",
};

// Risk tier colours (Tailwind-compatible hex values)
const RISK_COLORS: Record<string, string> = {
  low: "#22c55e",
  medium: "#f59e0b",
  high: "#f97316",
  critical: "#ef4444",
};

function GeoMapTab() {
  const { data, isLoading, error } = trpc.loans.getPortfolioGeoSummary.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const [metric, setMetric] = useState<"upb" | "count" | "ltv" | "dpd">("upb");
  const [selectedState, setSelectedState] = useState<string | null>(null);

  const states = data?.states ?? [];
  const alerts = data?.concentrationAlerts ?? [];

  // Derive max value for the chosen metric (for colour scaling)
  const maxValue = useMemo(() => {
    if (!states.length) return 1;
    if (metric === "upb") return Math.max(...states.map(s => s.totalUpb), 1);
    if (metric === "count") return Math.max(...states.map(s => s.loanCount), 1);
    if (metric === "ltv") return Math.max(...states.map(s => s.avgLtv), 1);
    return Math.max(...states.map(s => s.avgDpd), 1);
  }, [states, metric]);

  // Build a lookup map keyed by state abbreviation
  const stateMap = useMemo(() => {
    const m: Record<string, typeof states[0]> = {};
    for (const s of states) m[s.state] = s;
    return m;
  }, [states]);

  const selectedData = selectedState ? stateMap[selectedState] : null;

  function metricValue(s: typeof states[0]) {
    if (metric === "upb") return s.totalUpb;
    if (metric === "count") return s.loanCount;
    if (metric === "ltv") return s.avgLtv;
    return s.avgDpd;
  }

  function metricLabel(v: number) {
    if (metric === "upb") return fmt(v);
    if (metric === "count") return `${v} loans`;
    if (metric === "ltv") return `${v.toFixed(1)}% LTV`;
    return `${v.toFixed(0)} DPD`;
  }

  // Intensity colour: interpolate from light indigo → deep indigo based on ratio
  function intensityColor(s: typeof states[0]) {
    const ratio = maxValue > 0 ? metricValue(s) / maxValue : 0;
    // Use risk tier colour blended with intensity
    const base = RISK_COLORS[s.riskTier];
    // Return the base risk colour at varying opacity
    return { color: base, opacity: 0.2 + ratio * 0.75 };
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-red-500 text-sm">Failed to load geographic data: {error.message}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          label="Total Portfolio UPB"
          value={fmt(data?.totalUpb ?? 0)}
          icon={<DollarSign className="w-4 h-4" />}
          color="text-indigo-500"
        />
        <KpiCard
          label="Total Loans"
          value={num(data?.totalLoanCount ?? 0)}
          icon={<BarChart2 className="w-4 h-4" />}
          color="text-blue-500"
        />
        <KpiCard
          label="States Represented"
          value={String(states.length)}
          icon={<MapPin className="w-4 h-4" />}
          color="text-emerald-500"
        />
        <KpiCard
          label="Concentration Alerts"
          value={String(alerts.length)}
          icon={<AlertTriangle className="w-4 h-4" />}
          color={alerts.length > 0 ? "text-amber-500" : "text-muted-foreground"}
          trend={alerts.length > 0 ? "down" : "neutral"}
        />
      </div>

      {/* Concentration Alerts */}
      {alerts.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Geographic Concentration Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="space-y-2">
              {alerts.map(alert => (
                <div key={alert.state} className={`flex items-start gap-3 rounded-lg px-3 py-2 ${alert.severity === "critical" ? "bg-red-500/10 border border-red-500/20" : "bg-amber-500/10 border border-amber-500/20"}`}>
                  <Badge variant="outline" className={`shrink-0 text-xs ${alert.severity === "critical" ? "border-red-500 text-red-500" : "border-amber-500 text-amber-500"}`}>
                    {alert.severity.toUpperCase()}
                  </Badge>
                  <p className="text-xs text-muted-foreground">{alert.message}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metric selector + Table/Chart */}
      <Card>
        <CardHeader className="pb-3 pt-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-500" />
              State-Level Portfolio Distribution
            </CardTitle>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Metric:</Label>
              <Select value={metric} onValueChange={(v) => setMetric(v as typeof metric)}>
                <SelectTrigger className="h-7 text-xs w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upb">Total UPB</SelectItem>
                  <SelectItem value="count">Loan Count</SelectItem>
                  <SelectItem value="ltv">Avg LTV</SelectItem>
                  <SelectItem value="dpd">Avg DPD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          {states.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <MapPin className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">No geographic data available.</p>
              <p className="text-xs mt-1">Ensure loans have a Property State set.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Bar chart */}
              <div className="lg:col-span-2">
                <p className="text-xs text-muted-foreground mb-2">Top 15 States by {metric === "upb" ? "UPB" : metric === "count" ? "Loan Count" : metric === "ltv" ? "Avg LTV" : "Avg DPD"}</p>
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart
                    data={states.slice(0, 15).map(s => ({
                      state: s.state,
                      value: metricValue(s),
                      riskTier: s.riskTier,
                    }))}
                    margin={{ top: 4, right: 8, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="state" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => metric === "upb" ? fmt(v) : metric === "count" ? String(v) : `${v.toFixed(0)}${metric === "ltv" || metric === "dpd" ? "" : ""}`} />
                    <Tooltip
                      formatter={(v: number) => [metricLabel(v), metric === "upb" ? "Total UPB" : metric === "count" ? "Loan Count" : metric === "ltv" ? "Avg LTV" : "Avg DPD"]}
                      labelFormatter={(label) => STATE_NAMES[label] ?? label}
                      contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }}
                    />
                    <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                      {states.slice(0, 15).map((s, i) => {
                        const { color, opacity } = intensityColor(s);
                        return <Cell key={i} fill={color} fillOpacity={opacity} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* State detail panel */}
              <div>
                <p className="text-xs text-muted-foreground mb-2">Click a state row for details</p>
                <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
                  {states.map(s => {
                    const { color, opacity } = intensityColor(s);
                    return (
                      <button
                        key={s.state}
                        onClick={() => setSelectedState(prev => prev === s.state ? null : s.state)}
                        className={`w-full text-left rounded-lg px-3 py-2 border transition-colors text-xs ${selectedState === s.state ? "border-indigo-500 bg-indigo-500/10" : "border-border hover:bg-muted/50"}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{s.state}</span>
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0"
                            style={{ borderColor: color, color }}
                          >
                            {s.riskTier}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between mt-0.5 text-muted-foreground">
                          <span>{s.loanCount} loan{s.loanCount !== 1 ? "s" : ""}</span>
                          <span>{fmt(s.totalUpb)}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${s.concentrationPct}%`, background: color, opacity }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground">{s.concentrationPct.toFixed(1)}% of portfolio</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selected state detail card */}
      {selectedData && (
        <Card className="border-indigo-500/30">
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-500" />
              {STATE_NAMES[selectedData.state] ?? selectedData.state} — Detailed Metrics
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Loan Count</p>
                <p className="text-xl font-bold text-indigo-500 mt-1">{num(selectedData.loanCount)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total UPB</p>
                <p className="text-xl font-bold text-blue-500 mt-1">{fmt(selectedData.totalUpb)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg LTV</p>
                <p className="text-xl font-bold text-amber-500 mt-1">{pct(selectedData.avgLtv)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg Interest Rate</p>
                <p className="text-xl font-bold text-emerald-500 mt-1">{pct(selectedData.avgInterestRate)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg DPD</p>
                <p className="text-xl font-bold text-orange-500 mt-1">{selectedData.avgDpd.toFixed(0)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Delinquent Loans</p>
                <p className="text-xl font-bold text-red-500 mt-1">{num(selectedData.delinquentCount)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Portfolio Concentration</p>
                <p className="text-xl font-bold text-purple-500 mt-1">{pct(selectedData.concentrationPct)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 border border-border p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Risk Tier</p>
                <p className="text-xl font-bold mt-1" style={{ color: RISK_COLORS[selectedData.riskTier] }}>
                  {selectedData.riskTier.charAt(0).toUpperCase() + selectedData.riskTier.slice(1)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Risk tier legend */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <p className="text-xs font-medium text-muted-foreground mb-3">Risk Tier Legend</p>
          <div className="flex flex-wrap gap-4">
            {(["low", "medium", "high", "critical"] as const).map(tier => (
              <div key={tier} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ background: RISK_COLORS[tier] }} />
                <span className="text-xs capitalize">{tier}</span>
                <span className="text-[10px] text-muted-foreground">
                  {tier === "low" ? "(DPD<10, Delinq<5%)" :
                   tier === "medium" ? "(DPD 10-29, Delinq 5-14%)" :
                   tier === "high" ? "(DPD 30-89, Delinq 15-29%)" :
                   "(DPD≥90 or Delinq≥30%)"}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
