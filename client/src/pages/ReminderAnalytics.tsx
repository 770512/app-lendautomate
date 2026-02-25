import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Bell,
  Bot,
  User,
  Clock,
  TrendingUp,
  ArrowLeft,
  Trophy,
  BarChart2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00Z");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ReminderAnalytics() {
  const { data, isLoading, error } = trpc.esign.getReminderAnalytics.useQuery();

  // Build a full 30-day series filling gaps with 0
  const chartData = useMemo(() => {
    if (!data?.dailyVolume) return [];
    const map = new Map(data.dailyVolume.map((d) => [d.date, d]));
    const result = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const entry = map.get(key);
      result.push({
        date: key,
        label: formatDate(key),
        manual: entry?.manual ?? 0,
        auto: entry?.auto ?? 0,
        total: (entry?.manual ?? 0) + (entry?.auto ?? 0),
      });
    }
    return result;
  }, [data?.dailyVolume]);

  const totalManual = chartData.reduce((s, d) => s + d.manual, 0);
  const totalAuto = chartData.reduce((s, d) => s + d.auto, 0);
  const totalAll = totalManual + totalAuto;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />)}
        </div>
        <div className="h-72 bg-muted rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p>Failed to load analytics. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/esign-queue">
          <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="w-4 h-4" />
            E-Sign Queue
          </Button>
        </Link>
        <div className="h-5 w-px bg-border" />
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-violet-600" />
          <h1 className="text-xl font-semibold text-foreground">Reminder Analytics</h1>
        </div>
        <Badge variant="outline" className="text-xs text-muted-foreground ml-auto">
          Last 30 days
        </Badge>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Total Reminders</p>
                <p className="text-3xl font-bold text-foreground mt-1">{totalAll}</p>
                <p className="text-xs text-muted-foreground mt-1">in the last 30 days</p>
              </div>
              <Bell className="w-8 h-8 text-violet-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Manual</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{totalManual}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {totalAll > 0 ? `${Math.round((totalManual / totalAll) * 100)}% of total` : "—"}
                </p>
              </div>
              <User className="w-8 h-8 text-blue-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Auto-Scheduled</p>
                <p className="text-3xl font-bold text-violet-600 mt-1">{totalAuto}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {totalAll > 0 ? `${Math.round((totalAuto / totalAll) * 100)}% of total` : "—"}
                </p>
              </div>
              <Bot className="w-8 h-8 text-violet-400 opacity-60" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Avg Time-to-Sign */}
      {data?.avgTimeToSignDays !== null && data?.avgTimeToSignDays !== undefined && (
        <Card className="border-emerald-100 bg-emerald-50/40">
          <CardContent className="pt-5">
            <div className="flex items-center gap-4">
              <Clock className="w-9 h-9 text-emerald-500 flex-shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Avg. Time-to-Sign After Reminder</p>
                <p className="text-2xl font-bold text-emerald-700 mt-0.5">
                  {data.avgTimeToSignDays} day{data.avgTimeToSignDays !== 1 ? "s" : ""}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Measured from first reminder sent to envelope completion (last 30 days)
                </p>
              </div>
              <TrendingUp className="w-5 h-5 text-emerald-400 ml-auto" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daily Volume Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-violet-500" />
            Daily Reminder Volume
          </CardTitle>
          <CardDescription className="text-xs">Manual vs. auto-scheduled reminders per day</CardDescription>
        </CardHeader>
        <CardContent>
          {totalAll === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-muted-foreground">
              <Bell className="w-8 h-8 mb-2 opacity-20" />
              <p className="text-sm">No reminders sent in the last 30 days</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid hsl(var(--border))",
                    background: "hsl(var(--card))",
                    color: "hsl(var(--card-foreground))",
                  }}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  formatter={(value) => value === "manual" ? "Manual" : "Auto-scheduled"}
                />
                <Bar dataKey="manual" name="manual" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                <Bar dataKey="auto" name="auto" stackId="a" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Top Envelopes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            Top Envelopes by Reminder Count
          </CardTitle>
          <CardDescription className="text-xs">Envelopes that required the most nudges in the last 30 days</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!data?.topEnvelopes || data.topEnvelopes.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              <Trophy className="w-7 h-7 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No reminder data yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8 text-center">#</TableHead>
                  <TableHead>Envelope Subject</TableHead>
                  <TableHead className="text-right">Reminders</TableHead>
                  <TableHead className="text-right">Last Sent</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topEnvelopes.map((env, idx) => (
                  <TableRow key={env.envelopeId}>
                    <TableCell className="text-center">
                      {idx === 0 ? (
                        <Trophy className="w-4 h-4 text-amber-400 mx-auto" />
                      ) : (
                        <span className="text-xs text-muted-foreground">{idx + 1}</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-sm max-w-xs truncate">
                      {env.subject}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        className={
                          env.reminderCount >= 5
                            ? "bg-red-100 text-red-700 border-red-200"
                            : env.reminderCount >= 3
                              ? "bg-amber-100 text-amber-700 border-amber-200"
                              : "bg-violet-100 text-violet-700 border-violet-200"
                        }
                      >
                        {env.reminderCount}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {env.lastSentAt
                        ? new Date(env.lastSentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Link href="/esign-queue">
                        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-violet-600">
                          View
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
