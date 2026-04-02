import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Download, TrendingUp, Eye, MousePointer, Clock, Search } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { PageHelpButton } from "@/components/PageHelpButton";

export default function HelpAnalyticsDashboard() {
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState<{ startDate: Date; endDate: Date }>({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    endDate: new Date(),
  });

  const [searchDays, setSearchDays] = useState(30);

  const metricsQuery = trpc.helpAnalytics.getMetrics.useQuery(
    { startDate: dateRange.startDate, endDate: dateRange.endDate },
    { enabled: !!user }
  );

  const topPagesQuery = trpc.helpAnalytics.getTopPages.useQuery(
    { limit: 10 },
    { enabled: !!user }
  );

  const topSearchQueriesQuery = trpc.helpAnalytics.topSearchQueries.useQuery(
    { days: searchDays, limit: 10 },
    { enabled: !!user }
  );

  const exportMutation = trpc.helpAnalytics.exportAnalyticsCSV.useMutation();

  const handleExport = async () => {
    const result = await exportMutation.mutateAsync({
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    });

    // Create blob and download
    const blob = new Blob([result.csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const metrics = metricsQuery.data;
  const topPages = topPagesQuery.data || [];

  // Prepare chart data
  const pageChartData = topPages.slice(0, 5).map(page => ({
    name: page.pageId,
    views: page.views,
    engagements: page.engagements,
  }));

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Help Analytics Dashboard</h1>
            <PageHelpButton />
          </div>
          <p className="text-gray-600 mt-1">Track help section engagement and identify improvement opportunities</p>
        </div>
        <Button onClick={handleExport} disabled={exportMutation.isPending} className="gap-2">
          <Download className="w-4 h-4" />
          {exportMutation.isPending ? 'Exporting...' : 'Export CSV'}
        </Button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Views</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{metrics?.totalViews || 0}</div>
              <Eye className="w-8 h-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Engagement Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{metrics?.engagementRate || 0}%</div>
              <TrendingUp className="w-8 h-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Interactions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{(metrics?.totalExpands || 0) + (metrics?.totalClicks || 0)}</div>
              <MousePointer className="w-8 h-8 text-purple-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avg Time Spent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{Math.round((metrics?.totalTimeSpent || 0) / (metrics?.totalViews || 1))}s</div>
              <Clock className="w-8 h-8 text-orange-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Pages Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Top Help Pages</CardTitle>
            <CardDescription>Most viewed help sections</CardDescription>
          </CardHeader>
          <CardContent>
            {pageChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={pageChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="views" fill="#3b82f6" />
                  <Bar dataKey="engagements" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-300 flex items-center justify-center text-gray-500">No data available</div>
            )}
          </CardContent>
        </Card>

        {/* Event Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Event Distribution</CardTitle>
            <CardDescription>Help section interaction types</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm">Views</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-gray-200 rounded">
                    <div className="h-2 bg-blue-500 rounded" style={{ width: `${((metrics?.totalViews || 0) / ((metrics?.totalViews || 1) + (metrics?.totalExpands || 0) + (metrics?.totalClicks || 0))) * 100}%` }}></div>
                  </div>
                  <span className="text-sm font-semibold">{metrics?.totalViews || 0}</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Expands</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-gray-200 rounded">
                    <div className="h-2 bg-green-500 rounded" style={{ width: `${((metrics?.totalExpands || 0) / ((metrics?.totalViews || 1) + (metrics?.totalExpands || 0) + (metrics?.totalClicks || 0))) * 100}%` }}></div>
                  </div>
                  <span className="text-sm font-semibold">{metrics?.totalExpands || 0}</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Clicks</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-gray-200 rounded">
                    <div className="h-2 bg-purple-500 rounded" style={{ width: `${((metrics?.totalClicks || 0) / ((metrics?.totalViews || 1) + (metrics?.totalExpands || 0) + (metrics?.totalClicks || 0))) * 100}%` }}></div>
                  </div>
                  <span className="text-sm font-semibold">{metrics?.totalClicks || 0}</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Searches</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-gray-200 rounded">
                    <div className="h-2 bg-orange-500 rounded" style={{ width: `${((metrics?.totalSearches || 0) / ((metrics?.totalViews || 1) + (metrics?.totalExpands || 0) + (metrics?.totalClicks || 0))) * 100}%` }}></div>
                  </div>
                  <span className="text-sm font-semibold">{metrics?.totalSearches || 0}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Search Queries Widget (UX-67) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-4 h-4 text-primary" />
                Top Search Queries
              </CardTitle>
              <CardDescription>Most searched terms in the help panel</CardDescription>
            </div>
            <Select value={String(searchDays)} onValueChange={(v) => setSearchDays(Number(v))}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {topSearchQueriesQuery.isLoading ? (
            <div className="text-sm text-muted-foreground py-4 text-center">Loading...</div>
          ) : !topSearchQueriesQuery.data?.queries.length ? (
            <div className="text-sm text-muted-foreground py-4 text-center">
              No search queries recorded in the last {searchDays} days.
            </div>
          ) : (
            <div className="space-y-2">
              {topSearchQueriesQuery.data.queries.map((item, idx) => {
                const maxCount = topSearchQueriesQuery.data!.queries[0].searchCount;
                const pct = maxCount > 0 ? Math.round((item.searchCount / maxCount) * 100) : 0;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-5 text-right shrink-0">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-sm font-medium truncate">{item.query}</span>
                        <Badge variant="secondary" className="ml-2 shrink-0 text-xs">
                          {item.searchCount} {item.searchCount === 1 ? 'search' : 'searches'}
                        </Badge>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary/60 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">
                {topSearchQueriesQuery.data.totalSearches} total searches in the last {searchDays} days
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Page Metrics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Page Metrics</CardTitle>
          <CardDescription>Performance breakdown by page</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-4">Page</th>
                  <th className="text-right py-2 px-4">Views</th>
                  <th className="text-right py-2 px-4">Expands</th>
                  <th className="text-right py-2 px-4">Clicks</th>
                  <th className="text-right py-2 px-4">Time Spent (s)</th>
                  <th className="text-right py-2 px-4">Engagement %</th>
                </tr>
              </thead>
              <tbody>
                {metrics?.pageMetrics?.map((page: any, idx: number) => (
                  <tr key={idx} className="border-b hover:bg-gray-50">
                    <td className="py-2 px-4 font-medium">{page.pageId}</td>
                    <td className="text-right py-2 px-4">{page.views}</td>
                    <td className="text-right py-2 px-4">{page.expands}</td>
                    <td className="text-right py-2 px-4">{page.clicks}</td>
                    <td className="text-right py-2 px-4">{page.timeSpent}</td>
                    <td className="text-right py-2 px-4">{page.views > 0 ? ((page.expands + page.clicks) / page.views * 100).toFixed(1) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
