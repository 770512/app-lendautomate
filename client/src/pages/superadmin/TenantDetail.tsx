import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Building2, Users, CreditCard, Activity,
  FileText, Briefcase, DollarSign, TrendingUp, BarChart3, Layers
} from "lucide-react";
import { Link, useParams } from "wouter";
import { formatDistanceToNow, format } from "date-fns";

const roleColors: Record<string, string> = {
  super_admin: "bg-violet-900/50 text-violet-400 border-violet-700",
  admin: "bg-indigo-900/50 text-indigo-400 border-indigo-700",
  user: "bg-slate-800 text-slate-400 border-slate-700",
};

const statusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  trial: "bg-amber-900/50 text-amber-400 border-amber-700",
  suspended: "bg-red-900/50 text-red-400 border-red-700",
  inactive: "bg-slate-800 text-slate-400 border-slate-700",
};

export default function TenantDetail() {
  const params = useParams<{ id: string }>();
  const tenantId = Number(params.id);

  const { data, isLoading } = trpc.superAdmin.getTenant.useQuery({ id: tenantId });
  const { data: usage, isLoading: usageLoading } = trpc.superAdmin.getTenantUsage.useQuery({ tenantId });

  if (isLoading) {
    return (
      <SuperAdminLayout>
        <div className="p-8 text-center text-slate-400">Loading tenant details...</div>
      </SuperAdminLayout>
    );
  }

  if (!data) {
    return (
      <SuperAdminLayout>
        <div className="p-8 text-center text-slate-400">Tenant not found</div>
      </SuperAdminLayout>
    );
  }

  const { tenant, users, subscription, recentAudit } = data;

  // ─── Health Score ───────────────────────────────────────────────────────────
  const computeHealthScore = () => {
    if (!usage) return null;
    const loanScore = usage.totalLoans > 0 ? (usage.activeLoans / usage.totalLoans) * 40 : 0;
    const dealScore = Math.min(usage.pipelineDeals / 5, 1) * 30;
    const volumeScore = Math.min(usage.paymentVolume / 500000, 1) * 30;
    const total = Math.round(loanScore + dealScore + volumeScore);
    if (total >= 70) return { score: total, label: "Healthy", color: "bg-emerald-900/50 text-emerald-400 border-emerald-700", dot: "bg-emerald-400" };
    if (total >= 40) return { score: total, label: "Moderate", color: "bg-amber-900/50 text-amber-400 border-amber-700", dot: "bg-amber-400" };
    return { score: total, label: "At Risk", color: "bg-red-900/50 text-red-400 border-red-700", dot: "bg-red-400" };
  };
  const healthScore = computeHealthScore();

  const usageMetrics = [
    { label: "Total Loans", value: usage?.totalLoans ?? 0, sub: `${usage?.activeLoans ?? 0} active`, icon: FileText, color: "text-emerald-400", bg: "bg-emerald-900/20" },
    { label: "Pipeline Deals", value: usage?.pipelineDeals ?? 0, sub: `${usage?.totalDeals ?? 0} total deals`, icon: Briefcase, color: "text-indigo-400", bg: "bg-indigo-900/20" },
    { label: "Funds", value: usage?.totalFunds ?? 0, sub: `${usage?.totalInvestors ?? 0} investors`, icon: Layers, color: "text-violet-400", bg: "bg-violet-900/20" },
    { label: "Leads", value: usage?.totalLeads ?? 0, sub: "in CRM", icon: TrendingUp, color: "text-amber-400", bg: "bg-amber-900/20" },
    { label: "Payment Volume", value: `$${((usage?.paymentVolume ?? 0) / 1000).toFixed(0)}K`, sub: "total processed", icon: DollarSign, color: "text-cyan-400", bg: "bg-cyan-900/20" },
    { label: "Users", value: users.length, sub: "in tenant", icon: Users, color: "text-rose-400", bg: "bg-rose-900/20" },
  ];

  return (
    <SuperAdminLayout>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/super-admin/tenants">
            <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-600/20 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-violet-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{tenant.name}</h1>
              <p className="text-slate-400 text-sm">{tenant.subdomain}.lendautomate.com</p>
            </div>
          </div>
          <Badge className={`ml-2 ${statusColors[tenant.status] ?? ""}`}>{tenant.status}</Badge>
        </div>

        {/* Usage Dashboard */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Usage Dashboard</h2>
            {healthScore && (
              <Badge className={`ml-2 flex items-center gap-1.5 ${healthScore.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${healthScore.dot}`} />
                {healthScore.label} — {healthScore.score}/100
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {usageMetrics.map(({ label, value, sub, icon: Icon, color, bg }) => (
              <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                {usageLoading ? (
                  <div className="animate-pulse">
                    <div className="h-3 bg-slate-700 rounded w-2/3 mb-2" />
                    <div className="h-6 bg-slate-700 rounded w-1/2" />
                  </div>
                ) : (
                  <>
                    <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center mb-2`}>
                      <Icon className={`w-3.5 h-3.5 ${color}`} />
                    </div>
                    <p className="text-xl font-bold text-white">{value}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{label}</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Tenant Info */}
          <div className="space-y-4">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-300 font-medium">Tenant Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3">
                  {[
                    { label: "Tenant ID", value: tenant.id },
                    { label: "Country", value: tenant.country ?? "—" },
                    { label: "Currency", value: tenant.currency ?? "—" },
                    { label: "Created", value: tenant.createdAt ? format(new Date(tenant.createdAt), "MMM d, yyyy") : "—" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <dt className="text-xs text-slate-400">{label}</dt>
                      <dd className="text-xs text-slate-200 font-medium">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>

            {/* Subscription */}
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-slate-400" />
                  Subscription
                </CardTitle>
              </CardHeader>
              <CardContent>
                {subscription ? (
                  <dl className="space-y-3">
                    <div className="flex justify-between">
                      <dt className="text-xs text-slate-400">Plan</dt>
                      <dd className="text-xs text-slate-200 font-medium">{subscription.planName ?? "—"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-xs text-slate-400">Status</dt>
                      <dd>
                        <Badge className={`text-[10px] ${statusColors[subscription.status] ?? ""}`}>
                          {subscription.status}
                        </Badge>
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-xs text-slate-400">Billing</dt>
                      <dd className="text-xs text-slate-200">{subscription.billingCycle}</dd>
                    </div>
                    {subscription.currentPeriodEnd && (
                      <div className="flex justify-between">
                        <dt className="text-xs text-slate-400">Renews</dt>
                        <dd className="text-xs text-slate-200">
                          {format(new Date(subscription.currentPeriodEnd), "MMM d, yyyy")}
                        </dd>
                      </div>
                    )}
                    {subscription.monthlyPrice && (
                      <div className="flex justify-between">
                        <dt className="text-xs text-slate-400">Price</dt>
                        <dd className="text-xs text-slate-200">${Number(subscription.monthlyPrice).toLocaleString()}/mo</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="text-xs text-slate-500 italic">No active subscription</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Users Table */}
          <div className="col-span-2 space-y-4">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-400" />
                  Users ({users.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {users.length === 0 ? (
                  <p className="text-sm text-slate-500 px-5 py-4">No users in this tenant</p>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="text-left text-xs text-slate-400 font-medium px-5 py-2">User</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Role</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Status</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Last Login</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => (
                        <tr key={user.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-indigo-600/30 flex items-center justify-center text-xs font-bold text-indigo-300">
                                {user.name?.charAt(0)?.toUpperCase() ?? "?"}
                              </div>
                              <div>
                                <p className="text-sm text-white">{user.name ?? "—"}</p>
                                <p className="text-xs text-slate-500">{user.email ?? "—"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={`text-[10px] ${roleColors[user.role ?? "user"] ?? ""}`}>
                              {user.role ?? "user"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={`text-[10px] ${statusColors[user.status ?? "active"] ?? ""}`}>
                              {user.status ?? "active"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs text-slate-400">
                              {user.lastSignedIn
                                ? formatDistanceToNow(new Date(user.lastSignedIn), { addSuffix: true })
                                : "Never"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            {/* Recent Audit */}
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                  <Activity className="w-4 h-4 text-slate-400" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {recentAudit.length === 0 ? (
                  <p className="text-sm text-slate-500 px-5 py-4">No audit entries</p>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {recentAudit.slice(0, 10).map((entry) => (
                      <div key={entry.id} className="flex items-center gap-3 px-5 py-2.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
                        <Badge variant="outline" className="text-[10px] px-1.5 border-slate-700 text-slate-400 capitalize">
                          {entry.entityType}
                        </Badge>
                        <span className="text-xs text-slate-300 flex-1">{entry.action}</span>
                        <span className="text-xs text-slate-500">
                          {entry.createdAt ? formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true }) : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
