import React, { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Building2, Palette, Package, DollarSign, Settings, Plus, Trash2, Loader2, Save, SendHorizonal, ShieldCheck, X } from "lucide-react";

const PRODUCT_LABELS: Record<string, { label: string; color: string }> = {
  bridge: { label: "Bridge Loan", color: "bg-blue-100 text-blue-800" },
  construction: { label: "Construction Loan", color: "bg-green-100 text-green-800" },
  rehab: { label: "Rehab Loan", color: "bg-yellow-100 text-yellow-800" },
  commercial: { label: "Commercial Loan", color: "bg-purple-100 text-purple-800" },
};

// ── Send Test Digest Button ──────────────────────────────────────────────────
function SendTestDigestButton() {
  const testDigestMutation = trpc.system.sendTestDigest.useMutation({
    onSuccess: (res) => {
      if (res.success) {
        toast.success(res.message ?? "Test digest sent successfully.");
      } else {
        toast.warning(res.message ?? "Nothing to send.");
      }
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5"
      disabled={testDigestMutation.isPending}
      onClick={() => testDigestMutation.mutate()}
    >
      {testDigestMutation.isPending
        ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending...</>
        : <><SendHorizonal className="w-3.5 h-3.5" />Send Test Now</>}
    </Button>
  );
}

export default function TenantConfig() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;

  const { data: tenant, refetch: refetchTenant } = trpc.tenants.get.useQuery({ id: tenantId });
  const { data: settings, refetch: refetchSettings } = trpc.tenants.getSettings.useQuery({ tenantId });
  const { data: products, refetch: refetchProducts } = trpc.productConfig.list.useQuery({ tenantId });
  const { data: fees, refetch: refetchFees } = trpc.feeConfig.list.useQuery({ tenantId });

  const [brandingForm, setBrandingForm] = useState({ primaryColor: "", secondaryColor: "", logoUrl: "" });
  const [settingsForm, setSettingsForm] = useState({ emailFromName: "", emailFromAddress: "", borrowerPortalEnabled: false, investorPortalEnabled: false });
  const [newFee, setNewFee] = useState({ feeType: "origination", name: "", amount: "", isPercentage: false });
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);

  // Eligibility rules form state
  const [eligForm, setEligForm] = useState({
    eligMaxLtv: "",
    eligMinCreditScore: "",
    eligMaxLoanAmount: "",
    eligMinLoanAmount: "",
    eligMinDscr: "",
    eligApprovedStates: [] as string[],
    eligApprovedPropertyTypes: [] as string[],
    eligMinTermMonths: "",
    eligMaxTermMonths: "",
    eligMaxExposurePerBorrower: "",
    eligRequireAppraisal: true,
    eligRequireTitleInsurance: true,
    eligRequireHazardInsurance: true,
  });
  const [newState, setNewState] = useState("");
  const [newPropType, setNewPropType] = useState("");

  // Populate eligibility form when settings load
  const eligFormInitialised = useRef(false);
  useEffect(() => {
    if (settings && !eligFormInitialised.current) {
      eligFormInitialised.current = true;
      setEligForm({
        eligMaxLtv: settings.eligMaxLtv != null ? String(settings.eligMaxLtv) : "",
        eligMinCreditScore: settings.eligMinCreditScore != null ? String(settings.eligMinCreditScore) : "",
        eligMaxLoanAmount: settings.eligMaxLoanAmount != null ? String(settings.eligMaxLoanAmount) : "",
        eligMinLoanAmount: settings.eligMinLoanAmount != null ? String(settings.eligMinLoanAmount) : "",
        eligMinDscr: settings.eligMinDscr != null ? String(settings.eligMinDscr) : "",
        eligApprovedStates: (settings.eligApprovedStates as string[] | null) ?? [],
        eligApprovedPropertyTypes: (settings.eligApprovedPropertyTypes as string[] | null) ?? [],
        eligMinTermMonths: settings.eligMinTermMonths != null ? String(settings.eligMinTermMonths) : "",
        eligMaxTermMonths: settings.eligMaxTermMonths != null ? String(settings.eligMaxTermMonths) : "",
        eligMaxExposurePerBorrower: settings.eligMaxExposurePerBorrower != null ? String(settings.eligMaxExposurePerBorrower) : "",
        eligRequireAppraisal: settings.eligRequireAppraisal ?? true,
        eligRequireTitleInsurance: settings.eligRequireTitleInsurance ?? true,
        eligRequireHazardInsurance: settings.eligRequireHazardInsurance ?? true,
      });
    }
  }, [settings]);

  const utils = trpc.useUtils();

  const updateTenant = trpc.tenants.update.useMutation({
    onSuccess: () => { toast.success("Branding updated"); refetchTenant(); },
    onError: (e) => toast.error(e.message),
  });

  const updateSettings = trpc.tenants.updateSettings.useMutation({
    onSuccess: () => { toast.success("Settings updated"); refetchSettings(); },
    onError: (e) => toast.error(e.message),
  });

  const updateProduct = trpc.productConfig.update.useMutation({
    onSuccess: () => { toast.success("Product config updated"); refetchProducts(); },
    onError: (e) => toast.error(e.message),
  });

  const createFee = trpc.feeConfig.create.useMutation({
    onSuccess: () => { toast.success("Fee created"); setFeeDialogOpen(false); refetchFees(); setNewFee({ feeType: "origination", name: "", amount: "", isPercentage: false }); },
    onError: (e) => toast.error(e.message),
  });

  const deleteFee = trpc.feeConfig.delete.useMutation({
    onSuccess: () => { toast.success("Fee deleted"); refetchFees(); },
    onError: (e) => toast.error(e.message),
  });

  const saveBranding = () => {
    updateTenant.mutate({ id: tenantId, ...brandingForm });
  };

  const saveSettings = () => {
    updateSettings.mutate({ tenantId, ...settingsForm });
  };

  const saveEligibilityRules = () => {
    updateSettings.mutate({
      tenantId,
      eligMaxLtv: eligForm.eligMaxLtv !== "" ? Number(eligForm.eligMaxLtv) : null,
      eligMinCreditScore: eligForm.eligMinCreditScore !== "" ? Number(eligForm.eligMinCreditScore) : null,
      eligMaxLoanAmount: eligForm.eligMaxLoanAmount !== "" ? Number(eligForm.eligMaxLoanAmount) : null,
      eligMinLoanAmount: eligForm.eligMinLoanAmount !== "" ? Number(eligForm.eligMinLoanAmount) : null,
      eligMinDscr: eligForm.eligMinDscr !== "" ? Number(eligForm.eligMinDscr) : null,
      eligApprovedStates: eligForm.eligApprovedStates,
      eligApprovedPropertyTypes: eligForm.eligApprovedPropertyTypes,
      eligMinTermMonths: eligForm.eligMinTermMonths !== "" ? Number(eligForm.eligMinTermMonths) : null,
      eligMaxTermMonths: eligForm.eligMaxTermMonths !== "" ? Number(eligForm.eligMaxTermMonths) : null,
      eligMaxExposurePerBorrower: eligForm.eligMaxExposurePerBorrower !== "" ? Number(eligForm.eligMaxExposurePerBorrower) : null,
      eligRequireAppraisal: eligForm.eligRequireAppraisal,
      eligRequireTitleInsurance: eligForm.eligRequireTitleInsurance,
      eligRequireHazardInsurance: eligForm.eligRequireHazardInsurance,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Tenant Configuration</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Configure branding, products, fees, and settings for{" "}
          <span className="font-medium text-foreground">{tenant?.name ?? "your organization"}</span>
        </p>
      </div>

      <Tabs defaultValue="branding">
        <TabsList className="grid grid-cols-4 w-full max-w-lg">
          <TabsTrigger value="branding"><Palette className="w-3.5 h-3.5 mr-1.5" />Branding</TabsTrigger>
          <TabsTrigger value="products"><Package className="w-3.5 h-3.5 mr-1.5" />Products</TabsTrigger>
          <TabsTrigger value="fees"><DollarSign className="w-3.5 h-3.5 mr-1.5" />Fees</TabsTrigger>
          <TabsTrigger value="settings"><Settings className="w-3.5 h-3.5 mr-1.5" />Settings</TabsTrigger>
        </TabsList>

        {/* BRANDING TAB */}
        <TabsContent value="branding" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Organization Branding</CardTitle>
                <CardDescription>Customize your platform appearance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Organization Name</Label>
                  <Input value={tenant?.name ?? ""} disabled className="bg-muted" />
                </div>
                <div className="space-y-1.5">
                  <Label>Subdomain</Label>
                  <div className="flex items-center gap-2">
                    <Input value={tenant?.subdomain ?? ""} disabled className="bg-muted" />
                    <span className="text-sm text-muted-foreground whitespace-nowrap">.mortgageautomator.com</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Logo URL</Label>
                  <Input placeholder="https://your-cdn.com/logo.png"
                    defaultValue={tenant?.logoUrl ?? ""}
                    onChange={(e) => setBrandingForm(f => ({ ...f, logoUrl: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Primary Color</Label>
                    <div className="flex gap-2">
                      <input type="color" className="w-10 h-9 rounded border cursor-pointer"
                        defaultValue={tenant?.primaryColor ?? "#1e3a5f"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))} />
                      <Input placeholder="#1e3a5f" className="font-mono text-sm"
                        defaultValue={tenant?.primaryColor ?? "#1e3a5f"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Secondary Color</Label>
                    <div className="flex gap-2">
                      <input type="color" className="w-10 h-9 rounded border cursor-pointer"
                        defaultValue={tenant?.secondaryColor ?? "#0d9488"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, secondaryColor: e.target.value }))} />
                      <Input placeholder="#0d9488" className="font-mono text-sm"
                        defaultValue={tenant?.secondaryColor ?? "#0d9488"}
                        onChange={(e) => setBrandingForm(f => ({ ...f, secondaryColor: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <Button onClick={saveBranding} disabled={updateTenant.isPending}>
                  {updateTenant.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Branding</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Tenant Details</CardTitle>
                <CardDescription>Current configuration overview</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "Status", value: <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">{tenant?.status ?? "—"}</Badge> },
                  { label: "Country", value: tenant?.country ?? "—" },
                  { label: "Currency", value: tenant?.currency ?? "—" },
                  { label: "Portal Subdomain", value: tenant?.portalSubdomain ?? "Not configured" },
                  { label: "Created", value: tenant?.createdAt ? new Date(tenant.createdAt).toLocaleDateString() : "—" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between py-2 border-b last:border-0">
                    <span className="text-sm text-muted-foreground">{item.label}</span>
                    <span className="text-sm font-medium">{item.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* PRODUCTS TAB */}
        <TabsContent value="products" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(products ?? []).map((product) => {
              const meta = PRODUCT_LABELS[product.productType] ?? { label: product.productType, color: "" };
              return (
                <Card key={product.id} className="border shadow-sm">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{meta.label}</CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge className={`text-xs ${meta.color}`}>{product.productType}</Badge>
                        <Switch
                          checked={product.isEnabled}
                          onCheckedChange={(v) => updateProduct.mutate({ tenantId, productType: product.productType, isEnabled: v })}
                        />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Default Rate (%)</Label>
                        <Input
                          type="number" step="0.001" className="text-sm h-8"
                          defaultValue={product.defaultRate ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, defaultRate: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Min Rate (%)</Label>
                        <Input
                          type="number" step="0.001" className="text-sm h-8"
                          defaultValue={product.minRate ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, minRate: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Max Rate (%)</Label>
                        <Input
                          type="number" step="0.001" className="text-sm h-8"
                          defaultValue={product.maxRate ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, maxRate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Default Term (mo)</Label>
                        <Input
                          type="number" className="text-sm h-8"
                          defaultValue={product.defaultTermMonths ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, defaultTermMonths: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Min Term (mo)</Label>
                        <Input
                          type="number" className="text-sm h-8"
                          defaultValue={product.minTermMonths ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, minTermMonths: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Max LTV (%)</Label>
                        <Input
                          type="number" step="0.01" className="text-sm h-8"
                          defaultValue={product.maxLtv ?? ""}
                          onBlur={(e) => updateProduct.mutate({ tenantId, productType: product.productType, maxLtv: e.target.value })}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* FEES TAB */}
        <TabsContent value="fees" className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">{fees?.length ?? 0} fee configurations</p>
            <Dialog open={feeDialogOpen} onOpenChange={setFeeDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="w-4 h-4 mr-2" />Add Fee</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Fee Configuration</DialogTitle>
                  <DialogDescription>Define a new fee for this tenant</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label>Fee Type</Label>
                    <Select value={newFee.feeType} onValueChange={(v) => setNewFee(f => ({ ...f, feeType: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["origination", "processing", "underwriting", "appraisal", "title", "legal", "broker", "other"].map(t => (
                          <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Fee Name</Label>
                    <Input placeholder="e.g. Origination Fee" value={newFee.name}
                      onChange={(e) => setNewFee(f => ({ ...f, name: e.target.value }))} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Amount</Label>
                      <Input type="number" step="0.01" placeholder="0.00" value={newFee.amount}
                        onChange={(e) => setNewFee(f => ({ ...f, amount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Type</Label>
                      <Select value={newFee.isPercentage ? "percent" : "flat"}
                        onValueChange={(v) => setNewFee(f => ({ ...f, isPercentage: v === "percent" }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flat">Flat ($)</SelectItem>
                          <SelectItem value="percent">Percentage (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setFeeDialogOpen(false)}>Cancel</Button>
                  <Button
                    disabled={!newFee.name || !newFee.amount || createFee.isPending}
                    onClick={() => createFee.mutate({ tenantId, ...newFee, amount: newFee.amount })}>
                    {createFee.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Adding...</> : "Add Fee"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Card className="border shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fee Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(fees ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No fees configured yet
                      </TableCell>
                    </TableRow>
                  ) : (fees ?? []).map((fee) => (
                    <TableRow key={fee.id}>
                      <TableCell>
                        <p className="font-medium text-sm">{fee.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{fee.feeType}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {fee.isPercentage ? "Percentage" : "Flat"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {fee.isPercentage ? `${fee.amount}%` : `$${Number(fee.amount).toLocaleString()}`}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={fee.isEnabled}
                          onCheckedChange={(v) => {
                            trpc.feeConfig.update.useMutation();
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => deleteFee.mutate({ id: fee.id, tenantId })}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SETTINGS TAB */}
        <TabsContent value="settings" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Email Configuration</CardTitle>
                <CardDescription>Configure outbound email settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>From Name</Label>
                  <Input placeholder="Lend Automate"
                    defaultValue={settings?.emailFromName ?? ""}
                    onChange={(e) => setSettingsForm(f => ({ ...f, emailFromName: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>From Email Address</Label>
                  <Input type="email" placeholder="noreply@yourcompany.com"
                    defaultValue={settings?.emailFromAddress ?? ""}
                    onChange={(e) => setSettingsForm(f => ({ ...f, emailFromAddress: e.target.value }))} />
                </div>
                <Button onClick={saveSettings} disabled={updateSettings.isPending}>
                  {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Settings</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Portal Access</CardTitle>
                <CardDescription>Enable or disable external portals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b">
                  <div>
                    <p className="font-medium text-sm">Borrower Portal</p>
                    <p className="text-xs text-muted-foreground">Allow borrowers to access their loan information</p>
                  </div>
                  <Switch
                    checked={settings?.borrowerPortalEnabled ?? false}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, borrowerPortalEnabled: v })}
                  />
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-sm">Investor Portal</p>
                    <p className="text-xs text-muted-foreground">Allow investors to view their portfolio and distributions</p>
                  </div>
                  <Switch
                    checked={settings?.investorPortalEnabled ?? false}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, investorPortalEnabled: v })}
                  />
                </div>
              </CardContent>
            </Card>

            {/* ── Daily Deals Digest ────────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Daily Deals Digest</CardTitle>
                <CardDescription>Configure when the pending deals summary notification fires each weekday</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between py-3 border-b">
                  <div>
                    <p className="font-medium text-sm">Enable Daily Digest</p>
                    <p className="text-xs text-muted-foreground">Send a morning summary of deals awaiting action</p>
                  </div>
                  <Switch
                    checked={settings?.digestEnabled ?? true}
                    onCheckedChange={(v) => updateSettings.mutate({ tenantId, digestEnabled: v })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Send Time (server timezone)</Label>
                  <Select
                    value={String(settings?.digestHour ?? 8)}
                    onValueChange={(v) => updateSettings.mutate({ tenantId, digestHour: parseInt(v) })}
                    disabled={!(settings?.digestEnabled ?? true)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select hour" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i.toString().padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Digest runs Monday–Friday at the selected hour</p>
                </div>
                <div className="space-y-2">
                  <Label>Stages to Include</Label>
                  <div className="flex flex-wrap gap-2">
                    {["underwriting", "approved", "conditional_approval", "processing", "clear_to_close"].map((stage) => {
                      const activeStages: string[] = (settings?.digestStages as string[] | null) ?? ["underwriting", "approved", "conditional_approval"];
                      const isActive = activeStages.includes(stage);
                      return (
                        <button
                          key={stage}
                          type="button"
                          disabled={!(settings?.digestEnabled ?? true)}
                          onClick={() => {
                            const next = isActive
                              ? activeStages.filter((s) => s !== stage)
                              : [...activeStages, stage];
                            updateSettings.mutate({ tenantId, digestStages: next });
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                            isActive
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted text-muted-foreground border-border hover:border-primary/50"
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                          {stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">Only deals in selected stages appear in the digest</p>
                </div>
                {/* Send Test Digest */}
                <div className="flex items-center justify-between pt-4 border-t">
                  <div>
                    <p className="font-medium text-sm">Preview Digest</p>
                    <p className="text-xs text-muted-foreground">Send a test notification now to verify content and formatting</p>
                  </div>
                  <SendTestDigestButton />
                </div>
              </CardContent>
            </Card>
            {/* ── Loan Eligibility Rules ─────────────────────────────────── */}
            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Loan Eligibility Rules
                  </CardTitle>
                  <CardDescription>Set portfolio-wide underwriting guardrails. Deals are checked against these rules when running an eligibility check.</CardDescription>
                </div>
                <Button size="sm" onClick={saveEligibilityRules} disabled={updateSettings.isPending} className="gap-1.5">
                  {updateSettings.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Rules
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* ── Numeric Limits ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Numeric Limits</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Max LTV (%)</Label>
                      <Input type="number" min={0} max={100} step={0.5} placeholder="e.g. 75" value={eligForm.eligMaxLtv} onChange={e => setEligForm(f => ({ ...f, eligMaxLtv: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Credit Score</Label>
                      <Input type="number" min={300} max={850} step={1} placeholder="e.g. 620" value={eligForm.eligMinCreditScore} onChange={e => setEligForm(f => ({ ...f, eligMinCreditScore: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Loan Amount ($)</Label>
                      <Input type="number" min={0} step={1000} placeholder="e.g. 100000" value={eligForm.eligMinLoanAmount} onChange={e => setEligForm(f => ({ ...f, eligMinLoanAmount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Loan Amount ($)</Label>
                      <Input type="number" min={0} step={1000} placeholder="e.g. 5000000" value={eligForm.eligMaxLoanAmount} onChange={e => setEligForm(f => ({ ...f, eligMaxLoanAmount: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min DSCR</Label>
                      <Input type="number" min={0} step={0.01} placeholder="e.g. 1.25" value={eligForm.eligMinDscr} onChange={e => setEligForm(f => ({ ...f, eligMinDscr: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Exposure per Borrower ($)</Label>
                      <Input type="number" min={0} step={10000} placeholder="e.g. 10000000" value={eligForm.eligMaxExposurePerBorrower} onChange={e => setEligForm(f => ({ ...f, eligMaxExposurePerBorrower: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Min Loan Term (months)</Label>
                      <Input type="number" min={1} step={1} placeholder="e.g. 3" value={eligForm.eligMinTermMonths} onChange={e => setEligForm(f => ({ ...f, eligMinTermMonths: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Loan Term (months)</Label>
                      <Input type="number" min={1} step={1} placeholder="e.g. 36" value={eligForm.eligMaxTermMonths} onChange={e => setEligForm(f => ({ ...f, eligMaxTermMonths: e.target.value }))} />
                    </div>
                  </div>
                </div>

                {/* ── Approved States ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Approved States</p>
                  <p className="text-xs text-muted-foreground mb-2">Leave empty to allow all states. Add state codes (e.g. CA, TX, FL).</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {eligForm.eligApprovedStates.map(s => (
                      <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-medium">
                        {s}
                        <button onClick={() => setEligForm(f => ({ ...f, eligApprovedStates: f.eligApprovedStates.filter(x => x !== s) }))} className="hover:text-blue-600"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input className="max-w-[120px]" placeholder="e.g. CA" maxLength={2} value={newState} onChange={e => setNewState(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === "Enter" && newState.trim() && !eligForm.eligApprovedStates.includes(newState.trim())) { setEligForm(f => ({ ...f, eligApprovedStates: [...f.eligApprovedStates, newState.trim()] })); setNewState(""); }}} />
                    <Button size="sm" variant="outline" onClick={() => { if (newState.trim() && !eligForm.eligApprovedStates.includes(newState.trim())) { setEligForm(f => ({ ...f, eligApprovedStates: [...f.eligApprovedStates, newState.trim()] })); setNewState(""); }}}><Plus className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>

                {/* ── Approved Property Types ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Approved Property Types</p>
                  <p className="text-xs text-muted-foreground mb-2">Leave empty to allow all types.</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {eligForm.eligApprovedPropertyTypes.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-medium">
                        {t}
                        <button onClick={() => setEligForm(f => ({ ...f, eligApprovedPropertyTypes: f.eligApprovedPropertyTypes.filter(x => x !== t) }))} className="hover:text-purple-600"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {["SFR", "Multi-Family", "Commercial", "Land", "Mixed-Use", "Condo", "Industrial"].map(pt => (
                      <Button key={pt} size="sm" variant={eligForm.eligApprovedPropertyTypes.includes(pt) ? "default" : "outline"} className="h-7 text-xs" onClick={() => setEligForm(f => ({ ...f, eligApprovedPropertyTypes: f.eligApprovedPropertyTypes.includes(pt) ? f.eligApprovedPropertyTypes.filter(x => x !== pt) : [...f.eligApprovedPropertyTypes, pt] }))}>{pt}</Button>
                    ))}
                    <div className="flex gap-2">
                      <Input className="max-w-[160px] h-7 text-xs" placeholder="Custom type..." value={newPropType} onChange={e => setNewPropType(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && newPropType.trim() && !eligForm.eligApprovedPropertyTypes.includes(newPropType.trim())) { setEligForm(f => ({ ...f, eligApprovedPropertyTypes: [...f.eligApprovedPropertyTypes, newPropType.trim()] })); setNewPropType(""); }}} />
                      <Button size="sm" variant="outline" className="h-7" onClick={() => { if (newPropType.trim() && !eligForm.eligApprovedPropertyTypes.includes(newPropType.trim())) { setEligForm(f => ({ ...f, eligApprovedPropertyTypes: [...f.eligApprovedPropertyTypes, newPropType.trim()] })); setNewPropType(""); }}}><Plus className="w-3 h-3" /></Button>
                    </div>
                  </div>
                </div>

                {/* ── Required Documents ── */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Required at Origination</p>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Appraisal</p>
                        <p className="text-xs text-muted-foreground">All loans must have a completed appraisal before funding</p>
                      </div>
                      <Switch checked={eligForm.eligRequireAppraisal} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireAppraisal: v }))} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Title Insurance</p>
                        <p className="text-xs text-muted-foreground">Lender title insurance policy required at closing</p>
                      </div>
                      <Switch checked={eligForm.eligRequireTitleInsurance} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireTitleInsurance: v }))} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Require Hazard Insurance</p>
                        <p className="text-xs text-muted-foreground">Borrower must provide proof of hazard insurance</p>
                      </div>
                      <Switch checked={eligForm.eligRequireHazardInsurance} onCheckedChange={v => setEligForm(f => ({ ...f, eligRequireHazardInsurance: v }))} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Jurisdiction & Compliance</CardTitle>
                <CardDescription>Configure compliance settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Default Jurisdiction</Label>
                  <Select defaultValue={settings?.defaultJurisdiction ?? ""}>
                    <SelectTrigger><SelectValue placeholder="Select jurisdiction" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="US-CA">California (US)</SelectItem>
                      <SelectItem value="US-TX">Texas (US)</SelectItem>
                      <SelectItem value="US-FL">Florida (US)</SelectItem>
                      <SelectItem value="US-NY">New York (US)</SelectItem>
                      <SelectItem value="CA-ON">Ontario (Canada)</SelectItem>
                      <SelectItem value="CA-BC">British Columbia (Canada)</SelectItem>
                      <SelectItem value="CA-AB">Alberta (Canada)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Compliance Pack</Label>
                  <Select defaultValue={settings?.compliancePack ?? ""}>
                    <SelectTrigger><SelectValue placeholder="Select compliance pack" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="us-trid">US — TRID</SelectItem>
                      <SelectItem value="us-general">US — General Private Lending</SelectItem>
                      <SelectItem value="ca-cost-of-borrowing">Canada — Cost of Borrowing</SelectItem>
                      <SelectItem value="ca-ontario-fsra">Ontario — FSRA</SelectItem>
                      <SelectItem value="ca-bc-bcfsa">BC — BCFSA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={() => toast.info("Compliance settings saved")} variant="outline">
                  <Save className="w-4 h-4 mr-2" />Save Compliance Settings
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
