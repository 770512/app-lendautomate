import { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Activity,
  TrendingUp,
  Zap,
  Database,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

export function AdminAnalyticsDashboard() {
  const [periodMinutes, setPeriodMinutes] = useState(60);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Queries
  const dashboardQuery = trpc.analytics.getDashboardData.useQuery({
    periodMinutes,
  });

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      dashboardQuery.refetch();
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh, dashboardQuery]);

  const data = dashboardQuery.data;

  // Format cache metrics for chart
  const cacheChartData = useMemo(() => {
    if (!data?.cacheHistory) return [];

    return data.cacheHistory.map((point: any) => ({
      timestamp: new Date(point.timestamp).toLocaleTimeString(),
      hitRate: point.metadata?.hitRate || 0,
      missRate: point.metadata?.missRate || 0,
      avgTime: point.metadata?.avgResponseTime || 0,
    }));
  }, [data?.cacheHistory]);

  // Format response time metrics for chart
  const responseTimeChartData = useMemo(() => {
    if (!data?.responseTimeHistory) return [];

    return data.responseTimeHistory.map((point: any) => ({
      timestamp: new Date(point.timestamp).toLocaleTimeString(),
      responseTime: point.value,
    }));
  }, [data?.responseTimeHistory]);

  // Format WebSocket event frequency for pie chart
  const wsEventData = useMemo(() => {
    if (!data?.wsEventFrequency) return [];

    return Object.entries(data.wsEventFrequency).map(([type, count]) => ({
      name: type.replace("model:", "").replace("_", " ").toUpperCase(),
      value: count,
    }));
  }, [data?.wsEventFrequency]);

  if (dashboardQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 bg-muted rounded animate-pulse" />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-muted rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Failed to load analytics data</AlertDescription>
      </Alert>
    );
  }

  const { cache, websocket, responseTime } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
          <p className="text-muted-foreground">
            Monitor cache performance, WebSocket activity, and response times
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => dashboardQuery.refetch()}
            disabled={dashboardQuery.isRefetching}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Period Selection */}
      <div className="flex items-center gap-4">
        <label className="text-sm font-medium">Time Period:</label>
        <Select value={periodMinutes.toString()} onValueChange={(v) => setPeriodMinutes(parseInt(v))}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="15">Last 15 minutes</SelectItem>
            <SelectItem value="60">Last 1 hour</SelectItem>
            <SelectItem value="240">Last 4 hours</SelectItem>
            <SelectItem value="1440">Last 24 hours</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 ml-auto">
          <input
            type="checkbox"
            id="autoRefresh"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            className="rounded"
          />
          <label htmlFor="autoRefresh" className="text-sm font-medium cursor-pointer">
            Auto-refresh (30s)
          </label>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* Cache Hit Rate */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Database className="w-4 h-4" />
              Cache Hit Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cache.hitRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-2">
              {cache.hits.toLocaleString()} hits / {cache.totalRequests.toLocaleString()} requests
            </p>
            <Badge className="mt-3" variant={cache.hitRate > 80 ? "default" : "secondary"}>
              {cache.hitRate > 80 ? "Good" : "Fair"}
            </Badge>
          </CardContent>
        </Card>

        {/* Avg Response Time */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Avg Response Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cache.avgResponseTime.toFixed(1)}ms</div>
            <p className="text-xs text-muted-foreground mt-2">
              Min: {cache.minResponseTime.toFixed(1)}ms / Max: {cache.maxResponseTime.toFixed(1)}ms
            </p>
            <Badge className="mt-3" variant={cache.avgResponseTime < 100 ? "default" : "secondary"}>
              {cache.avgResponseTime < 100 ? "Fast" : "Slow"}
            </Badge>
          </CardContent>
        </Card>

        {/* Active WebSocket Connections */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4" />
              WebSocket Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{websocket.totalEvents.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-2">
              {websocket.eventsPerSecond.toFixed(2)} events/sec
            </p>
            <Badge className="mt-3" variant="default">
              Active
            </Badge>
          </CardContent>
        </Card>

        {/* P95 Response Time */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="w-4 h-4" />
              P95 Response Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{responseTime.p95ResponseTime.toFixed(1)}ms</div>
            <p className="text-xs text-muted-foreground mt-2">
              P99: {responseTime.p99ResponseTime.toFixed(1)}ms
            </p>
            <Badge className="mt-3" variant={responseTime.p95ResponseTime < 200 ? "default" : "secondary"}>
              {responseTime.p95ResponseTime < 200 ? "Healthy" : "Check"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="cache" className="space-y-4">
        <TabsList>
          <TabsTrigger value="cache">Cache Performance</TabsTrigger>
          <TabsTrigger value="response">Response Times</TabsTrigger>
          <TabsTrigger value="websocket">WebSocket Events</TabsTrigger>
        </TabsList>

        {/* Cache Performance Chart */}
        <TabsContent value="cache">
          <Card>
            <CardHeader>
              <CardTitle>Cache Hit Rate & Response Time Trend</CardTitle>
              <CardDescription>
                Monitor cache effectiveness and response time over time
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cacheChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={cacheChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="hitRate"
                      stroke="#3b82f6"
                      name="Hit Rate (%)"
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avgTime"
                      stroke="#ef4444"
                      name="Avg Response Time (ms)"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-8">No data available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Response Time Chart */}
        <TabsContent value="response">
          <Card>
            <CardHeader>
              <CardTitle>Response Time Distribution</CardTitle>
              <CardDescription>
                Track response time trends and identify performance issues
              </CardDescription>
            </CardHeader>
            <CardContent>
              {responseTimeChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={responseTimeChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="responseTime" fill="#3b82f6" name="Response Time (ms)" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-8">No data available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* WebSocket Events Chart */}
        <TabsContent value="websocket">
          <Card>
            <CardHeader>
              <CardTitle>WebSocket Event Distribution</CardTitle>
              <CardDescription>
                Breakdown of WebSocket events by type
              </CardDescription>
            </CardHeader>
            <CardContent>
              {wsEventData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={wsEventData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {wsEventData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-8">No events recorded</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Detailed Metrics */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Cache Metrics Details */}
        <Card>
          <CardHeader>
            <CardTitle>Cache Metrics</CardTitle>
            <CardDescription>Detailed cache performance statistics</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Hit Rate</span>
              <span className="font-semibold">{cache.hitRate.toFixed(2)}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Miss Rate</span>
              <span className="font-semibold">{cache.missRate.toFixed(2)}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total Requests</span>
              <span className="font-semibold">{cache.totalRequests.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Avg Response Time</span>
              <span className="font-semibold">{cache.avgResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Memory Usage</span>
              <span className="font-semibold">{cache.memoryUsage}</span>
            </div>
          </CardContent>
        </Card>

        {/* Response Time Percentiles */}
        <Card>
          <CardHeader>
            <CardTitle>Response Time Percentiles</CardTitle>
            <CardDescription>Performance distribution analysis</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Min</span>
              <span className="font-semibold">{responseTime.minResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">P50 (Median)</span>
              <span className="font-semibold">{responseTime.p50ResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">P95</span>
              <span className="font-semibold">{responseTime.p95ResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">P99</span>
              <span className="font-semibold">{responseTime.p99ResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Max</span>
              <span className="font-semibold">{responseTime.maxResponseTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t">
              <span className="text-sm text-muted-foreground">Slow Requests (&gt;1s)</span>
              <span className="font-semibold text-orange-600">
                {responseTime.slowRequests.toLocaleString()}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
