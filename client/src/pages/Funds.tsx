import { useState } from "react";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, TrendingUp, Users, DollarSign, Building2, Loader2, BarChart3, Sparkles } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { FloatingCopilot } from '@/components/FloatingCopilot';
import { FundCopilot } from '@/components/FundCopilot';

const FUND_TYPE_LABELS: Record<string, string> = {
  mortgage_fund: "Mortgage Fund",
  mortgage_investment_corporation: "Mortgage Investment Corporation",
  syndication: "Syndication",
  reit: "REIT",
  private_credit: "Private Credit",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  closed: "bg-slate-100 text-slate-700",
  winding_down: "bg-red-100 text-red-800",
};

function fmt(val: string | number | null | undefined, decimals = 0) {
  const n = parseFloat(String(val ?? "0"));
  return isNaN(n) ? "$0" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export default function Funds() {
  const helpTemplate = useHelpTemplate('funds');
  const { hasModule: hasFunds, isLoading: fundsLoading } = useModuleAccess("funds");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", fundType: "mortgage_fund", currency: "USD",
    jurisdiction: "US", targetSize: "", inceptionDate: new Date().toISOString().slice(0, 10),
  });
  const [selectedFundId, setSelectedFundId] = useState<number | null>(null);

  const { data: funds, isLoading, refetch } = trpc.funds.listFunds.useQuery({ });
  const { data: stats } = trpc.funds.getStats.useQuery();
  const { data: callProgress } = trpc.funds.getLatestCallProgress.useQuery();
  const callProgressMap = new Map((callProgress ?? []).map((c) => [c.fundId, c]));
  const createFund = trpc.funds.createFund.useMutation({
    onSuccess: () => { toast.success("Fund created successfully"); setShowCreate(false); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const handleCreate = () => {
    if (!form.name || !form.targetSize) return toast.error("Name and target size are required");
    createFund.mutate({
      ...form,
      targetSize: form.targetSize,
      inceptionDate: new Date(form.inceptionDate),
      fundType: form.fundType as "mortgage_fund" | "mortgage_investment_corporation" | "syndication" | "reit" | "private_credit",
      currency: form.currency as "USD" | "CAD",
      jurisdiction: form.jurisdiction as "US" | "CA",
    });
  };

  if (fundsLoading) return null;
  if (!hasFunds) return <UpgradePrompt module="funds" />;

  return (
    <div className="p-6 space-y-6">{/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fund Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage mortgage funds, investor capital, and distributions</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="h-4 w-4" /> New Fund
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Funds", value: stats?.totalFunds ?? 0, icon: Building2, color: "text-blue-600" },
          { label: "Total AUM", value: fmt(stats?.totalAUM), icon: DollarSign, color: "text-emerald-600" },
          { label: "Active Investors", value: stats?.totalInvestors ?? 0, icon: Users, color: "text-violet-600" },
          { label: "Distributions YTD", value: fmt(stats?.totalCommitted), icon: TrendingUp, color: "text-amber-600" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-muted ${s.color}`}><s.icon className="h-5 w-5" /></div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-lg font-bold text-foreground">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Fund Cards */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : !funds?.length ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">No funds yet</p>
            <p className="text-sm text-muted-foreground mt-1">Create your first fund to start managing investor capital</p>
            <Button className="mt-4 gap-2" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" /> Create Fund</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {funds.map((fund) => (
            <Link key={fund.id} href={`/funds/${fund.id}`}>
              <Card className="cursor-pointer hover:shadow-md transition-shadow border-border">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-semibold text-foreground">{fund.name}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">{FUND_TYPE_LABELS[fund.fundType] ?? fund.fundType} · {fund.currency}</p>
                    </div>
                    <Badge className={STATUS_COLORS[fund.status] ?? ""}>{fund.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Target Size</p>
                      <p className="text-sm font-semibold text-foreground">{fmt(fund.targetSize)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Called Capital</p>
                      <p className="text-sm font-semibold text-foreground">{fmt(fund.calledCapital)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">NAV / Unit</p>
                      <p className="text-sm font-semibold text-foreground">{fmt(fund.navPerUnit, 4)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Units</p>
                      <p className="text-sm font-semibold text-foreground">{parseFloat(fund.totalUnits ?? "0").toLocaleString()}</p>
                    </div>
                  </div>
                  {/* Capital utilization bar */}
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Capital Utilization</span>
                      <span>{fund.targetSize && parseFloat(fund.targetSize) > 0
                        ? Math.round((parseFloat(fund.calledCapital ?? "0") / parseFloat(fund.targetSize)) * 100) : 0}%</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${fund.targetSize && parseFloat(fund.targetSize) > 0
                          ? Math.min(100, Math.round((parseFloat(fund.calledCapital ?? "0") / parseFloat(fund.targetSize)) * 100)) : 0}%` }}
                      />
                    </div>
                  </div>
                  {/* Latest capital call progress bar */}
                  {callProgressMap.has(fund.id) && (() => {
                    const cp = callProgressMap.get(fund.id)!;
                    const barColor = cp.pct >= 100 ? "bg-emerald-500" : cp.pct >= 50 ? "bg-amber-400" : "bg-red-400";
                    return (
                      <div>
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span className="flex items-center gap-1">
                            <span>Call #{cp.callNumber}</span>
                            <span className={`inline-block w-1.5 h-1.5 rounded-full ${barColor}`} />
                            <span>{cp.status === "fully_funded" ? "fully funded" : cp.status.replace("_", " ")}</span>
                          </span>
                          <span className="font-medium">{cp.pct}% collected</span>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${cp.pct}%` }} />
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground mt-0.5">
                          <span>${cp.amountPaid.toLocaleString("en-US", { maximumFractionDigits: 0 })} collected</span>
                          <span>${cp.totalAmount.toLocaleString("en-US", { maximumFractionDigits: 0 })} called</span>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground pt-1">
                    <div className="flex items-center gap-1">
                      <BarChart3 className="h-3 w-3" />
                      <span>Inception: {new Date(fund.inceptionDate).toLocaleDateString()}</span>
                    </div>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSelectedFundId(fund.id); }}
                      className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                      title="Ask AI about this fund"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Create Fund Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Create New Fund</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Fund Name *</Label>
              <Input placeholder="e.g. Acme Mortgage Fund I" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input placeholder="Brief description of the fund" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fund Type *</Label>
                <Select value={form.fundType} onValueChange={(v) => setForm({ ...form, fundType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mortgage_fund">Mortgage Fund</SelectItem>
                    <SelectItem value="mortgage_investment_corporation">Mortgage Investment Corporation</SelectItem>
                    <SelectItem value="syndication">Syndication</SelectItem>
                    <SelectItem value="reit">REIT</SelectItem>
                    <SelectItem value="private_credit">Private Credit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Target Size *</Label>
                <Input placeholder="e.g. 5000000" value={form.targetSize} onChange={(e) => setForm({ ...form, targetSize: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="CAD">CAD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Jurisdiction</Label>
                <Select value={form.jurisdiction} onValueChange={(v) => setForm({ ...form, jurisdiction: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Inception Date *</Label>
                <Input type="date" value={form.inceptionDate} onChange={(e) => setForm({ ...form, inceptionDate: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createFund.isPending}>
              {createFund.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating...</> : "Create Fund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Copilot for Fund Analysis */}
      {selectedFundId && (
        <FloatingCopilot fundId={selectedFundId} onClose={() => setSelectedFundId(null)} />
      )}
    </div>
  );
}
