import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  DollarSign, TrendingUp, TrendingDown, CheckCircle2,
  Clock, AlertCircle, RefreshCw, ChevronDown, Calendar,
  Download, Bell, BellOff, Settings2,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell, PieChart, Pie,
} from "recharts";

// ── localStorage persistence ──────────────────────────────────────────────
const LS_KEY = "fee_analytics_date_range";
function loadSavedRange(): DateRange {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { from: string; to: string };
      return { from: new Date(parsed.from), to: new Date(parsed.to) };
    }
  } catch { /* ignore */ }
  return { from: subDays(new Date(), 89), to: new Date() };
}

const QUICK_RANGES = [
  { label: "Last 30 days",  getRange: () => ({ from: subDays(new Date(), 29), to: new Date() }) },
  { label: "Last 90 days",  getRange: () => ({ from: subDays(new Date(), 89), to: new Date() }) },
  { label: "Last 6 months", getRange: () => ({ from: subDays(new Date(), 179), to: new Date() }) },
  { label: "This month",    getRange: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: "Last month",    getRange: () => { const m = subMonths(new Date(), 1); return { from: startOfMonth(m), to: endOfMonth(m) }; } },
  { label: "All time",      getRange: () => ({ from: new Date("2020-01-01"), to: new Date() }) },
];

function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function StatCard({
  label, value, icon: Icon, iconColor, sub, loading,
}: {
  label: string; value: string; icon: React.ElementType;
  iconColor: string; sub?: string; loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted-foreground text-sm">{label}</p>
            {loading
              ? <Skeleton className="h-8 w-24 mt-1" />
              : <p className="text-2xl font-bold mt-0.5">{value}</p>}
            {sub && !loading && (
              <p className="text-xs text-muted-foreground mt-1">{sub}</p>
            )}
          </div>
          <Icon className={`w-8 h-8 ${iconColor}`} />
        </div>
      </CardContent>
    </Card>
  );
}

const CHART_COLORS = {
  collected: "#10b981",
  pending:   "#f59e0b",
  waived:    "#94a3b8",
};

export default function FeeAnalytics() {
  const [dateRange, setDateRange] = useState<DateRange>(() => loadSavedRange());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (dateRange.from) {
      localStorage.setItem(LS_KEY, JSON.stringify({
        from: dateRange.from.toISOString(),
        to: (dateRange.to ?? dateRange.from).toISOString(),
      }));
    }
  }, [dateRange]);

  const startDate = dateRange.from ? format(dateRange.from, "yyyy-MM-dd") : undefined;
  const endDate   = dateRange.to   ? format(dateRange.to,   "yyyy-MM-dd") : startDate;

  const { data, isLoading, refetch, isFetching } =
    trpc.productFeeDefaults.getFeeCollectionSummary.useQuery(
      { startDate, endDate },
      { staleTime: 60_000, enabled: !!startDate }
    );

  // ── Alert threshold config ─────────────────────────────────────────────
  const [showAlertSettings, setShowAlertSettings] = useState(false);
  const [alertThresholdInput, setAlertThresholdInput] = useState<string>("70");
  const alertConfig = trpc.productFeeDefaults.getFeeCollectionAlertThreshold.useQuery();
  const setAlertThreshold = trpc.productFeeDefaults.setFeeCollectionAlertThreshold.useMutation({
    onSuccess: (res) => {
      toast.success(`Alert threshold saved: ${res.threshold}% (${res.enabled ? "enabled" : "disabled"})`);
      alertConfig.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const checkAlert = trpc.productFeeDefaults.checkAndAlertCollectionRate.useMutation({
    onSuccess: (res) => {
      if (res.alerted) toast.success(`Alert fired — collection rate ${res.collectionRate}% is below ${res.threshold}% threshold. Owner notified.`);
      else if (res.reason === "above_threshold") toast.info(`Collection rate ${res.collectionRate}% is above threshold (${res.threshold}%). No alert needed.`);
      else if (res.reason === "rate_limited") toast.info("Alert already sent in the last 24 hours.");
      else if (res.reason === "alerts_disabled") toast.info("Collection rate alerts are disabled.");
    },
    onError: (e) => toast.error(e.message),
  });
  // Sync input when config loads
  useEffect(() => {
    if (alertConfig.data) setAlertThresholdInput(String(alertConfig.data.threshold));
  }, [alertConfig.data]);

  const collectionRate = useMemo(() => {
    if (!data) return 0;
    return data.totalBilled > 0
      ? Math.round((data.totalCollected / data.totalBilled) * 100)
      : 0;
  }, [data]);

  const barData = useMemo(() => {
    if (!data) return [];
    return [{ name: "Fees", collected: data.totalCollected, pending: data.totalPending, waived: data.totalWaived }];
  }, [data]);

  const pieData = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Collected", value: data.totalCollected, color: CHART_COLORS.collected },
      { name: "Pending",   value: data.totalPending,   color: CHART_COLORS.pending },
      { name: "Waived",    value: data.totalWaived,    color: CHART_COLORS.waived },
    ].filter(i => i.value > 0);
  }, [data]);

  function exportCsv() {
    if (!data?.dealSummaries?.length) return;
    const header = "Deal ID,Loan #,Borrower,Product,Total Billed,Collected,Outstanding";
    const rows = data.dealSummaries.map(d =>
      `${d.dealId},${d.loanNumber ?? ""},${d.borrowerName},${d.productType ?? ""},${d.totalFees.toFixed(2)},${d.collected.toFixed(2)},${d.outstanding.toFixed(2)}`
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-analytics-${startDate ?? "all"}-to-${endDate ?? "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Fee Analytics</h1>
          <p className="text-muted-foreground text-sm mt-1">Track fee collection, outstanding balances, and waiver rates</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 min-w-[220px] justify-between">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="flex-1 text-left text-sm">
                  {dateRange.from && dateRange.to
                    ? `${format(dateRange.from, "MMM d, yyyy")} – ${format(dateRange.to, "MMM d, yyyy")}`
                    : dateRange.from ? format(dateRange.from, "MMM d, yyyy") : "Pick a date range"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="flex">
                <div className="border-r p-3 flex flex-col gap-1 min-w-[130px]">
                  <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wide">Quick select</p>
                  {QUICK_RANGES.map((qr) => (
                    <button key={qr.label} onClick={() => { setDateRange(qr.getRange()); setPickerOpen(false); }}
                      className="text-left text-sm px-2 py-1 rounded hover:bg-muted transition-colors">
                      {qr.label}
                    </button>
                  ))}
                </div>
                <CalendarUI mode="range" selected={dateRange}
                  onSelect={(range) => { if (range) { setDateRange(range); if (range.from && range.to) setPickerOpen(false); } }}
                  numberOfMonths={2} disabled={{ after: new Date() }} className="p-3" />
              </div>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.dealSummaries?.length}>
            <Download className="w-4 h-4 mr-1.5" />Export CSV
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Billed" value={isLoading ? "—" : fmt(data?.totalBilled ?? 0)}
          icon={DollarSign} iconColor="text-blue-500"
          sub={isLoading ? undefined : `${data?.feeCount ?? 0} fee item${data?.feeCount !== 1 ? "s" : ""}`}
          loading={isLoading} />
        <StatCard label="Collected" value={isLoading ? "—" : fmt(data?.totalCollected ?? 0)}
          icon={CheckCircle2} iconColor="text-emerald-500"
          sub={isLoading ? undefined : `${collectionRate}% collection rate`}
          loading={isLoading} />
        <StatCard label="Pending" value={isLoading ? "—" : fmt(data?.totalPending ?? 0)}
          icon={Clock} iconColor="text-amber-500"
          sub={isLoading ? undefined : ((data?.totalBilled ?? 0) > 0 ? `${Math.round(((data?.totalPending ?? 0) / (data?.totalBilled ?? 1)) * 100)}% of billed` : undefined)}
          loading={isLoading} />
        <StatCard label="Waived" value={isLoading ? "—" : fmt(data?.totalWaived ?? 0)}
          icon={AlertCircle} iconColor="text-slate-400"
          sub={isLoading ? undefined : ((data?.totalBilled ?? 0) > 0 ? `${Math.round(((data?.totalWaived ?? 0) / (data?.totalBilled ?? 1)) * 100)}% waiver rate` : undefined)}
          loading={isLoading} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Fee Collection Breakdown</CardTitle>
            <p className="text-xs text-muted-foreground">Billed amount split by collection status</p>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : !data || data.totalBilled === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <DollarSign className="w-10 h-10 mb-2 opacity-20" />
                <p className="text-sm">No fee data for this period.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={barData} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" hide />
                  <YAxis tickFormatter={(v) => fmt(v)} width={70} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value: number, name: string) => [fmt(value), name.charAt(0).toUpperCase() + name.slice(1)]} contentStyle={{ fontSize: 12 }} />
                  <Legend formatter={(v) => v.charAt(0).toUpperCase() + v.slice(1)} />
                  <Bar dataKey="collected" stackId="a" fill={CHART_COLORS.collected} />
                  <Bar dataKey="pending"   stackId="a" fill={CHART_COLORS.pending} />
                  <Bar dataKey="waived"    stackId="a" fill={CHART_COLORS.waived} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Status Distribution</CardTitle>
            <p className="text-xs text-muted-foreground">Share of total billed amount</p>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : pieData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground"><p className="text-sm">No data</p></div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={2} dataKey="value">
                      {pieData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-col gap-1 mt-1">
                  {pieData.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: entry.color }} />
                        {entry.name}
                      </span>
                      <span className="font-medium">{fmt(entry.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Collection rate progress bar */}
      {!isLoading && (data?.totalBilled ?? 0) > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {collectionRate >= 80
                  ? <TrendingUp className="w-4 h-4 text-emerald-500" />
                  : <TrendingDown className="w-4 h-4 text-amber-500" />}
                <span className="font-medium text-sm">Collection Rate</span>
              </div>
              <Badge variant={collectionRate >= 80 ? "default" : collectionRate >= 50 ? "secondary" : "destructive"}>
                {collectionRate}%
              </Badge>
            </div>
            <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  collectionRate >= 80 ? "bg-emerald-500" :
                  collectionRate >= 50 ? "bg-amber-500" : "bg-red-500"
                }`}
                style={{ width: `${Math.min(100, collectionRate)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              {fmt(data!.totalCollected)} collected of {fmt(data!.totalBilled)} billed
              {data!.totalPending > 0 && ` · ${fmt(data!.totalPending)} still pending`}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Top deals by outstanding fees */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Top Deals by Outstanding Fees</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Deals with the highest uncollected fee balance in the selected period.</p>
            </div>
            {data?.dealSummaries && data.dealSummaries.length > 0 && (
              <Badge variant="secondary" className="shrink-0">{data.dealSummaries.length} deal{data.dealSummaries.length !== 1 ? "s" : ""}</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !data?.dealSummaries?.length ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <CheckCircle2 className="w-10 h-10 mb-2 opacity-20" />
              <p className="text-sm">No deals with outstanding fees in this period.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Borrower</th>
                    <th className="text-left py-2 pr-4 text-muted-foreground font-medium hidden sm:table-cell">Loan #</th>
                    <th className="text-left py-2 pr-4 text-muted-foreground font-medium hidden md:table-cell">Product</th>
                    <th className="text-right py-2 pr-4 text-muted-foreground font-medium">Billed</th>
                    <th className="text-right py-2 pr-4 text-muted-foreground font-medium">Collected</th>
                    <th className="text-right py-2 text-muted-foreground font-medium">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {data.dealSummaries.map((deal) => {
                    const outstandingPct = deal.totalFees > 0 ? Math.round((deal.outstanding / deal.totalFees) * 100) : 0;
                    return (
                      <tr key={deal.dealId}
                        className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => navigate(`/deals/${deal.dealId}?tab=fees`)}
                        title={`Open deal ${deal.loanNumber ?? deal.dealId} fees`}
                      >
                        <td className="py-2.5 pr-4">
                          <p className="font-medium line-clamp-1">{deal.borrowerName || "—"}</p>
                          {deal.remindersSuppressed && <span className="text-xs text-muted-foreground">Reminders off</span>}
                        </td>
                        <td className="py-2.5 pr-4 hidden sm:table-cell">
                          <span className="font-mono text-xs text-muted-foreground">{deal.loanNumber ?? "—"}</span>
                        </td>
                        <td className="py-2.5 pr-4 hidden md:table-cell">
                          <Badge variant="outline" className="text-xs capitalize">{deal.productType ?? "—"}</Badge>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-medium">{fmt(deal.totalFees)}</td>
                        <td className="py-2.5 pr-4 text-right text-emerald-600 dark:text-emerald-400">{fmt(deal.collected)}</td>
                        <td className="py-2.5 text-right">
                          <span className={`font-semibold ${
                            deal.outstanding === 0 ? "text-emerald-600 dark:text-emerald-400" :
                            outstandingPct > 50 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"
                          }`}>{fmt(deal.outstanding)}</span>
                          {deal.outstanding > 0 && <span className="text-xs text-muted-foreground ml-1">({outstandingPct}%)</span>}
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

      {/* Collection Rate Alert Settings */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <CardTitle className="text-base">Collection Rate Alert</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowAlertSettings(v => !v)}>
              <Settings2 className="w-4 h-4 mr-1.5" />{showAlertSettings ? "Hide" : "Configure"}
            </Button>
          </div>
          {alertConfig.data && (
            <p className="text-xs text-muted-foreground mt-1">
              {alertConfig.data.enabled
                ? <><Bell className="w-3 h-3 inline mr-1" />Alert fires when collection rate drops below <strong>{alertConfig.data.threshold}%</strong></>  
                : <><BellOff className="w-3 h-3 inline mr-1" />Alerts are currently disabled</>}
              {alertConfig.data.lastAlertedAt && (
                <> · Last alerted {new Date(alertConfig.data.lastAlertedAt).toLocaleDateString()} at {alertConfig.data.lastAlertedRate}%</>
              )}
            </p>
          )}
        </CardHeader>
        {showAlertSettings && (
          <CardContent className="pt-0">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="alert-threshold" className="text-xs">Alert threshold (%)</Label>
                <Input
                  id="alert-threshold"
                  type="number" min={0} max={100} step={1}
                  value={alertThresholdInput}
                  onChange={(e) => setAlertThresholdInput(e.target.value)}
                  className="w-24 h-8 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs">Alerts enabled</Label>
                <Switch
                  checked={alertConfig.data?.enabled ?? true}
                  onCheckedChange={(v) => {
                    const t = Number(alertThresholdInput);
                    if (!isNaN(t)) setAlertThreshold.mutate({ threshold: t, enabled: v });
                  }}
                />
              </div>
              <Button size="sm" variant="outline"
                disabled={setAlertThreshold.isPending}
                onClick={() => {
                  const t = Number(alertThresholdInput);
                  if (isNaN(t) || t < 0 || t > 100) { toast.error("Enter a number between 0 and 100"); return; }
                  setAlertThreshold.mutate({ threshold: t, enabled: alertConfig.data?.enabled ?? true });
                }}>
                Save threshold
              </Button>
              <Button size="sm" variant="secondary"
                disabled={checkAlert.isPending}
                onClick={() => checkAlert.mutate()}>
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${checkAlert.isPending ? "animate-spin" : ""}`} />
                Check now
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              The owner will receive an in-app notification when the portfolio collection rate drops below the threshold. Alerts are rate-limited to once per 24 hours.
            </p>
          </CardContent>
        )}
      </Card>

      {data && (
        <p className="text-xs text-muted-foreground text-right">
          {dateRange.from ? format(dateRange.from, "MMM d, yyyy") : ""} – {dateRange.to ? format(dateRange.to, "MMM d, yyyy") : ""}
          {" · "}{data.feeCount} fee item{data.feeCount !== 1 ? "s" : ""} across {data.dealSummaries.length} deal{data.dealSummaries.length !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
