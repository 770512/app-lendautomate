/**
 * ESignTab — reusable e-signature panel for Deal Detail and Loan Detail.
 * Supports: list envelopes, send new request, void, sync status, copy signing URL.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  PenLine,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  ExternalLink,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Loader2,
  FileSignature,
  User,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Signer = {
  name: string;
  email: string;
  role: string;
  order: number;
  status: string;
  signedAt?: string;
  signingUrl?: string;
};

type DocUrl = { name: string; url: string };

type Envelope = {
  id: number;
  subject: string;
  message: string | null;
  status: string;
  provider: string;
  externalEnvelopeId: string | null;
  signers: Signer[];
  documentUrls: DocUrl[];
  completedAt: Date | null;
  voidedAt: Date | null;
  voidReason: string | null;
  createdAt: Date;
};

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  draft:     { label: "Draft",     color: "bg-muted text-muted-foreground border",                        icon: Clock },
  sent:      { label: "Sent",      color: "bg-blue-500/15 text-blue-600 border-blue-500/30 border",       icon: Clock },
  delivered: { label: "Delivered", color: "bg-indigo-500/15 text-indigo-600 border-indigo-500/30 border", icon: Clock },
  completed: { label: "Completed", color: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30 border", icon: CheckCircle2 },
  declined:  { label: "Declined",  color: "bg-red-500/15 text-red-600 border-red-500/30 border",          icon: XCircle },
  voided:    { label: "Voided",    color: "bg-orange-500/15 text-orange-600 border-orange-500/30 border", icon: XCircle },
};

function EnvelopeStatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const Icon = cfg.icon;
  return (
    <Badge className={`text-xs ${cfg.color}`}>
      <Icon className="w-3 h-3 mr-1" />
      {cfg.label}
    </Badge>
  );
}

function SignerStatusIcon({ status }: { status: string }) {
  if (status === "signed") return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
  if (status === "declined") return <XCircle className="w-4 h-4 text-red-500" />;
  return <Clock className="w-4 h-4 text-amber-500" />;
}

// ─── Send dialog ──────────────────────────────────────────────────────────────

type SendDialogProps = {
  open: boolean;
  onClose: () => void;
  dealId?: number;
  loanId?: number;
  onSent: () => void;
  borrowerName?: string;
  borrowerEmail?: string;
  coBorrowerName?: string;
  coBorrowerEmail?: string;
};

function SendDialog({ open, onClose, dealId, loanId, onSent, borrowerName, borrowerEmail, coBorrowerName, coBorrowerEmail }: SendDialogProps) {
  const defaultSigners = () => {
    const list: Array<{ name: string; email: string; role: string }> = [
      { name: borrowerName ?? "", email: borrowerEmail ?? "", role: "Borrower" },
    ];
    if (coBorrowerName || coBorrowerEmail) {
      list.push({ name: coBorrowerName ?? "", email: coBorrowerEmail ?? "", role: "Co-Borrower" });
    }
    return list;
  };

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [signers, setSigners] = useState<Array<{ name: string; email: string; role: string }>>(
    defaultSigners
  );
  const [docUrl, setDocUrl] = useState("");
  const [docName, setDocName] = useState("Loan Agreement");

  const send = trpc.esign.send.useMutation({
    onSuccess: (data) => {
      if (data.simulated) {
        toast.success("Envelope created (simulation mode — configure Dropbox Sign API key for live sending)");
      } else {
        toast.success("Signature request sent successfully");
      }
      onSent();
      onClose();
      resetForm();
    },
    onError: (err) => toast.error(err.message),
  });

  function resetForm() {
    setSubject("");
    setMessage("");
    setSigners(defaultSigners());
    setDocUrl("");
    setDocName("Loan Agreement");
  }

  function addSigner() {
    setSigners((prev) => [...prev, { name: "", email: "", role: "Signer" }]);
  }

  function removeSigner(i: number) {
    setSigners((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateSigner(i: number, field: string, value: string) {
    setSigners((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)));
  }

  function handleSend() {
    if (!subject.trim()) { toast.error("Subject is required"); return; }
    if (signers.some((s) => !s.name.trim() || !s.email.trim())) {
      toast.error("All signers must have a name and email");
      return;
    }
    if (!docUrl.trim()) { toast.error("At least one document URL is required"); return; }

    send.mutate({
      dealId,
      loanId,
      subject: subject.trim(),
      message: message.trim() || undefined,
      signers: signers.map((s, i) => ({ ...s, order: i + 1 })),
      documentUrls: [{ name: docName || "Document", url: docUrl.trim() }],
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="w-5 h-5" />
            New Signature Request
          </DialogTitle>
          <DialogDescription>
            Send a document for electronic signature. Signers will receive an email with a secure signing link.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Subject */}
          <div className="space-y-1.5">
            <Label>Subject *</Label>
            <Input
              placeholder="e.g. Loan Agreement — 123 Main St"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          {/* Message */}
          <div className="space-y-1.5">
            <Label>Message to signers</Label>
            <Textarea
              placeholder="Optional message included in the signing email…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
            />
          </div>

          <Separator />

          {/* Document */}
          <div className="space-y-1.5">
            <Label>Document URL *</Label>
            <Input
              placeholder="https://… (publicly accessible PDF)"
              value={docUrl}
              onChange={(e) => setDocUrl(e.target.value)}
            />
            <Input
              placeholder="Document name (e.g. Loan Agreement)"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground">
              Paste a direct link to a PDF. For documents stored in LendAutomate, use the document's download URL.
            </p>
          </div>

          <Separator />

          {/* Signers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Signers *</Label>
              <Button variant="ghost" size="sm" onClick={addSigner} className="h-7 text-xs">
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Signer
              </Button>
            </div>

            {signers.map((signer, i) => (
              <div key={i} className="bg-muted/40 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Signer {i + 1}</p>
                  {signers.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive"
                      onClick={() => removeSigner(i)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Full name"
                    value={signer.name}
                    onChange={(e) => updateSigner(i, "name", e.target.value)}
                    className="h-8 text-sm"
                  />
                  <Input
                    placeholder="Email address"
                    type="email"
                    value={signer.email}
                    onChange={(e) => updateSigner(i, "email", e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <Input
                  placeholder="Role (e.g. Borrower, Co-Borrower, Guarantor)"
                  value={signer.role}
                  onChange={(e) => updateSigner(i, "role", e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSend} disabled={send.isPending}>
            {send.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <PenLine className="w-4 h-4 mr-2" />
            )}
            Send for Signature
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Envelope card ────────────────────────────────────────────────────────────

function EnvelopeCard({
  envelope,
  onRefresh,
}: {
  envelope: Envelope;
  onRefresh: () => void;
}) {
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  const sync = trpc.esign.sync.useMutation({
    onSuccess: (data) => {
      if (data.synced) {
        toast.success(`Status updated: ${data.status}`);
        onRefresh();
      } else {
        toast.info(data.message ?? "No update available");
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const voidEnvelope = trpc.esign.void.useMutation({
    onSuccess: () => {
      toast.success("Envelope voided");
      onRefresh();
      setVoidOpen(false);
    },
    onError: (err) => toast.error(err.message),
  });

  const canVoid = ["sent", "delivered", "draft"].includes(envelope.status);

  return (
    <>
      <Card className="border border-border/60">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-sm font-semibold truncate">{envelope.subject}</CardTitle>
                <EnvelopeStatusBadge status={envelope.status} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Sent {new Date(envelope.createdAt).toLocaleDateString()} ·{" "}
                {envelope.signers.length} signer{envelope.signers.length !== 1 ? "s" : ""}
                {envelope.externalEnvelopeId && (
                  <span className="ml-2 font-mono opacity-50">#{envelope.externalEnvelopeId.slice(-8)}</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {canVoid && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-destructive hover:text-destructive"
                  onClick={() => setVoidOpen(true)}
                >
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Void
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => sync.mutate({ envelopeId: envelope.id })}
                disabled={sync.isPending || envelope.status === "completed" || envelope.status === "voided"}
              >
                {sync.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 mr-1" />
                )}
                Sync
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-3">
          {/* Message */}
          {envelope.message && (
            <p className="text-xs text-muted-foreground italic">"{envelope.message}"</p>
          )}

          {/* Signers */}
          <div className="space-y-1.5">
            {(envelope.signers ?? []).map((signer, i) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-muted/30 rounded-lg px-3 py-2"
              >
                <SignerStatusIcon status={signer.status} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium truncate">{signer.name}</p>
                    <span className="text-xs text-muted-foreground">·</span>
                    <p className="text-xs text-muted-foreground truncate">{signer.role}</p>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{signer.email}</p>
                  {signer.signedAt && (
                    <p className="text-xs text-emerald-600">
                      Signed {new Date(signer.signedAt).toLocaleString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {signer.signingUrl && signer.status !== "signed" && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Copy signing link"
                        onClick={() => {
                          navigator.clipboard.writeText(signer.signingUrl!);
                          toast.success("Signing link copied");
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <a href={signer.signingUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Open signing link">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Button>
                      </a>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Documents */}
          {(envelope.documentUrls ?? []).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {envelope.documentUrls.map((doc, i) => (
                <a
                  key={i}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline bg-primary/5 rounded px-2 py-1"
                >
                  <FileSignature className="w-3 h-3" />
                  {doc.name}
                  <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                </a>
              ))}
            </div>
          )}

          {/* Void reason */}
          {envelope.status === "voided" && envelope.voidReason && (
            <p className="text-xs text-orange-600 bg-orange-500/10 rounded px-3 py-2">
              Voided: {envelope.voidReason}
            </p>
          )}

          {/* Completed */}
          {envelope.status === "completed" && envelope.completedAt && (
            <p className="text-xs text-emerald-600 bg-emerald-500/10 rounded px-3 py-2">
              All parties signed on {new Date(envelope.completedAt).toLocaleString()}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Void confirm dialog */}
      <AlertDialog open={voidOpen} onOpenChange={setVoidOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void this envelope?</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel the signature request. Signers will no longer be able to sign. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="px-1 pb-2">
            <Label className="text-sm">Reason for voiding</Label>
            <Textarea
              className="mt-1.5"
              placeholder="e.g. Document needs to be revised…"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!voidReason.trim()) { toast.error("Please provide a reason"); return; }
                voidEnvelope.mutate({ envelopeId: envelope.id, reason: voidReason });
              }}
              disabled={voidEnvelope.isPending}
            >
              {voidEnvelope.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Void Envelope
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ─── Main ESignTab ─────────────────────────────────────────────────────────────

type ESignTabProps = {
  dealId?: number;
  loanId?: number;
  borrowerName?: string;
  borrowerEmail?: string;
  coBorrowerName?: string;
  coBorrowerEmail?: string;
};

export default function ESignTab({ dealId, loanId, borrowerName, borrowerEmail, coBorrowerName, coBorrowerEmail }: ESignTabProps) {
  const [sendOpen, setSendOpen] = useState(false);

  const { data: envelopes = [], refetch, isLoading } = trpc.esign.list.useQuery(
    { dealId, loanId },
    { enabled: !!(dealId || loanId) }
  );

  const pending = envelopes.filter((e) => ["sent", "delivered"].includes(e.status));
  const completed = envelopes.filter((e) => e.status === "completed");
  const other = envelopes.filter((e) => !["sent", "delivered", "completed"].includes(e.status));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">E-Signatures</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {envelopes.length === 0
              ? "No signature requests yet"
              : `${envelopes.length} envelope${envelopes.length !== 1 ? "s" : ""} · ${completed.length} completed · ${pending.length} pending`}
          </p>
        </div>
        <Button size="sm" onClick={() => setSendOpen(true)}>
          <PenLine className="w-4 h-4 mr-2" />
          Request Signature
        </Button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && envelopes.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-border rounded-xl">
          <FileSignature className="w-10 h-10 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No signature requests</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Send documents for electronic signature directly from this page. Signers receive a secure email link.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setSendOpen(true)}>
            <PenLine className="w-4 h-4 mr-2" />
            Send First Request
          </Button>
        </div>
      )}

      {/* Pending envelopes */}
      {pending.length > 0 && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Awaiting Signature ({pending.length})
          </p>
          {pending.map((e) => (
            <EnvelopeCard key={e.id} envelope={e as Envelope} onRefresh={refetch} />
          ))}
        </section>
      )}

      {/* Completed envelopes */}
      {completed.length > 0 && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Completed ({completed.length})
          </p>
          {completed.map((e) => (
            <EnvelopeCard key={e.id} envelope={e as Envelope} onRefresh={refetch} />
          ))}
        </section>
      )}

      {/* Voided / declined */}
      {other.length > 0 && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Voided / Declined ({other.length})
          </p>
          {other.map((e) => (
            <EnvelopeCard key={e.id} envelope={e as Envelope} onRefresh={refetch} />
          ))}
        </section>
      )}

      {/* Send dialog */}
      <SendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        dealId={dealId}
        loanId={loanId}
        onSent={refetch}
        borrowerName={borrowerName}
        borrowerEmail={borrowerEmail}
        coBorrowerName={coBorrowerName}
        coBorrowerEmail={coBorrowerEmail}
      />
    </div>
  );
}
