'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Mail, Clock, FileText, Plus, Edit2, Trash2, Play } from 'lucide-react';

export default function ComplianceReportSchedulerUI() {
  const [activeTab, setActiveTab] = useState('schedules');

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Compliance Report Scheduler</h1>
        <p className="text-gray-600 mt-2">Automate compliance report generation and email delivery</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="schedules">Schedules</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
        </TabsList>

        {/* Schedules Tab */}
        <TabsContent value="schedules">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Report Schedules</h2>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Schedule
              </Button>
            </div>

            {[
              {
                id: 'schedule-001',
                name: 'Daily Compliance Summary',
                type: 'compliance_summary',
                frequency: 'daily',
                recipients: 2,
                enabled: true,
                nextRun: '2024-03-04 09:00 AM',
                lastRun: '2024-03-03 09:00 AM',
              },
              {
                id: 'schedule-002',
                name: 'Weekly Violations Report',
                type: 'violations_report',
                frequency: 'weekly',
                recipients: 1,
                enabled: true,
                nextRun: '2024-03-10 08:00 AM',
                lastRun: '2024-02-25 08:00 AM',
              },
              {
                id: 'schedule-003',
                name: 'Monthly Fair Lending Analysis',
                type: 'fair_lending_analysis',
                frequency: 'monthly',
                recipients: 2,
                enabled: true,
                nextRun: '2024-04-01 10:00 AM',
                lastRun: '2024-02-01 10:00 AM',
              },
              {
                id: 'schedule-004',
                name: 'Quarterly Regulatory Submission Status',
                type: 'regulatory_submission_status',
                frequency: 'quarterly',
                recipients: 3,
                enabled: true,
                nextRun: '2024-06-01 02:00 PM',
                lastRun: '2023-12-01 02:00 PM',
              },
            ].map((schedule) => (
              <Card key={schedule.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold">{schedule.name}</h3>
                        <Badge className={schedule.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                          {schedule.enabled ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          <span>{schedule.frequency}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Mail className="h-4 w-4" />
                          <span>{schedule.recipients} recipients</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          <span>Next: {schedule.nextRun}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <FileText className="h-4 w-4" />
                          <span>Last: {schedule.lastRun}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" className="gap-1">
                        <Play className="h-3 w-3" />
                        Run Now
                      </Button>
                      <Button variant="outline" size="sm" className="gap-1">
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <Button variant="outline" size="sm" className="gap-1 text-red-600">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Report Generation History</CardTitle>
              <CardDescription>Recent reports generated and sent</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Report Name</th>
                      <th className="text-left py-2 px-3">Generated</th>
                      <th className="text-center py-2 px-3">Recipients</th>
                      <th className="text-center py-2 px-3">Status</th>
                      <th className="text-center py-2 px-3">Size</th>
                      <th className="text-center py-2 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        id: 'report-001',
                        name: 'Daily Compliance Summary',
                        generated: '2024-03-03 09:00 AM',
                        recipients: 2,
                        status: 'sent',
                        size: '2.3 MB',
                      },
                      {
                        id: 'report-002',
                        name: 'Daily Compliance Summary',
                        generated: '2024-03-02 09:00 AM',
                        recipients: 2,
                        status: 'sent',
                        size: '2.1 MB',
                      },
                      {
                        id: 'report-003',
                        name: 'Weekly Violations Report',
                        generated: '2024-02-25 08:00 AM',
                        recipients: 1,
                        status: 'sent',
                        size: '1.8 MB',
                      },
                      {
                        id: 'report-004',
                        name: 'Monthly Fair Lending Analysis',
                        generated: '2024-02-01 10:00 AM',
                        recipients: 2,
                        status: 'sent',
                        size: '3.2 MB',
                      },
                    ].map((report) => (
                      <tr key={report.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-3">
                          <p className="font-medium">{report.name}</p>
                        </td>
                        <td className="py-3 px-3 text-gray-600">{report.generated}</td>
                        <td className="py-3 px-3 text-center">{report.recipients}</td>
                        <td className="py-3 px-3 text-center">
                          <Badge className="bg-green-100 text-green-800">Sent</Badge>
                        </td>
                        <td className="py-3 px-3 text-center text-gray-600">{report.size}</td>
                        <td className="py-3 px-3 text-center">
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Email Configuration</CardTitle>
                <CardDescription>Configure email settings for report delivery</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">From Address</label>
                  <input
                    type="email"
                    defaultValue="reports@mortgageautomator.com"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">From Name</label>
                  <input
                    type="text"
                    defaultValue="Mortgage Automator Compliance"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Reply-To Address</label>
                  <input
                    type="email"
                    defaultValue="compliance@mortgageautomator.com"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium">Attachment Format</label>
                  {['PDF', 'Excel', 'Both'].map((format) => (
                    <div key={format} className="flex items-center gap-2">
                      <input type="radio" name="format" value={format} defaultChecked={format === 'Both'} />
                      <label className="text-sm">{format}</label>
                    </div>
                  ))}
                </div>
                <Button className="w-full">Save Settings</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Email Delivery Testing</CardTitle>
                <CardDescription>Send test emails to verify configuration</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-2">Test Email Address</label>
                  <input
                    type="email"
                    placeholder="test@example.com"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <Button className="w-full">Send Test Email</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Upcoming Tab */}
        <TabsContent value="upcoming">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Reports</CardTitle>
              <CardDescription>Reports scheduled to run in the next 30 days</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'Daily Compliance Summary',
                  nextRun: '2024-03-04 09:00 AM',
                  daysUntil: 1,
                  frequency: 'daily',
                },
                {
                  name: 'Weekly Violations Report',
                  nextRun: '2024-03-10 08:00 AM',
                  daysUntil: 7,
                  frequency: 'weekly',
                },
                {
                  name: 'Monthly Fair Lending Analysis',
                  nextRun: '2024-04-01 10:00 AM',
                  daysUntil: 29,
                  frequency: 'monthly',
                },
              ].map((report) => (
                <div key={report.name} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{report.name}</p>
                      <p className="text-sm text-gray-600">{report.nextRun}</p>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">{report.daysUntil} days</Badge>
                  </div>
                  <p className="text-xs text-gray-600 mb-3">Frequency: {report.frequency}</p>
                  <Button variant="outline" size="sm" className="w-full">
                    View Schedule
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
