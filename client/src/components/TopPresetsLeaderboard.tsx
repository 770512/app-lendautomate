/**
 * TopPresetsLeaderboard
 *
 * Ranks shared filter presets by use count across the tenant.
 * Supports page filter (Loans / Deals / All) and time-range filter (7 / 30 / 90 days / All Time).
 * Each row expands to show a day-of-week and hour-of-day usage heatmap.
 * Designed to be embedded in the Analytics or IAM page.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trophy, TrendingUp, RefreshCw, Share2, Clock, Calendar, ChevronDown, ChevronUp } from "lucide-react";

const PAGE_LABELS: Record<string, string> = {
  loans: "Loans",
  deals: "Deals",
  all: "All Pages",
};

const TIME_RANGE_LABELS: Record<number, string> = {
  0: "All Time",
  7: "Last 7 Days",
  30: "Last 30 Days",
  90: "Last 90 Days",
};

const RANK_COLORS = [
  "text-yellow-500",   // 1st
  "text-slate-400",    // 2nd
  "text-amber-600",    // 3rd
];

// ─── Heatmap sub-component ───────────────────────────────────────────────────

function HeatmapBar({
  label,
  count,
  max,
}: {
  label: string;
  count: number;
  max: number;
}) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  const intensity =
    pct === 0
      ? "bg-muted/30"
      : pct < 20
      ? "bg-blue-200 dark:bg-blue-900"
      : pct < 50
      ? "bg-blue-400 dark:bg-blue-700"
      : pct < 80
      ? "bg-blue-600 dark:bg-blue-500"
      : "bg-blue-700 dark:bg-blue-400";

  return (
    <div className="flex flex-col items-center gap-0.5">
      <div
        className={`w-6 rounded-sm ${intensity}`}
        style={{ height: `${Math.max(4, Math.round((pct / 100) * 48))}px` }}
        title={`${label}: ${count} use${count !== 1 ? "s" : ""}`}
      />
      <span className="text-[9px] text-muted-foreground leading-none">{label}</span>
    </div>
  );
}

function PresetHeatmap({ presetId, days }: { presetId: number; days: number }) {
  const { data, isLoading } = trpc.filterPresets.getUsageHeatmap.useQuery(
    { presetId, days: days === 0 ? 90 : days },
    { staleTime: 120_000 }
  );

  if (isLoading) {
    return (
      <div className="h-16 flex items-center justify-center text-xs text-muted-foreground">
        Loading heatmap…
      </div>
    );
  }

  if (!data || data.totalUses === 0) {
    return (
      <div className="h-12 flex items-center justify-center text-xs text-muted-foreground italic">
        No usage data in this period.
      </div>
    );
  }

  const dowMax = Math.max(...data.byDayOfWeek.map((d) => d.count), 1);
  const hourMax = Math.max(...data.byHourOfDay.map((h) => h.count), 1);

  // Show every 3rd hour label to avoid crowding
  const hourLabels = data.byHourOfDay.map((h, i) =>
    i % 3 === 0 ? h.label : ""
  );

  return (
    <div className="pt-3 pb-1 space-y-4">
      {/* Day-of-week heatmap */}
      <div>
        <p className="text-[10px] font-medium text-muted-foreground mb-2 uppercase tracking-wide">
          By Day of Week
        </p>
        <div className="flex items-end gap-2">
          {data.byDayOfWeek.map((d) => (
            <HeatmapBar key={d.label} label={d.label} count={d.count} max={dowMax} />
          ))}
        </div>
      </div>

      {/* Hour-of-day heatmap */}
      <div>
        <p className="text-[10px] font-medium text-muted-foreground mb-2 uppercase tracking-wide">
          By Hour of Day
        </p>
        <div className="flex items-end gap-0.5 overflow-x-auto pb-1">
          {data.byHourOfDay.map((h, i) => (
            <HeatmapBar
              key={h.label + i}
              label={hourLabels[i]}
              count={h.count}
              max={hourMax}
            />
          ))}
        </div>
      </div>

      <p className="text-[10px] text-muted-foreground">
        {data.totalUses} total use{data.totalUses !== 1 ? "s" : ""} in the last{" "}
        {days === 0 ? 90 : days} days
      </p>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function TopPresetsLeaderboard() {
  const [pageFilter, setPageFilter] = useState<"loans" | "deals" | "all">("all");
  const [limit, setLimit] = useState(10);
  const [days, setDays] = useState<0 | 7 | 30 | 90>(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: presets = [], isLoading, refetch } = trpc.filterPresets.topPresets.useQuery(
    { limit, page: pageFilter, days },
    { staleTime: 60_000 }
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500" />
          <h3 className="font-semibold text-foreground">Top Filter Presets</h3>
          <Badge variant="secondary" className="text-xs">
            {presets.length} preset{presets.length !== 1 ? "s" : ""}
          </Badge>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Time-range selector */}
          <Select
            value={String(days)}
            onValueChange={(v) => {
              setDays(Number(v) as 0 | 7 | 30 | 90);
              setExpandedId(null);
            }}
          >
            <SelectTrigger className="w-36 h-8 text-xs gap-1">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">All Time</SelectItem>
              <SelectItem value="7">Last 7 Days</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="90">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>

          {/* Page filter */}
          <Select
            value={pageFilter}
            onValueChange={(v) => setPageFilter(v as typeof pageFilter)}
          >
            <SelectTrigger className="w-32 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Pages</SelectItem>
              <SelectItem value="loans">Loans</SelectItem>
              <SelectItem value="deals">Deals</SelectItem>
            </SelectContent>
          </Select>

          {/* Top-N selector */}
          <Select
            value={String(limit)}
            onValueChange={(v) => setLimit(Number(v))}
          >
            <SelectTrigger className="w-20 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5">Top 5</SelectItem>
              <SelectItem value="10">Top 10</SelectItem>
              <SelectItem value="20">Top 20</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Active time-range label */}
      {days > 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Showing usage from the <strong>{TIME_RANGE_LABELS[days]}</strong>
        </p>
      )}

      {/* Leaderboard */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : presets.length === 0 ? (
        <div className="py-10 text-center border rounded-lg bg-muted/20">
          <TrendingUp className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm text-muted-foreground">
            {days > 0
              ? `No preset usage in the ${TIME_RANGE_LABELS[days].toLowerCase()}. Try a wider time range.`
              : "No preset usage data yet. Apply a preset to start tracking."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {presets.map((preset) => {
            const isExpanded = expandedId === preset.id;
            return (
              <div
                key={preset.id}
                className="rounded-lg border bg-card overflow-hidden"
              >
                {/* Row */}
                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
                  onClick={() => setExpandedId(isExpanded ? null : preset.id)}
                >
                  {/* Rank */}
                  <span
                    className={`w-6 text-center font-bold text-sm shrink-0 ${
                      RANK_COLORS[preset.rank - 1] ?? "text-muted-foreground"
                    }`}
                  >
                    {preset.rank <= 3 ? (
                      <Trophy className="h-4 w-4 inline" />
                    ) : (
                      `#${preset.rank}`
                    )}
                  </span>

                  {/* Name + metadata */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-foreground truncate">
                        {preset.name}
                      </span>
                      <Badge variant="outline" className="text-xs shrink-0">
                        {PAGE_LABELS[preset.page] ?? preset.page}
                      </Badge>
                      {preset.isShared && (
                        <Badge variant="secondary" className="text-xs shrink-0 gap-1">
                          <Share2 className="h-3 w-3" />
                          Shared
                        </Badge>
                      )}
                      {preset.expiresAt && (
                        <Badge
                          variant={new Date(preset.expiresAt) < new Date() ? "destructive" : "outline"}
                          className="text-xs shrink-0 gap-1"
                        >
                          <Clock className="h-3 w-3" />
                          {new Date(preset.expiresAt) < new Date()
                            ? "Expired"
                            : `Exp ${new Date(preset.expiresAt).toLocaleDateString()}`}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      by {preset.ownerName ?? preset.ownerEmail ?? "Unknown"}
                    </p>
                  </div>

                  {/* Use count */}
                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold text-foreground">
                      {preset.useCount}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      use{preset.useCount !== 1 ? "s" : ""}
                      {days > 0 && (
                        <span className="ml-0.5 opacity-60">
                          /{TIME_RANGE_LABELS[days].replace("Last ", "").replace(" Days", "d").replace("All Time", "")}
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Expand toggle */}
                  <span className="shrink-0 text-muted-foreground">
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {/* Heatmap panel */}
                {isExpanded && (
                  <div className="border-t px-6 pb-4 bg-muted/10">
                    <PresetHeatmap presetId={preset.id} days={days} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
