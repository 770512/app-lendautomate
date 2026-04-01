/**
 * CreateEnvelopePage — Native e-Sign Sprint 2
 *
 * Multi-step wizard:
 *  Step 1 — Envelope details (title + message)
 *  Step 2 — PDF document upload
 *  Step 3 — Signer list (name, email, role)
 *  Step 4 — Review + Save as Draft / Send Now
 */
import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Users,
  Send,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  Upload,
  CheckCircle,
  AlertCircle,
  Loader2,
  PenLine,
} from "lucide-react";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SignerEntry {
  id: string; // local uuid for list key
  name: string;
  email: string;
  role: string;
  signingOrder: number;
}

interface UploadedDoc {
  name: string;
  url: string;
  key: string;
  size: number;
}

const STEPS = [
  { id: 1, label: "Details", icon: PenLine },
  { id: 2, label: "Document", icon: FileText },
  { id: 3, label: "Signers", icon: Users },
  { id: 4, label: "Review", icon: CheckCircle },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function CreateEnvelopePage() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState(1);

  // Step 1 state
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  // Step 2 state
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 3 state
  const [signers, setSigners] = useState<SignerEntry[]>([
    { id: crypto.randomUUID(), name: "", email: "", role: "signer", signingOrder: 1 },
  ]);

  const [routingMode, setRoutingMode] = useState<"all_at_once" | "sequential">("all_at_once");
  const [expiresAt, setExpiresAt] = useState<string>("");
  // Created envelope id (after step 1 mutation)
  const [envelopeId, setEnvelopeId] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);

  // ─── tRPC mutations ────────────────────────────────────────────────────────
  const createEnvelope = trpc.nativeEsign.createEnvelope.useMutation();
  const uploadDocument = trpc.nativeEsign.uploadDocument.useMutation();
  const removeDocument = trpc.nativeEsign.removeDocument.useMutation();
  const addSigner = trpc.nativeEsign.addSigner.useMutation();
  const sendEnvelope = trpc.nativeEsign.sendEnvelope.useMutation();

  // ─── Remove uploaded document ──────────────────────────────────────────────
  const handleRemoveDoc = useCallback(
    async (fileKey: string) => {
      if (!envelopeId) {
        setUploadedDocs((prev) => prev.filter((d) => d.key !== fileKey));
        return;
      }
      try {
        await removeDocument.mutateAsync({ envelopeId, fileKey });
        setUploadedDocs((prev) => prev.filter((d) => d.key !== fileKey));
        toast.success("Document removed.");
      } catch {
        toast.error("Failed to remove document.");
      }
    },
    [envelopeId, removeDocument]
  );

  // ─── Validation ────────────────────────────────────────────────────────────
  const step1Valid = title.trim().length >= 1;
  const step2Valid = uploadedDocs.length > 0;
  const step3Valid =
    signers.length > 0 &&
    signers.every(
      (s) => s.name.trim() && s.email.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)
    );

  // ─── Step 2: PDF upload ────────────────────────────────────────────────────
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.type !== "application/pdf") {
        setUploadError("Only PDF files are accepted.");
        return;
      }
      if (file.size > 16 * 1024 * 1024) {
        setUploadError("File exceeds the 16 MB limit.");
        return;
      }
      setUploadError(null);
      setUploading(true);

      try {
        // We need an envelopeId to upload — create the envelope now if not yet created
        let eid = envelopeId;
        if (!eid) {
          const result = await createEnvelope.mutateAsync({
            title: title.trim(),
            message: message.trim() || undefined,
            routingMode,
            expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
            documentUrls: [],
            signers: [],
          });
          eid = result.envelopeId;
          setEnvelopeId(eid);
        }

        // Read file as base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(",")[1]); // strip data URL prefix
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const { fileUrl, fileKey } = await uploadDocument.mutateAsync({
          envelopeId: eid,
          fileBase64: base64,
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
        });

        setUploadedDocs((prev) => [
          ...prev,
          { name: file.name, url: fileUrl, key: fileKey, size: file.size },
        ]);
        toast.success(`"${file.name}" uploaded successfully.`);
      } catch (err: any) {
        setUploadError(err?.message ?? "Upload failed. Please try again.");
        toast.error("Upload failed.");
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [envelopeId, title, message, createEnvelope, uploadDocument]
  );

  // ─── Step 3: Signer management ─────────────────────────────────────────────
  const addSignerRow = () => {
    setSigners((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: "",
        email: "",
        role: "signer",
        signingOrder: prev.length + 1,
      },
    ]);
  };

  const updateSigner = (id: string, field: keyof SignerEntry, value: string | number) => {
    setSigners((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const removeSigner = (id: string) => {
    setSigners((prev) => prev.filter((s) => s.id !== id));
  };

  // ─── Final submit ──────────────────────────────────────────────────────────
  const handleSubmit = async (sendNow: boolean) => {
    if (!envelopeId) return;
    setIsSending(true);
    try {
      // Add all signers
      for (const s of signers) {
        await addSigner.mutateAsync({
          envelopeId,
          name: s.name.trim(),
          email: s.email.trim(),
          role: s.role,
          signingOrder: s.signingOrder,
        });
      }

      if (sendNow) {
        await sendEnvelope.mutateAsync({
          id: envelopeId,
          origin: window.location.origin,
        });
        toast.success("Envelope sent! Signers will receive an email shortly.");
      } else {
        toast.success("Envelope saved as draft.");
      }
      navigate(`/native-esign/${envelopeId}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Something went wrong.");
    } finally {
      setIsSending(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-foreground">New Envelope</h1>
          <PageHelpButton />
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Create a native e-signature envelope in four steps.
        </p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-0 mb-8">
        {STEPS.map((s, idx) => {
          const Icon = s.icon;
          const isActive = s.id === step;
          const isDone = s.id < step;
          return (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1 flex-1">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                    isDone
                      ? "bg-primary border-primary text-primary-foreground"
                      : isActive
                      ? "border-primary text-primary bg-primary/10"
                      : "border-muted text-muted-foreground bg-background"
                  }`}
                >
                  {isDone ? <CheckCircle className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                </div>
                <span
                  className={`text-xs font-medium ${
                    isActive ? "text-primary" : isDone ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-1 mt-[-14px] ${
                    isDone ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
        {/* ── Step 1: Details ─────────────────────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Envelope Details</h2>
            <div className="space-y-2">
              <Label htmlFor="env-title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="env-title"
                placeholder="e.g. Loan Agreement — John Smith"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={500}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="env-message">Message to signers (optional)</Label>
              <Textarea
                id="env-message"
                placeholder="Please review and sign the attached document at your earliest convenience."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={2000}
              />
              <p className="text-xs text-muted-foreground text-right">
                {message.length}/2000
              </p>
            </div>
            <div className="space-y-2">
              <Label>Signing Order</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRoutingMode("all_at_once")}
                  className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                    routingMode === "all_at_once"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-muted-foreground/50"
                  }`}
                >
                  <span className="text-sm font-medium">All at once</span>
                  <span className="text-xs text-muted-foreground">All signers receive links simultaneously</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoutingMode("sequential")}
                  className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                    routingMode === "sequential"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-muted-foreground/50"
                  }`}
                >
                  <span className="text-sm font-medium">Sequential</span>
                  <span className="text-xs text-muted-foreground">Signer 2 gets link after Signer 1 completes</span>
                </button>
              </div>
            <div className="space-y-2">
              <Label htmlFor="expiresAt">Expiry Date <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <input
                id="expiresAt"
                type="date"
                value={expiresAt}
                onChange={e => setExpiresAt(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full border rounded-md px-3 py-2 text-sm bg-background text-foreground"
              />
              <p className="text-xs text-muted-foreground">Envelope will be auto-voided after this date if not fully signed.</p>
            </div>
            </div>
          </div>
        )}

        {/* ── Step 2: Document upload ──────────────────────────────────────── */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Upload Document</h2>
            <p className="text-sm text-muted-foreground">
              Upload the PDF document that signers will sign. Maximum file size: 16 MB.
            </p>

            {/* Upload area */}
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Uploading…</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-8 h-8 text-muted-foreground" />
                  <p className="text-sm font-medium">Click to upload PDF</p>
                  <p className="text-xs text-muted-foreground">PDF only · max 16 MB</p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {uploadError && (
              <div className="flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {uploadError}
              </div>
            )}

            {/* Uploaded docs list */}
            {uploadedDocs.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">
                  Uploaded documents ({uploadedDocs.length})
                </p>
                {uploadedDocs.map((doc, idx) => (
                  <div
                    key={doc.key}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                  >
                    <span className="text-xs font-mono text-muted-foreground w-5 text-center">
                      {idx + 1}
                    </span>
                    <FileText className="w-4 h-4 text-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{doc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(doc.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); handleRemoveDoc(doc.key); }}
                      title="Remove document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Allow uploading additional documents */}
            {uploadedDocs.length > 0 && (
              <p className="text-xs text-muted-foreground">
                You can upload multiple documents. Click the area above to add more.
              </p>
            )}
          </div>
        )}

        {/* ── Step 3: Signers ──────────────────────────────────────────────── */}
        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Add Signers</h2>
            <p className="text-sm text-muted-foreground">
              Add everyone who needs to sign this document. Signers will receive an email
              with a unique signing link.
            </p>

            <div className="space-y-3">
              {signers.map((signer, idx) => (
                <div
                  key={signer.id}
                  className="p-4 rounded-lg border border-border bg-muted/20 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">
                      Signer {idx + 1}
                    </span>
                    {signers.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSigner(signer.id)}
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Full name *</Label>
                      <Input
                        placeholder="Jane Doe"
                        value={signer.name}
                        onChange={(e) => updateSigner(signer.id, "name", e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Email *</Label>
                      <Input
                        type="email"
                        placeholder="jane@example.com"
                        value={signer.email}
                        onChange={(e) => updateSigner(signer.id, "email", e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Role</Label>
                      <select
                        value={signer.role}
                        onChange={(e) => updateSigner(signer.id, "role", e.target.value)}
                        className="w-full h-8 text-sm rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="signer">Signer</option>
                        <option value="borrower">Borrower</option>
                        <option value="co-borrower">Co-Borrower</option>
                        <option value="guarantor">Guarantor</option>
                        <option value="witness">Witness</option>
                        <option value="notary">Notary</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Signing order</Label>
                      <Input
                        type="number"
                        min={1}
                        value={signer.signingOrder}
                        onChange={(e) =>
                          updateSigner(signer.id, "signingOrder", parseInt(e.target.value) || 1)
                        }
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Button variant="outline" size="sm" onClick={addSignerRow} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Add another signer
            </Button>
          </div>
        )}

        {/* ── Step 4: Review ───────────────────────────────────────────────── */}
        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Review & Send</h2>

            <div className="space-y-4">
              {/* Envelope details */}
              <div className="p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  Envelope
                </p>
                <p className="font-semibold">{title}</p>
                {message && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{message}</p>
                )}
              </div>

              {/* Documents */}
              <div className="p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  Documents ({uploadedDocs.length})
                </p>
                {uploadedDocs.map((doc) => (
                  <div key={doc.key} className="flex items-center gap-2 text-sm">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    {doc.name}
                  </div>
                ))}
              </div>

              {/* Signers */}
              <div className="p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  Signers ({signers.length})
                </p>
                <div className="space-y-1.5">
                  {signers.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <span className="font-medium">{s.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{s.email}</span>
                        <Badge variant="secondary" className="text-xs capitalize">
                          {s.role}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleSubmit(false)}
                disabled={isSending}
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                Save as Draft
              </Button>
              <Button
                className="flex-1 gap-2"
                onClick={() => handleSubmit(true)}
                disabled={isSending}
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send Now
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      {step < 4 && (
        <div className="flex justify-between mt-6">
          <Button
            variant="outline"
            onClick={() => (step === 1 ? navigate("/native-esign") : setStep(step - 1))}
            className="gap-1.5"
          >
            <ChevronLeft className="w-4 h-4" />
            {step === 1 ? "Cancel" : "Back"}
          </Button>
          <Button
            onClick={() => setStep(step + 1)}
            disabled={
              (step === 1 && !step1Valid) ||
              (step === 2 && !step2Valid) ||
              (step === 3 && !step3Valid)
            }
            className="gap-1.5"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
      {step === 4 && (
        <div className="flex justify-start mt-6">
          <Button variant="outline" onClick={() => setStep(3)} className="gap-1.5">
            <ChevronLeft className="w-4 h-4" />
            Back
          </Button>
        </div>
      )}
    </div>
  );
}
