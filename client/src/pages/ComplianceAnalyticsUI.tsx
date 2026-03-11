'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, AlertTriangle, BarChart3, Download } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceAnalyticsUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Analytics Engine</h1>
        <p className="text-gray-600 mt-2">Predictive analytics and risk forecasting for proactive compliance</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">96.4%</p>
              <p className="text-sm text-gray-600">Overall Compliance</p>
              <p className="text-xs text-green-600 mt-1">↑ 4.3% improvement</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">4</p>
              <p className="text-sm text-gray-600">Violations This Month</p>
              <p className="text-xs text-green-600 mt-1">↓ 50% vs last month</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">3</p>
              <p className="text-sm text-gray-600">Anomalies Detected</p>
              <p className="text-xs text-orange-600 mt-1">Requires review</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">97.1%</p>
              <p className="text-sm text-gray-600">30-Day Forecast</p>
              <p className="text-xs text-blue-600 mt-1">Confidence: 87%</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="forecasts">Forecasts</TabsTrigger>
          <TabsTrigger value="anomalies">Anomalies</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="models">Models</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Trend (90 Days)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
                  <p className="text-gray-600">Trend chart: 92.1% → 96.4% (↑ 4.3%)</p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Top Officers</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { name: 'John Smith', score: 94.5 },
                    { name: 'Lisa Chen', score: 93.2 },
                    { name: 'Robert Brown', score: 92.8 },
                  ].map((officer) => (
                    <div key={officer.name} className="flex items-center justify-between p-2 border rounded">
                      <p className="text-sm">{officer.name}</p>
                      <p className="text-sm font-bold">{officer.score}%</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Risk Factors</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { factor: 'Loan Amount Variation', impact: 0.28 },
                    { factor: 'Officer Experience', impact: 0.22 },
                    { factor: 'Product Complexity', impact: 0.18 },
                  ].map((item) => (
                    <div key={item.factor} className="flex items-center justify-between p-2 border rounded">
                      <p className="text-sm">{item.factor}</p>
                      <p className="text-sm font-bold">{(item.impact * 100).toFixed(0)}%</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Forecasts Tab */}
        <TabsContent value="forecasts">
          <Card>
            <CardHeader>
              <CardTitle>Risk Forecasts</CardTitle>
              <CardDescription>Predicted compliance violations for upcoming loans</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  loanId: 'LOAN-001',
                  riskScore: 78,
                  riskLevel: 'high',
                  violations: ['Pricing Disparity', 'Disclosure Error'],
                  confidence: 0.87,
                },
                {
                  loanId: 'LOAN-002',
                  riskScore: 45,
                  riskLevel: 'medium',
                  violations: ['Documentation Incomplete'],
                  confidence: 0.72,
                },
                {
                  loanId: 'LOAN-003',
                  riskScore: 22,
                  riskLevel: 'low',
                  violations: [],
                  confidence: 0.91,
                },
              ].map((forecast) => (
                <div key={forecast.loanId} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium">{forecast.loanId}</p>
                      <p className="text-sm text-gray-600">Risk Score: {forecast.riskScore}</p>
                    </div>
                    <Badge
                      className={
                        forecast.riskLevel === 'high'
                          ? 'bg-red-100 text-red-800'
                          : forecast.riskLevel === 'medium'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-green-100 text-green-800'
                      }
                    >
                      {forecast.riskLevel}
                    </Badge>
                  </div>
                  {forecast.violations.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs text-gray-600 mb-1">Predicted violations:</p>
                      <div className="flex gap-1 flex-wrap">
                        {forecast.violations.map((v) => (
                          <Badge key={v} className="bg-gray-100 text-gray-800 text-xs">
                            {v}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-gray-600">Confidence: {(forecast.confidence * 100).toFixed(0)}%</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Anomalies Tab */}
        <TabsContent value="anomalies">
          <Card>
            <CardHeader>
              <CardTitle>Detected Anomalies</CardTitle>
              <CardDescription>Unusual patterns that may indicate compliance risks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'anomaly-001',
                  type: 'Unusual Pricing Pattern',
                  severity: 'high',
                  description: 'Officer John Smith showing 15% higher pricing variance',
                  loans: 8,
                  status: 'investigating',
                },
                {
                  id: 'anomaly-002',
                  type: 'Disclosure Error Spike',
                  severity: 'medium',
                  description: 'Missing TRID disclosures increased 40% this week',
                  loans: 12,
                  status: 'investigating',
                },
                {
                  id: 'anomaly-003',
                  type: 'Fair Lending Concern',
                  severity: 'critical',
                  description: 'Approval rate disparity detected for protected class',
                  loans: 45,
                  status: 'escalated',
                },
              ].map((anomaly) => (
                <div
                  key={anomaly.id}
                  className={`p-4 border rounded-lg ${anomaly.severity === 'critical' ? 'border-red-200 bg-red-50' : ''}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <AlertTriangle className="h-4 w-4 text-orange-600" />
                        <p className="font-medium">{anomaly.type}</p>
                      </div>
                      <p className="text-sm text-gray-600">{anomaly.description}</p>
                      <p className="text-xs text-gray-600 mt-1">{anomaly.loans} affected loans</p>
                    </div>
                    <Badge
                      className={
                        anomaly.severity === 'critical'
                          ? 'bg-red-100 text-red-800'
                          : anomaly.severity === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {anomaly.severity}
                    </Badge>
                  </div>
                  <Button size="sm" variant="outline" className="w-full">
                    Investigate
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Trends Tab */}
        <TabsContent value="trends">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Metrics Trend</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { metric: 'Overall Compliance', current: 96.4, previous: 95.8, change: 0.6 },
                  { metric: 'Violation Rate', current: 2.1, previous: 2.8, change: -0.7 },
                  { metric: 'Remediation Rate', current: 80.8, previous: 78.2, change: 2.6 },
                  { metric: 'Training Completion', current: 87.3, previous: 84.5, change: 2.8 },
                ].map((item) => (
                  <div key={item.metric} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium">{item.metric}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold">{item.current}%</p>
                        <Badge className={item.change >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {item.change >= 0 ? '↑' : '↓'} {Math.abs(item.change).toFixed(1)}%
                        </Badge>
                      </div>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${item.current}%` }}></div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>30-Day Forecast</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { scenario: 'Best Case', compliance: 98.2, probability: 0.25 },
                  { scenario: 'Expected Case', compliance: 97.1, probability: 0.5 },
                  { scenario: 'Worst Case', compliance: 95.5, probability: 0.25 },
                ].map((item) => (
                  <div key={item.scenario} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium">{item.scenario}</p>
                      <p className="text-sm font-bold">{item.compliance}%</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${item.probability * 100}%` }}></div>
                      </div>
                      <p className="text-xs text-gray-600 w-12">{(item.probability * 100).toFixed(0)}%</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Models Tab */}
        <TabsContent value="models">
          <Card>
            <CardHeader>
              <CardTitle>Predictive Models</CardTitle>
              <CardDescription>Performance metrics for compliance prediction models</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'Fair Lending Risk Model',
                  accuracy: 0.92,
                  precision: 0.88,
                  recall: 0.85,
                  predictions: 245,
                },
                {
                  name: 'Disclosure Error Model',
                  accuracy: 0.95,
                  precision: 0.93,
                  recall: 0.91,
                  predictions: 312,
                },
                {
                  name: 'Pricing Disparity Model',
                  accuracy: 0.89,
                  precision: 0.85,
                  recall: 0.82,
                  predictions: 198,
                },
              ].map((model) => (
                <div key={model.name} className="p-4 border rounded-lg">
                  <p className="font-medium text-sm mb-3">{model.name}</p>
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <p className="text-gray-600">Accuracy</p>
                      <p className="font-bold">{(model.accuracy * 100).toFixed(1)}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Precision</p>
                      <p className="font-bold">{(model.precision * 100).toFixed(1)}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Recall</p>
                      <p className="font-bold">{(model.recall * 100).toFixed(1)}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Predictions</p>
                      <p className="font-bold">{model.predictions}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex gap-2">
        <Button className="gap-2 flex-1">
          <Download className="h-4 w-4" />
          Export Report
        </Button>
        <Button variant="outline" className="flex-1">
          Schedule Report
        </Button>
      </div>
    </div>
  );
}
