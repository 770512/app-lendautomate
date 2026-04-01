/**
 * LoanTapeExport.tsx
 * MISMO-aligned loan tape export page.
 * Lets lenders filter their portfolio and download a standardised CSV
 * suitable for sharing with secondary market buyers or warehouse lenders.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Download, RefreshCw, FileSpreadsheet, TrendingUp,
  DollarSign, AlertTriangle, BarChart2, Filter,
} from "lucide-react";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

const LOAN_STATUSES = ["active", "delinquent", "default", "paid_off", "foreclosure", "charged_off"];
const PRODUCT_TYPES = ["bridge", "construction", "fix_and_flip", "rental", "commercial", "land"];

function fmt(n: number, decimals = 2) {
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function fmtCurrency(n: number) {
  if (n >= 1_000_000) return `$${fmt(n / 1_000_000)}M`;
  if (n >= 1_000) return `$${fmt(n / 1_000)}K`;
  return `$${fmt(n)}`;
}

export default function LoanTapeExport() {
  // ── Filters ──────────────────────────────────────────────────────────────────
  const [statuses, setStatuses] = useState<string[]>([]);
  const [productTypes, setProductTypes] = useState<string[]>([]);
  const [minPrincipal, setMinPrincipal] = useState("");
  const [maxPrincipal, setMaxPrincipal] = useState("");
  const [fundedAfter, setFundedAfter] = useState("");
  const [fundedBefore, setFundedBefore] = useState("");
  const [maturingBefore, setMaturingBefore] = useState("");
  const [downloading, setDownloading] = useState(false);

  // ── Summary (always full portfolio) ──────────────────────────────────────────
  const { data: summary, isLoading: summaryLoading } = trpc.loans.getLoanTapeSummary.useQuery();

  // ── Filtered tape (for count preview) ────────────────────────────────────────
  const filterInput = {
    statuses: statuses.length ? statuses : undefined,
    productTypes: productTypes.length ? productTypes : undefined,
    minPrincipal: minPrincipal ? parseFloat(minPrincipal) : undefined,
    maxPrincipal: maxPrincipal ? parseFloat(maxPrincipal) : undefined,
    fundedAfter: fundedAfter || undefined,
    fundedBefore: fundedBefore || undefined,
    maturingBefore: maturingBefore || undefined,
    format: "json" as const,
  };
  const { data: preview, isLoading: previewLoading, refetch } = trpc.loans.generateLoanTape.useQuery(filterInput);

  // ── Download CSV ──────────────────────────────────────────────────────────────
  const utils = trpc.useUtils();
  async function handleDownload() {
    setDownloading(true);
    try {
      const result = await utils.loans.generateLoanTape.fetch({ ...filterInput, format: "csv" });
      if (result.format !== "csv" || !result.csv) {
        toast.error("No data to export");
        return;
      }
      const blob = new Blob([result.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ts = new Date().toISOString().slice(0, 10);
      const statusSuffix = statuses.length ? `-${statuses.join("+")}` : "";
      a.download = `loan-tape${statusSuffix}-${ts}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.count} loan${result.count !== 1 ? "s" : ""} to CSV`);
    } catch {
      toast.error("Export failed — please try again");
    } finally {
      setDownloading(false);
    }
  }

  function toggleStatus(s: string) {
    setStatuses(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  }
  function toggleProduct(p: string) {
    setProductTypes(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  }
  function clearFilters() {
    setStatuses([]);
    setProductTypes([]);
    setMinPrincipal("");
    setMaxPrincipal("");
    setFundedAfter("");
    setFundedBefore("");
    setMaturingBefore("");
  }

  const hasFilters = statuses.length > 0 || productTypes.length > 0 ||
    minPrincipal || maxPrincipal || fundedAfter || fundedBefore || maturingBefore;

  // ── Status colour map ─────────────────────────────────────────────────────────
  const statusColour: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    delinquent: "bg-amber-100 text-amber-700 border-amber-200",
    default: "bg-red-100 text-red-700 border-red-200",
    paid_off: "bg-slate-100 text-slate-600 border-slate-200",
    foreclosure: "bg-orange-100 text-orange-700 border-orange-200",
    charged_off: "bg-zinc-100 text-zinc-600 border-zinc-200",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-blue-600" />
            Loan Tape Export
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            MISMO-aligned CSV export for secondary market buyers and warehouse lenders.
          </p>
        </div>
        <Button
          onClick={handleDownload}
          disabled={downloading || previewLoading || (preview?.count ?? 0) === 0}
          className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
        >
          {downloading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {downloading ? "Exporting…" : `Export ${preview?.count ?? "…"} Loans`}
        </Button>
      </div>

      {/* Portfolio Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Total UPB",
            value: summaryLoading ? null : fmtCurrency(summary?.totalUPB ?? 0),
            icon: DollarSign,
            color: "text-blue-600",
          },
          {
            label: "Total Loans",
            value: summaryLoading ? null : (summary?.totalLoans ?? 0).toString(),
            icon: BarChart2,
            color: "text-indigo-600",
          },
          {
            label: "Avg Rate",
            value: summaryLoading ? null : `${fmt(summary?.avgInterestRate ?? 0, 2)}%`,
            icon: TrendingUp,
            color: "text-emerald-600",
          },
          {
            label: "Delinquency Rate",
            value: summaryLoading ? null : `${fmt(summary?.delinquencyRate ?? 0, 1)}%`,
            icon: AlertTriangle,
            color: (summary?.delinquencyRate ?? 0) > 10 ? "text-red-600" : "text-amber-600",
          },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="border shadow-sm">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  {value === null
                    ? <Skeleton className="h-7 w-20 mt-1" />
                    : <p className="text-xl font-bold mt-0.5">{value}</p>}
                </div>
                <Icon className={`w-7 h-7 ${color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Filters Panel */}
        <Card className="md:col-span-1 border shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-muted-foreground" />
                Filters
              </CardTitle>
              {hasFilters && (
                <Button variant="ghost" size="sm" className="text-xs h-6 px-2 text-muted-foreground" onClick={clearFilters}>
                  Clear all
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Status chips */}
            <div>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 block">
                Loan Status
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {LOAN_STATUSES.map(s => (
                  <button
                    key={s}
                    onClick={() => toggleStatus(s)}
                    className={`text-xs px-2 py-1 rounded border font-medium transition-all ${
                      statuses.includes(s)
                        ? statusColour[s] + " ring-2 ring-offset-1 ring-current"
                        : "bg-muted text-muted-foreground border-transparent hover:border-border"
                    }`}
                  >
                    {s.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
            </div>

            {/* Product type chips */}
            <div>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 block">
                Product Type
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {PRODUCT_TYPES.map(p => (
                  <button
                    key={p}
                    onClick={() => toggleProduct(p)}
                    className={`text-xs px-2 py-1 rounded border font-medium transition-all ${
                      productTypes.includes(p)
                        ? "bg-blue-100 text-blue-700 border-blue-200 ring-2 ring-offset-1 ring-blue-400"
                        : "bg-muted text-muted-foreground border-transparent hover:border-border"
                    }`}
                  >
                    {p.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
            </div>

            {/* Principal range */}
            <div>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 block">
                Current Principal ($)
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  value={minPrincipal}
                  onChange={e => setMinPrincipal(e.target.value)}
                  className="h-8 text-sm"
                />
                <span className="text-muted-foreground text-xs">–</span>
                <Input
                  type="number"
                  placeholder="Max"
                  value={maxPrincipal}
                  onChange={e => setMaxPrincipal(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            </div>

            {/* Funded date range */}
            <div>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 block">
                Funded Date
              </Label>
              <div className="space-y-1.5">
                <Input type="date" value={fundedAfter} onChange={e => setFundedAfter(e.target.value)} className="h-8 text-sm" />
                <Input type="date" value={fundedBefore} onChange={e => setFundedBefore(e.target.value)} className="h-8 text-sm" />
              </div>
            </div>

            {/* Maturing before */}
            <div>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 block">
                Maturing Before
              </Label>
              <Input type="date" value={maturingBefore} onChange={e => setMaturingBefore(e.target.value)} className="h-8 text-sm" />
            </div>
          </CardContent>
        </Card>

        {/* Preview + Breakdown */}
        <div className="md:col-span-2 space-y-4">
          {/* Filtered count */}
          <Card className="border shadow-sm">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Matching loans</p>
                  {previewLoading
                    ? <Skeleton className="h-8 w-24 mt-1" />
                    : <p className="text-3xl font-bold mt-0.5">{preview?.count ?? 0}</p>}
                  {!previewLoading && preview && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Total UPB: <span className="font-semibold text-foreground">{fmtCurrency(preview.summary?.totalUPB ?? 0)}</span>
                      {" · "}Avg rate: <span className="font-semibold text-foreground">{fmt(preview.summary?.avgInterestRate ?? 0, 2)}%</span>
                    </p>
                  )}
                </div>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => refetch()}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Status breakdown */}
          {!summaryLoading && summary && Object.keys(summary.statusBreakdown).length > 0 && (
            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Portfolio by Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(summary.statusBreakdown)
                    .sort(([, a], [, b]) => b - a)
                    .map(([status, count]) => {
                      const pct = summary.totalLoans > 0 ? (count / summary.totalLoans) * 100 : 0;
                      return (
                        <div key={status} className="flex items-center gap-3">
                          <div className="w-24 text-xs capitalize text-muted-foreground truncate">
                            {status.replace(/_/g, " ")}
                          </div>
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                status === "active" ? "bg-emerald-500" :
                                status === "delinquent" ? "bg-amber-500" :
                                status === "default" ? "bg-red-500" :
                                status === "paid_off" ? "bg-slate-400" :
                                "bg-orange-500"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-xs font-medium w-8 text-right">{count}</div>
                          <div className="text-xs text-muted-foreground w-10 text-right">{fmt(pct, 1)}%</div>
                        </div>
                      );
                    })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Product breakdown */}
          {!summaryLoading && summary && Object.keys(summary.productBreakdown).length > 0 && (
            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Portfolio by Product Type</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(summary.productBreakdown)
                    .sort(([, a], [, b]) => b - a)
                    .map(([product, count]) => (
                      <Badge key={product} variant="secondary" className="text-xs gap-1">
                        {product.replace(/_/g, " ")}
                        <span className="font-bold">{count}</span>
                      </Badge>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* CSV columns reference */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">MISMO-Aligned Export Columns</CardTitle>
              <CardDescription className="text-xs">
                CSV includes all standard fields required by secondary market buyers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "loan_number", "borrower_first_name", "borrower_last_name", "borrower_email",
                  "product_type", "payment_type", "original_principal", "current_principal",
                  "interest_rate_pct", "term_months", "amortization_months", "payment_frequency",
                  "currency", "jurisdiction", "funded_date", "first_payment_date", "maturity_date",
                  "last_payment_date", "paid_off_date", "accrued_interest", "total_interest_paid",
                  "total_principal_paid", "total_fees_paid", "reserve_balance", "status",
                  "days_delinquent", "last_payment_amount", "next_payment_date", "next_payment_amount",
                  "prepayment_penalty", "prepayment_months", "construction_budget", "holdback_balance",
                  "auto_pay_enabled",
                ].map(col => (
                  <code key={col} className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground">
                    {col}
                  </code>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
