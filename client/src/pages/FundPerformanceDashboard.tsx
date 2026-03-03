import React, { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, Download, RefreshCw } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';
import { PerformanceChart } from '@/components/investor-reporting/PerformanceChart';
import { StatementMetricsCard } from '@/components/investor-reporting/StatementMetricsCard';

/**
 * FundPerformanceDashboard Component
 * 
 * Displays fund-level performance metrics including NAV, IRR, total return,
 * and loan statistics. Includes historical performance charts.
 */
export default function FundPerformanceDashboard() {
  const { user } = useAuth();

  // Fetch fund metrics
  const { data: metrics, isLoading, error, refetch } = trpc.investorReporting.getFundMetrics.useQuery(
    {
      fundId: '',
      limit: 100,
      offset: 0,
    },
    {
      enabled: !!user?.id,
    }
  );

  // Calculate summary statistics
  const summary = useMemo(() => {
    if (!metrics || metrics.length === 0) {
      return {
        totalFunds: 0,
        totalNAV: 0,
        averageIRR: 0,
        averageReturn: 0,
        totalCapitalContributed: 0,
        totalCapitalDistributed: 0,
        totalLoansOriginated: 0,
        totalLoansActive: 0,
        totalInterestEarned: 0,
        totalFeesEarned: 0,
      };
    }

    return {
      totalFunds: metrics.length,
      totalNAV: metrics.reduce((sum, m) => sum + (m.currentNAV || 0), 0),
      averageIRR: metrics.reduce((sum, m) => sum + (m.irr || 0), 0) / metrics.length,
      averageReturn: metrics.reduce((sum, m) => sum + (m.totalReturn || 0), 0) / metrics.length,
      totalCapitalContributed: metrics.reduce((sum, m) => sum + (m.totalCapitalContributed || 0), 0),
      totalCapitalDistributed: metrics.reduce((sum, m) => sum + (m.totalCapitalDistributed || 0), 0),
      totalLoansOriginated: metrics.reduce((sum, m) => sum + (m.loansOriginated || 0), 0),
      totalLoansActive: metrics.reduce((sum, m) => sum + (m.loansActive || 0), 0),
      totalInterestEarned: metrics.reduce((sum, m) => sum + (m.totalInterestEarned || 0), 0),
      totalFeesEarned: metrics.reduce((sum, m) => sum + (m.totalFeesEarned || 0), 0),
    };
  }, [metrics]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-4 w-96 mt-2" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-red-900">Error Loading Performance Data</CardTitle>
          <CardDescription className="text-red-700">
            {error.message || 'Failed to load fund performance metrics'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fund Performance</h1>
          <p className="text-gray-600 mt-2">
            Portfolio overview across {summary.totalFunds} fund{summary.totalFunds !== 1 ? 's' : ''}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatementMetricsCard
          label="Total NAV"
          value={summary.totalNAV}
          format="currency"
          trend={summary.totalNAV > 0 ? 'up' : 'down'}
        />
        <StatementMetricsCard
          label="Average IRR"
          value={summary.averageIRR}
          format="percentage"
          trend={summary.averageIRR > 0 ? 'up' : 'down'}
        />
        <StatementMetricsCard
          label="Average Return"
          value={summary.averageReturn}
          format="percentage"
          trend={summary.averageReturn > 0 ? 'up' : 'down'}
        />
        <StatementMetricsCard
          label="Capital Contributed"
          value={summary.totalCapitalContributed}
          format="currency"
        />
      </div>

      {/* Capital Flow */}
      <Card>
        <CardHeader>
          <CardTitle>Capital Flow</CardTitle>
          <CardDescription>Cumulative capital contributed and distributed</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
              <p className="text-sm text-gray-600 mb-2">Total Contributed</p>
              <p className="text-3xl font-bold text-blue-600">
                ${summary.totalCapitalContributed.toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            <div className="bg-green-50 p-6 rounded-lg border border-green-200">
              <p className="text-sm text-gray-600 mb-2">Total Distributed</p>
              <p className="text-3xl font-bold text-green-600">
                ${summary.totalCapitalDistributed.toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loan Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>Loan Portfolio</CardTitle>
          <CardDescription>Loan origination and status summary</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
              <p className="text-sm text-gray-600 mb-2">Loans Originated</p>
              <p className="text-3xl font-bold text-purple-600">{summary.totalLoansOriginated}</p>
            </div>
            <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
              <p className="text-sm text-gray-600 mb-2">Loans Active</p>
              <p className="text-3xl font-bold text-blue-600">{summary.totalLoansActive}</p>
            </div>
            <div className="bg-amber-50 p-6 rounded-lg border border-amber-200">
              <p className="text-sm text-gray-600 mb-2">Loan Health</p>
              <p className="text-3xl font-bold text-amber-600">
                {summary.totalLoansOriginated > 0
                  ? ((summary.totalLoansActive / summary.totalLoansOriginated) * 100).toFixed(0)
                  : 0}
                %
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Income Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Income Summary</CardTitle>
          <CardDescription>Interest and fees earned across portfolio</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-green-50 p-6 rounded-lg border border-green-200">
              <p className="text-sm text-gray-600 mb-2">Interest Earned</p>
              <p className="text-2xl font-bold text-green-600">
                ${summary.totalInterestEarned.toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            <div className="bg-emerald-50 p-6 rounded-lg border border-emerald-200">
              <p className="text-sm text-gray-600 mb-2">Fees Earned</p>
              <p className="text-2xl font-bold text-emerald-600">
                ${summary.totalFeesEarned.toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fund Details Table */}
      {metrics && metrics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Fund Details</CardTitle>
            <CardDescription>Individual fund performance metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Fund</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">NAV</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">IRR</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Return</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Active Loans</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Interest Earned</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((metric: any) => (
                    <tr key={metric.fundId} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">
                        {metric.fundName || `Fund ${metric.fundId.slice(0, 8)}`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        ${(metric.currentNAV || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={
                            (metric.irr || 0) >= 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium'
                          }
                        >
                          {(metric.irr || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={
                            (metric.totalReturn || 0) >= 0
                              ? 'text-green-600 font-medium'
                              : 'text-red-600 font-medium'
                          }
                        >
                          {(metric.totalReturn || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">{metric.loansActive || 0}</td>
                      <td className="py-3 px-4 text-right">
                        ${(metric.totalInterestEarned || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Export Button */}
      <div className="flex justify-end">
        <Button>
          <Download className="w-4 h-4 mr-2" />
          Export Report
        </Button>
      </div>
    </div>
  );
}
