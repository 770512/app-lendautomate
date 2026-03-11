import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  FileText, Search, CheckCircle2, Clock, XCircle, AlertTriangle,
  FileCheck, FileX, FileQuestion, Download, Eye, RefreshCw,
  Filter, ChevronLeft, ChevronRight,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { useLocation } from "wouter";
import { toast } from "sonner";

type DocStatus = "required" | "pending" | "received" | "approved" | "rejected" | "waived" | "all";

const STATUS_CONFIG: Record<string, { label: string; badge: string; icon: React.ElementType; iconColor: string }> = {
  required: { label: "Required", badge: "bg-slate-100 text-slate-700 border-slate-200", icon: FileQuestion, iconColor: "text-slate-500" },
  pending:  { label: "Pending",  badge: "bg-yellow-100 text-yellow-700 border-yellow-200", icon: Clock, iconColor: "text-yellow-500" },
  received: { label: "Received", badge: "bg-blue-100 text-blue-700 border-blue-200", icon: FileText, iconColor: "text-blue-500" },
  approved: { label: "Approved", badge: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: FileCheck, iconColor: "text-emerald-500" },
  rejected: { label: "Rejected", badge: "bg-red-100 text-red-700 border-red-200", icon: FileX, iconColor: "text-red-500" },
  waived:   { label: "Waived",   badge: "bg-purple-100 text-purple-700 border-purple-200", icon: CheckCircle2, iconColor: "text-purple-500" },
};

const CATEGORY_LABELS: Record<string, string> = {
  borrower:   "Borrower",
  property:   "Property",
  legal:      "Legal",
  financial:  "Financial",
  compliance: "Compliance",
};

const PAGE_SIZE = 25;

export default function Documents() {
  const helpTemplate = useHelpTemplate('default');
  const [, navigate] = useLocation();
  const [statusFilter, setStatusFilter] = useState<DocStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);

  // Update action dialog
  const [updateDialog, setUpdateDialog] = useState<{
    open: boolean;
    docId: number;
    docName: string;
    currentStatus: string;
    newStatus: DocStatus | "";
    rejectionReason: string;
    notes: string;
  }>({ open: false, docId: 0, docName: "", currentStatus: "", newStatus: "", rejectionReason: "", notes: "" });

  const utils = trpc.useUtils();

  // Debounce search
  const handleSearchChange = (val: string) => {
    setSearch(val);
    clearTimeout((window as any).__docSearchTimer);
    (window as any).__docSearchTimer = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(0);
    }, 400);
  };

  const { data: statsData, isLoading: statsLoading } = trpc.dashboard.getDocumentStats.useQuery();

  const { data, isLoading, isFetching } = trpc.dashboard.listAllDocuments.useQuery({
    status: statusFilter,
    category: categoryFilter === "all" ? undefined : categoryFilter,
    search: debouncedSearch || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const updateStatusMutation = trpc.dashboard.updateDocumentStatus.useMutation({
    onSuccess: () => {
      toast.success("Document status updated");
      utils.dashboard.listAllDocuments.invalidate();
      utils.dashboard.getDocumentStats.invalidate();
      setUpdateDialog(d => ({ ...d, open: false }));
    },
    onError: (err) => toast.error(err.message),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const kpiCards = useMemo(() => [
    { label: "Total Docs", value: statsData?.total ?? 0, icon: FileText, color: "text-slate-600", bg: "bg-slate-50" },
    { label: "Required", value: statsData?.required ?? 0, icon: FileQuestion, color: "text-slate-500", bg: "bg-slate-50" },
    { label: "Pending Review", value: (statsData?.pending ?? 0) + (statsData?.received ?? 0), icon: Clock, color: "text-yellow-600", bg: "bg-yellow-50" },
    { label: "Approved", value: statsData?.approved ?? 0, icon: FileCheck, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Rejected", value: statsData?.rejected ?? 0, icon: FileX, color: "text-red-600", bg: "bg-red-50" },
    { label: "Waived", value: statsData?.waived ?? 0, icon: CheckCircle2, color: "text-purple-600", bg: "bg-purple-50" },
  ], [statsData]);

  function openUpdateDialog(doc: typeof items[0]) {
    setUpdateDialog({
      open: true,
      docId: doc.id,
      docName: doc.name,
      currentStatus: doc.status,
      newStatus: doc.status as DocStatus,
      rejectionReason: doc.rejectionReason ?? "",
      notes: doc.notes ?? "",
    });
  }

  function handleStatusUpdate() {
    if (!updateDialog.newStatus) return;
    updateStatusMutation.mutate({
      id: updateDialog.docId,
      status: updateDialog.newStatus as any,
      rejectionReason: updateDialog.rejectionReason || undefined,
      notes: updateDialog.notes || undefined,
    });
  }

  return (
    <div className="space-y-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Document Tracker</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Track and manage document status across all deals
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <Button variant="outline" size="sm" onClick={() => utils.dashboard.listAllDocuments.invalidate()} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Scorecards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((kpi) => (
          <Card
            key={kpi.label}
            className={`border shadow-sm cursor-pointer transition-shadow hover:shadow-md ${
              statusFilter === kpi.label.toLowerCase().replace(" ", "_") ? "ring-2 ring-primary" : ""
            }`}
            onClick={() => {
              const map: Record<string, DocStatus> = {
                "Total Docs": "all",
                "Required": "required",
                "Pending Review": "pending",
                "Approved": "approved",
                "Rejected": "rejected",
                "Waived": "waived",
              };
              const s = map[kpi.label];
              if (s) { setStatusFilter(s); setPage(0); }
            }}
          >
            <CardContent className="p-4">
              <div className={`w-8 h-8 rounded-lg ${kpi.bg} flex items-center justify-center mb-2`}>
                <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              {statsLoading ? (
                <Skeleton className="w-10 h-6 rounded mb-1" />
              ) : (
                <p className="text-xl font-bold text-foreground">{kpi.value}</p>
              )}
              <p className="text-xs text-muted-foreground">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="border shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by document name or type..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v as DocStatus); setPage(0); }}>
              <SelectTrigger className="w-36 h-9 text-sm">
                <Filter className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="required">Required</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="received">Received</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="waived">Waived</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setPage(0); }}>
              <SelectTrigger className="w-36 h-9 text-sm">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(statusFilter !== "all" || categoryFilter !== "all" || search) && (
              <Button variant="ghost" size="sm" className="text-xs h-9" onClick={() => {
                setStatusFilter("all");
                setCategoryFilter("all");
                setSearch("");
                setDebouncedSearch("");
                setPage(0);
              }}>
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Document Table */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Documents
              {!isLoading && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {total} result{total !== 1 ? "s" : ""}
                </span>
              )}
            </CardTitle>
            {isFetching && !isLoading && (
              <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin" />
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="divide-y">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="px-4 py-3 flex items-center gap-4">
                  <Skeleton className="w-8 h-8 rounded flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="w-48 h-3.5 rounded" />
                    <Skeleton className="w-32 h-3 rounded" />
                  </div>
                  <Skeleton className="w-20 h-5 rounded" />
                  <Skeleton className="w-20 h-5 rounded" />
                  <Skeleton className="w-16 h-7 rounded" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No documents found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {statusFilter !== "all" || categoryFilter !== "all" || search
                  ? "Try adjusting your filters"
                  : "Documents will appear here as deals are created"}
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {items.map((doc) => {
                const cfg = STATUS_CONFIG[doc.status] ?? STATUS_CONFIG.required;
                const StatusIcon = cfg.icon;
                const isExpired = doc.expiresAt && new Date(doc.expiresAt) < new Date();
                return (
                  <div key={doc.id} className="px-4 py-3 flex items-center gap-3 hover:bg-muted/30 transition-colors">
                    {/* Status Icon */}
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <StatusIcon className={`w-4 h-4 ${cfg.iconColor}`} />
                    </div>

                    {/* Doc Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate max-w-[200px]">{doc.name}</p>
                        {doc.isRequired && (
                          <span className="text-xs text-red-500 font-medium flex-shrink-0">Required</span>
                        )}
                        {isExpired && (
                          <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded flex-shrink-0 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Expired
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <p className="text-xs text-muted-foreground">{doc.documentType.replace(/_/g, " ")}</p>
                        {doc.category && (
                          <span className="text-xs text-muted-foreground/70">
                            · {CATEGORY_LABELS[doc.category] ?? doc.category}
                          </span>
                        )}
                        {doc.borrowerName && (
                          <span className="text-xs text-muted-foreground/70">
                            · {doc.borrowerName}
                          </span>
                        )}
                        {doc.dealLoanNumber && (
                          <button
                            onClick={() => navigate(`/deals/${doc.dealId}`)}
                            className="text-xs text-primary hover:underline font-mono"
                          >
                            {doc.dealLoanNumber}
                          </button>
                        )}
                      </div>
                      {doc.rejectionReason && doc.status === "rejected" && (
                        <p className="text-xs text-red-600 mt-0.5 truncate max-w-xs">
                          Reason: {doc.rejectionReason}
                        </p>
                      )}
                    </div>

                    {/* Deal Stage Badge */}
                    {doc.dealStage && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 flex-shrink-0 hidden sm:inline-flex">
                        {doc.dealStage.replace(/_/g, " ")}
                      </span>
                    )}

                    {/* Status Badge */}
                    <Badge className={`text-xs border flex-shrink-0 ${cfg.badge}`} variant="outline">
                      {cfg.label}
                    </Badge>

                    {/* File Download */}
                    {doc.fileUrl && (
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded hover:bg-muted transition-colors flex-shrink-0"
                        title="Download file"
                      >
                        <Download className="w-3.5 h-3.5 text-muted-foreground" />
                      </a>
                    )}

                    {/* View Deal */}
                    {doc.dealId && (
                      <button
                        onClick={() => navigate(`/deals/${doc.dealId}`)}
                        className="p-1.5 rounded hover:bg-muted transition-colors flex-shrink-0"
                        title="View deal"
                      >
                        <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                    )}

                    {/* Update Status */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs h-7 px-2 flex-shrink-0"
                      onClick={() => openUpdateDialog(doc)}
                    >
                      Update
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={page === 0}
                  onClick={() => setPage(p => p - 1)}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="text-xs text-muted-foreground px-2">
                  {page + 1} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage(p => p + 1)}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Update Status Dialog */}
      <Dialog open={updateDialog.open} onOpenChange={(open) => setUpdateDialog(d => ({ ...d, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              Update Document Status
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">{updateDialog.docName}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Current status:{" "}
                <span className={`font-medium ${STATUS_CONFIG[updateDialog.currentStatus]?.iconColor ?? ""}`}>
                  {STATUS_CONFIG[updateDialog.currentStatus]?.label ?? updateDialog.currentStatus}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">New Status</Label>
              <Select
                value={updateDialog.newStatus}
                onValueChange={(v) => setUpdateDialog(d => ({ ...d, newStatus: v as DocStatus }))}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="required">Required</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="received">Received</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="waived">Waived</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {updateDialog.newStatus === "rejected" && (
              <div className="space-y-1.5">
                <Label className="text-sm">Rejection Reason</Label>
                <Textarea
                  placeholder="Explain why this document was rejected..."
                  value={updateDialog.rejectionReason}
                  onChange={(e) => setUpdateDialog(d => ({ ...d, rejectionReason: e.target.value }))}
                  className="text-sm resize-none"
                  rows={3}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-sm">Notes (optional)</Label>
              <Textarea
                placeholder="Add any notes about this document..."
                value={updateDialog.notes}
                onChange={(e) => setUpdateDialog(d => ({ ...d, notes: e.target.value }))}
                className="text-sm resize-none"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setUpdateDialog(d => ({ ...d, open: false }))}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleStatusUpdate}
              disabled={!updateDialog.newStatus || updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? "Saving..." : "Update Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
