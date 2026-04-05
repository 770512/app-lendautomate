import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';

interface AlertEvent {
  id: number;
  timestamp: string;
  type: 'error_rate' | 'response_time' | 'sync_failed' | 'rate_limit';
  severity: 'high' | 'medium' | 'low';
  message: string;
  resolved: boolean;
  duration?: string;
}

const mockAlerts: AlertEvent[] = [
  { id: 1, timestamp: '2026-04-05 14:32', type: 'error_rate', severity: 'high', message: 'Error rate exceeded 5%', resolved: true, duration: '45 min' },
  { id: 2, timestamp: '2026-04-05 12:15', type: 'response_time', severity: 'medium', message: 'Average response time: 650ms', resolved: true, duration: '2h 30m' },
  { id: 3, timestamp: '2026-04-05 09:00', type: 'sync_failed', severity: 'high', message: 'Salesforce sync failed (Attempt 2/5)', resolved: false },
  { id: 4, timestamp: '2026-04-04 22:45', type: 'rate_limit', severity: 'low', message: 'API rate limit at 85%', resolved: true, duration: '15 min' },
];

export default function AlertHistory() {
  const [filter, setFilter] = useState<string>('all');
  const resolved = mockAlerts.filter(a => a.resolved).length;
  const pending = mockAlerts.filter(a => !a.resolved).length;

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Alert History & Trends</h1>
        <p className="text-muted-foreground">Track alert patterns and system health trends</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Alerts (7d)</p>
          <p className="text-2xl font-bold">24</p>
          <p className="text-xs text-green-600 mt-2">↓ 12% from last week</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Resolved</p>
          <p className="text-2xl font-bold text-green-600">{resolved}</p>
          <p className="text-xs mt-2">Avg resolution: 1.5h</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Pending</p>
          <p className="text-2xl font-bold text-red-600">{pending}</p>
          <p className="text-xs mt-2">Oldest: 6h 45m ago</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Most Common</p>
          <p className="text-lg font-bold">Error Rate</p>
          <p className="text-xs mt-2">8 alerts in 7 days</p>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          {['all', 'high', 'medium', 'low', 'pending'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded text-sm ${filter === f ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {mockAlerts.map(alert => (
          <Card key={alert.id} className="p-4 flex items-start gap-4">
            <div className="mt-1">
              {alert.resolved ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <AlertCircle className={`w-5 h-5 ${alert.severity === 'high' ? 'text-red-600' : 'text-yellow-600'}`} />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{alert.message}</span>
                <span className={`text-xs px-2 py-1 rounded ${
                  alert.severity === 'high' ? 'bg-red-100 text-red-800' :
                  alert.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-blue-100 text-blue-800'
                }`}>
                  {alert.severity}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">{alert.timestamp}</p>
              {alert.duration && <p className="text-xs text-gray-500 mt-1">Duration: {alert.duration}</p>}
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Trend Analysis
        </h2>
        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium">Error Rate Trend</p>
            <p className="text-xs text-muted-foreground">Spikes every Tuesday morning (3-5% above baseline)</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full w-2/3 bg-red-500"></div>
            </div>
          </div>
          <div>
            <p className="text-sm font-medium">Response Time Trend</p>
            <p className="text-xs text-muted-foreground">Gradual improvement (avg 450ms → 380ms)</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full w-1/2 bg-green-500"></div>
            </div>
          </div>
          <div>
            <p className="text-sm font-medium">Sync Failures</p>
            <p className="text-xs text-muted-foreground">2 recurring failures: Salesforce (Wed) & QuickBooks (Fri)</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full w-1/3 bg-yellow-500"></div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
