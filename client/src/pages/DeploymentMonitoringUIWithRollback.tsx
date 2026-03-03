'use client';
import { useState } from 'react';
import { trpc } from '@/lib/trpc';
import { useDeploymentMetrics } from '@/hooks/useDeploymentWebSocket';
import { RollbackConfirmationDialog, RollbackImpact } from '@/components/dialogs/RollbackConfirmationDialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertTriangle, RotateCcw, Pause, Play, CheckCircle, Clock } from 'lucide-react';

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

  // Fetch deployment metrics
  const { data: deploymentMetrics } = trpc.ruleDeploymentScheduler.getDeploymentMetrics.useQuery(
    { deploymentId },
    { enabled: !!deploymentId, refetchInterval: 5000 }
  );

  // Fetch rollback impact
  const { data: rollbackImpact } = trpc.ruleDeploymentScheduler.getRollbackImpact.useQuery(
    { deploymentId },
    { enabled: !!deploymentId }
  );

  const rollbackMutation = trpc.ruleDeploymentScheduler.rollbackDeployment.useMutation({
    onSuccess: () => {
      setRollbackDialogOpen(false);
      setRollbackError(null);
      utils.ruleDeploymentScheduler.getDeployment.invalidate();
      utils.ruleDeploymentScheduler.getDeploymentMetrics.invalidate();
    },
    onError: (error) => {
      setRollbackError(error.message);
    },
  });

  if (deploymentLoading) {
    return <div className="flex items-center justify-center p-8">Loading deployment details...</div>;
  }

  if (!deployment) {
    return <div className="flex items-center justify-center p-8">Deployment not found</div>;
  }

  const statusColor = {
    active: 'bg-green-100 text-green-800',
    paused: 'bg-yellow-100 text-yellow-800',
    completed: 'bg-blue-100 text-blue-800',
    failed: 'bg-red-100 text-red-800',
  }[deployment.status] || 'bg-gray-100 text-gray-800';

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Deployment Monitoring</h1>
          <p className="text-gray-600">Monitor and manage active deployments</p>
        </div>
        <Badge className={statusColor}>{deployment.status}</Badge>
      </div>

      {/* Deployment Status */}
      <Card>
        <CardHeader>
          <CardTitle>Deployment Status</CardTitle>
          <CardDescription>Current deployment metrics and performance</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-gray-600">Rules Deployed</p>
              <p className="text-2xl font-bold">{deployment.rulesCount}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Approval Rate</p>
              <p className="text-2xl font-bold">{deploymentMetrics?.approvalRate.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Avg Processing Time</p>
              <p className="text-2xl font-bold">{deploymentMetrics?.avgProcessingTime.toFixed(0)}ms</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Error Rate</p>
              <p className="text-2xl font-bold">{deploymentMetrics?.errorRate.toFixed(1)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Performance Charts */}
      {deploymentMetrics && (
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={deploymentMetrics.trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="timestamp" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="approvalRate" stroke="#8884d8" name="Approval Rate %" />
                <Line type="monotone" dataKey="errorRate" stroke="#ff7300" name="Error Rate %" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Rollback Section */}
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-red-900">Rollback Deployment</CardTitle>
          <CardDescription>Revert to previous rule configuration</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {rollbackError && (
            <Alert className="border-red-300 bg-red-100">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">{rollbackError}</AlertDescription>
            </Alert>
          )}
          <Button
            onClick={() => setRollbackDialogOpen(true)}
            variant="destructive"
            disabled={isRollingBack}
            className="w-full"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            {isRollingBack ? 'Rolling back...' : 'Initiate Rollback'}
          </Button>
        </CardContent>
      </Card>

      {/* Rollback Confirmation Dialog */}
      {rollbackImpact && (
        <RollbackConfirmationDialog
          open={rollbackDialogOpen}
          onOpenChange={setRollbackDialogOpen}
          impact={rollbackImpact}
          onConfirm={() => {
            setIsRollingBack(true);
            rollbackMutation.mutate({ deploymentId });
          }}
          isLoading={isRollingBack}
        />
      )}
    </div>
  );
}

export default DeploymentMonitoringUIWithRollbackPage;
