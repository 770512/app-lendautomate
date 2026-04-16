import React, { useState, useEffect, useRef } from "react"; // v2
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Building2, Palette, Package, DollarSign, Settings, Plus, Trash2, Loader2, Save, SendHorizonal, ShieldCheck, X, Pencil, ToggleLeft, ToggleRight, FileText, ListChecks, BarChart2, GripVertical, CreditCard, CheckCircle, Clock, AlertCircle, ExternalLink, ChevronDown, ChevronUp, Copy, CalendarDays, FileSignature, Download, Upload, Banknote, Mail, TrendingUp, AlertTriangle, Sun, Moon, Bell, MessageSquare, RefreshCw, ArrowDown, ArrowUp, Layers, RotateCcw } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageHelpButton } from "@/components/PageHelpButton";

// ── Sortable row components for dnd-kit ────────────────────────────────────
type DocTemplate = { id: number; name: string; documentType: string; isRequired: boolean };
type CondTemplate = { id: number; title: string; conditionType: string; priority: string | null };

function SortableDocRow({ doc, onDelete }: { doc: DocTemplate; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: doc.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  return (
    <div ref={setNodeRef} style={style} className="flex items-center justify-between p-2 rounded-md border bg-muted/30 group"><div className="flex items-center gap-2">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-0.5 rounded" tabIndex={-1}>
          <GripVertical className="w-4 h-4" />
        </button>
        <div>
          <p className="text-sm font-medium">{doc.name}</p>
          <p className="text-xs text-muted-foreground capitalize">{doc.documentType.replace(/_/g, " ")} {doc.isRequired ? "· Required" : "· Optional"}</p>
        </div>
      </div>
      <button className="h-7 w-7 flex items-center justify-center rounded text-destructive hover:bg-destructive/10" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function SortableCondRow({ cond, onDelete }: { cond: CondTemplate; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cond.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  return (
    <div ref={setNodeRef} style={style} className="flex items-center justify-between p-2 rounded-md border bg-muted/30 group">
      <div className="flex items-center gap-2">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-0.5 rounded" tabIndex={-1}>
          <GripVertical className="w-4 h-4" />
        </button>
        <div>
          <p className="text-sm font-medium">{cond.title}</p>
          <p className="text-xs text-muted-foreground">{cond.conditionType.toUpperCase()} · {cond.priority} priority</p>
        </div>
      </div>
      <button className="h-7 w-7 flex items-center justify-center rounded text-destructive hover:bg-destructive/10" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

type FeeDefaultItem = { id: number; feeName: string; feeType: string; feeValue: string | number; feeCategory: string; isRequired: boolean; notes?: string | null; updatedAt?: Date | string | null; updatedByName?: string | null };
function FeeDefaultRow({ fd, idx, total, onEdit, onDelete, onMoveUp, onMoveDown }: { fd: FeeDefaultItem; idx: number; total: number; onEdit: () => void; onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: fd.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  return (
    <div ref={setNodeRef} style={style} className="flex items-center justify-between p-2 rounded-md border bg-muted/20 group">
      <div className="flex items-center gap-2">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-0.5 rounded" tabIndex={-1}>
          <GripVertical className="w-4 h-4" />
        </button>
        <div>
          <p className="text-sm font-medium">{fd.feeName}</p>
          <p className="text-xs text-muted-foreground capitalize">
            {fd.feeCategory.replace(/_/g, " ")} · {fd.feeType === "percent" ? `${fd.feeValue}%` : `$${Number(fd.feeValue).toLocaleString()}`} · {fd.isRequired ? "Required" : "Optional"}
          </p>
          {(fd.updatedAt || fd.updatedByName) && (
            <p className="text-xs text-muted-foreground/70 mt-0.5">
              {fd.updatedByName ? `Updated by ${fd.updatedByName}` : "Updated"}
              {fd.updatedAt ? ` · ${new Date(fd.updatedAt).toLocaleDateString()}` : ""}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-30" disabled={idx === 0} onClick={onMoveUp}>
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-30" disabled={idx === total - 1} onClick={onMoveDown}>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-primary" onClick={onEdit}>
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button className="h-6 w-6 flex items-center justify-center rounded text-destructive hover:bg-destructive/10" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
const PRODUCT_LABELS: Record<string, { label: string; color: string }> = {
  bridge: { label: "Bridge Loan", color: "bg-blue-100 text-blue-800" },
  construction: { label: "Construction Loan", color: "bg-green-100 text-green-800" },
  rehab: { label: "Rehab Loan", color: "bg-yellow-100 text-yellow-800" },
  commercial: { label: "Commercial Loan", color: "bg-purple-100 text-purple-800" },
};

// ── Send Test Digest Button ──────────────────────────────────────────────────
function SendTestDigestButton() {
  const testDigestMutation = trpc.system.sendTestDigest.useMutation({
    onSuccess: (res: any) => {
      if (res.success) {
        toast.success(res.message ?? "Test digest sent successfully.");
      } else {
        toast.warning(res.message ?? "Nothing to send.");
      }
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5"
      disabled={testDigestMutation.isPending}
      onClick={() => testDigestMutation.mutate()}
    >
      {testDigestMutation.isPending
        ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending...</>
        : <><SendHorizonal className="w-3.5 h-3.5" />Send Test Now</>}
    </Button>
  );
}

// ── Send Test Escalation Button ─────────────────────────────────────────────
function SendTestEscalationButton({ subject, body }: { subject?: string; body?: string }) {
  const testMutation = trpc.esign.sendTestEscalationEmail.useMutation({
    onSuccess: (res) => {
      toast.success(`Test escalation email sent to ${res.sentTo}`);
    },
    onError: (err) => toast.error(err.message),
  });
  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5 border-orange-200 text-orange-700 hover:bg-orange-50"
      disabled={testMutation.isPending}
      onClick={() => testMutation.mutate({ subject: subject || null, body: body || null })}
    >
      {testMutation.isPending
        ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending...</>
        : <><SendHorizonal className="w-3.5 h-3.5" />Send Test Escalation</>}
    </Button>
  );
}
function PlanTab() {
  const { data: sub, isLoading } = trpc.tenants.getMySubscription.useQuery();

  const planColors: Record<string, string> = {
    // Legacy
    starter: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    professional: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    enterprise: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
    // New tiers
    originate: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    lend: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    fund: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  };

  const statusIcon = sub?.status === "active" ? <CheckCircle className="w-4 h-4 text-emerald-500" /> :
    sub?.status === "trialing" ? <Clock className="w-4 h-4 text-amber-500" /> :
    <AlertCircle className="w-4 h-4 text-red-500" />;

  if (isLoading) return <div className="flex items-center gap-2 text-muted-foreground text-sm py-3"><Loader2 className="w-4 h-4 animate-spin" />Loading plan info…</div>;
  if (!sub) return (
    <div className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-border bg-muted/30 mb-6">
      <CreditCard className="w-5 h-5 text-muted-foreground" />
      <div>
        <p className="text-sm font-medium">No active plan</p>
        <p className="text-xs text-muted-foreground">Contact your administrator to assign a subscription plan.</p>
      </div>
    </div>
  );

  const price = sub.billingCycle === "annual" ? sub.annualPrice : sub.monthlyPrice;
  const periodEnd = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : "—";

  return (
    <div className="flex items-center gap-4 p-4 rounded-lg border border-border bg-card mb-6">
      <div className="flex-1 flex items-center gap-3">
        <CreditCard className="w-5 h-5 text-muted-foreground shrink-0" />
        <div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${planColors[sub.planCode] ?? planColors.starter}`}>
              {sub.planName}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground capitalize">{statusIcon}{sub.status}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {sub.billingCycle === "annual" ? "Annual" : "Monthly"} · ${Number(price).toLocaleString()}/{sub.billingCycle === "annual" ? "yr" : "mo"} · Renews {periodEnd}
          </p>
        </div>
      </div>
      <div className="flex gap-4 text-center">
        <div><p className="text-xs text-muted-foreground">Max Users</p><p className="text-sm font-semibold">{sub.maxUsers}</p></div>
        <div><p className="text-xs text-muted-foreground">Max Loans</p><p className="text-sm font-semibold">{sub.maxLoans}</p></div>
      </div>
    </div>
  );
}


// ── Add-on Modules Section ─────────────────────────────────────────────────────
/**
 * Self-service add-on toggle panel shown in the Settings tab.
 * Tenant admins can enable/disable the three purchasable add-ons:
 * AI Credit Intelligence, SMS & Campaign Automation, and Compliance Pack.
 */
interface AddOnMeta {
  key: "aiCredit" | "smsAutomation" | "compliancePack";
  label: string;
  description: string;
  price: string;
  icon: React.ReactNode;
}

const ADDON_META: AddOnMeta[] = [
  {
    key: "aiCredit",
    label: "AI Credit Intelligence",
    description: "ML-based default probability scoring, portfolio concentration alerts, and stress test scenarios.",
    price: "+$299/mo",
    icon: <BarChart2 className="w-5 h-5 text-violet-500" />,
  },
  {
    key: "smsAutomation",
    label: "SMS & Campaign Automation",
    description: "Twilio-powered SMS outreach, drip campaigns, and borrower nurture sequences.",
    price: "+$149/mo",
    icon: <MessageSquare className="w-5 h-5 text-blue-500" />,
  },
  {
    key: "compliancePack",
    label: "Compliance Pack",
    description: "HMDA reporting, loan tape export, and regulatory audit reports.",
    price: "+$399/mo",
    icon: <ShieldCheck className="w-5 h-5 text-emerald-500" />,
  },
];

function AIAlertThresholdsCard({ tenantId }: { tenantId: number }) {
  const { data: settings, refetch } = trpc.tenants.getSettings.useQuery({ tenantId });
  const updateSettings = trpc.tenants.updateSettings.useMutation({ onSuccess: () => { refetch(); } });
  const [qualThreshold, setQualThreshold] = React.useState<string>("");
  const [riskThreshold, setRiskThreshold] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const initialised = React.useRef(false);
  React.useEffect(() => {
    if (settings && !initialised.current) {
      initialised.current = true;
      setQualThreshold(String((settings as any).leadQualScoreAlertThreshold ?? 4));
      setRiskThreshold(String((settings as any).loanRiskScoreAlertThreshold ?? 7));
    }
  }, [settings]);
  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSettings.mutateAsync({
        tenantId,
        leadQualScoreAlertThreshold: Number(qualThreshold) || 4,
        loanRiskScoreAlertThreshold: Number(riskThreshold) || 7,
      });
    } finally { setSaving(false); }
  };
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="text-lg">🤖</span> AI Alert Thresholds
        </CardTitle>
        <p className="text-sm text-muted-foreground">Configure when the AI scoring engine triggers in-app notifications for your loan officers.</p>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-sm font-medium">Lead Qualification Score Alert (below)</label>
          <p className="text-xs text-muted-foreground">Notify assigned officer when a lead's AI score falls below this value (1–10).</p>
          <div className="flex items-center gap-3">
            <input type="number" min={1} max={10} value={qualThreshold}
              onChange={e => setQualThreshold(e.target.value)}
              className="w-20 rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
            <span className="text-xs text-muted-foreground">Default: 4</span>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Loan Risk Score Alert (at or above)</label>
          <p className="text-xs text-muted-foreground">Notify assigned servicer when a loan's risk score reaches or exceeds this value (1–10).</p>
          <div className="flex items-center gap-3">
            <input type="number" min={1} max={10} value={riskThreshold}
              onChange={e => setRiskThreshold(e.target.value)}
              className="w-20 rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
            <span className="text-xs text-muted-foreground">Default: 7</span>
          </div>
        </div>
      </CardContent>
      <div className="px-6 pb-5 flex justify-end">
        <button onClick={handleSave} disabled={saving}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save Thresholds'}
        </button>
      </div>
    </Card>
  );
}

function AddOnModulesSection({ tenantId }: { tenantId: number }) {
  const { data: products, refetch: refetchProducts } = trpc.myProducts.get.useQuery(undefined, {
    staleTime: 30_000,
  });
  const { data: addonSubs } = trpc.myProducts.getAddonSubscriptions.useQuery(undefined, {
    staleTime: 30_000,
  });
  const purchaseAddon = trpc.myProducts.purchaseAddon.useMutation({
    onSuccess: ({ checkoutUrl, addon }) => {
      toast.success(`Redirecting to checkout for ${ADDON_META.find(a => a.key === addon)?.label ?? addon}…`);
      window.open(checkoutUrl, "_blank");
    },
    onError: (err) => toast.error(err.message ?? "Failed to start checkout"),
  });
  const cancelAddon = trpc.myProducts.cancelAddon.useMutation({
    onSuccess: ({ addon, cancelAt }) => {
      const label = ADDON_META.find(a => a.key === addon)?.label ?? addon;
      const dateStr = cancelAt ? new Date(cancelAt as string).toLocaleDateString() : "end of billing period";
      toast.success(`${label} will be cancelled on ${dateStr}`);
      refetchProducts();
    },
    onError: (err) => toast.error(err.message ?? "Failed to cancel add-on"),
  });
  const productsMap = products as Record<string, unknown> | undefined;
  const subsMap = ((addonSubs ?? []) as Array<{ addon: string; cancelAtPeriodEnd: boolean | null; cancelAt: unknown }>).reduce<Record<string, { cancelAtPeriodEnd: boolean; cancelAt?: string | null }>>((acc, s) => {
    acc[s.addon] = { cancelAtPeriodEnd: s.cancelAtPeriodEnd ?? false, cancelAt: s.cancelAt ? String(s.cancelAt) : null };
    return acc;
  }, {});
  return (
    <div className="mt-8">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Add-on Modules</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Purchasable add-ons that extend your plan. Clicking <strong>Add</strong> opens a Stripe checkout.{" "}
          Test with card <code className="text-xs bg-muted px-1 rounded">4242 4242 4242 4242</code>.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ADDON_META.map((addon) => {
          const isEnabled = productsMap ? productsMap[addon.key] === true : false;
          const sub = subsMap[addon.key];
          const isCancelScheduled = sub?.cancelAtPeriodEnd;
          const isPurchasePending = purchaseAddon.isPending && (purchaseAddon.variables as { addon: string } | undefined)?.addon === addon.key;
          const isCancelMutPending = cancelAddon.isPending && (cancelAddon.variables as { addon: string } | undefined)?.addon === addon.key;
          const isPending = isPurchasePending || isCancelMutPending;
          return (
            <Card key={addon.key} className={`border shadow-sm transition-opacity ${!isEnabled ? "opacity-75" : ""}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {addon.icon}
                    <div>
                      <CardTitle className="text-sm">{addon.label}</CardTitle>
                      <p className="text-xs text-amber-600 font-medium mt-0.5">{addon.price}</p>
                    </div>
                  </div>
                  {isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0 mt-0.5" />
                  ) : isEnabled ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-xs text-red-500 border-red-200 hover:bg-red-50"
                      onClick={() => cancelAddon.mutate({ addon: addon.key })}
                      disabled={!!isCancelScheduled}
                    >
                      {isCancelScheduled ? "Cancelling…" : "Cancel"}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => purchaseAddon.mutate({ addon: addon.key, origin: window.location.origin })}
                    >
                      Add
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-xs text-muted-foreground leading-relaxed">{addon.description}</p>
                {isEnabled && !isCancelScheduled && (
                  <div className="flex items-center gap-1 mt-2">
                    <CheckCircle className="w-3 h-3 text-emerald-500" />
                    <span className="text-xs text-emerald-600 font-medium">Active</span>
                  </div>
                )}
                {isCancelScheduled && sub?.cancelAt && (
                  <div className="flex items-center gap-1 mt-2">
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                    <span className="text-xs text-amber-600 font-medium">
                      Cancels {new Date(sub.cancelAt).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ── Billing Tab ──────────────────────────────────────────────────────────────

// ── Plan Change Card ──────────────────────────────────────────────────────────
const TIER_INFO: Record<string, { label: string; price: string; features: string[]; color: string }> = {
  originate: {
    label: "Originate",
    price: "$299/mo",
    features: ["Loan origination", "Basic pipeline", "Up to 5 automation rules", "Standard support"],
    color: "text-slate-400",
  },
  lend: {
    label: "Lend",
    price: "$599/mo",
    features: ["Everything in Originate", "Investor portal", "Funds management", "Workflow builder", "Credit decisioning", "Draws & escrow", "AI Copilot", "Doc annotation"],
    color: "text-blue-400",
  },
  fund: {
    label: "Fund",
    price: "$999/mo",
    features: ["Everything in Lend", "Syndication", "Tranche management", "Advanced reporting"],
    color: "text-amber-400",
  },
};
const TIER_ORDER: Record<string, number> = { originate: 1, lend: 2, fund: 3 };

function PlanChangeCard() {
  const utils = trpc.useUtils();
  const { data: products } = trpc.myProducts.getMyProducts.useQuery();
  const { data: addonSubs = [] } = trpc.myProducts.getAddonSubscriptions.useQuery();
  const { data: planList = [] } = trpc.myProducts.listSubscriptionPlans.useQuery();
  const [selectedTier, setSelectedTier] = React.useState<string | null>(null);
  const [showConfirm, setShowConfirm] = React.useState(false);
  // Map plan code → stripePriceId for billing sync validation
  const planStripePriceMap = React.useMemo(() => {
    const m: Record<string, string | null | undefined> = {};
    for (const p of planList) m[p.code] = p.stripePriceId;
    return m;
  }, [planList]);
  const changePlanMutation = trpc.myProducts.changePlan.useMutation({
    onSuccess: (result) => {
      // Primary message
      const baseMsg = `Plan changed to ${result.newPlan}${result.isDowngrade ? ". Some modules have been locked." : "!"}`;
      if (result.stripeUpdated) {
        toast.success(baseMsg + " Billing updated in Stripe.", {
          description: "Your subscription has been updated. Prorated charges will appear on your next invoice.",
          duration: 5000,
        });
      } else {
        toast.success(baseMsg, {
          description: "Note: Stripe billing could not be updated automatically. Please verify your billing details or contact support.",
          duration: 8000,
        });
      }
      utils.myProducts.getMyProducts.invalidate();
      utils.myProducts.getAddonSubscriptions.invalidate();
      setShowConfirm(false);
      setSelectedTier(null);
    },
    onError: (err) => toast.error(err.message),
  });

  // Determine current plan from addonSubs or products
  const currentTier = (products as any)?.planCode ?? "originate";
  const targetTier = selectedTier ?? "";
  const isDowngrade = TIER_ORDER[targetTier] < TIER_ORDER[currentTier];
  // Stripe billing sync check for the target plan
  const targetHasStripePrice = !targetTier || !!planStripePriceMap[targetTier];
  const stripeNotConfiguredMsg = "Billing sync not configured for this plan — contact your administrator";

  // Features that will be locked on downgrade
  const lockedFeatures = isDowngrade
    ? (TIER_INFO[currentTier]?.features ?? []).filter(f => !(TIER_INFO[targetTier]?.features ?? []).includes(f))
    : [];

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {(["originate", "lend", "fund"] as const).map(tier => {
          const info = TIER_INFO[tier];
          const isCurrent = tier === currentTier;
          const isSelected = tier === selectedTier;
          return (
            <button
              key={tier}
              disabled={isCurrent}
              onClick={() => { setSelectedTier(tier); setShowConfirm(true); }}
              className={`rounded-lg border p-4 text-left transition-all ${isCurrent ? "border-primary/50 bg-primary/5 cursor-default" : isSelected ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/40 hover:bg-muted/30"}`}
            >
              <div className={`font-semibold text-sm ${info.color}`}>{info.label}</div>
              <div className="text-lg font-bold mt-1">{info.price}</div>
              {isCurrent && <div className="mt-1 text-xs text-primary font-medium">Current Plan</div>}
              <ul className="mt-2 space-y-0.5">
                {info.features.slice(0, 3).map(f => (
                  <li key={f} className="text-xs text-muted-foreground flex items-center gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-500 shrink-0" />{f}
                  </li>
                ))}
                {info.features.length > 3 && <li className="text-xs text-muted-foreground">+{info.features.length - 3} more</li>}
              </ul>
            </button>
          );
        })}
      </div>

      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isDowngrade ? <ArrowDown className="w-5 h-5 text-amber-500" /> : <ArrowUp className="w-5 h-5 text-emerald-500" />}
              {isDowngrade ? "Confirm Downgrade" : "Confirm Upgrade"} to {TIER_INFO[targetTier]?.label}
            </DialogTitle>
            <DialogDescription>
              {isDowngrade
                ? `Downgrading from ${TIER_INFO[currentTier]?.label} to ${TIER_INFO[targetTier]?.label} will lock the following modules immediately:`
                : `Upgrading to ${TIER_INFO[targetTier]?.label} will unlock additional modules.`}
            </DialogDescription>
          </DialogHeader>
          {isDowngrade && lockedFeatures.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-medium text-sm mb-2">
                <AlertTriangle className="w-4 h-4" /> Modules that will be locked:
              </div>
              <ul className="space-y-1">
                {lockedFeatures.map(f => (
                  <li key={f} className="text-sm text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                    <X className="w-3 h-3" />{f}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={!targetHasStripePrice ? 0 : -1} className="inline-flex">
                    <Button
                      variant={isDowngrade ? "destructive" : "default"}
                      onClick={() => changePlanMutation.mutate({ newPlanCode: targetTier as "originate" | "lend" | "fund" })}
                      disabled={changePlanMutation.isPending || !targetHasStripePrice}
                    >
                      {changePlanMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processing…</> : isDowngrade ? "Confirm Downgrade" : "Confirm Upgrade"}
                    </Button>
                  </span>
                </TooltipTrigger>
                {!targetHasStripePrice && (
                  <TooltipContent side="top" className="max-w-xs text-center">
                    {stripeNotConfiguredMsg}
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function BillingTab() {
  const portalMutation = trpc.myProducts.createPortalSession.useMutation({
    onSuccess: (data) => { window.open(data.url, "_blank"); },
    onError: (err) => toast.error(err.message || "Failed to open billing portal"),
  });
  const { data: subscriptions = [], isLoading } = trpc.myProducts.getAddonSubscriptions.useQuery();
  const { data: invoices = [], isLoading: invoicesLoading } = trpc.myProducts.getAddonInvoices.useQuery();

  const ADDON_META: Record<string, { label: string; price: string }> = {
    aiCredit:       { label: "AI Credit Intelligence",    price: "$299/mo" },
    smsAutomation:  { label: "SMS & Campaign Automation", price: "$149/mo" },
    compliancePack: { label: "Compliance Pack",           price: "$399/mo" },
  };

  function openPortal() {
    portalMutation.mutate({ returnUrl: window.location.href });
  }

  function formatCurrency(amount: number, currency: string) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
  }

  return (
    <div className="space-y-6">
      {/* ── Active Subscriptions ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Add-on Subscriptions
              </CardTitle>
              <CardDescription className="mt-1">
                Manage your active add-on modules and billing details.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={openPortal} disabled={portalMutation.isPending}>
              {portalMutation.isPending
                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Opening…</>
                : <><ExternalLink className="w-4 h-4 mr-2" />Stripe Billing Portal</>}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 className="w-4 h-4 animate-spin" />Loading subscriptions…
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No active add-on subscriptions.</p>
              <p className="text-xs mt-1">Enable add-ons from the Settings tab to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Add-on</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Next Renewal</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.map((sub) => {
                  // DB column is `addon`, not `addonKey`
                  const addonKey = (sub as any).addon ?? (sub as any).addonKey ?? "";
                  const meta = ADDON_META[addonKey] ?? { label: addonKey, price: "—" };
                  const isPendingCancel = sub.cancelAtPeriodEnd;
                  const cancelDate = sub.cancelAt ? new Date(sub.cancelAt as string | number).toLocaleDateString() : null;
                  return (
                    <TableRow key={sub.id}>
                      <TableCell className="font-medium">{meta.label}</TableCell>
                      <TableCell className="text-muted-foreground">{meta.price}</TableCell>
                      <TableCell>
                        {isPendingCancel ? (
                          <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/30">
                            <Clock className="w-3 h-3 mr-1" />Cancels {cancelDate ?? "at period end"}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30">
                            <CheckCircle className="w-3 h-3 mr-1" />Active
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {(sub as any).currentPeriodEnd ? new Date((sub as any).currentPeriodEnd as string | number).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={openPortal} disabled={portalMutation.isPending}>
                          <ExternalLink className="w-3.5 h-3.5 mr-1" />Manage
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Invoice History ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Invoice History
          </CardTitle>
          <CardDescription>Your last 10 add-on invoices from Stripe.</CardDescription>
        </CardHeader>
        <CardContent>
          {invoicesLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 className="w-4 h-4 animate-spin" />Loading invoices…
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No invoices yet.</p>
              <p className="text-xs mt-1">Invoices will appear here after your first add-on payment.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Download</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(inv.created).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                    </TableCell>
                    <TableCell className="text-sm max-w-[200px] truncate">
                      {inv.description ?? "Add-on subscription"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(inv.amount, inv.currency)}
                    </TableCell>
                    <TableCell>
                      {inv.status === "paid" ? (
                        <Badge variant="outline" className="text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30">
                          <CheckCircle className="w-3 h-3 mr-1" />Paid
                        </Badge>
                      ) : inv.status === "open" ? (
                        <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/30">
                          <Clock className="w-3 h-3 mr-1" />Open
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          {inv.status}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {inv.pdf && (
                          <Button variant="ghost" size="sm" asChild className="h-7 px-2">
                            <a href={inv.pdf} target="_blank" rel="noopener noreferrer">
                              <Download className="w-3.5 h-3.5 mr-1" />PDF
                            </a>
                          </Button>
                        )}
                        {inv.hostedUrl && (
                          <Button variant="ghost" size="sm" asChild className="h-7 px-2">
                            <a href={inv.hostedUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {/* ── Plan Change ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            Change Plan
          </CardTitle>
          <CardDescription>Upgrade or downgrade your subscription tier. Downgrading will lock certain modules.</CardDescription>
        </CardHeader>
        <CardContent>
          <PlanChangeCard />
        </CardContent>
      </Card>
    </div>
  );
}

export default function TenantConfig() {
  const helpTemplate = useHelpTemplate('admin');
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;

  const { data: tenant, refetch: refetchTenant } = trpc.tenants.get.useQuery({ id: tenantId });
  const { data: settings, refetch: refetchSettings } = trpc.tenants.getSettings.useQuery({ tenantId });
  const { data: escalationPreview, isLoading: escalationPreviewLoading, refetch: refetchEscalationPreview } = trpc.tasks.previewEscalations.useQuery(undefined, { enabled: !!localUser });
  const sendEscalationEmail = trpc.tasks.sendEscalationPreviewEmail.useMutation({
    onSuccess: ({ count }) => toast.success(`Preview email sent — ${count} task${count !== 1 ? "s" : ""} listed`),
    onError: (err) => toast.error(err.message ?? "Failed to send preview email"),
  });
  const { data: products, refetch: refetchProducts } = trpc.productConfig.list.useQuery({ tenantId });
  const { data: fees, refetch: refetchFees } = trpc.feeConfig.list.useQuery({ tenantId });

  const [brandingForm, setBrandingForm] = useState({ primaryColor: "", secondaryColor: "", logoUrl: "" });
  const [settingsForm, setSettingsForm] = useState({ emailFromName: "", emailFromAddress: "", borrowerPortalEnabled: false, investorPortalEnabled: false });
  const [pdfBrandForm, setPdfBrandForm] = useState({ lenderName: "", nmlsNumber: "", disclaimerText: "" });
  const [disputeLetterForm, setDisputeLetterForm] = useState({ bureauAddress: "", opening: "", closing: "" });
  // Sprint 83: Intake Form Branding state
          {/* Preview: style={{ backgroundColor: intakeFormBrandForm.brandColor }} */}
  const [intakeFormBrandForm, setIntakeFormBrandForm] = useState({ brandColor: "#1e3a5f", logoUrl: "", intakeDiffThreshold: 0 });
  // Sprint 93: Phone frame dark/light toggle
  // Sprint 97: persist preview dark mode preference in localStorage
  const PREVIEW_DARK_KEY = 'intake-preview-dark';
  const [previewDark, setPreviewDark] = useState<boolean>(
    () => localStorage.getItem(PREVIEW_DARK_KEY) === 'true'
  );
  // Sprint 97: persist toggle to localStorage on change
  const togglePreviewDark = () => setPreviewDark(d => {
    const next = !d;
    localStorage.setItem(PREVIEW_DARK_KEY, String(next));
    return next;
  });
  const [intakeFormLogoFile, setIntakeFormLogoFile] = useState<File | null>(null);
  // Sync pdfBrandForm from settings when loaded
  useEffect(() => {
    if (settings) {
      setPdfBrandForm({
        lenderName: settings.pdfLenderName ?? "",
        nmlsNumber: settings.pdfNmlsNumber ?? "",
        disclaimerText: settings.pdfDisclaimerText ?? "",
      });
    }
  }, [settings?.pdfLenderName, settings?.pdfNmlsNumber, settings?.pdfDisclaimerText]);
  // Sync disputeLetterForm from settings when loaded
  useEffect(() => {
    if (settings) {
      const s = settings as any;
      setDisputeLetterForm({
        bureauAddress: s.disputeLetterBureauAddress ?? "",
        opening: s.disputeLetterOpening ?? "",
        closing: s.disputeLetterClosing ?? "",
      });
    }
  }, [(settings as any)?.disputeLetterBureauAddress, (settings as any)?.disputeLetterOpening, (settings as any)?.disputeLetterClosing]);
  // Sprint 83: Sync intakeFormBrandForm from settings
  useEffect(() => {
    if (settings) {
      const s = settings as any;
      setIntakeFormBrandForm({
        brandColor: s.intakeFormBrandColor ?? "#1e3a5f",
        logoUrl: s.intakeFormLogoUrl ?? "",
        intakeDiffThreshold: s.intakeDiffThreshold ?? 0,
      });
    }
  }, [(settings as any)?.intakeFormBrandColor, (settings as any)?.intakeFormLogoUrl, (settings as any)?.intakeDiffThreshold]);
  const [newFee, setNewFee] = useState({ feeType: "origination", name: "", amount: "", isPercentage: false });
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);
  // Custom loan products
  const { data: customProducts, refetch: refetchCustomProducts } = trpc.loanProducts.list.useQuery({ tenantId });
  const { data: usageStats } = trpc.loanProducts.usageStats.useQuery({ tenantId });
  // Template dialog state
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateProductCode, setTemplateProductCode] = useState("");
  const [templateProductName, setTemplateProductName] = useState("");
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("appraisal");
  const [newDocRequired, setNewDocRequired] = useState(true);
  const [newCondTitle, setNewCondTitle] = useState("");
  const [newCondType, setNewCondType] = useState<"ptd"|"ptc"|"ptp">("ptd");
  const [newCondPriority, setNewCondPriority] = useState<"low"|"medium"|"high">("medium");
  const { data: templateDocs, refetch: refetchTemplateDocs } = trpc.productTemplates.listDocs.useQuery(
    { tenantId, productCode: templateProductCode },
    { enabled: !!templateProductCode }
  );
  const { data: templateConds, refetch: refetchTemplateConds } = trpc.productTemplates.listConditions.useQuery(
    { tenantId, productCode: templateProductCode },
    { enabled: !!templateProductCode }
  );
  const createTemplateDoc = trpc.productTemplates.createDoc.useMutation({
    onSuccess: () => { toast.success("Document template added"); setNewDocName(""); refetchTemplateDocs(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteTemplateDoc = trpc.productTemplates.deleteDoc.useMutation({
    onSuccess: () => refetchTemplateDocs(),
    onError: (e) => toast.error(e.message),
  });
  const createTemplateCond = trpc.productTemplates.createCondition.useMutation({
    onSuccess: () => { toast.success("Condition template added"); setNewCondTitle(""); refetchTemplateConds(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteTemplateCond = trpc.productTemplates.deleteCondition.useMutation({
    onSuccess: () => refetchTemplateConds(),
    onError: (e) => toast.error(e.message),
  });
  const reorderDocs = trpc.productTemplates.reorderDocs.useMutation({
    onError: (e) => toast.error(e.message),
  });
  const reorderConditions = trpc.productTemplates.reorderConditions.useMutation({
    onError: (e) => toast.error(e.message),
  });
  // CSV import state
  const [showDocImport, setShowDocImport] = useState(false);
  const [showCondImport, setShowCondImport] = useState(false);
  const [csvDocText, setCsvDocText] = useState("");
  const [csvCondText, setCsvCondText] = useState("");
  const bulkImportDocs = trpc.productTemplates.bulkImportDocs.useMutation({
    onSuccess: (r) => { toast.success(`Imported ${r.count} document template${r.count !== 1 ? "s" : ""}`); setCsvDocText(""); setShowDocImport(false); refetchTemplateDocs(); },
    onError: (e) => toast.error(e.message),
  });
  const bulkImportConditions = trpc.productTemplates.bulkImportConditions.useMutation({
    onSuccess: (r) => { toast.success(`Imported ${r.count} condition template${r.count !== 1 ? "s" : ""}`); setCsvCondText(""); setShowCondImport(false); refetchTemplateConds(); },
    onError: (e) => toast.error(e.message),
  });
  // Copy-from state
  const [copyFromCode, setCopyFromCode] = useState("");
  const copyFrom = trpc.productTemplates.copyFrom.useMutation({
    onSuccess: (r) => { toast.success(`Copied ${r.docsCopied} docs and ${r.condsCopied} conditions`); setCopyFromCode(""); refetchTemplateDocs(); refetchTemplateConds(); },
    onError: (e) => toast.error(e.message),
  });
  // Local optimistic order state for drag-and-drop
  const [localDocOrder, setLocalDocOrder] = useState<number[]>([]);
  const [localCondOrder, setLocalCondOrder] = useState<number[]>([]);
  useEffect(() => { setLocalDocOrder((templateDocs ?? []).map(d => d.id)); }, [templateDocs]);
  useEffect(() => { setLocalCondOrder((templateConds ?? []).map(c => c.id)); }, [templateConds]);
  const dndSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  function handleDocDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = localDocOrder.indexOf(Number(active.id));
    const newIndex = localDocOrder.indexOf(Number(over.id));
    const newOrder = arrayMove(localDocOrder, oldIndex, newIndex);
    setLocalDocOrder(newOrder);
    reorderDocs.mutate({ tenantId, orderedIds: newOrder });
  }
  function handleCondDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = localCondOrder.indexOf(Number(active.id));
    const newIndex = localCondOrder.indexOf(Number(over.id));
    const newOrder = arrayMove(localCondOrder, oldIndex, newIndex);
    setLocalCondOrder(newOrder);
    reorderConditions.mutate({ tenantId, orderedIds: newOrder });
  }
  // Per-product eligibility rule dialog state
  const [eligRuleDialogOpen, setEligRuleDialogOpen] = useState(false);
  const [eligRuleProductCode, setEligRuleProductCode] = useState("");
  const [eligRuleProductName, setEligRuleProductName] = useState("");
  const { data: currentEligRule, refetch: refetchEligRule } = trpc.productEligibility.get.useQuery(
    { tenantId, productCode: eligRuleProductCode },
    { enabled: !!eligRuleProductCode }
  );
  const { data: allEligRules } = trpc.productEligibility.listAll.useQuery({ tenantId });
  const [eligRuleForm, setEligRuleForm] = useState({ maxLtv: "", minCreditScore: "", minLoanAmount: "", maxLoanAmount: "", minDscr: "", minTermMonths: "", maxTermMonths: "", requireAppraisal: false, requireTitleInsurance: false, requireHazardInsurance: false });
  const eligRuleInitialised = useRef<string>("" );
  useEffect(() => {
    if (eligRuleProductCode && eligRuleInitialised.current !== eligRuleProductCode) {
      eligRuleInitialised.current = eligRuleProductCode;
      if (currentEligRule) {
        setEligRuleForm({
          maxLtv: currentEligRule.maxLtv != null ? String(currentEligRule.maxLtv) : "",
          minCreditScore: currentEligRule.minCreditScore != null ? String(currentEligRule.minCreditScore) : "",
          minLoanAmount: currentEligRule.minLoanAmount != null ? String(currentEligRule.minLoanAmount) : "",
          maxLoanAmount: currentEligRule.maxLoanAmount != null ? String(currentEligRule.maxLoanAmount) : "",
          minDscr: currentEligRule.minDscr != null ? String(currentEligRule.minDscr) : "",
          minTermMonths: currentEligRule.minTermMonths != null ? String(currentEligRule.minTermMonths) : "",
          maxTermMonths: currentEligRule.maxTermMonths != null ? String(currentEligRule.maxTermMonths) : "",
          requireAppraisal: currentEligRule.requireAppraisal ?? false,
          requireTitleInsurance: currentEligRule.requireTitleInsurance ?? false,
          requireHazardInsurance: currentEligRule.requireHazardInsurance ?? false,
        });
      } else {
        setEligRuleForm({ maxLtv: "", minCreditScore: "", minLoanAmount: "", maxLoanAmount: "", minDscr: "", minTermMonths: "", maxTermMonths: "", requireAppraisal: false, requireTitleInsurance: false, requireHazardInsurance: false });
      }
    }
  }, [currentEligRule, eligRuleProductCode]);
  const upsertEligRule = trpc.productEligibility.upsert.useMutation({
    onSuccess: () => { toast.success("Eligibility rules saved"); setEligRuleDialogOpen(false); eligRuleInitialised.current = ""; refetchEligRule(); },
    onError: (e) => toast.error(e.message),
  });
  // Fee defaults dialog state
  const [feeDefaultsDialogOpen, setFeeDefaultsDialogOpen] = useState(false);
  const [feeDefaultsProductCode, setFeeDefaultsProductCode] = useState("");
  const [feeDefaultsProductName, setFeeDefaultsProductName] = useState("");
  const { data: productFeeDefaultsList, refetch: refetchProductFeeDefaults } = trpc.productFeeDefaults.list.useQuery(
    { productCode: feeDefaultsProductCode },
    { enabled: !!feeDefaultsProductCode }
  );
  const blankFeeDefault = { feeName: "", feeType: "percent" as "percent" | "flat", feeValue: "", feeCategory: "other" as "origination" | "processing" | "doc_prep" | "underwriting" | "appraisal" | "title" | "other", isRequired: true, notes: "" };
  const [newFeeDefault, setNewFeeDefault] = useState(blankFeeDefault);
  const createFeeDefault = trpc.productFeeDefaults.create.useMutation({
    onSuccess: () => { toast.success("Fee default added"); setNewFeeDefault(blankFeeDefault); refetchProductFeeDefaults(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteFeeDefault = trpc.productFeeDefaults.delete.useMutation({
    onSuccess: () => refetchProductFeeDefaults(),
    onError: (e) => toast.error(e.message),
  });
  const updateFeeDefault = trpc.productFeeDefaults.update.useMutation({
    onSuccess: () => { toast.success("Fee default updated"); setEditingFeeId(null); refetchProductFeeDefaults(); },
    onError: (e) => toast.error(e.message),
  });
  const reorderFeeDefaults = trpc.productFeeDefaults.reorder.useMutation({
    onSuccess: () => refetchProductFeeDefaults(),
    onError: (e) => toast.error(e.message),
  });
  const bulkImportFeeDefaults = trpc.productFeeDefaults.bulkImport.useMutation({
    onSuccess: (r) => { toast.success(`${r.count} fee default${r.count !== 1 ? 's' : ''} imported`); setCsvFeeText(""); setCsvFeeImportOpen(false); refetchProductFeeDefaults(); },
    onError: (e) => toast.error(e.message),
  });
  const copyFeeDefaultsFrom = trpc.productFeeDefaults.copyFrom.useMutation({
    onSuccess: (r) => { toast.success(`${r.count} fee default${r.count !== 1 ? 's' : ''} copied`); setFeesCopyFromCode(""); refetchProductFeeDefaults(); },
    onError: (e) => toast.error(e.message),
  });
  const exportFeeDefaultsCsv = trpc.productFeeDefaults.exportCsv.useQuery(
    { productCode: feeDefaultsProductCode },
    { enabled: false }
  );
  const [csvFeeText, setCsvFeeText] = useState("");
  const [csvFeeImportOpen, setCsvFeeImportOpen] = useState(false);
  const [feesCopyFromCode, setFeesCopyFromCode] = useState("");
  const [editingFeeId, setEditingFeeId] = useState<number | null>(null);
  const [editingFeeData, setEditingFeeData] = useState<{ feeName: string; feeType: "percent" | "flat"; feeValue: string; feeCategory: "origination" | "processing" | "doc_prep" | "underwriting" | "appraisal" | "title" | "other"; isRequired: boolean; notes: string } | null>(null);
  const [previewLoanAmount, setPreviewLoanAmount] = useState("500000");
  // Draw schedule template dialog state
  const [drawScheduleDialogOpen, setDrawScheduleDialogOpen] = useState(false);
  const [drawScheduleProductId, setDrawScheduleProductId] = useState<number | null>(null);
  const [drawScheduleProductName, setDrawScheduleProductName] = useState("");
  const [drawScheduleRows, setDrawScheduleRows] = useState<{ drawNumber: number; label: string; percentageOfBudget: string; notes: string }[]>([]);
  const { data: existingScheduleTemplates, refetch: refetchScheduleTemplates } = trpc.draws.listScheduleTemplates.useQuery(
    { loanProductId: drawScheduleProductId! },
    { enabled: !!drawScheduleProductId }
  );
  useEffect(() => {
    if (existingScheduleTemplates) {
      setDrawScheduleRows(existingScheduleTemplates.map(t => ({
        drawNumber: t.drawNumber,
        label: t.label ?? "",
        percentageOfBudget: t.percentageOfBudget ?? "",
        notes: t.notes ?? "",
      })));
    } else if (drawScheduleProductId && drawScheduleDialogOpen) {
      setDrawScheduleRows([{ drawNumber: 1, label: "", percentageOfBudget: "", notes: "" }]);
    }
  }, [existingScheduleTemplates, drawScheduleProductId, drawScheduleDialogOpen]);
  const saveScheduleTemplates = trpc.draws.saveScheduleTemplates.useMutation({
    onSuccess: () => { toast.success("Draw schedule saved"); setDrawScheduleDialogOpen(false); refetchScheduleTemplates(); },
    onError: (e) => toast.error(e.message),
  });
  const blankProduct = { name: "", code: "", category: "other", description: "", isEnabled: true, defaultRate: "", minRate: "", maxRate: "", defaultTermMonths: "", minTermMonths: "", maxTermMonths: "", maxLtv: "", minLoanAmount: "", maxLoanAmount: "", paymentType: "interest_only", originationFeeDefault: "", notes: "", sortOrder: 0 };
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<null | { id: number; name: string; code: string; category: string; description: string; isEnabled: boolean; defaultRate: string; minRate: string; maxRate: string; defaultTermMonths: string; minTermMonths: string; maxTermMonths: string; maxLtv: string; minLoanAmount: string; maxLoanAmount: string; paymentType: string; originationFeeDefault: string; notes: string; sortOrder: number; }>(null);
  const [productForm, setProductForm] = useState(blankProduct);

  // Eligibility rules form state
  const [eligForm, setEligForm] = useState({
    eligMaxLtv: "",
    eligMinCreditScore: "",
    eligMaxLoanAmount: "",
    eligMinLoanAmount: "",
    eligMinDscr: "",
    eligApprovedStates: [] as string[],
    eligApprovedPropertyTypes: [] as string[],
    eligMinTermMonths: "",
    eligMaxTermMonths: "",
    eligMaxExposurePerBorrower: "",
    eligRequireAppraisal: true,
    eligRequireTitleInsurance: true,
    eligRequireHazardInsurance: true,
  });
  const [newState, setNewState] = useState("");
  const [newPropType, setNewPropType] = useState("");
  // Construction Draw Settings form
  const [drawSettingsForm, setDrawSettingsForm] = useState({
    drawAgingThresholdDays: "5",
    drawBudgetVarianceThreshold: "90",
  });
  const [esignForm, setEsignForm] = useState({ esignOverdueDays: "7", esignAutoReminderEnabled: false, esignAutoReminderHour: 9, esignMinReminderIntervalHours: 24, esignEscalationEnabled: false, esignEscalationAfterReminders: 3, esignEscalationSubject: "", esignEscalationBody: "" });
  const esignFormInitialised = useRef(false);
  const drawSettingsInitialised = useRef(false);
  const [feeAlertForm, setFeeAlertForm] = useState({ feePendingAlertDays: "30", feePendingAlertEnabled: true });
  const [slaForm, setSlaForm] = useState({ overdueThresholdDays: "1", maturityAlertDays: "30", modificationExpiryDays: "30", modExpiryRateChange: "30", modExpiryTermExtension: "30", modExpiryPrincipalAdj: "30", modExpiryForbearance: "14", modExpiryOther: "30", capitalCallLeadTimeDays: "2", ptpOverdueAlertThreshold: "3", syndicationReminderDays: "5", paymentRequestSlaDays: "3", accessRequestSlaDays: "3", escalationCheckHour: "8", taskReminderHours: "24", screeningTaskReminderHours: "0", taskEscalationOverdueDays: "2", scheduleEscalationDigest: "off", hmdaCompletenessGoal: "95", hmdaFilingDeadline: "" });
  const [supportSlaForm, setSupportSlaForm] = useState({ slaWarnHours: "24", slaEscalateHours: "72", supportAutoCloseDays: "7" });
  const supportSlaFormInitialised = useRef(false);
  const slaFormInitialised = useRef(false);
  const [feeReminderTemplateForm, setFeeReminderTemplateForm] = useState({
    feeReminderEnabled: false,
    feeReminderDays: "7",
    feeReminderIntervalDays: "7",
    feeReminderEmailSubject: "Reminder: Outstanding Fees \u2014 Loan {{loanNumber}}",
    feeReminderEmailBody: "",
  });
  const feeReminderTemplateInitialised = useRef(false);
  const feeAlertFormInitialised = useRef(false);
  const [showFeeReminderPreview, setShowFeeReminderPreview] = useState(false);

  // Populate eligibility form when settings load
  const eligFormInitialised = useRef(false);
  useEffect(() => {
    if (settings && !eligFormInitialised.current) {
      eligFormInitialised.current = true;
      setEligForm({
        eligMaxLtv: settings.eligMaxLtv != null ? String(settings.eligMaxLtv) : "",
        eligMinCreditScore: settings.eligMinCreditScore != null ? String(settings.eligMinCreditScore) : "",
        eligMaxLoanAmount: settings.eligMaxLoanAmount != null ? String(settings.eligMaxLoanAmount) : "",
        eligMinLoanAmount: settings.eligMinLoanAmount != null ? String(settings.eligMinLoanAmount) : "",
        eligMinDscr: settings.eligMinDscr != null ? String(settings.eligMinDscr) : "",
        eligApprovedStates: (settings.eligApprovedStates as string[] | null) ?? [],
        eligApprovedPropertyTypes: (settings.eligApprovedPropertyTypes as string[] | null) ?? [],
        eligMinTermMonths: settings.eligMinTermMonths != null ? String(settings.eligMinTermMonths) : "",
        eligMaxTermMonths: settings.eligMaxTermMonths != null ? String(settings.eligMaxTermMonths) : "",
        eligMaxExposurePerBorrower: settings.eligMaxExposurePerBorrower != null ? String(settings.eligMaxExposurePerBorrower) : "",
        eligRequireAppraisal: settings.eligRequireAppraisal ?? true,
        eligRequireTitleInsurance: settings.eligRequireTitleInsurance ?? true,
        eligRequireHazardInsurance: settings.eligRequireHazardInsurance ?? true,
      });
    }
    if (settings && !drawSettingsInitialised.current) {
      drawSettingsInitialised.current = true;
      setDrawSettingsForm({
        drawAgingThresholdDays: settings.drawAgingThresholdDays != null ? String(settings.drawAgingThresholdDays) : "5",
        drawBudgetVarianceThreshold: settings.drawBudgetVarianceThreshold != null ? String(settings.drawBudgetVarianceThreshold) : "90",
      });
    }
    if (settings && !feeAlertFormInitialised.current) {
      feeAlertFormInitialised.current = true;
      setFeeAlertForm({
        feePendingAlertDays: settings.feePendingAlertDays != null ? String(settings.feePendingAlertDays) : "30",
        feePendingAlertEnabled: settings.feePendingAlertEnabled ?? true,
      });
    }
    if (settings && !supportSlaFormInitialised.current) {
      supportSlaFormInitialised.current = true;
      setSupportSlaForm({
        slaWarnHours: (settings as any).slaWarnHours != null ? String((settings as any).slaWarnHours) : "24",
        slaEscalateHours: (settings as any).slaEscalateHours != null ? String((settings as any).slaEscalateHours) : "72",
        supportAutoCloseDays: (settings as any).supportAutoCloseDays != null ? String((settings as any).supportAutoCloseDays) : "7",
      });
    }
    if (settings && !slaFormInitialised.current) {
      slaFormInitialised.current = true;
      setSlaForm({
        overdueThresholdDays: settings.overdueThresholdDays != null ? String(settings.overdueThresholdDays) : "1",
        paymentRequestSlaDays: (settings as any).paymentRequestSlaDays != null ? String((settings as any).paymentRequestSlaDays) : "3",
        capitalCallLeadTimeDays: (settings as any).capitalCallDeadlineReminderDays != null ? String((settings as any).capitalCallDeadlineReminderDays) : "2",
        ptpOverdueAlertThreshold: (settings as any).ptpOverdueAlertThreshold != null ? String((settings as any).ptpOverdueAlertThreshold) : "3",
        maturityAlertDays: settings.maturityAlertDays != null ? String(settings.maturityAlertDays) : "30",
        modificationExpiryDays: settings.modificationExpiryDays != null ? String(settings.modificationExpiryDays) : "30",
        modExpiryRateChange: (settings as any).modExpiryRateChange != null ? String((settings as any).modExpiryRateChange) : "30",
        modExpiryTermExtension: (settings as any).modExpiryTermExtension != null ? String((settings as any).modExpiryTermExtension) : "30",
        modExpiryPrincipalAdj: (settings as any).modExpiryPrincipalAdj != null ? String((settings as any).modExpiryPrincipalAdj) : "30",
        modExpiryForbearance: (settings as any).modExpiryForbearance != null ? String((settings as any).modExpiryForbearance) : "14",
        modExpiryOther: (settings as any).modExpiryOther != null ? String((settings as any).modExpiryOther) : "30",
        syndicationReminderDays: (settings as any).syndicationReminderDays != null ? String((settings as any).syndicationReminderDays) : "5",
        taskReminderHours: (settings as any).taskReminderHours != null ? String((settings as any).taskReminderHours) : "24",
        screeningTaskReminderHours: (settings as any).screeningTaskReminderHours != null ? String((settings as any).screeningTaskReminderHours) : "0",
        taskEscalationOverdueDays: (settings as any).taskEscalationOverdueDays != null ? String((settings as any).taskEscalationOverdueDays) : "2",
        scheduleEscalationDigest: (settings as any).scheduleEscalationDigest ?? "off",
        hmdaCompletenessGoal: (settings as any).hmdaCompletenessGoal != null ? String((settings as any).hmdaCompletenessGoal) : "95",
        hmdaFilingDeadline: (settings as any).hmdaFilingDeadline ?? "",
        accessRequestSlaDays: (settings as any).accessRequestSlaDays != null ? String((settings as any).accessRequestSlaDays) : "3",
        escalationCheckHour: (settings as any).escalationCheckHour != null ? String((settings as any).escalationCheckHour) : "8",
      });
    }
    if (settings && !feeReminderTemplateInitialised.current) {
      feeReminderTemplateInitialised.current = true;
      setFeeReminderTemplateForm({
        feeReminderEnabled: settings.feeReminderEnabled ?? false,
        feeReminderDays: settings.feeReminderDays != null ? String(settings.feeReminderDays) : "7",
        feeReminderIntervalDays: (settings as any).feeReminderIntervalDays != null ? String((settings as any).feeReminderIntervalDays) : "7",
        feeReminderEmailSubject: (settings as any).feeReminderEmailSubject ?? "Reminder: Outstanding Fees \u2014 Loan {{loanNumber}}",
        feeReminderEmailBody: (settings as any).feeReminderEmailBody ?? "",
      });
    }
    if (settings && !esignFormInitialised.current) {
      esignFormInitialised.current = true;
      setEsignForm({
        esignOverdueDays: settings.esignOverdueDays != null ? String(settings.esignOverdueDays) : "7",
        esignAutoReminderEnabled: settings.esignAutoReminderEnabled ?? false,
        esignAutoReminderHour: settings.esignAutoReminderHour ?? 9,
        esignMinReminderIntervalHours: settings.esignMinReminderIntervalHours ?? 24,
        esignEscalationEnabled: settings.esignEscalationEnabled ?? false,
        esignEscalationAfterReminders: settings.esignEscalationAfterReminders ?? 3,
        esignEscalationSubject: settings.esignEscalationSubject ?? "",
        esignEscalationBody: settings.esignEscalationBody ?? "",
      });
    }
  }, [settings]);

  const utils = trpc.useUtils();

  const completeOnboarding = trpc.onboarding.complete.useMutation();
  const updateTenant = trpc.tenants.update.useMutation({
    onSuccess: () => { toast.success("Branding updated"); refetchTenant(); completeOnboarding.mutate({}); },
    onError: (e) => toast.error(e.message),
  });

  const updateSettings = trpc.tenants.updateSettings.useMutation({
    onSuccess: () => { toast.success("Settings updated"); refetchSettings(); utils.onboarding.getChecklistStatus.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  // UX-53 (Round 5L): Export run history
  const { data: exportRunsData, refetch: refetchExportRuns } = trpc.tenants.listExportRuns.useQuery({ tenantId, limit: 25 });
  const exportRuns = exportRunsData?.runs ?? [];
  // UX-55 (Round 5M): Retry failed export
  const [retryingRunId, setRetryingRunId] = React.useState<number | null>(null);
  const handleRetryExport = React.useCallback((run: typeof exportRuns[0]) => {
    // Build the SSE URL with the same filter snapshot and trigger download
    const params = new URLSearchParams();
    if (run.filterEntityType) params.set("entityType", run.filterEntityType);
    if (run.filterAction) params.set("action", run.filterAction);
    if (run.filterSearch) params.set("search", run.filterSearch);
    const sseUrl = `/api/audit-log-export-progress?${params.toString()}`;
    setRetryingRunId(run.id);
    toast.info("Retrying export…");
    const es = new EventSource(sseUrl);
    es.addEventListener("done", (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      if (data.csv) {
        const blob = new Blob([atob(data.csv)], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `audit-log-retry-${run.id}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Retry complete — ${data.rowCount?.toLocaleString() ?? "?"} rows exported`);
      }
      es.close();
      setRetryingRunId(null);
      refetchExportRuns();
    });
    es.addEventListener("error", () => {
      toast.error("Retry failed — please try again");
      es.close();
      setRetryingRunId(null);
    });
  }, [refetchExportRuns]);
  // Sprint 83: upload intake form logoo
  const uploadIntakeFormLogo = trpc.tenants.uploadIntakeFormLogo.useMutation({
    onSuccess: (data) => {
      setIntakeFormBrandForm(f => ({ ...f, logoUrl: data.logoUrl }));
      updateSettings.mutate({ tenantId, intakeFormLogoUrl: data.logoUrl });
      toast.success("Logo uploaded");
    },
    onError: (e) => toast.error(e.message),
  });
  const handleIntakeFormLogoUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = (ev.target?.result as string).split(",")[1];
      uploadIntakeFormLogo.mutate({ tenantId, base64, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };
  const updateProduct = trpc.productConfig.update.useMutation({
    onSuccess: () => { toast.success("Product config updated"); refetchProducts(); },
    onError: (e) => toast.error(e.message),
  });

  const createLoanProduct = trpc.loanProducts.create.useMutation({
    onSuccess: () => { toast.success("Product created"); setProductDialogOpen(false); setProductForm(blankProduct); refetchCustomProducts(); },
    onError: (e) => toast.error(e.message),
  });
  const updateLoanProduct = trpc.loanProducts.update.useMutation({
    onSuccess: () => { toast.success("Product updated"); setProductDialogOpen(false); setEditingProduct(null); refetchCustomProducts(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteLoanProduct = trpc.loanProducts.delete.useMutation({
    onSuccess: () => { toast.success("Product deleted"); refetchCustomProducts(); },
    onError: (e) => toast.error(e.message),
  });
  const toggleLoanProduct = trpc.loanProducts.update.useMutation({
    onSuccess: () => refetchCustomProducts(),
    onError: (e) => toast.error(e.message),
  });
  const createFee = trpc.feeConfig.create.useMutation({
    onSuccess: () => { toast.success("Fee created"); setFeeDialogOpen(false); refetchFees(); setNewFee({ feeType: "origination", name: "", amount: "", isPercentage: false }); },
    onError: (e) => toast.error(e.message),
  });

  const deleteFee = trpc.feeConfig.delete.useMutation({
    onSuccess: () => { toast.success("Fee deleted"); refetchFees(); },
    onError: (e) => toast.error(e.message),
  });

  const saveBranding = () => {
    updateTenant.mutate({ id: tenantId, ...brandingForm });
  };

  const saveSettings = () => {
    updateSettings.mutate({ tenantId, ...settingsForm });
  };

  const saveEligibilityRules = () => {
    updateSettings.mutate({
      tenantId,
      eligMaxLtv: eligForm.eligMaxLtv !== "" ? Number(eligForm.eligMaxLtv) : null,
      eligMinCreditScore: eligForm.eligMinCreditScore !== "" ? Number(eligForm.eligMinCreditScore) : null,
      eligMaxLoanAmount: eligForm.eligMaxLoanAmount !== "" ? Number(eligForm.eligMaxLoanAmount) : null,
      eligMinLoanAmount: eligForm.eligMinLoanAmount !== "" ? Number(eligForm.eligMinLoanAmount) : null,
      eligMinDscr: eligForm.eligMinDscr !== "" ? Number(eligForm.eligMinDscr) : null,
      eligApprovedStates: eligForm.eligApprovedStates,
      eligApprovedPropertyTypes: eligForm.eligApprovedPropertyTypes,
      eligMinTermMonths: eligForm.eligMinTermMonths !== "" ? Number(eligForm.eligMinTermMonths) : null,
      eligMaxTermMonths: eligForm.eligMaxTermMonths !== "" ? Number(eligForm.eligMaxTermMonths) : null,
      eligMaxExposurePerBorrower: eligForm.eligMaxExposurePerBorrower !== "" ? Number(eligForm.eligMaxExposurePerBorrower) : null,
      eligRequireAppraisal: eligForm.eligRequireAppraisal,
      eligRequireTitleInsurance: eligForm.eligRequireTitleInsurance,
      eligRequireHazardInsurance: eligForm.eligRequireHazardInsurance,
    });
  };

  const saveDrawSettings = () => {
    updateSettings.mutate({
      tenantId,
      drawAgingThresholdDays: drawSettingsForm.drawAgingThresholdDays !== "" ? Number(drawSettingsForm.drawAgingThresholdDays) : undefined,
      drawBudgetVarianceThreshold: drawSettingsForm.drawBudgetVarianceThreshold !== "" ? Number(drawSettingsForm.drawBudgetVarianceThreshold) : undefined,
    });
  };
  const saveFeeAlertSettings = () => {
    updateSettings.mutate({
      tenantId,
      feePendingAlertDays: feeAlertForm.feePendingAlertDays !== "" ? Number(feeAlertForm.feePendingAlertDays) : undefined,
      feePendingAlertEnabled: feeAlertForm.feePendingAlertEnabled,
    });
  };
  const saveMaturitySettings = () => {
    updateSettings.mutate({
      tenantId,
      maturityAlertDays: slaForm.maturityAlertDays !== "" ? Number(slaForm.maturityAlertDays) : undefined,
    });
  };
  const saveSlaSettings = () => {
    updateSettings.mutate({
      tenantId,
      overdueThresholdDays: slaForm.overdueThresholdDays !== "" ? Number(slaForm.overdueThresholdDays) : undefined,
      paymentRequestSlaDays: slaForm.paymentRequestSlaDays !== "" ? Number(slaForm.paymentRequestSlaDays) : undefined,
      capitalCallDeadlineReminderDays: slaForm.capitalCallLeadTimeDays !== "" ? Number(slaForm.capitalCallLeadTimeDays) : undefined,
      ptpOverdueAlertThreshold: slaForm.ptpOverdueAlertThreshold !== "" ? Number(slaForm.ptpOverdueAlertThreshold) : undefined,
      taskReminderHours: slaForm.taskReminderHours !== "" ? Number(slaForm.taskReminderHours) : undefined,
      screeningTaskReminderHours: slaForm.screeningTaskReminderHours !== "" ? Number(slaForm.screeningTaskReminderHours) : undefined,
      taskEscalationOverdueDays: slaForm.taskEscalationOverdueDays !== "" ? Number(slaForm.taskEscalationOverdueDays) : undefined,
      scheduleEscalationDigest: slaForm.scheduleEscalationDigest as "daily" | "weekly" | "off",
      hmdaCompletenessGoal: slaForm.hmdaCompletenessGoal !== "" ? Number(slaForm.hmdaCompletenessGoal) : undefined,
      hmdaFilingDeadline: slaForm.hmdaFilingDeadline || undefined,
      accessRequestSlaDays: slaForm.accessRequestSlaDays !== "" ? Number(slaForm.accessRequestSlaDays) : undefined,
      escalationCheckHour: (slaForm as any).escalationCheckHour !== "" ? Number((slaForm as any).escalationCheckHour) : undefined,
    });
  };
  const saveModificationExpirySettings = () => {
    updateSettings.mutate({
      tenantId,
      modificationExpiryDays: slaForm.modificationExpiryDays !== "" ? Number(slaForm.modificationExpiryDays) : undefined,
      modExpiryRateChange: slaForm.modExpiryRateChange !== "" ? Number(slaForm.modExpiryRateChange) : undefined,
      modExpiryTermExtension: slaForm.modExpiryTermExtension !== "" ? Number(slaForm.modExpiryTermExtension) : undefined,
      modExpiryPrincipalAdj: slaForm.modExpiryPrincipalAdj !== "" ? Number(slaForm.modExpiryPrincipalAdj) : undefined,
      modExpiryForbearance: slaForm.modExpiryForbearance !== "" ? Number(slaForm.modExpiryForbearance) : undefined,
      modExpiryOther: slaForm.modExpiryOther !== "" ? Number(slaForm.modExpiryOther) : undefined,
    });
  };
  const saveSupportSlaSettings = () => {
    updateSettings.mutate({
      tenantId,
      ...({ slaWarnHours: supportSlaForm.slaWarnHours !== "" ? Number(supportSlaForm.slaWarnHours) : undefined } as any),
      ...({ slaEscalateHours: supportSlaForm.slaEscalateHours !== "" ? Number(supportSlaForm.slaEscalateHours) : undefined } as any),
      ...({ supportAutoCloseDays: supportSlaForm.supportAutoCloseDays !== "" ? Number(supportSlaForm.supportAutoCloseDays) : undefined } as any),
    });
  };
  const saveSyndicationReminderSettings = () => {
    updateSettings.mutate({
      tenantId,
      ...(({ syndicationReminderDays: slaForm.syndicationReminderDays !== "" ? Number(slaForm.syndicationReminderDays) : undefined }) as any),
    });
  };
  const saveFeeReminderTemplate = () => {
    updateSettings.mutate({
      tenantId,
      feeReminderEnabled: feeReminderTemplateForm.feeReminderEnabled,
      feeReminderDays: feeReminderTemplateForm.feeReminderDays !== "" ? Number(feeReminderTemplateForm.feeReminderDays) : undefined,
      feeReminderIntervalDays: feeReminderTemplateForm.feeReminderIntervalDays !== "" ? Number(feeReminderTemplateForm.feeReminderIntervalDays) : undefined,
      ...({
        feeReminderEmailSubject: feeReminderTemplateForm.feeReminderEmailSubject || null,
        feeReminderEmailBody: feeReminderTemplateForm.feeReminderEmailBody || null,
      } as any),
    });
  };
  const saveEsignSettings = () => {
    updateSettings.mutate({
      tenantId,
      esignOverdueDays: esignForm.esignOverdueDays !== "" ? Number(esignForm.esignOverdueDays) : undefined,
      esignAutoReminderEnabled: esignForm.esignAutoReminderEnabled,
      esignAutoReminderHour: esignForm.esignAutoReminderHour,
      esignMinReminderIntervalHours: esignForm.esignMinReminderIntervalHours,
      esignEscalationEnabled: esignForm.esignEscalationEnabled,
      esignEscalationAfterReminders: esignForm.esignEscalationAfterReminders,
      esignEscalationSubject: esignForm.esignEscalationSubject || null,
      esignEscalationBody: esignForm.esignEscalationBody || null,
    });
  };
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Tenant Configuration</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground text-sm mt-0.5">
          Configure branding, products, fees, and settings for{" "}
          <span className="font-medium text-foreground">{tenant?.name ?? "your organization"}</span>
        </p>
      </div>

      <PlanTab />
      <Tabs defaultValue="branding">
        <TabsList className="grid grid-cols-7 w-full max-w-4xl">
          <TabsTrigger value="branding"><Palette className="w-3.5 h-3.5 mr-1.5" />Branding</TabsTrigger>
          <TabsTrigger value="products"><Package className="w-3.5 h-3.5 mr-1.5" />Products</TabsTrigger>
          <TabsTrigger value="fees"><DollarSign className="w-3.5 h-3.5 mr-1.5" />Fees</TabsTrigger>
          <TabsTrigger value="settings"><Settings className="w-3.5 h-3.5 mr-1.5" />Settings</TabsTrigger>
          <TabsTrigger value="billing"><CreditCard className="w-3.5 h-3.5 mr-1.5" />Billing</TabsTrigger>
          <TabsTrigger value="broker-portal"><Building2 className="w-3.5 h-3.5 mr-1.5" />Broker Portal</TabsTrigger>
          <TabsTrigger value="investor-portal"><TrendingUp className="w-3.5 h-3.5 mr-1.5" />Investor Portal</TabsTrigger>
        </TabsList>

        {/* BRANDING TAB */}
        <TabsContent value="branding" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Organization Branding</CardTitle>
                <CardDescription>Customize your platform appearance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Organization Name</Label>
                  <Input value={tenant?.name ?? ""} disabled className="bg-muted" />
                </div>
                <div className="space-y-1.5">
                  <Label>Subdomain</Label>
                  <div className="flex items-center gap-2">
                    <Input value={tenant?.subdomain ?? ""} disabled className="bg-muted" />
                    <span className="text-sm text-muted-foreground whitespace-nowrap">.mortgageautomator.com</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Logo URL</Label>
                  <Input placeholder="https://your-cdn.com/logo.png"
                    defaultValue={tenant?.logoUrl ?? ""}
                    onChange={(e) => setBrandingForm(f => ({ ...f, logoUrl: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Primary Color</Label>
                    <div className="flex gap-2">
                      <input type="color" className="w-10 h-9 rounded border cursor-pointer"
                        defaultValue={tenant?.primaryColor ?? "#1e3a5f"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))} />
                      <Input placeholder="#1e3a5f" className="font-mono text-sm"
                        defaultValue={tenant?.primaryColor ?? "#1e3a5f"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Secondary Color</Label>
                    <div className="flex gap-2">
                      <input type="color" className="w-10 h-9 rounded border cursor-pointer"
                        defaultValue={tenant?.secondaryColor ?? "#0d9488"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, secondaryColor: e.target.value }))} />
                      <Input placeholder="#0d9488" className="font-mono text-sm"
                        defaultValue={tenant?.secondaryColor ?? "#0d9488"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, secondaryColor: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <Button onClick={saveBranding} disabled={updateTenant.isPending}>
                  {updateTenant.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Branding</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Tenant Details</CardTitle>
                <CardDescription>Current configuration overview</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "Status", value: <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">{tenant?.status ?? "—"}</Badge> },
                  { label: "Country", value: tenant?.country ?? "—" },
                  { label: "Currency", value: tenant?.currency ?? "—" },
                  { label: "Portal Subdomain", value: tenant?.portalSubdomain ?? "Not configured" },
                  { label: "Created", value: tenant?.createdAt ? new Date(tenant.createdAt).toLocaleDateString() : "—" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between py-2 border-b last:border-0">
                    <span className="text-sm text-muted-foreground">{item.label}</span>
                    <span className="text-sm font-medium">{item.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* PRODUCTS TAB */}
        <TabsContent value="products" className="mt-6">
          {/* Built-in product configs */}
          <div className="mb-8">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Built-in Product Types</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(products ?? []).map((product) => {
                const meta = PRODUCT_LABELS[product.productType] ?? { label: product.productType, color: "" };
                return (
                  <Card key={product.id} className="border shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{meta.label}</CardTitle>
                        <div className="flex items-center gap-2">
                          <Badge className={`text-xs ${meta.color}`}>{product.productType}</Badge>
                          <Switch checked={product.isEnabled} onCheckedChange={(v) => updateProduct.mutate({ tenantId, productType: product.productType, isEnabled: v })} />
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1"><Label className="text-xs">Default Rate (%)</Label><Input type="number" step="0.001" className="text-sm h-8" defaultValue={product.defaultRate ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, defaultRate: e.target.value })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Min Rate (%)</Label><Input type="number" step="0.001" className="text-sm h-8" defaultValue={product.minRate ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, minRate: e.target.value })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Max Rate (%)</Label><Input type="number" step="0.001" className="text-sm h-8" defaultValue={product.maxRate ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, maxRate: e.target.value })} /></div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1"><Label className="text-xs">Default Term (mo)</Label><Input type="number" className="text-sm h-8" defaultValue={product.defaultTermMonths ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, defaultTermMonths: Number(e.target.value) })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Min Term (mo)</Label><Input type="number" className="text-sm h-8" defaultValue={product.minTermMonths ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, minTermMonths: Number(e.target.value) })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Max LTV (%)</Label><Input type="number" step="0.01" className="text-sm h-8" defaultValue={product.maxLtv ?? ""} onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, maxLtv: e.target.value })} /></div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Custom loan products */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Custom Loan Products</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{customProducts?.length ?? 0} custom product{(customProducts?.length ?? 0) !== 1 ? "s" : ""} defined</p>
              </div>
              <Button size="sm" onClick={() => { setEditingProduct(null); setProductForm(blankProduct); setProductDialogOpen(true); }}>
                <Plus className="w-4 h-4 mr-2" />New Product
              </Button>
            </div>

            {(customProducts ?? []).length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                  <Package className="w-10 h-10 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">No custom products yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Click "New Product" to define a custom loan product for your tenant.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(customProducts ?? []).map((lp) => (
                  <Card key={lp.id} className={`border shadow-sm ${!lp.isEnabled ? "opacity-60" : ""}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <CardTitle className="text-base truncate">{lp.name}</CardTitle>
                          {!lp.isEnabled && <Badge variant="outline" className="text-xs shrink-0">Disabled</Badge>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit product"
                            onClick={() => {
                              setEditingProduct({ id: lp.id, name: lp.name, code: lp.code, category: lp.category, description: lp.description ?? "", isEnabled: lp.isEnabled, defaultRate: lp.defaultRate ?? "", minRate: lp.minRate ?? "", maxRate: lp.maxRate ?? "", defaultTermMonths: lp.defaultTermMonths != null ? String(lp.defaultTermMonths) : "", minTermMonths: lp.minTermMonths != null ? String(lp.minTermMonths) : "", maxTermMonths: lp.maxTermMonths != null ? String(lp.maxTermMonths) : "", maxLtv: lp.maxLtv ?? "", minLoanAmount: lp.minLoanAmount ?? "", maxLoanAmount: lp.maxLoanAmount ?? "", paymentType: lp.paymentType ?? "interest_only", originationFeeDefault: lp.originationFeeDefault ?? "", notes: lp.notes ?? "", sortOrder: lp.sortOrder ?? 0 });
                              setProductForm({ name: lp.name, code: lp.code, category: lp.category, description: lp.description ?? "", isEnabled: lp.isEnabled, defaultRate: lp.defaultRate ?? "", minRate: lp.minRate ?? "", maxRate: lp.maxRate ?? "", defaultTermMonths: lp.defaultTermMonths != null ? String(lp.defaultTermMonths) : "", minTermMonths: lp.minTermMonths != null ? String(lp.minTermMonths) : "", maxTermMonths: lp.maxTermMonths != null ? String(lp.maxTermMonths) : "", maxLtv: lp.maxLtv ?? "", minLoanAmount: lp.minLoanAmount ?? "", maxLoanAmount: lp.maxLoanAmount ?? "", paymentType: lp.paymentType ?? "interest_only", originationFeeDefault: lp.originationFeeDefault ?? "", notes: lp.notes ?? "", sortOrder: lp.sortOrder ?? 0 });
                              setProductDialogOpen(true);
                            }}
                          ><Pencil className="w-3.5 h-3.5" /></Button>
                          {["construction", "rehab", "fix_and_flip", "bridge_construction"].includes(lp.category) && (
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="Draw schedule template"
                              onClick={() => { setDrawScheduleProductId(lp.id); setDrawScheduleProductName(lp.name); setDrawScheduleDialogOpen(true); }}
                            ><CalendarDays className="w-3.5 h-3.5 text-blue-600" /></Button>
                          )}
                          <Button size="icon" variant="ghost" className="h-7 w-7" title={lp.isEnabled ? "Disable product" : "Enable product"}
                            onClick={() => toggleLoanProduct.mutate({ id: lp.id, tenantId, isEnabled: !lp.isEnabled })}
                          >{lp.isEnabled ? <ToggleRight className="w-4 h-4 text-green-600" /> : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}</Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" title="Delete product"
                            onClick={() => { if (confirm(`Delete product "${lp.name}"?`)) deleteLoanProduct.mutate({ id: lp.id, tenantId }); }}
                          ><Trash2 className="w-3.5 h-3.5" /></Button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="secondary" className="text-xs font-mono">{lp.code}</Badge>
                        <Badge variant="outline" className="text-xs capitalize">{lp.category}</Badge>
                        <Badge variant="outline" className="text-xs">{(lp.paymentType ?? "interest_only").replace("_", " ")}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {lp.description && <p className="text-xs text-muted-foreground mb-2">{lp.description}</p>}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        {lp.defaultRate && <div><span className="text-muted-foreground">Rate: </span><span className="font-medium">{lp.defaultRate}%</span></div>}
                        {lp.defaultTermMonths && <div><span className="text-muted-foreground">Term: </span><span className="font-medium">{lp.defaultTermMonths} mo</span></div>}
                        {lp.maxLtv && <div><span className="text-muted-foreground">Max LTV: </span><span className="font-medium">{lp.maxLtv}%</span></div>}
                        {lp.minLoanAmount && <div><span className="text-muted-foreground">Min: </span><span className="font-medium">${Number(lp.minLoanAmount).toLocaleString()}</span></div>}
                        {lp.maxLoanAmount && <div><span className="text-muted-foreground">Max: </span><span className="font-medium">${Number(lp.maxLoanAmount).toLocaleString()}</span></div>}
                        {lp.originationFeeDefault && <div><span className="text-muted-foreground">Orig Fee: </span><span className="font-medium">{lp.originationFeeDefault}%</span></div>}
                      </div>
                      {/* Usage stats + action buttons */}
                      <div className="flex items-center justify-between mt-3 pt-3 border-t">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <BarChart2 className="w-3.5 h-3.5" />
                          <span className="font-medium text-foreground">{(usageStats ?? []).find(s => s.productType === lp.code)?.count ?? 0}</span>
                          <span>active deals</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => { setTemplateProductCode(lp.code); setTemplateProductName(lp.name); setTemplateDialogOpen(true); }}>
                            <FileText className="w-3 h-3" />Templates
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => { setEligRuleProductCode(lp.code); setEligRuleProductName(lp.name); eligRuleInitialised.current = ""; setEligRuleDialogOpen(true); }}>
                            <ShieldCheck className="w-3 h-3" />Eligibility
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => { setFeeDefaultsProductCode(lp.code); setFeeDefaultsProductName(lp.name); setFeeDefaultsDialogOpen(true); }}>
                            <DollarSign className="w-3 h-3" />Fee Defaults
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Product Create/Edit Dialog */}
          <Dialog open={productDialogOpen} onOpenChange={(open) => { setProductDialogOpen(open); if (!open) { setEditingProduct(null); setProductForm(blankProduct); } }}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingProduct ? "Edit Loan Product" : "Create Loan Product"}</DialogTitle>
                <DialogDescription>Define a custom loan product for your tenant. It will appear in the deal creation form.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Product Name <span className="text-destructive">*</span></Label>
                    <Input placeholder="e.g. Fix & Flip 12-Month" value={productForm.name} onChange={(e) => setProductForm(f => ({ ...f, name: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Product Code <span className="text-destructive">*</span></Label>
                    <Input placeholder="e.g. FIX_FLIP_12" value={productForm.code} onChange={(e) => setProductForm(f => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") }))} />
                    <p className="text-xs text-muted-foreground">Uppercase letters, numbers, underscores, hyphens only</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Select value={productForm.category} onValueChange={(v) => setProductForm(f => ({ ...f, category: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["bridge","construction","rehab","commercial","residential","mezzanine","other"].map(c => (
                          <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment Type</Label>
                    <Select value={productForm.paymentType} onValueChange={(v) => setProductForm(f => ({ ...f, paymentType: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="interest_only">Interest Only</SelectItem>
                        <SelectItem value="amortizing">Amortizing</SelectItem>
                        <SelectItem value="balloon">Balloon</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <textarea className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none" placeholder="Brief description of this product..." rows={2} value={productForm.description} onChange={(e) => setProductForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Rate Parameters</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5"><Label className="text-sm">Default Rate (%)</Label><Input type="number" step="0.001" placeholder="e.g. 10.5" value={productForm.defaultRate} onChange={(e) => setProductForm(f => ({ ...f, defaultRate: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Min Rate (%)</Label><Input type="number" step="0.001" placeholder="e.g. 9.0" value={productForm.minRate} onChange={(e) => setProductForm(f => ({ ...f, minRate: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Max Rate (%)</Label><Input type="number" step="0.001" placeholder="e.g. 14.0" value={productForm.maxRate} onChange={(e) => setProductForm(f => ({ ...f, maxRate: e.target.value }))} /></div>
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Term Parameters</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5"><Label className="text-sm">Default Term (mo)</Label><Input type="number" placeholder="e.g. 12" value={productForm.defaultTermMonths} onChange={(e) => setProductForm(f => ({ ...f, defaultTermMonths: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Min Term (mo)</Label><Input type="number" placeholder="e.g. 6" value={productForm.minTermMonths} onChange={(e) => setProductForm(f => ({ ...f, minTermMonths: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Max Term (mo)</Label><Input type="number" placeholder="e.g. 24" value={productForm.maxTermMonths} onChange={(e) => setProductForm(f => ({ ...f, maxTermMonths: e.target.value }))} /></div>
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Underwriting Limits</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5"><Label className="text-sm">Max LTV (%)</Label><Input type="number" step="0.01" placeholder="e.g. 75" value={productForm.maxLtv} onChange={(e) => setProductForm(f => ({ ...f, maxLtv: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Min Loan Amount ($)</Label><Input type="number" placeholder="e.g. 100000" value={productForm.minLoanAmount} onChange={(e) => setProductForm(f => ({ ...f, minLoanAmount: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Max Loan Amount ($)</Label><Input type="number" placeholder="e.g. 5000000" value={productForm.maxLoanAmount} onChange={(e) => setProductForm(f => ({ ...f, maxLoanAmount: e.target.value }))} /></div>
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Default Fees</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label className="text-sm">Origination Fee (%)</Label><Input type="number" step="0.001" placeholder="e.g. 2.0" value={productForm.originationFeeDefault} onChange={(e) => setProductForm(f => ({ ...f, originationFeeDefault: e.target.value }))} /></div>
                    <div className="space-y-1.5"><Label className="text-sm">Sort Order</Label><Input type="number" placeholder="0" value={String(productForm.sortOrder)} onChange={(e) => setProductForm(f => ({ ...f, sortOrder: Number(e.target.value) }))} /></div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Internal Notes</Label>
                  <textarea className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none" placeholder="Any internal notes about this product..." rows={2} value={productForm.notes} onChange={(e) => setProductForm(f => ({ ...f, notes: e.target.value }))} />
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={productForm.isEnabled} onCheckedChange={(v) => setProductForm(f => ({ ...f, isEnabled: v }))} />
                  <Label>Product enabled</Label>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setProductDialogOpen(false); setEditingProduct(null); setProductForm(blankProduct); }}>Cancel</Button>
                <Button
                  disabled={!productForm.name.trim() || !productForm.code.trim() || createLoanProduct.isPending || updateLoanProduct.isPending}
                  onClick={() => {
                    const payload = {
                      tenantId,
                      name: productForm.name,
                      code: productForm.code,
                      category: productForm.category as "bridge"|"construction"|"rehab"|"commercial"|"residential"|"mezzanine"|"other",
                      description: productForm.description || undefined,
                      isEnabled: productForm.isEnabled,
                      defaultRate: productForm.defaultRate || undefined,
                      minRate: productForm.minRate || undefined,
                      maxRate: productForm.maxRate || undefined,
                      defaultTermMonths: productForm.defaultTermMonths ? Number(productForm.defaultTermMonths) : undefined,
                      minTermMonths: productForm.minTermMonths ? Number(productForm.minTermMonths) : undefined,
                      maxTermMonths: productForm.maxTermMonths ? Number(productForm.maxTermMonths) : undefined,
                      maxLtv: productForm.maxLtv || undefined,
                      minLoanAmount: productForm.minLoanAmount || undefined,
                      maxLoanAmount: productForm.maxLoanAmount || undefined,
                      paymentType: productForm.paymentType as "interest_only"|"amortizing"|"balloon",
                      originationFeeDefault: productForm.originationFeeDefault || undefined,
                      notes: productForm.notes || undefined,
                      sortOrder: productForm.sortOrder,
                    };
                    if (editingProduct) {
                      updateLoanProduct.mutate({ id: editingProduct.id, ...payload });
                    } else {
                      createLoanProduct.mutate(payload);
                    }
                  }}
                >
                  {(createLoanProduct.isPending || updateLoanProduct.isPending) ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {editingProduct ? "Save Changes" : "Create Product"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Product Template Dialog */}
          <Dialog open={templateDialogOpen} onOpenChange={(open) => { setTemplateDialogOpen(open); if (!open) { setTemplateProductCode(""); setTemplateProductName(""); setNewDocName(""); setNewCondTitle(""); } }}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><FileText className="w-4 h-4" />Document &amp; Condition Templates</DialogTitle>
                <DialogDescription>Define default documents and conditions that are auto-seeded when a deal is created with <strong>{templateProductName}</strong>.</DialogDescription>
              </DialogHeader>
              <div className="space-y-6 py-2">
                {/* Copy from another product */}
                {(customProducts ?? []).filter(p => p.code !== templateProductCode).length > 0 && (
                  <div className="flex items-center gap-2 p-3 rounded-lg border border-dashed bg-muted/20">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">Copy templates from:</span>
                    <Select value={copyFromCode} onValueChange={setCopyFromCode}>
                      <SelectTrigger className="flex-1 h-8 text-xs"><SelectValue placeholder="Select a product…" /></SelectTrigger>
                      <SelectContent>
                        {(customProducts ?? []).filter(p => p.code !== templateProductCode).map(p => (
                          <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="outline" className="h-8 text-xs" disabled={!copyFromCode || copyFrom.isPending}
                      onClick={() => copyFrom.mutate({ tenantId, sourceCode: copyFromCode, targetCode: templateProductCode })}>
                      {copyFrom.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Copy"}
                    </Button>
                  </div>
                )}
                {/* Document Templates */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />Document Templates</p>
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => setShowDocImport(v => !v)}>
                      <Plus className="w-3 h-3" />{showDocImport ? "Cancel Import" : "Import CSV"}
                    </Button>
                  </div>
                  {showDocImport && (
                    <div className="mb-3 p-3 rounded-lg border bg-muted/20 space-y-2">
                      <p className="text-xs text-muted-foreground">Paste CSV rows: <code className="bg-muted px-1 rounded">Document Name, Type, Required, Sort Order</code><br/>Type options: appraisal, title_report, insurance, income_verification, bank_statement, tax_return, entity_docs, purchase_contract, other<br/>Required: true/false (default: true) &nbsp; Sort Order: optional integer (e.g. 1, 2, 3)</p>
                      <textarea
                        className="w-full h-28 text-xs font-mono border rounded p-2 bg-background resize-none"
                        placeholder={"Appraisal Report, appraisal, true, 1\nTitle Report, title_report, true, 2\nProof of Insurance, insurance, false, 3"}
                        value={csvDocText}
                        onChange={e => setCsvDocText(e.target.value)}
                      />
                      <Button size="sm" disabled={!csvDocText.trim() || bulkImportDocs.isPending} onClick={() => {
                        const rows = csvDocText.trim().split("\n").map(line => {
                          const [name, documentType, req, sortOrderStr] = line.split(",").map(s => s.trim());
                          const sortOrder = sortOrderStr !== undefined && sortOrderStr !== "" ? parseInt(sortOrderStr, 10) : undefined;
                          return { name: name ?? "", documentType: documentType || "other", isRequired: req?.toLowerCase() !== "false", ...(sortOrder !== undefined && !isNaN(sortOrder) ? { sortOrder } : {}) };
                        }).filter(r => r.name);
                        if (rows.length === 0) { toast.error("No valid rows found"); return; }
                        bulkImportDocs.mutate({ tenantId, productCode: templateProductCode, rows });
                      }}>
                        {bulkImportDocs.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                        Import {csvDocText.trim() ? csvDocText.trim().split("\n").filter(l => l.trim()).length : 0} rows
                      </Button>
                    </div>
                  )}
                  <div className="space-y-2 mb-3">
                    {(templateDocs ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">No document templates yet.</p>
                    ) : (
                      <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleDocDragEnd}>
                        <SortableContext items={localDocOrder} strategy={verticalListSortingStrategy}>
                          {localDocOrder.map(id => {
                            const d = (templateDocs ?? []).find(x => x.id === id);
                            if (!d) return null;
                            return <SortableDocRow key={d.id} doc={d} onDelete={() => deleteTemplateDoc.mutate({ id: d.id, tenantId })} />;
                          })}
                        </SortableContext>
                      </DndContext>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input placeholder="Document name" className="flex-1" value={newDocName} onChange={(e) => setNewDocName(e.target.value)} />
                    <Select value={newDocType} onValueChange={setNewDocType}>
                      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["appraisal","title_report","insurance","income_verification","bank_statement","tax_return","entity_docs","purchase_contract","other"].map(t => (
                          <SelectItem key={t} value={t}>{t.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-1.5">
                      <Switch checked={newDocRequired} onCheckedChange={setNewDocRequired} />
                      <span className="text-xs whitespace-nowrap">Required</span>
                    </div>
                    <Button size="sm" disabled={!newDocName.trim() || createTemplateDoc.isPending} onClick={() => createTemplateDoc.mutate({ tenantId, productCode: templateProductCode, name: newDocName, documentType: newDocType, isRequired: newDocRequired })}>
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                {/* Condition Templates */}
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5"><ListChecks className="w-3.5 h-3.5" />Condition Templates</p>
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => setShowCondImport(v => !v)}>
                      <Plus className="w-3 h-3" />{showCondImport ? "Cancel Import" : "Import CSV"}
                    </Button>
                  </div>
                  {showCondImport && (
                    <div className="mb-3 p-3 rounded-lg border bg-muted/20 space-y-2">
                      <p className="text-xs text-muted-foreground">Paste CSV rows: <code className="bg-muted px-1 rounded">Title, Type, Priority, Sort Order</code><br/>Type: ptd/ptc/ptp (default: ptd) &nbsp; Priority: low/medium/high (default: medium) &nbsp; Sort Order: optional integer</p>
                      <textarea
                        className="w-full h-28 text-xs font-mono border rounded p-2 bg-background resize-none"
                        placeholder={"Verify Borrower Income, ptd, high, 1\nConfirm Title Clear, ptc, medium, 2\nFinal Walkthrough, ptp, low, 3"}
                        value={csvCondText}
                        onChange={e => setCsvCondText(e.target.value)}
                      />
                      <Button size="sm" disabled={!csvCondText.trim() || bulkImportConditions.isPending} onClick={() => {
                        const rows = csvCondText.trim().split("\n").map(line => {
                          const [title, conditionType, priority, sortOrderStr] = line.split(",").map(s => s.trim());
                          const sortOrder = sortOrderStr !== undefined && sortOrderStr !== "" ? parseInt(sortOrderStr, 10) : undefined;
                          return { title: title ?? "", conditionType: (["ptd","ptc","ptp"].includes(conditionType) ? conditionType : "ptd") as "ptd"|"ptc"|"ptp", priority: (["low","medium","high"].includes(priority) ? priority : "medium") as "low"|"medium"|"high", ...(sortOrder !== undefined && !isNaN(sortOrder) ? { sortOrder } : {}) };
                        }).filter(r => r.title);
                        if (rows.length === 0) { toast.error("No valid rows found"); return; }
                        bulkImportConditions.mutate({ tenantId, productCode: templateProductCode, rows });
                      }}>
                        {bulkImportConditions.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                        Import {csvCondText.trim() ? csvCondText.trim().split("\n").filter(l => l.trim()).length : 0} rows
                      </Button>
                    </div>
                  )}
                  <div className="space-y-2 mb-3">
                    {(templateConds ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">No condition templates yet.</p>
                    ) : (
                      <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleCondDragEnd}>
                        <SortableContext items={localCondOrder} strategy={verticalListSortingStrategy}>
                          {localCondOrder.map(id => {
                            const c = (templateConds ?? []).find(x => x.id === id);
                            if (!c) return null;
                            return <SortableCondRow key={c.id} cond={c} onDelete={() => deleteTemplateCond.mutate({ id: c.id, tenantId })} />;
                          })}
                        </SortableContext>
                      </DndContext>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input placeholder="Condition title" className="flex-1" value={newCondTitle} onChange={(e) => setNewCondTitle(e.target.value)} />
                    <Select value={newCondType} onValueChange={(v) => setNewCondType(v as "ptd"|"ptc"|"ptp")}>
                      <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ptd">PTD</SelectItem>
                        <SelectItem value="ptc">PTC</SelectItem>
                        <SelectItem value="ptp">PTP</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={newCondPriority} onValueChange={(v) => setNewCondPriority(v as "low"|"medium"|"high")}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" disabled={!newCondTitle.trim() || createTemplateCond.isPending} onClick={() => createTemplateCond.mutate({ tenantId, productCode: templateProductCode, title: newCondTitle, conditionType: newCondType, priority: newCondPriority })}>
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setTemplateDialogOpen(false)}>Close</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Per-product Eligibility Rules Dialog */}
          <Dialog open={eligRuleDialogOpen} onOpenChange={(open) => { setEligRuleDialogOpen(open); if (!open) { setEligRuleProductCode(""); setEligRuleProductName(""); eligRuleInitialised.current = ""; } }}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" />Eligibility Rules — {eligRuleProductName}</DialogTitle>
                <DialogDescription>Override the tenant-wide eligibility guardrails for this specific product. Leave a field blank to inherit the tenant default.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-sm">Max LTV (%)</Label><Input type="number" step="0.01" placeholder="inherit" value={eligRuleForm.maxLtv} onChange={(e) => setEligRuleForm(f => ({ ...f, maxLtv: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Min Credit Score</Label><Input type="number" placeholder="inherit" value={eligRuleForm.minCreditScore} onChange={(e) => setEligRuleForm(f => ({ ...f, minCreditScore: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Min Loan Amount ($)</Label><Input type="number" placeholder="inherit" value={eligRuleForm.minLoanAmount} onChange={(e) => setEligRuleForm(f => ({ ...f, minLoanAmount: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Max Loan Amount ($)</Label><Input type="number" placeholder="inherit" value={eligRuleForm.maxLoanAmount} onChange={(e) => setEligRuleForm(f => ({ ...f, maxLoanAmount: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Min DSCR</Label><Input type="number" step="0.01" placeholder="inherit" value={eligRuleForm.minDscr} onChange={(e) => setEligRuleForm(f => ({ ...f, minDscr: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Min Term (mo)</Label><Input type="number" placeholder="inherit" value={eligRuleForm.minTermMonths} onChange={(e) => setEligRuleForm(f => ({ ...f, minTermMonths: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label className="text-sm">Max Term (mo)</Label><Input type="number" placeholder="inherit" value={eligRuleForm.maxTermMonths} onChange={(e) => setEligRuleForm(f => ({ ...f, maxTermMonths: e.target.value }))} /></div>
                </div>
                <div className="border-t pt-3 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Required at Origination</p>
                  {([
                    { key: "requireAppraisal" as const, label: "Require Appraisal" },
                    { key: "requireTitleInsurance" as const, label: "Require Title Insurance" },
                    { key: "requireHazardInsurance" as const, label: "Require Hazard Insurance" },
                  ]).map(({ key, label }) => (
                    <div key={key} className="flex items-center justify-between">
                      <Label className="text-sm">{label}</Label>
                      <Switch checked={eligRuleForm[key]} onCheckedChange={(v) => setEligRuleForm(f => ({ ...f, [key]: v }))} />
                    </div>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEligRuleDialogOpen(false)}>Cancel</Button>
                <Button disabled={upsertEligRule.isPending} onClick={() => upsertEligRule.mutate({ tenantId, productCode: eligRuleProductCode, maxLtv: eligRuleForm.maxLtv || undefined, minCreditScore: eligRuleForm.minCreditScore ? Number(eligRuleForm.minCreditScore) : undefined, minLoanAmount: eligRuleForm.minLoanAmount || undefined, maxLoanAmount: eligRuleForm.maxLoanAmount || undefined, minDscr: eligRuleForm.minDscr || undefined, minTermMonths: eligRuleForm.minTermMonths ? Number(eligRuleForm.minTermMonths) : undefined, maxTermMonths: eligRuleForm.maxTermMonths ? Number(eligRuleForm.maxTermMonths) : undefined, requireAppraisal: eligRuleForm.requireAppraisal, requireTitleInsurance: eligRuleForm.requireTitleInsurance, requireHazardInsurance: eligRuleForm.requireHazardInsurance })}>
                  {upsertEligRule.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Rules</>}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {/* Product Fee Defaults Dialog */}
          <Dialog open={feeDefaultsDialogOpen} onOpenChange={(open) => { setFeeDefaultsDialogOpen(open); if (!open) { setFeeDefaultsProductCode(""); setFeeDefaultsProductName(""); setNewFeeDefault(blankFeeDefault); } }}>
            <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><DollarSign className="w-4 h-4" />Fee Defaults — {feeDefaultsProductName}</DialogTitle>
                <DialogDescription>Define default fees that are automatically seeded into new deals created with this product. Percent fees are calculated from the loan amount.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                {/* Toolbar: Export / Import / Copy-from */}
                <div className="flex flex-wrap gap-2 items-center border-b pb-3">
                  <button
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-border bg-background hover:bg-muted transition-colors"
                    onClick={async () => {
                      const result = await exportFeeDefaultsCsv.refetch();
                      if (result.data) {
                        const blob = new Blob([result.data.csv], { type: 'text/csv' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url; a.download = result.data.filename; a.click();
                        URL.revokeObjectURL(url);
                      }
                    }}
                    disabled={exportFeeDefaultsCsv.isFetching}
                  >
                    {exportFeeDefaultsCsv.isFetching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                    Export CSV
                  </button>
                  <button
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-border bg-background hover:bg-muted transition-colors"
                    onClick={() => setCsvFeeImportOpen(v => !v)}
                  >
                    <Upload className="w-3 h-3" />
                    Import CSV
                  </button>
                  <div className="flex items-center gap-1 ml-auto">
                    <Select value={feesCopyFromCode} onValueChange={setFeesCopyFromCode}>
                      <SelectTrigger className="h-7 text-xs w-40"><SelectValue placeholder="Copy from product…" /></SelectTrigger>
                      <SelectContent>
                        {(customProducts ?? []).filter(p => p.code !== feeDefaultsProductCode).map(p => (
                          <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <button
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-border bg-background hover:bg-muted transition-colors disabled:opacity-50"
                      disabled={!feesCopyFromCode || copyFeeDefaultsFrom.isPending}
                      onClick={() => copyFeeDefaultsFrom.mutate({ sourceCode: feesCopyFromCode, targetCode: feeDefaultsProductCode })}
                    >
                      {copyFeeDefaultsFrom.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Copy className="w-3 h-3" />}
                      Copy
                    </button>
                  </div>
                </div>
                {/* CSV Import Panel */}
                {csvFeeImportOpen && (
                  <div className="border rounded-md p-3 bg-muted/30 space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">CSV Import</p>
                    <p className="text-xs text-muted-foreground">Paste CSV rows (no header). Columns: <code className="text-xs bg-muted px-1 rounded">feeName,feeType,feeValue,feeCategory,isRequired,notes</code></p>
                    <textarea
                      className="w-full h-24 text-xs font-mono border rounded p-2 bg-background resize-none"
                      placeholder={"Origination Fee,percent,1.5,origination,true,\nProcessing Fee,flat,1500,processing,true,"}
                      value={csvFeeText}
                      onChange={e => setCsvFeeText(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                        disabled={!csvFeeText.trim() || bulkImportFeeDefaults.isPending}
                        onClick={() => {
                          const rows = csvFeeText.trim().split('\n').map(line => {
                            const [feeName, feeType, feeValue, feeCategory, isRequired, notes] = line.split(',').map(s => s.trim().replace(/^"|"$/g, ''));
                            return { feeName: feeName || '', feeType: (feeType === 'percent' ? 'percent' : 'flat') as 'percent' | 'flat', feeValue: feeValue || '0', feeCategory: (['origination','processing','doc_prep','underwriting','appraisal','title'].includes(feeCategory) ? feeCategory : 'other') as 'other', isRequired: isRequired !== 'false', notes: notes || undefined };
                          }).filter(r => r.feeName);
                          if (rows.length === 0) { toast.error('No valid rows found'); return; }
                          bulkImportFeeDefaults.mutate({ productCode: feeDefaultsProductCode, rows });
                        }}
                      >
                        {bulkImportFeeDefaults.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                        Import {csvFeeText.trim() ? `(${csvFeeText.trim().split('\n').filter(l => l.trim()).length} rows)` : ''}
                      </button>
                      <button className="text-xs px-2 py-1.5 rounded border hover:bg-muted transition-colors" onClick={() => { setCsvFeeText(""); setCsvFeeImportOpen(false); }}>Cancel</button>
                    </div>
                  </div>
                )}
                {/* Existing fee defaults */}
                <div className="space-y-2">
                  {(productFeeDefaultsList ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No fee defaults yet. Add one below.</p>
                  ) : (
                    (productFeeDefaultsList ?? []).map(fd => (
                      <div key={fd.id} className="flex items-center justify-between p-2 rounded-md border bg-muted/30">
                        <div>
                          <p className="text-sm font-medium">{fd.feeName}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {fd.feeCategory.replace(/_/g, " ")} · {fd.feeType === "percent" ? `${fd.feeValue}%` : `$${Number(fd.feeValue).toLocaleString()}`} · {fd.isRequired ? "Required" : "Optional"}
                          </p>
                        </div>
                        <button className="h-7 w-7 flex items-center justify-center rounded text-destructive hover:bg-destructive/10" onClick={() => deleteFeeDefault.mutate({ id: fd.id })}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                {/* Add new fee default */}
                <div className="border-t pt-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add Fee Default</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2"><Label className="text-xs">Fee Name</Label><Input placeholder="e.g. Origination Fee" className="mt-1 h-8 text-sm" value={newFeeDefault.feeName} onChange={e => setNewFeeDefault(f => ({ ...f, feeName: e.target.value }))} /></div>
                    <div>
                      <Label className="text-xs">Type</Label>
                      <Select value={newFeeDefault.feeType} onValueChange={v => setNewFeeDefault(f => ({ ...f, feeType: v as "percent" | "flat" }))}>
                        <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percent">Percent (%)</SelectItem>
                          <SelectItem value="flat">Flat ($)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-xs">Value {newFeeDefault.feeType === "percent" ? "(%)" : "($)"}</Label><Input type="number" step="0.01" placeholder="e.g. 1.5" className="mt-1 h-8 text-sm" value={newFeeDefault.feeValue} onChange={e => setNewFeeDefault(f => ({ ...f, feeValue: e.target.value }))} /></div>
                    <div className="col-span-2">
                      <Label className="text-xs">Category</Label>
                      <Select value={newFeeDefault.feeCategory} onValueChange={v => setNewFeeDefault(f => ({ ...f, feeCategory: v as typeof newFeeDefault.feeCategory }))}>
                        <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["origination","processing","doc_prep","underwriting","appraisal","title","other"].map(c => (
                            <SelectItem key={c} value={c}>{c.replace(/_/g, " ").replace(/\w/g, x => x.toUpperCase())}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2 flex items-center gap-2">
                      <Switch checked={newFeeDefault.isRequired} onCheckedChange={v => setNewFeeDefault(f => ({ ...f, isRequired: v }))} />
                      <Label className="text-xs">Required fee</Label>
                    </div>
                    <div className="col-span-2"><Label className="text-xs">Notes (optional)</Label><Input placeholder="Internal notes" className="mt-1 h-8 text-sm" value={newFeeDefault.notes} onChange={e => setNewFeeDefault(f => ({ ...f, notes: e.target.value }))} /></div>
                  </div>
                  <Button size="sm" disabled={!newFeeDefault.feeName.trim() || !newFeeDefault.feeValue || createFeeDefault.isPending} onClick={() => createFeeDefault.mutate({ productCode: feeDefaultsProductCode, ...newFeeDefault })}>
                    {createFeeDefault.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                    Add Fee Default
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setFeeDefaultsDialogOpen(false)}>Close</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {/* DRAW SCHEDULE TEMPLATE DIALOG */}
          <Dialog open={drawScheduleDialogOpen} onOpenChange={(open) => { setDrawScheduleDialogOpen(open); if (!open) { setDrawScheduleProductId(null); setDrawScheduleProductName(""); setDrawScheduleRows([]); } }}>
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Draw Schedule Template — {drawScheduleProductName}</DialogTitle>
                <DialogDescription>Define expected draw amounts as a percentage of the construction budget. These will auto-populate when a broker requests a draw on this product type.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2 max-h-[400px] overflow-y-auto pr-1">
                <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
                  <span className="col-span-1">#</span>
                  <span className="col-span-4">Label</span>
                  <span className="col-span-3">% of Budget</span>
                  <span className="col-span-3">Notes</span>
                  <span className="col-span-1"></span>
                </div>
                {drawScheduleRows.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-1 text-sm text-muted-foreground text-center">{row.drawNumber}</span>
                    <Input className="col-span-4 h-8 text-sm" placeholder={`Draw ${row.drawNumber}`} value={row.label}
                      onChange={e => setDrawScheduleRows(rows => rows.map((r, i) => i === idx ? { ...r, label: e.target.value } : r))} />
                    <Input className="col-span-3 h-8 text-sm" type="number" min="0" max="100" step="0.1" placeholder="e.g. 20"
                      value={row.percentageOfBudget}
                      onChange={e => setDrawScheduleRows(rows => rows.map((r, i) => i === idx ? { ...r, percentageOfBudget: e.target.value } : r))} />
                    <Input className="col-span-3 h-8 text-sm" placeholder="Optional note" value={row.notes}
                      onChange={e => setDrawScheduleRows(rows => rows.map((r, i) => i === idx ? { ...r, notes: e.target.value } : r))} />
                    <Button size="icon" variant="ghost" className="col-span-1 h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => setDrawScheduleRows(rows => rows.filter((_, i) => i !== idx).map((r, i) => ({ ...r, drawNumber: i + 1 })))}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="w-full mt-1"
                  onClick={() => setDrawScheduleRows(rows => [...rows, { drawNumber: rows.length + 1, label: "", percentageOfBudget: "", notes: "" }])}>
                  <Plus className="w-3.5 h-3.5 mr-1" />Add Draw
                </Button>
                {drawScheduleRows.length > 0 && (() => {
                  const total = drawScheduleRows.reduce((s, r) => s + (parseFloat(r.percentageOfBudget) || 0), 0);
                  return (
                    <p className={`text-xs text-right pr-1 ${Math.abs(total - 100) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      Total: {total.toFixed(1)}% {Math.abs(total - 100) < 0.01 ? '✓' : '(should equal 100%)'}
                    </p>
                  );
                })()}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDrawScheduleDialogOpen(false)}>Cancel</Button>
                <Button
                  disabled={saveScheduleTemplates.isPending || drawScheduleRows.length === 0}
                  onClick={() => drawScheduleProductId && saveScheduleTemplates.mutate({
                    loanProductId: drawScheduleProductId,
                    templates: drawScheduleRows.map(r => ({
                      drawNumber: r.drawNumber,
                      label: r.label || undefined,
                      percentageOfBudget: parseFloat(String(r.percentageOfBudget)) || 0,
                      notes: r.notes || undefined,
                    }))
                  })}>
                  {saveScheduleTemplates.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : "Save Schedule"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>
        {/* FEES TAB */}
        <TabsContent value="fees" className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">{fees?.length ?? 0} fee configurations</p>
            <Dialog open={feeDialogOpen} onOpenChange={setFeeDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="w-4 h-4 mr-2" />Add Fee</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Fee Configuration</DialogTitle>
                  <DialogDescription>Define a new fee for this tenant</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label>Fee Type</Label>
                    <Select value={newFee.feeType} onValueChange={(v) => setNewFee(f => ({ ...f, feeType: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["origination", "processing", "underwriting", "appraisal", "title", "legal", "broker", "other"].map(t => (
                          <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Fee Name</Label>
                    <Input placeholder="e.g. Origination Fee" value={newFee.name}
                      onChange={(e) => setNewFee(f => ({ ...f, name: e.target.value }))} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Amount</Label>
                      <Input type="number" step="0.01" placeholder="0.00" value={newFee.amount}
                        onChange={(e) => setNewFee(f => ({ ...f, amount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Type</Label>
                      <Select value={newFee.isPercentage ? "percent" : "flat"}
                        onValueChange={(v) => setNewFee(f => ({ ...f, isPercentage: v === "percent" }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flat">Flat ($)</SelectItem>
                          <SelectItem value="percent">Percentage (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setFeeDialogOpen(false)}>Cancel</Button>
                  <Button
                    disabled={!newFee.name || !newFee.amount || createFee.isPending}
                    onClick={() => createFee.mutate({ tenantId, ...newFee, amount: newFee.amount })}>
                    {createFee.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Adding...</> : "Add Fee"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Card className="border shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fee Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(fees ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No fees configured yet
                      </TableCell>
                    </TableRow>
                  ) : (fees ?? []).map((fee) => (
                    <TableRow key={fee.id}>
                      <TableCell>
                        <p className="font-medium text-sm">{fee.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{fee.feeType}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {fee.isPercentage ? "Percentage" : "Flat"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {fee.isPercentage ? `${fee.amount}%` : `$${Number(fee.amount).toLocaleString()}`}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={fee.isEnabled}
                          onCheckedChange={(v) => {
                            trpc.feeConfig.update.useMutation();
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => deleteFee.mutate({ id: fee.id, tenantId })}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SETTINGS TAB */}
        <TabsContent value="settings" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Email Configuration</CardTitle>
                <CardDescription>Configure outbound email settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>From Name</Label>
                  <Input placeholder="Lend Automate"
                    defaultValue={settings?.emailFromName ?? ""}
                    onChange={(e) => setSettingsForm(f => ({ ...f, emailFromName: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>From Email Address</Label>
                  <Input type="email" placeholder="noreply@yourcompany.com"
                    defaultValue={settings?.emailFromAddress ?? ""}
                    onChange={(e) => setSettingsForm(f => ({ ...f, emailFromAddress: e.target.value }))} />
                </div>
                <Button onClick={saveSettings} disabled={updateSettings.isPending}>
                  {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Settings</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Portal Access</CardTitle>
                <CardDescription>Enable or disable external portals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b">
                  <div>
                    <p className="font-medium text-sm">Borrower Portal</p>
                    <p className="text-xs text-muted-foreground">Allow borrowers to access their loan information</p>
                  </div>
                  <Switch
                    checked={settings?.borrowerPortalEnabled ?? false}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, borrowerPortalEnabled: v })}
                  />
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-sm">Investor Portal</p>
                    <p className="text-xs text-muted-foreground">Allow investors to view their portfolio and distributions</p>
                  </div>
                  <Switch
                    checked={settings?.investorPortalEnabled ?? false}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, investorPortalEnabled: v })}
                  />
                </div>
              </CardContent>
            </Card>

            {/* ── Daily Deals Digest ────────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Daily Deals Digest</CardTitle>
                <CardDescription>Configure when the pending deals summary notification fires each weekday</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between py-3 border-b">
                  <div>
                    <p className="font-medium text-sm">Enable Daily Digest</p>
                    <p className="text-xs text-muted-foreground">Send a morning summary of deals awaiting action</p>
                  </div>
                  <Switch
                    checked={settings?.digestEnabled ?? true}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, digestEnabled: v })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Send Time (server timezone)</Label>
                  <Select
                    value={String(settings?.digestHour ?? 8)}
                    onValueChange={(v) => updateSettings.mutate({ tenantId, digestHour: parseInt(v) })}
                    disabled={!(settings?.digestEnabled ?? true)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select hour" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i.toString().padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Digest runs Monday–Friday at the selected hour</p>
                </div>
                <div className="space-y-2">
                  <Label>Stages to Include</Label>
                  <div className="flex flex-wrap gap-2">
                    {["underwriting", "approved", "conditional_approval", "processing", "clear_to_close"].map((stage) => {
                      const activeStages: string[] = (settings?.digestStages as string[] | null) ?? ["underwriting", "approved", "conditional_approval"];
                      const isActive = activeStages.includes(stage);
                      return (
                        <button
                          key={stage}
                          type="button"
                          disabled={!(settings?.digestEnabled ?? true)}
                          onClick={() => {
                            const next = isActive
                              ? activeStages.filter((s) => s !== stage)
                              : [...activeStages, stage];
                            updateSettings.mutate({ tenantId, digestStages: next });
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                            isActive
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted text-muted-foreground border-border hover:border-primary/50"
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                          {stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">Only deals in selected stages appear in the digest</p>
                </div>
                {/* Send Test Digest */}
                <div className="flex items-center justify-between pt-4 border-t">
                  <div>
                    <p className="font-medium text-sm">Preview Digest</p>
                    <p className="text-xs text-muted-foreground">Send a test notification now to verify content and formatting</p>
                  </div>
                  <SendTestDigestButton />
                </div>
              </CardContent>
            </Card>
            {/* ── Workflow Builder: Suggestion Debounce ────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Settings className="w-4 h-4 text-violet-500" />
                  Workflow Builder — Suggestion Debounce
                </CardTitle>
                <CardDescription>
                  Controls how long the system waits after you stop typing in the deal-ID suggestion filter before querying the server.
                  Lower values feel snappier on fast connections; higher values reduce server load on large pipelines.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="suggestionDebounceMs">Filter debounce delay (ms)</Label>
                      {/* Reset to default link — Sprint polish */}
                      <button
                        type="button"
                        className="text-xs text-blue-500 hover:text-blue-700 underline underline-offset-2 leading-none reset-debounce-default"
                        onClick={() => {
                          const input = document.getElementById("suggestionDebounceMs") as HTMLInputElement | null;
                          if (input) { input.value = "300"; }
                          updateSettings.mutate({ tenantId, suggestionDebounceMs: 300 } as any);
                        }}
                      >
                        Reset to default
                      </button>
                    </div>
                    <Input
                      id="suggestionDebounceMs"
                      type="number"
                      min={100}
                      max={2000}
                      step={50}
                      placeholder="300"
                      className="w-32"
                      defaultValue={((settings as any)?.settings as Record<string, unknown> | null)?.suggestionDebounceMs as number ?? 300}
                      onBlur={(e) => {
                        const v = Math.min(2000, Math.max(100, parseInt(e.target.value) || 300));
                        e.target.value = String(v);
                        updateSettings.mutate({ tenantId, suggestionDebounceMs: v } as any);
                      }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground pt-5">Range: 100–2000 ms. Default: 300 ms. Changes take effect immediately after saving.</p>
                </div>
              </CardContent>
            </Card>
            {/* ── Loan Eligibility Rules ───────────────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Loan Eligibility Rules
                  </CardTitle>
                  <CardDescription>Set portfolio-wide underwriting guardrails. Deals are checked against these rules when running an eligibility check.</CardDescription>
                </div>
                <Button size="sm" onClick={saveEligibilityRules} disabled={updateSettings.isPending} className="gap-1.5">
                  {updateSettings.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Rules
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* ── Numeric Limits ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Numeric Limits</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Max LTV (%)</Label>
                      <Input type="number" min={0} max={100} step={0.5} placeholder="e.g. 75" value={eligForm.eligMaxLtv} onChange={e => setEligForm(f => ({ ...f, eligMaxLtv: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Credit Score</Label>
                      <Input type="number" min={300} max={850} step={1} placeholder="e.g. 620" value={eligForm.eligMinCreditScore} onChange={e => setEligForm(f => ({ ...f, eligMinCreditScore: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Loan Amount ($)</Label>
                      <Input type="number" min={0} step={1000} placeholder="e.g. 100000" value={eligForm.eligMinLoanAmount} onChange={e => setEligForm(f => ({ ...f, eligMinLoanAmount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Loan Amount ($)</Label>
                      <Input type="number" min={0} step={1000} placeholder="e.g. 5000000" value={eligForm.eligMaxLoanAmount} onChange={e => setEligForm(f => ({ ...f, eligMaxLoanAmount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min DSCR</Label>
                      <Input type="number" min={0} step={0.01} placeholder="e.g. 1.25" value={eligForm.eligMinDscr} onChange={e => setEligForm(f => ({ ...f, eligMinDscr: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Exposure per Borrower ($)</Label>
                      <Input type="number" min={0} step={10000} placeholder="e.g. 10000000" value={eligForm.eligMaxExposurePerBorrower} onChange={e => setEligForm(f => ({ ...f, eligMaxExposurePerBorrower: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Loan Term (months)</Label>
                      <Input type="number" min={1} step={1} placeholder="e.g. 3" value={eligForm.eligMinTermMonths} onChange={e => setEligForm(f => ({ ...f, eligMinTermMonths: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Loan Term (months)</Label>
                      <Input type="number" min={1} step={1} placeholder="e.g. 36" value={eligForm.eligMaxTermMonths} onChange={e => setEligForm(f => ({ ...f, eligMaxTermMonths: e.target.value }))} />
                    </div>
                  </div>
                </div>

                {/* ── Approved States ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Approved States</p>
                  <p className="text-xs text-muted-foreground mb-2">Leave empty to allow all states. Add state codes (e.g. CA, TX, FL).</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {eligForm.eligApprovedStates.map(s => (
                      <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-medium">
                        {s}
                        <button onClick={() => setEligForm(f => ({ ...f, eligApprovedStates: f.eligApprovedStates.filter(x => x !== s) }))} className="hover:text-blue-600"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input className="max-w-[120px]" placeholder="e.g. CA" maxLength={2} value={newState} onChange={e => setNewState(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === "Enter" && newState.trim() && !eligForm.eligApprovedStates.includes(newState.trim())) { setEligForm(f => ({ ...f, eligApprovedStates: [...f.eligApprovedStates, newState.trim()] })); setNewState(""); }}} />
                    <Button size="sm" variant="outline" onClick={() => { if (newState.trim() && !eligForm.eligApprovedStates.includes(newState.trim())) { setEligForm(f => ({ ...f, eligApprovedStates: [...f.eligApprovedStates, newState.trim()] })); setNewState(""); }}}><Plus className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>

                {/* ── Approved Property Types ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Approved Property Types</p>
                  <p className="text-xs text-muted-foreground mb-2">Leave empty to allow all types.</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {eligForm.eligApprovedPropertyTypes.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-medium">
                        {t}
                        <button onClick={() => setEligForm(f => ({ ...f, eligApprovedPropertyTypes: f.eligApprovedPropertyTypes.filter(x => x !== t) }))} className="hover:text-purple-600"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {["SFR", "Multi-Family", "Commercial", "Land", "Mixed-Use", "Condo", "Industrial"].map(pt => (
                      <Button key={pt} size="sm" variant={eligForm.eligApprovedPropertyTypes.includes(pt) ? "default" : "outline"} className="h-7 text-xs" onClick={() => setEligForm(f => ({ ...f, eligApprovedPropertyTypes: f.eligApprovedPropertyTypes.includes(pt) ? f.eligApprovedPropertyTypes.filter(x => x !== pt) : [...f.eligApprovedPropertyTypes, pt] }))}>{pt}</Button>
                    ))}
                    <div className="flex gap-2">
                      <Input className="max-w-[160px] h-7 text-xs" placeholder="Custom type..." value={newPropType} onChange={e => setNewPropType(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && newPropType.trim() && !eligForm.eligApprovedPropertyTypes.includes(newPropType.trim())) { setEligForm(f => ({ ...f, eligApprovedPropertyTypes: [...f.eligApprovedPropertyTypes, newPropType.trim()] })); setNewPropType(""); }}} />
                      <Button size="sm" variant="outline" className="h-7" onClick={() => { if (newPropType.trim() && !eligForm.eligApprovedPropertyTypes.includes(newPropType.trim())) { setEligForm(f => ({ ...f, eligApprovedPropertyTypes: [...f.eligApprovedPropertyTypes, newPropType.trim()] })); setNewPropType(""); }}}><Plus className="w-3 h-3" /></Button>
                    </div>
                  </div>
                </div>

                {/* ── Required Documents ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Required at Origination</p>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Appraisal</p>
                        <p className="text-xs text-muted-foreground">All loans must have a completed appraisal before funding</p>
                      </div>
                      <Switch checked={eligForm.eligRequireAppraisal} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireAppraisal: v }))} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Title Insurance</p>
                        <p className="text-xs text-muted-foreground">Lender title insurance policy required at closing</p>
                      </div>
                      <Switch checked={eligForm.eligRequireTitleInsurance} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireTitleInsurance: v }))} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Hazard Insurance</p>
                        <p className="text-xs text-muted-foreground">Borrower must provide proof of hazard insurance</p>
                      </div>
                      <Switch checked={eligForm.eligRequireHazardInsurance} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireHazardInsurance: v }))} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            {/* ── Per-Product Eligibility Overrides ─────────────────────── */}
            {(customProducts ?? []).length > 0 && (
              <Card className="border shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      Per-Product Eligibility Overrides
                    </CardTitle>
                    <CardDescription>Product-specific rules override the tenant-wide guardrails above.</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Max LTV</TableHead>
                        <TableHead>Min Credit</TableHead>
                        <TableHead>Loan Range</TableHead>
                        <TableHead className="w-10"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(customProducts ?? []).map((lp) => {
                        const rule = (allEligRules ?? []).find(r => r.productCode === lp.code);
                        return (
                          <TableRow key={lp.id}>
                            <TableCell>
                              <p className="font-medium text-sm">{lp.name}</p>
                              <p className="text-xs text-muted-foreground font-mono">{lp.code}</p>
                            </TableCell>
                            <TableCell className="text-sm">{rule?.maxLtv != null ? `${rule.maxLtv}%` : <span className="text-muted-foreground text-xs">inherit</span>}</TableCell>
                            <TableCell className="text-sm">{rule?.minCreditScore != null ? rule.minCreditScore : <span className="text-muted-foreground text-xs">inherit</span>}</TableCell>
                            <TableCell className="text-sm">{rule?.minLoanAmount != null || rule?.maxLoanAmount != null ? `$${Number(rule?.minLoanAmount ?? 0).toLocaleString()} – $${Number(rule?.maxLoanAmount ?? 0).toLocaleString()}` : <span className="text-muted-foreground text-xs">inherit</span>}</TableCell>
                            <TableCell>
                              <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit eligibility rules" onClick={() => { setEligRuleProductCode(lp.code); setEligRuleProductName(lp.name); eligRuleInitialised.current = ""; setEligRuleDialogOpen(true); }}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
            {/* ── Construction Draw Settings ─────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Construction Draw Settings
                </CardTitle>
                <CardDescription>Configure thresholds for draw aging alerts and budget variance warnings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label>Stale Draw Threshold (days)</Label>
                    <p className="text-xs text-muted-foreground">Draws stuck in Submitted or Under Review longer than this will appear as aging alerts on the dashboard.</p>
                    <Input
                      type="number" min={1} max={365} step={1} placeholder="e.g. 5"
                      value={drawSettingsForm.drawAgingThresholdDays}
                      onChange={e => setDrawSettingsForm(f => ({ ...f, drawAgingThresholdDays: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Budget Variance Alert Threshold (%)</Label>
                    <p className="text-xs text-muted-foreground">Loans where disbursements reach this % of the construction budget will appear as variance warnings on the dashboard.</p>
                    <Input
                      type="number" min={1} max={100} step={1} placeholder="e.g. 90"
                      value={drawSettingsForm.drawBudgetVarianceThreshold}
                      onChange={e => setDrawSettingsForm(f => ({ ...f, drawBudgetVarianceThreshold: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveDrawSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Draw Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── E-Sign Settings ─────────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileSignature className="w-4 h-4 text-violet-600" />
                  E-Sign Settings
                </CardTitle>
                <CardDescription>Configure thresholds for e-signature SLA tracking</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label>Overdue Threshold (days)</Label>
                    <p className="text-xs text-muted-foreground">Envelopes pending longer than this number of days will be flagged as overdue in the E-Sign Queue.</p>
                    <Input
                      type="number" min={1} max={365} step={1} placeholder="e.g. 7"
                      value={esignForm.esignOverdueDays}
                      onChange={e => setEsignForm(f => ({ ...f, esignOverdueDays: e.target.value }))}
                    />
                  </div>
                </div>
                {/* Auto-Reminder Scheduler */}
                <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">Auto-Reminder Scheduler</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Automatically send reminder emails to all overdue envelopes once per day at the configured UTC hour.</p>
                    </div>
                    <Switch
                      checked={esignForm.esignAutoReminderEnabled}
                      onCheckedChange={v => setEsignForm(f => ({ ...f, esignAutoReminderEnabled: v }))}
                    />
                  </div>
                  {esignForm.esignAutoReminderEnabled && (
                    <div className="space-y-1.5">
                      <Label>Reminder Hour (UTC, 0–23)</Label>
                      <p className="text-xs text-muted-foreground">Reminders fire at the top of this UTC hour each day. e.g. 9 = 9:00 AM UTC.</p>
                      <Input
                        type="number" min={0} max={23} step={1} placeholder="9" className="max-w-[120px]"
                        value={esignForm.esignAutoReminderHour}
                        onChange={e => setEsignForm(f => ({ ...f, esignAutoReminderHour: Number(e.target.value) }))}
                      />
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Min. Reminder Interval (hours)</Label>
                  <p className="text-xs text-muted-foreground">Block duplicate reminders for the same envelope within this many hours. Set to 0 to disable rate-limiting.</p>
                  <Input
                    type="number" min={0} max={168} step={1} placeholder="24" className="max-w-[120px]"
                    value={esignForm.esignMinReminderIntervalHours}
                    onChange={e => setEsignForm(f => ({ ...f, esignMinReminderIntervalHours: Math.max(0, Math.min(168, Number(e.target.value) || 0)) }))}
                  />
                </div>
                {/* ── Escalation Tier ─────────────────────────────────── */}
                <div className="space-y-3 border rounded-lg p-4 bg-orange-50/40 border-orange-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-orange-900">Escalation Tier (Final Notice)</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Send an urgent final-notice email after a configurable number of standard reminders go unacknowledged.</p>
                    </div>
                    <Switch
                      checked={esignForm.esignEscalationEnabled}
                      onCheckedChange={v => setEsignForm(f => ({ ...f, esignEscalationEnabled: v }))}
                    />
                  </div>
                  {esignForm.esignEscalationEnabled && (
                    <div className="space-y-3 pt-1">
                      <div className="space-y-1.5">
                        <Label>Trigger After (# of standard reminders)</Label>
                        <p className="text-xs text-muted-foreground">Send the escalation email once this many standard reminders have been sent without a signature.</p>
                        <Input
                          type="number" min={1} max={50} step={1} placeholder="3" className="max-w-[120px]"
                          value={esignForm.esignEscalationAfterReminders}
                          onChange={e => setEsignForm(f => ({ ...f, esignEscalationAfterReminders: Math.max(1, Math.min(50, Number(e.target.value) || 1)) }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Escalation Email Subject <span className="text-muted-foreground font-normal">(optional)</span></Label>
                        <p className="text-xs text-muted-foreground">Leave blank to use the default: "FINAL NOTICE: Signature Required — [envelope subject]"</p>
                        <Input
                          placeholder='FINAL NOTICE: Signature Required — ...'
                          value={esignForm.esignEscalationSubject}
                          onChange={e => setEsignForm(f => ({ ...f, esignEscalationSubject: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Escalation Email Body (HTML) <span className="text-muted-foreground font-normal">(optional)</span></Label>
                        <p className="text-xs text-muted-foreground">Use <code className="bg-muted px-1 rounded text-xs">{"{name}"}</code> to insert the signer's name. Leave blank to use the built-in final-notice template.</p>
                        <textarea
                          className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          placeholder="<p>Hi {name},</p><p>This is a final notice...</p>"
                          value={esignForm.esignEscalationBody}
                          onChange={e => setEsignForm(f => ({ ...f, esignEscalationBody: e.target.value }))}
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-1 border-t border-orange-100">
                        <p className="text-xs text-muted-foreground flex-1">Send a sample final-notice email to your own address to preview the template before going live.</p>
                        <SendTestEscalationButton
                          subject={esignForm.esignEscalationSubject || undefined}
                          body={esignForm.esignEscalationBody || undefined}
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveEsignSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save E-Sign Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Fee Collection Alert Settings ───────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-amber-600" />
                  Fee Collection Alerts
                </CardTitle>
                <CardDescription>Configure when overdue fee alerts appear on the dashboard</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Enable Fee Pending Alerts</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Show a dashboard alert when deals have fees pending beyond the threshold.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeeAlertForm(f => ({ ...f, feePendingAlertEnabled: !f.feePendingAlertEnabled }))}
                    className="flex-shrink-0"
                  >
                    {feeAlertForm.feePendingAlertEnabled
                      ? <ToggleRight className="w-8 h-8 text-emerald-500" />
                      : <ToggleLeft className="w-8 h-8 text-muted-foreground" />}
                  </button>
                </div>
                {feeAlertForm.feePendingAlertEnabled && (
                  <div className="space-y-1.5">
                    <Label>Pending Fee Alert Threshold (days)</Label>
                    <p className="text-xs text-muted-foreground">Deals with fees pending longer than this number of days since deal creation will appear as alerts on the dashboard.</p>
                    <Input
                      type="number" min={1} max={365} step={1} placeholder="e.g. 30"
                      value={feeAlertForm.feePendingAlertDays}
                      onChange={e => setFeeAlertForm(f => ({ ...f, feePendingAlertDays: e.target.value }))}
                    />
                  </div>
                )}
                <div className="flex justify-end pt-1">
                  <Button onClick={saveFeeAlertSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Fee Alert Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Maturity Alert Settings ─────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Maturity Alert Threshold
                </CardTitle>
                <CardDescription>Show an amber alert banner on the Dashboard when any loans are within this many days of their maturity date.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Alert Window (days before maturity)</Label>
                  <p className="text-xs text-muted-foreground">Loans maturing within this many days will trigger the maturity alert banner on the Dashboard. Default is 30 days.</p>
                  <Input
                    type="number" min={1} max={365} step={1} placeholder="e.g. 30" className="max-w-[160px]"
                    value={slaForm.maturityAlertDays}
                    onChange={e => setSlaForm(f => ({ ...f, maturityAlertDays: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveMaturitySettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Maturity Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* ── Delinquent Loan SLA Settings ───────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  Delinquent Loan SLA Threshold
                </CardTitle>
                <CardDescription>Set the minimum days-past-due before a loan is flagged as SLA-breached in the Delinquent Loans view</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Overdue Threshold (days)</Label>
                  <p className="text-xs text-muted-foreground">Loans with days-past-due equal to or greater than this value will be highlighted as SLA-breached. Default is 1 (any overdue loan). Increase to e.g. 30 to only flag loans that are 30+ days past due.</p>
                  <Input
                    type="number" min={1} max={365} step={1} placeholder="e.g. 1" className="max-w-[160px]"
                    value={slaForm.overdueThresholdDays}
                    onChange={e => setSlaForm(f => ({ ...f, overdueThresholdDays: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save SLA Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Capital Call Deadline Reminder Lead-Time ─────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-500" />
                  Capital Call Deadline Reminder Lead-Time
                </CardTitle>
                <CardDescription>How many days before a capital call due date the nightly reminder email is sent to non-responding investors (1–30 days, default 2).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Lead-Time (days before due date)</Label>
                  <p className="text-xs text-muted-foreground">Investors who have not responded will receive a reminder email this many days before the capital call due date. Set to 1 for same-day-before reminders, or up to 30 for early notice.</p>
                  <Input
                    type="number" min={1} max={30} step={1} placeholder="e.g. 2" className="max-w-[160px]"
                    value={slaForm.capitalCallLeadTimeDays}
                    onChange={e => setSlaForm(f => ({ ...f, capitalCallLeadTimeDays: e.target.value }))}
                  />
                </div>
                {/* HMDA Filing Deadline */}
                <div className="space-y-1 pt-2 border-t">
                  <Label className="text-sm font-medium">HMDA Filing Deadline</Label>
                  <p className="text-xs text-muted-foreground">Show a countdown banner on the HMDA page when the deadline is within 30 days (leave blank to disable).</p>
                  <Input
                    type="date"
                    className="w-44"
                    value={slaForm.hmdaFilingDeadline}
                    onChange={e => setSlaForm(f => ({ ...f, hmdaFilingDeadline: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Collections Overdue PTP Alert Threshold ──────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Collections Overdue PTP Alert Threshold
                </CardTitle>
                <CardDescription>Show an alert banner on the Collections page when the number of overdue promise-to-pay cases reaches this threshold (1–100, default 3).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Alert Threshold (cases)</Label>
                  <p className="text-xs text-muted-foreground">When the overdue PTP count on the Collections dashboard equals or exceeds this value, a prominent alert banner is shown to prompt the manager to act. Default is 3.</p>
                  <Input
                    type="number" min={1} max={100} step={1} placeholder="e.g. 3" className="max-w-[160px]"
                    value={slaForm.ptpOverdueAlertThreshold}
                    onChange={e => setSlaForm(f => ({ ...f, ptpOverdueAlertThreshold: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── UX-48 (Round 5k): Access Request SLA ─────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-violet-500" />
                  Access Request SLA
                </CardTitle>
                <CardDescription>Pending access requests older than this threshold trigger the daily SLA escalation alert and show an "Overdue" badge in the Access Requests queue.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>SLA Threshold (days)</Label>
                  <p className="text-xs text-muted-foreground">Access requests with status "Pending" that are older than this many days will be flagged as overdue. Default is 3 days.</p>
                  <Input
                    type="number" min={1} max={90} step={1} placeholder="e.g. 3" className="max-w-[160px]"
                    value={slaForm.accessRequestSlaDays}
                    onChange={e => setSlaForm(f => ({ ...f, accessRequestSlaDays: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Escalation Check Time (UTC hour)</Label>
                  <p className="text-xs text-muted-foreground">The UTC hour (0–23) at which the daily SLA escalation cron fires for this tenant. Default is 8 (08:00 UTC). Adjust to match your team's working hours.</p>
                  <Input
                    type="number" min={0} max={23} step={1} placeholder="e.g. 8" className="max-w-[160px]"
                    value={slaForm.escalationCheckHour ?? "8"}
                    onChange={e => setSlaForm(f => ({ ...f, escalationCheckHour: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Batch 32: Payment Request SLA ────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-500" />
                  Payment Request SLA
                </CardTitle>
                <CardDescription>Borrower-submitted payment requests open longer than this threshold are flagged as overdue in the loan detail drawer, prompting lenders to action them.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Overdue Threshold (business days)</Label>
                  <p className="text-xs text-muted-foreground">Requests with status "Pending" or "In Review" that are older than this many days will show an amber "Overdue" badge. Default is 3 days.</p>
                  <Input
                    type="number" min={1} max={365} step={1} placeholder="e.g. 3" className="max-w-[160px]"
                    value={slaForm.paymentRequestSlaDays}
                    onChange={e => setSlaForm(f => ({ ...f, paymentRequestSlaDays: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Batch 41: Task Reminders & Escalation ─────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  Task Reminders &amp; Escalation
                </CardTitle>
                <CardDescription>Configure when due-date reminder notifications fire and how quickly overdue medium-priority tasks are automatically escalated to high priority.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label>Due-Date Reminder Window (hours)</Label>
                    <p className="text-xs text-muted-foreground">Assignees receive a bell notification this many hours before a task is due. Default is 24 h; larger teams may prefer 48 h.</p>
                    <Input
                      type="number" min={1} max={720} step={1} placeholder="e.g. 24" className="max-w-[160px]"
                      value={slaForm.taskReminderHours}
                      onChange={e => setSlaForm(f => ({ ...f, taskReminderHours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Screening Task Reminder Override (hours)</Label>
                    <p className="text-xs text-muted-foreground">Reminder window specifically for AI-screening tasks. Set to 0 to use the default window above. Useful when screening tasks have tighter SLAs than manual tasks.</p>
                    <Input
                      type="number" min={0} max={720} step={1} placeholder="0 = use default" className="max-w-[160px]"
                      value={slaForm.screeningTaskReminderHours}
                      onChange={e => setSlaForm(f => ({ ...f, screeningTaskReminderHours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Escalation Digest Email Schedule</Label>
                    <p className="text-xs text-muted-foreground">Automatically email all tenant admins a summary of would-be escalations on this schedule. Set to Off to disable recurring digests.</p>
                    <select
                      className="border rounded px-3 py-1.5 text-sm bg-background text-foreground max-w-[200px]"
                      value={slaForm.scheduleEscalationDigest}
                      onChange={e => setSlaForm(f => ({ ...f, scheduleEscalationDigest: e.target.value }))}
                    >
                      <option value="off">Off</option>
                      <option value="daily">Daily (09:00)</option>
                      <option value="weekly">Weekly (Mon 09:00)</option>
                    </select>
                    {slaForm.scheduleEscalationDigest !== "off" && (() => {
                      const now = new Date();
                      let nextFire: Date;
                      if (slaForm.scheduleEscalationDigest === "daily") {
                        nextFire = new Date(now);
                        nextFire.setHours(9, 0, 0, 0);
                        if (nextFire <= now) nextFire.setDate(nextFire.getDate() + 1);
                      } else {
                        // weekly — next Monday at 09:00
                        nextFire = new Date(now);
                        const daysUntilMon = (8 - now.getDay()) % 7 || 7;
                        nextFire.setDate(now.getDate() + daysUntilMon);
                        nextFire.setHours(9, 0, 0, 0);
                      }
                      const isToday = nextFire.toDateString() === now.toDateString();
                      const isTomorrow = nextFire.toDateString() === new Date(now.getTime() + 86400000).toDateString();
                      const label = isToday ? "today" : isTomorrow ? "tomorrow" : nextFire.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
                      return (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                          Next digest: {label} at 09:00 server time
                        </p>
                      );
                    })()}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Priority Escalation Threshold (days overdue)</Label>
                    <p className="text-xs text-muted-foreground">Medium-priority tasks that are overdue by at least this many days are automatically escalated to high priority with an assignee notification. Default is 2 days.</p>
                    <Input
                      type="number" min={1} max={90} step={1} placeholder="e.g. 2" className="max-w-[160px]"
                      value={slaForm.taskEscalationOverdueDays}
                      onChange={e => setSlaForm(f => ({ ...f, taskEscalationOverdueDays: e.target.value }))}
                    />
                  </div>
                </div>
                {/* ── Escalation Dry-Run Preview ─────────────────────────── */}
                <div className="border rounded-lg p-4 bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-amber-800 dark:text-amber-300">Escalation Dry-Run Preview</span>
                      <span className="text-xs text-muted-foreground">(read-only — shows what the nightly cron would escalate right now)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={sendEscalationEmail.isPending}
                        onClick={() => sendEscalationEmail.mutate()}
                      >
                        {sendEscalationEmail.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Mail className="w-3.5 h-3.5 mr-1" />}
                        Send to my email
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => refetchEscalationPreview()} disabled={escalationPreviewLoading}>
                        {escalationPreviewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  </div>
                  {escalationPreviewLoading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading preview...
                    </div>
                  ) : escalationPreview && escalationPreview.tasks.length > 0 ? (
                    <>
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        {escalationPreview.tasks.length} task{escalationPreview.tasks.length !== 1 ? "s" : ""} would be escalated to <strong>High</strong> priority (threshold: {escalationPreview.thresholdDays} day{escalationPreview.thresholdDays !== 1 ? "s" : ""} overdue).
                      </p>
                      <div className="overflow-x-auto rounded border border-amber-200 dark:border-amber-800">
                        <table className="w-full text-xs">
                          <thead className="bg-amber-100/70 dark:bg-amber-900/30">
                            <tr>
                              <th className="text-left px-3 py-2 font-medium text-amber-800 dark:text-amber-300">Task</th>
                              <th className="text-left px-3 py-2 font-medium text-amber-800 dark:text-amber-300">Status</th>
                              <th className="text-left px-3 py-2 font-medium text-amber-800 dark:text-amber-300">Due Date</th>
                              <th className="text-right px-3 py-2 font-medium text-amber-800 dark:text-amber-300">Days Overdue</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-amber-100 dark:divide-amber-900">
                            {escalationPreview.tasks.map((t: any) => (
                              <tr key={t.id} className="hover:bg-amber-50 dark:hover:bg-amber-950/30">
                                <td className="px-3 py-2 font-medium text-foreground max-w-[200px] truncate">{t.title}</td>
                                <td className="px-3 py-2 capitalize text-muted-foreground">{t.status.replace(/_/g, " ")}</td>
                                <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}</td>
                                <td className="px-3 py-2 text-right font-semibold text-amber-700 dark:text-amber-400">{t.overdueDays}d</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">No tasks would be escalated with the current threshold. All medium-priority tasks are within the allowed overdue window.</p>
                  )}
                </div>

                {/* HMDA Completeness Goal */}
                <div className="space-y-1 pt-2 border-t">
                  <Label className="text-sm font-medium">HMDA Completeness Goal (%)</Label>
                  <p className="text-xs text-muted-foreground">Target completeness percentage for the HMDA Validation Report sparkline goal line (default: 95%).</p>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    className="w-32"
                    value={slaForm.hmdaCompletenessGoal}
                    onChange={e => setSlaForm(f => ({ ...f, hmdaCompletenessGoal: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {/* ── Loan Modification Expiry ─────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  Loan Modification Expiry
                </CardTitle>
                <CardDescription>Pending modification requests older than this many days are automatically rejected by the nightly job, keeping the queue clean.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Global Fallback Expiry (days)</Label>
                  <p className="text-xs text-muted-foreground">Default expiry window applied to any modification type that does not have a per-type override below. Requests not actioned within this window are auto-rejected.</p>
                  <Input
                    type="number" min={1} max={365} step={1} placeholder="e.g. 30" className="max-w-[160px]"
                    value={slaForm.modificationExpiryDays}
                    onChange={e => setSlaForm(f => ({ ...f, modificationExpiryDays: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Per-Type Expiry Overrides (days)</Label>
                  <p className="text-xs text-muted-foreground">Leave blank to use the global fallback. Forbearance defaults to 14 days as it is time-sensitive.</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {([
                      { key: "modExpiryRateChange", label: "Rate Change" },
                      { key: "modExpiryTermExtension", label: "Term Extension" },
                      { key: "modExpiryPrincipalAdj", label: "Principal Adj." },
                      { key: "modExpiryForbearance", label: "Forbearance" },
                      { key: "modExpiryOther", label: "Other" },
                    ] as { key: keyof typeof slaForm; label: string }[]).map(({ key, label }) => (
                      <div key={key} className="space-y-1">
                        <Label className="text-xs">{label}</Label>
                        <Input
                          type="number" min={1} max={365} step={1} placeholder="—"
                          value={slaForm[key]}
                          onChange={e => setSlaForm(f => ({ ...f, [key]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveModificationExpirySettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Expiry Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Bell className="w-4 h-4 text-indigo-500" />
                  Syndication Closing Reminder
                </CardTitle>
                <CardDescription>How many days before a syndication room's closing deadline the daily reminder email fires to uncommitted participants (invited or reviewing). Default is 5 days.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Reminder Lead-Time (days)</Label>
                  <p className="text-xs text-muted-foreground">Participants who have not yet committed will receive a reminder email this many days before the closing deadline.</p>
                  <Input
                    type="number" min={1} max={30} step={1} placeholder="e.g. 5" className="max-w-[160px]"
                    value={slaForm.syndicationReminderDays}
                    onChange={e => setSlaForm(f => ({ ...f, syndicationReminderDays: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSyndicationReminderSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Reminder Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* ── Support Inbox SLA Settings ─────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-teal-600" />
                  <CardTitle className="text-base">Support Inbox SLA Thresholds</CardTitle>
                </div>
                <CardDescription>Configure when borrower support tickets are flagged as overdue or escalated, and how long after resolution they are automatically closed.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label>Warn after (hours)</Label>
                    <p className="text-xs text-muted-foreground">Ticket turns amber after this many hours without resolution.</p>
                    <Input
                      type="number" min={1} max={720} step={1} placeholder="e.g. 24" className="max-w-[140px]"
                      value={supportSlaForm.slaWarnHours}
                      onChange={e => setSupportSlaForm(f => ({ ...f, slaWarnHours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Escalate after (hours)</Label>
                    <p className="text-xs text-muted-foreground">Ticket turns red after this many hours without resolution.</p>
                    <Input
                      type="number" min={1} max={720} step={1} placeholder="e.g. 72" className="max-w-[140px]"
                      value={supportSlaForm.slaEscalateHours}
                      onChange={e => setSupportSlaForm(f => ({ ...f, slaEscalateHours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Auto-close after (days)</Label>
                    <p className="text-xs text-muted-foreground">Resolved tickets are automatically closed after this many days of inactivity.</p>
                    <Input
                      type="number" min={1} max={365} step={1} placeholder="e.g. 7" className="max-w-[140px]"
                      value={supportSlaForm.supportAutoCloseDays}
                      onChange={e => setSupportSlaForm(f => ({ ...f, supportAutoCloseDays: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={saveSupportSlaSettings} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save SLA Settings</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <CardTitle className="text-base">Fee Reminder Email Template</CardTitle>
                </div>
                <CardDescription>Customise the automated reminder email sent to borrowers with outstanding fees. Use tokens like <code className="text-xs bg-muted px-1 rounded">&#123;&#123;borrowerName&#125;&#125;</code>, <code className="text-xs bg-muted px-1 rounded">&#123;&#123;loanNumber&#125;&#125;</code>, <code className="text-xs bg-muted px-1 rounded">&#123;&#123;amount&#125;&#125;</code>, <code className="text-xs bg-muted px-1 rounded">&#123;&#123;daysOverdue&#125;&#125;</code>.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Enable Automated Fee Reminders</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">When enabled, the system emails borrowers daily at 08:00 UTC when their fees are approaching the alert threshold.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeeReminderTemplateForm(f => ({ ...f, feeReminderEnabled: !f.feeReminderEnabled }))}
                    className="flex-shrink-0"
                  >
                    {feeReminderTemplateForm.feeReminderEnabled
                      ? <ToggleRight className="w-8 h-8 text-emerald-500" />
                      : <ToggleLeft className="w-8 h-8 text-muted-foreground" />}
                  </button>
                </div>
                {feeReminderTemplateForm.feeReminderEnabled && (
                  <>
                  <div className="space-y-1.5">
                    <Label>Send Reminder (days before alert threshold)</Label>
                    <p className="text-xs text-muted-foreground">Send the reminder this many days before the pending fee alert threshold is reached. E.g. if alert threshold is 30 days and this is 7, reminders fire at 23 days.</p>
                    <Input
                      type="number" min={1} max={365} step={1} placeholder="e.g. 7"
                      value={feeReminderTemplateForm.feeReminderDays}
                      onChange={e => setFeeReminderTemplateForm(f => ({ ...f, feeReminderDays: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Minimum Days Between Reminders (Frequency Cap)</Label>
                    <p className="text-xs text-muted-foreground">Prevent the cron from re-sending a reminder to the same borrower within this many days. E.g. set to 7 to send at most once per week per deal.</p>
                    <Input
                      type="number" min={1} max={90} step={1} placeholder="e.g. 7"
                      value={feeReminderTemplateForm.feeReminderIntervalDays}
                      onChange={e => setFeeReminderTemplateForm(f => ({ ...f, feeReminderIntervalDays: e.target.value }))}
                    />
                  </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label>Email Subject</Label>
                  <p className="text-xs text-muted-foreground">Supports tokens: &#123;&#123;loanNumber&#125;&#125;, &#123;&#123;borrowerName&#125;&#125;</p>
                  <Input
                    placeholder="Reminder: Outstanding Fees \u2014 Loan {{loanNumber}}"
                    value={feeReminderTemplateForm.feeReminderEmailSubject}
                    onChange={e => setFeeReminderTemplateForm(f => ({ ...f, feeReminderEmailSubject: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email Body (HTML)</Label>
                  <p className="text-xs text-muted-foreground">Write HTML. Available tokens: &#123;&#123;borrowerName&#125;&#125;, &#123;&#123;loanNumber&#125;&#125;, &#123;&#123;amount&#125;&#125;, &#123;&#123;daysOverdue&#125;&#125;. Leave blank to use the system default template.</p>
                  <Textarea
                    placeholder="Leave blank to use the system default template…"
                    rows={8}
                    className="font-mono text-xs"
                    value={feeReminderTemplateForm.feeReminderEmailBody}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFeeReminderTemplateForm(f => ({ ...f, feeReminderEmailBody: e.target.value }))}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button variant="outline" size="sm" onClick={() => setShowFeeReminderPreview(true)}>
                    <ExternalLink className="w-4 h-4 mr-2" />Preview Email
                  </Button>
                  <Button onClick={saveFeeReminderTemplate} disabled={updateSettings.isPending} size="sm">
                    {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Reminder Template</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* ── Fee Reminder Email Preview Modal ─────────────────────── */}
            <Dialog open={showFeeReminderPreview} onOpenChange={setShowFeeReminderPreview}>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    Email Preview (Sample Data)
                  </DialogTitle>
                  <DialogDescription>
                    This is how the reminder email will appear to borrowers. Sample token values are used.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="rounded-md bg-muted px-3 py-2 text-sm">
                    <span className="font-medium text-muted-foreground">Subject: </span>
                    {(() => {
                      const tokens: Record<string, string> = {
                        borrowerName: "Jane Smith",
                        loanNumber: "LN-2025-001",
                        amount: "$3,500.00",
                        daysOverdue: "23",
                      };
                      return Object.entries(tokens).reduce(
                        (t, [k, v]) => t.replaceAll(`{{${k}}}`, v),
                        feeReminderTemplateForm.feeReminderEmailSubject || "Reminder: Outstanding Fees — Loan {{loanNumber}}"
                      );
                    })()}
                  </div>
                  <div className="rounded-md border overflow-hidden">
                    <div className="bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground font-medium border-b">Email Body</div>
                    <div className="p-4">
                      <iframe
                        srcDoc={(() => {
                          const tokens: Record<string, string> = {
                            borrowerName: "Jane Smith",
                            loanNumber: "LN-2025-001",
                            amount: "$3,500.00",
                            daysOverdue: "23",
                          };
                          const defaultBody = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="color:white;margin:0;font-size:22px">Fee Payment Reminder</h1></div><div style="background:#f8fafc;padding:24px 32px"><p>Dear {{borrowerName}},</p><p>This is a reminder that you have outstanding fees totalling <strong>{{amount}}</strong> on loan <strong>{{loanNumber}}</strong>.</p><p>These fees have been pending for <strong>{{daysOverdue}} day(s)</strong>. Please contact your lender to arrange payment at your earliest convenience.</p><p style="color:#64748b;font-size:12px;margin-top:24px">This is an automated reminder. Please do not reply to this email.</p></div></div>`;
                          const body = feeReminderTemplateForm.feeReminderEmailBody || defaultBody;
                          return Object.entries(tokens).reduce((t, [k, v]) => t.replaceAll(`{{${k}}}`, v), body);
                        })()}
                        className="w-full border-0"
                        style={{ minHeight: 320 }}
                        title="Email preview"
                        sandbox="allow-same-origin"
                      />
                    </div>
                  </div>
                  <div className="rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-2">
                    <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">Sample token values used in this preview</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-1">
                      {[['{{borrowerName}}','Jane Smith'],['{{loanNumber}}','LN-2025-001'],['{{amount}}','$3,500.00'],['{{daysOverdue}}','23']].map(([k,v]) => (
                        <p key={k} className="text-xs text-amber-700 dark:text-amber-400"><code className="font-mono">{k}</code> → {v}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Jurisdiction & Compliance</CardTitle>
                <CardDescription>Configure compliance settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Default Jurisdiction</Label>
                  <Select defaultValue={settings?.defaultJurisdiction ?? ""}>
                    <SelectTrigger><SelectValue placeholder="Select jurisdiction" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="US-CA">California (US)</SelectItem>
                      <SelectItem value="US-TX">Texas (US)</SelectItem>
                      <SelectItem value="US-FL">Florida (US)</SelectItem>
                      <SelectItem value="US-NY">New York (US)</SelectItem>
                      <SelectItem value="CA-ON">Ontario (Canada)</SelectItem>
                      <SelectItem value="CA-BC">British Columbia (Canada)</SelectItem>
                      <SelectItem value="CA-AB">Alberta (Canada)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Compliance Pack</Label>
                  <Select defaultValue={settings?.compliancePack ?? ""}>
                    <SelectTrigger><SelectValue placeholder="Select compliance pack" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="us-trid">US — TRID</SelectItem>
                      <SelectItem value="us-general">US — General Private Lending</SelectItem>
                      <SelectItem value="ca-cost-of-borrowing">Canada — Cost of Borrowing</SelectItem>
                      <SelectItem value="ca-ontario-fsra">Ontario — FSRA</SelectItem>
                      <SelectItem value="ca-bc-bcfsa">BC — BCFSA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={() => toast.info("Compliance settings saved")} variant="outline">
                  <Save className="w-4 h-4 mr-2" />Save Compliance Settings
                </Button>
              </CardContent>
            </Card>
            {/* ── Scheduled Report Failure Alert Threshold ─────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Report Failure Alert Threshold
                </CardTitle>
                <CardDescription>Set how many consecutive delivery failures trigger an owner notification for a scheduled report.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="consecutiveFailureThreshold">Consecutive Failure Threshold</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="consecutiveFailureThreshold"
                      type="number"
                      min={1}
                      max={20}
                      className="w-24"
                      defaultValue={settings?.consecutiveFailureThreshold ?? 3}
                      onBlur={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val) && val >= 1 && val <= 20) {
                          updateSettings.mutate({ tenantId, consecutiveFailureThreshold: val });
                        }
                      }}
                    />
                    <span className="text-sm text-muted-foreground">consecutive failures</span>
                  </div>
                  <p className="text-xs text-muted-foreground">After this many back-to-back failures for the same schedule, the platform owner receives an alert notification. Default is 3.</p>
                </div>
              </CardContent>
            </Card>
            {/* ── Audit Log Export ─────────────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Download className="w-4 h-4 text-blue-600" />
                  Audit Log Export
                </CardTitle>
                <CardDescription>Configure the automated audit log export schedule. Admins receive a CSV email attachment on the selected cadence.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b">
                  <div>
                    <p className="font-medium text-sm">Enable Automated Export</p>
                    <p className="text-xs text-muted-foreground">Send audit log CSV to all admins on the configured schedule</p>
                  </div>
                  <Switch
                    checked={settings?.auditLogExportEnabled ?? true}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, auditLogExportEnabled: v })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Export Cadence</Label>
                  <Select
                    value={settings?.auditLogExportCadence ?? "weekly"}
                    onValueChange={(v) => updateSettings.mutate({ tenantId, auditLogExportCadence: v as "daily" | "weekly" | "monthly" | "quarterly" })}
                    disabled={!(settings?.auditLogExportEnabled ?? true)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select cadence" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly (every Monday)</SelectItem>
                      <SelectItem value="monthly">Monthly (1st of month)</SelectItem>
                      <SelectItem value="quarterly">Quarterly (1st of quarter)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {(settings?.auditLogExportCadence ?? "weekly") === "daily" && "Covers the past 24 hours"}
                    {(settings?.auditLogExportCadence ?? "weekly") === "weekly" && "Covers the past 7 days, sent every Monday"}
                    {(settings?.auditLogExportCadence ?? "weekly") === "monthly" && "Covers the past 31 days, sent on the 1st of each month"}
                    {(settings?.auditLogExportCadence ?? "weekly") === "quarterly" && "Covers the past 90 days, sent on the 1st of Jan, Apr, Jul, Oct"}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Send Time (server timezone)</Label>
                  <Select
                    value={String(settings?.auditLogExportHour ?? 7)}
                    onValueChange={(v) => updateSettings.mutate({ tenantId, auditLogExportHour: parseInt(v) })}
                    disabled={!(settings?.auditLogExportEnabled ?? true)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select hour" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i.toString().padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Export email is sent at this hour on the scheduled day</p>
                </div>

                {/* ── Retention Days ── */}
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    Audit Log Retention (Days)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={3650}
                      className="w-32"
                      value={settings?.auditLogRetentionDays ?? 90}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val) && val >= 1 && val <= 3650) {
                          updateSettings.mutate({ tenantId, auditLogRetentionDays: val });
                        }
                      }}
                    />
                    <span className="text-sm text-muted-foreground">days</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Audit log entries older than this number of days are automatically deleted by the nightly retention job. Default: 90 days.</p>
                </div>
              </CardContent>
            </Card>

            {/* ── UX-53: Export Run History ──────────────────────────────────────── */}
            <Card className="border shadow-sm col-span-1 lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Download className="w-4 h-4 text-emerald-600" />
                  Export Run History
                </CardTitle>
                <CardDescription>A record of every on-demand CSV export performed by admins. Useful for compliance audits — shows who exported what and when.</CardDescription>
              </CardHeader>
              <CardContent>
                {exportRuns.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No exports yet. Use the Download CSV button on the Audit Log page to generate your first export.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground">
                          <th className="text-left py-2 pr-4 font-medium">Date &amp; Time</th>
                          <th className="text-left py-2 pr-4 font-medium">Exported By</th>
                          <th className="text-left py-2 pr-4 font-medium">Filter</th>
                          <th className="text-left py-2 pr-4 font-medium">Rows</th>
                          <th className="text-left py-2 pr-4 font-medium">Status</th>
                          <th className="text-left py-2 pr-4 font-medium">Delivery</th>
                          <th className="text-left py-2 font-medium">Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exportRuns.map((run: any) => {
                          const durationMs = run.completedAt && run.startedAt
                            ? new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()
                            : null;
                          const durationStr = durationMs != null
                            ? durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`
                            : "-";
                          const filterLabel = run.filterEntityType
                            ? `${run.filterEntityType}${run.filterAction ? ` / ${run.filterAction}` : ""}`
                            : run.filterSearch ? `search: "${run.filterSearch}"` : "All events";
                          return (
                            <tr key={run.id} className="border-b last:border-0 hover:bg-muted/30">
                              <td className="py-2 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                                {new Date(run.startedAt).toLocaleString()}
                              </td>
                              <td className="py-2 pr-4">
                                <div className="font-medium">{run.userName ?? "Unknown"}</div>
                                <div className="text-xs text-muted-foreground">{run.userEmail ?? ""}</div>
                              </td>
                              <td className="py-2 pr-4 text-xs">{filterLabel}</td>
                              <td className="py-2 pr-4 font-mono text-xs">{run.rowCount.toLocaleString()}</td>
                              <td className="py-2 pr-4">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                                  run.status === "success" ? "bg-emerald-100 text-emerald-700" :
                                  run.status === "cancelled" ? "bg-amber-100 text-amber-700" :
                                  "bg-red-100 text-red-700"
                                }`}>
                                  {run.status === "success" ? "✓ Success" : run.status === "cancelled" ? "⊘ Cancelled" : "✗ Error"}
                                </span>
                              </td>
                              <td className="py-2 pr-4">
                                {run.deliveryStatus === "delivered" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">✓ Delivered</span>
                                ) : run.deliveryStatus === "bounced" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">✗ Bounced</span>
                                ) : run.status === "success" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">⏳ Pending</span>
                                ) : null}
                              </td>
                              <td className="py-2 text-xs text-muted-foreground">
                                <div className="flex items-center gap-2">
                                  <span>{durationStr}</span>
                                  {(run.status === "error" || run.status === "cancelled") && (
                                    <button
                                      onClick={() => handleRetryExport(run)}
                                      disabled={retryingRunId === run.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                                    >
                                      {retryingRunId === run.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                                      Retry
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── PDF Report Branding ──────────────────────────────────────────────────── */}
            <Card className="border shadow-sm col-span-1 lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    PDF Report Branding
                  </CardTitle>
                  <CardDescription>Customize the lender name, NMLS number, and compliance disclaimer that appear on exported credit bureau PDFs.</CardDescription>
                </div>
                <Button size="sm" onClick={() => updateSettings.mutate({ tenantId, pdfLenderName: pdfBrandForm.lenderName || null, pdfNmlsNumber: pdfBrandForm.nmlsNumber || null, pdfDisclaimerText: pdfBrandForm.disclaimerText || null })} disabled={updateSettings.isPending} className="gap-1.5">
                  {updateSettings.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Branding
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Lender Name</Label>
                    <Input
                      placeholder="e.g. Acme Capital LLC"
                      value={pdfBrandForm.lenderName}
                      onChange={(e) => setPdfBrandForm(f => ({ ...f, lenderName: e.target.value }))}
                    />
                    <p className="text-xs text-muted-foreground">Appears in the PDF header and footer. Defaults to “LendAutomate” if blank.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>NMLS Number</Label>
                    <Input
                      placeholder="e.g. 123456"
                      value={pdfBrandForm.nmlsNumber}
                      onChange={(e) => setPdfBrandForm(f => ({ ...f, nmlsNumber: e.target.value }))}
                    />
                    <p className="text-xs text-muted-foreground">Displayed as “NMLS# 123456” below the lender name.</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Compliance Disclaimer</Label>
                  <Textarea
                    className="min-h-[80px]"
                    placeholder="This report is confidential and intended solely for the use of the named lender..."
                    value={pdfBrandForm.disclaimerText}
                    onChange={(e) => setPdfBrandForm(f => ({ ...f, disclaimerText: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Printed in the PDF footer. A default FCRA-compliant disclaimer is used if left blank.</p>
                </div>
              </CardContent>
            </Card>

            {/* ── Sprint 83: Intake Form Branding ───────────────────────────────────────
                 Preview: style={{ backgroundColor: brandColor }} on header */}
            <Card className="border shadow-sm col-span-1 lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Palette className="w-4 h-4 text-indigo-600" />
                    Intake Form Branding
                  </CardTitle>
                  <CardDescription>Customise the logo and brand colour shown on your public intake form so borrowers see your identity, not the default LendAutomate shell. <a href="/intake-forms" className="text-primary underline">Open Form Builder</a> to manage fields.</CardDescription>
                </div>
                <Button
                  size="sm"
                  onClick={() => updateSettings.mutate({ tenantId, intakeFormBrandColor: intakeFormBrandForm.brandColor || null, intakeDiffThreshold: intakeFormBrandForm.intakeDiffThreshold } as any)}
                  disabled={updateSettings.isPending}
                  className="gap-1.5"
                >
                  {updateSettings.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Branding
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Sprint 87: Two-column layout — controls left, Live Preview right */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* ── Controls column ── */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label>Brand Colour</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          className="w-10 h-9 rounded border cursor-pointer"
                          value={intakeFormBrandForm.brandColor}
                          onChange={(e) => setIntakeFormBrandForm(f => ({ ...f, brandColor: e.target.value }))}
                        />
                        <Input
                          placeholder="#1e3a5f"
                          className="font-mono text-sm"
                          value={intakeFormBrandForm.brandColor}
                          onChange={(e) => setIntakeFormBrandForm(f => ({ ...f, brandColor: e.target.value }))}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">Applied to the form header, card title, and submit button on the public intake form.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Logo</Label>
                      {intakeFormBrandForm.logoUrl && (
                        <img src={intakeFormBrandForm.logoUrl} alt="Intake form logo" className="h-10 object-contain mb-1" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="block text-sm text-muted-foreground file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) { setIntakeFormLogoFile(file); handleIntakeFormLogoUpload(file); }
                        }}
                      />
                      {uploadIntakeFormLogo.isPending && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" />Uploading…</p>
                      )}
                      <p className="text-xs text-muted-foreground">PNG or SVG recommended. Displayed above the form title on the public URL.</p>
                    </div>
                    {/* Sprint 95: Diff highlight threshold */}
                    <div className="space-y-1.5">
                      <Label>Diff highlight threshold (characters)</Label>
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        placeholder="0"
                        className="w-32"
                        value={intakeFormBrandForm.intakeDiffThreshold}
                        onChange={(e) => setIntakeFormBrandForm(f => ({ ...f, intakeDiffThreshold: Math.max(0, parseInt(e.target.value) || 0) }))}
                      />
                      <p className="text-xs text-muted-foreground">Minimum character difference before a field is highlighted amber in the submission diff drawer. Set to 0 to highlight any difference.</p>
                    </div>
                  </div>

                  {/* ── Sprint 91: Live Preview column with mobile phone frame ── */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Live Preview</p>
                      {/* Sprint 93: Dark/light toggle button */}
                      <button
                        type="button"
                        title={previewDark ? "Switch to light mode" : "Switch to dark mode"}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-muted border border-border"
                        onClick={togglePreviewDark}
                      >
                        {previewDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                        {previewDark ? "Light" : "Dark"}
                      </button>
                    </div>
                    {/* Sprint 91: Mobile phone frame */}
                    <div className="flex justify-center">
                      <div className="relative w-[280px] border-[6px] border-slate-800 rounded-[36px] overflow-hidden shadow-xl bg-background">
                        {/* Notch / speaker bar */}
                        <div className="bg-slate-800 flex justify-center items-center py-1.5">
                          <div className="w-16 h-1.5 rounded-full bg-slate-600" />
                        </div>
                        {/* Preview content inside phone frame */}
                        <div className={`border-0 rounded-none overflow-hidden ${previewDark ? "bg-gray-900" : "bg-muted/10"}`}>
                          {/* Preview header with brand colour */}
                          <div
                            className="px-4 pt-4 pb-3 flex flex-col items-center gap-2"
                            style={{ backgroundColor: intakeFormBrandForm.brandColor }}
                          >
                            {intakeFormBrandForm.logoUrl && (
                              <img
                                src={intakeFormBrandForm.logoUrl}
                                alt="Brand logo preview"
                                className="h-8 object-contain"
                              />
                            )}
                            <p className="text-sm font-bold text-white">Loan Application</p>
                          </div>
                          {/* Preview form body */}
                          <div className="px-4 py-3 space-y-2">
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">Full Name</p>
                              <div className="h-7 rounded border bg-background" />
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">Email Address</p>
                              <div className="h-7 rounded border bg-background" />
                            </div>
                            {/* Preview submit button with brand colour */}
                            <button
                              type="button"
                              className="w-full mt-1 py-1.5 rounded text-xs font-semibold text-white"
                              style={{ backgroundColor: intakeFormBrandForm.brandColor }}
                            >
                              Submit Application
                            </button>
                          </div>
                        </div>
                        {/* Bottom home bar */}
                        <div className="bg-slate-800 flex justify-center items-center py-1.5">
                          <div className="w-10 h-1 rounded-full bg-slate-600" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">This preview updates as you change the colour and logo above.</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ── Dispute Letter Template ──────────────────────────────────────────────── */}
            <Card className="border shadow-sm col-span-1 lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileSignature className="w-4 h-4 text-amber-600" />
                    Dispute Letter Template
                  </CardTitle>
                  <CardDescription>Customise the bureau address, opening paragraph, and closing statement used in auto-generated tradeline dispute letter PDFs.</CardDescription>
                </div>
                <Button
                  size="sm"
                  onClick={() => updateSettings.mutate({
                    tenantId,
                    disputeLetterBureauAddress: disputeLetterForm.bureauAddress || null,
                    disputeLetterOpening: disputeLetterForm.opening || null,
                    disputeLetterClosing: disputeLetterForm.closing || null,
                  } as any)}
                  disabled={updateSettings.isPending}
                  className="gap-1.5"
                >
                  {updateSettings.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Template
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Bureau Address</Label>
                  <Textarea
                    className="min-h-[72px] font-mono text-xs"
                    placeholder={`Equifax Information Services LLC\nP.O. Box 740256\nAtlanta, GA 30374`}
                    value={disputeLetterForm.bureauAddress}
                    onChange={(e) => setDisputeLetterForm(f => ({ ...f, bureauAddress: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">The credit bureau's mailing address printed at the top of the letter. A default Equifax address is used if blank.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Opening Paragraph</Label>
                  <Textarea
                    className="min-h-[96px]"
                    placeholder="I am writing to dispute the following information in my credit report. The items I dispute are inaccurate or incomplete..."
                    value={disputeLetterForm.opening}
                    onChange={(e) => setDisputeLetterForm(f => ({ ...f, opening: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Appears after the borrower's address block. Use <span className="font-mono">{`{borrowerName}`}</span> and <span className="font-mono">{`{date}`}</span> as placeholders.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Closing Statement</Label>
                  <Textarea
                    className="min-h-[72px]"
                    placeholder="Please investigate this matter and correct or delete the disputed item as soon as possible. Thank you for your assistance."
                    value={disputeLetterForm.closing}
                    onChange={(e) => setDisputeLetterForm(f => ({ ...f, closing: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Printed before the borrower's signature block. Defaults to a standard FCRA-compliant closing if blank.</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── AI Alert Thresholds ──────────────────────────────────────────────────── */}
          <AIAlertThresholdsCard tenantId={tenantId} />

          {/* ── Preset Auto-Renewal Policy ────────────────────────────────────────────── */}
          <Card className="border shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Filter Preset Auto-Renewal</CardTitle>
              <CardDescription>
                Automatically extend shared filter presets that are expiring within 24 hours,
                provided they have been applied at least the configured number of times in the past 30 days.
                Set to 0 to disable auto-renewal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Minimum uses in last 30 days to auto-renew (0 = disabled)</Label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    defaultValue={settings?.presetAutoRenewThreshold ?? 0}
                    onChange={(e) =>
                      setSettingsForm((f) => ({
                        ...f,
                        presetAutoRenewThreshold: Math.max(0, Math.min(1000, parseInt(e.target.value) || 0)),
                      }))
                    }
                    className="w-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                  <span className="text-xs text-muted-foreground">
                    {(settingsForm as any).presetAutoRenewThreshold === 0 ||
                    (settingsForm as any).presetAutoRenewThreshold === undefined
                      ? "Auto-renewal disabled"
                      : `Presets used ≥ ${
                          (settingsForm as any).presetAutoRenewThreshold
                        } times will be auto-renewed`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  The nightly cron runs at 02:00 UTC and extends qualifying presets by 30 days.
                </p>
              </div>
              <Button onClick={saveSettings} disabled={updateSettings.isPending}>
                {updateSettings.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
                ) : (
                  <><Save className="w-4 h-4 mr-2" />Save Settings</>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* ── Add-on Modules Section ──────────────────────────────────────────────── */}
          <AddOnModulesSection tenantId={tenantId} />
        </TabsContent>
        {/* ── Billing Tab ──────────────────────────────────────────────────────────── */}
        <TabsContent value="billing" className="mt-6">
          <BillingTab />
        </TabsContent>
        {/* ── Broker Portal Branding Tab ──────────────────────────────────────────── */}
        <TabsContent value="broker-portal" className="mt-6">
          <BrokerPortalBrandingTab />
        </TabsContent>
        <TabsContent value="investor-portal" className="mt-6">
          <InvestorPortalBrandingTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Broker Portal Branding Tab ────────────────────────────────────────────
// ── DNS Guide component ──────────────────────────────────────────────────────
function DnsGuide({ customDomain }: { customDomain: string }) {
  const [open, setOpen] = useState(false);
  const platformCname = `${window.location.hostname}`;
  const exampleHost = customDomain || "brokers.yourcompany.com";
  function copyText(text: string) {
    navigator.clipboard.writeText(text).then(() => toast.success("Copied to clipboard"));
  }
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 text-xs text-primary hover:underline focus:outline-none"
      >
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {open ? "Hide DNS setup guide" : "How to configure DNS (step-by-step)"}
      </button>
      {open && (
        <div className="mt-3 rounded-lg border border-border bg-muted/30 p-4 space-y-4 text-sm">
          <p className="text-muted-foreground text-xs">Follow these steps with your DNS provider (Cloudflare, GoDaddy, Route 53, etc.):</p>
          {/* Step 1 */}
          <div>
            <p className="font-medium text-xs mb-1.5">Step 1 — Create a CNAME record</p>
            <div className="rounded-md bg-background border border-border overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Type</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Name / Host</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Value / Points to</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">TTL</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3 py-2 font-mono font-semibold">CNAME</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono">{exampleHost.split(".")[0]}</span>
                        <button onClick={() => copyText(exampleHost.split(".")[0])} className="text-muted-foreground hover:text-foreground"><Copy className="w-3 h-3" /></button>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-primary">{platformCname}</span>
                        <button onClick={() => copyText(platformCname)} className="text-muted-foreground hover:text-foreground"><Copy className="w-3 h-3" /></button>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">Auto / 3600</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">If your DNS provider asks for a full hostname, use <span className="font-mono">{exampleHost}</span> as the Name field.</p>
          </div>
          {/* Step 2 */}
          <div>
            <p className="font-medium text-xs mb-1">Step 2 — Enter the hostname above</p>
            <p className="text-xs text-muted-foreground">Type <span className="font-mono">{exampleHost}</span> into the Custom Domain field and click Save Branding.</p>
          </div>
          {/* Step 3 */}
          <div>
            <p className="font-medium text-xs mb-1">Step 3 — Wait for DNS propagation</p>
            <p className="text-xs text-muted-foreground">DNS changes can take 5 minutes to 48 hours to propagate globally. You can check propagation at <a href="https://dnschecker.org" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">dnschecker.org</a>.</p>
          </div>
          {/* Cloudflare note */}
          <div className="rounded-md bg-amber-500/10 border border-amber-500/20 px-3 py-2">
            <p className="text-xs text-amber-700 dark:text-amber-400"><span className="font-semibold">Cloudflare users:</span> Set the proxy status to <span className="font-mono">DNS only</span> (grey cloud) for the CNAME record, not proxied (orange cloud), to avoid SSL conflicts.</p>
          </div>
        </div>
      )}
    </div>
  );
}


// ── Broker Email Notifications Toggle ────────────────────────────────────────
function BrokerEmailToggle() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const { data: settings } = trpc.tenants.getSettings.useQuery({ tenantId });
  const { data: emailStats } = trpc.broker.getEmailOptOutStats.useQuery();
  const updateSettings = trpc.tenants.updateSettings.useMutation({
    onSuccess: () => toast.success("Broker email notification setting saved"),
    onError: (e) => toast.error(e.message),
  });
  const sendTestEmail = trpc.brokerPortal.sendTestBrokerEmail.useMutation({
    onSuccess: (data) => toast.success(`Test email sent to ${data.to}`),
    onError: (e) => toast.error(`Failed to send test email: ${e.message}`),
  });
  const enabled = settings?.brokerSubmissionEmailsEnabled !== false;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between py-2">
        <div>
          <p className="text-sm font-medium">Broker Submission Status Emails</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Send automated emails to brokers when their submission status changes (submitted, under review, approved, declined, re-opened) or when a linked deal moves to a new pipeline stage.
          </p>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={(v) => updateSettings.mutate({ tenantId, brokerSubmissionEmailsEnabled: v })}
          disabled={updateSettings.isPending}
        />
      </div>
      {emailStats && emailStats.total > 0 && (
        <div className="flex items-center justify-between py-2 border-t border-border/50">
          <div>
            <p className="text-sm font-medium">Per-Broker Opt-out Summary</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Brokers who have individually disabled email notifications.
            </p>
          </div>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
            emailStats.optedOut === 0
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
          }`}>
            {emailStats.optedOut} of {emailStats.total} disabled
          </span>
        </div>
      )}
      {enabled && (
        <div className="flex items-center justify-between py-2 border-t border-border/50">
          <div>
            <p className="text-sm font-medium">Preview Notification Email</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Send a sample broker notification email to yourself to preview the template.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => sendTestEmail.mutate()}
            disabled={sendTestEmail.isPending}
          >
            {sendTestEmail.isPending ? "Sending…" : "Send Test Email"}
          </Button>
        </div>
      )}
    </div>
  );
}

function BrokerPortalBrandingTab() {
  const { data: branding, isLoading } = trpc.broker.getPortalBranding.useQuery();
  const utils = trpc.useUtils();

  const [form, setForm] = useState({
    brokerPortalEnabled: true,
    brokerPortalCompanyName: "",
    brokerPortalWelcomeMessage: "",
    brokerPortalSupportEmail: "",
    brokerPortalPrimaryColor: "#1e3a5f",
    brokerPortalAccentColor: "#3b82f6",
    brokerPortalLogoUrl: "",
    brokerPortalCustomDomain: "",
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (branding) {
      setForm({
        brokerPortalEnabled: branding.brokerPortalEnabled ?? true,
        brokerPortalCompanyName: branding.brokerPortalCompanyName ?? "",
        brokerPortalWelcomeMessage: branding.brokerPortalWelcomeMessage ?? "",
        brokerPortalSupportEmail: branding.brokerPortalSupportEmail ?? "",
        brokerPortalPrimaryColor: branding.brokerPortalPrimaryColor ?? "#1e3a5f",
        brokerPortalAccentColor: branding.brokerPortalAccentColor ?? "#3b82f6",
        brokerPortalLogoUrl: branding.brokerPortalLogoUrl ?? "",
        brokerPortalCustomDomain: branding.brokerPortalCustomDomain ?? "",
      });
      setDirty(false);
    }
  }, [branding]);

  function update(key: string, value: string | boolean) {
    setForm(f => ({ ...f, [key]: value }));
    setDirty(true);
  }

  const saveMutation = trpc.broker.updatePortalBranding.useMutation({
    onSuccess: () => {
      toast.success("Broker portal branding saved");
      utils.broker.getPortalBranding.invalidate();
      setDirty(false);
    },
    onError: (e) => toast.error(e.message),
  });

  function handleSave() {
    saveMutation.mutate({
      brokerPortalEnabled: form.brokerPortalEnabled,
      brokerPortalCompanyName: form.brokerPortalCompanyName || null,
      brokerPortalWelcomeMessage: form.brokerPortalWelcomeMessage || null,
      brokerPortalSupportEmail: form.brokerPortalSupportEmail || null,
      brokerPortalPrimaryColor: /^#[0-9A-Fa-f]{6}$/.test(form.brokerPortalPrimaryColor) ? form.brokerPortalPrimaryColor : null,
      brokerPortalAccentColor: /^#[0-9A-Fa-f]{6}$/.test(form.brokerPortalAccentColor) ? form.brokerPortalAccentColor : null,
      brokerPortalLogoUrl: form.brokerPortalLogoUrl || null,
      brokerPortalCustomDomain: form.brokerPortalCustomDomain || null,
    });
  }

  if (isLoading) return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />)}</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Enable / Disable */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Portal Access</CardTitle>
          <CardDescription>Control whether brokers can access the self-service portal.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Broker Portal Enabled</p>
              <p className="text-xs text-muted-foreground mt-0.5">When disabled, brokers cannot log in to the portal.</p>
            </div>
            <Switch
              checked={form.brokerPortalEnabled}
              onCheckedChange={v => update("brokerPortalEnabled", v)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Email Notifications */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Email Notifications</CardTitle>
          <CardDescription>Control automated email alerts sent to brokers when their submissions change status.</CardDescription>
        </CardHeader>
        <CardContent>
          <BrokerEmailToggle />
        </CardContent>
      </Card>
      {/* Identity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Identity &amp; Messaging</CardTitle>
          <CardDescription>Customise how your brand appears to brokers in the portal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Company Name (shown in portal header)</Label>
            <Input className="mt-1.5" placeholder="e.g. Acme Capital" value={form.brokerPortalCompanyName} onChange={e => update("brokerPortalCompanyName", e.target.value)} />
          </div>
          <div>
            <Label>Logo URL</Label>
            <Input className="mt-1.5" placeholder="https://cdn.example.com/logo.png" value={form.brokerPortalLogoUrl} onChange={e => update("brokerPortalLogoUrl", e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">Direct URL to your logo image (PNG or SVG recommended, max 200px height).</p>
          </div>
          <div>
            <Label>Welcome Message</Label>
            <textarea
              className="mt-1.5 w-full border rounded-md px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-1 focus:ring-ring"
              rows={3}
              placeholder="Welcome to our broker portal. Submit deals, track commissions, and view your performance."
              value={form.brokerPortalWelcomeMessage}
              onChange={e => update("brokerPortalWelcomeMessage", e.target.value)}
            />
          </div>
          <div>
            <Label>Support Email</Label>
            <Input className="mt-1.5" type="email" placeholder="support@yourcompany.com" value={form.brokerPortalSupportEmail} onChange={e => update("brokerPortalSupportEmail", e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">Shown in the portal footer and in notification emails.</p>
          </div>
        </CardContent>
      </Card>

      {/* Colours */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Colour Scheme</CardTitle>
          <CardDescription>Set the primary and accent colours for the broker portal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Primary Colour</Label>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="color"
                  value={form.brokerPortalPrimaryColor}
                  onChange={e => update("brokerPortalPrimaryColor", e.target.value)}
                  className="w-10 h-9 rounded border cursor-pointer"
                />
                <Input
                  value={form.brokerPortalPrimaryColor}
                  onChange={e => update("brokerPortalPrimaryColor", e.target.value)}
                  placeholder="#1e3a5f"
                  className="font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <Label>Accent Colour</Label>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="color"
                  value={form.brokerPortalAccentColor}
                  onChange={e => update("brokerPortalAccentColor", e.target.value)}
                  className="w-10 h-9 rounded border cursor-pointer"
                />
                <Input
                  value={form.brokerPortalAccentColor}
                  onChange={e => update("brokerPortalAccentColor", e.target.value)}
                  placeholder="#3b82f6"
                  className="font-mono text-sm"
                />
              </div>
            </div>
          </div>
          {/* Live preview */}
          <div
            className="rounded-lg p-4 mt-2"
            style={{ background: form.brokerPortalPrimaryColor || "#1e3a5f" }}
          >
            <p className="text-white text-sm font-semibold">{form.brokerPortalCompanyName || "Your Company"} — Broker Portal</p>
            <p className="text-white/70 text-xs mt-1">{form.brokerPortalWelcomeMessage || "Welcome to the broker portal."}</p>
            <div
              className="mt-3 inline-flex items-center px-3 py-1.5 rounded text-white text-xs font-medium"
              style={{ background: form.brokerPortalAccentColor || "#3b82f6" }}
            >
              Submit a Deal
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Custom Domain */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Custom Domain</CardTitle>
          <CardDescription>Optionally serve the broker portal from your own domain (requires DNS configuration).</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            placeholder="brokers.yourcompany.com"
            value={form.brokerPortalCustomDomain}
            onChange={e => update("brokerPortalCustomDomain", e.target.value)}
          />
          <DnsGuide customDomain={form.brokerPortalCustomDomain} />
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => window.open(`${window.location.origin}/broker-portal/login`, "_blank")}
        >
          <ExternalLink className="w-4 h-4 mr-2" /> Preview Portal
        </Button>
        <Button onClick={handleSave} disabled={!dirty || saveMutation.isPending}>
          {saveMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : <><Save className="w-4 h-4 mr-2" />Save Branding</>}
        </Button>
      </div>
    </div>
  );
}

// ── Investor Portal Branding Tab ─────────────────────────────────────────────
function InvestorPortalBrandingTab() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const utils = trpc.useUtils();
  const { data: branding, isLoading } = trpc.investorPortal.getBranding.useQuery({ tenantId });
  const [form, setForm] = useState({
    investorPortalEnabled: false,
    investorPortalCompanyName: "",
    investorPortalWelcomeMessage: "",
    investorPortalSupportEmail: "",
    investorPortalPrimaryColor: "#1e3a5f",
    investorPortalAccentColor: "#0d9488",
    investorPortalLogoUrl: "",
    investorPortalFooterText: "",
    investorPortalCustomDomain: "",
  });
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (branding) {
      setForm({
        investorPortalEnabled: branding.investorPortalEnabled ?? false,
        investorPortalCompanyName: branding.companyName ?? "",
        investorPortalWelcomeMessage: branding.welcomeMessage ?? "",
        investorPortalSupportEmail: branding.supportEmail ?? "",
        investorPortalPrimaryColor: branding.primaryColor ?? "#1e3a5f",
        investorPortalAccentColor: branding.accentColor ?? "#0d9488",
        investorPortalLogoUrl: branding.logoUrl ?? "",
        investorPortalFooterText: branding.footerText ?? "",
        investorPortalCustomDomain: branding.customDomain ?? "",
      });
      setDirty(false);
    }
  }, [branding]);
  function update(key: string, value: string | boolean) {
    setForm(f => ({ ...f, [key]: value }));
    setDirty(true);
  }
  const saveMutation = trpc.investorPortal.updateBranding.useMutation({
    onSuccess: () => {
      toast.success("Investor portal branding saved");
      utils.investorPortal.getBranding.invalidate();
      setDirty(false);
    },
    onError: (e) => toast.error(e.message),
  });
  function handleSave() {
    saveMutation.mutate({
      investorPortalEnabled: form.investorPortalEnabled,
      investorPortalCompanyName: form.investorPortalCompanyName || null,
      investorPortalWelcomeMessage: form.investorPortalWelcomeMessage || null,
      investorPortalSupportEmail: form.investorPortalSupportEmail || null,
      investorPortalPrimaryColor: /^#[0-9A-Fa-f]{6}$/.test(form.investorPortalPrimaryColor) ? form.investorPortalPrimaryColor : null,
      investorPortalAccentColor: /^#[0-9A-Fa-f]{6}$/.test(form.investorPortalAccentColor) ? form.investorPortalAccentColor : null,
      investorPortalLogoUrl: form.investorPortalLogoUrl || null,
      investorPortalFooterText: form.investorPortalFooterText || null,
      investorPortalCustomDomain: form.investorPortalCustomDomain || null,
    });
  }
  if (isLoading) return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
      ))}
    </div>
  );
  return (
    <div className="space-y-6">
      {/* Enable toggle */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Investor Portal Access</CardTitle>
          <CardDescription>Enable or disable the self-serve investor portal for your investors.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium">Portal Enabled</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                When disabled, investors see a maintenance message at the login page.
              </p>
            </div>
            <Switch
              checked={form.investorPortalEnabled}
              onCheckedChange={(v) => update("investorPortalEnabled", v)}
            />
          </div>
        </CardContent>
      </Card>
      {/* Identity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Portal Identity</CardTitle>
          <CardDescription>Customise how your investor portal presents your brand.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Company Name</Label>
            <Input
              className="mt-1.5"
              placeholder="e.g. Acme Capital"
              value={form.investorPortalCompanyName}
              onChange={e => update("investorPortalCompanyName", e.target.value)}
            />
          </div>
          <div>
            <Label>Logo URL</Label>
            <Input
              className="mt-1.5"
              placeholder="https://cdn.example.com/logo.png"
              value={form.investorPortalLogoUrl}
              onChange={e => update("investorPortalLogoUrl", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Direct URL to your logo image (PNG or SVG recommended, max 200px height).
            </p>
          </div>
          <div>
            <Label>Welcome Message</Label>
            <textarea
              className="mt-1.5 w-full border rounded-md px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-1 focus:ring-ring"
              rows={3}
              placeholder="Welcome to our investor portal. View your capital positions, distributions, and fund performance."
              value={form.investorPortalWelcomeMessage}
              onChange={e => update("investorPortalWelcomeMessage", e.target.value)}
            />
          </div>
          <div>
            <Label>Support Email</Label>
            <Input
              className="mt-1.5"
              type="email"
              placeholder="investors@yourcompany.com"
              value={form.investorPortalSupportEmail}
              onChange={e => update("investorPortalSupportEmail", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Shown in the portal footer and in OTP notification emails.
            </p>
          </div>
          <div>
            <Label>Footer Text</Label>
            <Input
              className="mt-1.5"
              placeholder="© 2025 Acme Capital. All rights reserved."
              value={form.investorPortalFooterText}
              onChange={e => update("investorPortalFooterText", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
      {/* Colours */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Colour Scheme</CardTitle>
          <CardDescription>Set the primary and accent colours for the investor portal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Primary Colour</Label>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="color"
                  value={form.investorPortalPrimaryColor}
                  onChange={e => update("investorPortalPrimaryColor", e.target.value)}
                  className="w-10 h-9 rounded border cursor-pointer"
                />
                <Input
                  value={form.investorPortalPrimaryColor}
                  onChange={e => update("investorPortalPrimaryColor", e.target.value)}
                  placeholder="#1e3a5f"
                  className="font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <Label>Accent Colour</Label>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="color"
                  value={form.investorPortalAccentColor}
                  onChange={e => update("investorPortalAccentColor", e.target.value)}
                  className="w-10 h-9 rounded border cursor-pointer"
                />
                <Input
                  value={form.investorPortalAccentColor}
                  onChange={e => update("investorPortalAccentColor", e.target.value)}
                  placeholder="#0d9488"
                  className="font-mono text-sm"
                />
              </div>
            </div>
          </div>
          {/* Live preview */}
          <div
            className="rounded-lg p-4 mt-2"
            style={{ background: form.investorPortalPrimaryColor || "#1e3a5f" }}
          >
            <p className="text-white text-sm font-semibold">
              {form.investorPortalCompanyName || "Your Company"} — Investor Portal
            </p>
            <p className="text-white/70 text-xs mt-1">
              {form.investorPortalWelcomeMessage || "Welcome to the investor portal."}
            </p>
            <div
              className="mt-3 inline-flex items-center px-3 py-1.5 rounded text-white text-xs font-medium"
              style={{ background: form.investorPortalAccentColor || "#0d9488" }}
            >
              View Portfolio
            </div>
          </div>
        </CardContent>
      </Card>
      {/* Custom Domain */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Custom Domain</CardTitle>
          <CardDescription>
            Serve the investor portal from your own subdomain (e.g.{" "}
            <code className="text-xs bg-muted px-1 rounded">investors.yourcompany.com</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Custom Domain</Label>
            <Input
              className="mt-1.5 font-mono text-sm"
              placeholder="investors.yourcompany.com"
              value={form.investorPortalCustomDomain}
              onChange={e => update("investorPortalCustomDomain", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Enter only the hostname — no <code>https://</code> prefix.
            </p>
          </div>
          {branding?.customDomain && (
            <div className="rounded-md border bg-muted/40 p-3 space-y-2">
              <div className="flex items-center gap-2">
                {branding.customDomainVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Pending DNS verification
                  </span>
                )}
              </div>
              {!branding.customDomainVerified && branding.customDomainTxtRecord && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Add the following DNS TXT record to verify ownership:</p>
                  <div className="rounded bg-background border px-3 py-2">
                    <p className="text-xs text-muted-foreground">Name</p>
                    <p className="text-xs font-mono">_lendautomate-verify.{branding.customDomain}</p>
                    <p className="text-xs text-muted-foreground mt-1">Value</p>
                    <p className="text-xs font-mono break-all">{branding.customDomainTxtRecord}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    DNS changes can take up to 48 hours to propagate. Contact support once the record is added.
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      {/* Save + preview */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => window.open(`${window.location.origin}/investor/login`, "_blank")}
        >
          <ExternalLink className="w-4 h-4 mr-2" /> Preview Portal
        </Button>
        <Button onClick={handleSave} disabled={!dirty || saveMutation.isPending}>
          {saveMutation.isPending
            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</>
            : <><Save className="w-4 h-4 mr-2" />Save Branding</>}
        </Button>
      </div>
    </div>
  );
}
