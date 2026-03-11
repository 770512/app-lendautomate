import { useState } from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, AlertCircle } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

/**
 * Fee Analytics Page
 * Displays fee metrics, breakdown by category, and trends
 */
export default function FeeAnalytics() {
  const helpTemplate = useHelpTemplate('analytics');
  const [period, setPeriod] = useState("monthly");

  // Mock data for display
  const summary = {
    totalFees: 2850000,
    avgPerLoan: 18500,
    complianceRate: 98,
    outstandingFees: 125000,
  };

  const breakdown = [
    { category: "Origination Fees", percentage: 35, amount: 997500 },
    { category: "Servicing Fees", percentage: 28, amount: 798000 },
    { category: "Late Fees", percentage: 18, amount: 513000 },
    { category: "Prepayment Penalties", percentage: 12, amount: 342000 },
    { category: "Other Fees", percentage: 7, amount: 199500 },
  ];

  const trends = [
    { period: "Week 1", collected: 650000, outstanding: 35000 },
    { period: "Week 2", collected: 720000, outstanding: 28000 },
    { period: "Week 3", collected: 680000, outstanding: 32000 },
    { period: "Week 4", collected: 800000, outstanding: 30000 },
  ];

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fee Analytics</h1>
          <p className="text-gray-600 mt-2">Track fee collection and performance metrics</p>
        </div>
        <div className="flex gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-4 py-2 border rounded-lg bg-white"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Fees</p>
                <p className="text-2xl font-bold">${(summary.totalFees / 1000000).toFixed(1)}M</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Avg per Loan</p>
                <p className="text-2xl font-bold">${(summary.avgPerLoan / 1000).toFixed(0)}K</p>
              </div>
              <TrendingUp className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Compliance Rate</p>
                <p className="text-2xl font-bold">{summary.complianceRate}%</p>
              </div>
              <Badge variant="outline">Excellent</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Outstanding</p>
                <p className="text-2xl font-bold">${(summary.outstandingFees / 1000).toFixed(0)}K</p>
              </div>
              <AlertCircle className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Breakdown by Category */}
      <Card>
        <CardHeader>
          <h2 className="text-xl font-bold">Breakdown by Category</h2>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {breakdown.map((item) => (
              <div key={item.category} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-gray-700">{item.category}</span>
                  <Badge variant="outline">{item.percentage}%</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-48 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <span className="text-gray-700 font-semibold">${(item.amount / 1000).toFixed(0)}K</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Trends */}
      <Card>
        <CardHeader>
          <h2 className="text-xl font-bold">Fee Trends</h2>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {trends.map((item) => (
              <div key={item.period} className="flex items-center justify-between">
                <span className="text-gray-700 font-medium">{item.period}</span>
                <div className="flex gap-4">
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Collected</p>
                    <p className="text-lg font-semibold text-green-600">${(item.collected / 1000).toFixed(0)}K</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Outstanding</p>
                    <p className="text-lg font-semibold text-orange-600">${(item.outstanding / 1000).toFixed(0)}K</p>
                  </div>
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
            Fee Analytics helps you track fee collection performance and identify trends.
            Monitor fees by category, track collection rates, and ensure compliance with fee schedules.
          </p>
          <p className="text-sm text-gray-500">
            Use the period selector above to view metrics for different time ranges.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
