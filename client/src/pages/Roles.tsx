import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Shield, Lock, Loader2, ChevronDown, ChevronRight } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

const createRoleSchema = z.object({
  name: z.string().min(1, "Name is required"),
  code: z.string().min(1, "Code is required").regex(/^[A-Z_]+$/, "Use uppercase letters and underscores"),
  description: z.string().optional(),
});
type CreateRoleForm = z.infer<typeof createRoleSchema>;

const MODULE_LABELS: Record<string, string> = {
  admin: "Administration",
  config: "Configuration",
  origination: "Loan Origination",
  servicing: "Loan Servicing",
  fund: "Fund Management",
};

const ACTION_COLORS: Record<string, string> = {
  read: "bg-blue-100 text-blue-700",
  create: "bg-green-100 text-green-700",
  update: "bg-yellow-100 text-yellow-700",
  delete: "bg-red-100 text-red-700",
  execute: "bg-purple-100 text-purple-700",
  approve: "bg-orange-100 text-orange-700",
};

function RoleCard({ role, onManagePermissions }: {
  role: { id: number; name: string; code: string; description: string | null; isSystem: boolean };
  onManagePermissions: (roleId: number, roleName: string) => void;
}) {
  return (
    <Card className="border shadow-sm">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-primary">{role.code.slice(0, 2)}</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-semibold text-sm">{role.name}</p>
                {role.isSystem && (
                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                    <Lock className="w-2.5 h-2.5 mr-1" />System
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{role.description ?? "No description"}</p>
              <p className="text-xs font-mono text-muted-foreground/60 mt-1">{role.code}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="flex-shrink-0 text-xs"
            onClick={() => onManagePermissions(role.id, role.name)}>
            <Shield className="w-3.5 h-3.5 mr-1.5" />Permissions
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Roles() {
  const helpTemplate = useHelpTemplate('admin');
  const { localUser } = useLocalAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<{ id: number; name: string } | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  const tenantId = localUser?.tenantId ?? 1;

  const { data: roles, isLoading: rolesLoading } = trpc.roles.list.useQuery({ tenantId });
  const { data: allPermissions } = trpc.permissions.list.useQuery();
  const { data: rolePerms, refetch: refetchRolePerms } = trpc.roles.getPermissions.useQuery(
    { roleId: selectedRole?.id ?? 0 },
    { enabled: !!selectedRole }
  );

  const utils = trpc.useUtils();

  const createRole = trpc.roles.create.useMutation({
    onSuccess: () => { toast.success("Role created"); setCreateOpen(false); utils.roles.list.invalidate(); reset(); },
    onError: (e) => toast.error(e.message),
  });

  const assignPerms = trpc.roles.assignPermissions.useMutation({
    onSuccess: () => { toast.success("Permissions updated"); refetchRolePerms(); },
    onError: (e) => toast.error(e.message),
  });

  const removePerms = trpc.roles.removePermissions.useMutation({
    onSuccess: () => { toast.success("Permission removed"); refetchRolePerms(); },
    onError: (e) => toast.error(e.message),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateRoleForm>({
    resolver: zodResolver(createRoleSchema),
  });

  const onCreateRole = (data: CreateRoleForm) => createRole.mutate({ ...data, });

  const assignedPermIds = new Set(rolePerms?.map((rp) => rp.permission.id) ?? []);

  const permsByModule = (allPermissions ?? []).reduce<Record<string, typeof allPermissions>>((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module]!.push(p);
    return acc;
  }, {});

  const togglePermission = (permId: number, checked: boolean) => {
    if (!selectedRole) return;
    if (checked) {
      assignPerms.mutate({ roleId: selectedRole.id, permissionIds: [permId] });
    } else {
      removePerms.mutate({ roleId: selectedRole.id, permissionIds: [permId] });
    }
  };

  const toggleModule = (mod: string) => setExpandedModules(prev => ({ ...prev, [mod]: !prev[mod] }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Roles & Permissions</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage access control for your organization</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Create Role</Button>
            </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Custom Role</DialogTitle>
              <DialogDescription>Define a new role for your organization</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onCreateRole)} className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Role Name</Label>
                <Input placeholder="e.g. Senior Loan Officer" {...register("name")} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Role Code</Label>
                <Input placeholder="e.g. SLO" className="font-mono" {...register("code")} />
                <p className="text-xs text-muted-foreground">Uppercase letters and underscores only</p>
                {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Description (optional)</Label>
                <Input placeholder="Brief description of this role" {...register("description")} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createRole.isPending}>
                  {createRole.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : "Create Role"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Roles Grid */}
      {rolesLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(roles ?? []).map((role) => (
            <RoleCard key={role.id} role={role}
              onManagePermissions={(id, name) => { setSelectedRole({ id, name }); setPermissionsOpen(true); }} />
          ))}
        </div>
      )}

      {/* Permissions Dialog */}
      <Dialog open={permissionsOpen} onOpenChange={setPermissionsOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Permissions — {selectedRole?.name}</DialogTitle>
            <DialogDescription>
              Toggle permissions for this role. Changes are saved immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {Object.entries(permsByModule).map(([mod, perms]) => (
              <div key={mod} className="border rounded-lg overflow-hidden">
                <button
                  type="button"
                  className="w-full flex items-center justify-between px-4 py-3 bg-muted/50 hover:bg-muted transition-colors"
                  onClick={() => toggleModule(mod)}
                >
                  <span className="font-semibold text-sm">{MODULE_LABELS[mod] ?? mod}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {perms?.filter(p => assignedPermIds.has(p.id)).length ?? 0}/{perms?.length ?? 0}
                    </Badge>
                    {expandedModules[mod] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </div>
                </button>
                {expandedModules[mod] && (
                  <div className="divide-y">
                    {perms?.map((perm) => (
                      <div key={perm.id} className="flex items-center justify-between px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <Checkbox
                            id={`perm-${perm.id}`}
                            checked={assignedPermIds.has(perm.id)}
                            onCheckedChange={(checked) => togglePermission(perm.id, !!checked)}
                          />
                          <div>
                            <label htmlFor={`perm-${perm.id}`} className="text-sm font-medium cursor-pointer">
                              {perm.name}
                            </label>
                            {perm.description && (
                              <p className="text-xs text-muted-foreground">{perm.description}</p>
                            )}
                          </div>
                        </div>
                        <Badge className={`text-xs ${ACTION_COLORS[perm.action] ?? ""}`}>
                          {perm.action}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button onClick={() => setPermissionsOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
