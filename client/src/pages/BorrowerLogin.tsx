import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Lock, FileText, Mail, KeyRound, Clock, Smartphone } from "lucide-react";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

/** Format remaining seconds as MM:SS */
function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function BorrowerLogin() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [, navigate] = useLocation();
  const search = useSearch();
  const [loanNumber, setLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [lastName, setLastName] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Email OTP state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpLoanNumber, setOtpLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpRememberMe, setOtpRememberMe] = useState(false);

  // SMS OTP state
  const [smsLoanNumber, setSmsLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [smsEmail, setSmsEmail] = useState(""); // needed for verifyOtp (server uses email as identity)
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [smsRememberMe, setSmsRememberMe] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState<string | null>(null);

  // Lockout countdown state (shared across OTP tabs)
  const [lockedUntilMs, setLockedUntilMs] = useState<number | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Resend cooldown state (60-second server-side throttle)
  const [resendCountdown, setResendCountdown] = useState(0);
  const resendRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const loan = params.get("loan");
    if (loan) { setLoanNumber(loan); setOtpLoanNumber(loan); setSmsLoanNumber(loan); }
  }, [search]);

  // Start or restart the countdown whenever lockedUntilMs changes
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

  const { data: branding } = trpc.borrower.getBranding.useQuery({});
  // Default to true while loading so the form isn't flash-disabled on first render
  const portalEnabled = branding === undefined ? true : (branding?.borrowerPortalEnabled ?? false);
  const brandColor = branding?.primaryColor ?? "#0d9488";
  const accentColor = branding?.accentColor ?? "#0d9488";
  const smsOtpEnabled = branding?.smsOtpEnabled ?? false;

  const loginMutation = trpc.borrower.login.useMutation({
    onSuccess: ({ token }) => {
      if (rememberMe) localStorage.setItem("borrower_token", token);
      else sessionStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: (e) => toast.error(e.message),
  });

  const startResendCountdown = (ms: number) => {
    if (resendRef.current) clearInterval(resendRef.current);
    const endAt = Date.now() + ms;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setResendCountdown(remaining);
      if (remaining <= 0 && resendRef.current) clearInterval(resendRef.current);
    };
    tick();
    resendRef.current = setInterval(tick, 1000);
  };

  const requestOtpMutation = trpc.borrower.requestOtp.useMutation({
    onSuccess: (data) => {
      const cooldownMs = (data as any).cooldownMs as number | undefined;
      if (cooldownMs && cooldownMs > 0) {
        startResendCountdown(cooldownMs);
        toast.info(`Please wait ${Math.ceil(cooldownMs / 1000)}s before requesting another code.`);
        return;
      }
      setOtpSent(true);
      startResendCountdown(60000);
      toast.success("Check your email — a 6-digit code has been sent.");
    },
    onError: (e) => toast.error(e.message),
  });

  const requestSmsOtpMutation = trpc.borrower.requestOtp.useMutation({
    onSuccess: (data) => {
      const cooldownMs = (data as any).cooldownMs as number | undefined;
      if (cooldownMs && cooldownMs > 0) {
        startResendCountdown(cooldownMs);
        toast.info(`Please wait ${Math.ceil(cooldownMs / 1000)}s before requesting another code.`);
        return;
      }
      setSmsSent(true);
      setMaskedPhone((data as any).maskedPhone ?? null);
      startResendCountdown(60000);
      toast.success("A 6-digit code has been sent to your phone.");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleOtpError = (e: unknown) => {
    if (e instanceof TRPCClientError && e.data?.httpStatus === 429) {
      const cause = (e as any).cause as { lockedUntilMs?: number } | undefined;
      const ms = cause?.lockedUntilMs;
      if (ms && ms > Date.now()) {
        setLockedUntilMs(ms);
      } else {
        setLockedUntilMs(Date.now() + 30 * 60 * 1000);
      }
    }
    if (e instanceof Error) toast.error(e.message);
  };

  const verifyOtpMutation = trpc.borrower.verifyOtp.useMutation({
    onSuccess: ({ token }) => {
      if (otpRememberMe) localStorage.setItem("borrower_token", token);
      else sessionStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: handleOtpError,
  });

  const verifySmsOtpMutation = trpc.borrower.verifyOtp.useMutation({
    onSuccess: ({ token }) => {
      if (smsRememberMe) localStorage.setItem("borrower_token", token);
      else sessionStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: handleOtpError,
  });

  const handleLastNameSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!loanNumber.trim() || !lastName.trim()) { toast.error("Please enter both your loan number and last name."); return; }
    loginMutation.mutate({ loanNumber: loanNumber.trim(), lastName: lastName.trim(), rememberMe });
  };

  const handleRequestOtp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!otpLoanNumber.trim() || !otpEmail.trim()) { toast.error("Please enter your loan number and email address."); return; }
    requestOtpMutation.mutate({ loanNumber: otpLoanNumber.trim(), email: otpEmail.trim() });
  };

  const handleVerifyOtp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lockedUntilMs && lockedUntilMs > Date.now()) return;
    if (otpCode.length !== 6) { toast.error("Please enter the 6-digit code from your email."); return; }
    verifyOtpMutation.mutate({ email: otpEmail.trim(), code: otpCode.trim(), rememberMe: otpRememberMe, method: "email_otp" });
  };

  const handleRequestSmsOtp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!smsLoanNumber.trim() || !smsEmail.trim()) { toast.error("Please enter your loan number and the email address on your loan file."); return; }
    requestSmsOtpMutation.mutate({ loanNumber: smsLoanNumber.trim(), email: smsEmail.trim(), channel: "sms" });
  };

  const handleVerifySmsOtp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lockedUntilMs && lockedUntilMs > Date.now()) return;
    if (smsCode.length !== 6) { toast.error("Please enter the 6-digit code from your SMS."); return; }
    verifySmsOtpMutation.mutate({ email: smsEmail.trim(), code: smsCode.trim(), rememberMe: smsRememberMe, method: "sms_otp" });
  };

  const isLocked = !!lockedUntilMs && lockedUntilMs > Date.now();

  const inputCls = "mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500";
  const checkboxCls = "border-slate-500 data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600";

  return (
    <div className="min-h-screen px-4 sm:px-6 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md mx-auto space-y-6">
        <div className="text-center space-y-2">
          {branding?.logoUrl ? (
            <img src={branding.logoUrl} alt={branding.companyName ?? "Lender"} className="h-12 w-auto max-w-[160px] object-contain mx-auto mb-2" />
          ) : (
            <div
              className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-2"
              style={{ background: `${brandColor}22`, border: `1px solid ${brandColor}55` }}
            >
              <Building2 className="h-7 w-7" style={{ color: brandColor }} />
            </div>
          )}
          <h1 className="text-2xl font-bold text-white">{branding?.companyName ?? "Borrower Portal"}</h1>
              <PageHelpButton />
          {branding?.welcomeMessage ? (
            <p className="text-slate-300 text-sm mt-1 max-w-sm mx-auto">{branding.welcomeMessage}</p>
          ) : (
            <p className="text-slate-400 text-sm">Access your loan information securely</p>
          )}
        </div>

        {/* Portal disabled notice */}
        {branding !== undefined && !portalEnabled && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <span className="text-amber-400 font-semibold text-sm">Portal Temporarily Unavailable</span>
            </div>
            <p className="text-slate-300 text-sm">The borrower portal has been temporarily disabled by your lender. Please contact them directly for assistance.</p>
          </div>
        )}

        {/* OTP Lockout banner */}
        {isLocked && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-red-500/20 border border-red-500/30">
                <Clock className="h-5 w-5 text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-red-300 font-semibold text-sm">Account Temporarily Locked</p>
                <p className="text-slate-400 text-xs mt-0.5">Too many failed attempts. Please wait before trying again.</p>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-2xl font-mono font-bold text-red-300 tabular-nums">
                  {formatCountdown(countdownSeconds)}
                </div>
                <div className="text-xs text-slate-500">remaining</div>
              </div>
            </div>
          </div>
        )}

        <Card className={`bg-slate-800/60 border-slate-700 backdrop-blur-sm transition-opacity ${!portalEnabled ? "opacity-40 pointer-events-none select-none" : ""}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Lock className="h-4 w-4" style={{ color: accentColor }} /> Sign In
            </CardTitle>
            <CardDescription className="text-slate-400">Choose how you'd like to access your loan account.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Tabs defaultValue="lastname">
              <TabsList className={`w-full bg-slate-700/50 mb-4 ${smsOtpEnabled ? "grid grid-cols-3" : ""}`}>
                <TabsTrigger value="lastname" className="flex-1 data-[state=active]:text-white text-slate-300">
                  <KeyRound className="h-3.5 w-3.5 mr-1.5" /> Last Name
                </TabsTrigger>
                <TabsTrigger value="email" className="flex-1 data-[state=active]:text-white text-slate-300">
                  <Mail className="h-3.5 w-3.5 mr-1.5" /> Email Code
                </TabsTrigger>
                {smsOtpEnabled && (
                  <TabsTrigger value="sms" className="flex-1 data-[state=active]:text-white text-slate-300">
                    <Smartphone className="h-3.5 w-3.5 mr-1.5" /> SMS Code
                  </TabsTrigger>
                )}
              </TabsList>

              {/* ── Last Name tab ── */}
              <TabsContent value="lastname">
                <form onSubmit={handleLastNameSubmit} className="space-y-4">
                  <div>
                    <Label className="text-slate-300">Loan Number</Label>
                    <Input className={inputCls} placeholder="e.g. LN-2024-001" value={loanNumber} onChange={e => setLoanNumber(e.target.value.toUpperCase())} autoComplete="off" />
                  </div>
                  <div>
                    <Label className="text-slate-300">Last Name</Label>
                    <Input className={inputCls} placeholder="Your last name" value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Checkbox id="remember-me" checked={rememberMe} onCheckedChange={(v) => setRememberMe(v === true)} className={checkboxCls} />
                    <label htmlFor="remember-me" className="text-sm text-slate-400 cursor-pointer select-none">Remember me for 30 days</label>
                  </div>
                  <Button type="submit" className="w-full text-white mt-1" style={{ background: brandColor }} disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? "Signing in..." : "Access My Loan"}
                  </Button>
                </form>
              </TabsContent>

              {/* ── Email OTP tab ── */}
              <TabsContent value="email">
                {!otpSent ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div>
                      <Label className="text-slate-300">Loan Number</Label>
                      <Input className={inputCls} placeholder="e.g. LN-2024-001" value={otpLoanNumber} onChange={e => setOtpLoanNumber(e.target.value.toUpperCase())} autoComplete="off" />
                    </div>
                    <div>
                      <Label className="text-slate-300">Email Address</Label>
                      <Input type="email" className={inputCls} placeholder="The email on your loan file" value={otpEmail} onChange={e => setOtpEmail(e.target.value)} autoComplete="email" />
                    </div>
                    <Button type="submit" className="w-full text-white" style={{ background: brandColor }} disabled={requestOtpMutation.isPending}>
                      {requestOtpMutation.isPending ? "Sending..." : "Send Login Code"}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <p className="text-slate-400 text-sm">A 6-digit code was sent to <span className="text-teal-400 font-medium">{otpEmail}</span>. It expires in 10 minutes.</p>
                    <div>
                      <Label className="text-slate-300">Login Code</Label>
                      <Input
                        className={`${inputCls} text-center text-2xl tracking-widest font-mono disabled:opacity-50 disabled:cursor-not-allowed`}
                        placeholder="000000"
                        value={otpCode}
                        onChange={e => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        maxLength={6}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        disabled={isLocked}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="otp-remember-me" checked={otpRememberMe} onCheckedChange={(v) => setOtpRememberMe(v === true)} className={checkboxCls} disabled={isLocked} />
                      <label htmlFor="otp-remember-me" className="text-sm text-slate-400 cursor-pointer select-none">Remember me for 30 days</label>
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
                    {resendCountdown > 0 && (
                      <div className="w-full space-y-1">
                        <div className="w-full h-1 rounded-full bg-slate-700 overflow-hidden">
                          <div
                            role="progressbar"
                            aria-valuenow={resendCountdown}
                            aria-valuemin={0}
                            aria-valuemax={60}
                            className="h-1 rounded-full bg-primary transition-all duration-1000 ease-linear"
                            style={{ width: `${(resendCountdown / 60) * 100}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500 text-center">{resendCountdown}s until resend is available</p>
                      </div>
                    )}
                    <button
                      type="button"
                      className="w-full text-slate-500 text-sm hover:text-slate-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-500"
                      disabled={resendCountdown > 0}
                      onClick={() => { setOtpSent(false); setOtpCode(""); setLockedUntilMs(null); }}
                    >
                      {resendCountdown > 0 ? "" : "← Use a different email or resend code"}
                    </button>
                  </form>
                )}
              </TabsContent>

              {/* ── SMS OTP tab (only rendered when smsOtpEnabled) ── */}
              {smsOtpEnabled && (
                <TabsContent value="sms">
                  {!smsSent ? (
                    <form onSubmit={handleRequestSmsOtp} className="space-y-4">
                      <p className="text-slate-400 text-xs bg-slate-700/40 rounded-lg px-3 py-2">
                        Enter your loan number and the email address on your loan file. A 6-digit code will be sent to the phone number your lender has on record.
                      </p>
                      <div>
                        <Label className="text-slate-300">Loan Number</Label>
                        <Input className={inputCls} placeholder="e.g. LN-2024-001" value={smsLoanNumber} onChange={e => setSmsLoanNumber(e.target.value.toUpperCase())} autoComplete="off" />
                      </div>
                      <div>
                        <Label className="text-slate-300">Email Address</Label>
                        <Input type="email" className={inputCls} placeholder="The email on your loan file" value={smsEmail} onChange={e => setSmsEmail(e.target.value)} autoComplete="email" />
                      </div>
                      <Button type="submit" className="w-full text-white" style={{ background: brandColor }} disabled={requestSmsOtpMutation.isPending}>
                        {requestSmsOtpMutation.isPending ? "Sending SMS..." : "Send SMS Code"}
                      </Button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifySmsOtp} className="space-y-4">
                      {maskedPhone ? (
                        <p className="text-slate-400 text-sm">Code sent to <span className="font-mono text-slate-300">{maskedPhone}</span>. It expires in 10 minutes.</p>
                      ) : (
                        <p className="text-slate-400 text-sm">A 6-digit code was sent to the phone number on your loan file. It expires in 10 minutes.</p>
                      )}
                      <div>
                        <Label className="text-slate-300">SMS Code</Label>
                        <Input
                          className={`${inputCls} text-center text-2xl tracking-widest font-mono disabled:opacity-50 disabled:cursor-not-allowed`}
                          placeholder="000000"
                          value={smsCode}
                          onChange={e => setSmsCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          maxLength={6}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          disabled={isLocked}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox id="sms-remember-me" checked={smsRememberMe} onCheckedChange={(v) => setSmsRememberMe(v === true)} className={checkboxCls} disabled={isLocked} />
                        <label htmlFor="sms-remember-me" className="text-sm text-slate-400 cursor-pointer select-none">Remember me for 30 days</label>
                      </div>
                      <Button
                        type="submit"
                        className="w-full text-white"
                        style={{ background: isLocked ? "#64748b" : brandColor }}
                        disabled={verifySmsOtpMutation.isPending || isLocked}
                      >
                        {isLocked
                          ? `Locked — try again in ${formatCountdown(countdownSeconds)}`
                          : verifySmsOtpMutation.isPending
                            ? "Verifying..."
                            : "Verify & Sign In"}
                      </Button>
                      {resendCountdown > 0 && (
                        <div className="w-full space-y-1">
                          <div className="w-full h-1 rounded-full bg-slate-700 overflow-hidden">
                            <div
                              role="progressbar"
                              aria-valuenow={resendCountdown}
                              aria-valuemin={0}
                              aria-valuemax={60}
                              className="h-1 rounded-full bg-primary transition-all duration-1000 ease-linear"
                              style={{ width: `${(resendCountdown / 60) * 100}%` }}
                            />
                          </div>
                          <p className="text-xs text-slate-500 text-center">{resendCountdown}s until resend is available</p>
                        </div>
                      )}
                      <button
                        type="button"
                        className="w-full text-slate-500 text-sm hover:text-slate-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-500"
                        disabled={resendCountdown > 0}
                        onClick={() => { setSmsSent(false); setSmsCode(""); setLockedUntilMs(null); }}
                      >
                        {resendCountdown > 0 ? "" : "← Resend code or use a different email"}
                      </button>
                    </form>
                  )}
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>

        <div className="flex items-start gap-2 text-slate-500 text-xs px-1">
          <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <p>
            {branding?.footerText ?? "This portal provides read-only access to your loan details. For questions or payments, contact your lender directly."}
            {branding?.supportEmail && (
              <> &bull; <a href={`mailto:${branding.supportEmail}`} className="underline hover:text-slate-300 transition-colors">{branding.supportEmail}</a></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
