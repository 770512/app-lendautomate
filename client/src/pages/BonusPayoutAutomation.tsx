import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { DollarSign, FileText, CheckCircle, AlertCircle, TrendingUp, Plus, Download, RefreshCw } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

const CURRENT_YEAR = new Date().getFullYear();

function batchStatusColor(status: string) {
  const map: Record<string, string> = {
    completed: 'bg-green-100 text-green-700',
    approved: 'bg-blue-100 text-blue-700',
    processing: 'bg-purple-100 text-purple-700',
    pending_approval: 'bg-yellow-100 text-yellow-700',
    draft: 'bg-gray-100 text-gray-600',
    failed: 'bg-red-100 text-red-700',
  };
  return map[status] || 'bg-gray-100 text-gray-600';
}

export function BonusPayoutAutomation() {
  const [isLoading] = useState(false);
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;

  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showAddItemsDialog, setShowAddItemsDialog] = useState(false);
  const [w2Year, setW2Year] = useState(CURRENT_YEAR - 1);

  // New batch form
  const [newBatch, setNewBatch] = useState({
    payrollProvider: 'manual' as const,
  });

  // New bonus item form
  const [newItems, setNewItems] = useState([{ officerId: '', bonusAmount: '' }]);

  // Webhook secret management state
  const [showSecretDialog, setShowSecretDialog] = useState(false);
  const [secretForm, setSecretForm] = useState({ provider: 'adp' as const, secret: '', description: '' });

  // Test harness state
  const [showTestDialog, setShowTestDialog] = useState(false);
  const [testForm, setTestForm] = useState({
    provider: 'adp' as 'adp' | 'guidepoint' | 'bamboohr' | 'rippling' | 'manual',
    eventType: 'batch.completed',
  });
  const [testResult, setTestResult] = useState<{
    success: boolean;
    hasSecret: boolean;
    signatureValid: boolean | null;
    generatedSignature: string | null;
    rawPayload: string;
    externalTransactionId: string;
    message: string;
  } | null>(null);

  // ── tRPC queries ──────────────────────────────────────────────────────────
  const { data: batchHistoryData, isLoading: loadingBatches, refetch: refetchBatches } =
    trpc.bonusPayoutAutomation.getBatchHistory.useQuery({ tenantId, limit: 50 });

  const { data: statsData, isLoading: loadingStats } =
    trpc.bonusPayoutAutomation.getPayrollStats.useQuery({ tenantId });

  const { data: batchDetails, isLoading: loadingDetails } =
    trpc.bonusPayoutAutomation.getBatchDetails.useQuery(
      { batchId: selectedBatchId! },
      { enabled: !!selectedBatchId }
    );

  const { data: w2Data, isLoading: loadingW2 } =
    trpc.bonusPayoutAutomation.getW2Records.useQuery({ tenantId, taxYear: w2Year });

  const { data: exportCSVData } =
    trpc.bonusPayoutAutomation.exportPayrollCSV.useQuery(
      { batchId: selectedBatchId! },
      { enabled: !!selectedBatchId }
    );

  // Tax preview for new items
  const taxPreviewItems = useMemo(
    () =>
      newItems
        .filter(i => i.officerId && i.bonusAmount)
        .map(i => ({ officerId: parseInt(i.officerId), bonusAmount: parseFloat(i.bonusAmount) })),
    [newItems]
  );

  const { data: taxPreviewData } =
    trpc.bonusPayoutAutomation.getTaxPreview.useQuery(
      { bonusItems: taxPreviewItems },
      { enabled: taxPreviewItems.length > 0 }
    );

  // ── mutations ─────────────────────────────────────────────────────────────
  const utils = trpc.useUtils();

  const createBatch = trpc.bonusPayoutAutomation.createBonusPayrollBatch.useMutation({
    onSuccess: (data) => {
      toast.success(`Batch #${data.batchId} created successfully.`);
      setShowCreateDialog(false);
      setSelectedBatchId(data.batchId);
      utils.bonusPayoutAutomation.getBatchHistory.invalidate({ tenantId });
      utils.bonusPayoutAutomation.getPayrollStats.invalidate({ tenantId });
    },
    onError: (err) => toast.error(err.message),
  });

  const addItems = trpc.bonusPayoutAutomation.addBonusItemsToBatch.useMutation({
    onSuccess: () => {
      toast.success('Bonus items added to batch.');
      setShowAddItemsDialog(false);
      setNewItems([{ officerId: '', bonusAmount: '' }]);
      if (selectedBatchId) {
        utils.bonusPayoutAutomation.getBatchDetails.invalidate({ batchId: selectedBatchId });
        utils.bonusPayoutAutomation.getBatchHistory.invalidate({ tenantId });
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const approveBatch = trpc.bonusPayoutAutomation.approveBatch.useMutation({
    onSuccess: () => {
      toast.success('Batch approved.');
      utils.bonusPayoutAutomation.getBatchHistory.invalidate({ tenantId });
      if (selectedBatchId) utils.bonusPayoutAutomation.getBatchDetails.invalidate({ batchId: selectedBatchId });
    },
  });

  const processBatch = trpc.bonusPayoutAutomation.processBatch.useMutation({
    onSuccess: () => {
      toast.success('Batch processing started.');
      utils.bonusPayoutAutomation.getBatchHistory.invalidate({ tenantId });
    },
  });

  const completeBatch = trpc.bonusPayoutAutomation.completeBatchProcessing.useMutation({
    onSuccess: () => {
      toast.success('Batch completed.');
      utils.bonusPayoutAutomation.getBatchHistory.invalidate({ tenantId });
      utils.bonusPayoutAutomation.getPayrollStats.invalidate({ tenantId });
    },
  });

  const generateW2 = trpc.bonusPayoutAutomation.generateW2Records.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.w2RecordsCreated} W-2 records created for ${w2Year}.`);
      utils.bonusPayoutAutomation.getW2Records.invalidate({ tenantId, taxYear: w2Year });
    },
    onError: (err) => toast.error(err.message),
  });

  const markW2Filed = trpc.bonusPayoutAutomation.markW2Filed.useMutation({
    onSuccess: () => {
      utils.bonusPayoutAutomation.getW2Records.invalidate({ tenantId, taxYear: w2Year });
    },
  });

  // Webhook log query
  const { data: webhookLogsData, refetch: refetchWebhookLogs } =
    trpc.bonusPayoutAutomation.getWebhookLogs.useQuery(
      { tenantId, batchId: selectedBatchId ?? undefined, limit: 20 },
      { enabled: true }
    );

  // Webhook secrets query
  const { data: webhookSecretsData, refetch: refetchSecrets } =
    trpc.bonusPayoutAutomation.getWebhookSecrets.useQuery({ tenantId });

  const manageSecret = trpc.bonusPayoutAutomation.manageWebhookSecret.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      setShowSecretDialog(false);
      setSecretForm({ provider: 'adp', secret: '', description: '' });
      refetchSecrets();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteSecret = trpc.bonusPayoutAutomation.deleteWebhookSecret.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      refetchSecrets();
    },
    onError: (err) => toast.error(err.message),
  });

  // retryWebhook mutation — re-fires a failed webhook log entry
  const [retryingLogId, setRetryingLogId] = useState<number | null>(null);

  const retryWebhook = trpc.bonusPayoutAutomation.retryWebhook.useMutation({
    onSuccess: (data) => {
      setRetryingLogId(null);
      if (data.success) {
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
      refetchWebhookLogs();
    },
    onError: (err) => {
      setRetryingLogId(null);
      toast.error(`Retry failed: ${err.message}`);
    },
  });

  const sendTestWebhook = trpc.bonusPayoutAutomation.sendTestWebhook.useMutation({
    onSuccess: (data) => {
      setTestResult(data);
      if (data.success) {
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
      refetchWebhookLogs();
    },
    onError: (err) => {
      toast.error(`Test webhook failed: ${err.message}`);
    },
  });

  // ── helpers ───────────────────────────────────────────────────────────────
  const batches = batchHistoryData?.batches ?? [];
  const stats = statsData;
  const w2Records = w2Data?.records ?? [];

  function handleExportCSV() {
    if (!exportCSVData?.csv) return;
    const blob = new Blob([exportCSVData.csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportCSVData.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Chart data
  const batchChartData = batches.slice(0, 8).map(b => ({
    date: new Date(b.batchDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    gross: b.totalAmount,
    net: b.totalNetAmount,
    tax: b.totalTaxWithholding,
  }));

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Bonus Payout Automation</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground mt-1">
            Automated payroll processing with tax calculations and W-2 reporting
          </p>
        </div>
        <div className="flex gap-2">
          {selectedBatchId && (
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </Button>
          )}
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-2" /> New Batch
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Total Gross Paid</div>
                <div className="text-2xl font-bold">
                  ${((stats?.totalGrossPaid ?? 0) / 1000).toFixed(0)}K
                </div>
              </div>
              <DollarSign className="w-8 h-8 text-blue-500 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Tax Withheld</div>
                <div className="text-2xl font-bold">
                  ${((stats?.totalTaxWithheld ?? 0) / 1000).toFixed(0)}K
                </div>
              </div>
              <FileText className="w-8 h-8 text-red-500 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Net Paid</div>
                <div className="text-2xl font-bold">
                  ${((stats?.totalNetPaid ?? 0) / 1000).toFixed(0)}K
                </div>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500 opacity-60" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Effective Tax Rate</div>
                <div className="text-2xl font-bold">
                  {(stats?.effectiveTaxRate ?? 0).toFixed(1)}%
                </div>
              </div>
              <CheckCircle className="w-8 h-8 text-purple-500 opacity-60" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="batches" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="batches">Batches</TabsTrigger>
          <TabsTrigger value="taxes">Tax Preview</TabsTrigger>
          <TabsTrigger value="w2">W-2 Records</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
        </TabsList>

        {/* ── Batches Tab ───────────────────────────────────────────────── */}
        <TabsContent value="batches" className="space-y-4">
          {loadingBatches ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading batches…
            </div>
          ) : batches.length === 0 ? (
            <Card>
              <CardContent className="pt-8 pb-8 text-center text-muted-foreground">
                <DollarSign className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p>No payroll batches yet.</p>
                <Button className="mt-4" onClick={() => setShowCreateDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Create First Batch
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {batches.map((batch) => (
                <Card
                  key={batch.id}
                  className={`cursor-pointer transition-shadow hover:shadow-md ${selectedBatchId === batch.id ? 'ring-2 ring-blue-500' : ''}`}
                  onClick={() => setSelectedBatchId(batch.id === selectedBatchId ? null : batch.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <DollarSign className="w-4 h-4" />
                          Batch #{batch.id} — {new Date(batch.batchDate).toLocaleDateString()}
                        </CardTitle>
                        <CardDescription>{batch.payrollProvider?.toUpperCase()}</CardDescription>
                      </div>
                      <Badge className={batchStatusColor(batch.status ?? 'draft')}>
                        {(batch.status ?? 'draft').replace(/_/g, ' ').toUpperCase()}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-3 text-sm">
                      <div>
                        <div className="text-muted-foreground">Gross</div>
                        <div className="font-semibold text-base">${batch.totalAmount.toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Tax</div>
                        <div className="font-semibold text-base text-red-600">${batch.totalTaxWithholding.toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Net</div>
                        <div className="font-semibold text-base text-green-600">${batch.totalNetAmount.toLocaleString()}</div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="mt-3 flex gap-2 flex-wrap">
                      {batch.status === 'draft' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBatchId(batch.id);
                              setShowAddItemsDialog(true);
                            }}
                          >
                            Add Officers
                          </Button>
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              approveBatch.mutate({ batchId: batch.id });
                            }}
                            disabled={approveBatch.isPending}
                          >
                            Approve
                          </Button>
                        </>
                      )}
                      {batch.status === 'approved' && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            processBatch.mutate({ batchId: batch.id });
                          }}
                          disabled={processBatch.isPending}
                        >
                          Process
                        </Button>
                      )}
                      {batch.status === 'processing' && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            completeBatch.mutate({ batchId: batch.id });
                          }}
                          disabled={completeBatch.isPending}
                        >
                          Mark Complete
                        </Button>
                      )}
                    </div>

                    {/* Expanded item list */}
                    {selectedBatchId === batch.id && (
                      <div className="mt-4 border-t pt-4">
                        {loadingDetails ? (
                          <div className="text-sm text-muted-foreground">Loading items…</div>
                        ) : (batchDetails?.items?.length ?? 0) === 0 ? (
                          <div className="text-sm text-muted-foreground">No items in this batch.</div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="text-left text-muted-foreground border-b">
                                  <th className="pb-2 pr-4">Officer</th>
                                  <th className="pb-2 pr-4">Gross</th>
                                  <th className="pb-2 pr-4">Federal</th>
                                  <th className="pb-2 pr-4">FICA</th>
                                  <th className="pb-2 pr-4">State</th>
                                  <th className="pb-2 pr-4">Net</th>
                                  <th className="pb-2">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {batchDetails?.items?.map((item) => (
                                  <tr key={item.id} className="border-b last:border-0">
                                    <td className="py-2 pr-4">{item.officerName}</td>
                                    <td className="py-2 pr-4">${item.bonusAmount.toLocaleString()}</td>
                                    <td className="py-2 pr-4 text-red-600">${item.federalTax.toLocaleString()}</td>
                                    <td className="py-2 pr-4 text-red-600">${item.ficaTax.toLocaleString()}</td>
                                    <td className="py-2 pr-4 text-red-600">${item.stateTax.toLocaleString()}</td>
                                    <td className="py-2 pr-4 text-green-600">${item.netAmount.toLocaleString()}</td>
                                    <td className="py-2">
                                      <Badge className={batchStatusColor(item.status ?? 'pending')}>
                                        {item.status}
                                      </Badge>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Tax Preview Tab ───────────────────────────────────────────── */}
        <TabsContent value="taxes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tax Calculation Preview</CardTitle>
              <CardDescription>
                Enter bonus amounts to preview tax breakdown before creating a batch
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Quick input */}
              <div className="space-y-2">
                {newItems.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <Input
                      type="number"
                      placeholder="Officer ID"
                      className="w-32"
                      value={item.officerId}
                      onChange={e => {
                        const updated = [...newItems];
                        updated[idx] = { ...updated[idx], officerId: e.target.value };
                        setNewItems(updated);
                      }}
                    />
                    <Input
                      type="number"
                      placeholder="Bonus amount"
                      value={item.bonusAmount}
                      onChange={e => {
                        const updated = [...newItems];
                        updated[idx] = { ...updated[idx], bonusAmount: e.target.value };
                        setNewItems(updated);
                      }}
                    />
                    {idx > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setNewItems(items => items.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setNewItems(items => [...items, { officerId: '', bonusAmount: '' }])}
                >
                  <Plus className="w-3 h-3 mr-1" /> Add Row
                </Button>
              </div>

              {taxPreviewData && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
                    {[
                      { label: 'Total Bonus', value: taxPreviewData.totals.totalBonus, color: 'text-blue-600' },
                      { label: 'Federal Tax (22%)', value: taxPreviewData.totals.totalFederalTax, color: 'text-red-600' },
                      { label: 'FICA (7.65%)', value: taxPreviewData.totals.totalFicaTax, color: 'text-orange-600' },
                      { label: 'State Tax (5%)', value: taxPreviewData.totals.totalStateTax, color: 'text-yellow-600' },
                      { label: 'Total Tax', value: taxPreviewData.totals.totalTax, color: 'text-red-700' },
                      { label: 'Net Amount', value: taxPreviewData.totals.totalNet, color: 'text-green-600' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="border rounded-lg p-3">
                        <div className="text-sm text-muted-foreground">{label}</div>
                        <div className={`text-xl font-bold ${color}`}>${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                      </div>
                    ))}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Average effective tax rate: <strong>{taxPreviewData.averageEffectiveTaxRate.toFixed(1)}%</strong>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── W-2 Tab ───────────────────────────────────────────────────── */}
        <TabsContent value="w2" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Label>Tax Year:</Label>
              <Select value={String(w2Year)} onValueChange={v => setW2Year(parseInt(v))}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[CURRENT_YEAR - 1, CURRENT_YEAR - 2, CURRENT_YEAR - 3].map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => generateW2.mutate({ tenantId, taxYear: w2Year })}
              disabled={generateW2.isPending}
            >
              {generateW2.isPending ? 'Generating…' : `Generate W-2s for ${w2Year}`}
            </Button>
          </div>

          {loadingW2 ? (
            <div className="text-muted-foreground text-sm">Loading W-2 records…</div>
          ) : w2Records.length === 0 ? (
            <Card>
              <CardContent className="pt-8 pb-8 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p>No W-2 records for {w2Year}.</p>
                <p className="text-xs mt-1">Generate W-2s from completed payroll batches.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border rounded-lg overflow-hidden">
                <thead className="bg-muted/50">
                  <tr className="text-left">
                    <th className="p-3">Officer ID</th>
                    <th className="p-3">Gross Bonus</th>
                    <th className="p-3">Federal Tax</th>
                    <th className="p-3">FICA</th>
                    <th className="p-3">State Tax</th>
                    <th className="p-3">Total Tax</th>
                    <th className="p-3">Filed</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {w2Records.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-3">{r.officerId}</td>
                      <td className="p-3">${r.grossBonusAmount.toLocaleString()}</td>
                      <td className="p-3 text-red-600">${r.federalTaxWithheld.toLocaleString()}</td>
                      <td className="p-3 text-red-600">${r.ficaWithheld.toLocaleString()}</td>
                      <td className="p-3 text-red-600">${r.stateTaxWithheld.toLocaleString()}</td>
                      <td className="p-3 text-red-700 font-medium">${r.totalTaxWithheld.toLocaleString()}</td>
                      <td className="p-3">
                        {r.w2FormGenerated ? (
                          <span className="text-green-600 text-xs">
                            ✓ {r.w2FiledDate ? new Date(r.w2FiledDate).toLocaleDateString() : 'Filed'}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">Pending</span>
                        )}
                      </td>
                      <td className="p-3">
                        {!r.w2FormGenerated && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => markW2Filed.mutate({ w2Id: r.id, filedDate: new Date() })}
                            disabled={markW2Filed.isPending}
                          >
                            Mark Filed
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* ── History Tab ───────────────────────────────────────────────── */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payroll Batch History</CardTitle>
              <CardDescription>
                {stats?.completedBatches ?? 0} completed · {stats?.pendingBatches ?? 0} pending
              </CardDescription>
            </CardHeader>
            <CardContent>
              {batchChartData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No batch history yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={batchChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}K`} />
                    <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} />
                    <Legend />
                    <Bar dataKey="gross" fill="#3b82f6" name="Gross" />
                    <Bar dataKey="tax" fill="#ef4444" name="Tax" />
                    <Bar dataKey="net" fill="#10b981" name="Net" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Webhooks Tab ─────────────────────────────────────────────── */}
        <TabsContent value="webhooks" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-blue-600" />
                    Payroll Provider Webhook Log
                  </CardTitle>
                  <CardDescription>
                    Inbound callbacks from ADP, Gusto, and other providers. Each event auto-flips the batch status and logs the external transaction ID.
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => refetchWebhookLogs()}>
                  <RefreshCw className="w-4 h-4 mr-2" /> Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(!webhookLogsData?.logs || webhookLogsData.logs.length === 0) ? (
                <div className="text-center py-10">
                  <FileText className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground text-sm">No webhook events received yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">When a payroll provider posts a callback, it will appear here with full audit details.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {webhookLogsData.logs.map(log => (
                    <div key={log.id} className="border rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${
                          log.status === 'processed' ? 'bg-green-500' :
                          log.status === 'failed' ? 'bg-red-500' : 'bg-yellow-400'
                        }`} />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm capitalize">{log.provider}</span>
                            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{log.eventType}</span>
                            {log.batchId && (
                              <span className="text-xs text-blue-600">Batch #{log.batchId}</span>
                            )}
                          </div>
                          {log.externalTransactionId && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Txn: <span className="font-mono">{log.externalTransactionId}</span>
                            </p>
                          )}
                          {log.errorMessage && (
                            <p className="text-xs text-red-500 mt-0.5">{log.errorMessage}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              log.status === 'processed' ? 'border-green-300 text-green-700' :
                              log.status === 'failed' ? 'border-red-300 text-red-700' :
                              log.status === 'pending' ? 'border-blue-300 text-blue-700' :
                              'border-yellow-300 text-yellow-700'
                            }`}
                          >
                            {log.status}
                          </Badge>
                          {(log.status === 'failed' || log.status === 'pending') && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-xs gap-1"
                              disabled={retryingLogId === log.id}
                              onClick={() => {
                                setRetryingLogId(log.id);
                                retryWebhook.mutate({ logId: log.id, tenantId });
                              }}
                            >
                              <RefreshCw className={`w-3 h-3 ${retryingLogId === log.id ? 'animate-spin' : ''}`} />
                              {retryingLogId === log.id ? 'Retrying…' : 'Retry'}
                            </Button>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(log.receivedAt).toLocaleString()}
                        </p>
                        {(log as any).retryCount > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Retried {(log as any).retryCount}×
                            {(log as any).lastRetriedAt && ` · last ${new Date((log as any).lastRetriedAt).toLocaleString()}`}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Test Harness Panel ──────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                    Webhook Test Harness
                  </CardTitle>
                  <CardDescription>
                    Send a simulated <code className="text-xs bg-muted px-1 rounded">batch.completed</code> event with a correctly signed HMAC payload to validate your secret configuration end-to-end.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setTestResult(null); setShowTestDialog(true); }}
                >
                  <RefreshCw className="w-4 h-4 mr-2" /> Send Test Webhook
                </Button>
              </div>
            </CardHeader>
            {testResult && (
              <CardContent>
                <div className={`rounded-lg border p-4 space-y-3 ${
                  testResult.success ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'
                }`}>
                  <div className="flex items-center gap-2">
                    {testResult.success
                      ? <CheckCircle className="w-5 h-5 text-green-600" />
                      : <AlertCircle className="w-5 h-5 text-red-600" />}
                    <span className={`font-semibold text-sm ${
                      testResult.success ? 'text-green-700' : 'text-red-700'
                    }`}>{testResult.message}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">Secret Configured</p>
                      <Badge variant="outline" className={testResult.hasSecret ? 'border-green-300 text-green-700' : 'border-gray-300 text-gray-500'}>
                        {testResult.hasSecret ? 'Yes — HMAC mode' : 'No — Open mode'}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">Signature Valid</p>
                      <Badge variant="outline" className={
                        testResult.signatureValid === null ? 'border-gray-300 text-gray-500' :
                        testResult.signatureValid ? 'border-green-300 text-green-700' : 'border-red-300 text-red-700'
                      }>
                        {testResult.signatureValid === null ? 'N/A (no secret)' : testResult.signatureValid ? 'Valid ✓' : 'Invalid ✗'}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">Transaction ID</p>
                      <code className="font-mono bg-muted px-1 rounded">{testResult.externalTransactionId}</code>
                    </div>
                    {testResult.generatedSignature && (
                      <div>
                        <p className="text-muted-foreground font-medium mb-1">Generated Signature</p>
                        <code className="font-mono bg-muted px-1 rounded text-xs break-all">{testResult.generatedSignature.slice(0, 40)}…</code>
                      </div>
                    )}
                  </div>
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">View raw payload</summary>
                    <pre className="mt-2 bg-muted rounded p-2 overflow-auto max-h-40 text-xs">{JSON.stringify(JSON.parse(testResult.rawPayload), null, 2)}</pre>
                  </details>
                </div>
              </CardContent>
            )}
          </Card>

          {/* ── Webhook Secrets Panel ───────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    HMAC Signature Verification
                  </CardTitle>
                  <CardDescription>
                    Configure per-provider secrets to validate X-Signature headers on inbound webhooks. Requests without a valid signature will be rejected.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setShowSecretDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Add Secret
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(!webhookSecretsData?.secrets || webhookSecretsData.secrets.length === 0) ? (
                <div className="text-center py-8">
                  <CheckCircle className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground text-sm">No secrets configured. Webhooks are accepted without signature verification.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {webhookSecretsData.secrets.map(s => (
                    <div key={s.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${s.isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm capitalize">{s.provider}</span>
                            <Badge variant="outline" className={`text-xs ${s.isActive ? 'border-green-300 text-green-700' : 'border-gray-300 text-gray-500'}`}>
                              {s.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">{s.secretMasked}</p>
                          {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
                          {s.lastUsedAt && (
                            <p className="text-xs text-muted-foreground">Last used: {new Date(s.lastUsedAt).toLocaleString()}</p>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        onClick={() => deleteSecret.mutate({ tenantId, provider: s.provider })}
                      >
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>

      {/* ── Send Test Webhook Dialog ──────────────────────────────────────────── */}
      <Dialog open={showTestDialog} onOpenChange={setShowTestDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Test Webhook</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              This will fire a simulated <code className="bg-muted px-1 rounded text-xs">batch.completed</code> event for the selected batch and provider.
              If a secret is configured for this provider, the payload will be signed with HMAC-SHA256 and the signature will be verified server-side.
            </p>
            <div>
              <Label>Provider</Label>
              <Select
                value={testForm.provider}
                onValueChange={v => setTestForm(f => ({ ...f, provider: v as any }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(['adp', 'guidepoint', 'bamboohr', 'rippling', 'manual'] as const).map(p => (
                    <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Batch</Label>
              <Select
                value={selectedBatchId?.toString() ?? ''}
                onValueChange={v => setSelectedBatchId(parseInt(v))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a batch" />
                </SelectTrigger>
                <SelectContent>
                  {batches.map(b => (
                    <SelectItem key={b.id} value={b.id.toString()}>
                      Batch #{b.id} — {new Date(b.batchDate).toLocaleDateString()} ({b.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!selectedBatchId && (
                <p className="text-xs text-amber-600 mt-1">Select a batch to associate with this test event.</p>
              )}
            </div>
            <div>
              <Label>Event Type</Label>
              <Select
                value={testForm.eventType}
                onValueChange={v => setTestForm(f => ({ ...f, eventType: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="batch.completed">batch.completed</SelectItem>
                  <SelectItem value="batch.failed">batch.failed</SelectItem>
                  <SelectItem value="batch.processing">batch.processing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTestDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!selectedBatchId) {
                  toast.error('Please select a batch first.');
                  return;
                }
                sendTestWebhook.mutate({
                  tenantId,
                  batchId: selectedBatchId,
                  provider: testForm.provider,
                  eventType: testForm.eventType,
                });
                setShowTestDialog(false);
              }}
              disabled={sendTestWebhook.isPending || !selectedBatchId}
            >
              {sendTestWebhook.isPending ? 'Sending...' : 'Send Test Webhook'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Secret Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={showSecretDialog} onOpenChange={setShowSecretDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Webhook HMAC Secret</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Provider</Label>
              <Select
                value={secretForm.provider}
                onValueChange={v => setSecretForm(f => ({ ...f, provider: v as any }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(['adp', 'guidepoint', 'bamboohr', 'rippling', 'manual'] as const).map(p => (
                    <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>HMAC Secret (min. 16 characters)</Label>
              <Input
                type="password"
                placeholder="Enter your webhook signing secret"
                value={secretForm.secret}
                onChange={e => setSecretForm(f => ({ ...f, secret: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground mt-1">This secret will be stored server-side and never returned to the client.</p>
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Input
                placeholder="e.g. ADP production webhook secret"
                value={secretForm.description}
                onChange={e => setSecretForm(f => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSecretDialog(false)}>Cancel</Button>
            <Button
              onClick={() => manageSecret.mutate({ tenantId, ...secretForm })}
              disabled={secretForm.secret.length < 16 || manageSecret.isPending}
            >
              {manageSecret.isPending ? 'Saving...' : 'Save Secret'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create Batch Dialog──────────────────────────────────────────── */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Payroll Batch</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Payroll Provider</Label>
              <Select
                value={newBatch.payrollProvider}
                onValueChange={v => setNewBatch(b => ({ ...b, payrollProvider: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['manual', 'adp', 'guidepoint', 'bamboohr', 'rippling'].map(p => (
                    <SelectItem key={p} value={p}>{p.toUpperCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button
              onClick={() =>
                createBatch.mutate({
                  tenantId,
                  batchDate: new Date(),
                  payrollProvider: newBatch.payrollProvider,
                })
              }
              disabled={createBatch.isPending}
            >
              {createBatch.isPending ? 'Creating…' : 'Create Batch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Items Dialog ─────────────────────────────────────────────── */}
      <Dialog open={showAddItemsDialog} onOpenChange={setShowAddItemsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Officers to Batch #{selectedBatchId}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {newItems.map((item, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <Input
                  type="number"
                  placeholder="Officer ID"
                  className="w-32"
                  value={item.officerId}
                  onChange={e => {
                    const updated = [...newItems];
                    updated[idx] = { ...updated[idx], officerId: e.target.value };
                    setNewItems(updated);
                  }}
                />
                <Input
                  type="number"
                  placeholder="Bonus amount"
                  value={item.bonusAmount}
                  onChange={e => {
                    const updated = [...newItems];
                    updated[idx] = { ...updated[idx], bonusAmount: e.target.value };
                    setNewItems(updated);
                  }}
                />
                {idx > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setNewItems(items => items.filter((_, i) => i !== idx))}
                  >
                    ×
                  </Button>
                )}
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewItems(items => [...items, { officerId: '', bonusAmount: '' }])}
            >
              <Plus className="w-3 h-3 mr-1" /> Add Row
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddItemsDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!selectedBatchId) return;
                const validItems = newItems
                  .filter(i => i.officerId && i.bonusAmount)
                  .map(i => ({
                    officerId: parseInt(i.officerId),
                    bonusAmount: parseFloat(i.bonusAmount),
                  }));
                addItems.mutate({ batchId: selectedBatchId, bonusItems: validItems });
              }}
              disabled={addItems.isPending || newItems.every(i => !i.officerId || !i.bonusAmount)}
            >
              {addItems.isPending ? 'Adding…' : 'Add Officers'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
