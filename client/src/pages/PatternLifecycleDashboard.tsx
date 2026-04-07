import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, TrendingUp, TrendingDown, Zap } from 'lucide-react';

interface PatternLifecycleStage {
  id: string;
  name: string;
  patternName: string;
  stage: 'creation' | 'approval' | 'deployment' | 'monitoring' | 'rollback' | 'retired';
  createdAt: string;
  approvedAt?: string;
  deployedAt?: string;
  healthScore: number;
  errorReduction: number;
  affectedUsers: number;
  status: 'active' | 'paused' | 'degraded' | 'failed';
  lastUpdate: string;
}

interface LifecycleMetrics {
  totalPatterns: number;
  activePatterns: number;
  degradedPatterns: number;
  retiredPatterns: number;
  avgHealthScore: number;
  avgErrorReduction: number;
}

export default function PatternLifecycleDashboard() {
  const auth = useLocalAuth();
  const [patterns, setPatterns] = useState<PatternLifecycleStage[]>([]);
  const [metrics, setMetrics] = useState<LifecycleMetrics | null>(null);
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!auth.user) {
      return;
    }

    // Fetch pattern lifecycle data
    const fetchPatterns = async () => {
      try {
        setIsLoading(true);
        // Mock data - replace with actual tRPC call
        const mockPatterns: PatternLifecycleStage[] = [
          {
            id: 'pattern_1',
            name: 'NullPointerException Suppression',
            patternName: 'NPE-001',
            stage: 'monitoring',
            createdAt: '2026-03-15T10:00:00Z',
            approvedAt: '2026-03-16T14:30:00Z',
            deployedAt: '2026-03-17T08:00:00Z',
            healthScore: 0.92,
            errorReduction: 85.5,
            affectedUsers: 1250,
            status: 'active',
            lastUpdate: '2026-04-07T09:30:00Z',
          },
          {
            id: 'pattern_2',
            name: 'Timeout Error Pattern',
            patternName: 'TIMEOUT-002',
            stage: 'monitoring',
            createdAt: '2026-03-20T11:00:00Z',
            approvedAt: '2026-03-21T16:00:00Z',
            deployedAt: '2026-03-22T09:00:00Z',
            healthScore: 0.68,
            errorReduction: 45.2,
            affectedUsers: 340,
            status: 'degraded',
            lastUpdate: '2026-04-07T08:15:00Z',
          },
          {
            id: 'pattern_3',
            name: 'Authentication Failed Pattern',
            patternName: 'AUTH-003',
            stage: 'approval',
            createdAt: '2026-04-01T13:00:00Z',
            healthScore: 0.0,
            errorReduction: 0,
            affectedUsers: 0,
            status: 'paused',
            lastUpdate: '2026-04-06T15:00:00Z',
          },
        ];

        setPatterns(mockPatterns);

        // Calculate metrics
        const totalPatterns = mockPatterns.length;
        const activePatterns = mockPatterns.filter(p => p.status === 'active').length;
        const degradedPatterns = mockPatterns.filter(p => p.status === 'degraded').length;
        const retiredPatterns = mockPatterns.filter(p => p.stage === 'retired').length;
        const avgHealthScore = mockPatterns.reduce((sum, p) => sum + p.healthScore, 0) / totalPatterns;
        const avgErrorReduction = mockPatterns.reduce((sum, p) => sum + p.errorReduction, 0) / totalPatterns;

        setMetrics({
          totalPatterns,
          activePatterns,
          degradedPatterns,
          retiredPatterns,
          avgHealthScore,
          avgErrorReduction,
        });
      } catch (error) {
        console.error('Failed to fetch pattern lifecycle data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPatterns();
  }, [auth.user]);

  const getStageIcon = (stage: string) => {
    switch (stage) {
      case 'creation':
        return <Zap className="w-4 h-4" />;
      case 'approval':
        return <Clock className="w-4 h-4" />;
      case 'deployment':
        return <TrendingUp className="w-4 h-4" />;
      case 'monitoring':
        return <CheckCircle className="w-4 h-4" />;
      case 'rollback':
        return <TrendingDown className="w-4 h-4" />;
      case 'retired':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      case 'degraded':
        return 'bg-orange-100 text-orange-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredPatterns = selectedStage === 'all'
    ? patterns
    : patterns.filter(p => p.stage === selectedStage);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500">Loading pattern lifecycle data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Pattern Lifecycle Dashboard</h1>
        <p className="text-gray-600 mt-2">Unified view of all patterns across their full lifecycle</p>
      </div>

      {/* Key Metrics */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Patterns</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.totalPatterns}</div>
              <p className="text-xs text-gray-500 mt-1">{metrics.activePatterns} active</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Avg Health Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(metrics.avgHealthScore * 100).toFixed(0)}%</div>
              <p className="text-xs text-gray-500 mt-1">{metrics.degradedPatterns} degraded</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Avg Error Reduction</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.avgErrorReduction.toFixed(1)}%</div>
              <p className="text-xs text-gray-500 mt-1">Across all patterns</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Retired Patterns</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.retiredPatterns}</div>
              <p className="text-xs text-gray-500 mt-1">No longer active</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Patterns Table */}
      <Card>
        <CardHeader>
          <CardTitle>Pattern Lifecycle Stages</CardTitle>
          <CardDescription>View all patterns across their lifecycle stages</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedStage} onValueChange={setSelectedStage} className="w-full">
            <TabsList className="grid w-full grid-cols-7">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="creation">Creation</TabsTrigger>
              <TabsTrigger value="approval">Approval</TabsTrigger>
              <TabsTrigger value="deployment">Deploy</TabsTrigger>
              <TabsTrigger value="monitoring">Monitor</TabsTrigger>
              <TabsTrigger value="rollback">Rollback</TabsTrigger>
              <TabsTrigger value="retired">Retired</TabsTrigger>
            </TabsList>

            <TabsContent value={selectedStage} className="mt-4">
              <div className="space-y-3">
                {filteredPatterns.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No patterns in this stage</p>
                ) : (
                  filteredPatterns.map(pattern => (
                    <div key={pattern.id} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            {getStageIcon(pattern.stage)}
                            <h3 className="font-semibold">{pattern.name}</h3>
                            <Badge variant="outline">{pattern.patternName}</Badge>
                            <Badge className={getStatusColor(pattern.status)}>
                              {pattern.status.toUpperCase()}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-4 gap-4 text-sm text-gray-600 mt-3">
                            <div>
                              <p className="text-xs text-gray-500">Health Score</p>
                              <p className="font-semibold">{(pattern.healthScore * 100).toFixed(0)}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">Error Reduction</p>
                              <p className="font-semibold">{pattern.errorReduction.toFixed(1)}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">Affected Users</p>
                              <p className="font-semibold">{pattern.affectedUsers}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">Last Update</p>
                              <p className="font-semibold">{new Date(pattern.lastUpdate).toLocaleDateString()}</p>
                            </div>
                          </div>

                          <div className="flex gap-2 mt-3">
                            {pattern.stage === 'approval' && (
                              <>
                                <Button size="sm" variant="default">Approve</Button>
                                <Button size="sm" variant="outline">Reject</Button>
                              </>
                            )}
                            {pattern.stage === 'monitoring' && (
                              <>
                                <Button size="sm" variant="outline">View Details</Button>
                                {pattern.status === 'degraded' && (
                                  <Button size="sm" variant="destructive">Initiate Rollback</Button>
                                )}
                              </>
                            )}
                            {pattern.stage === 'rollback' && (
                              <Button size="sm" variant="outline">View Rollback Log</Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Timeline View */}
      <Card>
        <CardHeader>
          <CardTitle>Pattern Timeline</CardTitle>
          <CardDescription>Visual timeline of pattern progression through stages</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {patterns.slice(0, 3).map((pattern, idx) => (
              <div key={pattern.id} className="relative">
                <div className="flex items-center gap-4">
                  <div className="w-32 text-sm font-medium truncate">{pattern.patternName}</div>
                  <div className="flex-1 flex items-center gap-2">
                    {['creation', 'approval', 'deployment', 'monitoring'].map((stage, i) => (
                      <div key={stage} className="flex items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${
                          ['creation', 'approval', 'deployment', 'monitoring'].indexOf(pattern.stage) >= i
                            ? 'bg-blue-500 text-white'
                            : 'bg-gray-200 text-gray-600'
                        }`}>
                          {i + 1}
                        </div>
                        {i < 3 && <div className="w-8 h-0.5 bg-gray-300" />}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
