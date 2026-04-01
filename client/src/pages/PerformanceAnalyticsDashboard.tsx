import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, LineChart, Line,
} from 'recharts';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, Clock, RefreshCw, Plus, Download } from 'lucide-react';
import { useEffect } from 'react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { PageHelpButton } from "@/components/PageHelpButton";

const METRIC_TYPES = [
  { value: 'approval_speed', label: 'Approval Speed' },
  { value: 'quality_score', label: 'Quality Score' },
  { value: 'bonus_earned', label: 'Bonus Earned' },
  { value: 'error_rate', label: 'Error Rate' },
  { value: 'rework_count', label: 'Rework Count' },
] as const;

type MetricType = typeof METRIC_TYPES[number]['value'];

function statusBadge(status: string) {
  const map: Record<string, string> = {
    completed: 'bg-green-100 text-green-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    recommended: 'bg-blue-100 text-blue-700',
    accepted: 'bg-purple-100 text-purple-700',
    declined: 'bg-red-100 text-red-700',
    none: 'bg-gray-100 text-gray-600',
  };
  return map[status] || 'bg-gray-100 text-gray-600';
}

export function PerformanceAnalyticsDashboard() {
  const helpTemplate = useHelpTemplate('performance-analytics-dashboard');
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const officerId = localUser?.id ?? 1;

  const [selectedMetric, setSelectedMetric] = useState<MetricType>('approval_speed');

  // Export date range state
  const [exportDateFrom, setExportDateFrom] = useState('');
  const [exportDateTo, setExportDateTo] = useState('');
  const [exportEnabled, setExportEnabled] = useState(false);

  // ── tRPC queries ──────────────────────────────────────────────────────────
  const { data: analyticsData, isLoading: loadingAnalytics, refetch: refetchAnalytics } =
    trpc.performanceAnalytics.getOfficerAnalytics.useQuery({ officerId, tenantId });

  const { data: coachingData, isLoading: loadingCoaching } =
    trpc.performanceAnalytics.getPredictiveCoachingRecommendations.useQuery({ officerId, tenantId });

  const { data: impactData, isLoading: loadingImpact } =
    trpc.performanceAnalytics.getInterventionImpactAnalysis.useQuery({ officerId, tenantId });

  const { data: teamData, isLoading: loadingTeam } =
    trpc.performanceAnalytics.getTeamPerformanceComparison.useQuery({
      tenantId,
      metricType: selectedMetric,
    });

  const { data: forecastData, isLoading: loadingForecast } =
    trpc.performanceAnalytics.getImprovementForecast.useQuery({ officerId, tenantId, days: 90 });

  const { data: settingsData } =
    trpc.performanceAnalytics.getInterventionSettings.useQuery({ tenantId });

  // Export query — only fires when exportEnabled is true
  const { data: exportData, isFetching: exportFetching } =
    trpc.performanceAnalytics.exportPerformanceReport.useQuery(
      {
        tenantId,
        dateFrom: exportDateFrom ? new Date(exportDateFrom) : undefined,
        dateTo:   exportDateTo   ? new Date(exportDateTo)   : undefined,
      },
      { enabled: exportEnabled }
    );

  // ── mutations ─────────────────────────────────────────────────────────────
  const utils = trpc.useUtils();
  const createIntervention = trpc.performanceAnalytics.createCoachingIntervention.useMutation({
    onSuccess: () => {
      toast.success('Coaching intervention has been scheduled.');
      utils.performanceAnalytics.getInterventionImpactAnalysis.invalidate({ officerId, tenantId });
    },
    onError: (err) => toast.error(err.message),
  });

  const updateIntervention = trpc.performanceAnalytics.updateInterventionStatus.useMutation({
    onSuccess: () => {
      utils.performanceAnalytics.getInterventionImpactAnalysis.invalidate({ officerId, tenantId });
    },
  });

  // Trigger CSV download when export data arrives
  const handleDownloadReport = () => {
    setExportEnabled(true);
  };

  // Watch exportData and trigger download when it arrives (must be in useEffect, not render)
  useEffect(() => {
    if (exportData && exportEnabled) {
      const blob = new Blob([exportData.csv], { type: 'text/csv;charset=utf-8;' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = exportData.filename;
      a.click();
      URL.revokeObjectURL(url);
      setExportEnabled(false);
      toast.success(`Report downloaded: ${exportData.rowCounts.metrics} metrics, ${exportData.rowCounts.interventions} interventions`);
    }
  }, [exportData, exportEnabled]);

  const seedAll = trpc.performanceAnalytics.seedAllOfficerMetrics.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      refetchAnalytics();
      utils.performanceAnalytics.getTeamPerformanceComparison.invalidate({ tenantId, metricType: selectedMetric });
    },
    onError: (err) => toast.error(err.message),
  });

  // ── derived data ──────────────────────────────────────────────────────────
  const metrics = analyticsData?.metrics ?? [];
  const officer = analyticsData?.officer;
  const recommendations = coachingData?.recommendations ?? [];
  const interventions = impactData?.interventions ?? [];
  const teamMetrics = teamData?.metrics ?? [];
  const forecast = forecastData?.forecast ?? [];

  const thresholds = settingsData?.thresholds ?? {
    urgentTrendThreshold: -10,
    interventionTrendThreshold: -5,
    minQualityScore: 80,
    maxApprovalDays: 5,
  };

  // Build forecast chart data (30-day intervals)
  const forecastChartData = [0, 30, 60, 90].map(day => {
    const entry: Record<string, number | string> = { day: `Day ${day}` };
    forecast.forEach(f => {
      const dailyGain = (f.forecasted - f.current) / 90;
      entry[f.metricType] = parseFloat((f.current + dailyGain * day).toFixed(2));
    });
    return entry;
  });

  if (loadingAnalytics) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading analytics…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {helpTemplate && <HelpSection title={helpTemplate.title} content={helpTemplate.description} pageId="performance-analytics-dashboard" />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Performance Analytics Dashboard</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground mt-1">
            Predictive analytics and coaching recommendations for{' '}
            <span className="font-medium">{officer?.name ?? 'your'}</span> approval performance
          </p>
        </div>
        <div className="flex gap-2">
          {metrics.length === 0 && (
            <Button
              size="sm"
              onClick={() => seedAll.mutate({ tenantId })}
              disabled={seedAll.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-white"
            >
              {seedAll.isPending ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Seed Metrics
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => refetchAnalytics()}>
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* Export date-range bar */}
      <div className="flex flex-wrap items-center gap-3 p-3 bg-muted/40 rounded-lg">
        <span className="text-sm font-medium text-muted-foreground">Export Report:</span>
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground">From</label>
          <input
            type="date"
            className="text-sm border rounded px-2 py-1 bg-background"
            value={exportDateFrom}
            onChange={e => setExportDateFrom(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground">To</label>
          <input
            type="date"
            className="text-sm border rounded px-2 py-1 bg-background"
            value={exportDateTo}
            onChange={e => setExportDateTo(e.target.value)}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleDownloadReport}
          disabled={exportFetching}
        >
          {exportFetching
            ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            : <Download className="w-4 h-4 mr-2" />
          }
          {exportFetching ? 'Generating…' : 'Download CSV'}
        </Button>
        <span className="text-xs text-muted-foreground">Leave dates blank to export all time.</span>
      </div>

      {/* Summary KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Metrics Tracked</div>
            <div className="text-3xl font-bold">{metrics.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Urgent Issues</div>
            <div className="text-3xl font-bold text-red-600">
              {metrics.filter(m => m.trend < thresholds.urgentTrendThreshold).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Active Interventions</div>
            <div className="text-3xl font-bold text-yellow-600">
              {impactData?.active ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Avg Improvement</div>
            <div className="text-3xl font-bold text-green-600">
              {impactData?.averageImprovement?.toFixed(1) ?? '—'}%
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="coaching">Coaching</TabsTrigger>
          <TabsTrigger value="impact">Impact</TabsTrigger>
          <TabsTrigger value="forecast">Forecast</TabsTrigger>
        </TabsList>

        {/* ── Overview Tab ─────────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Officer Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>Officer Performance Metrics</CardTitle>
                <CardDescription>Current performance vs. baseline</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {metrics.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No metrics recorded yet.</p>
                ) : (
                  metrics.map((metric) => (
                    <div key={metric.id} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium capitalize">
                          {metric.metricType.replace(/_/g, ' ')}
                        </span>
                        <div className="flex items-center gap-2">
                          {metric.trend < thresholds.urgentTrendThreshold ? (
                            <AlertCircle className="w-4 h-4 text-red-500" />
                          ) : metric.trend > 5 ? (
                            <TrendingUp className="w-4 h-4 text-green-500" />
                          ) : metric.trend < 0 ? (
                            <TrendingDown className="w-4 h-4 text-yellow-500" />
                          ) : (
                            <CheckCircle className="w-4 h-4 text-blue-500" />
                          )}
                          <span className={metric.trend < 0 ? 'text-red-600 text-sm' : 'text-green-600 text-sm'}>
                            {metric.trend > 0 ? '+' : ''}{metric.trend.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Baseline: {metric.baseline}</span>
                        <span>Current: {metric.current}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        {metric.interventionType && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                            {metric.interventionType}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded ${statusBadge(metric.interventionStatus ?? 'none')}`}>
                          {metric.interventionStatus ?? 'none'}
                        </span>
                        {metric.predictedImprovement > 0 && (
                          <span className="text-xs text-green-600">
                            +{metric.predictedImprovement}% predicted
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Team Comparison */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Team Comparison</CardTitle>
                    <CardDescription>Avg: {teamData?.averageMetric?.toFixed(2) ?? '—'}</CardDescription>
                  </div>
                  <Select value={selectedMetric} onValueChange={(v) => setSelectedMetric(v as MetricType)}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {METRIC_TYPES.map(m => (
                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {loadingTeam ? (
                  <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">Loading…</div>
                ) : teamMetrics.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No team data yet.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={teamMetrics}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="officerName" angle={-30} textAnchor="end" height={60} tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="current" fill="#3b82f6" name="Current" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Intervention Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Intervention Thresholds</CardTitle>
              <CardDescription>Configurable thresholds that trigger coaching recommendations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Urgent Threshold</div>
                  <div className="text-2xl font-bold">{thresholds.urgentTrendThreshold}%</div>
                  <div className="text-xs text-red-600 mt-1">Triggers urgent intervention</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Intervention Threshold</div>
                  <div className="text-2xl font-bold">{thresholds.interventionTrendThreshold}%</div>
                  <div className="text-xs text-yellow-600 mt-1">Triggers recommendation</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Min Quality Score</div>
                  <div className="text-2xl font-bold">{thresholds.minQualityScore}</div>
                  <div className="text-xs text-blue-600 mt-1">Minimum acceptable score</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Max Approval Days</div>
                  <div className="text-2xl font-bold">{thresholds.maxApprovalDays}</div>
                  <div className="text-xs text-blue-600 mt-1">Target approval timeframe</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Coaching Tab ──────────────────────────────────────────────── */}
        <TabsContent value="coaching" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Predictive Coaching Recommendations</CardTitle>
              <CardDescription>
                {coachingData?.summary?.hasUrgentIssues
                  ? '⚠️ Urgent issues detected — immediate action recommended'
                  : 'Based on performance trend analysis'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingCoaching ? (
                <div className="text-muted-foreground text-sm">Loading recommendations…</div>
              ) : recommendations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-500" />
                  <p>No coaching interventions needed at this time.</p>
                </div>
              ) : (
                recommendations.map((rec, idx) => (
                  <div key={idx} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold capitalize">{rec.metricType.replace(/_/g, ' ')}</h3>
                        <p className="text-sm text-muted-foreground">
                          Current: {rec.currentValue.toFixed(2)} | Trend: {rec.trend.toFixed(1)}%
                        </p>
                      </div>
                      <Badge className={rec.urgency === 'high' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}>
                        {rec.urgency} urgency
                      </Badge>
                    </div>
                    <div className="mb-3">
                      <span className="text-sm font-medium">Recommended: </span>
                      <span className="text-sm capitalize">{rec.recommendedIntervention}</span>
                      {rec.expectedImprovement > 0 && (
                        <span className="ml-2 text-xs text-green-600">+{rec.expectedImprovement}% expected</span>
                      )}
                    </div>
                    <div className="space-y-1 mb-3">
                      {rec.suggestedActions.map((action: string, i: number) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                          {action}
                        </div>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      onClick={() =>
                        createIntervention.mutate({
                          officerId,
                          tenantId,
                          interventionType: rec.recommendedIntervention as any,
                          expectedImprovement: rec.expectedImprovement,
                          notes: `Auto-created from coaching recommendation for ${rec.metricType}`,
                        })
                      }
                      disabled={createIntervention.isPending}
                    >
                      <Plus className="w-3 h-3 mr-1" /> Create Intervention
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Impact Tab ────────────────────────────────────────────────── */}
        <TabsContent value="impact" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total', value: impactData?.totalInterventions ?? 0, color: '' },
              { label: 'Completed', value: impactData?.completed ?? 0, color: 'text-green-600' },
              { label: 'Active', value: impactData?.active ?? 0, color: 'text-yellow-600' },
              { label: 'Pending', value: impactData?.pending ?? 0, color: 'text-blue-600' },
            ].map(s => (
              <Card key={s.label}>
                <CardContent className="pt-4">
                  <div className="text-sm text-muted-foreground">{s.label}</div>
                  <div className={`text-3xl font-bold ${s.color}`}>{s.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Intervention History</CardTitle>
              <CardDescription>Avg improvement: {impactData?.averageImprovement?.toFixed(1) ?? '—'}%</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingImpact ? (
                <div className="text-muted-foreground text-sm">Loading…</div>
              ) : interventions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No interventions recorded.</div>
              ) : (
                <div className="space-y-3">
                  {interventions.map((iv) => (
                    <div key={iv.id} className="border rounded-lg p-3 flex items-center justify-between">
                      <div>
                        <span className="font-medium capitalize">{iv.type}</span>
                        <div className="text-sm text-muted-foreground">
                          Started: {iv.startDate ? new Date(iv.startDate).toLocaleDateString() : '—'}
                          {iv.completionDate && ` · Completed: ${new Date(iv.completionDate).toLocaleDateString()}`}
                        </div>
                        {iv.notes && <div className="text-xs text-muted-foreground mt-1">{iv.notes}</div>}
                      </div>
                      <div className="flex items-center gap-3">
                        {iv.expectedImprovement > 0 && (
                          <span className="text-sm text-green-600">+{iv.expectedImprovement}%</span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded ${statusBadge(iv.status ?? 'none')}`}>
                          {iv.status}
                        </span>
                        {iv.status === 'recommended' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateIntervention.mutate({ interventionId: iv.id, status: 'accepted' })}
                          >
                            Accept
                          </Button>
                        )}
                        {iv.status === 'accepted' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateIntervention.mutate({ interventionId: iv.id, status: 'in_progress' })}
                          >
                            Start
                          </Button>
                        )}
                        {iv.status === 'in_progress' && (
                          <Button
                            size="sm"
                            onClick={() => updateIntervention.mutate({ interventionId: iv.id, status: 'completed', completionDate: new Date() })}
                          >
                            Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Forecast Tab ──────────────────────────────────────────────── */}
        <TabsContent value="forecast" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>90-Day Improvement Forecast</CardTitle>
              <CardDescription>
                {forecastData?.summary?.metricsImproving ?? 0} metrics improving ·{' '}
                {forecastData?.summary?.metricsDecreasing ?? 0} declining
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingForecast ? (
                <div className="text-muted-foreground text-sm">Loading forecast…</div>
              ) : forecast.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No forecast data available.</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={forecastChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {forecast.map((f, i) => (
                        <Line
                          key={f.metricType}
                          type="monotone"
                          dataKey={f.metricType}
                          stroke={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][i % 5]}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {forecast.map(f => (
                      <div key={f.metricType} className="border rounded-lg p-3">
                        <div className="flex justify-between items-center">
                          <span className="font-medium capitalize">{f.metricType.replace(/_/g, ' ')}</span>
                          <span className={f.improvement > 0 ? 'text-green-600 text-sm' : 'text-red-600 text-sm'}>
                            {f.improvement > 0 ? '+' : ''}{f.improvement.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {f.current.toFixed(2)} → {f.forecasted.toFixed(2)} ({(f.confidence * 100).toFixed(0)}% confidence)
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
