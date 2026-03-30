import { useState } from 'react';
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { FloatingCopilot } from '@/components/FloatingCopilot';

function fmt(val: number | string | null | undefined) {
  const n = parseFloat(String(val ?? "0"));
  return isNaN(n) ? "$0.00" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type DpdTier = "0-30" | "31-60" | "61-90" | "90+";

function getDpdTier(days: number): DpdTier {
  if (days <= 30) return "0-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

const TIER_CONFIG: Record<DpdTier, {
  label: string;
  badgeCls: string;
  rowCls: string;
  cardBg: string;
  cardIcon: string;
  cardText: string;
}> = {
  "0-30": {
    label: "0–30 days",
    badgeCls: "bg-amber-100 text-amber-800 border-amber-200",
    rowCls: "bg-amber-50/30 hover:bg-amber-50/60",
    cardBg: "bg-amber-50",
    cardIcon: "text-amber-500",
    cardText: "text-amber-700",
  },
  "31-60": {
    label: "31–60 days",
    badgeCls: "bg-orange-100 text-orange-800 border-orange-200",
    rowCls: "bg-orange-50/30 hover:bg-orange-50/60",
    cardBg: "bg-orange-50",
    cardIcon: "text-orange-500",
    cardText: "text-orange-700",
  },
  "61-90": {
    label: "61–90 days",
    badgeCls: "bg-red-100 text-red-800 border-red-200",
    rowCls: "bg-red-50/30 hover:bg-red-50/60",
    cardBg: "bg-red-50",
    cardIcon: "text-red-500",
    cardText: "text-red-700",
  },
  "90+": {
    label: "90+ days",
    badgeCls: "bg-rose-200 text-rose-900 border-rose-300",
    rowCls: "bg-rose-50/50 hover:bg-rose-50/80",
    cardBg: "bg-rose-50",
    cardIcon: "text-rose-600",
    cardText: "text-rose-800",
  },
};

const TIER_ORDER: DpdTier[] = ["0-30", "31-60", "61-90", "90+"];

export default function DelinquentLoans() {
  const helpTemplate = useHelpTemplate('loans');
  const [search, setSearch] = useState("");
  const [activeTier, setActiveTier] = useState<DpdTier | null>(null);
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const [resolvingIds, setResolvingIds] = useState<Set<number>>(new Set());

  const utils = trpc.useUtils();
  const { data: delinquentData, isLoading } = trpc.servicing.getDelinquentItems.useQuery();
  const items = delinquentData?.items ?? [];
  const overdueThresholdDays = delinquentData?.overdueThresholdDays ?? 1;

  const resolveDelinquency = trpc.servicing.resolveDelinquency.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Loan resolved and returned to active status`);
      setResolvingIds(prev => { const next = new Set(prev); next.delete(vars.loanId); return next; });
      utils.servicing.getDelinquentItems.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkResolve = trpc.servicing.bulkResolveDelinquency.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.resolved} loan(s) resolved and returned to active status`);
      setSelectedIds(new Set());
      utils.servicing.getDelinquentItems.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const sendReminder = trpc.servicing.sendDelinquencyReminder.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Reminder logged for ${vars.borrowerName}`);
      setSentIds((prev) => { const next = new Set(prev); next.add(vars.loanId); return next; });
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkReminder = trpc.servicing.bulkSendDelinquencyReminders.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.sent} reminder(s) sent successfully`);
      setSelectedIds(prev => {
        prev.forEach(id => setSentIds(s => { const ns = new Set(s); ns.add(id); return ns; }));
        return new Set();
      });
    },
    onError: (e) => toast.error(e.message),
  });

  // Apply search filter
  const searched = items.filter((item) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      item.loanNumber.toLowerCase().includes(q) ||
      `${item.borrowerFirstName} ${item.borrowerLastName}`.toLowerCase().includes(q) ||
      (item.borrowerEmail ?? "").toLowerCase().includes(q)
    );
  });

  // Tier counts (from searched set)
  const tierCounts = TIER_ORDER.reduce<Record<DpdTier, number>>((acc, t) => {
    acc[t] = searched.filter((i) => getDpdTier(i.daysPastDue) === t).length;
    return acc;
  }, { "0-30": 0, "31-60": 0, "61-90": 0, "90+": 0 });

  // Apply tier filter
  const filtered = activeTier
    ? searched.filter((i) => getDpdTier(i.daysPastDue) === activeTier)
    : searched;

  // Summary stats
  const totalOutstanding = searched.reduce((s, i) => s + i.outstanding, 0);
  const uniqueLoans = new Set(searched.map((i) => i.loanId)).size;
  const worstDpd = searched.reduce((max, i) => Math.max(max, i.daysPastDue), 0);

  const allSelected = filtered.length > 0 && filtered.every(i => selectedIds.has(i.loanId));

  const handleBulkRemind = () => {
    const selectedItems = filtered.filter(i => selectedIds.has(i.loanId));
    if (!selectedItems.length) { toast.error("Select at least one loan"); return; }
    bulkReminder.mutate({
      loans: selectedItems.map(i => ({
        loanId: i.loanId,
        loanNumber: i.loanNumber,
        borrowerName: `${i.borrowerFirstName} ${i.borrowerLastName}`,
        borrowerEmail: i.borrowerEmail,
        outstanding: i.outstanding,
        daysPastDue: i.daysPastDue,
      })),
    });
  };

  const handleBulkResolve = () => {
    const uniqueLoanIds = [...new Set(filtered.filter(i => selectedIds.has(i.loanId)).map(i => i.loanId))];
    if (!uniqueLoanIds.length) { toast.error("Select at least one loan"); return; }
    bulkResolve.mutate({ loanIds: uniqueLoanIds });
  };

  function daysSinceNotice(lastNoticeSentAt: string | null | undefined): number | null {
    if (!lastNoticeSentAt) return null;
    const sent = new Date(lastNoticeSentAt);
    return Math.floor((Date.now() - sent.getTime()) / 86_400_000);
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">{/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-red-500" />
            Delinquent Loans
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Overdue schedule items requiring immediate attention
          </p>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 bg-amber-50">
              SLA threshold: {overdueThresholdDays} day{overdueThresholdDays !== 1 ? 's' : ''}
            </Badge>
            <Link href="/tenants">
              <button className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                <Settings className="h-3 w-3" /> Configure
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Portfolio summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-50">
                <DollarSign className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Outstanding</p>
                <p className="text-lg font-bold text-foreground">{fmt(totalOutstanding)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Delinquent Loans</p>
                <p className="text-lg font-bold text-foreground">{uniqueLoans}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-50">
                <Clock className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Worst DPD</p>
                <p className="text-lg font-bold text-foreground">{worstDpd} days</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DPD Tier breakdown */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-foreground">DPD Breakdown</h2>
          {activeTier && (
            <button className="text-xs text-primary underline" onClick={() => setActiveTier(null)}>
              Clear filter
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TIER_ORDER.map((tier) => {
            const cfg = TIER_CONFIG[tier];
            const count = tierCounts[tier];
            const isActive = activeTier === tier;
            return (
              <button
                key={tier}
                onClick={() => setActiveTier(isActive ? null : tier)}
                className={`rounded-lg border p-3 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary
                  ${cfg.cardBg}
                  ${isActive ? "ring-2 ring-primary shadow-md" : "hover:shadow-sm border-border"}
                `}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-medium ${cfg.cardText}`}>{cfg.label}</span>
                  <AlertTriangle className={`h-3.5 w-3.5 ${cfg.cardIcon}`} />
                </div>
                <p className={`text-2xl font-bold ${cfg.cardText}`}>{count}</p>
                <p className={`text-xs mt-0.5 ${cfg.cardText} opacity-70`}>
                  {count === 1 ? "item" : "items"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search + table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base">
                Overdue Schedule Items
                {activeTier && (
                  <Badge className={`ml-2 text-xs ${TIER_CONFIG[activeTier].badgeCls}`}>
                    {TIER_CONFIG[activeTier].label}
                  </Badge>
                )}
              </CardTitle>
              {selectedIds.size > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50"
                    disabled={bulkReminder.isPending}
                    onClick={handleBulkRemind}
                  >
                    {bulkReminder.isPending ? (
                      <><Loader2 className="h-3 w-3 animate-spin" /> Sending…</>
                    ) : (
                      <><Bell className="h-3 w-3" /> Send Reminder ({selectedIds.size})</>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                    disabled={bulkResolve.isPending}
                    onClick={handleBulkResolve}
                  >
                    {bulkResolve.isPending ? (
                      <><Loader2 className="h-3 w-3 animate-spin" /> Resolving…</>
                    ) : (
                      <><ShieldCheck className="h-3 w-3" /> Bulk Resolve ({selectedIds.size})</>
                    )}
                  </Button>
                </div>
              )}
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8 h-8 text-sm"
                placeholder="Search loan # or borrower…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : !filtered.length ? (
            <div className="py-16 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto mb-3" />
              <p className="font-medium text-foreground">
                {search || activeTier
                  ? "No matching delinquent items"
                  : "No delinquent items — portfolio is current!"}
              </p>
              {(search || activeTier) && (
                <p className="text-sm text-muted-foreground mt-1">Try adjusting your search or filter</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-xs bg-muted/30">
                    <th className="py-2.5 px-4">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(v) => {
                          if (v) setSelectedIds(new Set(filtered.map(i => i.loanId)));
                          else setSelectedIds(new Set());
                        }}
                      />
                    </th>
                    <th className="text-left py-2.5 px-4 font-medium">Loan #</th>
                    <th className="text-left py-2.5 px-4 font-medium">Borrower</th>
                    <th className="text-center py-2.5 px-4 font-medium">Period</th>
                    <th className="text-right py-2.5 px-4 font-medium">Due Date</th>
                    <th className="text-center py-2.5 px-4 font-medium">DPD</th>
                    <th className="text-center py-2.5 px-4 font-medium">Tier</th>
                    <th className="text-right py-2.5 px-4 font-medium">Total Due</th>
                    <th className="text-right py-2.5 px-4 font-medium">Paid</th>
                    <th className="text-right py-2.5 px-4 font-medium">Outstanding</th>
                    <th className="text-center py-2.5 px-4 font-medium">Status</th>
                    <th className="text-center py-2.5 px-4 font-medium">Last Notice</th>
                    <th className="text-right py-2.5 px-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const tier = getDpdTier(item.daysPastDue);
                    const cfg = TIER_CONFIG[tier];
                    const alreadySent = sentIds.has(item.loanId);
                    const isSelected = selectedIds.has(item.loanId);
                    return (
                      <tr
                        key={item.scheduleId}
                        className={`border-b last:border-0 transition-colors cursor-pointer ${cfg.rowCls}`}
                        onClick={() => setSelectedLoanId(item.loanId)}
                      >
                        <td className="py-2.5 px-4">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(v) => {
                              setSelectedIds(prev => {
                                const next = new Set(prev);
                                if (v) next.add(item.loanId); else next.delete(item.loanId);
                                return next;
                              });
                            }}
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <Link href={`/loans/${item.loanId}`}>
                            <span className="font-mono text-xs text-primary hover:underline cursor-pointer">
                              {item.loanNumber}
                            </span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-foreground">
                            {item.borrowerFirstName} {item.borrowerLastName}
                          </p>
                          {item.borrowerEmail && (
                            <p className="text-xs text-muted-foreground">{item.borrowerEmail}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center text-muted-foreground text-xs">
                          #{item.periodNumber}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs text-muted-foreground">
                          {new Date(item.dueDate).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className={`text-xs font-bold ${cfg.cardText}`}>
                            {item.daysPastDue}d
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge className={`text-xs border ${cfg.badgeCls}`}>
                            {cfg.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium">{fmt(item.totalDue)}</td>
                        <td className="py-2.5 px-4 text-right text-muted-foreground">
                          {fmt(item.paidAmount ?? 0)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold text-red-600">
                          {fmt(item.outstanding)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge
                            className={
                              item.status === "missed"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }
                          >
                            {item.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {(() => {
                            const d = daysSinceNotice((item as any).lastNoticeSentAt);
                            if (d === null) return <span className="text-xs text-muted-foreground">—</span>;
                            const cls = d <= 7 ? 'text-emerald-700' : d <= 14 ? 'text-amber-700' : 'text-red-700';
                            return <span className={`text-xs font-medium ${cls}`}>{d}d ago</span>;
                          })()}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className={`h-7 text-xs px-2 gap-1 ${alreadySent ? "border-emerald-300 text-emerald-700" : ""}`}
                            disabled={sendReminder.isPending || alreadySent}
                            onClick={() =>
                              sendReminder.mutate({
                                loanId: item.loanId,
                                loanNumber: item.loanNumber,
                                borrowerName: `${item.borrowerFirstName} ${item.borrowerLastName}`,
                                borrowerEmail: item.borrowerEmail,
                                outstanding: item.outstanding,
                                daysPastDue: item.daysPastDue,
                              })
                            }
                          >
                            {alreadySent ? (
                              <><CheckCircle2 className="h-3 w-3" /> Sent</>
                            ) : sendReminder.isPending ? (
                              <><Loader2 className="h-3 w-3 animate-spin" /> Sending…</>
                            ) : (
                              <><Bell className="h-3 w-3" /> Remind</>
                            )}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Floating Loan Copilot */}
      {selectedLoanId !== null && (
        <FloatingCopilot loanId={selectedLoanId} />
      )}
    </div>
  );
}
