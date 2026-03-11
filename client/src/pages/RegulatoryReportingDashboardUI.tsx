'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, FileText, Send } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function RegulatoryReportingDashboardUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedSubmission, setSelectedSubmission] = useState<string | null>(null);

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Regulatory Reporting Dashboard</h1>
        <p className="text-gray-600 mt-2">Automated CFPB/OCC submissions with pre-filled forms and validation</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
          <TabsTrigger value="deadlines">Deadlines</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-5 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Pending</p>
                    <p className="text-2xl font-bold">3</p>
                    <p className="text-xs text-gray-600">Submissions</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">This Quarter</p>
                    <p className="text-2xl font-bold">12</p>
                    <p className="text-xs text-gray-600">Submitted</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Accepted</p>
                    <p className="text-2xl font-bold">11</p>
                    <p className="text-xs text-green-600">91.7% rate</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Rejected</p>
                    <p className="text-2xl font-bold">1</p>
                    <p className="text-xs text-red-600">8.3% rate</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Compliance</p>
                    <p className="text-2xl font-bold">91.7%</p>
                    <p className="text-xs text-gray-600">Overall</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Upcoming Deadlines */}
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Submission Deadlines</CardTitle>
                <CardDescription>Next regulatory reports due</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    reportType: 'CFPB',
                    deadline: '2024-03-10',
                    daysUntil: 7,
                    period: 'Q1 2024',
                    status: 'draft',
                  },
                  {
                    reportType: 'OCC',
                    deadline: '2024-03-17',
                    daysUntil: 14,
                    period: 'Q1 2024',
                    status: 'draft',
                  },
                ].map((item) => (
                  <div key={item.reportType} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{item.reportType} - {item.period}</p>
                        <p className="text-sm text-gray-600">Due: {item.deadline}</p>
                      </div>
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <Clock className="h-3 w-3 mr-1" />
                        {item.daysUntil} days
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="gap-1">
                        <FileText className="h-4 w-4" />
                        View Form
                      </Button>
                      <Button size="sm" variant="outline">
                        Validate
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Recent Submissions */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Submissions</CardTitle>
                <CardDescription>Latest regulatory reports submitted</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'sub-001',
                    type: 'CFPB',
                    period: 'Q4 2023',
                    submittedAt: '2024-02-28',
                    status: 'accepted',
                    confirmationNumber: 'CFPB-2024-001',
                  },
                  {
                    id: 'sub-002',
                    type: 'OCC',
                    period: 'Q4 2023',
                    submittedAt: '2024-02-28',
                    status: 'accepted',
                    confirmationNumber: 'OCC-2024-001',
                  },
                ].map((item) => (
                  <div key={item.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{item.type} - {item.period}</p>
                        <p className="text-sm text-gray-600">
                          Submitted: {item.submittedAt} • {item.confirmationNumber}
                        </p>
                      </div>
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {item.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Submissions Tab */}
        <TabsContent value="submissions">
          <Card>
            <CardHeader>
              <CardTitle>Create New Submission</CardTitle>
              <CardDescription>Select regulatory body and reporting period</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Regulatory Body</label>
                <select className="w-full px-3 py-2 border rounded-lg">
                  <option>CFPB</option>
                  <option>OCC</option>
                  <option>FHFA</option>
                  <option>State Regulators</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Reporting Period</label>
                <select className="w-full px-3 py-2 border rounded-lg">
                  <option>Q1 2024</option>
                  <option>Q4 2023</option>
                  <option>Q3 2023</option>
                </select>
              </div>

              <Button className="w-full gap-2">
                <FileText className="h-4 w-4" />
                Load Pre-Filled Form
              </Button>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Form Validation</CardTitle>
              <CardDescription>Validate form before submission</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { field: 'Institution Name', status: 'valid' },
                { field: 'Institution ID', status: 'valid' },
                { field: 'Total Loans Originated', status: 'valid' },
                { field: 'Total Loan Volume', status: 'valid' },
                { field: 'Fair Lending Violations', status: 'valid' },
                { field: 'Compliance Officer Name', status: 'valid' },
              ].map((item) => (
                <div key={item.field} className="flex items-center justify-between p-3 border rounded-lg">
                  <p className="text-sm">{item.field}</p>
                  <Badge className={item.status === 'valid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                    {item.status === 'valid' ? (
                      <>
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Valid
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Error
                      </>
                    )}
                  </Badge>
                </div>
              ))}
              <Button className="w-full gap-2">
                <Send className="h-4 w-4" />
                Submit Report
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Deadlines Tab */}
        <TabsContent value="deadlines">
          <Card>
            <CardHeader>
              <CardTitle>Regulatory Deadlines</CardTitle>
              <CardDescription>All upcoming submission deadlines</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Report Type</th>
                      <th className="text-left py-2 px-3">Period</th>
                      <th className="text-center py-2 px-3">Deadline</th>
                      <th className="text-center py-2 px-3">Days Until</th>
                      <th className="text-center py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        type: 'CFPB',
                        period: 'Q1 2024',
                        deadline: '2024-03-10',
                        daysUntil: 7,
                        status: 'upcoming',
                      },
                      {
                        type: 'OCC',
                        period: 'Q1 2024',
                        deadline: '2024-03-17',
                        daysUntil: 14,
                        status: 'upcoming',
                      },
                      {
                        type: 'FHFA',
                        period: 'Q1 2024',
                        deadline: '2024-03-24',
                        daysUntil: 21,
                        status: 'upcoming',
                      },
                    ].map((item) => (
                      <tr key={item.type} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-3 font-medium">{item.type}</td>
                        <td className="py-3 px-3">{item.period}</td>
                        <td className="py-3 px-3 text-center">{item.deadline}</td>
                        <td className="py-3 px-3 text-center">
                          <Badge className="bg-yellow-100 text-yellow-800">{item.daysUntil} days</Badge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge className="bg-blue-100 text-blue-800">{item.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Submission History</CardTitle>
              <CardDescription>All regulatory submissions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  {
                    id: 'sub-001',
                    type: 'CFPB',
                    period: 'Q4 2023',
                    submittedAt: '2024-02-28',
                    status: 'accepted',
                    confirmationNumber: 'CFPB-2024-001',
                  },
                  {
                    id: 'sub-002',
                    type: 'OCC',
                    period: 'Q4 2023',
                    submittedAt: '2024-02-28',
                    status: 'accepted',
                    confirmationNumber: 'OCC-2024-001',
                  },
                  {
                    id: 'sub-003',
                    type: 'CFPB',
                    period: 'Q3 2023',
                    submittedAt: '2023-11-15',
                    status: 'rejected',
                    confirmationNumber: 'CFPB-2023-012',
                  },
                ].map((item) => (
                  <div key={item.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{item.type} - {item.period}</p>
                        <p className="text-sm text-gray-600">
                          Submitted: {item.submittedAt} • {item.confirmationNumber}
                        </p>
                      </div>
                      <Badge
                        className={
                          item.status === 'accepted'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }
                      >
                        {item.status === 'accepted' ? (
                          <>
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Accepted
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3 w-3 mr-1" />
                            Rejected
                          </>
                        )}
                      </Badge>
                    </div>
                    <Button variant="outline" size="sm">
                      View Details
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Metrics</CardTitle>
                <CardDescription>Regulatory submission performance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { metric: 'Overall Compliance Rate', value: '91.7%', target: '95%' },
                  { metric: 'On-Time Submission Rate', value: '95.2%', target: '100%' },
                  { metric: 'Acceptance Rate', value: '91.7%', target: '100%' },
                  { metric: 'Avg Submission Time', value: '2.5 days', target: '<3 days' },
                ].map((item) => (
                  <div key={item.metric} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{item.metric}</p>
                      <p className="text-xs text-gray-600">Target: {item.target}</p>
                    </div>
                    <p className="text-lg font-bold">{item.value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>By Regulator</CardTitle>
                <CardDescription>Performance by regulatory body</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { regulator: 'CFPB', submitted: 4, accepted: 4, rejected: 0 },
                  { regulator: 'OCC', submitted: 4, accepted: 3, rejected: 1 },
                  { regulator: 'FHFA', submitted: 2, accepted: 2, rejected: 0 },
                  { regulator: 'State', submitted: 2, accepted: 2, rejected: 0 },
                ].map((item) => (
                  <div key={item.regulator} className="p-3 border rounded-lg">
                    <p className="font-medium text-sm mb-2">{item.regulator}</p>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-gray-600">Submitted</p>
                        <p className="font-medium">{item.submitted}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Accepted</p>
                        <p className="font-medium text-green-600">{item.accepted}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Rejected</p>
                        <p className="font-medium text-red-600">{item.rejected}</p>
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
