'use client';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Download,
  Smartphone,
  Apple,
  Play,
  Settings,
  Bell,
  Lock,
  HardDrive,
  Wifi,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function MobileAppWrapperUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('overview');
  const [appVersion] = useState('1.0.0');
  const [buildNumber] = useState(1);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Smartphone className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Mobile App Wrapper</h1>
          </div>
          <p className="text-gray-600">
            Manage native iOS/Android app distribution and configuration
          </p>
        </div>

        {/* App Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Current Version</p>
                  <p className="text-2xl font-bold">{appVersion}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Build Number</p>
                  <p className="text-2xl font-bold">{buildNumber}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Update Available</p>
                  <p className="text-2xl font-bold">No</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="stores">App Stores</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Configuration</CardTitle>
                <CardDescription>Current app setup and features</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <h3 className="font-semibold mb-3">Enabled Features</h3>
                    <ul className="space-y-2">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Offline Mode</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Push Notifications</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Biometric Auth</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Camera Access</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Location Access</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">Voice Recording</span>
                      </li>
                    </ul>
                  </div>

                  <div className="border rounded-lg p-4">
                    <h3 className="font-semibold mb-3">Required Permissions</h3>
                    <ul className="space-y-2">
                      <li className="flex items-center gap-2">
                        <Badge className="bg-red-600">Required</Badge>
                        <span className="text-sm">Camera</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge className="bg-red-600">Required</Badge>
                        <span className="text-sm">Location</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge className="bg-red-600">Required</Badge>
                        <span className="text-sm">Microphone</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge className="bg-red-600">Required</Badge>
                        <span className="text-sm">Storage</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge className="bg-yellow-600">Optional</Badge>
                        <span className="text-sm">Contacts</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Device Requirements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">iOS</p>
                    <p className="font-semibold">iOS 14.0 or later</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Android</p>
                    <p className="font-semibold">Android 8.0 or later</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Minimum RAM</p>
                    <p className="font-semibold">2 GB</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Storage Required</p>
                    <p className="font-semibold">150 MB</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* App Stores Tab */}
          <TabsContent value="stores" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Store Distribution</CardTitle>
                <CardDescription>Download links and store information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded-lg p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Apple className="h-8 w-8 text-gray-900" />
                      <div>
                        <h3 className="font-semibold">Apple App Store</h3>
                        <p className="text-sm text-gray-600">iOS 14.0+</p>
                      </div>
                    </div>
                    <Badge className="bg-green-600">Available</Badge>
                  </div>
                  <div className="space-y-2 mb-4">
                    <p className="text-sm">
                      <strong>App ID:</strong> com.lendautomate.compliance
                    </p>
                    <p className="text-sm">
                      <strong>Rating:</strong> 4.8/5 (245 reviews)
                    </p>
                    <p className="text-sm">
                      <strong>Downloads:</strong> 12,500+
                    </p>
                  </div>
                  <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                    <Apple className="h-4 w-4 mr-2" />
                    Download on App Store
                  </Button>
                </div>

                <div className="border rounded-lg p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Play className="h-8 w-8 text-green-600" />
                      <div>
                        <h3 className="font-semibold">Google Play Store</h3>
                        <p className="text-sm text-gray-600">Android 8.0+</p>
                      </div>
                    </div>
                    <Badge className="bg-green-600">Available</Badge>
                  </div>
                  <div className="space-y-2 mb-4">
                    <p className="text-sm">
                      <strong>App ID:</strong> com.lendautomate.compliance
                    </p>
                    <p className="text-sm">
                      <strong>Rating:</strong> 4.7/5 (189 reviews)
                    </p>
                    <p className="text-sm">
                      <strong>Downloads:</strong> 9,800+
                    </p>
                  </div>
                  <Button className="w-full bg-green-600 hover:bg-green-700 text-white">
                    <Play className="h-4 w-4 mr-2" />
                    Download on Google Play
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Settings</CardTitle>
                <CardDescription>Configure app behavior and features</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Bell className="h-4 w-4" />
                        Push Notifications
                      </h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Receive real-time alerts and compliance notifications
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Lock className="h-4 w-4" />
                        Biometric Authentication
                      </h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Use fingerprint or face recognition for app access
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold flex items-center gap-2">
                        <HardDrive className="h-4 w-4" />
                        Offline Mode
                      </h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Work offline and sync when connection is restored
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Wifi className="h-4 w-4" />
                        Network Settings
                      </h3>
                      <Badge className="bg-blue-600">Configured</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Configure API endpoints and network timeouts
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>App Analytics</CardTitle>
                <CardDescription>Usage statistics and performance metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Total Sessions</p>
                    <p className="text-3xl font-bold">156</p>
                    <p className="text-xs text-gray-500 mt-2">28 this week</p>
                  </div>

                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Avg Session Duration</p>
                    <p className="text-3xl font-bold">12m</p>
                    <p className="text-xs text-gray-500 mt-2">Per user</p>
                  </div>

                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Crash-Free Users</p>
                    <p className="text-3xl font-bold">100%</p>
                    <p className="text-xs text-gray-500 mt-2">0 crashes this week</p>
                  </div>

                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Avg Load Time</p>
                    <p className="text-3xl font-bold">1.2s</p>
                    <p className="text-xs text-gray-500 mt-2">App startup</p>
                  </div>
                </div>

                <div className="border rounded-lg p-4">
                  <h3 className="font-semibold mb-3">Feature Usage</h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Offline Mode</span>
                      <span className="text-sm font-semibold">45 uses</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Field Inspection</span>
                      <span className="text-sm font-semibold">23 uses</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Voice Reporting</span>
                      <span className="text-sm font-semibold">67 uses</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Push Notifications</span>
                      <span className="text-sm font-semibold">234 received</span>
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
