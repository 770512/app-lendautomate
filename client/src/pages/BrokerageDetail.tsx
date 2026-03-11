import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft, Building2, Mail, Phone, Globe, MapPin, DollarSign,
  Users, Pencil, AlertCircle, ExternalLink, UserPlus, FileText,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { useForm } from "react-hook-form";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
  application: "bg-blue-100 text-blue-700",
  processing: "bg-amber-100 text-amber-700",
  underwriting: "bg-violet-100 text-violet-700",
  approved: "bg-emerald-100 text-emerald-700",
  conditional_approval: "bg-amber-100 text-amber-700",
  clear_to_close: "bg-teal-100 text-teal-700",
  closing: "bg-indigo-100 text-indigo-700",
  funded: "bg-green-100 text-green-700",
  withdrawn: "bg-gray-100 text-gray-500",
  declined: "bg-red-100 text-red-700",
};

type EditForm = {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  stateProvince?: string;
  country?: string;
  website?: string;
  defaultFeeType?: "FLAT" | "PERCENT" | "POINTS";
  defaultFeeValue?: number;
  notes?: string;
  status?: "active" | "inactive";
};

type NewBrokerForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  stateProvince?: string;
  nmlsId?: string;
  licenseNumber?: string;
};

export default function BrokerageDetail() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [, params] = useRoute("/brokerages/:id");
  const id = Number(params?.id);
  const [editOpen, setEditOpen] = useState(false);
  const [newBrokerOpen, setNewBrokerOpen] = useState(false);
  const [brokerSearch, setBrokerSearch] = useState("");
  const [dealSearch, setDealSearch] = useState("");
  const utils = trpc.useUtils();

  const { data: brokerage, isLoading } = trpc.broker.getBrokerage.useQuery({ id }, { enabled: !!id });
  const { data: brokersData } = trpc.broker.listBrokers.useQuery(
    { page: 1, limit: 100, brokerageId: id },
    { enabled: !!id },
  );
  const { data: dealsData } = trpc.broker.getBrokerageDeals.useQuery(
    { brokerageId: id },
    { enabled: !!id },
  );

  const updateMutation = trpc.broker.updateBrokerage.useMutation({
    onSuccess: () => {
      toast.success("Brokerage updated");
      utils.broker.getBrokerage.invalidate({ id });
      setEditOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const createBrokerMutation = trpc.broker.createBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker created and linked to this brokerage");
      utils.broker.listBrokers.invalidate({ brokerageId: id });
      utils.broker.getBrokerage.invalidate({ id });
      setNewBrokerOpen(false);
      newBrokerForm.reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const editForm = useForm<EditForm>();
  const newBrokerForm = useForm<NewBrokerForm>();

  function openEdit() {
    if (!brokerage) return;
    editForm.reset({
      name: brokerage.name,
      email: brokerage.email ?? "",
      phone: brokerage.phone ?? "",
      address: brokerage.address ?? "",
      city: brokerage.city ?? "",
      stateProvince: brokerage.stateProvince ?? "",
      country: brokerage.country ?? "",
      website: brokerage.website ?? "",
      notes: brokerage.notes ?? "",
      status: brokerage.status as any,
      defaultFeeType: brokerage.defaultFeeType as any ?? undefined,
      defaultFeeValue: brokerage.defaultFeeValue ? parseFloat(brokerage.defaultFeeValue as any) : undefined,
    });
    setEditOpen(true);
  }

  const filteredBrokers = (brokersData?.data ?? []).filter((b: any) => {
    if (!brokerSearch) return true;
    const q = brokerSearch.toLowerCase();
    return (
      `${b.firstName} ${b.lastName}`.toLowerCase().includes(q) ||
      b.email?.toLowerCase().includes(q) ||
      b.nmlsId?.toLowerCase().includes(q)
    );
  });

  const filteredDeals = (dealsData ?? []).filter((d: any) => {
    if (!dealSearch) return true;
    const q = dealSearch.toLowerCase();
    return (
      `${d.borrowerFirstName} ${d.borrowerLastName}`.toLowerCase().includes(q) ||
      d.loanNumber?.toLowerCase().includes(q) ||
      `${d.brokerFirstName} ${d.brokerLastName}`.toLowerCase().includes(q)
    );
  });

  if (isLoading) {
    return (
      <div className="p-6">
        {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-muted rounded" />
          <div className="h-32 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (!brokerage) {
    return (
      <div className="p-6 text-center">
        <Building2 className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
        <p className="text-muted-foreground">Brokerage not found.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/brokerages")}>
          Back to Brokerages
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/brokerages")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{brokerage.name}</h1>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[brokerage.status] ?? "bg-gray-100 text-gray-600"}`}>
                {brokerage.status}
              </span>
            </div>
          </div>
        </div>
        <Button variant="outline" onClick={openEdit} className="gap-2">
          <Pencil className="w-4 h-4" /> Edit
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="border rounded-lg px-4 py-3">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
            <Users className="w-3.5 h-3.5" /> Brokers
          </div>
          <p className="text-2xl font-bold">{brokerage.brokerCount ?? 0}</p>
        </div>
        <div className="border rounded-lg px-4 py-3">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
            <DollarSign className="w-3.5 h-3.5" /> Total Commissions
          </div>
          <p className="text-2xl font-bold">{fmt(brokerage.totalCommissions ?? 0)}</p>
        </div>
        <div className="border rounded-lg px-4 py-3">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
            <FileText className="w-3.5 h-3.5" /> Deals
          </div>
          <p className="text-2xl font-bold">{dealsData?.length ?? 0}</p>
        </div>
      </div>

      {/* Contact info */}
      <div className="border rounded-lg p-4 grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
        {brokerage.email && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="w-4 h-4 shrink-0" />
            <a href={`mailto:${brokerage.email}`} className="hover:text-foreground">{brokerage.email}</a>
          </div>
        )}
        {brokerage.phone && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Phone className="w-4 h-4 shrink-0" />
            <span>{brokerage.phone}</span>
          </div>
        )}
        {brokerage.website && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Globe className="w-4 h-4 shrink-0" />
            <a href={brokerage.website} target="_blank" rel="noopener noreferrer" className="hover:text-foreground flex items-center gap-1">
              {brokerage.website.replace(/^https?:\/\//, "")} <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
        {(brokerage.city || brokerage.stateProvince) && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>{[brokerage.address, brokerage.city, brokerage.stateProvince, brokerage.country].filter(Boolean).join(", ")}</span>
          </div>
        )}
        {brokerage.notes && (
          <div className="col-span-2 text-muted-foreground border-t pt-3 mt-1">
            <p className="text-xs font-medium text-foreground mb-1">Notes</p>
            <p>{brokerage.notes}</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="brokers">
        <TabsList>
          <TabsTrigger value="brokers">
            Brokers <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{brokerage.brokerCount ?? 0}</span>
          </TabsTrigger>
          <TabsTrigger value="deals">
            Deals <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{dealsData?.length ?? 0}</span>
          </TabsTrigger>
        </TabsList>

        {/* Brokers Tab */}
        <TabsContent value="brokers" className="mt-4">
          <div className="flex items-center gap-3 mb-4">
            <Input
              placeholder="Search brokers..."
              value={brokerSearch}
              onChange={(e) => setBrokerSearch(e.target.value)}
              className="max-w-xs"
            />
            <Button onClick={() => { newBrokerForm.reset(); setNewBrokerOpen(true); }} className="gap-2 ml-auto">
              <UserPlus className="w-4 h-4" /> New Broker
            </Button>
          </div>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">NMLS ID</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">License #</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredBrokers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      {brokerSearch ? "No brokers match your search." : (
                        <div>
                          <p className="mb-2">No brokers associated with this brokerage yet.</p>
                          <Button size="sm" variant="outline" onClick={() => setNewBrokerOpen(true)} className="gap-1">
                            <UserPlus className="w-3.5 h-3.5" /> Add First Broker
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : filteredBrokers.map((b: any) => (
                  <tr
                    key={b.id}
                    className="hover:bg-muted/30 cursor-pointer"
                    onClick={() => navigate(`/brokers/${b.id}`)}
                  >
                    <td className="px-4 py-3 font-medium">{b.firstName} {b.lastName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{b.email ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{b.nmlsId ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{b.licenseNumber ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[b.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ExternalLink className="w-4 h-4 text-muted-foreground" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Deals Tab */}
        <TabsContent value="deals" className="mt-4">
          <div className="flex items-center gap-3 mb-4">
            <Input
              placeholder="Search by borrower, loan #, or broker..."
              value={dealSearch}
              onChange={(e) => setDealSearch(e.target.value)}
              className="max-w-sm"
            />
          </div>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Loan #</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Broker</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Loan Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Stage</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Date</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredDeals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      {dealSearch ? "No deals match your search." : "No deals associated with this brokerage yet."}
                    </td>
                  </tr>
                ) : filteredDeals.map((d: any) => (
                  <tr
                    key={d.id}
                    className="hover:bg-muted/30 cursor-pointer"
                    onClick={() => navigate(`/deals/${d.dealId}`)}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">{d.loanNumber}</td>
                    <td className="px-4 py-3 font-medium">{d.borrowerFirstName} {d.borrowerLastName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.brokerFirstName} {d.brokerLastName}</td>
                    <td className="px-4 py-3">{d.loanAmount ? fmt(parseFloat(d.loanAmount)) : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[d.stage] ?? "bg-gray-100 text-gray-600"}`}>
                        {d.stage?.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {d.applicationDate ? new Date(d.applicationDate).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <ExternalLink className="w-4 h-4 text-muted-foreground" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Brokerage Dialog */}
      <Dialog open={editOpen} onOpenChange={(o) => !o && setEditOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Brokerage</DialogTitle></DialogHeader>
          <form onSubmit={editForm.handleSubmit((d) => updateMutation.mutate({
            id,
            name: d.name || undefined,
            email: d.email ?? null,
            phone: d.phone ?? null,
            address: d.address ?? null,
            city: d.city ?? null,
            stateProvince: d.stateProvince ?? null,
            country: d.country ?? null,
            website: d.website ?? null,
            defaultFeeType: d.defaultFeeType ?? null,
            defaultFeeValue: d.defaultFeeValue != null ? Number(d.defaultFeeValue) : null,
            notes: d.notes ?? null,
            status: d.status ?? null,
          }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label>Brokerage Name *</Label>
                <Input {...editForm.register("name", { required: "Name is required" })} />
                {editForm.formState.errors.name && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{editForm.formState.errors.name.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={editForm.watch("status") ?? ""} onValueChange={(v) => editForm.setValue("status", v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Contact Email</Label>
                <Input {...editForm.register("email", {
                  validate: v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || "Invalid email address"
                })} type="email" />
                {editForm.formState.errors.email && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{editForm.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Contact Phone</Label>
                <Input {...editForm.register("phone")} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Website</Label>
                <Input {...editForm.register("website", {
                  validate: v => !v || /^https?:\/\/.+/.test(v) || "Must start with http:// or https://"
                })} placeholder="https://example.com" />
                {editForm.formState.errors.website && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{editForm.formState.errors.website.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input {...editForm.register("city")} />
              </div>
              <div className="space-y-1">
                <Label>State / Province</Label>
                <Input {...editForm.register("stateProvince")} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Notes</Label>
                <Textarea {...editForm.register("notes")} rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Broker Dialog */}
      <Dialog open={newBrokerOpen} onOpenChange={(o) => !o && setNewBrokerOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Broker to {brokerage.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={newBrokerForm.handleSubmit((d) => createBrokerMutation.mutate({
            firstName: d.firstName,
            lastName: d.lastName,
            email: d.email,
            phone: d.phone || undefined,
            stateProvince: d.stateProvince || undefined,
            nmlsId: d.nmlsId || undefined,
            licenseNumber: d.licenseNumber || undefined,
            brokerageId: id,
          }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>First Name *</Label>
                <Input {...newBrokerForm.register("firstName", { required: "Required" })} />
                {newBrokerForm.formState.errors.firstName && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{newBrokerForm.formState.errors.firstName.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Last Name *</Label>
                <Input {...newBrokerForm.register("lastName", { required: "Required" })} />
                {newBrokerForm.formState.errors.lastName && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{newBrokerForm.formState.errors.lastName.message}</p>
                )}
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Email *</Label>
                <Input {...newBrokerForm.register("email", {
                  required: "Required",
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Invalid email" }
                })} type="email" />
                {newBrokerForm.formState.errors.email && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{newBrokerForm.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input {...newBrokerForm.register("phone")} />
              </div>
              <div className="space-y-1">
                <Label>State / Province</Label>
                <Input {...newBrokerForm.register("stateProvince")} />
              </div>
              <div className="space-y-1">
                <Label>NMLS ID</Label>
                <Input {...newBrokerForm.register("nmlsId")} />
              </div>
              <div className="space-y-1">
                <Label>License Number</Label>
                <Input {...newBrokerForm.register("licenseNumber")} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              This broker will be automatically linked to <strong>{brokerage.name}</strong>.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewBrokerOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createBrokerMutation.isPending}>
                {createBrokerMutation.isPending ? "Creating..." : "Create Broker"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
