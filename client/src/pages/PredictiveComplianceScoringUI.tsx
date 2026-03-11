'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingDown, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function PredictiveComplianceScoringUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Predictive Compliance Scoring</h1>
        <p className="text-gray-600 mt-2">ML-based risk prediction from historical patterns</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="by-type">By Type</TabsTrigger>
          <TabsTrigger value="by-officer">By Officer</TabsTrigger>
          <TabsTrigger value="by-product">By Product</TabsTrigger>
          <TabsTrigger value="model">Model</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard">
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-5 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Loans Analyzed</p>
                    <p className="text-2xl font-bold">1,650</p>
                    <p className="text-xs text-gray-600">This period</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Avg Risk Score</p>
                    <p className="text-2xl font-bold">19.2</p>
                    <Badge className="bg-green-100 text-green-800 mt-2">
                      <TrendingDown className="h-3 w-3 mr-1" />
                      Improving
                    </Badge>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">At Risk</p>
                    <p className="text-2xl font-bold">145</p>
                    <p className="text-xs text-gray-600">8.8% of total</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Model Accuracy</p>
                    <p className="text-2xl font-bold">91%</p>
                    <p className="text-xs text-gray-600">Validation score</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Last Updated</p>
                    <p className="text-sm font-medium">2 hours ago</p>
                    <p className="text-xs text-gray-600">Auto-refresh enabled</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Risk Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Risk Distribution</CardTitle>
                <CardDescription>Breakdown of loans by risk level</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { level: 'Low Risk', count: 1350, percentage: 81.8, color: 'bg-green-500' },
                  { level: 'Medium Risk', count: 245, percentage: 14.8, color: 'bg-yellow-500' },
                  { level: 'High Risk', count: 45, percentage: 2.7, color: 'bg-orange-500' },
                  { level: 'Critical Risk', count: 10, percentage: 0.6, color: 'bg-red-500' },
                ].map((item) => (
                  <div key={item.level} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <p className="font-medium">{item.level}</p>
                      <p className="text-gray-600">
                        {item.count} loans ({item.percentage}%)
                      </p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`${item.color} h-2 rounded-full`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Top Risk Factors */}
            <Card>
              <CardHeader>
                <CardTitle>Top Risk Factors</CardTitle>
                <CardDescription>Most common compliance risk contributors</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    {
                      factor: 'Pricing Disparity',
                      frequency: 245,
                      impact: 0.28,
                      trend: 'down',
                    },
                    {
                      factor: 'Fair Lending Concerns',
                      frequency: 189,
                      impact: 0.24,
                      trend: 'stable',
                    },
                    {
                      factor: 'High DTI Ratio',
                      frequency: 156,
                      impact: 0.19,
                      trend: 'down',
                    },
                    {
                      factor: 'Low Credit Score',
                      frequency: 134,
                      impact: 0.16,
                      trend: 'up',
                    },
                    {
                      factor: 'Documentation Missing',
                      frequency: 98,
                      impact: 0.13,
                      trend: 'down',
                    },
                  ].map((item) => (
                    <div key={item.factor} className="p-3 border rounded-lg">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium text-sm">{item.factor}</p>
                          <p className="text-xs text-gray-600">{item.frequency} occurrences</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-blue-100 text-blue-800">
                            {(item.impact * 100).toFixed(0)}% impact
                          </Badge>
                          {item.trend === 'down' ? (
                            <TrendingDown className="h-4 w-4 text-green-600" />
                          ) : item.trend === 'up' ? (
                            <TrendingUp className="h-4 w-4 text-red-600" />
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </div>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div
                          className="bg-blue-600 h-1.5 rounded-full"
                          style={{ width: `${item.impact * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Predictions */}
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Risk Predictions</CardTitle>
                <CardDescription>Forecasted high-risk loans in next 30 days</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600">Next Week</p>
                    <p className="text-2xl font-bold">12</p>
                    <p className="text-xs text-gray-600">predicted at-risk loans</p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600">Next Month</p>
                    <p className="text-2xl font-bold">48</p>
                    <p className="text-xs text-gray-600">predicted at-risk loans</p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600">Trend</p>
                    <p className="text-2xl font-bold">
                      <TrendingDown className="h-6 w-6 text-green-600 inline" />
                    </p>
                    <p className="text-xs text-gray-600">decreasing</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* By Loan Type Tab */}
        <TabsContent value="by-type">
          <Card>
            <CardHeader>
              <CardTitle>Risk Profiles by Loan Type</CardTitle>
              <CardDescription>Historical violation rates and predicted risk scores</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  type: 'Purchase',
                  violationRate: 2.3,
                  riskScore: 18,
                  trend: 'improving',
                  loansAnalyzed: 1250,
                },
                {
                  type: 'Refinance',
                  violationRate: 1.8,
                  riskScore: 14,
                  trend: 'stable',
                  loansAnalyzed: 850,
                },
                {
                  type: 'Cash-Out Refi',
                  violationRate: 3.5,
                  riskScore: 28,
                  trend: 'declining',
                  loansAnalyzed: 420,
                },
              ].map((item) => (
                <div key={item.type} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{item.type}</p>
                      <p className="text-sm text-gray-600">{item.loansAnalyzed} loans analyzed</p>
                    </div>
                    <Badge
                      className={
                        item.trend === 'improving'
                          ? 'bg-green-100 text-green-800'
                          : item.trend === 'stable'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-100 text-red-800'
                      }
                    >
                      {item.trend}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Violation Rate</p>
                      <p className="text-lg font-medium">{item.violationRate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Risk Score</p>
                      <p className="text-lg font-medium">{item.riskScore}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Officer Tab */}
        <TabsContent value="by-officer">
          <Card>
            <CardHeader>
              <CardTitle>Risk Profiles by Loan Officer</CardTitle>
              <CardDescription>Officer-specific compliance patterns</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  officer: 'John Smith',
                  violationRate: 1.2,
                  riskScore: 12,
                  trend: 'improving',
                  loansProcessed: 245,
                },
                {
                  officer: 'Sarah Johnson',
                  violationRate: 4.5,
                  riskScore: 35,
                  trend: 'declining',
                  loansProcessed: 180,
                },
                {
                  officer: 'Mike Davis',
                  violationRate: 2.1,
                  riskScore: 18,
                  trend: 'stable',
                  loansProcessed: 210,
                },
              ].map((item) => (
                <div key={item.officer} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{item.officer}</p>
                      <p className="text-sm text-gray-600">{item.loansProcessed} loans processed</p>
                    </div>
                    <Badge
                      className={
                        item.trend === 'improving'
                          ? 'bg-green-100 text-green-800'
                          : item.trend === 'stable'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-100 text-red-800'
                      }
                    >
                      {item.trend}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Violation Rate</p>
                      <p className="text-lg font-medium">{item.violationRate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Risk Score</p>
                      <p className="text-lg font-medium">{item.riskScore}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Product Tab */}
        <TabsContent value="by-product">
          <Card>
            <CardHeader>
              <CardTitle>Risk Profiles by Product</CardTitle>
              <CardDescription>Product-specific compliance patterns</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  product: '30-Year Fixed',
                  violationRate: 2.1,
                  riskScore: 16,
                  trend: 'improving',
                  loansProcessed: 850,
                },
                {
                  product: '15-Year Fixed',
                  violationRate: 1.5,
                  riskScore: 12,
                  trend: 'stable',
                  loansProcessed: 420,
                },
                {
                  product: 'ARM',
                  violationRate: 3.8,
                  riskScore: 32,
                  trend: 'declining',
                  loansProcessed: 180,
                },
              ].map((item) => (
                <div key={item.product} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{item.product}</p>
                      <p className="text-sm text-gray-600">{item.loansProcessed} loans processed</p>
                    </div>
                    <Badge
                      className={
                        item.trend === 'improving'
                          ? 'bg-green-100 text-green-800'
                          : item.trend === 'stable'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-100 text-red-800'
                      }
                    >
                      {item.trend}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Violation Rate</p>
                      <p className="text-lg font-medium">{item.violationRate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Risk Score</p>
                      <p className="text-lg font-medium">{item.riskScore}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Model Tab */}
        <TabsContent value="model">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Model Performance</CardTitle>
                <CardDescription>Current ML model metrics and validation scores</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { metric: 'Accuracy', value: '91%', benchmark: '85%' },
                  { metric: 'Precision', value: '88%', benchmark: '80%' },
                  { metric: 'Recall', value: '85%', benchmark: '80%' },
                  { metric: 'F1 Score', value: '0.86', benchmark: '0.80' },
                  { metric: 'AUC', value: '0.92', benchmark: '0.85' },
                ].map((item) => (
                  <div key={item.metric} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{item.metric}</p>
                      <p className="text-xs text-gray-600">Benchmark: {item.benchmark}</p>
                    </div>
                    <p className="text-lg font-bold">{item.value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Feature Importance</CardTitle>
                <CardDescription>Which factors drive risk predictions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { feature: 'Pricing Disparity', importance: 0.28 },
                  { feature: 'Fair Lending Concerns', importance: 0.24 },
                  { feature: 'DTI Ratio', importance: 0.19 },
                  { feature: 'Credit Score', importance: 0.16 },
                  { feature: 'Loan Officer History', importance: 0.13 },
                ].map((item) => (
                  <div key={item.feature} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <p className="font-medium">{item.feature}</p>
                      <p className="text-gray-600">{(item.importance * 100).toFixed(0)}%</p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-purple-600 h-2 rounded-full"
                        style={{ width: `${item.importance * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Model Training</CardTitle>
                <CardDescription>Retrain the predictive model</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 border rounded-lg">
                  <p className="text-sm font-medium mb-1">Last Training</p>
                  <p className="text-xs text-gray-600">2024-02-28 at 14:30 UTC</p>
                </div>
                <Button className="w-full">Train New Model</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
