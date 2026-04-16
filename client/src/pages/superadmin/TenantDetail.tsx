import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft, Building2, Users, CreditCard, Activity,
  FileText, Briefcase, DollarSign, TrendingUp, BarChart3, Layers,
  Package, CheckCircle2, XCircle, Loader2, Save, Clock, ExternalLink, Copy, Check as CheckIcon
} from "lucide-react";
import { Link, useParams } from "wouter";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

// ─── Module definitions ────────────────────────────────────────────────────────
type ModuleKey =
  | "deals" | "loans" | "leads"
  | "funds" | "investors" | "syndication"
  | "collections" | "documents" | "reports"
  | "automation" | "workflowBuilder" | "integrations"
  | "taxForms" | "investorPortal" | "creditDecisioning"
  | "userManagement" | "rolesPermissions" | "auditLog";

interface ModuleDef {
  key: ModuleKey;
  label: string;
  description: string;
  category: string;
  core?: boolean;
}

const MODULES: ModuleDef[] = [
  { key: "deals", label: "Deals", description: "Pipeline management, deal stages, and underwriting", category: "Core", core: true },
  { key: "loans", label: "Loan Servicing", description: "Active loan management, payments, and amortization", category: "Core", core: true },
  { key: "leads", label: "Leads CRM", description: "Lead capture, scoring, and pipeline conversion", category: "Core", core: true },
  { key: "funds", label: "Fund Management", description: "Mortgage fund creation, AUM tracking, and distributions", category: "Funds & Investors" },
  { key: "investors", label: "Investors", description: "Investor profiles, KYC, and accreditation management", category: "Funds & Investors" },
  { key: "syndication", label: "Syndication", description: "Multi-lender deal syndication and participation", category: "Funds & Investors" },
  { key: "investorPortal", label: "Investor Portal", description: "Self-service investor dashboard and document access", category: "Funds & Investors" },
  { key: "collections", label: "Collections", description: "Delinquency tracking, notices, and workout plans", category: "Operations" },
  { key: "documents", label: "Document Tracker", description: "Document checklist, status tracking, and uploads", category: "Operations" },
  { key: "taxForms", label: "Tax Forms", description: "IRS 1098 and 1099-INT generation and filing", category: "Operations" },
  { key: "reports", label: "Reports & Analytics", description: "Portfolio intelligence, origination trends, and KPIs", category: "Intelligence" },
  { key: "creditDecisioning", label: "Credit Decisioning", description: "Configurable scorecards for automated deal scoring", category: "Intelligence" },
  { key: "automation", label: "Automation Engine", description: "Rule-based triggers on loan, deal, and fund events", category: "Automation" },
  { key: "workflowBuilder", label: "Workflow Builder", description: "Stage-based automation rules for deal pipelines", category: "Automation" },
  { key: "integrations", label: "Integrations", description: "Third-party API connections (e-sign, credit, KYC, etc.)", category: "Automation" },
  { key: "userManagement", label: "User Management", description: "Invite, manage, and deactivate tenant users", category: "Admin" },
  { key: "rolesPermissions", label: "Roles & Permissions", description: "Custom role definitions and access control", category: "Admin" },
  { key: "auditLog", label: "Audit Log", description: "Full audit trail of all platform actions", category: "Admin" },
  // ─── Add-on modules (available on any tier for an additional fee) ─────────
  { key: "copilotAccess", label: "Copilot AI (Add-on)", description: "AI-powered conversation search and deal intelligence", category: "Add-ons" },
  { key: "docAnnotation", label: "PDF Annotation Layer (Add-on)", description: "Highlight and comment on ingested documents", category: "Add-ons" },
  { key: "drawsAccess", label: "Draw Management (Add-on)", description: "Construction draw requests, inspections, and disbursements", category: "Add-ons" },
  { key: "escrowAccess", label: "Escrow Management (Add-on)", description: "Escrow account tracking and reconciliation", category: "Add-ons" },
  { key: "aiCredit", label: "AI Credit Intelligence (Add-on)", description: "Predictive deal scoring, risk alerts, and market benchmarks", category: "Add-ons" },
  { key: "smsAutomation", label: "SMS & Campaign Automation (Add-on)", description: "Twilio-powered SMS and drip campaign builder", category: "Add-ons" },
  { key: "compliancePack", label: "Compliance Pack (Add-on)", description: "HMDA module, loan tape export, and regulatory reports", category: "Add-ons" },
  { key: "whiteLabelAddon", label: "White Label (Add-on)", description: "Custom branding, domain, and logo for Originate/Lend tiers", category: "Add-ons" },
];

const CATEGORIES = ["Core", "Funds & Investors", "Operations", "Intelligence", "Automation", "Admin", "Add-ons"];

/// ─── Products Tab ──────────────────────────────────────────────
const PLAN_INCLUDED_MODULES: Record<string, string[]> = {
  // Legacy plan codes (kept for backward compatibility)
  starter: ["Deals", "Loan Servicing", "Leads CRM", "Collections", "Document Tracker", "Reports & Analytics", "User Management", "Audit Log"],
  professional: ["All Starter modules", "Fund Management", "Investors", "Automation Engine", "Workflow Builder", "Integrations", "Tax Forms", "Investor Portal", "Credit Decisioning", "Roles & Permissions"],
  enterprise: ["All Professional modules", "Syndication"],
  // New packaging tiers
  originate: ["Deals", "Loan Servicing", "Leads CRM", "Collections", "Document Tracker", "Reports & Analytics", "User Management", "Audit Log", "Borrower Portal", "Broker Portal", "5 Automation Rules"],
  lend: ["All Originate modules", "Fund Management", "Investors", "Unlimited Automation Rules", "Workflow Builder", "Copilot AI", "Draw Management", "Escrow", "Credit Decisioning", "Investor Portal", "Tax Forms", "Roles & Permissions"],
  fund: ["All Lend modules", "Syndication Rooms", "Co-lending", "White Label", "Priority Support"],
};

function ProductsTab({ tenantId, subscription }: {
  tenantId: number;
  subscription?: { planName?: string | null; planCode?: string | null } | null;
}) {
  const { data: products, isLoading, refetch } = trpc.superAdmin.getTenantProducts.useQuery({ tenantId });
  const [localState, setLocalState] = useState<Record<string, boolean>>({});
  const [isDirty, setIsDirty] = useState(false);

  const updateMutation = trpc.superAdmin.updateTenantProducts.useMutation({
    onSuccess: () => {
      toast.success("Product configuration saved");
      setIsDirty(false);
      setLocalState({});
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const getModuleState = (key: ModuleKey): boolean => {
    if (key in localState) return localState[key];
    return (products as Record<string, boolean> | undefined)?.[key] ?? true;
  };

  const toggleModule = (key: ModuleKey, value: boolean) => {
    setLocalState((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = () => {
    if (!isDirty) return;
    updateMutation.mutate({ tenantId, products: localState });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  const enabledCount = MODULES.filter((m) => getModuleState(m.key)).length;
  const planCode = subscription?.planCode?.toLowerCase();
  const planModules = planCode ? PLAN_INCLUDED_MODULES[planCode] : null;

  const applyPlanDefaults = () => {
    if (!planCode) return;
    const PLAN_DEFAULTS: Record<string, Partial<Record<string, boolean>>> = {
      // Legacy plan codes (kept for backward compatibility)
      starter: { deals: true, loans: true, leads: true, funds: false, investors: false, syndication: false, collections: true, documents: true, reports: true, automation: false, workflowBuilder: false, integrations: false, taxForms: false, investorPortal: false, creditDecisioning: false, userManagement: true, rolesPermissions: false, auditLog: true, copilotAccess: false, docAnnotation: false, draws: false, escrow: false, aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false },
      professional: { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: false, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true, copilotAccess: true, docAnnotation: true, draws: true, escrow: true, aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false },
      enterprise: { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: true, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true, copilotAccess: true, docAnnotation: true, draws: true, escrow: true, aiCredit: true, smsAutomation: true, compliancePack: true, whiteLabelAddon: true },
      // New packaging tiers
      originate: { deals: true, loans: true, leads: true, funds: false, investors: false, syndication: false, collections: true, documents: true, reports: true, automation: true, workflowBuilder: false, integrations: false, taxForms: false, investorPortal: false, creditDecisioning: false, userManagement: true, rolesPermissions: false, auditLog: true, copilotAccess: false, docAnnotation: false, draws: false, escrow: false, aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false },
      lend: { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: false, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true, copilotAccess: true, docAnnotation: true, draws: true, escrow: true, aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: false },
      fund: { deals: true, loans: true, leads: true, funds: true, investors: true, syndication: true, collections: true, documents: true, reports: true, automation: true, workflowBuilder: true, integrations: true, taxForms: true, investorPortal: true, creditDecisioning: true, userManagement: true, rolesPermissions: true, auditLog: true, copilotAccess: true, docAnnotation: true, draws: true, escrow: true, aiCredit: false, smsAutomation: false, compliancePack: false, whiteLabelAddon: true },
    };
    const defaults = PLAN_DEFAULTS[planCode];
    if (defaults) {
      setLocalState(defaults as Record<string, boolean>);
      setIsDirty(true);
      toast.success(`Applied ${subscription?.planName ?? planCode} plan defaults`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plan context banner */}
      {subscription?.planName && (
        <div className="flex items-center justify-between p-3 rounded-xl bg-violet-950/40 border border-violet-800/40">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-violet-600/20 flex items-center justify-center">
              <Package className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-violet-300">{subscription.planName} Plan</p>
              {planModules && (
                <p className="text-[10px] text-violet-500 mt-0.5">
                  Includes: {planModules.slice(0, 3).join(", ")}{planModules.length > 3 ? ` +${planModules.length - 3} more` : ""}
                </p>
              )}
            </div>
          </div>
          {planCode && PLAN_INCLUDED_MODULES[planCode] && (
            <Button variant="outline" size="sm" onClick={applyPlanDefaults}
              className="text-violet-400 border-violet-700 hover:bg-violet-900/30 text-xs gap-1.5">
              Apply Plan Defaults
            </Button>
          )}
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-slate-300 text-sm">
            Enable or disable platform modules for this tenant.{" "}
            <span className="text-slate-500">Core modules cannot be disabled.</span>
          </p>
          <p className="text-slate-500 text-xs mt-1">{enabledCount} of {MODULES.length} modules enabled</p>
        </div>
        <div className="flex items-center gap-3">
          {isDirty && (
            <Button variant="ghost" size="sm" className="text-slate-400" onClick={() => { setLocalState({}); setIsDirty(false); }}>
              Reset
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={!isDirty || updateMutation.isPending} className="gap-2">
            {updateMutation.isPending ? <><Loader2 className="w-4 h-4 animate-spin" />Saving...</> : <><Save className="w-4 h-4" />Save Changes</>}
          </Button>
        </div>
      </div>
      {CATEGORIES.map((category) => (
        <div key={category}>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <span className="w-6 h-px bg-slate-700 inline-block" />{category}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MODULES.filter((m) => m.category === category).map((mod) => {
              const enabled = getModuleState(mod.key);
              return (
                <div key={mod.key} className={`flex items-start gap-4 p-4 rounded-xl border transition-colors ${
                  enabled ? "bg-slate-800/60 border-slate-700" : "bg-slate-900/40 border-slate-800 opacity-60"
                }`}>
                  <div className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    enabled ? "bg-violet-600/20" : "bg-slate-800"
                  }`}>
                    {enabled ? <CheckCircle2 className="w-4 h-4 text-violet-400" /> : <XCircle className="w-4 h-4 text-slate-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-white">{mod.label}</p>
                      {mod.core && <Badge className="text-[10px] px-1.5 bg-slate-700 text-slate-300 border-slate-600">Core</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>
                  </div>
                  <Switch
                    checked={enabled}
                    onCheckedChange={(v) => {
                      if (mod.core) { toast.info("Core modules cannot be disabled"); return; }
                      toggleModule(mod.key, v);
                    }}
                    disabled={mod.core}
                    className="flex-shrink-0 mt-0.5"
                  />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

const roleColors: Record<string, string> = {
  super_admin: "bg-violet-900/50 text-violet-400 border-violet-700",
  admin: "bg-indigo-900/50 text-indigo-400 border-indigo-700",
  user: "bg-slate-800 text-slate-400 border-slate-700",
};

const statusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  trial: "bg-amber-900/50 text-amber-400 border-amber-700",
  suspended: "bg-red-900/50 text-red-400 border-red-700",
  inactive: "bg-slate-800 text-slate-400 border-slate-700",
};

export default function TenantDetail() {
  const params = useParams<{ id: string }>();
  const tenantId = Number(params.id);
  const { data, isLoading } = trpc.superAdmin.getTenant.useQuery({ id: tenantId });
  const { data: usage, isLoading: usageLoading } = trpc.superAdmin.getTenantUsage.useQuery({ tenantId });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyToClipboard = useCallback((text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  }, []);
  const [retentionDaysInput, setRetentionDaysInput] = useState<number | null>(null);
  const [copilotThresholdInput, setCopilotThresholdInput] = useState<string>("");
  const updateRetentionMutation = trpc.superAdmin.updateTenantRetentionDays.useMutation({
    onSuccess: () => toast.success("Audit log retention updated"),
    onError: () => toast.error("Failed to update retention days"),
  });
  const updateCopilotThresholdMutation = trpc.superAdmin.updateTenantCopilotThreshold.useMutation({
    onSuccess: () => toast.success("Copilot threshold override saved"),
    onError: () => toast.error("Failed to update copilot threshold"),
  });

  if (isLoading) return <SuperAdminLayout><div className="p-8 text-center text-slate-400">Loading tenant details...</div></SuperAdminLayout>;
  if (!data) return <SuperAdminLayout><div className="p-8 text-center text-slate-400">Tenant not found</div></SuperAdminLayout>;

  const { tenant, users, subscription, recentAudit, auditLogRetentionDays } = data as any;
  const currentRetentionDays = retentionDaysInput ?? (auditLogRetentionDays ?? 90);

  const computeHealthScore = () => {
    if (!usage) return null;
    const loanScore = usage.totalLoans > 0 ? (usage.activeLoans / usage.totalLoans) * 40 : 0;
    const dealScore = Math.min(usage.pipelineDeals / 5, 1) * 30;
    const volumeScore = Math.min(usage.paymentVolume / 500000, 1) * 30;
    const total = Math.round(loanScore + dealScore + volumeScore);
    if (total >= 70) return { score: total, label: "Healthy", color: "bg-emerald-900/50 text-emerald-400 border-emerald-700", dot: "bg-emerald-400" };
    if (total >= 40) return { score: total, label: "Moderate", color: "bg-amber-900/50 text-amber-400 border-amber-700", dot: "bg-amber-400" };
    return { score: total, label: "At Risk", color: "bg-red-900/50 text-red-400 border-red-700", dot: "bg-red-400" };
  };
  const healthScore = computeHealthScore();
  const usageMetrics = [
    { label: "Total Loans", value: usage?.totalLoans ?? 0, sub: `${usage?.activeLoans ?? 0} active`, icon: FileText, color: "text-emerald-400", bg: "bg-emerald-900/20" },
    { label: "Pipeline Deals", value: usage?.pipelineDeals ?? 0, sub: `${usage?.totalDeals ?? 0} total deals`, icon: Briefcase, color: "text-indigo-400", bg: "bg-indigo-900/20" },
    { label: "Funds", value: usage?.totalFunds ?? 0, sub: `${usage?.totalInvestors ?? 0} investors`, icon: Layers, color: "text-violet-400", bg: "bg-violet-900/20" },
    { label: "Leads", value: usage?.totalLeads ?? 0, sub: "in CRM", icon: TrendingUp, color: "text-amber-400", bg: "bg-amber-900/20" },
    { label: "Payment Volume", value: `$${((usage?.paymentVolume ?? 0) / 1000).toFixed(0)}K`, sub: "total processed", icon: DollarSign, color: "text-cyan-400", bg: "bg-cyan-900/20" },
    { label: "Users", value: users.length, sub: "in tenant", icon: Users, color: "text-rose-400", bg: "bg-rose-900/20" },
  ];

  return (
    <SuperAdminLayout>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/super-admin/tenants">
            <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-600/20 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-violet-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{tenant.name}</h1>
              <p className="text-slate-400 text-sm">{tenant.subdomain}.lendautomate.com</p>
            </div>
          </div>
          <Badge className={`ml-2 ${statusColors[tenant.status] ?? ""}`}>{tenant.status}</Badge>
        </div>

        {/* Usage Dashboard */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Usage Dashboard</h2>
            {healthScore && (
              <Badge className={`ml-2 flex items-center gap-1.5 ${healthScore.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${healthScore.dot}`} />
                {healthScore.label} — {healthScore.score}/100
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {usageMetrics.map(({ label, value, sub, icon: Icon, color, bg }) => (
              <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                {usageLoading ? (
                  <div className="animate-pulse"><div className="h-3 bg-slate-700 rounded w-2/3 mb-2" /><div className="h-6 bg-slate-700 rounded w-1/2" /></div>
                ) : (
                  <>
                    <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center mb-2`}><Icon className={`w-3.5 h-3.5 ${color}`} /></div>
                    <p className="text-xl font-bold text-white">{value}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{label}</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Tabbed Detail */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-slate-900 border border-slate-800">
            <TabsTrigger value="overview" className="data-[state=active]:bg-slate-700 data-[state=active]:text-white text-slate-400 gap-2">
              <CreditCard className="w-3.5 h-3.5" />Overview
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-slate-700 data-[state=active]:text-white text-slate-400 gap-2">
              <Users className="w-3.5 h-3.5" />Users ({users.length})
            </TabsTrigger>
            <TabsTrigger value="products" className="data-[state=active]:bg-slate-700 data-[state=active]:text-white text-slate-400 gap-2">
              <Package className="w-3.5 h-3.5" />Products
            </TabsTrigger>
            <TabsTrigger value="activity" className="data-[state=active]:bg-slate-700 data-[state=active]:text-white text-slate-400 gap-2">
              <Activity className="w-3.5 h-3.5" />Activity
            </TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3"><CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2"><Building2 className="w-4 h-4 text-slate-400" />Tenant Details</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Name", value: tenant.name },
                    { label: "Subdomain", value: tenant.subdomain },
                    { label: "Country", value: tenant.country ?? "—" },
                    { label: "Currency", value: tenant.currency ?? "—" },
                    { label: "Created", value: tenant.createdAt ? format(new Date(tenant.createdAt), "MMM d, yyyy") : "—" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">{label}</span>
                      <span className="text-xs text-slate-200">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              {/* Copilot Zero-Result Alert Threshold Override */}
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                    <Activity className="w-4 h-4 text-slate-400" />
                    Copilot Alert Threshold
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-slate-500">Override the minimum zero-result occurrences before a query appears in Search Analytics alerts. Leave blank to use the global platform default.</p>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      placeholder="Global default"
                      className="w-28 bg-slate-800 border-slate-700 text-slate-200 text-xs h-8"
                      value={copilotThresholdInput}
                      onChange={(e) => setCopilotThresholdInput(e.target.value)}
                    />
                    <span className="text-xs text-slate-400">occurrences</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs ml-auto"
                      disabled={updateCopilotThresholdMutation.isPending}
                      onClick={() => {
                        const val = copilotThresholdInput === "" ? null : parseInt(copilotThresholdInput);
                        updateCopilotThresholdMutation.mutate({ tenantId, threshold: val });
                      }}
                    >
                      {updateCopilotThresholdMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      {copilotThresholdInput === "" ? "Clear Override" : "Save"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
              {/* Audit Log Retention Override */}
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    Audit Log Retention
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-slate-500">Override the number of days audit log entries are retained for this tenant. Default: 90 days.</p>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={3650}
                      className="w-28 bg-slate-800 border-slate-700 text-slate-200 text-xs h-8"
                      value={currentRetentionDays}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val)) setRetentionDaysInput(val);
                      }}
                    />
                    <span className="text-xs text-slate-400">days</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs ml-auto"
                      disabled={updateRetentionMutation.isPending}
                      onClick={() => {
                        if (currentRetentionDays >= 1 && currentRetentionDays <= 3650) {
                          updateRetentionMutation.mutate({ tenantId, auditLogRetentionDays: currentRetentionDays });
                        }
                      }}
                    >
                      {updateRetentionMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      Save
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3"><CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2"><CreditCard className="w-4 h-4 text-slate-400" />Subscription</CardTitle></CardHeader>
                <CardContent>
                  {subscription ? (
                    <div className="space-y-3">
                      {[
                        { label: "Plan", value: subscription.planName ?? "—" },
                        { label: "Status", value: <Badge className={`text-[10px] ${statusColors[subscription.status] ?? ""}`}>{subscription.status}</Badge> },
                        { label: "Billing", value: subscription.billingCycle },
                        { label: "Renews", value: subscription.currentPeriodEnd ? format(new Date(subscription.currentPeriodEnd), "MMM d, yyyy") : "—" },
                        { label: "Price", value: subscription.monthlyPrice ? `$${Number(subscription.monthlyPrice).toLocaleString()}/mo` : "—" },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">{label}</span>
                          <span className="text-xs text-slate-200">{value}</span>
                        </div>
                      ))}
                      {/* Stripe subscription link */}
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        {(subscription as any).stripeSubscriptionId ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 flex-shrink-0">Stripe Sub</span>
                            <div className="flex items-center gap-1 min-w-0">
                              <a
                                href={`https://dashboard.stripe.com/subscriptions/${(subscription as any).stripeSubscriptionId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-0.5 text-xs text-violet-400 hover:text-violet-300 font-mono truncate"
                                title={(subscription as any).stripeSubscriptionId}
                              >
                                {(subscription as any).stripeSubscriptionId.slice(0, 18)}…
                                <ExternalLink className="w-3 h-3 flex-shrink-0" />
                              </a>
                              <button
                                onClick={() => copyToClipboard((subscription as any).stripeSubscriptionId, 'sub')}
                                className="flex-shrink-0 p-0.5 rounded hover:bg-slate-700 text-slate-500 hover:text-slate-300 transition-colors"
                                title="Copy full Subscription ID"
                              >
                                {copiedKey === 'sub' ? <CheckIcon className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Stripe Sub</span>
                            <span className="text-xs text-slate-600 italic">Not linked</span>
                          </div>
                        )}
                        {(subscription as any).stripeCustomerId && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 flex-shrink-0">Stripe Customer</span>
                            <div className="flex items-center gap-1 min-w-0">
                              <a
                                href={`https://dashboard.stripe.com/customers/${(subscription as any).stripeCustomerId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-0.5 text-xs text-violet-400 hover:text-violet-300 font-mono truncate"
                                title={(subscription as any).stripeCustomerId}
                              >
                                {(subscription as any).stripeCustomerId.slice(0, 18)}…
                                <ExternalLink className="w-3 h-3 flex-shrink-0" />
                              </a>
                              <button
                                onClick={() => copyToClipboard((subscription as any).stripeCustomerId, 'cus')}
                                className="flex-shrink-0 p-0.5 rounded hover:bg-slate-700 text-slate-500 hover:text-slate-300 transition-colors"
                                title="Copy full Customer ID"
                              >
                                {copiedKey === 'cus' ? <CheckIcon className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No subscription assigned</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Users */}
          <TabsContent value="users">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3"><CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2"><Users className="w-4 h-4 text-slate-400" />Users ({users.length})</CardTitle></CardHeader>
              <CardContent className="p-0">
                {users.length === 0 ? (
                  <p className="text-sm text-slate-500 px-5 py-4">No users in this tenant</p>
                ) : (
                  <table className="w-full">
                    <thead><tr className="border-b border-slate-800">
                      <th className="text-left text-xs text-slate-400 font-medium px-5 py-2">User</th>
                      <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Role</th>
                      <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Status</th>
                      <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Last Login</th>
                    </tr></thead>
                    <tbody>
                      {users.map((user: any) => (
                        <tr key={user.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-indigo-600/30 flex items-center justify-center text-xs font-bold text-indigo-300">{user.name?.charAt(0)?.toUpperCase() ?? "?"}</div>
                              <div><p className="text-sm text-white">{user.name ?? "—"}</p><p className="text-xs text-slate-500">{user.email ?? "—"}</p></div>
                            </div>
                          </td>
                          <td className="px-4 py-3"><Badge className={`text-[10px] ${roleColors[user.role ?? "user"] ?? ""}`}>{user.role ?? "user"}</Badge></td>
                          <td className="px-4 py-3"><Badge className={`text-[10px] ${statusColors[user.status ?? "active"] ?? ""}`}>{user.status ?? "active"}</Badge></td>
                          <td className="px-4 py-3"><span className="text-xs text-slate-400">{user.lastSignedIn ? formatDistanceToNow(new Date(user.lastSignedIn), { addSuffix: true }) : "Never"}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Products */}
          <TabsContent value="products">
            <ProductsTab tenantId={tenantId} subscription={subscription} />
          </TabsContent>

          {/* Activity */}
          <TabsContent value="activity">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="pb-3"><CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2"><Activity className="w-4 h-4 text-slate-400" />Recent Activity</CardTitle></CardHeader>
              <CardContent className="p-0">
                {recentAudit.length === 0 ? (
                  <p className="text-sm text-slate-500 px-5 py-4">No audit entries</p>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {recentAudit.slice(0, 20).map((entry: any) => (
                      <div key={entry.id} className="flex items-center gap-3 px-5 py-2.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
                        <Badge variant="outline" className="text-[10px] px-1.5 border-slate-700 text-slate-400 capitalize">{entry.entityType}</Badge>
                        <span className="text-xs text-slate-300 flex-1">{entry.action}</span>
                        <span className="text-xs text-slate-500">{entry.createdAt ? formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true }) : ""}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </SuperAdminLayout>
  );
}
