import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, CreditCard, Activity, AlertTriangle, CheckCircle2, Clock, GraduationCap, TrendingDown, SkipForward, BarChart3, Search, Zap } from "lucide-react";
import { getOnboardingDropOffStats } from "@/lib/onboardingAnalytics";
import { useMemo, useCallback, useState } from "react";
import { useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, Area, AreaChart, ReferenceLine,
} from "recharts";

function StatCard({
  title, value, sub, icon: Icon, color,
}: {
  title: string; value: string | number; sub?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">{title}</p>
            <p className="text-3xl font-bold text-white mt-1">{value}</p>
            {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Aggregate stepDropOff JSON blobs from multiple onboarding_stats rows
function aggregateDropOff(
  rows: Array<{ stepDropOff: unknown; sessionsStarted?: number }>
): Array<{ step: string; dropOff: number; completions: number; views: number }> {
  const stepViews: Record<string, number> = {};
  const stepCompletions: Record<string, number> = {};
  for (const row of rows) {
    const blob = row.stepDropOff as Record<string, { views?: number; completions?: number }> | null;
    if (!blob || typeof blob !== "object") continue;
    for (const [stepId, val] of Object.entries(blob)) {
      stepViews[stepId] = (stepViews[stepId] ?? 0) + (val?.views ?? 0);
      stepCompletions[stepId] = (stepCompletions[stepId] ?? 0) + (val?.completions ?? 0);
    }
  }
  return Object.entries(stepViews)
    .map(([step, views]) => {
      const completions = stepCompletions[step] ?? 0;
      const dropOff = views > 0 ? Math.round(((views - completions) / views) * 100) : 0;
      return { step, dropOff, completions, views };
    })
    .sort((a, b) => b.dropOff - a.dropOff);
}

export default function SuperAdminDashboard() {
  const [, navigate] = useLocation();
  const { data: stats, isLoading } = trpc.superAdmin.getDashboardStats.useQuery();
  const localOnboardingStats = useMemo(() => getOnboardingDropOffStats(), []);
  const { data: serverDropOffData } = trpc.onboarding.getDropOffStats.useQuery();
  const { data: searchHealth } = trpc.copilot.getSearchHealthSummary.useQuery();
  const [trendDays, setTrendDays] = useState<7 | 14 | 30>(7);
  const { data: searchTrend } = trpc.copilot.getSearchHealthTrend.useQuery({ days: trendDays });

  const handleSparklineClick = useCallback((data: { activePayload?: Array<{ payload: { date: string } }> }) => {
    const date = data?.activePayload?.[0]?.payload?.date;
    if (date) {
      navigate(`/super-admin/copilot-audit?tab=zero-result&date=${date}`);
    }
  }, [navigate]);

  const serverChartData = useMemo(() => {
    if (serverDropOffData?.rows && serverDropOffData.rows.length > 0) {
      return aggregateDropOff(serverDropOffData.rows);
    }
    return null;
  }, [serverDropOffData]);

  // Prefer server totals; fall back to localStorage stats
  const onboardingStats = useMemo(() => {
    if (serverDropOffData?.rows && serverDropOffData.rows.length > 0) {
      const rows = serverDropOffData.rows;
      const totalSessions = rows.reduce((s, r) => s + (r.sessionsStarted ?? 0), 0);
      const completedSessions = rows.reduce((s, r) => s + (r.sessionsCompleted ?? 0), 0);
      const skippedSessions = rows.reduce((s, r) => s + (r.sessionsSkipped ?? 0), 0);
      const completionRate = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
      return { totalSessions, completedSessions, skippedSessions, completionRate, dropOffByStep: localOnboardingStats.dropOffByStep };
    }
    return localOnboardingStats;
  }, [serverDropOffData, localOnboardingStats]);

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Platform Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">Real-time overview of all tenants, users, and system health</p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="bg-slate-900 border-slate-800 h-28 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatCard
                title="Total Tenants"
                value={stats?.tenants.total ?? 0}
                sub={`${stats?.tenants.active ?? 0} active · ${stats?.tenants.trial ?? 0} trial · ${stats?.tenants.suspended ?? 0} suspended`}
                icon={Building2}
                color="bg-violet-600"
              />
              <StatCard
                title="Total Users"
                value={stats?.users.total ?? 0}
                sub={`${stats?.users.active ?? 0} active users`}
                icon={Users}
                color="bg-indigo-600"
              />
              <StatCard
                title="Active Subscriptions"
                value={stats?.subscriptions.active ?? 0}
                sub={`${stats?.subscriptions.total ?? 0} total subscriptions`}
                icon={CreditCard}
                color="bg-emerald-600"
              />
              <StatCard
                title="System Jobs"
                value={stats?.jobs.recentCount ?? 0}
                sub={`${stats?.jobs.failedCount ?? 0} failed in last 10 runs`}
                icon={Activity}
                color={stats?.jobs.failedCount ? "bg-red-600" : "bg-slate-600"}
              />
            </div>

            {/* Tenant Status Breakdown */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-300 font-medium">Tenant Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-sm text-slate-300">Active</span>
                      </div>
                      <span className="text-sm font-bold text-white">{stats?.tenants.active ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                        <span className="text-sm text-slate-300">Trial</span>
                      </div>
                      <span className="text-sm font-bold text-white">{stats?.tenants.trial ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-red-500" />
                        <span className="text-sm text-slate-300">Suspended</span>
                      </div>
                      <span className="text-sm font-bold text-white">{stats?.tenants.suspended ?? 0}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-300 font-medium">System Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm text-slate-300">API Server</span>
                      <Badge className="ml-auto bg-emerald-900/50 text-emerald-400 border-emerald-700 text-xs">Online</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm text-slate-300">Database</span>
                      <Badge className="ml-auto bg-emerald-900/50 text-emerald-400 border-emerald-700 text-xs">Connected</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {stats?.jobs.failedCount ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                      <span className="text-sm text-slate-300">Scheduler</span>
                      <Badge className={`ml-auto text-xs ${stats?.jobs.failedCount ? "bg-amber-900/50 text-amber-400 border-amber-700" : "bg-emerald-900/50 text-emerald-400 border-emerald-700"}`}>
                        {stats?.jobs.failedCount ? `${stats.jobs.failedCount} Errors` : "Running"}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-300 font-medium">Last Job Run</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span className="text-sm text-slate-300">
                      {stats?.jobs.lastRun
                        ? formatDistanceToNow(new Date(stats.jobs.lastRun), { addSuffix: true })
                        : "No jobs run yet"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Onboarding Analytics */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="w-4 h-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Onboarding Analytics</h2>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total Sessions</p>
                        <p className="text-3xl font-bold text-white mt-1">{onboardingStats.totalSessions}</p>
                        <p className="text-xs text-slate-500 mt-1">unique onboarding starts</p>
                      </div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-violet-600">
                        <BarChart3 className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Completion Rate</p>
                        <p className="text-3xl font-bold text-white mt-1">{onboardingStats.completionRate}%</p>
                        <p className="text-xs text-slate-500 mt-1">{onboardingStats.completedSessions} completed</p>
                      </div>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        onboardingStats.completionRate >= 70 ? 'bg-emerald-600' :
                        onboardingStats.completionRate >= 40 ? 'bg-amber-600' : 'bg-red-600'
                      }`}>
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Skipped</p>
                        <p className="text-3xl font-bold text-white mt-1">{onboardingStats.skippedSessions}</p>
                        <p className="text-xs text-slate-500 mt-1">users skipped onboarding</p>
                      </div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-600">
                        <SkipForward className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Highest Drop-off</p>
                        {onboardingStats.dropOffByStep.length > 0 ? (() => {
                          const worst = onboardingStats.dropOffByStep[0];
                          return (
                            <>
                              <p className="text-lg font-bold text-white mt-1 truncate max-w-[120px]" title={worst.stepId}>{worst.stepId}</p>
                              <p className="text-xs text-red-400 mt-1">{worst.dropOffRate}% drop-off</p>
                            </>
                          );
                        })() : (
                          <p className="text-sm text-slate-500 mt-2">No data yet</p>
                        )}
                      </div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-600">
                        <TrendingDown className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
{/* Bar chart: server data (preferred) or progress-bar list fallback */}
              {serverChartData && serverChartData.length > 0 ? (
                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                      Step Drop-off Rate
                      <Badge className="bg-violet-900/50 text-violet-400 border-violet-700 text-[10px] ml-auto">Live — server data</Badge>
                    </CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5">Percentage of users who started each step but did not complete it</p>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={serverChartData} margin={{ top: 4, right: 8, left: -20, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis
                          dataKey="step"
                          tick={{ fill: "#94a3b8", fontSize: 11 }}
                          angle={-35}
                          textAnchor="end"
                          interval={0}
                        />
                        <YAxis
                          tick={{ fill: "#94a3b8", fontSize: 11 }}
                          domain={[0, 100]}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }}
                          labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
                          formatter={(value: number, _name: string, entry) => [
                            `${value}% drop-off (${entry.payload.completions}/${entry.payload.views} completed)`,
                            "Drop-off",
                          ]}
                        />
                        <Bar dataKey="dropOff" radius={[4, 4, 0, 0]}>
                          {serverChartData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={
                                entry.dropOff >= 60 ? "#ef4444" :
                                entry.dropOff >= 30 ? "#f59e0b" : "#10b981"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              ) : onboardingStats.dropOffByStep.length > 0 ? (
                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                      Step-by-Step Drop-off Analysis
                      <Badge className="bg-slate-800 text-slate-400 border-slate-700 text-[10px] ml-auto">Local data</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {onboardingStats.dropOffByStep.map((step) => (
                        <div key={step.stepId} className="flex items-center gap-3">
                          <span className="text-xs text-slate-400 w-36 flex-shrink-0 truncate" title={step.stepId}>{step.stepId}</span>
                          <div className="flex-1 bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-2 rounded-full transition-all ${
                                step.dropOffRate >= 60 ? 'bg-red-500' :
                                step.dropOffRate >= 30 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${step.dropOffRate}%` }}
                            />
                          </div>
                          <span className={`text-xs font-medium w-12 text-right flex-shrink-0 ${
                            step.dropOffRate >= 60 ? 'text-red-400' :
                            step.dropOffRate >= 30 ? 'text-amber-400' : 'text-emerald-400'
                          }`}>{step.dropOffRate}%</span>
                          <span className="text-xs text-slate-500 w-20 text-right flex-shrink-0">{step.completions}/{step.views} done</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="py-8 text-center">
                    <GraduationCap className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">No onboarding data collected yet.</p>
                    <p className="text-xs text-slate-600 mt-1">Data appears here once users complete the onboarding wizard.</p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Search Health Widget */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-4 h-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Search Health (Last 7 Days)</h2>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total Searches</p>
                        <p className="text-3xl font-bold text-white mt-1">{searchHealth?.totalSearches ?? 0}</p>
                        <p className="text-xs text-slate-500 mt-1">queries in last 7 days</p>
                      </div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-violet-600">
                        <Search className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Zero-Result Rate</p>
                        <p className={`text-3xl font-bold mt-1 ${
                          (searchHealth?.zeroResultRate ?? 0) >= 30 ? 'text-red-400' :
                          (searchHealth?.zeroResultRate ?? 0) >= 15 ? 'text-amber-400' : 'text-emerald-400'
                        }`}>{searchHealth?.zeroResultRate ?? 0}%</p>
                        <p className="text-xs text-slate-500 mt-1">{searchHealth?.zeroResultCount ?? 0} queries returned nothing</p>
                      </div>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        (searchHealth?.zeroResultRate ?? 0) >= 30 ? 'bg-red-700' :
                        (searchHealth?.zeroResultRate ?? 0) >= 15 ? 'bg-amber-700' : 'bg-emerald-700'
                      }`}>
                        <AlertTriangle className="w-5 h-5 text-white" />
                      </div>
                    </div>
                    {/* Sparkline range selector */}
                    <div className="flex items-center gap-1 mb-2">
                      {([7, 14, 30] as const).map((d) => (
                        <button
                          key={d}
                          onClick={() => setTrendDays(d)}
                          className={`px-2 py-0.5 text-[10px] rounded font-medium transition-colors ${
                            trendDays === d
                              ? 'bg-slate-600 text-white'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                    {/* Sparkline */}
                    {searchTrend && searchTrend.days && searchTrend.days.length === 0 && (
                      <div className="flex flex-col items-center justify-center gap-1" style={{ height: 52 }}>
                        <p className="text-[11px] text-slate-500 italic">
                          No search activity in the last {trendDays} days
                        </p>
                        <button
                          onClick={() => navigate('/super-admin/copilot-audit')}
                          className="text-[10px] text-violet-400 hover:text-violet-300 underline underline-offset-2"
                        >
                          View all searches →
                        </button>
                      </div>
                    )}
                    {searchTrend && searchTrend.days && searchTrend.days.length > 0 && (
                      <div style={{ height: 52 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={searchTrend.days} margin={{ top: 2, right: 0, left: 0, bottom: 0 }} onClick={handleSparklineClick} style={{ cursor: 'pointer' }}>
                            <defs>
                              <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f87171" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#f87171" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <Tooltip
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const d = payload[0]?.payload as { date: string; rate: number; total: number; zeros: number };
                                return (
                                  <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, fontSize: 11, padding: '7px 10px', color: '#e2e8f0', lineHeight: 1.6 }}>
                                    <p style={{ fontWeight: 600, color: '#94a3b8', marginBottom: 2 }}>{d.date}</p>
                                    <p style={{ color: '#f87171' }}>{d.rate}% zero-result rate</p>
                                    <p style={{ color: '#94a3b8' }}>{d.zeros} of {d.total} search{d.total !== 1 ? 'es' : ''} returned no results</p>
                                  </div>
                                );
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="rate"
                              stroke={(searchHealth?.zeroResultRate ?? 0) >= 30 ? '#f87171' : (searchHealth?.zeroResultRate ?? 0) >= 15 ? '#fbbf24' : '#34d399'}
                              strokeWidth={2}
                              fill="url(#sparkGrad)"
                              dot={false}
                              activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: '#f87171', style: { cursor: 'pointer' } }}
                            />
                            {/* Alert threshold reference line */}
                            <ReferenceLine
                              y={searchTrend.alertThresholdPercent}
                              stroke="#f59e0b"
                              strokeDasharray="3 3"
                              strokeWidth={1.5}
                              label={{
                                value: `${searchTrend.alertThresholdPercent}%`,
                                position: 'insideTopRight',
                                fill: '#f59e0b',
                                fontSize: 9,
                              }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                        <p className="text-[10px] text-slate-500 text-right mt-0.5">{trendDays}-day trend · click a point to drill down · amber line = {searchTrend.alertThresholdPercent}% threshold</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Top Knowledge Gap</p>
                        {searchHealth?.topGapQuery ? (
                          <>
                            <p className="text-sm font-semibold text-white mt-1 truncate" title={searchHealth.topGapQuery}>
                              &ldquo;{searchHealth.topGapQuery}&rdquo;
                            </p>
                            <p className="text-xs text-slate-500 mt-1">{searchHealth.topGapOccurrences}× zero results</p>
                          </>
                        ) : (
                          <p className="text-sm text-emerald-400 mt-1">No gaps detected</p>
                        )}
                      </div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-700 ml-3 flex-shrink-0">
                        <Zap className="w-5 h-5 text-slate-300" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Recent Audit Log */}
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-300 font-medium">Recent Platform Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {stats?.recentAudit && stats.recentAudit.length > 0 ? (
                  <div className="space-y-2">
                    {stats.recentAudit.map((entry) => (
                      <div key={entry.id} className="flex items-center gap-3 py-2 border-b border-slate-800 last:border-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
                        <span className="text-xs text-slate-400 w-20 flex-shrink-0">
                          Tenant {entry.tenantId}
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 border-slate-700 text-slate-400">
                          {entry.entityType}
                        </Badge>
                        <span className="text-xs text-slate-300 flex-1">{entry.action}</span>
                        <span className="text-xs text-slate-500 flex-shrink-0">
                          {entry.createdAt ? formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true }) : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 text-center py-4">No recent activity</p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </SuperAdminLayout>
  );
}
