import { useState, useEffect } from 'react';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Filter } from 'lucide-react';

interface ActivityLog {
  id: string;
  admin: string;
  action: string;
  resource: string;
  timestamp: Date;
  changes?: {
    before: any;
    after: any;
  };
  status: 'success' | 'error';
}

export default function AdminActivityDashboardIntegrated() {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterAction, setFilterAction] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Mock data - replace with actual tRPC calls
  useEffect(() => {
    const mockActivities: ActivityLog[] = [
      {
        id: '1',
        admin: 'Admin User',
        action: 'Updated Rule',
        resource: 'Rule #42',
        timestamp: new Date(Date.now() - 3600000),
        changes: {
          before: { threshold: 80 },
          after: { threshold: 75 },
        },
        status: 'success',
      },
      {
        id: '2',
        admin: 'Admin User',
        action: 'Created User',
        resource: 'User: john@example.com',
        timestamp: new Date(Date.now() - 7200000),
        status: 'success',
      },
      {
        id: '3',
        admin: 'Admin User',
        action: 'Deployed Rules',
        resource: 'Deployment #15',
        timestamp: new Date(Date.now() - 10800000),
        status: 'success',
      },
      {
        id: '4',
        admin: 'Admin User',
        action: 'Modified Settings',
        resource: 'Alert Thresholds',
        timestamp: new Date(Date.now() - 14400000),
        changes: {
          before: { approvalRate: 80 },
          after: { approvalRate: 85 },
        },
        status: 'success',
      },
    ];
    setActivities(mockActivities);
    setIsLoading(false);
  }, []);

  const filteredActivities = activities.filter((a) => {
    const matchesAction = filterAction === 'all' || a.action.toLowerCase().includes(filterAction.toLowerCase());
    const matchesStatus = filterStatus === 'all' || a.status === filterStatus;
    const matchesSearch =
      searchTerm === '' ||
      a.admin.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.resource.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesAction && matchesStatus && matchesSearch;
  });

  const handleExportCSV = () => {
    const csv = [
      ['Admin', 'Action', 'Resource', 'Timestamp', 'Status'],
      ...filteredActivities.map((a) => [
        a.admin,
        a.action,
        a.resource,
        a.timestamp.toISOString(),
        a.status,
      ]),
    ]
      .map((row) => row.join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-96">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity Log</h1>
          <p className="text-gray-600 mt-1">Track all admin actions and system changes for compliance and auditing</p>
        </div>
        <Button onClick={handleExportCSV} variant="outline" className="gap-2">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activities.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Successful</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activities.filter((a) => a.status === 'success').length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activities.filter((a) => a.status === 'error').length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Last 24h</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {
                activities.filter(
                  (a) => a.timestamp.getTime() > Date.now() - 86400000
                ).length
              }
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <Input
          placeholder="Search by admin or resource..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
        />
        <Select value={filterAction} onValueChange={setFilterAction}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="updated">Updated</SelectItem>
            <SelectItem value="created">Created</SelectItem>
            <SelectItem value="deployed">Deployed</SelectItem>
            <SelectItem value="modified">Modified</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Activity Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
          <CardDescription>All admin actions and system changes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Changes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredActivities.map((activity) => (
                  <TableRow key={activity.id}>
                    <TableCell className="font-medium">{activity.admin}</TableCell>
                    <TableCell>{activity.action}</TableCell>
                    <TableCell>{activity.resource}</TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {activity.timestamp.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={activity.status === 'success' ? 'default' : 'destructive'}>
                        {activity.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {activity.changes ? (
                        <Button size="sm" variant="outline">
                          View
                        </Button>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
