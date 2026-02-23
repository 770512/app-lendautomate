import { useState } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Building2, Search, Plus, Users, ChevronRight, PauseCircle, PlayCircle, Eye } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";

const statusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  trial: "bg-amber-900/50 text-amber-400 border-amber-700",
  suspended: "bg-red-900/50 text-red-400 border-red-700",
};

export default function TenantManagement() {
  
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [showSuspend, setShowSuspend] = useState<{ id: number; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [createForm, setCreateForm] = useState({
    name: "", subdomain: "", country: "US" as "US" | "CA", currency: "USD" as "USD" | "CAD", status: "trial" as "active" | "trial",
  });

  const { data, isLoading } = trpc.superAdmin.listTenants.useQuery({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter as "active" | "suspended" | "trial" : undefined,
    page,
    limit: 15,
  });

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
          <Button onClick={() => setShowCreate(true)} className="bg-violet-600 hover:bg-violet-700">
            <Plus className="w-4 h-4 mr-2" /> New Tenant
          </Button>
        </div>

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
                    <th className="text-left text-xs text-slate-400 font-medium px-5 py-3">Tenant</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Status</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Plan</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Users</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Created</th>
                    <th className="text-right text-xs text-slate-400 font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.rows.map((row) => (
                    <tr key={row.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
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
                        <Badge className={`text-xs ${statusColors[row.status] ?? ""}`}>
                          {row.status}
                        </Badge>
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
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/super-admin/tenants/${row.id}`}>
                            <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white h-7 px-2">
                              <Eye className="w-3.5 h-3.5 mr-1" /> View
                            </Button>
                          </Link>
                          {row.status === "suspended" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-emerald-400 hover:text-emerald-300 h-7 px-2"
                              onClick={() => reactivateMutation.mutate({ id: row.id })}
                            >
                              <PlayCircle className="w-3.5 h-3.5 mr-1" /> Reactivate
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-400 hover:text-red-300 h-7 px-2"
                              onClick={() => setShowSuspend({ id: row.id, name: row.name })}
                            >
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

        {/* Pagination */}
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
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Initial Status</Label>
                <Select value={createForm.status} onValueChange={v => setCreateForm(f => ({ ...f, status: v as "active" | "trial" }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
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
            <Button
              onClick={() => createMutation.mutate(createForm)}
              disabled={!createForm.name || !createForm.subdomain || createMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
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
            <Button
              onClick={() => showSuspend && suspendMutation.mutate({ id: showSuspend.id, reason: suspendReason })}
              disabled={suspendReason.length < 5 || suspendMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              Suspend Tenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
