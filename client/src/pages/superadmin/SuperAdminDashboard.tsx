import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, CreditCard, Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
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
