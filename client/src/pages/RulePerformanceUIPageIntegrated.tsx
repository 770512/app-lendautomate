import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Calendar,
  Clock,
  TrendingUp,
  Download,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Loader,
} from 'lucide-react';
import { trpc } from '@/lib/trpc';

/**
 * Rule Performance UI Page - Integrated with Backend
 * 
 * Features:
 * - Real data from ruleVersioning router
 * - Real data from ruleDeploymentScheduler router
 * - Real data from rulePerformanceAnalytics router
 * - Live data updates
 */

export default function RulePerformanceUIPageIntegrated() {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Fetch rule versions
  const { data: versions, isLoading: versionsLoading } = trpc.ruleVersioning.getRuleVersions.useQuery(
    { ruleId: 'all', limit: 20 },
    { enabled: true }
  );

  // Fetch scheduled deployments
  const { data: deployments, isLoading: deploymentsLoading } = trpc.ruleDeploymentScheduler.getScheduledDeployments.useQuery(
    { limit: 50 },
    { enabled: true }
  );

  // Fetch performance trends
  const { data: performanceData, isLoading: performanceLoading } = trpc.rulePerformanceAnalytics.getPerformanceTrends.useQuery(
    { 
      ruleId: 'all',
      period: 'daily',
      days: 30 
    },
    { enabled: true }
  );

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
      case 'deployed':
        return 'bg-green-100 text-green-800';
      case 'pending':
      case 'scheduled':
        return 'bg-blue-100 text-blue-800';
      case 'deploying':
        return 'bg-yellow-100 text-yellow-800';
      case 'failed':
      case 'rolled_back':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'create':
        return '✨';
      case 'update':
        return '📝';
      case 'deploy':
        return '🚀';
      case 'rollback':
        return '↩️';
      case 'restore':
        return '♻️';
      default:
        return '•';
    }
  };

  const calendarDays = useMemo(() => {
    const daysInMonth = getDaysInMonth(currentMonth);
    const firstDay = getFirstDayOfMonth(currentMonth);
    const days = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    return days;
  }, [currentMonth]);

  const getDeploymentForDay = (day: number) => {
    if (!day || !deployments) return null;
    const dateStr = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day).toDateString();
    return deployments.find((d) => new Date(d.scheduledTime).toDateString() === dateStr);
  };

  const handleExportReport = async () => {
    try {
      const report = await trpc.rulePerformanceAnalytics.getAllRulePerformance.query({});
      const csv = generateCSV(report);
      downloadCSV(csv, 'rule-performance-report.csv');
    } catch (error) {
      console.error('Failed to export report:', error);
    }
  };

  const generateCSV = (data: any) => {
    const headers = ['Rule Name', 'Approval Rate', 'Processing Time', 'Cost Savings', 'Error Rate'];
    const rows = data.map((rule: any) => [
      rule.ruleName,
      `${rule.approvalRate}%`,
      `${rule.processingTime}s`,
      `$${rule.costSavings}`,
      `${rule.errorRate}%`,
    ]);
    return [headers, ...rows].map((row) => row.join(',')).join('\n');
  };

  const downloadCSV = (csv: string, filename: string) => {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Rule Performance Hub</h1>
          <p className="text-gray-600 mt-1">Version history, deployment schedule, and performance analytics</p>
        </div>
        <Button onClick={handleExportReport} className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export Report
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="timeline" className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Version Timeline
          </TabsTrigger>
          <TabsTrigger value="calendar" className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Deployment Calendar
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Performance Trends
          </TabsTrigger>
        </TabsList>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Version History Timeline</CardTitle>
              <CardDescription>All rule changes and deployments</CardDescription>
            </CardHeader>
            <CardContent>
              {versionsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : versions && versions.length > 0 ? (
                <div className="space-y-4">
                  {versions.map((version, index) => (
                    <div key={version.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${getStatusColor('success')}`}>
                          {getTypeIcon('update')}
                        </div>
                        {index < versions.length - 1 && (
                          <div className="w-0.5 h-16 bg-gray-300 mt-2"></div>
                        )}
                      </div>

                      <div className="flex-1 pt-2">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="font-semibold text-gray-900">Version {version.versionNumber}</h3>
                          <Badge className={getStatusColor('success')}>Created</Badge>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">Rule version snapshot</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>v{version.versionNumber}</span>
                          <span>By {version.createdBy}</span>
                          <span>{new Date(version.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>No version history available</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Calendar Tab */}
        <TabsContent value="calendar" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Deployment Schedule</CardTitle>
                  <CardDescription>Scheduled and completed deployments</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm font-semibold w-32 text-center">
                    {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {deploymentsLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : (
                <div className="space-y-4">
                  {/* Weekday headers */}
                  <div className="grid grid-cols-7 gap-2 mb-4">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                      <div key={day} className="text-center text-sm font-semibold text-gray-600">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar days */}
                  <div className="grid grid-cols-7 gap-2">
                    {calendarDays.map((day, index) => {
                      const deployment = day ? getDeploymentForDay(day) : null;
                      return (
                        <div
                          key={index}
                          className={`aspect-square p-2 rounded-lg border-2 flex flex-col items-center justify-center text-sm ${
                            day
                              ? 'border-gray-200 hover:border-blue-400 cursor-pointer'
                              : 'border-transparent bg-gray-50'
                          }`}
                        >
                          {day && (
                            <>
                              <span className="font-semibold text-gray-900">{day}</span>
                              {deployment && (
                                <div className="mt-1">
                                  <Badge className={`text-xs ${getStatusColor(deployment.status)}`}>
                                    {deployment.status === 'scheduled' && '📅'}
                                    {deployment.status === 'deploying' && '⚙️'}
                                    {deployment.status === 'deployed' && '✅'}
                                    {deployment.status === 'failed' && '❌'}
                                  </Badge>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Deployment details */}
                  {deployments && deployments.length > 0 && (
                    <div className="mt-6 pt-6 border-t space-y-3">
                      <h4 className="font-semibold text-gray-900">Scheduled Deployments</h4>
                      {deployments.slice(0, 5).map((dep) => (
                        <div key={dep.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div>
                            <p className="font-medium text-gray-900">{dep.ruleName}</p>
                            <p className="text-xs text-gray-600">
                              {new Date(dep.scheduledTime).toLocaleDateString()} at{' '}
                              {new Date(dep.scheduledTime).toLocaleTimeString()}
                            </p>
                          </div>
                          <Badge className={getStatusColor(dep.status)}>
                            {dep.status.charAt(0).toUpperCase() + dep.status.slice(1)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance Trends</CardTitle>
              <CardDescription>30-day performance metrics</CardDescription>
            </CardHeader>
            <CardContent>
              {performanceLoading ? (
                <Skeleton className="h-96 w-full" />
              ) : performanceData && performanceData.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <AreaChart data={performanceData}>
                    <defs>
                      <linearGradient id="colorApproval" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="approvalRate"
                      stroke="#3b82f6"
                      fillOpacity={1}
                      fill="url(#colorApproval)"
                      name="Approval Rate %"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>No performance data available</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
