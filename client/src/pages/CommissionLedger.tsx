import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DollarSign, Search, CheckCircle, Clock, XCircle, Download, BarChart3 } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-emerald-100 text-emerald-700",
  REVERSED: "bg-gray-100 text-gray-500",
};

const STATUS_ICONS: Record<string, React.ElementType> = {
  PENDING: Clock,
  PAID: CheckCircle,
  REVERSED: XCircle,
};

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default function CommissionLedger() {
  const helpTemplate = useHelpTemplate('brokers');
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [updateTarget, setUpdateTarget] = useState<any>(null);
  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.broker.listCommissions.useQuery({
    page, limit: 25,
    status: statusFilter === "all" ? undefined : statusFilter as "PENDING" | "PAID" | "REVERSED",
  });

  const updateMutation = trpc.broker.updateCommissionStatus.useMutation({
    onSuccess: () => {
      toast.success("Commission status updated");
      utils.broker.listCommissions.invalidate();
      setUpdateTarget(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateForm = useForm<{ status: string; paidAt?: string; notes?: string }>();

  const { data: monthlyData = [] } = trpc.broker.getMonthlyCommissions.useQuery();

  // Summary stats
  const totalPending = data?.data?.filter((c: any) => c.status === "PENDING").reduce((s: number, c: any) => s + Number(c.amount), 0) ?? 0;
  const totalPaid = data?.data?.filter((c: any) => c.status === "PAID").reduce((s: number, c: any) => s + Number(c.amount), 0) ?? 0;
  const totalReversed = data?.data?.filter((c: any) => c.status === "REVERSED").reduce((s: number, c: any) => s + Number(c.amount), 0) ?? 0;

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 space-y-6">{/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Commission Ledger</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Track and manage broker commissions across all deals</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Pending", value: totalPending, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
          { label: "Paid (this view)", value: totalPaid, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
          { label: "Reversed (this view)", value: totalReversed, color: "text-gray-600", bg: "bg-gray-50 border-gray-200" },
        ].map((s) => (
          <div key={s.label} className={`rounded-lg border p-4 ${s.bg}`}>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{fmt(s.value)}</p>
          </div>
        ))}
      </div>

      {/* Monthly Trend Chart */}
      <div className="border rounded-lg p-4 bg-card">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Monthly Commission Trend (Last 12 Months)</h2>
        </div>
        <div style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="paid" name="Paid" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by broker or deal…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="PAID">Paid</SelectItem>
            <SelectItem value="REVERSED">Reversed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Broker</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deal</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Rate</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Funded Date</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Paid Date</th>
              <th className="w-24 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>
            ) : !data?.data?.length ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center">
                  <DollarSign className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                  <p className="text-muted-foreground">No commissions yet. They are created automatically when deals are funded.</p>
                </td>
              </tr>
            ) : data.data.map((c: any) => {
              const StatusIcon = STATUS_ICONS[c.status] ?? Clock;
              return (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{c.brokerName ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.dealTitle ?? `Deal #${c.dealId}`}</td>
                  <td className="px-4 py-3 font-semibold">{fmt(Number(c.amount))}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.rate ? `${Number(c.rate).toFixed(2)}%` : "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{c.commissionType?.replace("_", " ") ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[c.status] ?? ""}`}>
                      <StatusIcon className="w-3 h-3" />
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.fundedAt ? new Date(c.fundedAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.paidAt ? new Date(c.paidAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {c.status !== "PAID" && c.status !== "REVERSED" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { updateForm.reset({ status: c.status }); setUpdateTarget(c); }}
                      >
                        Update
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data && data.total > 25 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{data.total} commissions total</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * 25 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Update Status Dialog */}
      <Dialog open={!!updateTarget} onOpenChange={(o) => !o && setUpdateTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Commission Status</DialogTitle>
          </DialogHeader>
          <form onSubmit={updateForm.handleSubmit((d: any) => updateMutation.mutate({ id: updateTarget.id, ...d }))} className="space-y-4">
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={updateForm.watch("status")} onValueChange={(v) => updateForm.setValue("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="REVERSED">Reversed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {updateForm.watch("status") === "PAID" && (
              <div className="space-y-1">
                <Label>Payment Date</Label>
                <Input {...updateForm.register("paidAt")} type="date" />
              </div>
            )}
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea {...updateForm.register("notes")} placeholder="Optional notes…" rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUpdateTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
