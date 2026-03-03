import React, { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  Send, 
  Eye, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Mail, 
  BarChart3, 
  TrendingUp,
  Download,
  Repeat2
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * DistributionTrackingDashboard Component
 * 
 * Tracks statement distribution status, delivery metrics, and investor engagement.
 * Shows:
 * - Distribution summary (sent, viewed, failed)
 * - Detailed delivery status per investor
 * - Communication history
 * - Retry failed deliveries
 */
export default function DistributionTrackingDashboard() {
  const { user } = useAuth();
  const [selectedFund, setSelectedFund] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'sent' | 'viewed' | 'failed'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDistribution, setSelectedDistribution] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Fetch funds
  const { data: funds, isLoading: fundsLoading } = trpc.funds.list.useQuery(
    { limit: 100, offset: 0 },
    { enabled: !!user?.id }
  );

  // Fetch distributions for selected fund
  const { data: distributions, isLoading: distributionsLoading } = trpc.investorReporting.getDistributions.useQuery(
    { fundId: selectedFund || '', limit: 100, offset: 0 },
    { enabled: !!selectedFund }
  );

  // Calculate summary metrics
  const metrics = useMemo(() => {
    if (!distributions) return { total: 0, sent: 0, viewed: 0, failed: 0, successRate: 0 };

    const total = distributions.length;
    const sent = distributions.filter((d: any) => d.status === 'sent').length;
    const viewed = distributions.filter((d: any) => d.status === 'viewed').length;
    const failed = distributions.filter((d: any) => d.status === 'failed').length;
    const successRate = total > 0 ? ((sent + viewed) / total) * 100 : 0;

    return { total, sent, viewed, failed, successRate };
  }, [distributions]);

  // Filter distributions
  const filteredDistributions = useMemo(() => {
    if (!distributions) return [];

    let filtered = [...distributions];

    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((d: any) => d.status === filterStatus);
    }

    // Apply search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((d: any) =>
        d.investorName?.toLowerCase().includes(term) ||
        d.investorEmail?.toLowerCase().includes(term) ||
        d.statementId?.includes(term)
      );
    }

    return filtered;
  }, [distributions, filterStatus, searchTerm]);

  const handleRetryFailed = async (distribution: any) => {
    // TODO: Implement retry logic
    console.log('Retry distribution:', distribution.id);
  };

  const handleResendEmail = async (distribution: any) => {
    // TODO: Implement resend logic
    console.log('Resend email:', distribution.id);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
        return <Send className="w-4 h-4 text-blue-600" />;
      case 'viewed':
        return <Eye className="w-4 h-4 text-green-600" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'sent':
        return <Badge variant="outline" className="bg-blue-50">Sent</Badge>;
      case 'viewed':
        return <Badge className="bg-green-600">Viewed</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Distribution Tracking</h1>
        <p className="text-gray-600 mt-2">Monitor statement delivery and investor engagement</p>
      </div>

      {/* Fund Selector */}
      {!selectedFund && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Select Fund</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedFund} onValueChange={setSelectedFund}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a fund to track..." />
              </SelectTrigger>
              <SelectContent>
                {fundsLoading ? (
                  <div className="p-4">Loading funds...</div>
                ) : funds && funds.length > 0 ? (
                  funds.map((fund: any) => (
                    <SelectItem key={fund.id} value={fund.id}>
                      {fund.name}
                    </SelectItem>
                  ))
                ) : (
                  <div className="p-4">No funds available</div>
                )}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {selectedFund && (
        <>
          {/* Summary Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">Total Sent</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{metrics.total}</div>
                <p className="text-xs text-gray-500 mt-1">statements</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">Viewed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">{metrics.viewed}</div>
                <p className="text-xs text-gray-500 mt-1">by investors</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">Failed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-red-600">{metrics.failed}</div>
                <p className="text-xs text-gray-500 mt-1">deliveries</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">Success Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-blue-600">{metrics.successRate.toFixed(1)}%</div>
                <p className="text-xs text-gray-500 mt-1">delivery success</p>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Filter & Search</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Search</label>
                  <Input
                    placeholder="Search by investor name or email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Status</label>
                  <Select value={filterStatus} onValueChange={(value: any) => setFilterStatus(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="sent">Sent</SelectItem>
                      <SelectItem value="viewed">Viewed</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Distributions List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Distributions ({filteredDistributions.length})
              </CardTitle>
              <CardDescription>
                {filteredDistributions.length === 0
                  ? 'No distributions match your filters'
                  : `Showing ${filteredDistributions.length} distribution${filteredDistributions.length !== 1 ? 's' : ''}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {distributionsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : filteredDistributions.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">No distributions found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDistributions.map((distribution: any) => (
                    <div
                      key={distribution.id}
                      className="bg-gray-50 p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            {getStatusIcon(distribution.status)}
                            <p className="font-medium">{distribution.investorName}</p>
                            {getStatusBadge(distribution.status)}
                          </div>
                          <p className="text-sm text-gray-600">{distribution.investorEmail}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            Sent: {format(parseISO(distribution.sentAt), 'MMM dd, yyyy HH:mm')}
                          </p>
                          {distribution.viewedAt && (
                            <p className="text-xs text-green-600 mt-1">
                              Viewed: {format(parseISO(distribution.viewedAt), 'MMM dd, yyyy HH:mm')}
                            </p>
                          )}
                          {distribution.failureReason && (
                            <p className="text-xs text-red-600 mt-1">
                              Error: {distribution.failureReason}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedDistribution(distribution);
                              setShowDetailModal(true);
                            }}
                          >
                            <Mail className="w-4 h-4 mr-1" />
                            Details
                          </Button>
                          {distribution.status === 'failed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRetryFailed(distribution)}
                            >
                              <Repeat2 className="w-4 h-4 mr-1" />
                              Retry
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detail Modal */}
          <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Distribution Details</DialogTitle>
                <DialogDescription>
                  Statement delivery and engagement tracking
                </DialogDescription>
              </DialogHeader>
              {selectedDistribution && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Investor</p>
                      <p className="text-base font-semibold">{selectedDistribution.investorName}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Email</p>
                      <p className="text-base">{selectedDistribution.investorEmail}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Status</p>
                      {getStatusBadge(selectedDistribution.status)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Statement ID</p>
                      <p className="text-base font-mono text-sm">{selectedDistribution.statementId}</p>
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <h4 className="font-semibold mb-3">Timeline</h4>
                    <div className="space-y-3">
                      <div className="flex gap-3">
                        <Send className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-medium">Sent</p>
                          <p className="text-sm text-gray-600">
                            {format(parseISO(selectedDistribution.sentAt), 'PPpp')}
                          </p>
                        </div>
                      </div>
                      {selectedDistribution.viewedAt && (
                        <div className="flex gap-3">
                          <Eye className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium">Viewed</p>
                            <p className="text-sm text-gray-600">
                              {format(parseISO(selectedDistribution.viewedAt), 'PPpp')}
                            </p>
                          </div>
                        </div>
                      )}
                      {selectedDistribution.failureReason && (
                        <div className="flex gap-3">
                          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium">Failed</p>
                            <p className="text-sm text-gray-600">
                              {selectedDistribution.failureReason}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-4 border-t">
                    <Button onClick={() => handleResendEmail(selectedDistribution)} className="flex-1">
                      <Mail className="w-4 h-4 mr-2" />
                      Resend Email
                    </Button>
                    <Button variant="outline" className="flex-1">
                      <Download className="w-4 h-4 mr-2" />
                      Download PDF
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
