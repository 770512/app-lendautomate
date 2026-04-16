import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, TrendingUp, Users, Clock, Zap } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';

interface ClusterVisualization {
  id: string;
  errorCount: number;
  uniqueUsers: number;
  severity: 'critical' | 'high' | 'medium' | 'low';
  confidence: number;
  timeRange: {
    start: string;
    end: string;
    durationMinutes: number;
  };
  errorMessages: string[];
  affectedPages: string[];
  rootCauseHypotheses: Array<{
    hypothesis: string;
    confidence: number;
    evidence: string[];
    suggestedFix?: string;
  }>;
  metadata: {
    commonPages: string[];
    commonTimes: string[];
    affectedBrowsers: string[];
    affectedDevices: string[];
  };
}

export function ErrorCorrelationDashboard() {
  const { localUser: user } = useLocalAuth();
  const [timeRangeHours, setTimeRangeHours] = useState(24);
  const [correlationThreshold, setCorrelationThreshold] = useState(0.6);
  const [selectedCluster, setSelectedCluster] = useState<string | null>(null);

  // Verify user is admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="text-gray-600">Only admins can access this dashboard</p>
        </div>
      </div>
    );
  }

  // Query clusters
  const { data: clusterData, isLoading: clustersLoading } = trpc.errorCorrelation.analyzeClusters.useQuery({
    timeRangeHours,
    correlationThreshold,
  });

  // Query statistics
  const { data: statsData, isLoading: statsLoading } = trpc.errorCorrelation.getStatistics.useQuery();

  // Get selected cluster details
  const selectedClusterData = useMemo(() => {
    if (!selectedCluster || !clusterData?.clusters) return null;
    return clusterData.clusters.find((c) => c.id === selectedCluster);
  }, [selectedCluster, clusterData]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '🔴';
      case 'high':
        return '🟠';
      case 'medium':
        return '🟡';
      default:
        return '🔵';
    }
  };

  if (clustersLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Analyzing error correlations...</p>
        </div>
      </div>
    );
  }

  const clusters = clusterData?.clusters || [];
  const stats = statsData?.statistics;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Error Correlation Analysis</h1>
        <p className="text-gray-600 mt-2">
          Analyze related errors to identify root causes and systemic issues
        </p>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.totalErrors}</div>
              <p className="text-xs text-gray-500 mt-1">Last 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Users className="h-4 w-4" />
                Unique Users
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.uniqueUsers}</div>
              <p className="text-xs text-gray-500 mt-1">Affected users</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Critical Clusters
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">{stats.criticalClusters}</div>
              <p className="text-xs text-gray-500 mt-1">Require immediate attention</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Avg Cluster Size
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.averageClusterSize.toFixed(1)}</div>
              <p className="text-xs text-gray-500 mt-1">Errors per cluster</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Analysis Parameters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Time Range (hours)</label>
              <Input
                type="number"
                value={timeRangeHours}
                onChange={(e) => setTimeRangeHours(parseInt(e.target.value))}
                min={1}
                max={720}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Correlation Threshold (0-1)</label>
              <Input
                type="number"
                value={correlationThreshold}
                onChange={(e) => setCorrelationThreshold(parseFloat(e.target.value))}
                min={0}
                max={1}
                step={0.1}
                className="mt-1"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Clusters List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Clusters Column */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Error Clusters ({clusters.length})</CardTitle>
              <CardDescription>Related errors grouped by correlation analysis</CardDescription>
            </CardHeader>
            <CardContent>
              {clusters.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">No error clusters found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {clusters.map((cluster) => (
                    <div
                      key={cluster.id}
                      onClick={() => setSelectedCluster(cluster.id)}
                      className={`p-4 border rounded-lg cursor-pointer transition ${
                        selectedCluster === cluster.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xl">{getSeverityIcon(cluster.severity)}</span>
                            <Badge className={getSeverityColor(cluster.severity)}>
                              {cluster.severity.toUpperCase()}
                            </Badge>
                            <span className="text-sm text-gray-500">
                              Confidence: {Math.round(cluster.confidence * 100)}%
                            </span>
                          </div>
                          <p className="text-sm font-medium line-clamp-2">
                            {cluster.errorMessages[0]}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-gray-600">
                            <span className="flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {cluster.errorCount} errors
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {cluster.uniqueUsers} users
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {cluster.timeRange.durationMinutes}m span
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Details Column */}
        <div>
          {selectedClusterData ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Cluster Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Affected Pages */}
                <div>
                  <h4 className="text-sm font-medium mb-2">Affected Pages</h4>
                  <div className="space-y-1">
                    {selectedClusterData.affectedPages.map((page) => (
                      <div key={page} className="text-xs bg-gray-100 p-2 rounded">
                        {page}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Metadata */}
                <div>
                  <h4 className="text-sm font-medium mb-2">Environment</h4>
                  <div className="text-xs space-y-1">
                    {selectedClusterData.metadata.affectedBrowsers.length > 0 && (
                      <div>
                        <span className="font-medium">Browsers:</span>{' '}
                        {selectedClusterData.metadata.affectedBrowsers.join(', ')}
                      </div>
                    )}
                    {selectedClusterData.metadata.affectedDevices.length > 0 && (
                      <div>
                        <span className="font-medium">Devices:</span>{' '}
                        {selectedClusterData.metadata.affectedDevices.join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                {/* Root Cause Hypotheses */}
                {selectedClusterData.rootCauseHypotheses.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                      <Zap className="h-4 w-4" />
                      Root Cause Hypotheses
                    </h4>
                    <div className="space-y-2">
                      {selectedClusterData.rootCauseHypotheses.map((hypothesis, idx) => (
                        <div key={idx} className="text-xs bg-blue-50 p-2 rounded border border-blue-200">
                          <div className="font-medium mb-1">{hypothesis.hypothesis}</div>
                          <div className="text-gray-600 mb-1">
                            Confidence: {Math.round(hypothesis.confidence * 100)}%
                          </div>
                          {hypothesis.suggestedFix && (
                            <div className="text-green-700 bg-green-50 p-1 rounded mt-1">
                              Fix: {hypothesis.suggestedFix}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <p>Select a cluster to view details</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
