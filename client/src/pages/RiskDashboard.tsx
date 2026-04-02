/**
 * RiskDashboard — Portfolio-level CRE Risk Overview
 * Shows DSCR distribution, LTV buckets, geographic concentration,
 * and key portfolio health metrics drawn from AI screening data.
 */
import React, { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldAlert, TrendingUp, Percent, MapPin, BarChart3, AlertTriangle, CheckCircle2, Activity } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Colour palettes ──────────────────────────────────────────────────────────

const DSCR_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#16a34a"];
const LTV_COLORS  = ["#22c55e", "#84cc16", "#eab308", "#f97316", "#ef4444", "#94a3b8"];
const GEO_COLORS  = ["#6366f1", "#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe", "#ede9fe"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMoney(v: number) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000)     return `$${(v / 1_000).toFixed(0)}K`;
  return `$${v.toLocaleString()}`;
}

function StatCard({
  title, value, sub, icon: Icon, color = "text-foreground",
}: {
  title: string; value: string; sub?: string; icon: React.ElementType; color?: string;
}) {
  return (
    <Card className="border-0 bg-muted/40">
      <CardContent className="pt-5 pb-4 px-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-1">{title}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className="w-9 h-9 rounded-lg bg-background flex items-center justify-center">
            <Icon className="w-5 h-5 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function RiskDashboard() {
  const { data, isLoading, error } = trpc.screening.getRiskDashboard.useQuery();

  const dscrData = useMemo(
    () => (data?.dscrDistribution ?? []).map((d, i) => ({ ...d, fill: DSCR_COLORS[i % DSCR_COLORS.length] })),
    [data]
  );

  const ltvData = useMemo(
    () => (data?.ltvBuckets ?? []).map((d, i) => ({ ...d, fill: LTV_COLORS[i % LTV_COLORS.length] })),
    [data]
  );

  const geoData = useMemo(
    () => (data?.geoConcentration ?? []).slice(0, 10).map((d, i) => ({
      ...d,
      fill: GEO_COLORS[i % GEO_COLORS.length],
    })),
    [data]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500 mr-2" />
        <span className="text-muted-foreground">Loading portfolio risk data…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 gap-2 text-red-500">
        <AlertTriangle className="w-5 h-5" />
        <span>Failed to load risk data: {error.message}</span>
      </div>
    );
  }

  const summary = data?.summary;
  const criticalDeals = data?.criticalRiskDeals ?? [];
  const noScreeningDeals = data?.dealsWithoutScreening ?? 0;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 text-violet-600" />
        </div>
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold">Portfolio Risk Dashboard</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground">
            AI-extracted metrics across {summary?.totalScreened ?? 0} screened deals
            {noScreeningDeals > 0 && (
              <span className="ml-2 text-amber-600">
                · {noScreeningDeals} deal{noScreeningDeals !== 1 ? "s" : ""} not yet screened
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Avg. DSCR"
          value={summary?.avgDscr != null ? `${summary.avgDscr.toFixed(2)}x` : "—"}
          sub={summary?.avgDscr != null && summary.avgDscr < 1.2 ? "⚠ Below threshold" : "Healthy"}
          icon={TrendingUp}
          color={summary?.avgDscr != null && summary.avgDscr < 1.2 ? "text-red-600" : "text-green-600"}
        />
        <StatCard
          title="Avg. LTV"
          value={summary?.avgLtv != null ? `${summary.avgLtv.toFixed(1)}%` : "—"}
          sub={summary?.avgLtv != null && summary.avgLtv > 75 ? "⚠ High leverage" : "Within limits"}
          icon={Percent}
          color={summary?.avgLtv != null && summary.avgLtv > 75 ? "text-orange-600" : "text-foreground"}
        />
        <StatCard
          title="Total Exposure"
          value={summary?.totalExposure != null ? fmtMoney(summary.totalExposure) : "—"}
          sub="Screened portfolio"
          icon={BarChart3}
        />
        <StatCard
          title="Critical Risk Deals"
          value={String(criticalDeals.length)}
          sub="Require immediate review"
          icon={AlertTriangle}
          color={criticalDeals.length > 0 ? "text-red-600" : "text-green-600"}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* DSCR Distribution */}
        <Card className="border-0 bg-muted/20">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
              DSCR Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            {dscrData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No DSCR data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dscrData} margin={{ top: 4, right: 4, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(v: number) => [`${v} deal${v !== 1 ? "s" : ""}`, "Count"]}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {dscrData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* LTV Buckets */}
        <Card className="border-0 bg-muted/20">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2">
              <Percent className="w-4 h-4 text-muted-foreground" />
              LTV Buckets
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            {ltvData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No LTV data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={ltvData}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ label, percent }) =>
                      percent > 0.05 ? `${label} (${(percent * 100).toFixed(0)}%)` : ""
                    }
                    labelLine={false}
                  >
                    {ltvData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(v: number) => [`${v} deal${v !== 1 ? "s" : ""}`, "Count"]}
                  />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Geographic Concentration */}
      {geoData.length > 0 && (
        <Card className="border-0 bg-muted/20">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              Geographic Concentration (Top 10 States)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={geoData} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis type="category" dataKey="state" tick={{ fontSize: 11 }} width={40} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(v: number, _: string, props: { payload?: { exposure?: number } }) => {
                    const exposure = props.payload?.exposure;
                    return [
                      `${v} deal${v !== 1 ? "s" : ""}${exposure ? ` · ${fmtMoney(exposure)}` : ""}`,
                      "Deals",
                    ];
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {geoData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Critical Risk Deals */}
      {criticalDeals.length > 0 && (
        <Card className="border-0 bg-red-50 border-red-100">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-4 h-4" />
              Critical Risk Deals ({criticalDeals.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="space-y-2">
              {criticalDeals.map((deal) => (
                <a
                  key={deal.dealId}
                  href={`/deals/${deal.dealId}?tab=screening`}
                  className="flex items-center justify-between p-3 rounded-lg bg-white border border-red-100 hover:border-red-300 transition-colors group"
                >
                  <div>
                    <p className="text-sm font-medium group-hover:text-red-700 transition-colors">
                      {deal.dealTitle ?? `Deal #${deal.dealId}`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{deal.topFlag}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {deal.dscr != null && (
                      <Badge className={`text-xs ${deal.dscr < 1.0 ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                        DSCR {deal.dscr.toFixed(2)}x
                      </Badge>
                    )}
                    {deal.ltv != null && (
                      <Badge className="text-xs bg-orange-100 text-orange-700">
                        LTV {(deal.ltv <= 1 ? deal.ltv * 100 : deal.ltv).toFixed(1)}%
                      </Badge>
                    )}
                  </div>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty state when no screenings exist */}
      {(summary?.totalScreened ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <Activity className="w-10 h-10 text-muted-foreground/40" />
          <h3 className="font-semibold">No Screening Data Yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Run AI Screening on individual deals from the Deal Detail page to populate this dashboard.
          </p>
        </div>
      )}
    </div>
  );
}
