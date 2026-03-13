import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp, TrendingDown, RefreshCw, Download,
  Clock, CheckCircle2, BarChart2, Calendar,
  BellOff, BellRing,
} from "lucide-react";

const PERIOD_OPTIONS = [
  { label: "Last 7 Days", days: 7 },
  { label: "Last 30 Days", days: 30 },
  { label: "Last 90 Days", days: 90 },
];

function DeltaBadge({ current, prior }: { current: number; prior: number }) {
  if (prior === 0) return null;
  const delta = Math.round(((current - prior) / prior) * 100) / 10;
  const isUp = delta > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${isUp ? "text-emerald-600" : "text-red-500"}`}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {Math.abs(delta)}%
    </span>
  );
}

function StatCard({ label, value, icon: Icon, iconColor, prior, loading }: {
  label: string; value: number; icon: React.ElementType;
  iconColor: string; prior?: number; loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted-foreground text-sm">{label}</p>
            {loading
              ? <Skeleton className="h-8 w-16 mt-1" />
              : <p className="text-2xl font-bold mt-0.5">{value.toLocaleString()}</p>}
            {prior !== undefined && !loading && (
              <div className="mt-1"><DeltaBadge current={value} prior={prior} /></div>
            )}
          </div>
          <Icon className={`w-8 h-8 ${iconColor}`} />
        </div>
      </CardContent>
    </Card>
  );
}

/** Compact pills showing snooze / clear-snooze counts for a single day */
function SnoozePills({ snooze, clearSnooze }: { snooze: number; clearSnooze: number }) {
  if (snooze === 0 && clearSnooze === 0) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {snooze > 0 && (
        <span
          title={`${snooze} snooze event${snooze !== 1 ? "s" : ""}`}
          className="inline-flex items-center gap-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 rounded px-1 py-0.5"
        >
          <BellOff className="w-2.5 h-2.5" />{snooze}
        </span>
      )}
      {clearSnooze > 0 && (
        <span
          title={`${clearSnooze} snooze cleared`}
          className="inline-flex items-center gap-0.5 text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 rounded px-1 py-0.5"
        >
          <BellRing className="w-2.5 h-2.5" />{clearSnooze}
        </span>
      )}
    </span>
  );
}

export default function ReminderAnalytics() {
  const [days, setDays] = useState(30);
  const [csvFetching, setCsvFetching] = useState(false);
  const [showSnoozeOverlay, setShowSnoozeOverlay] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { data, isLoading, refetch, isFetching } = trpc.esign.getReminderAnalytics.useQuery(
    { days }, { staleTime: 60_000 }
  );
  const { refetch: fetchCsv } = trpc.esign.getAnalyticsCsv.useQuery(
    { days }, { enabled: false }
  );

  const totalManual = useMemo(
    () => data?.dailyVolume.reduce((s, d) => s + ((d as any).manual ?? 0), 0) ?? 0,
    [data]
  );
  const totalAuto = useMemo(
    () => data?.dailyVolume.reduce((s, d) => s + ((d as any).auto ?? 0), 0) ?? 0,
    [data]
  );
  const totalAll = totalManual + totalAuto;
  const priorTotal  = (data?.priorTotals as any)?.total  ?? 0;
  const priorManual = (data?.priorTotals as any)?.manual ?? 0;
  const priorAuto   = (data?.priorTotals as any)?.auto   ?? 0;

  const maxDailyTotal = useMemo(
    () => Math.max(1, ...(data?.dailyVolume.map(
      (d) => ((d as any).manual ?? 0) + ((d as any).auto ?? 0)
    ) ?? [0])),
    [data]
  );

  const totalSnoozeEvents = useMemo(
    () => data?.dailyVolume.reduce((s, d) => s + ((d as any).snoozeEvents ?? 0), 0) ?? 0,
    [data]
  );
  const totalClearSnoozeEvents = useMemo(
    () => data?.dailyVolume.reduce((s, d) => s + ((d as any).clearSnoozeEvents ?? 0), 0) ?? 0,
    [data]
  );

  async function handleExportCsv() {
    setCsvFetching(true);
    try {
      const result = await fetchCsv();
      const rawData = result.data as unknown;
      if (rawData) {
        const csvText = typeof rawData === "string" ? rawData : (rawData as any)?.csv ?? "";
        const blob = new Blob([csvText], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `reminder-analytics-${days}d.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setCsvFetching(false);
    }
  }

  const hasSnoozeData = totalSnoozeEvents > 0 || totalClearSnoozeEvents > 0;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reminder Analytics</h1>
          <p className="text-muted-foreground text-sm mt-1">
            E-signature reminder performance and trends
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-md border overflow-hidden text-sm">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                onClick={() => setDays(opt.days)}
                className={`px-3 py-1.5 transition-colors ${
                  days === opt.days
                    ? "bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={csvFetching}>
            <Download className="w-4 h-4 mr-1.5" />Export CSV
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard label="Total Reminders"  value={totalAll}    icon={BarChart2}    iconColor="text-blue-500"    prior={priorTotal}  loading={isLoading} />
        <StatCard label="Manual Reminders" value={totalManual} icon={Calendar}     iconColor="text-indigo-500"  prior={priorManual} loading={isLoading} />
        <StatCard label="Auto Reminders"   value={totalAuto}   icon={Clock}        iconColor="text-purple-500"  prior={priorAuto}   loading={isLoading} />
        <StatCard label="Avg Days to Sign" value={data?.avgTimeToSignDays ?? 0} icon={CheckCircle2} iconColor="text-emerald-500" loading={isLoading} />
        {/* Snooze summary card */}
        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Snooze Activity</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
                    <BellOff className="w-3.5 h-3.5" />{totalSnoozeEvents} snoozed
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600">
                    <BellRing className="w-3.5 h-3.5" />{totalClearSnoozeEvents} cleared
                  </span>
                </div>
                {totalSnoozeEvents > 0 && (
                  <p className="text-xs text-muted-foreground pt-1">
                    {totalClearSnoozeEvents === 0
                      ? "None re-enabled yet"
                      : `${Math.round((totalClearSnoozeEvents / totalSnoozeEvents) * 100)}% re-enabled`
                    }
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily volume chart with snooze overlay */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base">Daily Reminder Volume</CardTitle>
            <div className="flex items-center gap-3 text-xs">
              {/* Rolling avg legend */}
              <span className="flex items-center gap-1 text-muted-foreground">
                <span className="inline-block w-5 border-t-2 border-dashed border-muted-foreground/50" />
                7-day avg
              </span>
              {/* Snooze overlay toggle */}
              {!isLoading && hasSnoozeData && (
                <button
                  onClick={() => setShowSnoozeOverlay((v) => !v)}
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  title="Toggle snooze annotations"
                >
                  {showSnoozeOverlay ? (
                    <>
                      <span className="inline-flex items-center gap-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 rounded px-1.5 py-0.5 font-medium">
                        <BellOff className="w-3 h-3" /> Snoozed
                      </span>
                      <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 rounded px-1.5 py-0.5 font-medium">
                        <BellRing className="w-3 h-3" /> Cleared
                      </span>
                    </>
                  ) : (
                    <span className="underline underline-offset-2">Show snooze overlay</span>
                  )}
                </button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : !data?.dailyVolume.length ? (
            <p className="text-muted-foreground text-sm text-center py-8">
              No reminder data for this period.
            </p>
          ) : (
            <>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {[...data.dailyVolume].reverse().map((d) => {
                  const manual      = (d as any).manual          ?? 0;
                  const auto        = (d as any).auto            ?? 0;
                  const total       = manual + auto;
                  const snooze      = (d as any).snoozeEvents    ?? 0;
                  const clearSnooze = (d as any).clearSnoozeEvents ?? 0;
                  const rollingAvg  = (d as any).rollingAvg;
                  const manualPct   = Math.round((manual / maxDailyTotal) * 100);
                  const autoPct     = Math.round((auto   / maxDailyTotal) * 100);
                  const avgPct      = rollingAvg !== undefined
                    ? Math.min(100, Math.round((rollingAvg / maxDailyTotal) * 100))
                    : null;
                  const isSelected  = selectedDate === d.date;

                  return (
                    <div
                      key={d.date}
                      className={`flex items-center gap-2 text-sm rounded cursor-pointer transition-colors px-1 -mx-1 ${
                        isSelected
                          ? "bg-primary/10 ring-1 ring-primary/30"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => setSelectedDate(isSelected ? null : d.date)}
                      title={isSelected ? "Click to clear filter" : `Filter leaderboard to ${d.date}`}
                    >
                      {/* Date */}
                      <span className="w-24 text-muted-foreground shrink-0 text-xs">{d.date}</span>

                      {/* Stacked bar */}
                      <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden relative">
                        <div className="h-full flex">
                          <div
                            className="bg-indigo-500 h-full"
                            style={{ width: `${manualPct}%` }}
                            title={`Manual: ${manual}`}
                          />
                          <div
                            className="bg-purple-400 h-full"
                            style={{ width: `${autoPct}%` }}
                            title={`Auto: ${auto}`}
                          />
                        </div>
                        {/* Rolling avg tick */}
                        {avgPct !== null && (
                          <div
                            className="absolute top-0 h-full w-0.5 bg-foreground/40"
                            style={{ left: `${avgPct}%` }}
                            title={`7-day avg: ${rollingAvg}`}
                          />
                        )}
                      </div>

                      {/* Total */}
                      <span className="w-6 text-right font-medium text-xs shrink-0">{total}</span>

                      {/* Rolling avg label */}
                      {rollingAvg !== undefined && (
                        <span className="w-14 text-right text-muted-foreground text-xs shrink-0 hidden sm:block">
                          avg {rollingAvg}
                        </span>
                      )}

                      {/* Snooze overlay */}
                      {showSnoozeOverlay && (
                        <div className="w-16 flex justify-end shrink-0">
                          <SnoozePills snooze={snooze} clearSnooze={clearSnooze} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-indigo-500 inline-block" />Manual
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-purple-400 inline-block" />Auto
                </span>
                {hasSnoozeData && (
                  <>
                    <span className="flex items-center gap-1.5">
                      <BellOff className="w-3 h-3 text-amber-600" />
                      {totalSnoozeEvents} snooze{totalSnoozeEvents !== 1 ? "s" : ""}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <BellRing className="w-3 h-3 text-emerald-600" />
                      {totalClearSnoozeEvents} cleared
                    </span>
                  </>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Top envelopes */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">
              Most Reminded Envelopes
              {selectedDate && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  — {selectedDate}
                </span>
              )}
            </CardTitle>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              >
                <span className="inline-block w-3 h-3 rounded-full bg-primary/20 text-primary text-center leading-3">×</span>
                Clear filter
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : !(data?.topEnvelopes as any)?.length ? (
            <p className="text-muted-foreground text-sm text-center py-8">
              No envelope data for this period.
            </p>
          ) : (
            <div className="space-y-3">
              {(data!.topEnvelopes as any[])
              .filter((env: any) => {
                if (!selectedDate) return true;
                // Filter to envelopes that had a reminder on the selected date
                const dates: string[] = env.reminderDates ?? [];
                return dates.some((rd) => rd.startsWith(selectedDate));
              })
              .map((env: any, idx: number) => (
                <div
                  key={env.id ?? idx}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground text-sm w-5">{idx + 1}.</span>
                    <div>
                      <p className="font-medium text-sm line-clamp-1">
                        {env.subject ?? env.title ?? `Envelope #${env.id}`}
                      </p>
                      {env.dealId && (
                        <p className="text-xs text-muted-foreground">Deal #{env.dealId}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary">{env.reminderCount} reminders</Badge>
                    <Badge
                      variant={
                        env.status === "completed"
                          ? "default"
                          : env.status === "voided"
                          ? "destructive"
                          : "outline"
                      }
                    >
                      {env.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {data && (
        <p className="text-xs text-muted-foreground text-right">
          Comparing {data.startDate} to {data.endDate} vs prior {data.days}-day period.
          Prior total: {priorTotal} reminders.
        </p>
      )}
    </div>
  );
}
