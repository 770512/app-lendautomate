import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Bell,
  Bot,
  User,
  Clock,
  TrendingUp,
  TrendingDown,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Trophy,
  BarChart2,
  Download,
  Calendar,
  Moon,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ─── Types ────────────────────────────────────────────────────────────────────
type PresetKey = "7" | "30" | "90" | "custom";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00Z");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoIso(n: number) {
  const d = new Date(Date.now() - n * 86400000);
  return d.toISOString().slice(0, 10);
}

// ─── Delta Badge Helper ──────────────────────────────────────────────────────
function DeltaBadge({ current, prior }: { current: number; prior: number }) {
  if (prior === 0 && current === 0) return null;
  if (prior === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-full px-1.5 py-0.5">
        <ArrowUp className="w-3 h-3" />
        New
      </span>
    );
  }
  const pct = Math.round(((current - prior) / prior) * 100);
  const isUp = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium rounded-full px-1.5 py-0.5 border ${
      isUp
        ? "text-emerald-600 bg-emerald-50 border-emerald-100"
        : "text-red-600 bg-red-50 border-red-100"
    }`}>
      {isUp ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
      {isUp ? "+" : ""}{pct}%
    </span>
  );
}
// ─── Main Component ───────────────────────────────────────────────────────────
export default function ReminderAnalytics() {
  const [preset, setPreset] = useState<PresetKey>("30");
  const [customStart, setCustomStart] = useState(daysAgoIso(30));
  const [customEnd, setCustomEnd] = useState(todayIso());
  const [csvLoading, setCsvLoading] = useState(false);
  const [allLogCsvLoading, setAllLogCsvLoading] = useState(false);
  const [compareMode, setCompareMode] = useState(false);

  // Build query input based on preset
  const queryInput = useMemo(() => {
    if (preset === "custom") {
      return { startDate: customStart, endDate: customEnd };
    }
    return { days: parseInt(preset) };
  }, [preset, customStart, customEnd]);

  const numDays = preset === "custom"
    ? Math.max(1, Math.ceil((new Date(customEnd).getTime() - new Date(customStart).getTime()) / 86400000) + 1)
    : parseInt(preset);

  const { data, isLoading, error } = trpc.esign.getReminderAnalytics.useQuery(queryInput);
  // Build CSV query input with period label for self-documenting export
  const csvQueryInput = useMemo(() => {
    const base = preset === "custom"
      ? { startDate: customStart, endDate: customEnd }
      : { days: parseInt(preset) };
    const start = preset === "custom" ? customStart : daysAgoIso(parseInt(preset));
    const end = preset === "custom" ? customEnd : todayIso();
    const periodLabel = preset === "custom"
      ? `${customStart} to ${customEnd}`
      : `Last ${preset} days (${start} to ${end})`;
    return { ...base, periodLabel };
  }, [preset, customStart, customEnd]);
  const csvQuery = trpc.esign.getAnalyticsCsv.useQuery(csvQueryInput, { enabled: false });
  const allLogCsvQuery = trpc.esign.getTenantWideLogCsv.useQuery(csvQueryInput, { enabled: false });
  const { data: prevData } = trpc.esign.getPreviousPeriodAnalytics.useQuery(queryInput, { enabled: compareMode });
  const { data: snoozeLeaderboard } = trpc.esign.getSnoozeLeaderboard.useQuery(queryInput);

  // Build chart series filling gaps with 0
  const chartData = useMemo(() => {
    if (!data?.dailyVolume) return [];
    const map = new Map(data.dailyVolume.map((d) => [d.date, d]));
    const result = [];
    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const entry = map.get(key);
      // Find corresponding prev period entry (offset by numDays)
      const prevKey = new Date(d.getTime() - numDays * 86400000).toISOString().slice(0, 10);
      const prevEntry = prevData?.prevDailyVolume?.find(p => p.date === prevKey);
      result.push({
        date: key,
        label: formatDate(key),
        manual: entry?.manual ?? 0,
        auto: entry?.auto ?? 0,
        total: (entry?.manual ?? 0) + (entry?.auto ?? 0),
        rollingAvg: entry?.rollingAvg ?? null,
        prevTotal: prevEntry?.total ?? 0,
        snoozeEvents: (entry as any)?.snoozeEvents ?? 0,
        clearSnoozeEvents: (entry as any)?.clearSnoozeEvents ?? 0,
      });
    }
    return result;
  }, [data?.dailyVolume, numDays]);

  const totalManual = chartData.reduce((s, d) => s + d.manual, 0);
  const totalAuto = chartData.reduce((s, d) => s + d.auto, 0);
  const totalAll = totalManual + totalAuto;
  const totalSnooze = chartData.reduce((s, d) => s + (d.snoozeEvents ?? 0), 0);
  const totalClearSnooze = chartData.reduce((s, d) => s + (d.clearSnoozeEvents ?? 0), 0);

  // Download CSV — filename includes actual date range for compliance audits
  async function handleDownloadCsv() {
    setCsvLoading(true);
    try {
      const result = await csvQuery.refetch();
      const csv = result.data?.csv ?? "";
      if (!csv) return;
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const start = preset === "custom" ? customStart : daysAgoIso(parseInt(preset));
      const end = preset === "custom" ? customEnd : todayIso();
      a.href = url;
      a.download = `reminder-analytics-${start}-to-${end}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setCsvLoading(false);
    }
  }

  async function handleDownloadAllLogCsv() {
    setAllLogCsvLoading(true);
    try {
      const result = await allLogCsvQuery.refetch();
      const csv = result.data?.csv ?? "";
      if (!csv) return;
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.data?.filename ?? "reminder-log-all.csv";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setAllLogCsvLoading(false);
    }
  }
  const presets: { key: PresetKey; label: string }[] = [
    { key: "7", label: "7d" },
    { key: "30", label: "30d" },
    { key: "90", label: "90d" },
    { key: "custom", label: "Custom" },
  ];

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />)}
        </div>
        <div className="h-72 bg-muted rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p>Failed to load analytics. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/esign-queue">
          <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="w-4 h-4" />
            E-Sign Queue
          </Button>
        </Link>
        <div className="h-5 w-px bg-border" />
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-violet-600" />
          <h1 className="text-xl font-semibold text-foreground">Reminder Analytics</h1>
        </div>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {/* Date-range preset pills */}
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            {presets.map((p) => (
              <button
                key={p.key}
                onClick={() => setPreset(p.key)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  preset === p.key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {/* Download CSV */}
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadCsv}
              disabled={csvLoading || totalAll === 0}
              className="gap-1.5 text-xs"
              title="Export daily summary (aggregated by day)"
            >
              <Download className="w-3.5 h-3.5" />
              {csvLoading ? "Exporting…" : "Summary CSV"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadAllLogCsv}
              disabled={allLogCsvLoading}
              className="gap-1.5 text-xs border-violet-200 text-violet-700 hover:bg-violet-50"
              title="Export full reminder log for all envelopes in this date range"
            >
              <Download className="w-3.5 h-3.5" />
              {allLogCsvLoading ? "Exporting…" : "Full Log CSV"}
            </Button>
          </div>
        </div>
      </div>

      {/* Custom date range inputs */}
      {preset === "custom" && (
        <Card className="border-violet-100 bg-violet-50/30">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-end gap-4 flex-wrap">
              <Calendar className="w-5 h-5 text-violet-500 mb-1 flex-shrink-0" />
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Start Date</Label>
                <Input
                  type="date"
                  value={customStart}
                  max={customEnd}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 text-sm w-36"
                />
              </div>
              <span className="text-muted-foreground text-sm mb-1">to</span>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">End Date</Label>
                <Input
                  type="date"
                  value={customEnd}
                  min={customStart}
                  max={todayIso()}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 text-sm w-36"
                />
              </div>
              <p className="text-xs text-muted-foreground mb-1">
                {numDays} day{numDays !== 1 ? "s" : ""} selected
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Total Reminders</p>
                <p className="text-3xl font-bold text-foreground mt-1">{totalAll}</p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs text-muted-foreground">
                    in the last {preset === "custom" ? `${numDays} days` : preset + "d"}
                  </p>
                  {data?.priorTotals !== undefined && (
                    <DeltaBadge current={totalAll} prior={data.priorTotals.total} />
                  )}
                </div>
              </div>
              <Bell className="w-8 h-8 text-violet-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Manual</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{totalManual}</p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs text-muted-foreground">
                    {totalAll > 0 ? `${Math.round((totalManual / totalAll) * 100)}% of total` : "—"}
                  </p>
                  {data?.priorTotals !== undefined && (
                    <DeltaBadge current={totalManual} prior={data.priorTotals.manual} />
                  )}
                </div>
              </div>
              <User className="w-8 h-8 text-blue-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Auto-Scheduled</p>
                <p className="text-3xl font-bold text-violet-600 mt-1">{totalAuto}</p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs text-muted-foreground">
                    {totalAll > 0 ? `${Math.round((totalAuto / totalAll) * 100)}% of total` : "—"}
                  </p>
                  {data?.priorTotals !== undefined && (
                    <DeltaBadge current={totalAuto} prior={data.priorTotals.auto} />
                  )}
                </div>
              </div>
              <Bot className="w-8 h-8 text-violet-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Snooze Activity Summary */}
      {(totalSnooze > 0 || totalClearSnooze > 0) && (
        <div className="grid grid-cols-2 gap-4">
          <Card className="border-purple-100 bg-purple-50/30">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Snooze Events</p>
                  <p className="text-3xl font-bold text-purple-700 mt-1">{totalSnooze}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Envelopes snoozed in the selected period
                  </p>
                </div>
                <Moon className="w-8 h-8 text-purple-400 opacity-60" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-emerald-100 bg-emerald-50/30">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Clear-Snooze Events</p>
                  <p className="text-3xl font-bold text-emerald-700 mt-1">{totalClearSnooze}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Snoozes cleared (manual or bulk) in the selected period
                  </p>
                </div>
                <XCircle className="w-8 h-8 text-emerald-400 opacity-60" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      {/* Snooze Leaderboard */}
      {snoozeLeaderboard?.items && snoozeLeaderboard.items.length > 0 && (
        <Card className="border-purple-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Moon className="w-4 h-4 text-purple-500" />
              Most-Snoozed Envelopes
              <Badge variant="outline" className="text-xs ml-auto border-purple-200 text-purple-700">
                Top {snoozeLeaderboard.items.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">Envelopes with the most snooze events in the selected period</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="text-xs">#</TableHead>
                  <TableHead className="text-xs">Envelope</TableHead>
                  <TableHead className="text-xs text-right">Snoozes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snoozeLeaderboard.items.map((env, idx) => (
                  <TableRow key={env.envelopeId} className="text-xs">
                    <TableCell className="text-muted-foreground font-mono">{idx + 1}</TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="truncate font-medium text-foreground">{env.envelopeSubject}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className="bg-purple-100 text-purple-700 border-purple-200 text-[10px] px-1.5">
                        {env.snoozeCount}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {/* Avg Time-to-Sign */}
      {data?.avgTimeToSignDays !== null && data?.avgTimeToSignDays !== undefined && (
        <Card className="border-emerald-100 bg-emerald-50/40">
          <CardContent className="pt-5">
            <div className="flex items-center gap-4">
              <Clock className="w-9 h-9 text-emerald-500 flex-shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Avg. Time-to-Sign After Reminder</p>
                <p className="text-2xl font-bold text-emerald-700 mt-0.5">
                  {data.avgTimeToSignDays} day{data.avgTimeToSignDays !== 1 ? "s" : ""}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Measured from first reminder sent to envelope completion (selected period)
                </p>
              </div>
              <TrendingUp className="w-5 h-5 text-emerald-400 ml-auto" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daily Volume Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-violet-500" />
            Daily Reminder Volume
          </CardTitle>
          <CardDescription className="text-xs flex items-center justify-between gap-2">
            <span>Manual (blue) vs. auto-scheduled (violet) reminders · amber dashed line = 7-day rolling average</span>
            <button
              onClick={() => setCompareMode(v => !v)}
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors ${compareMode ? "bg-slate-700 text-white border-slate-700" : "bg-background text-muted-foreground border-border hover:border-slate-400"}`}
            >
              <TrendingUp className="w-3 h-3" />
              Compare to prior period
            </button>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {totalAll === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No reminders sent in the selected period</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                  interval={Math.max(0, Math.floor(numDays / 10) - 1)}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid hsl(var(--border))",
                    background: "hsl(var(--card))",
                    color: "hsl(var(--card-foreground))",
                  }}
                  labelFormatter={(label) => `Date: ${label}`}
                  formatter={(value: number, name: string) => {
                    if (name === "rollingAvg") return [value?.toFixed(1) ?? "—", "7-day avg"];
                    if (name === "manual") return [value, "Manual"];
                    if (name === "auto") return [value, "Auto-scheduled"];
                    if (name === "prevTotal") return [value, "Prior period total"];
                    if (name === "snoozeEvents") return [value, "Snoozes"];
                    if (name === "clearSnoozeEvents") return [value, "Clear-snoozes"];
                    return [value, name];
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  formatter={(value) => {
                    if (value === "manual") return "Manual";
                    if (value === "auto") return "Auto-scheduled";
                    if (value === "rollingAvg") return "7-day rolling avg";
                    if (value === "prevTotal") return "Prior period";
                    if (value === "snoozeEvents") return "Snoozes";
                    if (value === "clearSnoozeEvents") return "Clear-snoozes";
                    return value;
                  }}
                />
                <Bar dataKey="manual" name="manual" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                <Bar dataKey="auto" name="auto" stackId="a" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                {compareMode && (
                  <Bar dataKey="prevTotal" name="prevTotal" fill="#94a3b8" opacity={0.35} radius={[4, 4, 0, 0]} />
                )}
                <Line
                  type="monotone"
                  dataKey="rollingAvg"
                  name="rollingAvg"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="4 2"
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="snoozeEvents"
                  name="snoozeEvents"
                  stroke="#8b5cf6"
                  strokeWidth={1.5}
                  dot={(props: any) => {
                    const { cx, cy, value } = props;
                    if (!value) return <g key={props.key} />;
                    return <circle key={props.key} cx={cx} cy={cy} r={4} fill="#8b5cf6" stroke="white" strokeWidth={1.5} />;
                  }}
                  strokeDasharray="2 3"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="clearSnoozeEvents"
                  name="clearSnoozeEvents"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  dot={(props: any) => {
                    const { cx, cy, value } = props;
                    if (!value) return <g key={props.key} />;
                    return <circle key={props.key} cx={cx} cy={cy} r={4} fill="#10b981" stroke="white" strokeWidth={1.5} />;
                  }}
                  strokeDasharray="2 3"
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Top Envelopes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            Top Envelopes by Reminder Count
          </CardTitle>
          <CardDescription className="text-xs">
            Envelopes that required the most nudges in the selected period
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!data?.topEnvelopes || data.topEnvelopes.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              <Trophy className="w-7 h-7 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No reminder data yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8 text-center">#</TableHead>
                  <TableHead>Envelope Subject</TableHead>
                  <TableHead className="text-right">Reminders</TableHead>
                  <TableHead className="text-right">Last Sent</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topEnvelopes.map((env, idx) => (
                  <TableRow key={env.envelopeId} className="cursor-pointer hover:bg-muted/50" onClick={() => window.location.href = `/esign-queue?envelopeId=${env.envelopeId}`}>
                    <TableCell className="text-center">
                      {idx === 0 ? (
                        <Trophy className="w-4 h-4 text-amber-400 mx-auto" />
                      ) : (
                        <span className="text-xs text-muted-foreground">{idx + 1}</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-sm max-w-xs truncate">
                      {env.subject}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        className={
                          env.reminderCount >= 5
                            ? "bg-red-100 text-red-700 border-red-200"
                            : env.reminderCount >= 3
                              ? "bg-amber-100 text-amber-700 border-amber-200"
                              : "bg-violet-100 text-violet-700 border-violet-200"
                        }
                      >
                        {env.reminderCount}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {env.lastSentAt
                        ? new Date(env.lastSentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Link href={`/esign-queue?envelopeId=${env.envelopeId}`}>
                        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-violet-600">
                          View
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
