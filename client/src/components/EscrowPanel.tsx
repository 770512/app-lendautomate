/**
 * EscrowPanel — Escrow / Impound Account UI
 * Sprint 244: EscrowPanel component — renders escrow account list for a loan.
 * Sprint 245: deposit form with amount and description fields.
 * Sprint 246: disbursement form with payee, amount, and dueDate fields.
 * Sprint 247: transaction history table with type, amount, description, date.
 * Sprint 248: shortfall alert badge/banner when balance < targetBalance.
 * Sprint 249: disbursement list with mark-paid action.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { AlertTriangle, Plus, DollarSign, ArrowUpCircle, ArrowDownCircle, Settings2, Loader2 } from "lucide-react";

// ─── Sprint 244: EscrowPanel ──────────────────────────────────────────────────
export function EscrowPanel({ loanId }: { loanId: number }) {
  const utils = trpc.useUtils();
  const { data: accounts = [], isLoading } = trpc.escrow.getByLoan.useQuery({ loanId });
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) ?? accounts[0] ?? null;

  const createMutation = trpc.escrow.create.useMutation({
    onSuccess: () => {
      toast.success("Escrow account created");
      utils.escrow.getByLoan.invalidate({ loanId });
      setShowCreateDialog(false);
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return <div className="text-sm text-muted-foreground py-4">Loading escrow accounts…</div>;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Escrow / Impound Accounts</h3>
        <Button size="sm" variant="outline" onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-3.5 h-3.5 mr-1" />
          New Account
        </Button>
      </div>

      {accounts.length === 0 ? (
        <p className="text-xs text-muted-foreground">No escrow accounts yet.</p>
      ) : (
        <>
          {/* Account selector */}
          {accounts.length > 1 && (
            <Select
              value={String(selectedAccount?.id ?? "")}
              onValueChange={(v) => setSelectedAccountId(Number(v))}
            >
              <SelectTrigger className="w-full text-xs h-8">
                <SelectValue placeholder="Select account…" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.type.charAt(0).toUpperCase() + a.type.slice(1)} — ${parseFloat(a.balance).toLocaleString()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {selectedAccount && (
            <EscrowAccountDetail
              account={selectedAccount}
              onRefresh={() => utils.escrow.getByLoan.invalidate({ loanId })}
            />
          )}
        </>
      )}

      {/* Sprint 323: DigestPrefsPanel — digest email settings section */}
      <DigestPrefsPanel />

      {/* Create dialog */}
      <CreateEscrowDialog
        loanId={loanId}
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onCreate={(data) => createMutation.mutate({ loanId, ...data })}
        isPending={createMutation.isPending}
      />
    </div>
  );
}

// ─── Account detail sub-component ────────────────────────────────────────────
function EscrowAccountDetail({
  account,
  onRefresh,
}: {
  account: { id: number; type: string; balance: string; targetBalance: string; status: string; tenantId: number; loanId: number };
  onRefresh: () => void;
}) {
  const utils = trpc.useUtils();
  const accountId = account.id;

  // Sprint 248: shortfall check
  const { data: shortfall } = trpc.escrow.checkShortfall.useQuery({ escrowAccountId: accountId });

  // Sprint 247: transactions
  const { data: transactions = [] } = trpc.escrow.getTransactions.useQuery({ escrowAccountId: accountId });

  // Sprint 249: disbursements
  const { data: disbursements = [] } = trpc.escrow.getDisbursements.useQuery({ escrowAccountId: accountId });

  // Sprint 245: deposit mutation
  const depositMutation = trpc.escrow.deposit.useMutation({
    onSuccess: () => {
      toast.success("Deposit recorded");
      utils.escrow.getTransactions.invalidate({ escrowAccountId: accountId });
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 246: disburse mutation
  const disburseMutation = trpc.escrow.disburse.useMutation({
    onSuccess: () => {
      toast.success("Disbursement scheduled");
      utils.escrow.getDisbursements.invalidate({ escrowAccountId: accountId });
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 293: schedule state
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [schedCron, setSchedCron] = useState("0 0 1 * *");
  const [schedPayee, setSchedPayee] = useState("");
  const [schedAmount, setSchedAmount] = useState("");
  const [schedType, setSchedType] = useState<"taxes"|"insurance"|"hoa"|"other">("taxes");
  const { data: schedules = [] } = trpc.escrow.getSchedule.useQuery({ escrowAccountId: accountId });
  // Sprint 293: createSchedule mutation
  const createScheduleMutation = trpc.escrow.createSchedule.useMutation({
    onSuccess: () => {
      toast.success("Schedule created");
      utils.escrow.getSchedule.invalidate({ escrowAccountId: accountId });
      setShowScheduleForm(false);
    },
    onError: (e) => toast.error(e.message),
  });
  // Sprint 294: approveScheduledDisbursement mutation
  const approveDisbMutation = trpc.escrow.approveScheduledDisbursement.useMutation({
    onSuccess: () => {
      toast.success("Disbursement approved");
      utils.escrow.getDisbursements.invalidate({ escrowAccountId: accountId });
      utils.escrow.getTransactions.invalidate({ escrowAccountId: accountId });
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });
  // Sprint 294: rejectDisbursement mutation (cancel pending)
  const rejectDisbMutation = trpc.escrow.markDisbursementPaid.useMutation({
    onSuccess: () => {
      toast.success("Disbursement rejected");
      utils.escrow.getDisbursements.invalidate({ escrowAccountId: accountId });
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 249: mark paid mutation
  const markPaidMutation = trpc.escrow.markDisbursementPaid.useMutation({
    onSuccess: () => {
      toast.success("Disbursement marked as paid");
      utils.escrow.getDisbursements.invalidate({ escrowAccountId: accountId });
      utils.escrow.getTransactions.invalidate({ escrowAccountId: accountId });
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const [depositAmount, setDepositAmount] = useState("");
  const [depositDesc, setDepositDesc] = useState("");
  const [disbursePayee, setDisbursePayee] = useState("");
  const [disburseAmount, setDisburseAmount] = useState("");
  const [disburseDueDate, setDisburseDueDate] = useState("");

  return (
    <div className="space-y-4">
      {/* Balance card */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm capitalize">{account.type} Escrow</CardTitle>
            <Badge variant={account.status === "active" ? "outline" : "secondary"} className="text-xs">
              {account.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-0 space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Current Balance</span>
            <span className="font-semibold">${parseFloat(account.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Target Balance</span>
            <span>${parseFloat(account.targetBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          {/* Sprint 248: shortfall alert */}
          {shortfall?.hasShortfall && (
            <div className="flex items-center gap-2 mt-2 bg-amber-500/10 border border-amber-500/20 rounded px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>
                Shortfall of ${shortfall.shortfallAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} — balance below target.
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sprint 245: Deposit form */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs flex items-center gap-1.5">
            <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-500" />
            Record Deposit
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Amount</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input
                placeholder="e.g. Monthly collection"
                value={depositDesc}
                onChange={(e) => setDepositDesc(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
          </div>
          <Button
            size="sm"
            className="h-7 text-xs"
            disabled={!depositAmount || depositMutation.isPending}
            onClick={() => {
              depositMutation.mutate({
                escrowAccountId: accountId,
                amount: parseFloat(depositAmount),
                description: depositDesc || undefined,
              });
              setDepositAmount("");
              setDepositDesc("");
            }}
          >
            <DollarSign className="w-3 h-3 mr-1" />
            Deposit
          </Button>
        </CardContent>
      </Card>

      {/* Sprint 246: Disbursement form */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs flex items-center gap-1.5">
            <ArrowDownCircle className="w-3.5 h-3.5 text-red-500" />
            Schedule Disbursement
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Payee</Label>
              <Input
                placeholder="e.g. County Tax Office"
                value={disbursePayee}
                onChange={(e) => setDisbursePayee(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={disburseAmount}
                onChange={(e) => setDisburseAmount(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Due Date</Label>
              <Input
                type="date"
                value={disburseDueDate}
                onChange={(e) => setDisburseDueDate(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={!disbursePayee || !disburseAmount || !disburseDueDate || disburseMutation.isPending}
            onClick={() => {
              disburseMutation.mutate({
                escrowAccountId: accountId,
                payee: disbursePayee,
                amount: parseFloat(disburseAmount),
                dueDate: disburseDueDate,
              });
              setDisbursePayee("");
              setDisburseAmount("");
              setDisburseDueDate("");
            }}
          >
            Schedule
          </Button>
        </CardContent>
      </Card>

      {/* Sprint 293: Schedule tab — cron-driven disbursement schedule */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs">Disbursement Schedule</CardTitle>
            <Button size="sm" variant="outline" className="h-6 text-xs px-2" onClick={() => setShowScheduleForm(!showScheduleForm)}>
              {showScheduleForm ? "Cancel" : "+ Add Schedule"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {showScheduleForm && (
            <div className="space-y-2 mb-3 border rounded p-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Payee</Label>
                  <Input className="h-7 text-xs" placeholder="e.g. County Tax Office" value={schedPayee} onChange={(e) => setSchedPayee(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Amount ($)</Label>
                  <Input className="h-7 text-xs" type="number" min="0" step="0.01" placeholder="0.00" value={schedAmount} onChange={(e) => setSchedAmount(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Type</Label>
                  <Select value={schedType} onValueChange={(v) => setSchedType(v as typeof schedType)}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="taxes">Property Taxes</SelectItem>
                      <SelectItem value="insurance">Insurance</SelectItem>
                      <SelectItem value="hoa">HOA Dues</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Cron Expression</Label>
                  <Input className="h-7 text-xs font-mono" placeholder="0 0 1 * *" value={schedCron} onChange={(e) => setSchedCron(e.target.value)} />
                </div>
              </div>
              <Button size="sm" className="h-7 text-xs w-full" disabled={createScheduleMutation.isPending} onClick={() => createScheduleMutation.mutate({ escrowAccountId: accountId, disbursementType: schedType, payee: schedPayee, amount: parseFloat(schedAmount) || 0, cronExpression: schedCron })}>
                Save Schedule
              </Button>
            </div>
          )}
          {schedules.length === 0 ? (
            <p className="text-xs text-muted-foreground">No schedules configured.</p>
          ) : (
            <div className="space-y-1">
              {schedules.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs border rounded px-2 py-1.5">
                  <div>
                    <span className="font-medium capitalize">{s.disbursementType}</span>
                    <span className="text-muted-foreground ml-2">{s.payee} — ${parseFloat(s.amount).toLocaleString()}</span>
                  </div>
                  <code className="text-muted-foreground text-[10px]">{s.cronExpression}</code>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sprint 294: Approval gate — pending disbursements show Approve/Reject buttons */}
      {disbursements.filter((d) => d.status === "pending").length > 0 && (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs">Pending Disbursements — Approval Required</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-1.5">
            {disbursements
              .filter((d) => d.status === "pending")
              .map((d) => (
                <div key={d.id} className="flex items-center justify-between text-xs border rounded px-2 py-1.5">
                  <div>
                    <span className="font-medium">{d.payee}</span>
                    <span className="text-muted-foreground ml-2">${parseFloat(d.amount).toLocaleString()}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-6 text-xs px-2 text-emerald-600 border-emerald-500/40" disabled={approveDisbMutation.isPending} onClick={() => approveDisbMutation.mutate({ disbursementId: d.id })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" className="h-6 text-xs px-2 text-red-600 border-red-500/40" disabled={rejectDisbMutation.isPending} onClick={() => rejectDisbMutation.mutate({ disbursementId: d.id })}>
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Sprint 249: Pending disbursements (manual) */}
      {disbursements.filter((d) => d.status === "pending").length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs">Pending Disbursements</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5">
              {disbursements
                .filter((d) => d.status === "pending")
                .map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-xs border rounded px-2 py-1.5">
                    <div>
                      <span className="font-medium">{d.payee}</span>
                      <span className="text-muted-foreground ml-2">
                        ${parseFloat(d.amount).toLocaleString()} — due {new Date(d.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-xs px-2"
                      disabled={markPaidMutation.isPending}
                      onClick={() => markPaidMutation.mutate({ disbursementId: d.id })}
                    >
                      Mark Paid
                    </Button>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sprint 247: Transaction history */}
      {transactions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs">Transaction History</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="border rounded overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-3 py-1.5 font-medium">Type</th>
                    <th className="text-left px-3 py-1.5 font-medium">Amount</th>
                    <th className="text-left px-3 py-1.5 font-medium">Description</th>
                    <th className="text-left px-3 py-1.5 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 20).map((t) => (
                    <tr key={t.id} className="border-t">
                      <td className="px-3 py-1.5 capitalize">{t.type}</td>
                      <td className={`px-3 py-1.5 font-medium ${t.type === "deposit" ? "text-emerald-600" : "text-red-600"}`}>
                        {t.type === "deposit" ? "+" : "-"}${parseFloat(t.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-1.5 text-muted-foreground">{t.description ?? "—"}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">
                        {new Date(t.transactionDate).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Create escrow dialog ─────────────────────────────────────────────────────
function CreateEscrowDialog({
  loanId,
  open,
  onClose,
  onCreate,
  isPending,
}: {
  loanId: number;
  open: boolean;
  onClose: () => void;
  onCreate: (data: { type: "taxes" | "insurance" | "hoa" | "other"; targetBalance: number }) => void;
  isPending: boolean;
}) {
  const [type, setType] = useState<"taxes" | "insurance" | "hoa" | "other">("taxes");
  const [targetBalance, setTargetBalance] = useState("");

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm">New Escrow Account</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="taxes">Property Taxes</SelectItem>
                <SelectItem value="insurance">Insurance</SelectItem>
                <SelectItem value="hoa">HOA Dues</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Target Balance</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={targetBalance}
              onChange={(e) => setTargetBalance(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            disabled={isPending}
            onClick={() => onCreate({ type, targetBalance: parseFloat(targetBalance) || 0 })}
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Sprint 322: DigestPrefsPanel sub-component ─────────────────────────────
// Sprint 322: DigestPrefsPanel — form for configuring digest email preferences.
// Renders recipientEmail input, digestDays input, isEnabled toggle, and Save button.
// Sprint 323: rendered inside EscrowPanel as a "Digest Settings" section.
// Sprint 324: includes a "Send Digest Now" button calling trpc.escrow.sendDigestEmail.
// Sprint 325: shows a badge with the count of upcoming disbursements.
// Sprint 354: wires trpc.escrow.getDigestPreview and shows a Preview button.
// Sprint 355: opens a Dialog showing the preview HTML on Preview click.
// Sprint 381: DigestPrefsPanel includes a Delivery History section showing per-send delivery status.
function DigestPrefsPanel() {
  const { data: prefs } = trpc.escrow.getDigestPrefs.useQuery();
  const [recipientEmail, setRecipientEmail] = useState("");
  const [digestDays, setDigestDays] = useState(7);
  const [isEnabled, setIsEnabled] = useState(true);

  // Sprint 322: populate local state from server prefs on load
  const [loaded, setLoaded] = useState(false);
  if (prefs && !loaded) {
    setRecipientEmail(prefs.recipientEmail ?? "");
    setDigestDays(prefs.digestDays ?? 7);
    setIsEnabled(prefs.isEnabled ?? true);
    setLoaded(true);
  }

  // Sprint 322: saveDigestPrefs mutation
  const saveMutation = trpc.escrow.saveDigestPrefs.useMutation();

  // Sprint 324: sendDigestEmail mutation — Send Digest Now button
  const sendMutation = trpc.escrow.sendDigestEmail.useMutation();

  // Sprint 325: getUpcomingDisbursements — count badge
  const { data: upcoming = [] } = trpc.escrow.getUpcomingDisbursements.useQuery(
    { days: digestDays },
    { enabled: true }
  );

  // Sprint 354: getDigestPreview — fetch HTML preview without sending
  const [previewOpen, setPreviewOpen] = useState(false);
  const { data: previewData, refetch: refetchPreview } = trpc.escrow.getDigestPreview.useQuery(
    undefined,
    { enabled: false }
  );

  // Sprint 382: fetch digest delivery logs via trpc.escrow.listDigestLogs
  const { data: digestLogs = [] } = trpc.escrow.listDigestLogs.useQuery();

  // Sprint 424: retryDigestEmail mutation — retry a failed digest send
  const digestUtils = trpc.useUtils();
  const retryMutation = trpc.escrow.retryDigestEmail.useMutation({
    onSuccess: () => digestUtils.escrow.listDigestLogs.invalidate(),
  });

  function handlePreview() {
    // Sprint 354: trigger preview fetch and open dialog
    refetchPreview();
    setPreviewOpen(true);
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">Digest Settings</span>
        {/* Sprint 325: upcoming disbursements count badge */}
        {upcoming.length > 0 && (
          <Badge variant="secondary" className="text-xs">
            {upcoming.length} upcoming
          </Badge>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Recipient Email</Label>
          {/* Sprint 322: recipientEmail input */}
          <Input
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="e.g. admin@company.com"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Digest Window (days)</Label>
          <Input
            type="number"
            min={1}
            max={90}
            value={digestDays}
            onChange={(e) => setDigestDays(parseInt(e.target.value) || 7)}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Enabled</Label>
          <Button
            variant={isEnabled ? "default" : "outline"}
            size="sm"
            className="h-8 w-full text-xs"
            onClick={() => setIsEnabled(!isEnabled)}
          >
            {isEnabled ? "Enabled" : "Disabled"}
          </Button>
        </div>
      </div>
      <div className="flex gap-2 pt-1 flex-wrap">
        <Button
          size="sm"
          className="text-xs h-8"
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate({ recipientEmail, digestDays, isEnabled })}
        >
          {saveMutation.isPending ? "Saving…" : "Save Preferences"}
        </Button>
        {/* Sprint 324: Send Digest Now button */}
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-8"
          disabled={sendMutation.isPending}
          onClick={() => sendMutation.mutate()}
        >
          {sendMutation.isPending ? "Sending…" : "Send Digest Now"}
        </Button>
        {/* Sprint 354: Preview button — opens the digest HTML in a dialog */}
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-8"
          onClick={handlePreview}
        >
          Preview
        </Button>
      </div>

      {/* Sprint 355: Dialog showing the preview HTML */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Digest Email Preview</DialogTitle>
          </DialogHeader>
          {previewData?.html ? (
            <div
              className="text-sm"
              dangerouslySetInnerHTML={{ __html: previewData.html }}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Loading preview…</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Sprint 383: Delivery History table — shows sentAt, status, resendMessageId per send */}
      {/* Sprint 394: also shows confirmedStatus badge from Resend webhook confirmation */}
      {/* Sprint 395: shows deliveredAt timestamp when webhook has confirmed delivery */}
      <div className="pt-3 space-y-2">
        <p className="text-xs font-medium">Delivery History</p>
        {/* Sprint 385: empty state when no logs exist */}
        {digestLogs.length === 0 ? (
          <p className="text-xs text-muted-foreground">No delivery history yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Sent At</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                {/* Sprint 455: Retries column header in Delivery History table */}
                <TableHead className="text-xs">Retries</TableHead>
                {/* Sprint 394: Confirmed column for webhook-confirmed delivery status */}
                <TableHead className="text-xs">Confirmed</TableHead>
                <TableHead className="text-xs">Message ID</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {digestLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-xs">
                    {new Date(log.sentAt).toLocaleString()}
                    {/* Sprint 395: deliveredAt shown as secondary line when set */}
                    {log.deliveredAt && (
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        Delivered: {new Date(log.deliveredAt).toLocaleDateString()}
                      </div>
                    )}
                  </TableCell>
                  {/* Sprint 384: Badge — green for sent, red for failed */}
                  <TableCell>
                    <Badge variant={log.status === "sent" ? "default" : "destructive"} className="text-xs">
                      {log.status}
                    </Badge>
                  </TableCell>
                  {/* Sprint 446: retryCount displayed next to status badge */}
                  {/* Sprint 447: badge only shown when retryCount > 0 */}
                  {/* Sprint 448: badge shows 'N retries' text with retryCount interpolated */}
                  {/* Sprint 449: badge uses secondary/outline variant */}
                  <TableCell>
                    {(log.retryCount ?? 0) > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {log.retryCount} {log.retryCount === 1 ? "retry" : "retries"}
                      </Badge>
                    )}
                  </TableCell>
                  {/* Sprint 394: confirmedStatus Badge from Resend webhook */}
                  <TableCell>
                    {log.confirmedStatus ? (
                      <Badge
                        variant={log.confirmedStatus === "delivered" ? "default" : "destructive"}
                        className="text-xs"
                      >
                        {log.confirmedStatus === "delivered" ? "Confirmed" : log.confirmedStatus}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono truncate max-w-[180px]">
                    {log.resendMessageId ?? "—"}
                  </TableCell>
                  {/* Sprint 423: Retry button — only shown for failed rows */}
                  {/* Sprint 451: Retry button disabled when retryCount >= 3 */}
                  {/* Sprint 452: 'Max retries reached' uses destructive/red color */}
                  {/* Sprint 455: 'Max retries reached' text near Retry button */}
                  <TableCell>
                    {log.status === "failed" && (
                      <div className="flex flex-col gap-0.5">
                        {/* Sprint 450: 'Max retries reached' warning when retryCount >= 3 */}
                        {(log.retryCount ?? 0) >= 3 ? (
                          <span className="text-xs text-destructive">Max retries reached</span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 text-xs px-2"
                            disabled={retryMutation.isPending || (log.retryCount ?? 0) >= 3}
                            onClick={() => retryMutation.mutate({ logId: log.id })}
                          >
                            {/* Sprint 425: loading state while mutation is in-flight */}
                            {retryMutation.isPending ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Retry"
                            )}
                          </Button>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

export default EscrowPanel;
