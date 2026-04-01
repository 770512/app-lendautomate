import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Zap, DollarSign, Clock, CheckCircle, AlertTriangle, TrendingUp, Activity } from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

export function LLMMonitoringDashboard() {
  const [timeRange, setTimeRange] = useState(60);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Queries
  const { data: summary, isLoading: summaryLoading, refetch: refetchSummary } = trpc.llmMonitoring.getDashboardSummary.useQuery(
    { minutesAgo: timeRange },
    { refetchInterval: autoRefresh ? 30000 : false }
  );

  const { data: usageStats } = trpc.llmMonitoring.getUsageStats.useQuery(
    { minutesAgo: timeRange },
    { refetchInterval: autoRefresh ? 30000 : false }
  );

  const { data: distribution } = trpc.llmMonitoring.getProviderDistribution.useQuery(
    { minutesAgo: timeRange },
    { refetchInterval: autoRefresh ? 30000 : false }
  );

  const { data: rateLimitStatus } = trpc.llmMonitoring.getRateLimitStatus.useQuery(
    { provider: "groq" },
    { refetchInterval: autoRefresh ? 15000 : false }
  );

  const { data: abTests } = trpc.llmMonitoring.getAllABTestComparisons.useQuery(
    { hoursAgo: 24 },
    { refetchInterval: autoRefresh ? 60000 : false }
  );

  // Calculate metrics
  const groqPercentage = distribution ? parseFloat(distribution.groqPercentage) : 0;
  const forgePercentage = distribution ? parseFloat(distribution.forgePercentage) : 0;
  const estimatedCost = summary ? parseFloat(summary.usage.estimatedCost) : 0;
  const successRate = summary ? parseFloat(summary.usage.successRate) : 0;

  const isRateLimited = rateLimitStatus && !rateLimitStatus.allowed;
  const isHighCost = estimatedCost > 10;
  const isHighGroqUsage = groqPercentage > 80;

  return (
    <div className="w-full space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">LLM Monitoring Dashboard</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground mt-1">Real-time monitoring of Groq and Forge LLM provider usage</p>
        </div>
        <div className="flex gap-2">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(parseInt(e.target.value))}
            className="px-3 py-2 border rounded-md bg-background text-sm"
          >
            <option value={15}>Last 15 min</option>
            <option value={60}>Last 1 hour</option>
            <option value={240}>Last 4 hours</option>
            <option value={1440}>Last 24 hours</option>
          </select>
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            {autoRefresh ? "Auto-refresh ON" : "Auto-refresh OFF"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetchSummary()}>
            Refresh Now
          </Button>
        </div>
      </div>

      {/* Alerts */}
      <div className="space-y-2">
        {isRateLimited && (
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              <strong>Rate Limit Exceeded:</strong> Groq free tier limit (30 req/min) has been exceeded. Requests are being queued or falling back to Forge.
            </AlertDescription>
          </Alert>
        )}
        {isHighGroqUsage && !isRateLimited && (
          <Alert className="border-blue-200 bg-blue-50">
            <Activity className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              <strong>High Groq Usage:</strong> {groqPercentage.toFixed(1)}% of requests are using Groq. Monitor for potential rate limit issues.
            </AlertDescription>
          </Alert>
        )}
        {isHighCost && (
          <Alert className="border-yellow-200 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              <strong>High Forge Costs:</strong> Estimated cost is ${estimatedCost.toFixed(2)}. Consider increasing Groq usage to reduce costs.
            </AlertDescription>
          </Alert>
        )}
        {!isRateLimited && !isHighGroqUsage && !isHighCost && (
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              <strong>All Systems Healthy:</strong> LLM services are operating normally with optimal cost efficiency.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{usageStats?.totalRequests || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">
              Success Rate: <span className="font-semibold text-green-600">{successRate.toFixed(1)}%</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Zap className="w-4 h-4" /> Avg Latency
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{usageStats?.averageLatencyMs || 0}ms</div>
            <p className="text-xs text-muted-foreground mt-2">
              Groq: {usageStats?.groqRequests || 0} | Forge: {usageStats?.forgeRequests || 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <DollarSign className="w-4 h-4" /> Est. Cost
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">${estimatedCost.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground mt-2">
              Groq: Free | Forge: Paid
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="w-4 h-4" /> Rate Limit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {rateLimitStatus?.remaining || 0}/{rateLimitStatus?.limit || 30}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {rateLimitStatus?.allowed ? (
                <span className="text-green-600 font-semibold">✓ Within limit</span>
              ) : (
                <span className="text-red-600 font-semibold">✗ Exceeded</span>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="distribution">Provider Mix</TabsTrigger>
          <TabsTrigger value="abtest">A/B Tests</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Usage Summary</CardTitle>
              <CardDescription>Key metrics for the selected time range</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-muted/50 rounded-md">
                  <p className="text-sm text-muted-foreground">Total Tokens</p>
                  <p className="text-2xl font-bold mt-1">{usageStats?.totalTokens || 0}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-md">
                  <p className="text-sm text-muted-foreground">Fallback Count</p>
                  <p className="text-2xl font-bold mt-1">{usageStats?.groqFallbackCount || 0}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-md">
                  <p className="text-sm text-muted-foreground">Successful</p>
                  <p className="text-2xl font-bold mt-1 text-green-600">{usageStats?.successfulRequests || 0}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-md">
                  <p className="text-sm text-muted-foreground">Failed</p>
                  <p className="text-2xl font-bold mt-1 text-red-600">{usageStats?.failedRequests || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Provider Performance</CardTitle>
              <CardDescription>Comparison of Groq and Forge metrics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                <div>
                  <p className="font-medium">Groq</p>
                  <p className="text-sm text-muted-foreground">{distribution?.groqRequests || 0} requests</p>
                </div>
                <Badge variant="outline" className="text-blue-600 border-blue-200">
                  {distribution?.groqPercentage}%
                </Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                <div>
                  <p className="font-medium">Forge</p>
                  <p className="text-sm text-muted-foreground">{distribution?.forgeRequests || 0} requests</p>
                </div>
                <Badge variant="outline" className="text-green-600 border-green-200">
                  {distribution?.forgePercentage}%
                </Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Distribution Tab */}
        <TabsContent value="distribution" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Provider Distribution</CardTitle>
              <CardDescription>Visual breakdown of Groq vs Forge usage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Groq (Free Tier)</span>
                    <span className="text-sm font-bold text-blue-600">{distribution?.groqPercentage}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-blue-500 h-full transition-all duration-300"
                      style={{ width: `${groqPercentage}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{distribution?.groqRequests} requests</p>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Forge (Paid)</span>
                    <span className="text-sm font-bold text-green-600">{distribution?.forgePercentage}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-green-500 h-full transition-all duration-300"
                      style={{ width: `${forgePercentage}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{distribution?.forgeRequests} requests</p>
                </div>
              </div>

              <div className="mt-6 p-4 bg-blue-50 rounded-md border border-blue-200">
                <p className="text-sm text-blue-900">
                  <strong>Cost Optimization:</strong> Groq is handling {groqPercentage.toFixed(1)}% of requests at no cost. 
                  This saves approximately ${(estimatedCost * (groqPercentage / 100)).toFixed(2)} per time period.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* A/B Testing Tab */}
        <TabsContent value="abtest" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>A/B Test Comparisons</CardTitle>
              <CardDescription>Provider performance comparison (last 24 hours)</CardDescription>
            </CardHeader>
            <CardContent>
              {abTests && abTests.length > 0 ? (
                <div className="space-y-3">
                  {abTests.map((test) => (
                    <div key={test.useCase} className="p-4 border rounded-md hover:bg-muted/50 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-semibold capitalize">{test.useCase.replace(/_/g, " ")}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Tests: Groq {test.groqResults} | Forge {test.forgeResults}
                          </p>
                        </div>
                        <Badge className={test.recommendation === "groq" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}>
                          {test.recommendation === "groq" ? "Use Groq" : "Use Forge"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div className="p-2 bg-muted/50 rounded">
                          <p className="text-muted-foreground">Latency Diff</p>
                          <p className="font-semibold">{test.latencyDifference}ms</p>
                        </div>
                        <div className="p-2 bg-muted/50 rounded">
                          <p className="text-muted-foreground">Quality Diff</p>
                          <p className="font-semibold">{test.qualityDifference}</p>
                        </div>
                        <div className="p-2 bg-blue-50 rounded border border-blue-200">
                          <p className="text-muted-foreground">Cost Savings</p>
                          <p className="font-semibold text-blue-600">{test.costSavingsPercentage}%</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No A/B test data available yet. Tests will appear as LLM requests are processed.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground p-4 border-t">
        <p>Last updated: {new Date().toLocaleTimeString()} • Auto-refresh: {autoRefresh ? "Enabled (30s)" : "Disabled"}</p>
      </div>
    </div>
  );
}
