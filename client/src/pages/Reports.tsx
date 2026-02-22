import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area, ComposedChart,
} from "recharts";
import {
  TrendingUp, TrendingDown, DollarSign, Percent, Clock, AlertTriangle,
  Download, BarChart2, Activity, MapPin, ArrowUpRight, ArrowDownRight,
} from "lucide-react";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const STAGE_COLORS: Record<string, string> = {
  application: "#94a3b8", processing: "#60a5fa", underwriting: "#a78bfa",
  approved: "#34d399", conditional_approval: "#fbbf24", clear_to_close: "#fb923c",
  closing: "#f472b6", funded: "#22c55e",
};

function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}
function pct(n: number) { return `${n.toFixed(1)}%`; }
function num(n: number) { return n.toLocaleString(); }

const STAGE_LABELS: Record<string, string> = {
  application: "Application", processing: "Processing", underwriting: "Underwriting",
  approved: "Approved", conditional_approval: "Cond. Approval", clear_to_close: "CTC",
  closing: "Closing", funded: "Funded", withdrawn: "Withdrawn", declined: "Declined",
};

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
            {loading
              ? <Skeleton className="h-7 w-24 mt-1" />
              : <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>}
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

export default function Reports() {
  const currentYear = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${currentYear}-01-01`);
  const [toDate, setToDate] = useState(`${currentYear}-12-31`);

  const portfolioQ = trpc.reports.loanPortfolio.useQuery({ fromDate, toDate });
  const fundsQ = trpc.reports.fundPerformance.useQuery();
  const funnelQ = trpc.reports.pipelineFunnel.useQuery({ fromDate, toDate });
  const kpisQ = trpc.reports.portfolioKpis.useQuery();
  const trendQ = trpc.reports.originationTrend.useQuery();
  const conversionQ = trpc.reports.conversionRates.useQuery({ fromDate, toDate });
  const geoQ = trpc.reports.geographyBreakdown.useQuery();
  const productMixQ = trpc.reports.productMixTrend.useQuery();

  const totalFundNAV = useMemo(() =>
    (fundsQ.data ?? []).reduce((s, f) => s + f.totalNav, 0),
    [fundsQ.data]);

  const totalPipelineValue = useMemo(() =>
    (funnelQ.data?.funnel ?? [])
      .filter(r => !["withdrawn", "declined", "funded"].includes(r.stage))
      .reduce((s, r) => s + r.totalAmount, 0),
    [funnelQ.data]);

  const kpis = kpisQ.data;
  const loading = kpisQ.isLoading;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart2 className="w-6 h-6 text-indigo-500" />
            Reports & Analytics
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Portfolio intelligence, origination trends, and performance metrics</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Label className="text-xs">From</Label>
            <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-36 h-8 text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-xs">To</Label>
            <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-36 h-8 text-sm" />
          </div>
        </div>
      </div>

      {/* KPI Scorecards — 8 cards */}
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

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="portfolio">Loan Portfolio</TabsTrigger>
          <TabsTrigger value="origination">Origination Trend</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline Funnel</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="funds">Fund Performance</TabsTrigger>
        </TabsList>

        {/* ── Overview Tab ──────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Origination Volume (12 months) */}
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

            {/* Portfolio Status Pie */}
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
                        {(portfolioQ.data?.statusBreakdown ?? []).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Delinquency Buckets */}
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
                    const row = (portfolioQ.data?.delinquencyBuckets ?? []).find(r => r.bucket === b.bucket);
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

            {/* Pipeline Value by Stage */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Active Pipeline Value</CardTitle></CardHeader>
              <CardContent>
                {funnelQ.isLoading ? <Skeleton className="h-52 w-full" /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart
                      data={(funnelQ.data?.funnel ?? [])
                        .filter(r => !["withdrawn", "declined"].includes(r.stage))
                        .map(r => ({ ...r, stage: STAGE_LABELS[r.stage] ?? r.stage }))}
                      margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="stage" tick={{ fontSize: 9 }} />
                      <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="totalAmount" radius={[4, 4, 0, 0]} name="Value">
                        {(funnelQ.data?.funnel ?? [])
                          .filter(r => !["withdrawn", "declined"].includes(r.stage))
                          .map((r, i) => <Cell key={i} fill={STAGE_COLORS[r.stage] ?? COLORS[i % COLORS.length]} />)}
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
              {/* Status Breakdown Pie */}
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
                        cx="50%" cy="50%" outerRadius={80} label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}>
                        {(portfolioQ.data?.statusBreakdown ?? []).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Product Type Breakdown */}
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

              {/* Monthly Originations */}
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

              {/* Monthly Collections */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm">Monthly Collections (Posted Payments)</CardTitle>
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

              {/* Delinquency Buckets */}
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
                      const row = (portfolioQ.data?.delinquencyBuckets ?? []).find(r => r.bucket === b.bucket);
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Volume + Count Combined */}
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

            {/* Avg LTV Trend */}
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

            {/* Product Mix Trend */}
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
              {/* Stage Funnel Bar */}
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
                      data={(funnelQ.data?.funnel ?? []).map(r => ({ ...r, stage: STAGE_LABELS[r.stage] ?? r.stage }))}
                      margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                    >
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

              {/* Product Distribution */}
              <Card>
                <CardHeader><CardTitle className="text-sm">Pipeline by Product Type</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={funnelQ.data?.productDist ?? []} dataKey="totalAmount" nameKey="productType"
                        cx="50%" cy="50%" outerRadius={80}
                        label={({ productType, percent }) => `${productType} ${(percent * 100).toFixed(0)}%`}>
                        {(funnelQ.data?.productDist ?? []).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Monthly New Deals */}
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

        {/* ── Analytics Tab (Sprint 15) ──────────────────────────────────── */}
        <TabsContent value="analytics" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Stage Conversion Rates */}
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
                        {(conversionQ.data ?? []).map(r => (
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

            {/* Geography Breakdown */}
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
                          {(geoQ.data ?? []).slice(0, 10).map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )
                )}
              </CardContent>
            </Card>

            {/* Avg LTV by State */}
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

            {/* KPI Summary Table */}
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
          {fundsQ.isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* NAV by Fund */}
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

                {/* Capital Call Collection Rate */}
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

              {/* Fund Table */}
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
                        {(fundsQ.data ?? []).map(f => (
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
      </Tabs>
    </div>
  );
}
