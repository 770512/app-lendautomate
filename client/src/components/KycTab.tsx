import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ShieldCheck, ShieldX, ShieldAlert, Clock, Plus, CheckCircle2,
  XCircle, AlertCircle, AlertTriangle, User, Eye, RefreshCw, Upload, Camera,
  FileImage, Trash2, ChevronRight, Scan,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type VerificationStatus = "pending" | "in_progress" | "approved" | "declined" | "needs_review" | "expired";
type RiskLevel = "low" | "medium" | "high" | "unknown";

interface Check {
  name: string;
  status: "passed" | "failed" | "pending";
  detail: string;
}

interface Verification {
  id: number;
  subjectType: string;
  subjectName: string;
  subjectEmail?: string | null;
  provider: string;
  providerInquiryId?: string | null;
  status: VerificationStatus;
  riskLevel?: RiskLevel | null;
  watchlistHit: boolean;
  idVerified: boolean;
  selfieVerified: boolean;
  addressVerified: boolean;
  checksDetail: Check[];
  declineReasons: string[];
  reviewNotes?: string | null;
  completedAt?: Date | string | null;
  createdAt: Date | string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<VerificationStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending:      { label: "Pending",       color: "bg-slate-100 text-slate-700",   icon: <Clock className="h-3 w-3" /> },
  in_progress:  { label: "In Progress",   color: "bg-blue-100 text-blue-700",     icon: <RefreshCw className="h-3 w-3" /> },
  approved:     { label: "Approved",      color: "bg-emerald-100 text-emerald-700", icon: <ShieldCheck className="h-3 w-3" /> },
  declined:     { label: "Declined",      color: "bg-red-100 text-red-700",       icon: <ShieldX className="h-3 w-3" /> },
  needs_review: { label: "Needs Review",  color: "bg-amber-100 text-amber-700",   icon: <ShieldAlert className="h-3 w-3" /> },
  expired:      { label: "Expired",       color: "bg-gray-100 text-gray-500",     icon: <Clock className="h-3 w-3" /> },
};

const RISK_CONFIG: Record<RiskLevel, { label: string; color: string }> = {
  low:     { label: "Low Risk",     color: "text-emerald-600" },
  medium:  { label: "Medium Risk",  color: "text-amber-600" },
  high:    { label: "High Risk",    color: "text-red-600" },
  unknown: { label: "Unknown",      color: "text-slate-500" },
};

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ─── Document type config ─────────────────────────────────────────────────────

const DOC_TYPE_CONFIG: Record<string, { label: string; hint: string; icon: React.ReactNode; isSelfie: boolean }> = {
  id_front:          { label: "ID Front",          hint: "Front side of government-issued ID (driver's license, state ID)",  icon: <FileImage className="h-4 w-4" />, isSelfie: false },
  id_back:           { label: "ID Back",           hint: "Back side of government-issued ID",                                  icon: <FileImage className="h-4 w-4" />, isSelfie: false },
  passport:          { label: "Passport",          hint: "Photo page of a valid passport",                                    icon: <FileImage className="h-4 w-4" />, isSelfie: false },
  drivers_license:   { label: "Driver's License", hint: "Front of driver's license (back will be requested separately)",     icon: <FileImage className="h-4 w-4" />, isSelfie: false },
  selfie:            { label: "Selfie",            hint: "Clear photo of your face — no sunglasses, hats, or filters",        icon: <Camera className="h-4 w-4" />,    isSelfie: true  },
  liveness_video:    { label: "Liveness Check",   hint: "Short video (3–5 sec) turning your head left then right",            icon: <Camera className="h-4 w-4" />,    isSelfie: true  },
  proof_of_address:  { label: "Proof of Address", hint: "Utility bill, bank statement, or lease (dated within 90 days)",     icon: <FileImage className="h-4 w-4" />, isSelfie: false },
  other:             { label: "Other Document",   hint: "Any additional supporting document",                                 icon: <FileImage className="h-4 w-4" />, isSelfie: false },
};

const DOC_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending:    { label: "Pending",    color: "bg-slate-100 text-slate-600" },
  processing: { label: "Processing", color: "bg-blue-100 text-blue-700" },
  passed:     { label: "Passed",     color: "bg-emerald-100 text-emerald-700" },
  failed:     { label: "Failed",     color: "bg-red-100 text-red-700" },
  review:     { label: "Review",     color: "bg-amber-100 text-amber-700" },
};

// ─── Document Verification Dialog ────────────────────────────────────────────

type DocStep = "select_type" | "upload" | "result";

function DocumentVerificationDialog({ verificationId, onSuccess, initialDocType, triggerLabel, triggerVariant }: { verificationId: number; onSuccess: () => void; initialDocType?: string; triggerLabel?: React.ReactNode; triggerVariant?: "outline" | "ghost" | "default" }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<DocStep>("select_type");
  const [docType, setDocType] = useState<string>(initialDocType ?? "id_front");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<{ status: string; confidenceScore: number | null; livenessScore: number | null; failureReason: string | null; extractedData: Record<string, string> | null } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadToS3 = trpc.kyc.uploadToS3.useMutation();
  const uploadDoc = trpc.kyc.uploadDocument.useMutation({
    onSuccess: (res) => {
      setUploadResult(res as any);
      setStep("result");
      setUploadProgress(0);
      onSuccess();
    },
    onError: (e) => { toast.error(e.message); setUploadProgress(0); },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast.error("File too large — max 15 MB"); return; }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setUploadProgress(10);
    const timer = setInterval(() => setUploadProgress((p) => Math.min(p + 12, 60)), 300);
    try {
      // Step 1: Read file as base64
      const fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(selectedFile);
      });

      // Step 2: Upload to S3 via server-side storagePut
      clearInterval(timer);
      setUploadProgress(65);
      const { fileKey, fileUrl } = await uploadToS3.mutateAsync({
        verificationId,
        documentType: docType as any,
        fileBase64,
        mimeType: selectedFile.type,
        originalFilename: selectedFile.name,
      });

      // Step 3: Run document analysis with the real S3 URL
      setUploadProgress(90);
      await uploadDoc.mutateAsync({
        verificationId,
        documentType: docType as any,
        fileUrl,
        fileKey,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        fileSizeBytes: selectedFile.size,
      });
    } catch {
      clearInterval(timer);
      setUploadProgress(0);
    }
  }

  function handleClose() {
    setOpen(false);
    setStep("select_type");
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadProgress(0);
    setUploadResult(null);
  }

  const dtc = DOC_TYPE_CONFIG[docType];

  // When opened via re-upload, skip to upload step if initialDocType is set
  function handleOpenChange(v: boolean) {
    if (!v) { handleClose(); return; }
    if (initialDocType) {
      setDocType(initialDocType);
      setStep("upload");
    } else {
      setStep("select_type");
    }
    setOpen(true);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant ?? "outline"} size="sm" className="gap-1">
          {triggerLabel ?? <><Scan className="h-3.5 w-3.5" /> Upload ID / Selfie</>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Document Verification</DialogTitle>
        </DialogHeader>

        {/* Step 1: Select document type */}
        {step === "select_type" && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Select the type of document to upload for this verification.</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(DOC_TYPE_CONFIG).map(([key, cfg]) => (
                <button
                  key={key}
                  onClick={() => setDocType(key)}
                  className={`flex items-center gap-2 p-3 rounded-lg border text-left text-sm transition-colors ${
                    docType === key ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/50"
                  }`}
                >
                  {cfg.icon}
                  <span className="font-medium">{cfg.label}</span>
                  {cfg.isSelfie && <Camera className="h-3 w-3 ml-auto text-muted-foreground" />}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground bg-slate-50 rounded p-2">{dtc.hint}</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={() => setStep("upload")}>
                Continue <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Upload */}
        {step === "upload" && (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-2 text-sm">
              {dtc.icon}
              <span className="font-medium">{dtc.label}</span>
              <span className="text-muted-foreground">— {dtc.hint}</span>
            </div>

            {/* Drop zone */}
            <div
              className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/60 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              {previewUrl ? (
                <div className="space-y-2">
                  {selectedFile?.type.startsWith("image/") ? (
                    <img src={previewUrl} alt="Preview" className="max-h-40 mx-auto rounded object-contain" />
                  ) : (
                    <div className="text-4xl">📄</div>
                  )}
                  <p className="text-xs text-muted-foreground">{selectedFile?.name} ({((selectedFile?.size ?? 0) / 1024).toFixed(0)} KB)</p>
                  <p className="text-xs text-primary underline">Click to replace</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-medium">Click to select file</p>
                  <p className="text-xs text-muted-foreground">JPG, PNG, PDF, WebP — max 15 MB</p>
                </div>
              )}
              <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={handleFileChange} />
            </div>

            {uploadProgress > 0 && (
              <div className="space-y-1">
                <Progress value={uploadProgress} className="h-1.5" />
                <p className="text-xs text-muted-foreground text-center">Uploading and analyzing...</p>
              </div>
            )}

            <div className="flex justify-between gap-2">
              <Button variant="outline" onClick={() => setStep("select_type")}>Back</Button>
              <Button disabled={!selectedFile || uploadDoc.isPending} onClick={handleUpload}>
                {uploadDoc.isPending ? "Analyzing..." : "Upload & Verify"}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Result */}
        {step === "result" && uploadResult && (
          <div className="space-y-4 py-2">
            <div className={`rounded-lg p-4 text-center ${
              uploadResult.status === "passed" ? "bg-emerald-50 border border-emerald-200" :
              uploadResult.status === "review" ? "bg-amber-50 border border-amber-200" :
              "bg-red-50 border border-red-200"
            }`}>
              {uploadResult.status === "passed" ? (
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
              ) : uploadResult.status === "review" ? (
                <AlertCircle className="h-8 w-8 text-amber-600 mx-auto mb-2" />
              ) : (
                <XCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
              )}
              <p className="font-semibold text-sm capitalize">{uploadResult.status === "passed" ? "Verification Passed" : uploadResult.status === "review" ? "Manual Review Required" : "Verification Failed"}</p>
              {uploadResult.confidenceScore !== null && (
                <p className="text-xs text-muted-foreground mt-1">Confidence: {uploadResult.confidenceScore}%</p>
              )}
              {dtc.isSelfie && uploadResult.livenessScore !== null && (
                <p className="text-xs text-muted-foreground">Liveness: {uploadResult.livenessScore}%</p>
              )}
              {uploadResult.failureReason && (
                <p className="text-xs text-red-700 mt-2 font-medium">{uploadResult.failureReason}</p>
              )}
            </div>

            {/* Extracted data */}
            {uploadResult.extractedData && Object.keys(uploadResult.extractedData).length > 0 && (
              <div className="bg-slate-50 rounded-lg p-3 space-y-1">
                <p className="text-xs font-semibold text-slate-600 mb-2">Extracted from Document</p>
                {Object.entries(uploadResult.extractedData).map(([k, v]) => (
                  <div key={k} className="flex justify-between text-xs">
                    <span className="text-muted-foreground capitalize">{k.replace(/([A-Z])/g, " $1")}</span>
                    <span className="font-medium">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setStep("select_type"); setSelectedFile(null); setPreviewUrl(null); setUploadResult(null); }}>
                Upload Another
              </Button>
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Document List Panel ──────────────────────────────────────────────────────

function DocumentListPanel({ verificationId, onRefresh }: { verificationId: number; onRefresh: () => void }) {
  const utils = trpc.useUtils();
  const { data: docs = [], isLoading } = trpc.kyc.listDocuments.useQuery({ verificationId });

  const deleteDoc = trpc.kyc.deleteDocument.useMutation({
    onSuccess: () => {
      toast.success("Document removed");
      utils.kyc.listDocuments.invalidate({ verificationId });
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <p className="text-xs text-muted-foreground py-2">Loading documents...</p>;
  if (docs.length === 0) return (
    <p className="text-xs text-muted-foreground py-2 italic">No documents uploaded yet — use "Upload ID / Selfie" to add documents.</p>
  );

  return (
    <div className="space-y-1.5 mt-2">
      {docs.map((doc) => {
        const dtc = DOC_TYPE_CONFIG[doc.documentType] ?? { label: doc.documentType, icon: <FileImage className="h-3.5 w-3.5" />, isSelfie: false };
        const dsc = DOC_STATUS_CONFIG[doc.status] ?? { label: doc.status, color: "bg-slate-100 text-slate-600" };
        return (
          <div key={doc.id} className="flex items-center gap-2 text-xs p-2 rounded border border-border bg-slate-50/50">
            <span className="text-muted-foreground shrink-0">{dtc.icon}</span>
            <span className="font-medium flex-1 truncate">{dtc.label}</span>
            {doc.confidenceScore !== null && (
              <span className="text-muted-foreground">{doc.confidenceScore}%</span>
            )}
            <Badge className={`${dsc.color} text-xs px-1.5 py-0`}>{dsc.label}</Badge>
            {doc.expiresAt && (() => {
              const expiry = new Date(doc.expiresAt);
              const now = new Date();
              const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
              if (daysLeft <= 0) return (
                <span className="flex items-center gap-0.5 text-red-600 font-medium" title={`Expired ${expiry.toLocaleDateString()}`}>
                  <AlertTriangle className="h-3 w-3" /> Expired
                </span>
              );
              if (daysLeft <= 30) return (
                <span className="flex items-center gap-0.5 text-amber-600 font-medium" title={`Expires ${expiry.toLocaleDateString()}`}>
                  <AlertTriangle className="h-3 w-3" /> {daysLeft}d
                </span>
              );
              return null;
            })()}
            {doc.status === "failed" && (
              <DocumentVerificationDialog
                verificationId={verificationId}
                onSuccess={() => { utils.kyc.listDocuments.invalidate({ verificationId }); onRefresh(); }}
                initialDocType={doc.documentType}
                triggerLabel={<><RefreshCw className="h-3 w-3" /> Re-upload</>}
                triggerVariant="ghost"
              />
            )}
            {doc.status !== "passed" && (
              <button
                className="text-muted-foreground hover:text-red-600 transition-colors"
                onClick={() => deleteDoc.mutate({ documentId: doc.id })}
                title="Remove document"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Initiate Dialog ──────────────────────────────────────────────────────────

interface InitiateDialogProps {
  dealId?: number;
  loanId?: number;
  defaultName?: string;
  defaultEmail?: string;
  onSuccess: () => void;
}

function InitiateDialog({ dealId, loanId, defaultName = "", defaultEmail = "", onSuccess }: InitiateDialogProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    subjectType: "borrower" as const,
    subjectName: defaultName,
    subjectEmail: defaultEmail,
    subjectPhone: "",
    subjectDob: "",
    subjectSsnLast4: "",
    subjectAddress: "",
    provider: "persona" as const,
  });

  const initiate = trpc.kyc.initiate.useMutation({
    onSuccess: (res) => {
      const msg = res.isSimulation
        ? `KYC check completed (simulation) — ${res.status}`
        : `KYC inquiry initiated — ID: ${res.inquiryId}`;
      toast.success(msg);
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-1" /> Run KYC Check
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Initiate KYC / Identity Verification</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Info banner */}
          <div className="bg-blue-50 border border-blue-200 rounded-md p-3 text-sm text-blue-800">
            <p className="font-medium mb-0.5">Powered by Persona</p>
            <p className="text-blue-600">Configure your Persona API key in Admin → Integrations to enable live checks. Simulation mode is active until then.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Subject Type *</Label>
              <Select value={form.subjectType} onValueChange={(v) => setForm(f => ({ ...f, subjectType: v as typeof form.subjectType }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="borrower">Borrower</SelectItem>
                  <SelectItem value="co_borrower">Co-Borrower</SelectItem>
                  <SelectItem value="guarantor">Guarantor</SelectItem>
                  <SelectItem value="entity">Entity / Business</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Provider</Label>
              <Select value={form.provider} onValueChange={(v) => setForm(f => ({ ...f, provider: v as typeof form.provider }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="persona">Persona</SelectItem>
                  <SelectItem value="manual">Manual Review</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Full Name *</Label>
            <Input className="mt-1" value={form.subjectName} onChange={(e) => setForm(f => ({ ...f, subjectName: e.target.value }))} placeholder="John Smith" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Email</Label>
              <Input className="mt-1" type="email" value={form.subjectEmail} onChange={(e) => setForm(f => ({ ...f, subjectEmail: e.target.value }))} placeholder="john@example.com" />
            </div>
            <div>
              <Label>Phone</Label>
              <Input className="mt-1" value={form.subjectPhone} onChange={(e) => setForm(f => ({ ...f, subjectPhone: e.target.value }))} placeholder="+1 (555) 000-0000" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Date of Birth</Label>
              <Input className="mt-1" type="date" value={form.subjectDob} onChange={(e) => setForm(f => ({ ...f, subjectDob: e.target.value }))} />
            </div>
            <div>
              <Label>SSN Last 4</Label>
              <Input className="mt-1" maxLength={4} value={form.subjectSsnLast4} onChange={(e) => setForm(f => ({ ...f, subjectSsnLast4: e.target.value.replace(/\D/g, "") }))} placeholder="1234" />
            </div>
          </div>

          <div>
            <Label>Address</Label>
            <Textarea className="mt-1" rows={2} value={form.subjectAddress} onChange={(e) => setForm(f => ({ ...f, subjectAddress: e.target.value }))} placeholder="123 Main St, City, State 00000" />
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.subjectName.trim() || initiate.isPending}
              onClick={() => initiate.mutate({ ...form, dealId, loanId })}
            >
              {initiate.isPending ? "Running Check..." : "Run KYC Check"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Review Dialog ────────────────────────────────────────────────────────────

function ReviewDialog({ verification, onSuccess }: { verification: Verification; onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"approved" | "declined" | "needs_review">("approved");
  const [notes, setNotes] = useState("");

  const update = trpc.kyc.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("KYC status updated");
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Eye className="h-3 w-3 mr-1" /> Review</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Manual Review Override</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Override Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="declined">Declined</SelectItem>
                <SelectItem value="needs_review">Needs Review</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Review Notes</Label>
            <Textarea className="mt-1" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason for override..." />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={update.isPending} onClick={() => update.mutate({ id: verification.id, status, reviewNotes: notes })}>
              {update.isPending ? "Saving..." : "Save Override"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Verification Card ────────────────────────────────────────────────────────

function VerificationCard({ v, onRefresh }: { v: Verification; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const sc = STATUS_CONFIG[v.status];
  const rc = RISK_CONFIG[v.riskLevel ?? "unknown"];

  return (
    <Card className="border border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-semibold text-sm">{v.subjectName}</p>
              <p className="text-xs text-muted-foreground capitalize">{v.subjectType.replace("_", " ")} · {v.provider}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge className={`${sc.color} flex items-center gap-1 text-xs`}>
              {sc.icon} {sc.label}
            </Badge>
            {(v.status === "needs_review" || v.status === "in_progress") && (
              <ReviewDialog verification={v} onSuccess={onRefresh} />
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Summary row */}
        <div className="flex items-center gap-4 text-sm flex-wrap">
          <span className={`font-medium ${rc.color}`}>{rc.label}</span>
          {v.watchlistHit && (
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <AlertCircle className="h-3.5 w-3.5" /> Watchlist Hit
            </span>
          )}
          <span className="text-muted-foreground text-xs">{fmtDate(v.createdAt)}</span>
          {v.providerInquiryId && (
            <span className="text-muted-foreground text-xs font-mono">{v.providerInquiryId}</span>
          )}
        </div>

        {/* Check pills */}
        <div className="flex gap-2 flex-wrap">
          {[
            { label: "ID", ok: v.idVerified },
            { label: "Selfie", ok: v.selfieVerified },
            { label: "Address", ok: v.addressVerified },
            { label: "Watchlist", ok: !v.watchlistHit },
          ].map((c) => (
            <span key={c.label} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${c.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              {c.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              {c.label}
            </span>
          ))}
        </div>

        {/* Expand checks */}
        {v.checksDetail && v.checksDetail.length > 0 && (
          <div>
            <button
              className="text-xs text-primary hover:underline"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Hide" : "Show"} detailed checks ({v.checksDetail.length})
            </button>
            {expanded && (
              <div className="mt-2 space-y-1.5">
                {v.checksDetail.map((ch, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    {ch.status === "passed"
                      ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                      : ch.status === "failed"
                      ? <XCircle className="h-3.5 w-3.5 text-red-600 mt-0.5 shrink-0" />
                      : <Clock className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                    }
                    <div>
                      <span className="font-medium">{ch.name}</span>
                      <span className="text-muted-foreground ml-1">— {ch.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Document upload & list */}
        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-slate-600">Identity Documents</p>
            <DocumentVerificationDialog
              verificationId={v.id}
              onSuccess={() => onRefresh()}
            />
          </div>
          <DocumentListPanel verificationId={v.id} onRefresh={onRefresh} />
        </div>

        {/* Review notes */}
        {v.reviewNotes && (
          <div className="bg-amber-50 border border-amber-200 rounded p-2 text-xs text-amber-800">
            <span className="font-medium">Review note:</span> {v.reviewNotes}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main KycTab ──────────────────────────────────────────────────────────────

interface KycTabProps {
  dealId?: number;
  loanId?: number;
  borrowerName?: string;
  borrowerEmail?: string;
}

export function KycTab({ dealId, loanId, borrowerName, borrowerEmail }: KycTabProps) {
  const utils = trpc.useUtils();

  const { data: verifications = [], isLoading } = trpc.kyc.list.useQuery(
    { dealId, loanId },
    { enabled: !!(dealId || loanId) }
  );

  const { data: stats } = trpc.kyc.getStats.useQuery(
    { dealId },
    { enabled: !!dealId }
  );

  const refresh = () => {
    utils.kyc.list.invalidate({ dealId, loanId });
    utils.kyc.getStats.invalidate({ dealId });
  };

  const approved = verifications.filter((v) => v.status === "approved").length;
  const declined = verifications.filter((v) => v.status === "declined").length;
  const needsReview = verifications.filter((v) => v.status === "needs_review").length;
  const watchlistHits = verifications.filter((v) => v.watchlistHit).length;

  return (
    <div className="p-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-semibold text-base">KYC / Identity Verification</h3>
          <p className="text-sm text-muted-foreground">Verify borrower identity, run watchlist screening, and maintain compliance records.</p>
        </div>
        <InitiateDialog
          dealId={dealId}
          loanId={loanId}
          defaultName={borrowerName}
          defaultEmail={borrowerEmail}
          onSuccess={refresh}
        />
      </div>

      {/* Stats */}
      {stats && stats.total > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Approved", value: approved, color: "text-emerald-600" },
            { label: "Declined", value: declined, color: "text-red-600" },
            { label: "Needs Review", value: needsReview, color: "text-amber-600" },
            { label: "Watchlist Hits", value: watchlistHits, color: watchlistHits > 0 ? "text-red-700 font-bold" : "text-slate-600" },
          ].map((s) => (
            <Card key={s.label} className="border border-border">
              <CardContent className="pt-4 pb-3">
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Simulation notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm text-amber-800 flex items-start gap-2">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <div>
          <span className="font-medium">Simulation Mode Active</span> — Results are simulated until a Persona API key is configured in{" "}
          <a href="/integrations" className="underline font-medium">Admin → Integrations</a>.
          Live checks include government ID, biometric selfie, address verification, and OFAC/PEP watchlist screening.
        </div>
      </div>

      {/* Verification list */}
      {isLoading ? (
        <div className="text-sm text-muted-foreground py-6 text-center">Loading verifications...</div>
      ) : verifications.length === 0 ? (
        <div className="text-center py-10 border-2 border-dashed rounded-lg">
          <ShieldCheck className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium text-sm">No KYC checks yet</p>
          <p className="text-xs text-muted-foreground mt-1">Run a KYC check to verify borrower identity and screen against watchlists.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {verifications.map((v) => (
            <VerificationCard key={v.id} v={v as Verification} onRefresh={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}
