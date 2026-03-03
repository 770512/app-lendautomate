import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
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

/**
 * Deployment Monitoring UI
 * 
 * Features:
 * - Real-time deployment status
 * - Active deployment monitoring
 * - One-click rollback
 * - Error alerts
 * - Performance metrics
 */

interface ActiveDeployment {
  id: string;
  ruleName: string;
  status: 'validating' | 'deploying' | 'monitoring' | 'deployed' | 'failed';
  progress: number;
  startTime: number;
  estimatedDuration: number;
  currentMetrics: {
    approvalRate: number;
    processingTime: number;
    errorRate: number;
  };
  errors: string[];
  warnings: string[];
  canRollback: boolean;
  rollbackDeadline: number;
}

interface MonitoringMetric {
  time: string;
  approvalRate: number;
  errorRate: number;
  processingTime: number;
  throughput: number;
}

export default function DeploymentMonitoringUI() {
  const [activeDeployments, setActiveDeployments] = useState<ActiveDeployment[]>([
    {
      id: 'dep_1',
      ruleName: 'Auto-Approve Low Risk',
      status: 'monitoring',
      progress: 85,
      startTime: Date.now() - 5 * 60 * 1000,
      estimatedDuration: 10 * 60 * 1000,
      currentMetrics: {
        approvalRate: 92,
        processingTime: 4.5,
        errorRate: 0.8,
      },
      errors: [],
      warnings: ['Processing time slightly elevated'],
      canRollback: true,
      rollbackDeadline: Date.now() + 24 * 60 * 60 * 1000,
    },
    {
      id: 'dep_2',
      ruleName: 'Manual Review Medium Risk',
      status: 'deploying',
      progress: 45,
      startTime: Date.now() - 3 * 60 * 1000,
      estimatedDuration: 10 * 60 * 1000,
      currentMetrics: {
        approvalRate: 65,
        processingTime: 8.2,
        errorRate: 1.2,
      },
      errors: [],
      warnings: [],
      canRollback: false,
      rollbackDeadline: Date.now() + 24 * 60 * 60 * 1000,
    },
  ]);

  const [monitoringData, setMonitoringData] = useState<MonitoringMetric[]>([
    { time: '14:00', approvalRate: 88, errorRate: 1.5, processingTime: 5.2, throughput: 120 },
    { time: '14:05', approvalRate: 89, errorRate: 1.3, processingTime: 5.1, throughput: 125 },
    { time: '14:10', approvalRate: 90, errorRate: 1.1, processingTime: 4.9, throughput: 132 },
    { time: '14:15', approvalRate: 91, errorRate: 0.9, processingTime: 4.8, throughput: 138 },
    { time: '14:20', approvalRate: 92, errorRate: 0.8, processingTime: 4.5, throughput: 145 },
  ]);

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
    switch (status) {
      case 'validating':
        return 'Validating';
      case 'deploying':
        return 'Deploying';
      case 'monitoring':
        return 'Monitoring';
      case 'deployed':
        return 'Deployed';
      case 'failed':
        return 'Failed';
      default:
        return status;
    }
  };

  const handleRollback = (deploymentId: string) => {
    alert(`Rollback initiated for deployment ${deploymentId}`);
    // Implement rollback logic
  };

  const handlePause = (deploymentId: string) => {
    alert(`Deployment ${deploymentId} paused`);
    // Implement pause logic
  };

  const handleResume = (deploymentId: string) => {
    alert(`Deployment ${deploymentId} resumed`);
    // Implement resume logic
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Deployment Monitoring</h1>
          <p className="text-gray-600 mt-1">Real-time deployment status and monitoring metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-green-50">
            <div className="w-2 h-2 bg-green-600 rounded-full mr-2"></div>
            {activeDeployments.length} Active
          </Badge>
        </div>
      </div>

      {/* Active Deployments */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Active Deployments</h2>

        {activeDeployments.map((deployment) => (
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
                      Started {Math.round((Date.now() - deployment.startTime) / 60000)} minutes ago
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
                  <span className="text-sm font-semibold text-gray-900">{deployment.progress}%</span>
                </div>
                <Progress value={deployment.progress} className="h-2" />
              </div>

              {/* Current Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Approval Rate</p>
                  <p className="text-2xl font-bold text-blue-600">{deployment.currentMetrics.approvalRate}%</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Processing Time</p>
                  <p className="text-2xl font-bold text-green-600">{deployment.currentMetrics.processingTime}s</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Error Rate</p>
                  <p className="text-2xl font-bold text-red-600">{deployment.currentMetrics.errorRate}%</p>
                </div>
              </div>

              {/* Errors and Warnings */}
              {deployment.errors.length > 0 && (
                <Alert className="bg-red-50 border-red-200">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">
                    {deployment.errors.map((error, idx) => (
                      <div key={idx}>{error}</div>
                    ))}
                  </AlertDescription>
                </Alert>
              )}

              {deployment.warnings.length > 0 && (
                <Alert className="bg-yellow-50 border-yellow-200">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-800">
                    {deployment.warnings.map((warning, idx) => (
                      <div key={idx}>{warning}</div>
                    ))}
                  </AlertDescription>
                </Alert>
              )}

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
                    disabled={!deployment.canRollback}
                    className="flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Rollback
                  </Button>
                )}

                {deployment.canRollback && (
                  <span className="text-xs text-gray-500 ml-auto">
                    Rollback available until {new Date(deployment.rollbackDeadline).toLocaleTimeString()}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Monitoring Charts */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approval Rate Trend</CardTitle>
            <CardDescription>Real-time approval rate during deployment</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monitoringData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="approvalRate" stroke="#3b82f6" name="Approval Rate %" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Error Rate Trend</CardTitle>
            <CardDescription>Real-time error rate during deployment</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monitoringData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="errorRate" stroke="#ef4444" name="Error Rate %" />
              </LineChart>
            </ResponsiveContainer>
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
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monitoringData}>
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
        </CardContent>
      </Card>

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
              <p className="text-lg font-bold text-blue-600">90.2%</p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Avg Error Rate</p>
              <p className="text-lg font-bold text-green-600">1.1%</p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Estimated Completion</p>
              <p className="text-lg font-bold text-gray-900">5 minutes</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
