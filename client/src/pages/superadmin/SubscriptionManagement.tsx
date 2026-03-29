import { useState, useRef } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, DollarSign, Users, FileText, HardDrive, Check, RefreshCw, Building2, Calendar, CheckSquare, Square, Trash2, Settings2, AlertTriangle, Download, CreditCard, ExternalLink, Link2Off } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

const subStatusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  expired: "bg-red-900/50 text-red-400 border-red-700",
  cancelled: "bg-slate-700/50 text-slate-400 border-slate-600",
  trial: "bg-amber-900/50 text-amber-400 border-amber-700",
};

// ─── Stripe Price Picker ─────────────────────────────────────────────────────
function StripePricePicker({ onSelect, onClose }: { onSelect: (priceId: string) => void; onClose: () => void }) {
  const { data: prices, isLoading, error } = trpc.superAdmin.fetchStripePrices.useQuery({});
  const [search, setSearch] = useState("");
  const filtered = (prices ?? []).filter(p =>
    p.id.toLowerCase().includes(search.toLowerCase()) ||
    (p.nickname ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (p.productName ?? "").toLowerCase().includes(search.toLowerCase())
  );
  return (
    <div className="mt-2 rounded-lg border border-violet-700/50 bg-slate-900 shadow-xl">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-slate-700">
        <span className="text-xs font-medium text-violet-300">Active Stripe Prices</span>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-xs">✕</button>
      </div>
      <div className="px-3 pt-2">
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name or ID…"
          className="h-7 text-xs bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
        />
      </div>
      <div className="max-h-52 overflow-y-auto px-1 py-2 space-y-0.5">
        {isLoading && <p className="text-xs text-slate-500 text-center py-4">Loading prices from Stripe…</p>}
        {error && <p className="text-xs text-red-400 text-center py-4">Failed to load: {error.message}</p>}
        {!isLoading && filtered.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No prices found</p>}
        {filtered.map(p => (
          <button
            key={p.id}
            onClick={() => onSelect(p.id)}
            className="w-full text-left px-3 py-2 rounded hover:bg-slate-800 transition-colors group"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {p.productName || p.nickname || p.id}
                </p>
                <p className="text-xs text-slate-500 font-mono truncate">{p.id}</p>
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="text-xs text-emerald-400 font-medium">
                  ${(p.amount / 100).toFixed(2)} {p.currency.toUpperCase()}
                </p>
                <p className="text-xs text-slate-500">{p.interval}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SubscriptionManagement() {
  const utils = trpc.useUtils();

  // Plan management state
  const [showCreate, setShowCreate] = useState(false);
  const [showPricePicker, setShowPricePicker] = useState(false);
  const [editPlan, setEditPlan] = useState<{
    id: number; name: string; monthlyPrice: number; annualPrice: number;
    maxUsers: number; maxLoans: number; maxFunds: number; maxStorageGb: number;
    features: string[]; isActive: boolean; stripePriceId: string;
  } | null>(null);
  const [newFeature, setNewFeature] = useState("");
  const [createForm, setCreateForm] = useState({
    name: "", code: "", monthlyPrice: 0, annualPrice: 0,
    maxUsers: 5, maxLoans: 50, maxFunds: 2, maxStorageGb: 10, features: [] as string[],
  });
  const [createFeatureInput, setCreateFeatureInput] = useState("");

  // Renewal state
  const [renewTarget, setRenewTarget] = useState<{ id: number; tenantName: string | null; planName: string | null; billingCycle: string | null } | null>(null);
  const [renewCycles, setRenewCycles] = useState("1");
  const [renewNotes, setRenewNotes] = useState("");

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);

  const bulkRenewMutation = trpc.superAdmin.bulkRenewSubscriptions.useMutation({
    onSuccess: (result) => {
      refetchSubs();
      setSelectedIds(new Set());
      setShowBulkConfirm(false);
      toast.success(`Bulk renewal complete: ${result.succeeded} renewed${result.failed > 0 ? `, ${result.failed} failed` : ""}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!subscriptions) return;
    if (selectedIds.size === subscriptions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(subscriptions.map(s => s.id)));
    }
  };

  const { data: plans, isLoading } = trpc.superAdmin.listPlans.useQuery();
  const { data: subscriptions, isLoading: subsLoading, refetch: refetchSubs } = trpc.superAdmin.listTenantSubscriptions.useQuery({ limit: 100 });

  const createMutation = trpc.superAdmin.createPlan.useMutation({
    onSuccess: () => {
      utils.superAdmin.listPlans.invalidate();
      setShowCreate(false);
      toast.success("Plan created");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.superAdmin.updatePlan.useMutation({
    onSuccess: () => {
      utils.superAdmin.listPlans.invalidate();
      setEditPlan(null);
      toast.success("Plan updated");
    },
    onError: (e) => toast.error(e.message),
  });

  const renewMutation = trpc.superAdmin.renewSubscription.useMutation({
    onSuccess: (result) => {
      refetchSubs();
      setRenewTarget(null);
      setRenewCycles("1");
      setRenewNotes("");
      toast.success(`Subscription renewed until ${format(new Date(result.newPeriodEnd), "MMM d, yyyy")}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const planTiers = [
    // Legacy plan codes
    { code: "starter", color: "from-slate-700 to-slate-800" },
    { code: "professional", color: "from-indigo-800 to-indigo-900" },
    { code: "enterprise", color: "from-violet-800 to-violet-900" },
    // New packaging tiers
    { code: "originate", color: "from-emerald-700 to-emerald-800" },
    { code: "lend", color: "from-blue-800 to-blue-900" },
    { code: "fund", color: "from-violet-800 to-violet-900" },
  ];

  // Pricing Manager state
  const [selectedPricingPlan, setSelectedPricingPlan] = useState<number | null>(null);
  const [deletePlanId, setDeletePlanId] = useState<number | null>(null);
  const [moduleEdits, setModuleEdits] = useState<Record<string, boolean | number>>({});
  const [moduleEditorCode, setModuleEditorCode] = useState<string | null>(null);
  const selectedPlan = plans?.find(p => p.id === selectedPricingPlan) ?? null;
  const { data: moduleDefaults, refetch: refetchModuleDefaults } = trpc.superAdmin.getPlanModuleDefaults.useQuery(
    { planCode: moduleEditorCode ?? "" },
    { enabled: !!moduleEditorCode }
  );
  const { data: tenantImpact } = trpc.superAdmin.getTenantsOnPlan.useQuery(
    { planId: selectedPricingPlan ?? 0 },
    { enabled: !!selectedPricingPlan }
  );
  const { data: changeLogData, refetch: refetchChangeLog } = trpc.superAdmin.getPlanModuleChangeLog.useQuery(
    { planCode: moduleEditorCode ?? "", planId: selectedPricingPlan ?? undefined },
    { enabled: !!moduleEditorCode }
  );
  const deletePlanMutation = trpc.superAdmin.deletePlan.useMutation({
    onSuccess: () => { utils.superAdmin.listPlans.invalidate(); setDeletePlanId(null); setSelectedPricingPlan(null); toast.success("Plan deleted"); },
    onError: (e) => toast.error(e.message),
  });
  const updateModulesMutation = trpc.superAdmin.updatePlanModuleDefaults.useMutation({
    onSuccess: (result) => { refetchModuleDefaults(); refetchChangeLog(); setModuleEdits({}); toast.success(`Module defaults updated for ${result.planCode}`); },
    onError: (e) => toast.error(e.message),
  });
  const MODULE_KEYS = [
    { key: "deals", label: "Deals / Origination" },
    { key: "loans", label: "Loan Servicing" },
    { key: "leads", label: "Leads CRM" },
    { key: "collections", label: "Collections" },
    { key: "documents", label: "Document Tracker" },
    { key: "reports", label: "Reports & Analytics" },
    { key: "userManagement", label: "User Management" },
    { key: "auditLog", label: "Audit Log" },
    { key: "funds", label: "Fund Management" },
    { key: "investors", label: "Investors" },
    { key: "investorPortal", label: "Investor Portal" },
    { key: "automation", label: "Automation Engine" },
    { key: "workflowBuilder", label: "Workflow Builder" },
    { key: "integrations", label: "Integrations" },
    { key: "taxForms", label: "Tax Forms" },
    { key: "creditDecisioning", label: "Credit Decisioning" },
    { key: "rolesPermissions", label: "Roles & Permissions" },
    { key: "drawsAccess", label: "Draws Access" },
    { key: "escrowAccess", label: "Escrow Access" },
    { key: "copilotAccess", label: "Copilot AI Search" },
    { key: "docAnnotation", label: "Doc Annotation" },
    { key: "syndication", label: "Syndication Rooms" },
    { key: "aiCredit", label: "AI Credit (Add-on)" },
    { key: "smsAutomation", label: "SMS Automation (Add-on)" },
    { key: "compliancePack", label: "Compliance Pack (Add-on)" },
    { key: "whiteLabelAddon", label: "White Label (Add-on)" },
  ];

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Subscriptions & Billing</h1>
            <p className="text-slate-400 text-sm mt-1">Manage pricing plans and tenant subscription renewals</p>
          </div>
          <Button onClick={() => setShowCreate(true)} className="bg-violet-600 hover:bg-violet-700">
            <Plus className="w-4 h-4 mr-2" /> New Plan
          </Button>
        </div>

        {/* Stripe not-configured banner */}
        {!isLoading && plans && plans.filter((p: any) => p.isActive && !p.stripePriceId).length > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 mb-6">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-300">Stripe billing not configured for some plans</p>
              <p className="text-xs text-amber-400/80 mt-0.5">
                The following active plans are missing a Stripe Price ID — tenant plan changes will not sync billing until these are set:
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {plans.filter((p: any) => p.isActive && !p.stripePriceId).map((p: any) => (
                  <span key={p.id} className="inline-flex items-center gap-1.5 text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-2.5 py-0.5">
                    <CreditCard className="w-3 h-3" />
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-xs text-amber-400/60 shrink-0 mt-0.5">Edit each plan to add its Stripe Price ID</p>
          </div>
        )}
        <Tabs defaultValue="plans">
          <TabsList className="bg-slate-800 border border-slate-700 mb-6">
            <TabsTrigger value="plans" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
              Plans ({plans?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
              Tenant Subscriptions ({subscriptions?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="pricing-manager" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
              <Settings2 className="w-3.5 h-3.5 mr-1.5 inline" /> Pricing Manager
            </TabsTrigger>
          </TabsList>

          {/* ── Plans Tab ── */}
          <TabsContent value="plans">
            {isLoading ? (
              <div className="grid grid-cols-3 gap-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Card key={i} className="bg-slate-900 border-slate-800 h-64 animate-pulse" />
                ))}
              </div>
            ) : plans?.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <DollarSign className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p>No subscription plans defined yet.</p>
                <Button onClick={() => setShowCreate(true)} className="mt-4 bg-violet-600 hover:bg-violet-700">
                  Create First Plan
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {plans?.map((plan) => {
                  const tier = planTiers.find(t => plan.code?.includes(t.code));
                  return (
                    <Card key={plan.id} className={`bg-gradient-to-br ${tier?.color ?? "from-slate-800 to-slate-900"} border-slate-700 relative overflow-hidden`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-white text-lg">{plan.name}</CardTitle>
                            <p className="text-xs text-slate-400 mt-0.5">{plan.code}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {plan.isActive ? (
                              <Badge className="bg-emerald-900/50 text-emerald-400 border-emerald-700 text-xs">Active</Badge>
                            ) : (
                              <Badge className="bg-slate-700 text-slate-400 border-slate-600 text-xs">Inactive</Badge>
                            )}
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-white"
                              onClick={() => setEditPlan({
                                id: plan.id, name: plan.name,
                                monthlyPrice: Number(plan.monthlyPrice), annualPrice: Number(plan.annualPrice),
                                maxUsers: plan.maxUsers, maxLoans: plan.maxLoans,
                                maxFunds: plan.maxFunds ?? 0, maxStorageGb: plan.maxStorageGb,
                                features: Array.isArray(plan.features) ? (plan.features as string[]) : (typeof plan.features === 'string' && plan.features ? (() => { try { return JSON.parse(plan.features as string); } catch { return []; } })() : []), isActive: plan.isActive ?? true,
                                stripePriceId: (plan as any).stripePriceId ?? "",
                              })}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="mb-4">
                          <span className="text-3xl font-bold text-white">${Number(plan.monthlyPrice).toLocaleString()}</span>
                          <span className="text-slate-400 text-sm">/mo</span>
                          <span className="text-slate-500 text-xs ml-2">${Number(plan.annualPrice).toLocaleString()}/yr</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <Users className="w-3.5 h-3.5 text-slate-500" /> {plan.maxUsers} users
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <FileText className="w-3.5 h-3.5 text-slate-500" /> {plan.maxLoans} loans
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <DollarSign className="w-3.5 h-3.5 text-slate-500" /> {plan.maxFunds ?? 0} funds
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <HardDrive className="w-3.5 h-3.5 text-slate-500" /> {plan.maxStorageGb} GB
                          </div>
                        </div>
                        {Array.isArray(plan.features) && plan.features.length > 0 && (
                          <div className="space-y-1.5 border-t border-slate-700/50 pt-3">
                            {(plan.features as string[]).slice(0, 4).map((f, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                                <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" /> {f}
                              </div>
                            ))}
                            {(plan.features as string[]).length > 4 && (
                              <p className="text-xs text-slate-500">+{(plan.features as string[]).length - 4} more features</p>
                            )}
                          </div>
                        )}
                        {/* Stripe billing indicator */}
                        <div className="mt-3 pt-3 border-t border-slate-700/50">
                          {(plan as any).stripePriceId ? (
                            <div className="flex items-center gap-1.5">
                              <CreditCard className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                              <span className="text-xs text-emerald-400 font-medium">Billing wired</span>
                              <span className="text-xs text-slate-500 font-mono truncate max-w-[120px]" title={(plan as any).stripePriceId}>
                                {(plan as any).stripePriceId}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Link2Off className="w-3 h-3 text-amber-500 flex-shrink-0" />
                              <span className="text-xs text-amber-500">No Stripe Price ID</span>
                              <span className="text-xs text-slate-600">— billing not synced</span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Pricing Manager Tab */}
          <TabsContent value="pricing-manager">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Select Plan</h3>
                {isLoading ? (
                  <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 bg-slate-800 rounded-lg animate-pulse" />)}</div>
                ) : (
                  (plans ?? []).map(plan => {
                    const isSelected = selectedPricingPlan === plan.id;
                    return (
                      <button
                        key={plan.id}
                        onClick={() => { setSelectedPricingPlan(plan.id); setModuleEditorCode(plan.code); setModuleEdits({}); }}
                        className={`w-full text-left rounded-lg border px-4 py-3 transition-all ${isSelected ? "border-violet-500 bg-violet-900/30" : "border-slate-700 bg-slate-800/50 hover:border-slate-600"}`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-white">{plan.name}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{plan.code}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-violet-300">${Number(plan.monthlyPrice).toLocaleString()}<span className="text-xs font-normal text-slate-500">/mo</span></p>
                            {plan.isActive ? <Badge className="bg-emerald-900/50 text-emerald-400 border-emerald-700 text-xs mt-0.5">Active</Badge> : <Badge className="bg-slate-700 text-slate-400 border-slate-600 text-xs mt-0.5">Inactive</Badge>}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="lg:col-span-2">
                {!selectedPlan ? (
                  <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                    <Settings2 className="w-10 h-10 mb-3 opacity-30" />
                    <p className="text-sm">Select a plan to manage pricing and module defaults</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <Card className="bg-slate-900 border-slate-700">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base text-white">{selectedPlan.name} &mdash; Pricing</CardTitle>
                          <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 hover:bg-red-900/20 h-7 px-2" onClick={() => setDeletePlanId(selectedPlan.id)}>
                            <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete Plan
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div>
                            <Label className="text-slate-300 text-xs">Monthly Price ($)</Label>
                            <Input type="number" defaultValue={Number(selectedPlan.monthlyPrice)} key={`monthly-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, monthlyPrice: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                          <div>
                            <Label className="text-slate-300 text-xs">Annual Price ($)</Label>
                            <Input type="number" defaultValue={Number(selectedPlan.annualPrice)} key={`annual-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, annualPrice: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                          <div>
                            <Label className="text-slate-300 text-xs">Max Users</Label>
                            <Input type="number" defaultValue={selectedPlan.maxUsers} key={`users-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, maxUsers: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                          <div>
                            <Label className="text-slate-300 text-xs">Max Loans</Label>
                            <Input type="number" defaultValue={selectedPlan.maxLoans} key={`loans-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, maxLoans: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                          <div>
                            <Label className="text-slate-300 text-xs">Max Funds</Label>
                            <Input type="number" defaultValue={selectedPlan.maxFunds ?? 0} key={`funds-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, maxFunds: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                          <div>
                            <Label className="text-slate-300 text-xs">Storage (GB)</Label>
                            <Input type="number" defaultValue={selectedPlan.maxStorageGb} key={`storage-${selectedPlan.id}`} onBlur={e => updateMutation.mutate({ id: selectedPlan.id, maxStorageGb: Number(e.target.value) })} className="mt-1 bg-slate-800 border-slate-700 text-white" />
                          </div>
                        </div>
                        {/* Read-only Stripe Price ID */}
                        <div className="col-span-2 mt-1">
                          <Label className="text-slate-300 text-xs flex items-center gap-1.5">
                            <CreditCard className="w-3 h-3 text-violet-400" /> Stripe Price ID
                          </Label>
                          {(selectedPlan as any).stripePriceId ? (
                            <div className="mt-1 flex items-center gap-2 px-3 py-2 rounded bg-slate-800/60 border border-slate-700">
                              <span className="font-mono text-xs text-violet-300 flex-1 truncate" title={(selectedPlan as any).stripePriceId}>{(selectedPlan as any).stripePriceId}</span>
                              <ExternalLink
                                className="w-3 h-3 text-slate-500 hover:text-violet-400 cursor-pointer flex-shrink-0"
                                onClick={() => window.open(`https://dashboard.stripe.com/prices/${(selectedPlan as any).stripePriceId}`, '_blank')}
                                title="Open in Stripe Dashboard"
                              />
                            </div>
                          ) : (
                            <div className="mt-1 flex items-center gap-2 px-3 py-2 rounded bg-amber-900/20 border border-amber-700/40">
                              <Link2Off className="w-3 h-3 text-amber-500 flex-shrink-0" />
                              <span className="text-xs text-amber-500 italic">No Stripe Price ID — billing sync disabled. Set it in the Plans tab → Edit Plan.</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3 pt-2 border-t border-slate-700">
                          <Switch checked={selectedPlan.isActive ?? true} onCheckedChange={v => updateMutation.mutate({ id: selectedPlan.id, isActive: v })} />
                          <Label className="text-slate-300 text-sm">Plan Active</Label>
                          {updateMutation.isPending && <span className="text-xs text-slate-500 ml-2">Saving…</span>}
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-slate-900 border-slate-700">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base text-white">Module Defaults for <span className="text-violet-400">{selectedPlan.code}</span></CardTitle>
                          {Object.keys(moduleEdits).length > 0 && (
                            <div className="flex items-center gap-2">
                              {tenantImpact && tenantImpact.activeTenantCount > 0 && (
                                <span className="text-xs text-amber-400 bg-amber-900/30 border border-amber-700/50 rounded px-2 py-1 flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  {tenantImpact.activeTenantCount} tenant{tenantImpact.activeTenantCount !== 1 ? 's' : ''} affected
                                </span>
                              )}
                              <Button size="sm" className="bg-violet-600 hover:bg-violet-700 h-7 px-3 text-xs" disabled={updateModulesMutation.isPending} onClick={() => updateModulesMutation.mutate({ planCode: selectedPlan.code, planId: selectedPlan.id, modules: moduleEdits })}>
                                {updateModulesMutation.isPending ? "Saving…" : `Save ${Object.keys(moduleEdits).length} change${Object.keys(moduleEdits).length > 1 ? "s" : ""}`}
                              </Button>
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">These defaults are applied when a tenant is assigned this plan. Individual tenants can still be overridden from the Tenant Detail page.</p>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {MODULE_KEYS.map(({ key, label }) => {
                            const currentDefault = moduleDefaults?.defaults?.[key];
                            const editedValue = moduleEdits[key];
                            const effectiveValue = editedValue !== undefined ? editedValue : currentDefault;
                            const isEnabled = effectiveValue === true || (typeof effectiveValue === "number" && effectiveValue > 0);
                            const isDirty = editedValue !== undefined;
                            return (
                              <div key={key} className={`flex items-center justify-between rounded-md px-3 py-2 border transition-colors ${isDirty ? "border-violet-600 bg-violet-900/20" : "border-slate-700/50 bg-slate-800/30"}`}>
                                <span className={`text-xs font-medium ${isEnabled ? "text-slate-200" : "text-slate-500"}`}>{label}</span>
                                <Switch checked={!!isEnabled} onCheckedChange={v => setModuleEdits(prev => ({ ...prev, [key]: v }))} />
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                    {/* ── Change History ── */}
                    {changeLogData && changeLogData.entries.length > 0 && (
                      <Card className="bg-slate-900 border-slate-800 mt-4">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm text-slate-300 flex items-center justify-between w-full">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-violet-400 inline-block"></span>
                              Module Change History
                              <span className="text-xs text-slate-500 font-normal">(last 50)</span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-xs text-slate-400 hover:text-white gap-1"
                              onClick={() => {
                                if (!changeLogData?.entries?.length) return;
                                const rows = [
                                  ["Timestamp", "Plan", "Module", "From", "To", "Changed By"].join(","),
                                  ...changeLogData.entries.map(e =>
                                    [
                                      new Date(e.changedAt).toISOString(),
                                      e.planCode ?? "",
                                      e.moduleName,
                                      e.fromValue ? "ON" : "OFF",
                                      e.toValue ? "ON" : "OFF",
                                      (e.changedByName ?? e.changedByEmail ?? "Unknown").replace(/,/g, " "),
                                    ].join(",")
                                  ),
                                ].join("\n");
                                const blob = new Blob([rows], { type: "text/csv" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `module-change-history-${new Date().toISOString().slice(0, 10)}.csv`;
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                            >
                              <Download className="w-3 h-3" /> Export CSV
                            </Button>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <div className="divide-y divide-slate-800">
                            {changeLogData.entries.map((entry) => (
                              <div key={entry.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-slate-800/40">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className={`text-xs px-1.5 py-0.5 rounded font-mono font-semibold ${
                                    entry.toValue ? "bg-emerald-900/40 text-emerald-400" : "bg-red-900/40 text-red-400"
                                  }`}>{entry.toValue ? "ON" : "OFF"}</span>
                                  <span className="text-sm text-slate-200 truncate">{entry.moduleName}</span>
                                  <span className="text-xs text-slate-500 hidden sm:inline">by {entry.changedByName ?? entry.changedByEmail ?? "Unknown"}</span>
                                </div>
                                <span className="text-xs text-slate-500 shrink-0 ml-2">
                                  {formatDistanceToNow(new Date(entry.changedAt), { addSuffix: true })}
                                </span>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}
              </div>
            </div>
            <Dialog open={!!deletePlanId} onOpenChange={(o) => { if (!o) setDeletePlanId(null); }}>
              <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-red-400">
                    <AlertTriangle className="w-5 h-5" /> Delete Plan
                  </DialogTitle>
                </DialogHeader>
                <div className="py-3">
                  <div className="bg-red-900/20 border border-red-800 rounded-lg p-3">
                    <p className="text-sm text-red-300">This will permanently delete the plan. Plans with active subscriptions cannot be deleted.</p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setDeletePlanId(null)} className="text-slate-400">Cancel</Button>
                  <Button className="bg-red-600 hover:bg-red-700" disabled={deletePlanMutation.isPending} onClick={() => deletePlanId && deletePlanMutation.mutate({ id: deletePlanId })}>
                    {deletePlanMutation.isPending ? "Deleting..." : "Delete Plan"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* ── Tenant Subscriptions Tab ── */}
          <TabsContent value="subscriptions">
            {/* Bulk action bar */}
            {selectedIds.size > 0 && (
              <div className="flex items-center justify-between bg-violet-900/30 border border-violet-700 rounded-lg px-4 py-3 mb-4">
                <span className="text-sm text-violet-300 font-medium">{selectedIds.size} subscription{selectedIds.size > 1 ? "s" : ""} selected</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white"
                    onClick={() => setSelectedIds(new Set())}>Clear</Button>
                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => setShowBulkConfirm(true)}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Bulk Renew ({selectedIds.size})
                  </Button>
                </div>
              </div>
            )}
            <Card className="bg-slate-900 border-slate-800">
              <CardContent className="p-0">
                {subsLoading ? (
                  <div className="p-8 text-center text-slate-400">Loading subscriptions...</div>
                ) : !subscriptions || subscriptions.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <DollarSign className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">No tenant subscriptions yet.</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="px-4 py-3 w-10">
                          <button onClick={toggleSelectAll} className="text-slate-400 hover:text-white">
                            {subscriptions && selectedIds.size === subscriptions.length
                              ? <CheckSquare className="w-4 h-4 text-violet-400" />
                              : <Square className="w-4 h-4" />}
                          </button>
                        </th>
                        <th className="text-left text-xs text-slate-400 font-medium px-5 py-3">Tenant</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Plan</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Status</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Billing</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Period End</th>
                        <th className="text-right text-xs text-slate-400 font-medium px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscriptions.map((sub) => {
                        const isExpiringSoon = sub.currentPeriodEnd
                          ? new Date(sub.currentPeriodEnd) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                          : false;
                        const isExpired = sub.currentPeriodEnd
                          ? new Date(sub.currentPeriodEnd) < new Date()
                          : false;
                        return (
                          <tr key={sub.id} className={`border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors ${selectedIds.has(sub.id) ? "bg-violet-900/10" : ""}`}>
                            <td className="px-4 py-4">
                              <button onClick={() => toggleSelect(sub.id)} className="text-slate-400 hover:text-violet-400">
                                {selectedIds.has(sub.id)
                                  ? <CheckSquare className="w-4 h-4 text-violet-400" />
                                  : <Square className="w-4 h-4" />}
                              </button>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-slate-500" />
                                <span className="text-sm font-medium text-white">{sub.tenantName ?? `Tenant #${sub.tenantId}`}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <span className="text-sm text-slate-300">{sub.planName ?? "—"}</span>
                            </td>
                            <td className="px-4 py-4">
                              <Badge className={`text-xs ${subStatusColors[sub.status ?? ""] ?? "bg-slate-700 text-slate-400"}`}>
                                {sub.status ?? "unknown"}
                              </Badge>
                            </td>
                            <td className="px-4 py-4">
                              <span className="text-xs text-slate-400 capitalize">{sub.billingCycle ?? "—"}</span>
                            </td>
                            <td className="px-4 py-4">
                              {sub.currentPeriodEnd ? (
                                <div>
                                  <span className={`text-xs font-medium ${isExpired ? "text-red-400" : isExpiringSoon ? "text-amber-400" : "text-slate-300"}`}>
                                    {format(new Date(sub.currentPeriodEnd), "MMM d, yyyy")}
                                  </span>
                                  <p className="text-xs text-slate-500">
                                    {isExpired ? "Expired" : formatDistanceToNow(new Date(sub.currentPeriodEnd), { addSuffix: true })}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center justify-end">
                                <Button size="sm" variant="ghost"
                                  className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/20 h-7 px-2"
                                  onClick={() => {
                                    setRenewTarget({ id: sub.id, tenantName: sub.tenantName, planName: sub.planName, billingCycle: sub.billingCycle });
                                    setRenewCycles("1");
                                    setRenewNotes("");
                                  }}>
                                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Renew
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ── Renew Subscription Dialog ── */}
      <Dialog open={!!renewTarget} onOpenChange={(o) => { if (!o) setRenewTarget(null); }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-emerald-400" /> Renew Subscription
            </DialogTitle>
          </DialogHeader>
          {renewTarget && (
            <div className="space-y-4 py-2">
              <div className="bg-slate-800 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium text-white">{renewTarget.tenantName}</span>
                </div>
                <p className="text-xs text-slate-400">{renewTarget.planName} plan · {renewTarget.billingCycle ?? "monthly"} billing</p>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Number of Cycles to Add</Label>
                <Select value={renewCycles} onValueChange={setRenewCycles}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-700">
                    {[1, 2, 3, 6, 12].map(n => (
                      <SelectItem key={n} value={String(n)}>
                        {n} {renewTarget.billingCycle === "annual" ? `year${n > 1 ? "s" : ""}` : `month${n > 1 ? "s" : ""}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Notes (optional)</Label>
                <Textarea value={renewNotes} onChange={e => setRenewNotes(e.target.value)}
                  placeholder="e.g. Paid via bank transfer on Feb 23, 2026"
                  className="mt-1 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 text-sm resize-none"
                  rows={2} />
              </div>
              <div className="bg-emerald-900/20 border border-emerald-800 rounded-lg p-3 flex items-start gap-2">
                <Calendar className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <p className="text-xs text-emerald-300">
                  This will extend the subscription by {renewCycles} {renewTarget.billingCycle === "annual" ? `year${Number(renewCycles) > 1 ? "s" : ""}` : `month${Number(renewCycles) > 1 ? "s" : ""}`} from the current period end (or today if expired). The renewal will be logged in the audit trail.
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenewTarget(null)} className="text-slate-400">Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={renewMutation.isPending}
              onClick={() => {
                if (!renewTarget) return;
                renewMutation.mutate({
                  subscriptionId: renewTarget.id,
                  cycles: Number(renewCycles),
                  notes: renewNotes || undefined,
                });
              }}>
              {renewMutation.isPending ? "Renewing..." : "Confirm Renewal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create Plan Dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Subscription Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Plan Name</Label>
                <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Professional" className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Plan Code</Label>
                <Input value={createForm.code} onChange={e => setCreateForm(f => ({ ...f, code: e.target.value.toLowerCase() }))}
                  placeholder="professional" className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Monthly Price ($)</Label>
                <Input type="number" value={createForm.monthlyPrice} onChange={e => setCreateForm(f => ({ ...f, monthlyPrice: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Annual Price ($)</Label>
                <Input type="number" value={createForm.annualPrice} onChange={e => setCreateForm(f => ({ ...f, annualPrice: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Max Users</Label>
                <Input type="number" value={createForm.maxUsers} onChange={e => setCreateForm(f => ({ ...f, maxUsers: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Max Loans</Label>
                <Input type="number" value={createForm.maxLoans} onChange={e => setCreateForm(f => ({ ...f, maxLoans: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Max Funds</Label>
                <Input type="number" value={createForm.maxFunds} onChange={e => setCreateForm(f => ({ ...f, maxFunds: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Storage (GB)</Label>
                <Input type="number" value={createForm.maxStorageGb} onChange={e => setCreateForm(f => ({ ...f, maxStorageGb: Number(e.target.value) }))}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Features</Label>
              <div className="flex gap-2 mt-1">
                <Input value={createFeatureInput} onChange={e => setCreateFeatureInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && createFeatureInput.trim()) {
                      setCreateForm(f => ({ ...f, features: [...f.features, createFeatureInput.trim()] }));
                      setCreateFeatureInput("");
                    }
                  }}
                  placeholder="Type a feature and press Enter"
                  className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 text-sm" />
                <Button type="button" variant="outline" size="sm" className="border-slate-700 text-slate-300"
                  onClick={() => {
                    if (createFeatureInput.trim()) {
                      setCreateForm(f => ({ ...f, features: [...f.features, createFeatureInput.trim()] }));
                      setCreateFeatureInput("");
                    }
                  }}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {createForm.features.map((f, i) => (
                  <Badge key={i} className="bg-violet-900/50 text-violet-300 border-violet-700 text-xs cursor-pointer"
                    onClick={() => setCreateForm(prev => ({ ...prev, features: prev.features.filter((_, idx) => idx !== i) }))}>
                    {f} ×
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreate(false)} className="text-slate-400">Cancel</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" disabled={createMutation.isPending || !createForm.name || !createForm.code}
              onClick={() => createMutation.mutate({ ...createForm })}>
              {createMutation.isPending ? "Creating..." : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Bulk Renew Confirmation Dialog ── */}
      <Dialog open={showBulkConfirm} onOpenChange={(o) => { if (!o) setShowBulkConfirm(false); }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-emerald-400" /> Bulk Renew Subscriptions
            </DialogTitle>
          </DialogHeader>
          <div className="py-3 space-y-3">
            <div className="bg-emerald-900/20 border border-emerald-800 rounded-lg p-3">
              <p className="text-sm text-emerald-300">
                You are about to renew <strong>{selectedIds.size}</strong> subscription{selectedIds.size > 1 ? "s" : ""} by one billing cycle each.
              </p>
              <p className="text-xs text-emerald-400/70 mt-1">Each subscription's period end will be extended by 30 days (monthly) or 365 days (annual). All renewals will be logged in the audit trail.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowBulkConfirm(false)} className="text-slate-400">Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={bulkRenewMutation.isPending}
              onClick={() => bulkRenewMutation.mutate({ subscriptionIds: Array.from(selectedIds) })}>
              {bulkRenewMutation.isPending ? "Renewing..." : `Renew ${selectedIds.size} Subscription${selectedIds.size > 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Plan Dialog ── */}
      {editPlan && (
        <Dialog open={!!editPlan} onOpenChange={(o) => { if (!o) setEditPlan(null); }}>
          <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
            <DialogHeader>
              <DialogTitle>Edit Plan: {editPlan.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <Label className="text-slate-300 text-xs">Plan Name</Label>
                <Input value={editPlan.name} onChange={e => setEditPlan(p => p ? { ...p, name: e.target.value } : p)}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-300 text-xs">Monthly Price ($)</Label>
                  <Input type="number" value={editPlan.monthlyPrice} onChange={e => setEditPlan(p => p ? { ...p, monthlyPrice: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Annual Price ($)</Label>
                  <Input type="number" value={editPlan.annualPrice} onChange={e => setEditPlan(p => p ? { ...p, annualPrice: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-300 text-xs">Max Users</Label>
                  <Input type="number" value={editPlan.maxUsers} onChange={e => setEditPlan(p => p ? { ...p, maxUsers: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Max Loans</Label>
                  <Input type="number" value={editPlan.maxLoans} onChange={e => setEditPlan(p => p ? { ...p, maxLoans: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-300 text-xs">Max Funds</Label>
                  <Input type="number" value={editPlan.maxFunds} onChange={e => setEditPlan(p => p ? { ...p, maxFunds: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Storage (GB)</Label>
                  <Input type="number" value={editPlan.maxStorageGb} onChange={e => setEditPlan(p => p ? { ...p, maxStorageGb: Number(e.target.value) } : p)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Features</Label>
                <div className="flex gap-2 mt-1">
                  <Input value={newFeature} onChange={e => setNewFeature(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter" && newFeature.trim()) {
                        setEditPlan(p => p ? { ...p, features: [...p.features, newFeature.trim()] } : p);
                        setNewFeature("");
                      }
                    }}
                    placeholder="Add feature and press Enter"
                    className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 text-sm" />
                  <Button type="button" variant="outline" size="sm" className="border-slate-700 text-slate-300"
                    onClick={() => {
                      if (newFeature.trim()) {
                        setEditPlan(p => p ? { ...p, features: [...p.features, newFeature.trim()] } : p);
                        setNewFeature("");
                      }
                    }}>Add</Button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {editPlan.features.map((f, i) => (
                    <Badge key={i} className="bg-violet-900/50 text-violet-300 border-violet-700 text-xs cursor-pointer"
                      onClick={() => setEditPlan(p => p ? { ...p, features: p.features.filter((_, idx) => idx !== i) } : p)}>
                      {f} ×
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-slate-300 text-xs">Stripe Price ID</Label>
                  <Button
                    type="button" variant="ghost" size="sm"
                    className="h-6 px-2 text-xs text-violet-400 hover:text-violet-300 hover:bg-violet-900/30"
                    onClick={() => setShowPricePicker(p => !p)}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" /> Fetch from Stripe
                  </Button>
                </div>
                <Input
                  value={editPlan.stripePriceId}
                  onChange={e => setEditPlan(p => p ? { ...p, stripePriceId: e.target.value } : p)}
                  placeholder="price_xxxxxxxxxxxxxxxxxxxx"
                  className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 font-mono text-xs"
                />
                {showPricePicker && (
                  <StripePricePicker
                    onSelect={(priceId) => {
                      setEditPlan(p => p ? { ...p, stripePriceId: priceId } : p);
                      setShowPricePicker(false);
                    }}
                    onClose={() => setShowPricePicker(false)}
                  />
                )}
                <p className="text-xs text-slate-500 mt-1">
                  Paste the Stripe Price ID or click "Fetch from Stripe" to pick from your active prices.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={editPlan.isActive} onCheckedChange={v => setEditPlan(p => p ? { ...p, isActive: v } : p)} />
                <Label className="text-slate-300 text-sm">Plan Active</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditPlan(null)} className="text-slate-400">Cancel</Button>
              <Button className="bg-violet-600 hover:bg-violet-700" disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate({
                  id: editPlan.id, name: editPlan.name,
                  monthlyPrice: editPlan.monthlyPrice, annualPrice: editPlan.annualPrice,
                  maxUsers: editPlan.maxUsers, maxLoans: editPlan.maxLoans,
                  maxFunds: editPlan.maxFunds, maxStorageGb: editPlan.maxStorageGb,
                  features: editPlan.features, isActive: editPlan.isActive,
                  stripePriceId: editPlan.stripePriceId,
                })}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </SuperAdminLayout>
  );
}
