'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle,
  BarChart3,
  Map,
  Users,
  Package,
  Download,
  RefreshCw,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceMetricsDashboardUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedViolation, setSelectedViolation] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Compliance Metrics Dashboard</h1>
            <p className="text-gray-600">Real-time compliance KPIs with drill-down analysis</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
          {[
            {
              label: 'Compliance Score',
              value: '92.5%',
              trend: 'up',
              change: '+2.3%',
              target: '95%',
              status: 'on-track',
            },
            {
              label: 'Total Loans',
              value: '1,248',
              trend: 'up',
              change: '+45',
              status: 'active',
            },
            {
              label: 'Violations',
              value: '23',
              trend: 'down',
              change: '-8',
              target: '10',
              status: 'warning',
            },
            {
              label: 'Avg Remediation',
              value: '2.5d',
              trend: 'down',
              change: '-0.3d',
              target: '2d',
              status: 'on-track',
            },
            {
              label: 'Trained Staff',
              value: '89%',
              trend: 'up',
              change: '+3%',
              target: '100%',
              status: 'on-track',
            },
            {
              label: 'Fair Lending',
              value: '94',
              trend: 'stable',
              status: 'excellent',
            },
          ].map((metric, idx) => (
            <Card key={idx} className="hover:shadow-md transition">
              <CardContent className="pt-6">
                <p className="text-xs text-gray-600 mb-1">{metric.label}</p>
                <p className="text-2xl font-bold mb-2">{metric.value}</p>
                <div className="flex items-center gap-1">
                  {metric.trend === 'up' && (
                    <TrendingUp className="h-3 w-3 text-green-600" />
                  )}
                  {metric.trend === 'down' && (
                    <TrendingDown className="h-3 w-3 text-green-600" />
                  )}
                  <span className="text-xs font-semibold text-green-600">
                    {metric.change}
                  </span>
                  <Badge
                    variant="outline"
                    className="ml-auto text-xs"
                  >
                    {metric.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="violations">Violations</TabsTrigger>
            <TabsTrigger value="officers">Officers</TabsTrigger>
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="geography">Geography</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Violations by Category */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Violations by Category</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    {
                      category: 'TRID Disclosure',
                      count: 8,
                      percentage: 35,
                      severity: 'high',
                    },
                    {
                      category: 'Fair Lending',
                      count: 5,
                      percentage: 22,
                      severity: 'high',
                    },
                    {
                      category: 'Documentation',
                      count: 6,
                      percentage: 26,
                      severity: 'medium',
                    },
                    {
                      category: 'Compliance',
                      count: 4,
                      percentage: 17,
                      severity: 'medium',
                    },
                  ].map((item) => (
                    <button
                      key={item.category}
                      onClick={() => setSelectedViolation(item.category)}
                      className="w-full text-left p-3 border rounded-lg hover:bg-gray-50 transition"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-semibold text-sm">{item.category}</p>
                          <p className="text-xs text-gray-600">{item.count} violations</p>
                        </div>
                        <Badge
                          className={
                            item.severity === 'high'
                              ? 'bg-red-600'
                              : 'bg-yellow-600'
                          }
                        >
                          {item.severity}
                        </Badge>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{item.percentage}%</p>
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Compliance Alerts */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Alerts</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    {
                      severity: 'high',
                      message: 'CFPB Report due in 2 days',
                    },
                    {
                      severity: 'high',
                      message: 'Officer M. Johnson: 8 violations',
                    },
                    {
                      severity: 'medium',
                      message: '5 pending remediations',
                    },
                    {
                      severity: 'low',
                      message: '3 trainings expiring',
                    },
                  ].map((alert, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg text-sm flex gap-2 ${
                        alert.severity === 'high'
                          ? 'bg-red-50'
                          : alert.severity === 'medium'
                            ? 'bg-yellow-50'
                            : 'bg-blue-50'
                      }`}
                    >
                      <AlertCircle
                        className={`h-4 w-4 flex-shrink-0 mt-0.5 ${
                          alert.severity === 'high'
                            ? 'text-red-600'
                            : alert.severity === 'medium'
                              ? 'text-yellow-600'
                              : 'text-blue-600'
                        }`}
                      />
                      <span>{alert.message}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Compliance Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Compliance Trend (Last 30 Days)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { date: 'Mar 3', score: 92.5, violations: 23 },
                    { date: 'Feb 24', score: 90.2, violations: 31 },
                    { date: 'Feb 17', score: 88.7, violations: 38 },
                    { date: 'Feb 10', score: 87.3, violations: 45 },
                  ].map((item) => (
                    <div key={item.date} className="flex items-center justify-between">
                      <span className="text-sm font-semibold w-16">{item.date}</span>
                      <div className="flex-1 mx-4">
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <div className="bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-green-600 h-2 rounded-full"
                                style={{ width: `${item.score}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-semibold w-16 text-right">
                        {item.score}%
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Violations Tab */}
          <TabsContent value="violations" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Violation Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    loanId: 'LOAN-001',
                    borrower: 'John Doe',
                    violation: 'Late Loan Estimate',
                    severity: 'high',
                    status: 'remediated',
                    officer: 'Michael Johnson',
                  },
                  {
                    loanId: 'LOAN-002',
                    borrower: 'Jane Smith',
                    violation: 'Incorrect APR',
                    severity: 'high',
                    status: 'remediated',
                    officer: 'Robert Brown',
                  },
                  {
                    loanId: 'LOAN-003',
                    borrower: 'Michael Chen',
                    violation: 'Missing Finance Charges',
                    severity: 'high',
                    status: 'pending',
                    officer: 'Michael Johnson',
                  },
                ].map((item) => (
                  <button
                    key={item.loanId}
                    onClick={() => setSelectedViolation(item.loanId)}
                    className="w-full text-left p-4 border rounded-lg hover:bg-gray-50 transition"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-semibold">{item.loanId}</p>
                        <p className="text-sm text-gray-600 mb-1">{item.borrower}</p>
                        <p className="text-sm">{item.violation}</p>
                      </div>
                      <div className="flex gap-2">
                        <Badge
                          className={
                            item.severity === 'high'
                              ? 'bg-red-600'
                              : 'bg-yellow-600'
                          }
                        >
                          {item.severity}
                        </Badge>
                        <Badge
                          className={
                            item.status === 'remediated'
                              ? 'bg-green-600'
                              : 'bg-orange-600'
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Officers Tab */}
          <TabsContent value="officers" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Officer Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { name: 'John Smith', violations: 3, score: 94, status: 'excellent' },
                  { name: 'Jane Doe', violations: 2, score: 96, status: 'excellent' },
                  { name: 'Michael Johnson', violations: 8, score: 82, status: 'needs-improvement' },
                  { name: 'Sarah Williams', violations: 5, score: 88, status: 'good' },
                ].map((officer) => (
                  <div key={officer.name} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{officer.name}</p>
                        <p className="text-sm text-gray-600">{officer.violations} violations</p>
                      </div>
                      <Badge
                        className={
                          officer.status === 'excellent'
                            ? 'bg-green-600'
                            : officer.status === 'good'
                              ? 'bg-blue-600'
                              : 'bg-red-600'
                        }
                      >
                        {officer.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${officer.score}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold">{officer.score}%</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Products Tab */}
          <TabsContent value="products" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Violations by Product</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { product: 'Conventional Fixed', violations: 5, rate: 98.2, loans: 456 },
                  { product: 'FHA Loans', violations: 8, rate: 96.1, loans: 289 },
                  { product: 'VA Loans', violations: 3, rate: 98.9, loans: 178 },
                  { product: 'Portfolio Loans', violations: 7, rate: 95.3, loans: 325 },
                ].map((product) => (
                  <div key={product.product} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{product.product}</p>
                        <p className="text-sm text-gray-600">{product.loans} loans</p>
                      </div>
                      <Badge variant="outline">{product.violations} violations</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-600 h-2 rounded-full"
                          style={{ width: `${product.rate}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold">{product.rate}%</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Geography Tab */}
          <TabsContent value="geography" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Violations by State</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { state: 'California', violations: 6, rate: 94.2, loans: 312 },
                  { state: 'Texas', violations: 5, rate: 95.1, loans: 287 },
                  { state: 'Florida', violations: 4, rate: 96.3, loans: 198 },
                  { state: 'New York', violations: 3, rate: 97.1, loans: 156 },
                  { state: 'Illinois', violations: 5, rate: 93.8, loans: 295 },
                ].map((state) => (
                  <div key={state.state} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{state.state}</p>
                        <p className="text-sm text-gray-600">{state.loans} loans</p>
                      </div>
                      <Badge variant="outline">{state.violations} violations</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-600 h-2 rounded-full"
                          style={{ width: `${state.rate}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold">{state.rate}%</span>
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
