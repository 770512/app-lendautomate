import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TrendingUp, Download, BarChart3, AlertCircle, Bell, CheckCircle } from 'lucide-react';

const requestTrendsData = [
  { date: 'Mon', requests: 245, errors: 8 },
  { date: 'Tue', requests: 312, errors: 5 },
  { date: 'Wed', requests: 289, errors: 12 },
  { date: 'Thu', requests: 401, errors: 3 },
  { date: 'Fri', requests: 567, errors: 18 },
  { date: 'Sat', requests: 234, errors: 2 },
  { date: 'Sun', requests: 189, errors: 1 },
];

const topEndpointsData = [
  { endpoint: 'GET /deals', requests: 1250, avgTime: 245 },
  { endpoint: 'POST /payments', requests: 892, avgTime: 312 },
  { endpoint: 'GET /investors', requests: 654, avgTime: 189 },
  { endpoint: 'GET /loans', requests: 512, avgTime: 267 },
  { endpoint: 'POST /deals', requests: 401, avgTime: 456 },
];

const perKeyUsageData = [
  { key: 'sk_live_prod...', requests: 2845, tier: 'Enterprise', status: 'Active' },
  { key: 'sk_live_dev...', requests: 1203, tier: 'Professional', status: 'Active' },
  { key: 'sk_test_old...', requests: 45, tier: 'Starter', status: 'Revoked' },
];

// Performance Alerts Component
function PerformanceAlerts() {
  const alerts = [
    {
      id: 1,
      type: 'error_rate',
      severity: 'high',
      title: 'High Error Rate Detected',
      message: 'Error rate has exceeded 5% threshold (current: 3.5%)',
      timestamp: '2 hours ago',
      dismissed: false,
    },
    {
      id: 2,
      type: 'response_time',
      severity: 'medium',
      title: 'Slow Response Time',
      message: 'Average response time approaching 500ms threshold (current: 267ms)',
      timestamp: '30 minutes ago',
      dismissed: false,
    },
    {
      id: 3,
      type: 'endpoint_failure',
      severity: 'high',
      title: 'POST /deals Endpoint Failing',
      message: '12 consecutive failures in the last 15 minutes',
      timestamp: 'Just now',
      dismissed: false,
    },
  ];

  const [dismissedAlerts, setDismissedAlerts] = useState<number[]>([]);

  const activeAlerts = alerts.filter(a => !dismissedAlerts.includes(a.id));
  const highSeverityCount = activeAlerts.filter(a => a.severity === 'high').length;

  if (activeAlerts.length === 0) {
    return (
      <Card className="p-6 border-l-4 border-l-green-500 bg-green-50">
        <div className="flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-green-600" />
          <div>
            <p className="font-semibold text-green-900">All Systems Operational</p>
            <p className="text-sm text-green-700">No performance alerts at this time</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-4">
        <Bell className="w-5 h-5 text-orange-600" />
        <h3 className="font-semibold text-lg">Performance Alerts ({activeAlerts.length})</h3>
        {highSeverityCount > 0 && (
          <span className="ml-auto bg-red-600 text-white text-xs font-bold px-2 py-1 rounded">
            {highSeverityCount} Critical
          </span>
        )}
      </div>

      {activeAlerts.map(alert => (
        <Card key={alert.id} className={`p-4 border-l-4 ${alert.severity === 'high' ? 'border-l-red-500 bg-red-50' : 'border-l-yellow-500 bg-yellow-50'}`}>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <p className={`font-semibold ${alert.severity === 'high' ? 'text-red-900' : 'text-yellow-900'}`}>
                {alert.title}
              </p>
              <p className={`text-sm mt-1 ${alert.severity === 'high' ? 'text-red-700' : 'text-yellow-700'}`}>
                {alert.message}
              </p>
              <p className={`text-xs mt-2 ${alert.severity === 'high' ? 'text-red-600' : 'text-yellow-600'}`}>
                {alert.timestamp}
              </p>
            </div>
            <button
              onClick={() => setDismissedAlerts([...dismissedAlerts, alert.id])}
              className="text-gray-400 hover:text-gray-600 ml-4"
            >
              ✕
            </button>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function ApiUsageAnalytics() {
  const [dateRange, setDateRange] = useState('7d');

  return (
    <div className="w-full max-w-7xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">API Usage Analytics</h1>
        <p className="text-muted-foreground">Monitor API requests, errors, and performance metrics</p>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {['24h', '7d', '30d', '90d'].map(range => (
            <Button
              key={range}
              variant={dateRange === range ? 'default' : 'outline'}
              onClick={() => setDateRange(range)}
            >
              {range}
            </Button>
          ))}
        </div>
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Performance Alerts */}
      <PerformanceAlerts />

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Requests</p>
          <p className="text-3xl font-bold mt-2">3,048</p>
          <p className="text-xs text-green-600 mt-1">+12% vs last period</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Error Rate</p>
          <p className="text-3xl font-bold mt-2">3.5%</p>
          <p className="text-xs text-red-600 mt-1">+0.8% vs last period</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Avg Response Time</p>
          <p className="text-3xl font-bold mt-2">267ms</p>
          <p className="text-xs text-green-600 mt-1">-23ms vs last period</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Active API Keys</p>
          <p className="text-3xl font-bold mt-2">2</p>
          <p className="text-xs text-muted-foreground mt-1">1 revoked</p>
        </Card>
      </div>

      {/* Request Trends Chart */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5" />
          <h2 className="text-lg font-semibold">Request Trends (Last 7 Days)</h2>
        </div>
        <div className="h-80 bg-gradient-to-br from-blue-50 to-slate-100 rounded-lg p-4 flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Interactive chart visualization</p>
            <p className="text-xs">Requests: 2,848 | Errors: 47 | Avg Response: 267ms</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Endpoints */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5" />
            <h2 className="text-lg font-semibold">Top Endpoints</h2>
          </div>
          <div className="space-y-3">
            {topEndpointsData.map((ep, idx) => (
              <div key={idx} className="flex items-center justify-between pb-3 border-b last:border-0">
                <div>
                  <p className="font-mono text-sm font-semibold">{ep.endpoint}</p>
                  <p className="text-xs text-muted-foreground">{ep.avgTime}ms avg response</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{ep.requests.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">requests</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Response Status Distribution */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="w-5 h-5" />
            <h2 className="text-lg font-semibold">Response Status</h2>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium">2xx Success</span>
                <span className="text-sm font-bold">96.5%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-green-500 h-2 rounded-full" style={{ width: '96.5%' }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium">4xx Client Error</span>
                <span className="text-sm font-bold">2.8%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-yellow-500 h-2 rounded-full" style={{ width: '2.8%' }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium">5xx Server Error</span>
                <span className="text-sm font-bold">0.7%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-red-500 h-2 rounded-full" style={{ width: '0.7%' }} />
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Per-Key Usage */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">API Key Usage Metrics</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">API Key</th>
                <th className="text-left py-2">Requests</th>
                <th className="text-left py-2">Tier</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Last Used</th>
              </tr>
            </thead>
            <tbody>
              {perKeyUsageData.map((key, idx) => (
                <tr key={idx} className="border-b hover:bg-slate-50">
                  <td className="py-3 font-mono text-xs">{key.key}</td>
                  <td className="py-3">{key.requests.toLocaleString()}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      key.tier === 'Enterprise' ? 'bg-purple-100 text-purple-800' :
                      key.tier === 'Professional' ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {key.tier}
                    </span>
                  </td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      key.status === 'Active' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {key.status}
                    </span>
                  </td>
                  <td className="py-3 text-muted-foreground">2 hours ago</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
