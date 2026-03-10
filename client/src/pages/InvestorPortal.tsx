import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, BarChart3, Building2, Check, Copy, DollarSign, Download, ExternalLink, Loader2, TrendingUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { MetricsWidget } from "@/components/MetricsWidget";

const fmtNum = (v: number | string | null | undefined, dec = 2) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Number(v ?? 0));
const fmtUSD = (v: number | string | null | undefined) => "$" + fmtNum(v);
const fmtDate = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString() : "—");

// Status badge colour mapping for capital call responses
const ccStatusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
  if (s === "paid") return "default";
  if (s === "partial") return "secondary";
  if (s === "overdue") return "destructive";
  return "outline";
};

export default function InvestorPortal() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const portalUrl = `${window.location.origin}/investor/login`;
  const handleCopy = () => {
    navigator.clipboard.writeText(portalUrl).then(() => {
      setCopied(true);
      toast.success("Portal link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => toast.error("Failed to copy link"));
  };
  const [downloadingPdf, setDownloadingPdf] = useState<number | null>(null);
  const generatePdfMutation = trpc.funds.generateCapitalCallNoticePdf.useMutation();
  const handleDownloadNotice = async (responseId: number, investorId: number) => {
    setDownloadingPdf(responseId);
    try {
      const result = await generatePdfMutation.mutateAsync({ capitalCallResponseId: responseId, investorId });
      const bytes = Uint8Array.from(atob(result.pdfBase64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded", { description: result.filename });
    } catch {
      toast.error("Failed to generate PDF notice.");
    } finally {
      setDownloadingPdf(null);
    }
  };

  const { data: investorList, isLoading: loadingList } = trpc.funds.listInvestors.useQuery({});
  const { data: portal, isLoading: loadingPortal } = trpc.funds.getInvestorPortal.useQuery(
    { investorId: selectedId! },
    { enabled: !!selectedId }
  );

  if (loadingList) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-3 gap-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </div>
    );
  }

  // Investor picker
  if (!selectedId) {
    return (
      <>
        <div className="bg-white border-b sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <MetricsWidget compact={true} showTrends={false} />
          </div>
        </div>
        <div className="p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">Investor Portal</h1>
            <p className="text-muted-foreground mt-1">Select an investor to view their portfolio</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5">
              <span className="text-xs text-muted-foreground font-mono truncate max-w-[220px]">{portalUrl}</span>
              <button
                onClick={handleCopy}
                className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy investor portal link"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <a
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Preview
            </a>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(investorList ?? []).map((inv) => (
            <Card key={inv.id} className="cursor-pointer hover:border-primary transition-colors" onClick={() => setSelectedId(inv.id)}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">{inv.name}</p>
                    <p className="text-sm text-muted-foreground">{inv.email}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2 flex-wrap">
                  <Badge variant={inv.kycStatus === "approved" ? "default" : "secondary"}>KYC: {inv.kycStatus}</Badge>
                  <Badge variant={inv.status === "active" ? "default" : "secondary"}>{inv.status}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
          {(investorList ?? []).length === 0 && (
            <div className="col-span-3 text-center py-12 text-muted-foreground">
              No investors found. <Link href="/investors" className="text-primary underline">Create an investor</Link> first.
            </div>
          )}
        </div>
        </div>
      </>
    );
  }

  if (loadingPortal || !portal) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const { investor, subscriptions, distributions, summary } = portal;
  // Extended fields returned by the enhanced getInvestorPortalData
  const capitalCalls = (portal as Record<string, unknown>).capitalCalls as Array<{
    id: number; capitalCallId: number; amountDue: string; amountPaid: string; status: string;
    call: { id: number; callNumber: number; dueDate: Date | string; totalAmount: string; description?: string | null; status: string } | null;
  }> | undefined;
  const navHistoryByFund = (portal as Record<string, unknown>).navHistoryByFund as Record<number, Array<{ calculatedAt: Date | string; navPerUnit: string; totalNav: string }>> | undefined;
  const pendingCapitalCalls = (summary as Record<string, unknown>).pendingCapitalCalls as number | undefined;

  // Build fund name map from subscriptions
  const fundNameMap: Record<number, string> = {};
  subscriptions.forEach((sub) => {
    if (sub.fund?.name) fundNameMap[sub.fundId] = sub.fund.name;
  });

  const pendingCCCount = (capitalCalls ?? []).filter(r => r.status === "pending" || r.status === "partial" || r.status === "overdue").length;

  return (
    <>
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <MetricsWidget compact={true} showTrends={false} />
        </div>
      </div>
      <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => setSelectedId(null)} className="text-sm text-muted-foreground hover:text-foreground mb-1">
            ← Back to investor list
          </button>
          <h1 className="text-2xl font-bold">{investor.name}</h1>
          <p className="text-muted-foreground">{investor.email} · <span className="capitalize">{investor.investorType}</span></p>
        </div>
        <div className="flex gap-2">
          <Badge variant={investor.kycStatus === "approved" ? "default" : "secondary"}>KYC: {investor.kycStatus}</Badge>
          <Badge variant={investor.accreditedStatus === "accredited" ? "default" : "secondary"}>{investor.accreditedStatus}</Badge>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Committed", value: fmtUSD(summary.totalCommitted), icon: DollarSign, bg: "bg-blue-100", color: "text-blue-600" },
          { label: "Total Funded", value: fmtUSD(summary.totalFunded), icon: TrendingUp, bg: "bg-green-100", color: "text-green-600" },
          { label: "Total Distributed", value: fmtUSD(summary.totalDistributed), icon: BarChart3, bg: "bg-purple-100", color: "text-purple-600" },
          {
            label: "Pending Capital Calls",
            value: fmtUSD(pendingCapitalCalls ?? 0),
            icon: pendingCapitalCalls ? AlertCircle : Building2,
            bg: pendingCapitalCalls ? "bg-red-100" : "bg-amber-100",
            color: pendingCapitalCalls ? "text-red-600" : "text-amber-600",
          },
        ].map((m) => (
          <Card key={m.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${m.bg}`}><m.icon className={`w-5 h-5 ${m.color}`} /></div>
              <div>
                <p className="text-sm text-muted-foreground">{m.label}</p>
                <p className="text-xl font-bold">{m.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* KYC Warning */}
      {investor.kycStatus !== "approved" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="font-medium text-amber-800">KYC Verification {investor.kycStatus === "pending" ? "Pending" : "Required"}</p>
          <p className="text-sm text-amber-700 mt-1">Status: <strong>{investor.kycStatus}</strong>. Contact your fund manager to complete verification before subscribing to new funds.</p>
        </div>
      )}

      {/* Pending capital call alert */}
      {pendingCCCount > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium text-red-800">{pendingCCCount} Pending Capital Call{pendingCCCount > 1 ? "s" : ""}</p>
            <p className="text-sm text-red-700 mt-1">You have outstanding capital call obligations totalling <strong>{fmtUSD(pendingCapitalCalls)}</strong>. Please review the Capital Calls tab.</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="subscriptions">
        <TabsList>
          <TabsTrigger value="subscriptions">Fund Positions ({subscriptions.length})</TabsTrigger>
          <TabsTrigger value="distributions">Distributions ({distributions.length})</TabsTrigger>
          <TabsTrigger value="capital-calls">
            Capital Calls {pendingCCCount > 0 ? <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[10px]">{pendingCCCount}</span> : ""}
          </TabsTrigger>
          {navHistoryByFund && Object.keys(navHistoryByFund).length > 0 && (
            <TabsTrigger value="nav-history">NAV History</TabsTrigger>
          )}
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        {/* Subscriptions */}
        <TabsContent value="subscriptions" className="mt-4">
          <Card>
            <CardHeader><CardTitle>Fund Positions</CardTitle></CardHeader>
            <CardContent>
              {subscriptions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No fund positions found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs">
                        <th className="text-left py-2 pr-4">Fund</th>
                        <th className="text-right py-2 pr-4">Committed</th>
                        <th className="text-right py-2 pr-4">Funded</th>
                        <th className="text-right py-2 pr-4">Units</th>
                        <th className="text-right py-2 pr-4">Ownership %</th>
                        <th className="text-center py-2 pr-4">DRIP</th>
                        <th className="text-center py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscriptions.map((sub) => (
                        <tr key={sub.id} className="border-b hover:bg-muted/30">
                          <td className="py-2 pr-4 font-medium">{sub.fund?.name ?? `Fund #${sub.fundId}`}</td>
                          <td className="py-2 pr-4 text-right">{fmtUSD(sub.committedAmount)}</td>
                          <td className="py-2 pr-4 text-right">{fmtUSD(sub.fundedAmount)}</td>
                          <td className="py-2 pr-4 text-right">{fmtNum(sub.unitsOwned, 4)}</td>
                          <td className="py-2 pr-4 text-right">{(parseFloat(sub.ownershipPct ?? "0") * 100).toFixed(2)}%</td>
                          <td className="py-2 pr-4 text-center">
                            <Badge variant={sub.dripEnabled ? "default" : "outline"}>{sub.dripEnabled ? "On" : "Off"}</Badge>
                          </td>
                          <td className="py-2 text-center">
                            <Badge variant={sub.status === "active" ? "default" : "secondary"}>{sub.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Distributions */}
        <TabsContent value="distributions" className="mt-4">
          <Card>
            <CardHeader><CardTitle>Distribution History</CardTitle></CardHeader>
            <CardContent>
              {distributions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No distributions found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs">
                        <th className="text-left py-2 pr-4">Fund</th>
                        <th className="text-left py-2 pr-4">Type</th>
                        <th className="text-left py-2 pr-4">Period</th>
                        <th className="text-right py-2 pr-4">Gross</th>
                        <th className="text-right py-2 pr-4">Net</th>
                        <th className="text-center py-2 pr-4">DRIP</th>
                        <th className="text-center py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {distributions.map((alloc) => (
                        <tr key={alloc.id} className="border-b hover:bg-muted/30">
                          <td className="py-2 pr-4 font-medium">
                            {alloc.distribution ? (fundNameMap[alloc.distribution.fundId] ?? `Fund #${alloc.distribution.fundId}`) : "—"}
                          </td>
                          <td className="py-2 pr-4">
                            <Badge variant="outline">{alloc.distribution?.distributionType?.replace(/_/g, " ") ?? "—"}</Badge>
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground text-xs">
                            {alloc.distribution ? `${fmtDate(alloc.distribution.periodStart)} – ${fmtDate(alloc.distribution.periodEnd)}` : "—"}
                          </td>
                          <td className="py-2 pr-4 text-right">{fmtUSD(alloc.grossAmount)}</td>
                          <td className="py-2 pr-4 text-right">{fmtUSD(alloc.netAmount)}</td>
                          <td className="py-2 pr-4 text-center">
                            <Badge variant={alloc.paymentMethod === "drip" ? "default" : "outline"}>{alloc.paymentMethod === "drip" ? "DRIP" : "Cash"}</Badge>
                          </td>
                          <td className="py-2 text-center">
                            <Badge variant={alloc.status === "paid" ? "default" : "secondary"}>{alloc.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Capital Calls */}
        <TabsContent value="capital-calls" className="mt-4">
          <Card>
            <CardHeader><CardTitle>Capital Call Notices</CardTitle></CardHeader>
            <CardContent>
              {!capitalCalls || capitalCalls.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No capital calls found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs">
                        <th className="text-left py-2 pr-4">Call #</th>
                        <th className="text-left py-2 pr-4">Due Date</th>
                        <th className="text-right py-2 pr-4">Amount Due</th>
                        <th className="text-right py-2 pr-4">Amount Paid</th>
                        <th className="text-right py-2 pr-4">Remaining</th>
                        <th className="text-center py-2">Status</th>
                        <th className="text-center py-2">Notice</th>
                      </tr>
                    </thead>
                    <tbody>
                      {capitalCalls.map((cc) => {
                        const remaining = parseFloat(cc.amountDue) - parseFloat(cc.amountPaid);
                        return (
                          <tr key={cc.id} className="border-b hover:bg-muted/30">
                            <td className="py-2 pr-4 font-medium">
                              {cc.call ? `Call #${cc.call.callNumber}` : `CC #${cc.capitalCallId}`}
                            </td>
                            <td className="py-2 pr-4 text-muted-foreground">{fmtDate(cc.call?.dueDate)}</td>
                            <td className="py-2 pr-4 text-right font-medium">{fmtUSD(cc.amountDue)}</td>
                            <td className="py-2 pr-4 text-right text-green-600">{fmtUSD(cc.amountPaid)}</td>
                            <td className={`py-2 pr-4 text-right font-semibold ${remaining > 0 ? "text-red-600" : "text-muted-foreground"}`}>
                              {remaining > 0 ? fmtUSD(remaining) : "—"}
                            </td>
                            <td className="py-2 text-center">
                              <Badge variant={ccStatusVariant(cc.status)}>{cc.status}</Badge>
                            </td>
                            <td className="py-2 text-center">
                              <button
                                onClick={() => handleDownloadNotice(cc.id, selectedId!)}
                                disabled={downloadingPdf === cc.id}
                                className="inline-flex items-center gap-1 text-xs text-primary hover:underline disabled:opacity-50"
                              >
                                {downloadingPdf === cc.id
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : <Download className="h-3 w-3" />}
                                PDF
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* NAV History */}
        {navHistoryByFund && Object.keys(navHistoryByFund).length > 0 && (
          <TabsContent value="nav-history" className="mt-4">
            <div className="space-y-4">
              {Object.entries(navHistoryByFund).map(([fundId, history]) => (
                <Card key={fundId}>
                  <CardHeader>
                    <CardTitle className="text-base">{fundNameMap[Number(fundId)] ?? `Fund #${fundId}`} — NAV History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {history.length === 0 ? (
                      <p className="text-center text-muted-foreground py-4">No NAV history available.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b text-muted-foreground text-xs">
                              <th className="text-left py-2 pr-4">Date</th>
                              <th className="text-right py-2 pr-4">NAV per Unit</th>
                              <th className="text-right py-2">Total NAV</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...history].reverse().map((row, i) => (
                              <tr key={i} className="border-b hover:bg-muted/30">
                                <td className="py-2 pr-4 text-muted-foreground">{fmtDate(row.calculatedAt)}</td>
                                <td className="py-2 pr-4 text-right font-medium">{fmtUSD(row.navPerUnit)}</td>
                                <td className="py-2 text-right">{fmtUSD(row.totalNav)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        )}

        {/* Profile */}
        <TabsContent value="profile" className="mt-4">
          <Card>
            <CardHeader><CardTitle>Investor Profile</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">Contact</h3>
                  {[
                    ["Name", investor.name],
                    ["Email", investor.email],
                    ["Phone", investor.phone ?? "—"],
                    ["Address", investor.address ?? "—"],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium">{val}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-3">
                  <h3 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">Compliance</h3>
                  {[
                    ["Investor Type", <span className="capitalize">{investor.investorType}</span>],
                    ["Accredited", <Badge variant={investor.accreditedStatus === "accredited" ? "default" : "secondary"} className="text-xs">{investor.accreditedStatus}</Badge>],
                    ["KYC Status", <Badge variant={investor.kycStatus === "approved" ? "default" : "secondary"} className="text-xs">{investor.kycStatus}</Badge>],
                    ["KYC Approved", fmtDate(investor.kycApprovedAt)],
                    ["KYC Expires", fmtDate(investor.kycExpiresAt)],
                    ["Tax Country", investor.taxCountry],
                    ["Withholding Rate", investor.withholdingRate ? `${(parseFloat(investor.withholdingRate) * 100).toFixed(1)}%` : "—"],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="flex justify-between text-sm items-center">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </>
  );
}
