import { useState, useCallback, useEffect } from 'react';
import { useSearch } from 'wouter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SuperAdminLayout } from '@/components/SuperAdminLayout';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { FileDown, Search, ChevronLeft, ChevronRight, Download, X, Calendar, TrendingUp, BarChart2, MousePointerClick, AlertTriangle, BookOpen } from 'lucide-react';

const PAGE_SIZE = 25;

export default function CopilotAuditLog() {
  const [page, setPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userSearchInput, setUserSearchInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const resetPage = useCallback(() => setPage(1), []);

  const applyUserSearch = () => {
    setUserSearch(userSearchInput.trim());
    resetPage();
  };

  const clearFilters = () => {
    setUserSearch('');
    setUserSearchInput('');
    setStartDate('');
    setEndDate('');
    resetPage();
  };

  const hasFilters = userSearch || startDate || endDate;

  const [exportTriggered, setExportTriggered] = useState(false);

  const { data, isLoading, isFetching } = trpc.copilot.getExportAuditLog.useQuery(
    {
      page,
      limit: PAGE_SIZE,
      userSearch: userSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    { keepPreviousData: true }
  );

  // Full-export query — fetches ALL filtered rows (up to 5000) for CSV download
  const { data: exportData, isFetching: isExporting } = trpc.copilot.getExportAuditLog.useQuery(
    {
      page: 1,
      limit: 5000,
      userSearch: userSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    {
      enabled: exportTriggered,
      keepPreviousData: false,
      onSuccess: (d: any) => {
        if (!exportTriggered) return;
        setExportTriggered(false);
        const header = ['ID', 'User', 'Email', 'Context', 'Filename', 'Turns', 'Exported At'];
        const rows = (d.logs ?? []).map((l: any) => [
          l.id,
          `"${(l.userName ?? '').replace(/"/g, '""')}"`,
          l.userEmail ?? '',
          `${l.contextType} #${l.contextId}`,
          `"${(l.filename ?? '').replace(/"/g, '""')}"`,
          l.turnCount,
          new Date(l.exportedAt).toLocaleString(),
        ]);
        const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `copilot-export-audit-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
    }
  );

  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = logs;

  const handleExportCsv = () => setExportTriggered(true);

  return (
    <SuperAdminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <FileDown className="w-6 h-6 text-violet-400" />
              Copilot PDF Export Audit Log
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Compliance record of all AI conversation exports across the platform
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            className="border-slate-700 text-slate-300 hover:text-white"
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4">
              <p className="text-xs text-slate-400 uppercase tracking-wide">Total Exports</p>
              <p className="text-3xl font-bold text-white mt-1">{total.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4">
              <p className="text-xs text-slate-400 uppercase tracking-wide">This Page</p>
              <p className="text-3xl font-bold text-white mt-1">{filtered.length}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4">
              <p className="text-xs text-slate-400 uppercase tracking-wide">Unique Users</p>
              <p className="text-3xl font-bold text-white mt-1">
                {new Set(logs.map((l) => l.userId)).size}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-3">
          {/* User search */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                placeholder="Search by user name or email…"
                value={userSearchInput}
                onChange={(e) => setUserSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applyUserSearch()}
                className="pl-9 w-64 bg-slate-900 border-slate-700 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={applyUserSearch}
              className="border-slate-700 text-slate-300 hover:text-white"
            >
              Search
            </Button>
          </div>

          {/* Date range */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <Input
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); resetPage(); }}
              className="w-36 bg-slate-900 border-slate-700 text-slate-200"
              title="Start date"
            />
            <span className="text-slate-500 text-xs">to</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); resetPage(); }}
              className="w-36 bg-slate-900 border-slate-700 text-slate-200"
              title="End date"
            />
          </div>

          {/* Clear filters */}
          {hasFilters && (
            <Button
              size="sm"
              variant="ghost"
              onClick={clearFilters}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4 mr-1" />
              Clear
            </Button>
          )}

          {isFetching && (
            <span className="text-xs text-slate-500 animate-pulse">Refreshing…</span>
          )}
        </div>

        {/* Table */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3 border-b border-slate-800">
            <CardTitle className="text-sm font-medium text-slate-300">Export Records</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-slate-500 text-sm">Loading audit log…</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No export records found.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-800 hover:bg-transparent">
                    <TableHead className="text-slate-400 text-xs">ID</TableHead>
                    <TableHead className="text-slate-400 text-xs">User</TableHead>
                    <TableHead className="text-slate-400 text-xs">Context</TableHead>
                    <TableHead className="text-slate-400 text-xs">Filename</TableHead>
                    <TableHead className="text-slate-400 text-xs text-right">Turns</TableHead>
                    <TableHead className="text-slate-400 text-xs">Exported At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((log) => (
                    <TableRow
                      key={log.id}
                      className="border-slate-800 hover:bg-slate-800/50 transition-colors"
                    >
                      <TableCell className="text-slate-500 text-xs font-mono">#{log.id}</TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm text-slate-200 font-medium">{log.userName}</p>
                          <p className="text-xs text-slate-500">{log.userEmail}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="text-xs border-slate-700 text-slate-400"
                        >
                          {log.contextType} #{log.contextId}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 font-mono max-w-48 truncate">
                        {log.filename}
                      </TableCell>
                      <TableCell className="text-right text-sm text-slate-300">
                        {log.turnCount}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400">
                        {new Date(log.exportedAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-slate-400">
            <span>
              Page {page} of {totalPages} · {total} total records
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="border-slate-700 text-slate-400"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="border-slate-700 text-slate-400"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Search Analytics Section ── */}
      <SearchAnalyticsSection />
    </SuperAdminLayout>
  );
}

const DATE_RANGE_OPTIONS = [
  { label: 'Last 7 days', value: 7 },
  { label: 'Last 30 days', value: 30 },
  { label: 'Last 90 days', value: 90 },
];

function SearchAnalyticsSection() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const urlTab = params.get('tab'); // 'zero-result' from sparkline drill-down
  const urlDate = params.get('date'); // 'YYYY-MM-DD' from sparkline drill-down

  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [activeTab, setActiveTab] = useState<string>(
    urlTab === 'zero-result' ? 'zero-results' : 'top-clicked'
  );
  const [drillDate, setDrillDate] = useState<string | null>(urlDate ?? null);

  // When URL params change (e.g. navigating from sparkline), update tab and drill date
  useEffect(() => {
    if (urlTab === 'zero-result') {
      setActiveTab('zero-results');
    }
    if (urlDate) {
      setDrillDate(urlDate);
    }
  }, [urlTab, urlDate]);

  const { data: alertsData } = trpc.copilot.getZeroResultAlerts.useQuery({ days });
  const alertCount = alertsData?.totalAlerts ?? 0;
  return (
    <div className="mt-8 px-6 pb-8">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-violet-400" />
          <h2 className="text-lg font-semibold text-white">Search Analytics</h2>
          {alertCount > 0 && (
            <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-900/50 border border-amber-700 text-amber-400">
              <AlertTriangle className="w-3 h-3" />
              {alertCount} knowledge gap{alertCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
        {/* Date-range selector */}
        <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
          {DATE_RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setDays(opt.value as 7 | 30 | 90)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                days === opt.value
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-800 border border-slate-700 mb-4">
          <TabsTrigger value="top-clicked" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
            <MousePointerClick className="w-3.5 h-3.5 mr-1.5 inline" /> Top Clicked Results
          </TabsTrigger>
          <TabsTrigger value="top-queries" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
            <BarChart2 className="w-3.5 h-3.5 mr-1.5 inline" /> Top Search Queries
          </TabsTrigger>
          <TabsTrigger value="zero-results" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white text-slate-400 relative">
            <AlertTriangle className="w-3.5 h-3.5 mr-1.5 inline" /> Zero-Result Alerts
            {alertCount > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="tutorial-requests" className="data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-400">
            <BookOpen className="w-3.5 h-3.5 mr-1.5 inline" /> Tutorial Requests
          </TabsTrigger>
        </TabsList>
        <TabsContent value="top-clicked">
          <TopClickedResultsPanel days={days} />
        </TabsContent>
        <TabsContent value="top-queries">
          <TopSearchQueriesPanel days={days} />
        </TabsContent>
        <TabsContent value="zero-results">
          <ZeroResultAlertsPanel days={days} alerts={alertsData?.alerts ?? []} threshold={alertsData?.threshold} drillDate={drillDate} onClearDrillDate={() => setDrillDate(null)} />
        </TabsContent>
        <TabsContent value="tutorial-requests">
          <TutorialRequestsPanel days={days} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TopClickedResultsPanel({ days }: { days: number }) {
  const { data, isLoading } = trpc.copilot.getTopClickedResults.useQuery({ days, limit: 20 });
  if (isLoading) return <div className="text-slate-400 text-sm py-4">Loading analytics...</div>;
  const results = data?.results ?? [];
  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm text-slate-300">Most Clicked Search Results</CardTitle>
          <span className="text-xs text-slate-500">{data?.totalClicks ?? 0} total clicks</span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {results.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">
            <MousePointerClick className="w-8 h-8 mx-auto mb-2 opacity-30" />
            No click data yet. Results will appear after users start clicking search results.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800">
                <TableHead className="text-slate-400 text-xs">#</TableHead>
                <TableHead className="text-slate-400 text-xs">Result</TableHead>
                <TableHead className="text-slate-400 text-xs">Type</TableHead>
                <TableHead className="text-slate-400 text-xs text-right">Clicks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((r, i) => (
                <TableRow key={`${r.resultType}-${r.resultId}`} className="border-slate-800 hover:bg-slate-800/50">
                  <TableCell className="text-slate-500 text-xs w-8">{i + 1}</TableCell>
                  <TableCell>
                    <a href={r.resultUrl} className="text-violet-400 hover:text-violet-300 text-sm font-medium truncate block max-w-xs">
                      {r.resultTitle}
                    </a>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 capitalize">{r.resultType}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="text-sm font-semibold text-violet-400">{r.clickCount}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function TopSearchQueriesPanel({ days }: { days: number }) {
  const { data, isLoading } = trpc.copilot.getTopSearchQueries.useQuery({ days, limit: 20 });
  if (isLoading) return <div className="text-slate-400 text-sm py-4">Loading analytics...</div>;
  const queries = data?.queries ?? [];
  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm text-slate-300">Most Frequent Search Queries</CardTitle>
          <span className="text-xs text-slate-500">{data?.totalSearches ?? 0} total searches</span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {queries.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">
            <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
            No search data yet. Queries will appear after users start using the AI search.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800">
                <TableHead className="text-slate-400 text-xs">#</TableHead>
                <TableHead className="text-slate-400 text-xs">Query</TableHead>
                <TableHead className="text-slate-400 text-xs text-right">Searches</TableHead>
                <TableHead className="text-slate-400 text-xs text-right">Avg Results</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queries.map((q, i) => (
                <TableRow key={q.query} className="border-slate-800 hover:bg-slate-800/50">
                  <TableCell className="text-slate-500 text-xs w-8">{i + 1}</TableCell>
                  <TableCell className="text-sm text-slate-200 font-mono">{q.query}</TableCell>
                  <TableCell className="text-right">
                    <span className="text-sm font-semibold text-violet-400">{q.searchCount}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="text-xs text-slate-400">{Math.round(Number(q.avgResultCount))}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function ZeroResultAlertsPanel({
  days,
  alerts,
  threshold,
  drillDate,
  onClearDrillDate,
}: {
  days: number;
  alerts: { queryText: string; occurrences: number; lastSeen: string }[];
  threshold?: number;
  drillDate?: string | null;
  onClearDrillDate?: () => void;
}) {
  const minOcc = threshold ?? 5;
  // When a drillDate is set, filter alerts to those last seen on that date
  const filteredAlerts = drillDate
    ? alerts.filter((a) => a.lastSeen && a.lastSeen.startsWith(drillDate))
    : alerts;

  const handleExportCsv = () => {
    if (!alerts.length) return;
    const headers = ['Rank', 'Query', 'Occurrences', 'Last Seen'];
    const rows = alerts.map((a, i) => [
      i + 1,
      `"${a.queryText.replace(/"/g, '""')}"`,
      a.occurrences,
      a.lastSeen ? new Date(a.lastSeen).toLocaleDateString() : '',
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zero-result-alerts-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const displayAlerts = filteredAlerts;

  if (alerts.length === 0) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="py-10 text-center">
          <div className="w-10 h-10 rounded-full bg-emerald-900/30 flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-sm font-medium text-slate-300">No knowledge gaps detected</p>
          <p className="text-xs text-slate-500 mt-1">
            No search queries returned zero results {minOcc}+ times in the last {days} days.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-sm text-amber-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Knowledge Gaps — queries with 0 results (≥{minOcc} times in {days} days)
          {drillDate && (
            <span className="ml-2 flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-violet-900/50 border border-violet-700 text-violet-300">
              <Calendar className="w-3 h-3" />
              Filtered: {drillDate}
              <button
                onClick={onClearDrillDate}
                className="ml-1 hover:text-white"
                title="Clear date filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </CardTitle>
        <Button
          size="sm"
          variant="outline"
          onClick={handleExportCsv}
          disabled={displayAlerts.length === 0}
          className="border-slate-700 text-slate-300 hover:text-white h-7 text-xs"
        >
          <Download className="w-3 h-3 mr-1.5" />
          Export CSV
        </Button>
      </CardHeader>
      {drillDate && displayAlerts.length === 0 && (
        <div className="px-4 py-3 text-xs text-slate-400 border-b border-slate-800">
          No zero-result queries found for {drillDate}. Showing all {alerts.length} alert{alerts.length !== 1 ? 's' : ''} instead.
        </div>
      )}
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="border-slate-800">
              <TableHead className="text-slate-400 text-xs w-8">#</TableHead>
              <TableHead className="text-slate-400 text-xs">Query</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Occurrences</TableHead>
              <TableHead className="text-slate-400 text-xs text-right">Last Seen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(displayAlerts.length > 0 ? displayAlerts : alerts).map((a, i) => (
              <TableRow key={a.queryText} className="border-slate-800 hover:bg-slate-800/50">
                <TableCell className="text-slate-500 text-xs">{i + 1}</TableCell>
                <TableCell className="text-sm text-amber-300 font-mono">{a.queryText}</TableCell>
                <TableCell className="text-right">
                  <span className="text-sm font-semibold text-amber-400">{a.occurrences}</span>
                </TableCell>
                <TableCell className="text-right text-xs text-slate-400">
                  {a.lastSeen ? new Date(a.lastSeen).toLocaleDateString() : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// ─── Tutorial Requests Panel ──────────────────────────────────────────────────
function TutorialRequestsPanel({ days }: { days: number }) {
  const { data, isLoading } = trpc.helpAnalytics.getTopTutorialRequests.useQuery({ days, limit: 30 });

  const handleExportCsv = () => {
    const results = data?.results ?? [];
    if (!results.length) return;
    const headers = ['Rank', 'Page Route', 'Video Title', 'Requests', 'Last Requested'];
    const rows = results.map((r, i) => [
      i + 1,
      r.pageRoute,
      `"${r.videoTitle.replace(/"/g, '""')}"`,
      r.requestCount,
      r.lastRequestedAt ? new Date(r.lastRequestedAt).toLocaleDateString() : '',
    ]);
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tutorial-requests-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <div className="text-slate-400 text-sm py-4">Loading tutorial requests...</div>;
  const results = data?.results ?? [];

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm text-violet-400 flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            Most Requested Tutorials
          </CardTitle>
          <p className="text-xs text-slate-500 mt-1">
            {data?.totalRequests ?? 0} total requests in the last {days} days
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleExportCsv}
          disabled={results.length === 0}
          className="border-slate-700 text-slate-300 hover:text-white h-7 text-xs"
        >
          <Download className="w-3 h-3 mr-1.5" />
          Export CSV
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {results.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">
            <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
            No tutorial requests yet. Requests will appear when users click &quot;Request this tutorial&quot; in the Help panel.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800">
                <TableHead className="text-slate-400 text-xs w-8">#</TableHead>
                <TableHead className="text-slate-400 text-xs">Page</TableHead>
                <TableHead className="text-slate-400 text-xs">Video Title</TableHead>
                <TableHead className="text-slate-400 text-xs text-right">Requests</TableHead>
                <TableHead className="text-slate-400 text-xs text-right">Last Requested</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((r, i) => (
                <TableRow key={`${r.pageRoute}-${r.videoTitle}`} className="border-slate-800 hover:bg-slate-800/50">
                  <TableCell className="text-slate-500 text-xs">{i + 1}</TableCell>
                  <TableCell className="text-xs text-slate-400 font-mono">{r.pageRoute}</TableCell>
                  <TableCell className="text-sm text-slate-200">{r.videoTitle}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline" className="border-violet-700 text-violet-300 text-xs">
                      {r.requestCount}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs text-slate-400">
                    {r.lastRequestedAt ? new Date(r.lastRequestedAt).toLocaleDateString() : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
