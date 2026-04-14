/**
 * Investor Portal Login — Sprint IP-1
 * Adapted from BorrowerLogin.tsx — email OTP only (no loan-number/last-name tab).
 * Includes lockout countdown timer, branded header, and portal-disabled notice.
 */
import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Lock, TrendingUp, Mail, KeyRound, Clock, Fingerprint, Smartphone } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

/** Format remaining seconds as MM:SS */
function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Check if the browser supports WebAuthn */
function isWebAuthnSupported(): boolean {
  return typeof window !== "undefined" &&
    "PublicKeyCredential" in window &&
    typeof (window as any).PublicKeyCredential !== "undefined";
}

/** Convert base64url string to Uint8Array */
function base64urlToUint8Array(base64url: string): Uint8Array {
  const padding = "=".repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

/** Convert ArrayBuffer to base64url string */
function arrayBufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

type LoginMode = "email" | "passkey";

export default function InvestorLogin() {
  const helpTemplate = useHelpTemplate('investors');
  const [, navigate] = useLocation();

  // Login mode
  const [loginMode, setLoginMode] = useState<LoginMode>("email");
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  // OTP flow state
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Lockout countdown state
  const [lockedUntilMs, setLockedUntilMs] = useState<number | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isLocked = lockedUntilMs !== null && countdownSeconds > 0;

  // Start/restart countdown when lockedUntilMs changes
  useEffect(() => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (!lockedUntilMs) { setCountdownSeconds(0); return; }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((lockedUntilMs - Date.now()) / 1000));
      setCountdownSeconds(remaining);
      if (remaining <= 0) {
        if (countdownRef.current) clearInterval(countdownRef.current);
        setLockedUntilMs(null);
      }
    };
    tick();
    countdownRef.current = setInterval(tick, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [lockedUntilMs]);

  // Detect WebAuthn support
  useEffect(() => {
    setWebAuthnSupported(isWebAuthnSupported());
  }, []);

  // tRPC queries and mutations
  const { data: branding } = trpc.investorPortal.getBranding.useQuery({
    domain: typeof window !== "undefined" ? window.location.hostname : undefined,
  });
  const requestOtpMutation = trpc.investorPortal.requestOtp.useMutation();
  const verifyOtpMutation = trpc.investorPortal.verifyOtp.useMutation();
  const passkeyAuthChallengeMutation = trpc.investorPortal.passkeyAuthChallenge.useMutation();
  const passkeyAuthVerifyMutation = trpc.investorPortal.passkeyAuthVerify.useMutation();

  const brandColor = branding?.primaryColor ?? "#1e3a5f";
  const companyName = branding?.companyName ?? "Investor Portal";
  const portalEnabled = branding === undefined ? true : (branding?.investorPortalEnabled ?? false);

  // ── Passkey: Authenticate ──────────────────────────────────────────────
  const handlePasskeyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { toast.error("Please enter your email address."); return; }
    if (!isWebAuthnSupported()) {
      toast.error("Your browser does not support passkey login. Please use the email code method.");
      return;
    }
    setPasskeyLoading(true);
    try {
      const challengeData = await passkeyAuthChallengeMutation.mutateAsync({
        email: email.trim(),
        tenantDomain: window.location.hostname,
      });
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: base64urlToUint8Array(challengeData.challenge),
          allowCredentials: challengeData.allowCredentials.map(c => ({
            id: base64urlToUint8Array(c.id),
            type: "public-key" as const,
            transports: (c.transports ?? []) as AuthenticatorTransport[],
          })),
          timeout: 60000,
          userVerification: "preferred",
        },
      }) as PublicKeyCredential | null;
      if (!credential) { toast.error("Passkey authentication was cancelled."); return; }
      const response = credential.response as AuthenticatorAssertionResponse;
      const result = await passkeyAuthVerifyMutation.mutateAsync({
        email: email.trim(),
        credentialId: arrayBufferToBase64url(credential.rawId),
        authenticatorData: arrayBufferToBase64url(response.authenticatorData),
        clientDataJSON: arrayBufferToBase64url(response.clientDataJSON),
        signature: arrayBufferToBase64url(response.signature),
        userHandle: response.userHandle ? arrayBufferToBase64url(response.userHandle) : undefined,
        tenantDomain: window.location.hostname,
        rememberMe,
      });
      if (rememberMe) {
        localStorage.setItem("investorToken", result.token);
        sessionStorage.removeItem("investorToken");
      } else {
        sessionStorage.setItem("investorToken", result.token);
        localStorage.removeItem("investorToken");
      }
      toast.success("Welcome back!");
      navigate("/investor/portal");
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        toast.error("Passkey authentication was cancelled or timed out.");
      } else if (err instanceof TRPCClientError) {
        if (err.data?.code === "NOT_FOUND") {
          toast.error("No passkey found for this email. Sign in with email code first, then register a passkey in Settings.");
        } else {
          toast.error(err.message || "Passkey authentication failed.");
        }
      } else {
        toast.error("Passkey authentication failed. Please try the email code method.");
      }
    } finally {
      setPasskeyLoading(false);
    }
  };

  // Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { toast.error("Please enter your email address."); return; }
    try {
      await requestOtpMutation.mutateAsync({ email: email.trim() });
      setOtpSent(true);
      toast.success("Login code sent! Check your email.");
    } catch (err) {
      if (err instanceof TRPCClientError) {
        if (err.data?.code === "TOO_MANY_REQUESTS") {
          toast.error("Too many code requests. Please wait 10 minutes before requesting another.");
        } else if (err.data?.code === "FORBIDDEN") {
          toast.error(err.message);
        } else {
          toast.error(err.message || "Failed to send code. Please try again.");
        }
      } else {
        toast.error("Failed to send code. Please try again.");
      }
    }
  };

  // Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (otpCode.length !== 6) { toast.error("Please enter the 6-digit code."); return; }
    try {
      const result = await verifyOtpMutation.mutateAsync({
        email: email.trim(),
        code: otpCode,
        rememberMe,
        ipAddress: undefined,
        userAgent: navigator.userAgent,
      });
      // Store session token
      if (rememberMe) {
        localStorage.setItem("investorToken", result.token);
        sessionStorage.removeItem("investorToken");
      } else {
        sessionStorage.setItem("investorToken", result.token);
        localStorage.removeItem("investorToken");
      }
      toast.success(`Welcome back${result.investorName ? `, ${result.investorName.split(" ")[0]}` : ""}!`);
      navigate("/investor/portal");
    } catch (err) {
      if (err instanceof TRPCClientError) {
        // Extract lockedUntilMs from cause for countdown
        const cause = err.cause as { lockedUntilMs?: number } | undefined;
        if (err.data?.code === "TOO_MANY_REQUESTS" && cause?.lockedUntilMs) {
          setLockedUntilMs(cause.lockedUntilMs);
          toast.error(err.message);
        } else {
          toast.error(err.message || "Invalid code. Please try again.");
        }
      } else {
        toast.error("Verification failed. Please try again.");
      }
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{ background: `linear-gradient(135deg, ${brandColor}22 0%, #0f172a 60%)`, backgroundColor: "#0f172a" }}
    ><div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-2"
            style={{ background: `${brandColor}33`, border: `1.5px solid ${brandColor}66` }}
          >
            {branding?.logoUrl ? (
              <img src={branding.logoUrl} alt={companyName} className="w-10 h-10 object-contain rounded-xl" />
            ) : (
              <TrendingUp className="w-7 h-7" style={{ color: brandColor }} />
            )}
          </div>
          <h1 className="text-2xl font-bold text-white">{companyName}</h1>
              <PageHelpButton />
          <p className="text-slate-400 text-sm">Investor Portal</p>
        </div>

        {/* Login mode toggle — only show if WebAuthn is supported */}
        {webAuthnSupported && portalEnabled && (
          <div className="flex rounded-lg bg-slate-800/60 p-1 gap-1 mb-2">
            <button
              type="button"
              onClick={() => { setLoginMode("email"); setOtpSent(false); setOtpCode(""); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-colors ${
                loginMode === "email" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-300"
              }`}
            >
              <Mail className="h-3.5 w-3.5" /> Email Code
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode("passkey"); setOtpSent(false); setOtpCode(""); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-colors ${
                loginMode === "passkey" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-300"
              }`}
            >
              <Fingerprint className="h-3.5 w-3.5" /> Passkey
            </button>
          </div>
        )}

        {/* Portal disabled notice */}
        {!portalEnabled && (
          <div className="flex items-start gap-3 bg-amber-900/30 border border-amber-700/50 rounded-lg p-4">
            <Lock className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />
            <p className="text-amber-300 text-sm">
              The investor portal is currently unavailable. Please contact your fund manager for assistance.
            </p>
          </div>
        )}

        {/* Lockout banner */}
        {isLocked && (
          <div className="flex items-start gap-3 bg-red-900/30 border border-red-700/50 rounded-lg p-4">
            <Clock className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-red-300 text-sm font-medium">Account temporarily locked</p>
              <p className="text-red-400 text-sm mt-0.5">
                Too many failed attempts. Try again in{" "}
                <span className="font-mono font-bold text-red-300">{formatCountdown(countdownSeconds)}</span>
              </p>
            </div>
          </div>
        )}

        {/* Login card */}
        <Card className="bg-slate-800/80 border-slate-700 shadow-2xl backdrop-blur-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              {loginMode === "passkey" ? (
                <><Fingerprint className="h-5 w-5" style={{ color: brandColor }} /> Biometric Sign In</>
              ) : otpSent ? (
                <><KeyRound className="h-5 w-5" style={{ color: brandColor }} /> Enter Your Code</>
              ) : (
                <><Mail className="h-5 w-5" style={{ color: brandColor }} /> Sign In</>
              )}
            </CardTitle>
            <CardDescription className="text-slate-400">
              {loginMode === "passkey"
                ? "Sign in using Face ID, Touch ID, or your device PIN — no code required."
                : otpSent
                  ? `A 6-digit code was sent to ${email}. It expires in 10 minutes.`
                  : "Enter your registered email address to receive a one-time login code."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loginMode === "passkey" ? (
              /* ── Passkey login form ── */
              <form onSubmit={handlePasskeyLogin} className="space-y-4">
                <div>
                  <Label className="text-slate-300">Email Address</Label>
                  <Input
                    type="email"
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    disabled={!portalEnabled}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="investor-remember-passkey"
                    checked={rememberMe}
                    onCheckedChange={(v) => setRememberMe(v === true)}
                    className="border-slate-500 data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600"
                  />
                  <label htmlFor="investor-remember-passkey" className="text-sm text-slate-400 cursor-pointer select-none">
                    Remember me for 30 days
                  </label>
                </div>
                <Button
                  type="submit"
                  className="w-full text-white flex items-center justify-center gap-2"
                  style={{ background: portalEnabled ? brandColor : "#64748b" }}
                  disabled={passkeyLoading || !portalEnabled}
                >
                  <Fingerprint className="h-4 w-4" />
                  {passkeyLoading ? "Authenticating…" : "Sign in with Passkey"}
                </Button>
                <p className="text-slate-500 text-xs text-center">
                  First time?{" "}
                  <button type="button" className="text-teal-400 hover:text-teal-300 underline" onClick={() => setLoginMode("email")}>
                    Sign in with email code
                  </button>{" "}
                  first, then register a passkey in Settings.
                </p>
                <p className="text-slate-600 text-xs text-center mt-1">
                  Lost access to your passkey?{" "}
                  <button
                    type="button"
                    className="text-slate-400 hover:text-slate-300 underline"
                    onClick={() => {
                      setLoginMode("email");
                      setOtpSent(false);
                      setOtpCode("");
                      toast.info("Enter your email to receive a one-time sign-in code.");
                    }}
                  >
                    Sign in with email instead
                  </button>
                </p>
              </form>
            ) : !otpSent ? (
              /* ── Step 1: Request OTP ── */
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <Label className="text-slate-300">Email Address</Label>
                  <Input
                    type="email"
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    disabled={!portalEnabled}
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full text-white"
                  style={{ background: portalEnabled ? brandColor : "#64748b" }}
                  disabled={requestOtpMutation.isPending || !portalEnabled}
                >
                  {requestOtpMutation.isPending ? "Sending..." : "Send Login Code"}
                </Button>
              </form>
            ) : (
              /* ── Step 2: Verify OTP ── */
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <Label className="text-slate-300">Login Code</Label>
                  <Input
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-center text-2xl tracking-widest font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    disabled={isLocked}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="investor-remember-me"
                    checked={rememberMe}
                    onCheckedChange={(v) => setRememberMe(v === true)}
                    className="border-slate-500 data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600"
                    disabled={isLocked}
                  />
                  <label htmlFor="investor-remember-me" className="text-sm text-slate-400 cursor-pointer select-none">
                    Remember me for 30 days
                  </label>
                </div>
                <Button
                  type="submit"
                  className="w-full text-white"
                  style={{ background: isLocked ? "#64748b" : brandColor }}
                  disabled={verifyOtpMutation.isPending || isLocked}
                >
                  {isLocked
                    ? `Locked — try again in ${formatCountdown(countdownSeconds)}`
                    : verifyOtpMutation.isPending
                      ? "Verifying..."
                      : "Verify & Sign In"}
                </Button>
                <button
                  type="button"
                  className="w-full text-slate-500 text-sm hover:text-slate-300 transition-colors"
                  onClick={() => { setOtpSent(false); setOtpCode(""); setLockedUntilMs(null); }}
                >
                  ← Use a different email or resend code
                </button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="flex items-start gap-2 text-slate-500 text-xs px-1">
          <Building2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <p>
            {branding?.footerText ?? "This portal provides read-only access to your investment account. For questions, contact your fund manager directly."}
            {branding?.supportEmail && (
              <>
                {" "}&bull;{" "}
                <a href={`mailto:${branding.supportEmail}`} className="underline hover:text-slate-300 transition-colors">
                  {branding.supportEmail}
                </a>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
