import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Mail, CheckCircle2, Loader2 } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { useLocation } from "wouter";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function BrokerPortalLogin() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resendSent, setResendSent] = useState(false);

  // Check for token in URL (magic-link click)
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get("token");

  const validateToken = trpc.brokerPortal.validateToken.useQuery(
    { token: token! },
    { enabled: !!token, retry: false }
  );

  useEffect(() => {
    if (validateToken.data?.broker) {
      localStorage.setItem("brokerPortalToken", token!);
      navigate("/broker-portal");
    }
  }, [validateToken.data, token, navigate]);

  useEffect(() => {
    if (validateToken.isError) {
      toast.error("This login link has expired or is invalid. Please request a new one.");
    }
  }, [validateToken.isError]);

  const requestLogin = trpc.brokerPortal.requestLogin.useMutation({
    onSuccess: () => setSent(true),
    onError: (err: any) => toast.error(err.message),
  });

  const resendLogin = trpc.brokerPortal.requestLogin.useMutation({
    onSuccess: () => setResendSent(true),
    onError: (err: any) => toast.error(err.message),
  });

  if (token) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4"><Card className="w-full max-w-md">
          <CardContent className="pt-8 pb-8 text-center">
            {validateToken.isLoading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-slate-400" />
                <p className="text-slate-600">Verifying your login link…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                  <Mail className="h-6 w-6 text-red-600" />
                </div>
                <p className="font-semibold text-slate-800">Link expired or invalid</p>
                <p className="text-sm text-slate-500">
                  Magic links expire after 24 hours. Enter your email to get a new one instantly.
                </p>
                {resendSent ? (
                  <div className="flex flex-col items-center gap-2">
                    <CheckCircle2 className="h-8 w-8 text-green-500" />
                    <p className="text-sm text-slate-600">
                      New link sent to <strong>{resendEmail}</strong>. Check your inbox.
                    </p>
                  </div>
                ) : (
                  <div className="flex gap-2 w-full max-w-xs">
                    <Input
                      type="email"
                      placeholder="your@email.com"
                      value={resendEmail}
                      onChange={e => setResendEmail(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      onClick={() => { if (resendEmail) resendLogin.mutate({ email: resendEmail }); }}
                      disabled={!resendEmail || resendLogin.isPending}
                    >
                      {resendLogin.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Resend"}
                    </Button>
                  </div>
                )}
                <Button variant="ghost" size="sm" onClick={() => navigate("/broker-portal/login")} className="text-slate-400">
                  Back to Login
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-amber-500 mb-4">
            <Briefcase className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Broker Portal</h1>
              <PageHelpButton />
          <p className="text-slate-400 text-sm mt-1">Submit deals and track your commissions</p>
        </div>

        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Sign in to your account</CardTitle>
            <CardDescription>
              Enter your email address and we'll send you a secure login link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="flex flex-col items-center gap-4 py-4 text-center">
                <div className="h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800">Check your inbox</p>
                  <p className="text-sm text-slate-500 mt-1">
                    We sent a login link to <strong>{email}</strong>. It expires in 24 hours.
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { setSent(false); setEmail(""); }}>
                  Use a different email
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!email) return;
                  requestLogin.mutate({ email });
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@brokerage.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={requestLogin.isPending || !email}
                >
                  {requestLogin.isPending ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Sending…</>
                  ) : (
                    <><Mail className="h-4 w-4 mr-2" />Send Login Link</>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-slate-500 text-xs mt-6">
          Not a registered broker?{" "}
          <a href="/" className="text-amber-400 hover:underline">Contact your lender</a>
        </p>
      </div>
    </div>
  );
}
