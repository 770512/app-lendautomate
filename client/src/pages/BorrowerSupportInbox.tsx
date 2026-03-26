import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  HelpCircle, Phone, CreditCard, FileText, Edit3,
  ChevronLeft, ChevronRight, RefreshCw, Search, Send, Mail, MailCheck,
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

/** SLA age indicator: green < 24 h, amber 1-3 days, red > 3 days */
function SlaChip({ createdAt, status }: { createdAt: number; status: string }) {
  // Only show for open/in-progress tickets
  if (status === "resolved" || status === "closed") return null;
  const ageMs = Date.now() - createdAt;
  const ageH = ageMs / (1000 * 60 * 60);
  let label: string;
  let cls: string;
  if (ageH < 24) {
    const h = Math.floor(ageH);
    label = h < 1 ? "< 1 h" : `${h}h`;
    cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
  } else if (ageH < 72) {
    const d = Math.floor(ageH / 24);
    label = `${d}d`;
    cls = "bg-amber-100 text-amber-800 border-amber-200";
  } else {
    const d = Math.floor(ageH / 24);
    label = `${d}d`;
    cls = "bg-red-100 text-red-800 border-red-200";
  }
  return <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${cls}`}>{label}</span>;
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTab, setDialogTab] = useState<"details" | "reply">("details");
  const [replyBody, setReplyBody] = useState("");

  const { data, isLoading, refetch } = trpc.borrower.adminListSupportRequests.useQuery({
    status: statusFilter,
    page,
    pageSize: 20,
  });

  // Fetch replies when a request is selected
  const { data: replies, isLoading: repliesLoading } = trpc.borrower.getSupportReplies.useQuery(
    { requestId: selectedRequest?.id ?? 0 },
    { enabled: !!selectedRequest && dialogOpen },
  );

  const updateMutation = trpc.borrower.updateSupportRequestStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated.");
      void utils.borrower.adminListSupportRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const replyMutation = trpc.borrower.replyToSupportRequest.useMutation({
    onSuccess: (result) => {
      toast.success(result.emailDelivered ? "Reply sent and email delivered to borrower." : "Reply saved (email delivery failed).");
      setReplyBody("");
      void utils.borrower.getSupportReplies.invalidate({ requestId: selectedRequest?.id });
      void utils.borrower.adminListSupportRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const requests: SupportRequest[] = data?.requests ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  const filtered = search.trim()
    ? requests.filter(r => {
        const q = search.toLowerCase();
        const name = `${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}`.toLowerCase();
        return name.includes(q) || (r.borrowerEmail ?? "").toLowerCase().includes(q)
          || (r.subject ?? "").toLowerCase().includes(q) || (r.loanNumber ?? "").toLowerCase().includes(q);
      })
    : requests;

  const openDialog = (req: SupportRequest, tab: "details" | "reply" = "details") => {
    setSelectedRequest(req);
    setResolveForm({ status: req.status === "open" ? "in_progress" : "resolved", resolutionNote: req.resolutionNote ?? "" });
    setDialogTab(tab);
    setReplyBody("");
    setDialogOpen(true);
  };

  const handleSendReply = () => {
    if (!selectedRequest || !replyBody.trim()) return;
    replyMutation.mutate({
      requestId: selectedRequest.id,
      body: replyBody.trim(),
      origin: window.location.origin,
    });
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
                <TableRow key={req.id} className="cursor-pointer hover:bg-muted/40" onClick={() => openDialog(req)}>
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
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{fmtDate(req.createdAt)}</div>
                    <div className="mt-0.5"><SlaChip createdAt={req.createdAt} status={req.status} /></div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1.5 justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={e => { e.stopPropagation(); openDialog(req, "reply"); }}
                      >
                        <Send className="h-3 w-3" /> Reply
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={e => { e.stopPropagation(); openDialog(req, "details"); }}
                      >
                        Update
                      </Button>
                    </div>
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

      {/* Main Dialog — Details + Reply tabs */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Support Request</DialogTitle>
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
            <Tabs value={dialogTab} onValueChange={v => setDialogTab(v as "details" | "reply")}>
              <TabsList className="w-full">
                <TabsTrigger value="details" className="flex-1">Details & Status</TabsTrigger>
                <TabsTrigger value="reply" className="flex-1">
                  Reply Thread
                  {replies && replies.length > 0 && (
                    <span className="ml-1.5 bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px]">
                      {replies.length}
                    </span>
                  )}
                </TabsTrigger>
              </TabsList>

              {/* ── Details tab ── */}
              <TabsContent value="details" className="space-y-4 pt-2">
                {/* Request details */}
                <div className="bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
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

                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                  <Button
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({
                      id: selectedRequest.id,
                      status: resolveForm.status as any,
                      resolutionNote: resolveForm.resolutionNote || undefined,
                    })}
                  >
                    {updateMutation.isPending ? "Saving…" : "Save Status"}
                  </Button>
                </DialogFooter>
              </TabsContent>

              {/* ── Reply Thread tab ── */}
              <TabsContent value="reply" className="space-y-4 pt-2">
                {/* Original message */}
                <div className="bg-muted/40 rounded-lg p-3 text-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-muted-foreground text-xs uppercase tracking-wide">Original Request</span>
                    <span className="text-xs text-muted-foreground">{fmtDate(selectedRequest.createdAt)}</span>
                  </div>
                  <p className="text-foreground">{selectedRequest.message}</p>
                </div>

                {/* Reply history */}
                {repliesLoading ? (
                  <div className="space-y-2">
                    {[1, 2].map(i => <div key={i} className="h-16 bg-muted rounded-lg animate-pulse" />)}
                  </div>
                ) : replies && replies.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {replies.map(reply => (
                      <div key={reply.id} className="bg-primary/5 border border-primary/10 rounded-lg p-3 text-sm">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-primary text-xs">{reply.authorName}</span>
                            {reply.emailDelivered ? (
                              <span className="flex items-center gap-0.5 text-[10px] text-emerald-600">
                                <MailCheck className="h-3 w-3" /> Delivered
                              </span>
                            ) : (
                              <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                <Mail className="h-3 w-3" /> Not delivered
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">{fmtDate(reply.sentAt)}</span>
                        </div>
                        <p className="text-foreground whitespace-pre-line">{reply.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">No replies yet. Send the first reply below.</p>
                )}

                {/* Reply composer */}
                <div className="space-y-2 border-t pt-3">
                  <Label className="flex items-center gap-1.5">
                    <Send className="h-3.5 w-3.5" />
                    Reply to {selectedRequest.borrowerEmail ? (
                      <span className="font-normal text-muted-foreground">{selectedRequest.borrowerEmail}</span>
                    ) : (
                      <span className="font-normal text-amber-600">No email on file</span>
                    )}
                  </Label>
                  <Textarea
                    placeholder="Type your reply to the borrower…"
                    className="min-h-[100px]"
                    value={replyBody}
                    onChange={e => setReplyBody(e.target.value)}
                    disabled={replyMutation.isPending}
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      {selectedRequest.borrowerEmail
                        ? "An email will be sent to the borrower automatically."
                        : "No email address — reply will be saved but not emailed."}
                    </p>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      disabled={!replyBody.trim() || replyMutation.isPending}
                      onClick={handleSendReply}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {replyMutation.isPending ? "Sending…" : "Send Reply"}
                    </Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
