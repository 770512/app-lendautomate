import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, RefreshCw, Download, Clock, CheckCircle2, BarChart2, Calendar } from "lucide-react";

const PERIOD_OPTIONS = [
  { label: "Last 7 Days", days: 7 },
  { label: "Last 30 Days", days: 30 },
  { label: "Last 90 Days", days: 90 },
];

function DeltaBadge({ current, prior }: { current: number; prior: number }) {
  if (prior === 0) return null;
  const delta = Math.round(((current - prior) / prior) * 10) / 10;
  const isUp = delta > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${isUp ? "text-emerald-600" : "text-red-500"}`}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {Math.abs(delta)}%
    </span>
  );
}

function StatCard({ label, value, icon: Icon, iconColor, prior, loading }: {
  label: string; value: number; icon: React.ElementType; iconColor: string; prior?: number; loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted-foreground text-sm">{label}</p>
            {loading ? <Skeleton className="h-8 w-16 mt-1" /> : <p className="text-2xl font-bold mt-0.5">{value.toLocaleString()}</p>}
            {prior !== undefined && !loading && <div className="mt-1"><DeltaBadge current={value} prior={prior} /></div>}
          </div>
          <Icon className={`w-8 h-8 ${iconColor}`} />
        </div>
      </CardContent>
    </Card>
  );
}

export default function ReminderAnalytics() {
  const [days, setDays] = useState(30);
  const [csvFetching, setCsvFetching] = useState(false);

  const { data, isLoading, refetch, isFetching } = trpc.esign.getReminderAnalytics.useQuery(
    { days }, { staleTime: 60_000 }
  );
  const { refetch: fetchCsv } = trpc.esign.getAnalyticsCsv.useQuery({ days }, { enabled: false });

  const totalManual = useMemo(() => data?.dailyVolume.reduce((s, d) => s + ((d as any).manual ?? 0), 0) ?? 0, [data]);
  const totalAuto = useMemo(() => data?.dailyVolume.reduce((s, d) => s + ((d as any).auto ?? 0), 0) ?? 0, [data]);
  const totalAll = totalManual + totalAuto;
  const priorTotal = (data?.priorTotals as any)?.total ?? 0;
  const priorManual = (data?.priorTotals as any)?.manual ?? 0;
  const priorAuto = (data?.priorTotals as any)?.auto ?? 0;
  const maxDailyTotal = useMemo(
    () => Math.max(1, ...(data?.dailyVolume.map((d) => ((d as any).manual ?? 0) + ((d as any).auto ?? 0)) ?? [0])),
    [data]
  );

  async function handleExportCsv() {
    setCsvFetching(true);
    try {
      const result = await fetchCsv();
      if (result.data) {
        const blob = new Blob([result.data as string], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `reminder-analytics-${days}d.csv`; a.click();
        URL.revokeObjectURL(url);
      }
    } finally { setCsvFetching(false); }
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reminder Analytics</h1>
          <p className="text-muted-foreground text-sm mt-1">E-signature reminder performance and trends</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-md border overflow-hidden text-sm">
            {PERIOD_OPTIONS.map((opt) => (
              <button key={opt.days} onClick={() => setDays(opt.days)}
                className={`px-3 py-1.5 transition-colors ${days === opt.days ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}>
                {opt.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={csvFetching}>
            <Download className="w-4 h-4 mr-1.5" />Export CSV
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Reminders" value={totalAll} icon={BarChart2} iconColor="text-blue-500" prior={priorTotal} loading={isLoading} />
        <StatCard label="Manual Reminders" value={totalManual} icon={Calendar} iconColor="text-indigo-500" prior={priorManual} loading={isLoading} />
        <StatCard label="Auto Reminders" value={totalAuto} icon={Clock} iconColor="text-purple-500" prior={priorAuto} loading={isLoading} />
        <StatCard label="Avg Days to Sign" value={data?.avgTimeToSignDays ?? 0} icon={CheckCircle2} iconColor="text-emerald-500" loading={isLoading} />
      </div>

      {/* Daily volume bar chart */}
      <Card>
        <CardHeader><CardTitle className="text-base">Daily Reminder Volume</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
          ) : !data?.dailyVolume.length ? (
            <p className="text-muted-foreground text-sm text-center py-8">No reminder data for this period.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {[...data.dailyVolume].reverse().map((d) => {
                const total = ((d as any).manual ?? 0) + ((d as any).auto ?? 0);
                const pct = Math.round((total / maxDailyTotal) * 100);
                return (
                  <div key={d.date} className="flex items-center gap-3 text-sm">
                    <span className="w-24 text-muted-foreground shrink-0">{d.date}</span>
                    <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right font-medium">{total}</span>
                    {(d as any).rollingAvg !== undefined && (
                      <span className="w-20 text-right text-muted-foreground text-xs">avg {(d as any).rollingAvg}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top envelopes */}
      <Card>
        <CardHeader><CardTitle className="text-base">Most Reminded Envelopes</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : !(data?.topEnvelopes as any)?.length ? (
            <p className="text-muted-foreground text-sm text-center py-8">No envelope data for this period.</p>
          ) : (
            <div className="space-y-3">
              {(data!.topEnvelopes as any[]).map((env: any, idx: number) => (
                <div key={env.id ?? idx} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground text-sm w-5">{idx + 1}.</span>
                    <div>
                      <p className="font-medium text-sm line-clamp-1">{env.subject ?? env.title ?? `Envelope #${env.id}`}</p>
                      {env.dealId && <p className="text-xs text-muted-foreground">Deal #{env.dealId}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary">{env.reminderCount} reminders</Badge>
                    <Badge variant={env.status === "completed" ? "default" : env.status === "voided" ? "destructive" : "outline"}>{env.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {data && (
        <p className="text-xs text-muted-foreground text-right">
          Comparing {data.startDate} to {data.endDate} vs prior {data.days}-day period. Prior total: {priorTotal} reminders.
        </p>
      )}
    </div>
  );
}
