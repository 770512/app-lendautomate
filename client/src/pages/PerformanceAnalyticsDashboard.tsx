import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { TrendingUp, AlertCircle, CheckCircle, Clock } from 'lucide-react';
// import { useAuth } from '@/lib/auth';
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';

export function PerformanceAnalyticsDashboard() {
  const helpTemplate = useHelpTemplate('performance-analytics-dashboard');
  // const { user } = useAuth();
  const [selectedOfficer, setSelectedOfficer] = useState<number | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<string>('approval_speed');

  // Mock data for performance analytics
  const analyticsData = {
    officer: {
      id: 1,
      name: 'Jane Doe',
      role: 'Loan Officer',
    },
    metrics: [
      {
        id: 1,
        metricType: 'approval_speed',
        baseline: 4.5,
        current: 3.8,
        trend: -15.6,
        interventionType: 'training',
        interventionStatus: 'recommended',
        predictedImprovement: 12,
      },
      {
        id: 2,
        metricType: 'quality_score',
        baseline: 85,
        current: 88,
        trend: 3.5,
        interventionType: 'none',
        interventionStatus: 'completed',
        predictedImprovement: 0,
      },
      {
        id: 3,
        metricType: 'bonus_earned',
        baseline: 2500,
        current: 2800,
        trend: 12,
        interventionType: 'none',
        interventionStatus: 'completed',
        predictedImprovement: 0,
      },
      {
        id: 4,
        metricType: 'error_rate',
        baseline: 5.2,
        current: 4.8,
        trend: -7.7,
        interventionType: 'coaching',
        interventionStatus: 'in_progress',
        predictedImprovement: 8,
      },
    ],
  };

  const coachingRecommendations = [
    {
      metricType: 'approval_speed',
      currentValue: 3.8,
      trend: -15.6,
      recommendedIntervention: 'training',
      expectedImprovement: 12,
      urgency: 'high',
      suggestedActions: [
        'Review approval workflow for bottlenecks',
        'Implement process automation',
        'Provide efficiency training',
        'Pair with high-performer mentor',
      ],
    },
  ];

  const interventionImpact = {
    totalInterventions: 3,
    completed: 1,
    active: 1,
    pending: 1,
    averageImprovement: 8.5,
    interventions: [
      {
        id: 1,
        type: 'training',
        status: 'completed',
        expectedImprovement: 12,
        startDate: '2026-01-15',
        completionDate: '2026-02-10',
      },
      {
        id: 2,
        type: 'coaching',
        status: 'in_progress',
        expectedImprovement: 8,
        startDate: '2026-02-20',
      },
    ],
  };

  const teamComparison = [
    { name: 'Jane Doe', metric: 3.8, trend: -15.6, interventionNeeded: true },
    { name: 'Mike Johnson', metric: 2.5, trend: 5.2, interventionNeeded: false },
    { name: 'Sarah Smith', metric: 3.2, trend: -8.3, interventionNeeded: true },
    { name: 'Tom Wilson', metric: 2.8, trend: 2.1, interventionNeeded: false },
  ];

  const improvementForecast = [
    { day: 0, current: 3.8, forecasted: 3.8 },
    { day: 30, current: 3.8, forecasted: 3.35 },
    { day: 60, current: 3.8, forecasted: 2.9 },
    { day: 90, current: 3.8, forecasted: 2.45 },
  ];

  return (
    <div className="space-y-6">
      <HelpSection template={helpTemplate} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Performance Analytics Dashboard</h1>
          <p className="text-muted-foreground mt-2">
            Predictive analytics and coaching recommendations for approval performance optimization
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="coaching">Coaching</TabsTrigger>
          <TabsTrigger value="impact">Impact</TabsTrigger>
          <TabsTrigger value="forecast">Forecast</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Officer Metrics Card */}
            <Card>
              <CardHeader>
                <CardTitle>Officer Performance Metrics</CardTitle>
                <CardDescription>Current performance vs. baseline</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {analyticsData.metrics.map((metric) => (
                    <div key={metric.id} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium capitalize">{metric.metricType.replace('_', ' ')}</span>
                        <div className="flex items-center gap-2">
                          {metric.trend < -5 ? (
                            <AlertCircle className="w-4 h-4 text-red-500" />
                          ) : metric.trend > 5 ? (
                            <TrendingUp className="w-4 h-4 text-green-500" />
                          ) : (
                            <CheckCircle className="w-4 h-4 text-blue-500" />
                          )}
                          <span className={metric.trend < 0 ? 'text-red-600' : 'text-green-600'}>
                            {metric.trend > 0 ? '+' : ''}{metric.trend.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Baseline: {metric.baseline}</span>
                        <span>Current: {metric.current}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                          {metric.interventionType}
                        </span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          metric.interventionStatus === 'completed' ? 'bg-green-100 text-green-700' :
                          metric.interventionStatus === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {metric.interventionStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Team Comparison */}
            <Card>
              <CardHeader>
                <CardTitle>Team Comparison (Approval Speed)</CardTitle>
                <CardDescription>Days to approval - lower is better</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={teamComparison}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="metric" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Intervention Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Configurable Intervention Settings</CardTitle>
              <CardDescription>Customize intervention thresholds and recommendations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Urgent Threshold</div>
                  <div className="text-2xl font-bold">-10%</div>
                  <div className="text-xs text-red-600 mt-1">Triggers urgent intervention</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Intervention Threshold</div>
                  <div className="text-2xl font-bold">-5%</div>
                  <div className="text-xs text-yellow-600 mt-1">Triggers recommendation</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Min Quality Score</div>
                  <div className="text-2xl font-bold">80</div>
                  <div className="text-xs text-blue-600 mt-1">Minimum acceptable score</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Max Approval Days</div>
                  <div className="text-2xl font-bold">5</div>
                  <div className="text-xs text-blue-600 mt-1">Target approval timeframe</div>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline">Customize Settings</Button>
                <Button variant="outline">Reset to Defaults</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Coaching Tab */}
        <TabsContent value="coaching" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Predictive Coaching Recommendations</CardTitle>
              <CardDescription>AI-powered recommendations based on performance trends</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {coachingRecommendations.map((rec, idx) => (
                <div key={idx} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold capitalize">{rec.metricType.replace('_', ' ')}</h3>
                      <p className="text-sm text-muted-foreground">
                        Current: {rec.currentValue} | Trend: {rec.trend.toFixed(1)}%
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      rec.urgency === 'high' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {rec.urgency.toUpperCase()} URGENCY
                    </span>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-3">
                    <div className="text-sm font-medium text-blue-900 mb-2">Recommended Intervention</div>
                    <div className="text-sm text-blue-800 capitalize">
                      {rec.recommendedIntervention} - Expected improvement: +{rec.expectedImprovement}%
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium">Suggested Actions:</div>
                    <ul className="space-y-1">
                      {rec.suggestedActions.map((action, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-blue-600 mt-1">•</span>
                          {action}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <Button size="sm">Create Intervention</Button>
                    <Button size="sm" variant="outline">Dismiss</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Impact Tab */}
        <TabsContent value="impact" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Intervention Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Intervention Impact Summary</CardTitle>
                <CardDescription>Overall effectiveness of coaching interventions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="border rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-blue-600">{interventionImpact.totalInterventions}</div>
                    <div className="text-xs text-muted-foreground">Total Interventions</div>
                  </div>
                  <div className="border rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-green-600">{interventionImpact.completed}</div>
                    <div className="text-xs text-muted-foreground">Completed</div>
                  </div>
                  <div className="border rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-yellow-600">{interventionImpact.active}</div>
                    <div className="text-xs text-muted-foreground">Active</div>
                  </div>
                  <div className="border rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-gray-600">{interventionImpact.pending}</div>
                    <div className="text-xs text-muted-foreground">Pending</div>
                  </div>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <div className="text-sm font-medium text-green-900">Average Improvement</div>
                  <div className="text-2xl font-bold text-green-600">{interventionImpact.averageImprovement}%</div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-medium">Recent Interventions:</div>
                  {interventionImpact.interventions.map((int) => (
                    <div key={int.id} className="border rounded p-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium capitalize">{int.type}</span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          int.status === 'completed' ? 'bg-green-100 text-green-700' :
                          int.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {int.status}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Expected improvement: +{int.expectedImprovement}%
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Intervention Timeline */}
            <Card>
              <CardHeader>
                <CardTitle>Intervention Timeline</CardTitle>
                <CardDescription>Status of ongoing interventions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {interventionImpact.interventions.map((int) => (
                    <div key={int.id} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium capitalize">{int.type}</span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          int.status === 'completed' ? 'bg-green-100 text-green-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {int.status}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div>Start: {int.startDate}</div>
                        {int.completionDate && <div>Completed: {int.completionDate}</div>}
                        <div className="mt-2 bg-gray-100 rounded h-2">
                          <div className="bg-green-500 h-2 rounded" style={{width: '75%'}}></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Forecast Tab */}
        <TabsContent value="forecast" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>90-Day Improvement Forecast</CardTitle>
              <CardDescription>Projected performance improvement with current interventions</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={improvementForecast}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" label={{ value: 'Days', position: 'insideBottomRight', offset: -5 }} />
                  <YAxis label={{ value: 'Days to Approval', angle: -90, position: 'insideLeft' }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="current" stroke="#8b5cf6" name="Current" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="forecasted" stroke="#10b981" name="Forecasted" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Current Value</div>
                  <div className="text-2xl font-bold">3.8 days</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Forecasted (90 days)</div>
                  <div className="text-2xl font-bold text-green-600">2.45 days</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Expected Improvement</div>
                  <div className="text-2xl font-bold text-green-600">35.5%</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
