import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Building2, User, Globe, CheckCircle2, ArrowRight, ArrowLeft,
  Loader2, AlertCircle, Lock, Briefcase
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageHelpButton } from "@/components/PageHelpButton";

// Extract token from URL query param
function useQueryParam(key: string): string | null {
  const [location] = useLocation();
  const params = new URLSearchParams(window.location.search);
  return params.get(key);
}

const STEPS = [
  { id: 1, label: "Verify Invite", icon: Lock },
  { id: 2, label: "Company Setup", icon: Building2 },
  { id: 3, label: "Admin Account", icon: User },
  { id: 4, label: "Confirmation", icon: CheckCircle2 },
];

const COUNTRIES = [
  { value: "US", label: "United States", currency: "USD" },
  { value: "CA", label: "Canada", currency: "CAD" },
  { value: "AU", label: "Australia", currency: "AUD" },
  { value: "GB", label: "United Kingdom", currency: "GBP" },
  { value: "NZ", label: "New Zealand", currency: "NZD" },
];

export default function InviteAccept() {
  const helpTemplate = useHelpTemplate('default');
  const [, navigate] = useLocation();
  const token = useQueryParam("token");
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);

  // Form state
  const [companyName, setCompanyName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [country, setCountry] = useState<"US" | "CA" | "AU" | "GB" | "NZ">("US");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [subdomainError, setSubdomainError] = useState("");

  // Fetch invite details
  const inviteQuery = trpc.superAdmin.getInviteByToken.useQuery(
    { token: token ?? "" },
    { enabled: !!token, retry: false }
  );

  // Pre-fill from invite
  useEffect(() => {
    if (inviteQuery.data) {
      if (inviteQuery.data.companyName) setCompanyName(inviteQuery.data.companyName);
      if (inviteQuery.data.contactName) setAdminName(inviteQuery.data.contactName);
      if (inviteQuery.data.email) setAdminEmail(inviteQuery.data.email);
    }
  }, [inviteQuery.data]);

  // Auto-generate subdomain from company name
  useEffect(() => {
    if (companyName && step === 2) {
      const generated = companyName
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 30);
      setSubdomain(generated);
    }
  }, [companyName]);

  const acceptMutation = trpc.superAdmin.acceptInvite.useMutation({
    onSuccess: () => {
      setDone(true);
      setStep(4);
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to complete onboarding");
    },
  });

  const validateSubdomain = (val: string) => {
    if (!val) { setSubdomainError("Subdomain is required"); return false; }
    if (!/^[a-z0-9-]+$/.test(val)) { setSubdomainError("Only lowercase letters, numbers, and hyphens"); return false; }
    if (val.length < 2) { setSubdomainError("At least 2 characters required"); return false; }
    setSubdomainError("");
    return true;
  };

  const handleNext = () => {
    if (step === 2) {
      if (!companyName.trim()) { toast.error("Company name is required"); return; }
      if (!validateSubdomain(subdomain)) return;
    }
    if (step === 3) {
      if (!adminName.trim()) { toast.error("Admin name is required"); return; }
      if (!adminEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
        toast.error("Valid admin email is required"); return;
      }
    }
    setStep(s => s + 1);
  };

  const handleSubmit = () => {
    if (!token) return;
    acceptMutation.mutate({ token, companyName, subdomain, country, adminName, adminEmail });
  };

  // No token in URL
  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="flex justify-end"><PageHelpButton /></div><Card className="w-full max-w-md border-slate-700 bg-slate-800/80 text-white">
          <CardHeader className="text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
            <CardTitle className="text-white">Invalid Invitation Link</CardTitle>
            <CardDescription className="text-slate-400">
              This invitation link is missing a token. Please check your email for the correct link.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Loading invite
  if (inviteQuery.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center">
        <div className="text-center text-white">
          <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4 text-blue-400" />
          <p className="text-slate-300">Verifying your invitation...</p>
        </div>
      </div>
    );
  }

  // Invalid / expired / revoked invite
  if (inviteQuery.error) {
    const msg = inviteQuery.error.message;
    const isExpired = msg.toLowerCase().includes("expired");
    const isRevoked = msg.toLowerCase().includes("revoked");
    const isUsed = msg.toLowerCase().includes("already been accepted");
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-slate-700 bg-slate-800/80">
          <CardHeader className="text-center">
            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
            <CardTitle className="text-white">
              {isExpired ? "Invitation Expired" : isRevoked ? "Invitation Revoked" : isUsed ? "Already Accepted" : "Invalid Invitation"}
            </CardTitle>
            <CardDescription className="text-slate-400">
              {isExpired && "This invitation link has expired. Please contact your LendAutomate administrator to request a new invitation."}
              {isRevoked && "This invitation has been revoked. Please contact your LendAutomate administrator for assistance."}
              {isUsed && "This invitation has already been used to set up an account. Please log in to your LendAutomate platform."}
              {!isExpired && !isRevoked && !isUsed && msg}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full border-slate-600 text-slate-300" onClick={() => navigate("/")}>
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const invite = inviteQuery.data;
  const selectedCountry = COUNTRIES.find(c => c.value === country);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col">
      {/* Header */}
      <header className="px-6 py-4 flex items-center gap-3 border-b border-slate-700/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <Briefcase className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-semibold text-lg">LendAutomate</span>
          <Badge variant="outline" className="border-blue-500/50 text-blue-400 text-xs">Private Lending Platform</Badge>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="w-full max-w-2xl">
          {/* Step indicator */}
          <div className="flex items-center justify-center mb-8 gap-0">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const isActive = step === s.id;
              const isComplete = step > s.id || done;
              return (
                <div key={s.id} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                      isComplete ? "bg-blue-600 border-blue-600" :
                      isActive ? "bg-blue-600/20 border-blue-500" :
                      "bg-slate-800 border-slate-600"
                    }`}>
                      {isComplete ? <CheckCircle2 className="w-5 h-5 text-white" /> : <Icon className={`w-4 h-4 ${isActive ? "text-blue-400" : "text-slate-500"}`} />}
                    </div>
                    <span className={`text-xs mt-1 font-medium ${isActive ? "text-blue-400" : isComplete ? "text-blue-300" : "text-slate-500"}`}>{s.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`w-16 h-0.5 mb-5 mx-1 ${step > s.id ? "bg-blue-600" : "bg-slate-700"}`} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Step 1: Verify Invite */}
          {step === 1 && (
            <Card className="border-slate-700 bg-slate-800/80">
              <CardHeader className="text-center pb-4">
                <div className="w-16 h-16 rounded-full bg-green-600/20 border-2 border-green-500/50 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-400" />
                </div>
                <CardTitle className="text-white text-2xl">You're Invited!</CardTitle>
                <CardDescription className="text-slate-400 text-base">
                  You've been invited to set up your private lending platform on LendAutomate.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {invite?.message && (
                  <div className="bg-blue-950/50 border border-blue-800/50 rounded-lg p-4">
                    <p className="text-slate-300 text-sm italic">"{invite.message}"</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {invite?.contactName && (
                    <div className="bg-slate-700/50 rounded-lg p-3">
                      <p className="text-slate-400 text-xs mb-1">Invited For</p>
                      <p className="text-white font-medium">{invite.contactName}</p>
                    </div>
                  )}
                  {invite?.companyName && (
                    <div className="bg-slate-700/50 rounded-lg p-3">
                      <p className="text-slate-400 text-xs mb-1">Company</p>
                      <p className="text-white font-medium">{invite.companyName}</p>
                    </div>
                  )}
                  {invite?.expiresAt && (
                    <div className="bg-slate-700/50 rounded-lg p-3 col-span-2">
                      <p className="text-slate-400 text-xs mb-1">Invitation Expires</p>
                      <p className="text-amber-300 font-medium">{new Date(invite.expiresAt).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
                    </div>
                  )}
                </div>
                <div className="bg-slate-700/30 rounded-lg p-4 space-y-2">
                  <p className="text-slate-300 text-sm font-medium">What you'll set up:</p>
                  {["Your company profile and subdomain", "Platform region and currency", "Your admin account credentials"].map(item => (
                    <div key={item} className="flex items-center gap-2 text-slate-400 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setStep(2)}>
                  Get Started <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Step 2: Company Setup */}
          {step === 2 && (
            <Card className="border-slate-700 bg-slate-800/80">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-400" /> Company Setup
                </CardTitle>
                <CardDescription className="text-slate-400">Tell us about your lending company.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label className="text-slate-300">Company Name *</Label>
                  <Input
                    value={companyName}
                    onChange={e => setCompanyName(e.target.value)}
                    placeholder="e.g. Apex Capital Partners"
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Platform Subdomain *</Label>
                  <div className="flex items-center gap-0">
                    <Input
                      value={subdomain}
                      onChange={e => { setSubdomain(e.target.value.toLowerCase()); validateSubdomain(e.target.value.toLowerCase()); }}
                      placeholder="apex-capital"
                      className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 rounded-r-none"
                    />
                    <div className="bg-slate-600 border border-slate-600 border-l-0 px-3 h-10 flex items-center rounded-r-md text-slate-400 text-sm whitespace-nowrap">
                      .lendautomate.com
                    </div>
                  </div>
                  {subdomainError && <p className="text-red-400 text-xs">{subdomainError}</p>}
                  {!subdomainError && subdomain && <p className="text-green-400 text-xs">Your platform will be at: {subdomain}.lendautomate.com</p>}
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Country / Region *</Label>
                  <Select value={country} onValueChange={(v) => setCountry(v as typeof country)}>
                    <SelectTrigger className="bg-slate-700/50 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      {COUNTRIES.map(c => (
                        <SelectItem key={c.value} value={c.value} className="text-white hover:bg-slate-700">
                          {c.label} ({c.currency})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedCountry && (
                    <p className="text-slate-400 text-xs">Currency: {selectedCountry.currency}</p>
                  )}
                </div>
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1 border-slate-600 text-slate-300 bg-transparent" onClick={() => setStep(1)}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                  </Button>
                  <Button className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={handleNext}>
                    Continue <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Admin Account */}
          {step === 3 && (
            <Card className="border-slate-700 bg-slate-800/80">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-400" /> Admin Account
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Set up the primary administrator account for your platform.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="bg-amber-950/30 border border-amber-800/40 rounded-lg p-3">
                  <p className="text-amber-300 text-xs">
                    <strong>Note:</strong> You will use your Manus OAuth account to log in. The details below are for your admin profile on the platform.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Full Name *</Label>
                  <Input
                    value={adminName}
                    onChange={e => setAdminName(e.target.value)}
                    placeholder="e.g. Sarah Mitchell"
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Email Address *</Label>
                  <Input
                    type="email"
                    value={adminEmail}
                    onChange={e => setAdminEmail(e.target.value)}
                    placeholder="e.g. sarah@apexcapital.com"
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                  />
                </div>
                {/* Summary preview */}
                <div className="bg-slate-700/30 rounded-lg p-4 space-y-2">
                  <p className="text-slate-300 text-sm font-medium">Review your setup:</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-slate-500">Company:</span> <span className="text-white">{companyName}</span></div>
                    <div><span className="text-slate-500">Subdomain:</span> <span className="text-blue-300">{subdomain}</span></div>
                    <div><span className="text-slate-500">Country:</span> <span className="text-white">{COUNTRIES.find(c => c.value === country)?.label}</span></div>
                    <div><span className="text-slate-500">Currency:</span> <span className="text-white">{COUNTRIES.find(c => c.value === country)?.currency}</span></div>
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1 border-slate-600 text-slate-300 bg-transparent" onClick={() => setStep(2)}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                  </Button>
                  <Button
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={handleSubmit}
                    disabled={acceptMutation.isPending}
                  >
                    {acceptMutation.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Setting up...</>
                    ) : (
                      <>Complete Setup <CheckCircle2 className="w-4 h-4 ml-2" /></>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 4: Done */}
          {step === 4 && (
            <Card className="border-slate-700 bg-slate-800/80">
              <CardHeader className="text-center pb-4">
                <div className="w-20 h-20 rounded-full bg-green-600/20 border-2 border-green-500 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-10 h-10 text-green-400" />
                </div>
                <CardTitle className="text-white text-2xl">You're All Set!</CardTitle>
                <CardDescription className="text-slate-400 text-base">
                  Your LendAutomate platform has been created successfully.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-green-950/30 border border-green-800/40 rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2 text-green-300 font-medium">
                    <Globe className="w-4 h-4" /> Platform Details
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-slate-400">Company:</span> <span className="text-white">{companyName}</span></div>
                    <div><span className="text-slate-400">Subdomain:</span> <span className="text-blue-300">{subdomain}.lendautomate.com</span></div>
                    <div><span className="text-slate-400">Admin:</span> <span className="text-white">{adminName}</span></div>
                    <div><span className="text-slate-400">Email:</span> <span className="text-white">{adminEmail}</span></div>
                  </div>
                </div>
                <div className="bg-slate-700/30 rounded-lg p-4 space-y-2">
                  <p className="text-slate-300 text-sm font-medium">Next steps:</p>
                  {[
                    "Log in to your platform using your Manus account",
                    "Configure your loan products and fee schedules",
                    "Add your team members and assign roles",
                    "Create your first deal or import existing loans",
                  ].map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-slate-400 text-sm">
                      <span className="text-blue-400 font-bold text-xs mt-0.5">{i + 1}.</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" onClick={() => navigate("/")}>
                  Go to Login <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="px-6 py-4 border-t border-slate-700/50 text-center">
        <p className="text-slate-500 text-xs">© 2025 LendAutomate · Private Lending Platform · Secure &amp; Encrypted</p>
      </footer>
    </div>
  );
}
