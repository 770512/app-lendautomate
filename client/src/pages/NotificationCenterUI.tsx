'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, Mail, MessageSquare, Smartphone, Clock, Settings } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function NotificationCenterUI() {
  const helpTemplate = useHelpTemplate('notifications');
  const [activeTab, setActiveTab] = useState('all');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Bell className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Notification Center</h1>
            </div>
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-2" />
              Preferences
            </Button>
          </div>
          <p className="text-gray-600">Manage all compliance alerts, violations, and regulatory updates</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Unread</p>
                  <p className="text-2xl font-bold">12</p>
                </div>
                <Bell className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-2xl font-bold">45</p>
                </div>
                <Clock className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Critical</p>
                  <p className="text-2xl font-bold">3</p>
                </div>
                <Bell className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Channels</p>
                  <p className="text-2xl font-bold">4</p>
                </div>
                <Mail className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All Notifications</TabsTrigger>
            <TabsTrigger value="channels">By Channel</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* All Notifications Tab */}
          <TabsContent value="all" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'notif-001',
                  type: 'violation_alert',
                  title: 'Critical Compliance Violation',
                  message: 'TRID disclosure missing on loan #12345',
                  severity: 'critical',
                  timestamp: '2026-03-03T10:30:00Z',
                  read: false,
                  channel: 'in-app',
                },
                {
                  id: 'notif-002',
                  type: 'regulatory_update',
                  title: 'New CFPB Guidance Released',
                  message: 'CFPB published new guidance on fair lending practices',
                  severity: 'medium',
                  timestamp: '2026-03-02T14:00:00Z',
                  read: false,
                  channel: 'email',
                },
                {
                  id: 'notif-003',
                  type: 'deadline_reminder',
                  title: 'Filing Deadline Approaching',
                  message: 'OCC quarterly report due in 5 days',
                  severity: 'high',
                  timestamp: '2026-03-01T09:00:00Z',
                  read: true,
                  channel: 'sms',
                },
              ].map((notif) => (
                <Card key={notif.id} className={notif.read ? 'opacity-75' : ''}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-lg">{notif.title}</p>
                          <Badge
                            className={
                              notif.severity === 'critical'
                                ? 'bg-red-600'
                                : notif.severity === 'high'
                                  ? 'bg-orange-600'
                                  : 'bg-yellow-600'
                            }
                          >
                            {notif.severity}
                          </Badge>
                        </div>
                        <p className="text-gray-600 text-sm">{notif.message}</p>
                      </div>
                      {!notif.read && (
                        <div className="w-3 h-3 rounded-full bg-blue-600 mt-1 ml-4"></div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{new Date(notif.timestamp).toLocaleString()}</span>
                      <Badge variant="outline">{notif.channel}</Badge>
                    </div>

                    <div className="flex gap-2 mt-4">
                      <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                        View
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        Dismiss
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* By Channel Tab */}
          <TabsContent value="channels" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { channel: 'Email', icon: Mail, count: 25, enabled: true, color: 'blue' },
                { channel: 'SMS', icon: MessageSquare, count: 15, enabled: true, color: 'green' },
                { channel: 'Push Notifications', icon: Smartphone, count: 20, enabled: true, color: 'purple' },
                { channel: 'In-App', icon: Bell, count: 30, enabled: true, color: 'orange' },
              ].map((ch) => (
                <Card key={ch.channel}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <ch.icon className={`h-6 w-6 text-${ch.color}-600`} />
                        <div>
                          <p className="font-semibold">{ch.channel}</p>
                          <p className="text-sm text-gray-600">{ch.count} notifications</p>
                        </div>
                      </div>
                      <Badge className={ch.enabled ? 'bg-green-600' : 'bg-gray-600'}>
                        {ch.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      Configure
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Notification Channels</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { channel: 'Email', enabled: true, frequency: 'Immediate' },
                  { channel: 'SMS', enabled: true, frequency: 'Daily' },
                  { channel: 'Push Notifications', enabled: true, frequency: 'Immediate' },
                  { channel: 'In-App', enabled: true, frequency: 'Real-time' },
                ].map((ch) => (
                  <div key={ch.channel} className="flex items-center justify-between border-b pb-4">
                    <div>
                      <p className="font-semibold">{ch.channel}</p>
                      <p className="text-sm text-gray-600">Frequency: {ch.frequency}</p>
                    </div>
                    <Button variant="outline" size="sm">
                      {ch.enabled ? 'Disable' : 'Enable'}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quiet Hours</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">Enable Quiet Hours</p>
                    <p className="text-sm text-gray-600">Suppress notifications during off-hours</p>
                  </div>
                  <Button variant="outline" size="sm">
                    Configure
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notification Types</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { type: 'Violation Alerts', enabled: true },
                  { type: 'Regulatory Updates', enabled: true },
                  { type: 'Deadline Reminders', enabled: true },
                  { type: 'Training Reminders', enabled: true },
                  { type: 'Leaderboard Updates', enabled: false },
                ].map((nt) => (
                  <div key={nt.type} className="flex items-center justify-between">
                    <span className="text-sm">{nt.type}</span>
                    <Badge className={nt.enabled ? 'bg-green-600' : 'bg-gray-600'}>
                      {nt.enabled ? 'On' : 'Off'}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Notification History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { date: '2026-03-03', count: 8, byType: { violations: 3, updates: 2, reminders: 3 } },
                  { date: '2026-03-02', count: 12, byType: { violations: 4, updates: 3, reminders: 5 } },
                  { date: '2026-03-01', count: 15, byType: { violations: 5, updates: 4, reminders: 6 } },
                ].map((day) => (
                  <div key={day.date} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{day.date}</p>
                      <Badge className="bg-blue-100 text-blue-800">{day.count} notifications</Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-sm text-gray-600">
                      <div>Violations: {day.byType.violations}</div>
                      <div>Updates: {day.byType.updates}</div>
                      <div>Reminders: {day.byType.reminders}</div>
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
