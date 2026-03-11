'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Smartphone,
  Download,
  Settings,
  RefreshCw,
  HardDrive,
  AlertCircle,
  CheckCircle,
  Zap,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function NativeMobileAppUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Smartphone className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Native Mobile App</h1>
          </div>
          <p className="text-gray-600">
            iOS/Android native app with offline-first architecture
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="offline">Offline Mode</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Total Installs</p>
                      <p className="text-2xl font-bold">1,245</p>
                    </div>
                    <Download className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Active Users</p>
                      <p className="text-2xl font-bold">892</p>
                    </div>
                    <Zap className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Crash Rate</p>
                      <p className="text-2xl font-bold">0.2%</p>
                    </div>
                    <CheckCircle className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>App Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'App ID', value: 'com.lendautomate.compliance' },
                    { label: 'Version', value: '1.0.0' },
                    { label: 'Build Number', value: '1' },
                    { label: 'Min iOS', value: '14.0' },
                    { label: 'Min Android', value: '10' },
                    { label: 'Environment', value: 'Production' },
                  ].map((item) => (
                    <div key={item.label} className="border rounded-lg p-3">
                      <p className="text-xs text-gray-600 mb-1">{item.label}</p>
                      <p className="font-semibold text-sm">{item.value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Capabilities</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { feature: 'Camera Access', enabled: true },
                  { feature: 'GPS Location', enabled: true },
                  { feature: 'Microphone', enabled: true },
                  { feature: 'Offline Storage', enabled: true },
                  { feature: 'Push Notifications', enabled: true },
                  { feature: 'Background Sync', enabled: true },
                ].map((item) => (
                  <div key={item.feature} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span className="text-sm font-semibold">{item.feature}</span>
                    {item.enabled ? (
                      <Badge className="bg-green-600">Enabled</Badge>
                    ) : (
                      <Badge className="bg-gray-600">Disabled</Badge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Distribution Tab */}
          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Store Distribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    platform: 'Apple App Store',
                    status: 'Published',
                    version: '1.0.0',
                    link: 'https://apps.apple.com/app/lendautomate',
                  },
                  {
                    platform: 'Google Play Store',
                    status: 'Published',
                    version: '1.0.0',
                    link: 'https://play.google.com/store/apps/details?id=com.lendautomate',
                  },
                  {
                    platform: 'Enterprise Distribution',
                    status: 'Available',
                    version: '1.0.0',
                    link: 'https://enterprise.lendautomate.com/app',
                  },
                ].map((store) => (
                  <div key={store.platform} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-semibold">{store.platform}</p>
                        <p className="text-sm text-gray-600">Version {store.version}</p>
                      </div>
                      <Badge className="bg-green-600">{store.status}</Badge>
                    </div>
                    <Button variant="outline" size="sm" className="w-full">
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Release Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { version: '1.0.0', status: 'Current', releaseDate: 'Mar 1, 2026' },
                  { version: '0.9.0', status: 'Previous', releaseDate: 'Feb 15, 2026' },
                  { version: '0.8.0', status: 'Archived', releaseDate: 'Feb 1, 2026' },
                ].map((release) => (
                  <div key={release.version} className="border rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">v{release.version}</p>
                      <p className="text-xs text-gray-600">{release.releaseDate}</p>
                    </div>
                    <Badge className={release.status === 'Current' ? 'bg-blue-600' : 'bg-gray-600'}>
                      {release.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Offline Mode Tab */}
          <TabsContent value="offline" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Offline Storage Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {[
                    { item: 'Violations', stored: 12, synced: 10, pending: 2 },
                    { item: 'Inspections', stored: 8, synced: 8, pending: 0 },
                    { item: 'Photos', stored: 45, synced: 40, pending: 5 },
                    { item: 'Notes', stored: 23, synced: 20, pending: 3 },
                  ].map((storage) => (
                    <div key={storage.item} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-semibold">{storage.item}</p>
                        <div className="flex gap-2">
                          <Badge className="bg-blue-600">{storage.stored} stored</Badge>
                          <Badge className="bg-green-600">{storage.synced} synced</Badge>
                          {storage.pending > 0 && (
                            <Badge className="bg-yellow-600">{storage.pending} pending</Badge>
                          )}
                        </div>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${(storage.synced / storage.stored) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Storage Used</p>
                      <p className="text-lg font-bold">245 MB</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Storage Limit</p>
                      <p className="text-lg font-bold">500 MB</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Usage</p>
                      <p className="text-lg font-bold">49%</p>
                    </div>
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Sync Now
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Offline Features</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { feature: 'View Violations', available: true },
                  { feature: 'Create Inspections', available: true },
                  { feature: 'Capture Photos', available: true },
                  { feature: 'Record Notes', available: true },
                  { feature: 'View Alerts', available: false },
                  { feature: 'Real-Time Sync', available: false },
                ].map((feature) => (
                  <div key={feature.feature} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span className="text-sm font-semibold">{feature.feature}</span>
                    {feature.available ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-gray-400" />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Analytics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { metric: 'Daily Active Users', value: '456' },
                    { metric: 'Avg Session Duration', value: '20 min' },
                    { metric: 'Crash Rate', value: '0.2%' },
                    { metric: 'Retention (7 days)', value: '78%' },
                  ].map((item) => (
                    <div key={item.metric} className="border rounded-lg p-4 text-center">
                      <p className="text-sm text-gray-600 mb-2">{item.metric}</p>
                      <p className="text-2xl font-bold">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Top Features Used</p>
                  <div className="space-y-2">
                    {[
                      { feature: 'View Violations', usage: 85 },
                      { feature: 'Create Inspection', usage: 72 },
                      { feature: 'Capture Photo', usage: 68 },
                      { feature: 'Record Notes', usage: 55 },
                    ].map((item) => (
                      <div key={item.feature} className="flex items-center justify-between">
                        <span className="text-sm">{item.feature}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-32 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${item.usage}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-semibold w-8 text-right">{item.usage}%</span>
                        </div>
                      </div>
                    ))}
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
