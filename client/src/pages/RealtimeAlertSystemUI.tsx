'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Bell,
  AlertTriangle,
  Volume2,
  Settings,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function RealtimeAlertSystemUI() {
  const helpTemplate = useHelpTemplate('notifications');
  const [activeTab, setActiveTab] = useState('alerts');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Bell className="h-8 w-8 text-red-600" />
            <h1 className="text-3xl font-bold">Real-Time Alert System</h1>
          </div>
          <p className="text-gray-600">
            WebSocket-based alerts with sound notifications and escalation workflows
          </p>
        </div>

        {/* Alert Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Active Alerts</p>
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
                  <p className="text-sm text-gray-600">Critical</p>
                  <p className="text-2xl font-bold text-red-600">1</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Avg Response Time</p>
                  <p className="text-2xl font-bold">15 min</p>
                </div>
                <Clock className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">This Month</p>
                  <p className="text-2xl font-bold">45</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="alerts">Active Alerts</TabsTrigger>
            <TabsTrigger value="rules">Alert Rules</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          {/* Active Alerts Tab */}
          <TabsContent value="alerts" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Active Alerts</CardTitle>
                <CardDescription>3 alerts requiring attention</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'alert-001',
                    title: 'Critical: Missing TRID Disclosure',
                    violation: 'viol-001',
                    loan: 'LOAN-2024-001',
                    severity: 'critical',
                    time: '5 minutes ago',
                    recipients: 5,
                    acknowledged: 2,
                  },
                  {
                    id: 'alert-002',
                    title: 'High: Fair Lending Concern',
                    violation: 'viol-002',
                    loan: 'LOAN-2024-002',
                    severity: 'high',
                    time: '10 minutes ago',
                    recipients: 4,
                    acknowledged: 1,
                  },
                  {
                    id: 'alert-003',
                    title: 'Medium: Documentation Error',
                    violation: 'viol-003',
                    loan: 'LOAN-2024-003',
                    severity: 'medium',
                    time: '30 minutes ago',
                    recipients: 3,
                    acknowledged: 3,
                  },
                ].map((alert) => (
                  <div
                    key={alert.id}
                    className={`border rounded-lg p-4 ${
                      alert.severity === 'critical'
                        ? 'border-red-600 bg-red-50'
                        : alert.severity === 'high'
                          ? 'border-yellow-600 bg-yellow-50'
                          : 'border-blue-600 bg-blue-50'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{alert.title}</p>
                        <p className="text-sm text-gray-600">
                          {alert.loan} • {alert.time}
                        </p>
                      </div>
                      <Badge
                        className={
                          alert.severity === 'critical'
                            ? 'bg-red-600'
                            : alert.severity === 'high'
                              ? 'bg-yellow-600'
                              : 'bg-blue-600'
                        }
                      >
                        {alert.severity.toUpperCase()}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div className="bg-white rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Recipients</p>
                        <p className="text-sm font-semibold">{alert.recipients}</p>
                      </div>
                      <div className="bg-white rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Acknowledged</p>
                        <p className="text-sm font-semibold">{alert.acknowledged}</p>
                      </div>
                      <div className="bg-white rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Pending</p>
                        <p className="text-sm font-semibold">{alert.recipients - alert.acknowledged}</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Acknowledge
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        Escalate
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Alert Rules Tab */}
          <TabsContent value="rules" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Alert Rules</CardTitle>
                <CardDescription>Configure alert triggers and recipients</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    violation: 'Disclosure Error',
                    severity: 'critical',
                    recipients: 'compliance@lendautomate.com',
                    sound: true,
                    escalation: '15 min',
                  },
                  {
                    violation: 'Fair Lending',
                    severity: 'critical',
                    recipients: 'compliance@lendautomate.com, ceo@lendautomate.com',
                    sound: true,
                    escalation: '10 min',
                  },
                  {
                    violation: 'Documentation',
                    severity: 'high',
                    recipients: 'compliance@lendautomate.com',
                    sound: false,
                    escalation: '30 min',
                  },
                ].map((rule, idx) => (
                  <div key={idx} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{rule.violation}</p>
                        <p className="text-sm text-gray-600">{rule.recipients}</p>
                      </div>
                      <Badge
                        className={
                          rule.severity === 'critical' ? 'bg-red-600' : 'bg-yellow-600'
                        }
                      >
                        {rule.severity}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Sound</p>
                        <p className="text-sm font-semibold">{rule.sound ? 'Enabled' : 'Disabled'}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Escalation</p>
                        <p className="text-sm font-semibold">{rule.escalation}</p>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      Edit Rule
                    </Button>
                  </div>
                ))}

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  Add New Rule
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Alert Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    { label: 'Email Notifications', enabled: true },
                    { label: 'Push Notifications', enabled: true },
                    { label: 'SMS Notifications', enabled: false },
                    { label: 'Sound Notifications', enabled: true },
                    { label: 'Desktop Notifications', enabled: true },
                    { label: 'Slack Notifications', enabled: false },
                  ].map((pref) => (
                    <div key={pref.label} className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="font-semibold">{pref.label}</span>
                      <input
                        type="checkbox"
                        defaultChecked={pref.enabled}
                        className="w-5 h-5 rounded"
                      />
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Quiet Hours</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-semibold">Start Time</label>
                      <input type="time" defaultValue="18:00" className="w-full mt-1 px-3 py-2 border rounded-lg" />
                    </div>
                    <div>
                      <label className="text-sm font-semibold">End Time</label>
                      <input type="time" defaultValue="08:00" className="w-full mt-1 px-3 py-2 border rounded-lg" />
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Minimum Alert Severity</p>
                  <select className="w-full px-3 py-2 border rounded-lg">
                    <option>Low</option>
                    <option selected>Medium</option>
                    <option>High</option>
                    <option>Critical</option>
                  </select>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  Save Preferences
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Alert Trends</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    { date: 'Mar 1', critical: 1, high: 3, medium: 5, low: 2 },
                    { date: 'Mar 2', critical: 0, high: 2, medium: 4, low: 3 },
                    { date: 'Mar 3', critical: 2, high: 4, medium: 6, low: 1 },
                  ].map((day) => (
                    <div key={day.date} className="border rounded-lg p-4">
                      <p className="font-semibold mb-3">{day.date}</p>
                      <div className="grid grid-cols-4 gap-2">
                        <div className="bg-red-50 rounded p-2 text-center">
                          <p className="text-xs text-gray-600">Critical</p>
                          <p className="text-lg font-bold text-red-600">{day.critical}</p>
                        </div>
                        <div className="bg-yellow-50 rounded p-2 text-center">
                          <p className="text-xs text-gray-600">High</p>
                          <p className="text-lg font-bold text-yellow-600">{day.high}</p>
                        </div>
                        <div className="bg-blue-50 rounded p-2 text-center">
                          <p className="text-xs text-gray-600">Medium</p>
                          <p className="text-lg font-bold text-blue-600">{day.medium}</p>
                        </div>
                        <div className="bg-green-50 rounded p-2 text-center">
                          <p className="text-xs text-gray-600">Low</p>
                          <p className="text-lg font-bold text-green-600">{day.low}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">This Month</p>
                      <p className="text-2xl font-bold">45</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Trend</p>
                      <p className="text-2xl font-bold text-yellow-600">↑ 5.2%</p>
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
