import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Search, Eye, ChevronLeft, ChevronRight, RefreshCw, FileText, ExternalLink, CheckSquare, RotateCcw, Paperclip, Trash2, Download, CheckCircle2, FileDown, Mail, MailX, X } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Link } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft:        { label: "Draft",        color: "bg-gray-100 text-gray-700" },
  submitted:    { label: "Submitted",    color: "bg-blue-100 text-blue-700" },
  under_review: { label: "Under Review", color: "bg-amber-100 text-amber-700" },
  approved:     { label: "Approved",     color: "bg-green-100 text-green-700" },
  declined:     { label: "Declined",     color: "bg-red-100 text-red-700" },
  converted:    { label: "Converted",    color: "bg-purple-100 text-purple-700" },
};

const fmt = (n: number | null | undefined) =>
  n != null ? `$${Number(n).toLocaleString()}` : "—";

export default function BrokerSubmissions() {
  const helpTemplate = useHelpTemplate('brokers');
  const utils = trpc.useUtils();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  // Debounce search to avoid firing a query on every keystroke
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 350);
  if (isLoading) return <PageSkeleton variant="table" />;
    return () => clearTimeout(t);
  }, [search]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [emailFilter, setEmailFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [reviewDialog, setReviewDialog] = useState<{ open: boolean; submission: any | null }>({ open: false, submission: null });
  const [newStatus, setNewStatus] = useState<string>("");
  const [lenderNotes, setLenderNotes] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [bulkDeclineOpen, setBulkDeclineOpen] = useState(false);
  const [bulkDeclineReason, setBulkDeclineReason] = useState("");
  const [reopenDialog, setReopenDialog] = useState<{ open: boolean; submission: any | null }>({ open: false, submission: null });
  const [reopenNote, setReopenNote] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [digestOpen, setDigestOpen] = useState(false);
  const [digestEmail, setDigestEmail] = useState("");
  const [digestEmails, setDigestEmails] = useState<string[]>([]);
  const [digestDay, setDigestDay] = useState<string>("1");
  const [digestFrequency, setDigestFrequency] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [digestDayOfMonth, setDigestDayOfMonth] = useState<string>("1");
  const { data: existingReports, refetch: refetchReports } = trpc.scheduledReports.list.useQuery();
  const brokerReport = existingReports?.find(r => r.reportType === "broker_report");
  const createReport = trpc.scheduledReports.create.useMutation({
    onSuccess: () => { refetchReports(); setDigestOpen(false); toast.success("Weekly digest configured!"); }
  });
  const toggleReport = trpc.scheduledReports.toggle.useMutation({
    onSuccess: () => { refetchReports(); toast.success("Report updated"); }
  });
  const deleteReport = trpc.scheduledReports.delete.useMutation({
    onSuccess: () => { refetchReports(); setDigestOpen(false); toast.success("Digest removed"); }
  });
  const sendTestDigest = trpc.scheduledReports.sendTestDigest.useMutation({
    onSuccess: (data) => { toast.success(`Test email sent to ${data.sentTo.join(", ")}!`); },
    onError: (e) => { toast.error(`Failed to send test: ${e.message}`); },
  });

  const exportQuery = trpc.brokerPortal.exportSubmissions.useQuery(
    { status: statusFilter !== "all" ? statusFilter : undefined, search: debouncedSearch || undefined },
    { enabled: false }
  );

  async function handleExportCSV() {
    setIsExporting(true);
    try {
      const result = await exportQuery.refetch();
      const rows = result.data ?? [];
      if (rows.length === 0) { toast.info("No submissions to export."); return; }
      const headers = ["ID","Status","Borrower","Borrower Email","Borrower Phone","Broker","Brokerage","Broker Email","Loan Amount","Product","Property Address","City","State","LTV","Lender Notes","Submitted","Reviewed"];
      const escape = (v: any) => v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;
      const csvRows = rows.map((r: any) => [
        r.id, r.status,
        escape(`${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}`.trim()),
        escape(r.borrowerEmail), escape(r.borrowerPhone),
        escape(`${r.brokerFirstName ?? ""} ${r.brokerLastName ?? ""}`.trim()),
        escape(r.brokerageName), escape(r.brokerEmail),
        r.loanAmount ?? "", escape(r.productType),
        escape(r.propertyAddress), escape(r.propertyCity), escape(r.propertyState),
        r.ltv ?? "", escape(r.lenderNotes),
        r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "",
        r.reviewedAt ? new Date(r.reviewedAt).toLocaleDateString() : "",
      ].join(","));
      const csv = [headers.join(","), ...csvRows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `broker-submissions-${new Date().toISOString().slice(0,10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} submission${rows.length !== 1 ? "s" : ""} to CSV.`);
    } catch (e: any) {
      toast.error("Export failed: " + (e?.message ?? "Unknown error"));
    } finally {
      setIsExporting(false);
    }
  }
  const reviewSubId = reviewDialog.submission?.id ?? null;
  const adminDeleteAttachment = trpc.brokerPortal.adminDeleteAttachment.useMutation({
    onSuccess: () => {
      attachments.refetch();
      toast.success("Attachment deleted");
    },
    onError: (err: any) => toast.error(err.message),
  });
  const trackDownload = trpc.brokerPortal.trackAttachmentDownload.useMutation({
    onSuccess: () => attachments.refetch(),
  });
  const attachments = trpc.brokerPortal.getSubmissionAttachments.useQuery(
    { submissionId: reviewSubId! },
    { enabled: !!reviewSubId }
  );

  const limit = 20;
  const { data, isLoading, refetch } = trpc.brokerPortal.listAllSubmissions.useQuery({
    page,
    status: statusFilter !== "all" ? statusFilter as any : undefined,
    search: debouncedSearch || undefined,
    emailOptOut: emailFilter === "all" ? undefined : emailFilter,
  });

  const bulkUpdateStatus = trpc.brokerPortal.bulkUpdateSubmissionStatus.useMutation({
    onSuccess: (res) => {
      toast.success(`${res.updated} submission${res.updated !== 1 ? 's' : ''} moved to Under Review.`);
      utils.brokerPortal.listAllSubmissions.invalidate();
      utils.dashboard.getPendingSubmissions.invalidate();
      setSelectedIds(new Set());
      setBulkUpdating(false);
    },
    onError: (err) => {
      toast.error(err.message);
      setBulkUpdating(false);
    },
  });
  const reopenSubmission = trpc.brokerPortal.reopenSubmission.useMutation({
    onSuccess: () => {
      toast.success("Submission re-opened and moved to Under Review.");
      setReopenDialog({ open: false, submission: null });
      setReopenNote("");
      utils.brokerPortal.listAllSubmissions.invalidate();
      utils.dashboard.getPendingSubmissions.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const updateStatus = trpc.brokerPortal.updateSubmissionStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated — broker has been notified by email.");
      utils.brokerPortal.listAllSubmissions.invalidate();
      utils.dashboard.getPendingSubmissions.invalidate();
      setReviewDialog({ open: false, submission: null });
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  // Search is now server-side — no client-side filtering needed
  const filtered = data?.data ?? [];

  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  function openReview(sub: Record<string, any>) {
    setReviewDialog({ open: true, submission: sub });
    setNewStatus(sub.status);
    setLenderNotes(sub.lenderNotes ?? "");
  }

  function handleUpdateStatus() {
    if (!reviewDialog.submission) return;
    updateStatus.mutate({
      id: reviewDialog.submission.id,
      status: newStatus as any,
      lenderNotes: lenderNotes || undefined,
    });
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">{/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-2.5 bg-primary/5 border border-primary/20 rounded-lg">
          <CheckSquare className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{selectedIds.size} submission{selectedIds.size !== 1 ? 's' : ''} selected</span>
          <div className="flex gap-2 ml-auto">
            <Button size="sm" variant="outline" onClick={() => setSelectedIds(new Set())}>Clear</Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={bulkUpdating}
              onClick={() => { setBulkDeclineReason(""); setBulkDeclineOpen(true); }}
            >
              Decline Selected
            </Button>
            <Button
              size="sm"
              disabled={bulkUpdating}
              onClick={() => {
                setBulkUpdating(true);
                bulkUpdateStatus.mutate({ ids: Array.from(selectedIds), status: "under_review" });
              }}
            >
              {bulkUpdating ? "Updating…" : "Mark as Under Review"}
            </Button>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Broker Submissions</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review and process deal submissions from the broker portal
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={isExporting}>
            <FileDown className="h-4 w-4 mr-1.5" />
            {isExporting ? "Exporting…" : "Export CSV"}
          </Button>
          <Button
            variant={brokerReport?.isActive ? "default" : "outline"}
            size="sm"
            onClick={() => {
              if (brokerReport) {
                // Pre-fill with existing config
                try { setDigestEmails(JSON.parse(brokerReport.recipients)); } catch { setDigestEmails([]); }
                setDigestDay(String(brokerReport.dayOfWeek ?? 1));
                setDigestFrequency((brokerReport.frequency as "daily" | "weekly" | "monthly") ?? "weekly");
                setDigestDayOfMonth(String(brokerReport.dayOfMonth ?? 1));
              } else {
                setDigestEmails([]);
                setDigestDay("1");
                setDigestFrequency("weekly");
                setDigestDayOfMonth("1");
              }
              setDigestEmail("");
              setDigestOpen(true);
            }}
          >
            <Mail className="h-4 w-4 mr-1.5" />
            {brokerReport ? (brokerReport.isActive ? "Digest On" : "Digest Off") : "Weekly Digest"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search borrower, broker, address…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="under_review">Under Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="declined">Declined</SelectItem>
            <SelectItem value="converted">Converted</SelectItem>
          </SelectContent>
        </Select>
        {/* Email opt-out filter chips */}
        <div className="flex items-center gap-1 border rounded-lg p-1 bg-muted/30">
          {(["all", "enabled", "disabled"] as const).map((v) => (
            <button
              key={v}
              onClick={() => { setEmailFilter(v); setPage(1); }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                emailFilter === v
                  ? "bg-background shadow-sm text-foreground border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {v === "all" && <Mail className="w-3 h-3" />}
              {v === "enabled" && <Mail className="w-3 h-3 text-emerald-600" />}
              {v === "disabled" && <MailX className="w-3 h-3 text-red-500" />}
              {v === "all" ? "All Emails" : v === "enabled" ? "Emails On" : "Emails Off"}
            </button>
          ))}
        </div>
      </div>
      {/* Active filter chips */}
      {(search || statusFilter !== "all" || emailFilter !== "all") && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-muted-foreground">Filters:</span>
          {search && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium">
              Search: "{search}"
              <button
                onClick={() => setSearch("")}
                className="ml-1 hover:text-primary/70 font-bold leading-none"
                aria-label="Clear search"
              >×</button>
            </span>
          )}
          {statusFilter !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium capitalize">
              Status: {statusFilter.replace("_", " ")}
              <button
                onClick={() => { setStatusFilter("all"); setPage(1); }}
                className="ml-1 hover:text-primary/70 font-bold leading-none"
                aria-label="Clear status filter"
              >×</button>
            </span>
          )}
          {emailFilter !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium">
              Emails: {emailFilter === "enabled" ? "On" : "Off"}
              <button
                onClick={() => { setEmailFilter("all"); setPage(1); }}
                className="ml-1 hover:text-primary/70 font-bold leading-none"
                aria-label="Clear email filter"
              >×</button>
            </span>
          )}
          <button
            onClick={() => { setSearch(""); setStatusFilter("all"); setEmailFilter("all"); setPage(1); }}
            className="text-xs text-muted-foreground hover:text-foreground underline ml-1"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Table */}
      <div className="border rounded-lg overflow-hidden bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="px-4 py-3 w-10">
                <Checkbox
                  checked={filtered.length > 0 && filtered.every((s: any) => selectedIds.has(s.id))}
                  onCheckedChange={(checked) => {
                    if (checked) setSelectedIds(new Set(filtered.map((s: any) => s.id)));
                    else setSelectedIds(new Set());
                  }}
                  aria-label="Select all"
                />
              </th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Broker</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Emails</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Loan Amount</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Product</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Property</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Submitted</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b">
                  {Array.from({ length: 10 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 bg-muted animate-pulse rounded w-24" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="font-medium">No submissions found</p>
                  <p className="text-xs mt-1">Broker portal submissions will appear here once brokers start submitting deals.</p>
                </td>
              </tr>
            ) : (
              filtered.map((sub: Record<string, any>) => {
                const st = STATUS_LABELS[sub.status] ?? { label: sub.status, color: "bg-gray-100 text-gray-700" };
                return (
                  <tr key={sub.id} className={`border-b hover:bg-muted/20 transition-colors ${selectedIds.has(sub.id) ? 'bg-primary/5' : ''}`}>
                    <td className="px-4 py-3 w-10">
                      <Checkbox
                        checked={selectedIds.has(sub.id)}
                        onCheckedChange={(checked) => {
                          setSelectedIds(prev => {
                            const next = new Set(prev);
                            if (checked) next.add(sub.id); else next.delete(sub.id);
                            return next;
                          });
                        }}
                        aria-label={`Select submission ${sub.id}`}
                      />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {sub.borrowerFirstName} {sub.borrowerLastName}
                    </td>
                    <td className="px-4 py-3">
                      {sub.brokerId && (sub.brokerFirstName || sub.brokerLastName) ? (
                        <Link
                          href={`/brokers/${sub.brokerId}`}
                          className="text-primary hover:underline font-medium"
                          onClick={e => e.stopPropagation()}
                        >
                          {`${sub.brokerFirstName ?? ""} ${sub.brokerLastName ?? ""}`.trim()}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {sub.brokerId ? (
                        sub.brokerStatusEmailsOptOut ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">
                            <MailX className="w-3 h-3" /> Off
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                            <Mail className="w-3 h-3" /> On
                          </span>
                        )
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{fmt(sub.loanAmount)}</td>
                    <td className="px-4 py-3 text-muted-foreground capitalize">{sub.productType ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-[160px] truncate">
                      {sub.propertyAddress ? `${sub.propertyAddress}, ${sub.propertyCity ?? ""}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {sub.createdAt ? new Date(sub.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${st.color}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {sub.status === "converted" && sub.dealId && (
                          <Link href={`/deals/${sub.dealId}`}>
                            <Button size="sm" variant="outline" className="text-purple-700 border-purple-200 hover:bg-purple-50 dark:text-purple-400 dark:border-purple-800 dark:hover:bg-purple-950">
                              <ExternalLink className="h-3.5 w-3.5 mr-1" />
                              View Deal
                            </Button>
                          </Link>
                        )}
                        {sub.status === "declined" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-amber-700 border-amber-200 hover:bg-amber-50 dark:text-amber-400 dark:border-amber-800 dark:hover:bg-amber-950"
                            onClick={() => { setReopenDialog({ open: true, submission: sub }); setReopenNote(""); }}
                          >
                            <RotateCcw className="h-3.5 w-3.5 mr-1" />
                            Re-open
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => openReview(sub)}>
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Review
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} submissions
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialog.open} onOpenChange={open => setReviewDialog(s => ({ ...s, open }))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review Submission</DialogTitle>
          </DialogHeader>
          {reviewDialog.submission && (
            <div className="space-y-4">
              {/* Submission summary */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Borrower</p>
                  <p className="font-medium">{reviewDialog.submission.borrowerFirstName} {reviewDialog.submission.borrowerLastName}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Broker</p>
                  <p className="font-medium">{reviewDialog.submission.brokerFirstName || reviewDialog.submission.brokerLastName ? `${reviewDialog.submission.brokerFirstName ?? ""} ${reviewDialog.submission.brokerLastName ?? ""}`.trim() : "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Loan Amount</p>
                  <p className="font-medium">{fmt(reviewDialog.submission.loanAmount)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Product Type</p>
                  <p className="font-medium capitalize">{reviewDialog.submission.productType ?? "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">LTV</p>
                  <p className="font-medium">{reviewDialog.submission.ltv != null ? `${reviewDialog.submission.ltv}%` : "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Credit Score</p>
                  <p className="font-medium">{reviewDialog.submission.creditScore ?? "—"}</p>
                </div>
                {reviewDialog.submission.propertyAddress && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs mb-0.5">Property</p>
                    <p className="font-medium">{reviewDialog.submission.propertyAddress}, {reviewDialog.submission.propertyCity}</p>
                  </div>
                )}
                 {reviewDialog.submission.brokerNotes && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs mb-0.5">Broker Notes</p>
                    <p className="text-sm bg-muted/40 rounded p-2">{reviewDialog.submission.brokerNotes}</p>
                  </div>
                )}
              </div>
              {/* Attachments */}
              {(attachments.data?.length ?? 0) > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><Paperclip className="h-3.5 w-3.5" /> Supporting Documents</p>
                  <div className="space-y-1">
                    {attachments.data!.map((a: any) => (
                      <div key={a.id} className="flex items-center gap-2 text-sm bg-slate-50 rounded px-2.5 py-1.5">
                        <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="flex-1 truncate font-medium text-slate-700">{a.fileName}</span>
                        {a.viewedAt ? (
                          <span className="flex items-center gap-1 text-xs text-emerald-600 shrink-0" title={`Viewed ${new Date(a.viewedAt).toLocaleString()}`}>
                            <CheckCircle2 className="h-3 w-3" /> Viewed
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 shrink-0">Not viewed</span>
                        )}
                        <a
                          href={a.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0"
                          onClick={() => !a.viewedAt && trackDownload.mutate({ attachmentId: a.id })}
                        >
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Download / View">
                            <Download className="h-3.5 w-3.5 text-blue-500" />
                          </Button>
                        </a>
                        <Button
                          variant="ghost" size="icon" className="h-6 w-6 shrink-0"
                          onClick={() => adminDeleteAttachment.mutate({ attachmentId: a.id })}
                          disabled={adminDeleteAttachment.isPending}
                          title="Delete attachment"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-400" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <hr />
              {/* Status update */}
              <div className="space-y-3">
                <div>
                  <Label>Update Status</Label>
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="submitted">Submitted</SelectItem>
                      <SelectItem value="under_review">Under Review</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="declined">Declined</SelectItem>
                      <SelectItem value="converted">Converted (creates Deal)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Lender Notes (sent to broker)</Label>
                  <Textarea
                    className="mt-1.5"
                    placeholder="Optional notes to include in the broker notification email…"
                    value={lenderNotes}
                    onChange={e => setLenderNotes(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog({ open: false, submission: null })}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdateStatus}
              disabled={updateStatus.isPending}
            >
              {updateStatus.isPending ? "Saving…" : "Save & Notify Broker"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Decline Dialog */}
      <Dialog open={bulkDeclineOpen} onOpenChange={setBulkDeclineOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Decline {selectedIds.size} Submission{selectedIds.size !== 1 ? 's' : ''}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              All selected submissions will be marked as <strong>Declined</strong> and each broker will receive an email notification with your reason.
            </p>
            <div>
              <Label>Decline Reason <span className="text-muted-foreground text-xs">(sent to brokers)</span></Label>
              <Textarea
                className="mt-1.5"
                placeholder="e.g. Does not meet current LTV requirements, property type not eligible…"
                value={bulkDeclineReason}
                onChange={e => setBulkDeclineReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeclineOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={bulkUpdating}
              onClick={() => {
                setBulkUpdating(true);
                setBulkDeclineOpen(false);
                bulkUpdateStatus.mutate({
                  ids: Array.from(selectedIds),
                  status: "declined",
                  lenderNotes: bulkDeclineReason || undefined,
                });
              }}
            >
              {bulkUpdating ? "Declining…" : "Confirm Decline"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Re-open Dialog */}
      <Dialog open={reopenDialog.open} onOpenChange={open => setReopenDialog(s => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Re-open Submission</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              This will move the submission back to <strong>Under Review</strong> and notify the broker that their submission is being reconsidered.
            </p>
            {reopenDialog.submission && (
              <div className="bg-muted/40 rounded p-3 text-sm">
                <p className="font-medium">{reopenDialog.submission.borrowerFirstName} {reopenDialog.submission.borrowerLastName}</p>
                <p className="text-muted-foreground text-xs mt-0.5">{fmt(reopenDialog.submission.loanAmount)} · {reopenDialog.submission.brokerFirstName || reopenDialog.submission.brokerLastName ? `${reopenDialog.submission.brokerFirstName ?? ""} ${reopenDialog.submission.brokerLastName ?? ""}`.trim() : "—"}</p>
              </div>
            )}
            <div>
              <Label>Note to Broker <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea
                className="mt-1.5"
                placeholder="e.g. Please provide updated appraisal and we will reconsider…"
                value={reopenNote}
                onChange={e => setReopenNote(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReopenDialog({ open: false, submission: null })}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white"
              disabled={reopenSubmission.isPending}
              onClick={() => {
                if (!reopenDialog.submission) return;
                reopenSubmission.mutate({ submissionId: reopenDialog.submission.id, note: reopenNote || undefined });
              }}
            >
              {reopenSubmission.isPending ? "Re-opening…" : "Re-open Submission"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Weekly Digest Config Dialog */}
      <Dialog open={digestOpen} onOpenChange={setDigestOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submissions Digest Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Configure an automated email digest of broker submissions sent to your recipients on your chosen schedule.
            </p>
            {brokerReport && (
              <div className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                brokerReport.isActive ? "bg-green-50 border-green-200" : "bg-muted border-muted"
              }`}>
                <div>
                  <p className="text-sm font-medium">{brokerReport.isActive ? "Active" : "Paused"}</p>
                  <p className="text-xs text-muted-foreground">
                    {brokerReport.frequency === "daily" ? "Sends daily at 8 AM" :
                     brokerReport.frequency === "weekly" ? `Sends every ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][brokerReport.dayOfWeek ?? 1]} at 8 AM` :
                     `Sends on day ${brokerReport.dayOfMonth ?? 1} of each month at 8 AM`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleReport.mutate({ id: brokerReport.id, isActive: !brokerReport.isActive })}
                  >
                    {brokerReport.isActive ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteReport.mutate({ id: brokerReport.id })}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label>Recipient Emails</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="admin@example.com"
                  value={digestEmail}
                  onChange={e => setDigestEmail(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && digestEmail.includes("@")) {
                      e.preventDefault();
                      if (!digestEmails.includes(digestEmail)) setDigestEmails(prev => [...prev, digestEmail]);
                      setDigestEmail("");
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (digestEmail.includes("@") && !digestEmails.includes(digestEmail)) {
                      setDigestEmails(prev => [...prev, digestEmail]);
                      setDigestEmail("");
                    }
                  }}
                >
                  Add
                </Button>
              </div>
              {digestEmails.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {digestEmails.map(email => (
                    <span key={email} className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2.5 py-0.5 text-xs">
                      {email}
                      <button onClick={() => setDigestEmails(prev => prev.filter(e => e !== email))} className="hover:text-primary/60">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={digestFrequency} onValueChange={v => setDigestFrequency(v as "daily" | "weekly" | "monthly")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily (every day at 8 AM)</SelectItem>
                  <SelectItem value="weekly">Weekly (choose day)</SelectItem>
                  <SelectItem value="monthly">Monthly (choose day of month)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {digestFrequency === "weekly" && (
              <div className="space-y-2">
                <Label>Day of Week</Label>
                <Select value={digestDay} onValueChange={setDigestDay}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Monday</SelectItem>
                    <SelectItem value="2">Tuesday</SelectItem>
                    <SelectItem value="3">Wednesday</SelectItem>
                    <SelectItem value="4">Thursday</SelectItem>
                    <SelectItem value="5">Friday</SelectItem>
                    <SelectItem value="6">Saturday</SelectItem>
                    <SelectItem value="0">Sunday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {digestFrequency === "monthly" && (
              <div className="space-y-2">
                <Label>Day of Month</Label>
                <Select value={digestDayOfMonth} onValueChange={setDigestDayOfMonth}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map(d => (
                      <SelectItem key={d} value={String(d)}>{d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : `${d}th`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={sendTestDigest.isPending}
              onClick={() => {
                const emails = [...digestEmails];
                if (digestEmail.includes("@") && !emails.includes(digestEmail)) emails.push(digestEmail);
                if (emails.length === 0) { toast.error("Add at least one recipient email first."); return; }
                sendTestDigest.mutate({ recipients: emails });
              }}
            >
              {sendTestDigest.isPending ? "Sending…" : "Send Test Email"}
            </Button>
            <Button variant="outline" onClick={() => setDigestOpen(false)}>Cancel</Button>
            <Button
              disabled={digestEmails.length === 0 || createReport.isPending}
              onClick={() => {
                createReport.mutate({
                  name: `Broker Submissions ${digestFrequency.charAt(0).toUpperCase() + digestFrequency.slice(1)} Digest`,
                  reportType: "broker_report",
                  frequency: digestFrequency,
                  ...(digestFrequency === "weekly" ? { dayOfWeek: parseInt(digestDay) } : {}),
                  ...(digestFrequency === "monthly" ? { dayOfMonth: parseInt(digestDayOfMonth) } : {}),
                  recipients: digestEmails,
                });
              }}
            >
              {createReport.isPending ? "Saving…" : brokerReport ? "Update Digest" : "Enable Digest"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
