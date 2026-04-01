/**
 * Feature 7: A/B-Piece (Tranche) Loan Support — UI
 * Feature K: Capital Call Automation — Capital Calls section
 *
 * Embedded as a tab in LoanDetail.tsx.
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
import { Layers, Plus, TrendingUp, Users, PhoneCall, AlertTriangle, CheckCircle2, XCircle, Clock, Bell, Zap } from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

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

const CALL_STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border border-amber-200",
  partially_funded: "bg-blue-100 text-blue-800 border border-blue-200",
  fully_funded: "bg-green-100 text-green-800 border border-green-200",
  cancelled: "bg-gray-100 text-gray-600 border border-gray-200",
};

const CALL_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  partially_funded: "Partially Funded",
  fully_funded: "Fully Funded",
  cancelled: "Cancelled",
};

export function TranchesPage({ loanId }: TranchesPageProps) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showWaterfallDialog, setShowWaterfallDialog] = useState(false);
  const [waterfallAmount, setWaterfallAmount] = useState("");

  // Capital Call state
  const [showCapitalCallDialog, setShowCapitalCallDialog] = useState(false);
  const [showBulkCallDialog, setShowBulkCallDialog] = useState(false);
  const [bulkCallForm, setBulkCallForm] = useState({ amountCalled: "", dueDate: "", notes: "" });
  const [selectedCallId, setSelectedCallId] = useState<number | null>(null);
  const [showResponseDialog, setShowResponseDialog] = useState(false);
  const [capitalCallForm, setCapitalCallForm] = useState({
    trancheId: "",
    amountCalled: "",
    dueDate: "",
    notes: "",
  });
  const [responseForm, setResponseForm] = useState({
    investorId: "",
    decision: "accepted" as "accepted" | "declined" | "partial",
    amountCommitted: "",
    notes: "",
  });

  const { data: tranches, refetch } = trpc.tranches.listByLoan.useQuery({ loanId });
  const { data: summary } = trpc.tranches.summary.useQuery({ loanId });
  const { data: waterfall } = trpc.tranches.previewWaterfall.useQuery(
    { loanId, paymentAmount: parseFloat(waterfallAmount) || 0 },
    { enabled: showWaterfallDialog && parseFloat(waterfallAmount) > 0 }
  );
  const { data: capitalCalls, refetch: refetchCalls } = trpc.tranches.listCapitalCalls.useQuery({ loanId });
  const { data: callResponses, refetch: refetchResponses } = trpc.tranches.getCapitalCallResponses.useQuery(
    { capitalCallId: selectedCallId! },
    { enabled: selectedCallId !== null }
  );

  const createStructure = trpc.tranches.createStructure.useMutation({
    onSuccess: () => {
      toast.success("Tranche structure created");
      setShowCreateDialog(false);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const createCapitalCall = trpc.tranches.createCapitalCall.useMutation({
    onSuccess: (data) => {
      toast.success(`Capital call issued — Ref: ${data.referenceCode}`);
      setShowCapitalCallDialog(false);
      setCapitalCallForm({ trancheId: "", amountCalled: "", dueDate: "", notes: "" });
      refetchCalls();
    },
    onError: (err) => toast.error(err.message),
  });

  const bulkIssueCapitalCalls = trpc.tranches.bulkIssueCapitalCalls.useMutation({
    onSuccess: (data) => {
      toast.success(`Capital calls issued for ${data.created} tranche${data.created !== 1 ? "s" : ""}${data.skipped > 0 ? ` (${data.skipped} skipped — not active)` : ""}`);
      setShowBulkCallDialog(false);
      setBulkCallForm({ amountCalled: "", dueDate: "", notes: "" });
      refetchCalls();
    },
    onError: (err) => toast.error(err.message),
  });

  const sendBulkReminder = trpc.tranches.sendBulkReminder.useMutation({
    onSuccess: (data) => {
      toast.success(`Reminder sent to ${data.sent} investor${data.sent !== 1 ? "s" : ""}${data.skipped > 0 ? ` (${data.skipped} already responded)` : ""}`);
      refetchCalls();
    },
    onError: (err) => toast.error(err.message),
  });

  const recordResponse = trpc.tranches.recordCapitalCallResponse.useMutation({
    onSuccess: () => {
      toast.success("Response recorded");
      setShowResponseDialog(false);
      setResponseForm({ investorId: "", decision: "accepted", amountCommitted: "", notes: "" });
      refetchCalls();
      if (selectedCallId) refetchResponses();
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

  const handleCapitalCallSubmit = () => {
    if (!capitalCallForm.trancheId || !capitalCallForm.amountCalled || !capitalCallForm.dueDate) {
      toast.error("Please fill in all required fields");
      return;
    }
    createCapitalCall.mutate({
      trancheId: parseInt(capitalCallForm.trancheId),
      loanId,
      amountCalled: parseFloat(capitalCallForm.amountCalled),
      dueDate: capitalCallForm.dueDate,
      notes: capitalCallForm.notes || undefined,
      origin: window.location.origin,
    });
  };

  const handleResponseSubmit = () => {
    if (!selectedCallId || !responseForm.investorId) {
      toast.error("Please select an investor");
      return;
    }
    recordResponse.mutate({
      capitalCallId: selectedCallId,
      investorId: parseInt(responseForm.investorId),
      decision: responseForm.decision,
      amountCommitted: responseForm.decision === "declined" ? 0 : parseFloat(responseForm.amountCommitted) || 0,
      notes: responseForm.notes || undefined,
    });
  };

  const hasTranches = tranches && tranches.length > 0;

  // Flatten all investors across all tranches for the response form
  const allInvestors = tranches?.flatMap(t => t.investors.map(i => ({ ...i, trancheLabel: t.trancheLabel }))) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><PageHelpButton /></div>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Tranche Structure</h3>
        </div>
        <div className="flex gap-2">
          {hasTranches && (
            <>
              <Button variant="outline" size="sm" onClick={() => setShowBulkCallDialog(true)}>
                <Zap className="w-4 h-4 mr-1" />
                Issue Call to All Tranches
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowCapitalCallDialog(true)}>
                <PhoneCall className="w-4 h-4 mr-1" />
                Issue Capital Call
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowWaterfallDialog(true)}>
                <TrendingUp className="w-4 h-4 mr-1" />
                Waterfall Preview
              </Button>
            </>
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

      {/* ── Capital Calls Section ─────────────────────────────────────────── */}
      {hasTranches && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 border-t pt-4">
            <PhoneCall className="w-4 h-4 text-muted-foreground" />
            <h4 className="font-semibold text-base">Capital Calls</h4>
            {capitalCalls && capitalCalls.length > 0 && (
              <Badge variant="secondary" className="ml-1">{capitalCalls.length}</Badge>
            )}
          </div>

          {capitalCalls && capitalCalls.length > 0 ? (
            <div className="space-y-3">
              {capitalCalls.map((call) => (
                <div key={call.id} className="rounded-lg border p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="font-medium text-sm">{call.referenceCode}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Due: {new Date(call.dueDate).toLocaleDateString()} · Issued: {new Date(call.issuedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-semibold ${CALL_STATUS_BADGE[call.status] ?? "bg-gray-100 text-gray-600 border border-gray-200"}`}>
                      {CALL_STATUS_LABEL[call.status] ?? call.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-sm mb-3">
                    <div>
                      <div className="text-xs text-muted-foreground">Called</div>
                      <div className="font-semibold">${Number(call.amountCalled).toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Committed</div>
                      <div className="font-semibold">${Number(call.totalCommitted ?? 0).toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Shortfall</div>
                      <div className={`font-semibold ${Number(call.shortfallRemaining ?? call.amountCalled) > 0 ? "text-red-600" : "text-green-600"}`}>
                        ${Number(call.shortfallRemaining ?? call.amountCalled).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  {/* ── Funding Progress Bar ──────────────────────────────── */}
                  {(() => {
                    const called = Number(call.amountCalled);
                    const committed = Number(call.totalCommitted ?? 0);
                    const pct = called > 0 ? Math.min(100, Math.round((committed / called) * 100)) : 0;
                    return (
                      <div className="mb-3">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>Funding Progress</span>
                          <span className={pct >= 100 ? "text-green-600 font-semibold" : pct > 0 ? "text-blue-600 font-semibold" : "text-amber-600 font-semibold"}>{pct}%</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all duration-500 ${
                              pct >= 100 ? "bg-green-500" : pct > 0 ? "bg-blue-500" : "bg-amber-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedCallId(call.id);
                        setShowResponseDialog(true);
                      }}
                    >
                      Record Investor Response
                    </Button>
                    {call.status === "pending" || call.status === "partially_funded" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={sendBulkReminder.isPending}
                        onClick={() =>
                          sendBulkReminder.mutate({
                            capitalCallId: call.id,
                            origin: window.location.origin,
                          })
                        }
                      >
                        <Bell className="w-3.5 h-3.5 mr-1" />
                        Send Reminder
                      </Button>
                    ) : null}
                    {call.lastRemindedAt ? (
                      <span className="text-xs text-muted-foreground">
                        Last reminded: {new Date(call.lastRemindedAt).toLocaleString()}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 border rounded-lg bg-muted/10">
              <PhoneCall className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No capital calls issued for this loan.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowCapitalCallDialog(true)}>
                <Plus className="w-4 h-4 mr-1" />
                Issue Capital Call
              </Button>
            </div>
          )}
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
              <div key={idx} className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold border text-sm ${PRIORITY_COLORS[t.priority] ?? "bg-gray-100"}`}>
                    {t.trancheLabel}
                  </div>
                  {idx > 1 && (
                    <Button variant="ghost" size="sm" onClick={() => setNewTranches(prev => prev.filter((_, i) => i !== idx))}>
                      Remove
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Principal Amount ($)</Label>
                    <Input
                      type="number"
                      value={t.principalAmount}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, principalAmount: e.target.value } : x))}
                      placeholder="500000"
                    />
                  </div>
                  <div>
                    <Label>Interest Rate (%)</Label>
                    <Input
                      type="number"
                      value={t.interestRate}
                      onChange={e => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, interestRate: e.target.value } : x))}
                      placeholder="8.5"
                    />
                  </div>
                </div>
                <div>
                  <Label>Payment Type</Label>
                  <Select
                    value={t.paymentType}
                    onValueChange={v => setNewTranches(prev => prev.map((x, i) => i === idx ? { ...x, paymentType: v as any } : x))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="interest_only">Interest Only</SelectItem>
                      <SelectItem value="amortizing">Amortizing</SelectItem>
                      <SelectItem value="bullet">Bullet</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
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

      {/* Bulk Issue Capital Call Dialog */}
      <Dialog open={showBulkCallDialog} onOpenChange={setShowBulkCallDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Issue Call to All Active Tranches
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              This will create a capital call for every <strong>active</strong> tranche on this loan with the same amount and due date.
              {tranches && (
                <span className="block mt-1 font-medium text-foreground">
                  {tranches.filter(t => t.status === "active").length} active tranche{tranches.filter(t => t.status === "active").length !== 1 ? "s" : ""} will receive a call.
                </span>
              )}
            </p>
            <div>
              <Label>Amount Called ($) *</Label>
              <Input
                type="number"
                value={bulkCallForm.amountCalled}
                onChange={e => setBulkCallForm(f => ({ ...f, amountCalled: e.target.value }))}
                placeholder="e.g. 100000"
              />
            </div>
            <div>
              <Label>Due Date *</Label>
              <Input
                type="date"
                value={bulkCallForm.dueDate}
                onChange={e => setBulkCallForm(f => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div>
              <Label>Notes</Label>
              <Input
                value={bulkCallForm.notes}
                onChange={e => setBulkCallForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Optional notes for all calls..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkCallDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!bulkCallForm.amountCalled || !bulkCallForm.dueDate) {
                  toast.error("Please fill in amount and due date");
                  return;
                }
                bulkIssueCapitalCalls.mutate({
                  loanId,
                  amountCalled: parseFloat(bulkCallForm.amountCalled),
                  dueDate: bulkCallForm.dueDate,
                  notes: bulkCallForm.notes || undefined,
                  origin: window.location.origin,
                });
              }}
              disabled={bulkIssueCapitalCalls.isPending}
            >
              {bulkIssueCapitalCalls.isPending ? "Issuing..." : "Issue to All Active Tranches"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issue Capital Call Dialog */}
      <Dialog open={showCapitalCallDialog} onOpenChange={setShowCapitalCallDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4" />
              Issue Capital Call
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Tranche *</Label>
              <Select value={capitalCallForm.trancheId} onValueChange={v => setCapitalCallForm(f => ({ ...f, trancheId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select tranche..." /></SelectTrigger>
                <SelectContent>
                  {tranches?.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.trancheLabel}-Piece — ${parseFloat(String(t.principalAmount)).toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amount Called ($) *</Label>
              <Input
                type="number"
                value={capitalCallForm.amountCalled}
                onChange={e => setCapitalCallForm(f => ({ ...f, amountCalled: e.target.value }))}
                placeholder="e.g. 100000"
              />
            </div>
            <div>
              <Label>Due Date *</Label>
              <Input
                type="date"
                value={capitalCallForm.dueDate}
                onChange={e => setCapitalCallForm(f => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div>
              <Label>Notes</Label>
              <Input
                value={capitalCallForm.notes}
                onChange={e => setCapitalCallForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Optional notes..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCapitalCallDialog(false)}>Cancel</Button>
            <Button onClick={handleCapitalCallSubmit} disabled={createCapitalCall.isPending}>
              {createCapitalCall.isPending ? "Issuing..." : "Issue Capital Call"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Investor Response Dialog */}
      <Dialog open={showResponseDialog} onOpenChange={setShowResponseDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Investor Response</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Show existing responses */}
            {callResponses && callResponses.length > 0 && (
              <div className="rounded-lg border p-3 space-y-2">
                <div className="text-xs font-medium text-muted-foreground mb-2">Existing Responses</div>
                {callResponses.map(r => (
                  <div key={r.id} className="flex items-center justify-between text-sm">
                    <span>Investor #{r.investorId}</span>
                    <div className="flex items-center gap-2">
                      {r.decision === "accepted" && <CheckCircle2 className="w-3 h-3 text-green-600" />}
                      {r.decision === "declined" && <XCircle className="w-3 h-3 text-red-600" />}
                      {r.decision === "partial" && <Clock className="w-3 h-3 text-amber-600" />}
                      <span className="capitalize">{r.decision}</span>
                      {r.decision !== "declined" && (
                        <span className="text-muted-foreground">${Number(r.amountCommitted).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div>
              <Label>Investor *</Label>
              <Select value={responseForm.investorId} onValueChange={v => setResponseForm(f => ({ ...f, investorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select investor..." /></SelectTrigger>
                <SelectContent>
                  {allInvestors.map(inv => (
                    <SelectItem key={inv.id} value={String(inv.id)}>
                      {inv.investorName} ({inv.trancheLabel}-Piece)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Decision *</Label>
              <Select value={responseForm.decision} onValueChange={v => setResponseForm(f => ({ ...f, decision: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="accepted">Accepted (Full)</SelectItem>
                  <SelectItem value="partial">Partial</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {responseForm.decision !== "declined" && (
              <div>
                <Label>Amount Committed ($) *</Label>
                <Input
                  type="number"
                  value={responseForm.amountCommitted}
                  onChange={e => setResponseForm(f => ({ ...f, amountCommitted: e.target.value }))}
                  placeholder="e.g. 50000"
                />
              </div>
            )}
            <div>
              <Label>Notes</Label>
              <Input
                value={responseForm.notes}
                onChange={e => setResponseForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Optional notes..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResponseDialog(false)}>Cancel</Button>
            <Button onClick={handleResponseSubmit} disabled={recordResponse.isPending}>
              {recordResponse.isPending ? "Saving..." : "Record Response"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
