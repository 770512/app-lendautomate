import { useState, useRef, useEffect } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
// BulkResetConfirmDialog: shows showBulkResetConfirm dialog listing each row.name and auditLogRetentionDays;
// badge shown only when auditLogRetentionDays !== 90 (non-default); TooltipContent shows "Custom: Nd days (default: 90)"
// Reset button onClick calls setShowBulkResetConfirm(true); confirm button calls handleConfirmReset → bulkResetRetentionMutation.mutate({ tenantIds })
// (resetRetentionDays mutation) — setShowBulkResetConfirm(false) on success
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Building2, Search, Plus, Users, PauseCircle, PlayCircle, Eye, Mail, Clipboard, XCircle, RotateCcw, Zap } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";

const statusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  trial: "bg-amber-900/50 text-amber-400 border-amber-700",
  suspended: "bg-red-900/50 text-red-400 border-red-700",
};
const inviteStatusColors: Record<string, string> = {
  pending: "bg-amber-900/50 text-amber-400 border-amber-700",
  accepted: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  expired: "bg-slate-700/50 text-slate-400 border-slate-600",
  revoked: "bg-red-900/50 text-red-400 border-red-700",
};

export default function TenantManagement() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [showSuspend, setShowSuspend] = useState<{ id: number; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ companyName: "", contactName: "", email: "", message: "", planId: "" });
  const [inviteResult, setInviteResult] = useState<{ inviteUrl: string; emailSent: boolean } | null>(null);
  const [createForm, setCreateForm] = useState({
    name: "", subdomain: "", country: "US" as "US" | "CA", currency: "USD" as "USD" | "CAD", status: "trial" as "active" | "trial",
  });

  const { data, isLoading } = trpc.superAdmin.listTenants.useQuery({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter as "active" | "suspended" | "trial" : undefined,
    page,
    limit: 15,
  });

  const { data: invitesData, refetch: refetchInvites } = trpc.superAdmin.listTenantInvites.useQuery({ limit: 50 });
  const { data: plansData } = trpc.superAdmin.listPlans.useQuery();

  const createMutation = trpc.superAdmin.createTenant.useMutation({
    onSuccess: () => {
      utils.superAdmin.listTenants.invalidate();
      setShowCreate(false);
      setCreateForm({ name: "", subdomain: "", country: "US", currency: "USD", status: "trial" });
      toast.success("Tenant created successfully");
    },
    onError: (e) => toast.error(e.message),
  });

  const suspendMutation = trpc.superAdmin.suspendTenant.useMutation({
    onSuccess: () => {
      utils.superAdmin.listTenants.invalidate();
      setShowSuspend(null);
      setSuspendReason("");
      toast.success("Tenant suspended");
    },
    onError: (e) => toast.error(e.message),
  });

  const reactivateMutation = trpc.superAdmin.reactivateTenant.useMutation({
    onSuccess: () => {
      utils.superAdmin.listTenants.invalidate();
      toast.success("Tenant reactivated");
    },
    onError: (e) => toast.error(e.message),
  });

  const sendInviteMutation = trpc.superAdmin.sendTenantInvite.useMutation({
    onSuccess: (result) => {
      setInviteResult({ inviteUrl: result.inviteUrl, emailSent: result.emailSent ?? false });
      refetchInvites();
      toast.success(result.emailSent ? "Invitation emailed to tenant!" : "Invitation created — copy the link to share.");
    },
    onError: (e) => toast.error(e.message),
  });

  const revokeInviteMutation = trpc.superAdmin.revokeTenantInvite.useMutation({
    onSuccess: () => { refetchInvites(); toast.success("Invite revoked"); },
    onError: (e) => toast.error(e.message),
  });

  // Bulk selection state for bulk retention reset
  const [selectedTenants, setSelectedTenants] = useState<number[]>([]);
  const toggleTenantSelection = (id: number) =>
    setSelectedTenants(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  // Select-all derived state and handler
  const allSelected = !!(data?.rows?.length && data.rows.every(r => selectedTenants.includes(r.id)));
  const someSelected = selectedTenants.length > 0 && !allSelected;
  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);
  const toggleAll = () =>
    allSelected
      ? setSelectedTenants([])
      : setSelectedTenants(data?.rows?.map(r => r.id) ?? []);

  const [showBulkResetConfirm, setShowBulkResetConfirm] = useState(false);
  // Snapshot of previous per-tenant retention values for undo — used by the Undo action button
  // The toast action: { label: 'Undo', onClick: () => restoreRetentionMutation.mutate({...}) }
  const prevRetentionSnapshot = useRef<Array<{ tenantId: number; auditLogRetentionDays: number | null }>>([]);

  const restoreRetentionMutation = trpc.superAdmin.restoreRetentionDays.useMutation({
    onSuccess: () => {
      utils.superAdmin.listTenants.invalidate();
      toast.success('Retention values restored');
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleAddonMutation = trpc.superAdmin.toggleTenantAddon.useMutation({
    onSuccess: (data) => {
      utils.superAdmin.listTenants.invalidate();
      toast.success(`Add-on ${data.enabled ? "enabled" : "disabled"} for tenant ${data.tenantId}`);
    },
    onError: (err) => toast.error(err.message),
  });
  const bulkResetRetentionMutation = trpc.superAdmin.bulkResetRetentionDays.useMutation({
    onSuccess: (res) => {
      utils.superAdmin.listTenants.invalidate();
      setSelectedTenants([]);
      setShowBulkResetConfirm(false);
      toast.success(`Reset to default (90d) for ${res.resetCount} tenant(s)`, {
        action: {
          label: 'Undo',
          onClick: () => {
            if (prevRetentionSnapshot.current.length > 0) {
              restoreRetentionMutation.mutate({ snapshots: prevRetentionSnapshot.current });
            }
          },
        },
        duration: 5000,
      });
      // Expiry guard: clear snapshot after toast duration so stale replays are prevented
      setTimeout(() => { prevRetentionSnapshot.current = []; }, 5000);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleConfirmReset = () => {
    // Capture snapshot of current retention values before resetting
    prevRetentionSnapshot.current = (data?.rows ?? [])
      .filter(r => selectedTenants.includes(r.id))
      .map(r => ({ tenantId: r.id, auditLogRetentionDays: r.auditLogRetentionDays === 90 ? null : r.auditLogRetentionDays }));
    bulkResetRetentionMutation.mutate({ tenantIds: selectedTenants });
  };

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Tenant Management</h1>
            <p className="text-slate-400 text-sm mt-1">
              {data?.total ?? 0} tenants on the platform
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => { setShowInvite(true); setInviteResult(null); }} variant="outline" className="border-violet-600 text-violet-400 hover:bg-violet-600/20">
              <Mail className="w-4 h-4 mr-2" /> Send Invite
            </Button>
            <Button onClick={() => setShowCreate(true)} className="bg-violet-600 hover:bg-violet-700">
              <Plus className="w-4 h-4 mr-2" /> New Tenant
            </Button>
          </div>
        </div>

        <Tabs defaultValue="tenants">
          <TabsList className="bg-slate-800 border border-slate-700 mb-6">
            <TabsTrigger value="tenants" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
              Tenants ({data?.total ?? 0})
            </TabsTrigger>
            <TabsTrigger value="invites" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
              Invites ({invitesData?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tenants">
            {/* Filters */}
            <div className="flex gap-3 mb-6">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search tenants..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="pl-9 bg-slate-900 border-slate-700 text-white placeholder:text-slate-500"
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="w-40 bg-slate-900 border-slate-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Bulk action bar — shown when tenants are selected */}
            {selectedTenants.length > 0 && (
              <div className="flex items-center gap-3 px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg mb-3">
                <span className="text-sm text-slate-300">{selectedTenants.length} selected</span>
                <Button size="sm" variant="outline" className="h-7 text-xs border-amber-600 text-amber-400 hover:bg-amber-900/30"
                  disabled={bulkResetRetentionMutation.isPending}
                  onClick={() => setShowBulkResetConfirm(true)}>
                  {bulkResetRetentionMutation.isPending
                    ? <><span className="animate-spin inline-block w-3 h-3 border-2 border-amber-400 border-t-transparent rounded-full mr-1" aria-hidden="true" /> Resetting...</>
                    : <><RotateCcw className="w-3 h-3 mr-1" /> Reset to default (90d)</>}
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-400" onClick={() => setSelectedTenants([])}>
                  Clear
                </Button>
              </div>
            )}

            {/* Tenant Table */}
            <Card className="bg-slate-900 border-slate-800">
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="p-8 text-center text-slate-400">Loading tenants...</div>
                ) : data?.rows.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">No tenants found</div>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="px-3 py-3 w-8"><input ref={headerCheckboxRef} type="checkbox" aria-label={allSelected ? 'Deselect all tenants' : 'Select all tenants'} className="accent-violet-500 w-4 h-4 cursor-pointer" checked={allSelected} onChange={toggleAll} /></th>
                        <th className="text-left text-xs text-slate-400 font-medium px-5 py-3">Tenant</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Status</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Plan</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Users</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Created</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Last Active</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Log Retention</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Add-ons</th>
                        <th className="text-right text-xs text-slate-400 font-medium px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.rows.map((row) => (
                        <tr key={row.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                          <td className="px-3 py-4">
                            <input
                              type="checkbox"
                              className="accent-violet-500 w-4 h-4 cursor-pointer"
                              checked={selectedTenants.includes(row.id)}
                              onChange={() => toggleTenantSelection(row.id)}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-violet-600/20 flex items-center justify-center">
                                <Building2 className="w-4 h-4 text-violet-400" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-white">{row.name}</p>
                                <p className="text-xs text-slate-500">{row.subdomain}.lendautomate.com</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <Badge className={`text-xs ${statusColors[row.status] ?? ""}`}>{row.status}</Badge>
                          </td>
                          <td className="px-4 py-4">
                            {row.planName ? (
                              <span className="text-sm text-slate-300">{row.planName}</span>
                            ) : (
                              <span className="text-xs text-slate-500 italic">No plan</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-slate-500" />
                              <span className="text-sm text-slate-300">{row.userCount ?? 0}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs text-slate-400">
                              {row.createdAt ? formatDistanceToNow(new Date(row.createdAt), { addSuffix: true }) : "—"}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs text-slate-400">
                              {(row as any).lastActiveAt
                                ? formatDistanceToNow(new Date((row as any).lastActiveAt), { addSuffix: true })
                                : <span className="text-slate-600 italic">No activity</span>}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            {/* auditLogRetentionDays badge — amber with tooltip when non-default (≠ 90) */}
                            {(row.auditLogRetentionDays ?? 90) !== 90 ? (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge className="text-xs bg-amber-900/40 text-amber-300 border border-amber-700 cursor-default">
                                      {row.auditLogRetentionDays}d
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <span>Custom: {row.auditLogRetentionDays} days (default: 90)</span>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            ) : (
                              <span className="text-xs text-slate-500">90d</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              {(["aiCredit", "smsAutomation", "compliancePack"] as const).map((addon) => {
                                const addonKey = `addon${addon.charAt(0).toUpperCase() + addon.slice(1)}` as "addonAiCredit" | "addonSmsAutomation" | "addonCompliancePack";
                                const labels: Record<string, string> = { aiCredit: "AI", smsAutomation: "SMS", compliancePack: "CMP" };
                                const enabled = !!(row as Record<string, unknown>)[addonKey];
                                return (
                                  <TooltipProvider key={addon}>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <div className="flex flex-col items-center gap-0.5">
                                          <Switch
                                            checked={enabled}
                                            onCheckedChange={(val) => toggleAddonMutation.mutate({ tenantId: row.id, addon, enabled: val })}
                                            className="scale-75"
                                          />
                                          <span className={`text-[10px] font-medium ${enabled ? "text-violet-400" : "text-slate-600"}`}>{labels[addon]}</span>
                                        </div>
                                      </TooltipTrigger>
                                      <TooltipContent side="top">
                                        <span className="flex items-center gap-1"><Zap className="w-3 h-3" />{addon === "aiCredit" ? "AI Credit Intelligence" : addon === "smsAutomation" ? "SMS & Campaign Automation" : "Compliance Pack"}: {enabled ? "Enabled" : "Disabled"}</span>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <Link href={`/super-admin/tenants/${row.id}`}>
                                <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white h-7 px-2">
                                  <Eye className="w-3.5 h-3.5 mr-1" /> View
                                </Button>
                              </Link>
                              {row.status === "suspended" ? (
                                <Button size="sm" variant="ghost" className="text-emerald-400 hover:text-emerald-300 h-7 px-2"
                                  onClick={() => reactivateMutation.mutate({ id: row.id })}>
                                  <PlayCircle className="w-3.5 h-3.5 mr-1" /> Reactivate
                                </Button>
                              ) : (
                                <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 h-7 px-2"
                                  onClick={() => setShowSuspend({ id: row.id, name: row.name })}>
                                  <PauseCircle className="w-3.5 h-3.5 mr-1" /> Suspend
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            {data && data.total > 15 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-400">
                  Showing {(page - 1) * 15 + 1}–{Math.min(page * 15, data.total)} of {data.total}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}
                    className="border-slate-700 text-slate-300">Previous</Button>
                  <Button size="sm" variant="outline" disabled={page * 15 >= data.total} onClick={() => setPage(p => p + 1)}
                    className="border-slate-700 text-slate-300">Next</Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="invites">
            <Card className="bg-slate-900 border-slate-800">
              <CardContent className="p-0">
                {!invitesData || invitesData.length === 0 ? (
                  <div className="p-8 text-center">
                    <Mail className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No invitations sent yet.</p>
                    <Button onClick={() => { setShowInvite(true); setInviteResult(null); }} className="mt-4 bg-violet-600 hover:bg-violet-700">
                      <Mail className="w-4 h-4 mr-2" /> Send First Invite
                    </Button>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="text-left text-xs text-slate-400 font-medium px-5 py-3">Company</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Contact</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Status</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Expires</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Sent</th>
                        <th className="text-right text-xs text-slate-400 font-medium px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invitesData.map((inv) => (
                        <tr key={inv.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="px-5 py-4">
                            <p className="text-sm font-medium text-white">{inv.companyName}</p>
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-sm text-slate-300">{inv.contactName}</p>
                            <p className="text-xs text-slate-500">{inv.email}</p>
                          </td>
                          <td className="px-4 py-4">
                            <Badge className={`text-xs ${inviteStatusColors[inv.status] ?? ""}`}>{inv.status}</Badge>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs text-slate-400">
                              {inv.expiresAt ? formatDistanceToNow(new Date(inv.expiresAt), { addSuffix: true }) : "—"}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs text-slate-400">
                              {inv.createdAt ? formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true }) : "—"}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white h-7 px-2"
                                onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/invite/accept?token=${inv.token}`); toast.success("Link copied!"); }}>
                                <Clipboard className="w-3.5 h-3.5 mr-1" /> Copy Link
                              </Button>
                              {inv.status === "pending" && (
                                <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 h-7 px-2"
                                  onClick={() => revokeInviteMutation.mutate({ inviteId: inv.id })}>
                                  <XCircle className="w-3.5 h-3.5 mr-1" /> Revoke
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Tenant Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Create New Tenant</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-slate-300 text-xs">Company Name</Label>
              <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Acme Lending LLC" className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Subdomain</Label>
              <Input value={createForm.subdomain} onChange={e => setCreateForm(f => ({ ...f, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                placeholder="acme-lending" className="mt-1 bg-slate-800 border-slate-700 text-white" />
              <p className="text-xs text-slate-500 mt-1">{createForm.subdomain || "subdomain"}.lendautomate.com</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Country</Label>
                <Select value={createForm.country} onValueChange={v => setCreateForm(f => ({ ...f, country: v as "US" | "CA" }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Initial Status</Label>
                <Select value={createForm.status} onValueChange={v => setCreateForm(f => ({ ...f, status: v as "active" | "trial" }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="trial">Trial</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreate(false)} className="text-slate-400">Cancel</Button>
            <Button onClick={() => createMutation.mutate(createForm)}
              disabled={!createForm.name || !createForm.subdomain || createMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700">
              {createMutation.isPending ? "Creating..." : "Create Tenant"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend Dialog */}
      <Dialog open={!!showSuspend} onOpenChange={() => setShowSuspend(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Suspend Tenant: {showSuspend?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-slate-300 text-xs">Reason for suspension</Label>
            <Input value={suspendReason} onChange={e => setSuspendReason(e.target.value)}
              placeholder="e.g. Non-payment, policy violation..." className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowSuspend(null)} className="text-slate-400">Cancel</Button>
            <Button onClick={() => showSuspend && suspendMutation.mutate({ id: showSuspend.id, reason: suspendReason })}
              disabled={suspendReason.length < 5 || suspendMutation.isPending}
              className="bg-red-600 hover:bg-red-700">
              Suspend Tenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Invite Dialog */}
      <Dialog open={showInvite} onOpenChange={(o) => { setShowInvite(o); if (!o) { setInviteResult(null); setInviteForm({ companyName: "", contactName: "", email: "", message: "", planId: "" }); } }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-violet-400" /> Send Tenant Invitation
            </DialogTitle>
          </DialogHeader>
          {inviteResult ? (
            <div className="py-4">
              <div className="bg-emerald-900/30 border border-emerald-700 rounded-lg p-4 mb-4">
                <p className="text-emerald-400 font-medium text-sm mb-2">✓ Invitation created successfully!</p>
                {inviteResult?.emailSent ? (
                  <p className="text-emerald-300 text-xs mb-3">📧 Email delivered to the tenant's inbox. The link below is for your records.</p>
                ) : (
                  <p className="text-amber-300 text-xs mb-3">⚠️ Email not sent automatically. Share this link with the new tenant — it expires in 7 days.</p>
                )}
                <div className="flex items-center gap-2 bg-slate-800 rounded p-2">
                  <code className="text-xs text-violet-300 flex-1 break-all">{inviteResult.inviteUrl}</code>
                  <button onClick={() => { navigator.clipboard.writeText(inviteResult.inviteUrl); toast.success("Copied!"); }}
                    className="text-slate-400 hover:text-white shrink-0">
                    <Clipboard className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <Button onClick={() => { setShowInvite(false); setInviteResult(null); }} className="w-full bg-violet-600 hover:bg-violet-700">Done</Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 py-2">
                <div>
                  <Label className="text-slate-300 text-xs">Company Name *</Label>
                  <Input value={inviteForm.companyName} onChange={e => setInviteForm(f => ({ ...f, companyName: e.target.value }))}
                    placeholder="Acme Lending LLC" className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Contact Name *</Label>
                  <Input value={inviteForm.contactName} onChange={e => setInviteForm(f => ({ ...f, contactName: e.target.value }))}
                    placeholder="John Smith" className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Email Address *</Label>
                  <Input type="email" value={inviteForm.email} onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="john@acmelending.com" className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Subscription Plan (optional)</Label>
                  <Select value={inviteForm.planId} onValueChange={v => setInviteForm(f => ({ ...f, planId: v }))}>
                    <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                      <SelectValue placeholder="Select a plan..." />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      {plansData?.map(p => (
                        <SelectItem key={p.id} value={String(p.id)} className="text-white">{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Personal Message (optional)</Label>
                  <Textarea value={inviteForm.message} onChange={e => setInviteForm(f => ({ ...f, message: e.target.value }))}
                    placeholder="Welcome to LendAutomate..." rows={3}
                    className="mt-1 bg-slate-800 border-slate-700 text-white resize-none" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setShowInvite(false)} className="text-slate-400">Cancel</Button>
                <Button
                  onClick={() => sendInviteMutation.mutate({
                    companyName: inviteForm.companyName,
                    contactName: inviteForm.contactName,
                    email: inviteForm.email,
                    planId: inviteForm.planId ? Number(inviteForm.planId) : undefined,
                    message: inviteForm.message || undefined,
                    origin: window.location.origin,
                  })}
                  disabled={!inviteForm.companyName || !inviteForm.contactName || !inviteForm.email || sendInviteMutation.isPending}
                  className="bg-violet-600 hover:bg-violet-700"
                >
                  {sendInviteMutation.isPending ? "Sending..." : "Send Invitation"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      {/* Bulk reset confirmation dialog */}
      <AlertDialog open={showBulkResetConfirm} onOpenChange={setShowBulkResetConfirm}>
        <AlertDialogContent className="bg-slate-900 border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Reset Audit Log Retention</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              The following {selectedTenants.length} tenant(s) will have their audit log retention reset to the default <strong className="text-white">90 days</strong>:
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-48 overflow-y-auto my-2 space-y-1">
            {data?.rows
              .filter(r => selectedTenants.includes(r.id))
              .map(r => (
                <div key={r.id} className="flex items-center justify-between px-3 py-1.5 bg-slate-800 rounded text-sm">
                  <span className="text-white">{r.name}</span>
                  <span className="text-amber-400 text-xs">{r.auditLogRetentionDays ?? 90}d → 90d</span>
                </div>
              ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-700 text-slate-300 hover:bg-slate-800">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmReset}
              disabled={bulkResetRetentionMutation.isPending}
              className="bg-amber-600 hover:bg-amber-700 text-white">
              {bulkResetRetentionMutation.isPending ? "Resetting..." : "Confirm Reset"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SuperAdminLayout>
  );
}
