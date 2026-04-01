import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  DollarSign,
  Loader2,
  Search,
  TrendingUp,
  AlertTriangle,
  Clock,
  FileText,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageHelpButton } from "@/components/PageHelpButton";

function fmt(val: number | null | undefined) {
  const n = Number(val ?? 0);
  return isNaN(n) ? "$0" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

type UrgencyTier = "0-7" | "8-14" | "15-30";

function getUrgencyTier(days: number): UrgencyTier {
  if (days <= 7) return "0-7";
  if (days <= 14) return "8-14";
  return "15-30";
}

const TIER_CONFIG: Record<UrgencyTier, {
  label: string;
  badgeCls: string;
  rowCls: string;
  cardBg: string;
  cardIcon: string;
  cardText: string;
  icon: typeof AlertTriangle;
}> = {
  "0-7": {
    label: "Critical (≤ 7 days)",
    badgeCls: "bg-red-100 text-red-800 border-red-200",
    rowCls: "bg-red-50/40 hover:bg-red-50/70",
    cardBg: "bg-red-50",
    cardIcon: "text-red-500",
    cardText: "text-red-700",
    icon: AlertTriangle,
  },
  "8-14": {
    label: "Urgent (8–14 days)",
    badgeCls: "bg-orange-100 text-orange-800 border-orange-200",
    rowCls: "bg-orange-50/30 hover:bg-orange-50/60",
    cardBg: "bg-orange-50",
    cardIcon: "text-orange-500",
    cardText: "text-orange-700",
    icon: Clock,
  },
  "15-30": {
    label: "Upcoming (15–30 days)",
    badgeCls: "bg-amber-100 text-amber-800 border-amber-200",
    rowCls: "bg-amber-50/20 hover:bg-amber-50/50",
    cardBg: "bg-amber-50",
    cardIcon: "text-amber-500",
    cardText: "text-amber-700",
    icon: CalendarClock,
  },
};

const TIER_ORDER: UrgencyTier[] = ["0-7", "8-14", "15-30"];

// ── Extend Dialog ─────────────────────────────────────────────────────────────
interface ExtendDialogProps {
  loan: { id: number; loanNumber: string; maturityDate: Date | string };
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function ExtendDialog({ loan, open, onClose, onSuccess }: ExtendDialogProps) {
  const [extendMonths, setExtendMonths] = useState("3");
  const [extendReason, setExtendReason] = useState("");

  const extendMutation = trpc.servicing.extendLoan.useMutation({
    onSuccess: (res) => {
      toast.success(`Maturity extended by ${extendMonths} month${extendMonths !== "1" ? "s" : ""}. ${res.periodsAdded} new schedule periods generated.`);
      setExtendReason("");
      setExtendMonths("3");
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const newMaturity = (() => {
    if (!extendMonths || parseInt(extendMonths) <= 0) return null;
    const d = new Date(loan.maturityDate);
    d.setMonth(d.getMonth() + parseInt(extendMonths));
    return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  })();

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}><DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Extend Maturity — {loan.loanNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="bg-muted/50 rounded-md p-3 text-sm">
            <p className="text-muted-foreground">
              Current maturity: <span className="font-semibold text-foreground">{fmtDate(loan.maturityDate)}</span>
            </p>
            {newMaturity && (
              <p className="text-muted-foreground mt-0.5">
                New maturity: <span className="font-semibold text-emerald-600">{newMaturity}</span>
              </p>
            )}
          </div>
          <div>
            <Label>Extension (months) *</Label>
            <Select value={extendMonths} onValueChange={setExtendMonths}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 6, 9, 12, 18, 24, 36].map((m) => (
                  <SelectItem key={m} value={String(m)}>{m} month{m !== 1 ? "s" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Reason *</Label>
            <Textarea
              className="mt-1"
              placeholder="e.g. Borrower requested extension due to construction delays..."
              value={extendReason}
              onChange={(e) => setExtendReason(e.target.value)}
              rows={3}
            />
            {extendReason.length > 0 && extendReason.length < 5 && (
              <p className="text-xs text-destructive mt-1">Reason must be at least 5 characters</p>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              disabled={!extendMonths || extendReason.length < 5 || extendMutation.isPending}
              onClick={() => extendMutation.mutate({ loanId: loan.id, extensionMonths: parseInt(extendMonths), reason: extendReason })}
            >
              {extendMutation.isPending ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" />Extending...</> : "Confirm Extension"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Request Payoff Dialog ─────────────────────────────────────────────────────
interface PayoffDialogProps {
  loan: { id: number; loanNumber: string; maturityDate: Date | string };
  open: boolean;
  onClose: () => void;
}

function PayoffDialog({ loan, open, onClose }: PayoffDialogProps) {
  const [payoffDate, setPayoffDate] = useState(() => {
    const d = new Date(loan.maturityDate);
    return d.toISOString().split("T")[0];
  });
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<{ payoffAmount: number; perDiem: number } | null>(null);

  const requestMutation = trpc.servicing.requestPayoff.useMutation({
    onSuccess: (res) => {
      setResult(res);
      toast.success(`Payoff request submitted for ${loan.loanNumber}. Servicer has been notified.`);
    },
    onError: (err) => toast.error(err.message),
  });

  const handleClose = () => {
    setResult(null);
    setNotes("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request Payoff — {loan.loanNumber}</DialogTitle>
        </DialogHeader>
        {result ? (
          <div className="space-y-4 py-2">
            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 space-y-2">
              <p className="text-sm font-semibold text-emerald-800">Payoff Request Submitted</p>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Payoff Amount</p>
                  <p className="font-bold text-emerald-700">{fmt(result.payoffAmount)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Per Diem</p>
                  <p className="font-semibold">{fmt(result.perDiem)}/day</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                The servicer has been notified. A formal payoff letter will be issued within 1–2 business days.
              </p>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleClose}>Close</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="bg-muted/50 rounded-md p-3 text-sm">
              <p className="text-muted-foreground">
                Scheduled maturity: <span className="font-semibold text-foreground">{fmtDate(loan.maturityDate)}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                The payoff quote will be calculated as of the requested date, including accrued interest and outstanding fees.
              </p>
            </div>
            <div>
              <Label>Requested Payoff Date *</Label>
              <Input
                type="date"
                className="mt-1"
                value={payoffDate}
                onChange={(e) => setPayoffDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Textarea
                className="mt-1"
                placeholder="e.g. Refinancing with another lender, please expedite..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button
                disabled={!payoffDate || requestMutation.isPending}
                onClick={() => requestMutation.mutate({
                  loanId: loan.id,
                  requestedPayoffDate: new Date(payoffDate).toISOString(),
                  notes: notes || undefined,
                })}
              >
                {requestMutation.isPending
                  ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" />Submitting...</>
                  : "Submit Payoff Request"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MaturingSoon() {
  const helpTemplate = useHelpTemplate('loans');
  const [search, setSearch] = useState("");
  const [extendTarget, setExtendTarget] = useState<{ id: number; loanNumber: string; maturityDate: Date | string } | null>(null);
  const [payoffTarget, setPayoffTarget] = useState<{ id: number; loanNumber: string; maturityDate: Date | string } | null>(null);

  const utils = trpc.useUtils();
  const { data: alerts = [], isLoading } = trpc.servicing.getMaturityAlerts.useQuery(
    { daysAhead: 30 },
    { refetchInterval: 60_000 }
  );

  const filtered = alerts.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      a.loanNumber?.toLowerCase().includes(q) ||
      a.borrowerName?.toLowerCase().includes(q)
    );
  });

  // Group by urgency tier
  const grouped = TIER_ORDER.reduce<Record<UrgencyTier, typeof filtered>>((acc, tier) => {
    acc[tier] = filtered.filter((a) => getUrgencyTier(a.daysToMaturity) === tier);
    return acc;
  }, { "0-7": [], "8-14": [], "15-30": [] });

  // Summary stats
  const totalPrincipal = alerts.reduce((s, a) => s + (a.currentPrincipal ?? 0), 0);
  const criticalCount = alerts.filter((a) => a.daysToMaturity <= 7).length;
  const urgentCount = alerts.filter((a) => a.daysToMaturity > 7 && a.daysToMaturity <= 14).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/loans">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Maturing Soon</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-0.5">
            Loans reaching maturity within the next 30 days — {alerts.length} loan{alerts.length !== 1 ? "s" : ""} require attention
          </p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
              <CalendarClock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{alerts.length}</p>
              <p className="text-xs text-muted-foreground">Total Maturing</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{criticalCount + urgentCount}</p>
              <p className="text-xs text-muted-foreground">Critical / Urgent (≤ 14 days)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
              <DollarSign className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{fmt(totalPrincipal)}</p>
              <p className="text-xs text-muted-foreground">Total Principal at Maturity</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card className="border shadow-sm">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by loan number or borrower name..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : alerts.length === 0 ? (
        <Card className="border shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <TrendingUp className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <p className="font-semibold text-muted-foreground">No loans maturing in the next 30 days</p>
            <p className="text-sm text-muted-foreground/70 mt-1">All active loans have maturity dates beyond 30 days.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {TIER_ORDER.map((tier) => {
            const loans = grouped[tier];
            if (loans.length === 0) return null;
            const cfg = TIER_CONFIG[tier];
            const TierIcon = cfg.icon;
            return (
              <Card key={tier} className="border shadow-sm overflow-hidden">
                <CardHeader className={`py-3 px-5 ${cfg.cardBg} border-b`}>
                  <CardTitle className={`text-sm font-semibold flex items-center gap-2 ${cfg.cardText}`}>
                    <TierIcon className={`w-4 h-4 ${cfg.cardIcon}`} />
                    {cfg.label}
                    <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full border ${cfg.badgeCls}`}>
                      {loans.length} loan{loans.length !== 1 ? "s" : ""}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Loan #</TableHead>
                        <TableHead>Borrower</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Principal</TableHead>
                        <TableHead>Rate</TableHead>
                        <TableHead>Maturity Date</TableHead>
                        <TableHead>Days Left</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loans.map((loan) => (
                        <TableRow key={loan.id} className={cfg.rowCls}>
                          <TableCell className="font-mono text-xs font-semibold">
                            <Link href={`/loans/${loan.id}`} className="text-primary hover:underline">
                              {loan.loanNumber}
                            </Link>
                          </TableCell>
                          <TableCell className="font-medium text-sm">{loan.borrowerName}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">
                              {loan.productType?.replace(/_/g, " ") ?? "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-sm">{fmt(loan.currentPrincipal)}</TableCell>
                          <TableCell className="text-sm">{loan.interestRate ? `${loan.interestRate.toFixed(2)}%` : "—"}</TableCell>
                          <TableCell className="text-sm">{fmtDate(loan.maturityDate)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs font-bold ${cfg.badgeCls}`}>
                              {loan.daysToMaturity}d
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-xs capitalize ${
                                loan.status === "delinquent"
                                  ? "bg-red-100 text-red-800 border-red-200"
                                  : "bg-green-100 text-green-800 border-green-200"
                              }`}
                            >
                              {loan.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1"
                                onClick={() => setExtendTarget({ id: loan.id, loanNumber: loan.loanNumber, maturityDate: loan.maturityDate })}
                              >
                                <CalendarPlus className="w-3.5 h-3.5" />
                                Extend
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                                onClick={() => setPayoffTarget({ id: loan.id, loanNumber: loan.loanNumber, maturityDate: loan.maturityDate })}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Request Payoff
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Extend Dialog */}
      {extendTarget && (
        <ExtendDialog
          loan={extendTarget}
          open={!!extendTarget}
          onClose={() => setExtendTarget(null)}
          onSuccess={() => utils.servicing.getMaturityAlerts.invalidate()}
        />
      )}

      {/* Request Payoff Dialog */}
      {payoffTarget && (
        <PayoffDialog
          loan={payoffTarget}
          open={!!payoffTarget}
          onClose={() => setPayoffTarget(null)}
        />
      )}
    </div>
  );
}
