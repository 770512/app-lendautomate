'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  TrendingUp,
  TrendingDown,
  Award,
  AlertCircle,
  CheckCircle,
  User,
  BarChart3,
  Download,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function OfficerPerformanceDashboardUI() {
  const helpTemplate = useHelpTemplate('admin');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Officer Performance Dashboard</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          </div>
          <p className="text-gray-600">Track individual officer compliance metrics and performance</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="metrics">Metrics</TabsTrigger>
            <TabsTrigger value="training">Training</TabsTrigger>
            <TabsTrigger value="comparison">Comparison</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  name: 'Jane Doe',
                  role: 'Senior Compliance Officer',
                  score: 96,
                  trend: 'up',
                  violations: 5,
                  loans: 203,
                },
                {
                  name: 'John Smith',
                  role: 'Compliance Officer',
                  score: 92,
                  trend: 'up',
                  violations: 8,
                  loans: 156,
                },
                {
                  name: 'Mike Johnson',
                  role: 'Compliance Officer',
                  score: 82,
                  trend: 'down',
                  violations: 12,
                  loans: 98,
                },
              ].map((officer) => (
                <Card key={officer.name} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold">{officer.name}</p>
                        <p className="text-xs text-gray-600">{officer.role}</p>
                      </div>
                      {officer.trend === 'up' ? (
                        <TrendingUp className="h-5 w-5 text-green-600" />
                      ) : (
                        <TrendingDown className="h-5 w-5 text-red-600" />
                      )}
                    </div>

                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold">Performance Score</span>
                        <span className="text-lg font-bold">{officer.score}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${officer.score >= 90 ? 'bg-green-600' : officer.score >= 85 ? 'bg-yellow-600' : 'bg-red-600'}`}
                          style={{ width: `${officer.score}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Violations</p>
                        <p className="text-lg font-bold">{officer.violations}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Loans</p>
                        <p className="text-lg font-bold">{officer.loans}</p>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Team Performance Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { metric: 'Average Performance Score', value: '90', target: '85' },
                  { metric: 'Average Violation Rate', value: '8.3%', target: '10%' },
                  { metric: 'Average Remediation Time', value: '13 days', target: '15 days' },
                  { metric: 'Training Completion Rate', value: '91%', target: '90%' },
                ].map((item) => (
                  <div key={item.metric} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-semibold text-sm">{item.metric}</p>
                      <p className="text-xs text-gray-600">Target: {item.target}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">{item.value}</p>
                      <CheckCircle className="h-4 w-4 text-green-600 ml-auto" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Metrics Tab */}
          <TabsContent value="metrics" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Individual Officer Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    {
                      name: 'Jane Doe',
                      metrics: [
                        { label: 'Loans Processed', value: 203 },
                        { label: 'Violation Rate', value: '2.5%' },
                        { label: 'Avg Remediation', value: '8 days' },
                        { label: 'Training Score', value: '100%' },
                      ],
                    },
                    {
                      name: 'John Smith',
                      metrics: [
                        { label: 'Loans Processed', value: 156 },
                        { label: 'Violation Rate', value: '5.1%' },
                        { label: 'Avg Remediation', value: '12 days' },
                        { label: 'Training Score', value: '95%' },
                      ],
                    },
                  ].map((officer) => (
                    <div key={officer.name} className="border rounded-lg p-4">
                      <p className="font-semibold mb-3">{officer.name}</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {officer.metrics.map((metric) => (
                          <div key={metric.label} className="bg-gray-50 rounded p-2 text-center">
                            <p className="text-xs text-gray-600 mb-1">{metric.label}</p>
                            <p className="font-semibold">{metric.value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Training Tab */}
          <TabsContent value="training" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Training & Certifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    officer: 'Jane Doe',
                    trainings: [
                      { name: 'TRID Certification', status: 'completed', expiry: 'Mar 2027' },
                      { name: 'Fair Lending', status: 'completed', expiry: 'Sep 2026' },
                      { name: 'AML Training', status: 'completed', expiry: 'Dec 2026' },
                    ],
                  },
                  {
                    officer: 'John Smith',
                    trainings: [
                      { name: 'TRID Certification', status: 'completed', expiry: 'Mar 2027' },
                      { name: 'Fair Lending', status: 'in_progress', expiry: 'Apr 2026' },
                      { name: 'AML Training', status: 'completed', expiry: 'Dec 2026' },
                    ],
                  },
                ].map((officer) => (
                  <div key={officer.officer} className="border rounded-lg p-4">
                    <p className="font-semibold mb-3">{officer.officer}</p>
                    <div className="space-y-2">
                      {officer.trainings.map((training) => (
                        <div key={training.name} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div>
                            <p className="text-sm font-semibold">{training.name}</p>
                            <p className="text-xs text-gray-600">Expires: {training.expiry}</p>
                          </div>
                          <Badge className={training.status === 'completed' ? 'bg-green-600' : 'bg-yellow-600'}>
                            {training.status === 'completed' ? 'Complete' : 'In Progress'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Comparison Tab */}
          <TabsContent value="comparison" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Team Comparison</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left p-2 font-semibold">Officer</th>
                        <th className="text-center p-2 font-semibold">Score</th>
                        <th className="text-center p-2 font-semibold">Violations</th>
                        <th className="text-center p-2 font-semibold">Loans</th>
                        <th className="text-center p-2 font-semibold">Training</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { name: 'Jane Doe', score: 96, violations: 5, loans: 203, training: '100%' },
                        { name: 'John Smith', score: 92, violations: 8, loans: 156, training: '95%' },
                        { name: 'Mike Johnson', score: 82, violations: 12, loans: 98, training: '78%' },
                      ].map((officer) => (
                        <tr key={officer.name} className="border-t">
                          <td className="p-2 font-semibold">{officer.name}</td>
                          <td className="text-center p-2">
                            <Badge className={officer.score >= 90 ? 'bg-green-600' : 'bg-yellow-600'}>
                              {officer.score}
                            </Badge>
                          </td>
                          <td className="text-center p-2">{officer.violations}</td>
                          <td className="text-center p-2">{officer.loans}</td>
                          <td className="text-center p-2">{officer.training}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
