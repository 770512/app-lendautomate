import { useState } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, DollarSign, Users, FileText, HardDrive, Check } from "lucide-react";

export default function SubscriptionManagement() {
  
  const utils = trpc.useUtils();
  const [showCreate, setShowCreate] = useState(false);
  const [editPlan, setEditPlan] = useState<{
    id: number; name: string; monthlyPrice: number; annualPrice: number;
    maxUsers: number; maxLoans: number; maxFunds: number; maxStorageGb: number;
    features: string[]; isActive: boolean;
  } | null>(null);
  const [newFeature, setNewFeature] = useState("");
  const [createForm, setCreateForm] = useState({
    name: "", code: "", monthlyPrice: 0, annualPrice: 0,
    maxUsers: 5, maxLoans: 50, maxFunds: 2, maxStorageGb: 10, features: [] as string[],
  });
  const [createFeatureInput, setCreateFeatureInput] = useState("");

  const { data: plans, isLoading } = trpc.superAdmin.listPlans.useQuery();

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

  const planTiers = [
    { code: "starter", color: "from-slate-700 to-slate-800", accent: "text-slate-300" },
    { code: "professional", color: "from-indigo-800 to-indigo-900", accent: "text-indigo-300" },
    { code: "enterprise", color: "from-violet-800 to-violet-900", accent: "text-violet-300" },
  ];

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Subscription Plans</h1>
            <p className="text-slate-400 text-sm mt-1">Manage platform pricing tiers and feature access</p>
          </div>
          <Button onClick={() => setShowCreate(true)} className="bg-violet-600 hover:bg-violet-700">
            <Plus className="w-4 h-4 mr-2" /> New Plan
          </Button>
        </div>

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
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-slate-400 hover:text-white"
                          onClick={() => setEditPlan({
                            id: plan.id,
                            name: plan.name,
                            monthlyPrice: Number(plan.monthlyPrice),
                            annualPrice: Number(plan.annualPrice),
                            maxUsers: plan.maxUsers,
                            maxLoans: plan.maxLoans,
                            maxFunds: plan.maxFunds ?? 0,
                            maxStorageGb: plan.maxStorageGb,
                            features: (plan.features as string[]) ?? [],
                            isActive: plan.isActive ?? true,
                          })}
                        >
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
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        {plan.maxUsers} users
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-300">
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        {plan.maxLoans} loans
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-300">
                        <DollarSign className="w-3.5 h-3.5 text-slate-500" />
                        {plan.maxFunds ?? 0} funds
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-300">
                        <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                        {plan.maxStorageGb} GB
                      </div>
                    </div>
                    {Array.isArray(plan.features) && plan.features.length > 0 && (
                      <div className="space-y-1.5 border-t border-slate-700/50 pt-3">
                        {(plan.features as string[]).slice(0, 4).map((f, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                            <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                            {f}
                          </div>
                        ))}
                        {(plan.features as string[]).length > 4 && (
                          <p className="text-xs text-slate-500">+{(plan.features as string[]).length - 4} more features</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Plan Dialog */}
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
                  onKeyDown={e => { if (e.key === "Enter" && createFeatureInput.trim()) { setCreateForm(f => ({ ...f, features: [...f.features, createFeatureInput.trim()] })); setCreateFeatureInput(""); } }}
                  placeholder="Type feature and press Enter" className="bg-slate-800 border-slate-700 text-white" />
                <Button type="button" variant="outline" size="sm" className="border-slate-700 text-slate-300"
                  onClick={() => { if (createFeatureInput.trim()) { setCreateForm(f => ({ ...f, features: [...f.features, createFeatureInput.trim()] })); setCreateFeatureInput(""); } }}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {createForm.features.map((f, i) => (
                  <Badge key={i} variant="outline" className="border-slate-600 text-slate-300 text-xs cursor-pointer"
                    onClick={() => setCreateForm(cf => ({ ...cf, features: cf.features.filter((_, fi) => fi !== i) }))}>
                    {f} ×
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreate(false)} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => createMutation.mutate(createForm)}
              disabled={!createForm.name || !createForm.code || createMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              Create Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Plan Dialog */}
      <Dialog open={!!editPlan} onOpenChange={() => setEditPlan(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Plan: {editPlan?.name}</DialogTitle>
          </DialogHeader>
          {editPlan && (
            <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <Label className="text-slate-300 text-xs">Plan Name</Label>
                <Input value={editPlan.name} onChange={e => setEditPlan(p => p ? { ...p, name: e.target.value } : null)}
                  className="mt-1 bg-slate-800 border-slate-700 text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-300 text-xs">Monthly Price ($)</Label>
                  <Input type="number" value={editPlan.monthlyPrice} onChange={e => setEditPlan(p => p ? { ...p, monthlyPrice: Number(e.target.value) } : null)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Annual Price ($)</Label>
                  <Input type="number" value={editPlan.annualPrice} onChange={e => setEditPlan(p => p ? { ...p, annualPrice: Number(e.target.value) } : null)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-300 text-xs">Max Users</Label>
                  <Input type="number" value={editPlan.maxUsers} onChange={e => setEditPlan(p => p ? { ...p, maxUsers: Number(e.target.value) } : null)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Max Loans</Label>
                  <Input type="number" value={editPlan.maxLoans} onChange={e => setEditPlan(p => p ? { ...p, maxLoans: Number(e.target.value) } : null)}
                    className="mt-1 bg-slate-800 border-slate-700 text-white" />
                </div>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <Switch
                  checked={editPlan.isActive}
                  onCheckedChange={v => setEditPlan(p => p ? { ...p, isActive: v } : null)}
                />
                <Label className="text-slate-300 text-sm">Plan is active (visible to tenants)</Label>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Features</Label>
                <div className="flex gap-2 mt-1">
                  <Input value={newFeature} onChange={e => setNewFeature(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && newFeature.trim()) { setEditPlan(p => p ? { ...p, features: [...p.features, newFeature.trim()] } : null); setNewFeature(""); } }}
                    placeholder="Add feature and press Enter" className="bg-slate-800 border-slate-700 text-white" />
                  <Button type="button" variant="outline" size="sm" className="border-slate-700 text-slate-300"
                    onClick={() => { if (newFeature.trim()) { setEditPlan(p => p ? { ...p, features: [...p.features, newFeature.trim()] } : null); setNewFeature(""); } }}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {editPlan.features.map((f, i) => (
                    <Badge key={i} variant="outline" className="border-slate-600 text-slate-300 text-xs cursor-pointer"
                      onClick={() => setEditPlan(p => p ? { ...p, features: p.features.filter((_, fi) => fi !== i) } : null)}>
                      {f} ×
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditPlan(null)} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => editPlan && updateMutation.mutate({
                id: editPlan.id,
                name: editPlan.name,
                monthlyPrice: editPlan.monthlyPrice,
                annualPrice: editPlan.annualPrice,
                maxUsers: editPlan.maxUsers,
                maxLoans: editPlan.maxLoans,
                maxFunds: editPlan.maxFunds,
                maxStorageGb: editPlan.maxStorageGb,
                features: editPlan.features,
                isActive: editPlan.isActive,
              })}
              disabled={updateMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
