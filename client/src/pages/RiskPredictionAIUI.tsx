'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  TrendingUp,
  AlertTriangle,
  BarChart3,
  Brain,
  Target,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function RiskPredictionAIUI() {
  const helpTemplate = useHelpTemplate('admin');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Brain className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Compliance Risk Prediction AI</h1>
          </div>
          <p className="text-gray-600">
            ML-based risk scoring for loans before approval
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="high-risk">High-Risk Loans</TabsTrigger>
            <TabsTrigger value="model">Model Performance</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Avg Risk Score</p>
                      <p className="text-2xl font-bold">42</p>
                    </div>
                    <BarChart3 className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Low Risk</p>
                      <p className="text-2xl font-bold">145</p>
                    </div>
                    <CheckCircle className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Medium Risk</p>
                      <p className="text-2xl font-bold">78</p>
                    </div>
                    <AlertCircle className="h-8 w-8 text-yellow-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">High Risk</p>
                      <p className="text-2xl font-bold">27</p>
                    </div>
                    <AlertTriangle className="h-8 w-8 text-red-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Risk Distribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    { level: 'Low Risk', count: 145, percentage: 58, color: 'bg-green-600' },
                    { level: 'Medium Risk', count: 78, percentage: 31, color: 'bg-yellow-600' },
                    { level: 'High Risk', count: 27, percentage: 11, color: 'bg-red-600' },
                  ].map((item) => (
                    <div key={item.level}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold">{item.level}</span>
                        <span className="text-sm text-gray-600">
                          {item.count} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`${item.color} h-2 rounded-full`}
                          style={{ width: `${item.percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Risk Factors</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { factor: 'Debt-to-Income Ratio', impact: 0.28, rank: 1 },
                  { factor: 'Credit Score', impact: 0.25, rank: 2 },
                  { factor: 'Loan-to-Value', impact: 0.22, rank: 3 },
                  { factor: 'Property Condition', impact: 0.15, rank: 4 },
                  { factor: 'Employment History', impact: 0.1, rank: 5 },
                ].map((item) => (
                  <div key={item.factor} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-gray-600">#{item.rank}</span>
                      <span className="text-sm font-semibold">{item.factor}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${item.impact * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-gray-600 w-10 text-right">
                        {Math.round(item.impact * 100)}%
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* High-Risk Loans Tab */}
          <TabsContent value="high-risk" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>High-Risk Loans</CardTitle>
                <CardDescription>27 loans requiring manual review</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    loan: 'LOAN-2024-001',
                    borrower: 'John Smith',
                    score: 82,
                    risks: ['Fair Lending', 'Documentation'],
                    action: 'Manual Review',
                  },
                  {
                    loan: 'LOAN-2024-002',
                    borrower: 'Jane Doe',
                    score: 75,
                    risks: ['Disclosure Error', 'DTI'],
                    action: 'Enhanced Review',
                  },
                  {
                    loan: 'LOAN-2024-003',
                    borrower: 'Michael Johnson',
                    score: 71,
                    risks: ['Property Condition', 'Credit'],
                    action: 'Standard Review',
                  },
                ].map((loan) => (
                  <div key={loan.loan} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{loan.loan}</p>
                        <p className="text-sm text-gray-600">{loan.borrower}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-red-600">{loan.score}</p>
                        <p className="text-xs text-gray-600">Risk Score</p>
                      </div>
                    </div>

                    <div className="mb-3">
                      <p className="text-sm font-semibold mb-2">Risk Factors:</p>
                      <div className="flex flex-wrap gap-2">
                        {loan.risks.map((risk) => (
                          <Badge key={risk} className="bg-red-600">
                            {risk}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <Target className="h-4 w-4 mr-2" />
                        {loan.action}
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        View Details
                      </Button>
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
                <CardTitle>ML Model Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { metric: 'Accuracy', value: '87%' },
                    { metric: 'Precision', value: '85%' },
                    { metric: 'Recall', value: '82%' },
                    { metric: 'F1 Score', value: '83%' },
                    { metric: 'AUC', value: '91%' },
                  ].map((item) => (
                    <div key={item.metric} className="border rounded-lg p-4 text-center">
                      <p className="text-sm text-gray-600 mb-2">{item.metric}</p>
                      <p className="text-2xl font-bold">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Violation Prediction Accuracy</p>
                  <div className="space-y-2">
                    {[
                      { type: 'Disclosure Errors', predicted: 145, actual: 152, accuracy: 0.95 },
                      { type: 'Fair Lending', predicted: 78, actual: 82, accuracy: 0.95 },
                      { type: 'Documentation', predicted: 56, actual: 61, accuracy: 0.92 },
                      { type: 'Usury', predicted: 23, actual: 25, accuracy: 0.92 },
                    ].map((item) => (
                      <div key={item.type} className="flex items-center justify-between">
                        <span className="text-sm">{item.type}</span>
                        <div className="flex items-center gap-3">
                          <div className="w-32 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-green-600 h-2 rounded-full"
                              style={{ width: `${item.accuracy * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-semibold w-12 text-right">
                            {Math.round(item.accuracy * 100)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Training Data</p>
                      <p className="text-lg font-bold">5,000 loans</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Last Training</p>
                      <p className="text-lg font-bold">30 days ago</p>
                    </div>
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  <Clock className="h-4 w-4 mr-2" />
                  Retrain Model
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Risk Score Trends</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    { date: 'Mar 1', score: 41, highRisk: 25, violations: 3 },
                    { date: 'Mar 2', score: 42, highRisk: 26, violations: 2 },
                    { date: 'Mar 3', score: 42, highRisk: 27, violations: 1 },
                  ].map((item) => (
                    <div key={item.date} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-semibold">{item.date}</p>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Avg Risk Score</p>
                            <p className="text-lg font-bold">{item.score}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">High Risk</p>
                            <p className="text-lg font-bold text-red-600">{item.highRisk}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Violations</p>
                            <p className="text-lg font-bold">{item.violations}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-2">Trend Direction</p>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-yellow-600" />
                    <span className="text-sm">Stable (+2.4% change)</span>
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
