import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FileText, Plus, Eye, CheckCircle, XCircle, AlertCircle, Clock, Download, CheckSquare, AlertTriangle, Timer, ChevronUp, ChevronDown, ChevronsUpDown, MoreHorizontal } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHelpButton } from "@/components/PageHelpButton";


// ─── Modification record type (mirrors DB row) ────────────────────────────────
type ModRecord = {
  id: string;
  loanId: string;
  tenantId: string;
  modType: string;
  status: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  requestedBy: string;
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectionReason: string | null;
  effectiveDate: string | null;
  forbearanceEndDate: Date | null;
  pdfUrl: string | null;
  pdfGeneratedAt: Date | null;
  expiresAt: Date | null;
  autoRejectedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

// ─── Types ────────────────────────────────────────────────────────────────────

type ModType =
  | "rate_change"
  | "term_extension"
  | "payment_modification"
  | "forbearance"
  | "deferment"
  | "refinance"
  | "restructure";

type ModStatus = "draft" | "pending_approval" | "approved" | "rejected" | "active" | "completed" | "cancelled";

const MOD_TYPE_LABELS: Record<ModType, string> = {
  rate_change: "Rate Change",
  term_extension: "Term Extension",
  payment_modification: "Payment Modification",
  forbearance: "Forbearance",
  deferment: "Deferment",
  refinance: "Refinance",
  restructure: "Restructure",
};

const STATUS_COLORS: Record<ModStatus, string> = {
  draft: "bg-gray-100 text-gray-700 border-gray-200",
  pending_approval: "bg-yellow-100 text-yellow-800 border-yellow-200",
  approved: "bg-green-100 text-green-800 border-green-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  active: "bg-blue-100 text-blue-800 border-blue-200",
  completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-gray-100 text-gray-700 border-gray-200",
};

const STATUS_ICONS: Record<ModStatus, React.ReactNode> = {
  draft: <AlertCircle className="h-3 w-3" />,
  pending_approval: <Clock className="h-3 w-3" />,
  approved: <CheckCircle className="h-3 w-3" />,
  rejected: <XCircle className="h-3 w-3" />,
  active: <CheckCircle className="h-3 w-3" />,
  completed: <CheckCircle className="h-3 w-3" />,
  cancelled: <AlertCircle className="h-3 w-3" />,
};

// ─── Expiry warning helper ────────────────────────────────────────────────────
function isExpiringSoon(expiresAt: Date | null, status: string): boolean {
  if (status !== "pending_approval" || !expiresAt) return false;
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  return msLeft > 0 && msLeft < 3 * 24 * 60 * 60 * 1000; // within 3 days
}

/** Returns a human-readable countdown string for the expiry date. */
function getExpiryCountdown(expiresAt: Date | null, status: string): string | null {
  if (status !== "pending_approval" || !expiresAt) return null;
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  if (msLeft <= 0) return "Expired";
  const days = Math.floor(msLeft / (24 * 60 * 60 * 1000));
  const hours = Math.floor((msLeft % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  if (days > 0) return `${days}d ${hours}h remaining`;
  const mins = Math.floor((msLeft % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${mins}m remaining`;
}

/** Live countdown component that ticks every minute. */
function ExpiryCountdown({ expiresAt, status }: { expiresAt: Date | null; status: string }) {
  const [countdown, setCountdown] = useState(() => getExpiryCountdown(expiresAt, status));

  useEffect(() => {
    if (status !== "pending_approval" || !expiresAt) return;
    const tick = () => setCountdown(getExpiryCountdown(expiresAt, status));
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [expiresAt, status]);

  if (!countdown) return null;

  const msLeft = expiresAt ? new Date(expiresAt).getTime() - Date.now() : -1;
  const isUrgent = msLeft > 0 && msLeft < 24 * 60 * 60 * 1000; // < 1 day
  const isExpired = msLeft <= 0;

  return (
    <div
      className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium border ${
        isExpired
          ? "bg-red-50 border-red-200 text-red-700"
          : isUrgent
          ? "bg-orange-50 border-orange-200 text-orange-700"
          : "bg-amber-50 border-amber-200 text-amber-700"
      }`}
    >
      {isExpired ? (
        <AlertTriangle className="h-4 w-4 shrink-0" />
      ) : (
        <Timer className="h-4 w-4 shrink-0" />
      )}
      <div>
        <span className="font-semibold">
          {isExpired ? "Auto-rejection overdue" : "Auto-rejection countdown"}
        </span>
        <span className="ml-2 font-normal">{countdown}</span>
        {expiresAt && (
          <span className="ml-2 text-xs opacity-70">
            (expires {new Date(expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })})
          </span>
        )}
      </div>
    </div>
  );
}
// ─── Create Modification Dialog ───────────────────────────────────────────────

function CreateModificationDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const utils = trpc.useUtils();
  const [loanId, setLoanId] = useState("");
  const [modType, setModType] = useState<ModType>("rate_change");
  const [effectiveDateRequired] = useState(true);
  const [fieldName, setFieldName] = useState("interestRate");
  const [oldValue, setOldValue] = useState("");
  const [newValue, setNewValue] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [forbearanceEndDate, setForbearanceEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("30");

  const createMutation = trpc.loanModifications.createModification.useMutation({
    onSuccess: () => {
      toast.success("The request is now pending review.");
      utils.loanModifications.listModifications.invalidate();
      onCreated();
      onClose();
      // Reset form
      setLoanId(""); setOldValue(""); setNewValue(""); setEffectiveDate(""); setForbearanceEndDate(""); setReason(""); setExpiresInDays("30");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  // Auto-set fieldName based on modType
  const handleModTypeChange = (t: ModType) => {
    setModType(t);
    const defaults: Record<ModType, string> = {
      rate_change: "interestRate",
      term_extension: "termMonths",
      payment_modification: "monthlyPayment",
      forbearance: "forbearancePeriod",
      deferment: "defermentPeriod",
      refinance: "interestRate",
      restructure: "termMonths",
    };
    setFieldName(defaults[t]);
  };

  const handleSubmit = () => {
    if (!loanId || !oldValue || !newValue) {
      toast.error("Loan ID, current value, and new value are required.");
      return;
    }
    if (!effectiveDate) {
      toast.error("Effective date is required.");
      return;
    }
    createMutation.mutate({
      loanId: parseInt(loanId),
      modType,
      fieldName,
      oldValue,
      newValue,
      effectiveDate,
      forbearanceEndDate: forbearanceEndDate || undefined,
      reason: reason || undefined,
      expiresInDays: expiresInDays ? parseInt(expiresInDays) : 30,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Request Modification</DialogTitle>
          <DialogDescription>
            Submit a formal loan modification request for review and approval.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Loan ID *</Label>
              <Input
                type="number"
                placeholder="e.g. 42"
                value={loanId}
                onChange={(e) => setLoanId(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Modification Type *</Label>
              <Select value={modType} onValueChange={(v) => handleModTypeChange(v as ModType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(MOD_TYPE_LABELS) as ModType[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {MOD_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Field Being Modified</Label>
            <Input
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              placeholder="e.g. interestRate"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Current Value *</Label>
              <Input
                value={oldValue}
                onChange={(e) => setOldValue(e.target.value)}
                placeholder="e.g. 8.5%"
              />
            </div>
            <div className="space-y-1">
              <Label>New Value *</Label>
              <Input
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="e.g. 7.0%"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Effective Date</Label>
              <Input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
              />
            </div>
            {modType === "forbearance" && (
              <div className="space-y-1">
                <Label>Forbearance End Date</Label>
                <Input
                  type="date"
                  value={forbearanceEndDate}
                  onChange={(e) => setForbearanceEndDate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label>Reason / Notes</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for this modification…"
              rows={3}
            />
          </div>

          <div className="space-y-1">
            <Label>Expires In (Days)</Label>
            <Input
              type="number"
              min="1"
              max="365"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              placeholder="30"
            />
            <p className="text-xs text-muted-foreground">
              Pending requests will be auto-rejected after this many days (default: 30).
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Submitting…" : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Detail / Approval Drawer ─────────────────────────────────────────────────

function ModificationDetailDrawer({
  mod,
  onClose,
  onUpdated,
  openToHistory,
}: {
  mod: ModRecord | null;
  onClose: () => void;
  onUpdated: () => void;
  openToHistory?: boolean;
}) {
  const utils = trpc.useUtils();
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [drawerExtensionDays, setDrawerExtensionDays] = useState<number>(30);
  const [showCustomExtension, setShowCustomExtension] = useState(false);
  const [extensionNotes, setExtensionNotes] = useState("");
  const [showExtensionHistory, setShowExtensionHistory] = useState(false);
  // Auto-open extension history when openToHistory is true
  useEffect(() => {
    if (openToHistory) {
      setShowExtensionHistory(true);
    }
  }, [openToHistory]);

  // Fetch extension history for this modification (only when drawer is open)
  const { data: extensionHistory = [] } = trpc.loanModifications.getModificationExtensionHistory.useQuery(
    { modificationId: mod?.id as unknown as string ?? "" },
    { enabled: !!mod?.id }
  );

  const updateStatus = trpc.loanModifications.updateModificationStatus.useMutation({
    onSuccess: (updated) => {
      toast.success(`The modification has been ${updated.status}.`);
      utils.loanModifications.listModifications.invalidate();
      onUpdated();
      onClose();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const applyMutation = trpc.loanModifications.applyModification.useMutation({
    onSuccess: () => {
      toast.success("The loan has been updated with the new values.");
      utils.loanModifications.listModifications.invalidate();
      onUpdated();
      onClose();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const extendExpiry = trpc.loanModifications.bulkExtendExpiry.useMutation({
    onSuccess: (result) => {
      if (result.extended > 0) {
        toast.success(`Expiry extended by ${drawerExtensionDays} day${drawerExtensionDays === 1 ? "" : "s"}.`);
        setShowCustomExtension(false);
        setExtensionNotes("");
      } else {
        toast.warning("Could not extend expiry — modification may no longer be pending.");
      }
      utils.loanModifications.listModifications.invalidate();
      onUpdated();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const generatePdf = trpc.loanModifications.generateModificationPdf.useMutation({
    onSuccess: ({ pdfUrl }) => {
      window.open(pdfUrl, "_blank");
      toast.success("The modification agreement PDF has been generated.");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  if (!mod) return null;

  const status = mod.status as ModStatus;
  const modType = mod.modType as ModType;

  return (
    <Sheet open={!!mod} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            {MOD_TYPE_LABELS[modType]}
          </SheetTitle>
          <SheetDescription>
            Modification #{mod.id} — Loan #{mod.loanId}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-5">
          {/* Status badge */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Status:</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[status]}`}
            >
              {STATUS_ICONS[status]}
              {status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </span>
          </div>

          {/* Expiry countdown — only shown for pending_approval with expiresAt */}
          <ExpiryCountdown expiresAt={mod.expiresAt} status={status} />

          {/* Modification details */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-sm font-semibold">Modification Details</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted-foreground">Type</span>
                <p className="font-medium">{MOD_TYPE_LABELS[modType]}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Field</span>
                <p className="font-medium">{mod.fieldName}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Current Value</span>
                <p className="font-medium text-red-600">{mod.oldValue}</p>
              </div>
              <div>
                <span className="text-muted-foreground">New Value</span>
                <p className="font-medium text-green-700">{mod.newValue}</p>
              </div>
              {mod.effectiveDate && (
                <div>
                  <span className="text-muted-foreground">Effective Date</span>
                  <p className="font-medium">{new Date(mod.effectiveDate).toLocaleDateString()}</p>
                </div>
              )}
              {mod.forbearanceEndDate && (
                <div>
                  <span className="text-muted-foreground">Forbearance End</span>
                  <p className="font-medium">{new Date(mod.forbearanceEndDate).toLocaleDateString()}</p>
                </div>
              )}
            </div>
            {mod.reason && (
              <div>
                <span className="text-sm text-muted-foreground">Reason</span>
                <p className="text-sm mt-1">{mod.reason}</p>
              </div>
            )}
          </div>

          {/* Workflow info */}
          <div className="rounded-lg border p-4 space-y-2 text-sm">
            <h3 className="font-semibold">Workflow</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-muted-foreground">Requested By</span>
                <p className="font-medium">{mod.requestedBy}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Requested At</span>
                <p className="font-medium">{new Date(mod.createdAt).toLocaleDateString()}</p>
              </div>
              {mod.approvedBy && (
                <div>
                  <span className="text-muted-foreground">Approved By</span>
                  <p className="font-medium">{mod.approvedBy}</p>
                </div>
              )}
              {mod.approvedAt && (
                <div>
                  <span className="text-muted-foreground">Approved At</span>
                  <p className="font-medium">{new Date(mod.approvedAt).toLocaleDateString()}</p>
                </div>
              )}
              {mod.rejectionReason && (
                <div className="col-span-2">
                  <span className="text-muted-foreground">Rejection Reason</span>
                  <p className="font-medium text-red-600">{mod.rejectionReason}</p>
                </div>
              )}
            </div>
          </div>

          {/* PDF section */}
          <div className="rounded-lg border p-4 space-y-2">
            <h3 className="text-sm font-semibold">Agreement Document</h3>
            {mod.pdfUrl ? (
              <div className="flex items-center gap-2">
                <a
                  href={mod.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline text-sm flex items-center gap-1"
                >
                  <FileText className="h-4 w-4" />
                  View PDF Agreement
                </a>
                <span className="text-xs text-muted-foreground">
                  Generated {mod.pdfGeneratedAt ? new Date(mod.pdfGeneratedAt).toLocaleDateString() : ""}
                </span>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => generatePdf.mutate({ id: mod.id })}
                disabled={generatePdf.isPending}
              >
                <FileText className="h-4 w-4 mr-1" />
                {generatePdf.isPending ? "Generating…" : "Generate PDF Agreement"}
              </Button>
            )}
          </div>

          {/* Approval actions */}
          {status === "pending_approval" && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Actions</h3>
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => updateStatus.mutate({ id: mod.id, status: "approved" })}
                  disabled={updateStatus.isPending}
                >
                  <CheckCircle className="h-4 w-4 mr-1" />
                  Approve
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 border-red-200 text-red-700 hover:bg-red-50"
                  onClick={() => setShowRejectInput(!showRejectInput)}
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Reject
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => updateStatus.mutate({ id: mod.id, status: "cancelled" })}
                  disabled={updateStatus.isPending}
                >
                  Cancel
                </Button>
              </div>
              {/* Quick expiry extension */}
              <div className="space-y-2 pt-1 border-t border-dashed border-amber-200">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-amber-600 shrink-0" />
                  <span className="text-xs text-muted-foreground flex-1">
                    {mod.expiresAt
                      ? `Expires ${new Date(mod.expiresAt).toLocaleDateString()}`
                      : "No expiry set"}
                  </span>
                </div>
                {/* Optional reason for extension */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Reason for extension (optional)"
                    value={extensionNotes}
                    onChange={(e) => setExtensionNotes(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-400 bg-white placeholder:text-gray-400"
                    maxLength={200}
                  />
                </div>
                {/* Preset chips */}
                <div className="flex flex-wrap gap-1.5 items-center">
                  {[7, 14, 30, 60].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => { setDrawerExtensionDays(days); setShowCustomExtension(false); }}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        drawerExtensionDays === days && !showCustomExtension
                          ? "bg-amber-100 border-amber-400 text-amber-800"
                          : "bg-white border-gray-200 text-gray-600 hover:border-amber-300 hover:text-amber-700"
                      }`}
                    >
                      +{days}d
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowCustomExtension(v => !v)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                      showCustomExtension
                        ? "bg-amber-100 border-amber-400 text-amber-800"
                        : "bg-white border-gray-200 text-gray-600 hover:border-amber-300 hover:text-amber-700"
                    }`}
                  >
                    Custom
                  </button>
                  {showCustomExtension && (
                    <input
                      type="number" min={1} max={365} placeholder="days"
                      className="w-20 px-2 py-1 text-xs border border-amber-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-400"
                      value={drawerExtensionDays}
                      onChange={(e) => setDrawerExtensionDays(Math.max(1, Math.min(365, parseInt(e.target.value) || 1)))}
                    />
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="ml-auto text-amber-700 border-amber-300 hover:bg-amber-50 text-xs"
                    onClick={() => extendExpiry.mutate({ ids: [mod.id], extensionDays: drawerExtensionDays, notes: extensionNotes.trim() || undefined })}
                    disabled={extendExpiry.isPending}
                  >
                    {extendExpiry.isPending ? (
                      <><Clock className="h-3 w-3 mr-1 animate-spin" />Extending…</>
                    ) : (
                      <><Timer className="h-3 w-3 mr-1" />Extend +{drawerExtensionDays}d</>
                    )}
                  </Button>
                </div>
              </div>
              {showRejectInput && (
                <div className="space-y-2 border border-red-200 rounded-md p-3 bg-red-50">
                  <label className="text-sm font-medium text-red-800">
                    Rejection Reason <span className="text-red-600">*</span>
                  </label>
                  <Textarea
                    placeholder="Required: explain why this modification is being rejected…"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    rows={3}
                    className={`bg-white ${!rejectReason.trim() ? 'border-red-400' : 'border-gray-300'}`}
                  />
                  {!rejectReason.trim() && (
                    <p className="text-xs text-red-600">A rejection reason is required before confirming.</p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        if (!rejectReason.trim()) return;
                        updateStatus.mutate({
                          id: mod.id,
                          status: "rejected",
                          rejectionReason: rejectReason,
                        });
                      }}
                      disabled={updateStatus.isPending || !rejectReason.trim()}
                    >
                      Confirm Rejection
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setShowRejectInput(false); setRejectReason(""); }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Extension History — collapsible audit trail of expiry extensions */}
          {extensionHistory.length > 0 && (
            <div id="extension-history-section" className="space-y-2 border-t pt-4">
              <button
                type="button"
                className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors w-full text-left"
                onClick={() => setShowExtensionHistory((v) => !v)}
              >
                <Timer className="h-4 w-4" />
                Extension History ({extensionHistory.length})
                <span className="ml-auto text-xs">{showExtensionHistory ? "▲ Hide" : "▼ Show"}</span>
              </button>
              {showExtensionHistory && (
                <div className="space-y-2 mt-1">
                  {extensionHistory.map((entry: { id: number; oldValue: string; newValue: string; changedBy: string; changedAt: Date | string; notes?: string | null }) => {
                    const oldDate = entry.oldValue ? new Date(entry.oldValue).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
                    const newDate = entry.newValue ? new Date(entry.newValue).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
                    const changedAt = new Date(entry.changedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    return (
                      <div key={entry.id} className="flex items-start gap-3 text-xs bg-amber-50 border border-amber-100 rounded-md px-3 py-2">
                        <div className="mt-0.5 text-amber-500"><Timer className="h-3.5 w-3.5" /></div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-amber-800">
                            Extended: <span className="line-through text-gray-400">{oldDate}</span> → <span className="text-amber-700">{newDate}</span>
                          </p>
                          <p className="text-gray-500 mt-0.5">
                            By <strong>{entry.changedBy}</strong> on {changedAt}
                            {entry.notes && <span className="ml-1 italic">· {entry.notes}</span>}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Apply button for approved modifications */}
          {status === "approved" && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Apply to Loan</h3>
              <p className="text-xs text-muted-foreground">
                Applying this modification will update the loan's {mod.fieldName} from{" "}
                <strong>{mod.oldValue}</strong> to <strong>{mod.newValue}</strong> and record it in the
                history ledger.
              </p>
              <Button
                onClick={() => applyMutation.mutate({ id: mod.id })}
                disabled={applyMutation.isPending}
                className="w-full"
              >
                {applyMutation.isPending ? "Applying…" : "Apply Modification to Loan"}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LoanModifications() {
  const [filterType, setFilterType] = useState<ModType | "all">("all");
  const [filterStatus, setFilterStatus] = useState<ModStatus | "all">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedMod, setSelectedMod] = useState<ModRecord | null>(null);
  const [openToHistory, setOpenToHistory] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<"date" | "expires">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  function toggleSort(col: "date" | "expires") {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir(col === "expires" ? "asc" : "desc"); }
  }

  const { data: modifications = [], isLoading, refetch } = trpc.loanModifications.listModifications.useQuery({
    modType: filterType !== "all" ? filterType : undefined,
    status: filterStatus !== "all" ? filterStatus : undefined,
  });

  // Fetch extension counts for all visible modifications
  const modIds = (modifications as ModRecord[]).map((m: ModRecord) => String(m.id));
  const { data: extensionCountMap = {} } = trpc.loanModifications.getExtensionCounts.useQuery(
    { ids: modIds },
    { enabled: modIds.length > 0 }
  );

  // Sort modifications client-side
  const sortedModifications = [...(modifications as ModRecord[])].sort((a, b) => {
    if (sortBy === "expires") {
      const aMs = a.expiresAt ? new Date(a.expiresAt).getTime() : Infinity;
      const bMs = b.expiresAt ? new Date(b.expiresAt).getTime() : Infinity;
      return sortDir === "asc" ? aMs - bMs : bMs - aMs;
    }
    // default: sort by createdAt
    const aMs = new Date(a.createdAt).getTime();
    const bMs = new Date(b.createdAt).getTime();
    return sortDir === "asc" ? aMs - bMs : bMs - aMs;
  });

  const pendingCount = modifications.filter((m: ModRecord) => m.status === "pending_approval").length;
  const pendingMods = modifications.filter((m: ModRecord) => m.status === "pending_approval");
  const allPendingSelected = pendingMods.length > 0 && pendingMods.every((m: ModRecord) => selectedIds.has(m.id as unknown as number));

  const bulkApproveMutation = trpc.loanModifications.bulkApproveModifications.useMutation({
    onSuccess: (result) => {
      toast.success(`Bulk approved: ${result.applied} applied, ${result.skipped} skipped`);
      setSelectedIds(new Set());
      refetch();
    },
    onError: (err) => toast.error(`Bulk approve failed: ${err.message}`),
  });

  const [showExtendDialog, setShowExtendDialog] = useState(false);
  const [extensionDays, setExtensionDays] = useState(30);
  const bulkExtendMutation = trpc.loanModifications.bulkExtendExpiry.useMutation({
    onSuccess: (result) => {
      toast.success(`Expiry extended: ${result.extended} updated, ${result.skipped} skipped`);
      setSelectedIds(new Set());
      setShowExtendDialog(false);
      refetch();
    },
    onError: (err) => toast.error(`Extend expiry failed: ${err.message}`),
  });

  // Single-row snooze expiry mutation
  const snoozeMutation = trpc.loanModifications.snoozeModificationExpiry.useMutation({
    onSuccess: (result) => {
      toast.success(`Expiry extended by ${result.snoozedDays} day(s). New deadline: ${new Date(result.newExpiresAt).toLocaleDateString()}`);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to snooze expiry"),
  });

  function handleExportCsv() {
    const rows = modifications as ModRecord[];
    if (rows.length === 0) { toast.error("No modifications to export"); return; }
    const headers = ["ID","Loan ID","Type","Field","Old Value","New Value","Status","Requested By","Approved By","Date"];
    const csvRows = rows.map((m: ModRecord) => [
      m.id, m.loanId,
      MOD_TYPE_LABELS[m.modType as ModType] ?? m.modType,
      m.fieldName, m.oldValue, m.newValue, m.status,
      m.requestedBy, m.approvedBy ?? "",
      new Date(m.createdAt).toLocaleDateString(),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const csv = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `loan-modifications-${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} rows to CSV`);
  }

  function toggleSelectAll() {
    if (allPendingSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pendingMods.map((m: ModRecord) => m.id)));
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Loan Modifications</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Manage rate changes, term extensions, principal adjustments, and forbearance agreements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExportCsv} disabled={modifications.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          {selectedIds.size > 0 && (
            <>
              <Button
                variant="outline"
                className="border-amber-400 text-amber-700 hover:bg-amber-50"
                onClick={() => bulkApproveMutation.mutate({ ids: Array.from(selectedIds) as string[] })}
                disabled={bulkApproveMutation.isPending}
              >
                <CheckSquare className="h-4 w-4 mr-2" />
                {bulkApproveMutation.isPending ? "Approving…" : `Bulk Approve (${selectedIds.size})`}
              </Button>
              <Button
                variant="outline"
                className="border-orange-400 text-orange-700 hover:bg-orange-50"
                onClick={() => setShowExtendDialog(true)}
              >
                <Timer className="h-4 w-4 mr-2" />
                Extend Expiry ({selectedIds.size})
              </Button>
            </>
          )}
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Request Modification
          </Button>
        </div>
      </div>

      {/* Summary badges */}
      {pendingCount > 0 && (
        <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
          <Clock className="h-4 w-4" />
          <span>
            <strong>{pendingCount}</strong> modification{pendingCount !== 1 ? "s" : ""} pending review
          </span>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={filterType} onValueChange={(v) => setFilterType(v as ModType | "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {(Object.keys(MOD_TYPE_LABELS) as ModType[]).map((t) => (
              <SelectItem key={t} value={t}>
                {MOD_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as ModStatus | "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="pending_approval">Pending Approval</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allPendingSelected}
                  onCheckedChange={toggleSelectAll}
                  aria-label="Select all pending"
                />
              </TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Loan</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Field</TableHead>
              <TableHead>Change</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead
                className="cursor-pointer select-none whitespace-nowrap"
                onClick={() => toggleSort("expires")}
              >
                <span className="inline-flex items-center gap-1">
                  Expires
                  {sortBy === "expires" ? (
                    sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                  ) : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                </span>
              </TableHead>
              <TableHead
                className="cursor-pointer select-none whitespace-nowrap"
                onClick={() => toggleSort("date")}
              >
                <span className="inline-flex items-center gap-1">
                  Requested
                  {sortBy === "date" ? (
                    sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                  ) : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                </span>
              </TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                  Loading modifications…
                </TableCell>
              </TableRow>
            ) : modifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center py-12">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <FileText className="h-8 w-8 opacity-40" />
                    <p className="font-medium">No modifications found</p>
                    <p className="text-sm">
                      {filterType !== "all" || filterStatus !== "all"
                        ? "Try adjusting your filters."
                        : 'Click “Request Modification” to submit the first one.'}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              sortedModifications.map((mod: ModRecord) => {
                const status = mod.status as ModStatus;
                const modType = mod.modType as ModType;
                return (
                  <TableRow key={mod.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setSelectedMod(mod)}>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {mod.status === "pending_approval" && (
                        <Checkbox
                          checked={selectedIds.has(mod.id)}
                          onCheckedChange={() => toggleSelect(mod.id)}
                          aria-label={`Select modification ${mod.id}`}
                        />
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">#{mod.id}</TableCell>
                    <TableCell className="font-medium">#{mod.loanId}</TableCell>
                    <TableCell>{MOD_TYPE_LABELS[modType]}</TableCell>
                    <TableCell className="font-mono text-xs">{mod.fieldName}</TableCell>
                    <TableCell>
                      <span className="text-red-600 line-through text-xs mr-1">{mod.oldValue}</span>
                      <span className="text-green-700 text-xs font-medium">→ {mod.newValue}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[status]}`}
                        >
                          {STATUS_ICONS[status]}
                          {status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                        </span>
                        {isExpiringSoon(mod.expiresAt, status) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                            <AlertTriangle className="h-3 w-3" />
                            Expiring soon
                          </span>
                        )}
                        {(() => {
                          const countdown = getExpiryCountdown(mod.expiresAt, status);
                          if (!countdown) return null;
                          const isExpired = countdown === "Expired";
                          const isUrgent = !isExpired && !countdown.startsWith("Expired") && (() => {
                            const msLeft = mod.expiresAt ? new Date(mod.expiresAt).getTime() - Date.now() : Infinity;
                            return msLeft < 24 * 60 * 60 * 1000;
                          })();
                          return (
                            <span className={`inline-flex items-center gap-1 text-xs font-mono ${
                              isExpired ? "text-red-600" : isUrgent ? "text-orange-600" : "text-amber-700"
                            }`}>
                              <Timer className="h-3 w-3" />
                              {countdown}
                            </span>
                          );
                        })()}
                        {(() => {
                          const extCount = extensionCountMap[String(mod.id)] ?? 0;
                          if (extCount === 0) return null;
                          return (
                            <button
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                              onClick={(e) => { e.stopPropagation(); setSelectedMod(mod); setOpenToHistory(true); }}
                              title="View extension history"
                            >
                              <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <path d="M8 3v5l3 3" strokeLinecap="round" strokeLinejoin="round"/>
                                <circle cx="8" cy="8" r="6"/>
                              </svg>
                              {extCount} ext{extCount !== 1 ? 's' : ''}
                            </button>
                          );
                        })()}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{mod.requestedBy}</TableCell>
                    <TableCell className="text-xs">
                      {mod.expiresAt && mod.status === "pending_approval" ? (
                        <div className="flex flex-col gap-0.5">
                          <span className={`font-medium ${
                            isExpiringSoon(mod.expiresAt, mod.status) ? "text-amber-700" : "text-foreground"
                          }`}>
                            {new Date(mod.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                          </span>
                          {(() => {
                            const cd = getExpiryCountdown(mod.expiresAt, mod.status);
                            if (!cd) return null;
                            const isExpired = cd === "Expired";
                            const msLeft = new Date(mod.expiresAt).getTime() - Date.now();
                            const isUrgent = !isExpired && msLeft < 24 * 60 * 60 * 1000;
                            return (
                              <span className={`font-mono text-xs ${
                                isExpired ? "text-red-600" : isUrgent ? "text-orange-600" : "text-amber-600"
                              }`}>{cd}</span>
                            );
                          })()}
                        </div>
                      ) : mod.expiresAt ? (
                        <span className="text-muted-foreground">
                          {new Date(mod.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(mod.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMod(mod);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {mod.status === "pending_approval" && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel className="text-xs text-muted-foreground">Snooze Expiry</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); snoozeMutation.mutate({ id: mod.id, days: 7 }); }}>
                              Extend by 7 days
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); snoozeMutation.mutate({ id: mod.id, days: 14 }); }}>
                              Extend by 14 days
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); snoozeMutation.mutate({ id: mod.id, days: 30 }); }}>
                              Extend by 30 days
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create dialog */}
      <CreateModificationDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => refetch()}
      />

      {/* Detail drawer */}
      <ModificationDetailDrawer
        mod={selectedMod}
        openToHistory={openToHistory}
        onClose={() => { setSelectedMod(null); setOpenToHistory(false); }}
        onUpdated={() => refetch()}
      />

      {/* Bulk Extend Expiry Dialog */}
      <Dialog open={showExtendDialog} onOpenChange={(o) => !o && setShowExtendDialog(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-orange-600" />
              Extend Expiry for {selectedIds.size} Modification{selectedIds.size !== 1 ? "s" : ""}
            </DialogTitle>
            <DialogDescription>
              Push the auto-rejection deadline forward for all selected{" "}
              <strong>pending approval</strong> modifications. Modifications with other statuses will be skipped.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="extensionDays">Extension (days)</Label>
              <Input
                id="extensionDays"
                type="number"
                min={1}
                max={365}
                value={extensionDays}
                onChange={(e) => setExtensionDays(Math.max(1, Math.min(365, parseInt(e.target.value) || 30)))}
              />
              <p className="text-xs text-muted-foreground">
                Days will be added to the current expiry date (or from today if no expiry is set).
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExtendDialog(false)}>
              Cancel
            </Button>
            <Button
              className="bg-orange-600 hover:bg-orange-700 text-white"
              onClick={() => bulkExtendMutation.mutate({ ids: Array.from(selectedIds) as string[], extensionDays })}
              disabled={bulkExtendMutation.isPending}
            >
              <Timer className="h-4 w-4 mr-2" />
              {bulkExtendMutation.isPending ? "Extending…" : `Extend by ${extensionDays} Day${extensionDays !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
