/**
 * LoanModificationRequest
 *
 * Embedded in the Loan Detail page's "Loan Modifications" tab.
 * Shows the modification history ledger for this loan and allows
 * submitting new modification requests via the tRPC backend.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, CheckCircle, Clock, FileText, Plus, XCircle, History, Paperclip, ExternalLink } from "lucide-react";
import { toast } from "sonner";

type ModType = "rate_change" | "term_extension" | "principal_adjustment" | "forbearance" | "other";

const MOD_TYPE_LABELS: Record<ModType, string> = {
  rate_change: "Rate Change",
  term_extension: "Term Extension",
  principal_adjustment: "Principal Adjustment",
  forbearance: "Forbearance",
  other: "Other",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-700",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock className="h-3 w-3" />,
  approved: <CheckCircle className="h-3 w-3" />,
  rejected: <XCircle className="h-3 w-3" />,
  withdrawn: <AlertCircle className="h-3 w-3" />,
};

interface Props {
  loanId: string | number;
  loan?: { interestRate?: number | string | null; termMonths?: number | null; currentPrincipal?: number | string | null } | null;
}

export function LoanModificationRequest({ loanId, loan }: Props) {
  const numericLoanId = typeof loanId === "string" ? parseInt(loanId) : loanId;
  const utils = trpc.useUtils();

  const [isOpen, setIsOpen] = useState(false);
  const [modType, setModType] = useState<ModType>("rate_change");
  const [fieldName, setFieldName] = useState("interestRate");
  const [oldValue, setOldValue] = useState("");
  const [newValue, setNewValue] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [forbearanceEndDate, setForbearanceEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [supportingFile, setSupportingFile] = useState<File | null>(null);
  const [pendingModId, setPendingModId] = useState<string | null>(null);

  const { data: modifications = [], isLoading: modsLoading } = trpc.loanModifications.listModifications.useQuery(
    { loanId: numericLoanId },
    { enabled: !isNaN(numericLoanId) }
  );

  const { data: historyEntries = [], isLoading: historyLoading } = trpc.loanModifications.getModificationHistory.useQuery(
    { loanId: numericLoanId },
    { enabled: !isNaN(numericLoanId) }
  );

  const uploadDocMutation = trpc.loanModifications.uploadSupportingDoc.useMutation({
    onSuccess: () => {
      toast.success("Supporting document uploaded.");
      utils.loanModifications.listModifications.invalidate({ loanId: numericLoanId });
      setSupportingFile(null);
      setPendingModId(null);
    },
    onError: (err) => toast.error(`Doc upload failed: ${err.message}`),
  });

  const createMutation = trpc.loanModifications.createModification.useMutation({
    onSuccess: async (created) => {
      toast.success("Modification request submitted — pending review.");
      utils.loanModifications.listModifications.invalidate({ loanId: numericLoanId });
      setIsOpen(false);
      setOldValue(""); setNewValue(""); setEffectiveDate(""); setForbearanceEndDate(""); setReason("");
      // If a supporting document was attached, upload it now
      if (supportingFile && created?.id) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const base64 = (e.target?.result as string).split(",")[1];
          uploadDocMutation.mutate({
            modificationId: String(created.id),
            fileName: supportingFile.name,
            fileBase64: base64,
            mimeType: supportingFile.type || "application/octet-stream",
          });
        };
        reader.readAsDataURL(supportingFile);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const handleModTypeChange = (t: ModType) => {
    setModType(t);
    const defaults: Record<ModType, string> = {
      rate_change: "interestRate",
      term_extension: "termMonths",
      principal_adjustment: "currentPrincipal",
      forbearance: "forbearancePeriod",
      other: "other",
    };
    setFieldName(defaults[t]);
    if (t === "rate_change" && loan?.interestRate != null) setOldValue(String(loan.interestRate));
    else if (t === "term_extension" && loan?.termMonths != null) setOldValue(String(loan.termMonths));
    else if (t === "principal_adjustment" && loan?.currentPrincipal != null) setOldValue(String(loan.currentPrincipal));
    else setOldValue("");
  };

  const handleSubmit = () => {
    if (!oldValue || !newValue) { toast.error("Current value and new value are required."); return; }
    createMutation.mutate({
      loanId: numericLoanId,
      modType,
      fieldName,
      oldValue,
      newValue,
      effectiveDate: effectiveDate || undefined,
      forbearanceEndDate: forbearanceEndDate || undefined,
      reason: reason || undefined,
    });
  };

  const pendingCount = modifications.filter((m: { status: string }) => m.status === "pending").length;

  return (
    <div className="space-y-4 p-1">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Loan Modifications</h3>
          <p className="text-xs text-muted-foreground">
            {modifications.length} modification{modifications.length !== 1 ? "s" : ""}
            {pendingCount > 0 && ` · ${pendingCount} pending`}
          </p>
        </div>
        <Button size="sm" onClick={() => { setIsOpen(true); handleModTypeChange("rate_change"); }}>
          <Plus className="h-4 w-4 mr-1" />
          Request Modification
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Active Requests</CardTitle>
        </CardHeader>
        <CardContent>
          {modsLoading ? (
            <p className="text-sm text-muted-foreground text-center py-4">Loading…</p>
          ) : modifications.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No modification requests for this loan.</p>
          ) : (
            <div className="space-y-2">
              {modifications.map((mod: { id: number; modType: string; status: string; fieldName: string; oldValue: string; newValue: string; reason: string | null; requestedBy: string; pdfUrl: string | null; createdAt: Date }) => (
                <div key={mod.id} className="border rounded-lg p-3 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{MOD_TYPE_LABELS[mod.modType as ModType] ?? mod.modType}</p>
                      <p className="text-xs text-muted-foreground">
                        {mod.fieldName}: <span className="line-through text-red-500">{mod.oldValue}</span>
                        {" → "}<span className="text-green-700 font-medium">{mod.newValue}</span>
                      </p>
                      {mod.reason && <p className="text-xs text-muted-foreground mt-0.5">{mod.reason}</p>}
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${STATUS_COLORS[mod.status] ?? ""}`}>
                      {STATUS_ICONS[mod.status]}
                      {mod.status.charAt(0).toUpperCase() + mod.status.slice(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>By {mod.requestedBy}</span>
                    <span>{new Date(mod.createdAt).toLocaleDateString()}</span>
                    {mod.pdfUrl && (
                      <a href={mod.pdfUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5">
                        <FileText className="h-3 w-3" />PDF
                      </a>
                    )}
                    {(mod as { supportingDocUrl?: string | null; supportingDocName?: string | null }).supportingDocUrl && (
                      <a
                        href={(mod as { supportingDocUrl?: string | null }).supportingDocUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-0.5"
                        title={(mod as { supportingDocName?: string | null }).supportingDocName ?? "Supporting document"}
                      >
                        <Paperclip className="h-3 w-3" />
                        {(mod as { supportingDocName?: string | null }).supportingDocName ?? "Doc"}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            Modification History Ledger
          </CardTitle>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <p className="text-sm text-muted-foreground text-center py-4">Loading…</p>
          ) : historyEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No applied modifications yet. History entries appear here after a modification is approved and applied.
            </p>
          ) : (
            <div className="space-y-2">
              {historyEntries.map((entry: { id: number; fieldName: string; oldValue: string; newValue: string; changedAt: Date; changedBy: string; notes: string | null }) => (
                <div key={entry.id} className="border rounded-lg p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{entry.fieldName}</span>
                    <span className="text-xs text-muted-foreground">{new Date(entry.changedAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    <span className="line-through text-red-500">{entry.oldValue}</span>
                    {" → "}
                    <span className="text-green-700 font-medium">{entry.newValue}</span>
                    {" · by "}{entry.changedBy}
                  </p>
                  {entry.notes && <p className="text-xs text-muted-foreground mt-0.5 italic">{entry.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={(o) => !o && setIsOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Request Loan Modification</DialogTitle>
            <DialogDescription>Submit a formal modification request. It will be reviewed before any changes are applied.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Modification Type *</Label>
              <Select value={modType} onValueChange={(v) => handleModTypeChange(v as ModType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(MOD_TYPE_LABELS) as ModType[]).map((t) => (
                    <SelectItem key={t} value={t}>{MOD_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Field Being Modified</Label>
              <Input value={fieldName} onChange={(e) => setFieldName(e.target.value)} placeholder="e.g. interestRate" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Current Value *</Label>
                <Input value={oldValue} onChange={(e) => setOldValue(e.target.value)} placeholder="e.g. 8.5%" />
              </div>
              <div className="space-y-1">
                <Label>New Value *</Label>
                <Input value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="e.g. 7.0%" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Effective Date</Label>
                <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
              </div>
              {modType === "forbearance" && (
                <div className="space-y-1">
                  <Label>Forbearance End Date</Label>
                  <Input type="date" value={forbearanceEndDate} onChange={(e) => setForbearanceEndDate(e.target.value)} />
                </div>
              )}
            </div>
            <div className="space-y-1">
              <Label>Reason / Notes</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain the reason for this modification…" rows={3} />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                Supporting Document <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => setSupportingFile(e.target.files?.[0] ?? null)}
                className="cursor-pointer"
              />
              {supportingFile && (
                <p className="text-xs text-muted-foreground">{supportingFile.name} ({(supportingFile.size / 1024).toFixed(1)} KB)</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Submitting…" : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
