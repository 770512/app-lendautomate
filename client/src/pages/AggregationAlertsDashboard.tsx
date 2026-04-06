import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, CheckCircle2, Clock, Users } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface AggregationAlert {
  id: string;
  errorMessage: string;
  userCount: number;
  feedbackCount: number;
  severity: 'critical' | 'high' | 'medium';
  status: 'active' | 'resolved' | 'investigating';
  createdAt: string;
  resolvedAt?: string | null;
}

interface Statistics {
  totalActiveAlerts: number;
  criticalAlerts: number;
  highAlerts: number;
  mediumAlerts: number;
  totalAffectedUsers: number;
  topErrors: Array<{
    errorMessage: string;
    userCount: number;
    severity: string;
  }>;
}

export function AggregationAlertsDashboard() {
  const [alerts, setAlerts] = useState<AggregationAlert[]>([]);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [selectedSeverity, setSelectedSeverity] = useState<'all' | 'critical' | 'high' | 'medium'>('all');
  const [isLoading, setIsLoading] = useState(true);

  const getActiveAlertsQuery = trpc.aggregationAlerts.getActiveAlerts.useQuery();
  const getStatisticsQuery = trpc.aggregationAlerts.getStatistics.useQuery();
  const resolveAlertMutation = trpc.aggregationAlerts.resolveAlert.useMutation();

  useEffect(() => {
    setIsLoading(true);

    if (getActiveAlertsQuery.data?.success && getActiveAlertsQuery.data.alerts) {
      setAlerts(getActiveAlertsQuery.data.alerts);
    }

    if (getStatisticsQuery.data?.success && getStatisticsQuery.data.statistics) {
      setStatistics(getStatisticsQuery.data.statistics);
    }

    setIsLoading(false);
  }, [getActiveAlertsQuery.data, getStatisticsQuery.data]);

  const handleResolveAlert = async (alertId: string) => {
    try {
      await resolveAlertMutation.mutateAsync({ alertId });
      toast.success('Alert marked as resolved');

      // Refresh data
      getActiveAlertsQuery.refetch();
      getStatisticsQuery.refetch();
    } catch (error) {
      toast.error('Failed to resolve alert');
      console.error('Error resolving alert:', error);
    }
  };

  const filteredAlerts =
    selectedSeverity === 'all'
      ? alerts
      : alerts.filter((alert) => alert.severity === selectedSeverity);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-300';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertTriangle className="w-5 h-5 text-red-600" />;
      case 'high':
        return <AlertTriangle className="w-5 h-5 text-orange-600" />;
      default:
        return <Clock className="w-5 h-5 text-yellow-600" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading aggregation alerts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Aggregation Alerts Dashboard</h1>
        <p className="text-gray-600 mt-2">Monitor and manage feedback aggregations when 5+ users report the same error</p>
      </div>

      {/* Statistics Cards */}
      {statistics && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Active Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.totalActiveAlerts}</div>
              <p className="text-xs text-gray-500 mt-1">Currently active</p>
            </CardContent>
          </Card>

          <Card className="border-red-200 bg-red-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-red-700">Critical</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{statistics.criticalAlerts}</div>
              <p className="text-xs text-red-500 mt-1">20+ users affected</p>
            </CardContent>
          </Card>

          <Card className="border-orange-200 bg-orange-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-orange-700">High</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{statistics.highAlerts}</div>
              <p className="text-xs text-orange-500 mt-1">10-19 users affected</p>
            </CardContent>
          </Card>

          <Card className="border-yellow-200 bg-yellow-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-yellow-700">Medium</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{statistics.mediumAlerts}</div>
              <p className="text-xs text-yellow-500 mt-1">5-9 users affected</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Affected Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.totalAffectedUsers}</div>
              <p className="text-xs text-gray-500 mt-1">Across all alerts</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Top Errors */}
      {statistics && statistics.topErrors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Errors</CardTitle>
            <CardDescription>Most frequently reported errors</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {statistics.topErrors.map((error, idx) => (
                <div key={idx} className="flex items-start justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{error.errorMessage}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Users className="w-4 h-4 text-gray-500" />
                      <span className="text-xs text-gray-600">{error.userCount} users affected</span>
                    </div>
                  </div>
                  <Badge className={getSeverityColor(error.severity)}>
                    {error.severity.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex gap-2">
        <Button
          variant={selectedSeverity === 'all' ? 'default' : 'outline'}
          onClick={() => setSelectedSeverity('all')}
          size="sm"
        >
          All ({alerts.length})
        </Button>
        <Button
          variant={selectedSeverity === 'critical' ? 'default' : 'outline'}
          onClick={() => setSelectedSeverity('critical')}
          size="sm"
          className="border-red-300"
        >
          Critical ({alerts.filter((a) => a.severity === 'critical').length})
        </Button>
        <Button
          variant={selectedSeverity === 'high' ? 'default' : 'outline'}
          onClick={() => setSelectedSeverity('high')}
          size="sm"
          className="border-orange-300"
        >
          High ({alerts.filter((a) => a.severity === 'high').length})
        </Button>
        <Button
          variant={selectedSeverity === 'medium' ? 'default' : 'outline'}
          onClick={() => setSelectedSeverity('medium')}
          size="sm"
          className="border-yellow-300"
        >
          Medium ({alerts.filter((a) => a.severity === 'medium').length})
        </Button>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <Alert>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              No {selectedSeverity === 'all' ? 'aggregation alerts' : `${selectedSeverity} severity alerts`} at this time.
            </AlertDescription>
          </Alert>
        ) : (
          filteredAlerts.map((alert) => (
            <Card key={alert.id} className="border-l-4" style={{
              borderLeftColor: alert.severity === 'critical' ? '#dc2626' : alert.severity === 'high' ? '#ea580c' : '#eab308'
            }}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    {getSeverityIcon(alert.severity)}
                    <div className="flex-1">
                      <CardTitle className="text-base">{alert.errorMessage}</CardTitle>
                      <CardDescription className="mt-1">
                        Alert ID: {alert.id}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge className={getSeverityColor(alert.severity)}>
                    {alert.severity.toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div>
                    <p className="text-xs text-gray-600">Affected Users</p>
                    <p className="text-lg font-semibold">{alert.userCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Feedback Reports</p>
                    <p className="text-lg font-semibold">{alert.feedbackCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Status</p>
                    <p className="text-lg font-semibold capitalize">{alert.status}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t">
                  <div className="text-xs text-gray-500">
                    Created: {new Date(alert.createdAt).toLocaleString()}
                  </div>
                  {alert.status === 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResolveAlert(alert.id)}
                      disabled={resolveAlertMutation.isPending}
                    >
                      {resolveAlertMutation.isPending ? 'Resolving...' : 'Mark as Resolved'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export default AggregationAlertsDashboard;
