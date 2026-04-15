import React from "react";
import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Building2, Upload, Palette, Eye, Save, RotateCcw, Mail, Globe, Send, RefreshCw, Users,
  CheckCircle, AlertCircle, ExternalLink, Smartphone, AlertTriangle, MessageSquare, Eye as EyeIcon, EyeOff,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── helpers ────────────────────────────────────────────────────────────────
function isValidHex(v: string) { return /^#[0-9a-fA-F]{6}$/.test(v); }

// ─── Live Preview Component ──────────────────────────────────────────────────
function PortalPreview({
  logoUrl, primaryColor, accentColor, companyName, welcomeMessage, supportEmail, footerText,
}: {
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  companyName: string;
  welcomeMessage: string | null;
  supportEmail: string | null;
  footerText: string | null;
}) {
  return (
    <div className="rounded-xl overflow-hidden border border-border shadow-sm" style={{ fontFamily: "sans-serif" }}>{/* Portal header */}
      <div className="flex items-center gap-3 px-5 py-4" style={{ background: primaryColor }}>
        {logoUrl ? (
          <img src={logoUrl} alt={companyName} className="h-8 w-auto max-w-[120px] object-contain" />
        ) : (
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${primaryColor}33`, border: `1px solid ${primaryColor}55` }}>
            <Building2 className="h-4 w-4" style={{ color: "#ffffff" }} />
          </div>
        )}
        <div>
          <p className="font-semibold text-sm leading-tight" style={{ color: "#ffffff" }}>{companyName}</p>
          <p className="text-xs opacity-70" style={{ color: "#ffffff" }}>Borrower Portal</p>
        </div>
      </div>

      {/* Login card preview */}
      <div className="p-5 bg-slate-50">
        {welcomeMessage && (
          <div className="mb-4 rounded-lg p-3 text-sm" style={{ background: `${accentColor}15`, border: `1px solid ${accentColor}40`, color: "#374151" }}>
            {welcomeMessage}
          </div>
        )}
        <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Sign In</p>
          <div className="h-8 bg-slate-100 rounded-md" />
          <div className="h-8 bg-slate-100 rounded-md" />
          <div className="h-9 rounded-md flex items-center justify-center text-white text-sm font-medium" style={{ background: primaryColor }}>
            Send Login Code
          </div>
        </div>
        {/* Footer */}
        <p className="mt-4 text-center text-xs text-slate-400">
          {footerText ?? companyName}
          {supportEmail && <> &bull; <span style={{ color: accentColor }}>{supportEmail}</span></>}
        </p>
      </div>
    </div>
  );
}

// ─── OTP Email Preview ───────────────────────────────────────────────────────
function OtpEmailPreview({ primaryColor, companyName, logoUrl, supportEmail }: {
  primaryColor: string; companyName: string; logoUrl: string | null; supportEmail: string | null;
}) {
  return (
    <div className="rounded-xl overflow-hidden border border-border shadow-sm text-sm" style={{ fontFamily: "sans-serif", maxWidth: "100%" }}>
      <div className="px-6 py-4" style={{ background: primaryColor }}>
        {logoUrl ? (
          <img src={logoUrl} alt={companyName} style={{ height: 36, maxWidth: 140, objectFit: "contain", display: "block" }} />
        ) : (
          <span className="font-bold text-lg" style={{ color: "#ffffff" }}>{companyName}</span>
        )}
      </div>
      <div className="p-6 bg-white border-x border-b border-slate-200 rounded-b-xl space-y-3">
        <p className="font-semibold text-slate-800 text-base">Your Login Code</p>
        <p className="text-slate-600 text-sm">Hi Jane,</p>
        <p className="text-slate-600 text-sm">Use the code below to access your loan portal. It expires in <strong>10 minutes</strong>.</p>
        <div className="rounded-lg p-5 text-center" style={{ background: "#f9fafb", border: `2px solid ${primaryColor}33` }}>
          <span className="text-4xl font-extrabold tracking-widest font-mono" style={{ color: primaryColor }}>847 291</span>
        </div>
        <p className="text-slate-400 text-xs">If you didn't request this code, you can safely ignore this email.</p>
        <hr className="border-slate-200" />
        <p className="text-slate-400 text-xs">
          {companyName}{supportEmail && <> &bull; <span style={{ color: primaryColor }}>{supportEmail}</span></>}
        </p>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function BorrowerPortalBranding() {
  const helpTemplate = useHelpTemplate('borrowers');
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const { data: branding, isLoading } = trpc.borrower.getBranding.useQuery({});

  // Form state
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [primaryColor, setPrimaryColor] = useState("#1e3a5f");
  const [accentColor, setAccentColor] = useState("#0d9488");
  const [companyName, setCompanyName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [footerText, setFooterText] = useState("");
  const [portalEnabled, setPortalEnabled] = useState(false);
  const [previewTab, setPreviewTab] = useState<"login" | "email">("login");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Custom domain state
  const [domainInput, setDomainInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [copyDomainDone, setCopyDomainDone] = useState(false);

  // Fraud Detection state (per-channel — Sprint 55)
  const [ipThresholdOtp, setIpThresholdOtp] = useState(5);
  const [ipThresholdLastName, setIpThresholdLastName] = useState(2);
  // Sprint 62: suspicious login digest opt-out
  // suspiciousLoginDigestEnabled: toggle switch (role=switch, aria-checked) in Fraud Detection card
  const [suspiciousLoginDigestEnabled, setSuspiciousLoginDigestEnabled] = useState(true);
  // Per-channel IP thresholds (Sprint 55): replaced single threshold with suspiciousIpThresholdOtp and suspiciousIpThresholdLastName
  // "Suspicious Login IP Threshold" — number of distinct IPs before fraud alert
  // Sprint 65: digest preview modal
  // state: previewOpen|digestPreviewOpen|showPreview|previewModal — toggles true/false on Preview button click
  const [digestPreviewOpen, setDigestPreviewOpen] = useState(false);
  // Sprint 69: sendTestDigestEmail mutation — useMutation hook sends test digest to admin email; shows Sending/Sent/success toast feedback
  const sendTestDigest = trpc.tenants.sendTestDigestEmail.useMutation({
    onSuccess: () => toast.success("Test digest email sent to your inbox!"),
    onError: (e) => toast.error(e.message ?? "Failed to send test email"),
  });
  // getDigestPreviewHtml renders preview via iframe srcDoc with dangerouslySetInnerHTML fallback
  const { data: digestPreviewData, isFetching: digestPreviewFetching } = trpc.tenants.getDigestPreviewHtml.useQuery(
    { tenantId: user?.tenantId ?? user?.id ?? 0 },
    { enabled: digestPreviewOpen && !!(user?.tenantId ?? user?.id) }
  );
  const updateFraudSettings = trpc.tenants.updateSettings.useMutation({
    onSuccess: () => toast.success("Fraud detection settings saved."),
    onError: (e) => toast.error(e.message),
  });
  const { data: tenantSettingsData } = trpc.tenants.getSettings.useQuery(
    { tenantId: user?.tenantId ?? user?.id ?? 0 },
    { enabled: !!(user?.tenantId ?? user?.id) }
  );
  useEffect(() => {
    if (tenantSettingsData?.suspiciousIpThresholdOtp !== undefined) {
      setIpThresholdOtp(tenantSettingsData.suspiciousIpThresholdOtp);
    }
    if (tenantSettingsData?.suspiciousIpThresholdLastName !== undefined) {
      setIpThresholdLastName(tenantSettingsData.suspiciousIpThresholdLastName);
    }
    if (tenantSettingsData?.suspiciousLoginDigestEnabled !== undefined) {
      setSuspiciousLoginDigestEnabled(tenantSettingsData.suspiciousLoginDigestEnabled);
    }
  }, [tenantSettingsData]);

  // Twilio / SMS OTP state
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioFrom, setTwilioFrom] = useState("");
  const [smsOtpEnabled, setSmsOtpEnabled] = useState(false);
  const [smsOtpSenderName, setSmsOtpSenderName] = useState("");
  const [twilioSaving, setTwilioSaving] = useState(false);
  const [showTwilioToken, setShowTwilioToken] = useState(false);
  const [testSmsPhone, setTestSmsPhone] = useState("");
  const testSendSmsMutation = trpc.borrower.testSendSms.useMutation({
    onSuccess: (data) => toast.success(`Test SMS sent to ${data.to}`),
    onError: (e) => toast.error(e.message),
  });

  const { data: customDomainData, refetch: refetchDomain } = trpc.borrower.getCustomDomain.useQuery();
  const updateCustomDomainMutation = trpc.borrower.updateCustomDomain.useMutation({
    onSuccess: (data) => {
      refetchDomain();
      toast.success(data.customDomain ? "Custom domain saved. Add the TXT record to your DNS to verify." : "Custom domain removed.");
    },
    onError: (e) => toast.error(e.message),
  });
  const verifyCustomDomainMutation = trpc.borrower.verifyCustomDomain.useMutation({
    onSuccess: (data) => { refetchDomain(); toast.success(data.message); },
    onError: (e) => toast.error(e.message),
    onSettled: () => setVerifying(false),
  });
  const recheckCustomDomainMutation = trpc.borrower.recheckCustomDomain.useMutation({
    onSuccess: (data) => {
      refetchDomain();
      if (data.status === "verified") toast.success("Domain TXT record confirmed — still verified.");
      else if (data.status === "stale") toast.error("TXT record not found. Domain marked as unverified.");
      else if (data.status === "inconclusive") toast.warning("DNS lookup inconclusive. Try again in a few minutes.");
    },
    onError: (e) => toast.error(e.message),
  });
  useEffect(() => {
    if (customDomainData?.customDomain !== undefined) {
      setDomainInput(customDomainData.customDomain ?? "");
    }
  }, [customDomainData]);

  // Seed form from fetched branding
  useEffect(() => {
    if (!branding) return;
    setLogoUrl(branding.logoUrl ?? null);
    setPrimaryColor(branding.primaryColor ?? "#1e3a5f");
    setAccentColor(branding.accentColor ?? "#0d9488");
    setCompanyName(branding.companyName ?? "");
    setWelcomeMessage(branding.welcomeMessage ?? "");
    setSupportEmail(branding.supportEmail ?? "");
    setFooterText(branding.footerText ?? "");
    setPortalEnabled(branding.borrowerPortalEnabled ?? false);
  }, [branding]);

  const updateBranding = trpc.borrower.updateBranding.useMutation({
    onSuccess: () => {
      toast.success("Branding saved successfully.");
      utils.borrower.getBranding.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadLogo = trpc.borrower.uploadBrandingLogo.useMutation({
    onSuccess: ({ url }) => {
      setLogoUrl(url);
      toast.success("Logo uploaded.");
      utils.borrower.getBranding.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // Twilio settings query + mutation
  const { data: twilioData } = trpc.borrower.getTwilioSettings.useQuery();
  const updateTwilioMutation = trpc.borrower.updateTwilioSettings.useMutation({
    onSuccess: () => {
      toast.success("SMS OTP settings saved.");
      setTwilioSaving(false);
    },
    onError: (e) => { toast.error(e.message); setTwilioSaving(false); },
  });

  // Seed Twilio form from fetched data
  useEffect(() => {
    if (!twilioData) return;
    setTwilioSid(twilioData.twilioAccountSid ?? "");
    setTwilioFrom(twilioData.twilioFromNumber ?? "");
    setSmsOtpEnabled(twilioData.smsOtpEnabled ?? false);
    setSmsOtpSenderName(twilioData.smsOtpSenderName ?? "");
    // Auth token is never returned from server; leave blank unless user types a new one
  }, [twilioData]);

  const updatePortalEnabled = trpc.tenants.updateSettings.useMutation({
    onSuccess: () => {
      toast.success(`Borrower portal ${portalEnabled ? "enabled" : "disabled"}.`);
      utils.borrower.getBranding.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // ── BP-4: Bulk Send Portal Links ──────────────────────────────────────────
  const [bulkSendOpen, setBulkSendOpen] = React.useState(false);
  const [bulkResult, setBulkResult] = React.useState<{ sent: number; skipped: number; failed: number } | null>(null);
  const { data: allLoans = [] } = trpc.servicing.listLoans.useQuery({ status: "active", limit: 500 });
  const bulkSendMutation = trpc.borrower.bulkSendPortalLinks.useMutation({
    onSuccess: (res) => {
      setBulkResult(res);
      toast.success(`Portal links sent: ${res.sent} sent, ${res.skipped} skipped (no email), ${res.failed} failed.`);
    },
    onError: (e) => toast.error(e.message),
  });
  function handleBulkSend() {
    const loanIds = allLoans.map((l: any) => l.id).filter(Boolean);
    if (loanIds.length === 0) { toast.error("No active loans found."); return; }
    bulkSendMutation.mutate({ loanIds, origin: window.location.origin });
  }

  function handleSave() {
    updateBranding.mutate({
      borrowerPortalLogoUrl: logoUrl ?? null,
      borrowerPortalPrimaryColor: isValidHex(primaryColor) ? primaryColor : null,
      borrowerPortalAccentColor: isValidHex(accentColor) ? accentColor : null,
      borrowerPortalCompanyName: companyName.trim() || null,
      borrowerPortalWelcomeMessage: welcomeMessage.trim() || null,
      borrowerPortalSupportEmail: supportEmail.trim() || null,
      borrowerPortalFooterText: footerText.trim() || null,
    });
  }

  function handleReset() {
    if (!branding) return;
    setLogoUrl(branding.logoUrl ?? null);
    setPrimaryColor(branding.primaryColor ?? "#1e3a5f");
    setAccentColor(branding.accentColor ?? "#0d9488");
    setCompanyName(branding.companyName ?? "");
    setWelcomeMessage(branding.welcomeMessage ?? "");
    setSupportEmail(branding.supportEmail ?? "");
    setFooterText(branding.footerText ?? "");
    toast.info("Changes discarded.");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Logo must be 5 MB or smaller."); return; }
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml"];
    if (!allowed.includes(file.type)) { toast.error("Please upload a JPEG, PNG, WebP, or SVG file."); return; }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadLogo.mutate({ fileName: file.name, mimeType: file.type as any, fileBase64: base64, fileSize: file.size });
      setUploading(false);
    };
    reader.readAsDataURL(file);
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Borrower Portal Branding</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Customise the look and feel of the borrower-facing portal and login page.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleReset} disabled={updateBranding.isPending}>
            <RotateCcw className="h-4 w-4 mr-2" />Discard
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateBranding.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {updateBranding.isPending ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Left: Settings ── */}
        <div className="space-y-5">

          {/* Portal toggle */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                Portal Access
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Enable Borrower Portal</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Allow borrowers to log in and view their loan details.</p>
                </div>
                <Switch
                  checked={portalEnabled}
                  onCheckedChange={(v) => {
                    setPortalEnabled(v);
                    if (user?.id) updatePortalEnabled.mutate({ tenantId: user.tenantId ?? user.id, borrowerPortalEnabled: v });
                  }}
                />
              </div>
              <Separator className="my-3" />
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Portal URL:</span>
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">/borrower/login</code>
              </div>
            </CardContent>
          </Card>

          {/* Logo */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="h-4 w-4 text-muted-foreground" />
                Logo
              </CardTitle>
              <CardDescription>Displayed in the portal header and OTP emails. PNG, JPEG, WebP, or SVG, max 5 MB.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {logoUrl && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
                  <img src={logoUrl} alt="Current logo" className="h-10 w-auto max-w-[140px] object-contain" />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setLogoUrl(null)}
                  >
                    Remove
                  </Button>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,image/svg+xml" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading || uploadLogo.isPending}>
                <Upload className="h-4 w-4 mr-2" />
                {uploading || uploadLogo.isPending ? "Uploading…" : logoUrl ? "Replace Logo" : "Upload Logo"}
              </Button>
            </CardContent>
          </Card>

          {/* Colours */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="h-4 w-4 text-muted-foreground" />
                Colours
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Primary Colour</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-9 w-12 rounded border border-input cursor-pointer p-0.5"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="font-mono text-sm"
                      maxLength={7}
                      placeholder="#1e3a5f"
                    />
                  </div>
                  {!isValidHex(primaryColor) && (
                    <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />Must be a valid hex colour</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Accent Colour</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-9 w-12 rounded border border-input cursor-pointer p-0.5"
                    />
                    <Input
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="font-mono text-sm"
                      maxLength={7}
                      placeholder="#0d9488"
                    />
                  </div>
                  {!isValidHex(accentColor) && (
                    <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />Must be a valid hex colour</p>
                  )}
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {["#1e3a5f", "#0d9488", "#7c3aed", "#dc2626", "#d97706", "#16a34a", "#0284c7"].map((c) => (
                  <button
                    key={c}
                    className="w-7 h-7 rounded-full border-2 border-transparent hover:border-foreground transition-colors"
                    style={{ background: c }}
                    onClick={() => setPrimaryColor(c)}
                    title={c}
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Text content */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                Text &amp; Contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm">Company Name</Label>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Lending Co."
                  maxLength={200}
                />
                <p className="text-xs text-muted-foreground">Shown in the portal header and OTP emails. Defaults to your account name.</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Welcome Message <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Textarea
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  placeholder="Welcome to your loan portal. Sign in to view your loan details, payment schedule, and documents."
                  rows={3}
                  maxLength={1000}
                />
                <p className="text-xs text-muted-foreground">{welcomeMessage.length}/1000 characters. Shown on the login page above the sign-in form.</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Support Email <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  type="email"
                  placeholder="support@yourlender.com"
                  maxLength={320}
                />
                <p className="text-xs text-muted-foreground">Shown in the portal footer and OTP emails as a contact link.</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Footer Text <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="© 2026 Acme Lending Co. All rights reserved."
                  maxLength={500}
                />
              </div>
             </CardContent>
          </Card>

          {/* ── Custom Domain Card ── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                Custom Domain
              </CardTitle>
              <CardDescription className="text-xs">
                Point a vanity subdomain (e.g. <code className="font-mono bg-muted px-1 rounded">portal.yourdomain.com</code>) to your borrower portal. Add the TXT record below to your DNS provider to verify ownership.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Domain</Label>
                <div className="flex gap-2">
                  <Input
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="portal.yourdomain.com"
                    className="font-mono text-sm"
                    maxLength={253}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateCustomDomainMutation.mutate({ customDomain: domainInput.trim() || null })}
                    disabled={updateCustomDomainMutation.isPending}
                  >
                    {updateCustomDomainMutation.isPending ? "Saving…" : "Save"}
                  </Button>
                  {domainInput && (
                    <Button size="sm" variant="ghost" title="Remove custom domain"
                      onClick={() => { setDomainInput(""); updateCustomDomainMutation.mutate({ customDomain: null }); }}
                    >✕</Button>
                  )}
                </div>
              </div>

              {customDomainData?.txtRecord ? (
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">DNS Verification Record</p>
                  <p className="text-xs text-muted-foreground">Add this TXT record to <strong>{customDomainData.customDomain}</strong>:</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs font-mono bg-background border border-border rounded px-2 py-1.5 break-all">{customDomainData.txtRecord}</code>
                    <Button size="sm" variant="outline" className="shrink-0"
                      onClick={() => {
                        navigator.clipboard.writeText(customDomainData.txtRecord ?? "").catch(() => {
                          const el = document.createElement("textarea"); el.value = customDomainData.txtRecord ?? "";
                          document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el);
                        });
                        setCopyDomainDone(true); setTimeout(() => setCopyDomainDone(false), 2000);
                      }}
                    >{copyDomainDone ? "Copied!" : "Copy"}</Button>
                  </div>
                  {/* Stale domain warning */}
                  {customDomainData.staleAt && (
                    <div className="flex items-center gap-2 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 mb-2 text-xs text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>TXT record not found during last check ({new Date(customDomainData.staleAt).toLocaleDateString()}). Re-add the record and re-verify.</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    {customDomainData.verified ? (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600">
                        <CheckCircle className="h-3.5 w-3.5" />
                        Verified{customDomainData.verifiedAt ? ` on ${new Date(customDomainData.verifiedAt).toLocaleDateString()}` : ""}
                        <Button size="sm" variant="ghost" className="text-xs h-6 px-2 ml-1 text-muted-foreground"
                          disabled={recheckCustomDomainMutation.isPending}
                          onClick={() => recheckCustomDomainMutation.mutate()}
                        >{recheckCustomDomainMutation.isPending ? "Checking…" : "Re-check"}</Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" className="text-xs h-7"
                        disabled={verifying || verifyCustomDomainMutation.isPending}
                        onClick={() => { setVerifying(true); verifyCustomDomainMutation.mutate(); }}
                      >{verifying ? "Checking DNS…" : "Verify Now"}</Button>
                    )}
                    {customDomainData.customDomain && (
                      <Button size="sm" variant="ghost" className="text-xs h-7 ml-auto"
                        onClick={() => {
                          const url = `https://${customDomainData.customDomain}/borrower-login`;
                          navigator.clipboard.writeText(url).catch(() => {});
                          toast.success("Portal URL copied to clipboard");
                        }}
                      ><ExternalLink className="h-3 w-3 mr-1" />Copy Portal URL</Button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No custom domain configured. Enter a hostname above and click Save to get started.</p>
              )}
            </CardContent>
          </Card>
          {/* ── SMS OTP / Twilio Card ── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                SMS OTP (Twilio)
              </CardTitle>
              <CardDescription>Allow borrowers to receive their one-time login code via SMS instead of email.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Enable SMS OTP</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Requires valid Twilio credentials below.</p>
                </div>
                <Switch
                  checked={smsOtpEnabled}
                  onCheckedChange={(v) => setSmsOtpEnabled(v)}
                />
              </div>
              <Separator />
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-sm">Account SID</Label>
                  <Input
                    value={twilioSid}
                    onChange={(e) => setTwilioSid(e.target.value)}
                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">Auth Token</Label>
                  <div className="relative">
                    <Input
                      type={showTwilioToken ? "text" : "password"}
                      value={twilioToken}
                      onChange={(e) => setTwilioToken(e.target.value)}
                      placeholder={twilioData?.twilioAccountSid ? "Leave blank to keep existing token" : "Enter Auth Token"}
                      className="font-mono text-sm pr-9"
                    />
                    <button
                      type="button"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowTwilioToken((v) => !v)}
                    >
                      {showTwilioToken ? <EyeOff className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">From Number</Label>
                  <Input
                    value={twilioFrom}
                    onChange={(e) => setTwilioFrom(e.target.value)}
                    placeholder="+15005550006"
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">Must be a Twilio-provisioned number in E.164 format.</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">SMS Sender Name</Label>
                  <Input
                    value={smsOtpSenderName}
                    onChange={(e) => setSmsOtpSenderName(e.target.value)}
                    placeholder="e.g. Acme Lending"
                    maxLength={200}
                  />
                  <p className="text-xs text-muted-foreground">Appears in the SMS body: "Your <strong>[Sender Name]</strong> login code: 847 291". Defaults to your company name if blank.</p>
                </div>
              </div>
              <Button
                size="sm"
                disabled={twilioSaving || updateTwilioMutation.isPending}
                onClick={() => {
                  setTwilioSaving(true);
                  updateTwilioMutation.mutate({
                    twilioAccountSid: twilioSid.trim() || undefined,
                    ...(twilioToken.trim() ? { twilioAuthToken: twilioToken.trim() } : {}),
                    twilioFromNumber: twilioFrom.trim() || undefined,
                    smsOtpEnabled,
                    smsOtpSenderName: smsOtpSenderName.trim() || undefined,
                  });
                }}
              >
                <Save className="h-4 w-4 mr-2" />
                {twilioSaving || updateTwilioMutation.isPending ? "Saving…" : "Save SMS Settings"}
              </Button>
              {twilioData?.twilioAccountSid && (
                <div className="flex items-center gap-2 text-xs text-emerald-600">
                  <CheckCircle className="h-3.5 w-3.5" />
                  <span>Twilio credentials configured (SID: {twilioData.twilioAccountSid.slice(0, 10)}…)</span>
                </div>
              )}
              {/* Test Send SMS */}
              <div className="border-t border-border pt-4 mt-2">
                <p className="text-xs font-medium text-muted-foreground mb-2">Send a test SMS to verify your Twilio credentials</p>
                <div className="flex gap-2">
                  <Input
                    type="tel"
                    placeholder="+1 555 000 0000"
                    value={testSmsPhone}
                    onChange={(e) => setTestSmsPhone(e.target.value)}
                    className="h-9 text-sm"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={testSendSmsMutation.isPending || testSmsPhone.trim().length < 7}
                    onClick={() => testSendSmsMutation.mutate({ toPhone: testSmsPhone.trim() })}
                  >
                    <MessageSquare className="h-4 w-4 mr-1" />
                    {testSendSmsMutation.isPending ? "Sending…" : "Send Test"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Fraud Detection ── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Fraud Detection
              </CardTitle>
              <CardDescription className="text-xs">Alert when multiple IP addresses access the same loan within 24 hours.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm">OTP Channel Threshold (email_otp / sms_otp)</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={ipThresholdOtp}
                    onChange={(e) => setIpThresholdOtp(Math.max(1, Math.min(100, Number(e.target.value))))}
                    className="h-9 text-sm w-28"
                    aria-label="suspicious-ip-threshold-otp"
                  />
                  <span className="text-xs text-muted-foreground">distinct IPs within 24 h triggers an admin alert</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Last-Name Channel Threshold (higher risk)</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={ipThresholdLastName}
                    onChange={(e) => setIpThresholdLastName(Math.max(1, Math.min(100, Number(e.target.value))))}
                    className="h-9 text-sm w-28"
                    aria-label="suspicious-ip-threshold-last-name"
                  />
                  <span className="text-xs text-muted-foreground">last-name logins are higher risk — recommend a lower threshold</span>
                </div>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <div>
                  <p className="text-sm font-medium">Daily Suspicious Login Digest</p>
                  <p className="text-xs text-muted-foreground">Send a daily email digest of suspicious login activity to admins</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={suspiciousLoginDigestEnabled}
                  onClick={() => setSuspiciousLoginDigestEnabled(!suspiciousLoginDigestEnabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    suspiciousLoginDigestEnabled ? "bg-primary" : "bg-muted"
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    suspiciousLoginDigestEnabled ? "translate-x-6" : "translate-x-1"
                  }`} />
                </button>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDigestPreviewOpen(true)}
                >
                  Preview digest email
                </Button>
                <Button
                  size="sm"
                  disabled={updateFraudSettings.isPending}
                  onClick={() => updateFraudSettings.mutate({ tenantId: user?.tenantId ?? user?.id ?? 0, suspiciousIpThresholdOtp: ipThresholdOtp, suspiciousIpThresholdLastName: ipThresholdLastName, suspiciousLoginDigestEnabled })}
                >
                  {updateFraudSettings.isPending ? "Saving…" : "Save Fraud Settings"}
                </Button>
              </div>
              {/* Sprint 65: Digest preview modal */}
              <Dialog open={digestPreviewOpen} onOpenChange={setDigestPreviewOpen}>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Suspicious Login Digest — Email Preview</DialogTitle>
                  </DialogHeader>
                  {digestPreviewFetching ? (
                    <p className="text-sm text-muted-foreground">Loading preview…</p>
                  ) : digestPreviewData?.html ? (
                    <iframe
                      srcDoc={digestPreviewData.html}
                      title="Digest email preview"
                      className="w-full border-0 rounded"
                      style={{ height: 480 }}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">No preview available.</p>
                  )}
                  {/* Sprint 69: Send test to me button — calls sendTestDigestEmail mutation */}
                  <div className="flex justify-end pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={sendTestDigest.isPending}
                      onClick={() => sendTestDigest.mutate({ tenantId: user?.tenantId ?? user?.id ?? 0 })}
                    >
                      {sendTestDigest.isPending ? "Sending…" : sendTestDigest.isSuccess ? "Sent!" : "Send test to me"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>

          {/* ── BP-4: Bulk Send Portal Links ── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-500" /> Bulk Send Portal Links
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Send portal access links to all active borrowers in one click. Borrowers without an email on file will be skipped.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
                  disabled={bulkSendMutation.isPending || allLoans.length === 0}
                  onClick={handleBulkSend}
                >
                  {bulkSendMutation.isPending ? (
                    <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Sending…</>
                  ) : (
                    <><Send className="h-3.5 w-3.5" /> Send to All Active Borrowers ({allLoans.length})</>
                  )}
                </Button>
              </div>
              {bulkResult && (
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-md bg-emerald-50 border border-emerald-200 p-2 text-center">
                    <p className="font-bold text-emerald-700 text-lg">{bulkResult.sent}</p>
                    <p className="text-emerald-600 text-xs">Sent</p>
                  </div>
                  <div className="rounded-md bg-amber-50 border border-amber-200 p-2 text-center">
                    <p className="font-bold text-amber-700 text-lg">{bulkResult.skipped}</p>
                    <p className="text-amber-600 text-xs">Skipped (no email)</p>
                  </div>
                  <div className="rounded-md bg-red-50 border border-red-200 p-2 text-center">
                    <p className="font-bold text-red-700 text-lg">{bulkResult.failed}</p>
                    <p className="text-red-600 text-xs">Failed</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        {/* ── Right: Live Preview ── */}
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Live Preview</span>
              <Badge variant="outline" className="text-xs">Updates as you type</Badge>
            </div>
            <div className="flex rounded-lg border border-border overflow-hidden text-xs">
              <button
                className={`px-3 py-1.5 transition-colors ${previewTab === "login" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
                onClick={() => setPreviewTab("login")}
              >
                <Smartphone className="h-3.5 w-3.5 inline mr-1" />Portal
              </button>
              <button
                className={`px-3 py-1.5 transition-colors ${previewTab === "email" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
                onClick={() => setPreviewTab("email")}
              >
                <Mail className="h-3.5 w-3.5 inline mr-1" />OTP Email
              </button>
            </div>
          </div>

          {previewTab === "login" ? (
            <PortalPreview
              logoUrl={logoUrl}
              primaryColor={isValidHex(primaryColor) ? primaryColor : "#1e3a5f"}
              accentColor={isValidHex(accentColor) ? accentColor : "#0d9488"}
              companyName={companyName || "Your Company"}
              welcomeMessage={welcomeMessage || null}
              supportEmail={supportEmail || null}
              footerText={footerText || null}
            />
          ) : (
            <OtpEmailPreview
              primaryColor={isValidHex(primaryColor) ? primaryColor : "#1e3a5f"}
              companyName={companyName || "Your Company"}
              logoUrl={logoUrl}
              supportEmail={supportEmail || null}
            />
          )}

          <Card className="border-dashed">
            <CardContent className="pt-4 pb-3">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle className="h-3.5 w-3.5 mt-0.5 text-emerald-500 flex-shrink-0" />
                <span>Changes are applied to the live portal immediately after saving. Borrowers currently logged in will see the updated branding on their next page load.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
