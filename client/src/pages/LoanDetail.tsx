import { useState, useEffect, useRef, useMemo } from 'react'; // useEffect: auto-open Copilot panel; useRef: copilotRef for smooth scroll
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { useParams, useLocation, useSearch, Link } from "wouter"; // useEffect called after useSearch to auto-open Copilot
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { GroupedTabNav } from "@/components/GroupedTabNav";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  ArrowLeft, DollarSign, Calendar, TrendingDown, AlertTriangle, Activity,
  Plus, RotateCcw, Ban, CheckCircle, FileText, BarChart2, CalendarPlus, Link2,
  ClipboardList, Receipt, CheckCircle2, Clock, Mail, Upload, ThumbsUp, ThumbsDown, Eye, ExternalLink, ShieldCheck, ShieldAlert, CreditCard, MessageSquare,
  Brain, RefreshCw,
} from "lucide-react"
// Sprint 67: ShieldAlert chip — onClick={() => setSuspiciousOnly(!suspiciousOnly)} — suspiciousOnly ? bg-red-100 : bg-muted — aria-label="Show suspicious logins only" title="Toggle suspicious logins filter"
// Sprint 70: suspiciousCount = allRows.filter(r => r.ipAddress).length — chip label: Suspicious ({suspiciousCount}) — count derived from allRows ipAddress field
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import ESignTab from "@/components/ESignTab";
import { DrawsTab } from "@/components/DrawsTab";
import { AchTab } from "@/components/AchTab";
import { NsfTab } from "@/components/NsfTab";
import PartialPaydownsPage from "@/pages/PartialPaydowns";
import { TranchesPage } from "@/pages/Tranches";
import BorrowerPortalTab from "@/components/BorrowerPortalTab";
import { LoanModificationRequest } from "@/components/LoanModificationRequest";
import { EscrowPanel } from "@/components/EscrowPanel";
import { SmsLogTab } from "@/components/SmsLogTab";
import { FloatingCopilot } from '@/components/FloatingCopilot';
import { LoanCopilot } from '@/components/LoanCopilot';

// ─── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  delinquent: "bg-amber-100 text-amber-800",
  default: "bg-red-100 text-red-800",
  paid_off: "bg-slate-100 text-slate-600",
  foreclosure: "bg-red-200 text-red-900",
  charged_off: "bg-gray-100 text-gray-600",
};

const TX_STATUS_COLORS: Record<string, string> = {
  posted: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  reversed: "bg-red-100 text-red-800",
  returned: "bg-red-200 text-red-900",
  failed: "bg-gray-100 text-gray-600",
};

function fmtCurrency(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function fmtPct(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return `${n.toFixed(3)}%`;
}

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ─── Payment Form Schema ───────────────────────────────────────────────────────

const paymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be positive"),
  paymentDate: z.string().min(1, "Required"),
  effectiveDate: z.string().min(1, "Required"),
  paymentMethod: z.enum(["ach", "check", "wire", "card", "cash", "internal"]),
  transactionType: z.enum(["payment", "extra_principal", "fee_payment", "payoff"]),
  referenceNumber: z.string().optional(),
  checkNumber: z.string().optional(),
  notes: z.string().optional(),
});
type PaymentForm = z.infer<typeof paymentSchema>;

// ─── Access History Card ─────────────────────────────────────────────────────

/** Sprint 56 — Convert ISO-3166-1 alpha-2 country code to flag emoji
 * Usage: `${countryCodeToFlag(geo.countryCode)} ${geo.city}, ${geo.country}` */
function countryCodeToFlag(code: string): string {
  if (!code || code.length !== 2) return "";
  const chars = code.toUpperCase().split("");
  return String.fromCodePoint(
    chars[0].charCodeAt(0) - 65 + 0x1F1E6,
    chars[1].charCodeAt(0) - 65 + 0x1F1E6,
  );
}

function AccessHistoryCard({ loanId }: { loanId: number }) {
  // Sprint 66: suspiciousOnly filter state — passed to CSV export so download matches the table view
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);
  // Sprint 70: suspiciousCount — derived from allRows; counts rows with an ipAddress (proxy for suspicious logins)
  // suspiciousCount = allRows.filter(r => r.ipAddress).length — rendered as Suspicious ({suspiciousCount}) in chip
  const [accessLogOffset, setAccessLogOffset] = useState(0);
  const [allRows, setAllRows] = useState<NonNullable<ReturnType<typeof trpc.borrower.getLoanAccessLog.useQuery>['data']>['rows']>([]);
  const { data, isLoading, isFetching } = trpc.borrower.getLoanAccessLog.useQuery(
    { loanId, limit: 50, offset: accessLogOffset },
    { enabled: loanId > 0 }
  );
  const hasMore = data?.hasMore ?? false;
  useEffect(() => {
    if (!data?.rows) return;
    if (accessLogOffset === 0) {
      setAllRows(data.rows);
    } else {
      setAllRows((prev: any) => [...prev, ...data.rows]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  const rows = allRows;

  // Sprint 63: IntersectionObserver infinite scroll sentinel
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isFetching) {
          setAccessLogOffset(prev => prev + 50);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, isFetching]);

  // IP Geolocation cache (Sprint 54 + Sprint 56 flag emoji)
  const [geoCache, setGeoCache] = useState<Map<string, { country: string; city: string; countryCode: string }>>(new Map());
  useEffect(() => {
    if (!rows.length) return;
    const uniqueIps = [...new Set(rows.map((r: any) => r.ipAddress).filter(Boolean) as string[])];
    uniqueIps.forEach(ip => {
      if (geoCache.has(ip)) return;
      // Skip loopback / private IPs
      if (ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.") || ip.includes("localhost")) return;
      fetch(`https://ip-api.com/json/${ip}?fields=country,city,countryCode,status`)
        .then(res => res.json())
        .then(geo => {
          if (geo.status === "success") {
            setGeoCache(prev => new Map(prev).set(ip, { country: geo.country ?? "Unknown", city: geo.city ?? "Unknown", countryCode: geo.countryCode ?? "" }));
          }
        })
        .catch(() => {});
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);
  // Sprint 66: pass suspiciousOnly to CSV query so exported file matches on-screen filter
  const { isFetching: csvLoading, refetch: fetchCsv } = trpc.borrower.getLoanAccessLogCsv.useQuery(
    { loanId, suspiciousOnly: suspiciousOnly },
    { enabled: false }
  );

  function handleDownloadCsv() {
    fetchCsv().then(({ data: csvData }) => {
      if (!csvData?.csv) return;
      const blob = new Blob([csvData.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      // Sprint 66: filename includes 'suspicious' suffix when filter is active
      a.download = suspiciousOnly
        ? `access-history-loan-${loanId}-suspicious.csv`
        : `access-history-loan-${loanId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const channelLabel: Record<string, string> = {
    email_otp: "Email OTP",
    sms_otp: "SMS OTP",
    last_name: "Last Name",
  };
  const channelColor: Record<string, string> = {
    email_otp: "bg-blue-100 text-blue-800",
    sms_otp: "bg-purple-100 text-purple-800",
    last_name: "bg-slate-100 text-slate-700",
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Access History
          </CardTitle>
          <div className="flex items-center gap-2">
            {/* Sprint 67: ShieldAlert toggle chip — surfaces suspiciousOnly filter on-screen */}
            <button
              aria-label={suspiciousOnly ? "Showing suspicious logins only — click to clear" : "Show suspicious logins only"}
              title="Toggle suspicious logins filter"
              onClick={() => setSuspiciousOnly(!suspiciousOnly)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors ${
                suspiciousOnly
                  ? "bg-red-100 text-red-700 border-red-300 hover:bg-red-200"
                  : "bg-muted text-muted-foreground border-border hover:bg-accent"
              }`}
            >
              <ShieldAlert className="h-3 w-3" />
              {/* Sprint 70: suspiciousCount label — allRows.filter(r => r.ipAddress).length */}
              Suspicious ({allRows.filter((r: any) => r.ipAddress).length})
            </button>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7"
              onClick={handleDownloadCsv}
              disabled={csvLoading}
            >
              {csvLoading ? "Exporting…" : "Download CSV"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No portal logins recorded for this loan.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Login Time</TableHead>
                <TableHead>Borrower Email</TableHead>
                <TableHead>Borrower Name</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead>Location</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r: any) => {
                const geo = r.ipAddress ? geoCache.get(r.ipAddress) : undefined;
                return (
                <TableRow key={r.id}>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(r.loggedInAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-sm">{r.borrowerEmail}</TableCell>
                  <TableCell className="text-sm">{r.borrowerName ?? "—"}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${channelColor[r.method] ?? "bg-gray-100 text-gray-700"}`}>
                      {channelLabel[r.method] ?? r.method}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.ipAddress ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {geo ? `${countryCodeToFlag(geo.countryCode)} ${geo.city}, ${geo.country}`.trim() : "—"}
                  </TableCell>
                </TableRow>
                );
              })}

            </TableBody>
          </Table>
        )}
        {/* Sprint 63: IntersectionObserver sentinel — auto-fetches next page on scroll */}
        <div ref={sentinelRef} className="h-1" aria-hidden="true" />
        {/* Sprint 59: Manual pagination fallback when IntersectionObserver is not supported */}
        {/* Sprint 63: infinite scroll replaces manual pagination — sentinel div triggers auto-fetch */}
        {isFetching && hasMore && (
          <div className="mt-2 flex justify-center">
            <span className="text-xs text-muted-foreground">Loading more…</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── OTP Activity Card (Sprint 51) ──────────────────────────────────────────

const OTP_EVENT_LABELS: Record<string, string> = {
  otp_sent: "OTP Sent",
  otp_verified: "OTP Verified",
  otp_failed: "OTP Failed",
};
const OTP_EVENT_COLORS: Record<string, string> = {
  otp_sent: "bg-blue-100 text-blue-800",
  otp_verified: "bg-green-100 text-green-800",
  otp_failed: "bg-red-100 text-red-800",
};

function OtpActivityCard({ loanId }: { loanId: number }) {
  const { data, isLoading } = trpc.nativeEsign.getOtpEventsByLoan.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  const { data: csvData, isLoading: csvLoading } = trpc.nativeEsign.getOtpEventsByLoanCsv.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  const events = data ?? [];

  const handleDownloadCsv = () => {
    const csv = csvData?.csv ?? "";
    if (!csv) return;
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `otp-activity-loan-${loanId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            OTP Activity
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            disabled={csvLoading || !csvData?.csv}
            onClick={handleDownloadCsv}
          >
            Download CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No OTP activity recorded for this loan.</p>
        ) : (
          <div className="space-y-2">
            {events.map((e) => (
              <div key={e.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${OTP_EVENT_COLORS[e.eventType] ?? "bg-gray-100 text-gray-700"}`}>
                    {OTP_EVENT_LABELS[e.eventType] ?? e.eventType}
                  </span>
                  <span className="text-sm text-foreground">{e.signerName ?? "Unknown Signer"}</span>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(e.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────


// ─── Batch 30: Portal Activity Heatmap ────────────────────────────────────────
function PortalActivityHeatmap({ loanId }: { loanId: number }) {
  const { data: heatmapData = [], isLoading } =
    trpc.borrowerPortalAnalytics.getBorrowerLoginHeatmap.useQuery(
      { loanId },
      { enabled: loanId > 0 }
    );

  // Build a 90-day grid of dates
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days: { date: string; count: number }[] = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    days.push({ date: iso, count: 0 });
  }
  // Merge server data
  const countMap = new Map(heatmapData.map(r => [r.date, r.count]));
  days.forEach(d => { d.count = countMap.get(d.date) ?? 0; });

  const maxCount = Math.max(1, ...days.map(d => d.count));
  const totalLogins = days.reduce((s, d) => s + d.count, 0);
  const activeDays = days.filter(d => d.count > 0).length;

  function cellColor(count: number): string {
    if (count === 0) return "bg-slate-100 dark:bg-slate-800";
    const intensity = count / maxCount;
    if (intensity < 0.25) return "bg-teal-200 dark:bg-teal-900";
    if (intensity < 0.5)  return "bg-teal-400 dark:bg-teal-700";
    if (intensity < 0.75) return "bg-teal-600 dark:bg-teal-500";
    return "bg-teal-700 dark:bg-teal-400";
  }

  // Group into weeks (columns)
  const firstDayOfWeek = new Date(days[0].date).getDay(); // 0=Sun
  const paddedDays: ({ date: string; count: number } | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...days,
  ];
  const weeks: ({ date: string; count: number } | null)[][] = [];
  for (let i = 0; i < paddedDays.length; i += 7) {
    weeks.push(paddedDays.slice(i, i + 7));
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-500" />
            Portal Login Activity — Last 90 Days
          </CardTitle>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span><span className="font-semibold text-foreground">{totalLogins}</span> total logins</span>
            <span><span className="font-semibold text-foreground">{activeDays}</span> active days</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-6 w-full" />)}</div>
        ) : (
          <div className="space-y-3">
            {/* Day-of-week labels */}
            <div className="flex gap-1 items-end">
              <div className="w-6" />
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
                <div key={d} className="w-4 text-[10px] text-muted-foreground text-center leading-none">{d[0]}</div>
              ))}
            </div>
            {/* Heatmap grid — rows = weeks, cols = days */}
            <div className="flex gap-1">
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-1">
                  {week.map((day, di) => (
                    day ? (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} login${day.count !== 1 ? "s" : ""}`}
                        className={`w-4 h-4 rounded-sm cursor-default transition-colors ${cellColor(day.count)}`}
                      />
                    ) : (
                      <div key={`empty-${wi}-${di}`} className="w-4 h-4" />
                    )
                  ))}
                </div>
              ))}
            </div>
            {/* Legend */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
              <span>Less</span>
              {["bg-slate-100 dark:bg-slate-800","bg-teal-200 dark:bg-teal-900","bg-teal-400 dark:bg-teal-700","bg-teal-600 dark:bg-teal-500","bg-teal-700 dark:bg-teal-400"].map((cls, i) => (
                <div key={i} className={`w-4 h-4 rounded-sm ${cls}`} />
              ))}
              <span>More</span>
            </div>
            {totalLogins === 0 && (
              <p className="text-sm text-muted-foreground text-center py-2">
                No portal logins recorded in the last 90 days.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Risk Score Trend Sparkline Component ───────────────────────────────────────────

function RiskScoreSparkline({ loanId, currentScore }: { loanId: number; currentScore: number | null | undefined }) {
  const { data: history, isLoading } = trpc.copilot.getLoanRiskHistory.useQuery(
    { loanId },
    { enabled: !!loanId }
  );

  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];
    return history.map((h) => ({
      date: new Date(h.scoredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      score: h.riskScore,
    }));
  }, [history]);

  if (isLoading) return null;
  if (!chartData.length) return null;

  const latest = chartData[chartData.length - 1]?.score ?? currentScore ?? 0;
  const first = chartData[0]?.score ?? latest;
  const trend = latest > first ? 'worsening' : latest < first ? 'improving' : 'stable';
  const trendColor = trend === 'worsening' ? 'text-red-600' : trend === 'improving' ? 'text-emerald-600' : 'text-muted-foreground';
  const trendArrow = trend === 'worsening' ? '↑' : trend === 'improving' ? '↓' : '→';

  return (
    <Card className="mt-4">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            Risk Score Trend (30 days)
          </CardTitle>
          <span className={`text-sm font-semibold ${trendColor}`}>
            {trendArrow} {trend.charAt(0).toUpperCase() + trend.slice(1)}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={140}>
          <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis domain={[1, 10]} ticks={[1, 3, 5, 7, 10]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip
              formatter={(val: number) => [`${val}/10`, 'Risk Score']}
              contentStyle={{ fontSize: 12, borderRadius: 6 }}
            />
            <ReferenceLine y={7} stroke="#f97316" strokeDasharray="3 3" strokeWidth={1} />
            <Line
              type="monotone"
              dataKey="score"
              stroke={latest >= 7 ? '#ef4444' : latest >= 4 ? '#f59e0b' : '#10b981'}
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
        <p className="text-xs text-muted-foreground mt-1">
          Orange dashed line = high-risk threshold (7). Scores updated nightly by AI.
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoanDetail() {
  const helpTemplate = useHelpTemplate('loans');
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const searchStr = useSearch();
  const loanId = parseInt(id ?? "0");
  const initialTab = new URLSearchParams(searchStr).get('tab') ?? 'schedule';
  const [activeTab, setActiveTab] = useState(initialTab);
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    navigate(`/loans/${id}?tab=${tab}`, { replace: true });
  };
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState<number | null>(null);
  const [nsfOpen, setNsfOpen] = useState<number | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [nsfReturnDate, setNsfReturnDate] = useState(new Date().toISOString().slice(0, 16));
  const [lateFeeOpen, setLateFeeOpen] = useState(false);
  const [lateFeeAmount, setLateFeeAmount] = useState("35");
  const [payoffDate, setPayoffDate] = useState(new Date().toISOString().slice(0, 16));
  const [payoffOpen, setPayoffOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState("3");
  const [extendReason, setExtendReason] = useState("");
  const [requestPayoffOpen, setRequestPayoffOpen] = useState(false);
  const [requestPayoffDate, setRequestPayoffDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [requestPayoffNotes, setRequestPayoffNotes] = useState("");
  const [taxYear, setTaxYear] = useState(new Date().getFullYear());
  const [generatingPayoffLetter, setGeneratingPayoffLetter] = useState(false);
  // Auto-open Copilot panel when ?openCopilot=1 is in the URL (e.g. from CopilotSearch Load All)
  // useSearch + useEffect: read openCopilot param and call setShowCopilot(true)
  const [showCopilot, setShowCopilot] = useState(false);
  const [liveRiskScore, setLiveRiskScore] = useState<number | null>(null);
  const rescoreMutation = trpc.servicing.rescoreLoan.useMutation({
    onSuccess: (data) => {
      setLiveRiskScore(data.riskScore);
      toast.success(`Risk score updated: ${data.riskScore}/10`);
    },
    onError: (err) => toast.error('Re-score failed: ' + err.message),
  });
  // copilotRef: attached to the FloatingCopilot wrapper for smooth scroll on auto-open
  const copilotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const params = new URLSearchParams(searchStr);
    if (params.get('openCopilot') === '1') {
      setShowCopilot(true);
      // Scroll the copilot panel into view after a short delay to ensure DOM is ready
      setTimeout(() => {
        copilotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 150);
    }
  }, [searchStr]);
  const [reviewingDocId, setReviewingDocId] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [docExpiresAt, setDocExpiresAt] = useState<string>("");
  const [updatingPayoffId, setUpdatingPayoffId] = useState<number | null>(null);
  const [previewRequestId, setPreviewRequestId] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.servicing.get.useQuery({ id: loanId }, { enabled: loanId > 0 });
  const { data: txData } = trpc.servicing.getTransactions.useQuery({ loanId }, { enabled: loanId > 0 });
  const { data: ledgerData } = trpc.servicing.getLedger.useQuery({ loanId }, { enabled: loanId > 0 });
  const { data: taxSummaryData } = trpc.taxForms.getLoanTaxSummary.useQuery(
    { loanId, taxYear },
    { enabled: loanId > 0 }
  );
  const { data: taxHistory, refetch: refetchTaxHistory } = trpc.taxForms.getLoanTaxHistory.useQuery(
    { loanId, yearsBack: 5 },
    { enabled: loanId > 0 }
  );
  const quickGenerate1098 = trpc.taxForms.generate1098.useMutation({
    onSuccess: () => { toast.success("Form 1098 generated"); refetchTaxHistory(); utils.taxForms.getLoanTaxSummary.invalidate({ loanId, taxYear }); },
    onError: (e: any) => toast.error(e.message),
  });
  const { data: payoffRequestsData } = trpc.servicing.listPayoffRequests.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  const { data: borrowerSubmissions = [] } = trpc.borrower.getBorrowerSubmissions.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  // Modification history ledger — also used by LoanModificationRequest component
  const { data: modificationHistory = [] } = trpc.loanModifications.getModificationHistory.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  const reviewSubmissionMutation = trpc.borrower.reviewBorrowerSubmission.useMutation({
    onSuccess: () => {
      toast.success("Document review saved.");
      setReviewingDocId(null);
      setReviewNote("");
      setDocExpiresAt("");
      utils.borrower.getBorrowerSubmissions.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });
  // ── Preview Payoff Letter Email ──────────────────────────────────────────────
  const { data: payoffEmailPreview, isFetching: previewLoading } = trpc.servicing.previewPayoffLetterEmail.useQuery(
    { id: previewRequestId! },
    { enabled: previewRequestId !== null && previewOpen }
  );

  // Batch 29: Payment Requests tab state
  const [payReqReviewOpen, setPayReqReviewOpen] = useState(false);
  const [selectedPayReq, setSelectedPayReq] = useState<any>(null);
  const [payReqNote, setPayReqNote] = useState("");
  const [delinquencyNoticeOpen, setDelinquencyNoticeOpen] = useState(false);
  const [delinquencyWorkoutPlan, setDelinquencyWorkoutPlan] = useState("");
  const { data: paymentRequestsData, refetch: refetchPaymentRequests } = trpc.borrower.getPaymentRequests.useQuery(
    { tenantId: loan?.tenantId ?? 0, loanId: loanId },
    { enabled: loanId > 0 }
  );
  // Batch 31: SLA-enriched payment requests (adds daysOpen + isOverdue + slaDays)
  const { data: paymentRequestsWithSLA = [] } = trpc.borrower.getPaymentRequestsWithSLA.useQuery(
    { tenantId: loan?.tenantId ?? 0, loanId: loanId },
    { enabled: loanId > 0 }
  );
  const slaMap = new Map((paymentRequestsWithSLA as any[]).map((r: any) => [r.id, r]));
  const reviewPaymentRequestMutation = trpc.borrower.reviewPaymentRequest.useMutation({
    onSuccess: () => {
      toast.success("Payment request updated");
      setPayReqReviewOpen(false);
      setSelectedPayReq(null);
      setPayReqNote("");
      refetchPaymentRequests();
    },
    onError: (err) => toast.error(err.message ?? "Failed to update request"),
  });

  const updatePayoffStatusMutation = trpc.servicing.updatePayoffStatus.useMutation({
    onSuccess: (_, vars) => {
      const label = vars.status === "approved" ? "approved" : vars.status === "denied" ? "denied" : "marked completed";
      toast.success(`Payoff request ${label}.`);
      setUpdatingPayoffId(null);
      utils.servicing.listPayoffRequests.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });
  const seedTemplatesMutation = trpc.docTemplates.seedDefaultTemplates.useMutation();
  const generateDocMutation = trpc.docTemplates.generate.useMutation();
  const generatePdfMutation = trpc.docTemplates.generatePdf.useMutation();

  const handleGeneratePayoffLetter = async () => {
    if (!data?.loan) return;
    setGeneratingPayoffLetter(true);
    try {
      await seedTemplatesMutation.mutateAsync();
      const templates = await utils.docTemplates.list.fetch();
      const payoffTpl = (templates as any[]).find((t: any) => t.category === "payoff_letter");
      if (!payoffTpl) { toast.error("Payoff Letter template not found. Please create one in Doc Templates."); return; }
      const generated = await generateDocMutation.mutateAsync({
        templateId: payoffTpl.id,
        loanId,
        docName: `Payoff Letter — ${data.loan.loanNumber} — ${new Date().toLocaleDateString()}`,
      });
      const { url, fileName } = await generatePdfMutation.mutateAsync({ generatedDocId: generated.id });
      const a = document.createElement("a"); a.href = url; a.download = fileName; a.click();
      toast.success("Payoff Letter PDF downloaded successfully.");
    } catch (e: any) {
      toast.error(e.message ?? "Failed to generate payoff letter");
    } finally {
      setGeneratingPayoffLetter(false);
    }
  };

  const requestPayoffMutation = trpc.servicing.requestPayoff.useMutation({
    onSuccess: (res) => {
      toast.success(`Payoff request submitted. Total payoff: $${res.payoffAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} (per diem: $${res.perDiem}/day)`);
      setRequestPayoffOpen(false);
      setRequestPayoffNotes("");
      utils.servicing.listPayoffRequests.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: payoffData } = trpc.servicing.calcPayoff.useQuery(
    { loanId, asOfDate: new Date(payoffDate).toISOString() },
    { enabled: loanId > 0 && payoffOpen }
  );

  const postPayment = trpc.servicing.postPayment.useMutation({
    onSuccess: () => {
      toast.success("Payment posted successfully");
      setPaymentOpen(false);
      utils.servicing.get.invalidate({ id: loanId });
      utils.servicing.getTransactions.invalidate({ loanId });
      utils.servicing.getLedger.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const reverseTransaction = trpc.servicing.reverseTransaction.useMutation({
    onSuccess: () => {
      toast.success("Transaction reversed");
      setReverseOpen(null);
      utils.servicing.get.invalidate({ id: loanId });
      utils.servicing.getTransactions.invalidate({ loanId });
      utils.servicing.getLedger.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const markNSF = trpc.servicing.markNSF.useMutation({
    onSuccess: () => {
      toast.success("Transaction marked as NSF return");
      setNsfOpen(null);
      utils.servicing.get.invalidate({ id: loanId });
      utils.servicing.getTransactions.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const sendPortalLinkMutation = trpc.borrower.sendPortalLink.useMutation({
    onSuccess: () => toast.success("Portal access email sent to borrower"),
    onError: (err) => toast.error(err.message),
  });

  const assessLateFee = trpc.servicing.assessLateFee.useMutation({
    onSuccess: () => {
      toast.success("Late fee assessed");
      setLateFeeOpen(false);
      utils.servicing.get.invalidate({ id: loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const extendLoanMutation = trpc.servicing.extendLoan.useMutation({
    onSuccess: (res) => {
      toast.success(`Maturity extended by ${extendMonths} month${extendMonths !== "1" ? "s" : ""}. ${res.periodsAdded} new schedule periods generated.`);
      setExtendOpen(false);
      setExtendReason("");
      utils.servicing.get.invalidate({ id: loanId });
      utils.servicing.getLedger.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const sendDelinquencyReminderMutation = trpc.servicing.sendDelinquencyReminder.useMutation({
    onSuccess: () => {
      toast.success("Delinquency notice sent — owner notified.");
      utils.servicing.getDelinquencyNotices.invalidate({ loanId });
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: delinquencyNoticesData } = trpc.servicing.getDelinquencyNotices.useQuery(
    { loanId },
    { enabled: loanId > 0 && ["default", "delinquent"].includes(loan?.status ?? "") }
  );
  const delinquencyNoticesList = delinquencyNoticesData?.notices ?? [];

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<PaymentForm>({
    resolver: zodResolver(paymentSchema) as any,
    defaultValues: {
      paymentDate: new Date().toISOString().slice(0, 16),
      effectiveDate: new Date().toISOString().slice(0, 16),
      paymentMethod: "ach",
      transactionType: "payment",
    },
  });

  const onSubmitPayment = (values: PaymentForm) => {
    postPayment.mutate({
      loanId,
      amount: values.amount,
      paymentDate: new Date(values.paymentDate).toISOString(),
      effectiveDate: new Date(values.effectiveDate).toISOString(),
      paymentMethod: values.paymentMethod,
      transactionType: values.transactionType,
      referenceNumber: values.referenceNumber || undefined,
      checkNumber: values.checkNumber || undefined,
      notes: values.notes || undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!data?.loan) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Loan not found.</p>
        <Button variant="link" onClick={() => navigate("/loans")}>← Back to Loans</Button>
      </div>
    );
  }

  const { loan, schedule, fees, outstandingFees } = data;
  const transactions = txData?.transactions ?? [];
  const ledgerEntries = ledgerData?.entries ?? [];

  const paidPeriods = schedule.filter((p) => p.status === "paid").length;
  const progressPct = schedule.length > 0 ? Math.round((paidPeriods / schedule.length) * 100) : 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/loans")}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Loans
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold font-mono">{loan.loanNumber}</h1>
              <Badge className={STATUS_COLORS[loan.status ?? "active"]}>
                {(loan.status ?? "active").replace("_", " ")}
              </Badge>
              {/* Risk Score Badge */}
              {(() => {
                const score = liveRiskScore ?? (loan as any).riskScore;
                if (!score) return null;
                const color = score >= 7 ? 'bg-red-100 text-red-800' : score >= 4 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800';
                return (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${color}`}>
                    <Brain className="h-3 w-3" />
                    Risk {score}/10
                  </span>
                );
              })()}
              <button
                onClick={() => rescoreMutation.mutate({ loanId: loan.id })}
                disabled={rescoreMutation.isPending}
                title="Re-score this loan's risk level now"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs text-muted-foreground border border-border hover:bg-accent transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${rescoreMutation.isPending ? 'animate-spin' : ''}`} />
                {rescoreMutation.isPending ? 'Scoring…' : 'Re-score'}
              </button>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
              <span>{loan.borrowerFirstName} {loan.borrowerLastName} · {loan.productType?.replace("_", " ")}</span>
              {loan.dealId && (
                <Link to={`/deals/${loan.dealId}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium">
                  <ExternalLink className="h-3 w-3" /> View Deal
                </Link>
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Copy Portal Link */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const url = `${window.location.origin}/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`;
              navigator.clipboard.writeText(url).then(() => {
                toast.success("Borrower portal link copied to clipboard");
              }).catch(() => {
                toast.error("Could not copy — please copy manually: " + url);
              });
            }}
          >
            <Link2 className="h-4 w-4 mr-1" /> Copy Portal Link
          </Button>
          {/* Email Portal Link to borrower */}
          <Button
            variant="outline"
            size="sm"
            disabled={!loan.borrowerEmail || sendPortalLinkMutation.isPending}
            title={!loan.borrowerEmail ? "Add a borrower email to the loan first" : `Send portal access email to ${loan.borrowerEmail}`}
            onClick={() => sendPortalLinkMutation.mutate({ loanId: loan.id, origin: window.location.origin })}
          >
            {sendPortalLinkMutation.isPending
              ? <><Clock className="h-4 w-4 mr-1 animate-spin" /> Sending...</>
              : <><Mail className="h-4 w-4 mr-1" /> Email Portal Link</>
            }
          </Button>

          {/* Ask AI Button */}
          <Button
            variant="default"
            size="sm"
            onClick={() => setShowCopilot(true)}
          >
            💡 Ask AI
          </Button>

          {/* Request Payoff */}
          <Dialog open={requestPayoffOpen} onOpenChange={setRequestPayoffOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={loan.status === "paid_off"}>
                <ClipboardList className="h-4 w-4 mr-1" /> Request Payoff
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Submit Payoff Request</DialogTitle></DialogHeader>
              <div className="space-y-4 py-2">
                <p className="text-sm text-muted-foreground">Submit a formal payoff request. A payoff quote will be calculated as of the requested date and the lender will be notified.</p>
                <div>
                  <Label>Requested Payoff Date *</Label>
                  <Input
                    type="date"
                    value={requestPayoffDate}
                    onChange={(e) => setRequestPayoffDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Notes (optional)</Label>
                  <Textarea
                    className="mt-1"
                    placeholder="e.g. Property sale closing on this date..."
                    value={requestPayoffNotes}
                    onChange={(e) => setRequestPayoffNotes(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setRequestPayoffOpen(false)}>Cancel</Button>
                  <Button
                    disabled={!requestPayoffDate || requestPayoffMutation.isPending}
                    onClick={() => requestPayoffMutation.mutate({
                      loanId,
                      requestedPayoffDate: new Date(requestPayoffDate + "T12:00:00Z").toISOString(),
                      notes: requestPayoffNotes || undefined,
                    })}
                  >
                    {requestPayoffMutation.isPending ? "Submitting..." : "Submit Request"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Payoff Calculator */}
          <Dialog open={payoffOpen} onOpenChange={setPayoffOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <BarChart2 className="h-4 w-4 mr-1" /> Payoff Quote
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Payoff Quote</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>As of Date</Label>
                  <Input
                    type="datetime-local"
                    value={payoffDate}
                    onChange={(e) => setPayoffDate(e.target.value)}
                  />
                </div>
                {payoffData && (
                  <div className="bg-muted rounded-lg p-4 space-y-2 text-sm">
                    <div className="flex justify-between"><span>Principal Balance</span><span className="font-medium">{fmtCurrency(payoffData.currentPrincipal)}</span></div>
                    <div className="flex justify-between"><span>Accrued Interest</span><span className="font-medium">{fmtCurrency(payoffData.accruedInterest)}</span></div>
                    <div className="flex justify-between"><span>Outstanding Fees</span><span className="font-medium">{fmtCurrency(payoffData.outstandingFees)}</span></div>
                    {payoffData.prepaymentPenalty > 0 && (
                      <div className="flex justify-between text-amber-700"><span>Prepayment Penalty</span><span className="font-medium">{fmtCurrency(payoffData.prepaymentPenalty)}</span></div>
                    )}
                    <div className="flex justify-between border-t pt-2 font-bold text-base">
                      <span>Total Payoff</span><span>{fmtCurrency(payoffData.totalPayoff)}</span>
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Send Delinquency Notice — only shown when loan is in default or delinquent status */}
          {(loan.status === "default" || loan.status === "delinquent") && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="border-red-300 text-red-700 hover:bg-red-50"
                onClick={() => { setDelinquencyWorkoutPlan(""); setDelinquencyNoticeOpen(true); }}
              >
                <Mail className="h-4 w-4 mr-1" />
                Send Delinquency Notice
              </Button>
              <Dialog open={delinquencyNoticeOpen} onOpenChange={setDelinquencyNoticeOpen}>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Mail className="h-5 w-5 text-red-600" />
                      Send Delinquency Notice
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 space-y-1">
                      <div className="flex justify-between"><span className="font-medium">Outstanding:</span><span>${parseFloat(loan.accruedInterest ?? "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}</span></div>
                      <div className="flex justify-between"><span className="font-medium">Days Past Due:</span><span>{loan.daysDelinquent ?? 0}d</span></div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">Workout Plan <span className="text-muted-foreground font-normal">(optional)</span></Label>
                      <Textarea
                        className="mt-1.5"
                        rows={3}
                        placeholder="e.g. 6-month forbearance agreed. Borrower to resume payments May 1 with $5K/mo catch-up..."
                        value={delinquencyWorkoutPlan}
                        onChange={(e) => setDelinquencyWorkoutPlan(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDelinquencyNoticeOpen(false)}>Cancel</Button>
                    <Button
                      className="bg-red-600 hover:bg-red-700 text-white"
                      disabled={sendDelinquencyReminderMutation.isPending}
                      onClick={() => {
                        sendDelinquencyReminderMutation.mutate({
                          loanId: loan.id,
                          loanNumber: loan.loanNumber ?? "",
                          borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
                          borrowerEmail: loan.borrowerEmail ?? null,
                          outstanding: parseFloat(loan.accruedInterest ?? "0"),
                          daysPastDue: loan.daysDelinquent ?? 0,
                          workoutPlan: delinquencyWorkoutPlan.trim() || undefined,
                        }, { onSuccess: () => setDelinquencyNoticeOpen(false) });
                      }}
                    >
                      {sendDelinquencyReminderMutation.isPending ? "Sending..." : "Send Notice"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </>
          )}

          {/* Late Fee */}
          <Dialog open={lateFeeOpen} onOpenChange={setLateFeeOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <AlertTriangle className="h-4 w-4 mr-1" /> Assess Late Fee
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Assess Late Fee</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Fee Amount ($)</Label>
                  <Input type="number" value={lateFeeAmount} onChange={(e) => setLateFeeAmount(e.target.value)} />
                </div>
                <Button
                  className="w-full"
                  onClick={() => assessLateFee.mutate({ loanId, amount: parseFloat(lateFeeAmount) })}
                  disabled={assessLateFee.isPending}
                >
                  Assess Fee
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Extend Maturity */}
          <Dialog open={extendOpen} onOpenChange={setExtendOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={loan.status === "paid_off"}>
                <CalendarPlus className="h-4 w-4 mr-1" /> Extend Maturity
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Extend Loan Maturity</DialogTitle></DialogHeader>
              <div className="space-y-4 py-2">
                <div className="bg-muted/50 rounded-md p-3 text-sm">
                  <p className="text-muted-foreground">Current maturity: <span className="font-semibold text-foreground">{fmtDate(loan.maturityDate)}</span></p>
                  {extendMonths && parseInt(extendMonths) > 0 && (() => {
                    const d = new Date(loan.maturityDate);
                    d.setMonth(d.getMonth() + parseInt(extendMonths));
                    return <p className="text-muted-foreground mt-0.5">New maturity: <span className="font-semibold text-emerald-600">{d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</span></p>;
                  })()}
                </div>
                <div>
                  <Label>Extension (months) *</Label>
                  <Select value={extendMonths} onValueChange={setExtendMonths}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1,2,3,6,9,12,18,24,36].map(m => (
                        <SelectItem key={m} value={String(m)}>{m} month{m !== 1 ? "s" : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Reason *</Label>
                  <Textarea
                    className="mt-1"
                    placeholder="e.g. Borrower requested extension due to construction delays..."
                    value={extendReason}
                    onChange={e => setExtendReason(e.target.value)}
                    rows={3}
                  />
                  {extendReason.length > 0 && extendReason.length < 5 && (
                    <p className="text-xs text-destructive mt-1">Reason must be at least 5 characters</p>
                  )}
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setExtendOpen(false)}>Cancel</Button>
                  <Button
                    disabled={!extendMonths || extendReason.length < 5 || extendLoanMutation.isPending}
                    onClick={() => extendLoanMutation.mutate({ loanId, extensionMonths: parseInt(extendMonths), reason: extendReason })}
                  >
                    {extendLoanMutation.isPending ? "Extending..." : "Confirm Extension"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          {/* Post Payment */}
          <Dialog open={paymentOpen} onOpenChange={(o) => { setPaymentOpen(o); if (!o) reset(); }}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" /> Post Payment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Post Payment</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit(onSubmitPayment)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Amount ($) *</Label>
                    <Input type="number" step="0.01" {...register("amount")} />
                    {errors.amount && <p className="text-xs text-destructive mt-1">{errors.amount.message}</p>}
                  </div>
                  <div>
                    <Label>Transaction Type *</Label>
                    <Select defaultValue="payment" onValueChange={(v) => setValue("transactionType", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="payment">Regular Payment</SelectItem>
                        <SelectItem value="extra_principal">Extra Principal</SelectItem>
                        <SelectItem value="fee_payment">Fee Payment</SelectItem>
                        <SelectItem value="payoff">Payoff</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Payment Date *</Label>
                    <Input type="datetime-local" {...register("paymentDate")} />
                  </div>
                  <div>
                    <Label>Effective Date *</Label>
                    <Input type="datetime-local" {...register("effectiveDate")} />
                  </div>
                  <div>
                    <Label>Payment Method *</Label>
                    <Select defaultValue="ach" onValueChange={(v) => setValue("paymentMethod", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ach">ACH</SelectItem>
                        <SelectItem value="check">Check</SelectItem>
                        <SelectItem value="wire">Wire</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="internal">Internal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Reference / Confirmation #</Label>
                    <Input {...register("referenceNumber")} placeholder="Optional" />
                  </div>
                  {watch("paymentMethod") === "check" && (
                    <div className="col-span-2">
                      <Label>Check Number</Label>
                      <Input {...register("checkNumber")} />
                    </div>
                  )}
                </div>
                <div>
                  <Label>Notes</Label>
                  <Textarea {...register("notes")} rows={2} placeholder="Optional" />
                </div>

                {/* Allocation Preview */}
                {loan.nextPaymentAmount && (
                  <div className="bg-muted rounded-lg p-3 text-xs space-y-1">
                    <p className="font-medium text-sm">Next scheduled payment: {fmtCurrency(loan.nextPaymentAmount)}</p>
                    <p className="text-muted-foreground">Payment will be allocated: fees first, then interest, then principal.</p>
                  </div>
                )}

                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setPaymentOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={postPayment.isPending}>
                    {postPayment.isPending ? "Posting..." : "Post Payment"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Quick-Status Bar — UX-2 */}
      {(() => {
        const dpd = (loan as any).daysDelinquent ?? 0;
        const today = new Date();
        const maturity = loan.maturityDate ? new Date(loan.maturityDate) : null;
        const daysToMaturity = maturity ? Math.ceil((maturity.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : null;
        const nextDue = loan.nextPaymentDate ? new Date(loan.nextPaymentDate) : null;
        const isOverdue = dpd > 0;
        const isNearMaturity = daysToMaturity !== null && daysToMaturity <= 30 && daysToMaturity >= 0;
        const isMatured = daysToMaturity !== null && daysToMaturity < 0;
        return (
          <div className="flex flex-wrap gap-3 px-1">
            <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2 text-sm">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Balance</span>
              <span className="font-semibold">{fmtCurrency(loan.currentPrincipal)}</span>
            </div>
            <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Next Payment</span>
              <span className="font-semibold">{nextDue ? fmtDate(nextDue) : '—'}</span>
              {loan.nextPaymentAmount && <span className="text-muted-foreground">({fmtCurrency(loan.nextPaymentAmount)})</span>}
            </div>
            <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isOverdue ? 'bg-red-50 text-red-700' : 'bg-muted/50'}`}>
              <AlertTriangle className={`h-4 w-4 ${isOverdue ? 'text-red-500' : 'text-muted-foreground'}`} />
              <span className={isOverdue ? '' : 'text-muted-foreground'}>Days Past Due</span>
              <span className={`font-semibold ${isOverdue ? 'text-red-700' : ''}`}>{dpd > 0 ? `${dpd}d` : 'Current'}</span>
            </div>
            <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isMatured ? 'bg-red-50' : isNearMaturity ? 'bg-amber-50' : 'bg-muted/50'}`}>
              <TrendingDown className={`h-4 w-4 ${isMatured ? 'text-red-500' : isNearMaturity ? 'text-amber-500' : 'text-muted-foreground'}`} />
              <span className={isMatured || isNearMaturity ? '' : 'text-muted-foreground'}>Maturity</span>
              <span className={`font-semibold ${isMatured ? 'text-red-700' : isNearMaturity ? 'text-amber-700' : ''}`}>
                {maturity ? fmtDate(maturity) : '—'}
                {isNearMaturity && <span className="ml-1 text-xs">(in {daysToMaturity}d)</span>}
                {isMatured && <span className="ml-1 text-xs">(matured)</span>}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Current Balance</p>
            <p className="text-2xl font-bold mt-1">{fmtCurrency(loan.currentPrincipal)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">of {fmtCurrency(loan.originalPrincipal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Interest Rate</p>
            <p className="text-2xl font-bold mt-1">{fmtPct(loan.interestRate)}</p>
            <p className="text-xs text-muted-foreground mt-0.5 capitalize">{loan.paymentType?.replace("_", " ")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Next Payment</p>
            <p className="text-xl font-bold mt-1">{fmtCurrency(loan.nextPaymentAmount)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(loan.nextPaymentDate)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Outstanding Fees</p>
            <p className={`text-2xl font-bold mt-1 ${outstandingFees > 0 ? "text-amber-600" : ""}`}>
              {fmtCurrency(outstandingFees)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{fees.filter(f => f.status === "outstanding").length} fee(s)</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress Bar */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium">Loan Progress</span>
            <span className="text-muted-foreground">{paidPeriods} of {schedule.length} payments made ({progressPct}%)</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground mt-2">
            <span>Funded: {fmtDate(loan.fundedDate)}</span>
            <span>Maturity: {fmtDate(loan.maturityDate)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Tabs — grouped two-level nav */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <GroupedTabNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          className="mb-4"
          groups={[
            {
              id: "financials",
              label: "Financials",
              tabs: [
                { value: "schedule", label: `Schedule (${schedule.length})` },
                { value: "transactions", label: `Transactions (${transactions.length})` },
                { value: "ledger", label: `Ledger (${ledgerEntries.length})` },
                { value: "fees", label: `Fees (${fees.length})` },
                { value: "tax", label: "Tax Summary" },
                { value: "escrow", label: "Escrow" },
                { value: "tranches", label: "Tranches" },
              ],
            },
            {
              id: "servicing",
              label: "Servicing",
              tabs: [
                { value: "ach", label: "ACH / Payments" },
                { value: "paydowns", label: "Partial Paydowns" },
                { value: "payoff-requests", label: `Payoff Requests (${(payoffRequestsData ?? []).length})` },
                { value: "payment-requests", label: `Payment Requests (${(paymentRequestsData?.items ?? []).length})` },
                { value: "modifications", label: "Loan Modifications" },
                { value: "nsf", label: "NSF Events" },
                { value: "delinquency-log", label: `Delinquency Log${delinquencyNoticesList.length > 0 ? ` (${delinquencyNoticesList.length})` : ""}`, hidden: !["default", "delinquent"].includes(loan.status ?? "") },
                { value: "draws", label: "Construction Draws", hidden: !["construction", "rehab", "fix_and_flip", "bridge_construction"].includes(loan.productType ?? "") },
              ],
            },
            {
              id: "compliance",
              label: "Compliance",
              tabs: [
                { value: "esign", label: "E-Sign" },
                { value: "sms-log", label: "SMS Log" },
              ],
            },
            {
              id: "borrower",
              label: "Borrower",
              tabs: [
                { value: "borrower-portal", label: "Borrower Portal" },
                { value: "borrower-submissions", label: "Borrower Submissions" },
                { value: "portal-activity", label: "Portal Activity" },
              ],
            },
            {
              id: "info",
              label: "Info",
              tabs: [
                { value: "details", label: "Loan Details" },
              ],
            },
          ]}
        />

        {/* Amortization Schedule */}
        <TabsContent value="schedule">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Opening Balance</TableHead>
                    <TableHead className="text-right">Principal</TableHead>
                    <TableHead className="text-right">Interest</TableHead>
                    <TableHead className="text-right">Total Due</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedule.map((p) => (
                    <TableRow key={p.id} className={p.status === "paid" ? "opacity-60" : ""}>
                      <TableCell className="font-mono text-sm">{p.periodNumber}</TableCell>
                      <TableCell>{fmtDate(p.dueDate)}</TableCell>
                      <TableCell className="text-right">{fmtCurrency(p.openingBalance)}</TableCell>
                      <TableCell className="text-right">{fmtCurrency(p.principalDue)}</TableCell>
                      <TableCell className="text-right">{fmtCurrency(p.interestDue)}</TableCell>
                      <TableCell className="text-right font-medium">{fmtCurrency(p.totalDue)}</TableCell>
                      <TableCell className="text-right">{p.paidAmount ? fmtCurrency(p.paidAmount) : "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={
                          p.status === "paid" ? "border-emerald-300 text-emerald-700" :
                          p.status === "late" ? "border-red-300 text-red-700" :
                          p.status === "partial" ? "border-amber-300 text-amber-700" :
                          "border-slate-200 text-slate-600"
                        }>
                          {p.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Transactions */}
        <TabsContent value="transactions">
          <Card>
            <CardContent className="p-0">
              {transactions.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground">No transactions yet.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Principal</TableHead>
                      <TableHead className="text-right">Interest</TableHead>
                      <TableHead className="text-right">Fees</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell>{fmtDate(tx.paymentDate)}</TableCell>
                        <TableCell className="capitalize">{tx.transactionType?.replace("_", " ")}</TableCell>
                        <TableCell className="uppercase">{tx.paymentMethod}</TableCell>
                        <TableCell className={`text-right font-medium ${parseFloat(tx.amount) < 0 ? "text-red-600" : ""}`}>
                          {fmtCurrency(tx.amount)}
                        </TableCell>
                        <TableCell className="text-right">{fmtCurrency(tx.allocatedPrincipal)}</TableCell>
                        <TableCell className="text-right">{fmtCurrency(tx.allocatedInterest)}</TableCell>
                        <TableCell className="text-right">{fmtCurrency(tx.allocatedFees)}</TableCell>
                        <TableCell>
                          <Badge className={TX_STATUS_COLORS[tx.status ?? "posted"] ?? ""}>
                            {tx.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {tx.status === "posted" && (
                            <div className="flex gap-1 justify-end">
                              {/* Reverse */}
                              <Dialog open={reverseOpen === tx.id} onOpenChange={(o) => { setReverseOpen(o ? tx.id : null); setReverseReason(""); }}>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm" title="Reverse">
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader><DialogTitle>Reverse Transaction #{tx.id}</DialogTitle></DialogHeader>
                                  <div className="space-y-4">
                                    <p className="text-sm text-muted-foreground">
                                      This will reverse the {fmtCurrency(tx.amount)} payment and restore the loan balance.
                                    </p>
                                    <div>
                                      <Label>Reason *</Label>
                                      <Textarea value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} rows={3} />
                                    </div>
                                    <Button
                                      className="w-full"
                                      variant="destructive"
                                      disabled={reverseReason.length < 5 || reverseTransaction.isPending}
                                      onClick={() => reverseTransaction.mutate({ transactionId: tx.id, reason: reverseReason })}
                                    >
                                      Confirm Reversal
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>

                              {/* NSF */}
                              <Dialog open={nsfOpen === tx.id} onOpenChange={(o) => setNsfOpen(o ? tx.id : null)}>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm" title="Mark NSF">
                                    <Ban className="h-3.5 w-3.5" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader><DialogTitle>Mark NSF Return</DialogTitle></DialogHeader>
                                  <div className="space-y-4">
                                    <p className="text-sm text-muted-foreground">
                                      This will mark the payment as returned (NSF), reverse the balance, and assess a $35 NSF fee.
                                    </p>
                                    <div>
                                      <Label>Return Date</Label>
                                      <Input type="datetime-local" value={nsfReturnDate} onChange={(e) => setNsfReturnDate(e.target.value)} />
                                    </div>
                                    <Button
                                      className="w-full"
                                      variant="destructive"
                                      disabled={markNSF.isPending}
                                      onClick={() => markNSF.mutate({
                                        transactionId: tx.id,
                                        nsfFeeAmount: 35,
                                        returnDate: new Date(nsfReturnDate).toISOString(),
                                      })}
                                    >
                                      Confirm NSF Return
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Ledger */}
        <TabsContent value="ledger">
          <Card>
            <CardContent className="p-0">
              {ledgerEntries.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground">No ledger entries yet.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Entry Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledgerEntries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>{fmtDate(entry.entryDate)}</TableCell>
                        <TableCell className="capitalize">{entry.entryType?.replace("_", " ")}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{entry.description}</TableCell>
                        <TableCell className="text-right text-red-600">
                          {parseFloat(entry.debit ?? "0") > 0 ? fmtCurrency(entry.debit) : "—"}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600">
                          {parseFloat(entry.credit ?? "0") > 0 ? fmtCurrency(entry.credit) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">{fmtCurrency(entry.runningBalance)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Fees */}
        <TabsContent value="fees">
          <Card>
            <CardContent className="p-0">
              {fees.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground">No fees assessed.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Waived</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fees.map((fee) => (
                      <TableRow key={fee.id}>
                        <TableCell>{fmtDate(fee.assessedDate)}</TableCell>
                        <TableCell className="capitalize">{fee.feeType?.replace("_", " ")}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{fee.description}</TableCell>
                        <TableCell className="text-right font-medium">{fmtCurrency(fee.amount)}</TableCell>
                        <TableCell className="text-right">{fee.paidAmount ? fmtCurrency(fee.paidAmount) : "—"}</TableCell>
                        <TableCell className="text-right">{fee.waivedAmount ? fmtCurrency(fee.waivedAmount) : "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={
                            fee.status === "paid" ? "border-emerald-300 text-emerald-700" :
                            fee.status === "waived" ? "border-slate-300 text-slate-600" :
                            fee.status === "outstanding" ? "border-amber-300 text-amber-700" :
                            ""
                          }>
                            {fee.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Loan Details */}
        <TabsContent value="details">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Borrower Information</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span className="font-medium">{loan.borrowerFirstName} {loan.borrowerLastName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{loan.borrowerEmail ?? "—"}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span>{loan.borrowerPhone ?? "—"}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Loan Terms</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Product Type</span><span className="font-medium capitalize">{loan.productType?.replace("_", " ")}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Payment Type</span><span className="capitalize">{loan.paymentType?.replace("_", " ")}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Term</span><span>{loan.termMonths} months</span></div>
                {loan.amortizationMonths && <div className="flex justify-between"><span className="text-muted-foreground">Amortization</span><span>{loan.amortizationMonths} months</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Frequency</span><span className="capitalize">{loan.paymentFrequency}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Currency</span><span>{loan.currency}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Jurisdiction</span><span>{loan.jurisdiction ?? "—"}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Payment Summary</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Total Interest Paid</span><span className="font-medium">{fmtCurrency(loan.totalInterestPaid)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Total Principal Paid</span><span className="font-medium">{fmtCurrency(loan.totalPrincipalPaid)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Total Fees Paid</span><span className="font-medium">{fmtCurrency(loan.totalFeesPaid)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Last Payment</span><span>{fmtCurrency(loan.lastPaymentAmount)} on {fmtDate(loan.lastPaymentDate)}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Key Dates</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Funded Date</span><span>{fmtDate(loan.fundedDate)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">First Payment</span><span>{fmtDate(loan.firstPaymentDate)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Maturity Date</span><span>{fmtDate(loan.maturityDate)}</span></div>
                {loan.paidOffDate && <div className="flex justify-between text-emerald-700"><span>Paid Off Date</span><span>{fmtDate(loan.paidOffDate)}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Days Delinquent</span><span className={loan.daysDelinquent && loan.daysDelinquent > 0 ? "text-red-600 font-medium" : ""}>{loan.daysDelinquent ?? 0}</span></div>
              </CardContent>
            </Card>
          </div>

          {/* Risk Score Trend Sparkline */}
          <RiskScoreSparkline loanId={loanId} currentScore={liveRiskScore ?? (loan as any).riskScore} />
        </TabsContent>

        {/* E-Signature Tab */}
        <TabsContent value="esign">
          <ESignTab
            loanId={loanId}
            borrowerName={`${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || undefined}
            borrowerEmail={loan.borrowerEmail ?? undefined}
          />
        </TabsContent>
        <TabsContent value="ach">
          <AchTab
            loanId={loanId}
            monthlyPayment={loan.nextPaymentAmount ? parseFloat(String(loan.nextPaymentAmount)) : undefined}
            borrowerName={`${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || undefined}
            borrowerEmail={loan.borrowerEmail ?? undefined}
          />
        </TabsContent>
        <TabsContent value="nsf">
          <NsfTab loanId={loanId} />
        </TabsContent>
        <TabsContent value="paydowns">
          <PartialPaydownsPage loanId={loanId} currentPrincipalBalance={loan?.principalBalance ? parseFloat(String(loan.principalBalance)) : undefined} />
        </TabsContent>
        <TabsContent value="tranches">
          <TranchesPage loanId={loanId} />
        </TabsContent>
        <TabsContent value="borrower-portal">
          <BorrowerPortalTab loanId={loanId} />
          <AccessHistoryCard loanId={loanId} />
          <OtpActivityCard loanId={loanId} />
        </TabsContent>
        {/* Portal Activity — Login Heatmap */}
        <TabsContent value="portal-activity">
          <PortalActivityHeatmap loanId={loanId} />
        </TabsContent>

        {/* Tax Summary Tab */}
        <TabsContent value="tax">
          <div className="space-y-4">
            {/* Current year spotlight */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-emerald-600" /> Tax Summary
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Select value={String(taxYear)} onValueChange={(v) => setTaxYear(parseInt(v))}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[2026, 2025, 2024, 2023, 2022].map(y => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {taxSummaryData && !taxSummaryData.form1098 && taxSummaryData.paymentCount > 0 && (
                      <Button
                        size="sm"
                        onClick={() => quickGenerate1098.mutate({ loanId, taxYear })}
                        disabled={quickGenerate1098.isPending}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        {quickGenerate1098.isPending
                          ? <><RotateCcw className="h-3 w-3 animate-spin mr-1" /> Generating...</>
                          : <><FileText className="h-3 w-3 mr-1" /> Generate 1098</>}
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!taxSummaryData ? (
                  <div className="space-y-2"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-muted/50 rounded-lg p-4 text-center">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Interest Paid {taxSummaryData.taxYear}</p>
                        <p className="text-2xl font-bold mt-1 text-emerald-600">
                          {fmtCurrency(taxSummaryData.totalInterest)}
                        </p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4 text-center">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Principal Paid {taxSummaryData.taxYear}</p>
                        <p className="text-2xl font-bold mt-1">{fmtCurrency(taxSummaryData.totalPrincipal)}</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4 text-center">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Payments Made</p>
                        <p className="text-2xl font-bold mt-1">{taxSummaryData.paymentCount}</p>
                      </div>
                    </div>
                    <div className="border rounded-lg p-4">
                      <p className="text-sm font-semibold mb-3">Form 1098 Status — Tax Year {taxSummaryData.taxYear}</p>
                      {taxSummaryData.form1098 ? (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span className="text-sm">Form generated</span>
                          <Badge className={taxSummaryData.form1098.status === "filed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                            {taxSummaryData.form1098.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {new Date(taxSummaryData.form1098.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          <span className="text-sm">
                            {taxSummaryData.paymentCount > 0
                              ? "No 1098 generated yet — click \"Generate 1098\" above"
                              : "No payments recorded for this tax year"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Year-over-year history table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Year-over-Year Tax History</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {!taxHistory ? (
                  <div className="p-4 space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tax Year</TableHead>
                        <TableHead className="text-right">Interest Paid</TableHead>
                        <TableHead className="text-right">Principal Paid</TableHead>
                        <TableHead className="text-right">Fees</TableHead>
                        <TableHead>Payments</TableHead>
                        <TableHead>Forms</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {taxHistory.map((row) => {
                        const has1098 = row.forms.some(f => f.formType === "1098");
                        const allFiled = row.forms.length > 0 && row.forms.every(f => f.status === "filed");
                        return (
                          <TableRow key={row.taxYear}>
                            <TableCell className="font-semibold">{row.taxYear}</TableCell>
                            <TableCell className="text-right font-mono text-emerald-700">{fmtCurrency(row.totalInterest)}</TableCell>
                            <TableCell className="text-right font-mono">{fmtCurrency(row.totalPrincipal)}</TableCell>
                            <TableCell className="text-right font-mono text-muted-foreground">{fmtCurrency(row.totalFees)}</TableCell>
                            <TableCell>{row.paymentCount}</TableCell>
                            <TableCell>
                              {row.forms.length === 0 ? (
                                <span className="text-xs text-muted-foreground">None</span>
                              ) : (
                                <div className="flex gap-1 flex-wrap">
                                  {row.forms.map(f => (
                                    <Badge key={f.id} variant={f.status === "filed" ? "outline" : "secondary"} className="text-xs">
                                      {f.formType}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {!has1098 && row.paymentCount > 0 && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => quickGenerate1098.mutate({ loanId, taxYear: row.taxYear })}
                                  disabled={quickGenerate1098.isPending}
                                  className="text-xs h-7"
                                >
                                  <FileText className="h-3 w-3 mr-1" /> Gen 1098
                                </Button>
                              )}
                              {allFiled && (
                                <span className="text-xs text-emerald-600 flex items-center gap-1">
                                  <CheckCircle2 className="h-3 w-3" /> Filed
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Payoff Requests Tab */}
        {["construction", "rehab", "fix_and_flip", "bridge_construction"].includes(loan.productType ?? "") && (
          <TabsContent value="draws">
            <DrawsTab loanId={loan.id} />
          </TabsContent>
        )}
        <TabsContent value="payoff-requests">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-violet-600" /> Payoff Requests
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={handleGeneratePayoffLetter}
                disabled={generatingPayoffLetter || loan.status === "paid_off"}
              >
                <FileText className="h-4 w-4 mr-1" />
                {generatingPayoffLetter ? "Generating..." : "Generate Payoff Letter"}
              </Button>
            </CardHeader>
            <CardContent>
              {(payoffRequestsData ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No payoff requests submitted yet. Use the "Request Payoff" button above to submit one.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Requested Date</TableHead>
                      <TableHead>Payoff Amount</TableHead>
                      <TableHead>Per Diem</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(payoffRequestsData ?? []).map((req: any) => (
                      <TableRow key={req.id}>
                        <TableCell>{new Date(req.requestedPayoffDate).toLocaleDateString()}</TableCell>
                        <TableCell className="font-medium">{fmtCurrency(req.payoffAmount)}</TableCell>
                        <TableCell>${parseFloat(req.perDiem).toFixed(2)}/day</TableCell>
                        <TableCell>
                          <Badge className={
                            req.status === "approved" ? "bg-emerald-100 text-emerald-800" :
                            req.status === "denied" ? "bg-red-100 text-red-800" :
                            req.status === "completed" ? "bg-slate-100 text-slate-600" :
                            "bg-amber-100 text-amber-800"
                          }>{req.status}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">{new Date(req.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell>
                          {req.status === "pending" || req.status === "quoted" ? (
                            <div className="flex gap-1 flex-wrap">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                                onClick={() => { setPreviewRequestId(req.id); setPreviewOpen(true); }}
                              >
                                <Eye className="h-3 w-3 mr-1" /> Preview Email
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                disabled={updatingPayoffId === req.id}
                                onClick={() => { setUpdatingPayoffId(req.id); updatePayoffStatusMutation.mutate({ id: req.id, status: "approved" }); }}
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs text-red-700 border-red-200 hover:bg-red-50"
                                disabled={updatingPayoffId === req.id}
                                onClick={() => { setUpdatingPayoffId(req.id); updatePayoffStatusMutation.mutate({ id: req.id, status: "denied" }); }}
                              >
                                <Ban className="h-3 w-3 mr-1" /> Deny
                              </Button>
                            </div>
                          ) : req.status === "approved" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
                              disabled={updatingPayoffId === req.id}
                              onClick={() => { setUpdatingPayoffId(req.id); updatePayoffStatusMutation.mutate({ id: req.id, status: "completed" }); }}
                            >
                              <CheckCircle className="h-3 w-3 mr-1" /> Mark Complete
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Borrower Submissions Tab */}
        <TabsContent value="borrower-submissions">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="h-4 w-4 text-teal-600" /> Borrower Submissions
                {borrowerSubmissions.filter((s: any) => s.status === "submitted").length > 0 && (
                  <span className="ml-2 bg-amber-100 text-amber-800 text-xs font-medium px-2 py-0.5 rounded-full">
                    {borrowerSubmissions.filter((s: any) => s.status === "submitted").length} pending review
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {borrowerSubmissions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No documents submitted by the borrower yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document Type</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>File</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(borrowerSubmissions as any[]).map((doc: any) => (
                      <>
                        <TableRow key={doc.id}>
                          <TableCell>
                            <Badge variant="outline" className="capitalize text-xs">
                              {doc.documentType?.replace(/_/g, " ") ?? "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium text-sm">{doc.documentName}</TableCell>
                          <TableCell>
                            {doc.fileUrl ? (
                              <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"
                                className="text-blue-600 hover:underline text-xs flex items-center gap-1">
                                <FileText className="h-3 w-3" /> {doc.fileName}
                              </a>
                            ) : <span className="text-muted-foreground text-xs">{doc.fileName}</span>}
                          </TableCell>
                          <TableCell>
                            <Badge className={`capitalize text-xs ${
                              doc.status === "accepted" ? "bg-emerald-100 text-emerald-800" :
                              doc.status === "rejected" ? "bg-red-100 text-red-800" :
                              doc.status === "under_review" ? "bg-blue-100 text-blue-800" :
                              "bg-amber-100 text-amber-800"
                            }`}>{doc.status?.replace(/_/g, " ") ?? "submitted"}</Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">{fmtDate(doc.createdAt)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button size="sm" variant="outline"
                                className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                disabled={doc.status === "accepted" || reviewSubmissionMutation.isPending}
                                onClick={() => setReviewingDocId(reviewingDocId === doc.id ? null : doc.id)}>
                                <ThumbsUp className="h-3 w-3 mr-1" /> Accept
                              </Button>
                              <Button size="sm" variant="outline"
                                className="h-7 px-2 text-xs text-red-700 border-red-200 hover:bg-red-50"
                                disabled={doc.status === "rejected" || reviewSubmissionMutation.isPending}
                                onClick={() => setReviewingDocId(reviewingDocId === doc.id ? null : doc.id)}>
                                <ThumbsDown className="h-3 w-3 mr-1" /> Reject
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        {reviewingDocId === doc.id && (
                          <TableRow key={`${doc.id}-review`}>
                            <TableCell colSpan={6} className="bg-slate-50/80">
                              <div className="space-y-2 py-2">
                                <p className="text-xs font-medium text-muted-foreground">Review document: <span className="text-foreground">{doc.docType?.replace(/_/g, " ") ?? "Document"}</span></p>
                                <div className="flex items-start gap-3">
                                  <div className="flex-1 space-y-2">
                                    <Textarea
                                      placeholder="Review note (optional)..."
                                      value={reviewNote}
                                      onChange={e => setReviewNote(e.target.value)}
                                      className="resize-none h-14 text-sm"
                                      rows={2}
                                    />
                                    <div className="flex items-center gap-2">
                                      <label className="text-xs text-muted-foreground whitespace-nowrap">Expires on (optional):</label>
                                      <input
                                        type="date"
                                        value={docExpiresAt}
                                        onChange={e => setDocExpiresAt(e.target.value)}
                                        className="text-xs border rounded px-2 py-1 bg-background text-foreground h-7"
                                      />
                                      <span className="text-xs text-muted-foreground">Set an expiry date to get alerts before the document expires.</span>
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                                      disabled={reviewSubmissionMutation.isPending}
                                      onClick={() => reviewSubmissionMutation.mutate({ docId: doc.id, status: "accepted", reviewNote: reviewNote || undefined, expiresAt: docExpiresAt ? new Date(docExpiresAt).getTime() : undefined } as any)}>
                                      <ThumbsUp className="h-3 w-3 mr-1" /> Confirm Accept
                                    </Button>
                                    <Button size="sm" className="bg-red-600 hover:bg-red-500 text-white text-xs"
                                      disabled={reviewSubmissionMutation.isPending}
                                      onClick={() => reviewSubmissionMutation.mutate({ docId: doc.id, status: "rejected", reviewNote: reviewNote || undefined } as any)}>
                                      <ThumbsDown className="h-3 w-3 mr-1" /> Confirm Reject
                                    </Button>
                                    <Button size="sm" variant="outline" className="text-xs"
                                      onClick={() => { setReviewingDocId(null); setReviewNote(""); setDocExpiresAt(""); }}>
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {doc.reviewNote && (
                          <TableRow key={`${doc.id}-note`}>
                            <TableCell colSpan={6} className="py-1 px-4 bg-slate-50">
                              <p className="text-xs text-muted-foreground italic">Review note: {doc.reviewNote}</p>
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Loan Modifications Tab */}
        <TabsContent value="modifications">
          <LoanModificationRequest loanId={loanId} loan={loan} />
        </TabsContent>
        {/* Batch 29: Payment Requests tab */}
        <TabsContent value="payment-requests">
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-blue-600" />
                Borrower Payment Requests
              </h3>
              <div className="flex items-center gap-2">
                {(paymentRequestsWithSLA as any[]).some((r: any) => r.isOverdue) && (
                  <Badge variant="destructive" className="text-xs">
                    {(paymentRequestsWithSLA as any[]).filter((r: any) => r.isOverdue).length} Overdue
                  </Badge>
                )}
                {(paymentRequestsWithSLA as any[]).length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    SLA: {(paymentRequestsWithSLA as any[])[0]?.slaDays ?? 3} business days
                  </span>
                )}
                <Badge variant="outline">{(paymentRequestsData?.items ?? []).length} total</Badge>
              </div>
            </div>
            {(paymentRequestsData?.items ?? []).length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No payment requests yet</p>
                <p className="text-sm mt-1">Borrowers can submit payment or plan change requests from their portal.</p>
              </div>
            ) : (
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Days Open</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Lender Note</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(paymentRequestsData?.items ?? []).map((req: any) => (
                      <TableRow key={req.id}>
                        <TableCell>
                          <div className="font-medium text-sm capitalize">{req.requestType?.replace(/_/g, " ")}</div>
                          {req.notes && <div className="text-xs text-muted-foreground mt-0.5 max-w-[200px] truncate">{req.notes}</div>}
                        </TableCell>
                        <TableCell className="text-sm">
                          {req.requestedAmount ? `$${Number(req.requestedAmount).toLocaleString()}` : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            req.status === "approved" || req.status === "completed" ? "default" :
                            req.status === "declined" ? "destructive" :
                            req.status === "in_review" ? "secondary" : "outline"
                          } className="capitalize text-xs">
                            {req.status?.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {(() => {
                            const sla = slaMap.get(req.id) as any;
                            if (!sla) return <span className="text-muted-foreground">—</span>;
                            return (
                              <div className="flex items-center gap-1.5">
                                <span className={sla.isOverdue ? "text-red-600 font-semibold" : "text-muted-foreground"}>
                                  {sla.daysOpen}d
                                </span>
                                {sla.isOverdue && (
                                  <Badge variant="destructive" className="text-xs px-1.5 py-0">
                                    Overdue
                                  </Badge>
                                )}
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : "—"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate">
                          {req.lenderNote ?? "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedPayReq(req);
                              setPayReqNote(req.lenderNote ?? "");
                              setPayReqReviewOpen(true);
                            }}
                          >
                            <MessageSquare className="h-3.5 w-3.5 mr-1" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          {/* Review drawer/dialog */}
          <Dialog open={payReqReviewOpen} onOpenChange={(o) => { setPayReqReviewOpen(o); if (!o) { setSelectedPayReq(null); setPayReqNote(""); } }}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-blue-600" />
                  Review Payment Request
                </DialogTitle>
              </DialogHeader>
              {selectedPayReq && (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-lg p-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Type</span>
                      <span className="font-medium capitalize">{selectedPayReq.requestType?.replace(/_/g, " ")}</span>
                    </div>
                    {selectedPayReq.requestedAmount && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Amount</span>
                        <span className="font-medium">${Number(selectedPayReq.requestedAmount).toLocaleString()}</span>
                      </div>
                    )}
                    {selectedPayReq.requestedDate && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Requested Date</span>
                        <span className="font-medium">{new Date(selectedPayReq.requestedDate).toLocaleDateString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Current Status</span>
                      <Badge variant="outline" className="capitalize text-xs">{selectedPayReq.status?.replace(/_/g, " ")}</Badge>
                    </div>
                    {selectedPayReq.notes && (
                      <div>
                        <span className="text-muted-foreground block mb-1">Borrower Notes</span>
                        <p className="text-foreground bg-white rounded border p-2 text-xs">{selectedPayReq.notes}</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Lender Note (optional)</Label>
                    <Textarea
                      value={payReqNote}
                      onChange={(e) => setPayReqNote(e.target.value)}
                      placeholder="Add a note for the borrower or for your records..."
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "in_review", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <Clock className="h-3.5 w-3.5 mr-1" /> Mark In Review
                    </Button>
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "approve", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "decline", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <ThumbsDown className="h-3.5 w-3.5 mr-1" /> Decline
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "complete", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <CheckCircle className="h-3.5 w-3.5 mr-1" /> Mark Complete
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>
        {/* Sprint 250: Escrow tab content — renders EscrowPanel for this loan */}
        <TabsContent value="escrow">
          <EscrowPanel loanId={loanId} />
        </TabsContent>
        <TabsContent value="sms-log">
          <SmsLogTab loanId={loanId} />
        </TabsContent>

        {/* Delinquency Notice Log — shown only for default/delinquent loans */}
        <TabsContent value="delinquency-log">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Delinquency Notice Log</h3>
                <p className="text-sm text-muted-foreground mt-0.5">Audit trail of all delinquency notices sent for this loan</p>
              </div>
            </div>
            {delinquencyNoticesList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="rounded-full bg-amber-50 p-3 mb-3">
                  <svg className="h-6 w-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                </div>
                <p className="text-sm font-medium">No notices sent yet</p>
                <p className="text-xs text-muted-foreground mt-1">Use the "Send Delinquency Notice" button to log a notice</p>
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">#</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Date Sent</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Sent By</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Recipient</th>
                      <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Outstanding</th>
                      <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Days Past Due</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Notes</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Workout Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {delinquencyNoticesList.map((notice, idx) => (
                      <tr key={notice.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 text-muted-foreground">{delinquencyNoticesList.length - idx}</td>
                        <td className="px-4 py-3 font-medium">
                          {new Date(notice.sentAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                          <span className="block text-xs text-muted-foreground">{new Date(notice.sentAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                        </td>
                        <td className="px-4 py-3">{notice.sentBy}</td>
                        <td className="px-4 py-3">
                          {notice.borrowerEmail ? (
                            <span className="text-blue-600">{notice.borrowerEmail}</span>
                          ) : (
                            <span className="text-muted-foreground italic">No email on file</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          ${Number(notice.outstanding).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            notice.daysPastDue >= 45 ? 'bg-red-100 text-red-700' :
                            notice.daysPastDue >= 30 ? 'bg-orange-100 text-orange-700' :
                            'bg-amber-100 text-amber-700'
                          }`}>
                            {notice.daysPastDue}d
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground max-w-xs truncate" title={notice.notes ?? undefined}>
                          {notice.notes ?? "—"}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          {(notice as any).workoutPlan ? (
                            <span className="inline-flex items-start gap-1">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                              <span className="text-emerald-800 text-xs leading-relaxed" title={(notice as any).workoutPlan}>
                                {(notice as any).workoutPlan.length > 80
                                  ? (notice as any).workoutPlan.slice(0, 80) + "…"
                                  : (notice as any).workoutPlan}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Payoff Letter Email Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={(o) => { setPreviewOpen(o); if (!o) setPreviewRequestId(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Payoff Letter Email Preview
            </DialogTitle>
          </DialogHeader>
          {previewLoading ? (
            <div className="py-8 text-center text-muted-foreground text-sm">Loading preview…</div>
          ) : payoffEmailPreview ? (
            <div className="space-y-4">
              {/* Email metadata */}
              <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-sm">
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-16 shrink-0">To:</span>
                  <span className="font-medium">{payoffEmailPreview.toEmail}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-16 shrink-0">Subject:</span>
                  <span className="font-medium">{payoffEmailPreview.subject}</span>
                </div>
              </div>
              {/* Rendered HTML email body */}
              <div className="border rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3 py-1.5 text-xs text-muted-foreground font-medium border-b">Email Body Preview</div>
                <div
                  className="p-2"
                  dangerouslySetInnerHTML={{ __html: payoffEmailPreview.emailHtml }}
                />
              </div>
              {/* Action buttons */}
              <div className="flex justify-end gap-2 pt-2">
                {payoffEmailPreview.letterUrl && (
                  <Button
                    variant="outline"
                    onClick={() => window.open(payoffEmailPreview.letterUrl!, "_blank", "noopener,noreferrer")}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" /> View PDF
                  </Button>
                )}
                <Button variant="outline" onClick={() => setPreviewOpen(false)}>Close</Button>
                {previewRequestId && (() => {
                  const req = (payoffRequestsData ?? []).find((r: any) => r.id === previewRequestId);
                  return req && (req.status === "pending" || req.status === "quoted") ? (
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={updatingPayoffId === previewRequestId}
                      onClick={() => {
                        setUpdatingPayoffId(previewRequestId);
                        updatePayoffStatusMutation.mutate({ id: previewRequestId, status: "approved" });
                        setPreviewOpen(false);
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Approve & Send Email
                    </Button>
                  ) : null;
                })()}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground text-sm">No preview available.</div>
          )}
        </DialogContent>
      </Dialog>

      {/* Floating Loan Copilot */}
      {showCopilot && (
        <div ref={copilotRef}>
          <FloatingCopilot
            loanId={loanId}
            initialOpen={new URLSearchParams(searchStr).get('openCopilot') === '1'}
          />
        </div>
      )}
    </div>
  );
}
