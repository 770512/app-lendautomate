import { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, MessageSquare, FileText, Activity, TrendingUp, TrendingDown,
  RefreshCw, Download, AlertCircle, CheckCircle2, Clock, BarChart2, Mail, Send, Calendar,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, Legend,
} from "recharts";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

function StatCard({
  label, value, sub, icon, trend, trendLabel,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  trend?: "up" | "down" | "neutral";
  trendLabel?: string;
}) {
  return (
    <Card className="bg-slate-800/60 border-slate-700">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-slate-400 text-xs mb-1">{label}</p>
            <p className="text-2xl font-bold text-white">{value}</p>
            {sub && <p className="text-slate-500 text-xs mt-0.5">{sub}</p>}
            {trendLabel && (
              <div className={`flex items-center gap-1 mt-1 text-xs ${trend === "up" ? "text-emerald-400" : trend === "down" ? "text-red-400" : "text-slate-400"}`}>
                {trend === "up" ? <TrendingUp className="h-3 w-3" /> : trend === "down" ? <TrendingDown className="h-3 w-3" /> : null}
                {trendLabel}
              </div>
            )}
          </div>
          <div className="shrink-0 p-2 rounded-lg bg-slate-700/60">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function BorrowerPortalAnalytics() {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");
  const { user } = useAuth();

  const { data: summary, isLoading: summaryLoading, refetch: refetchSummary } =
    (trpc as any).borrowerPortalAnalytics.getSummary.useQuery({ range });

  const { data: loginTrend = [], isLoading: loginLoading } =
    (trpc as any).borrowerPortalAnalytics.getLoginTrend.useQuery({ range });

  const { data: ticketTrend = [], isLoading: ticketLoading } =
    (trpc as any).borrowerPortalAnalytics.getTicketTrend.useQuery({ range });

  const { data: docSubmissionRate = [], isLoading: docLoading } =
    (trpc as any).borrowerPortalAnalytics.getDocSubmissionRate.useQuery({ range });

  const { data: activityHeatmap = [], isLoading: heatmapLoading } =
    (trpc as any).borrowerPortalAnalytics.getActivityHeatmap.useQuery({ range });

  const { data: darkBorrowers = [], isLoading: darkLoading } =
    (trpc as any).borrowerPortalAnalytics.getDarkBorrowers.useQuery({ range });

  const isLoading = summaryLoading || loginLoading || ticketLoading || docLoading || heatmapLoading || darkLoading;
  const { data: reEngData, isLoading: reEngLoading } =
    (trpc as any).borrowerPortalAnalytics.getReEngagementHistory.useQuery({ range });
  const reEngagementHistory = reEngData?.rows ?? [];
  const conversionRate7d = reEngData?.conversionRate7d ?? 0;
  const converted7d = reEngData?.converted7d ?? 0;
  const [sendingReEngagement, setSendingReEngagement] = useState<number | null>(null);
  const sendReEngagementMutation = trpc.borrower.sendReEngagementEmail.useMutation({
    onSuccess: () => {
      setSendingReEngagement(null);
      // toast is imported via sonner in some files; use alert as fallback
      alert("Re-engagement email sent successfully.");
    },
    onError: (err: any) => {
      setSendingReEngagement(null);
      alert(err?.message ?? "Failed to send email.");
    },
  });

  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);
  const bulkReEngageMutation = trpc.borrower.bulkReEngageBorrowers.useMutation({
    onSuccess: (result: any) => {
      setBulkSending(false);
      setShowBulkConfirm(false);
      alert(`Bulk re-engagement complete: ${result.sent} sent, ${result.failed} failed.`);
    },
    onError: (err: any) => {
      setBulkSending(false);
      alert(err?.message ?? "Bulk re-engagement failed.");
    },
  });
  // ── Batch 35: WebSocket listener for real-time campaign dispatch updates ───
  const socketRef = useRef<Socket | null>(null);
  const utils = trpc.useUtils();
  useEffect(() => {
    if (!user) return;
    const socket = io(window.location.origin, { transports: ["websocket", "polling"] });
    socketRef.current = socket;
    socket.on("connect", () => {
      socket.emit("subscribe:notifications", { types: ["campaign:dispatched"] });
    });
    socket.on("notification:new", (payload: { type: string }) => {
      if (payload.type === "campaign:dispatched") {
        utils.borrower.getScheduledCampaigns.invalidate();
      }
    });
  if (isLoading) return <PageSkeleton variant="cards" />;
    return () => { socket.disconnect(); socketRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ── Batch 34: Scheduled campaigns list ─────────────────────────────────────
  const { data: scheduledCampaigns = [], isLoading: campaignsLoading, refetch: refetchCampaigns } =
    trpc.borrower.getScheduledCampaigns.useQuery();
  const cancelCampaignMutation = trpc.borrower.cancelScheduledCampaign.useMutation({
    onSuccess: () => {
      utils.borrower.getScheduledCampaigns.invalidate();
    },
    onError: (err: any) => alert(err?.message ?? "Failed to cancel campaign."),
  });
  // ── Batch 33: Campaign scheduler ────────────────────────────────────────────
  const [showScheduler, setShowScheduler] = useState(false);
  const [scheduledFor, setScheduledFor] = useState("");
  const [schedulerNote, setSchedulerNote] = useState("");
  const scheduleCampaignMutation = trpc.borrower.scheduleReEngagementCampaign.useMutation({
    onSuccess: () => {
      setShowScheduler(false);
      setScheduledFor("");
      setSchedulerNote("");
      utils.borrower.getScheduledCampaigns.invalidate();
      alert("Campaign scheduled successfully!");
    },
    onError: (err: any) => alert(err?.message ?? "Failed to schedule campaign."),
  });
  const handleScheduleCampaign = () => {
    if (!user?.tenantId || !scheduledFor) return;
    const scheduledForMs = new Date(scheduledFor).getTime();
    if (isNaN(scheduledForMs) || scheduledForMs <= Date.now()) {
      alert("Please select a future date and time.");
      return;
    }
    scheduleCampaignMutation.mutate({
      tenantId: user.tenantId,
      scheduledForMs,
      rangeDays: range === "7d" ? 7 : range === "30d" ? 30 : 90,
      note: schedulerNote || undefined,
    });
  };
  const handleBulkReEngage = () => {
    if (!user?.tenantId) return;
    const borrowers = (darkBorrowers as any[]).map((b: any) => ({
      loanId:        b.loanId,
      borrowerEmail: b.borrowerEmail,
      borrowerName:  b.borrowerName ?? undefined,
    }));
    if (borrowers.length === 0) return;
    setBulkSending(true);
    bulkReEngageMutation.mutate({ tenantId: user.tenantId, borrowers });
  };
  const handleExport = () => {
    const rows = [
      ["Metric", "Value"],
      ["Total Active Borrowers", summary?.totalActiveBorrowers ?? 0],
      ["Logins (period)", summary?.totalLogins ?? 0],
      ["Support Tickets (period)", summary?.openTickets ?? 0],
      ["Docs Submitted (period)", summary?.totalDocsSubmitted ?? 0],
      ["Dark Borrowers (no login)", summary?.darkBorrowers ?? 0],
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `borrower-portal-analytics-${range}.csv`;
    a.click();
  };

  const DAYS_MAP: Record<string, string> = { "0": "Sun", "1": "Mon", "2": "Tue", "3": "Wed", "4": "Thu", "5": "Fri", "6": "Sat" };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart2 className="h-6 w-6 text-teal-400" /> Borrower Portal Analytics
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-slate-400 text-sm mt-0.5">Engagement metrics across all active borrower portal sessions</p>
        </div>
        <div className="flex items-center gap-2">
          {(["7d", "30d", "90d"] as const).map(r => (
            <Button
              key={r}
              size="sm"
              variant={range === r ? "default" : "outline"}
              className={range === r ? "bg-teal-600 hover:bg-teal-700 text-white" : "border-slate-600 text-slate-300 hover:bg-slate-700"}
              onClick={() => setRange(r)}
            >
              {r === "7d" ? "7 days" : r === "30d" ? "30 days" : "90 days"}
            </Button>
          ))}
          <Button size="sm" variant="outline" className="border-slate-600 text-slate-300 hover:bg-slate-700 gap-1.5" onClick={() => refetchSummary()}>
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
          <Button size="sm" variant="outline" className="border-slate-600 text-slate-300 hover:bg-slate-700 gap-1.5" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
        </div>
      </div>

      {/* Summary stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label="Active Borrowers"
          value={summary?.totalActiveBorrowers ?? "—"}
          icon={<Users className="h-4 w-4 text-teal-400" />}
          sub="with portal access"
        />
        <StatCard
          label="Logins"
          value={summary?.totalLogins ?? "—"}
          icon={<Activity className="h-4 w-4 text-blue-400" />}
          sub={`last ${range}`}
        />
        <StatCard
          label="Avg Logins / Borrower"
          value={summary?.avgLoginsPerBorrower != null ? Number(summary.avgLoginsPerBorrower).toFixed(1) : "—"}
          icon={<TrendingUp className="h-4 w-4 text-purple-400" />}
          sub={`last ${range}`}
        />
        <StatCard
          label="Support Tickets"
          value={summary?.openTickets ?? "—"}
          icon={<MessageSquare className="h-4 w-4 text-amber-400" />}
          sub={`last ${range}`}
        />
        <StatCard
          label="Docs Submitted"
          value={summary?.totalDocsSubmitted ?? "—"}
          icon={<FileText className="h-4 w-4 text-emerald-400" />}
          sub={`last ${range}`}
        />
        <StatCard
          label="Dark Borrowers"
          value={summary?.darkBorrowers ?? "—"}
          icon={<AlertCircle className="h-4 w-4 text-red-400" />}
          sub="no login in period"
          trend={summary?.darkBorrowers && summary.darkBorrowers > 0 ? "down" : "neutral"}
          trendLabel={summary?.darkBorrowers ? `${summary.darkBorrowers} inactive` : undefined}
        />
      </div>

      {/* Login frequency trend + Ticket trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-400" /> Login Frequency
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loginLoading ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : (loginTrend as any[]).length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No login data for this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={loginTrend as any[]} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} labelStyle={{ color: "#e2e8f0" }} />
                  <Line type="monotone" dataKey="logins" stroke="#3b82f6" strokeWidth={2} dot={false} name="Logins" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-amber-400" /> Support Ticket Volume
            </CardTitle>
          </CardHeader>
          <CardContent>
            {ticketLoading ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : (ticketTrend as any[]).length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No ticket data for this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ticketTrend as any[]} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="week" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} labelStyle={{ color: "#e2e8f0" }} />
                  <Bar dataKey="tickets" name="Tickets" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Doc submission rate + Activity heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-400" /> Document Submission Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            {docLoading ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : (docSubmissionRate as any[]).length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No document data for this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={docSubmissionRate as any[]} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="week" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} labelStyle={{ color: "#e2e8f0" }} />
                  <Bar dataKey="submitted" name="Submitted" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                  <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Activity heatmap by day-of-week */}
        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-purple-400" /> Activity Heatmap (by Day)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {heatmapLoading ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : (activityHeatmap as any[]).length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No activity data for this period.</div>
            ) : (
              <div className="flex gap-2 items-end justify-around pt-4 pb-2">
                {(activityHeatmap as any[]).map((d: any) => {
                  const max = Math.max(...(activityHeatmap as any[]).map((x: any) => x.count), 1);
                  const pct = Math.round((d.count / max) * 100);
                  const opacity = 0.15 + (pct / 100) * 0.85;
                  return (
                    <div key={d.dayOfWeek} className="flex flex-col items-center gap-1.5 flex-1">
                      <span className="text-xs text-slate-400">{d.count}</span>
                      <div
                        className="w-full rounded-t-sm"
                        style={{
                          height: `${Math.max(8, pct * 1.4)}px`,
                          background: `rgba(139, 92, 246, ${opacity})`,
                          border: "1px solid rgba(139, 92, 246, 0.4)",
                        }}
                      />
                      <span className="text-xs text-slate-500">{DAYS_MAP[String(d.dayOfWeek)] ?? d.dayOfWeek}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dark borrowers table */}
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" /> Dark Borrowers
              <Badge className="bg-red-500/20 text-red-300 border-red-500/30 text-xs border ml-1">
                {(darkBorrowers as any[]).length}
              </Badge>
            </CardTitle>
            <p className="text-slate-400 text-xs">Borrowers with portal access who have not logged in during the selected period</p>
          </div>
          {(darkBorrowers as any[]).length > 0 && (
            <div className="flex items-center gap-2">
              {!showBulkConfirm ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-blue-500/40 text-blue-300 hover:bg-blue-500/10 text-xs"
                    onClick={() => setShowScheduler(!showScheduler)}
                  >
                    <Calendar className="h-3 w-3 mr-1" />Schedule
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-500/40 text-red-300 hover:bg-red-500/10 text-xs"
                    onClick={() => setShowBulkConfirm(true)}
                  >
                    <Send className="h-3 w-3 mr-1" />Re-engage All ({(darkBorrowers as any[]).length})
                  </Button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-xs">Send to all {(darkBorrowers as any[]).length} dark borrowers?</span>
                  <Button
                    size="sm"
                    className="bg-red-600 hover:bg-red-700 text-white text-xs"
                    onClick={handleBulkReEngage}
                    disabled={bulkSending}
                  >
                    {bulkSending ? "Sending…" : "Confirm"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs"
                    onClick={() => setShowBulkConfirm(false)}
                    disabled={bulkSending}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardHeader>
        {/* Batch 33: Inline campaign scheduler panel */}
        {showScheduler && (
          <div className="mx-4 mb-4 p-4 bg-slate-800/80 border border-blue-500/30 rounded-lg space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="h-4 w-4 text-blue-400" />
              <span className="text-sm font-medium text-slate-200">Schedule Re-engagement Campaign</span>
            </div>
            <p className="text-xs text-slate-400">Choose a future date and time to automatically send re-engagement emails to all dark borrowers in the current range.</p>
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">Send at</label>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={e => setScheduledFor(e.target.value)}
                  min={new Date(Date.now() + 5 * 60 * 1000).toISOString().slice(0, 16)}
                  className="bg-slate-700 border border-slate-600 text-slate-200 text-xs rounded px-2 py-1.5 focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                <label className="text-xs text-slate-400">Note (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Q2 re-engagement push"
                  value={schedulerNote}
                  onChange={e => setSchedulerNote(e.target.value)}
                  className="bg-slate-700 border border-slate-600 text-slate-200 text-xs rounded px-2 py-1.5 focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                  onClick={handleScheduleCampaign}
                  disabled={scheduleCampaignMutation.isPending || !scheduledFor}
                >
                  {scheduleCampaignMutation.isPending ? "Scheduling…" : "Schedule Campaign"}
                </Button>
                <Button size="sm" variant="outline" className="text-xs" onClick={() => setShowScheduler(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
        <CardContent>
          {darkLoading ? (
            <div className="py-8 text-center text-slate-500 text-sm">Loading…</div>
          ) : (darkBorrowers as any[]).length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
              <p className="text-slate-400 text-sm">All borrowers have been active in this period.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left text-slate-400 font-medium py-2 pr-4">Borrower</th>
                    <th className="text-left text-slate-400 font-medium py-2 pr-4">Email</th>
                    <th className="text-left text-slate-400 font-medium py-2 pr-4">Loan #</th>
                    <th className="text-left text-slate-400 font-medium py-2 pr-4">Last Login</th>
                    <th className="text-left text-slate-400 font-medium py-2">Days Inactive</th>
                    <th className="text-right text-slate-400 font-medium py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(darkBorrowers as any[]).map((b: any) => (
                    <tr key={b.loanId} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                      <td className="py-2 pr-4 text-white font-medium">{b.borrowerName}</td>
                      <td className="py-2 pr-4 text-slate-300">{b.email ?? "—"}</td>
                      <td className="py-2 pr-4 text-slate-300">{b.loanNumber ?? "—"}</td>
                      <td className="py-2 pr-4 text-slate-400">
                        {b.lastLogin ? new Date(b.lastLogin).toLocaleDateString() : <span className="text-red-400">Never</span>}
                      </td>
                      <td className="py-2">
                        <Badge className={`text-xs border ${b.daysInactive > 60 ? "bg-red-500/20 text-red-300 border-red-500/30" : b.daysInactive > 30 ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-slate-500/20 text-slate-300 border-slate-500/30"}`}>
                          {b.daysInactive != null ? `${b.daysInactive}d` : "Never logged in"}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        {b.email ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white h-7 text-xs"
                            disabled={sendingReEngagement === b.loanId || !b.email}
                            onClick={() => {
                              setSendingReEngagement(b.loanId);
                              sendReEngagementMutation.mutate({
                                tenantId: summary?.tenantId ?? 0,
                                loanId: b.loanId,
                                borrowerEmail: b.email,
                                borrowerName: b.borrowerName,
                                portalUrl: `${window.location.origin}/borrower/login`,
                              });
                            }}
                          >
                            {sendingReEngagement === b.loanId ? (
                              <><RefreshCw className="h-3 w-3 mr-1 animate-spin" />Sending…</>
                            ) : (
                              <><Send className="h-3 w-3 mr-1" />Re-engage</>
                            )}
                          </Button>
                        ) : (
                          <span className="text-slate-600 text-xs">No email</span>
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

      {/* ── Re-engagement Campaign History ────────────────────────────────────── */}
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Mail className="h-4 w-4 text-teal-400" /> Re-engagement Campaign History
            </CardTitle>
            <Badge variant="outline" className="border-slate-600 text-slate-400 text-xs">
              {reEngData?.totalSent ?? 0} emails sent
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {!reEngLoading && reEngagementHistory.length > 0 && (
            <div className="flex items-center gap-6 mb-4 px-1 py-2 bg-slate-700/30 rounded-lg">
              <div className="text-center">
                <div className="text-2xl font-bold text-teal-400">{conversionRate7d}%</div>
                <div className="text-xs text-slate-400">7-day conversion rate</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-white">{converted7d}</div>
                <div className="text-xs text-slate-400">logged in within 7 days</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-slate-300">{reEngData?.totalSent ?? 0}</div>
                <div className="text-xs text-slate-400">total sent</div>
              </div>
            </div>
          )}
          {reEngLoading ? (
            <div className="py-8 text-center text-slate-500 text-sm">Loading…</div>
          ) : reEngagementHistory.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-sm">
              No re-engagement emails sent in this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Borrower</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Loan</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Sent At</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Delivered</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Logged In After?</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">First Login</th>
                  </tr>
                </thead>
                <tbody>
                  {reEngagementHistory.map((row: any) => (
                    <tr key={row.id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                      <td className="py-2 px-3">
                        <div className="text-white font-medium">{row.borrowerName || "—"}</div>
                        <div className="text-slate-400 text-xs">{row.borrowerEmail}</div>
                      </td>
                      <td className="py-2 px-3 text-slate-300">{row.loanNumber ?? `#${row.loanId}`}</td>
                      <td className="py-2 px-3 text-slate-400 text-xs">
                        {new Date(row.sentAt).toLocaleString()}
                      </td>
                      <td className="py-2 px-3">
                        {row.emailDelivered ? (
                          <Badge className="bg-emerald-900/40 text-emerald-400 border-emerald-800 text-xs">Delivered</Badge>
                        ) : (
                          <Badge className="bg-slate-700 text-slate-400 border-slate-600 text-xs">Pending</Badge>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        {row.loggedInAfter ? (
                          <span className="flex items-center gap-1 text-emerald-400 text-xs font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-500 text-xs">
                            <Clock className="h-3.5 w-3.5" /> Not yet
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-400 text-xs">
                        {row.firstLoginAfterSend
                          ? new Date(row.firstLoginAfterSend).toLocaleString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Batch 34: Scheduled Campaigns Management ──────────────────────────────────── */}
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-400" /> Scheduled Campaigns
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-slate-600 text-slate-400 text-xs">
                {(scheduledCampaigns as any[]).filter((c: any) => c.status === "pending").length} pending
              </Badge>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-slate-600 text-slate-300 hover:bg-slate-700"
                onClick={() => refetchCampaigns()}
              >
                <RefreshCw className="h-3 w-3 mr-1" /> Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {campaignsLoading ? (
            <div className="py-8 text-center text-slate-500 text-sm">Loading…</div>
          ) : (scheduledCampaigns as any[]).length === 0 ? (
            <div className="py-8 text-center">
              <Calendar className="h-8 w-8 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-400 text-sm">No scheduled campaigns yet.</p>
              <p className="text-slate-500 text-xs mt-1">Use the “Schedule Campaign” button above to queue a future re-engagement send.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Scheduled For</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Range</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Recipients</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Status</th>
                    <th className="text-left py-2 px-3 text-slate-400 font-medium">Created</th>
                    <th className="text-right py-2 px-3 text-slate-400 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(scheduledCampaigns as any[]).map((c: any) => (
                    <tr key={c.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                      <td className="py-2 px-3">
                        <div className="text-white font-medium text-xs">
                          {new Date(c.scheduledForMs).toLocaleString()}
                        </div>
                        {c.status === "pending" && c.scheduledForMs > Date.now() && (
                          <div className="text-slate-500 text-xs">
                            in {Math.ceil((c.scheduledForMs - Date.now()) / 3600000)}h
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-300 text-xs">{c.rangeDays}d inactive</td>
                      <td className="py-2 px-3">
                        <span className="text-slate-300 text-xs">
                          {c.status === "sent" ? `${c.sentCount} / ${c.totalRecipients}` : c.totalRecipients || "—"}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        {c.status === "pending" ? (
                          <Badge className="bg-blue-900/40 text-blue-300 border-blue-800 text-xs">Pending</Badge>
                        ) : c.status === "sent" ? (
                          <Badge className="bg-emerald-900/40 text-emerald-400 border-emerald-800 text-xs">Sent</Badge>
                        ) : (
                          <Badge className="bg-slate-700 text-slate-400 border-slate-600 text-xs">Cancelled</Badge>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-400 text-xs">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {c.status === "pending" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs border-red-500/40 text-red-300 hover:bg-red-500/10"
                            disabled={cancelCampaignMutation.isPending}
                            onClick={() => {
                              if (confirm("Cancel this scheduled campaign?")) {
                                cancelCampaignMutation.mutate({ campaignId: c.id });
                              }
                            }}
                          >
                            Cancel
                          </Button>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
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
    </div>
  );
}
