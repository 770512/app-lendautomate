import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Building2,
  CreditCard,
  RefreshCw,
  Unlink,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Landmark,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────
interface OpenBankingTabProps {
  dealId?: number;
  loanId?: number;
  borrowerName?: string;
  borrowerEmail?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatCents(cents: number | null | undefined): string {
  if (cents == null) return "—";
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(dollars);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  pending: "bg-yellow-100 text-yellow-800",
  error: "bg-red-100 text-red-800",
  disconnected: "bg-gray-100 text-gray-600",
};

const ACCOUNT_TYPE_ICONS: Record<string, React.ReactNode> = {
  depository: <Landmark className="h-4 w-4" />,
  credit: <CreditCard className="h-4 w-4" />,
  loan: <DollarSign className="h-4 w-4" />,
  investment: <TrendingUp className="h-4 w-4" />,
  other: <Building2 className="h-4 w-4" />,
};

// ─── Plaid Link Simulation Dialog ────────────────────────────────────────────
function PlaidLinkDialog({
  open,
  onClose,
  onSuccess,
  borrowerName,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (publicToken: string, institutionId: string, institutionName: string) => void;
  borrowerName?: string;
}) {
  const [step, setStep] = useState<"select" | "connecting" | "done">("select");
  const [selectedInstitution, setSelectedInstitution] = useState("");

  const institutions = [
    { id: "ins_001", name: "Chase Bank" },
    { id: "ins_002", name: "Bank of America" },
    { id: "ins_003", name: "Wells Fargo" },
    { id: "ins_004", name: "Citibank" },
    { id: "ins_005", name: "US Bank" },
  ];

  function handleConnect() {
    if (!selectedInstitution) return;
    setStep("connecting");
    setTimeout(() => {
      const inst = institutions.find(i => i.id === selectedInstitution)!;
      onSuccess(`sim_public_${Date.now()}`, inst.id, inst.name);
      setStep("done");
      onClose();
      setStep("select");
      setSelectedInstitution("");
    }, 1800);
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            Connect Bank Account
          </DialogTitle>
        </DialogHeader>

        {step === "select" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
              <strong>Simulation Mode</strong> — No real bank credentials required. Select an institution to simulate a Plaid Link connection.
            </div>
            {borrowerName && (
              <p className="text-sm text-muted-foreground">
                Linking bank account for <strong>{borrowerName}</strong>
              </p>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Financial Institution</label>
              <Select value={selectedInstitution} onValueChange={setSelectedInstitution}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a bank…" />
                </SelectTrigger>
                <SelectContent>
                  {institutions.map(inst => (
                    <SelectItem key={inst.id} value={inst.id}>
                      {inst.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {step === "connecting" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
            <p className="text-sm text-muted-foreground">Connecting to bank…</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={step === "connecting"}>Cancel</Button>
          <Button onClick={handleConnect} disabled={!selectedInstitution || step === "connecting"}>
            {step === "connecting" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Connect
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Account Row with Transactions ───────────────────────────────────────────
function AccountRow({ account }: { account: any }) {
  const [expanded, setExpanded] = useState(false);
  const { data: txnData, isLoading } = trpc.plaid.getTransactions.useQuery(
    { plaidAccountId: account.id, limit: 20 },
    { enabled: expanded }
  );

  return (
    <>
      <TableRow
        className="cursor-pointer hover:bg-muted/50"
        onClick={() => setExpanded(e => !e)}
      >
        <TableCell>
          <div className="flex items-center gap-2">
            {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
            <span className="text-muted-foreground">{ACCOUNT_TYPE_ICONS[account.type] ?? <Building2 className="h-4 w-4" />}</span>
            <div>
              <p className="font-medium">{account.name}</p>
              <p className="text-xs text-muted-foreground">{account.officialName ?? account.subtype} •••• {account.mask}</p>
            </div>
          </div>
        </TableCell>
        <TableCell className="capitalize">{account.type}</TableCell>
        <TableCell>{formatCents(account.balanceCurrent)}</TableCell>
        <TableCell>{formatCents(account.balanceAvailable)}</TableCell>
        <TableCell>
          <Badge variant="outline" className={account.verificationStatus === "verified" ? "border-green-500 text-green-700" : "border-yellow-500 text-yellow-700"}>
            {account.verificationStatus === "verified" ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <AlertCircle className="mr-1 h-3 w-3" />}
            {account.verificationStatus}
          </Badge>
        </TableCell>
      </TableRow>
      {expanded && (
        <TableRow>
          <TableCell colSpan={5} className="bg-muted/30 p-0">
            <div className="p-4">
              <p className="mb-2 text-sm font-semibold text-muted-foreground">Recent Transactions</p>
              {isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading transactions…
                </div>
              ) : txnData?.transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No transactions found.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="pb-1 text-left">Date</th>
                      <th className="pb-1 text-left">Description</th>
                      <th className="pb-1 text-left">Category</th>
                      <th className="pb-1 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txnData?.transactions.map((txn: any) => (
                      <tr key={txn.id} className="border-b last:border-0">
                        <td className="py-1 pr-4 text-muted-foreground">{formatDate(txn.date)}</td>
                        <td className="py-1 pr-4">
                          <span>{txn.name}</span>
                          {txn.pending && <Badge variant="outline" className="ml-2 text-xs">Pending</Badge>}
                        </td>
                        <td className="py-1 pr-4 text-muted-foreground">{txn.category ?? "—"}</td>
                        <td className={`py-1 text-right font-medium ${txn.amountCents < 0 ? "text-green-700" : "text-red-700"}`}>
                          {txn.amountCents < 0 ? "+" : "-"}{formatCents(Math.abs(txn.amountCents))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function OpenBankingTab({ dealId, loanId, borrowerName, borrowerEmail }: OpenBankingTabProps) {
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const utils = trpc.useUtils();

  const { data: items, isLoading } = trpc.plaid.listItems.useQuery({ dealId, loanId });
  const { data: cashFlow } = trpc.plaid.getCashFlowSummary.useQuery({ dealId, loanId });

  const createLinkToken = trpc.plaid.createLinkToken.useMutation();
  const exchangeToken = trpc.plaid.exchangePublicToken.useMutation({
    onSuccess: () => {
      utils.plaid.listItems.invalidate();
      utils.plaid.getCashFlowSummary.invalidate();
      toast.success("Bank account connected — accounts and transactions loaded.");
    },
    onError: (e) => toast.error(e.message),
  });
  const refreshBalances = trpc.plaid.refreshBalances.useMutation({
    onSuccess: () => {
      utils.plaid.listItems.invalidate();
      utils.plaid.getCashFlowSummary.invalidate();
      toast.success("Balances refreshed");
    },
  });
  const disconnectItem = trpc.plaid.disconnectItem.useMutation({
    onSuccess: () => {
      utils.plaid.listItems.invalidate();
      utils.plaid.getCashFlowSummary.invalidate();
      toast.success("Bank account disconnected");
    },
  });

  async function handleOpenLink() {
    await createLinkToken.mutateAsync({ dealId, loanId, borrowerName, borrowerEmail });
    setShowLinkDialog(true);
  }

  async function handleLinkSuccess(publicToken: string, institutionId: string, institutionName: string) {
    await exchangeToken.mutateAsync({
      publicToken,
      institutionId,
      institutionName,
      dealId,
      loanId,
      borrowerName,
      borrowerEmail,
    });
  }

  const activeItems = items?.filter(i => i.status === "active") ?? [];
  const allAccounts = activeItems.flatMap(i => i.accounts ?? []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Open Banking</h3>
          <p className="text-sm text-muted-foreground">Plaid-powered bank account verification and cash flow analysis</p>
        </div>
        <Button onClick={handleOpenLink} disabled={createLinkToken.isPending}>
          {createLinkToken.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
          Connect Bank Account
        </Button>
      </div>

      {/* Cash Flow Summary */}
      {cashFlow && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Balance</p>
              <p className="mt-1 text-2xl font-bold">{formatCents(cashFlow.totalBalance)}</p>
              <p className="text-xs text-muted-foreground">{cashFlow.accountCount} account{cashFlow.accountCount !== 1 ? "s" : ""}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Monthly Income</p>
              <p className="mt-1 text-2xl font-bold text-green-700">{formatCents(cashFlow.monthlyIncome)}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" /> 3-mo avg</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Monthly Expenses</p>
              <p className="mt-1 text-2xl font-bold text-red-700">{formatCents(cashFlow.monthlyExpenses)}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1"><TrendingDown className="h-3 w-3" /> 3-mo avg</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Debt Service Ratio</p>
              <p className={`mt-1 text-2xl font-bold ${cashFlow.debtServiceRatio > 43 ? "text-red-700" : cashFlow.debtServiceRatio > 36 ? "text-yellow-700" : "text-green-700"}`}>
                {cashFlow.debtServiceRatio}%
              </p>
              <p className="text-xs text-muted-foreground">
                {cashFlow.debtServiceRatio > 43 ? "High risk" : cashFlow.debtServiceRatio > 36 ? "Moderate" : "Healthy"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Connected Institutions */}
      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading bank connections…
        </div>
      ) : items?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Building2 className="h-12 w-12 text-muted-foreground/40" />
            <p className="font-medium">No bank accounts connected</p>
            <p className="text-sm text-muted-foreground">Connect a bank account to verify income, balances, and cash flow.</p>
            <Button variant="outline" onClick={handleOpenLink} className="mt-2">
              <Plus className="mr-2 h-4 w-4" /> Connect Bank Account
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items?.map(item => (
            <Card key={item.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100">
                      <Building2 className="h-5 w-5 text-blue-700" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{item.institutionName}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {(item.accounts ?? []).length} account{(item.accounts ?? []).length !== 1 ? "s" : ""} •{" "}
                        {item.lastRefreshed ? `Refreshed ${new Date(item.lastRefreshed).toLocaleDateString()}` : "Never refreshed"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={STATUS_COLORS[item.status] ?? "bg-gray-100 text-gray-600"}>
                      {item.status}
                    </Badge>
                    {item.status === "active" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => refreshBalances.mutate({ plaidItemId: item.id })}
                        disabled={refreshBalances.isPending}
                      >
                        <RefreshCw className={`h-4 w-4 ${refreshBalances.isPending ? "animate-spin" : ""}`} />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => disconnectItem.mutate({ plaidItemId: item.id })}
                      disabled={disconnectItem.isPending}
                    >
                      <Unlink className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {(item.accounts ?? []).length > 0 && (
                <CardContent className="pt-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Current Balance</TableHead>
                        <TableHead>Available</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(item.accounts ?? []).map((acct: any) => (
                        <AccountRow key={acct.id} account={acct} />
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Plaid Link Simulation Dialog */}
      <PlaidLinkDialog
        open={showLinkDialog}
        onClose={() => setShowLinkDialog(false)}
        onSuccess={handleLinkSuccess}
        borrowerName={borrowerName}
      />
    </div>
  );
}
