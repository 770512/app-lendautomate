import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap,
  RotateCcw,
  Pause,
  Play,
  TrendingUp,
  Activity,
  AlertCircle,
} from 'lucide-react';
import { trpc } from '@/lib/trpc';

/**
 * Deployment Monitoring UI - Integrated with Backend
 * 
 * Features:
 * - Real data from ruleDeploymentScheduler router
 * - Real-time metrics updates
 * - Live deployment status
 */

export default function DeploymentMonitoringUIIntegrated() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch active deployments
  const { data: deployments, isLoading: deploymentsLoading, refetch: refetchDeployments } = 
    trpc.ruleDeploymentScheduler.getScheduledDeployments.useQuery(
      { status: 'deploying', limit: 10 },
      { enabled: true }
    );

  // Fetch deployment history for charts
  const { data: deploymentHistory, isLoading: historyLoading } = 
    trpc.ruleDeploymentScheduler.getDeploymentHistory.useQuery(
      { limit: 50 },
      { enabled: true }
    );

  // Auto-refresh deployments
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      refetchDeployments();
    }, 5000); // Refresh every 5 seconds

    return () => clearInterval(interval);
  }, [autoRefresh, refetchDeployments]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'validating':
        return 'bg-yellow-100 text-yellow-800';
      case 'deploying':
        return 'bg-blue-100 text-blue-800';
      case 'monitoring':
        return 'bg-purple-100 text-purple-800';
      case 'deployed':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'validating':
        return <Clock className="w-5 h-5" />;
      case 'deploying':
        return <Zap className="w-5 h-5" />;
      case 'monitoring':
        return <Activity className="w-5 h-5" />;
      case 'deployed':
        return <CheckCircle className="w-5 h-5" />;
      case 'failed':
        return <AlertTriangle className="w-5 h-5" />;
      default:
        return null;
    }
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const handleRollback = async (deploymentId: string) => {
    try {
      await trpc.ruleDeploymentScheduler.rollbackDeployment.mutate({ deploymentId });
      refetchDeployments();
    } catch (error) {
      console.error('Rollback failed:', error);
    }
  };

  const handlePause = async (deploymentId: string) => {
    try {
      await trpc.ruleDeploymentScheduler.cancelDeployment.mutate({ deploymentId });
      refetchDeployments();
    } catch (error) {
      console.error('Pause failed:', error);
    }
  };

  // Transform deployment history for charts
  const chartData = deploymentHistory?.map((dep) => ({
    time: new Date(dep.deployedAt).toLocaleTimeString(),
    approvalRate: dep.metrics?.approvalRate || 0,
    errorRate: dep.metrics?.errorRate || 0,
    processingTime: dep.metrics?.processingTime || 0,
    throughput: dep.metrics?.throughput || 0,
  })) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Deployment Monitoring</h1>
          <p className="text-gray-600 mt-1">Real-time deployment status and monitoring metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={autoRefresh ? 'default' : 'outline'}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className="flex items-center gap-2"
          >
            <Activity className="w-4 h-4" />
            {autoRefresh ? 'Live' : 'Paused'}
          </Button>
          <Badge variant="outline" className="bg-green-50">
            <div className="w-2 h-2 bg-green-600 rounded-full mr-2"></div>
            {deployments?.length || 0} Active
          </Badge>
        </div>
      </div>

      {/* Active Deployments */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Active Deployments</h2>

        {deploymentsLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))}
          </div>
        ) : deployments && deployments.length > 0 ? (
          deployments.map((deployment) => (
            <Card key={deployment.id} className="border-2 border-gray-200">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${getStatusColor(deployment.status)}`}>
                      {getStatusIcon(deployment.status)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{deployment.ruleName}</CardTitle>
                      <CardDescription className="text-sm">
                        Started {Math.round((Date.now() - new Date(deployment.deployedAt).getTime()) / 60000)} minutes ago
                      </CardDescription>
                    </div>
                  </div>
                  <Badge className={getStatusColor(deployment.status)}>
                    {getStatusLabel(deployment.status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Deployment Progress</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {Math.round((deployment.metrics?.approvalRate || 0) / 100 * 100)}%
                    </span>
                  </div>
                  <Progress value={(deployment.metrics?.approvalRate || 0) / 100 * 100} className="h-2" />
                </div>

                {/* Current Metrics */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-blue-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 mb-1">Approval Rate</p>
                    <p className="text-2xl font-bold text-blue-600">{deployment.metrics?.approvalRate || 0}%</p>
                  </div>
                  <div className="bg-green-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 mb-1">Processing Time</p>
                    <p className="text-2xl font-bold text-green-600">{deployment.metrics?.processingTime || 0}s</p>
                  </div>
                  <div className="bg-red-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 mb-1">Error Rate</p>
                    <p className="text-2xl font-bold text-red-600">{deployment.metrics?.errorRate || 0}%</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  {deployment.status === 'deploying' && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePause(deployment.id)}
                        className="flex items-center gap-2"
                      >
                        <Pause className="w-4 h-4" />
                        Pause
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleRollback(deployment.id)}
                        className="flex items-center gap-2"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Rollback
                      </Button>
                    </>
                  )}

                  {deployment.status === 'monitoring' && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleRollback(deployment.id)}
                      className="flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Rollback
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Alert>
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              No active deployments. All deployments are complete.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Monitoring Charts */}
      {chartData.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Approval Rate Trend</CardTitle>
                <CardDescription>Real-time approval rate during deployment</CardDescription>
              </CardHeader>
              <CardContent>
                {historyLoading ? (
                  <Skeleton className="h-80 w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="approvalRate" stroke="#3b82f6" name="Approval Rate %" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Error Rate Trend</CardTitle>
                <CardDescription>Real-time error rate during deployment</CardDescription>
              </CardHeader>
              <CardContent>
                {historyLoading ? (
                  <Skeleton className="h-80 w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="errorRate" stroke="#ef4444" name="Error Rate %" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Throughput and Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Throughput & Performance</CardTitle>
              <CardDescription>Applications processed and processing time</CardDescription>
            </CardHeader>
            <CardContent>
              {historyLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="throughput" fill="#10b981" name="Throughput (apps/hr)" />
                    <Bar yAxisId="right" dataKey="processingTime" fill="#f59e0b" name="Processing Time (s)" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Health Summary */}
      <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Deployment Health Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-gray-600 mb-1">Overall Status</p>
              <p className="text-lg font-bold text-green-600">Healthy</p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Avg Approval Rate</p>
              <p className="text-lg font-bold text-blue-600">
                {chartData.length > 0 
                  ? Math.round(chartData.reduce((sum, d) => sum + d.approvalRate, 0) / chartData.length)
                  : 0}%
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Avg Error Rate</p>
              <p className="text-lg font-bold text-green-600">
                {chartData.length > 0 
                  ? Math.round(chartData.reduce((sum, d) => sum + d.errorRate, 0) / chartData.length)
                  : 0}%
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Active Deployments</p>
              <p className="text-lg font-bold text-gray-900">{deployments?.length || 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
