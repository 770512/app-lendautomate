'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, Download, Send, TrendingDown } from 'lucide-react';

export default function ComplianceReportingDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedReport, setSelectedReport] = useState('cra');

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Compliance & Regulatory Reporting</h1>
        <p className="text-gray-600 mt-2">Automated CRA, HMDA, and state-specific compliance reporting</p>
      </div>

      {/* Compliance Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Overall Compliance</p>
              <p className="text-2xl font-bold">96.5%</p>
              <p className="text-xs text-green-600">↑ 2.1% from last quarter</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Active Violations</p>
              <p className="text-2xl font-bold">1</p>
              <p className="text-xs text-red-600">1 pending review</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Resolved This Year</p>
              <p className="text-2xl font-bold">45</p>
              <p className="text-xs text-gray-500">100% resolution rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Next Deadline</p>
              <p className="text-2xl font-bold">30 days</p>
              <p className="text-xs text-gray-500">HMDA submission</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="violations">Violations</TabsTrigger>
          <TabsTrigger value="audit">Audit Trail</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Status</CardTitle>
                <CardDescription>Current compliance report generation status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { name: 'CRA Report', status: 'completed', date: 'Mar 1, 2024', daysOld: 2 },
                  { name: 'HMDA Report', status: 'completed', date: 'Feb 15, 2024', daysOld: 16 },
                  { name: 'State Reports', status: 'completed', date: 'Feb 1, 2024', daysOld: 30 },
                ].map((report) => (
                  <div key={report.name} className="flex items-center justify-between p-3 border rounded">
                    <div>
                      <p className="font-medium">{report.name}</p>
                      <p className="text-sm text-gray-600">Generated {report.date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {report.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Upcoming Deadlines</CardTitle>
                <CardDescription>Regulatory submission deadlines</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { report: 'HMDA Annual', deadline: 'Mar 31, 2024', daysLeft: 28, priority: 'high' },
                  { report: 'CRA Quarterly', deadline: 'Apr 15, 2024', daysLeft: 43, priority: 'medium' },
                  { report: 'State Licensing', deadline: 'May 1, 2024', daysLeft: 59, priority: 'low' },
                ].map((item) => (
                  <div key={item.report} className="flex items-center justify-between p-3 border rounded">
                    <div>
                      <p className="font-medium">{item.report}</p>
                      <p className="text-sm text-gray-600">{item.deadline}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={
                          item.priority === 'high'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : item.priority === 'medium'
                              ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                              : 'bg-green-50 text-green-700 border-green-200'
                        }
                      >
                        {item.daysLeft} days
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>Generate Reports</CardTitle>
              <CardDescription>Create and manage compliance reports</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Select Report Type</label>
                <div className="grid grid-cols-3 gap-3 mt-2">
                  {[
                    { id: 'cra', label: 'CRA Report', desc: 'Community Reinvestment Act' },
                    { id: 'hmda', label: 'HMDA Report', desc: 'Home Mortgage Disclosure Act' },
                    { id: 'state', label: 'State Reports', desc: 'State-Specific Compliance' },
                  ].map((report) => (
                    <button
                      key={report.id}
                      onClick={() => setSelectedReport(report.id)}
                      className={`p-3 border rounded-lg text-left transition ${
                        selectedReport === report.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="font-medium text-sm">{report.label}</p>
                      <p className="text-xs text-gray-600">{report.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Start Date</label>
                  <input type="date" className="w-full mt-1 p-2 border rounded" />
                </div>
                <div>
                  <label className="text-sm font-medium">End Date</label>
                  <input type="date" className="w-full mt-1 p-2 border rounded" />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">State (if applicable)</label>
                <input type="text" placeholder="e.g., CA, NY, TX" className="w-full mt-1 p-2 border rounded" />
              </div>

              <Button className="w-full">Generate Report</Button>

              {/* Recent Reports */}
              <div className="mt-6 pt-6 border-t">
                <h3 className="font-medium mb-3">Recent Reports</h3>
                <div className="space-y-2">
                  {[
                    { type: 'CRA', date: 'Mar 1, 2024', status: 'completed' },
                    { type: 'HMDA', date: 'Feb 15, 2024', status: 'completed' },
                    { type: 'State (CA)', date: 'Feb 1, 2024', status: 'completed' },
                  ].map((report, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                      <div>
                        <p className="text-sm font-medium">{report.type}</p>
                        <p className="text-xs text-gray-600">{report.date}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Violations Tab */}
        <TabsContent value="violations">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Violations</CardTitle>
              <CardDescription>Active and resolved violations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  type: 'Fair Lending Concern',
                  severity: 'critical',
                  loan: 'LOAN-002',
                  status: 'under_review',
                },
                {
                  type: 'Usury Violation',
                  severity: 'critical',
                  loan: 'LOAN-003',
                  status: 'escalated',
                },
                {
                  type: 'Disclosure Error',
                  severity: 'high',
                  loan: 'LOAN-001',
                  status: 'resolved',
                },
              ].map((violation, idx) => (
                <div key={idx} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <AlertCircle
                        className={`h-5 w-5 mt-0.5 ${
                          violation.severity === 'critical' ? 'text-red-600' : 'text-yellow-600'
                        }`}
                      />
                      <div>
                        <p className="font-medium">{violation.type}</p>
                        <p className="text-sm text-gray-600 mt-1">Loan: {violation.loan}</p>
                      </div>
                    </div>
                    <Badge
                      className={
                        violation.status === 'resolved'
                          ? 'bg-green-100 text-green-800'
                          : violation.status === 'escalated'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {violation.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Trail Tab */}
        <TabsContent value="audit">
          <Card>
            <CardHeader>
              <CardTitle>Audit Trail</CardTitle>
              <CardDescription>Complete history of compliance actions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  action: 'Report Generated',
                  type: 'CRA',
                  user: 'admin@example.com',
                  time: '2 hours ago',
                },
                {
                  action: 'Report Exported',
                  type: 'HMDA',
                  user: 'compliance@example.com',
                  time: '1 day ago',
                },
                {
                  action: 'Violation Resolved',
                  type: 'Fair Lending',
                  user: 'admin@example.com',
                  time: '3 days ago',
                },
              ].map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 border rounded">
                  <div>
                    <p className="font-medium text-sm">{entry.action}</p>
                    <p className="text-xs text-gray-600">
                      {entry.type} • {entry.user} • {entry.time}
                    </p>
                  </div>
                  <CheckCircle className="h-5 w-5 text-green-600" />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
