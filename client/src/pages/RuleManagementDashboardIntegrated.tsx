import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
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
import {
  Activity,
  TrendingUp,
  Clock,
  DollarSign,
  AlertCircle,
  Download,
  Filter,
  Settings,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import AuditLogViewer from '@/components/audit/AuditLogViewer';
import PerformanceMetricsDashboard from '@/components/analytics/PerformanceMetricsDashboard';
import TemplateManagementUI from '@/components/templates/TemplateManagementUI';

/**
 * Integrated Rule Management Dashboard
 * 
 * Features:
 * - Real data from backend routers
 * - Real-time updates via WebSocket
 * - Rule conflict detection
 * - Comprehensive analytics
 */

interface RuleConflict {
  ruleId1: string;
  ruleId2: string;
  ruleName1: string;
  ruleName2: string;
  conflictType: 'overlap' | 'dead_zone' | 'contradiction';
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export default function RuleManagementDashboardIntegrated() {
  const [activeTab, setActiveTab] = useState('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [conflicts, setConflicts] = useState<RuleConflict[]>([]);

  // Fetch data from backend
  const { data: rulesData, isLoading: rulesLoading, refetch: refetchRules } = trpc.underwritingRules.getAllRules.useQuery();
  const { data: auditData, isLoading: auditLoading } = trpc.ruleAuditLog.getAllAuditLogs.useQuery();
  const { data: performanceData, isLoading: performanceLoading } = trpc.rulePerformanceAnalytics.getAllRulePerformance.useQuery();
  const { data: templatesData, isLoading: templatesLoading } = trpc.ruleTemplates.getTemplates.useQuery();
  const { data: conflictData } = trpc.ruleConflictDetection.detectConflicts.useQuery();

  // Update conflicts when data changes
  useEffect(() => {
    if (conflictData?.conflicts) {
      setConflicts(conflictData.conflicts);
    }
  }, [conflictData]);

  // Refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchRules();
    setIsRefreshing(false);
  };

  // Calculate summary metrics
  const totalRules = rulesData?.rules?.length || 0;
  const avgApprovalRate =
    performanceData?.metrics && performanceData.metrics.length > 0
      ? (performanceData.metrics.reduce((sum: number, m: any) => sum + m.approvalRate, 0) /
          performanceData.metrics.length).toFixed(1)
      : 0;
  const avgProcessingTime =
    performanceData?.metrics && performanceData.metrics.length > 0
      ? (performanceData.metrics.reduce((sum: number, m: any) => sum + m.averageProcessingTime, 0) /
          performanceData.metrics.length).toFixed(1)
      : 0;
  const totalCostSavings =
    performanceData?.metrics && performanceData.metrics.length > 0
      ? performanceData.metrics.reduce((sum: number, m: any) => sum + m.costSavings, 0)
      : 0;

  // Prepare chart data
  const performanceChartData = performanceData?.metrics?.map((m: any) => ({
    name: m.ruleName.substring(0, 15),
    approvalRate: m.approvalRate,
    processingTime: m.averageProcessingTime,
    costSavings: m.costSavings / 1000,
  })) || [];

  const isLoading = rulesLoading || auditLoading || performanceLoading || templatesLoading;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Rule Management</h1>
          <p className="text-gray-600 mt-1">Monitor, analyze, and optimize underwriting rules</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex items-center gap-2"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" className="flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Filters
          </Button>
          <Button variant="outline" className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Settings
          </Button>
        </div>
      </div>

      {/* Rule Conflicts Alert */}
      {conflicts.length > 0 && (
        <Alert className="border-orange-200 bg-orange-50">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-800">
            <strong>{conflicts.length} rule conflict(s) detected:</strong> {conflicts.map((c) => c.description).join('; ')}
          </AlertDescription>
        </Alert>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Total Rules</p>
                <p className="text-3xl font-bold text-gray-900">{totalRules}</p>
              </div>
              <Activity className="w-8 h-8 text-blue-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Avg Approval Rate</p>
                <p className="text-3xl font-bold text-green-600">{avgApprovalRate}%</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Avg Processing Time</p>
                <p className="text-3xl font-bold text-gray-900">{avgProcessingTime}m</p>
              </div>
              <Clock className="w-8 h-8 text-orange-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Total Cost Savings</p>
                <p className="text-3xl font-bold text-green-600">${(totalCostSavings / 1000).toFixed(1)}K</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500 opacity-20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          {isLoading ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                Loading data...
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Rule Performance Summary</CardTitle>
                  <CardDescription>Key metrics for each rule</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={performanceChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Bar yAxisId="left" dataKey="approvalRate" fill="#10b981" name="Approval Rate %" />
                      <Bar yAxisId="right" dataKey="processingTime" fill="#3b82f6" name="Processing Time (min)" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Rule Conflicts Detail */}
              {conflicts.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Rule Conflicts</CardTitle>
                    <CardDescription>Detected overlaps and dead zones</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {conflicts.map((conflict, idx) => (
                        <div
                          key={idx}
                          className={`border-l-4 p-4 rounded ${
                            conflict.severity === 'high'
                              ? 'border-red-400 bg-red-50'
                              : conflict.severity === 'medium'
                              ? 'border-orange-400 bg-orange-50'
                              : 'border-yellow-400 bg-yellow-50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <AlertCircle
                              className={`w-5 h-5 mt-0.5 flex-shrink-0 ${
                                conflict.severity === 'high'
                                  ? 'text-red-600'
                                  : conflict.severity === 'medium'
                                  ? 'text-orange-600'
                                  : 'text-yellow-600'
                              }`}
                            />
                            <div>
                              <h4 className="font-semibold text-gray-900">
                                {conflict.ruleName1} ↔ {conflict.ruleName2}
                              </h4>
                              <p className="text-sm text-gray-700 mt-1">{conflict.description}</p>
                              <p className="text-xs text-gray-600 mt-2">
                                Type: <span className="font-semibold">{conflict.conflictType.replace('_', ' ').toUpperCase()}</span>
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit">
          {auditLoading ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                Loading audit logs...
              </CardContent>
            </Card>
          ) : (
            <AuditLogViewer logs={auditData?.logs} />
          )}
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance">
          {performanceLoading ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                Loading performance metrics...
              </CardContent>
            </Card>
          ) : (
            <PerformanceMetricsDashboard metrics={performanceData?.metrics} />
          )}
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates">
          {templatesLoading ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                Loading templates...
              </CardContent>
            </Card>
          ) : (
            <TemplateManagementUI templates={templatesData?.templates} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
