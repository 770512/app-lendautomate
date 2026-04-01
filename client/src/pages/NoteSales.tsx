import { useState } from "react";
import { trpc } from "@/lib/trpc";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, FileText, ArrowRight, Download, Loader2, TrendingUp, DollarSign, Package } from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft:             { label: "Draft",              color: "text-slate-600",  bg: "bg-slate-100" },
  due_diligence:     { label: "Due Diligence",      color: "text-blue-700",   bg: "bg-blue-100" },
  loi_signed:        { label: "LOI Signed",         color: "text-violet-700", bg: "bg-violet-100" },
  purchase_agreement:{ label: "Purchase Agreement", color: "text-amber-700",  bg: "bg-amber-100" },
  closed:            { label: "Closed",             color: "text-green-700",  bg: "bg-green-100" },
  cancelled:         { label: "Cancelled",          color: "text-red-700",    bg: "bg-red-100" },
};

const PIPELINE_STAGES = ["draft", "due_diligence", "loi_signed", "purchase_agreement", "closed"];

type NoteSale = {
  id: number;
  referenceNumber: string;
  status: string;
  buyerName?: string | null;
  buyerEmail?: string | null;
  askingPrice?: string | null;
  agreedPrice?: string | null;
  closingDate?: string | null;
  notes?: string | null;
  createdAt: Date;
};

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: "text-gray-600", bg: "bg-gray-100" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cfg.bg} ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function NoteSales() {
  const utils = trpc.useUtils();

  const [showCreate, setShowCreate] = useState(false);
  const [selectedSale, setSelectedSale] = useState<NoteSale | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Form state
  const [form, setForm] = useState({
    buyerName: "",
    buyerEmail: "",
    buyerPhone: "",
    askingPrice: "",
    notes: "",
    loanIds: "" as string, // comma-separated loan IDs
  });

  // ── Queries ──────────────────────────────────────────────────────────────────
  const { data: sales = [], isLoading } = trpc.noteSales.list.useQuery({
    status: filterStatus === "all" ? undefined : filterStatus as never,
    limit: 100,
  });

  const { data: saleDetail } = trpc.noteSales.get.useQuery(
    { id: selectedSale?.id ?? 0 },
    { enabled: !!selectedSale }
  );

  const { data: validTransitions = [] } = trpc.noteSales.getValidTransitions.useQuery(
    { id: selectedSale?.id ?? 0 },
    { enabled: !!selectedSale }
  );

  // ── Mutations ─────────────────────────────────────────────────────────────────
  const createMutation = trpc.noteSales.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Note sale ${data.referenceNumber} created`);
      utils.noteSales.list.invalidate();
      setShowCreate(false);
      setForm({ buyerName: "", buyerEmail: "", buyerPhone: "", askingPrice: "", notes: "", loanIds: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  const advanceMutation = trpc.noteSales.advanceStatus.useMutation({
    onSuccess: (data) => {
      toast.success(`Status advanced to ${STATUS_CONFIG[data.newStatus]?.label ?? data.newStatus}`);
      utils.noteSales.list.invalidate();
      utils.noteSales.get.invalidate({ id: selectedSale?.id });
      utils.noteSales.getValidTransitions.invalidate({ id: selectedSale?.id });
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: tapeData, isLoading: tapeLoading } = trpc.noteSales.generatePackageTape.useQuery(
    { id: selectedSale?.id ?? 0 },
    { enabled: false }
  );

  // ── Helpers ───────────────────────────────────────────────────────────────────
  function downloadTape() {
    if (!tapeData?.csv) return;
    const blob = new Blob([tapeData.csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedSale?.referenceNumber ?? "loan-tape"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCreate() {
    const loanIds = form.loanIds
      .split(",")
      .map(s => parseInt(s.trim()))
      .filter(n => !isNaN(n) && n > 0);
    if (!loanIds.length) {
      toast({ title: "Please enter at least one loan ID", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      buyerName: form.buyerName || undefined,
      buyerEmail: form.buyerEmail || undefined,
      buyerPhone: form.buyerPhone || undefined,
      askingPrice: form.askingPrice || undefined,
      notes: form.notes || undefined,
      loanIds,
    });
  }

  // ── Pipeline view ─────────────────────────────────────────────────────────────
  const pipelineByStage = PIPELINE_STAGES.reduce((acc, stage) => {
    acc[stage] = (sales as NoteSale[]).filter(s => s.status === stage);
    return acc;
  }, {} as Record<string, NoteSale[]>);

  const totalUpb = (sales as NoteSale[]).reduce((s, n) => s + parseFloat(n.askingPrice ?? "0"), 0);
  const closedCount = (sales as NoteSale[]).filter(s => s.status === "closed").length;

  return (
    <>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-foreground">Note Sale Pipeline</h1>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Manage secondary market note sale packages from due diligence through closing
            </p>
          </div>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-2" /> New Note Sale
          </Button>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <Package className="w-8 h-8 text-blue-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Active Packages</p>
                  <p className="text-2xl font-bold">{(sales as NoteSale[]).filter(s => !["closed","cancelled"].includes(s.status)).length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <DollarSign className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Total Asking Price</p>
                  <p className="text-2xl font-bold">${(totalUpb / 1e6).toFixed(1)}M</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-8 h-8 text-violet-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Closed This Year</p>
                  <p className="text-2xl font-bold">{closedCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-3">
          <Label className="text-sm text-muted-foreground">Filter:</Label>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Pipeline board */}
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="grid grid-cols-5 gap-4 overflow-x-auto">
            {PIPELINE_STAGES.map(stage => (
              <div key={stage} className="min-w-[200px]">
                <div className={`rounded-t px-3 py-2 text-xs font-semibold ${STATUS_CONFIG[stage]?.bg} ${STATUS_CONFIG[stage]?.color}`}>
                  {STATUS_CONFIG[stage]?.label} ({pipelineByStage[stage]?.length ?? 0})
                </div>
                <div className="bg-muted/30 rounded-b p-2 space-y-2 min-h-[200px]">
                  {(pipelineByStage[stage] ?? []).map(sale => (
                    <div
                      key={sale.id}
                      className="bg-card border rounded p-3 cursor-pointer hover:shadow-sm transition-shadow"
                      onClick={() => setSelectedSale(sale)}
                    >
                      <p className="text-xs font-mono font-semibold text-muted-foreground">{sale.referenceNumber}</p>
                      {sale.buyerName && <p className="text-sm font-medium mt-1 truncate">{sale.buyerName}</p>}
                      {sale.askingPrice && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Ask: ${parseFloat(sale.askingPrice).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Note Sale Package</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Buyer Name</Label>
                <Input value={form.buyerName} onChange={e => setForm(f => ({ ...f, buyerName: e.target.value }))} placeholder="Acme Capital LLC" />
              </div>
              <div className="space-y-1">
                <Label>Buyer Email</Label>
                <Input type="email" value={form.buyerEmail} onChange={e => setForm(f => ({ ...f, buyerEmail: e.target.value }))} placeholder="buyer@example.com" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Buyer Phone</Label>
                <Input value={form.buyerPhone} onChange={e => setForm(f => ({ ...f, buyerPhone: e.target.value }))} placeholder="555-0100" />
              </div>
              <div className="space-y-1">
                <Label>Asking Price ($)</Label>
                <Input value={form.askingPrice} onChange={e => setForm(f => ({ ...f, askingPrice: e.target.value }))} placeholder="1500000" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Loan IDs <span className="text-muted-foreground text-xs">(comma-separated)</span></Label>
              <Input value={form.loanIds} onChange={e => setForm(f => ({ ...f, loanIds: e.target.value }))} placeholder="101, 102, 103" />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="Internal notes about this package..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Package
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      {selectedSale && (
        <Dialog open={!!selectedSale} onOpenChange={() => setSelectedSale(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <FileText className="w-5 h-5" />
                {selectedSale.referenceNumber}
                <StatusBadge status={selectedSale.status} />
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Buyer info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Buyer</p>
                  <p className="font-medium">{selectedSale.buyerName ?? "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Email</p>
                  <p className="font-medium">{selectedSale.buyerEmail ?? "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Asking Price</p>
                  <p className="font-medium">{selectedSale.askingPrice ? `$${parseFloat(selectedSale.askingPrice).toLocaleString()}` : "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Agreed Price</p>
                  <p className="font-medium">{selectedSale.agreedPrice ? `$${parseFloat(selectedSale.agreedPrice).toLocaleString()}` : "—"}</p>
                </div>
              </div>
              {/* Loans */}
              {saleDetail && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Loans in Package ({saleDetail.loans.length})</p>
                  <div className="max-h-40 overflow-y-auto rounded border divide-y text-sm">
                    {saleDetail.loans.map(l => (
                      <div key={l.id} className="flex items-center justify-between px-3 py-2">
                        <span className="font-mono text-xs">Loan #{l.loanId}</span>
                        <span className="text-muted-foreground">${parseFloat(l.currentUpb ?? "0").toLocaleString()} UPB</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Workflow transitions */}
              {validTransitions.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Advance Stage</p>
                  <div className="flex flex-wrap gap-2">
                    {validTransitions.map(next => (
                      <Button
                        key={next}
                        size="sm"
                        variant="outline"
                        disabled={advanceMutation.isPending}
                        onClick={() => advanceMutation.mutate({ id: selectedSale.id, toStatus: next as never })}
                      >
                        <ArrowRight className="w-3 h-3 mr-1" />
                        {STATUS_CONFIG[next]?.label ?? next}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={downloadTape} disabled={tapeLoading}>
                {tapeLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                Download Loan Tape
              </Button>
              <Button variant="outline" onClick={() => setSelectedSale(null)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
