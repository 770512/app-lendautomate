import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Plus, Search, LayoutGrid, List, Phone, Mail,
  DollarSign, Calendar, User, ChevronRight, Loader2,
  TrendingUp, AlertCircle, Clock, CheckCircle2, XCircle, Filter, Sparkles, RefreshCw
} from "lucide-react"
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

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Leads() {
  const helpTemplate = useHelpTemplate('leads');
  const [, navigate] = useLocation();
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);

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
      toast.success(`Re-scored ${data.scored} lead${data.scored !== 1 ? 's' : ''}${data.alerts > 0 ? ` · ${data.alerts} alert${data.alerts !== 1 ? 's' : ''} sent` : ''}`);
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
            <Button onClick={() => navigate("/leads/new")}>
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
      <div className="border-b bg-card px-6 py-3 flex-shrink-0">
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => bulkRescore.mutate()}
            disabled={bulkRescore.isPending}
            className="gap-1.5 text-purple-700 border-purple-200 hover:bg-purple-50"
            title="Re-score all unscored leads using AI qualification scoring"
          >
            {bulkRescore.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Re-score All
          </Button>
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

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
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
                      className="hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => navigate(`/leads/${lead.id}`)}
                    >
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
    </div>
  );
}
