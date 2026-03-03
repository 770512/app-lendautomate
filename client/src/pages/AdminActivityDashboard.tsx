import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ContextualHelp } from '@/components/help/ContextualHelp';
import { Search, Download, Filter, AlertCircle, CheckCircle, Edit, Trash2, Clock } from 'lucide-react';

interface ActivityLog {
  id: string;
  timestamp: string;
  admin: string;
  action: 'create' | 'update' | 'delete' | 'deploy' | 'rollback' | 'permission_change' | 'setting_update';
  resource: string;
  resourceId: string;
  details: string;
  status: 'success' | 'failed' | 'pending';
  changes?: {
    before: string;
    after: string;
  };
}

/**
 * Admin Activity Dashboard
 * Comprehensive audit logging and admin action tracking
 */
export default function AdminActivityDashboard() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [filterAdmin, setFilterAdmin] = useState<string>('all');
  const [dateRange, setDateRange] = useState('7days');

  const activities: ActivityLog[] = [
    {
      id: '1',
      timestamp: '2026-03-03 10:30 AM',
      admin: 'John Admin',
      action: 'create',
      resource: 'Rule',
      resourceId: 'rule_conservative_v2',
      details: 'Created new underwriting rule: Conservative Rule v2',
      status: 'success',
    },
    {
      id: '2',
      timestamp: '2026-03-03 09:15 AM',
      admin: 'John Admin',
      action: 'deploy',
      resource: 'Deployment',
      resourceId: 'deploy_20260303_001',
      details: 'Deployed rules to production',
      status: 'success',
    },
    {
      id: '3',
      timestamp: '2026-03-02 03:45 PM',
      admin: 'Jane User',
      action: 'permission_change',
      resource: 'User',
      resourceId: 'user_123',
      details: 'Updated permissions for user@example.com',
      status: 'success',
      changes: {
        before: 'view_rules, view_deployments',
        after: 'view_rules, view_deployments, edit_rules',
      },
    },
    {
      id: '4',
      timestamp: '2026-03-02 02:20 PM',
      admin: 'John Admin',
      action: 'setting_update',
      resource: 'Settings',
      resourceId: 'alert_thresholds',
      details: 'Updated alert thresholds',
      status: 'success',
      changes: {
        before: 'approval_rate_min: 75%',
        after: 'approval_rate_min: 80%',
      },
    },
    {
      id: '5',
      timestamp: '2026-03-02 01:00 PM',
      admin: 'John Admin',
      action: 'update',
      resource: 'Rule',
      resourceId: 'rule_balanced_v1',
      details: 'Updated rule conditions',
      status: 'success',
    },
    {
      id: '6',
      timestamp: '2026-03-01 11:30 AM',
      admin: 'Jane User',
      action: 'rollback',
      resource: 'Deployment',
      resourceId: 'deploy_20260301_001',
      details: 'Rolled back deployment due to error rate spike',
      status: 'success',
    },
  ];

  const filteredActivities = activities.filter(activity => {
    const matchesSearch = activity.admin.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.resource.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAction = filterAction === 'all' || activity.action === filterAction;
    const matchesAdmin = filterAdmin === 'all' || activity.admin === filterAdmin;
    return matchesSearch && matchesAction && matchesAdmin;
  });

  const stats = {
    totalActions: activities.length,
    successfulActions: activities.filter(a => a.status === 'success').length,
    failedActions: activities.filter(a => a.status === 'failed').length,
    pendingActions: activities.filter(a => a.status === 'pending').length,
  };

  const actionIcons = {
    create: <Edit className="w-4 h-4 text-blue-600" />,
    update: <Edit className="w-4 h-4 text-blue-600" />,
    delete: <Trash2 className="w-4 h-4 text-red-600" />,
    deploy: <CheckCircle className="w-4 h-4 text-green-600" />,
    rollback: <AlertCircle className="w-4 h-4 text-yellow-600" />,
    permission_change: <Edit className="w-4 h-4 text-purple-600" />,
    setting_update: <Edit className="w-4 h-4 text-gray-600" />,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">Admin Activity Dashboard</h1>
          <p className="text-gray-600 mt-1">Track all admin actions and system changes</p>
        </div>
        <Button variant="outline" className="gap-2">
          <Download className="w-4 h-4" />
          Export
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalActions}</div>
            <p className="text-xs text-gray-600 mt-1">Last 7 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Successful</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.successfulActions}</div>
            <p className="text-xs text-gray-600 mt-1">{((stats.successfulActions / stats.totalActions) * 100).toFixed(0)}% success rate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.failedActions}</div>
            <p className="text-xs text-gray-600 mt-1">Requires investigation</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.pendingActions}</div>
            <p className="text-xs text-gray-600 mt-1">In progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Activity Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Activity Log</CardTitle>
              <CardDescription>All admin actions with timestamps and details</CardDescription>
            </div>
            <ContextualHelp
              topic={{
                id: 'activity-log',
                title: 'Activity Log',
                description: 'View and filter all admin actions',
                content: 'The activity log tracks all admin actions including rule changes, deployments, and permission updates. Use filters to find specific actions.',
                tips: [
                  'Search by admin name to see all actions by a specific user',
                  'Filter by action type to focus on specific operations',
                  'Export logs for compliance and audit purposes',
                ],
              }}
              variant="icon"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by admin, resource, or action..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={filterAction} onValueChange={setFilterAction}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Create</SelectItem>
                <SelectItem value="update">Update</SelectItem>
                <SelectItem value="delete">Delete</SelectItem>
                <SelectItem value="deploy">Deploy</SelectItem>
                <SelectItem value="rollback">Rollback</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterAdmin} onValueChange={setFilterAdmin}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Admin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Admins</SelectItem>
                <SelectItem value="John Admin">John Admin</SelectItem>
                <SelectItem value="Jane User">Jane User</SelectItem>
              </SelectContent>
            </Select>

            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Activity List */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {filteredActivities.map(activity => (
              <div key={activity.id} className="p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="mt-1">
                    {actionIcons[activity.action]}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm">{activity.details}</p>
                      <Badge variant={activity.status === 'success' ? 'outline' : activity.status === 'failed' ? 'destructive' : 'secondary'}>
                        {activity.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">
                      <span className="font-medium">{activity.admin}</span>
                      {' • '}
                      <span className="flex items-center gap-1 inline-flex">
                        <Clock className="w-3 h-3" />
                        {activity.timestamp}
                      </span>
                    </p>
                    {activity.changes && (
                      <div className="mt-2 p-2 bg-gray-50 rounded text-xs space-y-1">
                        <p><span className="font-medium">Before:</span> {activity.changes.before}</p>
                        <p><span className="font-medium">After:</span> {activity.changes.after}</p>
                      </div>
                    )}
                  </div>
                  <Button variant="ghost" size="sm">
                    View Details
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Compliance Report */}
      <Card>
        <CardHeader>
          <CardTitle>Compliance Report</CardTitle>
          <CardDescription>Summary of admin actions for audit purposes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-blue-50 rounded">
                <p className="text-sm font-medium text-blue-900">Rule Changes</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">5</p>
              </div>
              <div className="p-3 bg-green-50 rounded">
                <p className="text-sm font-medium text-green-900">Deployments</p>
                <p className="text-2xl font-bold text-green-600 mt-1">2</p>
              </div>
              <div className="p-3 bg-purple-50 rounded">
                <p className="text-sm font-medium text-purple-900">Permission Changes</p>
                <p className="text-2xl font-bold text-purple-600 mt-1">1</p>
              </div>
              <div className="p-3 bg-yellow-50 rounded">
                <p className="text-sm font-medium text-yellow-900">Settings Updates</p>
                <p className="text-2xl font-bold text-yellow-600 mt-1">1</p>
              </div>
            </div>
            <Button variant="outline" className="w-full">
              Generate Full Compliance Report
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
