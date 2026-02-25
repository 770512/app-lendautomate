import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, DollarSign, TrendingUp, CheckCircle2, XCircle, Download } from "lucide-react";
import { Link } from "wouter";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function FeeAnalytics() {
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(firstOfMonth.toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(today.toISOString().slice(0, 10));
  const [appliedStart, setAppliedStart] = useState(startDate);
  const [appliedEnd, setAppliedEnd] = useState(endDate);

  const { data, isLoading, refetch } = trpc.productFeeDefaults.getFeeCollectionSummary.useQuery({
    startDate: appliedStart,
    endDate: appliedEnd,
  });

  const fmt = (n: number) =>
    "$" + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const collectionRate = data?.collectionRate ?? 0;

  const chartData = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Collected", value: data.totalCollected, color: "#10b981" },
      { label: "Pending", value: data.totalPending, color: "#f59e0b" },
      { label: "Waived", value: data.totalWaived, color: "#94a3b8" },
    ];
  }, [data]);

  function handleApply() {
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  }

  function handleExportCsv() {
    if (!data) return;
    const rows = [
      ["Loan Number", "Borrower", "Product", "Total Fees", "Collected", "Outstanding"],
      ...data.dealSummaries.map(d => [
        d.loanNumber ?? "",
        d.borrowerName ?? "",
        d.productType ?? "",
        d.totalFees.toFixed(2),
        d.collected.toFixed(2),
        d.outstanding.toFixed(2),
      ]),
    ];
    const csv = [
      `"Period: ${appliedStart} to ${appliedEnd}"`,
      rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n"),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fee-collection-${appliedStart}-to-${appliedEnd}.csv`;
    a.click();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Fee Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Track fee collection across all active deals</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!data || data.dealSummaries.length === 0}>
          <Download className="w-3.5 h-3.5 mr-1.5" />
          Export CSV
        </Button>
      </div>

      {/* Date range filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <Input
          type="date"
          className="w-40 text-sm"
          value={startDate}
          onChange={e => setStartDate(e.target.value)}
        />
        <span className="text-sm text-muted-foreground">to</span>
        <Input
          type="date"
          className="w-40 text-sm"
          value={endDate}
          onChange={e => setEndDate(e.target.value)}
        />
        <Button size="sm" onClick={handleApply}>Apply</Button>
        <Button size="sm" variant="ghost" onClick={() => { const s = firstOfMonth.toISOString().slice(0,10); const e = today.toISOString().slice(0,10); setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e); }}>This Month</Button>
        <Button size="sm" variant="ghost" onClick={() => { const s = new Date(today.getFullYear(), today.getMonth()-1, 1).toISOString().slice(0,10); const e = new Date(today.getFullYear(), today.getMonth(), 0).toISOString().slice(0,10); setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e); }}>Last Month</Button>
        <Button size="sm" variant="ghost" onClick={() => { const s = new Date(today.getFullYear(), 0, 1).toISOString().slice(0,10); const e = today.toISOString().slice(0,10); setStartDate(s); setEndDate(e); setAppliedStart(s); setAppliedEnd(e); }}>YTD</Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Total Billed</p>
                    <p className="text-2xl font-bold mt-1">{fmt(data?.totalBilled ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{data?.feeCount ?? 0} fee line items</p>
                  </div>
                  <DollarSign className="w-5 h-5 text-muted-foreground mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Collected</p>
                    <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">{fmt(data?.totalCollected ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{collectionRate.toFixed(1)}% collection rate</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Pending</p>
                    <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">{fmt(data?.totalPending ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Outstanding balance</p>
                  </div>
                  <TrendingUp className="w-5 h-5 text-amber-500 mt-0.5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Waived</p>
                    <p className="text-2xl font-bold mt-1 text-slate-500">{fmt(data?.totalWaived ?? 0)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Forgiven fees</p>
                  </div>
                  <XCircle className="w-5 h-5 text-slate-400 mt-0.5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Collection rate bar + chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex-1 h-4 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.min(collectionRate, 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold w-12 text-right">{collectionRate.toFixed(1)}%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {fmt(data?.totalCollected ?? 0)} collected of {fmt(data?.totalBilled ?? 0)} billed
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Fee Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ height: 120 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 16, top: 4, bottom: 4 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="label" width={64} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Deal-level table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Top Deals by Outstanding Fees</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(data?.dealSummaries ?? []).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <DollarSign className="w-7 h-7 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No deals with fee data in this period</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b border-t">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Loan #</th>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Borrower</th>
                        <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Product</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Total Fees</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Collected</th>
                        <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Outstanding</th>
                        <th className="px-4 py-2.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(data?.dealSummaries ?? []).map(d => (
                        <tr key={d.dealId} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs">{d.loanNumber ?? "—"}</td>
                          <td className="px-4 py-3">{d.borrowerName || "—"}</td>
                          <td className="px-4 py-3 capitalize text-xs text-muted-foreground">{d.productType ?? "—"}</td>
                          <td className="px-4 py-3 text-right font-mono">{fmt(d.totalFees)}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">{fmt(d.collected)}</td>
                          <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">{fmt(d.outstanding)}</td>
                          <td className="px-4 py-3 text-right">
                            <Link href={`/deals/${d.dealId}?tab=fees`}>
                              <Button variant="ghost" size="sm" className="h-7 text-xs">View</Button>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
