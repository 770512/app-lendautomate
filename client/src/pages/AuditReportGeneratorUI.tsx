'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  FileText,
  Download,
  Send,
  Lock,
  CheckCircle,
  Calendar,
  User,
  Clock,
} from 'lucide-react';

export default function AuditReportGeneratorUI() {
  const [activeTab, setActiveTab] = useState('generate');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <FileText className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Audit Report Generator</h1>
          </div>
          <p className="text-gray-600">
            Generate PDF/Excel reports with digital signatures and tamper-proof timestamps
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="generate">Generate Report</TabsTrigger>
            <TabsTrigger value="history">Report History</TabsTrigger>
            <TabsTrigger value="schedule">Scheduled Reports</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
          </TabsList>

          {/* Generate Report Tab */}
          <TabsContent value="generate" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Generate New Report</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-semibold mb-2 block">Report Type</label>
                    <select className="w-full px-3 py-2 border rounded-lg">
                      <option>Compliance Report</option>
                      <option>Violations Report</option>
                      <option>Regulatory Filing</option>
                      <option>Training Report</option>
                      <option>Comprehensive Audit</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold mb-2 block">Format</label>
                    <select className="w-full px-3 py-2 border rounded-lg">
                      <option>PDF</option>
                      <option>Excel</option>
                      <option>Both PDF & Excel</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold mb-2 block">Start Date</label>
                    <input type="date" className="w-full px-3 py-2 border rounded-lg" />
                  </div>

                  <div>
                    <label className="text-sm font-semibold mb-2 block">End Date</label>
                    <input type="date" className="w-full px-3 py-2 border rounded-lg" />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-sm font-semibold mb-2 block">Recipients (Email)</label>
                    <input
                      type="email"
                      placeholder="compliance@lendautomate.com, ceo@lendautomate.com"
                      className="w-full px-3 py-2 border rounded-lg"
                    />
                  </div>
                </div>

                <div className="border-t pt-4">
                  <label className="flex items-center gap-2 mb-3">
                    <input type="checkbox" defaultChecked className="w-4 h-4 rounded" />
                    <span className="text-sm font-semibold">Include Digital Signature</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" defaultChecked className="w-4 h-4 rounded" />
                    <span className="text-sm font-semibold">Enable Tamper-Proof Verification</span>
                  </label>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  <FileText className="h-4 w-4 mr-2" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Report History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report History</CardTitle>
                <CardDescription>Previously generated reports</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'report-001',
                    title: 'Compliance Audit Report - Q1 2026',
                    type: 'Compliance',
                    date: 'Mar 1, 2026',
                    generatedBy: 'John Doe',
                    format: 'PDF',
                    size: '5.0 MB',
                    signed: true,
                  },
                  {
                    id: 'report-002',
                    title: 'Regulatory Filing Report - Q4 2025',
                    type: 'Regulatory',
                    date: 'Feb 15, 2026',
                    generatedBy: 'Jane Smith',
                    format: 'PDF',
                    size: '7.5 MB',
                    signed: true,
                  },
                  {
                    id: 'report-003',
                    title: 'Training Compliance Report - Feb 2026',
                    type: 'Training',
                    date: 'Feb 1, 2026',
                    generatedBy: 'Mike Johnson',
                    format: 'Excel',
                    size: '2.0 MB',
                    signed: false,
                  },
                ].map((report) => (
                  <div key={report.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{report.title}</p>
                        <p className="text-sm text-gray-600">
                          Generated by {report.generatedBy} on {report.date}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Badge className="bg-blue-600">{report.type}</Badge>
                        {report.signed && <Badge className="bg-green-600">Signed</Badge>}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Format</p>
                        <p className="text-sm font-semibold">{report.format}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Size</p>
                        <p className="text-sm font-semibold">{report.size}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Status</p>
                        <CheckCircle className="h-4 w-4 text-green-600 mx-auto" />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <Send className="h-4 w-4 mr-2" />
                        Email
                      </Button>
                      <Button variant="outline" size="sm">
                        <Lock className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Scheduled Reports Tab */}
          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Scheduled Reports</CardTitle>
                <CardDescription>Automated report generation and delivery</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'schedule-001',
                    type: 'Compliance',
                    frequency: 'Monthly',
                    nextRun: 'Apr 1, 2026',
                    recipients: 'compliance@lendautomate.com',
                    enabled: true,
                  },
                  {
                    id: 'schedule-002',
                    type: 'Regulatory',
                    frequency: 'Quarterly',
                    nextRun: 'Apr 15, 2026',
                    recipients: 'ceo@lendautomate.com',
                    enabled: true,
                  },
                  {
                    id: 'schedule-003',
                    type: 'Training',
                    frequency: 'Weekly',
                    nextRun: 'Mar 10, 2026',
                    recipients: 'hr@lendautomate.com',
                    enabled: true,
                  },
                ].map((schedule) => (
                  <div key={schedule.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{schedule.type} Report</p>
                        <p className="text-sm text-gray-600">{schedule.recipients}</p>
                      </div>
                      <Badge className={schedule.enabled ? 'bg-green-600' : 'bg-gray-600'}>
                        {schedule.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Frequency</p>
                        <p className="text-sm font-semibold">{schedule.frequency}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Next Run</p>
                        <p className="text-sm font-semibold">{schedule.nextRun}</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Run Now
                      </Button>
                    </div>
                  </div>
                ))}

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  Create New Schedule
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Templates Tab */}
          <TabsContent value="templates" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Templates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'Compliance Report',
                    description: 'Standard compliance violations and metrics',
                    sections: 4,
                  },
                  {
                    name: 'Regulatory Filing',
                    description: 'CFPB/OCC regulatory format',
                    sections: 5,
                  },
                  {
                    name: 'Training Report',
                    description: 'Staff training and certification status',
                    sections: 4,
                  },
                  {
                    name: 'Comprehensive Audit',
                    description: 'Full compliance and regulatory audit',
                    sections: 8,
                  },
                ].map((template) => (
                  <div key={template.name} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{template.name}</p>
                        <p className="text-sm text-gray-600">{template.description}</p>
                      </div>
                      <Badge className="bg-blue-600">{template.sections} sections</Badge>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      Use Template
                    </Button>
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
