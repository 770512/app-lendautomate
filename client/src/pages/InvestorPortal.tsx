import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, BarChart3, Building2, Check, Copy, DollarSign, Download, ExternalLink, Loader2, TrendingUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { MetricsWidget } from "@/components/MetricsWidget";
import { trpc } from "@/lib/trpc";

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
  const [, navigate] = useLocation();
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
  
  // Use investor-specific endpoints instead of admin endpoints
  const { data: investorList, isLoading: loadingList, error: listError } = trpc.investor.listMyInvestments.useQuery(
    {},
    {
      onError: (error: any) => {
        // Handle 401 errors - redirect to login
        if (error?.data?.code === "UNAUTHORIZED") {
          toast.error("Session expired. Please log in again.");
          navigate("/login");
        }
      }
    }
  );

  const { data: portal, isLoading: loadingPortal, error: portalError } = trpc.investor.getPortalData.useQuery(
    { investorId: selectedId! },
    { 
      enabled: !!selectedId,
      onError: (error: any) => {
        if (error?.data?.code === "UNAUTHORIZED") {
          toast.error("Session expired. Please log in again.");
          navigate("/login");
        }
      }
    }
  );

  // Handle authentication errors
  if (listError || portalError) {
    const error = listError || portalError;
    if ((error as any)?.data?.code === "UNAUTHORIZED") {
      return (
        <div className="p-6 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Session Expired</h2>
          <p className="text-muted-foreground mb-4">Your session has expired. Please log in again to continue.</p>
          <Link href="/login" className="text-primary underline">Go to login</Link>
        </div>
      );
    }
  }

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
            <p className="text-muted-foreground mt-1">Select an investment to view details</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5">
              <span className="text-xs text-muted-foreground font-mono truncate max-w-[220px]">{portalUrl}</span>
              <button
                onClick={handleCopy}
                className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy investor portal link"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {!investorList || investorList.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              No investments found.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {investorList.map((inv: any) => (
              <Card
                key={inv.id}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => setSelectedId(inv.id)}
              >
                <CardHeader>
                  <CardTitle className="text-lg">{inv.fundName || "Investment"}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Committed:</span>
                    <span className="font-semibold">{fmtUSD(inv.commitmentAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Invested:</span>
                    <span className="font-semibold">{fmtUSD(inv.investedAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Current Value:</span>
                    <span className="font-semibold text-green-600">{fmtUSD(inv.currentValue)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        </div>
      </>
    );
  }

  // Portal detail view
  if (loadingPortal) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </div>
    );
  }

  if (!portal) {
    return (
      <div className="p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold mb-2">No Data Available</h2>
        <p className="text-muted-foreground mb-4">Unable to load investment details.</p>
        <button
          onClick={() => setSelectedId(null)}
          className="text-primary underline"
        >
          Back to investments
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{portal.fundName}</h1>
          <p className="text-muted-foreground">Investment Portfolio</p>
        </div>
        <button
          onClick={() => setSelectedId(null)}
          className="px-4 py-2 border rounded-lg hover:bg-muted transition-colors"
        >
          Back
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Committed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtUSD(portal.commitmentAmount)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Invested</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtUSD(portal.investedAmount)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Current Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{fmtUSD(portal.currentValue)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">NAV</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtNum(portal.nav, 4)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="distributions" className="w-full">
        <TabsList>
          <TabsTrigger value="distributions">Distributions</TabsTrigger>
          <TabsTrigger value="capital-calls">Capital Calls</TabsTrigger>
          <TabsTrigger value="nav-history">NAV History</TabsTrigger>
        </TabsList>

        {/* Distributions Tab */}
        <TabsContent value="distributions">
          <Card>
            <CardHeader>
              <CardTitle>Distribution History</CardTitle>
            </CardHeader>
            <CardContent>
              {portal.distributions && portal.distributions.length > 0 ? (
                <div className="space-y-2">
                  {portal.distributions.map((dist: any, i: number) => (
                    <div key={i} className="flex justify-between items-center p-3 border rounded">
                      <div>
                        <p className="font-medium">{fmtDate(dist.date)}</p>
                        <p className="text-sm text-muted-foreground">{dist.type}</p>
                      </div>
                      <p className="font-semibold">{fmtUSD(dist.amount)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No distributions yet</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Capital Calls Tab */}
        <TabsContent value="capital-calls">
          <Card>
            <CardHeader>
              <CardTitle>Capital Call Notices</CardTitle>
            </CardHeader>
            <CardContent>
              {portal.capitalCalls && portal.capitalCalls.length > 0 ? (
                <div className="space-y-2">
                  {portal.capitalCalls.map((cc: any) => (
                    <div key={cc.id} className="flex justify-between items-center p-3 border rounded">
                      <div>
                        <p className="font-medium">{fmtUSD(cc.amount)}</p>
                        <p className="text-sm text-muted-foreground">Due: {fmtDate(cc.dueDate)}</p>
                      </div>
                      <Badge variant={ccStatusVariant(cc.status)}>{cc.status}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No capital calls</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* NAV History Tab */}
        <TabsContent value="nav-history">
          <Card>
            <CardHeader>
              <CardTitle>NAV History</CardTitle>
            </CardHeader>
            <CardContent>
              {portal.navHistory && portal.navHistory.length > 0 ? (
                <div className="space-y-2">
                  {portal.navHistory.map((nav: any, i: number) => (
                    <div key={i} className="flex justify-between items-center p-3 border rounded">
                      <p className="text-muted-foreground">{fmtDate(nav.date)}</p>
                      <p className="font-semibold">{fmtNum(nav.nav, 4)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No NAV history available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
