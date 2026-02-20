import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, FunnelChart, Funnel, LabelList,
} from "recharts";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];

function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

function pct(n: number) { return `${n}%`; }

const STAGE_LABELS: Record<string, string> = {
  application: "Application", processing: "Processing", underwriting: "Underwriting",
  approved: "Approved", conditional_approval: "Cond. Approval", clear_to_close: "CTC",
  closing: "Closing", funded: "Funded", withdrawn: "Withdrawn", declined: "Declined",
};

export default function Reports() {
  const currentYear = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${currentYear}-01-01`);
  const [toDate, setToDate] = useState(`${currentYear}-12-31`);

  const portfolioQ = trpc.reports.loanPortfolio.useQuery({ fromDate, toDate });
  const fundsQ = trpc.reports.fundPerformance.useQuery();
  const funnelQ = trpc.reports.pipelineFunnel.useQuery({ fromDate, toDate });

  const totalAUM = useMemo(() =>
    (portfolioQ.data?.statusBreakdown ?? [])
      .filter(r => r.status !== "paid_off" && r.status !== "charged_off")
      .reduce((s, r) => s + r.totalPrincipal, 0),
    [portfolioQ.data]);

  const totalFundNAV = useMemo(() =>
    (fundsQ.data ?? []).reduce((s, f) => s + f.totalNav, 0),
    [fundsQ.data]);

  const totalPipelineValue = useMemo(() =>
    (funnelQ.data?.funnel ?? [])
      .filter(r => !["withdrawn", "declined", "funded"].includes(r.stage))
      .reduce((s, r) => s + r.totalAmount, 0),
    [funnelQ.data]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Reports & Analytics</h1>
          <p className="text-muted-foreground text-sm mt-1">Portfolio, fund, and pipeline intelligence</p>
        </div>
        <div className="flex items-center gap-3">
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

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total AUM", value: fmt(totalAUM), color: "text-indigo-500" },
          { label: "Fund NAV", value: fmt(totalFundNAV), color: "text-emerald-500" },
          { label: "Pipeline Value", value: fmt(totalPipelineValue), color: "text-amber-500" },
          { label: "Active Loans", value: String((portfolioQ.data?.statusBreakdown ?? []).find(r => r.status === "active")?.count ?? 0), color: "text-sky-500" },
        ].map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{kpi.label}</p>
              {portfolioQ.isLoading || fundsQ.isLoading || funnelQ.isLoading
                ? <Skeleton className="h-7 w-24 mt-1" />
                : <p className={`text-2xl font-bold mt-1 ${kpi.color}`}>{kpi.value}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="portfolio">
        <TabsList>
          <TabsTrigger value="portfolio">Loan Portfolio</TabsTrigger>
          <TabsTrigger value="funds">Fund Performance</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline Funnel</TabsTrigger>
        </TabsList>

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
                <CardHeader><CardTitle className="text-sm">Loan Status Breakdown</CardTitle></CardHeader>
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
                <CardHeader><CardTitle className="text-sm">Portfolio by Product Type</CardTitle></CardHeader>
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
                <CardHeader><CardTitle className="text-sm">Monthly Originations</CardTitle></CardHeader>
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
                <CardHeader><CardTitle className="text-sm">Monthly Collections (Posted Payments)</CardTitle></CardHeader>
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
                <CardHeader><CardTitle className="text-sm">Fund Summary Table</CardTitle></CardHeader>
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
                <CardHeader><CardTitle className="text-sm">Deal Pipeline Funnel</CardTitle></CardHeader>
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
      </Tabs>
    </div>
  );
}
