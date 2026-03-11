import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Calculator, ChevronDown, ChevronRight, DollarSign, Loader2, Plus, TrendingUp, Users } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { MetricsWidget } from "@/components/MetricsWidget";

function fmt(val: string | number | null | undefined, decimals = 0) {
  const n = parseFloat(String(val ?? "0"));
  return isNaN(n) ? "$0" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  closed: "bg-slate-100 text-slate-700",
  draft: "bg-blue-100 text-blue-800",
  issued: "bg-violet-100 text-violet-800",
  calculated: "bg-cyan-100 text-cyan-800",
  approved: "bg-emerald-100 text-emerald-800",
  paid: "bg-slate-100 text-slate-700",
};

export default function FundDetail() {
  const helpTemplate = useHelpTemplate('funds');
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const fundId = parseInt(id ?? "0");

  const [showCapitalCall, setShowCapitalCall] = useState(false);
  const [showDistribution, setShowDistribution] = useState(false);
  const [expandedCallId, setExpandedCallId] = useState<number | null>(null);
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [selectedResponse, setSelectedResponse] = useState<{ id: number; investorName: string | null; amountDue: string; amountPaid: string } | null>(null);
  const [paymentForm, setPaymentForm] = useState({ amountPaid: "", paymentReference: "" });
  const [ccForm, setCcForm] = useState({ totalAmount: "", dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), notes: "" });
  const [bulkPayRef, setBulkPayRef] = useState("");
  const [bulkPayCallId, setBulkPayCallId] = useState<number | null>(null);
  const [distForm, setDistForm] = useState({
    distributionType: "interest", periodStart: "", periodEnd: "",
    totalAmount: "", declaredDate: new Date().toISOString().slice(0, 10), notes: "",
  });

  const { data, isLoading, refetch } = trpc.funds.getFund.useQuery({ id: fundId }, { enabled: fundId > 0 });
  const { data: subscriptionsData } = trpc.funds.listSubscriptions.useQuery({ fundId: Number(fundId) }, { enabled: fundId > 0 });
  const { data: capitalCalls, refetch: refetchCalls } = trpc.funds.listCapitalCalls.useQuery({ fundId: Number(fundId) }, { enabled: fundId > 0 });
  const { data: callResponses, refetch: refetchResponses } = trpc.funds.getCapitalCallResponses.useQuery(
    { capitalCallId: expandedCallId! },
    { enabled: expandedCallId !== null }
  );
  const { data: distributions, refetch: refetchDist } = trpc.funds.listDistributions.useQuery({ fundId: Number(fundId) }, { enabled: fundId > 0 });
  const { data: navHistoryData } = trpc.funds.getNavHistory.useQuery({ fundId: Number(fundId) }, { enabled: fundId > 0 });

  const calcNav = trpc.funds.calculateNav.useMutation({
    onSuccess: (r) => { toast.success(`NAV calculated: $${Number(r.navPerUnit).toFixed(4)}/unit`); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const createCapitalCall = trpc.funds.createCapitalCall.useMutation({
    onSuccess: (r) => { toast.success(`Capital call #${r.callNumber} created`); setShowCapitalCall(false); refetchCalls(); },
    onError: (e) => toast.error(e.message),
  });
  const issueCapitalCall = trpc.funds.issueCapitalCall.useMutation({
    onSuccess: (r) => { toast.success(`Capital call issued to ${r.responseCount} investors`); refetchCalls(); },
    onError: (e) => toast.error(e.message),
  });
  const recordPayment = trpc.funds.recordCapitalCallPayment.useMutation({
    onSuccess: (r) => {
      toast.success(`Payment recorded — ${r.status === "paid" ? "Fully paid" : "Partial payment"}`);
      setRecordPaymentOpen(false);
      setSelectedResponse(null);
      setPaymentForm({ amountPaid: "", paymentReference: "" });
      refetchResponses();
      refetchCalls();
    },
    onError: (e) => toast.error(e.message),
  });
  const createDistribution = trpc.funds.createDistribution.useMutation({
    onSuccess: () => { toast.success("Distribution created"); setShowDistribution(false); refetchDist(); },
    onError: (e) => toast.error(e.message),
  });
  const bulkMarkPaid = trpc.funds.bulkMarkCapitalCallPaid.useMutation({
    onSuccess: (r) => {
      toast.success(`Marked ${r.updated} investor${r.updated !== 1 ? "s" : ""} as paid${r.alreadyPaid > 0 ? ` (${r.alreadyPaid} already paid)` : ""}`);
      setBulkPayCallId(null);
      setBulkPayRef("");
      refetchResponses();
      refetchCalls();
    },
    onError: (e) => toast.error(e.message),
  });
  const calcDistribution = trpc.funds.calculateDistribution.useMutation({
    onSuccess: (r) => { toast.success(`Calculated: ${r.allocationCount} allocations, ${fmt(r.totalCashAmount)} cash + ${fmt(r.totalDripAmount)} DRIP`); refetchDist(); },
    onError: (e) => toast.error(e.message),
  });
  const approveDistribution = trpc.funds.approveDistribution.useMutation({
    onSuccess: () => { toast.success("Distribution approved"); refetchDist(); },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!data) return <div className="p-6 text-muted-foreground">Fund not found.</div>;

  const { fund } = data;
  const subscriptions = subscriptionsData ?? [];
  const loans: Array<{ id: number; loanNumber?: string | null; borrowerFirstName?: string | null; borrowerLastName?: string | null; currentPrincipal?: string | null; allocationPct?: string | null; allocatedAmount?: string | null; status?: string | null }> = [];
  const navHistory = navHistoryData ?? [];

  return (
    <div className="space-y-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      {/* Metrics Widget */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <MetricsWidget compact={true} showTrends={false} />
        </div>
      </div>
      
      <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/funds")}><ArrowLeft className="h-4 w-4" /></Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">{fund.name}</h1>
            <Badge className={STATUS_COLORS[fund.status] ?? ""}>{fund.status}</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{fund.fundType.replace("_", " ")} · {fund.currency} · {fund.jurisdiction}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => calcNav.mutate({ fundId })} disabled={calcNav.isPending}>
            {calcNav.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />} Calculate NAV
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => setShowCapitalCall(true)}><Plus className="h-4 w-4" /> Capital Call</Button>
          <Button className="gap-2" onClick={() => setShowDistribution(true)}><TrendingUp className="h-4 w-4" /> Distribution</Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Target Size", value: fmt(fund.targetSize) },
          { label: "Called Capital", value: fmt(fund.calledCapital) },
          { label: "NAV / Unit", value: fmt(fund.navPerUnit, 4) },
          { label: "Total Units", value: parseFloat(fund.totalUnits ?? "0").toLocaleString() },
        ].map((m) => (
          <Card key={m.label}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="text-xl font-bold text-foreground mt-1">{m.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="investors">
        <TabsList>
          <TabsTrigger value="investors">Investors ({subscriptions?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="loans">Loans ({loans?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="capital-calls">Capital Calls ({capitalCalls?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="distributions">Distributions ({distributions?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="nav">NAV History</TabsTrigger>
        </TabsList>

        {/* Investors Tab */}
        <TabsContent value="investors">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Investor Subscriptions</CardTitle>
              <Button size="sm" variant="outline" className="gap-1" onClick={() => navigate("/investors")}>
                <Users className="h-3 w-3" /> Manage Investors
              </Button>
            </CardHeader>
            <CardContent>
              {!subscriptions?.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No subscriptions yet</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2 font-medium">Investor</th>
                    <th className="text-right py-2 font-medium">Committed</th>
                    <th className="text-right py-2 font-medium">Funded</th>
                    <th className="text-right py-2 font-medium">Units</th>
                    <th className="text-right py-2 font-medium">Ownership</th>
                    <th className="text-right py-2 font-medium">DRIP</th>
                    <th className="text-right py-2 font-medium">Status</th>
                  </tr></thead>
                  <tbody>
                    {subscriptions.map((s) => (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2 font-medium">{s.investorName ?? `Investor #${s.investorId}`}</td>
                        <td className="py-2 text-right">{fmt(s.committedAmount)}</td>
                        <td className="py-2 text-right">{fmt(s.fundedAmount)}</td>
                        <td className="py-2 text-right">{parseFloat(s.unitsOwned ?? "0").toFixed(2)}</td>
                        <td className="py-2 text-right">{(parseFloat(s.ownershipPct ?? "0") * 100).toFixed(2)}%</td>
                        <td className="py-2 text-right">{s.dripEnabled ? <Badge className="bg-emerald-100 text-emerald-800 text-xs">On</Badge> : <Badge variant="outline" className="text-xs">Off</Badge>}</td>
                        <td className="py-2 text-right"><Badge className={STATUS_COLORS[s.status] ?? ""}>{s.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Loans Tab */}
        <TabsContent value="loans">
          <Card>
            <CardHeader><CardTitle className="text-base">Fund Loans</CardTitle></CardHeader>
            <CardContent>
              {!loans?.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No loans allocated to this fund</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2 font-medium">Loan #</th>
                    <th className="text-left py-2 font-medium">Borrower</th>
                    <th className="text-right py-2 font-medium">Principal</th>
                    <th className="text-right py-2 font-medium">Allocation %</th>
                    <th className="text-right py-2 font-medium">Allocated $</th>
                    <th className="text-right py-2 font-medium">Status</th>
                  </tr></thead>
                  <tbody>
                    {loans.map((l) => (
                      <tr key={l.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2 font-mono text-xs">{l.loanNumber ?? "-"}</td>
                        <td className="py-2">{l.borrowerFirstName} {l.borrowerLastName}</td>
                        <td className="py-2 text-right">{fmt(l.currentPrincipal)}</td>
                        <td className="py-2 text-right">{(parseFloat(l.allocationPct ?? "0") * 100).toFixed(2)}%</td>
                        <td className="py-2 text-right">{fmt(l.allocatedAmount)}</td>
                        <td className="py-2 text-right"><Badge className={STATUS_COLORS[l.status ?? ""] ?? ""}>{l.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Capital Calls Tab */}
        <TabsContent value="capital-calls">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Capital Calls</CardTitle>
            </CardHeader>
            <CardContent>
              {!capitalCalls?.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No capital calls yet</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2 font-medium w-6"></th>
                    <th className="text-left py-2 font-medium">Call #</th>
                    <th className="text-right py-2 font-medium">Total Amount</th>
                    <th className="text-right py-2 font-medium">Collected</th>
                    <th className="text-right py-2 font-medium">Due Date</th>
                    <th className="text-right py-2 font-medium">Status</th>
                    <th className="text-right py-2 font-medium">Action</th>
                  </tr></thead>
                  <tbody>
                    {capitalCalls.map((cc) => {
                      const isExpanded = expandedCallId === cc.id;
                      const responses = isExpanded ? (callResponses ?? []) : [];
                      const collected = responses.reduce((sum, r) => sum + parseFloat(r.amountPaid ?? "0"), 0);
                      const totalDue = parseFloat(cc.totalAmount ?? "0");
                      const responseRate = totalDue > 0 ? Math.round((collected / totalDue) * 100) : 0;
                      return (
                        <>
                          <tr key={cc.id} className="border-b hover:bg-muted/30 cursor-pointer" onClick={() => setExpandedCallId(isExpanded ? null : cc.id)}>
                            <td className="py-2 pl-2">
                              {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                            </td>
                            <td className="py-2 font-medium">Call #{cc.callNumber}</td>
                            <td className="py-2 text-right">{fmt(cc.totalAmount)}</td>
                            <td className="py-2 text-right">
                              {isExpanded ? (
                                <span className="text-xs">{fmt(collected)} <span className="text-muted-foreground">({responseRate}%)</span></span>
                              ) : <span className="text-muted-foreground text-xs">—</span>}
                            </td>
                            <td className="py-2 text-right">{new Date(cc.dueDate).toLocaleDateString()}</td>
                            <td className="py-2 text-right"><Badge className={STATUS_COLORS[cc.status] ?? ""}>{cc.status}</Badge></td>
                            <td className="py-2 text-right" onClick={(e) => e.stopPropagation()}>
                              {cc.status === "draft" && (
                                <Button size="sm" variant="outline" onClick={() => issueCapitalCall.mutate({ id: cc.id })} disabled={issueCapitalCall.isPending}>Issue</Button>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr key={`${cc.id}-responses`}>
                              <td colSpan={7} className="bg-muted/20 px-4 py-3">
                                {responses.length === 0 ? (
                                  <p className="text-xs text-muted-foreground text-center py-2">No investor responses yet — issue the capital call to generate responses</p>
                                ) : (
                                  <>
                                    <div className="flex items-center justify-between mb-2">
                                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Investor Responses</p>
                                      <div className="flex items-center gap-3">
                                        <span className="text-xs text-muted-foreground">{responses.filter(r => r.status === "paid").length}/{responses.length} paid</span>
                                        <span className="text-xs text-muted-foreground">{fmt(collected)} / {fmt(totalDue)} collected</span>
                                        {responses.some(r => r.status !== "paid") && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-6 text-xs px-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                            onClick={() => setBulkPayCallId(cc.id)}
                                            disabled={bulkMarkPaid.isPending}
                                          >
                                            Mark All Paid
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                    <table className="w-full text-xs">
                                      <thead><tr className="border-b text-muted-foreground">
                                        <th className="text-left py-1.5 font-medium">Investor</th>
                                        <th className="text-right py-1.5 font-medium">Amount Due</th>
                                        <th className="text-right py-1.5 font-medium">Amount Paid</th>
                                        <th className="text-right py-1.5 font-medium">Paid Date</th>
                                        <th className="text-right py-1.5 font-medium">Reference</th>
                                        <th className="text-right py-1.5 font-medium">Status</th>
                                        <th className="text-right py-1.5 font-medium">Action</th>
                                      </tr></thead>
                                      <tbody>
                                        {responses.map((r) => (
                                          <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                                            <td className="py-1.5 font-medium">{r.investorName ?? `Investor #${r.investorId}`}</td>
                                            <td className="py-1.5 text-right">{fmt(r.amountDue)}</td>
                                            <td className="py-1.5 text-right font-semibold">{fmt(r.amountPaid)}</td>
                                            <td className="py-1.5 text-right">{r.paidDate ? new Date(r.paidDate).toLocaleDateString() : <span className="text-muted-foreground">—</span>}</td>
                                            <td className="py-1.5 text-right text-muted-foreground">{r.paymentReference ?? "—"}</td>
                                            <td className="py-1.5 text-right">
                                              <Badge className={r.status === "paid" ? "bg-emerald-100 text-emerald-800" : r.status === "partial" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"} >{r.status}</Badge>
                                            </td>
                                            <td className="py-1.5 text-right">
                                              {r.status !== "paid" && (
                                                <Button size="sm" variant="outline" className="h-6 text-xs px-2" onClick={() => {
                                                  setSelectedResponse({ id: r.id, investorName: r.investorName, amountDue: r.amountDue, amountPaid: r.amountPaid });
                                                  setPaymentForm({ amountPaid: (parseFloat(r.amountDue) - parseFloat(r.amountPaid)).toFixed(2), paymentReference: "" });
                                                  setRecordPaymentOpen(true);
                                                }}>Record Payment</Button>
                                              )}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </>
                                )}
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Distributions Tab */}
        <TabsContent value="distributions">
          <Card>
            <CardHeader><CardTitle className="text-base">Distributions</CardTitle></CardHeader>
            <CardContent>
              {!distributions?.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No distributions yet</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2 font-medium">Type</th>
                    <th className="text-left py-2 font-medium">Period</th>
                    <th className="text-right py-2 font-medium">Total</th>
                    <th className="text-right py-2 font-medium">Cash</th>
                    <th className="text-right py-2 font-medium">DRIP</th>
                    <th className="text-right py-2 font-medium">Status</th>
                    <th className="text-right py-2 font-medium">Actions</th>
                  </tr></thead>
                  <tbody>
                    {distributions.map((d) => (
                      <tr key={d.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2 capitalize">{d.distributionType.replace("_", " ")}</td>
                        <td className="py-2 text-xs text-muted-foreground">{new Date(d.periodStart).toLocaleDateString()} – {new Date(d.periodEnd).toLocaleDateString()}</td>
                        <td className="py-2 text-right">{fmt(d.totalAmount)}</td>
                        <td className="py-2 text-right">{fmt(d.totalCashAmount)}</td>
                        <td className="py-2 text-right">{fmt(d.totalDripAmount)}</td>
                        <td className="py-2 text-right"><Badge className={STATUS_COLORS[d.status] ?? ""}>{d.status}</Badge></td>
                        <td className="py-2 text-right flex gap-1 justify-end">
                          {d.status === "draft" && (
                            <Button size="sm" variant="outline" onClick={() => calcDistribution.mutate({ distributionId: d.id })} disabled={calcDistribution.isPending}>Calculate</Button>
                          )}
                          {d.status === "calculated" && (
                            <Button size="sm" onClick={() => approveDistribution.mutate({ distributionId: d.id, paymentDate: new Date() })} disabled={approveDistribution.isPending}>Approve</Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* NAV History Tab */}
        <TabsContent value="nav">
          <Card>
            <CardHeader><CardTitle className="text-base">NAV History</CardTitle></CardHeader>
            <CardContent>
              {!navHistory?.length ? (
                <div className="py-8 text-center">
                  <DollarSign className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No NAV calculations yet</p>
                  <Button className="mt-3 gap-2" variant="outline" onClick={() => calcNav.mutate({ fundId })} disabled={calcNav.isPending}>
                    <Calculator className="h-4 w-4" /> Calculate NAV Now
                  </Button>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2 font-medium">Date</th>
                    <th className="text-right py-2 font-medium">Total NAV</th>
                    <th className="text-right py-2 font-medium">NAV / Unit</th>
                    <th className="text-right py-2 font-medium">Total Units</th>
                    <th className="text-right py-2 font-medium">Loan Balance</th>
                    <th className="text-left py-2 font-medium">Notes</th>
                  </tr></thead>
                  <tbody>
                    {(navHistory as Array<{ id: number; calculatedAt: Date; totalNav: string; navPerUnit: string; totalUnits: string; totalLoanBalance: string; notes?: string | null }>).map((n) => (
                      <tr key={n.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2">{new Date(n.calculatedAt).toLocaleDateString()}</td>
                        <td className="py-2 text-right font-semibold">{fmt(n.totalNav)}</td>
                        <td className="py-2 text-right">{fmt(n.navPerUnit, 4)}</td>
                        <td className="py-2 text-right">{parseFloat(n.totalUnits ?? "0").toLocaleString()}</td>
                        <td className="py-2 text-right">{fmt(n.totalLoanBalance)}</td>
                        <td className="py-2 text-xs text-muted-foreground">{n.notes ?? "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bulk Mark All Paid Confirmation Dialog */}
      <Dialog open={bulkPayCallId !== null} onOpenChange={(open) => { if (!open) { setBulkPayCallId(null); setBulkPayRef(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark All Investors Paid</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              This will mark all outstanding investor responses for this capital call as fully paid at today&apos;s date.
              Investors who have already paid will not be affected.
            </p>
            <div className="space-y-1.5">
              <Label>Payment Reference <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input
                placeholder="Batch wire ref, settlement date, etc."
                value={bulkPayRef}
                onChange={(e) => setBulkPayRef(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBulkPayCallId(null); setBulkPayRef(""); }}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => {
                if (!bulkPayCallId) return;
                bulkMarkPaid.mutate({ capitalCallId: bulkPayCallId, paymentReference: bulkPayRef || undefined });
              }}
              disabled={bulkMarkPaid.isPending}
            >
              {bulkMarkPaid.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing...</> : "Confirm — Mark All Paid"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Capital Call Payment Dialog */}
      <Dialog open={recordPaymentOpen} onOpenChange={setRecordPaymentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          {selectedResponse && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
                <p className="font-medium">{selectedResponse.investorName ?? "Investor"}</p>
                <div className="flex justify-between text-muted-foreground">
                  <span>Amount Due</span><span className="font-semibold text-foreground">{fmt(selectedResponse.amountDue)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Already Paid</span><span>{fmt(selectedResponse.amountPaid)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Remaining</span><span className="font-semibold text-foreground">{fmt((parseFloat(selectedResponse.amountDue) - parseFloat(selectedResponse.amountPaid)).toFixed(2))}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Amount Paid *</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 50000"
                  value={paymentForm.amountPaid}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amountPaid: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Reference</Label>
                <Input
                  placeholder="Wire ref, cheque #, etc."
                  value={paymentForm.paymentReference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentReference: e.target.value })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecordPaymentOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!selectedResponse || !paymentForm.amountPaid) return toast.error("Enter an amount");
                recordPayment.mutate({
                  responseId: selectedResponse.id,
                  amountPaid: parseFloat(paymentForm.amountPaid).toFixed(2),
                  paymentReference: paymentForm.paymentReference || undefined,
                });
              }}
              disabled={recordPayment.isPending}
            >
              {recordPayment.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Recording...</> : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Capital Call Dialog */}
      <Dialog open={showCapitalCall} onOpenChange={setShowCapitalCall}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Capital Call</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Total Amount *</Label>
              <Input placeholder="e.g. 500000" value={ccForm.totalAmount} onChange={(e) => setCcForm({ ...ccForm, totalAmount: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Due Date *</Label>
              <Input type="date" value={ccForm.dueDate} onChange={(e) => setCcForm({ ...ccForm, dueDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input placeholder="Optional notes for investors" value={ccForm.notes} onChange={(e) => setCcForm({ ...ccForm, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCapitalCall(false)}>Cancel</Button>
            <Button onClick={() => createCapitalCall.mutate({ fundId, totalAmount: ccForm.totalAmount, dueDate: new Date(ccForm.dueDate), notes: ccForm.notes })} disabled={createCapitalCall.isPending}>
              {createCapitalCall.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating...</> : "Create Capital Call"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Distribution Dialog */}
      <Dialog open={showDistribution} onOpenChange={setShowDistribution}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Distribution</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Distribution Type *</Label>
              <Select value={distForm.distributionType} onValueChange={(v) => setDistForm({ ...distForm, distributionType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="interest">Interest</SelectItem>
                  <SelectItem value="principal_return">Principal Return</SelectItem>
                  <SelectItem value="capital_gain">Capital Gain</SelectItem>
                  <SelectItem value="return_of_capital">Return of Capital</SelectItem>
                  <SelectItem value="special">Special Distribution</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Period Start *</Label>
                <Input type="date" value={distForm.periodStart} onChange={(e) => setDistForm({ ...distForm, periodStart: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Period End *</Label>
                <Input type="date" value={distForm.periodEnd} onChange={(e) => setDistForm({ ...distForm, periodEnd: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Total Amount *</Label>
              <Input placeholder="e.g. 25000" value={distForm.totalAmount} onChange={(e) => setDistForm({ ...distForm, totalAmount: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Declared Date *</Label>
              <Input type="date" value={distForm.declaredDate} onChange={(e) => setDistForm({ ...distForm, declaredDate: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDistribution(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!distForm.periodStart || !distForm.periodEnd || !distForm.totalAmount) return toast.error("Please fill all required fields");
              createDistribution.mutate({
                fundId,
                distributionType: distForm.distributionType as "interest" | "principal_return" | "capital_gain" | "return_of_capital" | "special",
                periodStart: new Date(distForm.periodStart),
                periodEnd: new Date(distForm.periodEnd),
                totalAmount: distForm.totalAmount,
                declaredDate: new Date(distForm.declaredDate),
                notes: distForm.notes,
              });
            }} disabled={createDistribution.isPending}>
              {createDistribution.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating...</> : "Create Distribution"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
