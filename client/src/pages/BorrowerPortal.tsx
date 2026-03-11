import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Building2, LogOut, DollarSign, Calendar, TrendingDown, CheckCircle, Clock,
  FileText, MessageSquare, Bell, Upload, AlertCircle, ChevronRight, Send,
  Download, RefreshCw, Home, CreditCard, X, HelpCircle, Zap,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Bar, BarChart, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { toast } from "sonner";

function fmtCurrency(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}
function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function fmtPct(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return `${n.toFixed(3)}%`;
}

const SCHEDULE_STATUS_COLORS: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-800",
  partial: "bg-amber-100 text-amber-800",
  upcoming: "bg-slate-100 text-slate-700",
  due: "bg-blue-100 text-blue-800",
  late: "bg-orange-100 text-orange-800",
  missed: "bg-red-100 text-red-800",
};
const TX_STATUS_COLORS: Record<string, string> = {
  posted: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  reversed: "bg-red-100 text-red-800",
  returned: "bg-red-200 text-red-900",
  voided: "bg-gray-100 text-gray-600",
};
const DOC_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  uploaded: "bg-blue-100 text-blue-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  waived: "bg-gray-100 text-gray-600",
};

export default function BorrowerPortal() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [, navigate] = useLocation();
  const token = sessionStorage.getItem("borrower_token") ?? localStorage.getItem("borrower_token") ?? "";
  const [activeTab, setActiveTab] = useState("overview");
  const [msgBody, setMsgBody] = useState("");
  const [msgSubject, setMsgSubject] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUploadReqId, setPendingUploadReqId] = useState<number | null>(null);
  const [payoffRequested, setPayoffRequested] = useState(false);

  if (!token) {
    navigate("/borrower/login");
    return null;
  }

  const utils = trpc.useUtils();
  const { data: loan, isLoading: loanLoading, error: loanError } = trpc.borrower.getLoanSummary.useQuery(
    { token },
    { retry: false }
  );
  useEffect(() => {
    if (loanError) { sessionStorage.removeItem("borrower_token"); navigate("/borrower/login"); }
  }, [loanError]);
  const { data: schedule = [] } = trpc.borrower.getSchedule.useQuery({ token });
  const { data: transactions = [] } = trpc.borrower.getTransactions.useQuery({ token });
  const { data: docRequests = [] } = trpc.borrower.getDocRequests.useQuery({ token });
  const { data: messages = [] } = trpc.borrower.getMessages.useQuery({ token });
  const { data: notifications = [] } = trpc.borrower.getNotifications.useQuery({ token });

  const logoutMutation = trpc.borrower.logout.useMutation({
    onSuccess: () => { sessionStorage.removeItem("borrower_token"); navigate("/borrower/login"); },
  });

  const sendMessageMutation = trpc.borrower.sendMessage.useMutation({
    onSuccess: () => {
      toast.success("Message sent to your lender.");
      setMsgBody(""); setMsgSubject("");
      utils.borrower.getMessages.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadMutation = trpc.borrower.uploadDocRequest.useMutation({
    onSuccess: () => {
      toast.success("Document uploaded successfully.");
      setUploadingId(null); setPendingUploadReqId(null);
      utils.borrower.getDocRequests.invalidate();
    },
    onError: (e) => { toast.error(e.message); setUploadingId(null); },
  });

  const markNotifRead = trpc.borrower.markNotificationRead.useMutation({
    onSuccess: () => utils.borrower.getNotifications.invalidate(),
  });

  const handleFileSelect = (reqId: number) => {
    setPendingUploadReqId(reqId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingUploadReqId) return;
    if (file.size > 16 * 1024 * 1024) { toast.error("File too large (max 16MB)."); return; }
    setUploadingId(pendingUploadReqId);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadMutation.mutate({ token, requestId: pendingUploadReqId!, fileName: file.name, mimeType: file.type, fileBase64: base64, fileSize: file.size });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const unreadNotifs = notifications.filter(n => !n.isRead).length;
  const upcomingPayments = schedule.filter(s => ["upcoming", "due", "late", "missed"].includes(s.status));
  const paidPeriods = schedule.filter(s => ["paid", "partial"].includes(s.status));
  const pendingDocs = docRequests.filter(d => d.status === "pending").length;
  const unreadMessages = messages.filter(m => !m.isRead && m.senderType === "lender").length;

  // Next-payment banner
  const nextDue = upcomingPayments.find(p => ["due", "upcoming", "late", "missed"].includes(p.status));
  const daysUntilNext = nextDue?.dueDate
    ? Math.ceil((new Date(nextDue.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  // Chart data
  const chartData = [
    ...paidPeriods.slice(-9).map(p => ({ label: `#${p.periodNumber}`, paid: parseFloat(String(p.paidAmount ?? p.totalDue ?? 0)), upcoming: 0 })),
    ...upcomingPayments.slice(0, 3).map(p => ({ label: `#${p.periodNumber}`, paid: 0, upcoming: parseFloat(String(p.totalDue ?? 0)) })),
  ];

  if (loanLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="space-y-3 w-80">
          <Skeleton className="h-8 w-full bg-slate-700" />
          <Skeleton className="h-32 w-full bg-slate-700" />
          <Skeleton className="h-32 w-full bg-slate-700" />
        </div>
      </div>
    );
  }

  if (!loan) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.csv" />

      {/* Next-Payment Banner */}
      {nextDue && daysUntilNext !== null && (
        <div className={`border-b px-4 py-2.5 flex items-center justify-between gap-3 ${
          daysUntilNext < 0 ? "bg-red-900/40 border-red-700/50" : daysUntilNext <= 7 ? "bg-amber-900/40 border-amber-700/50" : "bg-teal-900/30 border-teal-700/40"
        }`}>
          <div className="flex items-center gap-2 flex-wrap">
            <Zap className={`h-4 w-4 shrink-0 ${daysUntilNext < 0 ? "text-red-400" : daysUntilNext <= 7 ? "text-amber-400" : "text-teal-400"}`} />
            <span className={`text-sm font-medium ${daysUntilNext < 0 ? "text-red-300" : daysUntilNext <= 7 ? "text-amber-300" : "text-teal-300"}`}>
              {daysUntilNext < 0 ? `Payment overdue by ${Math.abs(daysUntilNext)} day${Math.abs(daysUntilNext) !== 1 ? "s" : ""}` : daysUntilNext === 0 ? "Payment due today" : `Next payment due in ${daysUntilNext} day${daysUntilNext !== 1 ? "s" : ""}`}
            </span>
            <span className="text-slate-400 text-sm hidden sm:inline">— Period #{nextDue.periodNumber} ({fmtDate(nextDue.dueDate)})</span>
          </div>
          <span className={`font-bold text-sm shrink-0 ${daysUntilNext < 0 ? "text-red-300" : daysUntilNext <= 7 ? "text-amber-300" : "text-white"}`}>{fmtCurrency(nextDue.totalDue)}</span>
        </div>
      )}

      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {loan.tenantLogoUrl ? (
              <img src={loan.tenantLogoUrl} alt={loan.tenantName ?? "Lender"} className="h-8 w-auto max-w-[120px] object-contain" />
            ) : (
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${loan.tenantPrimaryColor ?? "#0d9488"}22`, border: `1px solid ${loan.tenantPrimaryColor ?? "#0d9488"}55` }}>
                <Building2 className="h-4 w-4" style={{ color: loan.tenantPrimaryColor ?? "#0d9488" }} />
              </div>
            )}
            <div>
              <p className="text-white font-semibold text-sm leading-tight">{loan.tenantName ?? "Borrower Portal"}</p>
              <p className="text-slate-400 text-xs">{loan.loanNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifs > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />}
            </button>
            <Button variant="ghost" size="sm" onClick={() => logoutMutation.mutate({ token })} className="text-slate-400 hover:text-white hover:bg-slate-700/50">
              <LogOut className="h-4 w-4 mr-1.5" />Sign Out
            </Button>
          </div>
        </div>
      </header>

      {showNotifications && (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setShowNotifications(false)}>
          <div className="w-80 h-full bg-slate-900 border-l border-slate-700 overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-white font-semibold">Notifications</h3>
              <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-slate-700/50">
                {notifications.map(n => (
                  <div key={n.id} className={`p-4 cursor-pointer hover:bg-slate-800/50 ${!n.isRead ? "bg-slate-800/30" : ""}`}
                    onClick={() => { if (!n.isRead) markNotifRead.mutate({ token, notificationId: n.id }); }}>
                    <div className="flex items-start gap-2">
                      {!n.isRead && <span className="w-2 h-2 mt-1.5 bg-teal-400 rounded-full shrink-0" />}
                      <div className={!n.isRead ? "" : "ml-4"}>
                        <p className="text-white text-sm font-medium">{n.title}</p>
                        <p className="text-slate-400 text-xs mt-0.5">{n.body}</p>
                        <p className="text-slate-600 text-xs mt-1">{fmtDate(n.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Welcome back, {loan.borrowerFirstName ?? "Borrower"}</h1>
          <p className="text-slate-400 text-sm mt-0.5">{loan.productType?.replace(/_/g, " ")} · {loan.status?.replace(/_/g, " ")}</p>
        </div>

        {pendingDocs > 0 && (
          <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 cursor-pointer" onClick={() => setActiveTab("documents")}>
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <p className="text-amber-300 text-sm flex-1">{pendingDocs} document{pendingDocs > 1 ? "s" : ""} requested by your lender</p>
            <ChevronRight className="h-4 w-4 text-amber-400" />
          </div>
        )}
        {unreadMessages > 0 && (
          <div className="flex items-center gap-3 bg-teal-500/10 border border-teal-500/30 rounded-lg p-3 cursor-pointer" onClick={() => setActiveTab("messages")}>
            <MessageSquare className="h-4 w-4 text-teal-400 shrink-0" />
            <p className="text-teal-300 text-sm flex-1">{unreadMessages} unread message{unreadMessages > 1 ? "s" : ""} from your lender</p>
            <ChevronRight className="h-4 w-4 text-teal-400" />
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { icon: <DollarSign className="h-4 w-4 text-teal-400" />, label: "Outstanding Balance", value: fmtCurrency(loan.currentPrincipal), sub: `of ${fmtCurrency(loan.originalPrincipal)}` },
            { icon: <TrendingDown className="h-4 w-4 text-purple-400" />, label: "Interest Rate", value: fmtPct(loan.interestRate), sub: loan.paymentFrequency ?? "monthly" },
            { icon: <Calendar className="h-4 w-4 text-blue-400" />, label: "Next Payment", value: fmtCurrency(loan.nextPaymentAmount), sub: fmtDate(loan.nextPaymentDate) },
            { icon: <Clock className="h-4 w-4 text-orange-400" />, label: "Maturity Date", value: fmtDate(loan.maturityDate), sub: `${loan.termMonths ?? "—"} month term` },
          ].map(card => (
            <Card key={card.label} className="bg-slate-800/60 border-slate-700">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">{card.icon}<span className="text-slate-400 text-xs">{card.label}</span></div>
                <p className="text-white font-bold text-lg">{card.value}</p>
                <p className="text-slate-500 text-xs capitalize">{card.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-slate-800/60 border border-slate-700 w-full justify-start overflow-x-auto">
            <TabsTrigger value="overview" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1.5">
              <Home className="h-3.5 w-3.5" /> Overview
            </TabsTrigger>
            <TabsTrigger value="payments" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1.5">
              <CreditCard className="h-3.5 w-3.5" /> Payments
            </TabsTrigger>
            <TabsTrigger value="documents" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Documents
              {pendingDocs > 0 && <span className="ml-1 bg-amber-500 text-white text-xs rounded-full px-1.5">{pendingDocs}</span>}
            </TabsTrigger>
            <TabsTrigger value="messages" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Messages
              {unreadMessages > 0 && <span className="ml-1 bg-teal-500 text-white text-xs rounded-full px-1.5">{unreadMessages}</span>}
            </TabsTrigger>
            <TabsTrigger value="faq" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1.5">
              <HelpCircle className="h-3.5 w-3.5" /> FAQ
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            {/* Payoff Quote Request */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium text-sm">Request a Payoff Quote</p>
                  <p className="text-slate-400 text-xs mt-0.5">Get the exact amount needed to pay off your loan as of today or a future date.</p>
                </div>
                <Button size="sm" className="shrink-0 bg-teal-600 hover:bg-teal-500 text-white" disabled={payoffRequested}
                  onClick={() => {
                    setPayoffRequested(true);
                    sendMessageMutation.mutate({ token, subject: "Payoff Quote Request", body: `I would like to request a payoff quote for loan ${loan.loanNumber}. Please provide the payoff amount as of today and the per-diem interest rate.` });
                    toast.success("Payoff quote request sent to your lender.");
                  }}>
                  {payoffRequested ? <><CheckCircle className="h-3.5 w-3.5 mr-1.5" />Requested</> : "Request Quote"}
                </Button>
              </CardContent>
            </Card>
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><CheckCircle className="h-4 w-4 text-teal-400" /> Loan Details</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {[
                    ["Loan Number", loan.loanNumber],
                    ["Product Type", loan.productType?.replace(/_/g, " ")],
                    ["Status", loan.status?.replace(/_/g, " ")],
                    ["Funded Date", fmtDate(loan.fundedDate)],
                    ["First Payment", fmtDate(loan.firstPaymentDate)],
                    ["Payment Type", loan.paymentType?.replace(/_/g, " ")],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between">
                      <span className="text-slate-400">{label}</span>
                      <span className="text-white capitalize">{value ?? "—"}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><Calendar className="h-4 w-4 text-blue-400" /> Upcoming Payments</CardTitle></CardHeader>
                <CardContent className="p-0">
                  {upcomingPayments.length === 0 ? (
                    <p className="text-slate-400 text-sm text-center py-6">No upcoming payments.</p>
                  ) : (
                    <div className="divide-y divide-slate-700/50">
                      {upcomingPayments.slice(0, 4).map(p => (
                        <div key={p.id} className="px-4 py-2.5 flex items-center justify-between">
                          <div>
                            <p className="text-white text-sm">Period #{p.periodNumber}</p>
                            <p className="text-slate-400 text-xs">{fmtDate(p.dueDate)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-white font-semibold text-sm">{fmtCurrency(p.totalDue)}</p>
                            <Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>{p.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="payments" className="space-y-4 mt-4">
            {/* Payment History Chart */}
            {chartData.length > 0 && (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base">Payment History</CardTitle></CardHeader>
                <CardContent>
                  <div style={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v: number) => `$${(v/1000).toFixed(0)}k`} />
                        <Tooltip
                          contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                          labelStyle={{ color: "#e2e8f0" }}
                          formatter={(value: number, name: string) => [fmtCurrency(value), name === "paid" ? "Paid" : "Upcoming"]}
                        />
                        <Bar dataKey="paid" fill="#14b8a6" radius={[3, 3, 0, 0]} name="paid" />
                        <Bar dataKey="upcoming" fill="#475569" radius={[3, 3, 0, 0]} name="upcoming" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-slate-500 text-xs mt-2 text-right">Teal = paid · Grey = upcoming</p>
                </CardContent>
              </Card>
            )}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base">Upcoming Schedule</CardTitle></CardHeader>
              <CardContent className="p-0">
                {upcomingPayments.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-8">No upcoming payments.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-slate-700 hover:bg-transparent">
                        <TableHead className="text-slate-400">#</TableHead>
                        <TableHead className="text-slate-400">Due Date</TableHead>
                        <TableHead className="text-slate-400 text-right">Principal</TableHead>
                        <TableHead className="text-slate-400 text-right">Interest</TableHead>
                        <TableHead className="text-slate-400 text-right">Total Due</TableHead>
                        <TableHead className="text-slate-400">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {upcomingPayments.map(p => (
                        <TableRow key={p.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300 font-mono text-sm">{p.periodNumber}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.dueDate)}</TableCell>
                          <TableCell className="text-right text-slate-400">{fmtCurrency(p.principalDue)}</TableCell>
                          <TableCell className="text-right text-slate-400">{fmtCurrency(p.interestDue)}</TableCell>
                          <TableCell className="text-right font-semibold text-white">{fmtCurrency(p.totalDue)}</TableCell>
                          <TableCell><Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>{p.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base">Payment History</CardTitle></CardHeader>
              <CardContent className="p-0">
                {paidPeriods.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-8">No payments recorded yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-slate-700 hover:bg-transparent">
                        <TableHead className="text-slate-400">#</TableHead>
                        <TableHead className="text-slate-400">Due Date</TableHead>
                        <TableHead className="text-slate-400">Paid Date</TableHead>
                        <TableHead className="text-slate-400 text-right">Amount Paid</TableHead>
                        <TableHead className="text-slate-400">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...paidPeriods].reverse().map(p => (
                        <TableRow key={p.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300 font-mono text-sm">{p.periodNumber}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.dueDate)}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.paidDate)}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-400">{fmtCurrency(p.paidAmount ?? p.totalDue)}</TableCell>
                          <TableCell><Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>{p.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base">Transaction History</CardTitle></CardHeader>
              <CardContent className="p-0">
                {transactions.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-8">No transactions recorded yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-slate-700 hover:bg-transparent">
                        <TableHead className="text-slate-400">Date</TableHead>
                        <TableHead className="text-slate-400">Type</TableHead>
                        <TableHead className="text-slate-400">Method</TableHead>
                        <TableHead className="text-slate-400 text-right">Amount</TableHead>
                        <TableHead className="text-slate-400">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map(tx => (
                        <TableRow key={tx.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300">{fmtDate(tx.paymentDate)}</TableCell>
                          <TableCell className="text-slate-300 capitalize">{tx.transactionType.replace(/_/g, " ")}</TableCell>
                          <TableCell className="text-slate-300 uppercase text-xs">{tx.paymentMethod}</TableCell>
                          <TableCell className="text-right font-semibold text-white">{fmtCurrency(tx.amount)}</TableCell>
                          <TableCell><Badge className={`${TX_STATUS_COLORS[tx.status] ?? ""} capitalize text-xs`}>{tx.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents" className="mt-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><FileText className="h-4 w-4 text-teal-400" /> Document Requests</CardTitle></CardHeader>
              <CardContent>
                {docRequests.length === 0 ? (
                  <div className="text-center py-10">
                    <FileText className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No document requests yet.</p>
                    <p className="text-slate-500 text-xs mt-1">Your lender will request documents here when needed.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {docRequests.map(req => (
                      <div key={req.id} className="border border-slate-700 rounded-lg p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-white font-medium text-sm">{req.documentName}</p>
                              <Badge className={`${DOC_STATUS_COLORS[req.status] ?? ""} capitalize text-xs`}>{req.status}</Badge>
                            </div>
                            {req.description && <p className="text-slate-400 text-xs mt-1">{req.description}</p>}
                            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                              {req.dueDate && <span>Due: {fmtDate(req.dueDate)}</span>}
                              {req.fileName && <span>{req.fileName}</span>}
                            </div>
                            {req.reviewNote && <p className="text-amber-400 text-xs mt-1.5 bg-amber-500/10 rounded px-2 py-1">Note: {req.reviewNote}</p>}
                          </div>
                          <div className="shrink-0 flex gap-1">
                            {(req.status === "pending" || req.status === "rejected") && (
                              <Button size="sm" className="bg-teal-600 hover:bg-teal-500 text-white text-xs" disabled={uploadingId === req.id} onClick={() => handleFileSelect(req.id)}>
                                {uploadingId === req.id ? <><RefreshCw className="h-3 w-3 mr-1.5 animate-spin" />Uploading…</> : <><Upload className="h-3 w-3 mr-1.5" />Upload</>}
                              </Button>
                            )}
                            {req.fileUrl && (
                              <a href={req.fileUrl} target="_blank" rel="noopener noreferrer">
                                <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white text-xs"><Download className="h-3 w-3" /></Button>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="messages" className="mt-4 space-y-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><MessageSquare className="h-4 w-4 text-teal-400" /> Messages</CardTitle></CardHeader>
              <CardContent>
                {messages.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No messages yet.</p>
                    <p className="text-slate-500 text-xs mt-1">Send a message to your lender below.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {messages.map(msg => (
                      <div key={msg.id} className={`flex ${msg.senderType === "borrower" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-xl px-4 py-2.5 ${msg.senderType === "borrower" ? "bg-teal-600/30 border border-teal-500/30" : "bg-slate-700/60 border border-slate-600/50"}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-slate-300">{msg.senderName}</span>
                            <span className="text-xs text-slate-500">{fmtDate(msg.createdAt)}</span>
                          </div>
                          {msg.subject && <p className="text-xs text-slate-400 mb-1 font-medium">{msg.subject}</p>}
                          <p className="text-white text-sm whitespace-pre-wrap">{msg.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base">Send a Message</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-slate-300 text-xs">Subject (optional)</Label>
                  <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-sm" placeholder="e.g. Question about my payment" value={msgSubject} onChange={e => setMsgSubject(e.target.value)} />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Message</Label>
                  <Textarea className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-sm resize-none" placeholder="Type your message here…" rows={4} value={msgBody} onChange={e => setMsgBody(e.target.value)} />
                </div>
                <Button className="bg-teal-600 hover:bg-teal-500 text-white" disabled={!msgBody.trim() || sendMessageMutation.isPending} onClick={() => sendMessageMutation.mutate({ token, subject: msgSubject.trim() || undefined, body: msgBody.trim() })}>
                  <Send className="h-4 w-4 mr-2" />{sendMessageMutation.isPending ? "Sending…" : "Send Message"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* FAQ Tab */}
          <TabsContent value="faq" className="mt-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><HelpCircle className="h-4 w-4 text-teal-400" /> Frequently Asked Questions</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {[
                  { q: "How do I make a payment?", a: "Payments are processed by your lender directly. Contact them via the Messages tab or using the contact information in your loan documents. This portal is read-only and does not process payments." },
                  { q: "What does 'current principal' mean?", a: "Current principal is the outstanding balance of your loan — the original amount borrowed minus any principal payments you have made to date." },
                  { q: "How do I request a payoff quote?", a: "Use the 'Request a Payoff Quote' button on the Overview tab. Your lender will respond with the exact amount needed to fully pay off your loan, including any accrued interest and fees." },
                  { q: "What happens if I miss a payment?", a: "A missed payment may incur late fees as defined in your loan agreement. Your loan status will update to 'late' or 'missed'. Contact your lender immediately via the Messages tab to discuss your options." },
                  { q: "How do I upload a document?", a: "Go to the Documents tab. Any pending document requests from your lender will appear there with an Upload button. Accepted formats are PDF, JPG, PNG, and WEBP (max 16MB)." },
                  { q: "Why can't I see my full payment history?", a: "This portal shows payments recorded in the system. If you believe a payment is missing, contact your lender via the Messages tab with your payment confirmation details." },
                  { q: "How do I update my contact information?", a: "Contact your lender directly via the Messages tab to request a contact information update. Changes to your loan file must be processed by your lender." },
                ].map(({ q, a }) => (
                  <div key={q} className="border-b border-slate-700/50 pb-4 last:border-0 last:pb-0">
                    <p className="text-white font-medium text-sm mb-1.5">{q}</p>
                    <p className="text-slate-400 text-sm leading-relaxed">{a}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        <p className="text-center text-slate-600 text-xs pb-4">
          This portal provides secure access to your loan information. Contact your lender for payments or modifications.
        </p>
      </div>
    </div>
  );
}
