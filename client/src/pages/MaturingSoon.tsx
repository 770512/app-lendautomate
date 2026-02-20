import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  CalendarClock,
  DollarSign,
  Loader2,
  Search,
  TrendingUp,
  AlertTriangle,
  Clock,
} from "lucide-react";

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

export default function MaturingSoon() {
  const [search, setSearch] = useState("");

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
          <h1 className="text-2xl font-bold">Maturing Soon</h1>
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
    </div>
  );
}
