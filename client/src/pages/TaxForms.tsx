import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import {
  FileText,
  Download,
  CheckCircle,
  RefreshCw,
  Trash2,
  Plus,
  Printer,
  AlertTriangle,
  Send,
  GitBranch,
  ArrowRight,
  Clock,
  XCircle,
  CheckCheck,
  Inbox,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { useLocation } from 'wouter';

// ─── Types ────────────────────────────────────────────────────────────────────
type TaxForm = {
  id: number;
  loanId: number;
  taxYear: number;
  formType: string;
  borrowerName: string;
  lenderName: string;
  status: string;
  mortgageInterestReceived?: string | null;
  outstandingPrincipal?: string | null;
  originationDate?: string | null;
  pointsPaid?: string | null;
  mortgageInsurancePremiums?: string | null;
  propertyAddress?: string | null;
  interestIncome?: string | null;
  federalIncomeTaxWithheld?: string | null;
  totalInterestPaid?: string | null;
  totalPrincipalPaid?: string | null;
  paymentCount?: number | null;
  lenderTin?: string | null;
  borrowerTin?: string | null;
  correctedFormId?: number | null;
  correctionReason?: string | null;
  exportedAt?: Date | null;
  createdAt: Date;
  filedAt?: Date | null;
};

// ─── FIRE Submission Status Badge ────────────────────────────────────────────
function FireStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
    pending:      { label: "Pending",      className: "bg-yellow-100 text-yellow-800 border-yellow-200",  icon: <Clock className="h-3 w-3" /> },
    accepted:     { label: "Accepted",     className: "bg-green-100 text-green-800 border-green-200",    icon: <CheckCircle className="h-3 w-3" /> },
    rejected:     { label: "Rejected",     className: "bg-red-100 text-red-800 border-red-200",          icon: <XCircle className="h-3 w-3" /> },
    acknowledged: { label: "Acknowledged", className: "bg-blue-100 text-blue-800 border-blue-200",      icon: <CheckCheck className="h-3 w-3" /> },
  };
  const cfg = map[status] ?? { label: status, className: "bg-gray-100 text-gray-700 border-gray-200", icon: null };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${cfg.className}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

// ─── Update Status Dialog ─────────────────────────────────────────────────────
function UpdateFireStatusDialog({
  submission,
  onClose,
  onSuccess,
}: {
  submission: { id: number; status: string; formType: string; taxYear: number; filename: string } | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [newStatus, setNewStatus] = useState<"accepted" | "rejected" | "acknowledged">("accepted");
  const [confirmationNumber, setConfirmationNumber] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [notes, setNotes] = useState("");

  const updateStatus = trpc.fireSubmissions.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Submission status updated");
      onSuccess();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  if (!submission) return null;

  return (
    <Dialog open={!!submission} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update FIRE Submission Status</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2 text-sm">
          <div className="p-3 bg-muted rounded space-y-1">
            <div><span className="text-muted-foreground">File:</span> <span className="font-mono text-xs">{submission.filename}</span></div>
            <div><span className="text-muted-foreground">Form:</span> {submission.formType} — {submission.taxYear}</div>
            <div><span className="text-muted-foreground">Current Status:</span> <FireStatusBadge status={submission.status} /></div>
          </div>
          <div>
            <Label className="text-xs">New Status</Label>
            <Select value={newStatus} onValueChange={(v) => setNewStatus(v as any)}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="accepted">Accepted by IRS</SelectItem>
                <SelectItem value="rejected">Rejected by IRS</SelectItem>
                <SelectItem value="acknowledged">Acknowledged (no action needed)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {newStatus === "accepted" && (
            <div>
              <Label className="text-xs">IRS Confirmation Number <span className="text-red-500">*</span></Label>
              <Input
                className="mt-1 font-mono"
                placeholder="e.g. 0123456789"
                maxLength={50}
                value={confirmationNumber}
                onChange={(e) => setConfirmationNumber(e.target.value)}
              />
            </div>
          )}
          {newStatus === "rejected" && (
            <div>
              <Label className="text-xs">Rejection Reason <span className="text-red-500">*</span></Label>
              <Textarea
                className="mt-1 text-xs"
                placeholder="Describe the IRS rejection reason…"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
            </div>
          )}
          <div>
            <Label className="text-xs">Internal Notes (optional)</Label>
            <Textarea
              className="mt-1 text-xs"
              placeholder="Any follow-up notes…"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => updateStatus.mutate({
              id: submission.id,
              status: newStatus,
              confirmationNumber: newStatus === "accepted" ? confirmationNumber : undefined,
              rejectionReason:    newStatus === "rejected" ? rejectionReason : undefined,
              notes: notes || undefined,
            })}
            disabled={updateStatus.isPending}
          >
            {updateStatus.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : null}
            Update Status
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── IRS FIRE Export Dialog ──────────────────────────────────────────────────
// IRS correction reason templates
const CORRECTION_REASON_TEMPLATES = [
  { label: "Select a template (optional)…", value: "" },
  { label: "Incorrect TIN", value: "Incorrect taxpayer identification number (TIN) was reported on the original form. Corrected TIN is now reflected." },
  { label: "Wrong interest amount", value: "The interest amount reported was incorrect due to a payment reversal or data entry error. Corrected amount reflects actual payments received." },
  { label: "Wrong property address", value: "The property address reported on the original form was incorrect. The correct address is now reflected." },
  { label: "Wrong outstanding principal", value: "The outstanding principal balance reported was incorrect. The correct balance as of January 1 of the tax year is now reflected." },
  { label: "Wrong origination date", value: "The mortgage origination date reported was incorrect. The correct date is now reflected." },
  { label: "Wrong borrower name", value: "The borrower name reported was incorrect due to a data entry error. The correct name is now reflected." },
  { label: "Duplicate form filed", value: "A duplicate form was filed in error. This correction voids the duplicate and reflects the correct amounts." },
  { label: "Payment reversal after filing", value: "A payment reversal occurred after the original form was filed, reducing the total interest paid. Corrected amounts reflect the net interest received." },
];

function IRSExportDialog({ open, onClose, defaultYear }: { open: boolean; onClose: () => void; defaultYear: number }) {
  const [formType, setFormType] = useState<"1098" | "1099-INT">("1098");
  const [taxYear, setTaxYear] = useState(String(defaultYear));
  const [transmitterTin, setTransmitterTin] = useState("");
  const [transmitterName, setTransmitterName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [isTest, setIsTest] = useState(true);
  // Post-export bulk mark-filed state
  const [exportResult, setExportResult] = useState<{ formIds: number[]; formCount: number; filename: string; isTest: boolean } | null>(null);
  const [markFiledDone, setMarkFiledDone] = useState(false);

  const utils = trpc.useUtils();

  const batchMarkFiled = trpc.taxForms.batchMarkFiled.useMutation({
    onSuccess: (result) => {
      setMarkFiledDone(true);
      toast.success(`${result.updated} form${result.updated !== 1 ? "s" : ""} marked as filed${result.skipped > 0 ? ` (${result.skipped} already filed)` : ""}`);
      utils.taxForms.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const exportMutation = trpc.taxForms.exportToIRS.useMutation({
    onSuccess: (result) => {
      // Trigger browser download
      const blob = new Blob([result.content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.recordCount} records (${result.isTest ? "TEST" : "PRODUCTION"} file)`);
      // Show post-export bulk mark-filed prompt
      setExportResult({ formIds: result.formIds, formCount: result.formCount, filename: result.filename, isTest: result.isTest });
    },
    onError: (e) => toast.error(e.message),
  });

  const handleExport = () => {
    if (!transmitterTin || transmitterTin.replace(/[^0-9]/g, "").length !== 9) {
      toast.error("Transmitter TIN must be exactly 9 digits");
      return;
    }
    if (!transmitterName.trim()) {
      toast.error("Transmitter name is required");
      return;
    }
    exportMutation.mutate({
      taxYear: parseInt(taxYear),
      formType,
      transmitterTin: transmitterTin.replace(/[^0-9]/g, ""),
      transmitterName,
      contactName: contactName || undefined,
      contactPhone: contactPhone || undefined,
      contactEmail: contactEmail || undefined,
      isTest,
    });
  };

  const handleClose = () => {
    setExportResult(null);
    setMarkFiledDone(false);
    onClose();
  };

  // ── Post-export: Bulk Mark Filed prompt ──────────────────────────────────────
  if (exportResult) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              FIRE File Generated
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 bg-green-50 border border-green-200 rounded text-xs text-green-800">
              <p className="font-semibold mb-1">File downloaded: <span className="font-mono">{exportResult.filename}</span></p>
              <p>{exportResult.formCount} form{exportResult.formCount !== 1 ? "s" : ""} included &mdash; {exportResult.isTest ? "TEST submission" : "PRODUCTION submission"}.</p>
            </div>
            {!markFiledDone ? (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded space-y-3">
                <p className="text-sm font-semibold text-blue-900">Mark all exported forms as Filed?</p>
                <p className="text-xs text-blue-700">
                  Once you have successfully submitted this file to the IRS FIRE system, mark all {exportResult.formCount} exported form{exportResult.formCount !== 1 ? "s" : ""} as <strong>Filed</strong> in one click. This updates their status and records the filed date.
                </p>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" size="sm" onClick={handleClose}>Skip for Now</Button>
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => batchMarkFiled.mutate({ ids: exportResult.formIds })}
                    disabled={batchMarkFiled.isPending}
                    data-testid="bulk-mark-filed-btn"
                  >
                    {batchMarkFiled.isPending ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
                    Mark {exportResult.formCount} Form{exportResult.formCount !== 1 ? "s" : ""} as Filed
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-green-50 border border-green-200 rounded text-xs text-green-800 flex items-center gap-2">
                <CheckCheck className="h-4 w-4" />
                All exported forms have been marked as filed.
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleClose}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-4 w-4 text-blue-600" />
            Export to IRS FIRE (Publication 1220)
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
            <strong>Test mode is ON by default.</strong> The generated .txt file should be submitted to the IRS FIRE Test System before production filing.
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Form Type</Label>
              <Select value={formType} onValueChange={(v) => setFormType(v as "1098" | "1099-INT")}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1098">Form 1098</SelectItem>
                  <SelectItem value="1099-INT">Form 1099-INT</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tax Year</Label>
              <Select value={taxYear} onValueChange={setTaxYear}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2025, 2024, 2023, 2022].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Transmitter TIN (9 digits, no dashes) *</Label>
            <Input className="mt-1" placeholder="123456789" maxLength={9} value={transmitterTin} onChange={(e) => setTransmitterTin(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Transmitter Name *</Label>
            <Input className="mt-1" placeholder="Your Company LLC" maxLength={80} value={transmitterName} onChange={(e) => setTransmitterName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Contact Name</Label>
              <Input className="mt-1" placeholder="Jane Smith" maxLength={40} value={contactName} onChange={(e) => setContactName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Contact Phone</Label>
              <Input className="mt-1" placeholder="5551234567" maxLength={15} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Contact Email</Label>
            <Input className="mt-1" placeholder="tax@yourcompany.com" maxLength={50} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="isTestFire" checked={isTest} onChange={(e) => setIsTest(e.target.checked)} className="h-4 w-4" />
            <Label htmlFor="isTestFire" className="text-xs cursor-pointer">Test submission (recommended — submit to FIRE Test System first)</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button onClick={handleExport} disabled={exportMutation.isPending}>
            {exportMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Generate FIRE File
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Correction Dialog ────────────────────────────────────────────────────────
function CorrectionDialog({ form, onClose, onSuccess }: { form: TaxForm | null; onClose: () => void; onSuccess: () => void }) {
  const [reason, setReason] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [correctedId, setCorrectedId] = useState<number | null>(null);

  const diffQuery = trpc.taxForms.getCorrectionDiff.useQuery(
    { correctedFormId: correctedId! },
    { enabled: !!correctedId }
  );

  const correctMutation = trpc.taxForms.correct.useMutation({
    onSuccess: (result) => {
      setCorrectedId(result.id);
      setShowDiff(true);
      onSuccess();
      toast.success("Correction form created successfully");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!form) return null;

  const handleCorrect = () => {
    if (reason.trim().length < 10) {
      toast.error("Please provide a correction reason (min 10 characters)");
      return;
    }
    correctMutation.mutate({ originalFormId: form.id, correctionReason: reason });
  };

  const handleClose = () => {
    setReason("");
    setSelectedTemplate("");
    setShowDiff(false);
    setCorrectedId(null);
    onClose();
  };

  const fieldLabel: Record<string, string> = {
    mortgageInterestReceived: "Box 1 — Mortgage Interest",
    outstandingPrincipal: "Box 2 — Outstanding Principal",
    originationDate: "Box 3 — Origination Date",
    pointsPaid: "Box 6 — Points Paid",
    interestIncome: "Box 1 — Interest Income",
    federalIncomeTaxWithheld: "Box 4 — Federal Tax Withheld",
    totalInterestPaid: "Total Interest Paid",
    totalPrincipalPaid: "Total Principal Paid",
    paymentCount: "Payment Count",
    borrowerName: "Borrower Name",
    borrowerTin: "Borrower TIN",
    lenderName: "Lender Name",
    lenderTin: "Lender TIN",
    borrowerAddress: "Borrower Address",
    lenderAddress: "Lender Address",
    propertyAddress: "Property Address",
  };

  return (
    <Dialog open={!!form} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-orange-600" />
            Correct Form {form.formType} — {form.taxYear}
          </DialogTitle>
        </DialogHeader>
        {!showDiff ? (
          <div className="space-y-4 py-2">
            <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
              A corrected form will be created with re-computed amounts from current payment history.
              The original form (ID #{form.id}) will be marked as <strong>Corrected</strong>.
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-muted-foreground">Loan ID:</span> {form.loanId}</div>
              <div><span className="text-muted-foreground">Form Type:</span> {form.formType}</div>
              <div><span className="text-muted-foreground">Tax Year:</span> {form.taxYear}</div>
              <div><span className="text-muted-foreground">Filed Interest:</span> ${parseFloat(form.mortgageInterestReceived ?? form.interestIncome ?? "0").toFixed(2)}</div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Reason for Correction *</Label>
              <Select
                value={selectedTemplate}
                onValueChange={(v) => {
                  setSelectedTemplate(v);
                  if (v) setReason(v);
                }}
              >
                <SelectTrigger className="text-xs h-8">
                  <SelectValue placeholder="Select a template (optional)…" />
                </SelectTrigger>
                <SelectContent>
                  {CORRECTION_REASON_TEMPLATES.map((t) => (
                    <SelectItem key={t.value || "__empty"} value={t.value || "__empty"} disabled={!t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Textarea
                className="mt-1 text-xs"
                placeholder="e.g., Payment reversal on 2025-03-15 reduced total interest paid by $450.00"
                value={reason}
                onChange={(e) => { setReason(e.target.value); setSelectedTemplate(""); }}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">{reason.length} / 10 minimum characters</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="p-3 bg-green-50 border border-green-200 rounded text-xs text-green-800">
              Correction created (Form ID #{correctedId}). Review the changes below before filing.
            </div>
            {diffQuery.isLoading ? (
              <div className="text-sm text-muted-foreground">Loading diff...</div>
            ) : diffQuery.data && diffQuery.data.diff.length > 0 ? (
              <div>
                <p className="text-sm font-semibold mb-2">Changed Fields:</p>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted">
                      <th className="text-left p-2 border">Field</th>
                      <th className="text-left p-2 border text-red-600">Original (Filed)</th>
                      <th className="text-left p-2 border text-green-600">Corrected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffQuery.data.diff.map((d) => (
                      <tr key={d.field}>
                        <td className="p-2 border font-medium">{fieldLabel[d.field] ?? d.field}</td>
                        <td className="p-2 border text-red-700 line-through">{d.original ?? "—"}</td>
                        <td className="p-2 border text-green-700 font-semibold">
                          <span className="flex items-center gap-1"><ArrowRight className="h-3 w-3" />{d.corrected ?? "—"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No field changes detected — amounts are identical to the original.</p>
            )}
            {diffQuery.data?.correctionReason && (
              <p className="text-xs text-muted-foreground"><strong>Reason:</strong> {diffQuery.data.correctionReason}</p>
            )}
          </div>
        )}
        <DialogFooter>
          {!showDiff ? (
            <>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleCorrect} disabled={correctMutation.isPending} className="bg-orange-600 hover:bg-orange-700">
                {correctMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <GitBranch className="h-4 w-4 mr-2" />}
                Create Correction
              </Button>
            </>
          ) : (
            <Button onClick={handleClose}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    draft:     { label: "Draft",     variant: "secondary" },
    ready:     { label: "Ready",     variant: "default" },
    filed:     { label: "Filed",     variant: "outline" },
    corrected: { label: "Corrected", variant: "destructive" },
  };
  const cfg = map[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

// ─── Printable 1098 Preview ───────────────────────────────────────────────────
function Form1098Preview({ form }: { form: TaxForm }) {
  return (
    <div className="font-mono text-xs border border-gray-400 p-4 bg-white text-black" style={{ width: "680px" }}><div className="text-center font-bold text-sm mb-2 border-b pb-2">
        FORM 1098 — Mortgage Interest Statement — Tax Year {form.taxYear}
      </div>
      <div className="grid grid-cols-2 gap-4 mb-3">
        <div>
          <div className="font-bold">LENDER / RECIPIENT</div>
          <div>{form.lenderName}</div>
          <div className="text-gray-500 text-[10px]">TIN: {form.lenderName ? "On file" : "—"}</div>
        </div>
        <div>
          <div className="font-bold">BORROWER / PAYER</div>
          <div>{form.borrowerName}</div>
        </div>
      </div>
      <table className="w-full border-collapse border border-gray-400 text-[11px]">
        <tbody>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100 w-8">1</td>
            <td className="border border-gray-400 p-1">Mortgage interest received from payer(s)/borrower(s)</td>
            <td className="border border-gray-400 p-1 text-right font-bold">${form.mortgageInterestReceived ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">2</td>
            <td className="border border-gray-400 p-1">Outstanding mortgage principal</td>
            <td className="border border-gray-400 p-1 text-right">${form.outstandingPrincipal ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">3</td>
            <td className="border border-gray-400 p-1">Mortgage origination date</td>
            <td className="border border-gray-400 p-1 text-right">{form.originationDate ?? "—"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">4</td>
            <td className="border border-gray-400 p-1">Refund of overpaid interest</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">5</td>
            <td className="border border-gray-400 p-1">Mortgage insurance premiums</td>
            <td className="border border-gray-400 p-1 text-right">${form.mortgageInsurancePremiums ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">6</td>
            <td className="border border-gray-400 p-1">Points paid on purchase of principal residence</td>
            <td className="border border-gray-400 p-1 text-right">${form.pointsPaid ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">8</td>
            <td className="border border-gray-400 p-1">Address of property securing mortgage</td>
            <td className="border border-gray-400 p-1 text-right">{form.propertyAddress ?? "—"}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-2 text-[10px] text-gray-500 text-center">
        This is an important tax document. Copy A — For Internal Revenue Service Center.
        {form.status === "filed" && <span className="ml-2 text-green-700 font-bold">✓ FILED</span>}
      </div>
    </div>
  );
}

// ─── Printable 1099-INT Preview ───────────────────────────────────────────────
function Form1099Preview({ form }: { form: TaxForm }) {
  return (
    <div className="font-mono text-xs border border-gray-400 p-4 bg-white text-black" style={{ width: "680px" }}>
      <div className="text-center font-bold text-sm mb-2 border-b pb-2">
        FORM 1099-INT — Interest Income — Tax Year {form.taxYear}
      </div>
      <div className="grid grid-cols-2 gap-4 mb-3">
        <div>
          <div className="font-bold">PAYER (LENDER)</div>
          <div>{form.lenderName}</div>
        </div>
        <div>
          <div className="font-bold">RECIPIENT (BORROWER)</div>
          <div>{form.borrowerName}</div>
        </div>
      </div>
      <table className="w-full border-collapse border border-gray-400 text-[11px]">
        <tbody>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100 w-8">1</td>
            <td className="border border-gray-400 p-1">Interest income</td>
            <td className="border border-gray-400 p-1 text-right font-bold">${form.interestIncome ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">2</td>
            <td className="border border-gray-400 p-1">Early withdrawal penalty</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">3</td>
            <td className="border border-gray-400 p-1">Interest on U.S. Savings Bonds and Treasury obligations</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">4</td>
            <td className="border border-gray-400 p-1">Federal income tax withheld</td>
            <td className="border border-gray-400 p-1 text-right">${form.federalIncomeTaxWithheld ?? "0.00"}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-2 text-[10px] text-gray-500 text-center">
        This is an important tax document. Copy A — For Internal Revenue Service Center.
        {form.status === "filed" && <span className="ml-2 text-green-700 font-bold">✓ FILED</span>}
      </div>
    </div>
  );
}

// ─── Printable T5 Preview ────────────────────────────────────────────────────
function FormT5Preview({ form }: { form: TaxForm }) {
  return (
    <div className="font-mono text-xs border border-gray-400 p-4 bg-white text-black" style={{ width: "680px" }}>
      <div className="text-center font-bold text-sm mb-2 border-b pb-2">
        FORM T5 — Statement of Investment Income — Tax Year {form.taxYear}
      </div>
      <div className="text-[10px] text-gray-500 text-center mb-2">Canada Revenue Agency / Agence du revenu du Canada</div>
      <div className="grid grid-cols-2 gap-4 mb-3">
        <div>
          <div className="font-bold">PAYER (LENDER)</div>
          <div>{form.lenderName}</div>
          {form.lenderTin && <div className="text-gray-500 text-[10px]">Business Number: {form.lenderTin}</div>}
        </div>
        <div>
          <div className="font-bold">RECIPIENT (INVESTOR / BORROWER)</div>
          <div>{form.borrowerName}</div>
          {form.borrowerTin && <div className="text-gray-500 text-[10px]">SIN: {form.borrowerTin}</div>}
        </div>
      </div>
      <table className="w-full border-collapse border border-gray-400 text-[11px]">
        <tbody>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100 w-8">13</td>
            <td className="border border-gray-400 p-1">Interest from Canadian sources</td>
            <td className="border border-gray-400 p-1 text-right font-bold">${form.interestIncome ?? "0.00"}</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">14</td>
            <td className="border border-gray-400 p-1">Other income from Canadian sources</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">22</td>
            <td className="border border-gray-400 p-1">Income tax deducted</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
          <tr className="border border-gray-400">
            <td className="border border-gray-400 p-1 font-bold bg-gray-100">26</td>
            <td className="border border-gray-400 p-1">Other income from Canadian sources (Box 26)</td>
            <td className="border border-gray-400 p-1 text-right">$0.00</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-2 text-[10px] text-gray-500 text-center">
        T5 — Statement of Investment Income. File with your T1 General return.
        {form.status === "filed" && <span className="ml-2 text-green-700 font-bold">✓ FILED</span>}
      </div>
    </div>
  );
}

// ─── Generate Single Form Dialog ──────────────────────────────────────────────
function GenerateFormDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formType, setFormType] = useState<"1098" | "1099-INT" | "T5">("1098");
  const [loanId, setLoanId] = useState("");
  const [taxYear, setTaxYear] = useState(String(new Date().getFullYear() - 1));
  const [borrowerTin, setBorrowerTin] = useState("");
  const [lenderTin, setLenderTin] = useState("");

  // Parsed values for preview query
  const parsedLoanId = parseInt(loanId) || 0;
  const parsedTaxYear = parseInt(taxYear) || 0;

  // Live preview: fetch computed interest/principal from payment history
  const { data: previewData, isLoading: previewLoading, error: previewError } =
    trpc.taxForms.preview.useQuery(
      { loanId: parsedLoanId, taxYear: parsedTaxYear },
      {
        enabled: parsedLoanId > 0 && parsedTaxYear >= 2000,
        retry: false,
      }
    );

  const gen1098 = trpc.taxForms.generate1098.useMutation({
    onSuccess: () => { toast.success("1098 generated"); onSuccess(); onClose(); },
    onError: (e) => toast.error(e.message),
  });
  const gen1099 = trpc.taxForms.generate1099.useMutation({
    onSuccess: () => { toast.success("1099-INT generated"); onSuccess(); onClose(); },
    onError: (e) => toast.error(e.message),
  });
  const genT5 = trpc.taxForms.generateT5.useMutation({
    onSuccess: () => { toast.success("T5 generated"); onSuccess(); onClose(); },
    onError: (e) => toast.error(e.message),
  });
  const loading = gen1098.isPending || gen1099.isPending || genT5.isPending;
  const handleGenerate = () => {
    const lid = parseInt(loanId);
    const yr = parseInt(taxYear);
    if (!lid || !yr) { toast.error("Please enter a valid Loan ID and Tax Year"); return; }
    if (formType === "1098") {
      gen1098.mutate({ loanId: lid, taxYear: yr, borrowerTin, lenderTin });
    } else if (formType === "T5") {
      genT5.mutate({ loanId: lid, taxYear: yr, recipientSin: borrowerTin, payerBn: lenderTin });
    } else {
      gen1099.mutate({ loanId: lid, taxYear: yr, payerTin: lenderTin, recipientTin: borrowerTin });
    }
  };
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Tax Form</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Form Type</Label>
            <Select value={formType} onValueChange={(v) => setFormType(v as "1098" | "1099-INT" | "T5")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1098">Form 1098 — Mortgage Interest Statement</SelectItem>
                <SelectItem value="1099-INT">Form 1099-INT — Interest Income</SelectItem>
                <SelectItem value="T5">Form T5 — Canadian Interest Income</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Loan ID</Label>
              <Input placeholder="e.g. 42" value={loanId} onChange={(e) => setLoanId(e.target.value)} />
            </div>
            <div>
              <Label>Tax Year</Label>
              <Input placeholder={String(new Date().getFullYear() - 1)} value={taxYear} onChange={(e) => setTaxYear(e.target.value)} />
            </div>
          </div>

          {/* Live computed preview from payment history */}
          {parsedLoanId > 0 && parsedTaxYear >= 2000 && (
            <div className="rounded-md border bg-muted/40 p-3 space-y-2" data-testid="tax-preview-panel">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Computed from Payment History
              </div>
              {previewLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Loading payment data…
                </div>
              ) : previewError ? (
                <div className="text-sm text-destructive">
                  {previewError.message.includes("NOT_FOUND") ? "Loan not found or not in your account." : "Could not load payment data."}
                </div>
              ) : previewData ? (
                <>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <div className="text-xs text-muted-foreground">Interest Paid</div>
                      <div className="font-mono font-semibold text-green-700">
                        ${previewData.summary.totalInterest.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Principal Paid</div>
                      <div className="font-mono font-semibold">
                        ${previewData.summary.totalPrincipal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Payments</div>
                      <div className="font-mono font-semibold">{previewData.summary.paymentCount}</div>
                    </div>
                  </div>
                  {previewData.summary.paymentCount === 0 && (
                    <div className="text-xs text-amber-600 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      No posted payments found for {parsedTaxYear}. The form will show $0.00.
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground">
                    Loan: {(previewData.loan as any).loanNumber} — {(previewData.loan as any).borrowerFirstName} {(previewData.loan as any).borrowerLastName}
                  </div>
                </>
              ) : null}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Borrower TIN (last 4)</Label>
              <Input placeholder="1234" maxLength={4} value={borrowerTin} onChange={(e) => setBorrowerTin(e.target.value)} />
            </div>
            <div>
              <Label>Lender TIN (last 4)</Label>
              <Input placeholder="5678" maxLength={4} value={lenderTin} onChange={(e) => setLenderTin(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Interest and principal amounts are computed automatically from the loan's payment history.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleGenerate} disabled={loading}>
            {loading ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            Generate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Preview Dialog ───────────────────────────────────────────────────────────
function PreviewDialog({ form, onClose }: { form: TaxForm | null; onClose: () => void }) {
  if (!form) return null;
  return (
    <Dialog open={!!form} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Form {form.formType} Preview — {form.taxYear}</DialogTitle>
        </DialogHeader>
        <div className="overflow-auto max-h-[70vh] flex justify-center">
          {form.formType === "1098" ? <Form1098Preview form={form} /> : form.formType === "T5" ? <FormT5Preview form={form} /> : <Form1099Preview form={form} />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Print
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TaxForms() {
  const helpTemplate = useHelpTemplate('default');
  const [location] = useLocation();
  // Support ?tab=fire-submissions deep link from Dashboard widget
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'fire-submissions' ? 'submissions' : 'forms';
  const [taxYear, setTaxYear] = useState<string>(String(new Date().getFullYear() - 1));
  const [formType, setFormType] = useState<string>("all");
  const [showGenerate, setShowGenerate] = useState(false);
  const [previewForm, setPreviewForm] = useState<TaxForm | null>(null);
  const [showIRSExport, setShowIRSExport] = useState(false);
  const [correctionForm, setCorrectionForm] = useState<TaxForm | null>(null);
  const [updateStatusSub, setUpdateStatusSub] = useState<{ id: number; status: string; formType: string; taxYear: number; filename: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"forms" | "submissions">(initialTab as "forms" | "submissions");

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => String(currentYear - 1 - i));

  const { data: submissions = [], refetch: refetchSubmissions } = trpc.fireSubmissions.list.useQuery({
    taxYear: taxYear !== "all" ? parseInt(taxYear) : undefined,
  });

  const deleteSubmission = trpc.fireSubmissions.delete.useMutation({
    onSuccess: () => { toast.success("Submission record deleted"); refetchSubmissions(); },
    onError: (e) => toast.error(e.message),
  });

  const { data: forms = [], refetch, isLoading } = trpc.taxForms.list.useQuery({
    taxYear: taxYear !== "all" ? parseInt(taxYear) : undefined,
    formType: formType !== "all" ? formType as "1098" | "1099-INT" | "T5" : undefined,
  });

  const markFiled = trpc.taxForms.markFiled.useMutation({
    onSuccess: () => { toast.success("Form marked as filed"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteForm = trpc.taxForms.delete.useMutation({
    onSuccess: () => { toast.success("Form deleted"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const batchGenerate = trpc.taxForms.batchGenerate1098.useMutation({
    onSuccess: (result) => {
      toast.success(`Batch complete: ${result.generated} generated, ${result.skipped} skipped`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const batchGenerateT5 = trpc.taxForms.batchGenerateT5.useMutation({
    onSuccess: (result) => {
      toast.success(`T5 batch complete: ${result.generated} generated, ${result.skipped} skipped`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const totalInterest = forms
    .filter((f) => f.formType === "1098")
    .reduce((sum, f) => sum + parseFloat(f.mortgageInterestReceived ?? "0"), 0);

  const filedCount = forms.filter((f) => f.status === "filed").length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tax Forms</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Generate, review, and file IRS 1098 and 1099-INT forms from loan payment history.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => batchGenerate.mutate({ taxYear: parseInt(taxYear !== "all" ? taxYear : String(currentYear - 1)) })}
            disabled={batchGenerate.isPending}
          >
            {batchGenerate.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Batch Generate 1098s
          </Button>
          <Button
            variant="outline"
            onClick={() => batchGenerateT5.mutate({ taxYear: parseInt(taxYear !== "all" ? taxYear : String(currentYear - 1)) })}
            disabled={batchGenerateT5.isPending}
          >
            {batchGenerateT5.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Batch Generate T5s
          </Button>
          <Button variant="outline" onClick={() => setShowIRSExport(true)}>
            <Send className="h-4 w-4 mr-2" /> Export to IRS FIRE
          </Button>
          <Button onClick={() => setShowGenerate(true)}>
            <Plus className="h-4 w-4 mr-2" /> New Form
          </Button>
          <PageHelpButton />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Forms</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{forms.length}</div>
            <div className="text-xs text-muted-foreground">Tax year {taxYear !== "all" ? taxYear : "all"}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">1098 Forms</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{forms.filter((f) => f.formType === "1098").length}</div>
            <div className="text-xs text-muted-foreground">Mortgage interest</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Interest Reported</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalInterest.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <div className="text-xs text-muted-foreground">Across all 1098s</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Filed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{filedCount}</div>
            <div className="text-xs text-muted-foreground">of {forms.length} forms</div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1 border-b">
        <button
          onClick={() => setActiveTab("forms")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "forms" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="h-4 w-4 inline mr-1.5" />Tax Forms
        </button>
        <button
          onClick={() => setActiveTab("submissions")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "submissions" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Inbox className="h-4 w-4 inline mr-1.5" />FIRE Submissions
          {submissions.filter(s => s.status === "pending").length > 0 && (
            <span className="ml-1.5 inline-flex items-center justify-center h-4 w-4 rounded-full bg-yellow-500 text-white text-[10px] font-bold">
              {submissions.filter(s => s.status === "pending").length}
            </span>
          )}
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <Select value={taxYear} onValueChange={setTaxYear}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Tax Year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Years</SelectItem>
            {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={formType} onValueChange={setFormType}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Form Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="1098">1098 — Mortgage Interest</SelectItem>
            <SelectItem value="1099-INT">1099-INT — Interest Income</SelectItem>
            <SelectItem value="T5">T5 — Canadian Interest Income</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* FIRE Submissions Table */}
      {activeTab === "submissions" && (
        <Card>
          <CardContent className="p-0">
            {submissions.length === 0 ? (
              <div className="p-12 text-center">
                <Inbox className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <div className="font-medium">No FIRE submissions yet</div>
                <div className="text-sm text-muted-foreground mt-1">
                  Submissions are created automatically when you export to IRS FIRE format.
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Filename</TableHead>
                    <TableHead>Form / Year</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Confirmation #</TableHead>
                    <TableHead>Exported By</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell className="font-mono text-xs max-w-[180px] truncate" title={sub.filename}>{sub.filename}</TableCell>
                      <TableCell>
                        <span className="font-medium">{sub.formType}</span>
                        <span className="text-muted-foreground ml-1">— {sub.taxYear}</span>
                      </TableCell>
                      <TableCell>{sub.recordCount}</TableCell>
                      <TableCell>
                        {sub.isTest ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-orange-100 text-orange-700 border border-orange-200">TEST</span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700 border border-blue-200">PROD</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(sub.submittedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell><FireStatusBadge status={sub.status} /></TableCell>
                      <TableCell className="font-mono text-xs">
                        {sub.confirmationNumber ?? <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="text-xs">{sub.exportedByName ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          {sub.status !== "acknowledged" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setUpdateStatusSub(sub as any)}
                              title="Update Status"
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                          )}
                          {sub.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteSubmission.mutate({ id: sub.id })}
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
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
      )}

      {activeTab === "submissions" && submissions.some(s => s.status === "rejected") && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>You have rejected FIRE submissions. Review the rejection reasons and re-export corrected files to the IRS FIRE system.</span>
        </div>
      )}

      {/* Tax Forms Table */}
      {activeTab === "forms" && <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading tax forms…</div>
          ) : forms.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <div className="font-medium">No tax forms yet</div>
              <div className="text-sm text-muted-foreground mt-1">
                Click "Batch Generate 1098s" to create forms for all loans, or "New Form" for a single loan.
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Form</TableHead>
                  <TableHead>Tax Year</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Loan ID</TableHead>
                  <TableHead className="text-right">Interest</TableHead>
                  <TableHead className="text-right">Principal</TableHead>
                  <TableHead>Payments</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {forms.map((form) => (
                  <TableRow key={form.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-blue-500" />
                        <span className="font-medium">{form.formType}</span>
                      </div>
                    </TableCell>
                    <TableCell>{form.taxYear}</TableCell>
                    <TableCell>{form.borrowerName}</TableCell>
                    <TableCell className="text-muted-foreground">#{form.loanId}</TableCell>
                    <TableCell className="text-right font-mono">
                      ${parseFloat(form.totalInterestPaid ?? "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ${parseFloat(form.totalPrincipalPaid ?? "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell>{form.paymentCount ?? 0}</TableCell>
                    <TableCell><StatusBadge status={form.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPreviewForm(form as TaxForm)}
                          title="Preview / Print"
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                        {form.status !== "filed" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => markFiled.mutate({ id: form.id })}
                            title="Mark as Filed"
                          >
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          </Button>
                        )}
                        {form.status === "filed" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCorrectionForm(form as TaxForm)}
                            title="Create Correction"
                          >
                            <GitBranch className="h-4 w-4 text-orange-500" />
                          </Button>
                        )}
                        {form.status !== "filed" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteForm.mutate({ id: form.id })}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>}
      {/* IRS disclaimer */}
      <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <span>
          These forms are generated from payment history data in LendAutomate. Always verify amounts with your tax advisor before filing with the IRS. LendAutomate does not file forms electronically on your behalf.
        </span>
      </div>

      {/* Dialogs */}
      <GenerateFormDialog
        open={showGenerate}
        onClose={() => setShowGenerate(false)}
        onSuccess={() => refetch()}
      />
      <PreviewDialog form={previewForm} onClose={() => setPreviewForm(null)} />
      <IRSExportDialog open={showIRSExport} onClose={() => setShowIRSExport(false)} defaultYear={currentYear - 1} />
      <CorrectionDialog form={correctionForm} onClose={() => setCorrectionForm(null)} onSuccess={() => refetch()} />
      <UpdateFireStatusDialog
        submission={updateStatusSub}
        onClose={() => setUpdateStatusSub(null)}
        onSuccess={() => refetchSubmissions()}
      />
    </div>
  );
}
