import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  HelpCircle, Phone, CreditCard, FileText, Edit3, CheckCircle, Clock, AlertCircle,
  ChevronLeft, ChevronRight, RefreshCw, Search,
} from "lucide-react";
import { toast } from "sonner";

const STATUS_COLORS: Record<string, string> = {
  open: "bg-amber-100 text-amber-800 border-amber-200",
  in_progress: "bg-blue-100 text-blue-800 border-blue-200",
  resolved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  general: <HelpCircle className="h-3.5 w-3.5" />,
  callback: <Phone className="h-3.5 w-3.5" />,
  payment_issue: <CreditCard className="h-3.5 w-3.5" />,
  document: <FileText className="h-3.5 w-3.5" />,
  modification: <Edit3 className="h-3.5 w-3.5" />,
};

const TYPE_LABELS: Record<string, string> = {
  general: "General",
  callback: "Callback",
  payment_issue: "Payment Issue",
  document: "Document",
  modification: "Modification",
};

function fmtDate(ts: number | null | undefined) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface SupportRequest {
  id: number;
  loanId: number;
  requestType: string;
  subject: string;
  message: string;
  status: string;
  preferredCallbackTime?: string | null;
  preferredCallbackPhone?: string | null;
  resolvedAt?: number | null;
  resolvedBy?: string | null;
  resolutionNote?: string | null;
  createdAt: number;
  updatedAt: number;
  loanNumber?: string | null;
  borrowerFirstName?: string | null;
  borrowerLastName?: string | null;
  borrowerEmail?: string | null;
}

export default function BorrowerSupportInbox() {
  const utils = trpc.useUtils();
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "in_progress" | "resolved" | "closed">("open");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<SupportRequest | null>(null);
  const [resolveForm, setResolveForm] = useState({ status: "resolved" as string, resolutionNote: "" });
  const [resolveOpen, setResolveOpen] = useState(false);

  const { data, isLoading, refetch } = trpc.borrower.adminListSupportRequests.useQuery({
    status: statusFilter,
    page,
    pageSize: 20,
  });

  const updateMutation = trpc.borrower.updateSupportRequestStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated.");
      setResolveOpen(false);
      setSelectedRequest(null);
      void utils.borrower.adminListSupportRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const requests: SupportRequest[] = data?.requests ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  // Client-side search filter
  const filtered = search.trim()
    ? requests.filter(r => {
        const q = search.toLowerCase();
        const name = `${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}`.toLowerCase();
        return name.includes(q) || (r.borrowerEmail ?? "").toLowerCase().includes(q)
          || (r.subject ?? "").toLowerCase().includes(q) || (r.loanNumber ?? "").toLowerCase().includes(q);
      })
    : requests;

  const openResolveDialog = (req: SupportRequest) => {
    setSelectedRequest(req);
    setResolveForm({ status: req.status === "open" ? "in_progress" : "resolved", resolutionNote: req.resolutionNote ?? "" });
    setResolveOpen(true);
  };

  const statusCounts = {
    all: total,
    open: requests.filter(r => r.status === "open").length,
    in_progress: requests.filter(r => r.status === "in_progress").length,
    resolved: requests.filter(r => r.status === "resolved").length,
    closed: requests.filter(r => r.status === "closed").length,
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Support Inbox</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage borrower support requests and callbacks</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(["all", "open", "in_progress", "resolved", "closed"] as const).map(s => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === s
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {s === "all" ? "All" : STATUS_LABELS[s]}
            {s === "open" && data && (
              <span className="ml-1.5 bg-amber-500 text-white rounded-full px-1.5 py-0.5 text-[10px]">
                {data.requests.filter(r => r.status === "open").length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search by borrower, subject, loan…"
          className="pl-9 h-8 text-sm"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Borrower</TableHead>
                <TableHead>Loan</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((__, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse w-20" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    <HelpCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    No support requests found.
                  </TableCell>
                </TableRow>
              ) : filtered.map(req => (
                <TableRow key={req.id} className="cursor-pointer hover:bg-muted/40" onClick={() => openResolveDialog(req)}>
                  <TableCell>
                    <div className="font-medium text-sm">
                      {`${req.borrowerFirstName ?? ""} ${req.borrowerLastName ?? ""}`.trim() || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">{req.borrowerEmail ?? "—"}</div>
                  </TableCell>
                  <TableCell className="text-sm font-mono">{req.loanNumber ?? `#${req.loanId}`}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {TYPE_ICONS[req.requestType] ?? <HelpCircle className="h-3.5 w-3.5" />}
                      {TYPE_LABELS[req.requestType] ?? req.requestType}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[200px]">
                    <div className="text-sm truncate">{req.subject}</div>
                    <div className="text-xs text-muted-foreground truncate">{req.message.slice(0, 60)}…</div>
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-xs border ${STATUS_COLORS[req.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {STATUS_LABELS[req.status] ?? req.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{fmtDate(req.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={e => { e.stopPropagation(); openResolveDialog(req); }}
                    >
                      Update
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} ({total} total)</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Update Status Dialog */}
      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Update Support Request</DialogTitle>
            <DialogDescription>
              {selectedRequest && (
                <span className="text-sm">
                  <strong>{`${selectedRequest.borrowerFirstName ?? ""} ${selectedRequest.borrowerLastName ?? ""}`.trim()}</strong>
                  {" — "}{selectedRequest.subject}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 py-2">
              {/* Request details */}
              <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-2">
                <div className="flex gap-2 flex-wrap">
                  <Badge className={`text-xs border ${STATUS_COLORS[selectedRequest.status]}`}>
                    {STATUS_LABELS[selectedRequest.status]}
                  </Badge>
                  <span className="text-muted-foreground flex items-center gap-1">
                    {TYPE_ICONS[selectedRequest.requestType]}
                    {TYPE_LABELS[selectedRequest.requestType]}
                  </span>
                </div>
                <p className="text-foreground">{selectedRequest.message}</p>
                {selectedRequest.preferredCallbackPhone && (
                  <p className="text-muted-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    {selectedRequest.preferredCallbackPhone}
                    {selectedRequest.preferredCallbackTime && ` — ${selectedRequest.preferredCallbackTime}`}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">Submitted {fmtDate(selectedRequest.createdAt)}</p>
              </div>

              {/* Status update */}
              <div className="space-y-1.5">
                <Label>New Status</Label>
                <Select value={resolveForm.status} onValueChange={v => setResolveForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Resolution Note <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Textarea
                  placeholder="Describe how this was resolved or any follow-up actions taken…"
                  className="min-h-[80px]"
                  value={resolveForm.resolutionNote}
                  onChange={e => setResolveForm(f => ({ ...f, resolutionNote: e.target.value }))}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>Cancel</Button>
            <Button
              disabled={updateMutation.isPending}
              onClick={() => selectedRequest && updateMutation.mutate({
                id: selectedRequest.id,
                status: resolveForm.status as any,
                resolutionNote: resolveForm.resolutionNote || undefined,
              })}
            >
              {updateMutation.isPending ? "Saving…" : "Save Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
