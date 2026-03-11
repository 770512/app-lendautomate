'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, Download, Smartphone, Wifi, WifiOff, AlertTriangle, CheckCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function MobileComplianceAppUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('overview');
  const [offlineMode, setOfflineMode] = useState(false);

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Mobile Compliance Officer App</h1>
        <p className="text-gray-600 mt-2">iOS/Android app for real-time alerts and offline loan approval</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
          <TabsTrigger value="loans">Loans</TabsTrigger>
          <TabsTrigger value="offline">Offline</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            {/* Mobile Dashboard */}
            <Card>
              <CardHeader>
                <CardTitle>Mobile Dashboard</CardTitle>
                <CardDescription>Quick summary of pending items</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">5</p>
                    <p className="text-xs text-gray-600">Pending Review</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">2</p>
                    <p className="text-xs text-red-600">Critical Alerts</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">8</p>
                    <p className="text-xs text-gray-600">Flagged Loans</p>
                  </div>
                </div>

                <div className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium">Sync Status</p>
                    <Badge className="bg-green-100 text-green-800">
                      <Wifi className="h-3 w-3 mr-1" />
                      Connected
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600">Last synced: 5 minutes ago</p>
                </div>
              </CardContent>
            </Card>

            {/* App Features */}
            <Card>
              <CardHeader>
                <CardTitle>App Features</CardTitle>
                <CardDescription>Available on iOS and Android</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    feature: 'Real-Time Alerts',
                    description: 'Instant push notifications for compliance flags',
                    icon: '🔔',
                  },
                  {
                    feature: 'Offline Mode',
                    description: 'Review loans and take actions without internet',
                    icon: '📱',
                  },
                  {
                    feature: 'One-Tap Approval',
                    description: 'Approve or reject loans with a single tap',
                    icon: '✅',
                  },
                  {
                    feature: 'Sync Automatically',
                    description: 'Actions sync when connection is restored',
                    icon: '🔄',
                  },
                ].map((item) => (
                  <div key={item.feature} className="p-3 border rounded-lg">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl">{item.icon}</span>
                      <div>
                        <p className="font-medium text-sm">{item.feature}</p>
                        <p className="text-xs text-gray-600">{item.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Download Links */}
            <Card>
              <CardHeader>
                <CardTitle>Download App</CardTitle>
                <CardDescription>Available on iOS and Android</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full gap-2">
                  <Download className="h-4 w-4" />
                  Download iOS App
                </Button>
                <Button className="w-full gap-2" variant="outline">
                  <Download className="h-4 w-4" />
                  Download Android App
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts">
          <Card>
            <CardHeader>
              <CardTitle>Real-Time Alerts</CardTitle>
              <CardDescription>Compliance flags requiring immediate attention</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'alert-001',
                  loanId: 'LOAN-001',
                  type: 'Pricing Disparity',
                  severity: 'high',
                  title: 'Pricing Disparity Flagged',
                  description: 'APR 0.5% higher than comparable applicants',
                  time: '3 hours ago',
                  read: false,
                },
                {
                  id: 'alert-002',
                  loanId: 'LOAN-002',
                  type: 'Fair Lending',
                  severity: 'critical',
                  title: 'Fair Lending Concern',
                  description: 'Potential disparate treatment detected',
                  time: '7 hours ago',
                  read: false,
                },
                {
                  id: 'alert-003',
                  loanId: 'LOAN-003',
                  type: 'Documentation',
                  severity: 'medium',
                  title: 'Documentation Required',
                  description: 'Employment verification not provided',
                  time: '1 day ago',
                  read: true,
                },
              ].map((alert) => (
                <div key={alert.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{alert.title}</p>
                      <p className="text-sm text-gray-600">{alert.loanId}</p>
                    </div>
                    <Badge
                      className={
                        alert.severity === 'critical'
                          ? 'bg-red-100 text-red-800'
                          : alert.severity === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {alert.severity}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">{alert.description}</p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-gray-500">{alert.time}</p>
                    <Button size="sm">View Loan</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Loans Tab */}
        <TabsContent value="loans">
          <Card>
            <CardHeader>
              <CardTitle>Loans for Review</CardTitle>
              <CardDescription>Flagged loans pending compliance approval</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  loanId: 'LOAN-001',
                  applicant: 'John Smith',
                  amount: '$350,000',
                  rate: '6.5%',
                  flags: 1,
                  risk: 'High',
                },
                {
                  loanId: 'LOAN-002',
                  applicant: 'Jane Doe',
                  amount: '$425,000',
                  rate: '6.75%',
                  flags: 2,
                  risk: 'Critical',
                },
              ].map((loan) => (
                <div key={loan.loanId} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{loan.applicant}</p>
                      <p className="text-sm text-gray-600">{loan.loanId}</p>
                    </div>
                    <Badge className="bg-red-100 text-red-800">{loan.risk}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm mb-3">
                    <div>
                      <p className="text-gray-600">Amount</p>
                      <p className="font-medium">{loan.amount}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Rate</p>
                      <p className="font-medium">{loan.rate}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Flags</p>
                      <p className="font-medium">{loan.flags}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1">
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1">
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Offline Tab */}
        <TabsContent value="offline">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Offline Mode</CardTitle>
                <CardDescription>Work without internet connection</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 border rounded-lg bg-blue-50">
                  <div className="flex items-center gap-2 mb-2">
                    {offlineMode ? (
                      <>
                        <WifiOff className="h-4 w-4 text-red-600" />
                        <p className="font-medium">Offline Mode Active</p>
                      </>
                    ) : (
                      <>
                        <Wifi className="h-4 w-4 text-green-600" />
                        <p className="font-medium">Online</p>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">
                    {offlineMode
                      ? 'You can review loans and take actions. Changes will sync when you reconnect.'
                      : 'You are connected to the internet. Offline mode is available if connection is lost.'}
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <p className="font-medium mb-2">Offline Data</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <p>Loans Downloaded</p>
                      <p className="font-medium">12</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <p>Storage Used</p>
                      <p className="font-medium">45 MB</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <p>Last Sync</p>
                      <p className="font-medium">5 minutes ago</p>
                    </div>
                  </div>
                </div>

                <Button className="w-full">Sync Now</Button>

                <div className="p-4 border rounded-lg bg-yellow-50">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-sm">Pending Actions</p>
                      <p className="text-xs text-gray-600">1 action waiting to sync</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pending Offline Actions</CardTitle>
                <CardDescription>Actions taken offline waiting to sync</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  {
                    loanId: 'LOAN-001',
                    action: 'Flagged as Resolved',
                    time: '3 hours ago',
                    synced: false,
                  },
                ].map((item) => (
                  <div key={item.loanId} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{item.loanId}</p>
                        <p className="text-xs text-gray-600">{item.action}</p>
                      </div>
                      <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>App Settings</CardTitle>
              <CardDescription>Configure notifications and preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-medium mb-3">Notifications</h3>
                <div className="space-y-2">
                  {[
                    { label: 'Critical Alerts', enabled: true },
                    { label: 'High Priority Alerts', enabled: true },
                    { label: 'Medium Priority Alerts', enabled: false },
                    { label: 'Daily Digest', enabled: true },
                  ].map((item) => (
                    <label key={item.label} className="flex items-center gap-2">
                      <input type="checkbox" defaultChecked={item.enabled} />
                      <span className="text-sm">{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-3">Quiet Hours</h3>
                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" defaultChecked />
                    <span className="text-sm">Enable Quiet Hours</span>
                  </label>
                  <div className="pl-6 space-y-2">
                    <div>
                      <label className="text-sm text-gray-600">Start Time</label>
                      <input type="time" defaultValue="18:00" className="w-full px-2 py-1 border rounded" />
                    </div>
                    <div>
                      <label className="text-sm text-gray-600">End Time</label>
                      <input type="time" defaultValue="08:00" className="w-full px-2 py-1 border rounded" />
                    </div>
                  </div>
                </div>
              </div>

              <Button className="w-full">Save Settings</Button>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>App Version</CardTitle>
              <CardDescription>Current version and updates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-medium text-sm">Current Version</p>
                  <p className="text-xs text-gray-600">v1.0.0</p>
                </div>
                <p className="font-medium">Latest</p>
              </div>
              <Button className="w-full" variant="outline">
                Check for Updates
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
