import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Building2, LogOut, DollarSign, Calendar, TrendingDown, CheckCircle, Clock,
} from "lucide-react";
import { toast } from "sonner";

// ─── Helpers ───────────────────────────────────────────────────────────────────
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

// ─── Component ────────────────────────────────────────────────────────────────
export default function BorrowerPortal() {
  const [, navigate] = useLocation();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("borrower_token");
    if (!stored) {
      navigate("/borrower/login");
    } else {
      setToken(stored);
    }
  }, [navigate]);

  const logoutMutation = trpc.borrower.logout.useMutation({
    onSuccess: () => {
      localStorage.removeItem("borrower_token");
      navigate("/borrower/login");
    },
    onError: () => {
      localStorage.removeItem("borrower_token");
      navigate("/borrower/login");
    },
  });

  const loanQuery = trpc.borrower.getLoanSummary.useQuery(
    { token: token! },
    {
      enabled: !!token,
      retry: false,
      onError: (e: { data?: { code?: string } }) => {
        if (e.data?.code === "UNAUTHORIZED") {
          toast.error("Session expired. Please log in again.");
          localStorage.removeItem("borrower_token");
          navigate("/borrower/login");
        }
      },
    } as any
  );

  const scheduleQuery = trpc.borrower.getSchedule.useQuery(
    { token: token! },
    { enabled: !!token, retry: false }
  );

  const txQuery = trpc.borrower.getTransactions.useQuery(
    { token: token! },
    { enabled: !!token, retry: false }
  );

  const handleLogout = () => {
    if (token) logoutMutation.mutate({ token });
    else navigate("/borrower/login");
  };

  if (!token || loanQuery.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 space-y-4">
        <Skeleton className="h-16 w-full bg-slate-700" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 bg-slate-700" />)}
        </div>
        <Skeleton className="h-64 w-full bg-slate-700" />
      </div>
    );
  }

  const loan = loanQuery.data;
  if (!loan) return null;

  const schedule = scheduleQuery.data ?? [];
  const transactions = txQuery.data ?? [];

  const paidCount = schedule.filter(p => p.status === "paid").length;
  const progressPct = schedule.length > 0 ? Math.round((paidCount / schedule.length) * 100) : 0;
  const upcomingPeriods = schedule.filter(p => ["upcoming", "due", "late", "missed"].includes(p.status));
  const paidPeriods = schedule.filter(p => ["paid", "partial"].includes(p.status));

  const loanStatus = loan.status ?? "active";
  const statusColor = loanStatus === "active" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
    : loanStatus === "paid_off" ? "bg-slate-500/20 text-slate-300 border-slate-500/30"
    : "bg-amber-500/20 text-amber-300 border-amber-500/30";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="border-b border-slate-700/50 bg-slate-900/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/30 flex items-center justify-center">
              <Building2 className="h-4 w-4 text-teal-400" />
            </div>
            <div>
              <p className="text-white font-semibold text-sm leading-none">
                {loan.borrowerFirstName} {loan.borrowerLastName}
              </p>
              <p className="text-slate-400 text-xs mt-0.5 font-mono">{loan.loanNumber}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-slate-400 hover:text-white hover:bg-slate-700"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4 mr-1.5" /> Sign Out
          </Button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Loan Status Banner */}
        <div className={`rounded-xl border px-4 py-3 flex items-center justify-between ${statusColor}`}>
          <div>
            <p className="font-semibold capitalize">{loanStatus.replace("_", " ")} Loan</p>
            <p className="text-sm opacity-80">{loan.productType?.replace(/_/g, " ")} · {fmtPct(loan.interestRate)} · {loan.paymentType?.replace("_", " ")}</p>
          </div>
          <Badge className={`${statusColor} border capitalize`}>
            {loanStatus.replace("_", " ")}
          </Badge>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-slate-800/60 border-slate-700">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <DollarSign className="h-3.5 w-3.5 text-teal-400" />
                <p className="text-xs text-slate-400 uppercase tracking-wide">Balance</p>
              </div>
              <p className="text-xl font-bold text-white">{fmtCurrency(loan.currentPrincipal)}</p>
              <p className="text-xs text-slate-500 mt-0.5">of {fmtCurrency(loan.originalPrincipal)}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/60 border-slate-700">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="h-3.5 w-3.5 text-blue-400" />
                <p className="text-xs text-slate-400 uppercase tracking-wide">Next Payment</p>
              </div>
              <p className="text-xl font-bold text-white">{fmtCurrency(loan.nextPaymentAmount)}</p>
              <p className="text-xs text-slate-500 mt-0.5">{fmtDate(loan.nextPaymentDate)}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/60 border-slate-700">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <TrendingDown className="h-3.5 w-3.5 text-purple-400" />
                <p className="text-xs text-slate-400 uppercase tracking-wide">Maturity</p>
              </div>
              <p className="text-xl font-bold text-white">{fmtDate(loan.maturityDate)}</p>
              <p className="text-xs text-slate-500 mt-0.5">{loan.termMonths} month term</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/60 border-slate-700">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                <p className="text-xs text-slate-400 uppercase tracking-wide">Progress</p>
              </div>
              <p className="text-xl font-bold text-white">{progressPct}%</p>
              <p className="text-xs text-slate-500 mt-0.5">{paidCount} of {schedule.length} payments</p>
            </CardContent>
          </Card>
        </div>

        {/* Progress Bar */}
        <Card className="bg-slate-800/60 border-slate-700">
          <CardContent className="pt-4 pb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-slate-300 font-medium">Loan Progress</span>
              <span className="text-slate-400">{progressPct}% paid</span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-2.5">
              <div
                className="bg-teal-500 h-2.5 rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-500 mt-2">
              <span>Funded: {fmtDate(loan.fundedDate)}</span>
              <span>Maturity: {fmtDate(loan.maturityDate)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="upcoming">
          <TabsList className="bg-slate-800 border border-slate-700">
            <TabsTrigger value="upcoming" className="data-[state=active]:bg-slate-700 text-slate-300">
              <Clock className="h-3.5 w-3.5 mr-1.5" />
              Upcoming ({upcomingPeriods.length})
            </TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-slate-700 text-slate-300">
              <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
              Paid ({paidPeriods.length})
            </TabsTrigger>
            <TabsTrigger value="transactions" className="data-[state=active]:bg-slate-700 text-slate-300">
              <DollarSign className="h-3.5 w-3.5 mr-1.5" />
              Transactions ({transactions.length})
            </TabsTrigger>
          </TabsList>

          {/* Upcoming Payments */}
          <TabsContent value="upcoming">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base">Upcoming Payments</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {upcomingPeriods.length === 0 ? (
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
                      {upcomingPeriods.slice(0, 24).map((p) => (
                        <TableRow key={p.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300 font-mono text-sm">{p.periodNumber}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.dueDate)}</TableCell>
                          <TableCell className="text-right text-slate-300">{fmtCurrency(p.principalDue)}</TableCell>
                          <TableCell className="text-right text-slate-300">{fmtCurrency(p.interestDue)}</TableCell>
                          <TableCell className="text-right font-semibold text-white">{fmtCurrency(p.totalDue)}</TableCell>
                          <TableCell>
                            <Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>
                              {p.status}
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

          {/* Payment History */}
          <TabsContent value="history">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base">Payment History</CardTitle>
              </CardHeader>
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
                      {[...paidPeriods].reverse().map((p) => (
                        <TableRow key={p.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300 font-mono text-sm">{p.periodNumber}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.dueDate)}</TableCell>
                          <TableCell className="text-slate-300">{fmtDate(p.paidDate)}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-400">{fmtCurrency(p.paidAmount ?? p.totalDue)}</TableCell>
                          <TableCell>
                            <Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>
                              {p.status}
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

          {/* Transactions */}
          <TabsContent value="transactions">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base">Transaction History</CardTitle>
              </CardHeader>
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
                        <TableHead className="text-slate-400 text-right">Principal</TableHead>
                        <TableHead className="text-slate-400 text-right">Interest</TableHead>
                        <TableHead className="text-slate-400">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((tx) => (
                        <TableRow key={tx.id} className="border-slate-700 hover:bg-slate-700/30">
                          <TableCell className="text-slate-300">{fmtDate(tx.paymentDate)}</TableCell>
                          <TableCell className="text-slate-300 capitalize">{tx.transactionType.replace(/_/g, " ")}</TableCell>
                          <TableCell className="text-slate-300 uppercase text-xs">{tx.paymentMethod}</TableCell>
                          <TableCell className="text-right font-semibold text-white">{fmtCurrency(tx.amount)}</TableCell>
                          <TableCell className="text-right text-slate-400">{fmtCurrency(tx.allocatedPrincipal)}</TableCell>
                          <TableCell className="text-right text-slate-400">{fmtCurrency(tx.allocatedInterest)}</TableCell>
                          <TableCell>
                            <Badge className={`${TX_STATUS_COLORS[tx.status] ?? ""} capitalize text-xs`}>
                              {tx.status}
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
        </Tabs>

        {/* Footer */}
        <p className="text-center text-slate-600 text-xs pb-4">
          This is a read-only view of your loan. Contact your lender for payments or modifications.
        </p>
      </div>
    </div>
  );
}
