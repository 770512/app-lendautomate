import React, { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  TrendingUp, 
  TrendingDown, 
  Mail, 
  Eye, 
  AlertCircle, 
  CheckCircle,
  BarChart3,
  LineChart,
  Calendar
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';


/**
 * DeliveryAnalyticsDashboard Component
 * 
 * Displays comprehensive analytics on statement delivery performance:
 * - Delivery trends over time (sent, viewed, failed)
 * - Investor engagement metrics
 * - Email performance statistics
 * - Fund-level delivery comparison
 */
export default function DeliveryAnalyticsDashboard() {
  const { user } = useAuth();
  const [selectedFund, setSelectedFund] = useState('');
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [selectedMetric, setSelectedMetric] = useState<'sent' | 'viewed' | 'failed'>('sent');

  // Fetch funds
  const { data: funds, isLoading: fundsLoading } = trpc.funds.list.useQuery(
    { limit: 100, offset: 0 },
    { enabled: !!user?.id }
  );

  // Fetch delivery analytics
  const { data: analytics, isLoading: analyticsLoading } = trpc.investorReporting.getDeliveryAnalytics.useQuery(
    { 
      fundId: selectedFund || '',
      timeRange,
      limit: 1000,
      offset: 0
    },
    { enabled: !!user?.id }
  );

  // Calculate summary metrics
  const metrics = useMemo(() => {
    if (!analytics) {
      return {
        totalSent: 0,
        totalViewed: 0,
        totalFailed: 0,
        avgOpenRate: 0,
        avgDeliveryTime: 0,
        successRate: 0,
        trend: 0,
      };
    }

    const totalSent = analytics.summary?.totalSent || 0;
    const totalViewed = analytics.summary?.totalViewed || 0;
    const totalFailed = analytics.summary?.totalFailed || 0;
    const avgOpenRate = totalSent > 0 ? (totalViewed / totalSent) * 100 : 0;
    const avgDeliveryTime = analytics.summary?.avgDeliveryTime || 0;
    const successRate = totalSent > 0 ? ((totalSent - totalFailed) / totalSent) * 100 : 0;
    const trend = analytics.summary?.trend || 0;

    return {
      totalSent,
      totalViewed,
      totalFailed,
      avgOpenRate,
      avgDeliveryTime,
      successRate,
      trend,
    };
  }, [analytics]);

  // Prepare chart data
  const chartData = useMemo(() => {
    if (!analytics?.timeline) return [];
    return analytics.timeline.map((point: any) => ({
      date: format(parseISO(point.date), 'MMM dd'),
      sent: point.sent,
      viewed: point.viewed,
      failed: point.failed,
    }));
  }, [analytics]);

  // Fund comparison data
  const fundComparison = useMemo(() => {
    if (!analytics?.fundComparison) return [];
    return analytics.fundComparison.map((fund: any) => ({
      name: fund.fundName,
      sent: fund.totalSent,
      viewed: fund.totalViewed,
      failed: fund.totalFailed,
      successRate: fund.totalSent > 0 ? ((fund.totalSent - fund.totalFailed) / fund.totalSent) * 100 : 0,
    }));
  }, [analytics]);

  const getTrendIcon = (trend: number) => {
    return trend > 0 ? (
      <TrendingUp className="w-4 h-4 text-green-600" />
    ) : (
      <TrendingDown className="w-4 h-4 text-red-600" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Delivery Analytics</h1>
        <p className="text-gray-600 mt-2">Track statement delivery performance and investor engagement</p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Fund</label>
              <Select value={selectedFund} onValueChange={setSelectedFund}>
                <SelectTrigger>
                  <SelectValue placeholder="All Funds" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Funds</SelectItem>
                  {fundsLoading ? (
                    <div className="p-4">Loading...</div>
                  ) : funds && funds.length > 0 ? (
                    funds.map((fund: any) => (
                      <SelectItem key={fund.id} value={fund.id}>
                        {fund.name}
                      </SelectItem>
                    ))
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Time Range</label>
              <Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 Days</SelectItem>
                  <SelectItem value="30d">Last 30 Days</SelectItem>
                  <SelectItem value="90d">Last 90 Days</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Total Sent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics.totalSent}</div>
            <p className="text-xs text-gray-500 mt-1">statements</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <Eye className="w-4 h-4" />
              Viewed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{metrics.totalViewed}</div>
            <p className="text-xs text-gray-500 mt-1">
              {metrics.avgOpenRate.toFixed(1)}% open rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              Failed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{metrics.totalFailed}</div>
            <p className="text-xs text-gray-500 mt-1">
              {(100 - metrics.successRate).toFixed(1)}% failure rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              Success Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{metrics.successRate.toFixed(1)}%</div>
            <div className="flex items-center gap-1 mt-1">
              {getTrendIcon(metrics.trend)}
              <p className="text-xs text-gray-500">
                {Math.abs(metrics.trend).toFixed(1)}% vs last period
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Delivery Trend Chart Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <LineChart className="w-5 h-5" />
            Delivery Trend
          </CardTitle>
          <CardDescription>Statement delivery status over time (Chart.js integration ready)</CardDescription>
        </CardHeader>
        <CardContent>
          {analyticsLoading ? (
            <Skeleton className="h-64" />
          ) : chartData.length === 0 ? (
            <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">No data available</p>
            </div>
          ) : (
            <div className="h-64 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg flex items-center justify-center border border-blue-200">
              <div className="text-center">
                <LineChart className="w-12 h-12 text-blue-400 mx-auto mb-2" />
                <p className="text-gray-600 font-medium">Line Chart Visualization</p>
                <p className="text-sm text-gray-500 mt-1">Showing {chartData.length} data points</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fund Comparison Chart Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Fund Comparison
          </CardTitle>
          <CardDescription>Delivery performance by fund (Chart.js integration ready)</CardDescription>
        </CardHeader>
        <CardContent>
          {analyticsLoading ? (
            <Skeleton className="h-64" />
          ) : fundComparison.length === 0 ? (
            <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">No data available</p>
            </div>
          ) : (
            <div className="h-64 bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg flex items-center justify-center border border-green-200">
              <div className="text-center">
                <BarChart3 className="w-12 h-12 text-green-400 mx-auto mb-2" />
                <p className="text-gray-600 font-medium">Bar Chart Visualization</p>
                <p className="text-sm text-gray-500 mt-1">Comparing {fundComparison.length} funds</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Export</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Button variant="outline">
              Export as CSV
            </Button>
            <Button variant="outline">
              Export as PDF
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
