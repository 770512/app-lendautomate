import { useState, useEffect } from "react";
import { usePersistedFilters } from "@/hooks/usePersistedFilters";
import { useLocation } from "wouter";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DollarSign, TrendingUp, AlertTriangle, CheckCircle,
  Search, Eye, FileText, Download, Mail, MessageSquare, ChevronDown, ChevronUp, ChevronsUpDown, ShieldAlert, Plus,
} from "lucide-react"
import { useAuth } from "@/_core/hooks/useAuth";
import { useMemo } from "react";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  // DropdownMenuContent items: Extend 7/14/30 days via extendDaysMap (extendShareExpiry) | Unshare All (bulkShareConversations)
} from "@/components/ui/dropdown-menu";
// extendShareExpiry: extend sharing by 7, 14, or 30 days via extendDaysMap state per loanId
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkActionBar } from "@/components/BulkActionBar";
import { FilterPresetBar } from "@/components/FilterPresetBar";
import { CheckSquare, UserCheck } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  delinquent: "bg-amber-100 text-amber-800",
  default: "bg-red-100 text-red-800",
  foreclosure: "bg-red-200 text-red-900",
  paid_off: "bg-slate-100 text-slate-600",
  charged_off: "bg-gray-100 text-gray-600",
};

function fmt(val: string | number | null | undefined, decimals = 2) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

function fmtCurrency(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map(r =>
      headers.map(h => {
        const v = r[h] ?? "";
        const s = String(v).replace(/"/g, '""');
        return /[,"\n]/.test(s) ? `"${s}"` : s;
      }).join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function Loans() {
  const helpTemplate = useHelpTemplate('loans');
  const [location] = useLocation();
  const [loanFilters, setLoanFilters] = usePersistedFilters("loans", {
    status: "all" as string,
    search: "",
    maturingSoon: false,
    suspiciousOnly: false,
    noNotice14: false,
  });
  const status = loanFilters.status;
  const setStatus = (v: string) => setLoanFilters({ status: v });
  const maturingSoon = loanFilters.maturingSoon;
  const setMaturingSoon = (v: boolean) => setLoanFilters({ maturingSoon: v });
  const suspiciousOnly = loanFilters.suspiciousOnly;
  const setSuspiciousOnly = (v: boolean) => setLoanFilters({ suspiciousOnly: v });
  const search = loanFilters.search;
  const setSearch = (v: string) => setLoanFilters({ search: v });
  const noNotice14 = loanFilters.noNotice14;
  const setNoNotice14 = (v: boolean) => setLoanFilters({ noNotice14: v });
  const [offset, setOffset] = useState(0);
  const limit = 20;
  // Sort state for Days Until Maturity column
  const [maturitySort, setMaturitySort] = useState<"asc" | "desc" | null>(null);
  // Sort state for Last Notice column
  const [noticeSort, setNoticeSort] = useState<"asc" | "desc" | null>(null);
  // Bulk selection
  const [selectedLoanIds, setSelectedLoanIds] = useState<Set<number>>(new Set());
  const toggleLoan = (id: number) => setSelectedLoanIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSelected = filtered.length > 0 && filtered.every(l => selectedLoanIds.has(l.id));
  const toggleAll = () => setSelectedLoanIds(allSelected ? new Set() : new Set(filtered.map(l => l.id)));

  // Read ?filter=maturing from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("filter") === "maturing") {
      setMaturingSoon(true);
      setSuspiciousOnly(false);
    }
    if (params.get("filter") === "suspicious") {
      setSuspiciousOnly(true);
    }
  }, []);

  // Fetch loan IDs that have a shared Copilot conversation from a colleague
  const { data: sharedConvData, refetch: refetchSharedIds } = trpc.copilot.getSharedConversationLoanIds.useQuery();
  const sharedLoanIds = useMemo(() => new Set(sharedConvData?.loanIds ?? []), [sharedConvData]);
  const sharedExpiryMap = useMemo(() => sharedConvData?.expiryMap ?? {}, [sharedConvData]);
  const sharedConversationIdMap = useMemo(() => sharedConvData?.conversationIdMap ?? {}, [sharedConvData]);

  // Helper: compute days until expiry for a loan's shared conversation
  const getDaysUntilExpiry = (loanId: number): number | null => {
    const ts = sharedExpiryMap[loanId];
    if (!ts) return null;
    const diff = new Date(ts).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };
  const [unsharingLoanId, setUnsharingLoanId] = useState<number | null>(null);
  const [extendingLoanId, setExtendingLoanId] = useState<number | null>(null);
  // extendDaysMap: per-loan selected days for the extend dropdown (7 / 14 / 30)
  const [extendDaysMap, setExtendDaysMap] = useState<Record<number, number>>({});
  const getExtendDays = (loanId: number) => extendDaysMap[loanId] ?? 7;
  const extendShareExpiryMutation = trpc.copilot.extendShareExpiry.useMutation({
    onSuccess: (_, vars) => {
      const days = (vars as any).days ?? 7;
      toast.success(`Share expiry extended by ${days} days`);
      setExtendingLoanId(null);
      refetchSharedIds();
    },
    onError: () => {
      toast.error('Failed to extend share expiry');
      setExtendingLoanId(null);
    },
  });
  const unshareAllMutation = trpc.copilot.bulkShareConversations.useMutation({
    onSuccess: (result) => {
      toast.success(`Unshared ${result.updated} conversation${result.updated !== 1 ? 's' : ''} from this loan`);
      setUnsharingLoanId(null);
      refetchSharedIds();
    },
    onError: () => {
      toast.error('Failed to unshare conversations');
      setUnsharingLoanId(null);
    },
  });

  const { user } = useAuth();
  const { data: stats } = trpc.servicing.getStats.useQuery();
  const utils = trpc.useUtils();
  const [undoSnapshot, setUndoSnapshot] = useState<{ loanIds: number[]; prevStatuses: Record<number, string> } | null>(null);
  const bulkUpdateLoans = trpc.servicing.bulkUpdateLoans.useMutation({
    onSuccess: (res, variables) => {
      const isDestructive = variables.status === "default";
      if (isDestructive && undoSnapshot) {
        toast.success(`Marked ${res.affected} loan${res.affected !== 1 ? 's' : ''} as Default`, {
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              // Re-issue individual status updates to restore previous statuses
              const snap = undoSnapshot;
              const uniqueStatuses = [...new Set(Object.values(snap.prevStatuses))];
              uniqueStatuses.forEach(status => {
                const ids = snap.loanIds.filter(id => snap.prevStatuses[id] === status);
                if (ids.length) bulkUpdateLoans.mutate({ loanIds: ids, action: "set_status", status: status as "active" | "default" | "paid_off" | "matured" });
              });
              toast.success("Undo successful — loans restored");
            },
          },
        });
      } else {
        toast.success(`Updated ${res.affected} loan${res.affected !== 1 ? 's' : ''}`);
      }
      setSelectedLoanIds(new Set());
      setUndoSnapshot(null);
      utils.servicing.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const { data: settingsData } = trpc.tenants.getSettings.useQuery();
  // Sprint 57 — Suspicious-IP badge: loans with 3+ distinct IPs in 24h
  const { data: suspiciousData } = trpc.borrower.getSuspiciousLoanIds.useQuery(
    { tenantId: user?.tenantId ?? user?.id ?? 0 },
    { enabled: !!(user?.tenantId ?? user?.id), refetchInterval: 5 * 60 * 1000 }
  );
  const suspiciousLoanIds = new Set(suspiciousData?.loanIds ?? []);
  const maturityAlertDays = settingsData?.maturityAlertDays ?? 30;
  const { data: maturityCountData } = trpc.servicing.getMaturityCount.useQuery(
    undefined,
    { refetchInterval: 5 * 60 * 1000 }
  );
  const maturingCount = maturityCountData?.count ?? 0;

  const { data, isLoading } = trpc.servicing.list.useQuery({
    status: status === "all" ? undefined : status,
    limit,
    offset,
    maturingSoon: maturingSoon || undefined,
    maturingSoonDays: maturingSoon ? maturityAlertDays : undefined,
  });

  const loans = data?.loans ?? [];
  const total = data?.total ?? 0;

  const filtered = (() => {
    let list = search
      ? loans.filter(
          (l) =>
            l.loanNumber?.toLowerCase().includes(search.toLowerCase()) ||
            `${l.borrowerFirstName} ${l.borrowerLastName}`.toLowerCase().includes(search.toLowerCase())
        )
      : loans;
    if (suspiciousOnly) {
      list = list.filter((l) => suspiciousLoanIds.has(l.id));
    }
    if (noNotice14) {
      const cutoff = Date.now() - 14 * 86_400_000;
      list = list.filter((l) => {
        const loanAny = l as any;
        if (!loanAny.lastNoticeSentAt) return true; // never had a notice
        return new Date(loanAny.lastNoticeSentAt).getTime() < cutoff;
      });
    }
    // Sort by days until maturity if active
    if (maturitySort) {
      list = [...list].sort((a, b) => {
        const daysA = a.maturityDate ? Math.ceil((new Date(a.maturityDate).getTime() - Date.now()) / 86_400_000) : Infinity;
        const daysB = b.maturityDate ? Math.ceil((new Date(b.maturityDate).getTime() - Date.now()) / 86_400_000) : Infinity;
        return maturitySort === "asc" ? daysA - daysB : daysB - daysA;
      });
    }
    // Sort by last notice (desc = most overdue first, asc = most recently notified first)
    if (noticeSort) {
      list = [...list].sort((a, b) => {
        const aTs = (a as any).lastNoticeSentAt;
        const bTs = (b as any).lastNoticeSentAt;
        const daysA = aTs ? Math.floor((Date.now() - new Date(aTs).getTime()) / 86_400_000) : Infinity;
        const daysB = bTs ? Math.floor((Date.now() - new Date(bTs).getTime()) / 86_400_000) : Infinity;
        return noticeSort === "desc" ? daysB - daysA : daysA - daysB;
      });
    }
    return list;
  })();

  const csvFilename = `loans-${new Date().toISOString().slice(0, 10)}.csv`;
  const csvRows = filtered.map((l) => {
    const la = l as any;
    return {
      "Loan #": l.loanNumber ?? "",
      "Borrower": `${l.borrowerFirstName} ${l.borrowerLastName}`,
      "Product": l.productType ?? "",
      "Principal ($)": l.currentPrincipal ?? "0",
      "Rate (%)": l.interestRate ?? "0",
      "Status": l.status ?? "",
      "Next Payment": l.nextPaymentDate ? new Date(l.nextPaymentDate).toLocaleDateString() : "",
      "Maturity Date": l.maturityDate ? new Date(l.maturityDate).toLocaleDateString() : "",
      "Last Notice Sent": la.lastNoticeSentAt ? new Date(la.lastNoticeSentAt).toLocaleDateString() : "",
      "Days Since Last Notice": la.lastNoticeSentAt ? Math.floor((Date.now() - new Date(la.lastNoticeSentAt).getTime()) / 86400000) : "",
    };
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-heading">Loan Servicing</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage active loans, payments, and portfolio</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={filtered.length === 0}
          onClick={() => exportToCsv(csvFilename, csvRows)}
        >
          <Download className="h-4 w-4 mr-1.5" /> Export CSV
        </Button>
        <PageHelpButton />
      </div>

      {/* Stats */}
      <div data-tour="loan-stats" className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "Total Loans", icon: FileText, iconBg: "bg-blue-100", iconColor: "text-blue-600", value: Number(stats?.totalLoans ?? 0), fmt: String },
          { label: "Active Loans", icon: CheckCircle, iconBg: "bg-emerald-100", iconColor: "text-emerald-600", value: Number(stats?.activeLoans ?? 0), fmt: String },
          { label: "Delinquent", icon: AlertTriangle, iconBg: "bg-amber-100", iconColor: "text-amber-600", value: Number(stats?.delinquentLoans ?? 0), fmt: String },
          { label: "Portfolio Balance", icon: DollarSign, iconBg: "bg-purple-100", iconColor: "text-purple-600", value: stats?.totalPortfolio, fmt: fmtCurrency },
        ].map((s) => (
          <Card key={s.label} className="border shadow-sm">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 ${s.iconBg} rounded-lg flex-shrink-0`}><s.icon className={`h-4 w-4 ${s.iconColor}`} /></div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground font-medium">{s.label}</p>
                  <p className="text-xl font-bold text-foreground leading-tight">{s.fmt(s.value as never)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick-filter chips */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => { setMaturingSoon(false); setSuspiciousOnly(false); setStatus("all"); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            !maturingSoon && status === "all"
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground border-border hover:border-primary/50"
          }`}
        >
          All Loans
        </button>
        <button
          onClick={() => { setMaturingSoon(false); setStatus("active"); setSuspiciousOnly(false); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            !maturingSoon && status === "active"
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-background text-muted-foreground border-border hover:border-emerald-500/50"
          }`}
        >
          Active
        </button>
        <button
          onClick={() => { setMaturingSoon(false); setSuspiciousOnly(false); setStatus("delinquent"); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            !maturingSoon && status === "delinquent"
              ? "bg-amber-600 text-white border-amber-600"
              : "bg-background text-muted-foreground border-border hover:border-amber-500/50"
          }`}
        >
          <AlertTriangle className="h-3 w-3" /> Delinquent
        </button>
        <button
          onClick={() => { setMaturingSoon(true); setSuspiciousOnly(false); setStatus("all"); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            maturingSoon
              ? "bg-orange-500 text-white border-orange-500"
              : "bg-background text-muted-foreground border-border hover:border-orange-400/50"
          }`}
        >
          <TrendingUp className="h-3 w-3" /> Maturing Soon
          {maturingCount > 0 && (
            <span className={`ml-1 inline-flex items-center justify-center rounded-full text-[10px] font-bold w-4 h-4 ${
              maturingSoon ? "bg-white/30 text-white" : "bg-orange-500 text-white"
            }`}>{maturingCount > 99 ? "99+" : maturingCount}</span>
          )}
          {maturingSoon && <span className="ml-1 opacity-80">({maturityAlertDays}d)</span>}
        </button>
        <button
          onClick={() => { setNoNotice14((v: any) => !v); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            noNotice14
              ? "bg-rose-600 text-white border-rose-600"
              : "bg-background text-muted-foreground border-border hover:border-rose-400/50"
          }`}
        >
          <Mail className="h-3 w-3" /> No notice in 14+ days
        </button>
        <button
          data-testid="filter-suspicious"
          onClick={() => { setSuspiciousOnly(true); setMaturingSoon(false); setStatus("all"); setOffset(0); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            suspiciousOnly
              ? "bg-red-600 text-white border-red-600"
              : "bg-background text-muted-foreground border-border hover:border-red-400/50"
          }`}
        >
          <ShieldAlert className="h-3 w-3" /> Suspicious
          {suspiciousLoanIds.size > 0 && (
            <span className={`ml-1 inline-flex items-center justify-center rounded-full text-[10px] font-bold w-4 h-4 ${
              suspiciousOnly ? "bg-white/30 text-white" : "bg-red-600 text-white"
            }`}>{suspiciousLoanIds.size > 99 ? "99+" : suspiciousLoanIds.size}</span>
          )}
        </button>
      </div>

      {/* Filters */}
      <Card data-tour="loan-filters">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by loan number or borrower..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <FilterPresetBar
              page="loans"
              currentFilters={loanFilters as Record<string, unknown>}
              onApply={(f) => setLoanFilters(f as typeof loanFilters)}
            />
            <Select value={status} onValueChange={(v) => { setStatus(v); setOffset(0); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="delinquent">Delinquent</SelectItem>
                <SelectItem value="default">Default</SelectItem>
                <SelectItem value="foreclosure">Foreclosure</SelectItem>
                <SelectItem value="paid_off">Paid Off</SelectItem>
                <SelectItem value="charged_off">Charged Off</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <TrendingUp className="h-7 w-7 text-muted-foreground/50" />
              </div>
              <p className="empty-state-title">No loans found</p>
              <p className="empty-state-desc">Activate a loan from a funded deal to get started.</p>
              <div className="flex gap-2 mt-4 justify-center">
                <Button size="sm" asChild>
                  <Link href="/deals"><Plus className="w-4 h-4 mr-1.5" /> Go to Deals</Link>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/loans/new">Add Loan Manually</Link>
                </Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" />
                  </TableHead>
                  <TableHead>Loan #</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Principal</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead>Next Payment</TableHead>
                  <TableHead
                    className="text-right cursor-pointer select-none hover:text-foreground transition-colors"
                    onClick={() => setMaturitySort(prev => prev === "asc" ? "desc" : prev === "desc" ? null : "asc")}
                    title="Sort by days until maturity"
                  >
                    <span className="inline-flex items-center justify-end gap-1">
                      Maturity
                      {maturitySort === "asc" ? (
                        <ChevronUp className="h-3.5 w-3.5 text-primary" />
                      ) : maturitySort === "desc" ? (
                        <ChevronDown className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
                      )}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none whitespace-nowrap"
                    onClick={() => {
                      setMaturitySort(null);
                      setNoticeSort((prev) => prev === "desc" ? "asc" : "desc");
                    }}
                  >
                    <span className="inline-flex items-center gap-1">
                      Last Notice
                      {noticeSort === "asc" ? (
                        <ChevronUp className="h-3.5 w-3.5 text-primary" />
                      ) : noticeSort === "desc" ? (
                        <ChevronDown className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
                      )}
                    </span>
                  </TableHead>
                  <TableHead title="AI-computed delinquency risk score (1=low, 10=high), updated nightly">Risk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((loan) => (
                  <TableRow key={loan.id} className={`table-row-hover${selectedLoanIds.has(loan.id) ? ' bg-primary/5' : ''}`}>
                    <TableCell className="w-10" onClick={e => e.stopPropagation()}>
                      <Checkbox checked={selectedLoanIds.has(loan.id)} onCheckedChange={() => toggleLoan(loan.id)} aria-label={`Select loan ${loan.loanNumber}`} />
                    </TableCell>
                    <TableCell className="font-mono text-sm font-medium">
                      <span className="flex items-center gap-1.5">
                        {loan.loanNumber}
                        {/* Sprint 57 — Suspicious-IP badge */}
                        {suspiciousLoanIds.has(loan.id) && (
                          <span
                            title="Suspicious login activity: 3+ distinct IP addresses accessed this loan in the last 24 hours"
                            aria-label="Suspicious login activity detected"
                            className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700"
                          >
                            <ShieldAlert className="h-2.5 w-2.5 text-red-600" />
                            Suspicious
                          </span>
                        )}
                        {/* sharedWithTenant badge — shows expiry if sharedUntil is set */}
                        {sharedLoanIds.has(loan.id) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <span
                                title={(() => {
                                  const days = getDaysUntilExpiry(loan.id);
                                  return days !== null
                                    ? `Shared Copilot — expires in ${days} day${days !== 1 ? 's' : ''}`
                                    : 'A colleague shared a Copilot conversation on this loan — click for options';
                                })()}
                                className="inline-flex items-center gap-0.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 cursor-pointer hover:bg-violet-200 transition-colors"
                              >
                                <MessageSquare className="h-2.5 w-2.5" />
                                Shared
                                {(() => {
                                  const daysUntilExpiry = getDaysUntilExpiry(loan.id);
                                  return daysUntilExpiry !== null ? (
                                    <span className="ml-0.5 text-[9px] text-violet-500">
                                      · {daysUntilExpiry}d
                                    </span>
                                  ) : null;
                                })()}
                                <ChevronDown className="h-2 w-2 ml-0.5" />
                              </span>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-52">
                              {/* Extend N days — extendDaysMap[loan.id] selects 7/14/30; renews sharedUntil */}
                              {getDaysUntilExpiry(loan.id) !== null && (
                                <>
                                  <div className="px-2 pt-1 pb-0.5">
                                    <Select
                                      value={String(getExtendDays(loan.id))}
                                      onValueChange={(v) => setExtendDaysMap(prev => ({ ...prev, [loan.id]: Number(v) }))}
                                    >
                                      <SelectTrigger className="h-6 text-xs w-full">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="7">Extend 7 days</SelectItem>
                                        <SelectItem value="14">Extend 14 days</SelectItem>
                                        <SelectItem value="30">Extend 30 days</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <DropdownMenuItem
                                    className="text-xs"
                                    disabled={extendingLoanId === loan.id || extendShareExpiryMutation.isPending}
                                    onClick={() => {
                                      const convId = sharedConversationIdMap[loan.id];
                                      if (!convId) return;
                                      setExtendingLoanId(loan.id);
                                      const days = getExtendDays(loan.id);
                                      extendShareExpiryMutation.mutate({ conversationId: convId, days });
                                    }}
                                  >
                                    {extendingLoanId === loan.id ? 'Extending…' : `Apply extension`}
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuItem
                                className="text-xs text-destructive focus:text-destructive"
                                disabled={unsharingLoanId === loan.id || unshareAllMutation.isPending}
                                onClick={() => {
                                  setUnsharingLoanId(loan.id);
                                  unshareAllMutation.mutate({
                                    tenantId: loan.tenantId,
                                    conversationIds: [],
                                    sharedWithTenant: false,
                                    contextId: loan.id,
                                    contextType: 'loan',
                                  });
                                }}
                              >
                                {unsharingLoanId === loan.id ? 'Unsharing…' : 'Unshare All'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </span>
                    </TableCell>
                    <TableCell>{loan.borrowerFirstName} {loan.borrowerLastName}</TableCell>
                    <TableCell className="capitalize">{loan.productType?.replace("_", " ")}</TableCell>
                    <TableCell className="text-right font-medium">{fmtCurrency(loan.currentPrincipal)}</TableCell>
                    <TableCell className="text-right">{fmt(loan.interestRate)}%</TableCell>
                    <TableCell>
                      {loan.nextPaymentDate
                        ? new Date(loan.nextPaymentDate).toLocaleDateString()
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {(() => {
                        if (!loan.maturityDate) return <span className="text-muted-foreground">—</span>;
                        const daysLeft = Math.ceil((new Date(loan.maturityDate).getTime() - Date.now()) / 86_400_000);
                        if (daysLeft < 0) return <span className="text-xs font-medium text-red-600">Matured</span>;
                        if (daysLeft <= 30) return <span className="text-xs font-semibold text-red-600">{daysLeft}d</span>;
                        if (daysLeft <= 60) return <span className="text-xs font-semibold text-orange-500">{daysLeft}d</span>;
                        if (daysLeft <= 90) return <span className="text-xs font-semibold text-amber-500">{daysLeft}d</span>;
                        return <span className="text-xs text-muted-foreground">{daysLeft}d</span>;
                      })()}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const loanAny = loan as any;
                        if (!loanAny.lastNoticeSentAt) return <span className="text-muted-foreground text-xs">—</span>;
                        const daysSince = Math.floor((Date.now() - new Date(loanAny.lastNoticeSentAt).getTime()) / 86_400_000);
                        const color = daysSince > 14 ? 'text-red-600 font-semibold' : daysSince > 7 ? 'text-amber-600 font-medium' : 'text-emerald-600';
                        return <span className={`text-xs ${color}`}>{daysSince}d ago</span>;
                      })()}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const rs = (loan as any).riskScore as number | null;
                        if (!rs) return <span className="text-xs text-muted-foreground">—</span>;
                        const color = rs >= 8 ? 'bg-red-100 text-red-700 border-red-200' : rs >= 6 ? 'bg-amber-100 text-amber-700 border-amber-200' : rs >= 4 ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-emerald-100 text-emerald-700 border-emerald-200';
                        const label = rs >= 8 ? 'High' : rs >= 6 ? 'Med' : rs >= 4 ? 'Mod' : 'Low';
                        return (
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded border ${color}`} title={`AI Risk Score: ${rs}/10 — updated nightly`}>
                            {rs}<span className="font-normal opacity-60">/{label}</span>
                          </span>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <Badge className={STATUS_COLORS[loan.status ?? "active"] ?? ""}>
                        {(loan.status ?? "active").replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/loans/${loan.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {offset + 1}–{Math.min(offset + limit, total)} of {total} loans
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>
              Next
            </Button>
          </div>
        </div>
      )}
      {/* Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedLoanIds.size}
        onClear={() => setSelectedLoanIds(new Set())}
        actions={[
          {
            label: "Set Active",
            icon: <CheckSquare className="h-4 w-4" />,
            onClick: () => bulkUpdateLoans.mutate({ loanIds: Array.from(selectedLoanIds), action: "set_status", status: "active" }),
            loading: bulkUpdateLoans.isPending,
          },
          {
            label: "Set Default",
            icon: <CheckSquare className="h-4 w-4" />,
            variant: "destructive" as const,
            onClick: () => {
              const ids = Array.from(selectedLoanIds);
              // Capture previous statuses for undo
              const prevStatuses: Record<number, string> = {};
              ids.forEach(id => {
                const loan = filtered.find(l => l.id === id);
                if (loan) prevStatuses[id] = loan.status;
              });
              setUndoSnapshot({ loanIds: ids, prevStatuses });
              bulkUpdateLoans.mutate({ loanIds: ids, action: "set_status", status: "default" });
            },
            loading: bulkUpdateLoans.isPending,
          },
          {
            label: "Export Selected",
            icon: <UserCheck className="h-4 w-4" />,
            onClick: () => {
              const rows = filtered.filter(l => selectedLoanIds.has(l.id)).map(l => ({
                "Loan #": l.loanNumber ?? "",
                "Borrower": `${l.borrowerFirstName} ${l.borrowerLastName}`,
                "Principal": l.currentPrincipal ?? "0",
                "Status": l.status ?? "",
              }));
              exportToCsv(`loans-selected-${Date.now()}.csv`, rows);
            },
          },
        ]}
      />
    </div>
  );
}
