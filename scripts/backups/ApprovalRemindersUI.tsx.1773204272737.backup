'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, Clock, AlertTriangle, Send, Settings } from 'lucide-react';

export default function ApprovalRemindersUI() {
  const [activeTab, setActiveTab] = useState('pending');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Approval Reminders</h1>
          <p className="text-gray-600">Manage and track approval reminders and escalations</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Pending Reminders', value: '12', icon: '⏰' },
            { label: 'Total Sent', value: '234', icon: '📤' },
            { label: 'Delivery Rate', value: '98.5%', icon: '✅' },
            { label: 'Open Rate', value: '87.3%', icon: '👁️' },
          ].map((stat, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className="text-2xl mb-2">{stat.icon}</div>
                <p className="text-sm text-gray-600">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">Pending (12)</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="escalations">Escalations (3)</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          {/* Pending Reminders Tab */}
          <TabsContent value="pending" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Pending List */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Pending Reminders</CardTitle>
                    <CardDescription>Reminders scheduled to be sent</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      {
                        id: 'rem_001',
                        approvalId: 'apr_001',
                        approver: 'John Smith',
                        reportType: 'Regulatory',
                        daysOverdue: 1,
                        nextReminder: '2 hours',
                        remindersSent: 2,
                        priority: 'critical',
                      },
                      {
                        id: 'rem_002',
                        approvalId: 'apr_002',
                        approver: 'Jane Doe',
                        reportType: 'Executive',
                        daysOverdue: 0,
                        nextReminder: '12 hours',
                        remindersSent: 1,
                        priority: 'high',
                      },
                    ].map((reminder) => (
                      <div key={reminder.id} className="p-4 border rounded-lg">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <p className="font-semibold">{reminder.reportType} Report</p>
                            <p className="text-sm text-gray-600">{reminder.approver}</p>
                          </div>
                          <Badge
                            className={
                              reminder.priority === 'critical'
                                ? 'bg-red-600'
                                : 'bg-yellow-600'
                            }
                          >
                            {reminder.priority}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-sm mb-3">
                          <div>
                            <p className="text-gray-600">Days Overdue</p>
                            <p className="font-semibold">{reminder.daysOverdue}</p>
                          </div>
                          <div>
                            <p className="text-gray-600">Next Reminder</p>
                            <p className="font-semibold">{reminder.nextReminder}</p>
                          </div>
                          <div>
                            <p className="text-gray-600">Sent</p>
                            <p className="font-semibold">{reminder.remindersSent}x</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="text-xs">
                            <Send className="h-3 w-3 mr-1" />
                            Send Now
                          </Button>
                          <Button variant="outline" size="sm" className="text-xs">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            Escalate
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Quick Actions */}
              <div>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button className="w-full bg-blue-600 hover:bg-blue-700">
                      <Send className="h-4 w-4 mr-2" />
                      Send All Reminders
                    </Button>
                    <Button variant="outline" className="w-full">
                      <Bell className="h-4 w-4 mr-2" />
                      Schedule Batch
                    </Button>
                    <Button variant="outline" className="w-full">
                      <Settings className="h-4 w-4 mr-2" />
                      Configure
                    </Button>
                  </CardContent>
                </Card>

                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle className="text-lg">Reminder Stats</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div>
                      <p className="text-gray-600">Total Sent</p>
                      <p className="font-bold text-lg">234</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Delivery Rate</p>
                      <p className="font-bold text-lg">98.5%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Open Rate</p>
                      <p className="font-bold text-lg">87.3%</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Reminder History</CardTitle>
                <CardDescription>All sent reminders and delivery status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'rem_001',
                    sentAt: '2026-03-03T10:00:00Z',
                    type: 'Email',
                    recipient: 'john@company.com',
                    status: 'delivered',
                    opened: true,
                  },
                  {
                    id: 'rem_002',
                    sentAt: '2026-03-03T14:00:00Z',
                    type: 'SMS',
                    recipient: '+1234567890',
                    status: 'delivered',
                    opened: true,
                  },
                ].map((entry) => (
                  <div key={entry.id} className="p-4 border rounded-lg flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-sm">{entry.type} Reminder</p>
                      <p className="text-xs text-gray-600">{entry.recipient}</p>
                      <p className="text-xs text-gray-600">{entry.sentAt}</p>
                    </div>
                    <div className="text-right">
                      <Badge className="bg-green-600 mb-2">✓ {entry.status}</Badge>
                      <p className="text-xs text-gray-600">
                        {entry.opened ? 'Opened' : 'Not opened'}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Escalations Tab */}
          <TabsContent value="escalations" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Escalations</CardTitle>
                <CardDescription>Overdue approvals that have been escalated</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'esc_001',
                    approvalId: 'apr_001',
                    reportType: 'Regulatory',
                    escalatedAt: '2026-03-02T16:00:00Z',
                    escalatedFrom: 'Compliance Officer',
                    escalatedTo: 'Manager',
                    status: 'pending',
                  },
                ].map((escalation) => (
                  <div key={escalation.id} className="p-4 border rounded-lg border-red-300 bg-red-50">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{escalation.reportType} Report</p>
                        <p className="text-sm text-gray-600">
                          Escalated from {escalation.escalatedFrom} to {escalation.escalatedTo}
                        </p>
                      </div>
                      <Badge className="bg-red-600">Escalated</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">{escalation.escalatedAt}</p>
                    <Button variant="outline" size="sm" className="text-xs">
                      View Details
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Reminder Preferences</CardTitle>
                <CardDescription>Configure how you receive reminders</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-semibold text-sm">Email Reminders</p>
                      <p className="text-xs text-gray-600">Receive reminders via email</p>
                    </div>
                    <input type="checkbox" defaultChecked className="w-4 h-4" />
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-semibold text-sm">SMS Reminders</p>
                      <p className="text-xs text-gray-600">Receive reminders via SMS</p>
                    </div>
                    <input type="checkbox" className="w-4 h-4" />
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-semibold text-sm">Escalation Alerts</p>
                      <p className="text-xs text-gray-600">Get notified of escalations</p>
                    </div>
                    <input type="checkbox" defaultChecked className="w-4 h-4" />
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <p className="font-semibold mb-3">Quiet Hours</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold mb-1">Start Time</label>
                      <input type="time" className="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1">End Time</label>
                      <input type="time" className="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700">Save Preferences</Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
