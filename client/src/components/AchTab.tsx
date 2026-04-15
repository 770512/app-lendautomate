import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import {
  CreditCard, Plus, Play, Ban, CheckCircle2, XCircle, Clock,
  AlertCircle, RefreshCw, DollarSign, TrendingUp, Activity, Zap
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface AchTabProps {
  loanId: number;
  monthlyPayment?: number;
  borrowerName?: string;
  borrowerEmail?: string;
}

// ─── Status helpers ──────────────────────────────────────────────────────────

const MANDATE_STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending_verification: { label: "Pending Verification", color: "bg-yellow-100 text-yellow-800", icon: Clock },
  verified: { label: "Verified", color: "bg-blue-100 text-blue-800", icon: CheckCircle2 },
  active: { label: "Active", color: "bg-green-100 text-green-800", icon: CheckCircle2 },
  suspended: { label: "Suspended", color: "bg-orange-100 text-orange-800", icon: AlertCircle },
  cancelled: { label: "Cancelled", color: "bg-red-100 text-red-800", icon: XCircle },
};

const PAYMENT_STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending: { label: "Pending", color: "bg-gray-100 text-gray-700", icon: Clock },
  processing: { label: "Processing", color: "bg-blue-100 text-blue-800", icon: RefreshCw },
  succeeded: { label: "Succeeded", color: "bg-green-100 text-green-800", icon: CheckCircle2 },
  failed: { label: "Failed", color: "bg-red-100 text-red-800", icon: XCircle },
  cancelled: { label: "Cancelled", color: "bg-gray-100 text-gray-700", icon: Ban },
  refunded: { label: "Refunded", color: "bg-purple-100 text-purple-800", icon: RefreshCw },
};

function formatCurrency(val: number | string | null | undefined) {
  const n = parseFloat(String(val ?? 0));
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

// ─── Add Mandate Dialog ──────────────────────────────────────────────────────

function AddMandateDialog({
  loanId,
  defaultName,
  defaultEmail,
  onClose,
  onSuccess,
}: {
  loanId: number;
  defaultName?: string;
  defaultEmail?: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    borrowerName: defaultName ?? "",
    borrowerEmail: defaultEmail ?? "",
    bankName: "",
    accountLast4: "",
    routingNumber: "",
    accountType: "checking" as "checking" | "savings",
  });

  const createMandate = trpc.ach.createMandate.useMutation({
    onSuccess: () => {
      toast.success("Bank account linked successfully");
      onSuccess();
      onClose();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const isValid =
    form.borrowerName.trim() &&
    form.bankName.trim() &&
    form.accountLast4.length === 4 &&
    form.routingNumber.length === 9;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-blue-600" />
            Link Bank Account (ACH Mandate)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
            <strong>Simulation Mode</strong> — No real bank account is charged. Configure Stripe in Admin → Integrations to enable live ACH.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Borrower Name *</Label>
              <Input value={form.borrowerName} onChange={e => setForm(f => ({ ...f, borrowerName: e.target.value }))} placeholder="John Smith" />
            </div>
            <div className="col-span-2">
              <Label>Borrower Email</Label>
              <Input type="email" value={form.borrowerEmail} onChange={e => setForm(f => ({ ...f, borrowerEmail: e.target.value }))} placeholder="john@example.com" />
            </div>
            <div className="col-span-2">
              <Label>Bank Name *</Label>
              <Input value={form.bankName} onChange={e => setForm(f => ({ ...f, bankName: e.target.value }))} placeholder="Chase Bank" />
            </div>
            <div>
              <Label>Account Last 4 *</Label>
              <Input
                value={form.accountLast4}
                maxLength={4}
                onChange={e => setForm(f => ({ ...f, accountLast4: e.target.value.replace(/\D/g, "") }))}
                placeholder="1234"
              />
            </div>
            <div>
              <Label>Account Type *</Label>
              <Select value={form.accountType} onValueChange={v => setForm(f => ({ ...f, accountType: v as "checking" | "savings" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="checking">Checking</SelectItem>
                  <SelectItem value="savings">Savings</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Routing Number *</Label>
              <Input
                value={form.routingNumber}
                maxLength={9}
                onChange={e => setForm(f => ({ ...f, routingNumber: e.target.value.replace(/\D/g, "") }))}
                placeholder="021000021"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            By submitting, the borrower authorises recurring ACH debits from this account for scheduled loan payments.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!isValid || createMandate.isPending}
            onClick={() => createMandate.mutate({
              loanId,
              borrowerName: form.borrowerName,
              borrowerEmail: form.borrowerEmail || undefined,
              bankName: form.bankName,
              accountLast4: form.accountLast4,
              routingNumber: form.routingNumber,
              accountType: form.accountType,
            })}
          >
            {createMandate.isPending ? "Linking…" : "Link Account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Initiate Payment Dialog ─────────────────────────────────────────────────

function InitiatePaymentDialog({
  mandateId,
  loanId,
  defaultAmount,
  onClose,
  onSuccess,
}: {
  mandateId: number;
  loanId: number;
  defaultAmount?: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState(String(defaultAmount ?? ""));
  const [principal, setPrincipal] = useState("");
  const [interest, setInterest] = useState("");
  const [fees, setFees] = useState("");
  const [description, setDescription] = useState("Monthly loan payment");
  const [paymentType, setPaymentType] = useState<"scheduled" | "manual" | "retry">("manual");

  const initiatePayment = trpc.ach.initiatePayment.useMutation({
    onSuccess: (data: any) => {
      if (data.status === "succeeded") {
        toast.success("Payment collected successfully");
      } else if (data.status === "failed") {
        toast.error("Payment failed — check payment history for details");
      } else {
        toast.info("Payment is processing — check back shortly");
      }
      onSuccess();
      onClose();
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="w-5 h-5 text-green-600" />
            Initiate ACH Payment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div>
            <Label>Total Amount ($) *</Label>
            <Input
              type="number"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="1500.00"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="text-xs">Principal</Label>
              <Input type="number" step="0.01" value={principal} onChange={e => setPrincipal(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <Label className="text-xs">Interest</Label>
              <Input type="number" step="0.01" value={interest} onChange={e => setInterest(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <Label className="text-xs">Fees</Label>
              <Input type="number" step="0.01" value={fees} onChange={e => setFees(e.target.value)} placeholder="0.00" />
            </div>
          </div>
          <div>
            <Label>Payment Type</Label>
            <Select value={paymentType} onValueChange={v => setPaymentType(v as typeof paymentType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">Manual Pull</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="retry">Retry</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!amount || parseFloat(amount) <= 0 || initiatePayment.isPending}
            onClick={() => initiatePayment.mutate({
              mandateId,
              loanId,
              amount: parseFloat(amount),
              principalAmount: principal ? parseFloat(principal) : undefined,
              interestAmount: interest ? parseFloat(interest) : undefined,
              feesAmount: fees ? parseFloat(fees) : undefined,
              description,
              paymentType,
            })}
          >
            {initiatePayment.isPending ? "Processing…" : "Collect Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function AchTab({ loanId, monthlyPayment, borrowerName, borrowerEmail }: AchTabProps) {
  const [showAddMandate, setShowAddMandate] = useState(false);
  const [selectedMandateId, setSelectedMandateId] = useState<number | null>(null);

  const utils = trpc.useUtils();

  const { data: mandates = [], isLoading: loadingMandates } = trpc.ach.listMandates.useQuery({ loanId });
  const { data: payments = [], isLoading: loadingPayments } = trpc.ach.listPayments.useQuery({ loanId });
  const { data: stats } = trpc.ach.getPaymentStats.useQuery({ loanId });

  const updateStatus = trpc.ach.updateMandateStatus.useMutation({
    onSuccess: () => {
      utils.ach.listMandates.invalidate({ loanId });
      toast.success("Mandate status updated");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const cancelPayment = trpc.ach.cancelPayment.useMutation({
    onSuccess: () => {
      utils.ach.listPayments.invalidate({ loanId });
      utils.ach.getPaymentStats.invalidate({ loanId });
      toast.success("Payment cancelled");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const activeMandates = mandates.filter((m: any) => m.status === "active" || m.status === "verified");

  const { data: autoPayStatus } = trpc.ach.getLoanAutoPayStatus.useQuery({ loanId });
  const [autoPayMandateId, setAutoPayMandateId] = useState<number | null>(null);
  const toggleAutoPay = trpc.ach.toggleAutoPay.useMutation({
    onSuccess: (res: any) => {
      utils.ach.getLoanAutoPayStatus.invalidate({ loanId });
      toast.success(res.autoPayEnabled ? "AutoPay enabled" : "AutoPay disabled");
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      {/* AutoPay Section */}
      <div className="border rounded-lg p-4 bg-violet-50 border-violet-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-violet-600" />
            <div>
              <p className="text-sm font-semibold text-violet-900">AutoPay</p>
              <p className="text-xs text-violet-600">
                {autoPayStatus?.autoPayEnabled
                  ? "Active — payments collected automatically on due date"
                  : "Automatically collect payments on due date via ACH"}
              </p>
            </div>
          </div>
          <Switch
            checked={autoPayStatus?.autoPayEnabled ?? false}
            onCheckedChange={(enabled) => {
              if (enabled && activeMandates.length === 0) {
                toast.error("Link and verify a bank account first");
                return;
              }
              const mandateToUse = enabled
                ? (autoPayMandateId ?? activeMandates[0]?.id)
                : undefined;
              toggleAutoPay.mutate({ loanId, enabled, mandateId: mandateToUse });
            }}
            disabled={toggleAutoPay.isPending}
          />
        </div>
        {autoPayStatus?.autoPayEnabled && activeMandates.length > 1 && (
          <div className="mt-3 pt-3 border-t border-violet-200">
            <label className="text-xs text-violet-700 font-medium block mb-1">AutoPay Bank Account</label>
            <select
              className="text-sm border border-violet-300 rounded px-2 py-1 bg-white text-violet-900 w-full max-w-xs"
              value={autoPayStatus?.autoPayMandateId ?? activeMandates[0]?.id ?? ""}
              onChange={(e) => {
                const id = parseInt(e.target.value);
                setAutoPayMandateId(id);
                toggleAutoPay.mutate({ loanId, enabled: true, mandateId: id });
              }}
            >
              {activeMandates.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.bankName} •••• {m.accountLast4} ({m.accountType})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-green-50 rounded-lg p-3">
            <div className="flex items-center gap-2 text-green-700 mb-1">
              <DollarSign className="w-4 h-4" />
              <span className="text-xs font-medium">Collected</span>
            </div>
            <p className="text-lg font-bold text-green-800">{formatCurrency(stats.totalCollected)}</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3">
            <div className="flex items-center gap-2 text-blue-700 mb-1">
              <TrendingUp className="w-4 h-4" />
              <span className="text-xs font-medium">Success Rate</span>
            </div>
            <p className="text-lg font-bold text-blue-800">{stats.successRate}%</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="flex items-center gap-2 text-gray-700 mb-1">
              <Activity className="w-4 h-4" />
              <span className="text-xs font-medium">Total Payments</span>
            </div>
            <p className="text-lg font-bold text-gray-800">{stats.totalPayments}</p>
          </div>
          <div className="bg-red-50 rounded-lg p-3">
            <div className="flex items-center gap-2 text-red-700 mb-1">
              <XCircle className="w-4 h-4" />
              <span className="text-xs font-medium">Failed</span>
            </div>
            <p className="text-lg font-bold text-red-800">{stats.failedCount}</p>
          </div>
        </div>
      )}

      {/* Bank Accounts / Mandates */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm">Linked Bank Accounts</h3>
          <Button size="sm" variant="outline" onClick={() => setShowAddMandate(true)}>
            <Plus className="w-3 h-3 mr-1" /> Link Account
          </Button>
        </div>

        {loadingMandates ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : mandates.length === 0 ? (
          <div className="border-2 border-dashed rounded-lg p-6 text-center">
            <CreditCard className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No bank accounts linked</p>
            <p className="text-xs text-muted-foreground mt-1">Link a bank account to enable ACH payment collection</p>
            <Button size="sm" className="mt-3" onClick={() => setShowAddMandate(true)}>
              <Plus className="w-3 h-3 mr-1" /> Link First Account
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {mandates.map((mandate: any) => {
              const cfg = MANDATE_STATUS_CONFIG[mandate.status] ?? MANDATE_STATUS_CONFIG.pending_verification;
              const Icon = cfg.icon;
              return (
                <div key={mandate.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center">
                      <CreditCard className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{mandate.bankName ?? "Bank Account"} ····{mandate.accountLast4}</p>
                      <p className="text-xs text-muted-foreground">{mandate.borrowerName} · {mandate.accountType} · Ref: {mandate.mandateReference}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`${cfg.color} text-xs border-0`}>
                      <Icon className="w-3 h-3 mr-1" />
                      {cfg.label}
                    </Badge>
                    {mandate.status === "pending_verification" && (
                      <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ mandateId: mandate.id, status: "active" })}>
                        Verify
                      </Button>
                    )}
                    {(mandate.status === "active" || mandate.status === "verified") && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => setSelectedMandateId(mandate.id)}
                        >
                          <Play className="w-3 h-3 mr-1" /> Collect
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ mandateId: mandate.id, status: "suspended" })}>
                          Suspend
                        </Button>
                      </>
                    )}
                    {mandate.status === "suspended" && (
                      <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ mandateId: mandate.id, status: "active" })}>
                        Reactivate
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment History */}
      <div>
        <h3 className="font-semibold text-sm mb-3">Payment History</h3>
        {loadingPayments ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Date</th>
                  <th className="text-left px-3 py-2 font-medium">Amount</th>
                  <th className="text-left px-3 py-2 font-medium">Type</th>
                  <th className="text-left px-3 py-2 font-medium">Status</th>
                  <th className="text-left px-3 py-2 font-medium">Description</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {payments.map((payment: any) => {
                  const cfg = PAYMENT_STATUS_CONFIG[payment.status] ?? PAYMENT_STATUS_CONFIG.pending;
                  const Icon = cfg.icon;
                  return (
                    <tr key={payment.id} className="hover:bg-muted/30">
                      <td className="px-3 py-2 text-muted-foreground">
                        {payment.processedAt
                          ? new Date(payment.processedAt).toLocaleDateString()
                          : payment.scheduledDate
                            ? new Date(payment.scheduledDate).toLocaleDateString()
                            : new Date(payment.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-2 font-medium">{formatCurrency(payment.amount)}</td>
                      <td className="px-3 py-2 capitalize">{payment.paymentType}</td>
                      <td className="px-3 py-2">
                        <Badge className={`${cfg.color} text-xs border-0`}>
                          <Icon className="w-3 h-3 mr-1" />
                          {cfg.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-xs max-w-[180px] truncate">
                        {payment.failureReason ?? payment.description ?? "—"}
                      </td>
                      <td className="px-3 py-2">
                        {payment.status === "pending" && (
                          <Button size="sm" variant="ghost" className="text-red-600 h-7 px-2"
                            onClick={() => cancelPayment.mutate({ paymentId: payment.id })}>
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dialogs */}
      {showAddMandate && (
        <AddMandateDialog
          loanId={loanId}
          defaultName={borrowerName}
          defaultEmail={borrowerEmail}
          onClose={() => setShowAddMandate(false)}
          onSuccess={() => {
            utils.ach.listMandates.invalidate({ loanId });
            utils.ach.getPaymentStats.invalidate({ loanId });
          }}
        />
      )}
      {selectedMandateId !== null && (
        <InitiatePaymentDialog
          mandateId={selectedMandateId}
          loanId={loanId}
          defaultAmount={monthlyPayment}
          onClose={() => setSelectedMandateId(null)}
          onSuccess={() => {
            utils.ach.listPayments.invalidate({ loanId });
            utils.ach.getPaymentStats.invalidate({ loanId });
          }}
        />
      )}
    </div>
  );
}
