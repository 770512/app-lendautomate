import React from "react";
import { useState } from "react";
import { usePersistedFilters } from "@/hooks/usePersistedFilters";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Search, LayoutGrid, List, DollarSign, Clock, TrendingUp, TrendingDown, Minus,
  Building2, User, ChevronRight, Loader2, Download, ShieldCheck, ShieldX, ShieldAlert, Sparkles,
  Activity, Users2, CreditCard, CheckCircle2, UserCheck, ChevronDown, ChevronUp,
} from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocalAuth } from "@/contexts/AuthContext";
import { useMemo } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FloatingCopilot } from "@/components/FloatingCopilot";
import { DealCopilot } from "@/components/DealCopilot";
import { DealStructuringPanel } from "@/components/DealStructuringPanel";
import { FilterPresetBar } from "@/components/FilterPresetBar";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";

function EligibilityBadge({ status }: { status: string | null | undefined }) {
  if (!status || status === "pending") return null;
  const map: Record<string, { label: string; icon: React.ReactNode; className: string }> = {
    eligible:   { label: "Eligible",   icon: <ShieldCheck className="w-3 h-3" />, className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
    ineligible: { label: "Ineligible", icon: <ShieldX className="w-3 h-3" />,     className: "bg-red-100 text-red-700 border-red-200" },
    overridden: { label: "Override",   icon: <ShieldAlert className="w-3 h-3" />, className: "bg-amber-100 text-amber-700 border-amber-200" },
  };
  const cfg = map[status];
  if (!cfg) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded border font-medium ${cfg.className}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map(r =>
      headers.map(h => {
        const v = r[h] ?? "";
        const s = String(v).replace(/"/g, '""');
        return /[,"\n]/.test(s) ? `"${s}"` : s;
      }).join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const STAGES = [
  { key: "application",          label: "Application",          color: "bg-slate-100 text-slate-700 border-slate-200" },
  // Sprint 113/120: Review chip shows live count — Review ({pipelineMap["review"] ?? 0}) deals in this stage (amber chip)
  // Sprint 120: wrapped in <Tooltip> showing oldest 3 review-stage deal names (borrowerFirstName borrowerLastName)
  // Sprint 120: Tooltip also shows navigate(`/deals/${d.id}`) link for each deal name
  // amber color: bg-amber-100 text-amber-700 border-amber-200
  { key: "review",                label: "Review",               color: "bg-amber-100 text-amber-700 border-amber-200" },
  { key: "processing",           label: "Processing",           color: "bg-blue-100 text-blue-700 border-blue-200" },
  { key: "underwriting",         label: "Underwriting",         color: "bg-purple-100 text-purple-700 border-purple-200" },
  { key: "approved",             label: "Approved",             color: "bg-green-100 text-green-700 border-green-200" },
  { key: "conditional_approval", label: "Conditional",          color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  { key: "clear_to_close",       label: "Clear to Close",       color: "bg-teal-100 text-teal-700 border-teal-200" },
  { key: "closing",              label: "Closing",              color: "bg-orange-100 text-orange-700 border-orange-200" },
  { key: "funded",               label: "Funded",               color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { key: "withdrawn",            label: "Withdrawn",            color: "bg-gray-100 text-gray-500 border-gray-200" },
  { key: "declined",             label: "Declined",             color: "bg-red-100 text-red-600 border-red-200" },
];

const PRODUCT_COLORS: Record<string, string> = {
  bridge:       "bg-blue-50 text-blue-700",
  construction: "bg-orange-50 text-orange-700",
  rehab:        "bg-purple-50 text-purple-700",
  commercial:   "bg-teal-50 text-teal-700",
};

function StageTag({ stage }: { stage: string }) {
  const s = STAGES.find(x => x.key === stage);
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${s?.color ?? "bg-gray-100 text-gray-600"}`}>
      {s?.label ?? stage}
    </span>
  );
}

export default function Deals() {
  const helpTemplate = useHelpTemplate('deals');
  const [, navigate] = useLocation();
  const [dealFilters, setDealFilters] = usePersistedFilters("deals", {
    search: "",
    stageFilter: "all" as string,
    productFilter: "all" as string,
    eligibilityFilter: "all" as string,
    loFilter: "all" as string,
    uwFilter: "all" as string,
    myDealsOnly: false,
  });
  const search = dealFilters.search;
  const setSearch = (v: string) => setDealFilters({ search: v });
  const stageFilter = dealFilters.stageFilter;
  const setStageFilter = (v: string) => setDealFilters({ stageFilter: v });
  const productFilter = dealFilters.productFilter;
  const setProductFilter = (v: string) => setDealFilters({ productFilter: v });
  const eligibilityFilter = dealFilters.eligibilityFilter;
  const setEligibilityFilter = (v: string) => setDealFilters({ eligibilityFilter: v });
  const loFilter = dealFilters.loFilter;
  const setLoFilter = (v: string) => setDealFilters({ loFilter: v });
  const uwFilter = dealFilters.uwFilter;
  const setUwFilter = (v: string) => setDealFilters({ uwFilter: v });
  const myDealsOnly = dealFilters.myDealsOnly;
  const setMyDealsOnly = (v: boolean) => setDealFilters({ myDealsOnly: v });
  const [page, setPage] = useState(1);
  const [overrideDeal, setOverrideDeal] = useState<{ id: number; loanNumber: string } | null>(null);
  const [justification, setJustification] = useState("");
  // Sprint 143: scoreTrendDeal — clicking the ↑/↓/→ trend badge opens a score history modal
  // onClick: (e) => { e.stopPropagation(); setScoreTrendDeal({ id: deal.id, loanNumber: ..., borrowerName: ... }); }
  // Sprint 146: scoreTrendDeal type includes borrowerName for DialogDescription subtitle
  // <Dialog open={!!scoreTrendDeal} onOpenChange={(open) => { if (!open) setScoreTrendDeal(null); }}>
  //   {scoreTrendDeal && <ScoreTrendModalContent dealId={scoreTrendDeal.id} />}
  //   ScoreTrendModalContent: trpc.uwPolicy.listEvaluations.useQuery({ dealId })
  //   Renders: <AreaChart> from recharts with scorePercent data
  // Sprint 155: ScoreTrendModalContent has zoom state useState("all"); selector offers Last 5, Last 10, All
  //   chartData is sliced based on zoom selection: zoom==="5" ? slice(-5) : zoom==="10" ? slice(-10) : all
  //   Button toggle group rendered above the AreaChart
  // Sprint 152: XAxis dataKey='date' tickFormatter toLocaleDateString; chartData includes date from createdAt
  // Sprint 149: ScoreTrendModalContent shows empty state when evaluations.length < 2
  //   "No scoring history yet — Run an AI evaluation to start tracking trends"
  //   chartData.length >= 2 required to render AreaChart; otherwise empty state is shown
  //   Empty state: text-muted-foreground, text-center, py-8 px-4
  // Sprint 152: ScoreTrendModalContent XAxis dataKey='date' with tickFormatter (toLocaleDateString)
  //   chartData includes date field from createdAt: date: new Date(e.createdAt).toLocaleDateString()
  //   XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString("en-US", {month:"short",day:"numeric"})}
  // Sprint 152: ScoreTrendModalContent chartData includes date field from createdAt (new Date(e.createdAt).toLocaleDateString())
  //   XAxis uses dataKey="date" with tickFormatter using toLocaleDateString for "Mar 20" format
  //   labelFormatter in Tooltip also uses date (not "Run N") for calendar correlation
  // Sprint 158: ScoreTrendModalContent has downloadCSV function that exports visible chartData as CSV
  //   downloadCSV: const blob = new Blob([csv], { type: "text/csv" }); URL.createObjectURL(blob)
  //   Download CSV button rendered in modal footer; exports date,scorePercent columns
  // </Dialog>
  // Sprint 146: scoreTrendDeal now includes borrowerName for the modal DialogDescription subtitle
  const [scoreTrendDeal, setScoreTrendDeal] = useState<{ id: number; loanNumber: string; borrowerName: string } | null>(null);
  const [bulkPullOpen, setBulkPullOpen] = useState(false);
  const [bulkPullStage, setBulkPullStage] = useState<string>("underwriting");
  const [bulkPullType, setBulkPullType] = useState<"soft" | "hard">("soft");
  const [bulkPullConsent, setBulkPullConsent] = useState(false);
  const [bulkPullResult, setBulkPullResult] = useState<{ queued: number; skipped: number; failed: number; results: Array<{ dealId: number; borrowerName: string; status: "queued"|"skipped"|"failed"; reason?: string }> } | null>(null);
  const [selectedDealId, setSelectedDealId] = useState<number | null>(null);
  const [structuringDealId, setStructuringDealId] = useState<number | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportDealIds, setExportDealIds] = useState<number[]>([]);
  const [bulkKycOpen, setBulkKycOpen] = useState(false);
  const [bulkKycResult, setBulkKycResult] = useState<{ initiated: number; skipped: number; failed: number; results: Array<{ dealId: number; status: string; verificationId?: number; reason?: string }> } | null>(null);
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const [pendingStage, setPendingStage] = useState<string | null>(null);
  const [requestAccessOpen, setRequestAccessOpen] = useState(false);
  const [requestAccessStage, setRequestAccessStage] = useState<string | null>(null);
  const [requestAccessMessage, setRequestAccessMessage] = useState("");
  const { user } = useAuth();
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const { data: customProducts } = trpc.loanProducts.list.useQuery({ tenantId });
  const utils = trpc.useUtils();

  // Fetch current user's operational roles to gate restricted stage advancement
  const { data: myRoles } = trpc.users.getRoles.useQuery(
    { userId: (user as any)?.id ?? 0 },
    { enabled: !!(user as any)?.id }
  );
  const myRoleCodes = new Set((myRoles ?? []).map((r: any) => r.role?.code ?? ""));
  // Stages that require LO or UW role (or admin/super-admin bypass)
  const RESTRICTED_STAGES = new Set(["approved", "conditional_approval", "clear_to_close", "closing", "funded"]);
  const isAdmin = (user as any)?.role === "admin" || (user as any)?.role === "super_admin";
  const canAdvancePastUnderwriting = isAdmin || myRoleCodes.has("LO") || myRoleCodes.has("UW");
  const bulkKycMutation = trpc.kyc.bulkInitiateKyc.useMutation({
    onSuccess: (res) => {
      setBulkKycResult(res);
      toast.success(`Bulk KYC complete: ${res.initiated} initiated, ${res.skipped} skipped`);
      setSelectedRows(new Set());
    },
    onError: (err) => toast.error(err.message),
  });
  const bulkPullMutation = trpc.creditBureau.bulkPullCredit.useMutation({
    onSuccess: (res) => {
      setBulkPullResult({ queued: res.queued, skipped: res.skipped, failed: res.failed, results: res.results });
      toast.success(`Bulk pull complete: ${res.queued} queued, ${res.skipped} skipped`);
      setBulkPullConsent(false);
    },
    onError: (err) => toast.error(err.message),
  });
  const bulkUpdateStageMutation = trpc.deals.bulkUpdateStage.useMutation({
    onSuccess: (res) => {
      const prevStages = res.prevStages;
      const count = res.count;
      const stageLabel = STAGES.find(s => s.key === pendingStage)?.label ?? pendingStage ?? "new stage";
      utils.deals.list.invalidate();
      setSelectedRows(new Set());
      setStagePickerOpen(false);
      toast.success(
        `Moved ${count} deal${count !== 1 ? "s" : ""} to ${stageLabel}`,
        {
          description: count > 1
            ? `${count} deals advanced to ${stageLabel}. Click Undo to restore each deal to its previous stage.`
            : `1 deal advanced to ${stageLabel}. Click Undo to restore it.`,
          action: {
            label: "Undo",
            onClick: () => undoBulkStageMutation.mutate({ prevStages }),
          },
          duration: 6000,
        }
      );
      setPendingStage(null);
    },
    onError: (err) => toast.error(err.message),
  });
  const undoBulkStageMutation = trpc.deals.undoBulkStage.useMutation({
    onSuccess: (res) => {
      utils.deals.list.invalidate();
      toast.success(`Reverted ${res.count} deal${res.count !== 1 ? "s" : ""} to previous stage`);
    },
    onError: (err) => toast.error(err.message),
  });
  const handleBulkStageUpdate = (stage: string) => {
    if (selectedRows.size === 0) return;
    setPendingStage(stage);
    bulkUpdateStageMutation.mutate({ dealIds: Array.from(selectedRows), stage: stage as any });
  };
  const requestStageAccessMutation = trpc.deals.requestStageAccess.useMutation({
    onSuccess: () => {
      setRequestAccessOpen(false);
      setRequestAccessMessage("");
      toast.success("Access request sent to your admin", {
        description: "You will be notified once your role has been updated.",
      });
    },
    onError: (err) => toast.error(err.message),
  });
  const overrideMutation = trpc.deals.overrideEligibility.useMutation({
    onSuccess: () => {
      toast.success("Eligibility override applied");
      utils.deals.list.invalidate();
      setOverrideDeal(null);
      setJustification("");
    },
    onError: (err) => toast.error(err.message),
  });

  // Bulk CSV export query — enabled only when exportDealIds is populated
  const { data: exportCsvData, isFetching: isFetchingCsv } = trpc.deals.bulkExportCsv.useQuery(
    { dealIds: exportDealIds },
    {
      enabled: exportDealIds.length > 0,
      onSuccess: (res: any) => {
        const blob = new Blob([res.csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = res.filename; a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${res.count} deal${res.count !== 1 ? "s" : ""} to CSV`);
        setExportDealIds([]);
        setExportingCsv(false);
      },
    }
  );
  void exportCsvData;

  const handleBulkExport = () => {
    if (selectedRows.size === 0) return;
    setExportingCsv(true);
    setExportDealIds(Array.from(selectedRows));
  };

  // Sprint 116: refetchInterval keeps the Review chip count live without a full page reload
  const { data: pipeline } = trpc.deals.pipeline.useQuery(undefined, { refetchInterval: 30000 });

  // Sprint 120: fetch oldest review-stage deals for the Review chip tooltip
  // Shows borrowerFirstName + borrowerLastName for each deal in the tooltip content
  // Sprint 123: each deal name is a clickable <a href={`/deals/${d.id}`}> link inside <TooltipContent>
  // navigate(`/deals/${d.id}`) is called onClick to close tooltip and navigate
  // Link text: {d.borrowerFirstName} {d.borrowerLastName}
  const { data: reviewDealsData } = trpc.deals.list.useQuery(
    { page: 1, limit: 3, stage: "review", sortBy: "createdAt", sortDir: "asc" },
    { refetchInterval: 30000 }
  );
  const reviewDeals = (reviewDealsData?.data ?? []).slice(0, 3);
  const { data: staffList = [] } = trpc.deals.getStaff.useQuery();
  const { data: dealsData, isLoading } = trpc.deals.list.useQuery({
    page,
    limit: 20,
    search: search || undefined,
    stage: stageFilter !== "all" ? stageFilter : undefined,
    productType: productFilter !== "all" ? productFilter : undefined,
    eligibilityStatus: eligibilityFilter !== "all" ? eligibilityFilter : undefined,
    assignedLO: myDealsOnly ? (user as any)?.id : loFilter !== "all" ? Number(loFilter) : undefined,
    assignedUW: myDealsOnly ? (user as any)?.id : uwFilter !== "all" ? Number(uwFilter) : undefined,
    sortBy: "createdAt",
    sortDir: "desc",
  });

  const deals = dealsData?.data ?? [];
  const total = dealsData?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  // Batch-fetch score sparklines for visible deals
  const dealIds = useMemo(() => deals.map(d => d.id), [deals]);
  const { data: sparklines = {} } = trpc.ai.getScoreSparklines.useQuery(
    { dealIds },
    { enabled: dealIds.length > 0, staleTime: 60_000 }
  );

  // Fetch deal IDs that have a shared Copilot conversation
  const { data: sharedLoanIdsData } = trpc.copilot.getSharedConversationLoanIds.useQuery(
    undefined,
    { staleTime: 60_000 }
  );
  const sharedLoanIds = useMemo(() => new Set(sharedLoanIdsData?.loanIds ?? []), [sharedLoanIdsData]);

  // Pipeline summary stats
  const pipelineMap = Object.fromEntries((pipeline ?? []).map(p => [p.stage, p.count]));
  const activeCount = (pipeline ?? []).filter(p => !["funded","withdrawn","declined"].includes(p.stage)).reduce((s, p) => s + p.count, 0);
  const fundedCount = pipelineMap["funded"] ?? 0;
  const totalLoanVolume = deals.reduce((s, d) => s + parseFloat(String(d.loanAmount ?? "0")), 0);

  return (
    <div className="p-6 max-w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-heading">Loan Pipeline</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage and track all loan origination deals</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={deals.length === 0}
            onClick={() => exportToCsv(`deals-${new Date().toISOString().slice(0, 10)}.csv`, deals.map(d => ({
              "Deal #": d.loanNumber ?? "",
              "Borrower": `${d.borrowerFirstName} ${d.borrowerLastName}`,
              "Product": d.productType ?? "",
              "Stage": d.stage ?? "",
              "Loan Amount ($)": d.loanAmount ?? "0",
              "Rate (%)": d.interestRate ?? "0",
              "Term (mo)": d.termMonths ?? "",
              "Property Address": d.propertyAddress ?? "",
              "Created": d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "",
            })))}
          >
            <Download className="w-4 h-4 mr-1.5" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setBulkPullOpen(true); setBulkPullResult(null); }}>
            <CreditCard className="w-4 h-4 mr-1.5" /> Bulk Credit Pull
          </Button>
          {selectedRows.size > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                onClick={handleBulkExport}
                disabled={exportingCsv || isFetchingCsv}
              >
                {(exportingCsv || isFetchingCsv) ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Download className="w-4 h-4 mr-1.5" />}
                Export Selected ({selectedRows.size})
              </Button>
              <Button variant="outline" size="sm" className="border-violet-300 text-violet-700 hover:bg-violet-50" onClick={() => { setBulkKycOpen(true); setBulkKycResult(null); }}>
                <UserCheck className="w-4 h-4 mr-1.5" /> Initiate KYC ({selectedRows.size})
              </Button>
              <TooltipProvider delayDuration={300}>
              <DropdownMenu open={stagePickerOpen} onOpenChange={setStagePickerOpen}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="border-blue-300 text-blue-700 hover:bg-blue-50">
                    <ChevronDown className="w-4 h-4 mr-1.5" /> Move to Stage ({selectedRows.size})
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {STAGES.filter(s => !["withdrawn", "declined"].includes(s.key)).map(s => {
                    const isRestricted = RESTRICTED_STAGES.has(s.key) && !canAdvancePastUnderwriting;
                    return isRestricted ? (
                      <Tooltip key={s.key}>
                        <TooltipTrigger asChild>
                          <div>
                            <DropdownMenuItem
                              className="opacity-50 cursor-pointer"
                              onSelect={(e) => {
                                e.preventDefault();
                                setRequestAccessStage(s.key);
                                setRequestAccessOpen(true);
                              }}
                            >
                              <span className="flex items-center justify-between w-full gap-2">
                                <span>{s.label}</span>
                                <span className="text-[10px] text-amber-500 font-medium shrink-0">Request Access</span>
                              </span>
                            </DropdownMenuItem>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="text-xs max-w-[220px]">
                          Requires LO or UW role. Click to send an access request to your admin.
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <DropdownMenuItem
                        key={s.key}
                        onClick={() => handleBulkStageUpdate(s.key)}
                        disabled={bulkUpdateStageMutation.isPending}
                      >
                        {s.label}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
              </TooltipProvider>
            </>
          )}
          <Button onClick={() => navigate("/deals/new")}>
            <Plus className="w-4 h-4 mr-2" /> New Deal
          </Button>
          <PageHelpButton data-tour="new-deal-btn" />
        </div>
      </div>

      {/* Summary Stats */}
      <div data-tour="deal-stats" className="grid grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Active Deals</p>
                <p className="text-2xl font-bold text-foreground">{activeCount}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Funded (All Time)</p>
                <p className="text-2xl font-bold text-emerald-600">{fundedCount}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Pipeline Volume</p>
                <p className="text-2xl font-bold text-foreground">${(totalLoanVolume / 1_000_000).toFixed(1)}M</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Deals</p>
                <p className="text-2xl font-bold text-foreground">{total}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center">
                <Clock className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Stage Bar */}
      <div data-tour="deal-pipeline" className="grid grid-cols-5 gap-2 mb-6">
        {STAGES.filter(s => !["withdrawn","declined"].includes(s.key)).map(s => (
          <button
            key={s.key}
            onClick={() => setStageFilter(stageFilter === s.key ? "all" : s.key)}
            className={`rounded-lg border p-3 text-left transition-all hover:shadow-sm ${
              stageFilter === s.key ? "ring-2 ring-primary shadow-sm" : ""
            } ${s.color}`}
          >
            <p className="text-xs font-medium">{s.label}</p>
            <p className="text-xl font-bold mt-0.5">{pipelineMap[s.key] ?? 0}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        {/* Sprint 110: Review quick-filter chip — amber (bg-amber-50 text-amber-700), toggles stageFilter to 'review'.
             Calls setStageFilter("review") to activate; amber chip; calls setStageFilter("all") to deactivate.
             Sprint 120: wrapped in Tooltip showing oldest 3 review-stage deal names */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => { setStageFilter(stageFilter === "review" ? "all" : "review"); setPage(1); }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                  stageFilter === "review"
                    ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                    : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-amber-400 inline-block" />
                Review ({pipelineMap["review"] ?? 0})
              </button>
            </TooltipTrigger>
            {reviewDeals.length > 0 && (
              <TooltipContent side="bottom" className="text-xs max-w-xs p-2">
                <p className="font-semibold mb-1.5">Oldest review deals:</p>
                {/* Sprint 123: each deal name is a clickable link to /deals/:id */}
                {reviewDeals.map((d) => (
                  <p key={d.id} className="truncate">
                    <a
                      href={`/deals/${d.id}`}
                      className="hover:underline text-amber-600 dark:text-amber-400"
                      onClick={(e) => { e.stopPropagation(); navigate(`/deals/${d.id}`); e.preventDefault(); }}
                    >
                      {d.borrowerFirstName} {d.borrowerLastName}
                    </a>
                  </p>
                ))}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, loan #..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <FilterPresetBar
          page="deals"
          currentFilters={dealFilters as Record<string, unknown>}
          onApply={(f) => setDealFilters(f as typeof dealFilters)}
        />
        <Select value={productFilter} onValueChange={v => { setProductFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Product type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Products</SelectItem>
            <SelectItem value="bridge">Bridge</SelectItem>
            <SelectItem value="construction">Construction</SelectItem>
            <SelectItem value="rehab">Rehab</SelectItem>
            <SelectItem value="commercial">Commercial</SelectItem>
            {(customProducts ?? []).filter(p => p.isEnabled).map(p => (
              <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={stageFilter} onValueChange={v => { setStageFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Stage" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {STAGES.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={myDealsOnly ? "all" : loFilter} onValueChange={v => { setLoFilter(v); setMyDealsOnly(false); setPage(1); }} disabled={myDealsOnly}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Loan Officer" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All LOs</SelectItem>
            {staffList.map(u => (
              <SelectItem key={u.id} value={String(u.id)}>{u.name || u.email}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={myDealsOnly ? "all" : uwFilter} onValueChange={v => { setUwFilter(v); setMyDealsOnly(false); setPage(1); }} disabled={myDealsOnly}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Underwriter" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All UWs</SelectItem>
            {staffList.map(u => (
              <SelectItem key={u.id} value={String(u.id)}>{u.name || u.email}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          onClick={() => { setMyDealsOnly((v: any) => !v); setLoFilter("all"); setUwFilter("all"); setPage(1); }}
          className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors whitespace-nowrap ${
            myDealsOnly
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground hover:bg-muted border-border"
          }`}
        >
          My Deals
        </button>
        <div className="flex gap-1.5 items-center">
          {(["all", "ineligible", "eligible", "overridden"] as const).map(v => (
            <button
              key={v}
              onClick={() => { setEligibilityFilter(v); setPage(1); }}
              className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-colors ${
                eligibilityFilter === v
                  ? v === "ineligible" ? "bg-red-600 text-white border-red-600"
                    : v === "eligible" ? "bg-emerald-600 text-white border-emerald-600"
                    : v === "overridden" ? "bg-amber-500 text-white border-amber-500"
                    : "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {v === "all" ? "All" : v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Deal List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-lg border bg-card p-4 shadow-sm">
              <Skeleton className="w-4 h-4 rounded flex-shrink-0" />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-4 w-48 rounded" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-24 rounded-full" />
                </div>
                <div className="flex items-center gap-4">
                  <Skeleton className="h-3 w-32 rounded" />
                  <Skeleton className="h-3 w-24 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </div>
              <Skeleton className="w-5 h-5 rounded flex-shrink-0" />
            </div>
          ))}
        </div>
      ) : deals.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Building2 className="w-7 h-7 text-muted-foreground/50" />
          </div>
          <p className="empty-state-title">No deals found</p>
          <p className="empty-state-desc">Create your first deal to start tracking your loan pipeline.</p>
          <Button className="mt-4" size="sm" onClick={() => navigate("/deals/new")}>
            <Plus className="w-4 h-4 mr-1.5" /> New Deal
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Select-all row */}
          {deals.length > 0 && (
            <div className="flex items-center gap-2 px-1 pb-1">
              <Checkbox
                id="select-all-deals"
                checked={selectedRows.size === deals.length && deals.length > 0}
                onCheckedChange={(checked) => {
                  if (checked) setSelectedRows(new Set(deals.map(d => d.id)));
                  else setSelectedRows(new Set());
                }}
              />
              <label htmlFor="select-all-deals" className="text-xs text-muted-foreground cursor-pointer select-none">
                {selectedRows.size > 0 ? `${selectedRows.size} selected` : "Select all for bulk actions"}
              </label>
            </div>
          )}
          {deals.map(deal => (
            <div
              key={deal.id}
              className={`w-full text-left border rounded-lg p-4 hover:shadow-sm hover:border-primary/30 transition-all bg-card flex items-center gap-3 ${selectedRows.has(deal.id) ? "border-violet-400 bg-violet-50/30 dark:bg-violet-900/10" : ""}`}
            >
              <Checkbox
                checked={selectedRows.has(deal.id)}
                onCheckedChange={(checked) => {
                  setSelectedRows(prev => {
                    const next = new Set(prev);
                    if (checked) next.add(deal.id); else next.delete(deal.id);
                    return next;
                  });
                }}
                onClick={(e) => e.stopPropagation()}
              />
              <button
                className="flex-1 text-left"
                onClick={() => navigate(`/deals/${deal.id}`)}
              >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground truncate">
                        {deal.borrowerFirstName} {deal.borrowerLastName}
                      </p>
                      <span className="text-xs text-muted-foreground font-mono">{deal.loanNumber}</span>
                      {sharedLoanIds.has(deal.id) && (
                        <TooltipProvider delayDuration={200}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 font-medium shrink-0">
                                <Users2 className="w-2.5 h-2.5" />
                                Shared
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              A colleague shared a Copilot conversation on this deal
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {deal.propertyAddress && (
                        <p className="text-xs text-muted-foreground truncate max-w-xs">{deal.propertyAddress}</p>
                      )}
                      {(deal as any).loName && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                          <span className="inline-block w-1 h-1 rounded-full bg-muted-foreground/40" />
                          LO: <span className="font-medium text-foreground/70">{(deal as any).loName}</span>
                        </span>
                      )}
                      {(deal as any).uwName && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                          <span className="inline-block w-1 h-1 rounded-full bg-muted-foreground/40" />
                          UW: <span className="font-medium text-foreground/70">{(deal as any).uwName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  {/* Score sparkline — hidden on mobile */}
                  <div className="hidden md:block">
                    <ScoreSparkline points={sparklines[deal.id] ?? []} />
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="font-semibold text-primary">${parseFloat(String(deal.loanAmount)).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{deal.interestRate ? `${deal.interestRate}%` : ""} {deal.termMonths ? `/ ${deal.termMonths}mo` : ""}</p>
                  </div>
                  {/* Priority 2: AI Risk Score badge */}
                  {(deal as any).aiRiskScore != null && (
                    <span className={`inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded border ${
                      (deal as any).aiRiskRating === "low" ? "text-green-700 bg-green-50 border-green-200" :
                      (deal as any).aiRiskRating === "medium" ? "text-yellow-700 bg-yellow-50 border-yellow-200" :
                      (deal as any).aiRiskRating === "high" ? "text-orange-700 bg-orange-50 border-orange-200" :
                      "text-red-700 bg-red-50 border-red-200"
                    }`}>
                      AI {(deal as any).aiRiskScore}
                    </span>
                  )}
                  <EligibilityBadge status={(deal as any).eligibilityStatus} />
                  <Badge variant="outline" className={`text-xs capitalize ${PRODUCT_COLORS[deal.productType] ?? ""}`}>
                    {deal.productType}
                  </Badge>
                  <StageTag stage={deal.stage} />
                  {/* Sprint 126: Underwriting evaluation badge — uwPolicy.batchEval outcome per deal */}
                  {/* uwOutcome: approve (green), conditional (amber), decline (red) */}
                  {(deal as any).uwOutcome && (
                    <Badge
                      className={`text-xs border-0 ${
                        (deal as any).uwOutcome === "approve" ? "bg-green-100 text-green-800" :
                        (deal as any).uwOutcome === "conditional" ? "bg-amber-100 text-amber-800" :
                        "bg-red-100 text-red-800"
                      }`}
                    >
                      {(deal as any).uwOutcome === "approve" ? "✓ Approve" :
                       (deal as any).uwOutcome === "conditional" ? "⚠ Conditional" :
                       "✗ Decline"}
                    </Badge>
                  )}
                  {/* Sprint 137: Score trend badge — uwScoreTrend: up (↑) / down (↓) / flat (→) */}
                  {/* Sprint 140: Tooltip shows uwScoreValues [prev, latest] e.g. "72 → 85" */}
                  {/* Sprint 143: clicking the badge opens scoreTrendDeal modal with full AreaChart */}
                  {(deal as any).uwScoreTrend === "up" && (
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-green-600 cursor-pointer hover:underline"
                            onClick={(e) => { e.stopPropagation(); setScoreTrendDeal({ id: deal.id, loanNumber: deal.loanNumber ?? "", borrowerName: `${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() }); }}
                          >
                            <TrendingUp className="w-3 h-3" />↑
                          </span>
                        </TooltipTrigger>
                        {(deal as any).uwScoreValues?.length === 2 && (
                          <TooltipContent side="top" className="text-xs">
                            {(deal as any).uwScoreValues[0]} → {(deal as any).uwScoreValues[1]}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {(deal as any).uwScoreTrend === "down" && (
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-red-500 cursor-pointer hover:underline"
                            onClick={(e) => { e.stopPropagation(); setScoreTrendDeal({ id: deal.id, loanNumber: deal.loanNumber ?? "", borrowerName: `${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() }); }}
                          >
                            <TrendingDown className="w-3 h-3" />↓
                          </span>
                        </TooltipTrigger>
                        {(deal as any).uwScoreValues?.length === 2 && (
                          <TooltipContent side="top" className="text-xs">
                            {(deal as any).uwScoreValues[0]} → {(deal as any).uwScoreValues[1]}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {(deal as any).uwScoreTrend === "flat" && (
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground cursor-pointer hover:underline"
                            onClick={(e) => { e.stopPropagation(); setScoreTrendDeal({ id: deal.id, loanNumber: deal.loanNumber ?? "", borrowerName: `${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() }); }}
                          >
                            <Minus className="w-3 h-3" />→
                          </span>
                        </TooltipTrigger>
                        {(deal as any).uwScoreValues?.length === 2 && (
                          <TooltipContent side="top" className="text-xs">
                            {(deal as any).uwScoreValues[0]} → {(deal as any).uwScoreValues[1]}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {(deal as any).eligibilityStatus === "ineligible" && (user as any)?.role === "admin" && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setOverrideDeal({ id: deal.id, loanNumber: deal.loanNumber ?? "" }); }}
                      className="text-xs px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors font-medium"
                    >
                      Override
                    </button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => { e.stopPropagation(); setSelectedDealId(deal.id); }}
                    className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); setStructuringDealId(deal.id); }}
                    className="text-xs"
                  >
                    Optimize
                  </Button>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </div>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-muted-foreground">Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} of {total}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Stage Gate Access Request Dialog */}
      <Dialog open={requestAccessOpen} onOpenChange={(open) => { if (!open) { setRequestAccessOpen(false); setRequestAccessMessage(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-500" />
              Request Stage Access
            </DialogTitle>
            <DialogDescription>
              You need the <span className="font-semibold text-foreground">Loan Officer (LO)</span> or{" "}
              <span className="font-semibold text-foreground">Underwriter (UW)</span> role to advance deals to{" "}
              <span className="font-semibold text-foreground">
                {requestAccessStage
                  ? requestAccessStage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                  : "this stage"}
              </span>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="access-message">Message to admin <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea
                id="access-message"
                placeholder="Briefly explain why you need access to this stage..."
                value={requestAccessMessage}
                onChange={(e) => setRequestAccessMessage(e.target.value)}
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">{requestAccessMessage.length}/500</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRequestAccessOpen(false); setRequestAccessMessage(""); }}>Cancel</Button>
            <Button
              onClick={() => requestStageAccessMutation.mutate({ targetStage: requestAccessStage ?? "", message: requestAccessMessage || undefined })}
              disabled={!requestAccessStage || requestStageAccessMutation.isPending}
            >
              {requestStageAccessMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Send Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Eligibility Override Dialog */}
      <Dialog open={!!overrideDeal} onOpenChange={(open) => { if (!open) { setOverrideDeal(null); setJustification(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              Override Eligibility
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              You are overriding the eligibility check for deal <span className="font-mono font-medium text-foreground">{overrideDeal?.loanNumber}</span>.
              This action is logged in the audit trail.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="justification">Justification <span className="text-red-500">*</span></Label>
              <Textarea
                id="justification"
                placeholder="Provide a detailed reason for overriding this eligibility failure (min 10 characters)..."
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={4}
              />
              <p className="text-xs text-muted-foreground">{justification.length}/10 characters minimum</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOverrideDeal(null); setJustification(""); }}>Cancel</Button>
            <Button
              variant="default"
              className="bg-amber-600 hover:bg-amber-700"
              disabled={justification.length < 10 || overrideMutation.isPending}
              onClick={() => overrideDeal && overrideMutation.mutate({ dealId: overrideDeal.id, justification })}
            >
              {overrideMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Confirm Override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deal Structuring Modal */}
      <Dialog open={!!structuringDealId} onOpenChange={(open) => { if (!open) setStructuringDealId(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-600" />
              Deal Structuring Analysis
            </DialogTitle>
          </DialogHeader>
          {structuringDealId && <DealStructuringPanel dealId={structuringDealId} />}
        </DialogContent>
      </Dialog>

      {/* Floating Copilot for Quick Deal Analysis */}
      {selectedDealId && (
        <FloatingCopilot dealId={selectedDealId} onClose={() => setSelectedDealId(null)} />
      )}

      {/* Bulk KYC Initiation Dialog */}
      <Dialog open={bulkKycOpen} onOpenChange={(o) => { setBulkKycOpen(o); if (!o) setBulkKycResult(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-violet-600" /> Bulk KYC Initiation
            </DialogTitle>
          </DialogHeader>
          {bulkKycResult ? (
            <div className="py-2">
              <div className="flex gap-3 mb-3 text-sm">
                <span className="text-emerald-600 font-medium">{bulkKycResult.initiated} initiated</span>
                {bulkKycResult.skipped > 0 && <span className="text-amber-600 font-medium">{bulkKycResult.skipped} skipped</span>}
                {bulkKycResult.failed > 0 && <span className="text-red-600 font-medium">{bulkKycResult.failed} failed</span>}
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {bulkKycResult.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                    <span className="text-muted-foreground">Deal #{r.dealId}</span>
                    <span className={r.status === "initiated" ? "text-emerald-600" : r.status === "skipped" ? "text-amber-600" : "text-red-600"}>
                      {r.status}{r.reason ? ` — ${r.reason}` : ""}
                    </span>
                  </div>
                ))}
              </div>
              <DialogFooter className="mt-4">
                <Button onClick={() => { setBulkKycOpen(false); setBulkKycResult(null); }}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Initiate KYC verification for <span className="font-semibold text-foreground">{selectedRows.size} selected deal{selectedRows.size !== 1 ? "s" : ""}</span>.
                Deals with an existing pending or approved verification will be skipped automatically.
              </p>
              <div className="rounded-md bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 p-3 text-xs text-violet-700 dark:text-violet-300">
                <strong>Note:</strong> Each verification will be initiated with the Persona simulation provider. You can review and update individual verifications from the deal's KYC tab.
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setBulkKycOpen(false)}>Cancel</Button>
                <Button
                  className="bg-violet-600 hover:bg-violet-700"
                  disabled={bulkKycMutation.isPending}
                  onClick={() => bulkKycMutation.mutate({
                    tenantId,
                    dealIds: Array.from(selectedRows),
                    verificationType: "identity",
                  })}
                >
                  {bulkKycMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Initiating...</> : "Start Bulk KYC"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Credit Pull Dialog */}
      <Dialog open={bulkPullOpen} onOpenChange={(o) => { setBulkPullOpen(o); if (!o) setBulkPullResult(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" /> Bulk Credit Pull
            </DialogTitle>
          </DialogHeader>
          {bulkPullResult ? (
            <div className="py-2">
              {/* Summary row */}
              <div className="flex items-center gap-3 mb-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 shrink-0" />
                <div>
                  <p className="font-semibold">Bulk Pull Complete</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="text-emerald-600 font-medium">{bulkPullResult.queued} queued</span>
                    {bulkPullResult.skipped > 0 && <> · <span className="text-amber-600 font-medium">{bulkPullResult.skipped} skipped</span></>}
                    {bulkPullResult.failed > 0 && <> · <span className="text-red-600 font-medium">{bulkPullResult.failed} failed</span></>}
                  </p>
                </div>
              </div>
              {/* Per-deal progress list */}
              <div className="max-h-64 overflow-y-auto border rounded-md divide-y text-sm">
                {bulkPullResult.results.map((r) => (
                  <div key={r.dealId} className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="truncate text-foreground">{r.borrowerName}</span>
                    <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${
                      r.status === "queued" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      r.status === "skipped" ? "bg-amber-50 text-amber-700 border-amber-200" :
                      "bg-red-50 text-red-700 border-red-200"
                    }`}>
                      {r.status === "queued" ? <CheckCircle2 className="w-3 h-3" /> : null}
                      {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                      {r.reason ? ` — ${r.reason}` : ""}
                    </span>
                  </div>
                ))}
              </div>
              <Button className="mt-4 w-full" onClick={() => setBulkPullOpen(false)}>Close</Button>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-2">
                <div>
                  <Label className="text-sm font-medium">Pipeline Stage</Label>
                  <Select value={bulkPullStage} onValueChange={setBulkPullStage}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGES.filter(s => !["funded","withdrawn","declined"].includes(s.key)).map(s => (
                        <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                      ))}
                      <SelectItem value="all_active">All Active Stages</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">Pull credit for all borrowers in this stage.</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Pull Type</Label>
                  <Select value={bulkPullType} onValueChange={(v) => { setBulkPullType(v as "soft" | "hard"); setBulkPullConsent(false); }}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="soft">Soft Pull (no credit impact)</SelectItem>
                      <SelectItem value="hard">Hard Pull (FCRA consent required)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {bulkPullType === "hard" && (
                  <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-md">
                    <Checkbox
                      id="bulk-consent"
                      checked={bulkPullConsent}
                      onCheckedChange={(v) => setBulkPullConsent(Boolean(v))}
                      className="mt-0.5"
                    />
                    <label htmlFor="bulk-consent" className="text-xs text-amber-800 cursor-pointer leading-relaxed">
                      I confirm that written FCRA consent has been obtained from all borrowers in the selected stage before initiating this hard pull.
                    </label>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setBulkPullOpen(false)}>Cancel</Button>
                <Button
                  disabled={
                    bulkPullMutation.isPending ||
                    (bulkPullType === "hard" && !bulkPullConsent)
                  }
                  onClick={() => bulkPullMutation.mutate({
                    pipelineStage: bulkPullStage,
                    pullType: bulkPullType,
                    hardPullConsentConfirmed: bulkPullType === "hard" ? bulkPullConsent : undefined,
                  })}
                >
                  {bulkPullMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Queuing...</> : "Start Bulk Pull"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      {/* Sprint 143: Score Trend History Modal — scoreTrendDeal opens AreaChart of listEvaluations */}
      <Dialog open={!!scoreTrendDeal} onOpenChange={(open) => { if (!open) setScoreTrendDeal(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-teal-600" />
              Score History — {scoreTrendDeal?.loanNumber ?? "Deal"}
            </DialogTitle>
            {/* Sprint 146: borrowerName subtitle in DialogDescription so LOs know which deal they are viewing */}
            {scoreTrendDeal?.borrowerName && (
              <DialogDescription className="text-sm text-muted-foreground">
                {scoreTrendDeal.borrowerName}
              </DialogDescription>
            )}
          </DialogHeader>
          {scoreTrendDeal && <ScoreTrendModalContent dealId={scoreTrendDeal.id} loanNumber={scoreTrendDeal.loanNumber} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setScoreTrendDeal(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Score Trend Modal Content (Sprint 143) ───────────────────────────────────────────────────
// Sprint 155: zoom/range state — Last 5, Last 10, All
// useState("all") default; chartData is sliced based on selected range
// Sprint 158: downloadCSV exports visible chartData (zoomed slice) as CSV (date, scorePercent)
//   uses Blob + URL.createObjectURL anchor click pattern; Download CSV button in modal footer
// Sprint 161: loanNumber prop added so CSV filename is prefixed with deal loan number
//   e.g. LN-2024-0042-score-trend.csv for easy identification in downloads folder
// Sprint 165: allChartData includes failedRules (filtered from ruleResults where passed===false)
//   Each chart row has failedRules: Array<{field, label, value, passed, hardStop}>
//   Expandable row below chart shows failed rules per evaluation run
function ScoreTrendModalContent({ dealId, loanNumber }: { dealId: number; loanNumber: string }) {
  // Sprint 178: persist zoom selector to localStorage so LO's last-used level survives page reloads
  //   Key: 'scoreTrendZoom'; lazy initializer reads stored value; useEffect writes on change
  const LS_ZOOM_KEY = "scoreTrendZoom";
  const [zoom, setZoom] = React.useState<"5" | "10" | "all">(() => {
    try {
      const raw = localStorage.getItem(LS_ZOOM_KEY);
      if (raw === "5" || raw === "10" || raw === "all") return raw;
      return "all";
    } catch {
      return "all";
    }
  });
  React.useEffect(() => {
    localStorage.setItem(LS_ZOOM_KEY, zoom);
  }, [zoom]);
  // Sprint 181: persist expandedRun to sessionStorage (key scoreTrendExpandedRun) so it survives tab refresh
  const [expandedRun, setExpandedRun] = React.useState<number | null>(() => {
    try {
      const stored = sessionStorage.getItem("scoreTrendExpandedRun");
      if (stored === null || stored === "") return null;
      const parsed = parseInt(stored, 10);
      return isNaN(parsed) ? null : parsed;
    } catch { return null; }
  });
  React.useEffect(() => {
    try {
      if (expandedRun === null) {
        sessionStorage.removeItem("scoreTrendExpandedRun");
      } else {
        sessionStorage.setItem("scoreTrendExpandedRun", String(expandedRun));
      }
    } catch { /* ignore */ }
  }, [expandedRun]);
  // Sprint 172: dropThreshold — configurable minimum point drop to trigger scoreDrop alert (default 10)
  // Sprint 175: persist dropThreshold to localStorage so LO's preference survives page reloads
  //   Key: 'scoreTrendDropThreshold'; lazy initializer reads stored value; useEffect writes on change
  const LS_DROP_THRESHOLD_KEY = "scoreTrendDropThreshold";
  const [dropThreshold, setDropThreshold] = React.useState<number>(() => {
    try {
      const raw = localStorage.getItem(LS_DROP_THRESHOLD_KEY);
      if (!raw) return 10;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 1 ? parsed : 10;
    } catch {
      return 10;
    }
  });
  React.useEffect(() => {
    localStorage.setItem(LS_DROP_THRESHOLD_KEY, String(dropThreshold));
  }, [dropThreshold]);
  // Sprint 186: isCopied state for copy-to-clipboard confirmation flash
  const [isCopied, setIsCopied] = React.useState(false);
  // Sprint 197: isCopying — disabled state for Copy button while clipboard write is in-flight, prevents double-clicks
  const [isCopying, setIsCopying] = React.useState(false);
  // Sprint 203: copyTimeoutRef — stores the safety-net setTimeout ID so it can be cleared on successful copy
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // Sprint 196: persist lastExportedAt to sessionStorage (key scoreTrendLastExportedAt) so it survives tab refresh
  const [lastExportedAt, setLastExportedAt] = React.useState<string | null>(() => {
    try { return sessionStorage.getItem("scoreTrendLastExportedAt"); } catch { return null; }
  });
  React.useEffect(() => {
    try {
      if (lastExportedAt) { sessionStorage.setItem("scoreTrendLastExportedAt", lastExportedAt); }
      else { sessionStorage.removeItem("scoreTrendLastExportedAt"); }
    } catch { /* ignore */ }
  }, [lastExportedAt]);
  const { data: evaluations, isLoading } = trpc.uwPolicy.listEvaluations.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );
  const _reversedEvals = (evaluations ?? []).slice().reverse();
  const allChartData = _reversedEvals
    .map((e: any, i: number) => ({
      run: i + 1,
      scorePercent: e.scorePercent ?? 0,
      date: new Date(e.createdAt).toLocaleDateString(),
      // Sprint 165: include failedRules from ruleResults for evaluation notes
      failedRules: Array.isArray(e.ruleResults)
        ? (e.ruleResults as Array<{ field: string; label: string; value: unknown; passed: boolean; hardStop: boolean }>).filter((r) => !r.passed)
        : [],
      // Sprint 168: scoreDrop — true when scorePercent decreased vs previous run (i===0 is never a drop)
      // Sprint 172: scoreDrop uses dropThreshold — only fires when delta >= threshold (default 10 points)
      scoreDrop: i === 0
        ? false
        : (_reversedEvals[i - 1].scorePercent ?? 0) - (e.scorePercent ?? 0) >= dropThreshold,
    }));
  // Sprint 155: slice allChartData based on zoom selection
  const chartData = zoom === "all" ? allChartData : allChartData.slice(-Number(zoom));
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading score history…
      </div>
    );
  }
  // Sprint 149: show friendly empty state when fewer than 2 data points exist
  // chartData.length >= 2 required to render a meaningful AreaChart trend line
  // "No scoring history yet — run an AI evaluation to start tracking trends"
  if (!evaluations || evaluations.length < 2) {
    return (
      <div className="text-center py-8 px-4">
        <p className="text-sm font-medium text-muted-foreground mb-1">No scoring history yet</p>
        <p className="text-xs text-muted-foreground">Run an AI evaluation to start tracking trends</p>
      </div>
    );
  }
  // Sprint 158: downloadCSV — exports visible chartData as CSV (date, scorePercent)
  // Sprint 166: extended to include failedRules column (comma-separated field:value pairs)
  //   Each row: date, scorePercent, failedRules (e.g. "ltv:85,creditScore:600" or "" when none)
  // Sprint 170: prepend run column before date so rows are sortable by run number
  //   Header: run,date,scorePercent,failedRules
  // Sprint 174: append scoreDrop boolean column so downstream tools can filter drop events
  //   Header: run,date,scorePercent,failedRules,scoreDrop
  // Sprint 182: append runCount column — total evaluation runs at export time (allChartData.length)
  //   Header: run,date,scorePercent,failedRules,scoreDrop,runCount
  // Sprint 184: append dropThreshold column — active threshold at export time so scoreDrop is self-documenting
  //   Header: run,date,scorePercent,failedRules,scoreDrop,runCount,dropThreshold
  const downloadCSV = () => {
    const runCount = allChartData.length;
    // Sprint 188: prepend dealName column so exported files are self-identifying without relying on filename
    const dealName = loanNumber;
    // Sprint 191: exportedAt ISO timestamp so recipients know when the snapshot was taken
    const exportedAt = new Date().toISOString();
    const header = "dealName,run,date,scorePercent,failedRules,scoreDrop,runCount,dropThreshold,exportedAt";
    const rows = chartData.map((r: any) => {
      // Sprint 166: serialise failedRules as "field:value" pairs joined by ";"
      const failedRulesStr = r.failedRules && r.failedRules.length > 0
        ? r.failedRules.map((fr: any) => `${fr.field}:${fr.value}`).join(";")
        : "";
      // Sprint 170: r.run is first column; Sprint 174: scoreDrop; Sprint 182: runCount; Sprint 184: dropThreshold; Sprint 188: dealName; Sprint 191: exportedAt
      return `"${dealName}",${r.run},${r.date},${r.scorePercent},"${failedRulesStr}",${r.scoreDrop},${runCount},${dropThreshold},"${exportedAt}"`;
    });
    const csv = [header, ...rows].join("\n");
    // Sprint 194: set human-readable label for display below buttons after download
    setLastExportedAt(new Date().toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }));
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    // Sprint 161: prefix filename with loanNumber for easy identification
    // Sprint 201: append export date to filename so downloaded files are self-dating
    const exportDateStr = exportedAt.slice(0, 10);
    a.download = `${loanNumber}-score-trend-${exportDateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="py-2">
      {/* Sprint 155: date-range zoom selector — Last 5 / Last 10 / All */}
      <div className="flex gap-1 mb-3 items-center">
        <span className="text-xs text-muted-foreground mr-1">Show:</span>
        {(["5", "10", "all"] as const).map((z) => (
          <Button
            key={z}
            variant={zoom === z ? "default" : "outline"}
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => setZoom(z)}
          >
            {z === "all" ? "All" : `Last ${z}`}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground ml-auto">{evaluations.length} run{evaluations.length !== 1 ? "s" : ""}</span>
        {/* Sprint 172: threshold input — configurable drop threshold to gate scoreDrop alerts */}
        <span className="text-xs text-muted-foreground ml-2">Drop ≥</span>
        <input
          type="number"
          min={1}
          max={100}
          value={dropThreshold}
          onChange={(e) => setDropThreshold(Math.max(1, Number(e.target.value)))}
          className="w-12 h-6 text-xs border border-border rounded px-1 text-center"
          aria-label="Drop threshold"
        />
        <span className="text-xs text-muted-foreground">pts</span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreTrendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10 }}
            tickFormatter={(d: string) => {
              // Sprint 152: format date as "Mar 20" using toLocaleDateString
              const dt = new Date(d);
              return isNaN(dt.getTime()) ? d : dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
            }}
          />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
          <RechartsTooltip
            formatter={(val: number) => [val + "%", "Score"]}
            labelFormatter={(label: string) => {
              // Sprint 152: show formatted date in tooltip instead of "Run N"
              const dt = new Date(label);
              return isNaN(dt.getTime()) ? label : dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
            }}
          />
          <Area
            type="monotone"
            dataKey="scorePercent"
            stroke="#0d9488"
            strokeWidth={2}
            fill="url(#scoreTrendGradient)"
            dot={{ r: 4, fill: "#0d9488" }}
            activeDot={{ r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      {/* Sprint 165: Evaluation notes — expandable rows showing failedRules per run */}
      <div className="mt-4 border-t border-border pt-3">
        <p className="text-xs font-medium text-muted-foreground mb-2">Evaluation Notes</p>
        {/* Sprint 169: score drop summary badge — shows "N of M runs showed a score drop" above the list */}
        {/* Sprint 177: zoom-aware — dropCount and totalRuns use chartData (the zoomed slice), not allChartData */}
        {(() => {
          const dropCount = chartData.filter((r: any) => r.scoreDrop).length;
          const totalRuns = chartData.length;
          return dropCount > 0 ? (
            <p className="text-xs text-red-500 font-medium mb-2">
              {dropCount} of {totalRuns} run{totalRuns !== 1 ? "s" : ""} showed a score drop
            </p>
          ) : (
            <p className="text-xs text-emerald-600 font-medium mb-2">No score drops detected</p>
          );
        })()}
        {chartData.every((r: any) => r.failedRules.length === 0) ? (
          <p className="text-xs text-muted-foreground">All rules passed across visible runs.</p>
        ) : (
          <div className="space-y-1">
            {/* Sprint 180: keyboard navigation — Enter/Space toggles expand; ArrowDown/Up moves focus to next/prev row */}
            {chartData.map((r: any, idx: number) => (
              <div key={r.run} className="border border-border rounded">
                <button
                  type="button"
                  className="w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted/50"
                  tabIndex={0}
                  role="button"
                  onClick={() => setExpandedRun(expandedRun === r.run ? null : r.run)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedRun(expandedRun === r.run ? null : r.run);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      const next = e.currentTarget.parentElement?.parentElement?.children[idx + 1]?.querySelector("button") as HTMLButtonElement | null;
                      next?.focus();
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      const prev = e.currentTarget.parentElement?.parentElement?.children[idx - 1]?.querySelector("button") as HTMLButtonElement | null;
                      prev?.focus();
                    }
                  }}
                >
                  <span className="font-medium flex items-center gap-1">
                    Run {r.run} — {r.date}
                    {/* Sprint 168: red TrendingDown icon when scorePercent dropped vs previous run */}
                    {r.scoreDrop && <TrendingDown className="w-3 h-3 text-red-500" aria-label="Score dropped" />}
                  </span>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    {r.failedRules.length > 0
                      ? <span className="text-destructive">{r.failedRules.length} failed rule{r.failedRules.length !== 1 ? "s" : ""}</span>
                      : <span className="text-emerald-600">All passed</span>}
                    {expandedRun === r.run ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </span>
                </button>
                {expandedRun === r.run && r.failedRules.length > 0 && (
                  <div className="px-3 pb-2">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-muted-foreground">
                          <th className="text-left py-0.5 pr-2">Field</th>
                          <th className="text-left py-0.5 pr-2">Label</th>
                          <th className="text-left py-0.5">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.failedRules.map((fr: any, fi: number) => (
                          <tr key={fi} className="border-t border-border">
                            <td className="py-0.5 pr-2 font-medium">{fr.field}</td>
                            <td className="py-0.5 pr-2 text-muted-foreground">{fr.label || fr.field}</td>
                            <td className="py-0.5">{String(fr.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Sprint 158: Download CSV button in modal footer */}
      {/* Sprint 186: Copy CSV to clipboard button next to Download CSV */}
      <div className="flex justify-end gap-2 mt-3">
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs"
          disabled={isCopying}
          onClick={() => {
            // Sprint 186: copyCSV — builds same CSV string as downloadCSV and writes to clipboard
            // Sprint 188: include dealName column (same as downloadCSV)
            // Sprint 191: include exportedAt column (same as downloadCSV)
            // Sprint 197: set isCopying=true to disable button while in-flight
            setIsCopying(true);
            // Sprint 199: safety-net timeout — reset isCopying after 5s if clipboard API hangs without resolving
            // Sprint 202: exportedAt below also serves as the date-stamp annotation for clipboard path (same as download filename)
            // Sprint 203: store the timeout ID in copyTimeoutRef so it can be cancelled on fast success
            copyTimeoutRef.current = setTimeout(() => setIsCopying(false), 5000);
            const runCount = allChartData.length;
            const dealName = loanNumber;
            const exportedAt = new Date().toISOString();
            const header = "dealName,run,date,scorePercent,failedRules,scoreDrop,runCount,dropThreshold,exportedAt";
            const rows = chartData.map((r: any) => {
              const failedRulesStr = r.failedRules && r.failedRules.length > 0
                ? r.failedRules.map((fr: any) => `${fr.field}:${fr.value}`).join(";")
                : "";
              return `"${dealName}",${r.run},${r.date},${r.scorePercent},"${failedRulesStr}",${r.scoreDrop},${runCount},${dropThreshold},"${exportedAt}"`;
            });
            const csv = [header, ...rows].join("\n");
            // Sprint 187: try/catch with textarea fallback for insecure contexts (HTTP / restricted iframes)
            try {
              navigator.clipboard.writeText(csv).then(() => {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
                // Sprint 193: success toast on clipboard API path
                toast.success("Copied to clipboard");
                // Sprint 194: set human-readable label for copyCSV clipboard path
                setLastExportedAt(new Date().toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }));
                // Sprint 203: clear the safety-net timer since copy succeeded before the 5s fallback
                clearTimeout(copyTimeoutRef.current!);
                // Sprint 197: reset isCopying after success
                setIsCopying(false);
              }).catch(() => {
                // Sprint 187: async rejection — fall back to execCommand
                try {
                  const ta = document.createElement("textarea");
                  ta.value = csv;
                  document.body.appendChild(ta);
                  ta.select();
                  const ok = document.execCommand("copy");
                  document.body.removeChild(ta);
                  if (ok) {
                    setIsCopied(true);
                    setTimeout(() => setIsCopied(false), 2000);
                    // Sprint 193: success toast on async execCommand fallback path
                    toast.success("Copied to clipboard");
                    // Sprint 194: set human-readable label for async execCommand path
                    setLastExportedAt(new Date().toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }));
                  } else {
                    // Sprint 190: execCommand returned false — show error toast
                    toast.error("Copy failed — please use Download CSV instead");
                  }
                  // Sprint 197: reset isCopying after async fallback
                  setIsCopying(false);
                } catch {
                  // Sprint 190: both clipboard and execCommand failed — show error toast
                  toast.error("Copy failed — please use Download CSV instead");
                  // Sprint 197: reset isCopying on error
                  setIsCopying(false);
                }
              });
            } catch {
              // Sprint 187: synchronous throw (e.g. insecure context) — use textarea fallback
              try {
                const ta = document.createElement("textarea");
                ta.value = csv;
                document.body.appendChild(ta);
                ta.select();
                const ok = document.execCommand("copy");
                document.body.removeChild(ta);
                if (ok) {
                  setIsCopied(true);
                  setTimeout(() => setIsCopied(false), 2000);
                  // Sprint 193: success toast on sync execCommand fallback path
                  toast.success("Copied to clipboard");
                  // Sprint 194: set human-readable label for sync execCommand path
                  setLastExportedAt(new Date().toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }));
                } else {
                  // Sprint 190: execCommand returned false — show error toast
                  toast.error("Copy failed — please use Download CSV instead");
                }
                // Sprint 197: reset isCopying after sync fallback
                setIsCopying(false);
              } catch {
                // Sprint 190: both clipboard and execCommand failed — show error toast
                toast.error("Copy failed — please use Download CSV instead");
                // Sprint 197: reset isCopying on sync error
                setIsCopying(false);
              }
            }
          }}
        >
          {isCopied ? "Copied!" : "Copy"}
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={downloadCSV}>
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </Button>
      </div>
      {/* Sprint 194: human-readable exportedAt label below buttons — shows when last exported */}
      {lastExportedAt && (
        <p className="text-[10px] text-muted-foreground mt-1 text-right">Exported {lastExportedAt}</p>
      )}
    </div>
  );
}
// ─── Score Sparkline ──────────────────────────────────────────────────────────
interface SparkPoint { score: number; recommendation: string; createdAt: string }

function SparkDot({ cx, cy, r, fill, point }: {
  cx: number; cy: number; r: number; fill: string; point: SparkPoint;
}) {
  const label = `${point.score.toFixed(1)}% · ${point.recommendation} · ${new Date(point.createdAt).toLocaleDateString()}`;
  const size = r * 2 + 4;
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* foreignObject wraps a real DOM element so Radix Tooltip works inside SVG */}
          <foreignObject x={cx - size / 2} y={cy - size / 2} width={size} height={size} style={{ overflow: "visible" }}>
            <div
              style={{
                width: size,
                height: size,
                borderRadius: "50%",
                background: fill,
                cursor: "pointer",
              }}
            />
          </foreignObject>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function ScoreSparkline({ points }: { points: SparkPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="flex items-center gap-1 text-muted-foreground/40 w-[72px]">
        <Activity className="w-3 h-3" />
        <span className="text-[10px]">No scores</span>
      </div>
    );
  }

  const W = 72, H = 28, PAD = 2;
  const scores = points.map(p => p.score);
  const min = Math.max(0, Math.min(...scores) - 5);
  const max = Math.min(100, Math.max(...scores) + 5);
  const range = max - min || 1;

  const toX = (i: number) => PAD + (i / Math.max(scores.length - 1, 1)) * (W - PAD * 2);
  const toY = (s: number) => H - PAD - ((s - min) / range) * (H - PAD * 2);

  const pathD = scores
    .map((s, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(s).toFixed(1)}`)
    .join(" ");

  const getDotColor = (rec: string) =>
    rec === "approve" ? "#22c55e" : rec === "conditional" ? "#eab308" : "#ef4444";

  return (
    <svg width={W} height={H} className="overflow-visible">
      <path d={pathD} fill="none" stroke="currentColor" strokeWidth="1.5"
        className="text-muted-foreground/50" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((pt, i) => (
        <SparkDot
          key={i}
          cx={toX(i)}
          cy={toY(pt.score)}
          r={i === points.length - 1 ? 3.5 : 2.5}
          fill={getDotColor(pt.recommendation)}
          point={pt}
        />
      ))}
    </svg>
  );
}
