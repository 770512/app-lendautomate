'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart, TrendingUp, Download, Filter } from 'lucide-react';

export default function ApprovalTimeBreakdownUI() {
  const [activeTab, setActiveTab] = useState('by-approver');
  const [selectedApprover, setSelectedApprover] = useState('all');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Approval Time Breakdown</h1>
          <p className="text-gray-600">Detailed analysis of approval times by approver and report type</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
          {[
            { label: 'Average Time', value: '2.3d', icon: '⏱️' },
            { label: 'Median Time', value: '2.1d', icon: '📊' },
            { label: 'Min Time', value: '0.5d', icon: '⬇️' },
            { label: 'Max Time', value: '5.2d', icon: '⬆️' },
            { label: 'Total Approvals', value: '165', icon: '✅' },
          ].map((stat, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className="text-2xl mb-2">{stat.icon}</div>
                <p className="text-sm text-gray-600">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="by-approver">By Approver</TabsTrigger>
            <TabsTrigger value="by-type">By Report Type</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="outliers">Outliers</TabsTrigger>
          </TabsList>

          {/* By Approver Tab */}
          <TabsContent value="by-approver" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle>Approval Times by Approver</CardTitle>
                    <CardDescription>Percentile breakdown for each approver</CardDescription>
                  </div>
                  <Button variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {[
                  {
                    name: 'John Smith',
                    role: 'Compliance Officer',
                    approvals: 45,
                    avg: 2.1,
                    median: 2.0,
                    min: 0.8,
                    max: 3.5,
                    p25: 1.5,
                    p50: 2.0,
                    p75: 2.8,
                    p90: 3.2,
                    p95: 3.5,
                    p99: 4.0,
                    trend: 'improving',
                  },
                  {
                    name: 'Jane Doe',
                    role: 'Compliance Manager',
                    approvals: 38,
                    avg: 2.8,
                    median: 2.6,
                    min: 1.2,
                    max: 5.2,
                    p25: 2.1,
                    p50: 2.6,
                    p75: 3.4,
                    p90: 4.1,
                    p95: 4.8,
                    p99: 5.1,
                    trend: 'declining',
                  },
                  {
                    name: 'Mike Johnson',
                    role: 'Admin',
                    approvals: 82,
                    avg: 2.2,
                    median: 2.0,
                    min: 0.5,
                    max: 4.8,
                    p25: 1.4,
                    p50: 2.0,
                    p75: 2.9,
                    p90: 3.5,
                    p95: 4.0,
                    p99: 4.5,
                    trend: 'stable',
                  },
                ].map((approver) => (
                  <div key={approver.name} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="font-semibold">{approver.name}</p>
                        <p className="text-sm text-gray-600">{approver.role}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">{approver.approvals} approvals</p>
                        <Badge
                          className={
                            approver.trend === 'improving'
                              ? 'bg-green-600'
                              : approver.trend === 'declining'
                                ? 'bg-red-600'
                                : 'bg-gray-600'
                          }
                        >
                          {approver.trend}
                        </Badge>
                      </div>
                    </div>

                    {/* Percentile Bars */}
                    <div className="space-y-3 mb-4">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Average</span>
                          <span className="font-bold">{approver.avg}d</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{ width: `${(approver.avg / 6) * 100}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>P95</span>
                          <span className="font-bold">{approver.p95}d</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-orange-600 h-2 rounded-full"
                            style={{ width: `${(approver.p95 / 6) * 100}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>P99</span>
                          <span className="font-bold">{approver.p99}d</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-red-600 h-2 rounded-full"
                            style={{ width: `${(approver.p99 / 6) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-6 gap-2 text-xs">
                      <div>
                        <p className="text-gray-600">Min</p>
                        <p className="font-bold">{approver.min}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">P25</p>
                        <p className="font-bold">{approver.p25}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">P50</p>
                        <p className="font-bold">{approver.p50}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">P75</p>
                        <p className="font-bold">{approver.p75}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">P90</p>
                        <p className="font-bold">{approver.p90}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Max</p>
                        <p className="font-bold">{approver.max}d</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* By Report Type Tab */}
          <TabsContent value="by-type" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Times by Report Type</CardTitle>
                <CardDescription>Performance metrics for each report type</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {[
                  {
                    type: 'Regulatory',
                    approvals: 52,
                    avg: 2.0,
                    median: 1.9,
                    p95: 3.4,
                    complexity: 'high',
                    trend: 'improving',
                  },
                  {
                    type: 'Executive',
                    approvals: 48,
                    avg: 2.5,
                    median: 2.3,
                    p95: 4.2,
                    complexity: 'medium',
                    trend: 'stable',
                  },
                  {
                    type: 'Violations',
                    approvals: 65,
                    avg: 2.4,
                    median: 2.2,
                    p95: 4.8,
                    complexity: 'high',
                    trend: 'declining',
                  },
                ].map((reportType) => (
                  <div key={reportType.type} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-semibold">{reportType.type}</p>
                        <p className="text-sm text-gray-600">{reportType.approvals} approvals</p>
                      </div>
                      <div className="text-right">
                        <Badge className="bg-blue-600 text-xs mb-1">
                          {reportType.complexity}
                        </Badge>
                        <p className="text-xs text-gray-600">{reportType.trend}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-3 text-sm">
                      <div>
                        <p className="text-gray-600 text-xs">Average</p>
                        <p className="font-bold">{reportType.avg}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">Median</p>
                        <p className="font-bold">{reportType.median}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">P95</p>
                        <p className="font-bold">{reportType.p95}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">Complexity</p>
                        <p className="font-bold text-xs">{reportType.complexity}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Distribution Tab */}
          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Time Distribution</CardTitle>
                <CardDescription>Histogram of approval times</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { range: '0-0.5d', count: 8, percentage: 4.8 },
                  { range: '0.5-1d', count: 22, percentage: 13.3 },
                  { range: '1-1.5d', count: 35, percentage: 21.2 },
                  { range: '1.5-2d', count: 38, percentage: 23.0 },
                  { range: '2-2.5d', count: 28, percentage: 17.0 },
                  { range: '2.5-3d', count: 18, percentage: 10.9 },
                  { range: '3-3.5d', count: 10, percentage: 6.1 },
                ].map((bin) => (
                  <div key={bin.range}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-semibold">{bin.range}</span>
                      <span className="text-sm text-gray-600">
                        {bin.count} ({bin.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div
                        className="bg-blue-600 h-3 rounded-full"
                        style={{ width: `${bin.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Time Trends</CardTitle>
                <CardDescription>Weekly average approval times</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { week: 'Week 1', avg: 2.5, approvals: 35, trend: 'up' },
                  { week: 'Week 2', avg: 2.4, approvals: 38, trend: 'down' },
                  { week: 'Week 3', avg: 2.2, approvals: 42, trend: 'down' },
                  { week: 'Week 4', avg: 2.3, approvals: 50, trend: 'up' },
                ].map((week) => (
                  <div key={week.week} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-sm">{week.week}</p>
                        <p className="text-xs text-gray-600">{week.approvals} approvals</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{week.avg}d</p>
                        <Badge
                          className={
                            week.trend === 'down'
                              ? 'bg-green-600 text-xs'
                              : 'bg-red-600 text-xs'
                          }
                        >
                          {week.trend === 'down' ? '↓' : '↑'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Outliers Tab */}
          <TabsContent value="outliers" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Time Outliers</CardTitle>
                <CardDescription>Approvals that took significantly longer</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'apr_001',
                    type: 'Regulatory',
                    approver: 'Jane Doe',
                    time: 5.2,
                    expected: 2.0,
                    deviation: 3.2,
                    reason: 'Pending additional documentation',
                    status: 'resolved',
                  },
                  {
                    id: 'apr_002',
                    type: 'Executive',
                    approver: 'Mike Johnson',
                    time: 4.8,
                    expected: 2.5,
                    deviation: 2.3,
                    reason: 'Awaiting stakeholder review',
                    status: 'pending',
                  },
                ].map((outlier) => (
                  <div
                    key={outlier.id}
                    className="p-4 border rounded-lg border-red-300 bg-red-50"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold text-sm">{outlier.type} Report</p>
                        <p className="text-xs text-gray-600">{outlier.approver}</p>
                      </div>
                      <Badge
                        className={
                          outlier.status === 'resolved'
                            ? 'bg-green-600 text-xs'
                            : 'bg-red-600 text-xs'
                        }
                      >
                        {outlier.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">{outlier.reason}</p>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-gray-600">Actual Time</p>
                        <p className="font-bold">{outlier.time}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Expected</p>
                        <p className="font-bold">{outlier.expected}d</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Deviation</p>
                        <p className="font-bold text-red-600">+{outlier.deviation}d</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Export Button */}
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="outline">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Download className="h-4 w-4 mr-2" />
            Export Analysis
          </Button>
        </div>
      </div>
    </div>
  );
}
