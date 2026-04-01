import { useState, useRef } from "react";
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
import { Building2, Plus, Search, MoreVertical, Pencil, Trash2, Users, Upload, Download, AlertCircle, CheckCircle2, XCircle } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

type BrokerageForm = {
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

type ImportRow = {
  name: string;
  city?: string;
  stateProvince?: string;
  country?: string;
  email?: string;
  phone?: string;
  website?: string;
  defaultFeeType?: "FLAT" | "PERCENT" | "POINTS";
  defaultFeeValue?: number;
  notes?: string;
};

type ImportResult = {
  created: number;
  skipped: number;
  errors: { row: number; name: string; reason: string }[];
};

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, "").toLowerCase());
  const rows = lines.slice(1).map(line => {
    const vals = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
    return row;
  });
  return { headers, rows };
}

function mapCSVRow(row: Record<string, string>): ImportRow | null {
  const name = row["name"] || row["brokerage name"] || row["brokerage_name"] || "";
  if (!name) return null;
  const feeTypeRaw = (row["defaultfeetype"] || row["default_fee_type"] || row["fee_type"] || "").toUpperCase();
  const feeType = ["FLAT", "PERCENT", "POINTS"].includes(feeTypeRaw) ? feeTypeRaw as "FLAT" | "PERCENT" | "POINTS" : undefined;
  const feeVal = parseFloat(row["defaultfeevalue"] || row["default_fee_value"] || row["fee_value"] || "");
  return {
    name,
    city: row["city"] || undefined,
    stateProvince: row["state"] || row["stateprovince"] || row["state_province"] || undefined,
    country: row["country"] || undefined,
    email: row["email"] || undefined,
    phone: row["phone"] || undefined,
    website: row["website"] || undefined,
    defaultFeeType: feeType,
    defaultFeeValue: isNaN(feeVal) ? undefined : feeVal,
    notes: row["notes"] || undefined,
  };
}

const CSV_TEMPLATE = `name,city,state,country,email,phone,website,license,fee_type,fee_value,notes
ABC Mortgage Brokers,New York,NY,US,contact@abc.com,+1-555-0100,https://abc.com,MB-12345,PERCENT,1.5,Top partner
XYZ Lending Group,Los Angeles,CA,US,info@xyz.com,+1-555-0200,,MB-67890,FLAT,2500,`;

export default function Brokerages() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editBrokerage, setEditBrokerage] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importParseError, setImportParseError] = useState("");
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const importMutation = trpc.broker.importBrokerages.useMutation({
    onSuccess: (result) => {
      setImportResult(result);
      utils.broker.listBrokerages.invalidate();
      if (result.created > 0) toast.success(`Imported ${result.created} brokerage${result.created > 1 ? "s" : ""}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkStatusMutation = trpc.broker.bulkUpdateBrokerageStatus.useMutation({
    onSuccess: (r) => {
      toast.success(`${r.updated} brokerage${r.updated > 1 ? "s" : ""} marked inactive`);
      setSelectedIds(new Set());
      utils.broker.listBrokerages.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const createForm = useForm<BrokerageForm>();
  const editForm = useForm<BrokerageForm>();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportParseError("");
    setImportResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const { rows } = parseCSV(text);
      const mapped = rows.map(mapCSVRow).filter(Boolean) as ImportRow[];
      if (mapped.length === 0) {
        setImportParseError("No valid rows found. Make sure the CSV has a 'name' column.");
        setImportRows([]);
      } else {
        setImportRows(mapped);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "brokerage_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportSubmit() {
    if (importRows.length === 0) return;
    importMutation.mutate({ rows: importRows });
  }

  function handleOpenImport() {
    setImportRows([]);
    setImportFileName("");
    setImportParseError("");
    setImportResult(null);
    setShowImport(true);
  }

  const statusColor = (s: string) =>
    s === "active" ? "bg-emerald-100 text-emerald-700" :
    s === "inactive" ? "bg-gray-100 text-gray-600" :
    "bg-amber-100 text-amber-700";

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 space-y-6">{/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Brokerages</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Manage brokerage firms and their contact information</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleOpenImport} className="gap-2">
            <Upload className="w-4 h-4" /> Import CSV
          </Button>
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="w-4 h-4" /> New Brokerage
          </Button>
        </div>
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

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-primary/5 border border-primary/20 rounded-lg">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/5"
            disabled={bulkStatusMutation.isPending}
            onClick={() => bulkStatusMutation.mutate({ ids: Array.from(selectedIds), status: "inactive" })}
          >
            <XCircle className="w-3.5 h-3.5" />
            {bulkStatusMutation.isPending ? "Updating..." : "Mark Inactive"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())} className="ml-auto text-muted-foreground">
            Clear selection
          </Button>
        </div>
      )}
      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="w-10 px-4 py-3">
                <Checkbox
                  checked={(data?.data?.length ?? 0) > 0 && (data?.data ?? []).every((b: any) => selectedIds.has(b.id))}
                  onCheckedChange={(checked) => {
                    if (checked) setSelectedIds(new Set((data?.data ?? []).map((b: any) => b.id)));
                    else setSelectedIds(new Set());
                  }}
                />
              </th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Name</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Location</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Contact</th>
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
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selectedIds.has(b.id)}
                    onCheckedChange={(checked) => {
                      setSelectedIds(prev => {
                        const next = new Set(prev);
                        if (checked) next.add(b.id); else next.delete(b.id);
                        return next;
                      });
                    }}
                  />
                </td>
                <td className="px-4 py-3 font-medium">{b.name}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {[b.city, b.stateProvince].filter(Boolean).join(", ") || "—"}
                </td>
                <td className="px-4 py-3">
                  {b.email ? <div className="text-xs text-muted-foreground">{b.email}</div> : <div>—</div>}
                  {b.phone && <div className="text-xs text-muted-foreground">{b.phone}</div>}
                  {!b.email && !b.phone && <span className="text-muted-foreground">—</span>}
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
                      <DropdownMenuItem onClick={() => {
                        editForm.reset({
                          name: b.name,
                          email: b.email ?? "",
                          phone: b.phone ?? "",
                          address: b.address ?? "",
                          city: b.city ?? "",
                          stateProvince: b.stateProvince ?? "",
                          country: b.country ?? "",
                          website: b.website ?? "",
                          notes: b.notes ?? "",
                          status: b.status,
                          defaultFeeType: b.defaultFeeType ?? undefined,
                          defaultFeeValue: b.defaultFeeValue ? parseFloat(b.defaultFeeValue) : undefined,
                        });
                        setEditBrokerage(b);
                      }}>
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
          <form onSubmit={createForm.handleSubmit((d) => createMutation.mutate({
            name: d.name,
            email: d.email || undefined,
            phone: d.phone || undefined,
            address: d.address || undefined,
            city: d.city || undefined,
            stateProvince: d.stateProvince || undefined,
            country: d.country || undefined,
            website: d.website || undefined,
            defaultFeeType: d.defaultFeeType || undefined,
            defaultFeeValue: d.defaultFeeValue ? Number(d.defaultFeeValue) : undefined,
            notes: d.notes || undefined,
          }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label>Brokerage Name *</Label>
                <Input {...createForm.register("name", { required: "Name is required" })} placeholder="ABC Mortgage Brokers" />
                {createForm.formState.errors.name && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{createForm.formState.errors.name.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Contact Email</Label>
                <Input {...createForm.register("email", {
                  validate: v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || "Invalid email address"
                })} type="email" placeholder="jane@broker.com" />
                {createForm.formState.errors.email && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{createForm.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Contact Phone</Label>
                <Input {...createForm.register("phone")} placeholder="+1 555-0100" />
              </div>
              <div className="space-y-1">
                <Label>Website</Label>
                <Input {...createForm.register("website", {
                  validate: v => !v || /^https?:\/\/.+/.test(v) || "Must start with http:// or https://"
                })} placeholder="https://example.com" />
                {createForm.formState.errors.website && (
                  <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{createForm.formState.errors.website.message}</p>
                )}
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
                <Label>State / Province</Label>
                <Input {...createForm.register("stateProvince")} placeholder="NY" />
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
          <form onSubmit={editForm.handleSubmit((d) => updateMutation.mutate({
            id: editBrokerage.id,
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
      {/* CSV Import Dialog */}
      <Dialog open={showImport} onOpenChange={(o) => { if (!o) setShowImport(false); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Import Brokerages from CSV</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
              <div>
                <p className="text-sm font-medium">Need a template?</p>
                <p className="text-xs text-muted-foreground">Download the CSV template with the correct column headers.</p>
              </div>
              <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2 shrink-0">
                <Download className="w-4 h-4" /> Download Template
              </Button>
            </div>
            <div>
              <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" className="w-full gap-2 h-20 border-dashed" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-muted-foreground">{importFileName ? importFileName : "Click to select a CSV file"}</span>
              </Button>
            </div>
            {importParseError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{importParseError}
              </div>
            )}
            {importRows.length > 0 && !importResult && (
              <div>
                <p className="text-sm font-medium mb-2">{importRows.length} row{importRows.length > 1 ? "s" : ""} ready to import</p>
                <div className="border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium">Name</th>
                        <th className="text-left px-3 py-2 font-medium">City</th>
                        <th className="text-left px-3 py-2 font-medium">State</th>
                        <th className="text-left px-3 py-2 font-medium">Email</th>

                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {importRows.map((r, i) => (
                        <tr key={i}>
                          <td className="px-3 py-1.5 font-medium">{r.name}</td>
                          <td className="px-3 py-1.5 text-muted-foreground">{r.city ?? "—"}</td>
                          <td className="px-3 py-1.5 text-muted-foreground">{r.stateProvince ?? "—"}</td>
                          <td className="px-3 py-1.5 text-muted-foreground">{r.email ?? "—"}</td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {importResult && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Import complete</p>
                    <p className="text-xs text-muted-foreground">{importResult.created} created &middot; {importResult.skipped} skipped (duplicates)</p>
                  </div>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-1">
                    <p className="text-sm font-medium text-amber-800">Rows with issues ({importResult.errors.length})</p>
                    {importResult.errors.map((e, i) => (
                      <p key={i} className="text-xs text-amber-700">Row {e.row}: <strong>{e.name}</strong> — {e.reason}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowImport(false)}>{importResult ? "Close" : "Cancel"}</Button>
            {!importResult && (
              <Button onClick={handleImportSubmit} disabled={importRows.length === 0 || importMutation.isPending}>
                {importMutation.isPending ? "Importing..." : `Import ${importRows.length > 0 ? importRows.length + " " : ""}Brokerages`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
