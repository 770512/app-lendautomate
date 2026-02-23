import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, UserCheck, Building2, Phone, Mail, MapPin,
  FileText, DollarSign, Activity, Pencil, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-blue-100 text-blue-700",
  paid: "bg-emerald-100 text-emerald-700",
  void: "bg-gray-100 text-gray-500",
};

export default function BrokerDetail() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/brokers/:id");
  const id = Number(params?.id);
  const [editOpen, setEditOpen] = useState(false);
  const utils = trpc.useUtils();

  const { data: broker, isLoading } = trpc.broker.getBroker.useQuery({ id }, { enabled: !!id });
  const { data: dealsData } = trpc.broker.getBrokerDeals.useQuery({ brokerId: id }, { enabled: !!id });
  const { data: commissionsData } = trpc.broker.getBrokerCommissions.useQuery({ brokerId: id }, { enabled: !!id });
  const { data: brokeragesData } = trpc.broker.listBrokerages.useQuery({ page: 1, limit: 100 });
  const brokerages = brokeragesData?.data ?? [];

  const updateMutation = trpc.broker.updateBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker updated");
      utils.broker.getBroker.invalidate({ id });
      utils.broker.getBrokerDeals.invalidate({ brokerId: id });
      utils.broker.getBrokerCommissions.invalidate({ brokerId: id });
      setEditOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const editForm = useForm<any>();

  const isExpired = (d: string | Date | null) => d ? new Date(d) < new Date() : false;
  const isExpiringSoon = (d: string | Date | null) => {
    if (!d) return false;
    const diff = (new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff > 0 && diff <= 30;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-32 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (!broker) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Broker not found.</p>
        <Button variant="link" onClick={() => navigate("/brokers")}>← Back to Brokers</Button>
      </div>
    );
  }

  const deals = dealsData ?? [];
  const commissions = commissionsData ?? [];
  const totalCommissions = commissions.reduce((s: number, c: any) => s + Number(c.amount), 0);
  const paidCommissions = commissions.filter((c: any) => c.status === "paid").reduce((s: number, c: any) => s + Number(c.amount), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/brokers")} className="mt-0.5">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <UserCheck className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{broker.firstName} {broker.lastName}</h1>
              <p className="text-sm text-muted-foreground">{broker.brokerageName ?? "Independent"}</p>
            </div>
            <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[broker.status] ?? ""}`}>
              {broker.status}
            </span>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => { editForm.reset({ ...broker, licenseExpiryDate: broker.licenseExpiryDate ? new Date(broker.licenseExpiryDate).toISOString().split("T")[0] : undefined }); setEditOpen(true); }}>
          <Pencil className="w-4 h-4 mr-2" /> Edit
        </Button>
      </div>

      {/* License expiry alert */}
      {broker.licenseExpiryDate && (isExpired(broker.licenseExpiryDate) || isExpiringSoon(broker.licenseExpiryDate)) && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium ${isExpired(broker.licenseExpiryDate) ? "bg-red-50 border-red-200 text-red-700" : "bg-amber-50 border-amber-200 text-amber-700"}`}>
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {isExpired(broker.licenseExpiryDate)
            ? `License expired on ${new Date(broker.licenseExpiryDate!).toLocaleDateString()}`
            : `License expiring on ${new Date(broker.licenseExpiryDate!).toLocaleDateString()} — renew soon`}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Total Deals", value: deals.length, icon: FileText },
          { label: "Funded Deals", value: deals.filter((d: any) => d.stage === "funded").length, icon: DollarSign },
          { label: "Total Commissions", value: fmt(totalCommissions), icon: DollarSign },
          { label: "Paid Out", value: fmt(paidCommissions), icon: DollarSign },
        ].map((s) => (
          <div key={s.label} className="border rounded-lg p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{s.label}</p>
            <p className="text-xl font-bold mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="deals">Deals ({deals.length})</TabsTrigger>
          <TabsTrigger value="commissions">Commissions ({commissions.length})</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-2 gap-6">
            <div className="border rounded-lg p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Contact</h3>
              {broker.email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <a href={`mailto:${broker.email}`} className="hover:underline">{broker.email}</a>
                </div>
              )}
              {broker.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  {broker.phone}
                </div>
              )}
              {broker.brokerageName && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  {broker.brokerageName}
                </div>
              )}
            </div>
            <div className="border rounded-lg p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">License</h3>
              {broker.licenseNumber ? (
                <>
                  <div className="text-sm">
                    <span className="text-muted-foreground">Number: </span>
                    <span className="font-medium">{broker.licenseNumber}</span>
                    {broker.stateProvince && <span className="text-muted-foreground"> ({broker.stateProvince})</span>}
                  </div>
                  {broker.licenseExpiryDate && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Expires: </span>
                      <span className={`font-medium ${isExpired(broker.licenseExpiryDate) ? "text-red-600" : isExpiringSoon(broker.licenseExpiryDate) ? "text-amber-600" : ""}`}>
                        {new Date(broker.licenseExpiryDate).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No license information on file.</p>
              )}
            </div>
            {broker.notes && (
              <div className="col-span-2 border rounded-lg p-5">
                <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">Notes</h3>
                <p className="text-sm whitespace-pre-wrap">{broker.notes}</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Deals */}
        <TabsContent value="deals" className="mt-4">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deal</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Stage</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Assigned</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!deals.length ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No deals assigned to this broker.</td></tr>
                ) : deals.map((d: any) => (
                  <tr key={d.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/deals/${d.dealId}`)}>
                    <td className="px-4 py-3 font-medium">{d.loanNumber ?? `Deal #${d.dealId}`}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.borrowerFirstName ? `${d.borrowerFirstName} ${d.borrowerLastName}` : "—"}</td>
                    <td className="px-4 py-3">{d.loanAmount ? fmt(Number(d.loanAmount)) : "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize bg-muted text-muted-foreground">
                        {d.stage?.replace(/_/g, " ") ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {d.assignedAt ? new Date(d.assignedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Commissions */}
        <TabsContent value="commissions" className="mt-4">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deal</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Rate</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Paid Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!commissions.length ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No commissions recorded yet.</td></tr>
                ) : commissions.map((c: any) => (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{c.loanNumber ?? `Deal #${c.dealId}`}</td>
                    <td className="px-4 py-3 font-semibold">{fmt(Number(c.amount))}</td>
                    <td className="px-4 py-3 text-muted-foreground">{c.rate ? `${Number(c.rate).toFixed(2)}%` : "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground capitalize">{c.commissionType?.replace("_", " ") ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[c.status] ?? ""}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {c.paidAt ? new Date(c.paidAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Broker</DialogTitle></DialogHeader>
          <form onSubmit={editForm.handleSubmit((d) => updateMutation.mutate({ id, ...d }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>First Name *</Label>
                <Input {...editForm.register("firstName", { required: true })} />
              </div>
              <div className="space-y-1">
                <Label>Last Name *</Label>
                <Input {...editForm.register("lastName", { required: true })} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input {...editForm.register("email")} type="email" />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input {...editForm.register("phone")} />
              </div>
              <div className="space-y-1">
                <Label>License Number</Label>
                <Input {...editForm.register("licenseNumber")} />
              </div>
              <div className="space-y-1">
                <Label>License State</Label>
                <Input {...editForm.register("stateProvince")} />
              </div>
              <div className="space-y-1">
                <Label>License Expiry</Label>
                <Input {...editForm.register("licenseExpiryDate")} type="date" />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={editForm.watch("status")} onValueChange={(v) => editForm.setValue("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Brokerage</Label>
                <Select
                  value={String(editForm.watch("brokerageId") ?? "")}
                  onValueChange={(v) => editForm.setValue("brokerageId", v ? Number(v) : undefined)}
                >
                  <SelectTrigger><SelectValue placeholder="Select brokerage" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {brokerages.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Notes</Label>
                <Textarea {...editForm.register("notes")} rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
