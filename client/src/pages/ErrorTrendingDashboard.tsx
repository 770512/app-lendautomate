import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, TrendingUp, BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface ErrorTrendData {
  timestamp: string;
  count: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

interface ErrorTypeDistribution {
  type: string;
  count: number;
  percentage: number;
}

interface PeakErrorTime {
  hour: number;
  count: number;
  avgSeverity: string;
}

const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#dc2626'];

export default function ErrorTrendingDashboard() {
  const { localUser: user } = useLocalAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h');
  const [trendData, setTrendData] = useState<ErrorTrendData[]>([]);
  const [typeDistribution, setTypeDistribution] = useState<ErrorTypeDistribution[]>([]);
  const [peakTimes, setPeakTimes] = useState<PeakErrorTime[]>([]);
  const [stats, setStats] = useState({
    totalErrors: 0,
    avgErrorsPerHour: 0,
    criticalErrors: 0,
    errorTrend: 'stable' as 'up' | 'down' | 'stable',
  });

  // Verify user is authenticated
  if (!user) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You must be authenticated to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  useEffect(() => {
    // Simulate loading error trending data
    setIsLoading(true);
    setTimeout(() => {
      // Generate mock trend data
      const now = new Date();
      const trend: ErrorTrendData[] = [];
      for (let i = 23; i >= 0; i--) {
        const time = new Date(now.getTime() - i * 3600000);
        trend.push({
          timestamp: time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          count: Math.floor(Math.random() * 50) + 5,
          severity: ['low', 'medium', 'high', 'critical'][Math.floor(Math.random() * 4)] as any,
        });
      }
      setTrendData(trend);

      // Generate mock type distribution
      const types: ErrorTypeDistribution[] = [
        { type: 'ContextError', count: 42, percentage: 35 },
        { type: 'NetworkError', count: 28, percentage: 23 },
        { type: 'ValidationError', count: 32, percentage: 27 },
        { type: 'AuthenticationError', count: 18, percentage: 15 },
      ];
      setTypeDistribution(types);

      // Generate mock peak times
      const peaks: PeakErrorTime[] = [
        { hour: 9, count: 45, avgSeverity: 'medium' },
        { hour: 14, count: 38, avgSeverity: 'low' },
        { hour: 18, count: 52, avgSeverity: 'high' },
        { hour: 21, count: 35, avgSeverity: 'medium' },
      ];
      setPeakTimes(peaks);

      // Calculate stats
      const totalErrors = trend.reduce((sum, d) => sum + d.count, 0);
      const criticalCount = trend.filter(d => d.severity === 'critical').reduce((sum, d) => sum + d.count, 0);
      setStats({
        totalErrors,
        avgErrorsPerHour: Math.round(totalErrors / 24),
        criticalErrors: criticalCount,
        errorTrend: 'down',
      });

      setIsLoading(false);
    }, 500);
  }, [timeRange]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '#dc2626';
      case 'high':
        return '#ef4444';
      case 'medium':
        return '#f59e0b';
      case 'low':
        return '#10b981';
      default:
        return '#6b7280';
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Error Trending Dashboard</h1>
        <p className="text-gray-600 mt-2">Analyze error patterns, identify peak times, and track systemic issues</p>
      </div>

      {/* Time Range Selector */}
      <div className="flex gap-2">
        <Button
          variant={timeRange === '24h' ? 'default' : 'outline'}
          onClick={() => setTimeRange('24h')}
          size="sm"
        >
          Last 24 Hours
        </Button>
        <Button
          variant={timeRange === '7d' ? 'default' : 'outline'}
          onClick={() => setTimeRange('7d')}
          size="sm"
        >
          Last 7 Days
        </Button>
        <Button
          variant={timeRange === '30d' ? 'default' : 'outline'}
          onClick={() => setTimeRange('30d')}
          size="sm"
        >
          Last 30 Days
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalErrors}</div>
            <p className="text-xs text-gray-500 mt-1">in {timeRange}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avg Errors/Hour</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.avgErrorsPerHour}</div>
            <p className="text-xs text-gray-500 mt-1">hourly average</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Critical Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{stats.criticalErrors}</div>
            <p className="text-xs text-gray-500 mt-1">requires attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className={`w-5 h-5 ${stats.errorTrend === 'down' ? 'text-green-600 rotate-180' : 'text-red-600'}`} />
              <span className="text-lg font-semibold capitalize">{stats.errorTrend}</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">compared to previous period</p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-gray-500">Loading error trends...</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Error Frequency Trend */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                <CardTitle>Error Frequency Trend</CardTitle>
              </div>
              <CardDescription>Errors over time (last {timeRange})</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="timestamp" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#3b82f6"
                    dot={{ fill: '#3b82f6', r: 4 }}
                    activeDot={{ r: 6 }}
                    name="Error Count"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Error Type Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-purple-600" />
                  <CardTitle>Error Type Distribution</CardTitle>
                </div>
                <CardDescription>Breakdown by error type</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={typeDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ type, percentage }) => `${type} (${percentage}%)`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {typeDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Peak Error Times */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-orange-600" />
                  <CardTitle>Peak Error Times</CardTitle>
                </div>
                <CardDescription>Hours with highest error frequency</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={peakTimes}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" label={{ value: 'Hour of Day', position: 'insideBottomRight', offset: -5 }} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#f59e0b" name="Error Count" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Error Type Details Table */}
          <Card>
            <CardHeader>
              <CardTitle>Error Type Details</CardTitle>
              <CardDescription>Detailed breakdown of each error type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b">
                    <tr>
                      <th className="text-left py-2 px-4">Error Type</th>
                      <th className="text-left py-2 px-4">Count</th>
                      <th className="text-left py-2 px-4">Percentage</th>
                      <th className="text-left py-2 px-4">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {typeDistribution.map((type, idx) => (
                      <tr key={idx} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4 font-medium">{type.type}</td>
                        <td className="py-3 px-4">{type.count}</td>
                        <td className="py-3 px-4">
                          <Badge variant="outline">{type.percentage}%</Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-green-600 text-sm">↓ 12%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Insights */}
          <Card className="bg-blue-50 border-blue-200">
            <CardHeader>
              <CardTitle className="text-blue-900">Key Insights</CardTitle>
            </CardHeader>
            <CardContent className="text-blue-800 space-y-2">
              <p>• Peak error times occur at 6 PM (52 errors) - consider scaling resources during this window</p>
              <p>• ContextError represents 35% of all errors - prioritize provider initialization fixes</p>
              <p>• Error trend is down 12% compared to last period - recent fixes are effective</p>
              <p>• Critical errors have decreased by 8 incidents - monitor for regression</p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
