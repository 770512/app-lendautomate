'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, TrendingUp } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceEscalationUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('pending');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Escalation Management</h1>
        <p className="text-gray-600 mt-2">Intelligent routing of violations based on severity and expertise</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">12</p>
              <p className="text-sm text-gray-600">Pending Escalations</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-red-600">3</p>
              <p className="text-sm text-gray-600">Overdue</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">18h</p>
              <p className="text-sm text-gray-600">Avg Resolution Time</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">91.7%</p>
              <p className="text-sm text-gray-600">Resolution Rate</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="rules">Rules</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* Pending Escalations */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Escalations</CardTitle>
              <CardDescription>Violations awaiting action or next-level escalation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'esc-002',
                  loanId: 'LOAN-002',
                  violationType: 'Pricing Disparity',
                  severity: 'high',
                  routedTo: 'Sarah Johnson',
                  createdAt: '1 day ago',
                  dueAt: '1 day remaining',
                },
                {
                  id: 'esc-003',
                  loanId: 'LOAN-003',
                  violationType: 'Missing Disclosure',
                  severity: 'medium',
                  routedTo: 'Mike Davis',
                  createdAt: '2 days ago',
                  dueAt: 'Overdue',
                },
                {
                  id: 'esc-004',
                  loanId: 'LOAN-004',
                  violationType: 'Fair Lending Violation',
                  severity: 'critical',
                  routedTo: 'John Smith',
                  createdAt: '4 hours ago',
                  dueAt: '4 hours remaining',
                },
              ].map((escalation) => (
                <div key={escalation.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{escalation.violationType}</p>
                        <Badge
                          className={
                            escalation.severity === 'critical'
                              ? 'bg-red-100 text-red-800'
                              : escalation.severity === 'high'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-yellow-100 text-yellow-800'
                          }
                        >
                          {escalation.severity}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600">Loan: {escalation.loanId}</p>
                      <p className="text-sm text-gray-600">Routed to: {escalation.routedTo}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Created {escalation.createdAt} • Due: {escalation.dueAt}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        Acknowledge
                      </Button>
                      <Button size="sm" variant="outline">
                        Escalate
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Overdue Escalations */}
        <TabsContent value="overdue">
          <Card>
            <CardHeader>
              <CardTitle>Overdue Escalations</CardTitle>
              <CardDescription>Violations exceeding resolution time</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'esc-003',
                  loanId: 'LOAN-003',
                  violationType: 'Missing Disclosure',
                  severity: 'medium',
                  routedTo: 'Mike Davis',
                  overdueBy: '1 day',
                  escalationLevel: 1,
                },
                {
                  id: 'esc-005',
                  loanId: 'LOAN-005',
                  violationType: 'Documentation Error',
                  severity: 'low',
                  routedTo: 'Lisa Chen',
                  overdueBy: '3 days',
                  escalationLevel: 1,
                },
                {
                  id: 'esc-006',
                  loanId: 'LOAN-006',
                  violationType: 'Pricing Disparity',
                  severity: 'high',
                  routedTo: 'James Wilson',
                  overdueBy: '2 days',
                  escalationLevel: 1,
                },
              ].map((escalation) => (
                <div key={escalation.id} className="p-4 border rounded-lg border-red-200 bg-red-50">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <AlertCircle className="h-5 w-5 text-red-600" />
                        <p className="font-medium">{escalation.violationType}</p>
                        <Badge className="bg-red-100 text-red-800">{escalation.severity}</Badge>
                      </div>
                      <p className="text-sm text-gray-600">Loan: {escalation.loanId}</p>
                      <p className="text-sm text-gray-600">Routed to: {escalation.routedTo}</p>
                      <p className="text-sm text-red-600 font-medium mt-1">Overdue by {escalation.overdueBy}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-red-600 hover:bg-red-700">
                        Escalate Now
                      </Button>
                      <Button size="sm" variant="outline">
                        Extend
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Escalation Rules */}
        <TabsContent value="rules">
          <Card>
            <CardHeader>
              <CardTitle>Escalation Rules</CardTitle>
              <CardDescription>Configure automatic routing based on violation severity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'rule-001',
                  violationType: 'Fair Lending Violation',
                  severity: 'critical',
                  escalationPath: ['Compliance Officer', 'Manager', 'CCO'],
                  timeToEscalate: '4 hours',
                  autoEscalate: true,
                },
                {
                  id: 'rule-002',
                  violationType: 'Pricing Disparity',
                  severity: 'high',
                  escalationPath: ['Loan Officer', 'Branch Manager', 'Compliance'],
                  timeToEscalate: '24 hours',
                  autoEscalate: true,
                },
                {
                  id: 'rule-003',
                  violationType: 'Missing Disclosure',
                  severity: 'medium',
                  escalationPath: ['Loan Officer', 'Compliance Officer'],
                  timeToEscalate: '48 hours',
                  autoEscalate: false,
                },
              ].map((rule) => (
                <div key={rule.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium">{rule.violationType}</p>
                      <Badge className="mt-1">{rule.severity}</Badge>
                      <p className="text-sm text-gray-600 mt-2">
                        Escalation path: {rule.escalationPath.join(' → ')}
                      </p>
                      <p className="text-sm text-gray-600">
                        Time to escalate: {rule.timeToEscalate} • Auto-escalate: {rule.autoEscalate ? 'Yes' : 'No'}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        Edit
                      </Button>
                      <Button size="sm" variant="outline">
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              <Button className="w-full">Add New Rule</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics */}
        <TabsContent value="analytics">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Escalation Statistics</CardTitle>
                <CardDescription>Performance metrics and trends</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Total Escalations</p>
                    <p className="text-2xl font-bold">145</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Avg Resolution Time</p>
                    <p className="text-2xl font-bold">18h</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Resolution Rate</p>
                    <p className="text-2xl font-bold">91.7%</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Escalation Rate</p>
                    <p className="text-2xl font-bold">8.2%</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>By Violation Type</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { type: 'Fair Lending', count: 45, avgTime: '4h', rate: '95.6%' },
                  { type: 'Pricing Disparity', count: 38, avgTime: '18h', rate: '89.5%' },
                  { type: 'Disclosure Error', count: 35, avgTime: '24h', rate: '88.6%' },
                  { type: 'Documentation', count: 27, avgTime: '36h', rate: '85.2%' },
                ].map((item) => (
                  <div key={item.type} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{item.type}</p>
                        <p className="text-xs text-gray-600">{item.count} escalations</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{item.rate}</p>
                        <p className="text-xs text-gray-600">Avg: {item.avgTime}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Officer Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { name: 'John Smith', escalations: 42, resolved: 40, rate: '95.2%' },
                  { name: 'Sarah Johnson', escalations: 38, resolved: 35, rate: '92.1%' },
                  { name: 'Mike Davis', escalations: 35, resolved: 30, rate: '85.7%' },
                ].map((officer) => (
                  <div key={officer.name} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{officer.name}</p>
                        <p className="text-xs text-gray-600">{officer.escalations} escalations</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{officer.rate}</p>
                        <p className="text-xs text-gray-600">{officer.resolved} resolved</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
