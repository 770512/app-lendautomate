'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Database,
  Plus,
  Download,
  Link2,
  CheckCircle,
  AlertCircle,
  Clock,
  Shield,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function DataExportIntegrationUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('exports');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Database className="h-8 w-8 text-purple-600" />
              <h1 className="text-3xl font-bold">Data Export & Integration</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              New Export
            </Button>
          </div>
          <p className="text-gray-600">Manage compliance data exports and third-party integrations</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Configurations</p>
                  <p className="text-2xl font-bold">3</p>
                </div>
                <Database className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Integrations</p>
                  <p className="text-2xl font-bold">2</p>
                </div>
                <Link2 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Records Exported</p>
                  <p className="text-2xl font-bold">12.9K</p>
                </div>
                <Download className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Success Rate</p>
                  <p className="text-2xl font-bold">100%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="exports">Export Configs</TabsTrigger>
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Export Configurations Tab */}
          <TabsContent value="exports" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'config-001',
                  name: 'Salesforce Compliance Export',
                  system: 'Salesforce',
                  frequency: 'Daily',
                  lastExport: '2 hours ago',
                  records: 1245,
                  status: 'active',
                },
                {
                  id: 'config-002',
                  name: 'Tableau Analytics Export',
                  system: 'Tableau',
                  frequency: 'Weekly',
                  lastExport: '3 days ago',
                  records: 5678,
                  status: 'active',
                },
                {
                  id: 'config-003',
                  name: 'Custom API Export',
                  system: 'Custom',
                  frequency: 'Manual',
                  lastExport: 'Never',
                  records: 0,
                  status: 'inactive',
                },
              ].map((config) => (
                <Card key={config.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{config.name}</p>
                        <p className="text-sm text-gray-600">Target: {config.system}</p>
                      </div>
                      <Badge className={config.status === 'active' ? 'bg-green-600' : 'bg-gray-600'}>
                        {config.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Frequency</p>
                        <p className="font-semibold text-sm">{config.frequency}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Last Export</p>
                        <p className="font-semibold text-sm">{config.lastExport}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Records</p>
                        <p className="font-semibold text-sm">{config.records.toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <Download className="h-4 w-4 mr-2" />
                        Export Now
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Integrations Tab */}
          <TabsContent value="integrations" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'integration-001',
                  name: 'Salesforce Integration',
                  system: 'Salesforce',
                  endpoint: 'api.salesforce.com',
                  status: 'active',
                  lastSync: '2 hours ago',
                  records: 1245,
                },
                {
                  id: 'integration-002',
                  name: 'Tableau Integration',
                  system: 'Tableau',
                  endpoint: 'api.tableau.com',
                  status: 'active',
                  lastSync: '3 days ago',
                  records: 5678,
                },
                {
                  id: 'integration-003',
                  name: 'Power BI Integration',
                  system: 'Power BI',
                  endpoint: 'api.powerbi.com',
                  status: 'inactive',
                  lastSync: 'Never',
                  records: 0,
                },
              ].map((integration) => (
                <Card key={integration.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{integration.name}</p>
                        <p className="text-sm text-gray-600">Endpoint: {integration.endpoint}</p>
                      </div>
                      <Badge className={integration.status === 'active' ? 'bg-green-600' : 'bg-gray-600'}>
                        {integration.status === 'active' ? 'Connected' : 'Disconnected'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Last Sync</p>
                        <p className="font-semibold text-sm">{integration.lastSync}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Records</p>
                        <p className="font-semibold text-sm">{integration.records.toLocaleString()}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Auth</p>
                        <p className="font-semibold text-sm flex items-center gap-1">
                          <Shield className="h-3 w-3" />
                          OAuth2
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        Test Connection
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
                <CardTitle>Export & Sync History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'hist-001',
                    action: 'Export to Salesforce',
                    status: 'completed',
                    time: '2 hours ago',
                    records: 1245,
                  },
                  {
                    id: 'hist-002',
                    action: 'Sync from Tableau',
                    status: 'completed',
                    time: '3 days ago',
                    records: 5678,
                  },
                  {
                    id: 'hist-003',
                    action: 'Export to Salesforce',
                    status: 'completed',
                    time: '1 week ago',
                    records: 1156,
                  },
                  {
                    id: 'hist-004',
                    action: 'Sync from Tableau',
                    status: 'failed',
                    time: '2 weeks ago',
                    records: 0,
                  },
                ].map((item) => (
                  <div key={item.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{item.action}</p>
                      <Badge className={item.status === 'completed' ? 'bg-green-600' : 'bg-red-600'}>
                        {item.status === 'completed' ? 'Success' : 'Failed'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="text-sm text-gray-600">
                        <Clock className="h-3 w-3 inline mr-1" />
                        {item.time}
                      </div>
                      <div className="text-sm text-gray-600 text-right">
                        {item.records.toLocaleString()} records
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Security & Compliance */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Security & Compliance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border rounded-lg p-4">
                <p className="font-semibold mb-2 flex items-center gap-2">
                  <Shield className="h-5 w-5 text-green-600" />
                  Encryption
                </p>
                <p className="text-sm text-gray-600">AES-256 encryption enabled for all exports</p>
              </div>

              <div className="border rounded-lg p-4">
                <p className="font-semibold mb-2 flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Audit Logging
                </p>
                <p className="text-sm text-gray-600">All exports logged for compliance tracking</p>
              </div>

              <div className="border rounded-lg p-4">
                <p className="font-semibold mb-2 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-green-600" />
                  Data Retention
                </p>
                <p className="text-sm text-gray-600">7-year retention policy for audit trails</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
