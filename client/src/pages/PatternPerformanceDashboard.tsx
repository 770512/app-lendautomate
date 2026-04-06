import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, TrendingDown, TrendingUp, RefreshCw, Bell } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface PatternMetrics {
  patternId: string;
  patternName: string;
  status: 'active' | 'degraded' | 'critical';
  falsePositiveRate: number;
  errorReductionPercent: number;
  affectedUsers: number;
  suppressedErrors: number;
  lastUpdated: Date;
  trend: 'improving' | 'stable' | 'degrading';
  performanceHistory: Array<{
    timestamp: Date;
    falsePositiveRate: number;
    errorReduction: number;
  }>;
}

export default function PatternPerformanceDashboard() {
  const [patterns, setPatterns] = useState<PatternMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPattern, setSelectedPattern] = useState<PatternMetrics | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Mock data - replace with actual tRPC call
  useEffect(() => {
    const mockPatterns: PatternMetrics[] = [
      {
        patternId: 'pattern-1',
        patternName: 'Connection Timeout',
        status: 'active',
        falsePositiveRate: 0.02,
        errorReductionPercent: 95,
        affectedUsers: 1250,
        suppressedErrors: 4750,
        lastUpdated: new Date(),
        trend: 'stable',
        performanceHistory: [
          { timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000), falsePositiveRate: 0.025, errorReduction: 93 },
          { timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), falsePositiveRate: 0.023, errorReduction: 94 },
          { timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000), falsePositiveRate: 0.021, errorReduction: 95 },
          { timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000), falsePositiveRate: 0.02, errorReduction: 95 },
          { timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), falsePositiveRate: 0.02, errorReduction: 95 },
          { timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000), falsePositiveRate: 0.02, errorReduction: 95 },
          { timestamp: new Date(), falsePositiveRate: 0.02, errorReduction: 95 },
        ],
      },
      {
        patternId: 'pattern-2',
        patternName: 'CORS Error',
        status: 'degraded',
        falsePositiveRate: 0.08,
        errorReductionPercent: 72,
        affectedUsers: 340,
        suppressedErrors: 1020,
        lastUpdated: new Date(),
        trend: 'degrading',
        performanceHistory: [
          { timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000), falsePositiveRate: 0.03, errorReduction: 88 },
          { timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), falsePositiveRate: 0.04, errorReduction: 85 },
          { timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000), falsePositiveRate: 0.05, errorReduction: 82 },
          { timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000), falsePositiveRate: 0.06, errorReduction: 78 },
          { timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), falsePositiveRate: 0.07, errorReduction: 75 },
          { timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000), falsePositiveRate: 0.075, errorReduction: 73 },
          { timestamp: new Date(), falsePositiveRate: 0.08, errorReduction: 72 },
        ],
      },
      {
        patternId: 'pattern-3',
        patternName: 'Database Connection Error',
        status: 'critical',
        falsePositiveRate: 0.15,
        errorReductionPercent: 45,
        affectedUsers: 890,
        suppressedErrors: 2100,
        lastUpdated: new Date(),
        trend: 'degrading',
        performanceHistory: [
          { timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000), falsePositiveRate: 0.05, errorReduction: 85 },
          { timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), falsePositiveRate: 0.07, errorReduction: 78 },
          { timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000), falsePositiveRate: 0.09, errorReduction: 70 },
          { timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000), falsePositiveRate: 0.11, errorReduction: 60 },
          { timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), falsePositiveRate: 0.13, errorReduction: 52 },
          { timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000), falsePositiveRate: 0.14, errorReduction: 48 },
          { timestamp: new Date(), falsePositiveRate: 0.15, errorReduction: 45 },
        ],
      },
    ];

    setPatterns(mockPatterns);
    setSelectedPattern(mockPatterns[0]);
    setLoading(false);
  }, []);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      // Refresh metrics from server
      console.log('Refreshing pattern metrics...');
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'degraded':
        return 'bg-yellow-100 text-yellow-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'degrading':
        return <TrendingDown className="w-4 h-4 text-red-600" />;
      default:
        return <div className="w-4 h-4 text-gray-600">—</div>;
    }
  };

  if (loading) {
    return <div className="p-8">Loading pattern performance data...</div>;
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Pattern Performance Monitor</h1>
          <p className="text-gray-600 mt-2">Real-time monitoring of approved error suppression patterns</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={autoRefresh ? 'bg-blue-50' : ''}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            {autoRefresh ? 'Auto-Refresh ON' : 'Auto-Refresh OFF'}
          </Button>
        </div>
      </div>

      {/* Critical Alerts */}
      {patterns.some((p) => p.status === 'critical') && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>{patterns.filter((p) => p.status === 'critical').length} pattern(s)</strong> showing critical
            performance degradation. Immediate action recommended.
          </AlertDescription>
        </Alert>
      )}

      {/* Pattern Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {patterns.map((pattern) => (
          <Card
            key={pattern.patternId}
            className={`cursor-pointer transition-all ${selectedPattern?.patternId === pattern.patternId ? 'ring-2 ring-blue-500' : ''}`}
            onClick={() => setSelectedPattern(pattern)}
          >
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">{pattern.patternName}</CardTitle>
                  <CardDescription className="text-xs mt-1">{pattern.patternId}</CardDescription>
                </div>
                <Badge className={getStatusColor(pattern.status)}>{pattern.status.toUpperCase()}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-gray-600">False Positive Rate</p>
                  <p className="font-semibold">{(pattern.falsePositiveRate * 100).toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-gray-600">Error Reduction</p>
                  <p className="font-semibold">{pattern.errorReductionPercent}%</p>
                </div>
                <div>
                  <p className="text-gray-600">Affected Users</p>
                  <p className="font-semibold">{pattern.affectedUsers.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-gray-600">Suppressed</p>
                  <p className="font-semibold">{pattern.suppressedErrors.toLocaleString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm">
                {getTrendIcon(pattern.trend)}
                <span className={pattern.trend === 'degrading' ? 'text-red-600' : 'text-green-600'}>
                  {pattern.trend.charAt(0).toUpperCase() + pattern.trend.slice(1)}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed Chart */}
      {selectedPattern && (
        <Card>
          <CardHeader>
            <CardTitle>Performance Trend - {selectedPattern.patternName}</CardTitle>
            <CardDescription>Last 6 hours of metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={selectedPattern.performanceHistory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(time) => new Date(time).toLocaleTimeString()}
                />
                <YAxis yAxisId="left" label={{ value: 'False Positive Rate (%)', angle: -90, position: 'insideLeft' }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  label={{ value: 'Error Reduction (%)', angle: 90, position: 'insideRight' }}
                />
                <Tooltip
                  formatter={(value) => `${(value * 100).toFixed(1)}%`}
                  labelFormatter={(label) => new Date(label).toLocaleTimeString()}
                />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="falsePositiveRate"
                  stroke="#ef4444"
                  name="False Positive Rate"
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="errorReduction"
                  stroke="#22c55e"
                  name="Error Reduction %"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      {selectedPattern && (
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedPattern.status === 'critical' && (
              <Button variant="destructive" className="w-full">
                <AlertTriangle className="w-4 h-4 mr-2" />
                Disable Pattern - Performance Critical
              </Button>
            )}
            {selectedPattern.status === 'degraded' && (
              <Button variant="outline" className="w-full">
                <Bell className="w-4 h-4 mr-2" />
                Notify Team - Performance Degrading
              </Button>
            )}
            <Button variant="outline" className="w-full">
              View Pattern Details
            </Button>
            <Button variant="outline" className="w-full">
              View Affected Errors
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
