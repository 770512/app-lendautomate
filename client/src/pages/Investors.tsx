import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Loader2, Search, Users, CheckCircle2, Clock, XCircle } from "lucide-react";

const KYC_COLORS: Record<string, string> = {
  approved: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  expired: "bg-slate-100 text-slate-700",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  inactive: "bg-slate-100 text-slate-700",
  suspended: "bg-red-100 text-red-800",
};

const ACCREDITED_COLORS: Record<string, string> = {
  accredited: "bg-blue-100 text-blue-800",
  non_accredited: "bg-orange-100 text-orange-800",
  pending_review: "bg-amber-100 text-amber-800",
  expired: "bg-slate-100 text-slate-700",
};

export default function Investors() {
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [showKycUpdate, setShowKycUpdate] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "", email: "", phone: "", investorType: "individual",
    accreditedStatus: "accredited",
    taxCountry: "US", taxId: "", address: "", notes: "",
  });

  const { data: investors, isLoading, refetch } = trpc.funds.listInvestors.useQuery({
    kycStatus: kycFilter === "all" ? undefined : kycFilter,
  });

  const createInvestor = trpc.funds.createInvestor.useMutation({
    onSuccess: () => { toast.success("Investor created"); setShowCreate(false); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const updateInvestor = trpc.funds.updateInvestor.useMutation({
    onSuccess: () => { toast.success("Investor updated"); setShowKycUpdate(null); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const filtered = (investors ?? []).filter((inv) =>
    !search || inv.name.toLowerCase().includes(search.toLowerCase()) || inv.email.toLowerCase().includes(search.toLowerCase())
  );

  const kycCounts = {
    approved: (investors ?? []).filter((i) => i.kycStatus === "approved").length,
    pending: (investors ?? []).filter((i) => i.kycStatus === "pending").length,
    rejected: (investors ?? []).filter((i) => i.kycStatus === "rejected").length,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Investors</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage investor profiles, KYC status, and fund subscriptions</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <Button onClick={() => setShowCreate(true)} className="gap-2"><Plus className="h-4 w-4" /> Add Investor</Button>
        </div>
      </div>

      {/* KYC Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "KYC Approved", count: kycCounts.approved, icon: CheckCircle2, color: "text-emerald-600" },
          { label: "KYC Pending", count: kycCounts.pending, icon: Clock, color: "text-amber-600" },
          { label: "KYC Rejected", count: kycCounts.rejected, icon: XCircle, color: "text-red-600" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-muted ${s.color}`}><s.icon className="h-5 w-5" /></div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-lg font-bold text-foreground">{s.count}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search investors..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={kycFilter} onValueChange={setKycFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="KYC Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All KYC</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Investors Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
          ) : !filtered.length ? (
            <div className="py-16 text-center">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground font-medium">No investors found</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr className="text-muted-foreground text-xs">
                  <th className="text-left px-4 py-3 font-medium">Name</th>
                  <th className="text-left px-4 py-3 font-medium">Type</th>
                  <th className="text-left px-4 py-3 font-medium">KYC</th>
                  <th className="text-left px-4 py-3 font-medium">Accredited</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Tax Country</th>
                  <th className="text-right px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="border-t hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{inv.name}</p>
                      <p className="text-xs text-muted-foreground">{inv.email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize">{inv.investorType.replace("_", " ")}</td>
                    <td className="px-4 py-3"><Badge className={KYC_COLORS[inv.kycStatus] ?? ""}>{inv.kycStatus}</Badge></td>
                    <td className="px-4 py-3"><Badge className={ACCREDITED_COLORS[inv.accreditedStatus ?? "pending_review"] ?? ""}>{(inv.accreditedStatus ?? "pending").replace("_", " ")}</Badge></td>
                    <td className="px-4 py-3"><Badge className={STATUS_COLORS[inv.status] ?? ""}>{inv.status}</Badge></td>
                    <td className="px-4 py-3">{inv.taxCountry}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setShowKycUpdate(inv.id)}>Update KYC</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Create Investor Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Investor</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Full Name *</Label>
                <Input placeholder="e.g. John Smith" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Email *</Label>
                <Input type="email" placeholder="investor@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input placeholder="+1 555 000 0000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Investor Type *</Label>
                <Select value={form.investorType} onValueChange={(v) => setForm({ ...form, investorType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual</SelectItem>
                    <SelectItem value="joint">Joint</SelectItem>
                    <SelectItem value="corporate">Corporate</SelectItem>
                    <SelectItem value="trust">Trust</SelectItem>
                    <SelectItem value="ira">IRA</SelectItem>
                    <SelectItem value="pension">Pension</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Accredited Status *</Label>
                <Select value={form.accreditedStatus} onValueChange={(v) => setForm({ ...form, accreditedStatus: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="accredited">Accredited</SelectItem>
                    <SelectItem value="non_accredited">Non-Accredited</SelectItem>
                    <SelectItem value="pending_review">Pending Review</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tax Country</Label>
                <Select value={form.taxCountry} onValueChange={(v) => setForm({ ...form, taxCountry: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tax ID (SSN/EIN)</Label>
                <Input placeholder="XXX-XX-XXXX" value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Address</Label>
                <Input placeholder="123 Main St, City, State ZIP" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notes</Label>
                <Input placeholder="Optional notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!form.name || !form.email) return toast.error("Name and email are required");
              createInvestor.mutate({
                ...form,
                investorType: form.investorType as "individual" | "joint" | "corporate" | "trust" | "ira" | "pension",
                accreditedStatus: form.accreditedStatus as "accredited" | "non_accredited" | "pending_review" | "expired",
                taxCountry: form.taxCountry as "US" | "CA" | "other",
              });
            }} disabled={createInvestor.isPending}>
              {createInvestor.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Adding...</> : "Add Investor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* KYC Update Dialog */}
      <Dialog open={showKycUpdate !== null} onOpenChange={() => setShowKycUpdate(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Update KYC Status</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Update the KYC verification status for this investor. Approved KYC is required before they can subscribe to a fund.</p>
            <div className="grid grid-cols-2 gap-3">
              {(["approved", "pending", "rejected", "expired"] as const).map((status) => (
                <Button
                  key={status}
                  variant="outline"
                  className={`capitalize ${status === "approved" ? "border-emerald-500 text-emerald-700 hover:bg-emerald-50" : status === "rejected" ? "border-red-500 text-red-700 hover:bg-red-50" : ""}`}
                  onClick={() => {
                    if (!showKycUpdate) return;
                    updateInvestor.mutate({
                      id: showKycUpdate,
                      data: {
                        kycStatus: status,
                        ...(status === "approved" ? { kycApprovedAt: new Date(), accreditedStatus: "accredited" } : {}),
                      },
                    });
                  }}
                  disabled={updateInvestor.isPending}
                >
                  {status}
                </Button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowKycUpdate(null)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
