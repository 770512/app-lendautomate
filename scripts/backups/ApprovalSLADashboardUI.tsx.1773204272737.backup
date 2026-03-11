'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, TrendingDown, AlertTriangle, Download } from 'lucide-react';

export default function ApprovalSLADashboardUI() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Approval SLA Dashboard</h1>
          <p className="text-gray-600">Track approval performance against SLA targets</p>
        </div>

        {/* SLA Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-gray-600">Overall Compliance</p>
                  <p className="text-3xl font-bold">94.2%</p>
                  <p className="text-xs text-gray-600 mt-1">Target: 95.0%</p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div>
                <p className="text-sm text-gray-600">On-Time Approvals</p>
                <p className="text-3xl font-bold">156</p>
                <p className="text-xs text-gray-600 mt-1">of 165 total</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div>
                <p className="text-sm text-gray-600">Late Approvals</p>
                <p className="text-3xl font-bold text-red-600">9</p>
                <p className="text-xs text-gray-600 mt-1">Breaches</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div>
                <p className="text-sm text-gray-600">Avg Approval Time</p>
                <p className="text-3xl font-bold">2.3d</p>
                <p className="text-xs text-gray-600 mt-1">days</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="by-approver">By Approver</TabsTrigger>
            <TabsTrigger value="breaches">Breaches (9)</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="alerts">Alerts (3)</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>SLA Status</CardTitle>
                  <CardDescription>Current compliance metrics</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between mb-1">
                        <p className="text-sm font-semibold">Overall Compliance</p>
                        <p className="text-sm font-bold">94.2%</p>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-yellow-600 h-2 rounded-full" style={{ width: '94.2%' }} />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <p className="text-sm font-semibold">Compliance Officer</p>
                        <p className="text-sm font-bold">95.6%</p>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-green-600 h-2 rounded-full" style={{ width: '95.6%' }} />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <p className="text-sm font-semibold">Compliance Manager</p>
                        <p className="text-sm font-bold">92.1%</p>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-red-600 h-2 rounded-full" style={{ width: '92.1%' }} />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <p className="text-sm font-semibold">Admin</p>
                        <p className="text-sm font-bold">95.1%</p>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-green-600 h-2 rounded-full" style={{ width: '95.1%' }} />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Performance Summary</CardTitle>
                  <CardDescription>Key metrics and statistics</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-600">Total Approvals</p>
                      <p className="text-2xl font-bold">165</p>
                    </div>
                    <div>
                      <p className="text-gray-600">On-Time</p>
                      <p className="text-2xl font-bold text-green-600">156</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Late</p>
                      <p className="text-2xl font-bold text-red-600">9</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Avg Time</p>
                      <p className="text-2xl font-bold">2.3d</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* By Approver Tab */}
          <TabsContent value="by-approver" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Performance by Approver</CardTitle>
                <CardDescription>Individual SLA compliance rates</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'John Smith',
                    role: 'Compliance Officer',
                    compliance: 95.6,
                    approvals: 45,
                    status: 'compliant',
                    trend: 'up',
                  },
                  {
                    name: 'Jane Doe',
                    role: 'Compliance Manager',
                    compliance: 92.1,
                    approvals: 38,
                    status: 'at_risk',
                    trend: 'down',
                  },
                  {
                    name: 'Mike Johnson',
                    role: 'Admin',
                    compliance: 95.1,
                    approvals: 82,
                    status: 'compliant',
                    trend: 'up',
                  },
                ].map((approver, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-semibold">{approver.name}</p>
                        <p className="text-xs text-gray-600">{approver.role}</p>
                      </div>
                      <Badge
                        className={
                          approver.status === 'compliant'
                            ? 'bg-green-600'
                            : 'bg-red-600'
                        }
                      >
                        {approver.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm mb-3">
                      <div>
                        <p className="text-gray-600">Compliance</p>
                        <p className="font-bold">{approver.compliance}%</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Approvals</p>
                        <p className="font-bold">{approver.approvals}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Trend</p>
                        <p className="font-bold flex items-center">
                          {approver.trend === 'up' ? (
                            <TrendingUp className="h-4 w-4 text-green-600" />
                          ) : (
                            <TrendingDown className="h-4 w-4 text-red-600" />
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Breaches Tab */}
          <TabsContent value="breaches" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>SLA Breaches</CardTitle>
                <CardDescription>Approvals that missed deadlines</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'breach_001',
                    reportType: 'Regulatory',
                    approver: 'Jane Doe',
                    daysOverdue: 2,
                    severity: 'high',
                  },
                  {
                    id: 'breach_002',
                    reportType: 'Executive',
                    approver: 'Mike Johnson',
                    daysOverdue: 1,
                    severity: 'medium',
                  },
                ].map((breach) => (
                  <div key={breach.id} className="p-4 border rounded-lg border-red-300 bg-red-50">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{breach.reportType} Report</p>
                        <p className="text-sm text-gray-600">{breach.approver}</p>
                      </div>
                      <Badge
                        className={
                          breach.severity === 'high'
                            ? 'bg-red-600'
                            : 'bg-yellow-600'
                        }
                      >
                        {breach.daysOverdue}d overdue
                      </Badge>
                    </div>
                    <Button variant="outline" size="sm" className="text-xs">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      View Details
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>SLA Trends</CardTitle>
                <CardDescription>Historical compliance performance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="font-semibold mb-3">Monthly Compliance</p>
                  <div className="space-y-2">
                    {[
                      { month: 'January', compliance: 92.1 },
                      { month: 'February', compliance: 93.5 },
                      { month: 'March', compliance: 94.2 },
                    ].map((item) => (
                      <div key={item.month}>
                        <div className="flex justify-between mb-1">
                          <p className="text-sm">{item.month}</p>
                          <p className="text-sm font-bold">{item.compliance}%</p>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{ width: `${item.compliance}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Alerts Tab */}
          <TabsContent value="alerts" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>SLA Alerts</CardTitle>
                <CardDescription>Active alerts and notifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    type: 'breach_imminent',
                    message: 'Approval apr_001 will breach SLA in 2 hours',
                    severity: 'high',
                  },
                  {
                    type: 'approver_performance',
                    message: 'Jane Doe compliance rate dropped below 95%',
                    severity: 'medium',
                  },
                ].map((alert, idx) => (
                  <div
                    key={idx}
                    className={`p-4 border rounded-lg ${
                      alert.severity === 'high'
                        ? 'border-red-300 bg-red-50'
                        : 'border-yellow-300 bg-yellow-50'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <p className="text-sm">{alert.message}</p>
                      <Badge
                        className={
                          alert.severity === 'high'
                            ? 'bg-red-600'
                            : 'bg-yellow-600'
                        }
                      >
                        {alert.severity}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Export Button */}
        <div className="mt-8 flex justify-end">
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>
    </div>
  );
}
