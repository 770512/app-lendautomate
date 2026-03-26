import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  FileText, MessageSquare, Link2, Plus, Send, CheckCircle, XCircle,
  MinusCircle, Clock, Download, RefreshCw, Copy, ExternalLink, Eye, Shield,
} from "lucide-react";
import { toast } from "sonner";

interface Props {
  loanId: number;
}

const DOC_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  uploaded: "bg-blue-100 text-blue-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  waived: "bg-gray-100 text-gray-600",
};

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function BorrowerPortalTab({ loanId }: Props) {
  const utils = trpc.useUtils();
  const [showDocDialog, setShowDocDialog] = useState(false);
  const [showMsgDialog, setShowMsgDialog] = useState(false);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{ id: number; name: string } | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [docForm, setDocForm] = useState({ documentName: "", description: "", dueDate: "" });
  const [msgForm, setMsgForm] = useState({ subject: "", body: "" });
  const [reviewForm, setReviewForm] = useState<{ status: "approved" | "rejected" | "waived"; reviewNote: string }>({ status: "approved", reviewNote: "" });

  const { data: accessLogData } = trpc.borrower.getAccessLog.useQuery({});
  const accessLog = accessLogData?.rows ?? [];
  const { refetch: fetchCsv } = trpc.borrower.getAccessLogCsv.useQuery({}, { enabled: false });
  function handleDownloadCsv() {
    fetchCsv().then(({ data }) => {
      if (!data?.csv) return;
      const blob = new Blob([data.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "borrower-access-log.csv"; a.click();
      URL.revokeObjectURL(url);
    });
  }
  const { data: docRequests = [] } = trpc.borrower.listDocRequests.useQuery({ loanId });
  const { data: messages = [] } = trpc.borrower.lenderListMessages.useQuery({ loanId });
  const { data: portalLink } = trpc.borrower.getPortalLink.useQuery({ loanId });

  const createDocMutation = trpc.borrower.createDocRequest.useMutation({
    onSuccess: () => {
      toast.success("Document request sent to borrower.");
      setShowDocDialog(false);
      setDocForm({ documentName: "", description: "", dueDate: "" });
      utils.borrower.listDocRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const reviewDocMutation = trpc.borrower.reviewDocRequest.useMutation({
    onSuccess: () => {
      toast.success("Document review saved.");
      setShowReviewDialog(false);
      setReviewTarget(null);
      utils.borrower.listDocRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const sendMsgMutation = trpc.borrower.lenderSendMessage.useMutation({
    onSuccess: () => {
      toast.success("Message sent to borrower.");
      setShowMsgDialog(false);
      setMsgForm({ subject: "", body: "" });
      utils.borrower.lenderListMessages.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const markMsgRead = trpc.borrower.lenderMarkMessageRead.useMutation({
    onSuccess: () => utils.borrower.lenderListMessages.invalidate(),
  });

  const getDownloadUrl = trpc.borrower.getDownloadUrl.useQuery(
    { requestId: downloadingId! },
    {
      enabled: downloadingId !== null,
      retry: false,
    }
  );

  // Auto-open download when URL is ready
  const handleDownload = (reqId: number) => {
    setDownloadingId(reqId);
  };

  // Effect to open download URL when query resolves
  useEffect(() => {
    if (getDownloadUrl.data && downloadingId !== null) {
      window.open(getDownloadUrl.data.url, "_blank");
      setDownloadingId(null);
    }
  }, [getDownloadUrl.data, downloadingId]);

  const sendLinkMutation = trpc.borrower.sendPortalLink.useMutation({
    onSuccess: () => toast.success("Portal link emailed to borrower."),
    onError: (e) => toast.error(e.message),
  });
  const handleSendLink = () => {
    if (!loanId) return;
    sendLinkMutation.mutate({ loanId, origin: window.location.origin });
  };
  const copyPortalLink = () => {
    if (!portalLink) return;
    const url = `${window.location.origin}${portalLink.portalPath}`;
    navigator.clipboard.writeText(url);
    toast.success("Portal link copied to clipboard.");
  };

  const pendingDocs = docRequests.filter(d => d.status === "pending").length;
  const uploadedDocs = docRequests.filter(d => d.status === "uploaded").length;
  const unreadFromBorrower = messages.filter(m => !m.isRead && m.senderType === "borrower").length;

  return (
    <div className="space-y-5">
      {/* Portal Link Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="h-4 w-4 text-teal-600" /> Borrower Portal Access
          </CardTitle>
        </CardHeader>
        <CardContent>
          {portalLink ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{portalLink.borrowerName || "Borrower"}</p>
                <p className="text-xs text-muted-foreground">{portalLink.borrowerEmail ?? "No email on file"}</p>
                <p className="text-xs text-muted-foreground font-mono mt-1 truncate">
                  {typeof window !== "undefined" ? window.location.origin : ""}{portalLink.portalPath}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={copyPortalLink}>
                  <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy Link
                </Button>
                <Button size="sm" variant="outline" onClick={handleSendLink} disabled={sendLinkMutation.isPending}>
                  <Send className="h-3.5 w-3.5 mr-1.5" /> {sendLinkMutation.isPending ? "Sending…" : "Email Link"}
                </Button>
                <a href={portalLink.portalPath} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline">
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open Portal
                  </Button>
                </a>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Loading portal info…</p>
          )}
        </CardContent>
      </Card>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{pendingDocs}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Pending Docs</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{uploadedDocs}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Awaiting Review</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-teal-600">{unreadFromBorrower}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Unread Messages</p>
          </CardContent>
        </Card>
      </div>

      {/* Document Requests */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-600" /> Document Requests
            </CardTitle>
            <Button size="sm" onClick={() => setShowDocDialog(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" /> Request Document
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {docRequests.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No document requests yet.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Click "Request Document" to ask the borrower to upload a file.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docRequests.map(req => (
                  <TableRow key={req.id}>
                    <TableCell>
                      <p className="font-medium text-sm">{req.documentName}</p>
                      {req.description && <p className="text-xs text-muted-foreground">{req.description}</p>}
                    </TableCell>
                    <TableCell className="text-sm">{fmtDate(req.dueDate)}</TableCell>
                    <TableCell className="text-sm">{req.fileName ? <span className="text-xs font-mono">{req.fileName}</span> : "—"}</TableCell>
                    <TableCell>
                      <Badge className={`${DOC_STATUS_COLORS[req.status] ?? ""} capitalize text-xs`}>{req.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {req.fileUrl && (
                          <Button
                            size="sm" variant="outline" className="text-xs h-7"
                            disabled={downloadingId === req.id}
                            onClick={() => handleDownload(req.id)}
                          >
                            <Download className="h-3 w-3 mr-1" />
                            {downloadingId === req.id ? "…" : "Download"}
                          </Button>
                        )}
                        {req.status === "uploaded" && (
                          <Button size="sm" variant="outline" className="text-xs h-7 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                            onClick={() => { setReviewTarget({ id: req.id, name: req.documentName }); setReviewForm({ status: "approved", reviewNote: "" }); setShowReviewDialog(true); }}>
                            <Eye className="h-3 w-3 mr-1" /> Review
                          </Button>
                        )}
                        {req.status === "approved" && (
                          <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle className="h-3 w-3" /> Approved</span>
                        )}
                        {req.status === "rejected" && (
                          <Button size="sm" variant="outline" className="text-xs h-7 text-red-600 border-red-300 hover:bg-red-50"
                            onClick={() => { setReviewTarget({ id: req.id, name: req.documentName }); setReviewForm({ status: "rejected", reviewNote: "" }); setShowReviewDialog(true); }}>
                            <XCircle className="h-3 w-3 mr-1" /> Re-review
                          </Button>
                        )}
                        {req.status === "pending" && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> Awaiting upload</span>
                        )}
                        {req.status === "waived" && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground"><MinusCircle className="h-3 w-3" /> Waived</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Messages */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-teal-600" /> Borrower Messages
              {unreadFromBorrower > 0 && <Badge className="bg-teal-100 text-teal-800 text-xs">{unreadFromBorrower} new</Badge>}
            </CardTitle>
            <Button size="sm" onClick={() => setShowMsgDialog(true)}>
              <Send className="h-3.5 w-3.5 mr-1.5" /> Send Message
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No messages yet.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.senderType === "lender" ? "justify-end" : "justify-start"}`}
                  onClick={() => { if (!msg.isRead && msg.senderType === "borrower") markMsgRead.mutate({ messageId: msg.id, loanId }); }}
                >
                  <div className={`max-w-[80%] rounded-xl px-4 py-2.5 cursor-pointer ${msg.senderType === "lender" ? "bg-teal-50 border border-teal-200" : `border ${!msg.isRead ? "border-teal-400 bg-teal-50/50" : "border-border bg-muted/30"}`}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium">{msg.senderName}</span>
                      <span className="text-xs text-muted-foreground">{fmtDate(msg.createdAt)}</span>
                      {!msg.isRead && msg.senderType === "borrower" && <span className="w-2 h-2 bg-teal-500 rounded-full" />}
                    </div>
                    {msg.subject && <p className="text-xs text-muted-foreground mb-1 font-medium">{msg.subject}</p>}
                    <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Document Dialog */}
      <Dialog open={showDocDialog} onOpenChange={setShowDocDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Request Document from Borrower</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Document Name *</Label>
              <Input className="mt-1" placeholder="e.g. Bank Statement (last 3 months)" value={docForm.documentName} onChange={e => setDocForm(f => ({ ...f, documentName: e.target.value }))} />
            </div>
            <div>
              <Label>Description / Instructions</Label>
              <Textarea className="mt-1 resize-none" rows={3} placeholder="Provide any specific instructions for the borrower…" value={docForm.description} onChange={e => setDocForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <Label>Due Date (optional)</Label>
              <Input type="date" className="mt-1" value={docForm.dueDate} onChange={e => setDocForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDocDialog(false)}>Cancel</Button>
            <Button disabled={!docForm.documentName.trim() || createDocMutation.isPending} onClick={() => createDocMutation.mutate({ loanId, documentName: docForm.documentName, description: docForm.description || undefined, dueDate: docForm.dueDate || undefined })}>
              {createDocMutation.isPending ? <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Sending…</> : <><Send className="h-4 w-4 mr-2" />Send Request</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Message Dialog */}
      <Dialog open={showMsgDialog} onOpenChange={setShowMsgDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Send Message to Borrower</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Subject (optional)</Label>
              <Input className="mt-1" placeholder="e.g. Payment reminder" value={msgForm.subject} onChange={e => setMsgForm(f => ({ ...f, subject: e.target.value }))} />
            </div>
            <div>
              <Label>Message *</Label>
              <Textarea className="mt-1 resize-none" rows={5} placeholder="Type your message…" value={msgForm.body} onChange={e => setMsgForm(f => ({ ...f, body: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMsgDialog(false)}>Cancel</Button>
            <Button disabled={!msgForm.body.trim() || sendMsgMutation.isPending} onClick={() => sendMsgMutation.mutate({ loanId, subject: msgForm.subject || undefined, body: msgForm.body })}>
              {sendMsgMutation.isPending ? <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Sending…</> : <><Send className="h-4 w-4 mr-2" />Send</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Document Dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Review Document: {reviewTarget?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              {(["approved", "rejected", "waived"] as const).map(s => (
                <Button key={s} size="sm" variant={reviewForm.status === s ? "default" : "outline"}
                  className={reviewForm.status === s ? s === "approved" ? "bg-emerald-600 hover:bg-emerald-500" : s === "rejected" ? "bg-red-600 hover:bg-red-500" : "bg-gray-600 hover:bg-gray-500" : ""}
                  onClick={() => setReviewForm(f => ({ ...f, status: s }))}>
                  {s === "approved" ? <CheckCircle className="h-3.5 w-3.5 mr-1.5" /> : s === "rejected" ? <XCircle className="h-3.5 w-3.5 mr-1.5" /> : <MinusCircle className="h-3.5 w-3.5 mr-1.5" />}
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </Button>
              ))}
            </div>
            <div>
              <Label>Review Note (optional)</Label>
              <Textarea className="mt-1 resize-none" rows={3} placeholder={reviewForm.status === "rejected" ? "Explain what needs to be corrected…" : "Add a note for the borrower…"} value={reviewForm.reviewNote} onChange={e => setReviewForm(f => ({ ...f, reviewNote: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReviewDialog(false)}>Cancel</Button>
            <Button disabled={reviewDocMutation.isPending} onClick={() => { if (reviewTarget) reviewDocMutation.mutate({ requestId: reviewTarget.id, status: reviewForm.status, reviewNote: reviewForm.reviewNote || undefined }); }}>
              {reviewDocMutation.isPending ? <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Save Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Portal Login History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2"><Shield className="h-4 w-4 text-slate-500" /> Portal Login History</span>
            {accessLog.length > 0 && (
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleDownloadCsv}>
                <Download className="h-3.5 w-3.5" /> Download CSV
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(accessLog as any[]).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No login activity recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date &amp; Time</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(accessLog as any[]).slice(0, 20).map((entry: any) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-xs">{entry.loggedInAt ? new Date(entry.loggedInAt).toLocaleString() : "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{entry.method ?? entry.loginMethod ?? "portal"}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">{entry.ipAddress ?? "—"}</TableCell>
                    <TableCell>
                      <Badge className={entry.success ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}>
                        {entry.success ? "Success" : "Failed"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
