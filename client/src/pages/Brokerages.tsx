import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, Plus, Search, MoreVertical, Pencil, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";

type BrokerageForm = {
  name: string;
  licenseNumber?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  notes?: string;
};

export default function Brokerages() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editBrokerage, setEditBrokerage] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.broker.listBrokerages.useQuery({ page, limit: 20, search });

  const createMutation = trpc.broker.createBrokerage.useMutation({
    onSuccess: () => {
      toast.success("Brokerage created");
      utils.broker.listBrokerages.invalidate();
      setShowCreate(false);
      createForm.reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.broker.updateBrokerage.useMutation({
    onSuccess: () => {
      toast.success("Brokerage updated");
      utils.broker.listBrokerages.invalidate();
      setEditBrokerage(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.broker.deleteBrokerage.useMutation({
    onSuccess: () => {
      toast.success("Brokerage deleted");
      utils.broker.listBrokerages.invalidate();
      setDeleteTarget(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const createForm = useForm<BrokerageForm>();
  const editForm = useForm<BrokerageForm>();

  const statusColor = (s: string) =>
    s === "active" ? "bg-emerald-100 text-emerald-700" :
    s === "inactive" ? "bg-gray-100 text-gray-600" :
    "bg-amber-100 text-amber-700";

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Brokerages</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage brokerage firms and their contact information</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Brokerage
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search brokerages..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-9"
        />
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Name</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">License #</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Contact</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Location</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Brokers</th>
              <th className="w-10 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>
            ) : !data?.data?.length ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <Building2 className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                  <p className="text-muted-foreground">No brokerages yet. Add your first brokerage to get started.</p>
                </td>
              </tr>
            ) : data.data.map((b: any) => (
              <tr key={b.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/brokerages/${b.id}`)}>
                <td className="px-4 py-3 font-medium">{b.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{b.licenseNumber ?? "—"}</td>
                <td className="px-4 py-3">
                  <div>{b.contactName ?? "—"}</div>
                  {b.contactEmail && <div className="text-xs text-muted-foreground">{b.contactEmail}</div>}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {[b.city, b.state].filter(Boolean).join(", ") || "—"}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusColor(b.status)}`}>
                    {b.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Users className="w-3.5 h-3.5" />
                    {b.brokerCount ?? 0}
                  </span>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { editForm.reset(b); setEditBrokerage(b); }}>
                        <Pencil className="w-4 h-4 mr-2" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(b)}>
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data && data.total > 20 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{data.total} brokerages total</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Brokerage</DialogTitle></DialogHeader>
          <form onSubmit={createForm.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label>Brokerage Name *</Label>
                <Input {...createForm.register("name", { required: true })} placeholder="ABC Mortgage Brokers" />
              </div>
              <div className="space-y-1">
                <Label>License Number</Label>
                <Input {...createForm.register("licenseNumber")} placeholder="MB-12345" />
              </div>
              <div className="space-y-1">
                <Label>Contact Name</Label>
                <Input {...createForm.register("contactName")} placeholder="Jane Smith" />
              </div>
              <div className="space-y-1">
                <Label>Contact Email</Label>
                <Input {...createForm.register("contactEmail")} type="email" placeholder="jane@broker.com" />
              </div>
              <div className="space-y-1">
                <Label>Contact Phone</Label>
                <Input {...createForm.register("contactPhone")} placeholder="+1 555-0100" />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Address</Label>
                <Input {...createForm.register("address")} placeholder="123 Main St" />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input {...createForm.register("city")} placeholder="New York" />
              </div>
              <div className="space-y-1">
                <Label>State</Label>
                <Input {...createForm.register("state")} placeholder="NY" />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Notes</Label>
                <Textarea {...createForm.register("notes")} placeholder="Internal notes…" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create Brokerage"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editBrokerage} onOpenChange={(o) => !o && setEditBrokerage(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Brokerage</DialogTitle></DialogHeader>
          <form onSubmit={editForm.handleSubmit((d) => updateMutation.mutate({ id: editBrokerage.id, ...d }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label>Brokerage Name *</Label>
                <Input {...editForm.register("name", { required: true })} />
              </div>
              <div className="space-y-1">
                <Label>License Number</Label>
                <Input {...editForm.register("licenseNumber")} />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={editForm.watch("status" as any)} onValueChange={(v) => editForm.setValue("status" as any, v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Contact Name</Label>
                <Input {...editForm.register("contactName")} />
              </div>
              <div className="space-y-1">
                <Label>Contact Email</Label>
                <Input {...editForm.register("contactEmail")} type="email" />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input {...editForm.register("city")} />
              </div>
              <div className="space-y-1">
                <Label>State</Label>
                <Input {...editForm.register("state")} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Notes</Label>
                <Textarea {...editForm.register("notes")} rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditBrokerage(null)}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Brokerage</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate({ id: deleteTarget.id })}>
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
