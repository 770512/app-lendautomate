'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, Bell, Settings, Eye, EyeOff } from 'lucide-react';

export default function WebhookConfigurationUI() {
  const [activeTab, setActiveTab] = useState('subscriptions');
  const [showUrl, setShowUrl] = useState(false);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Webhook Configuration</h1>
        <p className="text-gray-600 mt-2">Manage regulatory webhook subscriptions and real-time alerts</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="events">Recent Events</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="statistics">Statistics</TabsTrigger>
        </TabsList>

        {/* Subscriptions Tab */}
        <TabsContent value="subscriptions">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Webhook Subscriptions</CardTitle>
                <CardDescription>Configure which regulatory bodies send webhooks to your system</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    name: 'CFPB',
                    description: 'Consumer Financial Protection Bureau',
                    enabled: true,
                    status: 'connected',
                    lastEvent: '2 hours ago',
                    eventCount: 18,
                  },
                  {
                    name: 'OCC',
                    description: 'Office of the Comptroller of the Currency',
                    enabled: true,
                    status: 'connected',
                    lastEvent: '5 hours ago',
                    eventCount: 15,
                  },
                  {
                    name: 'FHFA',
                    description: 'Federal Housing Finance Agency',
                    enabled: true,
                    status: 'connected',
                    lastEvent: '1 day ago',
                    eventCount: 5,
                  },
                  {
                    name: 'State Regulators',
                    description: 'State-level regulatory bodies',
                    enabled: false,
                    status: 'disconnected',
                    lastEvent: null,
                    eventCount: 0,
                  },
                ].map((subscription) => (
                  <div key={subscription.name} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-medium">{subscription.name}</p>
                        <p className="text-sm text-gray-600">{subscription.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={
                            subscription.status === 'connected'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }
                        >
                          {subscription.status === 'connected' ? (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Connected
                            </>
                          ) : (
                            <>
                              <AlertCircle className="h-3 w-3 mr-1" />
                              Disconnected
                            </>
                          )}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          className={subscription.enabled ? 'bg-red-50' : 'bg-green-50'}
                        >
                          {subscription.enabled ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </div>
                    {subscription.enabled && (
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>Last event: {subscription.lastEvent}</p>
                        <p>Total events received: {subscription.eventCount}</p>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Priority Filter</CardTitle>
                <CardDescription>Configure which event priorities trigger automatic compliance checks</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { label: 'All events', value: 'all', description: 'Check all incoming events' },
                    {
                      label: 'Medium and above',
                      value: 'medium_and_above',
                      description: 'Check medium, high, and critical events',
                    },
                    {
                      label: 'High and above',
                      value: 'high_and_above',
                      description: 'Check high and critical events (recommended)',
                      recommended: true,
                    },
                    {
                      label: 'Critical only',
                      value: 'critical_only',
                      description: 'Check only critical events',
                    },
                  ].map((option) => (
                    <div key={option.value} className="flex items-start gap-3 p-3 border rounded-lg">
                      <input
                        type="radio"
                        name="priority"
                        value={option.value}
                        defaultChecked={option.value === 'high_and_above'}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-sm">{option.label}</p>
                        <p className="text-xs text-gray-600">{option.description}</p>
                      </div>
                      {option.recommended && <Badge className="bg-blue-100 text-blue-800">Recommended</Badge>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notification Channels</CardTitle>
                <CardDescription>Select how you want to be notified of webhook events</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { label: 'Email', enabled: true, icon: '📧' },
                    { label: 'In-App Notifications', enabled: true, icon: '🔔' },
                    { label: 'SMS', enabled: false, icon: '📱' },
                    { label: 'Slack', enabled: false, icon: '💬' },
                  ].map((channel) => (
                    <div key={channel.label} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{channel.icon}</span>
                        <p className="font-medium text-sm">{channel.label}</p>
                      </div>
                      <input type="checkbox" defaultChecked={channel.enabled} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Recent Events Tab */}
        <TabsContent value="events">
          <Card>
            <CardHeader>
              <CardTitle>Recent Webhook Events</CardTitle>
              <CardDescription>Latest regulatory updates received</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'cfpb-001',
                  source: 'CFPB',
                  title: 'Updated Fair Lending Guidance',
                  priority: 'high',
                  timestamp: '2 hours ago',
                  processed: true,
                  complianceCheckTriggered: true,
                },
                {
                  id: 'occ-001',
                  source: 'OCC',
                  title: 'Capital Requirements Update',
                  priority: 'critical',
                  timestamp: '5 hours ago',
                  processed: true,
                  complianceCheckTriggered: true,
                },
                {
                  id: 'cfpb-002',
                  source: 'CFPB',
                  title: 'Enforcement Action Against Lender',
                  priority: 'high',
                  timestamp: '1 day ago',
                  processed: true,
                  complianceCheckTriggered: true,
                },
                {
                  id: 'fhfa-001',
                  source: 'FHFA',
                  title: 'Loan Level Price Adjustment Update',
                  priority: 'medium',
                  timestamp: '3 days ago',
                  processed: true,
                  complianceCheckTriggered: false,
                },
              ].map((event) => (
                <div key={event.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className="bg-blue-100 text-blue-800">{event.source}</Badge>
                        <Badge
                          className={
                            event.priority === 'critical'
                              ? 'bg-red-100 text-red-800'
                              : event.priority === 'high'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-yellow-100 text-yellow-800'
                          }
                        >
                          {event.priority}
                        </Badge>
                      </div>
                      <p className="font-medium">{event.title}</p>
                      <p className="text-xs text-gray-600 mt-1">{event.timestamp}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {event.processed && (
                        <Badge className="bg-green-100 text-green-800">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Processed
                        </Badge>
                      )}
                      {event.complianceCheckTriggered && (
                        <Badge className="bg-purple-100 text-purple-800">
                          <Bell className="h-3 w-3 mr-1" />
                          Check Triggered
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Details
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Webhook Endpoint</CardTitle>
                <CardDescription>Your unique webhook URL for receiving regulatory updates</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                    <code className="text-sm font-mono text-gray-700 break-all">
                      {showUrl
                        ? 'https://app.mortgageautomator.com/api/webhooks/regulatory'
                        : '••••••••••••••••••••••••••••••••••••••••'}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowUrl(!showUrl)}
                    >
                      {showUrl ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <Button className="w-full">Copy URL</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Webhook Secret</CardTitle>
                <CardDescription>Used to verify webhook authenticity</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                  <code className="text-sm font-mono text-gray-700">••••••••••••••••••••••••••••••••</code>
                  <Button variant="ghost" size="sm">
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
                <Button variant="outline" className="w-full">
                  Rotate Secret
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Webhook Testing</CardTitle>
                <CardDescription>Send test webhooks to verify your endpoint</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {['CFPB', 'OCC', 'FHFA'].map((source) => (
                  <Button key={source} variant="outline" className="w-full">
                    Send Test Webhook from {source}
                  </Button>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="statistics">
          <div className="grid grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Total Webhooks</p>
                  <p className="text-2xl font-bold">42</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Unprocessed</p>
                  <p className="text-2xl font-bold">3</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Compliance Checks</p>
                  <p className="text-2xl font-bold">28</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Avg Processing</p>
                  <p className="text-2xl font-bold">2.3s</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Webhooks by Source</CardTitle>
              <CardDescription>Distribution of webhook events by regulatory body</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { source: 'CFPB', count: 18, percentage: 43 },
                  { source: 'OCC', count: 15, percentage: 36 },
                  { source: 'FHFA', count: 5, percentage: 12 },
                  { source: 'State', count: 4, percentage: 9 },
                ].map((item) => (
                  <div key={item.source} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <p className="font-medium">{item.source}</p>
                      <p className="text-gray-600">{item.count} events ({item.percentage}%)</p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
