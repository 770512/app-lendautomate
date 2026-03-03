'use client';
import { useEffect, useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, Activity, Key, Settings, AlertTriangle, TrendingUp, Clock, CheckCircle } from 'lucide-react';
import { useLocation } from 'wouter';

export default function AdminDashboardHome() {
  const [, navigate] = useLocation();
  const [stats, setStats] = useState({
    pendingUsers: 3,
    recentActivities: 12,
    expiredApiKeys: 1,
    activeDeployments: 2,
  });

  // Fetch admin stats
  const { data: adminStats } = trpc.adminUsers.getAllUsers.useQuery({
    skip: 0,
    take: 1,
  });

  const { data: activityStats } = trpc.adminActivity.getActivityStats.useQuery();
  const { data: apiKeyStats } = trpc.apiKeyManagement.getApiKeyStats.useQuery();

  useEffect(() => {
    if (activityStats) {
      setStats((prev) => ({
        ...prev,
        recentActivities: activityStats.totalActivities || 0,
        expiredApiKeys: apiKeyStats?.expiredCount || 0,
      }));
    }
  }, [activityStats, apiKeyStats]);

  const navigationCards = [
    {
      title: 'User Management',
      description: 'Manage admin users and permissions',
      icon: Users,
      path: '/admin/users',
      badge: stats.pendingUsers,
      color: 'bg-blue-100 text-blue-900',
    },
    {
      title: 'Activity Log',
      description: 'View all admin actions and changes',
      icon: Activity,
      path: '/admin/activity',
      badge: stats.recentActivities,
      color: 'bg-green-100 text-green-900',
    },
    {
      title: 'API Keys',
      description: 'Manage API keys and credentials',
      icon: Key,
      path: '/admin/api-keys',
      badge: stats.expiredApiKeys,
      color: 'bg-purple-100 text-purple-900',
      badgeVariant: stats.expiredApiKeys > 0 ? 'destructive' : 'default',
    },
    {
      title: 'Tenant Settings',
      description: 'Configure tenant properties',
      icon: Settings,
      path: '/admin/tenant-settings',
      color: 'bg-orange-100 text-orange-900',
    },
  ];

  const alerts = [
    {
      id: 1,
      title: 'API Key Expiring Soon',
      description: '1 API key will expire in 7 days',
      severity: 'warning',
      icon: AlertTriangle,
    },
    {
      id: 2,
      title: 'System Health',
      description: 'All systems operational',
      severity: 'success',
      icon: CheckCircle,
    },
  ];

  return (
    <div className="space-y-8 p-6">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome to the administration center</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pending Users</p>
                <p className="text-3xl font-bold mt-1">{stats.pendingUsers}</p>
              </div>
              <Users className="h-8 w-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Recent Activities</p>
                <p className="text-3xl font-bold mt-1">{stats.recentActivities}</p>
              </div>
              <Activity className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Expired API Keys</p>
                <p className="text-3xl font-bold mt-1 text-red-600">{stats.expiredApiKeys}</p>
              </div>
              <Key className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Deployments</p>
                <p className="text-3xl font-bold mt-1">{stats.activeDeployments}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-purple-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">System Alerts</h2>
        {alerts.map((alert) => {
          const Icon = alert.icon;
          const bgColor = alert.severity === 'warning' ? 'bg-yellow-50 border-yellow-200' : 'bg-green-50 border-green-200';
          return (
            <Alert key={alert.id} className={`${bgColor} border`}>
              <Icon className="h-4 w-4" />
              <AlertDescription>
                <strong>{alert.title}</strong> — {alert.description}
              </AlertDescription>
            </Alert>
          );
        })}
      </div>

      {/* Navigation Cards */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Admin Sections</h2>
        <div className="grid grid-cols-2 gap-4">
          {navigationCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.path} className="cursor-pointer hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-3 rounded-lg ${card.color}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{card.title}</CardTitle>
                        <CardDescription>{card.description}</CardDescription>
                      </div>
                    </div>
                    {card.badge !== undefined && (
                      <Badge variant={card.badgeVariant || 'secondary'} className="ml-2">
                        {card.badge}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    onClick={() => navigate(card.path)}
                    variant="outline"
                    className="w-full"
                  >
                    Access Section →
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common admin tasks</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <Button variant="outline" className="w-full">
            Create User
          </Button>
          <Button variant="outline" className="w-full">
            View Logs
          </Button>
          <Button variant="outline" className="w-full">
            System Status
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
