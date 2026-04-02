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
  TrendingUp, TrendingDown, RefreshCw, Download,
  Clock, CheckCircle2, BarChart2, Calendar,
  BellOff, BellRing, ChevronDown, List, X, MessageSquare,
} from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

const QUICK_RANGES = [
  { label: "Last 7 days",   getRange: () => ({ from: subDays(new Date(), 6),  to: new Date() }) },
  { label: "Last 30 days",  getRange: () => ({ from: subDays(new Date(), 29), to: new Date() }) },
  { label: "Last 90 days",  getRange: () => ({ from: subDays(new Date(), 89), to: new Date() }) },
  { label: "This month",    getRange: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: "Last month",    getRange: () => { const m = subMonths(new Date(), 1); return { from: startOfMonth(m), to: endOfMonth(m) }; } },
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

const LS_KEY = "reminder_analytics_date_range";

function loadSavedRange(): DateRange {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { from: string; to: string };
      return { from: new Date(parsed.from), to: new Date(parsed.to) };
    }
  } catch {
    // ignore
  }
  return { from: subDays(new Date(), 29), to: new Date() };
}

export default function ReminderAnalytics() {
  const [, navigate] = useLocation();
  const [dateRange, setDateRange] = useState<DateRange>(() => loadSavedRange());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [csvFetching, setCsvFetching] = useState(false);
  const [showSnoozeOverlay, setShowSnoozeOverlay] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Persist date range to localStorage whenever it changes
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

  const { data, isLoading, refetch, isFetching } = trpc.esign.getReminderAnalytics.useQuery(
    { startDate, endDate }, { staleTime: 60_000, enabled: !!startDate }
  );
  const { refetch: fetchCsv } = trpc.esign.getAnalyticsCsv.useQuery(
    { startDate, endDate }, { enabled: false }
  );
  // Drill-down: fetch all reminder events for the selected day
  const { data: drillDownLog, isLoading: drillDownLoading } = trpc.esign.getDailyReminderLog.useQuery(
    { date: selectedDate! },
    { enabled: !!selectedDate, staleTime: 30_000 }
  );
  const { data: leaderboardData, isLoading: leaderboardLoading } = trpc.esign.getSnoozeLeaderboard.useQuery(
    { startDate, endDate, limit: 10 },
    { staleTime: 60_000, enabled: !!startDate }
  );

  // SMS delivery stats for the same date range
  const smsFrom = dateRange.from ? dateRange.from.getTime() : undefined;
  const smsTo = dateRange.to ? dateRange.to.getTime() : undefined;
  const { data: smsStats, isLoading: smsStatsLoading } = trpc.sms.getDeliveryStats.useQuery(
    { from: smsFrom, to: smsTo },
    { staleTime: 60_000, enabled: !!smsFrom }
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
        a.download = `reminder-analytics-${startDate ?? ""}-to-${endDate ?? ""}.csv`;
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
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Reminder Analytics</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            E-signature reminder performance and trends
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Date-range picker */}
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 min-w-[220px] justify-between">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="flex-1 text-left text-sm">
                  {dateRange.from && dateRange.to
                    ? `${format(dateRange.from, "MMM d, yyyy")} – ${format(dateRange.to, "MMM d, yyyy")}`
                    : dateRange.from
                    ? format(dateRange.from, "MMM d, yyyy")
                    : "Pick a date range"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="flex">
                {/* Quick presets */}
                <div className="border-r p-3 flex flex-col gap-1 min-w-[130px]">
                  <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wide">Quick select</p>
                  {QUICK_RANGES.map((qr) => (
                    <button
                      key={qr.label}
                      onClick={() => {
                        setDateRange(qr.getRange());
                        setSelectedDate(null);
                        setPickerOpen(false);
                      }}
                      className="text-left text-sm px-2 py-1 rounded hover:bg-muted transition-colors"
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
                {/* Calendar */}
                <CalendarUI
                  mode="range"
                  selected={dateRange}
                  onSelect={(range) => {
                    if (range) {
                      setDateRange(range);
                      setSelectedDate(null);
                      if (range.from && range.to) setPickerOpen(false);
                    }
                  }}
                  numberOfMonths={2}
                  disabled={{ after: new Date() }}
                  className="p-3"
                />
              </div>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={csvFetching}>
            <Download className="w-4 h-4 mr-1.5" />Export CSV
          </Button>
        </div>
      </div>

      {/* SMS Delivery Rate card */}
      <Card className="border-blue-200 dark:border-blue-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-500" />
            SMS Delivery Rate
          </CardTitle>
        </CardHeader>
        <CardContent>
          {smsStatsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-4 w-full" />
            </div>
          ) : smsStats && smsStats.total > 0 ? (
            <div className="space-y-3">
              <div className="flex items-end gap-2">
                <span className="text-3xl font-bold text-blue-600">{smsStats.deliveryRate}%</span>
                <span className="text-sm text-muted-foreground mb-1">delivery rate</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="text-center">
                  <p className="font-semibold text-emerald-600">{smsStats.delivered}</p>
                  <p className="text-muted-foreground">Delivered</p>
                </div>
                <div className="text-center">
                  <p className="font-semibold text-red-500">{smsStats.failed}</p>
                  <p className="text-muted-foreground">Failed</p>
                </div>
                <div className="text-center">
                  <p className="font-semibold text-amber-500">{smsStats.optedOut}</p>
                  <p className="text-muted-foreground">Opted Out</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{smsStats.total} total SMS in period</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-4 text-center">
              <MessageSquare className="w-8 h-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No SMS sent in this period</p>
            </div>
          )}
        </CardContent>
      </Card>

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
          ) : (() => {
              const filtered = (data!.topEnvelopes as any[]).filter((env: any) => {
                if (!selectedDate) return true;
                const dates: string[] = env.reminderDates ?? [];
                return dates.some((rd) => rd.startsWith(selectedDate));
              });
              if (selectedDate && filtered.length === 0) {
                const dayVolume = (data!.dailyVolume as any[]).find((d: any) => d.date === selectedDate);
                const totalOnDay = dayVolume ? ((dayVolume.manual ?? 0) + (dayVolume.auto ?? 0)) : 0;
                return (
                  <div className="text-center py-8 space-y-1">
                    <p className="text-muted-foreground text-sm">
                      No envelopes in the top list for <span className="font-medium">{selectedDate}</span>
                    </p>
                    {totalOnDay > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {totalOnDay} reminder{totalOnDay !== 1 ? "s" : ""} sent that day, but none reached the top-{(data!.topEnvelopes as any[]).length} list.
                      </p>
                    )}
                    <button onClick={() => setSelectedDate(null)} className="text-xs text-primary underline underline-offset-2 mt-1">
                      Clear filter
                    </button>
                  </div>
                );
              }
              return (
            <div className="space-y-3">
              {filtered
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
                </div>              ))})
            </div>
          );
            })()}
        </CardContent>
      </Card>

      {/* Snooze Leaderboard */}
      {(hasSnoozeData || leaderboardLoading) && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <BellOff className="w-4 h-4 text-amber-500" />
              <CardTitle className="text-base">Most-Snoozed Envelopes</CardTitle>
              <Badge variant="secondary" className="ml-auto text-xs">
                {dateRange.from ? format(dateRange.from, "MMM d") : ""}–{dateRange.to ? format(dateRange.to, "MMM d, yyyy") : ""}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Envelopes ranked by total snooze events in the selected period.
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {leaderboardLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : !leaderboardData?.items?.length ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <BellRing className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-sm">No snooze events recorded in this period.</p>
                <p className="text-xs mt-1">Snooze events appear when signers dismiss a reminder notification.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium w-8">#</th>
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Envelope Subject</th>
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium hidden sm:table-cell">Envelope ID</th>
                      <th className="text-right py-2 text-muted-foreground font-medium">Snooze Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboardData.items.map((item, idx) => (
                      <tr
                        key={item.envelopeId}
                        className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => navigate(`/esign-queue?envelopeId=${item.envelopeId}`)}
                        title={`View envelope #${item.envelopeId} in E-Sign Queue`}
                      >
                        <td className="py-2.5 pr-4">
                          <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold ${
                            idx === 0 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400" :
                            idx === 1 ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" :
                            idx === 2 ? "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400" :
                            "text-muted-foreground"
                          }`}>
                            {idx + 1}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <p className="font-medium line-clamp-1">{item.envelopeSubject}</p>
                        </td>
                        <td className="py-2.5 pr-4 hidden sm:table-cell">
                          <span className="font-mono text-xs text-muted-foreground">{item.envelopeId}</span>
                        </td>
                        <td className="py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                            <BellOff className="w-3.5 h-3.5" />
                            {item.snoozeCount}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ─── Drill-down panel: individual reminder events for selected day ─── */}
      {selectedDate && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <List className="w-4 h-4 text-primary" />
                Reminder Events — {selectedDate}
                {drillDownLog && (
                  <Badge variant="secondary" className="ml-1">{drillDownLog.length}</Badge>
                )}
              </CardTitle>
              <button
                onClick={() => setSelectedDate(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Close drill-down"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {drillDownLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : !drillDownLog?.length ? (
              <p className="text-muted-foreground text-sm text-center py-6">
                No reminder events recorded for {selectedDate}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 pr-4 font-medium">Time</th>
                      <th className="pb-2 pr-4 font-medium">Envelope</th>
                      <th className="pb-2 pr-4 font-medium hidden sm:table-cell">Actor</th>
                      <th className="pb-2 pr-4 font-medium">Type</th>
                      <th className="pb-2 pr-4 font-medium">Recipients</th>
                      <th className="pb-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(drillDownLog as any[]).map((row: any) => (
                      <tr key={row.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-2 pr-4 text-muted-foreground text-xs whitespace-nowrap">
                          {new Date(row.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="py-2 pr-4">
                          <button
                            onClick={() => navigate(`/esign-queue?envelopeId=${row.envelopeId}`)}
                            className="font-medium text-primary hover:underline line-clamp-1 text-left"
                          >
                            {row.envelopeSubject ?? `Envelope #${row.envelopeId}`}
                          </button>
                        </td>
                        <td className="py-2 pr-4 hidden sm:table-cell text-muted-foreground">
                          {row.actorName ?? "Auto-scheduler"}
                        </td>
                        <td className="py-2 pr-4">
                          <Badge variant={row.triggeredBy === "manual" ? "outline" : "secondary"} className="text-xs">
                            {row.triggeredBy}
                          </Badge>
                        </td>
                        <td className="py-2 pr-4 text-center">
                          <span className="font-mono text-xs">{row.recipientCount ?? 0}</span>
                        </td>
                        <td className="py-2">
                          {row.success ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />Sent
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-red-500 font-medium" title={row.errorMessage ?? ""}>
                              Failed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {data && (
        <p className="text-xs text-muted-foreground text-right">
          Showing {data.startDate} to {data.endDate}. Prior period total: {priorTotal} reminders.
        </p>
      )}
    </div>
  );
}
