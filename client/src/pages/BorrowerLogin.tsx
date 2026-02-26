import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Lock, FileText, Mail, KeyRound } from "lucide-react";
import { toast } from "sonner";

export default function BorrowerLogin() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const [loanNumber, setLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [lastName, setLastName] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [otpEmail, setOtpEmail] = useState("");
  const [otpLoanNumber, setOtpLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpRememberMe, setOtpRememberMe] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const loan = params.get("loan");
    if (loan) { setLoanNumber(loan); setOtpLoanNumber(loan); }
  }, [search]);

  const { data: branding } = trpc.borrower.getBranding.useQuery({});
  // Default to true while loading so the form isn't flash-disabled on first render
  const portalEnabled = branding === undefined ? true : (branding?.borrowerPortalEnabled ?? false);
  const brandColor = branding?.primaryColor ?? "#0d9488";
  const accentColor = branding?.accentColor ?? "#0d9488";

  const loginMutation = trpc.borrower.login.useMutation({
    onSuccess: ({ token }) => {
      if (rememberMe) localStorage.setItem("borrower_token", token);
      else sessionStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: (e) => toast.error(e.message),
  });

  const requestOtpMutation = trpc.borrower.requestOtp.useMutation({
    onSuccess: () => { setOtpSent(true); toast.success("Check your email — a 6-digit code has been sent."); },
    onError: (e) => toast.error(e.message),
  });

  const verifyOtpMutation = trpc.borrower.verifyOtp.useMutation({
    onSuccess: ({ token }) => {
      if (otpRememberMe) localStorage.setItem("borrower_token", token);
      else sessionStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: (e) => toast.error(e.message),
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
    if (otpCode.length !== 6) { toast.error("Please enter the 6-digit code from your email."); return; }
    verifyOtpMutation.mutate({ email: otpEmail.trim(), code: otpCode.trim(), rememberMe: otpRememberMe });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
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
          {branding?.welcomeMessage ? (
            <p className="text-slate-300 text-sm mt-1 max-w-sm mx-auto">{branding.welcomeMessage}</p>
          ) : (
            <p className="text-slate-400 text-sm">Access your loan information securely</p>
          )}
        </div>

        {/* Portal disabled notice — shown when lender has turned off the portal */}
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

        <Card className={`bg-slate-800/60 border-slate-700 backdrop-blur-sm transition-opacity ${!portalEnabled ? "opacity-40 pointer-events-none select-none" : ""}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Lock className="h-4 w-4" style={{ color: accentColor }} /> Sign In
            </CardTitle>
            <CardDescription className="text-slate-400">Choose how you'd like to access your loan account.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Tabs defaultValue="lastname">
              <TabsList className="w-full bg-slate-700/50 mb-4">
                <TabsTrigger value="lastname" className="flex-1 data-[state=active]:text-white text-slate-300" style={{ "--tw-bg-opacity": "1" } as any}
                  data-active-color={brandColor}
                >
                  <KeyRound className="h-3.5 w-3.5 mr-1.5" /> Last Name
                </TabsTrigger>
                <TabsTrigger value="email" className="flex-1 data-[state=active]:text-white text-slate-300">
                  <Mail className="h-3.5 w-3.5 mr-1.5" /> Email Code
                </TabsTrigger>
              </TabsList>

              <TabsContent value="lastname">
                <form onSubmit={handleLastNameSubmit} className="space-y-4">
                  <div>
                    <Label className="text-slate-300">Loan Number</Label>
                    <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500" placeholder="e.g. LN-2024-001" value={loanNumber} onChange={e => setLoanNumber(e.target.value.toUpperCase())} autoComplete="off" />
                  </div>
                  <div>
                    <Label className="text-slate-300">Last Name</Label>
                    <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500" placeholder="Your last name" value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Checkbox id="remember-me" checked={rememberMe} onCheckedChange={(v) => setRememberMe(v === true)} className="border-slate-500 data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600" />
                    <label htmlFor="remember-me" className="text-sm text-slate-400 cursor-pointer select-none">Remember me for 30 days</label>
                  </div>
                  <Button type="submit" className="w-full text-white mt-1" style={{ background: brandColor }} disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? "Signing in..." : "Access My Loan"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="email">
                {!otpSent ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div>
                      <Label className="text-slate-300">Loan Number</Label>
                      <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500" placeholder="e.g. LN-2024-001" value={otpLoanNumber} onChange={e => setOtpLoanNumber(e.target.value.toUpperCase())} autoComplete="off" />
                    </div>
                    <div>
                      <Label className="text-slate-300">Email Address</Label>
                      <Input type="email" className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500" placeholder="The email on your loan file" value={otpEmail} onChange={e => setOtpEmail(e.target.value)} autoComplete="email" />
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
                      <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-center text-2xl tracking-widest font-mono" placeholder="000000" value={otpCode} onChange={e => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} inputMode="numeric" autoComplete="one-time-code" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="otp-remember-me" checked={otpRememberMe} onCheckedChange={(v) => setOtpRememberMe(v === true)} className="border-slate-500 data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600" />
                      <label htmlFor="otp-remember-me" className="text-sm text-slate-400 cursor-pointer select-none">Remember me for 30 days</label>
                    </div>
                    <Button type="submit" className="w-full text-white" style={{ background: brandColor }} disabled={verifyOtpMutation.isPending}>
                      {verifyOtpMutation.isPending ? "Verifying..." : "Verify & Sign In"}
                    </Button>
                    <button type="button" className="w-full text-slate-500 text-sm hover:text-slate-300 transition-colors" onClick={() => { setOtpSent(false); setOtpCode(""); }}>
                      ← Use a different email or resend code
                    </button>
                  </form>
                )}
              </TabsContent>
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
