import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, TrendingUp, TrendingDown, Download, RefreshCw } from "lucide-react";
import { PageSkeleton } from '@/components/PageSkeleton';
import { TopPresetsLeaderboard } from '@/components/TopPresetsLeaderboard';
import { PageHelpButton } from "@/components/PageHelpButton";

export function AdminMetricsDashboard() {
  const [isLoading] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<5 | 30 | 60 | 300>(30); // seconds
  const [selectedTimeRange, setSelectedTimeRange] = useState<"1h" | "24h" | "7d">("24h");

  // Queries
  const dashboardQuery = trpc.adminMetrics.getDashboardSummary.useQuery(undefined, {
    refetchInterval: refreshInterval * 1000,
  });

  const realTimeQuery = trpc.adminMetrics.getRealTimeMetrics.useQuery(undefined, {
    refetchInterval: 5000, // Always refresh real-time metrics every 5 seconds
  });

  const exportQuery = trpc.adminMetrics.exportMetricsCSV.useMutation();

  const dashboard = dashboardQuery.data?.data;
  const realTime = realTimeQuery.data?.data;

  const handleExport = async () => {
    const now = Date.now();
    const startTime = now - 24 * 60 * 60 * 1000; // Last 24 hours

    try {
      const result = await exportQuery.mutateAsync({
        startTime,
        endTime: now,
      });

      // Create and download CSV
      const element = document.createElement("a");
      element.setAttribute("href", "data:text/csv;charset=utf-8," + encodeURIComponent(result.data));
      element.setAttribute("download", result.filename);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } catch (error) {
      console.error("Export failed:", error);
    }
  };

  const getHealthColor = (status: string) => {
    switch (status) {
      case "healthy":
        return "text-green-600";
      case "degraded":
        return "text-yellow-600";
      case "offline":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  const getHealthBadge = (status: string) => {
    switch (status) {
      case "healthy":
        return <Badge className="bg-green-100 text-green-800">Healthy</Badge>;
      case "degraded":
        return <Badge className="bg-yellow-100 text-yellow-800">Degraded</Badge>;
      case "offline":
        return <Badge className="bg-red-100 text-red-800">Offline</Badge>;
      default:
        return <Badge>Unknown</Badge>;
    }
  };

  if (isLoading) return <PageSkeleton variant="cards" />;
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Notification Metrics Dashboard</h1>
            <PageHelpButton />
          </div>
          <p className="text-gray-600 mt-2">Real-time notification delivery and system health monitoring</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => dashboardQuery.refetch()}
            disabled={dashboardQuery.isLoading}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleExport} disabled={exportQuery.isPending}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex gap-4">
        <div>
          <label className="text-sm font-medium">Refresh Interval</label>
          <select
            value={refreshInterval}
            onChange={e => setRefreshInterval(Number(e.target.value) as any)}
            className="mt-1 px-3 py-2 border rounded-md text-sm"
          >
            <option value={5}>Every 5 seconds</option>
            <option value={30}>Every 30 seconds</option>
            <option value={60}>Every 1 minute</option>
            <option value={300}>Every 5 minutes</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium">Time Range</label>
          <select
            value={selectedTimeRange}
            onChange={e => setSelectedTimeRange(e.target.value as any)}
            className="mt-1 px-3 py-2 border rounded-md text-sm"
          >
            <option value="1h">Last 1 Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
          </select>
        </div>
      </div>

      {/* System Health Status */}
      {realTime && (
        <Card>
          <CardHeader>
            <CardTitle>System Health Status</CardTitle>
            <CardDescription>Real-time system component status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              {/* Overall Status */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">Overall Status</span>
                  {getHealthBadge(realTime.health.overall)}
                </div>
                <p className="text-sm text-gray-600">
                  Last checked: {new Date(realTime.health.lastChecked).toLocaleTimeString()}
                </p>
              </div>

              {/* WebSocket Status */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">WebSocket</span>
                  {getHealthBadge(realTime.health.websocket.status)}
                </div>
                <div className="text-sm space-y-1">
                  <p className="text-gray-600">Connections: {realTime.health.websocket.connections}</p>
                  <p className="text-gray-600">Uptime: {Math.floor(realTime.health.websocket.uptime / 3600)}h</p>
                </div>
              </div>

              {/* Database Status */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">Database</span>
                  {getHealthBadge(realTime.health.database.status)}
                </div>
                <div className="text-sm space-y-1">
                  <p className="text-gray-600">Response: {realTime.health.database.responseTime}ms</p>
                  <p className="text-gray-600">Pool Usage: {realTime.health.database.connectionPoolUsage}%</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Metrics */}
      {dashboard?.metrics && (
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Sent</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{dashboard.metrics.totalSent.toLocaleString()}</div>
              <p className="text-xs text-gray-500 mt-1">notifications</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Delivered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{dashboard.metrics.totalDelivered.toLocaleString()}</div>
              <p className="text-xs text-gray-500 mt-1">{dashboard.metrics.deliveryRate.toFixed(1)}% rate</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Failed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{dashboard.metrics.totalFailed.toLocaleString()}</div>
              <p className="text-xs text-gray-500 mt-1">{dashboard.metrics.failureRate.toFixed(1)}% rate</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Avg Delivery Time</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{dashboard.metrics.averageDeliveryTime.toFixed(0)}ms</div>
              <p className="text-xs text-gray-500 mt-1">per notification</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Comparison Cards */}
      {dashboard?.comparison && (
        <div className="grid grid-cols-2 gap-4">
          {/* Today vs Yesterday */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Today vs Yesterday</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Sent Today</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{dashboard.comparison.today.totalSent}</span>
                  {dashboard.comparison.today.totalSent > dashboard.comparison.yesterday.totalSent ? (
                    <TrendingUp className="w-4 h-4 text-green-600" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-red-600" />
                  )}
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Delivery Rate</span>
                <span className="font-bold">{dashboard.comparison.today.deliveryRate.toFixed(1)}%</span>
              </div>
            </CardContent>
          </Card>

          {/* This Week vs Last Week */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">This Week vs Last Week</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Sent This Week</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{dashboard.comparison.thisWeek.totalSent}</span>
                  {dashboard.comparison.thisWeek.totalSent > dashboard.comparison.lastWeek.totalSent ? (
                    <TrendingUp className="w-4 h-4 text-green-600" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-red-600" />
                  )}
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Delivery Rate</span>
                <span className="font-bold">{dashboard.comparison.thisWeek.deliveryRate.toFixed(1)}%</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Failure Analysis */}
      {dashboard?.failures && dashboard.failures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Failure Reasons</CardTitle>
            <CardDescription>Most common notification delivery failures</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboard.failures.slice(0, 5).map((failure, idx) => (
                <div key={idx} className="flex justify-between items-center pb-3 border-b last:border-b-0">
                  <div>
                    <p className="font-medium">{failure.reason}</p>
                    <p className="text-sm text-gray-600">{failure.affectedUsers} users affected</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{failure.count}</p>
                    <p className="text-sm text-gray-600">{failure.percentage.toFixed(1)}%</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Filter Presets Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Top Filter Presets
          </CardTitle>
          <CardDescription>Most-used saved filter combinations across your team</CardDescription>
        </CardHeader>
        <CardContent>
          <TopPresetsLeaderboard />
        </CardContent>
      </Card>

      {/* Loading State */}
      {dashboardQuery.isLoading && (
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      )}

      {/* Error State */}
      {dashboardQuery.isError && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Error Loading Dashboard
            </CardTitle>
          </CardHeader>
          <CardContent className="text-red-800">
            <p>Failed to load metrics. Please try again.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
