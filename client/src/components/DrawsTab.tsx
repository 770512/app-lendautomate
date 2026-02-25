import React from "react";
import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { PlusCircle, CheckCircle2, XCircle, Banknote, Eye, AlertTriangle, Paperclip, Trash2, Upload, FileText, Image as ImageIcon, File, X as XIcon, ChevronLeft, ChevronRight, Grid3X3 , History, Clock, MessageSquare, Send, Trash } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Draw {
  id: number;
  drawNumber: number;
  requestedAmount: string | null;
  approvedAmount: string | null;
  disbursedAmount: string | null;
  status: "draft" | "submitted" | "under_review" | "approved" | "disbursed" | "rejected";
  requestedDate: Date | string;
  inspectionDate?: Date | string | null;
  inspectorName?: string | null;
  inspectorReport?: string | null;
  approvedDate?: Date | string | null;
  disbursedDate?: Date | string | null;
  disbursementMethod?: string | null;
  referenceNumber?: string | null;
  notes?: string | null;
  rejectionReason?: string | null;
}

interface DrawStats {
  totalBudget: number;
  holdbackBalance: number;
  totalDisbursed: number;
  totalApproved: number;
  drawCount: number;
  disbursedCount: number;
  maxDraws: number | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(val: string | number | null | undefined): string {
  const n = parseFloat(String(val ?? "0"));
  return isNaN(n) ? "$0" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(val: Date | string | null | undefined): string {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_BADGE: Record<Draw["status"], { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft:        { label: "Draft",        variant: "outline" },
  submitted:    { label: "Submitted",    variant: "secondary" },
  under_review: { label: "Under Review", variant: "secondary" },
  approved:     { label: "Approved",     variant: "default" },
  disbursed:    { label: "Disbursed",    variant: "default" },
  rejected:     { label: "Rejected",     variant: "destructive" },
};

// ─── Sub-dialogs ──────────────────────────────────────────────────────────────

// 1. Request Draw Dialog
function RequestDrawDialog({
  loanId,
  stats,
  open,
  onClose,
}: {
  loanId: number;
  stats: DrawStats;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  // Auto-populate from draw schedule template
  const { data: suggested } = trpc.draws.getSuggestedDrawAmount.useQuery(
    { loanId },
    { enabled: open }
  );
  useEffect(() => {
    if (open && suggested?.suggestedAmount != null && !amount) {
      setAmount(String(suggested.suggestedAmount));
    }
  }, [open, suggested]);

  const create = trpc.draws.create.useMutation({
    onSuccess: () => {
      toast.success("Draw request submitted");
      utils.draws.list.invalidate({ loanId });
      onClose();
      setAmount(""); setDate(new Date().toISOString().slice(0, 10)); setNotes("");
    },
    onError: (e) => toast.error(e.message),
  });

  const remaining = stats.holdbackBalance;
  const requested = parseFloat(amount) || 0;
  const overBudget = requested > remaining;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request Construction Draw</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="rounded-lg bg-muted px-4 py-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Total Budget</span><span className="font-medium">{fmt(stats.totalBudget)}</span></div>
            <div className="flex justify-between mt-1"><span className="text-muted-foreground">Remaining Holdback</span><span className="font-medium text-green-600">{fmt(remaining)}</span></div>
            {stats.maxDraws && <div className="flex justify-between mt-1"><span className="text-muted-foreground">Draws Used</span><span className="font-medium">{stats.drawCount} / {stats.maxDraws}</span></div>}
          </div>
          <div className="space-y-1">
            <Label>Requested Amount *</Label>
            <Input type="number" min="1" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
            {overBudget && <p className="text-xs text-destructive flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Exceeds remaining holdback ({fmt(remaining)})</p>}
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea placeholder="Describe the work completed and draw purpose…" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!amount || overBudget || create.isPending}
            onClick={() => create.mutate({ loanId, requestedAmount: parseFloat(amount), notes: notes || undefined })}
          >
            {create.isPending ? "Submitting…" : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// 2. Review / Inspect Dialog
function ReviewDrawDialog({
  loanId,
  draw,
  open,
  onClose,
}: {
  loanId: number;
  draw: Draw | null;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [inspectionDate, setInspectionDate] = useState("");
  const [inspectorName, setInspectorName] = useState("");
  const [inspectorReport, setInspectorReport] = useState("");

  // For draft draws: submit for review first
  const submitForReview = trpc.draws.submitForReview.useMutation({
    onSuccess: () => {
      toast.success("Draw submitted for review");
      utils.draws.list.invalidate({ loanId });
      onClose();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  // For submitted/under_review draws: update inspection details
  const updateInspection = trpc.draws.updateInspection.useMutation({
    onSuccess: () => {
      toast.success("Inspection recorded — draw marked under review");
      utils.draws.list.invalidate({ loanId });
      onClose();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  if (!draw) return null;

  const isDraft = draw.status === "draft";
  const isPending = submitForReview.isPending || updateInspection.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{isDraft ? "Submit Draw for Review" : "Record Inspection"}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="text-sm text-muted-foreground">Requested: <span className="font-semibold text-foreground">{fmt(draw.requestedAmount)}</span></div>
          {!isDraft && (
            <>
              <div className="space-y-1">
                <Label>Inspection Date *</Label>
                <Input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Inspector Name *</Label>
                <Input placeholder="Inspector full name" value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Inspector Report / Notes</Label>
                <Textarea placeholder="Inspection findings…" value={inspectorReport} onChange={(e) => setInspectorReport(e.target.value)} rows={3} />
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={isPending || (!isDraft && (!inspectionDate || !inspectorName))}
            onClick={() => {
              if (isDraft) {
                submitForReview.mutate({ drawId: draw.id });
              } else {
                updateInspection.mutate({
                  drawId: draw.id,
                  inspectionDate: new Date(inspectionDate).toISOString(),
                  inspectorName,
                  inspectorReport: inspectorReport || undefined,
                });
              }
            }}
          >
            {isPending ? "Saving…" : isDraft ? "Submit for Review" : "Save Inspection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// 3. Approve Dialog
function ApproveDrawDialog({
  loanId,
  draw,
  open,
  onClose,
}: {
  loanId: number;
  draw: Draw | null;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [approvedAmount, setApprovedAmount] = useState("");

  const approve = trpc.draws.approve.useMutation({
    onSuccess: () => {
      toast.success("Draw approved");
      utils.draws.list.invalidate({ loanId });
      onClose();
      setApprovedAmount("");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!draw) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Approve Draw #{draw.drawNumber}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="text-sm text-muted-foreground">Requested: <span className="font-semibold text-foreground">{fmt(draw.requestedAmount)}</span></div>
          <div className="space-y-1">
            <Label>Approved Amount *</Label>
            <Input
              type="number" min="0.01" step="0.01"
              placeholder={draw.requestedAmount ?? "0.00"}
              value={approvedAmount}
              onChange={(e) => setApprovedAmount(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Leave blank to approve the full requested amount.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            className="bg-green-600 hover:bg-green-700"
            disabled={approve.isPending}
            onClick={() => approve.mutate({
              drawId: draw.id,
              approvedAmount: approvedAmount ? parseFloat(approvedAmount) : parseFloat(draw.requestedAmount ?? "0"),
            })}
          >
            {approve.isPending ? "Approving…" : "Approve Draw"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// 4. Disburse Dialog
function DisburseDrawDialog({
  loanId,
  draw,
  open,
  onClose,
}: {
  loanId: number;
  draw: Draw | null;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [disbursedAmount, setDisbursedAmount] = useState("");
  const [disbursedDate, setDisbursedDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<"wire" | "check" | "ach" | "internal">("wire");
  const [reference, setReference] = useState("");

  const disburse = trpc.draws.disburse.useMutation({
    onSuccess: () => {
      toast.success("Draw disbursed and advance transaction posted");
      utils.draws.list.invalidate({ loanId });
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  if (!draw) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Disburse Draw #{draw.drawNumber}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="text-sm text-muted-foreground">Approved: <span className="font-semibold text-foreground">{fmt(draw.approvedAmount)}</span></div>
          <div className="space-y-1">
            <Label>Disbursed Amount *</Label>
            <Input
              type="number" min="0.01" step="0.01"
              placeholder={draw.approvedAmount ?? "0.00"}
              value={disbursedAmount}
              onChange={(e) => setDisbursedAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Disbursement Date *</Label>
            <Input type="date" value={disbursedDate} onChange={(e) => setDisbursedDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Disbursement Method *</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="wire">Wire Transfer</SelectItem>
                <SelectItem value="ach">ACH</SelectItem>
                <SelectItem value="check">Check</SelectItem>
                <SelectItem value="internal">Internal Transfer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Reference Number</Label>
            <Input placeholder="Wire / ACH reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!disbursedAmount || !disbursedDate || disburse.isPending}
            onClick={() => disburse.mutate({
              drawId: draw.id,
              disbursedAmount: parseFloat(disbursedAmount),
              disbursedDate: new Date(disbursedDate).toISOString(),
              disbursementMethod: method,
              referenceNumber: reference || undefined,
            })}
          >
            {disburse.isPending ? "Disbursing…" : "Confirm Disbursement"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// 5. Reject Dialog
function RejectDrawDialog({
  loanId,
  draw,
  open,
  onClose,
}: {
  loanId: number;
  draw: Draw | null;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [reason, setReason] = useState("");

  const reject = trpc.draws.reject.useMutation({
    onSuccess: () => {
      toast.success("Draw rejected");
      utils.draws.list.invalidate({ loanId });
      onClose();
      setReason("");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!draw) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Reject Draw #{draw.drawNumber}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="text-sm text-muted-foreground">Requested: <span className="font-semibold text-foreground">{fmt(draw.requestedAmount)}</span></div>
          <div className="space-y-1">
            <Label>Rejection Reason *</Label>
            <Textarea placeholder="Explain why this draw is being rejected…" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={!reason.trim() || reject.isPending}
            onClick={() => reject.mutate({ drawId: draw.id, rejectionReason: reason })}
          >
            {reject.isPending ? "Rejecting…" : "Reject Draw"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Attachments Panel ────────────────────────────────────────────────────────
const CATEGORY_LABELS: Record<string, string> = {
  inspection_report: "Inspection Report",
  draw_request: "Draw Request",
  invoice: "Invoice",
  photo: "Photo",
  other: "Other",
};

// ── Photo Lightbox ────────────────────────────────────────────────────────────
function PhotoLightbox({ photos, initialIndex, onClose }: {
  photos: Array<{ id: number; fileUrl: string; fileName: string }>;
  initialIndex: number;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(initialIndex);
  const photo = photos[idx];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIdx(i => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setIdx(i => Math.min(photos.length - 1, i + 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photos.length, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85" onClick={onClose}>
      <div className="relative max-w-4xl w-full mx-4" onClick={e => e.stopPropagation()}>
        {/* Close */}
        <button className="absolute -top-10 right-0 text-white/80 hover:text-white" onClick={onClose}>
          <XIcon className="h-6 w-6" />
        </button>
        {/* Counter */}
        <div className="absolute -top-8 left-0 text-white/70 text-sm">{idx + 1} / {photos.length} — {photo.fileName}</div>
        {/* Image */}
        <img src={photo.fileUrl} alt={photo.fileName} className="w-full max-h-[75vh] object-contain rounded-lg" />
        {/* Prev/Next */}
        {idx > 0 && (
          <button className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5" onClick={() => setIdx(i => i - 1)}>
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {idx < photos.length - 1 && (
          <button className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5" onClick={() => setIdx(i => i + 1)}>
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
        {/* Thumbnail strip */}
        {photos.length > 1 && (
          <div className="flex gap-2 mt-3 overflow-x-auto pb-1 justify-center">
            {photos.map((p, i) => (
              <button key={p.id} onClick={() => setIdx(i)}
                className={`shrink-0 w-14 h-14 rounded border-2 overflow-hidden transition-all ${
                  i === idx ? "border-white" : "border-transparent opacity-60 hover:opacity-100"
                }`}>
                <img src={p.fileUrl} alt={p.fileName} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AttachmentsPanel({ drawId, loanId }: { drawId: number; loanId: number }) {
  const utils = trpc.useUtils();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState<"inspection_report" | "draw_request" | "invoice" | "photo" | "other">("other");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const { data: attachments, isLoading } = trpc.draws.listAttachments.useQuery({ drawId });
  const deleteAttachment = trpc.draws.deleteAttachment.useMutation({
    onSuccess: () => { utils.draws.listAttachments.invalidate({ drawId }); toast.success("Attachment removed"); },
    onError: (e) => toast.error(e.message),
  });
  const uploadAttachment = trpc.draws.uploadAttachment.useMutation({
    onSuccess: () => { utils.draws.listAttachments.invalidate({ drawId }); toast.success("File uploaded"); setUploading(false); },
    onError: (e) => { toast.error(e.message); setUploading(false); },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { toast.error("File must be under 20 MB"); return; }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadAttachment.mutate({ drawId, loanId, fileName: file.name, mimeType: file.type, fileSize: file.size, fileDataBase64: base64, category });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function getFileIcon(mimeType: string) {
    if (mimeType.startsWith("image/")) return <ImageIcon className="h-4 w-4 text-blue-500" />;
    if (mimeType === "application/pdf") return <FileText className="h-4 w-4 text-red-500" />;
    return <File className="h-4 w-4 text-muted-foreground" />;
  }

  const photos = (attachments ?? []).filter(a => a.mimeType.startsWith("image/"));
  const nonPhotos = (attachments ?? []).filter(a => !a.mimeType.startsWith("image/"));
  const hasPhotos = photos.length > 0;

  return (
    <div className="pt-3 border-t mt-3">
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium flex items-center gap-1.5">
          <Paperclip className="h-4 w-4" /> Attachments
          {hasPhotos && (
            <button
              onClick={() => setViewMode(m => m === "grid" ? "list" : "grid")}
              className={`ml-1 p-0.5 rounded transition-colors ${
                viewMode === "grid" ? "text-indigo-500" : "text-muted-foreground hover:text-foreground"
              }`}
              title={viewMode === "grid" ? "Switch to list view" : "Switch to photo grid"}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
        <div className="flex items-center gap-2">
          <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
            <SelectTrigger className="h-7 text-xs w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5 mr-1" />{uploading ? "Uploading…" : "Upload"}
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={uploading} title="Take photo with camera" onClick={() => { setCategory("photo"); cameraInputRef.current?.click(); }}>
            <ImageIcon className="h-3.5 w-3.5 mr-1" />Photo
          </Button>
          <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx" onChange={handleFileChange} />
          <input ref={cameraInputRef} type="file" className="hidden" accept="image/*" capture="environment" onChange={handleFileChange} />
        </div>
      </div>

      {isLoading ? <Skeleton className="h-10 w-full" /> : !attachments?.length ? (
        <p className="text-xs text-muted-foreground py-2">No attachments yet. Upload inspection reports, draw requests, invoices, or photos.</p>
      ) : (
        <div className="space-y-3">
          {/* Photo grid section */}
          {hasPhotos && viewMode === "grid" && (
            <div>
              <p className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1">
                <ImageIcon className="h-3.5 w-3.5" /> {photos.length} photo{photos.length !== 1 ? "s" : ""} — click to view
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {photos.map((p, i) => (
                  <div key={p.id} className="relative group aspect-square rounded overflow-hidden bg-muted cursor-pointer"
                    onClick={() => setLightboxIdx(i)}>
                    <img src={p.fileUrl} alt={p.fileName}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end">
                      <span className="text-white text-[10px] truncate px-1 pb-0.5 opacity-0 group-hover:opacity-100 transition-opacity">{p.fileName}</span>
                    </div>
                    <button
                      className="absolute top-0.5 right-0.5 bg-black/60 hover:bg-destructive text-white rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={e => { e.stopPropagation(); deleteAttachment.mutate({ attachmentId: p.id }); }}
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* List view for photos (when not in grid mode) */}
          {hasPhotos && viewMode === "list" && (
            <ul className="space-y-1.5">
              {photos.map((a, i) => (
                <li key={a.id} className="flex items-center gap-2 rounded bg-muted/50 px-2 py-1.5 text-xs">
                  <button onClick={() => setLightboxIdx(i)} className="shrink-0 w-8 h-8 rounded overflow-hidden border border-border">
                    <img src={a.fileUrl} alt={a.fileName} className="w-full h-full object-cover" />
                  </button>
                  <button onClick={() => setLightboxIdx(i)} className="flex-1 truncate hover:underline text-foreground text-left">{a.fileName}</button>
                  <span className="text-muted-foreground shrink-0">{CATEGORY_LABELS[a.category] ?? a.category}</span>
                  <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => deleteAttachment.mutate({ attachmentId: a.id })}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {/* Non-photo files always in list view */}
          {nonPhotos.length > 0 && (
            <ul className="space-y-1.5">
              {nonPhotos.map((a) => (
                <li key={a.id} className="flex items-center gap-2 rounded bg-muted/50 px-2 py-1.5 text-xs">
                  {getFileIcon(a.mimeType)}
                  <a href={a.fileUrl} target="_blank" rel="noopener noreferrer" className="flex-1 truncate hover:underline text-foreground">{a.fileName}</a>
                  <span className="text-muted-foreground shrink-0">{CATEGORY_LABELS[a.category] ?? a.category}</span>
                  <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => deleteAttachment.mutate({ attachmentId: a.id })}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIdx !== null && photos.length > 0 && (
        <PhotoLightbox
          photos={photos}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </div>
  );
}

// 6. View Detail Dialog
// ─── Status History Timeline ─────────────────────────────────────────────────

// ─── Comments Panel ───────────────────────────────────────────────────────────
const REACTION_EMOJIS = ["👍", "✅", "🔍", "❓", "⚠️"];

function CommentsPanel({ drawId, loanId }: { drawId: number; loanId: number }) {
  const [search, setSearch] = useState("");
  const utils = trpc.useUtils();
  const { data: comments, isLoading } = trpc.draws.listComments.useQuery({ drawId });
  const { data: reactions } = trpc.draws.listReactions.useQuery({ drawId });
  const addReaction = trpc.draws.addReaction.useMutation({ onSuccess: () => utils.draws.listReactions.invalidate({ drawId }) });
  const removeReaction = trpc.draws.removeReaction.useMutation({ onSuccess: () => utils.draws.listReactions.invalidate({ drawId }) });
  const { data: mentionableUsers } = trpc.draws.getMentionableUsers.useQuery();
  const [body, setBody] = useState("");
  // @mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState(0);
  const [mentionIdx, setMentionIdx] = useState(0);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const mentionSuggestions = React.useMemo(() => {
    if (mentionQuery === null || !mentionableUsers) return [];
    const q = mentionQuery.toLowerCase();
    return mentionableUsers.filter(u => u.name?.toLowerCase().includes(q)).slice(0, 6);
  }, [mentionQuery, mentionableUsers]);

  function handleBodyChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setBody(val);
    // Detect @mention trigger
    const cursor = e.target.selectionStart ?? val.length;
    const textBefore = val.slice(0, cursor);
    const atMatch = textBefore.match(/@([A-Za-z0-9 ]*)$/);
    if (atMatch) {
      setMentionQuery(atMatch[1]);
      setMentionStart(cursor - atMatch[0].length);
      setMentionIdx(0);
    } else {
      setMentionQuery(null);
    }
  }

  function insertMention(name: string) {
    const before = body.slice(0, mentionStart);
    const after = body.slice(textareaRef.current?.selectionStart ?? body.length);
    const newBody = `${before}@${name} ${after}`;
    setBody(newBody);
    setMentionQuery(null);
    setTimeout(() => {
      if (textareaRef.current) {
        const pos = before.length + name.length + 2;
        textareaRef.current.setSelectionRange(pos, pos);
        textareaRef.current.focus();
      }
    }, 0);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setMentionIdx(i => Math.min(i + 1, mentionSuggestions.length - 1)); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setMentionIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); insertMention(mentionSuggestions[mentionIdx]?.name ?? ""); return; }
      if (e.key === "Escape") { setMentionQuery(null); return; }
    }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && body.trim()) {
      e.preventDefault();
      addComment.mutate({ drawId, loanId, body: body.trim() });
    }
  }

  const addComment = trpc.draws.addComment.useMutation({
    onSuccess: () => {
      setBody("");
      setMentionQuery(null);
      utils.draws.listComments.invalidate({ drawId });
    },
    onError: (e) => { toast.error(e.message); },
  });
  const deleteComment = trpc.draws.deleteComment.useMutation({
    onSuccess: () => utils.draws.listComments.invalidate({ drawId }),
    onError: (e) => toast.error(e.message),
  });
  function fmtTime(d: Date | string) {
    const dt = new Date(d);
    return dt.toLocaleDateString() + " " + dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  // Highlight @mentions in comment body
  function renderBody(text: string) {
    const parts = text.split(/(@[A-Za-z0-9 ._-]+)/g);
    return parts.map((p, i) =>
      p.startsWith("@") ? <span key={i} className="text-primary font-medium">{p}</span> : <React.Fragment key={i}>{p}</React.Fragment>
    );
  }
  const filteredComments = comments?.filter(c =>
    !search || c.body.toLowerCase().includes(search.toLowerCase()) || (c.userName ?? "").toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  function getReactionsForComment(commentId: number) {
    if (!reactions) return {};
    const map: Record<string, { count: number; myReaction: boolean }> = {};
    for (const r of reactions.filter(r => r.commentId === commentId)) {
      if (!map[r.emoji]) map[r.emoji] = { count: 0, myReaction: false };
      map[r.emoji].count++;
    }
    return map;
  }

  return (
    <div className="space-y-3">
      {/* Search filter */}
      <div className="relative">
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search comments…"
          className="h-7 text-xs pl-7"
        />
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">🔎</span>
        {search && (
          <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setSearch("")}>
            <XIcon className="w-3 h-3" />
          </button>
        )}
      </div>
      {isLoading ? (
        <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      ) : comments && comments.length > 0 ? (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {filteredComments.length === 0 && search ? (
            <p className="text-xs text-muted-foreground py-1">No comments match "{search}"</p>
          ) : filteredComments.map(c => {
            const reactionMap = getReactionsForComment(c.id);
            return (
              <div key={c.id} className="rounded-md bg-muted/50 border px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-xs">{c.userName ?? "Unknown"}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{fmtTime(c.createdAt)}</span>
                    <button
                      className="text-muted-foreground hover:text-destructive transition-colors p-0.5 rounded"
                      onClick={() => deleteComment.mutate({ commentId: c.id })}
                      disabled={deleteComment.isPending}
                      title="Delete comment"
                    >
                      <Trash className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap">{renderBody(c.body)}</p>
                {/* Reaction bar */}
                <div className="flex flex-wrap gap-1 mt-1.5 items-center">
                  {Object.entries(reactionMap).map(([emoji, { count, myReaction }]) => (
                    <button
                      key={emoji}
                      onClick={() => myReaction
                        ? removeReaction.mutate({ commentId: c.id, emoji })
                        : addReaction.mutate({ commentId: c.id, drawId, emoji })
                      }
                      className={`text-xs px-1.5 py-0.5 rounded-full border transition-colors ${myReaction ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border hover:bg-accent"}`}
                      title={myReaction ? "Remove reaction" : "Add reaction"}
                    >
                      {emoji} {count}
                    </button>
                  ))}
                  {/* Add reaction picker */}
                  <div className="relative group">
                    <button className="text-xs px-1.5 py-0.5 rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                      +
                    </button>
                    <div className="absolute left-0 bottom-full mb-1 hidden group-hover:flex gap-0.5 bg-popover border rounded-md shadow-md p-1 z-50">
                      {REACTION_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          className="text-sm hover:scale-125 transition-transform px-0.5"
                          onMouseDown={e => { e.preventDefault(); addReaction.mutate({ commentId: c.id, drawId, emoji }); }}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-2">No comments yet. Be the first to add a note.</p>
      )}
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <Textarea
            ref={textareaRef}
            value={body}
            onChange={handleBodyChange}
            onKeyDown={handleKeyDown}
            placeholder="Add a note or comment… type @ to mention a colleague"
            className="text-sm min-h-[60px] resize-none"
          />
          {mentionSuggestions.length > 0 && (
            <div className="absolute left-0 bottom-full mb-1 z-50 bg-popover border rounded-md shadow-md min-w-[180px] max-w-[260px] overflow-hidden">
              {mentionSuggestions.map((u, i) => (
                <button
                  key={u.id}
                  type="button"
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-accent ${i === mentionIdx ? "bg-accent" : ""}`}
                  onMouseDown={e => { e.preventDefault(); insertMention(u.name ?? ""); }}
                >
                  {u.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <Button
          size="sm"
          className="self-end"
          disabled={!body.trim() || addComment.isPending}
          onClick={() => addComment.mutate({ drawId, loanId, body: body.trim() })}
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Ctrl+Enter to submit · Type @ to mention a colleague</p>
    </div>
  );
}

function StatusHistoryPanel({ drawId }: { drawId: number }) {
  const { data: history, isLoading } = trpc.draws.getStatusHistory.useQuery({ drawId });
  const STATUS_COLORS: Record<string, string> = {
    draft: "bg-gray-400",
    submitted: "bg-blue-500",
    under_review: "bg-yellow-500",
    approved: "bg-green-500",
    disbursed: "bg-emerald-600",
    rejected: "bg-red-500",
  };
  const STATUS_LABELS: Record<string, string> = {
    draft: "Draft", submitted: "Submitted", under_review: "Under Review",
    approved: "Approved", disbursed: "Disbursed", rejected: "Rejected",
  };
  if (isLoading) return <div className="py-2 text-xs text-muted-foreground flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 animate-spin" />Loading history...</div>;
  if (!history || history.length === 0) return (
    <div className="py-3 text-center text-xs text-muted-foreground border rounded-md bg-muted/30">
      <History className="w-4 h-4 mx-auto mb-1 opacity-40" />No status history yet
    </div>
  );
  return (
    <div className="space-y-0">
      {history.map((entry, i) => (
        <div key={entry.id} className="flex gap-3 items-start">
          <div className="flex flex-col items-center">
            <div className={`w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0 ${STATUS_COLORS[entry.toStatus] ?? "bg-gray-400"}`} />
            {i < history.length - 1 && <div className="w-px flex-1 bg-border mt-1 mb-0" style={{ minHeight: 20 }} />}
          </div>
          <div className="pb-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold">{STATUS_LABELS[entry.toStatus] ?? entry.toStatus}</span>
              {entry.fromStatus && <span className="text-xs text-muted-foreground">← {STATUS_LABELS[entry.fromStatus] ?? entry.fromStatus}</span>}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {entry.changedByName && <span className="font-medium text-foreground">{entry.changedByName}</span>}
              {entry.changedByName && " · "}
              {new Date(entry.changedAt).toLocaleString()}
            </div>
            {entry.notes && <div className="mt-1 text-xs bg-muted rounded px-2 py-1 text-muted-foreground line-clamp-2">{entry.notes}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
function ViewDrawDialog({ draw, open, onClose, loanId }: { draw: Draw | null; open: boolean; onClose: () => void; loanId: number }) {
  if (!draw) return null;
  const badge = STATUS_BADGE[draw.status];
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Draw #{draw.drawNumber}
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 py-2 text-sm">
          <div><span className="text-muted-foreground">Requested</span><div className="font-medium">{fmt(draw.requestedAmount)}</div></div>
          <div><span className="text-muted-foreground">Request Date</span><div className="font-medium">{fmtDate(draw.requestedDate)}</div></div>
          {draw.approvedAmount && <><div><span className="text-muted-foreground">Approved</span><div className="font-medium text-green-600">{fmt(draw.approvedAmount)}</div></div><div><span className="text-muted-foreground">Approved Date</span><div className="font-medium">{fmtDate(draw.approvedDate)}</div></div></>}
          {draw.disbursedAmount && <><div><span className="text-muted-foreground">Disbursed</span><div className="font-medium">{fmt(draw.disbursedAmount)}</div></div><div><span className="text-muted-foreground">Disbursed Date</span><div className="font-medium">{fmtDate(draw.disbursedDate)}</div></div></>}
          {draw.disbursementMethod && <div><span className="text-muted-foreground">Method</span><div className="font-medium capitalize">{draw.disbursementMethod}</div></div>}
          {draw.referenceNumber && <div><span className="text-muted-foreground">Reference</span><div className="font-medium">{draw.referenceNumber}</div></div>}
          {draw.inspectorName && <div className="col-span-2"><span className="text-muted-foreground">Inspector</span><div className="font-medium">{draw.inspectorName} {draw.inspectionDate ? `— ${fmtDate(draw.inspectionDate)}` : ""}</div></div>}
          {draw.inspectorReport && <div className="col-span-2"><span className="text-muted-foreground">Inspection Report</span><div className="mt-1 rounded bg-muted p-2 text-xs">{draw.inspectorReport}</div></div>}
          {draw.notes && <div className="col-span-2"><span className="text-muted-foreground">Notes</span><div className="mt-1 rounded bg-muted p-2 text-xs">{draw.notes}</div></div>}
          {draw.rejectionReason && <div className="col-span-2"><span className="text-muted-foreground text-destructive">Rejection Reason</span><div className="mt-1 rounded bg-destructive/10 p-2 text-xs text-destructive">{draw.rejectionReason}</div></div>}
        </div>
        <AttachmentsPanel drawId={draw.id} loanId={loanId} />
        {/* ── Status History Timeline ─────────────────────────────────── */}
        <div className="pt-2">
          <div className="flex items-center gap-2 mb-2">
            <History className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Status History</span>
          </div>
          <StatusHistoryPanel drawId={draw.id} />
        </div>
        {/* ── Comments Thread ─────────────────────────────────────────── */}
        <div className="pt-2">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Comments</span>
          </div>
          <CommentsPanel drawId={draw.id} loanId={loanId} />
        </div>
        <DialogFooter className="pt-2"><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main DrawsTab ────────────────────────────────────────────────────────────

// --- Budget Donut Chart ---
function BudgetDonutChart({ disbursed, approved, remaining }: { disbursed: number; approved: number; remaining: number }) {
  const total = disbursed + approved + remaining;
  if (total <= 0) return null;
  const chartData = [
    { name: "Disbursed", value: disbursed, color: "#22c55e" },
    { name: "Approved (Pending)", value: approved, color: "#f59e0b" },
    { name: "Remaining", value: remaining, color: "#e5e7eb" },
  ].filter(d => d.value > 0);
  function fmtShort(n: number) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
    return `$${n.toFixed(0)}`;
  }
  const pct = total > 0 ? Math.round((disbursed / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div style={{ width: 80, height: 80 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={22} outerRadius={36} dataKey="value" strokeWidth={1}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number, name: string) => [fmtShort(value), name]} contentStyle={{ fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="text-xs space-y-1">
        <div className="font-semibold text-sm">{pct}% disbursed</div>
        <div className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-green-500" />{fmtShort(disbursed)} disbursed</div>
        {approved > 0 && <div className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-amber-400" />{fmtShort(approved)} approved</div>}
        <div className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-gray-200" />{fmtShort(remaining)} remaining</div>
      </div>
    </div>
  );
}
export function DrawsTab({ loanId }: { loanId: number }) {
  const { data, isLoading } = trpc.draws.list.useQuery({ loanId });

  const [showRequest, setShowRequest] = useState(false);
  const [reviewDraw, setReviewDraw] = useState<Draw | null>(null);
  const [approveDraw, setApproveDraw] = useState<Draw | null>(null);
  const [disburseDraw, setDisburseDraw] = useState<Draw | null>(null);
  const [rejectDraw, setRejectDraw] = useState<Draw | null>(null);
  const [viewDraw, setViewDraw] = useState<Draw | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!data?.isConstructionLoan) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
        <Banknote className="h-10 w-10 mb-3 opacity-30" />
        <p className="text-sm">Construction draws are only available for construction, rehab, and fix-and-flip loans.</p>
      </div>
    );
  }

  const { draws, stats } = data;
  const budgetPct = stats.totalBudget > 0 ? Math.min(100, (stats.totalDisbursed / stats.totalBudget) * 100) : 0;
  const approvedPct = stats.totalBudget > 0 ? Math.min(100, ((stats.totalDisbursed + stats.totalApproved) / stats.totalBudget) * 100) : 0;

  const canRequestMore = stats.maxDraws === null || stats.drawCount < stats.maxDraws;

  return (
    <div className="space-y-6 p-1">
      {/* Budget Summary Bar */}
      <div className="rounded-lg border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-base">Construction Budget</h3>
          <Button size="sm" onClick={() => setShowRequest(true)} disabled={!canRequestMore || stats.holdbackBalance <= 0}>
            <PlusCircle className="h-4 w-4 mr-1" />
            Request Draw
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
          <div><div className="text-muted-foreground text-xs">Total Budget</div><div className="font-semibold text-base">{fmt(stats.totalBudget)}</div></div>
          <div><div className="text-muted-foreground text-xs">Disbursed</div><div className="font-semibold text-base text-green-600">{fmt(stats.totalDisbursed)}</div></div>
          <div><div className="text-muted-foreground text-xs">Approved (Pending)</div><div className="font-semibold text-base text-amber-600">{fmt(stats.totalApproved)}</div></div>
          <div><div className="text-muted-foreground text-xs">Remaining Holdback</div><div className="font-semibold text-base">{fmt(stats.holdbackBalance)}</div></div>
        </div>
        {/* Donut chart + stacked progress bar */}
        <div className="flex items-start gap-6 flex-wrap">
          <BudgetDonutChart disbursed={stats.totalDisbursed} approved={stats.totalApproved} remaining={stats.holdbackBalance} />
          <div className="flex-1 min-w-[160px] space-y-2 pt-1">
            <div className="relative h-3 rounded-full bg-muted overflow-hidden">
              <div className="absolute inset-y-0 left-0 bg-amber-400 rounded-full transition-all" style={{ width: `${approvedPct}%` }} />
              <div className="absolute inset-y-0 left-0 bg-green-500 rounded-full transition-all" style={{ width: `${budgetPct}%` }} />
            </div>
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-green-500" />Disbursed {budgetPct.toFixed(0)}%</span>
              <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-amber-400" />Approved</span>
              {stats.maxDraws && <span className="ml-auto">{stats.drawCount} / {stats.maxDraws} draws used</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Draw List */}
      {draws.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground border rounded-lg">
          <Banknote className="h-8 w-8 mb-2 opacity-30" />
          <p className="text-sm">No draws requested yet.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowRequest(true)} disabled={!canRequestMore}>
            <PlusCircle className="h-4 w-4 mr-1" />Request First Draw
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {draws.map((draw) => {
            const badge = STATUS_BADGE[draw.status as Draw["status"]];
            return (
              <div key={draw.id} className="rounded-lg border bg-card px-5 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">Draw #{draw.drawNumber}</span>
                    <Badge variant={badge.variant} className="text-xs">{badge.label}</Badge>
                  </div>
                  <div className="flex gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                    <span>Requested: <span className="text-foreground font-medium">{fmt(draw.requestedAmount)}</span></span>
                    {draw.approvedAmount && <span>Approved: <span className="text-green-600 font-medium">{fmt(draw.approvedAmount)}</span></span>}
                    {draw.disbursedAmount && <span>Disbursed: <span className="text-green-700 font-medium">{fmt(draw.disbursedAmount)}</span></span>}
                    <span>{fmtDate(draw.requestedDate)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="ghost" size="icon" title="View Details" onClick={() => setViewDraw(draw as Draw)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  {(draw.status === "submitted" || draw.status === "draft") && (
                    <Button variant="ghost" size="icon" title="Mark Under Review" onClick={() => setReviewDraw(draw as Draw)}>
                      <Eye className="h-4 w-4 text-blue-500" />
                    </Button>
                  )}
                  {(draw.status === "submitted" || draw.status === "under_review") && (
                    <>
                      <Button variant="ghost" size="icon" title="Approve" onClick={() => setApproveDraw(draw as Draw)}>
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button variant="ghost" size="icon" title="Reject" onClick={() => setRejectDraw(draw as Draw)}>
                        <XCircle className="h-4 w-4 text-destructive" />
                      </Button>
                    </>
                  )}
                  {draw.status === "approved" && (
                    <Button size="sm" onClick={() => setDisburseDraw(draw as Draw)}>
                      <Banknote className="h-4 w-4 mr-1" />Disburse
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dialogs */}
      <RequestDrawDialog loanId={loanId} stats={stats} open={showRequest} onClose={() => setShowRequest(false)} />
      <ReviewDrawDialog loanId={loanId} draw={reviewDraw} open={!!reviewDraw} onClose={() => setReviewDraw(null)} />
      <ApproveDrawDialog loanId={loanId} draw={approveDraw} open={!!approveDraw} onClose={() => setApproveDraw(null)} />
      <DisburseDrawDialog loanId={loanId} draw={disburseDraw} open={!!disburseDraw} onClose={() => setDisburseDraw(null)} />
      <RejectDrawDialog loanId={loanId} draw={rejectDraw} open={!!rejectDraw} onClose={() => setRejectDraw(null)} />
      <ViewDrawDialog draw={viewDraw} open={!!viewDraw} onClose={() => setViewDraw(null)} loanId={loanId} />
    </div>
  );
}
