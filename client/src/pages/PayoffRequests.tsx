import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  FileText,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  DollarSign,
  Eye,
  Copy,
  AlertTriangle,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageHelpButton } from "@/components/PageHelpButton";

type PayoffStatus = "pending" | "quoted" | "accepted" | "cancelled" | "completed";

const STATUS_CONFIG: Record<PayoffStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }> = {
  pending: { label: "Pending", variant: "secondary", icon: <Clock className="h-3 w-3" /> },
  quoted: { label: "Quoted", variant: "default", icon: <DollarSign className="h-3 w-3" /> },
  accepted: { label: "Accepted", variant: "default", icon: <CheckCircle2 className="h-3 w-3" /> },
  cancelled: { label: "Cancelled", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
  completed: { label: "Completed", variant: "outline", icon: <CheckCircle2 className="h-3 w-3" /> },
};

function fmt(val: string | null | undefined, decimals = 2) {
  if (!val) return "—";
  return `$${parseFloat(val).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

function fmtDate(val: Date | string | null | undefined) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// ── PDF generation (client-side HTML → print) ────────────────────────────────
function generatePayoffLetterHtml(data: {
  request: {
    id: number;
    status: string;
    requestedPayoffDate: Date | string;
    payoffAmount: string | null;
    principalBalance: string | null;
    accruedInterest: string | null;
    outstandingFees: string | null;
    perDiem: string | null;
    notes: string | null;
    createdAt: Date | string;
  };
  loan: {
    loanNumber: string;
    borrowerFirstName: string;
    borrowerLastName: string;
    borrowerEmail: string | null;
    interestRate: string;
    currentPrincipal: string;
  };
  tenant: { name: string } | null;
  settings: {
    wireBank: string | null;
    wireRoutingNumber: string | null;
    wireAccountNumber: string | null;
    wireAccountName: string | null;
    wireSwiftCode: string | null;
    wireReference: string | null;
    emailFromName: string | null;
    emailFromAddress: string | null;
  } | null;
}) {
  const { request, loan, tenant, settings } = data;
  const goodThrough = fmtDate(request.requestedPayoffDate);
  const perDiem = request.perDiem ? parseFloat(request.perDiem).toFixed(2) : "0.00";
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const wireSection = settings?.wireBank
    ? `
      <tr><td style="padding:4px 8px;font-weight:600;width:200px">Bank Name</td><td style="padding:4px 8px">${settings.wireBank}</td></tr>
      ${settings.wireAccountName ? `<tr><td style="padding:4px 8px;font-weight:600">Account Name</td><td style="padding:4px 8px">${settings.wireAccountName}</td></tr>` : ""}
      ${settings.wireRoutingNumber ? `<tr><td style="padding:4px 8px;font-weight:600">ABA Routing #</td><td style="padding:4px 8px">${settings.wireRoutingNumber}</td></tr>` : ""}
      ${settings.wireAccountNumber ? `<tr><td style="padding:4px 8px;font-weight:600">Account #</td><td style="padding:4px 8px">${settings.wireAccountNumber}</td></tr>` : ""}
      ${settings.wireSwiftCode ? `<tr><td style="padding:4px 8px;font-weight:600">SWIFT / BIC</td><td style="padding:4px 8px">${settings.wireSwiftCode}</td></tr>` : ""}
      ${settings.wireReference ? `<tr><td style="padding:4px 8px;font-weight:600">Reference / Memo</td><td style="padding:4px 8px">${settings.wireReference}</td></tr>` : ""}
    `
    : `<tr><td colspan="2" style="padding:4px 8px;color:#666">Wire instructions not configured. Please contact your servicer.</td></tr>`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Payoff Letter — ${loan.loanNumber}</title>
  <style>
    body { font-family: Georgia, serif; font-size: 13px; color: #1a1a1a; margin: 0; padding: 40px; max-width: 800px; margin: 0 auto; }
    h1 { font-size: 22px; margin-bottom: 4px; }
    h2 { font-size: 15px; font-weight: 600; margin: 24px 0 8px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; }
    .lender-name { font-size: 18px; font-weight: 700; color: #1e3a5f; }
    .meta { font-size: 11px; color: #555; text-align: right; }
    table.summary { width: 100%; border-collapse: collapse; }
    table.summary td { padding: 6px 8px; border-bottom: 1px solid #eee; }
    table.summary tr:last-child td { border-bottom: none; }
    .amount { font-size: 20px; font-weight: 700; color: #1e3a5f; }
    .notice { background: #fef9c3; border: 1px solid #fde047; padding: 12px 16px; border-radius: 6px; margin: 20px 0; font-size: 12px; }
    .footer { margin-top: 48px; font-size: 11px; color: #888; border-top: 1px solid #eee; padding-top: 12px; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="lender-name">${tenant?.name ?? "Private Lender"}</div>
      ${settings?.emailFromAddress ? `<div style="font-size:11px;color:#555">${settings.emailFromAddress}</div>` : ""}
    </div>
    <div class="meta">
      <div><strong>Date Issued:</strong> ${today}</div>
      <div><strong>Loan Number:</strong> ${loan.loanNumber}</div>
      <div><strong>Request #:</strong> ${request.id}</div>
    </div>
  </div>

  <div className="flex items-center justify-between gap-2">
    <h1>Payoff Statement</h1>
    <PageHelpButton />
  </div>
  <p style="color:#555;margin-top:4px">Prepared for: <strong>${loan.borrowerFirstName} ${loan.borrowerLastName}</strong>${loan.borrowerEmail ? ` &lt;${loan.borrowerEmail}&gt;` : ""}</p>

  <div class="notice">
    This payoff statement is valid through <strong>${goodThrough}</strong>. After this date, additional per-diem interest of <strong>$${perDiem}/day</strong> will accrue. A new payoff quote must be requested for any payoff received after the good-through date.
  </div>

  <h2>Payoff Summary</h2>
  <table class="summary">
    <tr><td style="width:220px;font-weight:600">Outstanding Principal</td><td>${fmt(request.principalBalance)}</td></tr>
    <tr><td style="font-weight:600">Accrued Interest</td><td>${fmt(request.accruedInterest)}</td></tr>
    <tr><td style="font-weight:600">Outstanding Fees</td><td>${fmt(request.outstandingFees)}</td></tr>
    <tr style="background:#f0f4ff"><td style="font-weight:700">Total Payoff Amount</td><td class="amount">${fmt(request.payoffAmount)}</td></tr>
    <tr><td style="font-weight:600">Per Diem (after ${goodThrough})</td><td>$${perDiem} / day</td></tr>
    <tr><td style="font-weight:600">Good-Through Date</td><td>${goodThrough}</td></tr>
    <tr><td style="font-weight:600">Interest Rate</td><td>${loan.interestRate}% per annum</td></tr>
  </table>

  ${request.notes ? `<h2>Servicer Notes</h2><p style="color:#444">${request.notes}</p>` : ""}

  <h2>Wire Instructions</h2>
  <table class="summary">${wireSection}</table>

  <p style="margin-top:16px;font-size:12px;color:#555">
    Please include the loan number <strong>${loan.loanNumber}</strong> in the wire reference field. Funds must be received by the good-through date to satisfy the payoff amount stated above.
  </p>

  <div class="footer">
    This document is a payoff statement only and does not constitute a release of lien. A formal release will be issued upon receipt and clearance of the full payoff amount. For questions, contact ${settings?.emailFromAddress ?? "your servicer"}.
  </div>
</body>
</html>`;
}

function downloadPayoffLetter(data: Parameters<typeof generatePayoffLetterHtml>[0]) {
  const html = generatePayoffLetterHtml(data);
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Payoff-Letter-${data.loan.loanNumber}-${data.request.id}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Status Update Dialog ──────────────────────────────────────────────────────
function StatusDialog({
  requestId,
  currentStatus,
  onClose,
}: {
  requestId: number;
  currentStatus: PayoffStatus;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState<PayoffStatus>(currentStatus);
  const [notes, setNotes] = useState("");

  const updateMutation = trpc.servicing.updatePayoffStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated");
      utils.servicing.listAllPayoffRequests.invalidate();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}><DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update Payoff Request Status</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <label className="text-sm font-medium">New Status</label>
            <Select value={status} onValueChange={(v) => setStatus(v as PayoffStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["pending", "quoted", "accepted", "cancelled", "completed"] as PayoffStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Notes (optional)</label>
            <Textarea
              placeholder="Add a note about this status change…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => updateMutation.mutate({ id: requestId, status, notes: notes || undefined })}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PayoffRequests() {
  const helpTemplate = useHelpTemplate('loans');
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PayoffStatus | "all">("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingStatus, setEditingStatus] = useState<PayoffStatus>("pending");
  const [detailId, setDetailId] = useState<number | null>(null);
  const utils = trpc.useUtils();
  const statusMutation = trpc.servicing.updatePayoffStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated");
      utils.servicing.listAllPayoffRequests.invalidate();
      detailQuery.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const detailQuery = trpc.servicing.getPayoffLetterData.useQuery(
    { id: detailId! },
    { enabled: detailId !== null }
  );
  const detailData = detailQuery.data;

  const { data, isLoading, refetch } = trpc.servicing.listAllPayoffRequests.useQuery({
    status: statusFilter === "all" ? undefined : statusFilter,
    search: search || undefined,
    limit: 100,
    offset: 0,
  });

  // Fetch payoff letter data for download
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const letterQuery = trpc.servicing.getPayoffLetterData.useQuery(
    { id: downloadingId! },
    { enabled: downloadingId !== null }
  );
  useEffect(() => {
    if (letterQuery.data && downloadingId !== null) {
      downloadPayoffLetter(letterQuery.data as Parameters<typeof generatePayoffLetterHtml>[0]);
      toast.success("Payoff letter downloaded");
      setDownloadingId(null);
    }
    if (letterQuery.error && downloadingId !== null) {
      toast.error(letterQuery.error.message);
      setDownloadingId(null);
    }
  }, [letterQuery.data, letterQuery.error]);

  const rows = data?.rows ?? [];

  const statusCounts = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            Payoff Requests
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage all borrower payoff requests across your portfolio
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(["pending", "quoted", "accepted", "cancelled", "completed"] as PayoffStatus[]).map((s) => (
          <Card
            key={s}
            className={`cursor-pointer transition-all ${statusFilter === s ? "ring-2 ring-primary" : ""}`}
            onClick={() => setStatusFilter(statusFilter === s ? "all" : s)}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="text-2xl font-bold">{statusCounts[s] ?? 0}</div>
              <div>
                <Badge variant={STATUS_CONFIG[s].variant} className="text-xs">
                  {STATUS_CONFIG[s].label}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by loan number or borrower…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as PayoffStatus | "all")}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {(["pending", "quoted", "accepted", "cancelled", "completed"] as PayoffStatus[]).map((s) => (
              <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {rows.length} request{rows.length !== 1 ? "s" : ""}
            {statusFilter !== "all" ? ` · ${STATUS_CONFIG[statusFilter].label}` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading…</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No payoff requests found</p>
              <p className="text-sm mt-1">Requests appear here when borrowers submit them from the Maturing Soon page.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan #</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Requested Payoff Date</TableHead>
                    <TableHead className="text-right">Payoff Amount</TableHead>
                    <TableHead className="text-right">Per Diem</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const cfg = STATUS_CONFIG[row.status as PayoffStatus] ?? STATUS_CONFIG.pending;
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-sm">{row.loanNumber ?? "—"}</TableCell>
                        <TableCell>
                          <div className="font-medium">{row.borrowerFirstName} {row.borrowerLastName}</div>
                          {row.borrowerEmail && (
                            <div className="text-xs text-muted-foreground">{row.borrowerEmail}</div>
                          )}
                        </TableCell>
                        <TableCell>{fmtDate(row.requestedPayoffDate)}</TableCell>
                        <TableCell className="text-right font-semibold">{fmt(row.payoffAmount)}</TableCell>
                        <TableCell className="text-right text-muted-foreground text-sm">
                          {row.perDiem ? `$${parseFloat(row.perDiem).toFixed(2)}/day` : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={cfg.variant} className="flex items-center gap-1 w-fit text-xs">
                            {cfg.icon}
                            {cfg.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">{fmtDate(row.createdAt)}</TableCell>
                        <TableCell className="text-right">
                          {(() => {
                            const daysUntil = row.requestedPayoffDate
                              ? Math.ceil((new Date(row.requestedPayoffDate).getTime() - Date.now()) / 86400000)
                              : null;
                            const isExpiringSoon = daysUntil !== null && daysUntil <= 3 && row.status !== "completed" && row.status !== "cancelled";
                            return isExpiringSoon ? (
                              <div className="flex items-center justify-end gap-1 mb-1">
                                <AlertTriangle className="h-3 w-3 text-destructive" />
                                <span className="text-xs text-destructive font-medium">
                                  {daysUntil <= 0 ? "Expired" : `${daysUntil} day${daysUntil === 1 ? "" : "s"} left — Expiring Soon`}
                                </span>
                              </div>
                            ) : null;
                          })()}
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDetailId(row.id)}
                              title="View Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDownloadingId(row.id)}
                              disabled={downloadingId === row.id}
                              title="Download Payoff Letter"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingId(row.id);
                                setEditingStatus(row.status as PayoffStatus);
                              }}
                            >
                              Update
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Status update dialog */}
      {editingId !== null && (
        <StatusDialog
          requestId={editingId}
          currentStatus={editingStatus}
          onClose={() => setEditingId(null)}
        />
      )}

      {/* Detail drawer */}
      <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Payoff Request Details
            </SheetTitle>
            <SheetDescription>
              Full breakdown of principal, interest, fees, per-diem, and wire instructions.
            </SheetDescription>
          </SheetHeader>
          {detailQuery.isLoading && (
            <div className="flex items-center justify-center py-12 text-muted-foreground">Loading…</div>
          )}
          {detailData && (() => {
            const req = detailData.request;
            const loan = detailData.loan;
            const settings = detailData.settings;
            const perDiemAmt = req.perDiem ? parseFloat(req.perDiem) : null;
            const goodThrough = req.requestedPayoffDate
              ? new Date(req.requestedPayoffDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
              : "—";
            const principal = req.principalBalance ? parseFloat(req.principalBalance) : null;
            const interest = req.accruedInterest ? parseFloat(req.accruedInterest) : null;
            const fees = req.outstandingFees ? parseFloat(req.outstandingFees) : null;
            const total = req.payoffAmount ? parseFloat(req.payoffAmount) : null;
            const fmtUSD = (v: number | null) =>
              v !== null ? v.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "—";
            return (
              <div className="mt-6 space-y-6">
                {/* Loan info */}
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Loan</p>
                  <p className="font-mono text-sm">{loan.loanNumber}</p>
                  <p className="text-sm">{loan.borrowerFirstName} {loan.borrowerLastName}</p>
                  {loan.borrowerEmail && <p className="text-xs text-muted-foreground">{loan.borrowerEmail}</p>}
                </div>
                {/* Per-diem & good-through */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Good-Through Date</p>
                    <p className="text-sm font-medium">{goodThrough}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Per Diem</p>
                    <p className="text-sm font-medium">{perDiemAmt !== null ? `${fmtUSD(perDiemAmt)}/day` : "—"}</p>
                  </div>
                </div>
                {/* Payoff breakdown */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Payoff Breakdown</p>
                  <div className="border rounded-md divide-y text-sm">
                    <div className="flex justify-between px-3 py-2">
                      <span className="text-muted-foreground">Outstanding Principal</span>
                      <span className="font-medium">{fmtUSD(principal)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-2">
                      <span className="text-muted-foreground">Accrued Interest</span>
                      <span className="font-medium">{fmtUSD(interest)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-2">
                      <span className="text-muted-foreground">Outstanding Fees</span>
                      <span className="font-medium">{fmtUSD(fees)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 bg-muted/40 font-semibold">
                      <span>Total Payoff Amount</span>
                      <span className="text-primary">{fmtUSD(total)}</span>
                    </div>
                  </div>
                </div>
                {/* Wire instructions */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Wire Instructions</p>
                    {settings?.wireBank && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => {
                          const lines = [
                            settings.wireBank ? `Bank: ${settings.wireBank}` : "",
                            settings.wireAccountName ? `Account Name: ${settings.wireAccountName}` : "",
                            settings.wireRoutingNumber ? `ABA Routing #: ${settings.wireRoutingNumber}` : "",
                            settings.wireAccountNumber ? `Account #: ${settings.wireAccountNumber}` : "",
                            settings.wireSwiftCode ? `SWIFT/BIC: ${settings.wireSwiftCode}` : "",
                            settings.wireReference ? `Reference: ${settings.wireReference}` : "",
                          ].filter(Boolean).join("\n");
                          navigator.clipboard.writeText(lines).then(() => {
                            toast.success("Wire instructions copied to clipboard");
                          }).catch(() => {
                            toast.error("Failed to copy");
                          });
                        }}
                      >
                        <Copy className="h-3 w-3" />
                        Copy Wire Instructions
                      </Button>
                    )}
                  </div>
                  {settings?.wireBank ? (
                    <div className="border rounded-md divide-y text-sm">
                      <div className="flex justify-between px-3 py-2">
                        <span className="text-muted-foreground">Bank Name</span>
                        <span className="font-medium">{settings.wireBank}</span>
                      </div>
                      {settings.wireAccountName && (
                        <div className="flex justify-between px-3 py-2">
                          <span className="text-muted-foreground">Account Name</span>
                          <span className="font-medium">{settings.wireAccountName}</span>
                        </div>
                      )}
                      {settings.wireRoutingNumber && (
                        <div className="flex justify-between px-3 py-2">
                          <span className="text-muted-foreground">ABA Routing #</span>
                          <span className="font-mono">{settings.wireRoutingNumber}</span>
                        </div>
                      )}
                      {settings.wireAccountNumber && (
                        <div className="flex justify-between px-3 py-2">
                          <span className="text-muted-foreground">Account #</span>
                          <span className="font-mono">{settings.wireAccountNumber}</span>
                        </div>
                      )}
                      {settings.wireSwiftCode && (
                        <div className="flex justify-between px-3 py-2">
                          <span className="text-muted-foreground">SWIFT / BIC</span>
                          <span className="font-mono">{settings.wireSwiftCode}</span>
                        </div>
                      )}
                      {settings.wireReference && (
                        <div className="flex justify-between px-3 py-2">
                          <span className="text-muted-foreground">Reference / Memo</span>
                          <span className="font-medium">{settings.wireReference}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Wire instructions not configured. Set them in Tenant Settings.</p>
                  )}
                </div>
                {/* Status-change shortcut */}
                {req.status !== "completed" && req.status !== "cancelled" && (
                  <div className="pt-2 border-t">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Quick Actions</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      disabled={statusMutation.isPending}
                      onClick={() => {
                        statusMutation.mutate({ id: req.id, status: "completed", notes: "Marked as completed from detail drawer" });
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      Mark as Completed
                    </Button>
                  </div>
                )}
                {/* Letter URL */}
                {req.letterUrl && (
                  <div className="pt-2">
                    <a
                      href={req.letterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary underline"
                    >
                      View Payoff Letter PDF ↗
                    </a>
                  </div>
                )}
              </div>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}
