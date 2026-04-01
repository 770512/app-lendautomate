import React, { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { UserCheck, Plus, Search, MoreVertical, Pencil, Trash2, ExternalLink, Mail, MailX, ChevronDown, Upload, Download, FileText } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

type BrokerForm = {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  licenseNumber?: string;
  licenseState?: string;
  licenseExpiresAt?: string;
  brokerageId?: number;
  notes?: string;
  statusEmailsOptOut?: boolean;
};

export default function Brokers() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [emailFilter, setEmailFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [editBroker, setEditBroker] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResults, setImportResults] = useState<{ created: number; skipped: number; errors: { row: number; email: string; reason: string }[] } | null>(null);
  const [importPreviewRows, setImportPreviewRows] = useState<Array<{ firstName: string; lastName: string; email: string; emailNotifications: string }>>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.broker.listBrokers.useQuery({
    page, limit: 20, search,
    status: statusFilter === "all" ? undefined : statusFilter as "active" | "inactive" | "suspended",
    emailOptOut: emailFilter === "all" ? undefined : emailFilter,
  });

  const { data: brokeragesData } = trpc.broker.listBrokerages.useQuery({ page: 1, limit: 100 });
  const brokerages = brokeragesData?.data ?? [];

  const createMutation = trpc.broker.createBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker created");
      utils.broker.listBrokers.invalidate();
      setShowCreate(false);
      createForm.reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.broker.updateBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker updated");
      utils.broker.listBrokers.invalidate();
      setEditBroker(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.broker.deleteBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker deleted");
      utils.broker.listBrokers.invalidate();
      setDeleteTarget(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const setEmailOptOutMutation = trpc.broker.setBrokerEmailOptOut.useMutation({
    onSuccess: (res, vars) => {
      toast.success(
        vars.optOut
          ? `${res.updated} broker${res.updated !== 1 ? "s" : ""} opted out of status emails`
          : `${res.updated} broker${res.updated !== 1 ? "s" : ""} opted back in to status emails`
      );
      utils.broker.listBrokers.invalidate();
      setSelectedIds(new Set());
    },
    onError: (e) => toast.error(e.message),
  });

  const importMutation = trpc.broker.importBrokers.useMutation({
    onSuccess: (res) => {
      setImportResults(res);
      utils.broker.listBrokers.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const parseCSV = (text: string) => {
    const lines = text.trim().split("\n").filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());
    return lines.slice(1).map((line) => {
      const vals = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
      return row;
    });
  };
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    setImportResults(null);
    const text = await file.text();
    const rawRows = parseCSV(text);
    const preview = rawRows.slice(0, 5).map((r) => ({
      firstName: r["firstname"] || r["first_name"] || r["first name"] || "",
      lastName: r["lastname"] || r["last_name"] || r["last name"] || "",
      email: r["email"] || "",
      emailNotifications: ["false","0","no","off"].includes((r["emailnotifications"] || r["email_notifications"] || "true").toLowerCase()) ? "Off" : "On",
    }));
    setImportPreviewRows(preview);
  };
  const handleImportSubmit = async () => {
    if (!importFile) return;
    const text = await importFile.text();
    const rows = parseCSV(text);
    if (rows.length === 0) { toast.error("No valid rows found in CSV"); return; }
    importMutation.mutate({ rows: rows.map((r) => ({
      firstName: r["firstname"] || r["first_name"] || r["first name"] || "",
      lastName: r["lastname"] || r["last_name"] || r["last name"] || "",
      email: r["email"] || undefined,
      phone: r["phone"] || undefined,
      licenseNumber: r["licensenumber"] || r["license_number"] || r["license number"] || undefined,
      licenseState: r["licensestate"] || r["license_state"] || r["license state"] || undefined,
      brokerageName: r["brokeragename"] || r["brokerage_name"] || r["brokerage"] || undefined,
      statusEmailsOptOut: ["false","0","no","off"].includes((r["emailnotifications"] || r["email_notifications"] || "true").toLowerCase()) ? true : false,
    })) });
  };
  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Use the current filter state to export matching brokers
      const res = await utils.broker.exportBrokers.fetch({
        search: search || undefined,
        status: statusFilter === "all" ? undefined : statusFilter as any,
        emailOptOut: emailFilter === "all" ? undefined : emailFilter,
      });
      const headers = ["ID","FirstName","LastName","Email","Phone","LicenseNumber","LicenseState","LicenseExpiresAt","Status","EmailNotifications","Brokerage","CreatedAt"];
      const rows = res.rows.map((r: any) => [
        r.id, r.firstName, r.lastName, r.email ?? "", r.phone ?? "",
        r.licenseNumber ?? "", r.licenseState ?? "",
        r.licenseExpiresAt ? new Date(r.licenseExpiresAt).toISOString().slice(0,10) : "",
        r.status ?? "", r.statusEmailsOptOut ? "Off" : "On",
        r.brokerageName ?? "", r.createdAt ? new Date(r.createdAt).toISOString().slice(0,10) : "",
      ]);
      const csv = [headers, ...rows].map((row) => row.map((v: any) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url;
      a.download = `brokers-export-${new Date().toISOString().slice(0,10)}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${res.rows.length} broker${res.rows.length !== 1 ? "s" : ""}`);
    } catch (e: any) {
      toast.error("Export failed: " + (e?.message ?? "Unknown error"));
    } finally {
      setIsExporting(false);
    }
  };
  const downloadTemplate = () => {
    const csv = "FirstName,LastName,Email,Phone,LicenseNumber,LicenseState,BrokerageName,EmailNotifications\nJohn,Smith,john@broker.com,555-0100,MLO-12345,NY,ABC Brokerage,true";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "broker-import-template.csv"; a.click();
    URL.revokeObjectURL(url);
  };
  const createForm = useForm<BrokerForm>();
  const editForm = useForm<BrokerForm>();

  const statusColor = (s: string) =>
    s === "active" ? "bg-emerald-100 text-emerald-700" :
    s === "inactive" ? "bg-gray-100 text-gray-600" :
    s === "suspended" ? "bg-red-100 text-red-700" :
    "bg-amber-100 text-amber-700";

  const isExpiringSoon = (dateStr: string | null) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const diff = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff > 0 && diff <= 30;
  };

  const isExpired = (dateStr: string | null) => {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  };

  const brokerList = data?.data ?? [];
  const allSelected = brokerList.length > 0 && brokerList.every((b: any) => selectedIds.has(b.id));
  const someSelected = brokerList.some((b: any) => selectedIds.has(b.id));
  const toggleAll = () => {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(brokerList.map((b: any) => b.id)));
  };
  const toggleOne = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelectedIds(next);
  };
  const handleBulkOptOut = (optOut: boolean) => {
    if (selectedIds.size === 0) return;
    setEmailOptOutMutation.mutate({ brokerIds: Array.from(selectedIds), optOut });
  };
  const handleSingleOptOut = (broker: any, optOut: boolean) => {
    setEmailOptOutMutation.mutate({ brokerIds: [broker.id], optOut });
  };

  const BrokerForm = ({ form, onSubmit, isPending, submitLabel }: any) => (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>First Name *</Label>
          <Input {...form.register("firstName", { required: true })} placeholder="John" />
        </div>
        <div className="space-y-1">
          <Label>Last Name *</Label>
          <Input {...form.register("lastName", { required: true })} placeholder="Smith" />
        </div>
        <div className="space-y-1">
          <Label>Email</Label>
          <Input {...form.register("email")} type="email" placeholder="john@broker.com" />
        </div>
        <div className="space-y-1">
          <Label>Phone</Label>
          <Input {...form.register("phone")} placeholder="+1 555-0100" />
        </div>
        <div className="space-y-1">
          <Label>License Number</Label>
          <Input {...form.register("licenseNumber")} placeholder="MLO-12345" />
        </div>
        <div className="space-y-1">
          <Label>License State</Label>
          <Input {...form.register("licenseState")} placeholder="NY" />
        </div>
        <div className="space-y-1">
          <Label>License Expiry</Label>
          <Input {...form.register("licenseExpiresAt")} type="date" />
        </div>
        <div className="space-y-1">
          <Label>Brokerage</Label>
          <Select
            value={String(form.watch("brokerageId") ?? "none")}
            onValueChange={(v) => form.setValue("brokerageId", v && v !== "none" ? Number(v) : undefined)}
          >
            <SelectTrigger><SelectValue placeholder="Select brokerage" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {brokerages.map((b: any) => (
                <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2 space-y-1">
          <Label>Notes</Label>
          <Textarea {...form.register("notes")} placeholder="Internal notes…" rows={2} />
        </div>
        <div className="col-span-2 flex items-center justify-between rounded-lg border p-3 bg-muted/30">
          <div>
            <p className="text-sm font-medium">Email notifications</p>
            <p className="text-xs text-muted-foreground">Send status update emails to this broker</p>
          </div>
          <Switch
            checked={!form.watch("statusEmailsOptOut")}
            onCheckedChange={(v) => form.setValue("statusEmailsOptOut", !v)}
          />
        </div>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 space-y-6">{/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Brokers</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Manage individual brokers and their license information</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={isExporting} className="gap-2">
            <Download className="w-4 h-4" /> {isExporting ? "Exporting…" : "Export CSV"}
          </Button>
          <Button variant="outline" onClick={() => { setShowImport(true); setImportFile(null); setImportResults(null); setImportPreviewRows([]); }} className="gap-2">
            <Upload className="w-4 h-4" /> Import CSV
          </Button>
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="w-4 h-4" /> New Broker
          </Button>
        </div>
      </div>

      {/* Filters + Bulk Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search brokers…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>
        {/* Email opt-out filter chips */}
        <div className="flex items-center gap-1.5 border rounded-lg p-1 bg-muted/30">
          {(["all", "enabled", "disabled"] as const).map((v) => (
            <button
              key={v}
              onClick={() => { setEmailFilter(v); setPage(1); }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                emailFilter === v
                  ? "bg-background shadow-sm text-foreground border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {v === "all" && <Mail className="w-3 h-3" />}
              {v === "enabled" && <Mail className="w-3 h-3 text-emerald-600" />}
              {v === "disabled" && <MailX className="w-3 h-3 text-red-500" />}
              {v === "all" ? "All Emails" : v === "enabled" ? "Emails On" : "Emails Off"}
            </button>
          ))}
        </div>
        {someSelected && (
          <div className="flex items-center gap-2 ml-auto bg-muted/60 border rounded-lg px-3 py-1.5">
            <span className="text-sm font-medium text-foreground">{selectedIds.size} selected</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 h-7 text-xs bg-background"
                  disabled={setEmailOptOutMutation.isPending}>
                  Email Notifications <ChevronDown className="w-3 h-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleBulkOptOut(false)}>
                  <Mail className="w-4 h-4 mr-2 text-emerald-600" /> Enable for selected
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkOptOut(true)}>
                  <MailX className="w-4 h-4 mr-2 text-red-500" /> Disable for selected
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground"
              onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="px-4 py-3 w-10">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" />
              </th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Name</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Brokerage</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">License</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">License Expiry</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Emails</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deals</th>
              <th className="w-10 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>
            ) : !brokerList.length ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center">
                  <UserCheck className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                  <p className="text-muted-foreground">No brokers yet. Add your first broker to get started.</p>
                </td>
              </tr>
            ) : brokerList.map((b: any) => (
              <tr key={b.id} className="hover:bg-muted/30">
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <Checkbox checked={selectedIds.has(b.id)} onCheckedChange={() => toggleOne(b.id)} aria-label={`Select ${b.firstName}`} />
                </td>
                <td className="px-4 py-3 cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>
                  <div className="font-medium text-foreground">{b.firstName} {b.lastName}</div>
                  {b.email && <div className="text-xs text-muted-foreground">{b.email}</div>}
                </td>
                <td className="px-4 py-3 text-muted-foreground cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>{b.brokerageName ?? "—"}</td>
                <td className="px-4 py-3 text-muted-foreground cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>  
                  {b.licenseNumber ? `${b.licenseNumber}${b.licenseState ? ` (${b.licenseState})` : ""}` : "—"}
                </td>
                <td className="px-4 py-3 cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>
                  {b.licenseExpiresAt ? (
                    <span className={
                      isExpired(b.licenseExpiresAt) ? "text-red-600 font-medium" :
                      isExpiringSoon(b.licenseExpiresAt) ? "text-amber-600 font-medium" :
                      "text-muted-foreground"
                    }>
                      {new Date(b.licenseExpiresAt).toLocaleDateString()}
                      {isExpired(b.licenseExpiresAt) && " (Expired)"}
                      {isExpiringSoon(b.licenseExpiresAt) && " (Expiring soon)"}
                    </span>
                  ) : "—"}
                </td>
                <td className="px-4 py-3 cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusColor(b.status)}`}>
                    {b.status}
                  </span>
                </td>
                {/* Email notifications toggle */}
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={!b.statusEmailsOptOut}
                      onCheckedChange={(v) => handleSingleOptOut(b, !v)}
                      disabled={setEmailOptOutMutation.isPending}
                      aria-label="Email notifications"
                    />
                    {b.statusEmailsOptOut ? (
                      <Badge variant="secondary" className="text-xs gap-1 text-muted-foreground">
                        <MailX className="w-3 h-3" /> Off
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs gap-1 text-emerald-700 border-emerald-200 bg-emerald-50">
                        <Mail className="w-3 h-3" /> On
                      </Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground cursor-pointer" onClick={() => navigate(`/brokers/${b.id}`)}>{b.dealCount ?? 0}</td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => navigate(`/brokers/${b.id}`)} data-keep="true">
                        <ExternalLink className="w-4 h-4 mr-2" /> View Detail
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => { editForm.reset({ ...b, licenseExpiresAt: b.licenseExpiresAt ? new Date(b.licenseExpiresAt).toISOString().split("T")[0] : undefined }); setEditBroker(b); }}>
                        <Pencil className="w-4 h-4 mr-2" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleSingleOptOut(b, !b.statusEmailsOptOut)}>
                        {b.statusEmailsOptOut
                          ? <><Mail className="w-4 h-4 mr-2 text-emerald-600" /> Enable Emails</>
                          : <><MailX className="w-4 h-4 mr-2 text-red-500" /> Disable Emails</>
                        }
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
          <span>{data.total} brokers total</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Broker</DialogTitle></DialogHeader>
          <BrokerForm form={createForm} onSubmit={(d: any) => createMutation.mutate(d)} isPending={createMutation.isPending} submitLabel="Create Broker" />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editBroker} onOpenChange={(o) => !o && setEditBroker(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Broker</DialogTitle></DialogHeader>
          <BrokerForm form={editForm} onSubmit={(d: any) => updateMutation.mutate({ id: editBroker.id, ...d })} isPending={updateMutation.isPending} submitLabel="Save Changes" />
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Broker</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete <strong>{deleteTarget?.firstName} {deleteTarget?.lastName}</strong>? This cannot be undone.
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
      {/* Import CSV Dialog */}
      <Dialog open={showImport} onOpenChange={(o) => { if (!o) { setShowImport(false); setImportFile(null); setImportResults(null); setImportPreviewRows([]); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Upload className="w-4 h-4" /> Import Brokers from CSV</DialogTitle></DialogHeader>
          {!importResults ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Upload a CSV file with broker data. Download the template to see the required format.</p>
              <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2 w-full">
                <Download className="w-4 h-4" /> Download Template CSV
              </Button>
              <div className="space-y-2">
                <Label>CSV File</Label>
                <Input type="file" accept=".csv,text/csv" onChange={handleImportFile} />
                {importFile && <p className="text-xs text-muted-foreground">{importFile.name}</p>}
              </div>
              {importPreviewRows.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Preview (first {importPreviewRows.length} row{importPreviewRows.length !== 1 ? "s" : ""})</p>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="text-left px-2 py-1.5 font-medium text-muted-foreground">Name</th>
                          <th className="text-left px-2 py-1.5 font-medium text-muted-foreground">Email</th>
                          <th className="text-left px-2 py-1.5 font-medium text-muted-foreground">Emails</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importPreviewRows.map((r, i) => (
                          <tr key={i} className="hover:bg-muted/20">
                            <td className="px-2 py-1.5">{r.firstName} {r.lastName}</td>
                            <td className="px-2 py-1.5 text-muted-foreground">{r.email || <span className="italic text-destructive/70">missing</span>}</td>
                            <td className="px-2 py-1.5">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${r.emailNotifications === "On" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                                {r.emailNotifications}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">Columns: FirstName, LastName, Email, Phone, LicenseNumber, LicenseState, BrokerageName, EmailNotifications (true/false). Duplicate emails are skipped. Max 500 rows.</p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowImport(false)}>Cancel</Button>
                <Button onClick={handleImportSubmit} disabled={!importFile || importMutation.isPending} className="gap-2">
                  {importMutation.isPending ? "Importing…" : <><FileText className="w-4 h-4" /> Import</>}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Imported</span>
                  <span className="font-semibold text-emerald-600">{importResults.created}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Skipped (duplicates)</span>
                  <span className="font-semibold text-amber-600">{importResults.skipped}</span>
                </div>
                {importResults.errors.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs font-medium text-destructive">Errors ({importResults.errors.length})</p>
                    <div className="max-h-32 overflow-y-auto space-y-0.5">
                      {importResults.errors.map((e, i) => <p key={i} className="text-xs text-muted-foreground">Row {e.row}: {e.email} — {e.reason}</p>)}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button onClick={() => { setShowImport(false); setImportFile(null); setImportResults(null); }}>Done</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
