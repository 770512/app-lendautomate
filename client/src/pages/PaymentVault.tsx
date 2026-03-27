/**
 * PaymentVault.tsx — PCI-Compliant Payment Method Vault
 *
 * Features:
 *  - List all vaulted payment methods across the tenant
 *  - Filter by deal
 *  - Add new card via Stripe Elements (SetupIntent flow)
 *  - Set default / delete methods
 *  - Charge a vaulted method (ad-hoc payment)
 *  - Security notice banner explaining PCI compliance
 */
import { useState, useEffect } from "react";
import { loadStripe, type Stripe as StripeType } from "@stripe/stripe-js";
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
  CreditCard,
  Trash2,
  Star,
  Plus,
  ShieldCheck,
  DollarSign,
  Loader2,
  Building2,
} from "lucide-react";

// ─── Stripe Elements card form ────────────────────────────────────────────────
function CardSetupForm({
  clientSecret,
  stripeCustomerId,
  dealId,
  borrowerEmail,
  borrowerName,
  onSuccess,
  onCancel,
}: {
  clientSecret: string;
  stripeCustomerId: string;
  dealId?: number;
  borrowerEmail?: string;
  borrowerName?: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  const confirmMutation = trpc.vault.confirmSetupIntent.useMutation({
    onSuccess: () => {
      toast.success("Payment method saved securely");
      onSuccess();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    try {
      const cardEl = elements.getElement(CardElement);
      if (!cardEl) throw new Error("Card element not found");

      const { setupIntent, error } = await stripe.confirmCardSetup(clientSecret, {
        payment_method: { card: cardEl },
      });
      if (error) throw new Error(error.message);
      if (!setupIntent) throw new Error("No SetupIntent returned");

      await confirmMutation.mutateAsync({
        setupIntentId: setupIntent.id,
        stripeCustomerId,
        dealId,
        borrowerEmail,
        borrowerName,
      });
    } catch (err: unknown) {
      toast.error((err as Error)?.message ?? "Card setup failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-md border p-3 bg-muted/30">
        <CardElement
          options={{
            style: {
              base: {
                fontSize: "14px",
                color: "hsl(var(--foreground))",
                "::placeholder": { color: "hsl(var(--muted-foreground))" },
              },
            },
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <ShieldCheck className="h-3 w-3 text-green-500" />
        Card details are tokenised by Stripe. Raw PAN data never touches our servers.
      </p>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting || !stripe}>
          {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</> : "Save Card"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ─── Charge Dialog ────────────────────────────────────────────────────────────
function ChargeDialog({
  vaultId,
  label,
  open,
  onClose,
}: {
  vaultId: number;
  label: string;
  open: boolean;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const chargeMutation = trpc.vault.chargeMethod.useMutation({
    onSuccess: (data) => {
      toast.success(`Payment ${data.status === "succeeded" ? "succeeded" : "initiated"} — ${data.paymentIntentId}`);
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleCharge = () => {
    const cents = Math.round(parseFloat(amount) * 100);
    if (isNaN(cents) || cents < 50) {
      toast.error("Minimum charge is $0.50");
      return;
    }
    chargeMutation.mutate({ vaultId, amountCents: cents, description });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" /> Charge Payment Method
          </DialogTitle>
          <DialogDescription>Charge <strong>{label}</strong> off-session.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Amount (USD)</Label>
            <Input
              type="number"
              placeholder="0.00"
              min="0.50"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
          </div>
          <div>
            <Label>Description (optional)</Label>
            <Input
              placeholder="e.g. Monthly payment — Loan #LN-001"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleCharge} disabled={chargeMutation.isPending}>
            {chargeMutation.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Processing…</> : "Charge"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PaymentVault() {
  const [stripePromise, setStripePromise] = useState<Promise<StripeType | null> | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [setupData, setSetupData] = useState<{
    clientSecret: string;
    stripeCustomerId: string;
  } | null>(null);
  const [chargeTarget, setChargeTarget] = useState<{ id: number; label: string } | null>(null);
  const [filterDealId, setFilterDealId] = useState<string>("");

  // Borrower info for new card
  const [borrowerEmail, setBorrowerEmail] = useState("");
  const [borrowerName, setBorrowerName] = useState("");
  const [showBorrowerForm, setShowBorrowerForm] = useState(false);

  // Fetch publishable key
  const { data: keyData } = trpc.vault.getPublishableKey.useQuery();
  useEffect(() => {
    if (keyData?.publishableKey) {
      setStripePromise(loadStripe(keyData.publishableKey));
    }
  }, [keyData?.publishableKey]);

  const dealIdNum = filterDealId ? parseInt(filterDealId) : undefined;
  const { data, refetch, isLoading } = trpc.vault.list.useQuery({
    dealId: dealIdNum,
    limit: 50,
  });

  const createSetupMutation = trpc.vault.createSetupIntent.useMutation({
    onSuccess: (res) => {
      setSetupData({ clientSecret: res.clientSecret, stripeCustomerId: res.stripeCustomerId });
      setShowBorrowerForm(false);
    },
    onError: (err) => toast.error(err.message),
  });

  const setDefaultMutation = trpc.vault.setDefault.useMutation({
    onSuccess: () => { toast.success("Default updated"); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.vault.delete.useMutation({
    onSuccess: () => { toast.success("Payment method removed"); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const methods = data?.methods ?? [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-green-500" />
            Payment Vault
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            PCI-compliant tokenised payment methods. Raw card data never touches our servers.
          </p>
        </div>
        <Button onClick={() => { setShowBorrowerForm(true); setShowAddDialog(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Add Payment Method
        </Button>
      </div>

      {/* PCI notice */}
      <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-4">
        <ShieldCheck className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
        <div className="text-sm">
          <p className="font-medium text-green-800 dark:text-green-200">PCI DSS Compliant Storage</p>
          <p className="text-green-700 dark:text-green-300 mt-0.5">
            All payment methods are tokenised via Stripe. Only Stripe token IDs are stored in our database —
            no card numbers, CVVs, or expiry dates are ever stored or transmitted through our servers.
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Label className="shrink-0">Filter by Deal ID</Label>
        <Input
          type="number"
          placeholder="All deals"
          value={filterDealId}
          onChange={e => setFilterDealId(e.target.value)}
          className="w-40"
        />
        {filterDealId && (
          <Button variant="ghost" size="sm" onClick={() => setFilterDealId("")}>Clear</Button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Method</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Borrower</TableHead>
              <TableHead>Deal</TableHead>
              <TableHead>Added</TableHead>
              <TableHead>Default</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                  Loading vault…
                </TableCell>
              </TableRow>
            ) : methods.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>No payment methods vaulted yet.</p>
                  <p className="text-xs mt-1">Add a card or bank account to get started.</p>
                </TableCell>
              </TableRow>
            ) : (
              methods.map(m => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {m.methodType === "card" ? (
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="font-medium">{m.label ?? "Payment Method"}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {m.methodType === "card" ? "Card" : "Bank Account"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{m.borrowerName ?? "—"}</div>
                    {m.borrowerEmail && (
                      <div className="text-muted-foreground text-xs">{m.borrowerEmail}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {m.dealId ? `#${m.dealId}` : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(m.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    {m.isDefault ? (
                      <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-xs">
                        <Star className="h-3 w-3 mr-1" /> Default
                      </Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7"
                        onClick={() => setDefaultMutation.mutate({ id: m.id })}
                        disabled={setDefaultMutation.isPending}
                      >
                        Set Default
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setChargeTarget({ id: m.id, label: m.label ?? "Payment Method" })}
                      >
                        <DollarSign className="h-3 w-3 mr-1" /> Charge
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-destructive hover:text-destructive"
                        onClick={() => {
                          if (confirm(`Remove "${m.label ?? "this payment method"}"?`)) {
                            deleteMutation.mutate({ id: m.id });
                          }
                        }}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add Payment Method Dialog */}
      <Dialog open={showAddDialog} onOpenChange={(open) => {
        if (!open) { setShowAddDialog(false); setSetupData(null); setShowBorrowerForm(false); }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" /> Add Payment Method
            </DialogTitle>
            <DialogDescription>
              Securely tokenise a card via Stripe. No card data touches our servers.
            </DialogDescription>
          </DialogHeader>

          {showBorrowerForm && !setupData && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label>Borrower Name</Label>
                  <Input
                    placeholder="Jane Smith"
                    value={borrowerName}
                    onChange={e => setBorrowerName(e.target.value)}
                  />
                </div>
                <div className="col-span-2">
                  <Label>Borrower Email</Label>
                  <Input
                    type="email"
                    placeholder="jane@example.com"
                    value={borrowerEmail}
                    onChange={e => setBorrowerEmail(e.target.value)}
                  />
                </div>
                <div className="col-span-2">
                  <Label>Deal ID (optional)</Label>
                  <Input
                    type="number"
                    placeholder="Link to a deal"
                    value={filterDealId}
                    onChange={e => setFilterDealId(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => { setShowAddDialog(false); setShowBorrowerForm(false); }}>
                  Cancel
                </Button>
                <Button
                  onClick={() => createSetupMutation.mutate({
                    dealId: filterDealId ? parseInt(filterDealId) : undefined,
                    borrowerEmail: borrowerEmail || undefined,
                    borrowerName: borrowerName || undefined,
                  })}
                  disabled={createSetupMutation.isPending}
                >
                  {createSetupMutation.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Setting up…</> : "Continue to Card Entry"}
                </Button>
              </DialogFooter>
            </div>
          )}

          {setupData && stripePromise && (
            <Elements stripe={stripePromise} options={{ clientSecret: setupData.clientSecret }}>
              <CardSetupForm
                clientSecret={setupData.clientSecret}
                stripeCustomerId={setupData.stripeCustomerId}
                dealId={filterDealId ? parseInt(filterDealId) : undefined}
                borrowerEmail={borrowerEmail || undefined}
                borrowerName={borrowerName || undefined}
                onSuccess={() => {
                  setShowAddDialog(false);
                  setSetupData(null);
                  setBorrowerEmail("");
                  setBorrowerName("");
                  refetch();
                }}
                onCancel={() => { setShowAddDialog(false); setSetupData(null); }}
              />
            </Elements>
          )}
        </DialogContent>
      </Dialog>

      {/* Charge Dialog */}
      {chargeTarget && (
        <ChargeDialog
          vaultId={chargeTarget.id}
          label={chargeTarget.label}
          open={!!chargeTarget}
          onClose={() => setChargeTarget(null)}
        />
      )}
    </div>
  );
}
