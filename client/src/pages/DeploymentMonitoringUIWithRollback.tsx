import { useState, useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import { useDeploymentMetrics } from '@/hooks/useDeploymentWebSocket';
import { RollbackConfirmationDialog, RollbackImpact } from '@/components/dialogs/RollbackConfirmationDialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertTriangle, RotateCcw, Pause, Play, CheckCircle, Clock } from 'lucide-react';
import { useState } from 'react';

interface DeploymentMonitoringUIWithRollbackProps {
  deploymentId: string;
}

function DeploymentMonitoringUIWithRollbackPage({ deploymentId = 'default' }: Partial<DeploymentMonitoringUIWithRollbackProps>) {
  const [rollbackDialogOpen, setRollbackDialogOpen] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  const metrics = useDeploymentMetrics(deploymentId);
  const utils = trpc.useUtils();

  // Fetch deployment details
  const { data: deployment, isLoading: deploymentLoading } = trpc.ruleDeploymentScheduler.getDeployment.useQuery(
    { deploymentId },
    { enabled: !!deploymentId }
  );

  // Fetch rollback impact data
  const { data: rollbackImpacts, isLoading: impactsLoading } = trpc.ruleDeploymentScheduler.calculateRollbackImpact.useQuery(
    { deploymentId },
    { enabled: !!deploymentId && rollbackDialogOpen }
  );

  // Fetch deployment status
  const { data: status } = trpc.ruleDeploymentScheduler.getDeploymentStatus.useQuery(
    { deploymentId },
    { enabled: !!deploymentId, refetchInterval: 5000 }
  );

  // Mutation for rollback
  const rollbackMutation = trpc.ruleDeploymentScheduler.rollbackDeployment.useMutation({
    onSuccess: () => {
      utils.ruleDeploymentScheduler.getDeploymentStatus.invalidate();
      setRollbackDialogOpen(false);
      setIsRollingBack(false);
    },
    onError: (error) => {
      setRollbackError(error.message);
      setIsRollingBack(false);
    },
  });

  // Mutation for pause
  const pauseMutation = trpc.ruleDeploymentScheduler.pauseDeployment.useMutation({
    onSuccess: () => {
      utils.ruleDeploymentScheduler.getDeploymentStatus.invalidate();
    },
  });

  // Mutation for resume
  const resumeMutation = trpc.ruleDeploymentScheduler.resumeDeployment.useMutation({
    onSuccess: () => {
      utils.ruleDeploymentScheduler.getDeploymentStatus.invalidate();
    },
  });

  const handleRollback = async () => {
    setIsRollingBack(true);
    setRollbackError(null);
    try {
      await rollbackMutation.mutateAsync({ deploymentId });
    } catch (err) {
      // Error is handled in onError callback
    }
  };

  const isPaused = status?.status === 'paused';
  const isCompleted = status?.status === 'completed' || status?.status === 'rolled_back';
  const canRollback = !isCompleted && status?.createdAt && Date.now() - new Date(status.createdAt).getTime() < 24 * 60 * 60 * 1000;

  // Generate mock metrics data for charts
  const metricsData = useMemo(() => {
    return Array.from({ length: 10 }, (_, i) => ({
      time: `${i * 10}m`,
      approvalRate: Math.max(60, metrics.approvalRate - Math.random() * 20),
      errorRate: Math.min(10, metrics.errorRate + Math.random() * 5),
      throughput: Math.max(50, metrics.throughput - Math.random() * 30),
    }));
  }, [metrics]);

  if (deploymentLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded animate-pulse"></div>
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{deployment?.name || 'Deployment Monitoring'}</h1>
          <p className="text-gray-600 mt-1">Real-time monitoring and control of active deployments</p>
        </div>
        <div className="flex gap-2">
          {!isCompleted && (
            <>
              <Button
                variant="outline"
                onClick={() => (isPaused ? resumeMutation.mutate({ deploymentId }) : pauseMutation.mutate({ deploymentId }))}
                disabled={pauseMutation.isPending || resumeMutation.isPending}
                className="flex items-center gap-2"
              >
                {isPaused ? (
                  <>
                    <Play className="w-4 h-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause
                  </>
                )}
              </Button>
              {canRollback && (
                <Button
                  variant="destructive"
                  onClick={() => setRollbackDialogOpen(true)}
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rollback
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Status Alert */}
      {status?.status === 'error' && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            Deployment encountered an error. {canRollback && 'You can rollback to the previous version.'}
          </AlertDescription>
        </Alert>
      )}

      {rollbackError && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">{rollbackError}</AlertDescription>
        </Alert>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-blue-600">{Math.round(metrics.approvalRate)}%</p>
              <p className="text-sm text-gray-600 mt-1">Approval Rate</p>
              <Badge variant="outline" className="mt-2">
                {metrics.approvalRate > 80 ? '✓ Healthy' : metrics.approvalRate > 60 ? '⚠ Warning' : '✗ Critical'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-orange-600">{Math.round(metrics.errorRate * 10) / 10}%</p>
              <p className="text-sm text-gray-600 mt-1">Error Rate</p>
              <Badge variant="outline" className="mt-2">
                {metrics.errorRate < 2 ? '✓ Healthy' : metrics.errorRate < 5 ? '⚠ Warning' : '✗ Critical'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-purple-600">{Math.round(metrics.processingTime)}s</p>
              <p className="text-sm text-gray-600 mt-1">Processing Time</p>
              <Badge variant="outline" className="mt-2">
                {metrics.processingTime < 20 ? '✓ Fast' : metrics.processingTime < 30 ? '⚠ Slow' : '✗ Very Slow'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-green-600">{Math.round(metrics.throughput)}</p>
              <p className="text-sm text-gray-600 mt-1">Throughput (apps/hr)</p>
              <Badge variant="outline" className="mt-2">
                {metrics.throughput > 150 ? '✓ High' : metrics.throughput > 100 ? '⚠ Normal' : '✗ Low'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Deployment Status */}
      {status && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-blue-600" />
              Deployment Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <Badge className="mt-1 capitalize">{status.status}</Badge>
              </div>
              <div>
                <p className="text-sm text-gray-600">Progress</p>
                <div className="mt-1 w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${status.progress || 0}%` }}
                  ></div>
                </div>
                <p className="text-xs text-gray-600 mt-1">{status.progress || 0}%</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Uptime</p>
                <div className="flex items-center gap-1 mt-1">
                  <Clock className="w-4 h-4 text-gray-600" />
                  <p className="text-sm font-semibold">
                    {Math.floor((Date.now() - new Date(status.createdAt).getTime()) / 60000)} min
                  </p>
                </div>
              </div>
            </div>

            {canRollback && (
              <Alert className="bg-yellow-50 border-yellow-200">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <AlertDescription className="text-yellow-800 text-sm">
                  Rollback available for {Math.round((24 * 60 - (Date.now() - new Date(status.createdAt).getTime()) / 60000))} more minutes
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Performance Trends */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approval Rate Trend</CardTitle>
            <CardDescription>Last 100 minutes</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={metricsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="approvalRate" stroke="#3b82f6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Error Rate Trend</CardTitle>
            <CardDescription>Last 100 minutes</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={metricsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="errorRate" stroke="#f97316" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Throughput & Processing Time */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Throughput & Processing Time</CardTitle>
          <CardDescription>Performance metrics over time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={metricsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="throughput" fill="#10b981" name="Throughput (apps/hr)" />
              <Bar yAxisId="right" dataKey="processingTime" fill="#8b5cf6" name="Processing Time (s)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Rollback Confirmation Dialog */}
      {rollbackImpacts && (
        <RollbackConfirmationDialog
          open={rollbackDialogOpen}
          onOpenChange={setRollbackDialogOpen}
          deploymentId={deploymentId}
          deploymentName={deployment?.name || 'Deployment'}
          impacts={rollbackImpacts}
          onConfirm={handleRollback}
          isLoading={isRollingBack}
        />
      )}
    </div>
  );
}

export default DeploymentMonitoringUIWithRollbackPage;
