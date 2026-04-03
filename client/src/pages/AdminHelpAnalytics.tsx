import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, TrendingUp, AlertCircle, MousePointerClick, BarChart3, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";

type DayRange = 7 | 30 | 90;

export default function AdminHelpAnalytics() {
  const [days, setDays] = useState<DayRange>(30);

  const { data, isLoading } = trpc.helpSearchAnalytics.getDashboard.useQuery({ days });

  const triggerDigest = trpc.helpSearchAnalytics.triggerContentGapDigest.useMutation({
    onSuccess: (res) => {
      toast.success(res.message ?? "Digest sent successfully");
    },
    onError: (e) => toast.error("Failed to send digest: " + e.message),
  });

  const stats = data?.stats ?? { totalSearches: 0, uniqueQueries: 0, zeroResultCount: 0, clickThroughCount: 0 };
  const zeroResultRate = stats.totalSearches > 0
    ? Math.round((stats.zeroResultCount / stats.totalSearches) * 100)
    : 0;
  const clickRate = stats.totalSearches > 0
    ? Math.round((stats.clickThroughCount / stats.totalSearches) * 100)
    : 0;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Help Search Analytics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track what users search for in the Help Panel to identify knowledge gaps and improve content.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => triggerDigest.mutate()}
            disabled={triggerDigest.isPending}
            title="Send the weekly content gap digest email to all admins right now — useful for testing before the Monday cron fires"
          >
            {triggerDigest.isPending ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-1.5" />
            )}
            Send Test Digest
          </Button>
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v) as DayRange)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={<Search className="w-4 h-4" />}
          label="Total Searches"
          value={stats.totalSearches.toLocaleString()}
          sub={`${stats.uniqueQueries} unique queries`}
        />
        <StatCard
          icon={<TrendingUp className="w-4 h-4" />}
          label="Click-Through Rate"
          value={`${clickRate}%`}
          sub={`${stats.clickThroughCount} clicks`}
          highlight={clickRate > 40 ? "good" : clickRate < 20 ? "warn" : undefined}
        />
        <StatCard
          icon={<AlertCircle className="w-4 h-4" />}
          label="Zero-Result Rate"
          value={`${zeroResultRate}%`}
          sub={`${stats.zeroResultCount} searches`}
          highlight={zeroResultRate > 20 ? "warn" : "good"}
        />
        <StatCard
          icon={<MousePointerClick className="w-4 h-4" />}
          label="Section Clicks"
          value={stats.clickThroughCount.toLocaleString()}
          sub="from search results"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading analytics...</div>
      ) : stats.totalSearches === 0 ? (
        <div className="border border-dashed rounded-xl p-12 text-center">
          <BarChart3 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-medium text-muted-foreground">No search data yet</p>
          <p className="text-sm text-muted-foreground/60 mt-1">
            Analytics will appear here once users start searching in the Help Panel.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Top search queries */}
          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center gap-2 mb-4">
              <Search className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Top Search Queries</h2>
            </div>
            {data?.topQueries.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No queries yet</p>
            ) : (
              <div className="space-y-2">
                {data?.topQueries.map((q, i) => (
                  <div key={q.query} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground/60 w-5 text-right shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate font-medium">{q.query}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <div
                          className="h-1 rounded-full bg-primary/30"
                          style={{ width: `${Math.min(100, (q.count / (data.topQueries[0]?.count ?? 1)) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-medium">{q.count}</p>
                      <p className="text-[10px] text-muted-foreground">avg {q.avgResults} results</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Zero-result queries */}
          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold">Zero-Result Queries</h2>
              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30 ml-auto">
                Content gaps
              </Badge>
            </div>
            {data?.zeroResultQueries.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No zero-result queries — great coverage!</p>
            ) : (
              <div className="space-y-2">
                {data?.zeroResultQueries.map((q, i) => (
                  <div key={q.query} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground/60 w-5 text-right shrink-0">{i + 1}</span>
                    <p className="flex-1 text-sm truncate">{q.query}</p>
                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30 shrink-0">
                      {q.count}×
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Most-clicked sections */}
          <div className="rounded-lg border bg-card p-4 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <MousePointerClick className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Most-Viewed Help Sections</h2>
            </div>
            {data?.topSections.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No section clicks yet</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {data?.topSections.map((s, i) => (
                  <div key={`${s.route}-${s.section}`} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/30">
                    <span className="text-xs text-muted-foreground/60 w-5 text-right shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.section}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{s.route || "/"}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className="h-1.5 rounded-full bg-primary/40"
                        style={{ width: `${Math.min(60, (s.count / (data.topSections[0]?.count ?? 1)) * 60)}px` }}
                      />
                      <span className="text-xs font-medium">{s.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({
  icon,
  label,
  value,
  sub,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  highlight?: "good" | "warn";
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className={highlight === "good" ? "text-emerald-500" : highlight === "warn" ? "text-amber-500" : "text-muted-foreground"}>
          {icon}
        </span>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${highlight === "good" ? "text-emerald-500" : highlight === "warn" ? "text-amber-500" : ""}`}>
        {value}
      </p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}
