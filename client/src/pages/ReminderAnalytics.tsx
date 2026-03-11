import { useState } from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, TrendingUp, AlertCircle } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

/**
 * Reminder Analytics Page
 * Displays reminder metrics and performance
 */
export default function ReminderAnalytics() {
  const helpTemplate = useHelpTemplate('analytics');
  const [dateRange, setDateRange] = useState("30days");

  // Mock data for display
  const metrics = {
    total: 1250,
    completed: 945,
    pending: 215,
    overdue: 90,
  };

  const breakdown = [
    { type: "Payment Due", count: 450 },
    { type: "Document Review", count: 380 },
    { type: "Loan Maturity", count: 250 },
    { type: "Compliance Check", count: 170 },
  ];

  const trends = [
    { date: "Today", sent: 125 },
    { date: "Yesterday", sent: 118 },
    { date: "2 days ago", sent: 132 },
    { date: "3 days ago", sent: 145 },
    { date: "4 days ago", sent: 128 },
  ];

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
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
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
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
          <CardContent className="pt-6">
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
          <CardContent className="pt-6">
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
          <CardContent className="pt-6">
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

      {/* Breakdown by Type */}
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
                    style={{ width: `${(item.count / metrics.total) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Trends */}
      <Card>
        <CardHeader>
          <h2 className="text-xl font-bold">Recent Trends</h2>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {trends.map((item) => (
              <div key={item.date} className="flex items-center justify-between">
                <span className="text-gray-700">{item.date}</span>
                <div className="flex gap-2">
                  <span className="text-green-600 font-semibold">{item.sent}</span>
                  <span className="text-gray-600">reminders sent</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Help Section */}
      <Card>
        <CardHeader>
          <h3 className="text-lg font-bold">Help & Documentation</h3>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 mb-4">
            Reminder Analytics helps you track the performance of automated reminders sent to borrowers.
            Monitor completion rates, identify pending reminders, and track trends over time.
          </p>
          <p className="text-sm text-gray-500">
            Use the date range selector above to view metrics for different periods.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
