import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { AlertCircle, TrendingUp, Zap, Database } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

export function RateLimitingDashboard() {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  // Queries
  const quotaQuery = trpc.rateLimiting.getQuota.useQuery();
  const quotaStatusQuery = trpc.rateLimiting.checkQuotaStatus.useQuery();
  const analyticsQuery = trpc.rateLimiting.getUsageAnalytics.useQuery({ days: 30 });
  const topEndpointsQuery = trpc.rateLimiting.getTopEndpoints.useQuery({ limit: 10 });
  const plansQuery = trpc.rateLimiting.getPricingPlans.useQuery();
  const recommendationsQuery = trpc.rateLimiting.getUpgradeRecommendations.useQuery();

  // Mutations
  const upgradePlanMutation = trpc.rateLimiting.upgradePlan.useMutation({
    onSuccess: () => {
      toast.success("Plan upgraded successfully!");
      quotaQuery.refetch();
      quotaStatusQuery.refetch();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const dismissRecommendationMutation = trpc.rateLimiting.dismissRecommendation.useMutation({
    onSuccess: () => {
      recommendationsQuery.refetch();
    },
  });

  if (quotaQuery.isLoading || quotaStatusQuery.isLoading) {
    return <div>Loading...</div>;
  }

  const quota = quotaQuery.data;
  const status = quotaStatusQuery.data;
  const analytics = analyticsQuery.data || [];
  const topEndpoints = topEndpointsQuery.data || [];
  const plans = plansQuery.data || [];
  const recommendations = recommendationsQuery.data || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">API Usage & Rate Limiting</h1>
        <p className="text-gray-500 mt-2">Monitor your API quota and usage patterns</p>
      </div>

      {/* Upgrade Recommendations */}
      {recommendations.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-600" />
              Upgrade Recommended
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendations.map((rec: any) => (
              <div key={rec.id} className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{rec.reason}</p>
                  <p className="text-sm text-gray-600">
                    Upgrade from {rec.currentPlanType} to {rec.recommendedPlanType}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    dismissRecommendationMutation.mutate({
                      recommendationId: rec.id,
                    })
                  }
                >
                  Dismiss
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Current Plan & Quota Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <CardTitle>Current Plan</CardTitle>
            <CardDescription>Your subscription details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Plan Type</span>
              <Badge variant="outline" className="text-lg px-3 py-1">
                {quota?.planType?.toUpperCase()}
              </Badge>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Daily Requests</span>
                <span className="font-medium">{quota?.requestsPerDay?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Monthly Requests</span>
                <span className="font-medium">{quota?.requestsPerMonth?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Concurrent Requests</span>
                <span className="font-medium">{quota?.concurrentRequests}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Storage</span>
                <span className="font-medium">{quota?.storageGBPerMonth}GB/month</span>
              </div>
            </div>

            <Dialog>
              <DialogTrigger asChild>
                <Button className="w-full mt-4">Upgrade Plan</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Choose a Plan</DialogTitle>
                  <DialogDescription>
                    Select a plan that fits your needs
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  {plans.map((plan: any) => (
                    <div
                      key={plan.id}
                      className="border rounded-lg p-4 cursor-pointer hover:bg-gray-50"
                      onClick={() => setSelectedPlan(plan.planType)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold">{plan.name}</h3>
                        <span className="text-lg font-bold">
                          ${plan.monthlyPrice}/mo
                        </span>
                      </div>
                      <ul className="text-sm text-gray-600 space-y-1">
                        <li>• {plan.requestsPerMonth?.toLocaleString()} requests/month</li>
                        <li>• {plan.storageGBPerMonth}GB storage</li>
                        <li>
                          • {plan.advancedReportingEnabled ? "✓" : "✗"} Advanced Reporting
                        </li>
                      </ul>
                      <Button
                        className="w-full mt-3"
                        onClick={() => {
                          upgradePlanMutation.mutate({
                            planType: plan.planType,
                          });
                        }}
                      >
                        Select Plan
                      </Button>
                    </div>
                  ))}
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>

        {/* Quota Status */}
        <Card>
          <CardHeader>
            <CardTitle>Today's Usage</CardTitle>
            <CardDescription>Current quota consumption</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Daily Quota */}
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium">Daily Requests</span>
                <span className="text-sm font-medium">
                  {status?.todayUsage?.requestsUsed?.toLocaleString()} /
                  {quota?.requestsPerDay?.toLocaleString()}
                </span>
              </div>
              <Progress
                value={status?.dailyPercentage || 0}
                className="h-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                {status?.dailyPercentage}% used
              </p>
            </div>

            {/* Monthly Quota */}
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium">Monthly Requests</span>
                <span className="text-sm font-medium">
                  {status?.monthlyUsage?.totalRequests?.toLocaleString()} /
                  {quota?.requestsPerMonth?.toLocaleString()}
                </span>
              </div>
              <Progress
                value={status?.monthlyPercentage || 0}
                className="h-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                {status?.monthlyPercentage}% used
              </p>
            </div>

            {/* Status Badge */}
            <div className="pt-4 border-t">
              {status?.isExceeded ? (
                <div className="flex items-center gap-2 text-red-600">
                  <AlertCircle className="w-4 h-4" />
                  <span className="font-medium">Quota Exceeded</span>
                </div>
              ) : status?.isWarning ? (
                <div className="flex items-center gap-2 text-amber-600">
                  <AlertCircle className="w-4 h-4" />
                  <span className="font-medium">Approaching Limit</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-green-600">
                  <Zap className="w-4 h-4" />
                  <span className="font-medium">Within Limits</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Usage Analytics Chart */}
      <Card>
        <CardHeader>
          <CardTitle>API Usage Trend (Last 30 Days)</CardTitle>
          <CardDescription>Daily request volume and error rates</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={analytics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="requests"
                stroke="#3b82f6"
                name="Requests"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="errorRate"
                stroke="#ef4444"
                name="Error Rate %"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top Endpoints */}
      <Card>
        <CardHeader>
          <CardTitle>Top Endpoints</CardTitle>
          <CardDescription>Most frequently used API endpoints</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topEndpoints}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="endpoint" angle={-45} textAnchor="end" height={80} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#3b82f6" name="Requests" />
              <Bar dataKey="errors" fill="#ef4444" name="Errors" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {status?.todayUsage?.averageResponseTime}ms
            </div>
            <p className="text-xs text-gray-500">Today</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Error Count</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {status?.todayUsage?.errorCount}
            </div>
            <p className="text-xs text-gray-500">Today</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Peak Concurrent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {status?.todayUsage?.peakConcurrentRequests}
            </div>
            <p className="text-xs text-gray-500">Today</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {status?.todayUsage?.storageUsedGB?.toFixed(2)}GB
            </div>
            <p className="text-xs text-gray-500">This month</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
