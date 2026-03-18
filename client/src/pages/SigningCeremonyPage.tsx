/**
 * SigningCeremonyPage — Public, token-gated signing ceremony.
 * Route: /sign/:token
 *
 * Flow:
 *  1. Load signing session via getSigningSession (public procedure)
 *  2. Signer draws signature on HTML5 canvas
 *  3. captureSignature saves the data URL
 *  4. completeSigning marks signer as done; if all signed → shows certificate link
 */
import { useRef, useEffect, useState, useCallback } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CheckCircle, RotateCcw, PenLine, FileCheck, AlertTriangle, XCircle } from "lucide-react";
import { toast } from "sonner";

// ─── Canvas Signature Pad ────────────────────────────────────────────────────

function SignaturePad({
  onCapture,
  onClear,
  label = "Draw your signature",
}: {
  onCapture: (dataUrl: string) => void;
  onClear: () => void;
  label?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const [hasSignature, setHasSignature] = useState(false);

  const getPos = (e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    isDrawing.current = true;
    lastPos.current = getPos(e, canvas);
  }, []);

  const draw = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current!.x, lastPos.current!.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPos.current = pos;
    setHasSignature(true);
  }, []);

  const stopDrawing = useCallback(() => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    onCapture(canvas.toDataURL("image/png"));
  }, [onCapture]);

  const handleClear = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    onClear();
  }, [onClear]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener("mousedown", startDrawing);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDrawing);
    canvas.addEventListener("mouseleave", stopDrawing);
    canvas.addEventListener("touchstart", startDrawing, { passive: false });
    canvas.addEventListener("touchmove", draw, { passive: false });
    canvas.addEventListener("touchend", stopDrawing);
    return () => {
      canvas.removeEventListener("mousedown", startDrawing);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDrawing);
      canvas.removeEventListener("mouseleave", stopDrawing);
      canvas.removeEventListener("touchstart", startDrawing);
      canvas.removeEventListener("touchmove", draw);
      canvas.removeEventListener("touchend", stopDrawing);
    };
  }, [startDrawing, draw, stopDrawing]);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <div className="relative border-2 border-dashed border-border rounded-lg bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          width={600}
          height={180}
          className="w-full touch-none cursor-crosshair block"
          style={{ height: "180px" }}
        />
        {!hasSignature && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-muted-foreground/40 text-sm select-none">Sign here</p>
          </div>
        )}
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleClear}
          className="text-muted-foreground gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Clear
        </Button>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function SigningCeremonyPage() {
  const { token: signerToken } = useParams<{ token: string }>();
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [isDeclined, setIsDeclined] = useState(false);
  const [certificateUrl, setCertificateUrl] = useState<string | null>(null);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
  const [otpLocked, setOtpLocked] = useState(false);
  const [otpLockedUntilMs, setOtpLockedUntilMs] = useState<number | null>(null);

  const { data: session, isLoading, error } = trpc.nativeEsign.getSigningSession.useQuery(
    { signerToken: signerToken ?? "" },
    { enabled: !!signerToken, retry: false }
  );

  const captureMutation = trpc.nativeEsign.captureSignature.useMutation();
  const completeMutation = trpc.nativeEsign.completeSigning.useMutation();
  const declineMutation = trpc.nativeEsign.declineSigning.useMutation();
  const sendOtpMutation = trpc.nativeEsign.sendOtp.useMutation();
  const verifyOtpMutation = trpc.nativeEsign.verifyOtp.useMutation();
  // Derive verificationMethod early so handleSendOtp can reference it
  const signerVerificationMethod = (session?.signer as any)?.verificationMethod as string | undefined;
  // Countdown timer: tick every second while resendCountdown > 0
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setInterval(() => {
      setResendCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  // Lockout countdown: tick every second while otpLocked
  useEffect(() => {
    if (!otpLocked || !otpLockedUntilMs) return;
    const tick = setInterval(() => {
      if (Date.now() >= otpLockedUntilMs) {
        setOtpLocked(false);
        setOtpLockedUntilMs(null);
        setOtpError(null);
        clearInterval(tick);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [otpLocked, otpLockedUntilMs]);

  const handleSendOtp = async () => {
    if (!signerToken) return;
    setOtpError(null);
    try {
      const mutationInput: { signerToken: string; phoneNumber?: string } = { signerToken };
      if (signerVerificationMethod === "sms_otp" && phoneNumber.trim()) {
        mutationInput.phoneNumber = phoneNumber.trim();
      }
      await sendOtpMutation.mutateAsync(mutationInput);
      setOtpSent(true);
      setResendCountdown(60);
    } catch (err: any) {
      setOtpError(err?.message ?? "Failed to send OTP.");
    }
  };
  const handleVerifyOtp = async () => {
    if (!signerToken) return;
    setOtpError(null);
    try {
      await verifyOtpMutation.mutateAsync({ signerToken, otpCode });
      setOtpVerified(true);
    } catch (err: any) {
      // Handle TOO_MANY_REQUESTS lockout
      if (err?.data?.code === "TOO_MANY_REQUESTS" || err?.message?.toLowerCase().includes("locked")) {
        const lockedUntilMs = err?.shape?.data?.cause?.lockedUntilMs ?? err?.data?.cause?.lockedUntilMs;
        if (lockedUntilMs) {
          setOtpLocked(true);
          setOtpLockedUntilMs(lockedUntilMs);
          const remainingMinutes = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 60000));
          setOtpError(`Too many failed attempts. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`);
          return;
        }
      }
      setOtpError(err?.message ?? "Invalid code. Please try again.");
    }
  };

  const handleDecline = async () => {
    if (!signerToken) return;
    try {
      await declineMutation.mutateAsync({ signerToken, reason: declineReason.trim() || undefined });
      setIsDeclined(true);
      setShowDeclineModal(false);
      toast.success("You have declined to sign this document.");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to decline.");
    }
  };

  const handleSign = async () => {
    if (!signatureDataUrl) {
      toast.error("Please draw your signature before submitting.");
      return;
    }
    if (!signerToken) return;

    try {
      await captureMutation.mutateAsync({
        signerToken,
        signatureDataUrl,
        ipAddress: undefined,
        userAgent: navigator.userAgent,
      });

      const result = await completeMutation.mutateAsync({
        signerToken,
        userAgent: navigator.userAgent,
      });

      setIsComplete(true);
      if (result.certificateUrl) setCertificateUrl(result.certificateUrl);
      toast.success("Document signed successfully!");
    } catch (err: unknown) {
      toast.error((err as Error)?.message ?? "Signing failed. Please try again.");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading signing session…</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-8 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="font-semibold text-lg">Invalid or Expired Link</h2>
            <p className="text-muted-foreground text-sm">
              {error?.message ?? "This signing link is not valid. Please contact the sender."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (session.alreadySigned || isComplete) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-10 pb-10 text-center space-y-4">
            <CheckCircle className="w-14 h-14 text-emerald-500 mx-auto" />
            <h2 className="font-semibold text-xl">Document Signed</h2>
            <p className="text-muted-foreground text-sm">
              {session.alreadySigned
                ? "You have already signed this document."
                : "Your signature has been captured. Thank you!"}
            </p>
            {(certificateUrl || session.envelope?.certificateUrl) && (
              <a
                href={certificateUrl ?? session.envelope?.certificateUrl ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary text-sm underline"
              >
                <FileCheck className="w-4 h-4" />
                Download Certificate of Completion
              </a>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // OTP gate: show verification screen if verificationMethod !== 'none' and not yet verified
  if (!isComplete && signerVerificationMethod && signerVerificationMethod !== "none" && !otpVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-4">
          <div className="text-center space-y-2">
            <h2 className="font-semibold text-xl">Identity Verification Required</h2>
            <p className="text-muted-foreground text-sm">
              {!otpSent
                ? "This envelope requires identity verification. Click below to receive a one-time code."
                : "Enter the 6-digit code sent to your email address."}
            </p>
          </div>
          <Card>
            <CardContent className="pt-6 space-y-4">
              {!otpSent ? (
                <>
                  {signerVerificationMethod === "sms_otp" && (
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Mobile Phone Number</label>
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={e => setPhoneNumber(e.target.value)}
                        className="w-full border rounded-md px-3 py-2"
                        placeholder="+1 555 000 0000"
                        aria-label="Phone number for SMS OTP"
                      />
                      <p className="text-xs text-muted-foreground">We will send a verification code to this number.</p>
                    </div>
                  )}
                  <Button
                    className="w-full"
                    onClick={handleSendOtp}
                    disabled={sendOtpMutation.isPending || (signerVerificationMethod === "sms_otp" && !phoneNumber.trim())}
                  >
                    {sendOtpMutation.isPending ? "Sending…" : "Send Verification Code"}
                  </Button>
                </>
              ) : (
                <>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full border rounded-md px-3 py-2 text-center text-2xl tracking-widest font-mono"
                    placeholder="000000"
                    aria-label="OTP verification code"
                  />
                  {otpError && <p className="text-sm text-destructive">{otpError}</p>}
                  <Button className="w-full" onClick={handleVerifyOtp} disabled={otpCode.length < 6 || verifyOtpMutation.isPending || otpLocked}>
                    {verifyOtpMutation.isPending ? "Verifying…" : "Verify Code"}
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full" onClick={handleSendOtp} disabled={sendOtpMutation.isPending || resendCountdown > 0}>
                    {resendCountdown > 0 ? `Resend Code (${resendCountdown}s)` : "Resend Code"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }
  const { signer, envelope } = session;

  return (
    <>
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-2 mb-3">
            <PenLine className="w-6 h-6 text-primary" />
            <span className="font-bold text-lg text-primary">Native e-Sign</span>
          </div>
          <h1 className="text-2xl font-bold">{envelope.title}</h1>
          {envelope.message && (
            <p className="text-muted-foreground text-sm mt-1">{envelope.message}</p>
          )}
        </div>

        {/* Signer info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Signing as</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                {signer.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-medium text-sm">{signer.name}</p>
                <p className="text-xs text-muted-foreground">{signer.email}</p>
              </div>
              <Badge variant="outline" className="ml-auto capitalize">{signer.role}</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Documents */}
        {envelope.documentUrls && (envelope.documentUrls as Array<{ name: string; url: string }>).length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Documents to Review</CardTitle>
              <CardDescription className="text-xs">Please review all documents before signing.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              {(envelope.documentUrls as Array<{ name: string; url: string }>).map((doc, i) => (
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

        {/* Signature capture */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your Signature</CardTitle>
            <CardDescription className="text-xs">
              Draw your signature in the box below using your mouse or finger.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 space-y-4">
            <SignaturePad
              onCapture={(dataUrl) => setSignatureDataUrl(dataUrl)}
              onClear={() => setSignatureDataUrl(null)}
            />

            <Separator />

            <p className="text-xs text-muted-foreground leading-relaxed">
              By clicking <strong>Sign Document</strong>, I agree that my electronic signature is the legal equivalent
              of my manual signature on this document. I consent to be legally bound by this document's terms.
            </p>

            <Button
              className="w-full gap-2"
              size="lg"
              onClick={handleSign}
              disabled={!signatureDataUrl || captureMutation.isPending || completeMutation.isPending}
            >
              {(captureMutation.isPending || completeMutation.isPending) ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing…
                </>
              ) : (
                <>
                  <PenLine className="w-4 h-4" />
                  Sign Document
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground pb-4">
          Secured by Native e-Sign · Your IP address and timestamp are recorded for audit purposes.
        </p>
      </div>
    </div>

    {/* Decline reason modal */}
    <Dialog open={showDeclineModal} onOpenChange={setShowDeclineModal}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Decline to Sign</DialogTitle>
          <DialogDescription>
            Please let the sender know why you are declining. This is optional but helps them understand your decision.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label className="text-sm">Reason for declining (optional)</Label>
          <Textarea
            placeholder="e.g. I need to review the terms with my attorney before signing."
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            rows={3}
            className="resize-none"
          />
          <div className="flex flex-wrap gap-2">
            {[
              "Need legal review",
              "Incorrect information",
              "Not authorized to sign",
              "Document not ready",
            ].map((preset) => (
              <button
                key={preset}
                onClick={() => setDeclineReason(preset)}
                className="px-2 py-1 rounded-full text-xs border border-border bg-muted/40 hover:bg-muted text-muted-foreground transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setShowDeclineModal(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDecline}
            disabled={declineMutation.isPending}
            className="gap-2"
          >
            {declineMutation.isPending && (
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Confirm Decline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Declined confirmation screen */}
    {isDeclined && (
      <div className="fixed inset-0 bg-background/95 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <XCircle className="w-16 h-16 text-destructive mx-auto" />
          <h2 className="text-xl font-semibold">Signing Declined</h2>
          <p className="text-muted-foreground text-sm">
            You have declined to sign this document. The sender has been notified.
          </p>
          {declineReason && (
            <p className="text-xs text-muted-foreground italic">"{declineReason}"</p>
          )}
        </div>
      </div>
    )}
    </>
  );
}
