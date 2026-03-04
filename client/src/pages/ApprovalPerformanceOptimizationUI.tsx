'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, BarChart3, Zap, AlertCircle } from 'lucide-react';

export default function ApprovalPerformanceOptimizationUI() {
  const [activeTab, setActiveTab] = useState('benchmarking');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Approval Performance Optimization</h1>
          <p className="text-gray-600">
            Benchmarking, workload balancing, and predictive analytics for approval efficiency
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            {
              label: 'Team vs Industry',
              value: '-8%',
              icon: '📊',
              color: 'text-green-600',
            },
            {
              label: 'Avg Wait Time',
              value: '3.5d',
              icon: '⏱️',
              color: 'text-blue-600',
            },
            {
              label: 'Model Accuracy',
              value: '87%',
              icon: '🎯',
              color: 'text-purple-600',
            },
            {
              label: 'Auto-Assignment Rate',
              value: '83%',
              icon: '🤖',
              color: 'text-orange-600',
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
            <TabsTrigger value="benchmarking">Benchmarking</TabsTrigger>
            <TabsTrigger value="workload">Workload Balance</TabsTrigger>
            <TabsTrigger value="prediction">Prediction Model</TabsTrigger>
          </TabsList>

          {/* Benchmarking Tab */}
          <TabsContent value="benchmarking" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Performance Benchmarking</CardTitle>
                <CardDescription>Compare against team and industry standards</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Team Performance */}
                <div className="p-4 border rounded-lg bg-blue-50">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-semibold">Team Performance</p>
                      <p className="text-sm text-gray-600">vs Industry Average</p>
                    </div>
                    <Badge className="bg-green-600">Above Average</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Team Avg</p>
                      <p className="font-bold text-lg">2.3d</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Industry Avg</p>
                      <p className="font-bold text-lg">2.5d</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Difference</p>
                      <p className="font-bold text-lg text-green-600">-8%</p>
                    </div>
                  </div>
                </div>

                {/* Individual Approvers */}
                <div className="space-y-3">
                  <p className="font-semibold">Individual Performance</p>
                  {[
                    {
                      name: 'John Smith',
                      role: 'Compliance Officer',
                      avg: 2.1,
                      teamAvg: 2.3,
                      industryAvg: 2.5,
                      ranking: 1,
                      score: 92,
                      status: 'exceeding',
                    },
                    {
                      name: 'Mike Johnson',
                      role: 'Admin',
                      avg: 2.2,
                      teamAvg: 2.3,
                      industryAvg: 2.5,
                      ranking: 2,
                      score: 85,
                      status: 'exceeding',
                    },
                    {
                      name: 'Jane Doe',
                      role: 'Compliance Manager',
                      avg: 2.8,
                      teamAvg: 2.3,
                      industryAvg: 2.5,
                      ranking: 3,
                      score: 68,
                      status: 'at_risk',
                    },
                  ].map((approver) => (
                    <div key={approver.name} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-semibold text-sm">{approver.name}</p>
                          <p className="text-xs text-gray-600">{approver.role}</p>
                        </div>
                        <div className="text-right">
                          <Badge
                            className={
                              approver.status === 'exceeding'
                                ? 'bg-green-600 text-xs'
                                : 'bg-red-600 text-xs'
                            }
                          >
                            Rank #{approver.ranking}
                          </Badge>
                          <p className="text-xs text-gray-600 mt-1">Score: {approver.score}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-gray-600">Avg Time</p>
                          <p className="font-bold">{approver.avg}d</p>
                        </div>
                        <div>
                          <p className="text-gray-600">vs Team</p>
                          <p
                            className={`font-bold ${
                              approver.avg < approver.teamAvg
                                ? 'text-green-600'
                                : 'text-red-600'
                            }`}
                          >
                            {(approver.avg - approver.teamAvg).toFixed(1)}d
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600">vs Industry</p>
                          <p
                            className={`font-bold ${
                              approver.avg < approver.industryAvg
                                ? 'text-green-600'
                                : 'text-red-600'
                            }`}
                          >
                            {(approver.avg - approver.industryAvg).toFixed(1)}d
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Recommendations */}
                <div className="p-4 border rounded-lg border-orange-300 bg-orange-50">
                  <p className="font-semibold text-sm mb-2 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Improvement Recommendations
                  </p>
                  <ul className="text-sm space-y-1 text-gray-700">
                    <li>• Focus on improving Jane Doe's approval time</li>
                    <li>• Share best practices from John Smith</li>
                    <li>• Consider additional training for complex reports</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Workload Balance Tab */}
          <TabsContent value="workload" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle>Workload Balancing</CardTitle>
                    <CardDescription>Current queue and capacity status</CardDescription>
                  </div>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                    <Zap className="h-4 w-4 mr-2" />
                    Rebalance Now
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    name: 'John Smith',
                    queue: 3,
                    capacity: 5,
                    utilization: 60,
                    status: 'available',
                  },
                  {
                    name: 'Jane Doe',
                    queue: 8,
                    capacity: 4,
                    utilization: 200,
                    status: 'overloaded',
                  },
                  {
                    name: 'Mike Johnson',
                    queue: 5,
                    capacity: 6,
                    utilization: 83,
                    status: 'busy',
                  },
                ].map((approver) => (
                  <div key={approver.name} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <p className="font-semibold">{approver.name}</p>
                      <Badge
                        className={
                          approver.status === 'available'
                            ? 'bg-green-600'
                            : approver.status === 'overloaded'
                              ? 'bg-red-600'
                              : 'bg-yellow-600'
                        }
                      >
                        {approver.status}
                      </Badge>
                    </div>

                    {/* Queue Bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span>Queue: {approver.queue} pending</span>
                        <span>Capacity: {approver.capacity}/day</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className={
                            approver.utilization > 100
                              ? 'bg-red-600 h-3 rounded-full'
                              : approver.utilization > 80
                                ? 'bg-yellow-600 h-3 rounded-full'
                                : 'bg-green-600 h-3 rounded-full'
                          }
                          style={{ width: `${Math.min(approver.utilization, 100)}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-xs text-gray-600">
                      Utilization: {approver.utilization}%
                    </p>
                  </div>
                ))}

                {/* Forecast */}
                <div className="p-4 border rounded-lg bg-blue-50">
                  <p className="font-semibold text-sm mb-3">7-Day Forecast</p>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span>Peak Day: March 6</span>
                      <span className="font-bold">22 expected approvals</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Capacity Gap: +6</span>
                      <span className="text-red-600 font-bold">Additional staffing needed</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Prediction Model Tab */}
          <TabsContent value="prediction" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval Time Prediction Model</CardTitle>
                <CardDescription>ML-based duration forecasting</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Model Performance */}
                <div className="p-4 border rounded-lg bg-purple-50">
                  <p className="font-semibold text-sm mb-3">Model Performance</p>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-gray-600">Accuracy</p>
                      <p className="font-bold text-lg">87%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">MAPE</p>
                      <p className="font-bold text-lg">12%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">R² Score</p>
                      <p className="font-bold text-lg">0.89</p>
                    </div>
                  </div>
                </div>

                {/* Feature Importance */}
                <div>
                  <p className="font-semibold text-sm mb-3">Key Prediction Factors</p>
                  <div className="space-y-2">
                    {[
                      { name: 'Report Type', importance: 35 },
                      { name: 'Complexity Level', importance: 28 },
                      { name: 'Approver History', importance: 25 },
                      { name: 'Queue Length', importance: 12 },
                    ].map((factor) => (
                      <div key={factor.name}>
                        <div className="flex justify-between text-xs mb-1">
                          <span>{factor.name}</span>
                          <span className="font-bold">{factor.importance}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-purple-600 h-2 rounded-full"
                            style={{ width: `${factor.importance}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Insights */}
                <div className="p-4 border rounded-lg border-green-300 bg-green-50">
                  <p className="font-semibold text-sm mb-2">Key Insights</p>
                  <ul className="text-xs space-y-1 text-gray-700">
                    <li>
                      ✓ Regulatory reports take 15% less time than average
                    </li>
                    <li>
                      ✓ High complexity reports take 40% longer to approve
                    </li>
                    <li>
                      ✓ John Smith is 20% faster on regulatory reports
                    </li>
                  </ul>
                </div>

                {/* Model Status */}
                <div className="p-4 border rounded-lg">
                  <p className="font-semibold text-sm mb-2">Model Status</p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-gray-600">Last Trained</p>
                      <p className="font-bold">2026-02-15</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Training Samples</p>
                      <p className="font-bold">550</p>
                    </div>
                  </div>
                  <Button className="w-full mt-3 bg-blue-600 hover:bg-blue-700" size="sm">
                    Retrain Model
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
