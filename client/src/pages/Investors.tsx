import { useState, useEffect, useRef, useCallback } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Loader2, Search, Users, CheckCircle2, Clock, XCircle, FileText, ExternalLink, ThumbsUp, ThumbsDown, AlertCircle, Mail, Sparkles, FileDown } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { FloatingCopilot } from '@/components/FloatingCopilot';
import { InvestorCopilot } from '@/components/InvestorCopilot';

const KYC_COLORS: Record<string, string> = {
  approved: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  expired: "bg-slate-100 text-slate-700",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  inactive: "bg-slate-100 text-slate-700",
  suspended: "bg-red-100 text-red-800",
};

const ACCREDITED_COLORS: Record<string, string> = {
  accredited: "bg-blue-100 text-blue-800",
  non_accredited: "bg-orange-100 text-orange-800",
  pending_review: "bg-amber-100 text-amber-800",
  expired: "bg-slate-100 text-slate-700",
};

const DOC_TYPE_LABELS: Record<string, string> = {
  government_id: "Government ID",
  accreditation: "Accreditation",
  tax_id: "Tax ID",
  void_cheque: "Void Cheque",
  bank_statement: "Bank Statement",
  other: "Other",
};

const DOC_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

// ─── SSE Health Dot ──────────────────────────────────────────────────────────
// Radix Tooltip wrapper around the coloured status dot so the timestamp
// updates live every second while the user is hovering.
function SseHealthDot({
  sseHealth,
  sseLastEventAt,
}: {
  sseHealth: 'idle' | 'connected' | 'reconnecting' | 'failed';
  sseLastEventAt: number | null;
}) {
  const [tooltipText, setTooltipText] = useState('');
  const [open, setOpen] = useState(false);

  // Recompute the tooltip text every second while the tooltip is open so the
  // "Last update: N s ago" counter ticks in real time.
  useEffect(() => {
    function buildText() {
      const ago = sseLastEventAt
        ? `Last update: ${Math.round((Date.now() - sseLastEventAt) / 1_000)} s ago`
        : null;
      if (sseHealth === 'connected') return ago ? `Stream connected — ${ago}` : 'Stream connected';
      if (sseHealth === 'reconnecting') return ago ? `Reconnecting… — ${ago}` : 'Reconnecting…';
      if (sseHealth === 'failed') return ago ? `Connection failed — ${ago}` : 'Connection failed';
      return 'Connecting…';
    }
    setTooltipText(buildText()); // set immediately on mount / state change
    if (!open) return;           // only tick while tooltip is visible
    const id = setInterval(() => setTooltipText(buildText()), 1_000);
    return () => clearInterval(id);
  }, [open, sseHealth, sseLastEventAt]);

  const dotClass = `inline-block h-2 w-2 rounded-full flex-shrink-0 ${
    sseHealth === 'connected'    ? 'bg-emerald-500' :
    sseHealth === 'reconnecting' ? 'bg-amber-400 animate-pulse' :
    sseHealth === 'failed'       ? 'bg-red-500' :
    'bg-muted-foreground animate-pulse'
  }`;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span className={dotClass} />
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          {tooltipText}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ─── Compliance Checklist ─────────────────────────────────────────────────────
const REQUIRED_DOC_TYPES = ["government_id", "accreditation"];

function ComplianceChecklist({ docs }: { docs: Array<{ docType: string; status: string }> }) {
  return (
    <div className="flex gap-3 flex-wrap">{REQUIRED_DOC_TYPES.map((dt) => {
        const doc = docs.find((d) => d.docType === dt);
        const color = doc?.status === "approved"
          ? "text-emerald-600"
          : doc?.status === "pending"
          ? "text-amber-600"
          : "text-slate-400";
        const Icon = doc?.status === "approved" ? CheckCircle2 : doc?.status === "pending" ? Clock : AlertCircle;
        return (
          <span key={dt} className={`flex items-center gap-1 text-xs font-medium ${color}`}>
            <Icon className="h-3.5 w-3.5" />
            {DOC_TYPE_LABELS[dt]}
          </span>
        );
      })}
    </div>
  );
}

export default function Investors() {
  const helpTemplate = useHelpTemplate('investors');
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("investors");
  const [showCreate, setShowCreate] = useState(false);
  const [showKycUpdate, setShowKycUpdate] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "", email: "", phone: "", investorType: "individual",
    accreditedStatus: "accredited",
    taxCountry: "US", taxId: "", address: "", notes: "",
  });

  // Bulk statement generation
  const [showBulkStmt, setShowBulkStmt] = useState(false);
  const [bulkFromDate, setBulkFromDate] = useState(() => {
    const d = new Date(); d.setMonth(0); d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [bulkToDate, setBulkToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bulkJobId, setBulkJobId] = useState<number | null>(null);
  const [bulkJobDone, setBulkJobDone] = useState(false);
  // SSE-driven progress state — replaces 2-second client-side polling
  const [bulkJobData, setBulkJobData] = useState<{
    id: number; status: string; total: number;
    succeeded: number; failed: number; errors: string[];
  } | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const sseRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sseAttemptRef = useRef(0);
  // Reactive state for the UI badge (ref alone won't trigger re-renders).
  // -1 = connected/idle, 0-4 = reconnect attempt N in progress
  const [sseRetryAttempt, setSseRetryAttempt] = useState(-1);
  // Persistent SSE health indicator: 'idle' | 'connected' | 'reconnecting' | 'failed'
  const [sseHealth, setSseHealth] = useState<'idle' | 'connected' | 'reconnecting' | 'failed'>('idle');
  // Timestamp (ms) of the last received SSE progress event, for the health dot tooltip
  const [sseLastEventAt, setSseLastEventAt] = useState<number | null>(null);

  // ── Exponential-backoff SSE reconnect ─────────────────────────────────────
  // Retries on transient network errors with delays: 1s → 2s → 4s → 8s → 16s
  // (max 5 attempts). Stops automatically when the job completes or the dialog
  // is closed (cleanup via useEffect return).
  const connectSSE = useCallback((jobId: number) => {
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    const es = new EventSource(`/api/bulk-statement-progress/${jobId}`);
    sseRef.current = es;

    es.addEventListener("progress", (e) => {
      sseAttemptRef.current = 0; // reset backoff on successful message
      setSseRetryAttempt(-1);    // clear the reconnecting badge
      setSseHealth('connected');  // green dot — stream is live
      setSseLastEventAt(Date.now()); // record timestamp for health dot tooltip
      const data = JSON.parse((e as MessageEvent).data);
      setBulkJobData(data);
    });

    es.addEventListener("done", () => {
      setBulkJobDone(true);
      setSseRetryAttempt(-1);
      setSseHealth('idle');
      es.close();
      sseRef.current = null;
      setBulkJobData(prev => {
        if (prev) {
          toast.success(
            `Generated ${prev.succeeded}/${prev.total} statements` +
            (prev.failed > 0 ? ` (${prev.failed} failed)` : "")
          );
        }
        return prev;
      });
    });

    es.onerror = () => {
      es.close();
      sseRef.current = null;
      const attempt = sseAttemptRef.current;
      const MAX_RETRIES = 5;
      if (attempt >= MAX_RETRIES) {
        setSseRetryAttempt(-1);
        setSseHealth('failed');  // red dot — all retries exhausted
        // Show a toast with a Retry action so the lender can manually reconnect
        // without closing and reopening the dialog.
        toast.error("Lost connection to progress stream after 5 retries.", {
          action: {
            label: "Retry",
            onClick: () => {
              sseAttemptRef.current = 0; // reset backoff counter
              setSseHealth('reconnecting');
              connectSSE(jobId);
            },
          },
          duration: Infinity, // keep visible until dismissed or retried
        });
        return;
      }
      // Exponential backoff: 1s, 2s, 4s, 8s, 16s
      const delayMs = Math.pow(2, attempt) * 1_000;
      sseAttemptRef.current = attempt + 1;
      setSseRetryAttempt(attempt + 1); // show "Reconnecting… (attempt N/5)" badge
      setSseHealth('reconnecting');    // amber dot — backoff in progress
      sseRetryRef.current = setTimeout(() => {
        // Only reconnect if the job hasn’t completed yet
        setBulkJobDone(done => {
          if (!done) connectSSE(jobId);
          return done;
        });
      }, delayMs);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open SSE stream when a job starts; auto-closes when done
  useEffect(() => {
    if (!bulkJobId || bulkJobDone) return;
    sseAttemptRef.current = 0;
    setSseRetryAttempt(-1);
    connectSSE(bulkJobId);
    return () => {
      if (sseRetryRef.current) { clearTimeout(sseRetryRef.current); sseRetryRef.current = null; }
      if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
      setSseRetryAttempt(-1);
    };
  }, [bulkJobId, bulkJobDone, connectSSE]);

  const generateAllMutation = trpc.investorPortal.generateAllStatements.useMutation({
    onSuccess: (res) => {
      setBulkJobId(res.jobId);
      setBulkJobData(null);
      setBulkJobDone(false);
    },
    onError: (err) => toast.error(`Bulk generation failed: ${err.message}`),
  });

  // Documents tab state
  const [docStatusFilter, setDocStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [reviewingDoc, setReviewingDoc] = useState<{ id: number; investorName: string | null; fileName: string | null } | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [selectedInvestorId, setSelectedInvestorId] = useState<number | null>(null);

  const { data: investors, isLoading, refetch } = trpc.funds.listInvestors.useQuery({
    kycStatus: kycFilter === "all" ? undefined : kycFilter,
  });

  const { data: allDocs, isLoading: docsLoading, refetch: refetchDocs } = trpc.investorPortal.getAllLenderDocuments.useQuery(
    { status: docStatusFilter },
    { enabled: activeTab === "documents" }
  );

  const createInvestor = trpc.funds.createInvestor.useMutation({
    onSuccess: () => { toast.success("Investor created"); setShowCreate(false); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const updateInvestor = trpc.funds.updateInvestor.useMutation({
    onSuccess: () => { toast.success("Investor updated"); setShowKycUpdate(null); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const reviewDoc = trpc.investorPortal.reviewDocument.useMutation({
    onSuccess: () => { toast.success("Document reviewed"); setReviewingDoc(null); setReviewNotes(""); refetchDocs(); },
    onError: (e) => toast.error(e.message),
  });
  const sendPortalInvite = trpc.investorPortal.sendPortalInvite.useMutation({
    onSuccess: (res) => toast.success(`Portal invite sent to ${res.sentTo}`),
    onError: (e) => toast.error(e.message),
  });

  const filtered = (investors ?? []).filter((inv) =>
    !search || inv.name.toLowerCase().includes(search.toLowerCase()) || inv.email.toLowerCase().includes(search.toLowerCase())
  );

  const kycCounts = {
    approved: (investors ?? []).filter((i) => i.kycStatus === "approved").length,
    pending: (investors ?? []).filter((i) => i.kycStatus === "pending").length,
    rejected: (investors ?? []).filter((i) => i.kycStatus === "rejected").length,
  };

  const pendingDocCount = (allDocs ?? []).filter((d) => d.status === "pending").length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Investors</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage investor profiles, KYC status, and fund subscriptions</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          {activeTab === "investors" && (
            <>
              <Button variant="outline" onClick={() => setShowBulkStmt(true)} className="gap-2"><FileDown className="h-4 w-4" /> Generate All Statements</Button>
              <Button onClick={() => setShowCreate(true)} className="gap-2"><Plus className="h-4 w-4" /> Add Investor</Button>
            </>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="investors" className="gap-2">
            <Users className="h-4 w-4" /> Investors
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-2">
            <FileText className="h-4 w-4" /> Documents
            {pendingDocCount > 0 && (
              <Badge className="ml-1 bg-amber-500 text-white text-[10px] px-1.5 py-0 h-4">{pendingDocCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Investors Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="investors" className="space-y-6 pt-4">
          {/* KYC Summary Cards */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "KYC Approved", count: kycCounts.approved, icon: CheckCircle2, color: "text-emerald-600" },
              { label: "KYC Pending", count: kycCounts.pending, icon: Clock, color: "text-amber-600" },
              { label: "KYC Rejected", count: kycCounts.rejected, icon: XCircle, color: "text-red-600" },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`p-2 rounded-lg bg-muted ${s.color}`}><s.icon className="h-5 w-5" /></div>
                  <div>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className="text-lg font-bold text-foreground">{s.count}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Filters */}
          <div className="flex gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search investors..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={kycFilter} onValueChange={setKycFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="KYC Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All KYC</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Investors Table */}
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
              ) : !filtered.length ? (
                <div className="py-16 text-center">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-medium">No investors found</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr className="text-muted-foreground text-xs">
                      <th className="text-left px-4 py-3 font-medium">Name</th>
                      <th className="text-left px-4 py-3 font-medium">Type</th>
                      <th className="text-left px-4 py-3 font-medium">KYC</th>
                      <th className="text-left px-4 py-3 font-medium">Accredited</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-left px-4 py-3 font-medium">Tax Country</th>
                      <th className="text-right px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((inv) => (
                      <tr key={inv.id} className="border-t hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">{inv.name}</p>
                          <p className="text-xs text-muted-foreground">{inv.email}</p>
                        </td>
                        <td className="px-4 py-3 capitalize">{inv.investorType.replace("_", " ")}</td>
                        <td className="px-4 py-3"><Badge className={KYC_COLORS[inv.kycStatus] ?? ""}>{inv.kycStatus}</Badge></td>
                        <td className="px-4 py-3"><Badge className={ACCREDITED_COLORS[inv.accreditedStatus ?? "pending_review"] ?? ""}>{(inv.accreditedStatus ?? "pending").replace("_", " ")}</Badge></td>
                        <td className="px-4 py-3"><Badge className={STATUS_COLORS[inv.status] ?? ""}>{inv.status}</Badge></td>
                        <td className="px-4 py-3">{inv.taxCountry}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 border-blue-200 hover:bg-blue-50"
                              onClick={() => setSelectedInvestorId(inv.id)}
                            >
                              <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                              Ask AI
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              disabled={sendPortalInvite.isPending}
                              onClick={() => sendPortalInvite.mutate({ investorId: inv.id, origin: window.location.origin })}
                            >
                              <Mail className="h-3.5 w-3.5" />
                              Invite
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setShowKycUpdate(inv.id)}>Update KYC</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Documents Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="documents" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Review KYC documents uploaded by investors through the investor portal.
            </p>
            <Select value={docStatusFilter} onValueChange={(v) => setDocStatusFilter(v as typeof docStatusFilter)}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Documents</SelectItem>
                <SelectItem value="pending">Pending Review</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              {docsLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
              ) : !allDocs?.length ? (
                <div className="py-16 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-medium">No documents found</p>
                  <p className="text-muted-foreground text-sm mt-1">Investors can upload documents through the investor portal.</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr className="text-muted-foreground text-xs">
                      <th className="text-left px-4 py-3 font-medium">Investor</th>
                      <th className="text-left px-4 py-3 font-medium">Document Type</th>
                      <th className="text-left px-4 py-3 font-medium">File</th>
                      <th className="text-left px-4 py-3 font-medium">Compliance</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-left px-4 py-3 font-medium">Uploaded</th>
                      <th className="text-right px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allDocs.map((doc) => {
                      // Build per-investor doc list for compliance checklist
                      const investorDocs = allDocs.filter((d) => d.investorId === doc.investorId);
                      return (
                        <tr key={doc.id} className="border-t hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <p className="font-medium text-foreground">{doc.investorName ?? "—"}</p>
                            <p className="text-xs text-muted-foreground">{doc.investorEmail ?? ""}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{DOC_TYPE_LABELS[doc.docType] ?? doc.docType}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <a
                              href={doc.fileUrl ?? "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline text-xs"
                            >
                              <ExternalLink className="h-3 w-3" />
                              {doc.fileName ?? "View"}
                            </a>
                          </td>
                          <td className="px-4 py-3">
                            <ComplianceChecklist docs={investorDocs} />
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={DOC_STATUS_COLORS[doc.status] ?? ""}>{doc.status}</Badge>
                            {doc.reviewNotes && (
                              <p className="text-xs text-muted-foreground mt-0.5 max-w-[160px] truncate" title={doc.reviewNotes}>{doc.reviewNotes}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground text-xs">
                            {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {doc.status === "pending" ? (
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1 border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                  onClick={() => setReviewingDoc({ id: doc.id, investorName: doc.investorName, fileName: doc.fileName })}
                                >
                                  <ThumbsUp className="h-3 w-3" /> Review
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-xs text-muted-foreground"
                                onClick={() => setReviewingDoc({ id: doc.id, investorName: doc.investorName, fileName: doc.fileName })}
                              >
                                Re-review
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Review Document Dialog ─────────────────────────────────────────── */}
      <Dialog open={reviewingDoc !== null} onOpenChange={() => { setReviewingDoc(null); setReviewNotes(""); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Review Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">{reviewingDoc?.investorName}</p>
              <p className="text-xs text-muted-foreground">{reviewingDoc?.fileName}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Review Notes (optional)</Label>
              <Textarea
                placeholder="Add notes for the investor or for your records..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setReviewingDoc(null); setReviewNotes(""); }}>Cancel</Button>
            <Button
              variant="outline"
              className="border-red-500 text-red-700 hover:bg-red-50 gap-1"
              disabled={reviewDoc.isPending}
              onClick={() => {
                if (!reviewingDoc) return;
                reviewDoc.mutate({ documentId: reviewingDoc.id, status: "rejected", reviewNotes: reviewNotes || undefined });
              }}
            >
              <ThumbsDown className="h-4 w-4" /> Reject
            </Button>
            <Button
              className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={reviewDoc.isPending}
              onClick={() => {
                if (!reviewingDoc) return;
                reviewDoc.mutate({ documentId: reviewingDoc.id, status: "approved", reviewNotes: reviewNotes || undefined });
              }}
            >
              {reviewDoc.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />}
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create Investor Dialog ─────────────────────────────────────────── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Investor</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Full Name *</Label>
                <Input placeholder="e.g. John Smith" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Email *</Label>
                <Input type="email" placeholder="investor@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input placeholder="+1 555 000 0000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Investor Type *</Label>
                <Select value={form.investorType} onValueChange={(v) => setForm({ ...form, investorType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual</SelectItem>
                    <SelectItem value="joint">Joint</SelectItem>
                    <SelectItem value="corporate">Corporate</SelectItem>
                    <SelectItem value="trust">Trust</SelectItem>
                    <SelectItem value="ira">IRA</SelectItem>
                    <SelectItem value="pension">Pension</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Accredited Status *</Label>
                <Select value={form.accreditedStatus} onValueChange={(v) => setForm({ ...form, accreditedStatus: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="accredited">Accredited</SelectItem>
                    <SelectItem value="non_accredited">Non-Accredited</SelectItem>
                    <SelectItem value="pending_review">Pending Review</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tax Country</Label>
                <Select value={form.taxCountry} onValueChange={(v) => setForm({ ...form, taxCountry: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tax ID (SSN/EIN)</Label>
                <Input placeholder="XXX-XX-XXXX" value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Address</Label>
                <Input placeholder="123 Main St, City, State ZIP" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notes</Label>
                <Input placeholder="Optional notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!form.name || !form.email) return toast.error("Name and email are required");
              createInvestor.mutate({
                ...form,
                investorType: form.investorType as "individual" | "joint" | "corporate" | "trust" | "ira" | "pension",
                accreditedStatus: form.accreditedStatus as "accredited" | "non_accredited" | "pending_review" | "expired",
                taxCountry: form.taxCountry as "US" | "CA" | "other",
              });
            }} disabled={createInvestor.isPending}>
              {createInvestor.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Adding...</> : "Add Investor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── KYC Update Dialog ─────────────────────────────────────────────── */}
      <Dialog open={showKycUpdate !== null} onOpenChange={() => setShowKycUpdate(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Update KYC Status</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Update the KYC verification status for this investor. Approved KYC is required before they can subscribe to a fund.</p>
            <div className="grid grid-cols-2 gap-3">
              {(["approved", "pending", "rejected", "expired"] as const).map((status) => (
                <Button
                  key={status}
                  variant="outline"
                  className={`capitalize ${status === "approved" ? "border-emerald-500 text-emerald-700 hover:bg-emerald-50" : status === "rejected" ? "border-red-500 text-red-700 hover:bg-red-50" : ""}`}
                  onClick={() => {
                    if (!showKycUpdate) return;
                    updateInvestor.mutate({
                      id: showKycUpdate,
                      data: {
                        kycStatus: status,
                        ...(status === "approved" ? { kycApprovedAt: new Date(), accreditedStatus: "accredited" } : {}),
                      },
                    });
                  }}
                  disabled={updateInvestor.isPending}
                >
                  {status}
                </Button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowKycUpdate(null)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Bulk Statement Generation Dialog ─────────────────────────────── */}
      <Dialog open={showBulkStmt} onOpenChange={(open) => {
        if (!open) { setBulkJobId(null); setBulkJobDone(false); setBulkJobData(null); if (sseRef.current) { sseRef.current.close(); sseRef.current = null; } }
        setShowBulkStmt(open);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FileDown className="h-5 w-5" /> Generate All Investor Statements</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Date pickers — hidden while job is running */}
            {!bulkJobId && (
              <>
                <p className="text-sm text-muted-foreground">Generate PDF statements for all active investors for the selected period. Each statement is stored in S3 and added to the investor's statement history.</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>From Date</Label>
                    <Input type="date" value={bulkFromDate} onChange={(e) => setBulkFromDate(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>To Date</Label>
                    <Input type="date" value={bulkToDate} onChange={(e) => setBulkToDate(e.target.value)} />
                  </div>
                </div>
              </>
            )}
            {/* Progress indicator — shown while job is running or done */}
            {bulkJobId && bulkJobData && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {/* SSE health dot: green=connected, amber=reconnecting, red=failed, grey=idle/done */}
                    {!bulkJobDone && (
                      <SseHealthDot
                        sseHealth={sseHealth}
                        sseLastEventAt={sseLastEventAt}
                      />
                    )}
                    {bulkJobDone ? (bulkJobData.status === 'completed' ? 'Generation complete' : 'Generation finished with errors') : 'Generating statements…'}
                  </span>
                  <span className="text-muted-foreground">{bulkJobData.succeeded + bulkJobData.failed} / {bulkJobData.total}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-all duration-500 ${bulkJobDone && bulkJobData.failed > 0 ? 'bg-amber-500' : 'bg-primary'}`}
                    style={{ width: bulkJobData.total > 0 ? `${Math.round(((bulkJobData.succeeded + bulkJobData.failed) / bulkJobData.total) * 100)}%` : '0%' }}
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="text-emerald-600 font-medium">✓ {bulkJobData.succeeded} succeeded</span>
                  {bulkJobData.failed > 0 && <span className="text-red-600 font-medium">✗ {bulkJobData.failed} failed</span>}
                  {!bulkJobDone && sseRetryAttempt < 0 && (
                    <span className="flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Processing…</span>
                  )}
                  {/* Reconnecting badge — shown during exponential-backoff delays */}
                  {!bulkJobDone && sseRetryAttempt >= 0 && (
                    <span className="flex items-center gap-1 text-amber-600 font-medium">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Reconnecting… (attempt {sseRetryAttempt}/5)
                    </span>
                  )}
                </div>
                {bulkJobDone && Array.isArray(bulkJobData.errors) && bulkJobData.errors.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-md p-2 max-h-24 overflow-y-auto">
                    {(bulkJobData.errors as string[]).map((e, i) => <p key={i} className="text-xs text-red-700">{e}</p>)}
                  </div>
                )}
              </div>
            )}
            {bulkJobId && !bulkJobData && !bulkJobDone && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Starting job…</div>
            )}
          </div>
          <DialogFooter>
            {!bulkJobId ? (
              <>
                <Button variant="outline" onClick={() => setShowBulkStmt(false)}>Cancel</Button>
                <Button
                  onClick={() => generateAllMutation.mutate({ fromDate: bulkFromDate, toDate: bulkToDate })}
                  disabled={generateAllMutation.isPending || !bulkFromDate || !bulkToDate}
                  className="gap-2"
                >
                  {generateAllMutation.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting…</> : <><FileDown className="h-4 w-4" /> Generate Statements</>}
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => { setShowBulkStmt(false); setBulkJobId(null); setBulkJobDone(false); }} disabled={!bulkJobDone}>
                {bulkJobDone ? 'Close' : 'Running…'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Copilot for Investor Analysis */}
      {selectedInvestorId && (
        <FloatingCopilot investorId={selectedInvestorId} onClose={() => setSelectedInvestorId(null)} />
      )}
    </div>
  );
}
