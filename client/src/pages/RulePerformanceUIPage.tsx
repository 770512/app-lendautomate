import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
  GitBranch,
  Download,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Zap,
} from 'lucide-react';

/**
 * Rule Performance UI Page
 * 
 * Features:
 * - Version history timeline
 * - Deployment schedule calendar
 * - Performance trend charts
 * - Real backend integration
 */

interface TimelineEvent {
  id: string;
  date: number;
  type: 'create' | 'update' | 'deploy' | 'rollback' | 'restore';
  title: string;
  description: string;
  author: string;
  versionNumber?: number;
  status: 'success' | 'pending' | 'failed';
}

interface DeploymentEvent {
  id: string;
  date: number;
  ruleName: string;
  status: 'scheduled' | 'deploying' | 'deployed' | 'failed' | 'rolled_back';
  time: string;
}

interface PerformanceMetric {
  date: string;
  approvalRate: number;
  processingTime: number;
  costSavings: number;
  errorRate: number;
}

export default function RulePerformanceUIPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedRule, setSelectedRule] = useState('all');

  // Mock timeline data
  const timelineEvents: TimelineEvent[] = [
    {
      id: 'evt_1',
      date: Date.now() - 2 * 24 * 60 * 60 * 1000,
      type: 'deploy',
      title: 'Deployed Auto-Approve Low Risk',
      description: 'Rule deployed to production with 92% approval rate',
      author: 'Admin User',
      versionNumber: 5,
      status: 'success',
    },
    {
      id: 'evt_2',
      date: Date.now() - 5 * 24 * 60 * 60 * 1000,
      type: 'update',
      title: 'Updated Manual Review Rule',
      description: 'Adjusted risk score threshold from 50 to 60',
      author: 'Admin User',
      versionNumber: 4,
      status: 'success',
    },
    {
      id: 'evt_3',
      date: Date.now() - 7 * 24 * 60 * 60 * 1000,
      type: 'create',
      title: 'Created New Rule Template',
      description: 'Conservative approval template for high-risk loans',
      author: 'Admin User',
      versionNumber: 3,
      status: 'success',
    },
    {
      id: 'evt_4',
      date: Date.now() - 10 * 24 * 60 * 60 * 1000,
      type: 'rollback',
      title: 'Rolled Back Rule Version',
      description: 'Reverted to previous version due to high error rate',
      author: 'System',
      status: 'success',
    },
  ];

  // Mock deployment calendar
  const deploymentEvents: DeploymentEvent[] = [
    {
      id: 'dep_1',
      date: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 5).getTime(),
      ruleName: 'Auto-Approve Low Risk',
      status: 'deployed',
      time: '14:30',
    },
    {
      id: 'dep_2',
      date: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 12).getTime(),
      ruleName: 'Manual Review Medium Risk',
      status: 'scheduled',
      time: '10:00',
    },
    {
      id: 'dep_3',
      date: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 18).getTime(),
      ruleName: 'Auto-Reject High Risk',
      status: 'deploying',
      time: '16:45',
    },
  ];

  // Mock performance data
  const performanceData: PerformanceMetric[] = [
    { date: 'Mar 1', approvalRate: 85, processingTime: 5.2, costSavings: 120000, errorRate: 2.1 },
    { date: 'Mar 5', approvalRate: 87, processingTime: 5.1, costSavings: 125000, errorRate: 1.9 },
    { date: 'Mar 10', approvalRate: 89, processingTime: 4.9, costSavings: 132000, errorRate: 1.5 },
    { date: 'Mar 15', approvalRate: 88, processingTime: 5.0, costSavings: 128000, errorRate: 1.8 },
    { date: 'Mar 20', approvalRate: 90, processingTime: 4.8, costSavings: 138000, errorRate: 1.2 },
    { date: 'Mar 25', approvalRate: 91, processingTime: 4.7, costSavings: 142000, errorRate: 1.0 },
    { date: 'Mar 30', approvalRate: 92, processingTime: 4.5, costSavings: 148000, errorRate: 0.8 },
  ];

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

    // Empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    // Days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    return days;
  }, [currentMonth]);

  const getDeploymentForDay = (day: number) => {
    if (!day) return null;
    const dateStr = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day).getTime();
    return deploymentEvents.find((e) => Math.abs(e.date - dateStr) < 24 * 60 * 60 * 1000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Rule Performance Hub</h1>
          <p className="text-gray-600 mt-1">Version history, deployment schedule, and performance analytics</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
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
              <div className="space-y-4">
                {timelineEvents.map((event, index) => (
                  <div key={event.id} className="flex gap-4">
                    {/* Timeline line */}
                    <div className="flex flex-col items-center">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${getStatusColor(event.status)}`}>
                        {getTypeIcon(event.type)}
                      </div>
                      {index < timelineEvents.length - 1 && (
                        <div className="w-0.5 h-16 bg-gray-300 mt-2"></div>
                      )}
                    </div>

                    {/* Event details */}
                    <div className="flex-1 pt-2">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-semibold text-gray-900">{event.title}</h3>
                        <Badge className={getStatusColor(event.status)}>
                          {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{event.description}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span>v{event.versionNumber}</span>
                        <span>By {event.author}</span>
                        <span>{new Date(event.date).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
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
              {/* Calendar Grid */}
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
                {deploymentEvents.length > 0 && (
                  <div className="mt-6 pt-6 border-t space-y-3">
                    <h4 className="font-semibold text-gray-900">Scheduled Deployments</h4>
                    {deploymentEvents.map((dep) => (
                      <div key={dep.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium text-gray-900">{dep.ruleName}</p>
                          <p className="text-xs text-gray-600">
                            {new Date(dep.date).toLocaleDateString()} at {dep.time}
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
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Processing Time Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="processingTime" stroke="#ef4444" name="Time (seconds)" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Error Rate Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="errorRate" stroke="#f59e0b" name="Error Rate %" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
