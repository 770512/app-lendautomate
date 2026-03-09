import { useState } from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, PieChart, Loader } from "lucide-react";
import { trpc } from "@/lib/trpc";


export default function FeeAnalytics() {
  const [period, setPeriod] = useState("monthly");

  // Fetch fee analytics data
  const { data: metrics, isLoading: metricsLoading } = trpc.analytics.fees.getMetrics.useQuery(
    { period: "30days" },
    { refetchInterval: 60000 } // Refetch every minute
  );

  const { data: breakdown, isLoading: breakdownLoading } = trpc.analytics.fees.getBreakdown.useQuery(
    { period: "30days" },
    { refetchInterval: 60000 }
  );

  const { data: trends, isLoading: trendsLoading } = trpc.analytics.fees.getTrends.useQuery(
    { period: "30days" },
    { refetchInterval: 60000 }
  );

  const { data: summary, isLoading: summaryLoading } = trpc.analytics.fees.getSummary.useQuery(
    { period: "30days" },
    { refetchInterval: 60000 }
  );

  const isLoading = metricsLoading || breakdownLoading || trendsLoading || summaryLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Fee Analytics</h1>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-4 py-2 border rounded-lg"
        >
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="yearly">Yearly</option>
        </select>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {metrics?.map((metric) => (
          <Card key={metric.label}>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-medium text-gray-600">{metric.label}</h3>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metric.value}</div>
              <p className="text-xs text-green-600 mt-1">{metric.trend}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Summary Stats */}
      {summary && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Fee Summary</h2>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-gray-600 text-sm">Total Fees</p>
                <p className="text-2xl font-bold text-green-600">{summary.totalFees}</p>
              </div>
              <div className="text-center">
                <p className="text-gray-600 text-sm">Avg per Loan</p>
                <p className="text-2xl font-bold">{summary.avgFeePerLoan}</p>
              </div>
              <div className="text-center">
                <p className="text-gray-600 text-sm">Compliance</p>
                <p className="text-2xl font-bold text-blue-600">{summary.feeCompliance}</p>
              </div>
              <div className="text-center">
                <p className="text-gray-600 text-sm">Outstanding</p>
                <p className="text-2xl font-bold text-orange-600">{summary.outstandingFees}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Fee Breakdown */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Fee Breakdown by Category</h2>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {breakdown?.map((category) => (
              <div key={category.name} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{category.name}</span>
                  <span className="text-sm font-bold">${(category.amount / 1000).toFixed(1)}K</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full"
                    style={{ width: `${category.percentage}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500">{category.percentage}% of total</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Fee Trends */}
      {trends && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Fee Trends</h2>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <TrendingUp className={`w-12 h-12 text-green-600 mx-auto mb-2`} />
              <p className="text-gray-600">{trends.message}</p>
              <p className="text-sm text-gray-500 mt-2">
                Current fees: <span className="font-bold">{trends.currentFees}</span>
              </p>
              <p className="text-sm text-gray-500 mt-1">
                Fees have increased by {trends.trend} compared to last period
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <HelpSection
        title="Help: Fee Analytics"
        content="Monitor all fees collected across your lending portfolio. View fee breakdowns by category, track trends over time, and ensure compliance with fee schedules. Use the period selector to analyze fees by week, month, quarter, or year. Track outstanding fees and average fees per loan to optimize your fee strategy."
      />
    </div>
  );
}
