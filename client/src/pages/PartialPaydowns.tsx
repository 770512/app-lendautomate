import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Card,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
import { PageHelpButton } from "@/components/PageHelpButton";
  TrendingDown, Plus, CheckCircle2, Clock, AlertTriangle,
  ChevronRight, DollarSign, Users,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PartialPaydownsPageProps {
  loanId: number;
  currentPrincipalBalance?: number;
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PartialPaydownsPage({ loanId, currentPrincipalBalance }: PartialPaydownsPageProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data: paydowns = [], isLoading, refetch } = trpc.partialPaydowns.listByLoan.useQuery({ loanId });

  const stats = useMemo(() => ({
    total: paydowns.length,
    completed: paydowns.filter(p => p.status === "completed").length,
    totalReduced: paydowns
      .filter(p => p.status === "completed")
      .reduce((s, p) => s + parseFloat(String(p.principalReduction)), 0),
  }), [paydowns]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><PageHelpButton /></div>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-primary" />
            Partial Paydowns
          </h3>
          <p className="text-sm text-muted-foreground">
            Record principal reductions and auto-distribute to investors
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Record Paydown
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Total Paydowns</p>
          <p className="text-xl font-bold mt-0.5">{stats.total}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Completed</p>
          <p className="text-xl font-bold mt-0.5 text-green-600">{stats.completed}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Total Principal Reduced</p>
          <p className="text-xl font-bold mt-0.5 text-blue-600">
            ${stats.totalReduced.toLocaleString("en-US", { minimumFractionDigits: 0 })}
          </p>
        </Card>
      </div>

      {/* Table */}
      {isLoading && <p className="text-sm text-muted-foreground py-4 text-center">Loading…</p>}
      {!isLoading && paydowns.length === 0 && (
        <div className="text-center py-10 border rounded-lg text-muted-foreground">
          <TrendingDown className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="font-medium text-sm">No partial paydowns recorded</p>
          <p className="text-xs">Record a paydown when a borrower makes a principal reduction payment.</p>
        </div>
      )}

      {paydowns.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Paydown Amount</TableHead>
                <TableHead>Principal Reduced</TableHead>
                <TableHead>New Balance</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paydowns.map(p => (
                <TableRow key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedId(p.id)}>
                  <TableCell className="text-sm">{p.paydownDate}</TableCell>
                  <TableCell className="font-medium">
                    ${parseFloat(String(p.paydownAmount)).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-green-600">
                    -${parseFloat(String(p.principalReduction)).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>
                    ${parseFloat(String(p.newPrincipalBalance)).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground capitalize">
                    {p.distributionMethod.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-xs gap-1 ${
                      p.status === "completed" ? "bg-green-100 text-green-800" :
                      p.status === "processing" ? "bg-blue-100 text-blue-800" :
                      p.status === "failed" ? "bg-red-100 text-red-800" :
                      "bg-yellow-100 text-yellow-800"
                    }`}>
                      {p.status === "completed" ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialogs */}
      {showCreate && (
        <CreatePaydownDialog
          loanId={loanId}
          currentPrincipalBalance={currentPrincipalBalance}
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); refetch(); }}
        />
      )}
      {selectedId !== null && (
        <PaydownDetailDialog
          id={selectedId}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

// ─── Create Dialog ────────────────────────────────────────────────────────────

function CreatePaydownDialog({
  loanId,
  currentPrincipalBalance,
  onClose,
  onSuccess,
}: {
  loanId: number;
  currentPrincipalBalance?: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    paydownAmount: "",
    outstandingInterest: "0",
    outstandingFees: "0",
    allocationOrder: "interest_fees_principal" as "interest_fees_principal" | "principal_first",
    distributionMethod: "pro_rata" as "pro_rata" | "waterfall",
    paydownDate: new Date().toISOString().split("T")[0],
    source: "manual" as "manual" | "ach" | "wire",
    notes: "",
  });
  const [showPreview, setShowPreview] = useState(false);

  const previewQuery = trpc.partialPaydowns.preview.useQuery(
    {
      loanId,
      paydownAmount: parseFloat(form.paydownAmount) || 0,
      outstandingInterest: parseFloat(form.outstandingInterest) || 0,
      outstandingFees: parseFloat(form.outstandingFees) || 0,
      allocationOrder: form.allocationOrder,
      distributionMethod: form.distributionMethod,
    },
    {
      enabled: showPreview && !!form.paydownAmount && parseFloat(form.paydownAmount) > 0,
    }
  );

  const create = trpc.partialPaydowns.create.useMutation({
    onSuccess: () => { toast.success("Paydown recorded and distributions created"); onSuccess(); },
    onError: (e) => toast.error(e.message),
  });

  const handlePreview = () => {
    if (!form.paydownAmount || parseFloat(form.paydownAmount) <= 0) {
      toast.error("Enter a valid paydown amount first");
      return;
    }
    setShowPreview(true);
  };

  const handleSubmit = () => {
    if (!form.paydownAmount || parseFloat(form.paydownAmount) <= 0) {
      toast.error("Enter a valid paydown amount");
      return;
    }
    create.mutate({
      loanId,
      paydownAmount: parseFloat(form.paydownAmount),
      outstandingInterest: parseFloat(form.outstandingInterest) || 0,
      outstandingFees: parseFloat(form.outstandingFees) || 0,
      allocationOrder: form.allocationOrder,
      distributionMethod: form.distributionMethod,
      paydownDate: form.paydownDate,
      source: form.source,
      notes: form.notes || undefined,
    });
  };

  const preview = previewQuery.data;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4" /> Record Partial Paydown
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="form">
          <TabsList>
            <TabsTrigger value="form">Details</TabsTrigger>
            <TabsTrigger value="preview" onClick={handlePreview}>
              Preview Distribution
            </TabsTrigger>
          </TabsList>

          <TabsContent value="form" className="space-y-4 pt-4">
            {currentPrincipalBalance !== undefined && (
              <div className="bg-muted/50 rounded-lg p-3 flex items-center gap-3">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Current Principal Balance</p>
                  <p className="font-semibold">${currentPrincipalBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Paydown Amount ($) *</Label>
                <Input
                  type="number"
                  placeholder="50000"
                  value={form.paydownAmount}
                  onChange={e => setForm(f => ({ ...f, paydownAmount: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Paydown Date *</Label>
                <Input
                  type="date"
                  value={form.paydownDate}
                  onChange={e => setForm(f => ({ ...f, paydownDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Outstanding Interest ($)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={form.outstandingInterest}
                  onChange={e => setForm(f => ({ ...f, outstandingInterest: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Outstanding Fees ($)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={form.outstandingFees}
                  onChange={e => setForm(f => ({ ...f, outstandingFees: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Allocation Order</Label>
                <Select value={form.allocationOrder} onValueChange={v => setForm(f => ({ ...f, allocationOrder: v as never }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="interest_fees_principal">Interest → Fees → Principal</SelectItem>
                    <SelectItem value="principal_first">Principal First</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Distribution Method</Label>
                <Select value={form.distributionMethod} onValueChange={v => setForm(f => ({ ...f, distributionMethod: v as never }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pro_rata">Pro-Rata</SelectItem>
                    <SelectItem value="waterfall">Waterfall</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Source</Label>
                <Select value={form.source} onValueChange={v => setForm(f => ({ ...f, source: v as never }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="ach">ACH</SelectItem>
                    <SelectItem value="wire">Wire</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                placeholder="Reason for paydown, special instructions…"
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>
          </TabsContent>

          <TabsContent value="preview" className="pt-4">
            {previewQuery.isLoading && <p className="text-sm text-muted-foreground text-center py-6">Calculating…</p>}
            {previewQuery.error && (
              <div className="flex items-center gap-2 text-red-600 text-sm p-3 bg-red-50 rounded-lg">
                <AlertTriangle className="w-4 h-4" />
                {previewQuery.error.message}
              </div>
            )}
            {preview && (
              <div className="space-y-4">
                {/* Allocation summary */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-muted/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-muted-foreground">Interest Applied</p>
                    <p className="font-bold text-orange-600">${preview.allocation.interestApplied.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-muted-foreground">Principal Reduced</p>
                    <p className="font-bold text-green-600">${preview.allocation.principalReduction.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-muted-foreground">New Balance</p>
                    <p className="font-bold text-blue-600">${preview.newPrincipalBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>

                {/* Distribution lines */}
                {preview.distributions.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2 flex items-center gap-1">
                      <Users className="w-4 h-4" /> Investor Distributions ({preview.distributions.length})
                    </p>
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Investor</TableHead>
                            <TableHead>Pct</TableHead>
                            <TableHead>Principal Return</TableHead>
                            <TableHead>Interest Return</TableHead>
                            <TableHead>New Position</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {preview.distributions.map((d, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-medium text-sm">{d.investorName}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {d.participationPct > 0 ? `${d.participationPct.toFixed(1)}%` : "—"}
                              </TableCell>
                              <TableCell className="text-green-600">
                                ${d.principalReturn.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell>
                                ${d.interestReturn.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell>
                                ${d.newPositionBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}

                {preview.participantCount === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-3">
                    No syndication participants found for this loan — no distributions will be created.
                  </p>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? "Processing…" : "Record Paydown"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Detail Dialog ────────────────────────────────────────────────────────────

function PaydownDetailDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, isLoading } = trpc.partialPaydowns.get.useQuery({ id });
  const markPaid = trpc.partialPaydowns.markDistributionPaid.useMutation({
    onSuccess: () => toast.success("Distribution marked as paid"),
    onError: (e) => toast.error(e.message),
  });

  if (isLoading || !data) return null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4" />
            Paydown #{data.id} — {data.paydownDate}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground">Paydown Amount</p>
              <p className="font-bold">${parseFloat(String(data.paydownAmount)).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground">Principal Reduced</p>
              <p className="font-bold text-green-600">${parseFloat(String(data.principalReduction)).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground">New Balance</p>
              <p className="font-bold text-blue-600">${parseFloat(String(data.newPrincipalBalance)).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
            </div>
          </div>

          {/* Distributions */}
          {data.distributions && data.distributions.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Investor Distributions</p>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Investor</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.distributions.map(d => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium text-sm">{d.investorName}</TableCell>
                        <TableCell>${parseFloat(String(d.distributionAmount)).toLocaleString("en-US", { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell>
                          <Badge className={`text-xs ${d.status === "paid" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                            {d.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {d.status === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-6"
                              onClick={() => markPaid.mutate({ distributionId: d.id })}
                              disabled={markPaid.isPending}
                            >
                              Mark Paid
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {data.notes && (
            <div className="bg-muted/50 rounded-lg p-3 text-sm">
              <p className="text-muted-foreground text-xs mb-1">Notes</p>
              <p>{data.notes}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
