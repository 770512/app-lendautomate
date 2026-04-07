import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AlertCircle, TrendingUp, Clock, CheckCircle, AlertTriangle } from 'lucide-react';

interface SLAMetrics {
  errorType: string;
  totalErrors: number;
  resolvedErrors: number;
  averageResolutionTime: number; // in hours
  slaTarget: number; // in hours
  slaCompliance: number; // percentage
  status: 'compliant' | 'at-risk' | 'breached';
  trend: number; // percentage change
}

interface TeamPerformance {
  teamMember: string;
  assignedErrors: number;
  resolvedErrors: number;
  averageResolutionTime: number;
  slaComplianceRate: number;
  efficiency: number; // errors resolved per day
}

interface SLADashboardData {
  overallCompliance: number;
  totalErrors: number;
  resolvedErrors: number;
  unresolvedErrors: number;
  averageResolutionTime: number;
  errorMetrics: SLAMetrics[];
  teamPerformance: TeamPerformance[];
  complianceTrend: Array<{ date: string; compliance: number }>;
  resolutionTimeByType: Array<{ type: string; time: number; target: number }>;
}

export default function ErrorResolutionSLADashboard() {
  const auth = useLocalAuth();
  const [data, setData] = useState<SLADashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);

  useEffect(() => {
    // Mock data for demonstration
    const mockData: SLADashboardData = {
      overallCompliance: 87.5,
      totalErrors: 245,
      resolvedErrors: 198,
      unresolvedErrors: 47,
      averageResolutionTime: 4.2,
      errorMetrics: [
        {
          errorType: 'Database Connection',
          totalErrors: 45,
          resolvedErrors: 42,
          averageResolutionTime: 2.1,
          slaTarget: 4,
          slaCompliance: 93.3,
          status: 'compliant',
          trend: 5,
        },
        {
          errorType: 'Authentication Failure',
          totalErrors: 38,
          resolvedErrors: 32,
          averageResolutionTime: 3.5,
          slaTarget: 2,
          slaCompliance: 78.9,
          status: 'at-risk',
          trend: -8,
        },
        {
          errorType: 'Payment Processing',
          totalErrors: 52,
          resolvedErrors: 48,
          averageResolutionTime: 5.2,
          slaTarget: 1,
          slaCompliance: 75.0,
          status: 'breached',
          trend: -12,
        },
        {
          errorType: 'UI Rendering',
          totalErrors: 65,
          resolvedErrors: 58,
          averageResolutionTime: 4.8,
          slaTarget: 8,
          slaCompliance: 89.2,
          status: 'compliant',
          trend: 3,
        },
        {
          errorType: 'API Timeout',
          totalErrors: 45,
          resolvedErrors: 18,
          averageResolutionTime: 6.1,
          slaTarget: 3,
          slaCompliance: 40.0,
          status: 'breached',
          trend: -25,
        },
      ],
      teamPerformance: [
        {
          teamMember: 'Alice Johnson',
          assignedErrors: 45,
          resolvedErrors: 42,
          averageResolutionTime: 3.2,
          slaComplianceRate: 93.3,
          efficiency: 8.4,
        },
        {
          teamMember: 'Bob Smith',
          assignedErrors: 52,
          resolvedErrors: 48,
          averageResolutionTime: 4.1,
          slaComplianceRate: 92.3,
          efficiency: 9.6,
        },
        {
          teamMember: 'Carol Davis',
          assignedErrors: 38,
          resolvedErrors: 32,
          averageResolutionTime: 5.3,
          slaComplianceRate: 84.2,
          efficiency: 6.4,
        },
        {
          teamMember: 'David Wilson',
          assignedErrors: 63,
          resolvedErrors: 58,
          averageResolutionTime: 4.5,
          slaComplianceRate: 92.1,
          efficiency: 9.2,
        },
      ],
      complianceTrend: [
        { date: 'Mon', compliance: 85 },
        { date: 'Tue', compliance: 86 },
        { date: 'Wed', compliance: 84 },
        { date: 'Thu', compliance: 87 },
        { date: 'Fri', compliance: 89 },
        { date: 'Sat', compliance: 88 },
        { date: 'Sun', compliance: 87.5 },
      ],
      resolutionTimeByType: [
        { type: 'Database', time: 2.1, target: 4 },
        { type: 'Auth', time: 3.5, target: 2 },
        { type: 'Payment', time: 5.2, target: 1 },
        { type: 'UI', time: 4.8, target: 8 },
        { type: 'API', time: 6.1, target: 3 },
      ],
    };

    setData(mockData);
    setLoading(false);
  }, []);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500">Loading SLA metrics...</p>
      </div>
    );
  }

  if (!auth.user?.role?.includes('admin')) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500">Access denied. Admin privileges required.</p>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'compliant':
        return 'bg-green-100 text-green-800';
      case 'at-risk':
        return 'bg-yellow-100 text-yellow-800';
      case 'breached':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'compliant':
        return <CheckCircle className="w-4 h-4" />;
      case 'at-risk':
        return <AlertTriangle className="w-4 h-4" />;
      case 'breached':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Error Resolution SLA Dashboard</h1>
          <p className="text-gray-600 mt-2">Track error resolution metrics and SLA compliance across teams and error types</p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Overall SLA Compliance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{data.overallCompliance.toFixed(1)}%</div>
              <p className="text-xs text-gray-500 mt-1">Target: 95%</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{data.totalErrors}</div>
              <p className="text-xs text-gray-500 mt-1">Resolved: {data.resolvedErrors}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Avg Resolution Time</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">{data.averageResolutionTime.toFixed(1)}h</div>
              <p className="text-xs text-gray-500 mt-1">Unresolved: {data.unresolvedErrors}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Breached SLAs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">
                {data.errorMetrics.filter((m) => m.status === 'breached').length}
              </div>
              <p className="text-xs text-gray-500 mt-1">Require attention</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Compliance Trend */}
          <Card>
            <CardHeader>
              <CardTitle>SLA Compliance Trend</CardTitle>
              <CardDescription>7-day compliance rate trend</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={data.complianceTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="compliance" stroke="#3b82f6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Resolution Time vs Target */}
          <Card>
            <CardHeader>
              <CardTitle>Resolution Time vs Target</CardTitle>
              <CardDescription>Actual vs SLA target by error type</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data.resolutionTimeByType}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="type" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="time" fill="#ef4444" name="Actual Time" />
                  <Bar dataKey="target" fill="#10b981" name="SLA Target" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Error Type Metrics Table */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Error Type SLA Metrics</CardTitle>
            <CardDescription>Detailed metrics for each error type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold">Error Type</th>
                    <th className="text-center py-3 px-4 font-semibold">Total</th>
                    <th className="text-center py-3 px-4 font-semibold">Resolved</th>
                    <th className="text-center py-3 px-4 font-semibold">Avg Time</th>
                    <th className="text-center py-3 px-4 font-semibold">SLA Target</th>
                    <th className="text-center py-3 px-4 font-semibold">Compliance</th>
                    <th className="text-center py-3 px-4 font-semibold">Status</th>
                    <th className="text-center py-3 px-4 font-semibold">Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {data.errorMetrics.map((metric) => (
                    <tr key={metric.errorType} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">{metric.errorType}</td>
                      <td className="text-center py-3 px-4">{metric.totalErrors}</td>
                      <td className="text-center py-3 px-4">{metric.resolvedErrors}</td>
                      <td className="text-center py-3 px-4">{metric.averageResolutionTime.toFixed(1)}h</td>
                      <td className="text-center py-3 px-4">{metric.slaTarget}h</td>
                      <td className="text-center py-3 px-4">
                        <span className="font-semibold">{metric.slaCompliance.toFixed(1)}%</span>
                      </td>
                      <td className="text-center py-3 px-4">
                        <Badge className={`flex items-center gap-1 justify-center w-fit mx-auto ${getStatusColor(metric.status)}`}>
                          {getStatusIcon(metric.status)}
                          {metric.status}
                        </Badge>
                      </td>
                      <td className="text-center py-3 px-4">
                        <span className={metric.trend > 0 ? 'text-green-600' : 'text-red-600'}>
                          {metric.trend > 0 ? '+' : ''}{metric.trend}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Team Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
            <CardDescription>Individual team member SLA metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.teamPerformance.map((member) => (
                <Card key={member.teamMember} className="border">
                  <CardContent className="pt-6">
                    <div className="mb-4">
                      <h3 className="font-semibold text-lg">{member.teamMember}</h3>
                      <p className="text-sm text-gray-500">SLA Compliance: {member.slaComplianceRate.toFixed(1)}%</p>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Assigned Errors:</span>
                        <span className="font-medium">{member.assignedErrors}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Resolved:</span>
                        <span className="font-medium">{member.resolvedErrors}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Avg Resolution Time:</span>
                        <span className="font-medium">{member.averageResolutionTime.toFixed(1)}h</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Efficiency:</span>
                        <span className="font-medium">{member.efficiency.toFixed(1)}/day</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
