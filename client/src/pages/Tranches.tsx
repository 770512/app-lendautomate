/**
 * Feature 7: A/B-Piece (Tranche) Loan Support — UI
 *
 * Embedded as a tab in LoanDetail.tsx.
 * Provides: tranche structure view, waterfall preview, add tranche, add investor.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Layers, Plus, DollarSign, Percent, TrendingUp, Users } from "lucide-react";

interface TranchesPageProps {
  loanId: number;
}

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  interest_only: "Interest Only",
  amortizing: "Amortizing",
  bullet: "Bullet",
};

const PRIORITY_COLORS: Record<number, string> = {
  1: "bg-blue-100 text-blue-800 border-blue-200",
  2: "bg-amber-100 text-amber-800 border-amber-200",
  3: "bg-red-100 text-red-800 border-red-200",
};

export function TranchesPage({ loanId }: TranchesPageProps) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showWaterfallDialog, setShowWaterfallDialog] = useState(false);
  const [waterfallAmount, setWaterfallAmount] = useState("");

  const { data: tranches, refetch } = trpc.tranches.listByLoan.useQuery({ loanId });
  const { data: summary } = trpc.tranches.summary.useQuery({ loanId });
  const { data: waterfall, refetch: refetchWaterfall } = trpc.tranches.previewWaterfall.useQuery(
    { loanId, paymentAmount: parseFloat(waterfallAmount) || 0 },
    { enabled: showWaterfallDialog && parseFloat(waterfallAmount) > 0 }
  );

  const createStructure = trpc.tranches.createStructure.useMutation({
    onSuccess: () => {
      toast.success("Tranche structure created");
      setShowCreateDialog(false);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  // ── Create Tranche Form State ────────────────────────────────────────────
  const [newTranches, setNewTranches] = useState([
    { trancheLabel: "A", priority: 1, principalAmount: "", interestRate: "", paymentType: "interest_only" as const },
    { trancheLabel: "B", priority: 2, principalAmount: "", interestRate: "", paymentType: "interest_only" as const },
  ]);

  const handleCreateSubmit = () => {
    const parsed = newTranches.map(t => ({
      trancheLabel: t.trancheLabel,
      priority: t.priority,
      principalAmount: parseFloat(t.principalAmount),
      interestRate: parseFloat(t.interestRate),
      paymentType: t.paymentType,
    }));

    if (parsed.some(t => isNaN(t.principalAmount) || isNaN(t.interestRate))) {
      toast.error("Please fill in all tranche fields");
      return;
    }

    createStructure.mutate({ loanId, tranches: parsed });
  };

  const hasTranches = tranches && tranches.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Tranche Structure</h3>
        </div>
        <div className="flex gap-2">
          {hasTranches && (
            <Button variant="outline" size="sm" onClick={() => setShowWaterfallDialog(true)}>
              <TrendingUp className="w-4 h-4 mr-1" />
              Waterfall Preview
            </Button>
          )}
          {!hasTranches && (
            <Button size="sm" onClick={() => setShowCreateDialog(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Create Tranche Structure
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground mb-1">Total Principal</div>
            <div className="text-xl font-bold">${summary.totalPrincipal.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground mb-1">Blended Rate</div>
            <div className="text-xl font-bold">{summary.blendedRate.toFixed(2)}%</div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground mb-1">Monthly Interest</div>
            <div className="text-xl font-bold">${summary.totalMonthlyInterest.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground mb-1">Tranches</div>
            <div className="text-xl font-bold">{summary.trancheCount}</div>
          </div>
        </div>
      )}

      {/* Tranche List */}
      {hasTranches ? (
        <div className="space-y-4">
          {tranches.map((tranche) => (
            <div key={tranche.id} className="rounded-lg border p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg border ${PRIORITY_COLORS[tranche.priority] ?? "bg-gray-100 text-gray-800"}`}>
                    {tranche.trancheLabel}
                  </div>
                  <div>
                    <div className="font-semibold">{tranche.trancheLabel}-Piece Tranche</div>
                    <div className="text-sm text-muted-foreground">Priority {tranche.priority} · {PAYMENT_TYPE_LABELS[tranche.paymentType]}</div>
                  </div>
                </div>
                <Badge variant={tranche.status === "active" ? "default" : "secondary"}>
                  {tranche.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <div className="text-xs text-muted-foreground">Principal</div>
                  <div className="font-semibold">${parseFloat(String(tranche.principalAmount)).toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Interest Rate</div>
                  <div className="font-semibold">{parseFloat(String(tranche.interestRate)).toFixed(2)}%</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">LTV Cap</div>
                  <div className="font-semibold">{tranche.ltvCap ? `${parseFloat(String(tranche.ltvCap)).toFixed(1)}%` : "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Investors</div>
                  <div className="font-semibold">{tranche.investors.length}</div>
                </div>
              </div>

              {/* Investors */}
              {tranche.investors.length > 0 && (
                <div className="border-t pt-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                    <Users className="w-3 h-3" />
                    <span>Investor Allocations</span>
                  </div>
                  <div className="space-y-1">
                    {tranche.investors.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between text-sm">
                        <span>{inv.investorName}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground">{parseFloat(String(inv.allocationPct)).toFixed(1)}%</span>
                          <span className="font-medium">${parseFloat(String(inv.allocationAmount)).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 border rounded-lg bg-muted/20">
          <Layers className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium text-muted-foreground">No tranche structure defined</p>
          <p className="text-sm text-muted-foreground mt-1">Create an A/B-piece structure to split this loan across multiple tranches.</p>
          <Button className="mt-4" onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-1" />
            Create Tranche Structure
          </Button>
        </div>
      )}

      {/* Create Tranche Structure Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Tranche Structure</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {newTranches.map((t, idx) => (
              <div key={idx} className="rounded-lg border p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium">{t.trancheLabel}-Piece Tranche</h4>
                  {idx > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setNewTranches(prev => prev.filter((_, i) => i !== idx))}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Label</Label>
                    <Input
                      value={t.trancheLabel}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, trancheLabel: e.target.value } : x))}
                      placeholder="A, B, C..."
                    />
                  </div>
                  <div>
                    <Label>Priority</Label>
                    <Input
                      type="number"
                      value={t.priority}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, priority: parseInt(e.target.value) } : x))}
                      min={1}
                    />
                  </div>
                  <div>
                    <Label>Principal Amount ($)</Label>
                    <Input
                      type="number"
                      value={t.principalAmount}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, principalAmount: e.target.value } : x))}
                      placeholder="700000"
                    />
                  </div>
                  <div>
                    <Label>Interest Rate (%)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={t.interestRate}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, interestRate: e.target.value } : x))}
                      placeholder="8.00"
                    />
                  </div>
                  <div className="col-span-2">
                    <Label>Payment Type</Label>
                    <Select
                      value={t.paymentType}
                      onValueChange={v => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, paymentType: v as any } : x))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="interest_only">Interest Only</SelectItem>
                        <SelectItem value="amortizing">Amortizing</SelectItem>
                        <SelectItem value="bullet">Bullet</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setNewTranches(prev => [
                ...prev,
                {
                  trancheLabel: String.fromCharCode(65 + prev.length),
                  priority: prev.length + 1,
                  principalAmount: "",
                  interestRate: "",
                  paymentType: "interest_only" as const,
                },
              ])}
            >
              <Plus className="w-4 h-4 mr-1" />
              Add Tranche
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateSubmit} disabled={createStructure.isPending}>
              {createStructure.isPending ? "Creating..." : "Create Structure"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Waterfall Preview Dialog */}
      <Dialog open={showWaterfallDialog} onOpenChange={setShowWaterfallDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Waterfall Payment Preview</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Payment Amount ($)</Label>
              <Input
                type="number"
                value={waterfallAmount}
                onChange={e => setWaterfallAmount(e.target.value)}
                placeholder="Enter payment amount..."
              />
            </div>
            {waterfall && parseFloat(waterfallAmount) > 0 && (
              <div className="space-y-2">
                <div className="text-sm font-medium text-muted-foreground">Distribution (Senior → Junior)</div>
                {waterfall.distributions.map((d, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${PRIORITY_COLORS[d.priority] ?? "bg-gray-100"}`}>
                        {d.label}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{d.label}-Piece</div>
                        <div className="text-xs text-muted-foreground">Needed: ${d.needed.toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">${d.amount.toLocaleString()}</div>
                      {d.shortfall > 0 && (
                        <div className="text-xs text-red-600">Shortfall: ${d.shortfall.toLocaleString()}</div>
                      )}
                    </div>
                  </div>
                ))}
                {waterfall.surplus > 0 && (
                  <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-700">
                    Surplus: ${waterfall.surplus.toLocaleString()} (returned to borrower)
                  </div>
                )}
                {waterfall.shortfall > 0 && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                    Total Shortfall: ${waterfall.shortfall.toLocaleString()}
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWaterfallDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
