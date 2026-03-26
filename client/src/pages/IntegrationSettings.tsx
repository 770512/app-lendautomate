import { useState } from "react";
import { Link } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  ExternalLink,
  Settings2,
  Trash2,
  TestTube2,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  X,
  Download,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  ShieldOff,
  Mail,
  Zap,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
// Sprint 367: import QBCacheSchedulerPanel for inline embedding in QB card
import { QBCacheSchedulerPanel } from "@/components/QBCacheSchedulerPanel";

// ─── Types (mirrored from server catalogue) ───────────────────────────────────
type IntegrationField = {
  key: string;
  label: string;
  placeholder: string;
  type: "password" | "text" | "select";
  options?: { value: string; label: string }[];
  isSecret: boolean;
  helpText?: string;
};

type Integration = {
  key: string;
  name: string;
  description: string;
  category: string;
  logoEmoji: string;
  docsUrl: string;
  fields: IntegrationField[];
  isEnabled: boolean;
  isConfigured: boolean;
  testStatus: "untested" | "success" | "failed";
  testMessage: string | null;
  lastTestedAt: Date | null;
  currentValues: Record<string, string>;
};

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status, isConfigured }: { status: string; isConfigured: boolean }) {
  if (!isConfigured) {
    return (
      <Badge variant="outline" className="text-muted-foreground border-muted-foreground/40"><AlertCircle className="w-3 h-3 mr-1" /> Not Configured
      </Badge>
    );
  }
  if (status === "success") {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 border">
        <CheckCircle2 className="w-3 h-3 mr-1" /> Connected
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge className="bg-red-500/15 text-red-600 border-red-500/30 border">
        <XCircle className="w-3 h-3 mr-1" /> Failed
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/30 border">
      <AlertCircle className="w-3 h-3 mr-1" /> Saved — Untested
    </Badge>
  );
}

// ─── Configure dialog ─────────────────────────────────────────────────────────
function ConfigureDialog({
  integration,
  open,
  onClose,
  onSaved,
}: {
  integration: Integration;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(integration.fields.map((f) => [f.key, integration.currentValues[f.key] ?? ""]))
  );
  const [isEnabled, setIsEnabled] = useState(integration.isEnabled);

  const upsert = trpc.integrations.upsert.useMutation({
    onSuccess: () => {
      toast.success(`${integration.name} settings saved`);
      onSaved();
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSave() {
    upsert.mutate({ integrationKey: integration.key, values, isEnabled });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl">{integration.logoEmoji}</span>
            Configure {integration.name}
          </DialogTitle>
          <DialogDescription>{integration.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {integration.fields.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={field.key}>{field.label}</Label>
              {field.type === "select" ? (
                <Select
                  value={values[field.key] ?? ""}
                  onValueChange={(v) => setValues((prev) => ({ ...prev, [field.key]: v }))}
                >
                  <SelectTrigger id={field.key}>
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={field.key}
                  type={field.type === "password" ? "password" : "text"}
                  placeholder={field.placeholder}
                  value={values[field.key] ?? ""}
                  onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  autoComplete="off"
                />
              )}
              {field.helpText && (
                <p className="text-xs text-muted-foreground">{field.helpText}</p>
              )}
            </div>
          ))}

          <Separator />

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable Integration</p>
              <p className="text-xs text-muted-foreground">
                When disabled, this integration will not be used even if credentials are saved.
              </p>
            </div>
            <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ExternalLink className="w-3 h-3 flex-shrink-0" />
            <a href={integration.docsUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
              View {integration.name} API documentation
            </a>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={upsert.isPending}>
            {upsert.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save Credentials
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Integration card ─────────────────────────────────────────────────────────
function IntegrationCard({
  integration,
  onRefresh,
}: {
  integration: Integration;
  onRefresh: () => void;
}) {
  const [configOpen, setConfigOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<{ success: boolean; status: string; message: string } | null>(null);
  const [showEventLog, setShowEventLog] = useState(false);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("all");
  const [eventLogLimit, setEventLogLimit] = useState(20);
  const [selectedEvent, setSelectedEvent] = useState<{
    id: number;
    eventType: string;
    envelopeId: string | null;
    dealId?: number | null;
    scoreDelta?: number | null;
    signatureStatus?: string | null;
    retryCount?: number | null;
    payload: unknown;
    receivedAt: Date;
  } | null>(null);
  const isCreditBureau = integration.key === "soft_pull_solutions" || integration.key === "experian";
  const showsEventLog = integration.key === "dropbox_sign" || isCreditBureau;
  const isResendWebhook = integration.key === "resend_webhook";
  const [showBlastReplyLog, setShowBlastReplyLog] = useState(false);
  const blastReplyEvents = trpc.integrations.listBlastReplyEvents.useQuery(
    { limit: 20 },
    { enabled: isResendWebhook && showBlastReplyLog }
  );

  const [testEmail, setTestEmail] = useState("");
  const [showTestPanel, setShowTestPanel] = useState(false);
  // Pre-populate test email with first replied participant when opening the test panel
  const handleOpenTestPanel = () => {
    if (!showTestPanel && blastReplyEvents.data && blastReplyEvents.data.length > 0) {
      const firstEmail = blastReplyEvents.data[0].lenderEmail ?? "";
      if (firstEmail && !testEmail) setTestEmail(firstEmail);
    }
    setShowTestPanel(v => !v);
  };
  const [testEventResult, setTestEventResult] = useState<{ ok: boolean; status: number; result: unknown; signatureIncluded: boolean } | null>(null);
  const sendTestEvent = trpc.integrations.sendTestBlastReplyEvent.useMutation({
    onSuccess: (data) => {
      setTestEventResult(data);
      if (data.ok) {
        toast.success(`Test event sent — webhook responded ${data.status}. Signature ${data.signatureIncluded ? "included ✓" : "skipped (no secret set)"}.`);
      } else {
        toast.error(`Webhook returned ${data.status}. Check your signing secret.`);
      }
    },
    onError: (err) => { setTestEventResult(null); toast.error(`Test failed: ${err.message}`); },
  });
  const webhookEventLog = trpc.integrations.listWebhookEvents.useQuery(
    { provider: isCreditBureau ? integration.key : "dropbox_sign", eventType: eventTypeFilter !== "all" ? eventTypeFilter : undefined, limit: eventLogLimit, offset: 0 },
    { enabled: showsEventLog && showEventLog }
  );
  const retryEvent = trpc.integrations.retryWebhookEvent.useMutation({
    onSuccess: (data) => {
      toast.success(`Retried — attempt #${data.retryCount}`);
      webhookEventLog.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  // Reset limit when filter changes
  const handleEventTypeFilterChange = (v: string) => {
    setEventTypeFilter(v);
    setEventLogLimit(20);
  };

  const testDropboxWebhook = trpc.integrations.testDropboxWebhook.useMutation({
    onSuccess: (data) => {
      setWebhookTestResult(data);
      if (data.success) {
        toast.success("Webhook HMAC verification passed!");
      } else {
        toast.error(data.message);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const test = trpc.integrations.test.useMutation({
    onSuccess: (data) => {
      if (data.testStatus === "success") {
        toast.success(`${integration.name}: ${data.testMessage}`);
      } else {
        toast.error(`${integration.name}: ${data.testMessage}`);
      }
      onRefresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggle = trpc.integrations.toggle.useMutation({
    onSuccess: () => onRefresh(),
    onError: (err) => toast.error(err.message),
  });

  const remove = trpc.integrations.delete.useMutation({
    onSuccess: () => {
      toast.success(`${integration.name} credentials removed`);
      onRefresh();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <>
      <Card className="border border-border/60">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="text-2xl flex-shrink-0 mt-0.5">{integration.logoEmoji}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <CardTitle className="text-base">{integration.name}</CardTitle>
                  <StatusBadge status={integration.testStatus} isConfigured={integration.isConfigured} />
                </div>
                <CardDescription className="mt-0.5 text-xs">{integration.description}</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {integration.isConfigured && (
                <Switch
                  checked={integration.isEnabled}
                  onCheckedChange={(v) =>
                    toggle.mutate({ integrationKey: integration.key, isEnabled: v })
                  }
                  disabled={toggle.isPending}
                />
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </CardHeader>

        {expanded && (
          <CardContent className="pt-0 space-y-3">
            <Separator />

            {/* Current field values (masked) */}
            {integration.isConfigured && Object.keys(integration.currentValues).length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {integration.fields.map((field) => {
                  const val = integration.currentValues[field.key];
                  if (!val) return null;
                  return (
                    <div key={field.key} className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{field.label}</p>
                      <p className="text-xs font-mono bg-muted rounded px-2 py-1 truncate">
                        {field.isSecret ? val : val}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Test result message */}
            {integration.testMessage && integration.isConfigured && (
              <div
                className={`text-xs rounded px-3 py-2 ${
                  integration.testStatus === "success"
                    ? "bg-emerald-500/10 text-emerald-700"
                    : integration.testStatus === "failed"
                    ? "bg-red-500/10 text-red-700"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {integration.testMessage}
                {integration.lastTestedAt && (
                  <span className="ml-2 opacity-60">
                    · {new Date(integration.lastTestedAt).toLocaleString()}
                  </span>
                )}
              </div>
            )}

            {/* Webhook test result (Dropbox Sign only) */}
            {webhookTestResult && integration.key === "dropbox_sign" && (
              <div
                className={`text-xs rounded px-3 py-2 flex items-start gap-2 ${
                  webhookTestResult.success
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-red-500/10 text-red-700"
                }`}
              >
                {webhookTestResult.success ? (
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                )}
                <span><strong>Webhook Test:</strong> {webhookTestResult.message}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfigOpen(true)}
              >
                <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                {integration.isConfigured ? "Edit Credentials" : "Configure"}
              </Button>

              {integration.isConfigured && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => test.mutate({ integrationKey: integration.key })}
                  disabled={test.isPending}
                >
                  {test.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <TestTube2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Test Connection
                </Button>
              )}

              {integration.isConfigured && integration.key === "dropbox_sign" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setWebhookTestResult(null); testDropboxWebhook.mutate(); }}
                  disabled={testDropboxWebhook.isPending}
                >
                  {testDropboxWebhook.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <TestTube2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Send Test Event
                </Button>
              )}

              <a href={integration.docsUrl} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="ghost" className="text-muted-foreground">
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Docs
                </Button>
              </a>

              {integration.isConfigured && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive ml-auto"
                  onClick={() => {
                    if (confirm(`Remove ${integration.name} credentials? This cannot be undone.`)) {
                      remove.mutate({ integrationKey: integration.key });
                    }
                  }}
                  disabled={remove.isPending}
                >
                  {remove.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Remove
                </Button>
              )}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Webhook Event Log — Dropbox Sign + Credit Bureau */}
      {showsEventLog && (
        <div className="mt-1 px-1">
          <button
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
            onClick={() => setShowEventLog((v) => !v)}
          >
            <Clock className="w-3.5 h-3.5" />
            {showEventLog ? "Hide" : "Show"} Recent Webhook Events
            {showEventLog ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {showEventLog && (
            <div className="mt-2 border border-border/50 rounded-md overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-muted/30 border-b border-border/40">
                <span className="text-xs font-medium text-muted-foreground">
                  {webhookEventLog.data
                    ? `Showing ${webhookEventLog.data.rows.length} of ${webhookEventLog.data.total} events`
                    : "Webhook events"}
                </span>
                <div className="flex items-center gap-2">
                  <Select value={eventTypeFilter} onValueChange={handleEventTypeFilterChange}>
                    <SelectTrigger className="h-6 text-xs px-2 py-0 w-[200px]">
                      <SelectValue placeholder="All event types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All event types</SelectItem>
                      <SelectItem value="signature_request_signed">signature_request_signed</SelectItem>
                      <SelectItem value="signature_request_declined">signature_request_declined</SelectItem>
                      <SelectItem value="signature_request_sent">signature_request_sent</SelectItem>
                      <SelectItem value="signature_request_viewed">signature_request_viewed</SelectItem>
                      <SelectItem value="signature_request_remind">signature_request_remind</SelectItem>
                      <SelectItem value="signature_request_all_signed">signature_request_all_signed</SelectItem>
                      <SelectItem value="signature_request_canceled">signature_request_canceled</SelectItem>
                    </SelectContent>
                  </Select>
                  {eventTypeFilter !== "all" && (
                    <button
                      onClick={() => setEventTypeFilter("all")}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      title="Clear filter"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (!webhookEventLog.data?.rows.length) return;
                      const rows = webhookEventLog.data.rows;
                      const header = ["ID", "Event Type", "Envelope ID", "Received At"];
                      const csvRows = rows.map(r => [
                        r.id,
                        r.eventType,
                        r.envelopeId ?? "",
                        new Date(r.receivedAt).toISOString(),
                      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
                      const csv = [header.join(","), ...csvRows].join("\n");
                      const blob = new Blob([csv], { type: "text/csv" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      const filterSuffix = eventTypeFilter !== "all" ? `_${eventTypeFilter}` : "";
                      a.download = `webhook_events${filterSuffix}_${new Date().toISOString().slice(0,10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                    title="Export CSV"
                    disabled={!webhookEventLog.data?.rows.length}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => webhookEventLog.refetch()}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    title="Refresh"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${webhookEventLog.isFetching ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>
              {webhookEventLog.isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : !webhookEventLog.data || webhookEventLog.data.rows.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  {isCreditBureau ? "No credit alert events received yet. Configure the webhook secret and register the webhook URL with your provider." : "No webhook events received yet. Configure your Dropbox Sign webhook URL to start receiving events."}
                </div>
              ) : (
                <>
                  <div className="divide-y divide-border/30">
                    {webhookEventLog.data.rows.map((evt) => (
                      <div
                        key={evt.id}
                        className="w-full flex items-center gap-3 px-3 py-2 text-xs hover:bg-muted/20 text-left"
                      >
                        <button
                          className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                          onClick={() => setSelectedEvent(evt)}
                          title="Click to view full payload"
                        >
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono font-medium whitespace-nowrap">
                            {evt.eventType}
                          </span>
                          {isCreditBureau && (evt as any).scoreDelta != null && (
                            <span className={`font-semibold whitespace-nowrap ${
                              (evt as any).scoreDelta > 0 ? "text-emerald-600" : (evt as any).scoreDelta < 0 ? "text-red-500" : "text-muted-foreground"
                            }`}>
                              {(evt as any).scoreDelta > 0 ? "+" : ""}{(evt as any).scoreDelta} pts
                            </span>
                          )}
                          {isCreditBureau && (evt as any).signatureStatus && (
                            <span className="flex items-center gap-1">
                              {(evt as any).signatureStatus === "valid" ? <ShieldCheck className="w-3 h-3 text-emerald-600" /> : (evt as any).signatureStatus === "invalid" ? <ShieldAlert className="w-3 h-3 text-red-500" /> : <ShieldOff className="w-3 h-3 text-muted-foreground" />}
                            </span>
                          )}
                          {!isCreditBureau && evt.envelopeId && (
                            <span className="text-muted-foreground font-mono truncate max-w-[180px]" title={evt.envelopeId}>
                              {evt.envelopeId.slice(0, 12)}…
                            </span>
                          )}
                          <span className="ml-auto text-muted-foreground whitespace-nowrap">
                            {new Date(evt.receivedAt).toLocaleString()}
                          </span>
                        </button>
                        {isCreditBureau && (
                          <button
                            className="flex-shrink-0 text-muted-foreground hover:text-primary transition-colors disabled:opacity-40"
                            title={`Retry (attempt #${((evt as any).retryCount ?? 0) + 1})`}
                            disabled={retryEvent.isPending}
                            onClick={() => retryEvent.mutate({ eventId: evt.id })}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {webhookEventLog.data.rows.length < webhookEventLog.data.total && (
                    <div className="px-3 py-2 border-t border-border/40 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {webhookEventLog.data.total - webhookEventLog.data.rows.length} more event{webhookEventLog.data.total - webhookEventLog.data.rows.length !== 1 ? "s" : ""}
                      </span>
                      <button
                        onClick={() => setEventLogLimit(l => l + 20)}
                        disabled={webhookEventLog.isFetching}
                        className="text-xs text-primary hover:underline disabled:opacity-50 flex items-center gap-1"
                      >
                        {webhookEventLog.isFetching
                          ? <><Loader2 className="w-3 h-3 animate-spin" /> Loading…</>
                          : "Load 20 more"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Blast reply event log for resend_webhook integration */}
      {isResendWebhook && (
        <div className="border-t border-border/30 mt-2">
          <div className="flex items-center gap-2 px-4 py-2">
            <button
              onClick={() => setShowBlastReplyLog(v => !v)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              {showBlastReplyLog ? "Hide" : "Show"} Recent email.replied Events
              {showBlastReplyLog ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showBlastReplyLog && (
              <button
                onClick={() => blastReplyEvents.refetch()}
                className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${blastReplyEvents.isFetching ? "animate-spin" : ""}`} />
              </button>
            )}
            <button
              onClick={handleOpenTestPanel}
              className="flex items-center gap-1 text-xs text-amber-500 hover:text-amber-400 transition-colors ml-auto"
              title="Send a mock email.replied event to verify your webhook secret"
            >
              <Zap className="w-3 h-3" />
              Test
            </button>
          </div>
          {showBlastReplyLog && (
            <div className="mx-4 mb-3 rounded-md border border-border/40 bg-muted/20 overflow-hidden">
              {blastReplyEvents.isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : !blastReplyEvents.data || blastReplyEvents.data.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No email.replied events received yet. Once investors reply to a blast email, events will appear here.
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  {blastReplyEvents.data.map((evt) => (
                    <div key={evt.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-medium whitespace-nowrap">
                        email.replied
                      </span>
                      <span className="flex-1 min-w-0 truncate font-medium">{evt.lenderName}</span>
                      <span className="text-muted-foreground truncate max-w-[180px]">{evt.lenderEmail}</span>
                      {evt.blastMessageId && (
                        <a
                          href={`https://resend.com/emails/${evt.blastMessageId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center gap-0.5"
                          title="View in Resend"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <span className="text-muted-foreground whitespace-nowrap">
                        {evt.blastRepliedAt ? new Date(evt.blastRepliedAt).toLocaleString() : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {isResendWebhook && showTestPanel && (
        <div className="mx-4 mb-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-medium text-amber-500 mb-2 flex items-center gap-1">
            <Zap className="w-3 h-3" />
            Send test email.replied event
          </p>
          <p className="text-xs text-muted-foreground mb-2">
            Fires a mock payload to <code className="font-mono text-[10px]">/api/webhooks/resend-blast-reply</code> with a valid HMAC signature (if a secret is saved). Use any investor email that exists in a syndication room.
          </p>
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="investor@example.com"
              value={testEmail}
              onChange={e => setTestEmail(e.target.value)}
              className="flex-1 h-7 rounded border border-border bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            <button
              disabled={!testEmail || sendTestEvent.isPending}
              onClick={() => sendTestEvent.mutate({ recipientEmail: testEmail })}
              className="h-7 px-3 rounded bg-amber-500 text-white text-xs font-medium disabled:opacity-50 hover:bg-amber-400 transition-colors flex items-center gap-1"
            >
              {sendTestEvent.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
              Send
            </button>
          </div>
          {testEventResult && (
            <div className={`mt-2 rounded border p-2 text-xs font-mono ${testEventResult.ok ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-400" : "border-red-500/30 bg-red-500/5 text-red-400"}`}>
              <p className="font-semibold mb-1">{testEventResult.ok ? "✓ Webhook accepted" : "✗ Webhook rejected"} — HTTP {testEventResult.status}{testEventResult.signatureIncluded ? " · HMAC signed" : " · No signature"}</p>
              <pre className="whitespace-pre-wrap break-all text-[10px] text-muted-foreground">{JSON.stringify(testEventResult.result, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
      <ConfigureDialog
        integration={integration}
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        onSaved={onRefresh}
      />

      {/* Webhook event payload drawer */}
      <Sheet open={!!selectedEvent} onOpenChange={(v) => !v && setSelectedEvent(null)}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle className="flex items-center gap-2 text-base">
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-primary/10 text-primary font-mono text-sm">
                {selectedEvent?.eventType}
              </span>
              Webhook Payload
            </SheetTitle>
            <SheetDescription className="text-xs">
              {selectedEvent?.envelopeId && (
                <span className="font-mono">Envelope: {selectedEvent.envelopeId}</span>
              )}
              {selectedEvent?.receivedAt && (
                <span className="ml-2 text-muted-foreground">
                  · {new Date(selectedEvent.receivedAt).toLocaleString()}
                </span>
              )}
            </SheetDescription>
          </SheetHeader>
          <div className="rounded-md bg-muted/50 border border-border/40 overflow-auto max-h-[70vh]">
            {selectedEvent?.payload ? (
              <pre className="p-4 text-xs font-mono whitespace-pre-wrap break-all text-foreground">
                {JSON.stringify(selectedEvent.payload, null, 2)}
              </pre>
            ) : (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No raw payload stored for this event.
              </div>
            )}
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => {
              if (selectedEvent?.payload) {
                navigator.clipboard.writeText(JSON.stringify(selectedEvent.payload, null, 2));
                toast.success("Payload copied to clipboard");
              }
            }}>
              Copy JSON
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
const CATEGORY_ORDER = [
  "E-Signature",
  "Credit Bureau",
  "KYC / Identity",
  "Open Banking",
  "Payments / ACH",
  "Communications",
  "Email",
];

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  "E-Signature": "Send and collect legally binding signatures on loan documents without leaving the platform.",
  "Credit Bureau": "Pull soft or hard credit reports during underwriting to assess borrower creditworthiness.",
  "KYC / Identity": "Verify borrower and investor identities with document scanning and AML checks.",
  "Open Banking": "Connect to borrower bank accounts for income verification and transaction history.",
  "Payments / ACH": "Collect loan payments and disburse investor distributions electronically.",
  "Communications": "Send automated emails and SMS for payment reminders, document requests, and alerts.",
  "Email": "Configure webhook signing secrets for email service providers to enable secure event tracking and blast-reply detection.",
};

// ─── Static catalogue fallback (shown when query hasn't loaded yet) ──────────
// Keys and categories must match the server CATALOGUE exactly.
const STATIC_CATALOGUE: Array<{ key: string; name: string; description: string; category: string; logoEmoji: string; docsUrl: string }> = [
  { key: "dropbox_sign", name: "Dropbox Sign (HelloSign)", description: "Send, track, and collect legally binding e-signatures on loan documents directly within LendAutomate.", category: "E-Signature", logoEmoji: "✍️", docsUrl: "https://developers.hellosign.com/" },
  { key: "docusign", name: "DocuSign", description: "Enterprise e-signature platform for high-volume lenders requiring advanced envelope management.", category: "E-Signature", logoEmoji: "📝", docsUrl: "https://developers.docusign.com/" },
  { key: "soft_pull_solutions", name: "Soft Pull Solutions", description: "Pull soft credit reports (no hard inquiry) from Experian, Equifax, and TransUnion for underwriting.", category: "Credit Bureau", logoEmoji: "📊", docsUrl: "https://www.softpullsolutions.com/" },
  { key: "experian", name: "Experian Credit API", description: "Direct hard credit pull from Experian for formal underwriting decisions.", category: "Credit Bureau", logoEmoji: "🏦", docsUrl: "https://developer.experian.com/" },
  { key: "persona", name: "Persona Identity", description: "Automated KYC with document scanning, biometric verification, and AML database checks.", category: "KYC / Identity", logoEmoji: "🪪", docsUrl: "https://docs.withpersona.com/" },
  { key: "jumio", name: "Jumio", description: "Enterprise identity verification with AI-powered document authentication and liveness detection.", category: "KYC / Identity", logoEmoji: "🔍", docsUrl: "https://docs.jumio.com/" },
  { key: "plaid", name: "Plaid", description: "Connect to borrowers' bank accounts to pull transaction history and verify income for underwriting.", category: "Open Banking", logoEmoji: "🏛️", docsUrl: "https://plaid.com/docs/" },
  { key: "stripe", name: "Stripe (ACH Payments)", description: "Collect loan payments via ACH direct debit and disburse funds to investors electronically.", category: "Payments / ACH", logoEmoji: "💳", docsUrl: "https://stripe.com/docs/ach-debit" },
  { key: "dwolla", name: "Dwolla", description: "White-label ACH payment processing with same-day transfers and mass payouts for investor distributions.", category: "Payments / ACH", logoEmoji: "🔄", docsUrl: "https://developers.dwolla.com/" },
  { key: "sendgrid", name: "SendGrid", description: "Transactional email for borrower notifications, payment reminders, and document delivery.", category: "Communications", logoEmoji: "📧", docsUrl: "https://docs.sendgrid.com/" },
  { key: "twilio", name: "Twilio SMS", description: "SMS notifications for payment reminders, collection alerts, and borrower communications.", category: "Communications", logoEmoji: "💬", docsUrl: "https://www.twilio.com/docs" },
  { key: "resend_webhook", name: "Resend Webhook Signing Secret", description: "HMAC-SHA256 signing secret used to verify that incoming Resend webhook events (e.g. email.replied) are genuine. Required to activate blast-reply tracking.", category: "Email", logoEmoji: "📧", docsUrl: "https://resend.com/docs/dashboard/webhooks/introduction" },
];

export default function IntegrationSettings() {
  const helpTemplate = useHelpTemplate('admin');
  const { data: integrations, refetch, isLoading, error } = trpc.integrations.list.useQuery(undefined, {
    retry: 1,
  });

  // Merge live data with static catalogue — static catalogue always wins for structure,
  // live data enriches with isConfigured / testStatus / currentValues.
  const liveMap = new Map((integrations ?? []).map((i) => [i.key, i]));
  const mergedCatalogue: Integration[] = STATIC_CATALOGUE.map((def) => {
    const live = liveMap.get(def.key);
    return live ?? {
      ...def,
      fields: [],
      isEnabled: true,
      isConfigured: false,
      testStatus: "untested" as const,
      testMessage: null,
      lastTestedAt: null,
      currentValues: {},
    };
  });

  const grouped = CATEGORY_ORDER.reduce<Record<string, Integration[]>>((acc, cat) => {
    acc[cat] = mergedCatalogue.filter((i) => i.category === cat);
    return acc;
  }, {});

  const configuredCount = mergedCatalogue.filter((i) => i.isConfigured).length;
  const connectedCount = mergedCatalogue.filter((i) => i.testStatus === "success").length;

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">Integration Settings</h1>
              <PageHelpButton />
            </div>
            <p className="text-muted-foreground text-sm mt-1">
              Configure third-party API connections for e-signature, credit bureau, KYC, payments, and more.
              All credentials are encrypted at rest.
            </p>
          </div>
          <div className="flex gap-3 text-center flex-shrink-0">
            <div className="bg-muted rounded-lg px-4 py-2">
              <p className="text-2xl font-bold">{configuredCount}</p>
              <p className="text-xs text-muted-foreground">Configured</p>
            </div>
            <div className="bg-emerald-500/10 rounded-lg px-4 py-2">
              <p className="text-2xl font-bold text-emerald-600">{connectedCount}</p>
              <p className="text-xs text-muted-foreground">Connected</p>
            </div>
          </div>
        </div>

        {/* Security notice */}
        <div className="flex items-start gap-3 bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-blue-700 dark:text-blue-300">
            All API keys and secrets are encrypted with AES-256-GCM before storage. Only the last 4 characters
            are shown after saving. Keys are never transmitted to the browser after initial entry.
          </p>
        </div>

        {/* Session error banner — shown when API call fails but catalogue still renders below */}
        {error && (
          <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3">
            <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-700 dark:text-amber-300">
              <span className="font-semibold">Session may have expired.</span> Configuration status cannot be loaded.
              {" "}<button className="underline" onClick={() => refetch()}>Retry</button> or refresh the page to log in again.
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
          {/* Sprint 217: QuickBooks Online integration card */}
          <QBIntegrationCard />
          {CATEGORY_ORDER.map((category) => {
            const items = grouped[category] ?? [];
            // Always render — static catalogue ensures items are never empty
            return (
              <section key={category} className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    {category}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {CATEGORY_DESCRIPTIONS[category]}
                  </p>
                </div>
                <div className="space-y-2">
                  {items.map((integration) => (
                    <IntegrationCard
                      key={integration.key}
                      integration={integration as Integration}
                      onRefresh={refetch}
                    />
                  ))}
                </div>
              </section>
            );
          })
          }
          </>
        )}
    </div>
  );
}

// ─── Sprint 217: QuickBooks Online Integration Card ───────────────────────────
// Sprint 217: QB card — shows Connect/Disconnect button and sync status.
// Sprint 226: QB sync log table — shows last 50 sync operations.
// Sprint 230: QB card shows last sync timestamp using lastSyncAt from getStatus.
function QBIntegrationCard() {
  const { data: status, refetch: refetchStatus } = trpc.qb.getStatus.useQuery();
  const { data: syncLog } = trpc.qb.listSyncLog.useQuery();
  const connectMutation = trpc.qb.connect.useMutation({
    onSuccess: () => { toast.success("QuickBooks connected"); refetchStatus(); },
    onError: (e) => toast.error(e.message),
  });
  const disconnectMutation = trpc.qb.disconnect.useMutation({
    onSuccess: () => { toast.success("QuickBooks disconnected"); refetchStatus(); },
    onError: (e) => toast.error(e.message),
  });
  const fullSyncMutation = trpc.qb.fullSync.useMutation({
    onSuccess: (r) => {
      toast.success(`Full sync complete: ${r.successCount} succeeded, ${r.errorCount} failed`);
      refetchStatus();
    },
    onError: (e) => toast.error(e.message),
  });

  const isConnected = status?.isConnected ?? false;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Accounting
        </h2>
      </div>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">📊</span>
              <div>
                <CardTitle className="text-base">QuickBooks Online</CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Sync borrowers, invoices, and payments to QuickBooks Online.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isConnected ? (
                <>
                  <Badge variant="outline" className="text-emerald-600 border-emerald-300 bg-emerald-50 text-xs">
                    Connected
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fullSyncMutation.mutate()}
                    disabled={fullSyncMutation.isPending}
                  >
                    {fullSyncMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    Sync Now
                  </Button>
                  {/* Sprint 217: Disconnect button */}
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => disconnectMutation.mutate()}
                    disabled={disconnectMutation.isPending}
                  >
                    Disconnect
                  </Button>
                </>
              ) : (
                <>
                  <Badge variant="outline" className="text-muted-foreground text-xs">
                    Not Connected
                  </Badge>
                  {/* Sprint 217: Connect button */}
                  <Button
                    size="sm"
                    onClick={() =>
                      connectMutation.mutate({
                        realmId: "demo-realm",
                        accessToken: "demo-token",
                        refreshToken: "demo-refresh",
                      })
                    }
                    disabled={connectMutation.isPending}
                  >
                    {connectMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    Connect
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        {isConnected && (
          <CardContent className="pt-0 space-y-3">
            {/* Sprint 230: last sync timestamp */}
            {status?.lastSyncAt ? (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Last sync: {new Date(status.lastSyncAt).toLocaleString()}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Last sync: Never</p>
            )}
            {/* Sprint 226: QB sync log table */}
            {syncLog && syncLog.length > 0 && (
              <div>
                <p className="text-xs font-semibold mb-1.5">Sync Log</p>
                <div className="border rounded overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left px-3 py-1.5 font-medium">Entity</th>
                        <th className="text-left px-3 py-1.5 font-medium">ID</th>
                        <th className="text-left px-3 py-1.5 font-medium">Direction</th>
                        <th className="text-left px-3 py-1.5 font-medium">Status</th>
                        <th className="text-left px-3 py-1.5 font-medium">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {syncLog.slice(0, 10).map((row) => (
                        <tr key={row.id} className="border-t">
                          <td className="px-3 py-1.5 capitalize">{row.entityType}</td>
                          <td className="px-3 py-1.5 text-muted-foreground">{row.entityId}</td>
                          <td className="px-3 py-1.5">{row.direction}</td>
                          <td className="px-3 py-1.5">
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                row.status === "success"
                                  ? "text-emerald-600"
                                  : row.status === "error"
                                  ? "text-destructive"
                                  : "text-amber-500"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 text-muted-foreground">
                            {new Date(row.syncedAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* Sprint 285: link to QBFieldMappingPage for tenant-configurable field mapping */}
            <div className="pt-2 flex gap-2 flex-wrap">
              <Link href="/qb-field-mapping">
                <Button variant="outline" size="sm" className="text-xs gap-1">
                  Configure Field Mapping
                </Button>
              </Link>
              {/* Sprint 366: Nightly Cache Refresh scheduler section toggle button */}
              <QBSchedulerSection />
            </div>
          </CardContent>
        )}
      </Card>
    </section>
  );
}

// Sprint 368: showScheduler state
// Sprint 371: defaults to false
function QBSchedulerSection() {
  const [showScheduler, setShowScheduler] = useState(false);
  return (
    <>
      {/* Sprint 369: toggle button opens/closes the inline scheduler section */}
      <Button
        variant="outline"
        size="sm"
        className="text-xs gap-1"
        onClick={() => setShowScheduler((prev) => !prev)}
      >
        {showScheduler ? "Hide" : "Nightly Cache Refresh"}
      </Button>
      {/* Sprint 370: render QBCacheSchedulerPanel when showScheduler is true */}
      {showScheduler && (
        <div className="pt-2 border-t mt-2">
          {/* Sprint 375: pass compact={true} so the panel renders without its own Card wrapper */}
          <QBCacheSchedulerPanel compact={true} />
        </div>
      )}
    </>
  );
}
