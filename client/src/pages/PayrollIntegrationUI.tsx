'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DollarSign, TrendingUp, Users, FileText, CheckCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function PayrollIntegrationUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('schedule');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <DollarSign className="h-8 w-8 text-green-600" />
              <h1 className="text-3xl font-bold">Payroll Integration</h1>
            </div>
            <Button className="bg-green-600 hover:bg-green-700 text-white">
              <CheckCircle className="h-4 w-4 mr-2" />
              Verify Connection
            </Button>
          </div>
          <p className="text-gray-600">Automatic bonus processing and tax reporting</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Bonuses Issued</p>
                  <p className="text-2xl font-bold">$445K</p>
                </div>
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Pending Bonuses</p>
                  <p className="text-2xl font-bold">12</p>
                </div>
                <TrendingUp className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Officers</p>
                  <p className="text-2xl font-bold">12</p>
                </div>
                <Users className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">System Status</p>
                  <p className="text-2xl font-bold">Connected</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="schedule">Schedule</TabsTrigger>
            <TabsTrigger value="bonuses">Bonus Details</TabsTrigger>
            <TabsTrigger value="tax">Tax Reporting</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Schedule Tab */}
          <TabsContent value="schedule" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'payroll-001',
                  period: 'March 2026',
                  bonusCalcDate: '2026-04-02',
                  paymentDate: '2026-04-15',
                  status: 'pending',
                  totalBonus: 45000,
                  officerCount: 12,
                },
                {
                  id: 'payroll-002',
                  period: 'February 2026',
                  bonusCalcDate: '2026-03-02',
                  paymentDate: '2026-03-15',
                  status: 'completed',
                  totalBonus: 38500,
                  officerCount: 12,
                },
                {
                  id: 'payroll-003',
                  period: 'January 2026',
                  bonusCalcDate: '2026-02-02',
                  paymentDate: '2026-02-15',
                  status: 'completed',
                  totalBonus: 42000,
                  officerCount: 12,
                },
              ].map((payroll) => (
                <Card key={payroll.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{payroll.period}</p>
                        <p className="text-sm text-gray-600">{payroll.officerCount} officers</p>
                      </div>
                      <Badge className={payroll.status === 'completed' ? 'bg-green-600' : 'bg-yellow-600'}>
                        {payroll.status === 'completed' ? 'Completed' : 'Pending'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Calc Date</p>
                        <p className="font-semibold text-sm">{payroll.bonusCalcDate}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Payment Date</p>
                        <p className="font-semibold text-sm">{payroll.paymentDate}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Total Bonus</p>
                        <p className="font-semibold text-sm text-green-600">${(payroll.totalBonus / 1000).toFixed(0)}K</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white" size="sm">
                        Submit to Payroll
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Details
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Bonus Details Tab */}
          <TabsContent value="bonuses" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Officer Bonus Breakdown - March 2026</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'Jane Doe',
                    score: 94,
                    violations: 15,
                    training: 100,
                    baseBonus: 1000,
                    scoreBonus: 940,
                    violationBonus: 750,
                    trainingBonus: 100,
                    totalBonus: 2790,
                  },
                  {
                    name: 'John Smith',
                    score: 88,
                    violations: 12,
                    training: 95,
                    baseBonus: 1000,
                    scoreBonus: 880,
                    violationBonus: 600,
                    trainingBonus: 95,
                    totalBonus: 2575,
                  },
                ].map((officer) => (
                  <div key={officer.name} className="border rounded-lg p-4">
                    <p className="font-semibold mb-3">{officer.name}</p>

                    <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Compliance Score</p>
                        <p className="font-semibold">{officer.score}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Violations Reduced</p>
                        <p className="font-semibold">{officer.violations}</p>
                      </div>
                    </div>

                    <div className="border-t pt-2 mb-2">
                      <p className="text-xs font-semibold text-gray-600 mb-2">Bonus Breakdown</p>
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span>Base Bonus:</span>
                          <span>${officer.baseBonus}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Score Bonus:</span>
                          <span>${officer.scoreBonus}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Violation Bonus:</span>
                          <span>${officer.violationBonus}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Training Bonus:</span>
                          <span>${officer.trainingBonus}</span>
                        </div>
                      </div>
                    </div>

                    <div className="border-t pt-2">
                      <div className="flex justify-between font-semibold">
                        <span>Total Bonus:</span>
                        <span className="text-green-600">${officer.totalBonus}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tax Reporting Tab */}
          <TabsContent value="tax" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Tax Reporting - 2026</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Bonuses', value: '$445,000' },
                    { label: 'Federal Tax', value: '$66,750' },
                    { label: 'State Tax', value: '$26,700' },
                    { label: 'Net Paid', value: '$378,250' },
                  ].map((item) => (
                    <div key={item.label} className="bg-gray-50 rounded-lg p-4 text-center">
                      <p className="text-sm text-gray-600 mb-1">{item.label}</p>
                      <p className="text-xl font-bold">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">W2 Report Generation</p>
                  <div className="space-y-2">
                    {[
                      { year: 2026, status: 'pending', action: 'Generate' },
                      { year: 2025, status: 'completed', action: 'Download' },
                    ].map((report) => (
                      <div key={report.year} className="flex items-center justify-between border rounded p-3">
                        <div>
                          <p className="font-semibold">W2 Report - {report.year}</p>
                          <p className="text-sm text-gray-600">
                            {report.status === 'completed' ? 'Generated' : 'Ready to generate'}
                          </p>
                        </div>
                        <Button size="sm" variant={report.status === 'completed' ? 'outline' : 'default'}>
                          {report.action}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Bonus Payment History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    period: 'March 2026',
                    bonusAmount: 2790,
                    taxWithheld: 418.5,
                    netAmount: 1990.665,
                    paymentDate: '2026-04-15',
                    status: 'pending',
                  },
                  {
                    period: 'February 2026',
                    bonusAmount: 2450,
                    taxWithheld: 367.5,
                    netAmount: 1632.5,
                    paymentDate: '2026-03-15',
                    status: 'completed',
                  },
                  {
                    period: 'January 2026',
                    bonusAmount: 2890,
                    taxWithheld: 433.5,
                    netAmount: 1926.5,
                    paymentDate: '2026-02-15',
                    status: 'completed',
                  },
                ].map((payment) => (
                  <div key={payment.period} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="font-semibold">{payment.period}</p>
                      <Badge className={payment.status === 'completed' ? 'bg-green-600' : 'bg-yellow-600'}>
                        {payment.status === 'completed' ? 'Paid' : 'Pending'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Gross</p>
                        <p className="font-semibold">${payment.bonusAmount}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Tax</p>
                        <p className="font-semibold">${payment.taxWithheld}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Net</p>
                        <p className="font-semibold text-green-600">${payment.netAmount.toFixed(2)}</p>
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
