'use client';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertTriangle, CheckCircle, Zap, Database, Cpu, Network } from 'lucide-react';

export default function SystemHealthMonitor() {
  const [health, setHealth] = useState({
    database: { status: 'healthy', latency: 12, uptime: 99.99 },
    api: { status: 'healthy', responseTime: 145, errorRate: 0.02 },
    cache: { status: 'healthy', hitRate: 94.5, memory: 2048 },
    storage: { status: 'healthy', used: 450, total: 1000 },
  });

  const [metrics, setMetrics] = useState([
    { time: '00:00', cpu: 45, memory: 62, requests: 1200 },
    { time: '04:00', cpu: 38, memory: 58, requests: 950 },
    { time: '08:00', cpu: 52, memory: 68, requests: 1450 },
    { time: '12:00', cpu: 65, memory: 75, requests: 1800 },
    { time: '16:00', cpu: 58, memory: 70, requests: 1600 },
    { time: '20:00', cpu: 42, memory: 64, requests: 1100 },
  ]);

  const [alerts, setAlerts] = useState([
    {
      id: 1,
      severity: 'warning',
      title: 'High Memory Usage',
      description: 'Memory usage is at 75% capacity',
      timestamp: new Date(Date.now() - 600000),
    },
    {
      id: 2,
      severity: 'info',
      title: 'Scheduled Maintenance',
      description: 'Database maintenance scheduled for 2:00 AM',
      timestamp: new Date(Date.now() - 3600000),
    },
  ]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    return status === 'healthy' ? (
      <CheckCircle className="h-5 w-5 text-green-600" />
    ) : (
      <AlertTriangle className="h-5 w-5 text-red-600" />
    );
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">System Health Monitor</h1>
        <p className="text-gray-600 mt-2">Real-time monitoring of system components</p>
      </div>

      {/* System Status Overview */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-blue-500" />
                  <span className="font-medium">Database</span>
                </div>
                {getStatusIcon(health.database.status)}
              </div>
              <Badge className={getStatusColor(health.database.status)}>
                {health.database.status}
              </Badge>
              <div className="text-sm text-gray-600">
                <p>Latency: {health.database.latency}ms</p>
                <p>Uptime: {health.database.uptime}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-purple-500" />
                  <span className="font-medium">API</span>
                </div>
                {getStatusIcon(health.api.status)}
              </div>
              <Badge className={getStatusColor(health.api.status)}>
                {health.api.status}
              </Badge>
              <div className="text-sm text-gray-600">
                <p>Response: {health.api.responseTime}ms</p>
                <p>Error Rate: {health.api.errorRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-orange-500" />
                  <span className="font-medium">Cache</span>
                </div>
                {getStatusIcon(health.cache.status)}
              </div>
              <Badge className={getStatusColor(health.cache.status)}>
                {health.cache.status}
              </Badge>
              <div className="text-sm text-gray-600">
                <p>Hit Rate: {health.cache.hitRate}%</p>
                <p>Memory: {health.cache.memory}MB</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Network className="h-5 w-5 text-green-500" />
                  <span className="font-medium">Storage</span>
                </div>
                {getStatusIcon(health.storage.status)}
              </div>
              <Badge className={getStatusColor(health.storage.status)}>
                {health.storage.status}
              </Badge>
              <div className="text-sm text-gray-600">
                <p>Used: {health.storage.used}GB</p>
                <p>Total: {health.storage.total}GB</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Alerts */}
      <Card>
        <CardHeader>
          <CardTitle>System Alerts</CardTitle>
          <CardDescription>Recent system events and warnings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {alerts.map((alert) => (
            <Alert key={alert.id} className={alert.severity === 'warning' ? 'bg-yellow-50 border-yellow-200' : 'bg-blue-50 border-blue-200'}>
              {alert.severity === 'warning' ? (
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
              ) : (
                <CheckCircle className="h-4 w-4 text-blue-600" />
              )}
              <AlertDescription>
                <strong>{alert.title}</strong> — {alert.description}
                <span className="ml-2 text-xs text-gray-500">
                  {alert.timestamp.toLocaleTimeString()}
                </span>
              </AlertDescription>
            </Alert>
          ))}
        </CardContent>
      </Card>

      {/* Performance Metrics */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Metrics</CardTitle>
          <CardDescription>24-hour system performance trends</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="cpu" stroke="#8884d8" name="CPU %" />
              <Line type="monotone" dataKey="memory" stroke="#82ca9d" name="Memory %" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Request Volume */}
      <Card>
        <CardHeader>
          <CardTitle>Request Volume</CardTitle>
          <CardDescription>API requests over the last 24 hours</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="requests" fill="#8884d8" name="Requests" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
