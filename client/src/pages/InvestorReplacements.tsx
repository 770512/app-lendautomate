import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
import { PageHelpButton } from "@/components/PageHelpButton";
  ArrowRightLeft, Plus, CheckCircle2, Clock, XCircle, FileText,
  ChevronRight, AlertTriangle,
} from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  pending_approval: "bg-yellow-100 text-yellow-800",
  approved: "bg-blue-100 text-blue-800",
  docs_sent: "bg-indigo-100 text-indigo-800",
  docs_signed: "bg-purple-100 text-purple-800",
  completed: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-600",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending_approval: <Clock className="w-3 h-3" />,
  approved: <CheckCircle2 className="w-3 h-3" />,
  docs_sent: <FileText className="w-3 h-3" />,
  docs_signed: <FileText className="w-3 h-3" />,
  completed: <CheckCircle2 className="w-3 h-3" />,
  rejected: <XCircle className="w-3 h-3" />,
  cancelled: <XCircle className="w-3 h-3" />,
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function InvestorReplacements() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: replacements = [], isLoading, refetch } = trpc.investorReplacements.list.useQuery(
    statusFilter !== "all" ? { status: statusFilter as never } : undefined
  );

  const filtered = useMemo(() => {
    if (statusFilter === "all") return replacements;
    return replacements.filter(r => r.status === statusFilter);
  }, [replacements, statusFilter]);

  const stats = useMemo(() => ({
    total: replacements.length,
    pending: replacements.filter(r => r.status === "pending_approval").length,
    inProgress: replacements.filter(r => ["approved","docs_sent","docs_signed"].includes(r.status)).length,
    completed: replacements.filter(r => r.status === "completed").length,
  }), [replacements]);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold flex items-center gap-2">
            <ArrowRightLeft className="w-6 h-6 text-primary" />
            Investor Replacements
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage mid-deal investor transfers and assignment agreements
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Replacement
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Total", value: stats.total, color: "text-foreground" },
          { label: "Pending Approval", value: stats.pending, color: "text-yellow-600" },
          { label: "In Progress", value: stats.inProgress, color: "text-blue-600" },
          { label: "Completed", value: stats.completed, color: "text-green-600" },
        ].map(s => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {["all","pending_approval","approved","docs_sent","docs_signed","completed","rejected","cancelled"].map(s => (
          <Button
            key={s}
            size="sm"
            variant={statusFilter === s ? "default" : "outline"}
            onClick={() => setStatusFilter(s)}
            className="text-xs h-7"
          >
            {s === "all" ? "All" : s.replace(/_/g, " ")}
          </Button>
        ))}
      </div>

      {/* Table */}
      {isLoading && <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>}
      {!isLoading && filtered.length === 0 && (
        <div className="text-center py-16 border rounded-lg text-muted-foreground">
          <ArrowRightLeft className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No investor replacements</p>
          <p className="text-sm">Create a replacement request when an investor needs to exit mid-deal.</p>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Exiting Investor</TableHead>
                <TableHead>Incoming Investor</TableHead>
                <TableHead>Transfer Amount</TableHead>
                <TableHead>Effective Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(r => (
                <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedId(r.id)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">#{r.id}</TableCell>
                  <TableCell className="font-medium">{r.exitingInvestorName}</TableCell>
                  <TableCell>{r.incomingInvestorName}</TableCell>
                  <TableCell className="font-medium">
                    ${parseFloat(r.transferAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>{r.effectiveDate}</TableCell>
                  <TableCell>
                    <Badge className={`gap-1 text-xs ${STATUS_COLORS[r.status] ?? ""}`}>
                      {STATUS_ICONS[r.status]}
                      {r.status.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialogs */}
      {showCreate && (
        <CreateReplacementDialog
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); refetch(); }}
        />
      )}
      {selectedId !== null && (
        <ReplacementDetailDialog
          id={selectedId}
          onClose={() => setSelectedId(null)}
          onSuccess={() => { setSelectedId(null); refetch(); }}
        />
      )}
    </div>
  );
}

// ─── Create Dialog ────────────────────────────────────────────────────────────

function CreateReplacementDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({
    sourceType: "syndication_participant" as "syndication_participant" | "fund_subscription",
    exitingInvestorName: "",
    incomingInvestorName: "",
    transferAmount: "",
    totalPositionAmount: "",
    effectiveDate: new Date().toISOString().split("T")[0],
    notes: "",
  });

  const create = trpc.investorReplacements.create.useMutation({
    onSuccess: () => { toast.success("Replacement request created"); onSuccess(); },
    onError: (e) => toast.error(e.message),
  });

  const transferPct = form.transferAmount && form.totalPositionAmount
    ? ((parseFloat(form.transferAmount) / parseFloat(form.totalPositionAmount)) * 100).toFixed(2)
    : null;

  const handleSubmit = () => {
    if (!form.exitingInvestorName || !form.incomingInvestorName || !form.transferAmount || !form.totalPositionAmount) {
      toast.error("Please fill in all required fields");
      return;
    }
    create.mutate({
      sourceType: form.sourceType,
      exitingInvestorName: form.exitingInvestorName,
      incomingInvestorName: form.incomingInvestorName,
      transferAmount: parseFloat(form.transferAmount),
      totalPositionAmount: parseFloat(form.totalPositionAmount),
      effectiveDate: form.effectiveDate,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4" /> New Investor Replacement
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Source Type</Label>
            <Select value={form.sourceType} onValueChange={v => setForm(f => ({ ...f, sourceType: v as never }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="syndication_participant">Syndication Participant</SelectItem>
                <SelectItem value="fund_subscription">Fund Subscription</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Exiting Investor *</Label>
              <Input
                placeholder="Name of exiting investor"
                value={form.exitingInvestorName}
                onChange={e => setForm(f => ({ ...f, exitingInvestorName: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Incoming Investor *</Label>
              <Input
                placeholder="Name of incoming investor"
                value={form.incomingInvestorName}
                onChange={e => setForm(f => ({ ...f, incomingInvestorName: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Transfer Amount ($) *</Label>
              <Input
                type="number"
                placeholder="50000"
                value={form.transferAmount}
                onChange={e => setForm(f => ({ ...f, transferAmount: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Total Position ($) *</Label>
              <Input
                type="number"
                placeholder="100000"
                value={form.totalPositionAmount}
                onChange={e => setForm(f => ({ ...f, totalPositionAmount: e.target.value }))}
              />
            </div>
          </div>

          {transferPct && (
            <p className="text-xs text-muted-foreground">
              Transfer represents <strong>{transferPct}%</strong> of the total position.
            </p>
          )}

          <div className="space-y-1">
            <Label>Effective Date *</Label>
            <Input
              type="date"
              value={form.effectiveDate}
              onChange={e => setForm(f => ({ ...f, effectiveDate: e.target.value }))}
            />
          </div>

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              placeholder="Reason for replacement, special conditions…"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Detail Dialog ────────────────────────────────────────────────────────────

function ReplacementDetailDialog({ id, onClose, onSuccess }: { id: number; onClose: () => void; onSuccess: () => void }) {
  const { data, isLoading, refetch } = trpc.investorReplacements.get.useQuery({ id });
  const { data: nextStatuses = [] } = trpc.investorReplacements.nextStatuses.useQuery({ id });
  const [notes, setNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const updateStatus = trpc.investorReplacements.updateStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); refetch(); onSuccess(); },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading || !data) return null;

  const handleTransition = (newStatus: string) => {
    updateStatus.mutate({
      id,
      newStatus: newStatus as never,
      notes: notes || undefined,
      rejectionReason: newStatus === "rejected" ? rejectionReason : undefined,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4" />
            Replacement #{data.id}
            <Badge className={`ml-2 text-xs ${STATUS_COLORS[data.status] ?? ""}`}>
              {data.status.replace(/_/g, " ")}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="audit">Audit Trail ({data.audit?.length ?? 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Exiting Investor</p>
                <p className="font-medium">{data.exitingInvestorName}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Incoming Investor</p>
                <p className="font-medium">{data.incomingInvestorName}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Transfer Amount</p>
                <p className="font-medium">${parseFloat(data.transferAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Transfer %</p>
                <p className="font-medium">{data.transferPct ? `${parseFloat(data.transferPct).toFixed(2)}%` : "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Effective Date</p>
                <p className="font-medium">{data.effectiveDate}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Source Type</p>
                <p className="font-medium">{data.sourceType.replace(/_/g, " ")}</p>
              </div>
            </div>

            {data.notes && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="text-muted-foreground text-xs mb-1">Notes</p>
                <p>{data.notes}</p>
              </div>
            )}

            {data.rejectionReason && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                <p className="text-red-600 text-xs font-medium mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Rejection Reason
                </p>
                <p>{data.rejectionReason}</p>
              </div>
            )}

            {/* Status transitions */}
            {nextStatuses.length > 0 && (
              <div className="border-t pt-4 space-y-3">
                <p className="text-sm font-medium">Advance Status</p>
                <Textarea
                  placeholder="Notes for this transition (optional)…"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                />
                {nextStatuses.includes("rejected" as never) && (
                  <Input
                    placeholder="Rejection reason (required if rejecting)…"
                    value={rejectionReason}
                    onChange={e => setRejectionReason(e.target.value)}
                  />
                )}
                <div className="flex gap-2 flex-wrap">
                  {nextStatuses.map(s => (
                    <Button
                      key={s}
                      size="sm"
                      variant={s === "rejected" || s === "cancelled" ? "destructive" : "default"}
                      onClick={() => handleTransition(s)}
                      disabled={updateStatus.isPending}
                      className="text-xs"
                    >
                      → {s.replace(/_/g, " ")}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="audit" className="pt-4">
            {(!data.audit || data.audit.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-6">No audit entries yet.</p>
            )}
            <div className="space-y-2">
              {data.audit?.map(entry => (
                <div key={entry.id} className="flex items-start gap-3 text-sm border-b pb-2">
                  <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                  <div>
                    <p className="font-medium">
                      {entry.fromStatus ? `${entry.fromStatus.replace(/_/g," ")} → ` : "Created → "}
                      {entry.toStatus.replace(/_/g," ")}
                    </p>
                    {entry.notes && <p className="text-muted-foreground text-xs">{entry.notes}</p>}
                    <p className="text-muted-foreground text-xs">
                      {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
