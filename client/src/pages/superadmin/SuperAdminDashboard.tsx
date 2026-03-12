import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, CreditCard, Activity, AlertTriangle, CheckCircle2, Clock, GraduationCap, TrendingDown, SkipForward, BarChart3 } from "lucide-react";
import { getOnboardingDropOffStats } from "@/lib/onboardingAnalytics";
import { useMemo } from "react";
import { formatDistanceToNow } from "date-fns";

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

export default function SuperAdminDashboard() {
  const { data: stats, isLoading } = trpc.superAdmin.getDashboardStats.useQuery();
  const onboardingStats = useMemo(() => getOnboardingDropOffStats(), []);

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
              {onboardingStats.dropOffByStep.length > 0 ? (
                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-slate-300 font-medium">Step-by-Step Drop-off Analysis</CardTitle>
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
                    <p className="text-xs text-slate-600 mt-1">Data appears here once users begin the onboarding flow.</p>
                  </CardContent>
                </Card>
              )}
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
