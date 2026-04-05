import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, AlertCircle, Clock, RefreshCw, Settings } from 'lucide-react';

const integrations = [
  {
    name: 'Salesforce CRM',
    status: 'connected',
    lastSync: '5 minutes ago',
    syncCount: 1247,
    errorCount: 3,
    errorRate: 0.24,
    nextSync: '2 hours',
  },
  {
    name: 'HubSpot CRM',
    status: 'connected',
    lastSync: '12 minutes ago',
    syncCount: 892,
    errorCount: 0,
    errorRate: 0,
    nextSync: '1 hour',
  },
  {
    name: 'QuickBooks Online',
    status: 'error',
    lastSync: '2 hours ago',
    syncCount: 456,
    errorCount: 12,
    errorRate: 2.63,
    nextSync: 'Retrying...',
  },
  {
    name: 'Xero Accounting',
    status: 'disconnected',
    lastSync: 'Never',
    syncCount: 0,
    errorCount: 0,
    errorRate: 0,
    nextSync: 'Not configured',
  },
];

const syncLogs = [
  { timestamp: '2026-04-05 06:15:00', integration: 'Salesforce', action: 'Sync Deals', status: 'Success', records: 45 },
  { timestamp: '2026-04-05 06:10:00', integration: 'HubSpot', action: 'Sync Contacts', status: 'Success', records: 23 },
  { timestamp: '2026-04-05 06:05:00', integration: 'QuickBooks', action: 'Sync Invoices', status: 'Failed', records: 0, error: 'Auth token expired' },
  { timestamp: '2026-04-05 06:00:00', integration: 'Salesforce', action: 'Sync Borrowers', status: 'Success', records: 12 },
  { timestamp: '2026-04-05 05:55:00', integration: 'HubSpot', action: 'Sync Deals', status: 'Success', records: 8 },
];

export default function IntegrationStatus() {
  const [selectedIntegration, setSelectedIntegration] = useState<string | null>(null);

  const getStatusIcon = (status: string) => {
    if (status === 'connected') return <CheckCircle className="w-5 h-5 text-green-600" />;
    if (status === 'error') return <AlertCircle className="w-5 h-5 text-red-600" />;
    return <Clock className="w-5 h-5 text-gray-400" />;
  };

  const getStatusColor = (status: string) => {
    if (status === 'connected') return 'bg-green-50 border-green-200';
    if (status === 'error') return 'bg-red-50 border-red-200';
    return 'bg-gray-50 border-gray-200';
  };

  const getStatusBadge = (status: string) => {
    if (status === 'connected') return 'bg-green-100 text-green-800';
    if (status === 'error') return 'bg-red-100 text-red-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Integration Status</h1>
        <p className="text-muted-foreground">Monitor health and sync status of all connected integrations</p>
      </div>

      {/* Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {integrations.map((integration) => (
          <Card
            key={integration.name}
            className={`p-6 cursor-pointer transition-all border-2 ${getStatusColor(integration.status)} ${
              selectedIntegration === integration.name ? 'ring-2 ring-blue-500' : ''
            }`}
            onClick={() => setSelectedIntegration(integration.name)}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {getStatusIcon(integration.status)}
                <div>
                  <h3 className="font-semibold">{integration.name}</h3>
                  <p className={`text-xs font-semibold ${getStatusBadge(integration.status)} px-2 py-1 rounded w-fit mt-1`}>
                    {integration.status.charAt(0).toUpperCase() + integration.status.slice(1)}
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm">
                <Settings className="w-4 h-4" />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Last Sync</p>
                <p className="font-semibold">{integration.lastSync}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Next Sync</p>
                <p className="font-semibold">{integration.nextSync}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Total Records</p>
                <p className="font-semibold">{integration.syncCount.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Error Rate</p>
                <p className={`font-semibold ${integration.errorRate > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {integration.errorRate.toFixed(2)}%
                </p>
              </div>
            </div>

            {integration.status === 'connected' && (
              <Button className="w-full mt-4" variant="outline" size="sm">
                <RefreshCw className="w-3 h-3 mr-2" />
                Sync Now
              </Button>
            )}

            {integration.status === 'error' && (
              <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded text-xs text-red-800">
                <p className="font-semibold mb-1">Sync Error</p>
                <p>Authentication token expired. Please reconnect.</p>
              </div>
            )}

            {integration.status === 'disconnected' && (
              <Button className="w-full mt-4" size="sm">
                Connect Integration
              </Button>
            )}
          </Card>
        ))}
      </div>

      {/* Sync Logs */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Recent Sync Activity</h2>
          <Button variant="outline" size="sm">
            <Clock className="w-4 h-4 mr-2" />
            View All Logs
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">Timestamp</th>
                <th className="text-left py-2">Integration</th>
                <th className="text-left py-2">Action</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Records</th>
              </tr>
            </thead>
            <tbody>
              {syncLogs.map((log, idx) => (
                <tr key={idx} className="border-b hover:bg-slate-50">
                  <td className="py-3 font-mono text-xs">{log.timestamp}</td>
                  <td className="py-3 font-semibold">{log.integration}</td>
                  <td className="py-3">{log.action}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      {log.status === 'Success' ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-600" />
                      )}
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        log.status === 'Success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {log.status}
                      </span>
                    </div>
                  </td>
                  <td className="py-3">
                    {log.records > 0 ? (
                      <span className="font-semibold">{log.records}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {syncLogs.some(log => log.status === 'Failed') && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-red-900">Sync Errors Detected</p>
                <p className="text-red-800">QuickBooks sync failed due to expired authentication. <a href="#" className="underline font-semibold">Reconnect now</a></p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Integration Details */}
      {selectedIntegration && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">{selectedIntegration} - Detailed Status</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-muted-foreground">Total Syncs</p>
              <p className="text-2xl font-bold mt-2">
                {integrations.find(i => i.name === selectedIntegration)?.syncCount}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-muted-foreground">Failed Syncs</p>
              <p className="text-2xl font-bold mt-2 text-red-600">
                {integrations.find(i => i.name === selectedIntegration)?.errorCount}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-muted-foreground">Success Rate</p>
              <p className="text-2xl font-bold mt-2 text-green-600">
                {(100 - (integrations.find(i => i.name === selectedIntegration)?.errorRate || 0)).toFixed(2)}%
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <Button className="w-full" variant="outline">
              <RefreshCw className="w-4 h-4 mr-2" />
              Sync Now
            </Button>
            <Button className="w-full" variant="outline">
              View Full Logs
            </Button>
            <Button className="w-full" variant="outline">
              Integration Settings
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
