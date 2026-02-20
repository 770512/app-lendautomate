import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  Search,
} from "lucide-react";

function fmt(val: number | string | null | undefined) {
  const n = parseFloat(String(val ?? "0"));
  return isNaN(n) ? "$0.00" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dpd(days: number) {
  if (days <= 30) return { label: `${days}d`, cls: "bg-amber-100 text-amber-800" };
  if (days <= 60) return { label: `${days}d`, cls: "bg-orange-100 text-orange-800" };
  return { label: `${days}d`, cls: "bg-red-100 text-red-800" };
}

export default function DelinquentLoans() {
  const [search, setSearch] = useState("");
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());

  const { data: items, isLoading } = trpc.servicing.getDelinquentItems.useQuery();

  const sendReminder = trpc.servicing.sendDelinquencyReminder.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Reminder logged for ${vars.borrowerName}`);
      setSentIds((prev) => { const next = new Set(prev); next.add(vars.loanId); return next; });
    },
    onError: (e) => toast.error(e.message),
  });

  const filtered = (items ?? []).filter((item) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      item.loanNumber.toLowerCase().includes(q) ||
      `${item.borrowerFirstName} ${item.borrowerLastName}`.toLowerCase().includes(q) ||
      (item.borrowerEmail ?? "").toLowerCase().includes(q)
    );
  });

  // Summary stats
  const totalOutstanding = filtered.reduce((s, i) => s + i.outstanding, 0);
  const uniqueLoans = new Set(filtered.map((i) => i.loanId)).size;
  const worstDpd = filtered.reduce((max, i) => Math.max(max, i.daysPastDue), 0);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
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
        </div>
      </div>

      {/* Summary cards */}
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

      {/* Search + table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">Overdue Schedule Items</CardTitle>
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
                {search ? "No matching delinquent items" : "No delinquent items — portfolio is current!"}
              </p>
              {search && (
                <p className="text-sm text-muted-foreground mt-1">Try a different search term</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-xs bg-muted/30">
                    <th className="text-left py-2.5 px-4 font-medium">Loan #</th>
                    <th className="text-left py-2.5 px-4 font-medium">Borrower</th>
                    <th className="text-center py-2.5 px-4 font-medium">Period</th>
                    <th className="text-right py-2.5 px-4 font-medium">Due Date</th>
                    <th className="text-right py-2.5 px-4 font-medium">DPD</th>
                    <th className="text-right py-2.5 px-4 font-medium">Total Due</th>
                    <th className="text-right py-2.5 px-4 font-medium">Paid</th>
                    <th className="text-right py-2.5 px-4 font-medium">Outstanding</th>
                    <th className="text-center py-2.5 px-4 font-medium">Status</th>
                    <th className="text-right py-2.5 px-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const dpdInfo = dpd(item.daysPastDue);
                    const alreadySent = sentIds.has(item.loanId);
                    return (
                      <tr
                        key={item.scheduleId}
                        className="border-b last:border-0 hover:bg-muted/20"
                      >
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
                        <td className="py-2.5 px-4 text-right">
                          <Badge className={`text-xs ${dpdInfo.cls}`}>{dpdInfo.label}</Badge>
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
    </div>
  );
}
