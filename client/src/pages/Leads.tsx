import { useState, useEffect, useRef } from "react";
import { usePersistedFilters } from "@/hooks/usePersistedFilters";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkActionBar } from "@/components/BulkActionBar";
import { Trash2 } from "lucide-react";
import { useLocation } from "wouter";
import {
  Plus, Search, LayoutGrid, List, Phone, Mail,
  DollarSign, Calendar, User, ChevronRight, Loader2,
  TrendingUp, AlertCircle, Clock, CheckCircle2, XCircle, Filter, Sparkles, RefreshCw,
  Upload, X, ChevronDown, ChevronUp, FileText, Download, History, CheckCircle, AlertTriangle,
  RotateCcw, Copy, SkipForward
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { FloatingCopilot } from '@/components/FloatingCopilot';
import { LeadCopilot } from '@/components/LeadCopilot';

// ─── Status Config ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  new:            { label: "New",            color: "text-blue-700",   bg: "bg-blue-50 border-blue-200",   icon: AlertCircle },
  contacted:      { label: "Contacted",      color: "text-purple-700", bg: "bg-purple-50 border-purple-200", icon: Phone },
  qualified:      { label: "Qualified",      color: "text-teal-700",   bg: "bg-teal-50 border-teal-200",   icon: CheckCircle2 },
  proposal_sent:  { label: "Proposal Sent",  color: "text-orange-700", bg: "bg-orange-50 border-orange-200", icon: Mail },
  negotiating:    { label: "Negotiating",    color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200", icon: TrendingUp },
  converted:      { label: "Converted",      color: "text-green-700",  bg: "bg-green-50 border-green-200",  icon: CheckCircle2 },
  lost:           { label: "Lost",           color: "text-red-700",    bg: "bg-red-50 border-red-200",     icon: XCircle },
  duplicate:      { label: "Duplicate",      color: "text-gray-600",   bg: "bg-gray-50 border-gray-200",   icon: XCircle },
};

const PRIORITY_BADGE: Record<string, string> = {
  low:    "bg-gray-100 text-gray-600",
  medium: "bg-blue-100 text-blue-700",
  high:   "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

const PIPELINE_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "negotiating"];

// ─── Qual Score Badge ────────────────────────────────────────────────────────

function QualScoreBadge({ score }: { score: number | null | undefined }) {
  if (!score) return null;
  const color =
    score >= 8 ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
    score >= 6 ? "bg-blue-100 text-blue-700 border-blue-200" :
    score >= 4 ? "bg-yellow-100 text-yellow-700 border-yellow-200" :
                 "bg-red-100 text-red-700 border-red-200";
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded border font-semibold ${color}`}
      title={`AI Qualification Score: ${score}/10`}
    >
      <Sparkles className="w-2.5 h-2.5" />{score}
    </span>
  );
}

function formatCurrency(val: string | null | undefined) {
  if (!val) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(parseFloat(val));
}

function timeAgo(date: Date | string) {
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Lead Card (Kanban) ───────────────────────────────────────────────────────

function LeadCard({ lead, onClick, onCopilot }: { lead: any; onClick: () => void; onCopilot?: () => void }) {
  return (
    <div
      onClick={onClick}
      className="bg-card border rounded-lg p-3 cursor-pointer hover:shadow-md hover:border-primary/30 transition-all group"
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-medium text-sm text-foreground group-hover:text-primary transition-colors">
            {lead.firstName} {lead.lastName}
          </p>
          {lead.companyName && (
            <p className="text-xs text-muted-foreground">{lead.companyName}</p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${PRIORITY_BADGE[lead.priority]}`}>
            {lead.priority}
          </span>
          <QualScoreBadge score={lead.qualScore} />
        </div>
      </div>
      {lead.requestedAmount && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1.5">
          <DollarSign className="w-3 h-3" />
          <span className="font-medium text-foreground">{formatCurrency(lead.requestedAmount)}</span>
          {lead.productType && <span className="capitalize">· {lead.productType}</span>}
        </div>
      )}
      {lead.propertyAddress && (
        <p className="text-xs text-muted-foreground truncate mb-1.5">{lead.propertyAddress}</p>
      )}
      <div className="flex items-center justify-between mt-2 pt-2 border-t">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="w-3 h-3" />
          {timeAgo(lead.createdAt)}
        </div>
        <div className="flex items-center gap-1">
          {onCopilot && (
            <button
              onClick={(e) => { e.stopPropagation(); onCopilot(); }}
              className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
              title="Ask AI about this lead"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}
          {lead.assigneeName && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <User className="w-3 h-3" />
              {lead.assigneeName.split(" ")[0]}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CSV Import Wizard ──────────────────────────────────────────────────────

const CSV_FIELDS = [
  { key: 'firstName', label: 'First Name', required: true },
  { key: 'lastName', label: 'Last Name', required: true },
  { key: 'email', label: 'Email', required: false },
  { key: 'phone', label: 'Phone', required: false },
  { key: 'companyName', label: 'Company Name', required: false },
  { key: 'requestedAmount', label: 'Requested Amount', required: false },
  { key: 'propertyAddress', label: 'Property Address', required: false },
  { key: 'propertyValue', label: 'Property Value', required: false },
  { key: 'creditScore', label: 'Credit Score', required: false },
  { key: 'loanPurpose', label: 'Loan Purpose', required: false },
  { key: 'productType', label: 'Product Type', required: false },
  { key: 'notes', label: 'Notes', required: false },
];

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    return headers.reduce((acc, h, i) => { acc[h] = vals[i] ?? ''; return acc; }, {} as Record<string, string>);
  });
  return { headers, rows };
}

function CsvImportWizard({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<{ imported: number; failed: number; skipped: number; errors: string[] } | null>(null);
  // Progress tracking
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const importMutation = trpc.leads.bulkImport.useMutation({
    onSuccess: (data) => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      setProgress(100);
      setProgressLabel('Complete!');
      setTimeout(() => {
        setResult(data as any);
        setStep(3);
        if (data.imported > 0) onImported();
      }, 400);
    },
    onError: (e) => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      setProgress(0);
      toast.error(e.message);
    },
  });

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { headers, rows } = parseCSV(ev.target?.result as string);
      setCsvHeaders(headers);
      setCsvRows(rows);
      // Auto-map headers that match field keys or labels (case-insensitive)
      const autoMap: Record<string, string> = {};
      CSV_FIELDS.forEach(f => {
        const match = headers.find(h =>
          h.toLowerCase() === f.key.toLowerCase() ||
          h.toLowerCase() === f.label.toLowerCase() ||
          h.toLowerCase().replace(/\s+/g, '') === f.key.toLowerCase()
        );
        if (match) autoMap[f.key] = match;
      });
      setMapping(autoMap);
      setStep(2);
    };
    reader.readAsText(file);
  }

  function handleImport() {
    const rows = csvRows.map(row => {
      const mapped: Record<string, any> = {};
      CSV_FIELDS.forEach(f => {
        if (mapping[f.key]) mapped[f.key] = row[mapping[f.key]] || undefined;
      });
      return mapped;
    });

    // Start progress simulation
    setProgress(5);
    setProgressLabel(`Checking for duplicates…`);
    const totalRows = rows.length;
    let simulatedProgress = 5;
    progressIntervalRef.current = setInterval(() => {
      simulatedProgress = Math.min(simulatedProgress + (90 / Math.max(totalRows, 10)), 90);
      const rowsProcessed = Math.floor((simulatedProgress / 90) * totalRows);
      setProgress(Math.floor(simulatedProgress));
      setProgressLabel(`Importing row ${Math.min(rowsProcessed, totalRows)} of ${totalRows}…`);
    }, Math.max(200, (totalRows * 10) / 90));

    importMutation.mutate({ rows: rows as any, filename: fileName });
  }

  function handleClose() {
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    setStep(1); setCsvHeaders([]); setCsvRows([]); setMapping({}); setFileName('');
    setResult(null); setProgress(0); setProgressLabel('');
    onClose();
  }

  const previewRows = csvRows.slice(0, 5);
  const missingRequired = CSV_FIELDS.filter(f => f.required && !mapping[f.key]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Import Leads from CSV
          </DialogTitle>
        </DialogHeader>

        {/* Step indicators */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
          {(['1. Upload', '2. Map Columns', '3. Result'] as const).map((label, i) => (
            <span key={i} className={`px-2 py-1 rounded-full ${
              step === i + 1 ? 'bg-primary text-primary-foreground font-medium' : 'bg-muted'
            }`}>{label}</span>
          ))}
        </div>

        {/* Step 1: Upload */}
        {step === 1 && (
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-10 gap-3 text-center">
            <Upload className="w-10 h-10 text-muted-foreground" />
            <p className="text-sm font-medium">Drop a CSV file or click to browse</p>
            <p className="text-xs text-muted-foreground">First row must be column headers. Supported fields: First Name, Last Name, Email, Phone, etc.</p>
            <label className="cursor-pointer">
              <Button variant="outline" asChild><span><Upload className="w-4 h-4 mr-2" />Choose CSV File</span></Button>
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
            </label>
          </div>
        )}

        {/* Step 2: Map columns */}
        {step === 2 && (
          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
            <p className="text-sm text-muted-foreground">
              <strong>{csvRows.length}</strong> rows found in <strong>{fileName}</strong>. Map CSV columns to lead fields:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {CSV_FIELDS.map(f => (
                <div key={f.key} className="flex flex-col gap-1">
                  <Label className="text-xs">{f.label}{f.required && <span className="text-red-500 ml-0.5">*</span>}</Label>
                  <Select value={mapping[f.key] ?? '__none__'} onValueChange={v => setMapping(m => ({ ...m, [f.key]: v === '__none__' ? '' : v }))}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="— skip —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— skip —</SelectItem>
                      {csvHeaders.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {previewRows.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-medium mb-1 text-muted-foreground">Preview (first 5 rows):</p>
                <div className="overflow-x-auto rounded border text-xs">
                  <table className="min-w-full">
                    <thead className="bg-muted">
                      <tr>{CSV_FIELDS.filter(f => mapping[f.key]).map(f => <th key={f.key} className="px-2 py-1 text-left font-medium">{f.label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {previewRows.map((row, i) => (
                        <tr key={i} className="border-t">
                          {CSV_FIELDS.filter(f => mapping[f.key]).map(f => <td key={f.key} className="px-2 py-1 truncate max-w-[120px]">{row[mapping[f.key]] ?? '—'}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Progress bar (shown while importing) */}
        {importMutation.isPending && (
          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{progressLabel}</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {/* Step 3: Result */}
        {step === 3 && result && (
          <div className="py-4 space-y-4">
            <div className="text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
              <p className="text-lg font-semibold">Import Complete</p>
            </div>

            {/* Summary stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border bg-emerald-50 border-emerald-200 p-3 text-center">
                <p className="text-2xl font-bold text-emerald-700">{result.imported}</p>
                <p className="text-xs text-emerald-600 flex items-center justify-center gap-1 mt-0.5">
                  <CheckCircle className="w-3 h-3" /> Imported
                </p>
              </div>
              {(result.skipped ?? 0) > 0 && (
                <div className="rounded-lg border bg-amber-50 border-amber-200 p-3 text-center">
                  <p className="text-2xl font-bold text-amber-700">{result.skipped}</p>
                  <p className="text-xs text-amber-600 flex items-center justify-center gap-1 mt-0.5">
                    <SkipForward className="w-3 h-3" /> Duplicates Skipped
                  </p>
                </div>
              )}
              {result.failed > 0 && (
                <div className="rounded-lg border bg-red-50 border-red-200 p-3 text-center">
                  <p className="text-2xl font-bold text-red-700">{result.failed}</p>
                  <p className="text-xs text-red-600 flex items-center justify-center gap-1 mt-0.5">
                    <AlertTriangle className="w-3 h-3" /> Failed
                  </p>
                </div>
              )}
            </div>

            {/* Deduplication note */}
            {(result.skipped ?? 0) > 0 && (
              <div className="text-xs bg-amber-50 border border-amber-200 rounded p-3 flex items-start gap-2">
                <SkipForward className="w-3.5 h-3.5 text-amber-600 mt-0.5 flex-shrink-0" />
                <span className="text-amber-700">
                  <strong>{result.skipped} duplicate{result.skipped !== 1 ? 's' : ''}</strong> skipped — leads with matching email addresses already exist in your pipeline. Use "Re-run" in Import History to retry after resolving duplicates.
                </span>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="text-xs text-left bg-red-50 border border-red-200 rounded p-3 max-h-32 overflow-y-auto">
                {result.errors.map((e, i) => <p key={i} className="text-red-600">{e}</p>)}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 2 && (
            <>
              <Button variant="outline" onClick={() => setStep(1)} disabled={importMutation.isPending}>Back</Button>
              <Button
                onClick={handleImport}
                disabled={missingRequired.length > 0 || importMutation.isPending}
              >
                {importMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                Import {csvRows.length} Leads
              </Button>
            </>
          )}
          {step === 3 && <Button onClick={handleClose}>Done</Button>}
          {step === 1 && <Button variant="outline" onClick={handleClose}>Cancel</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Re-run Dialog ────────────────────────────────────────────────────────────

function ReRunDialog({ importLogId, filename, failedCount, open, onClose, onSuccess }: {
  importLogId: number;
  filename: string;
  failedCount: number;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [result, setResult] = useState<{ imported: number; failed: number; skipped: number; errors: string[] } | null>(null);

  const reRunMutation = trpc.leads.reRunFailedImport.useMutation({
    onSuccess: (data) => {
      setResult(data as any);
      onSuccess();
    },
    onError: (e) => toast.error(e.message),
  });

  function handleClose() {
    setResult(null);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Re-run Failed Rows
          </DialogTitle>
        </DialogHeader>

        {!result ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Re-import the <strong>{failedCount} failed row{failedCount !== 1 ? 's' : ''}</strong> from <span className="font-mono text-xs bg-muted px-1 py-0.5 rounded">{filename}</span>.
            </p>
            <div className="rounded-lg border bg-amber-50 border-amber-200 p-3 text-xs text-amber-700">
              <strong>Note:</strong> Rows that failed due to duplicate email addresses will be skipped again unless the original lead has been deleted. Other errors (e.g., validation failures) will be retried.
            </div>
            {reRunMutation.isPending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Re-importing failed rows…
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 space-y-4">
            <div className="text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto" />
              <p className="font-semibold">Re-run Complete</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border bg-emerald-50 border-emerald-200 p-3 text-center">
                <p className="text-xl font-bold text-emerald-700">{result.imported}</p>
                <p className="text-xs text-emerald-600">Imported</p>
              </div>
              {result.skipped > 0 && (
                <div className="rounded-lg border bg-amber-50 border-amber-200 p-3 text-center">
                  <p className="text-xl font-bold text-amber-700">{result.skipped}</p>
                  <p className="text-xs text-amber-600">Skipped</p>
                </div>
              )}
              {result.failed > 0 && (
                <div className="rounded-lg border bg-red-50 border-red-200 p-3 text-center">
                  <p className="text-xl font-bold text-red-700">{result.failed}</p>
                  <p className="text-xs text-red-600">Still Failed</p>
                </div>
              )}
            </div>
            {result.errors.length > 0 && (
              <div className="text-xs bg-red-50 border border-red-200 rounded p-3 max-h-24 overflow-y-auto">
                {result.errors.map((e, i) => <p key={i} className="text-red-600">{e}</p>)}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {!result ? (
            <>
              <Button variant="outline" onClick={handleClose} disabled={reRunMutation.isPending}>Cancel</Button>
              <Button onClick={() => reRunMutation.mutate({ importLogId })} disabled={reRunMutation.isPending}>
                {reRunMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
                Re-run {failedCount} Row{failedCount !== 1 ? 's' : ''}
              </Button>
            </>
          ) : (
            <Button onClick={handleClose}>Close</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Leads() {
  const helpTemplate = useHelpTemplate('leads');
  const [, navigate] = useLocation();
  const [leadFilters, setLeadFilters] = usePersistedFilters("leads", {
    view: "kanban" as "kanban" | "table",
    search: "",
    statusFilter: "all" as string,
    priorityFilter: "all" as string,
  });
  const view = leadFilters.view;
  const setView = (v: "kanban" | "table") => setLeadFilters({ view: v });
  const search = leadFilters.search;
  const setSearch = (v: string) => setLeadFilters({ search: v });
  const statusFilter = leadFilters.statusFilter;
  const setStatusFilter = (v: string) => setLeadFilters({ statusFilter: v });
  const priorityFilter = leadFilters.priorityFilter;
  const setPriorityFilter = (v: string) => setLeadFilters({ priorityFilter: v });
  const [page, setPage] = useState(1);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [mainTab, setMainTab] = useState<"leads" | "history">("leads");
  const [reRunTarget, setReRunTarget] = useState<{ id: number; filename: string; failedCount: number } | null>(null);
  const [downloadingCsvId, setDownloadingCsvId] = useState<number | null>(null);
  // UX-6: Import History date range + search filter
  const [historyDateFrom, setHistoryDateFrom] = useState("");
  const [historyDateTo, setHistoryDateTo] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  // Bulk selection for table view
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<number>>(new Set());
  const [leadUndoSnapshot, setLeadUndoSnapshot] = useState<{ leadIds: number[]; prevStatuses: Record<number, string> } | null>(null);
  const utils = trpc.useUtils();
  const bulkUpdateLeads = trpc.leads.bulkUpdateLeads.useMutation({
    onSuccess: (res, variables) => {
      const isDestructive = variables.status === "lost";
      if (isDestructive && leadUndoSnapshot) {
        toast.success(`Marked ${res.affected} lead${res.affected !== 1 ? 's' : ''} as Lost`, {
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              const snap = leadUndoSnapshot;
              const uniqueStatuses = [...new Set(Object.values(snap.prevStatuses))];
              uniqueStatuses.forEach(status => {
                const ids = snap.leadIds.filter(id => snap.prevStatuses[id] === status);
                if (ids.length) bulkUpdateLeads.mutate({ leadIds: ids, action: "set_status", status: status as "new" | "contacted" | "qualified" | "lost" });
              });
              toast.success("Undo successful — leads restored");
            },
          },
        });
      } else {
        toast.success(`Updated ${res.affected} lead${res.affected !== 1 ? 's' : ''}`);
      }
      setSelectedLeadIds(new Set());
      setLeadUndoSnapshot(null);
      utils.leads.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  async function handleDownloadErrors(rowId: number) {
    setDownloadingCsvId(rowId);
    try {
      const result = await utils.leads.getImportErrorsCsv.fetch({ importLogId: rowId });
      if (!result.csv || result.rowCount === 0) {
        toast.info("No error rows to download for this import.");
        return;
      }
      const blob = new Blob([result.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${result.rowCount} error row${result.rowCount !== 1 ? 's' : ''} as ${result.filename}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to download error CSV");
    } finally {
      setDownloadingCsvId(null);
    }
  }

  const { data: importHistory, refetch: refetchHistory } = trpc.leads.getImportHistory.useQuery(
    { limit: 50 },
    { enabled: mainTab === "history" }
  );

  function downloadTemplate() {
    const headers = CSV_FIELDS.map(f => f.label).join(',');
    const example = 'John,Smith,john@example.com,555-1234,Acme Corp,500000,123 Main St,650000,720,Purchase,bridge,Notes here';
    const blob = new Blob([headers + '\n' + example], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'leads-import-template.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const { data: pipeline } = trpc.leads.pipeline.useQuery();

  const { data: leadsData, isLoading, refetch } = trpc.leads.list.useQuery({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter as any : undefined,
    priority: priorityFilter !== "all" ? priorityFilter as any : undefined,
    page,
    limit: view === "kanban" ? 100 : 20,
    sortDir: "desc",
  });

  const updateStatus = trpc.leads.updateStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const bulkRescore = trpc.copilot.bulkRescoreLeads.useMutation({
    onSuccess: (data) => {
      toast.success(`Re-scored ${data.scored} lead${data.scored !== 1 ? 's' : ''}${data.alerted > 0 ? `, ${data.alerted} alert${data.alerted !== 1 ? 's' : ''} sent` : ''}`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const leads = leadsData?.data ?? [];
  const total = leadsData?.total ?? 0;

  // Group leads by status for Kanban
  const leadsByStatus = PIPELINE_STATUSES.reduce((acc, status) => {
    acc[status] = leads.filter((l) => l.status === status);
    return acc;
  }, {} as Record<string, typeof leads>);

  const getPipelineCount = (status: string) =>
    pipeline?.find((p) => p.status === status)?.count ?? 0;

  return (
    <div className="flex flex-col h-full">
      {/* Page Header */}
      <div className="border-b bg-card px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-heading">Leads</h1>
            <p className="text-sm text-muted-foreground">
              {total} lead{total !== 1 ? "s" : ""} in pipeline
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PageHelpButton />
            <Button variant="outline" onClick={() => bulkRescore.mutate()} disabled={bulkRescore.isPending}>
              {bulkRescore.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Re-score All
            </Button>
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-2" /> Template
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="w-4 h-4 mr-2" /> Import CSV
            </Button>
            <Button variant="outline" onClick={() => setMainTab(mainTab === 'history' ? 'leads' : 'history')}>
              <History className="w-4 h-4 mr-2" /> Import History
            </Button>
            <Button data-tour="new-lead-btn" onClick={() => navigate("/leads/new")}>
              <Plus className="w-4 h-4 mr-2" /> New Lead
            </Button>
          </div>
        </div>
      </div>

      {/* Pipeline Summary */}
      {pipeline && pipeline.length > 0 && (
        <div className="border-b bg-muted/30 px-6 py-3 flex-shrink-0">
          <div className="flex gap-4 overflow-x-auto">
            {PIPELINE_STATUSES.map((status) => {
              const cfg = STATUS_CONFIG[status];
              const count = getPipelineCount(status);
              return (
                <button
                  key={status}
                  onClick={() => setStatusFilter(statusFilter === status ? "all" : status)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap
                    ${statusFilter === status ? cfg.bg + " " + cfg.color : "bg-background border-border text-muted-foreground hover:border-primary/30"}`}
                >
                  <span>{cfg.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${statusFilter === status ? "" : "bg-muted"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div data-tour="lead-filters" className="border-b bg-card px-6 py-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search leads..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9"
            />
          </div>
          <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setPage(1); }}>
            <SelectTrigger className="w-36">
              <Filter className="w-3.5 h-3.5 mr-1.5" />
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
          <div className="ml-auto">
            <Tabs value={view} onValueChange={(v) => setView(v as any)}>
              <TabsList>
                <TabsTrigger value="kanban"><LayoutGrid className="w-4 h-4" /></TabsTrigger>
                <TabsTrigger value="table"><List className="w-4 h-4" /></TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Import History Tab */}
      {mainTab === 'history' && (
        <div className="flex-1 overflow-auto p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><History className="w-5 h-5" /> Import History</h2>
            <Button variant="outline" size="sm" onClick={() => setMainTab('leads')}>← Back to Leads</Button>
          </div>
          {/* UX-6: Date range + search filter bar */}
          {importHistory && importHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-muted/30 rounded-lg border">
              <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Input
                placeholder="Search by filename or officer..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                className="h-8 text-sm w-48"
              />
              <span className="text-xs text-muted-foreground ml-1">From:</span>
              <Input
                type="date"
                value={historyDateFrom}
                onChange={e => setHistoryDateFrom(e.target.value)}
                className="h-8 text-sm w-36"
              />
              <span className="text-xs text-muted-foreground">To:</span>
              <Input
                type="date"
                value={historyDateTo}
                onChange={e => setHistoryDateTo(e.target.value)}
                className="h-8 text-sm w-36"
              />
              {(historySearch || historyDateFrom || historyDateTo) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => { setHistorySearch(""); setHistoryDateFrom(""); setHistoryDateTo(""); }}
                >
                  <X className="w-3 h-3 mr-1" /> Clear
                </Button>
              )}
            </div>
          )}
          {!importHistory || importHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><FileText className="w-7 h-7 text-muted-foreground/50" /></div>
              <p className="empty-state-title">No imports yet</p>
              <p className="empty-state-desc">Use the Import CSV button to onboard leads from a CSV file.</p>
            </div>
          ) : (
            <div className="rounded-lg border bg-card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">File</th>
                    <th className="px-4 py-3 text-left font-medium">Imported</th>
                    <th className="px-4 py-3 text-left font-medium">Failed / Skipped</th>
                    <th className="px-4 py-3 text-left font-medium">By</th>
                    <th className="px-4 py-3 text-left font-medium">Date</th>
                    <th className="px-4 py-3 text-left font-medium">Errors</th>
                    <th className="px-4 py-3 text-left font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {importHistory.filter(row => {
                    if (historySearch) {
                      const q = historySearch.toLowerCase();
                      if (!row.filename.toLowerCase().includes(q) && !(row.importedBy ?? '').toLowerCase().includes(q)) return false;
                    }
                    if (historyDateFrom) {
                      if (new Date(row.createdAt) < new Date(historyDateFrom)) return false;
                    }
                    if (historyDateTo) {
                      const to = new Date(historyDateTo);
                      to.setHours(23, 59, 59, 999);
                      if (new Date(row.createdAt) > to) return false;
                    }
                    return true;
                  }).map((row) => (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs truncate max-w-[180px]">{row.filename}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1 text-emerald-600 font-medium">
                          <CheckCircle className="w-3.5 h-3.5" /> {row.importedCount}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {row.failedCount > 0 ? (
                          <span className="flex items-center gap-1 text-red-600 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" /> {row.failedCount}
                          </span>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{row.importedBy ?? '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{new Date(row.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                        {row.errors ? (
                          <span title={JSON.parse(row.errors).join('\n')} className="cursor-help underline decoration-dotted">
                            {JSON.parse(row.errors).length} error{JSON.parse(row.errors).length !== 1 ? 's' : ''}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {row.failedCount > 0 && row.hasFailedRows ? (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1"
                                onClick={() => setReRunTarget({ id: row.id, filename: row.filename, failedCount: row.failedCount })}
                              >
                                <RotateCcw className="w-3 h-3" /> Re-run
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1 text-amber-700 border-amber-300 hover:bg-amber-50"
                                disabled={downloadingCsvId === row.id}
                                onClick={() => handleDownloadErrors(row.id)}
                              >
                                {downloadingCsvId === row.id
                                  ? <Loader2 className="w-3 h-3 animate-spin" />
                                  : <Download className="w-3 h-3" />}
                                Errors
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className={`flex-1 overflow-auto p-6 ${mainTab === 'history' ? 'hidden' : ''}`}>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 rounded-lg border bg-card p-4 shadow-sm">
                <Skeleton className="w-9 h-9 rounded-full flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-4 w-36 rounded" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-3 w-28 rounded" />
                    <Skeleton className="h-3 w-20 rounded" />
                  </div>
                </div>
                <Skeleton className="w-5 h-5 rounded flex-shrink-0" />
              </div>
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <User className="w-7 h-7 text-muted-foreground/50" />
            </div>
            <p className="empty-state-title">No leads found</p>
            <p className="empty-state-desc">
              {search || statusFilter !== "all" ? "Try adjusting your filters or clearing the search." : "Add your first lead to start building your pipeline."}
            </p>
            {!search && statusFilter === "all" && (
              <Button className="mt-4" size="sm" onClick={() => navigate("/leads/new")}>
                <Plus className="w-4 h-4 mr-1.5" /> Add Lead
              </Button>
            )}
          </div>
        ) : view === "kanban" ? (
          /* Kanban View */
          <div className="flex gap-4 overflow-x-auto pb-4 min-h-[500px]">
            {PIPELINE_STATUSES.map((status) => {
              const cfg = STATUS_CONFIG[status];
              const StatusIcon = cfg.icon;
              const colLeads = leadsByStatus[status];
              return (
                <div key={status} className="flex-shrink-0 w-64">
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-t-lg border-t border-x ${cfg.bg}`}>
                    <StatusIcon className={`w-4 h-4 ${cfg.color}`} />
                    <span className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</span>
                    <span className={`ml-auto text-xs font-bold px-1.5 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                      {colLeads.length}
                    </span>
                  </div>
                  <div className="border rounded-b-lg bg-muted/20 p-2 space-y-2 min-h-[200px]">
                    {colLeads.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        onCopilot={() => setSelectedLeadId(lead.id)}
                      />
                    ))}
                    {colLeads.length === 0 && (
                      <div className="flex items-center justify-center h-20 text-xs text-muted-foreground">
                        No leads
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {/* Converted & Lost columns */}
            {["converted", "lost"].map((status) => {
              const cfg = STATUS_CONFIG[status];
              const StatusIcon = cfg.icon;
              const colLeads = leads.filter((l) => l.status === status);
              return (
                <div key={status} className="flex-shrink-0 w-64">
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-t-lg border-t border-x ${cfg.bg}`}>
                    <StatusIcon className={`w-4 h-4 ${cfg.color}`} />
                    <span className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</span>
                    <span className={`ml-auto text-xs font-bold px-1.5 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                      {colLeads.length}
                    </span>
                  </div>
                  <div className="border rounded-b-lg bg-muted/20 p-2 space-y-2 min-h-[200px]">
                    {colLeads.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        onCopilot={() => setSelectedLeadId(lead.id)}
                      />
                    ))}
                    {colLeads.length === 0 && (
                      <div className="flex items-center justify-center h-20 text-xs text-muted-foreground">
                        No leads
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="bg-card border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <Checkbox
                      checked={leads.length > 0 && leads.every(l => selectedLeadIds.has(l.id))}
                      onCheckedChange={(checked) => setSelectedLeadIds(checked ? new Set(leads.map(l => l.id)) : new Set())}
                      aria-label="Select all leads"
                    />
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Loan Request</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Priority</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">AI Score</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Assigned To</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Created</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leads.map((lead) => {
                  const cfg = STATUS_CONFIG[lead.status];
                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-muted/30 cursor-pointer transition-colors${selectedLeadIds.has(lead.id) ? ' bg-primary/5' : ''}`}
                      onClick={() => navigate(`/leads/${lead.id}`)}
                    >
                      <td className="w-10 px-4 py-3" onClick={e => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedLeadIds.has(lead.id)}
                          onCheckedChange={() => setSelectedLeadIds(prev => { const n = new Set(prev); n.has(lead.id) ? n.delete(lead.id) : n.add(lead.id); return n; })}
                          aria-label={`Select ${lead.firstName} ${lead.lastName}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{lead.firstName} {lead.lastName}</div>
                        {lead.email && <div className="text-xs text-muted-foreground">{lead.email}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{formatCurrency(lead.requestedAmount)}</div>
                        {lead.productType && <div className="text-xs text-muted-foreground capitalize">{lead.productType}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border font-medium ${cfg.bg} ${cfg.color}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded font-medium ${PRIORITY_BADGE[lead.priority]}`}>
                          {lead.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <QualScoreBadge score={lead.qualScore} />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {lead.assigneeName || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {timeAgo(lead.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {/* Pagination */}
            {total > 20 && (
              <div className="border-t px-4 py-3 flex items-center justify-between bg-muted/20">
                <span className="text-sm text-muted-foreground">
                  Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Copilot for Quick Lead Analysis */}
      {selectedLeadId && (
        <FloatingCopilot leadId={selectedLeadId} onClose={() => setSelectedLeadId(null)} />
      )}
      {/* CSV Import Wizard */}
      <CsvImportWizard
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => { setImportOpen(false); refetch(); refetchHistory(); }}
      />
      {/* Re-run Dialog */}
      {reRunTarget && (
        <ReRunDialog
          importLogId={reRunTarget.id}
          filename={reRunTarget.filename}
          failedCount={reRunTarget.failedCount}
          open={!!reRunTarget}
          onClose={() => setReRunTarget(null)}
          onSuccess={() => { refetch(); refetchHistory(); }}
        />
      )}
      {/* Bulk Action Bar for Leads (table view only) */}
      {view === "table" && (
        <BulkActionBar
          selectedCount={selectedLeadIds.size}
          onClear={() => setSelectedLeadIds(new Set())}
          actions={[
            {
              label: "Mark Qualified",
              onClick: () => bulkUpdateLeads.mutate({ leadIds: Array.from(selectedLeadIds), action: "set_status", status: "qualified" }),
              loading: bulkUpdateLeads.isPending,
            },
            {
              label: "Mark Contacted",
              onClick: () => bulkUpdateLeads.mutate({ leadIds: Array.from(selectedLeadIds), action: "set_status", status: "contacted" }),
              loading: bulkUpdateLeads.isPending,
            },
            {
              label: "Mark Lost",
              variant: "destructive" as const,
              icon: <Trash2 className="h-4 w-4" />,
              onClick: () => {
                const ids = Array.from(selectedLeadIds);
                const prevStatuses: Record<number, string> = {};
                ids.forEach(id => {
                  const lead = leads.find(l => l.id === id);
                  if (lead) prevStatuses[id] = lead.status;
                });
                setLeadUndoSnapshot({ leadIds: ids, prevStatuses });
                bulkUpdateLeads.mutate({ leadIds: ids, action: "set_status", status: "lost" });
              },
              loading: bulkUpdateLeads.isPending,
            },
          ]}
        />
      )}
    </div>
  );
}
