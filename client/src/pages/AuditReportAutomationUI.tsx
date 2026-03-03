'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileText, Send, CheckCircle, Clock, BarChart3, Download } from 'lucide-react';

export default function AuditReportAutomationUI() {
  const [activeTab, setActiveTab] = useState('scheduled');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <FileText className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Audit Report Automation</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <FileText className="h-4 w-4 mr-2" />
              Generate Report
            </Button>
          </div>
          <p className="text-gray-600">Automated regulatory report generation with digital signatures</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Reports</p>
                  <p className="text-2xl font-bold">156</p>
                </div>
                <BarChart3 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Submitted</p>
                  <p className="text-2xl font-bold">145</p>
                </div>
                <Send className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Success Rate</p>
                  <p className="text-2xl font-bold">93%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Cost Savings</p>
                  <p className="text-2xl font-bold">$125K</p>
                </div>
                <BarChart3 className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="audit">Audit Trail</TabsTrigger>
          </TabsList>

          {/* Scheduled Reports Tab */}
          <TabsContent value="scheduled" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'report-001',
                  type: 'CFPB',
                  frequency: 'Monthly',
                  lastRun: '2026-03-01',
                  nextRun: '2026-04-01',
                  status: 'active',
                  autoSubmit: true,
                },
                {
                  id: 'report-002',
                  type: 'OCC',
                  frequency: 'Quarterly',
                  lastRun: '2026-01-01',
                  nextRun: '2026-04-01',
                  status: 'active',
                  autoSubmit: true,
                },
                {
                  id: 'report-003',
                  type: 'Internal',
                  frequency: 'Weekly',
                  lastRun: '2026-03-02',
                  nextRun: '2026-03-09',
                  status: 'active',
                  autoSubmit: false,
                },
              ].map((report) => (
                <Card key={report.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{report.type} Report</p>
                        <p className="text-sm text-gray-600">{report.frequency} • {report.id}</p>
                      </div>
                      <div className="flex gap-2">
                        <Badge className="bg-green-600">Active</Badge>
                        {report.autoSubmit && <Badge className="bg-blue-600">Auto-Submit</Badge>}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Last Run</p>
                        <p className="font-semibold text-sm">{report.lastRun}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Next Run</p>
                        <p className="font-semibold text-sm">{report.nextRun}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Status</p>
                        <p className="font-semibold text-sm">Scheduled</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                        Run Now
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Configure
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Submission History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'sub-001',
                    type: 'CFPB',
                    date: '2026-03-01',
                    confirmationNumber: 'CONF-2026-001234',
                    status: 'confirmed',
                  },
                  {
                    id: 'sub-002',
                    type: 'OCC',
                    date: '2026-01-15',
                    confirmationNumber: 'CONF-2026-001233',
                    status: 'confirmed',
                  },
                  {
                    id: 'sub-003',
                    type: 'State',
                    date: '2026-02-28',
                    confirmationNumber: 'CONF-2026-001232',
                    status: 'pending',
                  },
                ].map((submission) => (
                  <div key={submission.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{submission.type} Report</p>
                      <Badge className={submission.status === 'confirmed' ? 'bg-green-600' : 'bg-yellow-600'}>
                        {submission.status === 'confirmed' ? 'Confirmed' : 'Pending'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
                      <div>Submitted: {submission.date}</div>
                      <div className="text-right">Confirmation: {submission.confirmationNumber}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Templates Tab */}
          <TabsContent value="templates" className="space-y-4">
            <div className="space-y-3">
              {[
                { type: 'CFPB', sections: 4, fields: 28, lastUpdated: '2026-03-01' },
                { type: 'OCC', sections: 5, fields: 35, lastUpdated: '2026-02-15' },
                { type: 'State', sections: 3, fields: 22, lastUpdated: '2026-02-20' },
                { type: 'Internal', sections: 6, fields: 42, lastUpdated: '2026-03-02' },
              ].map((template) => (
                <Card key={template.type}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold text-lg">{template.type} Template</p>
                        <p className="text-sm text-gray-600">
                          {template.sections} sections • {template.fields} fields
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 mb-4">Last updated: {template.lastUpdated}</p>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Preview
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Audit Trail Tab */}
          <TabsContent value="audit" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Audit Trail & Verification</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded-lg p-4">
                  <p className="font-semibold mb-3">CFPB Monthly Report - March 2026</p>

                  <div className="space-y-3">
                    {[
                      {
                        action: 'Report Generated',
                        by: 'System',
                        time: '2026-03-01T09:00:00Z',
                        details: 'Automated generation triggered',
                      },
                      {
                        action: 'Data Validation',
                        by: 'System',
                        time: '2026-03-01T09:15:00Z',
                        details: 'All data validated successfully',
                      },
                      {
                        action: 'Manual Review',
                        by: 'Jane Reviewer',
                        time: '2026-03-01T09:30:00Z',
                        details: 'Report reviewed and approved',
                      },
                      {
                        action: 'Digital Signature',
                        by: 'John Admin',
                        time: '2026-03-01T10:00:00Z',
                        details: 'Report signed with certificate',
                      },
                      {
                        action: 'Submitted to CFPB',
                        by: 'System',
                        time: '2026-03-01T10:15:00Z',
                        details: 'Report submitted via API',
                      },
                    ].map((entry, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="w-3 h-3 rounded-full bg-blue-600"></div>
                          {idx < 4 && <div className="w-0.5 h-12 bg-gray-300"></div>}
                        </div>
                        <div className="pb-4">
                          <p className="font-semibold">{entry.action}</p>
                          <p className="text-sm text-gray-600">
                            {entry.by} • {entry.time}
                          </p>
                          <p className="text-sm text-gray-500">{entry.details}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border rounded-lg p-4">
                  <p className="font-semibold mb-2">Digital Signature Verification</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Signature Valid:</span>
                      <Badge className="bg-green-600">✓ Valid</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tamper-Proof Hash:</span>
                      <span className="font-mono text-xs">sha256:abc123...</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Certificate Expiry:</span>
                      <span>2027-03-03</span>
                    </div>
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
