import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Lightbulb,
  Target,
  Clock,
  CheckCircle,
  AlertTriangle,
  Download,
  Filter,
} from 'lucide-react';

/**
 * Rule Performance Dashboard
 * 
 * Features:
 * - Rule effectiveness metrics
 * - Trend analysis
 * - Optimization recommendations
 * - Performance comparison
 */

interface RuleMetrics {
  ruleId: string;
  ruleName: string;
  approvalRate: number;
  rejectionRate: number;
  manualReviewRate: number;
  avgProcessingTime: number;
  falsePositiveRate: number;
  costSavings: number;
  applicationsProcessed: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent: number;
}

interface Recommendation {
  id: string;
  ruleId: string;
  ruleName: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedImprovement: number;
  action: string;
}

export default function RulePerformanceDashboard() {
  const [dateRange, setDateRange] = useState('30days');
  const [selectedRules, setSelectedRules] = useState<string[]>([]);

  // Mock data
  const mockMetrics: RuleMetrics[] = [
    {
      ruleId: 'rule_1',
      ruleName: 'Auto-Approve Low Risk',
      approvalRate: 92,
      rejectionRate: 3,
      manualReviewRate: 5,
      avgProcessingTime: 2.1,
      falsePositiveRate: 0.8,
      costSavings: 45000,
      applicationsProcessed: 1250,
      trend: 'up',
      trendPercent: 5.2,
    },
    {
      ruleId: 'rule_2',
      ruleName: 'Manual Review Medium Risk',
      approvalRate: 65,
      rejectionRate: 15,
      manualReviewRate: 20,
      avgProcessingTime: 8.5,
      falsePositiveRate: 2.1,
      costSavings: 28000,
      applicationsProcessed: 850,
      trend: 'down',
      trendPercent: -2.1,
    },
    {
      ruleId: 'rule_3',
      ruleName: 'Auto-Reject High Risk',
      approvalRate: 5,
      rejectionRate: 92,
      manualReviewRate: 3,
      avgProcessingTime: 1.8,
      falsePositiveRate: 1.2,
      costSavings: 62000,
      applicationsProcessed: 980,
      trend: 'stable',
      trendPercent: 0.5,
    },
  ];

  const mockRecommendations: Recommendation[] = [
    {
      id: 'rec_1',
      ruleId: 'rule_2',
      ruleName: 'Manual Review Medium Risk',
      title: 'Increase Auto-Approval Threshold',
      description: 'Expand auto-approval range from 30-50 to 30-60 to reduce manual review workload',
      impact: 'high',
      priority: 'high',
      estimatedImprovement: 25,
      action: 'Adjust risk score threshold from 50 to 60',
    },
    {
      ruleId: 'rule_1',
      ruleName: 'Auto-Approve Low Risk',
      id: 'rec_2',
      title: 'Reduce False Positives',
      description: 'Add credit score minimum of 680 to reduce false positive approvals',
      impact: 'medium',
      priority: 'medium',
      estimatedImprovement: 15,
      action: 'Add condition: credit_score >= 680',
    },
    {
      ruleId: 'rule_3',
      ruleName: 'Auto-Reject High Risk',
      id: 'rec_3',
      title: 'Review Rejection Rate',
      description: 'Current 92% rejection rate may be too aggressive. Consider manual review for borderline cases',
      impact: 'medium',
      priority: 'low',
      estimatedImprovement: 8,
      action: 'Create intermediate rule for 80-90 risk score range',
    },
  ];

  const trendData = [
    { date: 'Mar 1', approvalRate: 85, processingTime: 5.2, costSavings: 120000 },
    { date: 'Mar 5', approvalRate: 87, processingTime: 5.1, costSavings: 125000 },
    { date: 'Mar 10', approvalRate: 89, processingTime: 4.9, costSavings: 132000 },
    { date: 'Mar 15', approvalRate: 88, processingTime: 5.0, costSavings: 128000 },
    { date: 'Mar 20', approvalRate: 90, processingTime: 4.8, costSavings: 138000 },
    { date: 'Mar 25', approvalRate: 91, processingTime: 4.7, costSavings: 142000 },
    { date: 'Mar 30', approvalRate: 92, processingTime: 4.5, costSavings: 148000 },
  ];

  const decisionDistribution = [
    { name: 'Approved', value: 65, color: '#10b981' },
    { name: 'Rejected', value: 20, color: '#ef4444' },
    { name: 'Manual Review', value: 15, color: '#f59e0b' },
  ];

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'bg-red-100 text-red-800';
      case 'medium':
        return 'bg-orange-100 text-orange-800';
      case 'low':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'bg-red-50 border-red-200';
      case 'high':
        return 'bg-orange-50 border-orange-200';
      case 'medium':
        return 'bg-yellow-50 border-yellow-200';
      case 'low':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getTrendIcon = (trend: string, percent: number) => {
    if (trend === 'up') {
      return <TrendingUp className="w-4 h-4 text-green-600" />;
    } else if (trend === 'down') {
      return <TrendingDown className="w-4 h-4 text-red-600" />;
    }
    return <CheckCircle className="w-4 h-4 text-gray-600" />;
  };

  const totalMetrics = useMemo(() => {
    const total = mockMetrics.reduce(
      (acc, m) => ({
        approvalRate: acc.approvalRate + m.approvalRate,
        processingTime: acc.processingTime + m.avgProcessingTime,
        costSavings: acc.costSavings + m.costSavings,
        applicationsProcessed: acc.applicationsProcessed + m.applicationsProcessed,
      }),
      { approvalRate: 0, processingTime: 0, costSavings: 0, applicationsProcessed: 0 }
    );

    return {
      avgApprovalRate: Math.round(total.approvalRate / mockMetrics.length),
      avgProcessingTime: (total.processingTime / mockMetrics.length).toFixed(1),
      totalCostSavings: total.costSavings,
      totalApplications: total.applicationsProcessed,
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Rule Performance Dashboard</h1>
          <p className="text-gray-600 mt-1">Monitor rule effectiveness and get optimization recommendations</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export Report
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avg Approval Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{totalMetrics.avgApprovalRate}%</div>
            <p className="text-xs text-gray-500 mt-1">↑ 2.3% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avg Processing Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{totalMetrics.avgProcessingTime}s</div>
            <p className="text-xs text-gray-500 mt-1">↓ 0.8s from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Cost Savings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">${(totalMetrics.totalCostSavings / 1000).toFixed(0)}K</div>
            <p className="text-xs text-gray-500 mt-1">↑ $12K from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Applications Processed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{totalMetrics.totalApplications.toLocaleString()}</div>
            <p className="text-xs text-gray-500 mt-1">↑ 8% from last month</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="rules">Rules</TabsTrigger>
          <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Decision Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Decision Distribution</CardTitle>
                <CardDescription>Overall application outcomes</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={decisionDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {decisionDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Rule Comparison */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Rule Effectiveness</CardTitle>
                <CardDescription>Approval rate by rule</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={mockMetrics}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="ruleName" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="approvalRate" fill="#3b82f6" name="Approval Rate %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Trends Tab */}
        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance Trends (Last 30 Days)</CardTitle>
              <CardDescription>Track metrics over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="approvalRate"
                    stroke="#3b82f6"
                    name="Approval Rate %"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="processingTime"
                    stroke="#ef4444"
                    name="Processing Time (s)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cost Savings Trend</CardTitle>
              <CardDescription>Monthly cost savings from automation</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                  <Line type="monotone" dataKey="costSavings" stroke="#10b981" name="Cost Savings" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rules Tab */}
        <TabsContent value="rules" className="space-y-4">
          {mockMetrics.map((metric) => (
            <Card key={metric.ruleId}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{metric.ruleName}</CardTitle>
                    <CardDescription>{metric.applicationsProcessed.toLocaleString()} applications processed</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {getTrendIcon(metric.trend, metric.trendPercent)}
                    <span
                      className={`text-sm font-semibold ${
                        metric.trend === 'up'
                          ? 'text-green-600'
                          : metric.trend === 'down'
                          ? 'text-red-600'
                          : 'text-gray-600'
                      }`}
                    >
                      {metric.trend === 'up' ? '+' : metric.trend === 'down' ? '-' : ''}
                      {Math.abs(metric.trendPercent)}%
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-5 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Approval Rate</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.approvalRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Rejection Rate</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.rejectionRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Manual Review</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.manualReviewRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Avg Processing</p>
                    <p className="text-2xl font-bold text-gray-900">{metric.avgProcessingTime}s</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Cost Savings</p>
                    <p className="text-2xl font-bold text-gray-900">${(metric.costSavings / 1000).toFixed(0)}K</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Recommendations Tab */}
        <TabsContent value="recommendations" className="space-y-4">
          {mockRecommendations.map((rec) => (
            <Card key={rec.id} className={`border-2 ${getPriorityColor(rec.priority)}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Lightbulb className="w-5 h-5 text-blue-600" />
                      <CardTitle className="text-base">{rec.title}</CardTitle>
                    </div>
                    <CardDescription className="text-sm">{rec.description}</CardDescription>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Badge className={getImpactColor(rec.impact)}>
                      {rec.impact.charAt(0).toUpperCase() + rec.impact.slice(1)} Impact
                    </Badge>
                    <Badge
                      variant={
                        rec.priority === 'critical'
                          ? 'destructive'
                          : rec.priority === 'high'
                          ? 'default'
                          : 'secondary'
                      }
                    >
                      {rec.priority.charAt(0).toUpperCase() + rec.priority.slice(1)}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-white rounded p-3">
                  <p className="text-xs font-semibold text-gray-900 mb-1">Recommended Action</p>
                  <p className="text-sm text-gray-700">{rec.action}</p>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-600">Estimated Improvement</p>
                    <p className="text-lg font-bold text-green-600">+{rec.estimatedImprovement}%</p>
                  </div>
                  <Button className="bg-blue-600 hover:bg-blue-700">Implement</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
