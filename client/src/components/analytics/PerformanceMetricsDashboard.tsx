import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle } from 'lucide-react';

/**
 * Performance Metrics Dashboard Component
 * 
 * Features:
 * - Rule performance metrics
 * - Trend analysis
 * - Comparison charts
 * - Recommendations
 */

interface PerformanceMetric {
  ruleId: string;
  ruleName: string;
  totalApplications: number;
  approvalRate: number;
  rejectionRate: number;
  manualReviewRate: number;
  averageProcessingTime: number;
  costSavings: number;
}

interface PerformanceMetricsDashboardProps {
  metrics?: PerformanceMetric[];
}

export default function PerformanceMetricsDashboard({ metrics }: PerformanceMetricsDashboardProps) {
  const [selectedRule, setSelectedRule] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState('7d');

  // Mock data
  const mockMetrics: PerformanceMetric[] = [
    {
      ruleId: 'rule_1',
      ruleName: 'Auto-Approve Low Risk',
      totalApplications: 245,
      approvalRate: 95,
      rejectionRate: 3,
      manualReviewRate: 2,
      averageProcessingTime: 2,
      costSavings: 12250,
    },
    {
      ruleId: 'rule_2',
      ruleName: 'Manual Review Medium Risk',
      totalApplications: 128,
      approvalRate: 65,
      rejectionRate: 20,
      manualReviewRate: 15,
      averageProcessingTime: 45,
      costSavings: 3200,
    },
    {
      ruleId: 'rule_3',
      ruleName: 'Auto-Reject High Risk',
      totalApplications: 87,
      approvalRate: 5,
      rejectionRate: 92,
      manualReviewRate: 3,
      averageProcessingTime: 1,
      costSavings: 4350,
    },
  ];

  const displayMetrics = metrics || mockMetrics;

  // Trend data
  const trendData = [
    { date: 'Mar 1', approvalRate: 62, processingTime: 18, costSavings: 1200 },
    { date: 'Mar 2', approvalRate: 64, processingTime: 17, costSavings: 1350 },
    { date: 'Mar 3', approvalRate: 66, processingTime: 16, costSavings: 1450 },
    { date: 'Mar 4', approvalRate: 68, processingTime: 16, costSavings: 1600 },
    { date: 'Mar 5', approvalRate: 68, processingTime: 15, costSavings: 1750 },
  ];

  // Comparison data
  const comparisonData = displayMetrics.map((m) => ({
    name: m.ruleName.substring(0, 15),
    approvalRate: m.approvalRate,
    processingTime: m.averageProcessingTime,
    costSavings: m.costSavings / 1000, // Convert to thousands
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Performance Metrics</h2>
          <p className="text-gray-600 mt-1">Track rule effectiveness and optimize performance</p>
        </div>
        <div className="flex gap-2">
          {['7d', '30d', '90d', 'all'].map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange(range)}
            >
              {range === '7d' ? 'Last 7 days' : range === '30d' ? 'Last 30 days' : range === '90d' ? 'Last 90 days' : 'All time'}
            </Button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-600 mb-1">Avg Approval Rate</p>
            <p className="text-3xl font-bold text-green-600">
              {(displayMetrics.reduce((sum, m) => sum + m.approvalRate, 0) / displayMetrics.length).toFixed(1)}%
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-green-600">
              <TrendingUp className="w-3 h-3" />
              +2.3% vs last period
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-600 mb-1">Avg Processing Time</p>
            <p className="text-3xl font-bold text-gray-900">
              {(displayMetrics.reduce((sum, m) => sum + m.averageProcessingTime, 0) / displayMetrics.length).toFixed(1)}m
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-green-600">
              <TrendingDown className="w-3 h-3" />
              -3 min vs last period
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-600 mb-1">Total Cost Savings</p>
            <p className="text-3xl font-bold text-green-600">
              ${(displayMetrics.reduce((sum, m) => sum + m.costSavings, 0) / 1000).toFixed(1)}K
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-green-600">
              <TrendingUp className="w-3 h-3" />
              +$450 vs last period
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-600 mb-1">Total Applications</p>
            <p className="text-3xl font-bold text-gray-900">
              {displayMetrics.reduce((sum, m) => sum + m.totalApplications, 0)}
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-gray-600">
              <span>+{Math.floor(displayMetrics.reduce((sum, m) => sum + m.totalApplications, 0) * 0.1)} vs last period</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
        </TabsList>

        {/* Trends Tab */}
        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Approval Rate Trend</CardTitle>
              <CardDescription>Last 7 days</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="approvalRate" fill="#10b98133" stroke="#10b981" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Processing Time Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="processingTime" stroke="#3b82f6" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Cost Savings Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="costSavings" stroke="#10b981" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Comparison Tab */}
        <TabsContent value="comparison" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Rule Comparison</CardTitle>
              <CardDescription>Performance metrics across all rules</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <ComposedChart data={comparisonData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="approvalRate" fill="#10b981" name="Approval Rate %" />
                  <Line yAxisId="right" type="monotone" dataKey="processingTime" stroke="#3b82f6" name="Processing Time (min)" />
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Details Tab */}
        <TabsContent value="details" className="space-y-4">
          {displayMetrics.map((metric) => (
            <Card key={metric.ruleId}>
              <CardHeader>
                <CardTitle className="text-lg">{metric.ruleName}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Total Applications</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.totalApplications}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Approval Rate</p>
                    <p className="text-2xl font-bold text-green-600">{metric.approvalRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Processing Time</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.averageProcessingTime}m</p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Rejection Rate</p>
                    <p className="text-lg font-semibold text-red-600">{metric.rejectionRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Manual Review Rate</p>
                    <p className="text-lg font-semibold text-orange-600">{metric.manualReviewRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Cost Savings</p>
                    <p className="text-lg font-semibold text-green-600">${metric.costSavings}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      {/* Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle>Optimization Recommendations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="border-l-4 border-green-400 bg-green-50 p-4 rounded flex gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-semibold text-green-900">High Performance</h4>
              <p className="text-sm text-green-800 mt-1">
                "Auto-Approve Low Risk" rule is performing well with 95% approval rate and $12.2K savings.
              </p>
            </div>
          </div>

          <div className="border-l-4 border-orange-400 bg-orange-50 p-4 rounded flex gap-3">
            <AlertCircle className="w-5 h-5 text-orange-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-semibold text-orange-900">Optimization Opportunity</h4>
              <p className="text-sm text-orange-800 mt-1">
                "Manual Review Medium Risk" takes 45 minutes. Consider automating 20% of cases to save $300/week.
              </p>
            </div>
          </div>

          <div className="border-l-4 border-blue-400 bg-blue-50 p-4 rounded flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-semibold text-blue-900">Data Insight</h4>
              <p className="text-sm text-blue-800 mt-1">
                Approval rates have improved 2.3% over the last period. Processing times decreased by 3 minutes.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
