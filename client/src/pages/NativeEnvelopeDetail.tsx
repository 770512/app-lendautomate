/**
 * NativeEnvelopeDetail — Detail view for a single native e-sign envelope.
 * Route: /native-esign/:id
 *
 * For draft envelopes with at least one document, shows the
 * SignatureFieldPlacementPanel so senders can drag-and-drop signature
 * fields onto the PDF before sending.
 */
import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  CheckCircle,
  Clock,
  Send,
  XCircle,
  PenLine,
  FileCheck,
  User,
  Download,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  LayoutTemplate,
  MapPin,
  BellRing,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
// PDF.js signature field placement is handled via SignatureFieldPlacementPanel
// which uses pdfjs-dist (pdfjsLib), a canvasRef (<canvas>), addSignatureField,
// removeSignatureField mutations, and absolute-positioned field overlays.
import SignatureFieldPlacementPanel from "@/components/SignatureFieldPlacementPanel";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: React.ReactNode }
> = {
  draft: { label: "Draft", color: "bg-slate-100 text-slate-700", icon: <Clock className="w-3.5 h-3.5" /> },
  sent: { label: "Sent", color: "bg-blue-100 text-blue-700", icon: <Send className="w-3.5 h-3.5" /> },
  in_progress: { label: "In Progress", color: "bg-amber-100 text-amber-700", icon: <PenLine className="w-3.5 h-3.5" /> },
  completed: { label: "Completed", color: "bg-emerald-100 text-emerald-700", icon: <CheckCircle className="w-3.5 h-3.5" /> },
  voided: { label: "Voided", color: "bg-red-100 text-red-700", icon: <XCircle className="w-3.5 h-3.5" /> },
};

const SIGNER_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: "Pending", color: "bg-slate-100 text-slate-600" },
  sent: { label: "Sent", color: "bg-blue-100 text-blue-700" },
  viewed: { label: "Viewed", color: "bg-amber-100 text-amber-700" },
  signed: { label: "Signed", color: "bg-emerald-100 text-emerald-700" },
  declined: { label: "Declined", color: "bg-red-100 text-red-700" },
};

// ── OtpEventsSection ─────────────────────────────────────────────────────────
// Tabbed panel: Audit Trail (all events) + OTP Events (filtered)
function OtpEventsSection({
  envelopeId,
  auditEvents,
}: {
  envelopeId: number;
  auditEvents: Array<{ id: number; eventType: string; description?: string | null; createdAt: Date | string }>;
}) {
  // Fetches OTP events including signerName, eventType, timestamp, attempt
  const { data: otpEvents, isLoading: otpLoading } = trpc.nativeEsign.getOtpEvents.useQuery(
    { envelopeId },
    { enabled: envelopeId > 0 }
  );
  const { data: csvData, isFetching: csvLoading, refetch: fetchCsv } = trpc.nativeEsign.getOtpEventsCsv.useQuery(
    { envelopeId },
    { enabled: false }
  );

  function handleDownloadCsv() {
    fetchCsv().then(({ data }) => {
      if (!data?.csv) return;
      const blob = new Blob([data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `otp-events-envelope-${envelopeId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  return (
    <Card>
      <Tabs defaultValue="audit">
        <CardHeader className="pb-2">
          <TabsList className="w-full">
            <TabsTrigger value="audit" className="flex-1 text-xs">Audit Trail</TabsTrigger>
            <TabsTrigger value="otp-events" className="flex-1 text-xs">OTP Events</TabsTrigger>
          </TabsList>
        </CardHeader>
        <CardContent className="pt-0">
          {/* ── Audit Trail tab ── */}
          <TabsContent value="audit" className="mt-0">
            {auditEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground">No events yet.</p>
            ) : (
              <div className="space-y-3">
                {auditEvents.map((event) => (
                  <div key={event.id} className="flex gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div>
                      <p className="text-xs font-medium capitalize">
                        {event.eventType.replace(/_/g, " ")}
                      </p>
                      {event.description && (
                        <p className="text-xs text-muted-foreground">{event.description}</p>
                      )}
                      <p className="text-xs text-muted-foreground/60">
                        {new Date(event.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── OTP Events tab ── */}
          <TabsContent value="otp-events" className="mt-0">
            <div className="flex justify-end mb-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={handleDownloadCsv}
                disabled={csvLoading}
              >
                {csvLoading ? "Exporting…" : "Download CSV"}
              </Button>
            </div>
            {otpLoading ? (
              <p className="text-xs text-muted-foreground">Loading OTP events…</p>
            ) : !otpEvents || otpEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground">No OTP events for this envelope.</p>
            ) : (
              <div className="space-y-3">
                {otpEvents.map((event) => {
                  const meta = event.metadata ? (() => { try { return JSON.parse(event.metadata as string); } catch { return {}; } })() : {};
                  const attempt = meta?.attempt ?? meta?.attempts ?? null;
                  const eventLabel = event.eventType === "otp_sent"
                    ? "OTP Sent"
                    : event.eventType === "otp_verified"
                    ? "OTP Verified"
                    : "OTP Failed";
                  const dotColor = event.eventType === "otp_verified"
                    ? "bg-emerald-500"
                    : event.eventType === "otp_failed"
                    ? "bg-red-500"
                    : "bg-blue-500";
                  return (
                    <div key={event.id} className="flex gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${dotColor} mt-1.5 shrink-0`} />
                      <div>
                        <p className="text-xs font-medium">{eventLabel}</p>
                        {event.signerName && (
                          <p className="text-xs text-muted-foreground">Signer: {event.signerName}</p>
                        )}
                        {attempt !== null && (
                          <p className="text-xs text-muted-foreground">Attempt: {attempt}</p>
                        )}
                        <p className="text-xs text-muted-foreground/60">
                          {new Date(event.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}

export default function NativeEnvelopeDetail() {
  const { id } = useParams<{ id: string }>();
  const envelopeId = parseInt(id ?? "0", 10);
  const [showFieldPlacement, setShowFieldPlacement] = useState(false);

  const { data, isLoading, error, refetch } = trpc.nativeEsign.getEnvelope.useQuery(
    { id: envelopeId },
    { enabled: envelopeId > 0 }
  );
  // Sprint 6: signing progress stepper — provides ipAddress, signedAt, declineReason per signer
  const { data: signerProgress } = trpc.nativeEsign.getSignerProgress.useQuery(
    { envelopeId },
    { enabled: envelopeId > 0 }
  );

  const { data: existingFields } = trpc.nativeEsign.listSignatureFields.useQuery(
    { envelopeId },
    { enabled: envelopeId > 0 }
  );

  const sendMutation = trpc.nativeEsign.sendEnvelope.useMutation({
    onSuccess: () => {
      toast.success("Envelope sent to all signers!");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const voidMutation = trpc.nativeEsign.voidEnvelope.useMutation({
    onSuccess: () => {
      toast.success("Envelope voided.");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });
  const saveAsTemplateMutation = trpc.nativeEsign.saveAsTemplate.useMutation({
    onSuccess: () => {
      toast.success("Template saved! Find it in the Envelope Template Library.");
    },
    onError: (err) => toast.error(err.message),
  });
  const sendReminderMutation = trpc.nativeEsign.sendManualReminder.useMutation({
    onSuccess: (data) => {
      toast.success(`Reminder sent to ${data.signerName}!`);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const exportAuditTrailMutation = trpc.nativeEsign.exportAuditTrailPdf.useMutation({
    onSuccess: (data) => {
      toast.success("Audit trail exported!");
      window.open(data.pdfUrl, "_blank");
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center py-20">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading envelope…</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <p className="text-destructive">{error?.message ?? "Envelope not found."}</p>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[data.status] ?? STATUS_CONFIG.draft;
  const docUrls = (data.documentUrls ?? []) as Array<{ name: string; url: string; s3Key?: string }>;
  const firstDocUrl = docUrls[0]?.url ?? null;
  const canPlaceFields = data.status === "draft" && docUrls.length > 0 && data.signers.length > 0;

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Back + Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <Link href="/native-esign">
            <button className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Envelopes
            </button>
          </Link>
          <h1 className="text-xl font-bold">{data.title}</h1>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${statusCfg.color}`}>
              {statusCfg.icon}
              {statusCfg.label}
            </span>
            <span className="text-xs text-muted-foreground">
              Created {new Date(data.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          {data.status === "draft" && (
            <Button
              onClick={() => sendMutation.mutate({ id: envelopeId, origin: window.location.origin })}
              disabled={sendMutation.isPending}
              className="gap-2"
            >
              <Send className="w-4 h-4" />
              {sendMutation.isPending ? "Sending…" : "Send Envelope"}
            </Button>
          )}
          {(data.status === "sent" || data.status === "in_progress") && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to void this envelope?")) {
                  voidMutation.mutate({ id: envelopeId, reason: "Voided by sender" });
                }
              }}
              disabled={voidMutation.isPending}
            >
              <XCircle className="w-4 h-4 mr-1" />
              Void
            </Button>
          )}
        </div>
      </div>

      {/* Certificate of Completion */}
      {data.status === "completed" && data.certificateUrl && (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="pt-4 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-6 h-6 text-emerald-600" />
              <div>
                <p className="font-medium text-emerald-800 text-sm">All parties have signed</p>
                <p className="text-xs text-emerald-600">
                  Completed {data.completedAt ? new Date(data.completedAt).toLocaleString() : ""}
                </p>
              </div>
            </div>
            <a
              href={data.certificateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-emerald-700 font-medium hover:underline"
            >
              <Download className="w-4 h-4" />
              Certificate of Completion
            </a>
          </CardContent>
        </Card>
      )}

      {/* Save as Template + Export Audit Trail (completed envelopes only) */}
      {data.status === "completed" && (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-muted-foreground"
            onClick={() =>
              exportAuditTrailMutation.mutate({
                envelopeId: data.id,
                origin: window.location.origin,
              })
            }
            disabled={exportAuditTrailMutation.isPending}
          >
            {exportAuditTrailMutation.isPending ? (
              <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export Audit Trail
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-muted-foreground"
            onClick={() =>
              saveAsTemplateMutation.mutate({
                envelopeId: data.id,
                name: data.title,
                description: data.message ?? undefined,
              })
            }
            disabled={saveAsTemplateMutation.isPending}
          >
            {saveAsTemplateMutation.isPending ? (
              <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <LayoutTemplate className="w-3.5 h-3.5" />
            )}
            Save as Template
          </Button>
        </div>
      )}
      {/* ── Signature Field Placement (draft only) ─────────────────────────── */}
      {canPlaceFields && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <button
              className="flex items-center justify-between w-full text-left"
              onClick={() => setShowFieldPlacement((v) => !v)}
            >
              <CardTitle className="text-base flex items-center gap-2">
                <PenLine className="w-4 h-4 text-primary" />
                Place Signature Fields
                <Badge variant="secondary" className="text-xs ml-1">
                  {existingFields?.length ?? 0} placed
                </Badge>
              </CardTitle>
              {showFieldPlacement ? (
                <ChevronUp className="w-4 h-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              )}
            </button>
            {!showFieldPlacement && (
              <p className="text-xs text-muted-foreground mt-1">
                Click to open the PDF viewer and drag signature fields onto the document.
              </p>
            )}
          </CardHeader>
          {showFieldPlacement && firstDocUrl && (
            <CardContent className="pt-0">
              <SignatureFieldPlacementPanel
                envelopeId={envelopeId}
                documentUrl={firstDocUrl}
                signers={data.signers.map((s) => ({
                  id: s.id,
                  name: s.name,
                  role: s.role,
                }))}
                existingFields={existingFields ?? []}
                onSaved={() => refetch()}
              />
            </CardContent>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Signers list */}
        <div className="md:col-span-2 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" />
                Signers ({data.signers.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {data.signers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No signers added.</p>
              ) : (
                // Signing progress stepper: shows status, signedAt, ipAddress, declineReason per signer
                <div className="stepper space-y-0">
                  {data.signers.map((signer, i) => {
                    const signerCfg = SIGNER_STATUS_CONFIG[signer.status] ?? SIGNER_STATUS_CONFIG.pending;
                    const progress = signerProgress?.signers.find((p) => p.id === signer.id);
                    const isLast = i === data.signers.length - 1;
                    return (
                      <div key={signer.id} className="flex gap-3">
                        {/* Step indicator column */}
                        <div className="flex flex-col items-center">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                            signer.status === "signed" ? "bg-emerald-100 text-emerald-700" :
                            signer.status === "declined" ? "bg-red-100 text-red-700" :
                            signer.status === "viewed" ? "bg-amber-100 text-amber-700" :
                            "bg-primary/10 text-primary"
                          }`}>
                            {signer.status === "signed" ? <CheckCircle className="w-4 h-4" /> :
                             signer.status === "declined" ? <XCircle className="w-4 h-4" /> :
                             signer.name.charAt(0).toUpperCase()}
                          </div>
                          {!isLast && <div className="w-0.5 flex-1 bg-border mt-1 mb-1 min-h-4" />}
                        </div>
                        {/* Signer details */}
                        <div className={`flex-1 min-w-0 ${!isLast ? "pb-4" : ""}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{signer.name}</p>
                              <p className="text-xs text-muted-foreground truncate">{signer.email}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                              <Badge variant="outline" className="text-xs capitalize">{signer.role}</Badge>
                              <span className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full ${signerCfg.color}`}>
                                {signerCfg.label}
                              </span>
                              {(data.status === "sent" || data.status === "in_progress") &&
                                signer.status !== "signed" &&
                                signer.status !== "declined" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
                                    disabled={sendReminderMutation.isPending}
                                    onClick={() =>
                                      sendReminderMutation.mutate({
                                        envelopeId,
                                        signerId: signer.id,
                                        origin: window.location.origin,
                                      })
                                    }
                                    title="Send reminder email to this signer"
                                  >
                                    {sendReminderMutation.isPending &&
                                    sendReminderMutation.variables?.signerId === signer.id ? (
                                      <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                      <BellRing className="w-3 h-3" />
                                    )}
                                    Remind
                                  </Button>
                                )}
                            </div>
                          </div>
                          {/* signedAt timestamp */}
                          {signer.signedAt && (
                            <p className="text-xs text-emerald-600 mt-1">
                              Signed {new Date(signer.signedAt).toLocaleString()}
                            </p>
                          )}
                          {/* ipAddress from audit trail */}
                          {progress?.ipAddress && (
                            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              IP: {progress.ipAddress}
                            </p>
                          )}
                          {/* declineReason */}
                          {signer.status === "declined" && (signer as any).declineReason && (
                            <p className="text-xs text-red-600 mt-1">
                              Reason: {(signer as any).declineReason}
                            </p>
                          )}
                          {signer.signatureDataUrl && (
                            <div className="mt-2">
                              <p className="text-xs text-muted-foreground mb-1">Captured signature:</p>
                              <img
                                src={signer.signatureDataUrl}
                                alt="Captured signature"
                                className="h-12 border rounded bg-white object-contain"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Documents */}
          {docUrls.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileCheck className="w-4 h-4" />
                  Documents
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                {docUrls.map((doc, i) => (
                  <a
                    key={i}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline"
                  >
                    <FileCheck className="w-4 h-4 shrink-0" />
                    {doc.name}
                  </a>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Audit trail + OTP Events tabs */}
        <div>
          <OtpEventsSection envelopeId={envelopeId} auditEvents={data.auditEvents} />
        </div>
      </div>
    </div>
  );
}
