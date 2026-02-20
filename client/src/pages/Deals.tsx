import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Search, LayoutGrid, List, DollarSign, Clock, TrendingUp,
  Building2, User, ChevronRight, Loader2, Download,
} from "lucide-react";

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
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [productFilter, setProductFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data: pipeline } = trpc.deals.pipeline.useQuery();
  const { data: dealsData, isLoading } = trpc.deals.list.useQuery({
    page,
    limit: 20,
    search: search || undefined,
    stage: stageFilter !== "all" ? stageFilter : undefined,
    productType: productFilter !== "all" ? productFilter : undefined,
    sortBy: "createdAt",
    sortDir: "desc",
  });

  const deals = dealsData?.data ?? [];
  const total = dealsData?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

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
          <h1 className="text-2xl font-bold text-foreground">Loan Pipeline</h1>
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
          <Button onClick={() => navigate("/deals/new")}>
            <Plus className="w-4 h-4 mr-2" /> New Deal
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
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
      <div className="grid grid-cols-5 gap-2 mb-6">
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
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, loan #..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={productFilter} onValueChange={v => { setProductFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Product type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Products</SelectItem>
            <SelectItem value="bridge">Bridge</SelectItem>
            <SelectItem value="construction">Construction</SelectItem>
            <SelectItem value="rehab">Rehab</SelectItem>
            <SelectItem value="commercial">Commercial</SelectItem>
          </SelectContent>
        </Select>
        <Select value={stageFilter} onValueChange={v => { setStageFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Stage" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {STAGES.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Deal List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : deals.length === 0 ? (
        <div className="text-center py-16 border rounded-lg bg-muted/20">
          <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium text-foreground">No deals found</p>
          <p className="text-sm text-muted-foreground mt-1">Create your first deal to get started</p>
          <Button className="mt-4" onClick={() => navigate("/deals/new")}>
            <Plus className="w-4 h-4 mr-2" /> New Deal
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {deals.map(deal => (
            <button
              key={deal.id}
              onClick={() => navigate(`/deals/${deal.id}`)}
              className="w-full text-left border rounded-lg p-4 hover:shadow-sm hover:border-primary/30 transition-all bg-card"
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
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {deal.propertyAddress && (
                        <p className="text-xs text-muted-foreground truncate max-w-xs">{deal.propertyAddress}</p>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right hidden sm:block">
                    <p className="font-semibold text-primary">${parseFloat(String(deal.loanAmount)).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{deal.interestRate ? `${deal.interestRate}%` : ""} {deal.termMonths ? `/ ${deal.termMonths}mo` : ""}</p>
                  </div>
                  <Badge variant="outline" className={`text-xs capitalize ${PRODUCT_COLORS[deal.productType] ?? ""}`}>
                    {deal.productType}
                  </Badge>
                  <StageTag stage={deal.stage} />
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </div>
            </button>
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
    </div>
  );
}
