'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, TrendingUp, CheckCircle, AlertTriangle } from 'lucide-react';

export default function ApprovalPerformanceQualityUI() {
  const [activeTab, setActiveTab] = useState('bonuses');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Approval Performance & Quality Management</h1>
          <p className="text-gray-600">
            Incentive bonuses, quality scoring, and intelligent escalation
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            {
              label: 'Avg Bonus (Monthly)',
              value: '$792',
              icon: '💰',
              color: 'text-green-600',
            },
            {
              label: 'Quality Score',
              value: '94.2%',
              icon: '⭐',
              color: 'text-blue-600',
            },
            {
              label: 'Rework Rate',
              value: '4.0%',
              icon: '🔄',
              color: 'text-orange-600',
            },
            {
              label: 'Escalations',
              value: '2 Pending',
              icon: '🚀',
              color: 'text-red-600',
            },
          ].map((metric, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className={`text-2xl mb-2 ${metric.color}`}>{metric.icon}</div>
                <p className="text-sm text-gray-600">{metric.label}</p>
                <p className={`text-2xl font-bold ${metric.color}`}>{metric.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="bonuses">Performance Bonuses</TabsTrigger>
            <TabsTrigger value="quality">Quality Scoring</TabsTrigger>
            <TabsTrigger value="escalation">Escalation</TabsTrigger>
          </TabsList>

          {/* Performance Bonuses Tab */}
          <TabsContent value="bonuses" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Performance Incentive Bonuses</CardTitle>
                <CardDescription>Speed and quality-based compensation</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Current Period */}
                <div className="p-4 border rounded-lg bg-green-50">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-semibold">Current Period (February 2026)</p>
                      <p className="text-sm text-gray-600">Monthly bonus calculation</p>
                    </div>
                    <Badge className="bg-green-600">Active</Badge>
                  </div>
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-gray-600">Base Bonus</p>
                      <p className="font-bold text-lg">$500</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Speed Bonus</p>
                      <p className="font-bold text-lg">$150</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Quality Bonus</p>
                      <p className="font-bold text-lg">$100</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Total Bonus</p>
                      <p className="font-bold text-lg text-green-600">$825</p>
                    </div>
                  </div>
                </div>

                {/* Team Bonuses */}
                <div className="space-y-3">
                  <p className="font-semibold">Team Bonuses This Period</p>
                  {[
                    {
                      name: 'John Smith',
                      score: 92,
                      bonus: 900,
                      rank: 1,
                      status: 'top_performer',
                    },
                    {
                      name: 'Mike Johnson',
                      score: 85,
                      bonus: 750,
                      rank: 2,
                      status: 'good',
                    },
                    {
                      name: 'Jane Doe',
                      score: 68,
                      bonus: 650,
                      rank: 3,
                      status: 'needs_improvement',
                    },
                  ].map((approver) => (
                    <div key={approver.name} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-semibold text-sm">{approver.name}</p>
                          <p className="text-xs text-gray-600">Rank #{approver.rank}</p>
                        </div>
                        <div className="text-right">
                          <Badge
                            className={
                              approver.status === 'top_performer'
                                ? 'bg-green-600 text-xs'
                                : approver.status === 'good'
                                  ? 'bg-blue-600 text-xs'
                                  : 'bg-yellow-600 text-xs'
                            }
                          >
                            {approver.status === 'top_performer'
                              ? 'Top Performer'
                              : approver.status === 'good'
                                ? 'Good'
                                : 'Needs Improvement'}
                          </Badge>
                          <p className="text-xs text-gray-600 mt-1">Score: {approver.score}</p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center">
                        <div className="flex-1">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className={
                                approver.score >= 90
                                  ? 'bg-green-600 h-2 rounded-full'
                                  : approver.score >= 80
                                    ? 'bg-blue-600 h-2 rounded-full'
                                    : 'bg-yellow-600 h-2 rounded-full'
                              }
                              style={{ width: `${approver.score}%` }}
                            />
                          </div>
                        </div>
                        <p className="font-bold ml-4">${approver.bonus}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bonus Structure */}
                <div className="p-4 border rounded-lg">
                  <p className="font-semibold text-sm mb-3">Bonus Calculation Weights</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Approval Speed (40%)</span>
                      <span className="font-bold">40%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Quality Score (35%)</span>
                      <span className="font-bold">35%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Volume Processed (25%)</span>
                      <span className="font-bold">25%</span>
                    </div>
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  Process Payroll Integration
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Quality Scoring Tab */}
          <TabsContent value="quality" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Quality Scoring</CardTitle>
                <CardDescription>Accuracy, completeness, and rework tracking</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Team Quality Metrics */}
                <div className="space-y-3">
                  <p className="font-semibold">Team Quality Metrics</p>
                  {[
                    {
                      name: 'John Smith',
                      accuracy: 98.5,
                      completeness: 96.2,
                      reworkRate: 2.2,
                      score: 95.7,
                      status: 'excellent',
                    },
                    {
                      name: 'Mike Johnson',
                      accuracy: 96.0,
                      completeness: 93.5,
                      reworkRate: 4.5,
                      score: 92.1,
                      status: 'good',
                    },
                    {
                      name: 'Jane Doe',
                      accuracy: 92.0,
                      completeness: 88.0,
                      reworkRate: 6.8,
                      score: 87.3,
                      status: 'needs_improvement',
                    },
                  ].map((approver) => (
                    <div key={approver.name} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-semibold text-sm">{approver.name}</p>
                          <p className="text-xs text-gray-600">Overall Score: {approver.score}%</p>
                        </div>
                        <Badge
                          className={
                            approver.status === 'excellent'
                              ? 'bg-green-600 text-xs'
                              : approver.status === 'good'
                                ? 'bg-blue-600 text-xs'
                                : 'bg-yellow-600 text-xs'
                          }
                        >
                          {approver.status}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-gray-600">Accuracy</p>
                          <p className="font-bold">{approver.accuracy}%</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Completeness</p>
                          <p className="font-bold">{approver.completeness}%</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Rework Rate</p>
                          <p className="font-bold text-red-600">{approver.reworkRate}%</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Recent Quality Issues */}
                <div className="p-4 border rounded-lg border-orange-300 bg-orange-50">
                  <p className="font-semibold text-sm mb-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Recent Quality Issues
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Missing Documentation (Jane Doe)</span>
                      <Badge className="bg-orange-600 text-xs">Open</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Incomplete Review (Mike Johnson)</span>
                      <Badge className="bg-orange-600 text-xs">Open</Badge>
                    </div>
                  </div>
                </div>

                {/* Rework Analysis */}
                <div className="p-4 border rounded-lg">
                  <p className="font-semibold text-sm mb-3">Rework Analysis (30 days)</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Total Approvals</span>
                      <span className="font-bold">150</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rework Required</span>
                      <span className="font-bold">6 (4.0%)</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Trend</span>
                      <span className="font-bold text-green-600">Improving ↓</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Escalation Tab */}
          <TabsContent value="escalation" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle>Approval Escalation Automation</CardTitle>
                    <CardDescription>Time-based escalation rules and status</CardDescription>
                  </div>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                    Create Rule
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Pending Escalations */}
                <div className="space-y-3">
                  <p className="font-semibold">Pending Escalations</p>
                  {[
                    {
                      approvalId: 'apr_001',
                      reportType: 'Regulatory',
                      approver: 'Jane Doe',
                      elapsed: 2.6,
                      threshold: 2.5,
                      status: 'pending',
                    },
                    {
                      approvalId: 'apr_002',
                      reportType: 'Executive',
                      approver: 'Mike Johnson',
                      elapsed: 2.9,
                      threshold: 3.0,
                      status: 'approaching',
                    },
                  ].map((item) => (
                    <div key={item.approvalId} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-semibold text-sm">{item.reportType} Report</p>
                          <p className="text-xs text-gray-600">Approver: {item.approver}</p>
                        </div>
                        <Badge
                          className={
                            item.status === 'pending'
                              ? 'bg-red-600 text-xs'
                              : 'bg-yellow-600 text-xs'
                          }
                        >
                          {item.status === 'pending' ? 'Escalate Now' : 'Approaching'}
                        </Badge>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span>
                          Elapsed: {item.elapsed}d / Threshold: {item.threshold}d
                        </span>
                        {item.status === 'pending' && (
                          <Button size="xs" className="bg-red-600 hover:bg-red-700">
                            Escalate
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Escalation Rules */}
                <div className="space-y-3">
                  <p className="font-semibold">Active Escalation Rules</p>
                  {[
                    {
                      name: 'Regulatory Report Escalation',
                      threshold: 2.5,
                      escalateTo: 'Manager',
                    },
                    {
                      name: 'Executive Report Escalation',
                      threshold: 3.0,
                      escalateTo: 'Admin',
                    },
                    {
                      name: 'Violation Report Escalation',
                      threshold: 2.8,
                      escalateTo: 'Manager',
                    },
                  ].map((rule) => (
                    <div key={rule.name} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-sm">{rule.name}</p>
                          <p className="text-xs text-gray-600">
                            Escalate after {rule.threshold}d to {rule.escalateTo}
                          </p>
                        </div>
                        <Badge className="bg-green-600 text-xs">Enabled</Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Escalation Metrics */}
                <div className="p-4 border rounded-lg">
                  <p className="font-semibold text-sm mb-3">Escalation Metrics (30 days)</p>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-gray-600">Total Escalations</p>
                      <p className="font-bold text-lg">8</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Resolved</p>
                      <p className="font-bold text-lg text-green-600">8 (100%)</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Avg Resolution</p>
                      <p className="font-bold text-lg">2.1d</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
