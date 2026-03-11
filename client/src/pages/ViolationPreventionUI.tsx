'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, TrendingUp, CheckCircle, Clock, Zap, BarChart3 } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ViolationPreventionUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('alerts');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle className="h-8 w-8 text-orange-600" />
            <h1 className="text-3xl font-bold">Violation Prevention System</h1>
          </div>
          <p className="text-gray-600">Predictive alerts to prevent compliance violations before they occur</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Alerts Generated</p>
                  <p className="text-2xl font-bold">1,245</p>
                </div>
                <Zap className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Prevention Rate</p>
                  <p className="text-2xl font-bold">72%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Violations Prevented</p>
                  <p className="text-2xl font-bold">892</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Cost Savings</p>
                  <p className="text-2xl font-bold">$445K</p>
                </div>
                <BarChart3 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="alerts">Active Alerts</TabsTrigger>
            <TabsTrigger value="patterns">Patterns</TabsTrigger>
            <TabsTrigger value="model">Model Performance</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          {/* Active Alerts Tab */}
          <TabsContent value="alerts" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'alert-001',
                  loanId: 'loan-12345',
                  borrower: 'John Doe',
                  violation: 'TRID Disclosure',
                  probability: 0.85,
                  severity: 'critical',
                  predictedDate: '2026-03-10',
                  action: 'Review and complete TRID disclosure',
                },
                {
                  id: 'alert-002',
                  loanId: 'loan-12346',
                  borrower: 'Jane Smith',
                  violation: 'APR Calculation',
                  probability: 0.62,
                  severity: 'high',
                  predictedDate: '2026-03-12',
                  action: 'Verify APR calculation accuracy',
                },
                {
                  id: 'alert-003',
                  loanId: 'loan-12347',
                  borrower: 'Mike Johnson',
                  violation: 'Fair Lending',
                  probability: 0.45,
                  severity: 'medium',
                  predictedDate: '2026-03-15',
                  action: 'Review fair lending compliance',
                },
              ].map((alert) => (
                <Card key={alert.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{alert.violation}</p>
                        <p className="text-sm text-gray-600">
                          {alert.borrower} • {alert.loanId}
                        </p>
                      </div>
                      <Badge
                        className={
                          alert.severity === 'critical'
                            ? 'bg-red-600'
                            : alert.severity === 'high'
                              ? 'bg-orange-600'
                              : 'bg-yellow-600'
                        }
                      >
                        {alert.severity === 'critical'
                          ? 'Critical'
                          : alert.severity === 'high'
                            ? 'High'
                            : 'Medium'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Probability</p>
                        <p className="font-semibold">{(alert.probability * 100).toFixed(0)}%</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Predicted Date</p>
                        <p className="font-semibold text-sm">{alert.predictedDate}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Time to Act</p>
                        <p className="font-semibold">7 days</p>
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 mb-4">
                      <strong>Recommended Action:</strong> {alert.action}
                    </p>

                    <div className="flex gap-2">
                      <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white">
                        Take Action
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Acknowledge
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Patterns Tab */}
          <TabsContent value="patterns" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Historical Violation Patterns</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    violation: 'TRID Disclosure',
                    frequency: '35%',
                    avgDetectionTime: '5 days',
                    avgRemediationTime: '2 days',
                  },
                  {
                    violation: 'APR Calculation',
                    frequency: '27%',
                    avgDetectionTime: '8 days',
                    avgRemediationTime: '1 day',
                  },
                  {
                    violation: 'Fair Lending',
                    frequency: '22%',
                    avgDetectionTime: '12 days',
                    avgRemediationTime: '5 days',
                  },
                ].map((pattern) => (
                  <div key={pattern.violation} className="border rounded-lg p-4">
                    <p className="font-semibold mb-3">{pattern.violation}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Frequency</p>
                        <p className="font-semibold">{pattern.frequency}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Detection Time</p>
                        <p className="font-semibold text-sm">{pattern.avgDetectionTime}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Remediation</p>
                        <p className="font-semibold text-sm">{pattern.avgRemediationTime}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Model Performance Tab */}
          <TabsContent value="model" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Prediction Model Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { metric: 'Accuracy', value: '92%' },
                    { metric: 'Precision', value: '89%' },
                    { metric: 'Recall', value: '88%' },
                    { metric: 'F1 Score', value: '0.885' },
                  ].map((item) => (
                    <div key={item.metric} className="bg-gray-50 rounded-lg p-4 text-center">
                      <p className="text-sm text-gray-600 mb-2">{item.metric}</p>
                      <p className="text-2xl font-bold">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Performance by Violation Type</p>
                  <div className="space-y-2">
                    {[
                      { type: 'TRID Disclosure', accuracy: '95%' },
                      { type: 'APR Calculation', accuracy: '88%' },
                      { type: 'Fair Lending', accuracy: '82%' },
                    ].map((item) => (
                      <div key={item.type} className="flex items-center justify-between">
                        <span className="text-sm">{item.type}</span>
                        <span className="font-semibold">{item.accuracy}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Alert Trends</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { month: 'January', alerts: 95, prevented: 67, rate: '71%' },
                  { month: 'February', alerts: 105, prevented: 83, rate: '79%' },
                  { month: 'March', alerts: 112, prevented: 94, rate: '84%' },
                ].map((trend) => (
                  <div key={trend.month} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="font-semibold">{trend.month}</p>
                      <Badge className="bg-green-100 text-green-800">{trend.rate}</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Alerts</p>
                        <p className="font-semibold">{trend.alerts}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Prevented</p>
                        <p className="font-semibold text-green-600">{trend.prevented}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
