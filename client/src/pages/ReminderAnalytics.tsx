import { useState } from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, TrendingUp, AlertCircle, Loader } from "lucide-react";
import { trpc } from "@/lib/trpc";

/**
 * Reminder Analytics Page
 * Displays reminder metrics, breakdown, and trends
 */
export default function ReminderAnalytics() {
  const [dateRange, setDateRange] = useState("30days");

  // Fetch reminder analytics data
  const { data: metrics, isLoading: metricsLoading } = trpc.analytics.reminders.getMetrics.useQuery(
    { period: dateRange as '7days' | '30days' | '90days' | 'all' },
    { refetchInterval: 60000 } // Refetch every minute
  );

  const { data: breakdown, isLoading: breakdownLoading } = trpc.analytics.reminders.getBreakdown.useQuery(
    { period: dateRange as '7days' | '30days' | '90days' | 'all' },
    { refetchInterval: 60000 }
  );

  const { data: trends, isLoading: trendsLoading } = trpc.analytics.reminders.getTrends.useQuery(
    { period: dateRange as '7days' | '30days' | '90days' | 'all' },
    { refetchInterval: 60000 }
  );

  const isLoading = metricsLoading || breakdownLoading || trendsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Reminder Analytics</h1>
          <p className="text-gray-600 mt-2">Track reminder metrics and performance</p>
        </div>
        <div className="flex gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-4 py-2 border rounded-lg bg-white"
          >
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="90days">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      {/* Summary Metrics */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Total Reminders</p>
                  <p className="text-2xl font-bold">{metrics.total}</p>
                </div>
                <Calendar className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Completed</p>
                  <p className="text-2xl font-bold">{metrics.completed}</p>
                </div>
                <TrendingUp className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Pending</p>
                  <p className="text-2xl font-bold">{metrics.pending}</p>
                </div>
                <AlertCircle className="w-8 h-8 text-yellow-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Overdue</p>
                  <p className="text-2xl font-bold">{metrics.overdue}</p>
                </div>
                <AlertCircle className="w-8 h-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Breakdown by Type */}
      {breakdown && (
        <Card>
          <CardHeader>
            <h2 className="text-xl font-bold">Breakdown by Type</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {breakdown.map((item) => (
                <div key={item.type} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-700">{item.type}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                  <div className="w-48 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${(item.count / (metrics?.total || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Trends */}
      {trends && (
        <Card>
          <CardHeader>
            <h2 className="text-xl font-bold">Trends</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {trends.map((item) => (
                <div key={item.date} className="flex items-center justify-between">
                  <span className="text-gray-700">{item.date}</span>
                  <div className="flex gap-2">
                    <span className="text-green-600 font-semibold">{item.sent}</span>
                    <span className="text-gray-600">sent</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Help Section */}
      <Card>
        <CardHeader>
          <h3 className="text-lg font-bold">Help & Documentation</h3>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 mb-4">
            Reminder Analytics helps you track the performance of automated reminders sent to borrowers.
            Use the date range selector to view metrics for different periods.
          </p>
          <a
            href="/help/reminder-analytics"
            className="text-blue-600 hover:underline"
          >
            View Full Documentation →
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
