import React, { useState, useEffect } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, Eye, EyeOff, Settings, Mail, CheckCircle, AlertCircle, Send, Loader2, ClipboardList, Search, RefreshCw, Globe, Bot, CreditCard, Tag, Webhook, Trash2, XCircle, RotateCcw, FlaskConical, DatabaseZap } from "lucide-react";

const categoryColors: Record<string, string> = {
  email: "bg-blue-900/50 text-blue-400 border-blue-700",
  integrations: "bg-violet-900/50 text-violet-400 border-violet-700",
  features: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  limits: "bg-amber-900/50 text-amber-400 border-amber-700",
  security: "bg-red-900/50 text-red-400 border-red-700",
  general: "bg-slate-800 text-slate-400 border-slate-700",
};

const PROVIDER_INFO: Record<string, { label: string; description: string; color: string; url?: string }> = {
  none: { label: "Disabled", description: "No email will be sent. Invite links must be shared manually.", color: "text-slate-400" },
  resend: { label: "Resend", description: "Free tier: 3,000 emails/month. Get your API key at resend.com → API Keys.", color: "text-blue-400", url: "https://resend.com" },
  sendgrid: { label: "SendGrid", description: "Free tier: 100 emails/day. Get your API key at app.sendgrid.com → Settings → API Keys.", color: "text-teal-400", url: "https://sendgrid.com" },
  mailgun: { label: "Mailgun", description: "Free trial available. Get your API key at app.mailgun.com → API Keys.", color: "text-orange-400", url: "https://mailgun.com" },
  smtp: { label: "Custom SMTP", description: "Use your own SMTP server (Gmail, Outlook, AWS SES, Postmark, etc.).", color: "text-purple-400" },
};

// ─── Email Settings Panel ────────────────────────────────────────────────────
function EmailSettings() {
  const utils = trpc.useUtils();
  const { data: emailConfig, isLoading } = trpc.superAdmin.getEmailConfig.useQuery();
  const [localValues, setLocalValues] = useState<Record<string, string>>({});
  const [testEmail, setTestEmail] = useState("");
  const [testResult, setTestResult] = useState<{ sent: boolean; error?: string } | null>(null);

  useEffect(() => {
    if (emailConfig) {
      const vals: Record<string, string> = {};
      for (const row of emailConfig) {
        vals[row.configKey] = row.configValue;
      }
      setLocalValues(vals);
    }
  }, [emailConfig]);

  const saveMutation = trpc.superAdmin.saveEmailConfig.useMutation({
    onSuccess: () => {
      utils.superAdmin.getEmailConfig.invalidate();
      toast.success("Email settings saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const testMutation = trpc.superAdmin.testEmailConfig.useMutation({
    onSuccess: (result) => {
      setTestResult(result);
      if (result.sent) {
        toast.success(`Test email sent to ${testEmail}`);
      } else {
        toast.error(`Test failed: ${result.error}`);
      }
    },
    onError: (e) => {
      toast.error(e.message);
      setTestResult({ sent: false, error: e.message });
    },
  });

  const handleSave = () => {
    const updates = Object.entries(localValues).map(([configKey, configValue]) => ({ configKey, configValue }));
    saveMutation.mutate({ updates });
  };

  const provider = (localValues["email_provider"] ?? "none") as string;
  const providerInfo = PROVIDER_INFO[provider] ?? PROVIDER_INFO.none;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Provider Selection */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Mail className="h-5 w-5 text-blue-400" />
            Email Provider
          </CardTitle>
          <CardDescription className="text-slate-400">
            Choose how LendAutomate sends transactional emails (invites, notifications, alerts).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-300">Provider</Label>
            <Select
              value={localValues["email_provider"] ?? "none"}
              onValueChange={(v) => setLocalValues(prev => ({ ...prev, email_provider: v }))}
            >
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-700">
                {Object.entries(PROVIDER_INFO).map(([key, info]) => (
                  <SelectItem key={key} value={key} className="text-white focus:bg-slate-800">
                    <span className={info.color}>{info.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">{providerInfo.description}
              {providerInfo.url && (
                <> Visit <a href={providerInfo.url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">{providerInfo.url}</a> to get started.</>
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">From Email Address</Label>
              <Input
                value={localValues["email_from_address"] ?? ""}
                onChange={(e) => setLocalValues(prev => ({ ...prev, email_from_address: e.target.value }))}
                placeholder="noreply@yourdomain.com"
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">From Name</Label>
              <Input
                value={localValues["email_from_name"] ?? ""}
                onChange={(e) => setLocalValues(prev => ({ ...prev, email_from_name: e.target.value }))}
                placeholder="LendAutomate"
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Provider-specific credentials */}
      {provider === "resend" && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-white text-base">Resend API Key</CardTitle>
            <CardDescription className="text-slate-400">
              Sign up at <a href="https://resend.com" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">resend.com</a> → API Keys → Create API Key. Free tier includes 3,000 emails/month.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label className="text-slate-300">API Key</Label>
              <Input
                type="password"
                value={localValues["resend_api_key"] ?? ""}
                onChange={(e) => setLocalValues(prev => ({ ...prev, resend_api_key: e.target.value }))}
                placeholder={emailConfig?.find(r => r.configKey === "resend_api_key")?.isSet ? "••••••••  (already set — leave blank to keep)" : "re_xxxxxxxxxxxx"}
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {provider === "sendgrid" && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-white text-base">SendGrid API Key</CardTitle>
            <CardDescription className="text-slate-400">
              Sign up at <a href="https://app.sendgrid.com" target="_blank" rel="noreferrer" className="text-teal-400 hover:underline">app.sendgrid.com</a> → Settings → API Keys → Create API Key. Free tier: 100 emails/day.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label className="text-slate-300">API Key</Label>
              <Input
                type="password"
                value={localValues["sendgrid_api_key"] ?? ""}
                onChange={(e) => setLocalValues(prev => ({ ...prev, sendgrid_api_key: e.target.value }))}
                placeholder={emailConfig?.find(r => r.configKey === "sendgrid_api_key")?.isSet ? "••••••••  (already set)" : "SG.xxxxxxxxxxxx"}
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {provider === "mailgun" && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-white text-base">Mailgun Credentials</CardTitle>
            <CardDescription className="text-slate-400">
              Sign up at <a href="https://app.mailgun.com" target="_blank" rel="noreferrer" className="text-orange-400 hover:underline">app.mailgun.com</a> → API Keys.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-300">API Key</Label>
              <Input
                type="password"
                value={localValues["mailgun_api_key"] ?? ""}
                onChange={(e) => setLocalValues(prev => ({ ...prev, mailgun_api_key: e.target.value }))}
                placeholder={emailConfig?.find(r => r.configKey === "mailgun_api_key")?.isSet ? "••••••••  (already set)" : "key-xxxxxxxxxxxx"}
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-slate-300">Sending Domain</Label>
                <Input
                  value={localValues["mailgun_domain"] ?? ""}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, mailgun_domain: e.target.value }))}
                  placeholder="mg.yourdomain.com"
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Region</Label>
                <Select
                  value={localValues["mailgun_region"] ?? "us"}
                  onValueChange={(v) => setLocalValues(prev => ({ ...prev, mailgun_region: v }))}
                >
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-700">
                    <SelectItem value="us" className="text-white">US (api.mailgun.net)</SelectItem>
                    <SelectItem value="eu" className="text-white">EU (api.eu.mailgun.net)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {provider === "smtp" && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-white text-base">SMTP Configuration</CardTitle>
            <CardDescription className="text-slate-400">
              Works with Gmail (use App Passwords), Outlook, AWS SES, Postmark, and any standard SMTP server.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-slate-300">SMTP Host</Label>
                <Input
                  value={localValues["smtp_host"] ?? ""}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, smtp_host: e.target.value }))}
                  placeholder="smtp.gmail.com"
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Port</Label>
                <Input
                  value={localValues["smtp_port"] ?? "587"}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, smtp_port: e.target.value }))}
                  placeholder="587"
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-slate-300">Username</Label>
                <Input
                  value={localValues["smtp_username"] ?? ""}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, smtp_username: e.target.value }))}
                  placeholder="you@gmail.com"
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Password / App Password</Label>
                <Input
                  type="password"
                  value={localValues["smtp_password"] ?? ""}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, smtp_password: e.target.value }))}
                  placeholder={emailConfig?.find(r => r.configKey === "smtp_password")?.isSet ? "••••••••  (already set)" : "app-specific password"}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={localValues["smtp_secure"] === "true"}
                onCheckedChange={(v) => setLocalValues(prev => ({ ...prev, smtp_secure: v ? "true" : "false" }))}
              />
              <Label className="text-slate-300">Use TLS/SSL encryption (recommended for port 465)</Label>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test & Save */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white text-base flex items-center gap-2">
            <Send className="h-4 w-4 text-green-400" />
            Test & Save
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {testResult && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-sm ${testResult.sent ? "bg-green-900/30 text-green-400 border border-green-800" : "bg-red-900/30 text-red-400 border border-red-800"}`}>
              {testResult.sent
                ? <><CheckCircle className="h-4 w-4 shrink-0" /> Test email sent successfully!</>
                : <><AlertCircle className="h-4 w-4 shrink-0" /> Failed: {testResult.error}</>
              }
            </div>
          )}
          <div className="flex gap-3">
            <Input
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="your@email.com — send a test email"
              className="bg-slate-800 border-slate-700 text-white"
            />
            <Button
              variant="outline"
              onClick={() => { setTestResult(null); testMutation.mutate({ toAddress: testEmail }); }}
              disabled={!testEmail || testMutation.isPending || provider === "none"}
              className="border-slate-600 text-slate-300 hover:bg-slate-700 shrink-0"
            >
              {testMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send Test"}
            </Button>
          </div>
          <Button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Save Email Settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── General Config Panel ────────────────────────────────────────────────────
function GeneralConfig() {
  const utils = trpc.useUtils();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<number>>(new Set());
  const [form, setForm] = useState({
    configKey: "", configValue: "", valueType: "string" as "string" | "number" | "boolean" | "json",
    category: "general", label: "", description: "", isSecret: false,
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const { data: configs, isLoading } = trpc.superAdmin.listConfig.useQuery({
    category: categoryFilter !== "all" ? categoryFilter : undefined,
  });

  const upsertMutation = trpc.superAdmin.upsertConfig.useMutation({
    onSuccess: () => {
      utils.superAdmin.listConfig.invalidate();
      setShowForm(false);
      setEditingId(null);
      setForm({ configKey: "", configValue: "", valueType: "string", category: "general", label: "", description: "", isSecret: false });
      toast.success("Configuration saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const categories = ["all", "general", "integrations", "features", "limits", "security"];
  const siteUrlConfig = configs?.find(c => c.configKey === "site_url");
  const [siteUrl, setSiteUrl] = useState(siteUrlConfig?.configValue ?? "");
  useEffect(() => { if (siteUrlConfig) setSiteUrl(siteUrlConfig.configValue ?? ""); }, [siteUrlConfig?.configValue]);
  const filteredConfigs = configs?.filter(c => c.category !== "email");
  const groupedConfigs = filteredConfigs?.reduce((acc, c) => {
    const cat = c.category ?? "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(c);
    return acc;
  }, {} as Record<string, typeof filteredConfigs>);

  return (
    <div className="space-y-6">
      <div className="flex gap-2 flex-wrap">
        {categories.map(cat => (
          <Button
            key={cat}
            size="sm"
            variant={categoryFilter === cat ? "default" : "outline"}
            onClick={() => setCategoryFilter(cat)}
            className={categoryFilter === cat
              ? "bg-violet-600 hover:bg-violet-700 text-white capitalize"
              : "border-slate-700 text-slate-400 hover:text-white capitalize"
            }
          >
            {cat}
          </Button>
        ))}
        <Button
          size="sm"
          onClick={() => { setEditingId(null); setShowForm(true); }}
          className="ml-auto bg-violet-600 hover:bg-violet-700 text-white"
        >
          <Plus className="h-4 w-4 mr-1" /> Add Config
        </Button>
      </div>

      {/* Site URL Quick Edit */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-white text-sm font-medium flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-400" />
            Site URL
          </CardTitle>
          <CardDescription className="text-slate-400 text-xs">
            Public URL of this app — used in magic-link emails and portal links. Example: https://app.lendautomate.com
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input value={siteUrl} onChange={e => setSiteUrl(e.target.value)}
              placeholder="https://app.lendautomate.com"
              className="bg-slate-800 border-slate-700 text-white font-mono text-sm" />
            <Button
              onClick={() => upsertMutation.mutate({ configKey: "site_url", configValue: siteUrl, valueType: "string", category: "general", label: "Site URL", description: "Public URL used in emails and portal links" })}
              disabled={!siteUrl || upsertMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 shrink-0"
            >
              {upsertMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </div>
        </CardContent>
      </Card>
      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : (
        groupedConfigs && Object.entries(groupedConfigs).map(([category, items]) => (
          <Card key={category} className="bg-slate-900 border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-sm font-medium flex items-center gap-2">
                <Settings className="h-4 w-4 text-slate-400" />
                <span className="capitalize">{category}</span>
                <Badge className={`text-xs ${categoryColors[category] ?? categoryColors.general}`}>{items?.length ?? 0}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left text-xs text-slate-400 font-medium px-5 py-2">Key</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Label</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Value</th>
                    <th className="text-right text-xs text-slate-400 font-medium px-5 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items?.map(config => (
                    <tr key={config.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="px-5 py-3">
                        <code className="text-xs text-violet-300 bg-violet-900/20 px-1.5 py-0.5 rounded">{config.configKey}</code>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-300">{config.label}</p>
                        {config.description && <p className="text-xs text-slate-500 mt-0.5">{config.description}</p>}
                      </td>
                      <td className="px-4 py-3">
                        {config.isSecret ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-slate-300 font-mono">
                              {revealedKeys.has(config.id) ? config.configValue : "••••••••"}
                            </span>
                            <button
                              onClick={() => setRevealedKeys(prev => {
                                const next = new Set(prev);
                                next.has(config.id) ? next.delete(config.id) : next.add(config.id);
                                return next;
                              })}
                              className="text-slate-500 hover:text-slate-300"
                            >
                              {revealedKeys.has(config.id) ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm text-slate-300 font-mono truncate max-w-[200px] block">{config.configValue}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-slate-400 hover:text-white h-7 px-2"
                          onClick={() => {
                            setEditingId(config.id);
                            setForm({
                              configKey: config.configKey,
                              configValue: config.configValue,
                              valueType: (config.valueType as "string" | "number" | "boolean" | "json") ?? "string",
                              category: config.category ?? "general",
                              label: config.label ?? "",
                              description: config.description ?? "",
                              isSecret: config.isSecret ?? false,
                            });
                            setShowForm(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))
      )}

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) { setShowForm(false); setEditingId(null); } }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Configuration" : "Add Configuration"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Config Key</Label>
                <Input value={form.configKey} onChange={e => setForm(f => ({ ...f, configKey: e.target.value }))}
                  placeholder="my_config_key" disabled={!!editingId}
                  className="mt-1 bg-slate-800 border-slate-700 text-white disabled:opacity-60" />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Category</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {["general", "integrations", "features", "limits", "security"].map(c => (
                      <SelectItem key={c} value={c} className="capitalize text-white">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Label</Label>
              <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                placeholder="Human-readable label" className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Value</Label>
              <Textarea value={form.configValue} onChange={e => setForm(f => ({ ...f, configValue: e.target.value }))}
                placeholder="Enter value..." rows={3}
                className="mt-1 bg-slate-800 border-slate-700 text-white font-mono text-sm resize-none" />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.isSecret} onCheckedChange={v => setForm(f => ({ ...f, isSecret: v }))} />
              <Label className="text-slate-300">Mark as secret (mask value in UI)</Label>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Description (optional)</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description" className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setShowForm(false); setEditingId(null); }} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => upsertMutation.mutate(form)}
              disabled={!form.configKey || !form.label || !form.configValue || upsertMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              {upsertMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Config
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Email Log Tab ────────────────────────────────────────────────────────────
function EmailLogTab() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "sent" | "failed" | "skipped">("all");
  const [days, setDays] = useState(30);
  const [page, setPage] = useState(1);
  const { data, isLoading, refetch } = trpc.superAdmin.listEmailLog.useQuery({ page, status: statusFilter, search: search || undefined, days });
  const stats = data?.stats;
  return (
    <div className="space-y-4">
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="pt-5">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-emerald-400">{stats?.sent ?? 0}</p>
              <p className="text-xs text-slate-400 mt-1">Sent</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-red-400">{stats?.failed ?? 0}</p>
              <p className="text-xs text-slate-400 mt-1">Failed</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-400">{stats?.skipped ?? 0}</p>
              <p className="text-xs text-slate-400 mt-1">Skipped</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by recipient email..." className="pl-9 bg-slate-800 border-slate-700 text-white" />
        </div>
        {(["all","sent","failed","skipped"] as const).map(s => (
          <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={statusFilter === s ? "bg-violet-600 hover:bg-violet-700 text-white capitalize" : "border-slate-700 text-slate-400 hover:text-white capitalize"}>
            {s}
          </Button>
        ))}
        <Select value={String(days)} onValueChange={v => { setDays(Number(v)); setPage(1); }}>
          <SelectTrigger className="w-28 bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="7" className="text-white">Last 7d</SelectItem>
            <SelectItem value="30" className="text-white">Last 30d</SelectItem>
            <SelectItem value="90" className="text-white">Last 90d</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={() => refetch()} className="border-slate-700 text-slate-400 hover:text-white">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-32"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
          ) : !data?.data?.length ? (
            <div className="text-center py-12 text-slate-500">No email records found for the selected filters.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-left text-xs text-slate-400 font-medium px-5 py-2">To</th>
                  <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Subject</th>
                  <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Provider</th>
                  <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Status</th>
                  <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Sent At</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map(row => (
                  <tr key={row.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 text-sm text-slate-300 font-mono">{row.toAddress}</td>
                    <td className="px-4 py-2.5 text-sm text-slate-300 max-w-[240px] truncate">{row.subject}</td>
                    <td className="px-4 py-2.5 text-sm text-slate-400 capitalize">{row.provider}</td>
                    <td className="px-4 py-2.5">
                      <Badge className={row.status === "sent" ? "bg-emerald-900/50 text-emerald-400 border-emerald-700" : row.status === "failed" ? "bg-red-900/50 text-red-400 border-red-700" : "bg-slate-800 text-slate-400 border-slate-700"}>
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-400">{new Date(row.sentAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      {data && data.total > data.limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">{data.total} total records</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)} className="border-slate-700 text-slate-400">Previous</Button>
            <Button size="sm" variant="outline" disabled={page * data.limit >= data.total} onClick={() => setPage(p => p + 1)} className="border-slate-700 text-slate-400">Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
// ─── Demo Mode Settings ──────────────────────────────────────────────────────

// Pre-walkthrough checklist items
const WALKTHROUGH_CHECKLIST = [
  { id: "demo_data",    label: "Fresh demo data seeded",          desc: "Deals, loans, payments, fund investors & maturity dates restored" },
  { id: "demo_mode",    label: "Demo Mode banner enabled",         desc: "Amber \"Sample Data\" banner visible to all users" },
  { id: "capital_call", label: "Pending capital call inserted",    desc: "$400K Q2 capital call due in 14 days — Pending Capital Calls stat shows 1" },
  { id: "maturity",     label: "Maturity alert window set to 90d", desc: "Maturing Loans widget shows all 3 active loans (Sep / Dec / Mar)" },
  { id: "audit_log",    label: "Audit log cleared",               desc: "Test/setup entries removed so the audit trail looks clean" },
];

function DemoModeSettings() {
  const [showClearConfirm, setShowClearConfirm] = React.useState(false);
  const [showWalkthroughModal, setShowWalkthroughModal] = React.useState(false);
  const [checkedItems, setCheckedItems] = React.useState<Record<string, boolean>>({});
  const [reseedDone, setReseedDone] = React.useState(false);
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.superAdmin.getAppSettings.useQuery();
  const setDemoMode = trpc.superAdmin.setDemoMode.useMutation({
    onSuccess: (res) => {
      utils.superAdmin.getAppSettings.invalidate();
      toast.success(res.demoMode ? "Demo Mode enabled — banner is now visible to all users" : "Demo Mode disabled — banner hidden");
    },
    onError: (e) => toast.error(e.message),
  });
  const clearDemoData = trpc.superAdmin.clearDemoData.useMutation({
    onSuccess: (res) => {
      setShowClearConfirm(false);
      toast.success(`Demo data cleared — ${res.dealsDeleted} deal(s) removed. Re-run the seed script to restore.`);
    },
    onError: (e) => { setShowClearConfirm(false); toast.error(e.message); },
  });
  const reseedDemoData = trpc.superAdmin.reseedDemoData.useMutation({
    onSuccess: () => {
      setReseedDone(true);
      // Mark all checklist items as done automatically
      const allDone: Record<string, boolean> = {};
      WALKTHROUGH_CHECKLIST.forEach(item => { allDone[item.id] = true; });
      setCheckedItems(allDone);
      utils.superAdmin.getAppSettings.invalidate();
      toast.success("Platform reset complete — ready for client walkthrough!");
    },
    onError: (e) => { toast.error(e.message); },
  });

  const allChecked = WALKTHROUGH_CHECKLIST.every(item => checkedItems[item.id]);

  const openWalkthroughModal = () => {
    setCheckedItems({});
    setReseedDone(false);
    setShowWalkthroughModal(true);
  };

  return (
    <>
    <Card className="bg-slate-900 border-slate-700">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-amber-400" />
          Demo Mode
        </CardTitle>
        <CardDescription className="text-slate-400">
          When enabled, an amber banner is shown at the top of the app for all logged-in users, indicating this environment contains sample data. Useful during demos, UAT, or staging walkthroughs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 px-5 py-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-white">Show Demo Mode banner</p>
            <p className="text-xs text-slate-400">Displays a dismissible amber banner at the top of every dashboard page.</p>
          </div>
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : (
            <Switch
              checked={data?.demoMode ?? false}
              onCheckedChange={(checked) => setDemoMode.mutate({ enabled: checked })}
              disabled={setDemoMode.isPending}
              aria-label="Toggle Demo Mode banner"
            />
          )}
        </div>
        {data?.demoMode && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-700/50 bg-amber-950/30 px-4 py-3">
            <FlaskConical className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-300">
              Demo Mode is currently <strong>ON</strong>. The amber banner is visible to all users. Turn it off before going live with real data.
            </p>
          </div>
        )}

        {/* ─ Pre-Walkthrough Reset ─────────────────────────────────────────────────── */}
        <div className="rounded-lg border border-emerald-700/40 bg-emerald-950/20 px-5 py-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-white flex items-center gap-2">
              <DatabaseZap className="h-4 w-4 text-emerald-400" />
              Pre-Walkthrough Reset
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              One-click checklist that resets all demo data, enables the Demo Mode banner, seeds the capital call, sets maturity alerts to 90 days, and clears the audit log — so the platform looks pristine before any client walkthrough.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 border-emerald-700 text-emerald-400 hover:bg-emerald-950/50 hover:text-emerald-300 bg-transparent"
            onClick={openWalkthroughModal}
          >
            <DatabaseZap className="h-4 w-4" />
            Reset for Walkthrough
          </Button>
        </div>

        {/* ─ Clear Demo Data ───────────────────────────────────────────────────────── */}
        <div className="rounded-lg border border-slate-700 bg-slate-800 px-5 py-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-white">Clear Demo Data</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Permanently removes all seeded demo deals, loans, leads, and payments from the 6 demo tenants.
              Use <strong className="text-white">Reset for Walkthrough</strong> above to restore them instantly.
            </p>
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="gap-2"
            onClick={() => setShowClearConfirm(true)}
            disabled={clearDemoData.isPending}
          >
            {clearDemoData.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Clear Demo Data
          </Button>
        </div>
      </CardContent>
    </Card>

    {/* ─── Clear Demo Data confirmation dialog ─────────────────────────────────── */}
    <Dialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-400">
            <Trash2 className="h-5 w-5" />
            Clear Demo Data?
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            This will permanently delete all seeded demo deals, loans, leads, and payment records from the 6 demo tenants.
            This action <strong className="text-white">cannot be undone</strong> — you will need to re-run the seed script to restore the data.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setShowClearConfirm(false)} disabled={clearDemoData.isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => clearDemoData.mutate()}
            disabled={clearDemoData.isPending}
            className="gap-2"
          >
            {clearDemoData.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Yes, clear demo data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ─── Pre-Walkthrough Checklist Modal ─────────────────────────────────────── */}
    <Dialog open={showWalkthroughModal} onOpenChange={(open) => { if (!reseedDemoData.isPending) setShowWalkthroughModal(open); }}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-emerald-400">
            <DatabaseZap className="h-5 w-5" />
            Pre-Walkthrough Reset
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Click <strong className="text-white">Run Reset</strong> to execute all steps automatically, or tick items off manually as you complete them.
          </DialogDescription>
        </DialogHeader>

        {/* Checklist */}
        <div className="space-y-2 py-2">
          {WALKTHROUGH_CHECKLIST.map((item) => (
            <button
              key={item.id}
              onClick={() => setCheckedItems(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
              className="w-full flex items-start gap-3 rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-left hover:bg-slate-750 transition-colors"
            >
              <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                checkedItems[item.id]
                  ? "bg-emerald-600 border-emerald-600"
                  : "border-slate-600 bg-transparent"
              }`}>
                {checkedItems[item.id] && (
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${ checkedItems[item.id] ? "text-emerald-400 line-through" : "text-white" }`}>
                  {item.label}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>

        {reseedDone && allChecked && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-4 py-3">
            <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
            <p className="text-xs text-emerald-300 font-medium">All steps complete — platform is ready for the walkthrough!</p>
          </div>
        )}

        <DialogFooter className="gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => setShowWalkthroughModal(false)}
            disabled={reseedDemoData.isPending}
            className="border-slate-600 text-slate-300"
          >
            Close
          </Button>
          <Button
            className="gap-2 bg-emerald-700 hover:bg-emerald-600 text-white"
            onClick={() => reseedDemoData.mutate()}
            disabled={reseedDemoData.isPending || reseedDone}
          >
            {reseedDemoData.isPending ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Running reset...</>
            ) : reseedDone ? (
              <><CheckCircle className="h-4 w-4" /> Reset complete</>
            ) : (
              <><DatabaseZap className="h-4 w-4" /> Run Reset</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

export default function PlatformConfig() {
  return (
    <SuperAdminLayout>
      <div className="p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Configuration</h1>
          <p className="text-slate-400 text-sm mt-1">Manage global settings, integrations, and email delivery provider.</p>
        </div>

        <Tabs defaultValue="email" className="space-y-6">
          <TabsList className="bg-slate-800 border border-slate-700">
            <TabsTrigger value="email" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <Mail className="h-4 w-4 mr-2" />
              Email Settings
            </TabsTrigger>
            <TabsTrigger value="general" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <Settings className="h-4 w-4 mr-2" />
              General Config
            </TabsTrigger>
            <TabsTrigger value="emaillog" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <ClipboardList className="h-4 w-4 mr-2" />
              Email Log
            </TabsTrigger>
            <TabsTrigger value="copilot" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <Bot className="h-4 w-4 mr-2" />
              Copilot Settings
            </TabsTrigger>
            <TabsTrigger value="payment" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <CreditCard className="h-4 w-4 mr-2" />
              Payment Settings
            </TabsTrigger>
            <TabsTrigger value="webhooklog" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <Webhook className="h-4 w-4 mr-2" />
              Webhook Log
            </TabsTrigger>
            <TabsTrigger value="demomode" className="data-[state=active]:bg-slate-700 text-slate-300 data-[state=active]:text-white">
              <FlaskConical className="h-4 w-4 mr-2" />
              Demo Mode
            </TabsTrigger>
          </TabsList>

          <TabsContent value="email">
            <EmailSettings />
          </TabsContent>

          <TabsContent value="general">
            <GeneralConfig />
          </TabsContent>
          <TabsContent value="emaillog">
            <EmailLogTab />
          </TabsContent>
          <TabsContent value="copilot">
            <CopilotSettings />
          </TabsContent>
          <TabsContent value="payment">
            <PaymentSettings />
          </TabsContent>
          <TabsContent value="webhooklog">
            <WebhookLogTab />
          </TabsContent>
          <TabsContent value="demomode">
            <DemoModeSettings />
          </TabsContent>
        </Tabs>
      </div>
    </SuperAdminLayout>
  );
}

// ─── Copilot Settings ─────────────────────────────────────────────────────────

// --- Webhook Event Log ---
function WebhookLogTab() {
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [retryingId, setRetryingId] = React.useState<number | null>(null);
  const [retryingAll, setRetryingAll] = React.useState(false);
  const [retryAllProgress, setRetryAllProgress] = React.useState<{ done: number; total: number } | null>(null);
  const [showRetryAllConfirm, setShowRetryAllConfirm] = React.useState(false);
  const utils = trpc.useUtils();
  const { data, isLoading, refetch } = trpc.superAdmin.listWebhookEvents.useQuery({
    limit: 100,
    status: statusFilter as "all" | "processed" | "failed" | "skipped",
  });
  const clearMutation = trpc.superAdmin.clearWebhookEvents.useMutation({
    onSuccess: () => { toast.success("Old events cleared"); refetch(); },
  });
  const retryMutation = trpc.superAdmin.retryWebhookEvent.useMutation({
    onSuccess: (result) => {
      setRetryingId(null);
      if (result.success) {
        toast.success("Event re-dispatched successfully");
      } else {
        toast.error(`Retry completed but event not handled: ${result.error ?? "unknown reason"}`);
      }
      refetch();
    },
    onError: (err) => {
      setRetryingId(null);
      toast.error(`Retry failed: ${err.message}`);
    },
  });

  // Sequentially retry all failed events to avoid overwhelming the handler
  const handleRetryAll = React.useCallback(async () => {
    const failedEvents = (data ?? []).filter(e => e.status === "failed");
    if (failedEvents.length === 0) return;
    setRetryingAll(true);
    setRetryAllProgress({ done: 0, total: failedEvents.length });
    let succeeded = 0;
    let failed = 0;
    for (let i = 0; i < failedEvents.length; i++) {
      const event = failedEvents[i];
      try {
        const result = await utils.client.superAdmin.retryWebhookEvent.mutate({ eventId: event.id });
        if (result.success) succeeded++; else failed++;
      } catch {
        failed++;
      }
      setRetryAllProgress({ done: i + 1, total: failedEvents.length });
    }
    setRetryingAll(false);
    setRetryAllProgress(null);
    refetch();
    if (failed === 0) {
      toast.success(`All ${succeeded} failed event${succeeded !== 1 ? 's' : ''} re-dispatched successfully.`);
    } else {
      toast.warning(`Retry complete: ${succeeded} succeeded, ${failed} failed. Check individual rows for details.`);
    }
  }, [data, utils, refetch]);

  const filtered = (data ?? []).filter(e =>
    !search || e.eventType.toLowerCase().includes(search.toLowerCase()) || e.stripeEventId.includes(search)
  );
  const failedCount = (data ?? []).filter(e => e.status === "failed").length;
  const statusBadge = (status: string) => {
    if (status === "processed") return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-green-900/40 text-green-400"><CheckCircle className="h-3 w-3" />Processed</span>;
    if (status === "failed") return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-red-900/40 text-red-400"><XCircle className="h-3 w-3" />Failed</span>;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-400">Skipped</span>;
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Stripe Webhook Event Log</h3>
          <p className="text-sm text-slate-400">Last 100 incoming Stripe events. Use this to debug failed webhook deliveries.</p>
          {failedCount > 0 && (
            <p className="text-xs text-red-400 mt-1">{failedCount} failed event{failedCount !== 1 ? 's' : ''} — click Retry to re-dispatch through the addon handler.</p>
          )}
        </div>
        <div className="flex gap-2">
          {failedCount > 0 && (
            <button
              onClick={() => setShowRetryAllConfirm(true)}
              disabled={retryingAll}
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-900/40 hover:bg-amber-800/50 text-amber-400 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              title={`Re-dispatch all ${failedCount} failed events through the addon webhook handler`}
            >
              {retryingAll ? (
                <><Loader2 className="h-3 w-3 animate-spin" />
                  {retryAllProgress ? `Retrying ${retryAllProgress.done}/${retryAllProgress.total}…` : "Retrying…"}
                </>
              ) : (
                <><RotateCcw className="h-3 w-3" /> Retry All Failed ({failedCount})</>
              )}
            </button>
          )}
          <button onClick={() => refetch()} className="flex items-center gap-1 px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm">
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
          <button onClick={() => clearMutation.mutate()} disabled={clearMutation.isPending} className="flex items-center gap-1 px-3 py-1.5 rounded bg-red-900/40 hover:bg-red-800/50 text-red-400 text-sm">
            <Trash2 className="h-3 w-3" /> Clear Old
          </button>
        </div>
      </div>
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search event type or ID..." className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white focus:outline-none focus:ring-1 focus:ring-blue-500">
          <option value="all">All Statuses</option>
          <option value="processed">Processed</option>
          <option value="failed">Failed</option>
          <option value="skipped">Skipped</option>
        </select>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <Webhook className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>No webhook events found.</p>
          <p className="text-xs mt-1">Events will appear here once Stripe sends webhooks to your endpoint.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded border border-slate-700">
          <table className="w-full text-sm">
            <thead className="bg-slate-800 text-slate-400">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Event Type</th>
                <th className="text-left px-4 py-2 font-medium">Event ID</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
                <th className="text-left px-4 py-2 font-medium">Mode</th>
                <th className="text-left px-4 py-2 font-medium">Received</th>
                <th className="text-left px-4 py-2 font-medium">Error</th>
                <th className="text-left px-4 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {filtered.map(event => (
                <tr key={event.id} className="bg-slate-900 hover:bg-slate-800/50">
                  <td className="px-4 py-2 font-mono text-xs text-blue-300">{event.eventType}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-400 truncate max-w-[160px]">{event.stripeEventId}</td>
                  <td className="px-4 py-2">{statusBadge(event.status)}</td>
                  <td className="px-4 py-2 text-xs text-slate-400">{event.livemode ? "Live" : "Test"}</td>
                  <td className="px-4 py-2 text-xs text-slate-400">{new Date(event.receivedAt).toLocaleString()}</td>
                  <td className="px-4 py-2 text-xs text-red-400 max-w-[200px] truncate">{event.errorMessage ?? "---"}</td>
                  <td className="px-4 py-2">
                    {event.status === "failed" && (
                      <button
                        onClick={() => { setRetryingId(event.id); retryMutation.mutate({ eventId: event.id }); }}
                        disabled={retryingId === event.id}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-amber-900/40 hover:bg-amber-800/50 text-amber-400 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Re-dispatch this event through the addon webhook handler"
                      >
                        {retryingId === event.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Retry All Confirmation Dialog */}
      <Dialog open={showRetryAllConfirm} onOpenChange={setShowRetryAllConfirm}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-400">
              <RotateCcw className="h-5 w-5" /> Retry All Failed Events
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-sm">
              The following {failedCount} failed event{failedCount !== 1 ? 's' : ''} will be re-dispatched through the addon webhook handler.
              Events that were intentionally left failed (e.g., duplicate or test events) will be processed again.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-48 overflow-y-auto rounded border border-slate-700 bg-slate-800/50 p-3 space-y-1.5">
            {(data ?? []).filter(e => e.status === "failed").map(e => (
              <div key={e.id} className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-blue-300 truncate">{e.eventType}</span>
                <span className="font-mono text-xs text-slate-500 flex-shrink-0">{e.stripeEventId.slice(0, 24)}…</span>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <button
              onClick={() => setShowRetryAllConfirm(false)}
              className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={() => { setShowRetryAllConfirm(false); handleRetryAll(); }}
              className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retry {failedCount} Event{failedCount !== 1 ? 's' : ''}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CopilotSettings() {
  const { data, isLoading } = trpc.superAdmin.getCopilotConfig.useQuery();
  const saveMutation = trpc.superAdmin.saveCopilotConfig.useMutation({
    onSuccess: () => toast.success('Copilot settings saved'),
    onError: (e) => toast.error(`Failed to save: ${e.message}`),
  });
  const resetAllMutation = trpc.superAdmin.resetAllTenantCopilotThresholds.useMutation({
    onSuccess: () => toast.success('All tenant thresholds reset to global default'),
    onError: (e) => toast.error(`Reset failed: ${e.message}`),
  });
  const [confirmReset, setConfirmReset] = useState(false);

  const [threshold, setThreshold] = useState<number>(5);
  const [rateThreshold, setRateThreshold] = useState<number>(20);

  useEffect(() => {
    if (data) {
      setThreshold(parseInt(data.zero_result_min_occurrences, 10) || 5);
      setRateThreshold(parseInt(data.zero_result_rate_threshold, 10) || 20);
    }
  }, [data]);

  const handleSave = () => {
    saveMutation.mutate({
      zero_result_min_occurrences: threshold,
      zero_result_rate_threshold: rateThreshold,
    });
  };

  return (
    <Card className="bg-slate-900 border-slate-800 max-w-xl">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Bot className="w-5 h-5 text-violet-400" />
          Copilot Configuration
        </CardTitle>
        <CardDescription className="text-slate-400">
          Configure AI Copilot search analytics thresholds and behaviour.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label className="text-slate-300 text-sm font-medium">
            Zero-Result Alert Threshold
          </Label>
          <p className="text-xs text-slate-500">
            A search query will appear in the Zero-Result Alerts report only if it returns 0 results
            at least this many times within the selected date range. Increase for high-volume tenants
            to reduce noise.
          </p>
          <div className="flex items-center gap-3 mt-2">
            <Input
              type="number"
              min={1}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(parseInt(e.target.value, 10) || 1)}
              className="w-24 bg-slate-800 border-slate-700 text-white"
              disabled={isLoading}
            />
            <span className="text-slate-400 text-sm">occurrences</span>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800">
          <Label className="text-slate-300 text-sm font-medium">
            Zero-Result Rate Alert Threshold (%)
          </Label>
          <p className="text-xs text-slate-500">
            The amber reference line on the Super Admin Dashboard sparkline is drawn at this
            percentage. When the daily zero-result rate crosses this value the line becomes
            visible as a warning. Default is 20%.
          </p>
          <div className="flex items-center gap-3 mt-2">
            <Input
              type="number"
              min={1}
              max={100}
              value={rateThreshold}
              onChange={(e) => setRateThreshold(parseInt(e.target.value, 10) || 1)}
              className="w-24 bg-slate-800 border-slate-700 text-white"
              disabled={isLoading}
            />
            <span className="text-slate-400 text-sm">% zero-result rate</span>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3 items-center">
          <Button
            onClick={handleSave}
            disabled={saveMutation.isPending || isLoading}
            className="bg-violet-600 hover:bg-violet-700 text-white"
          >
            {saveMutation.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
            ) : (
              'Save Settings'
            )}
          </Button>
          {!confirmReset ? (
            <Button
              variant="outline"
              onClick={() => setConfirmReset(true)}
              className="border-slate-600 text-slate-300 hover:bg-slate-800"
            >
              Reset All Tenant Thresholds
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-400">Reset all tenant overrides to global default?</span>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => { resetAllMutation.mutate(); setConfirmReset(false); }}
                disabled={resetAllMutation.isPending}
              >
                {resetAllMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Confirm'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)} className="text-slate-400">
                Cancel
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Payment Settings Panel ───────────────────────────────────────────────────
function PaymentSettings() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.superAdmin.getPaymentSettings.useQuery();
  const saveMutation = trpc.superAdmin.savePaymentSettings.useMutation({
    onSuccess: () => {
      utils.superAdmin.getPaymentSettings.invalidate();
      toast.success("Payment settings saved");
    },
    onError: (e) => toast.error(`Failed to save: ${e.message}`),
  });

  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState("");
  const [nsfFeeAmount, setNsfFeeAmount] = useState("35.00");
  const [nsfMaxPerYear, setNsfMaxPerYear] = useState(3);
  const [nsfAutoAssessFee, setNsfAutoAssessFee] = useState(true);
  const [nsfAutoSendLetter, setNsfAutoSendLetter] = useState(true);
  const [autoPayEnabled, setAutoPayEnabled] = useState(false);
  const [addonPriceSmsAutomation, setAddonPriceSmsAutomation] = useState("");
  const [addonPriceCompliancePack, setAddonPriceCompliancePack] = useState("");
  const [addonPriceAiCredit, setAddonPriceAiCredit] = useState("");

  useEffect(() => {
    if (data) {
      setStripePublishableKey(data.stripePublishableKey ?? "");
      setNsfFeeAmount(data.nsfFeeAmount ?? "35.00");
      setNsfMaxPerYear(data.nsfMaxPerYear ?? 3);
      setNsfAutoAssessFee(data.nsfAutoAssessFee ?? true);
      setNsfAutoSendLetter(data.nsfAutoSendLetter ?? true);
      setAutoPayEnabled(data.autoPayEnabled ?? false);
      setAddonPriceAiCredit(data.addonPriceAiCredit ?? "");
      setAddonPriceSmsAutomation(data.addonPriceSmsAutomation ?? "");
      setAddonPriceCompliancePack(data.addonPriceCompliancePack ?? "");
    }
  }, [data]);

  const handleSave = () => {
    const payload: Parameters<typeof saveMutation.mutate>[0] = {
      stripePublishableKey,
      nsfFeeAmount,
      nsfMaxPerYear,
      nsfAutoAssessFee,
      nsfAutoSendLetter,
      autoPayEnabled,
      addonPriceAiCredit,
      addonPriceSmsAutomation,
      addonPriceCompliancePack,
    };
    if (stripeSecretKey) payload.stripeSecretKey = stripeSecretKey;
    if (stripeWebhookSecret) payload.stripeWebhookSecret = stripeWebhookSecret;
    saveMutation.mutate(payload);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stripe Configuration */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-violet-400" />
            Stripe ACH Configuration
          </CardTitle>
          <CardDescription className="text-slate-400">
            Connect Stripe to enable ACH/EFT payment collection, AutoPay, and NSF processing.
            Get your keys at{" "}
            <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer" className="text-violet-400 hover:underline">
              dashboard.stripe.com → API Keys
            </a>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Status badges */}
          <div className="flex gap-3">
            <Badge className={data?.stripeConfigured ? "bg-emerald-900/50 text-emerald-400 border-emerald-700" : "bg-slate-800 text-slate-400 border-slate-700"}>
              {data?.stripeConfigured ? <CheckCircle className="h-3 w-3 mr-1" /> : <AlertCircle className="h-3 w-3 mr-1" />}
              Secret Key {data?.stripeConfigured ? "Configured" : "Not Set"}
            </Badge>
            <Badge className={data?.stripeWebhookConfigured ? "bg-emerald-900/50 text-emerald-400 border-emerald-700" : "bg-slate-800 text-slate-400 border-slate-700"}>
              {data?.stripeWebhookConfigured ? <CheckCircle className="h-3 w-3 mr-1" /> : <AlertCircle className="h-3 w-3 mr-1" />}
              Webhook Secret {data?.stripeWebhookConfigured ? "Configured" : "Not Set"}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">Secret Key (write-only)</Label>
              <Input
                type="password"
                value={stripeSecretKey}
                onChange={(e) => setStripeSecretKey(e.target.value)}
                placeholder={data?.stripeConfigured ? "sk_live_•••••••• (already set — leave blank to keep)" : "sk_live_xxxxxxxxxxxx"}
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Publishable Key</Label>
              <Input
                value={stripePublishableKey}
                onChange={(e) => setStripePublishableKey(e.target.value)}
                placeholder="pk_live_xxxxxxxxxxxx"
                className="bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Webhook Signing Secret (write-only)</Label>
              <Input
                type="password"
                value={stripeWebhookSecret}
                onChange={(e) => setStripeWebhookSecret(e.target.value)}
                placeholder={data?.stripeWebhookConfigured ? "whsec_•••••••• (already set — leave blank to keep)" : "whsec_xxxxxxxxxxxx"}
                className="bg-slate-800 border-slate-700 text-white"
              />
              <p className="text-xs text-slate-500">
                Register webhook endpoint: <code className="text-violet-400 text-xs">/api/webhooks/stripe</code> in your Stripe dashboard.
                Events to enable: <code className="text-xs text-slate-400">payment_intent.succeeded, payment_intent.payment_failed, charge.dispute.created</code>
              </p>
            </div>
          </div>

          {/* AutoPay global toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-300">Enable AutoPay Platform-Wide</p>
              <p className="text-xs text-slate-500">Allow tenants to enable AutoPay on individual loans. Requires Stripe to be configured.</p>
            </div>
            <Switch
              checked={autoPayEnabled}
              onCheckedChange={setAutoPayEnabled}
              disabled={!data?.stripeConfigured}
            />
          </div>
        </CardContent>
      </Card>

      {/* NSF Configuration */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-400" />
            NSF / Returned Payment Settings
          </CardTitle>
          <CardDescription className="text-slate-400">
            Configure how the platform handles returned ACH payments (Non-Sufficient Funds).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">NSF Fee Amount ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={nsfFeeAmount}
                onChange={(e) => setNsfFeeAmount(e.target.value)}
                className="bg-slate-800 border-slate-700 text-white"
              />
              <p className="text-xs text-slate-500">Fee assessed to borrower per returned payment.</p>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Max NSF Fees Per Year</Label>
              <Input
                type="number"
                min="0"
                max="99"
                value={nsfMaxPerYear}
                onChange={(e) => setNsfMaxPerYear(parseInt(e.target.value) || 0)}
                className="bg-slate-800 border-slate-700 text-white"
              />
              <p className="text-xs text-slate-500">Annual cap per borrower (0 = unlimited).</p>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-300">Auto-Assess NSF Fee</p>
                <p className="text-xs text-slate-500">Automatically add the NSF fee to the loan when a payment is returned.</p>
              </div>
              <Switch checked={nsfAutoAssessFee} onCheckedChange={setNsfAutoAssessFee} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-300">Auto-Send NSF Letter</p>
                <p className="text-xs text-slate-500">Automatically email the borrower an NSF notice when a payment is returned.</p>
              </div>
              <Switch checked={nsfAutoSendLetter} onCheckedChange={setNsfAutoSendLetter} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add-on Stripe Price IDs */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Tag className="h-5 w-5 text-violet-400" />
            Add-on Module Price IDs
          </CardTitle>
          <CardDescription className="text-slate-400">
            Enter the Stripe Price IDs for each paid add-on module. These are used when tenants subscribe to add-ons from their Settings page.
            Create products in your <a href="https://dashboard.stripe.com/products" target="_blank" rel="noopener noreferrer" className="text-violet-400 underline hover:text-violet-300">Stripe Dashboard</a>, then paste the recurring Price IDs here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-300">AI Credit Intelligence Price ID</Label>
            <Input
              placeholder="price_..."
              value={addonPriceAiCredit}
              onChange={(e) => setAddonPriceAiCredit(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white font-mono text-sm"
            />
            <p className="text-xs text-slate-500">Recurring monthly price for the AI Credit Intelligence add-on ($299/mo).</p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">SMS & Campaign Automation Price ID</Label>
            <Input
              placeholder="price_..."
              value={addonPriceSmsAutomation}
              onChange={(e) => setAddonPriceSmsAutomation(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white font-mono text-sm"
            />
            <p className="text-xs text-slate-500">Recurring monthly price for the SMS & Campaign Automation add-on ($149/mo).</p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Compliance Pack Price ID</Label>
            <Input
              placeholder="price_..."
              value={addonPriceCompliancePack}
              onChange={(e) => setAddonPriceCompliancePack(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white font-mono text-sm"
            />
            <p className="text-xs text-slate-500">Recurring monthly price for the Compliance Pack add-on ($399/mo).</p>
          </div>
          <div className="rounded-lg bg-slate-800/60 border border-slate-700 p-3 text-xs text-slate-400">
            <strong className="text-slate-300">How to find Price IDs:</strong> In your Stripe Dashboard, go to Products → select a product → copy the Price ID (starts with <code className="text-violet-400">price_</code>) from the Pricing section.
          </div>
        </CardContent>
      </Card>
      {/* Save button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="bg-violet-600 hover:bg-violet-700 text-white"
        >
          {saveMutation.isPending ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
          ) : (
            "Save Payment Settings"
          )}
        </Button>
      </div>
    </div>
  );
}
