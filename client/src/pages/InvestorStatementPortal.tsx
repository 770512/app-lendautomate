import React, { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Download, Eye, Mail, Filter, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';
import { HelpModal } from '@/components/HelpModal';
import { HELP_CONTENT } from '@/const/helpContent';

/**
 * InvestorStatementPortal Component
 * 
 * Displays investor statements with filtering, search, and detail view capabilities.
 * Investors can view, download, and email their statements.
 */
export default function InvestorStatementPortal() {
  const { user } = useAuth();
  const [selectedStatement, setSelectedStatement] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [filterFund, setFilterFund] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'nav-desc' | 'nav-asc'>('date-desc');

  // Fetch statements for current investor
  const { data: statements, isLoading, error } = trpc.investorReporting.getStatementHistory.useQuery(
    {
      fundId: filterFund === 'all' ? '' : filterFund,
      investorId: user?.id || '',
      limit: 100,
      offset: 0,
    },
    {
      enabled: !!user?.id,
    }
  );

  // Get unique funds from statements for filter dropdown
  const funds = useMemo(() => {
    if (!statements) return [];
    const uniqueFunds = new Map();
    statements.forEach((stmt: any) => {
      if (!uniqueFunds.has(stmt.fundId)) {
        uniqueFunds.set(stmt.fundId, {
          id: stmt.fundId,
          name: stmt.fundName || `Fund ${stmt.fundId.slice(0, 8)}`,
        });
      }
    });
    return Array.from(uniqueFunds.values());
  }, [statements]);

  // Filter and sort statements
  const filteredStatements = useMemo(() => {
    if (!statements) return [];

    let filtered = [...statements];

    // Apply fund filter
    if (filterFund !== 'all') {
      filtered = filtered.filter((stmt: any) => stmt.fundId === filterFund);
    }

    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((stmt: any) => stmt.status === filterStatus);
    }

    // Apply search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((stmt: any) =>
        stmt.fundName?.toLowerCase().includes(term) ||
        stmt.statementDate?.includes(term) ||
        stmt.id?.includes(term)
      );
    }

    // Apply sorting
    filtered.sort((a: any, b: any) => {
      switch (sortBy) {
        case 'date-desc':
          return new Date(b.statementDate).getTime() - new Date(a.statementDate).getTime();
        case 'date-asc':
          return new Date(a.statementDate).getTime() - new Date(b.statementDate).getTime();
        case 'nav-desc':
          return (b.currentNAV || 0) - (a.currentNAV || 0);
        case 'nav-asc':
          return (a.currentNAV || 0) - (b.currentNAV || 0);
        default:
          return 0;
      }
    });

    return filtered;
  }, [statements, filterFund, filterStatus, searchTerm, sortBy]);

  const handleViewDetails = (statement: any) => {
    setSelectedStatement(statement);
    setShowDetailModal(true);
  };

  const downloadPDFMutation = trpc.statementExport.downloadPDF.useMutation({
    onSuccess: (data) => {
      const link = document.createElement('a');
      link.href = data.url;
      link.download = data.filename;
      link.click();
    },
    onError: (error) => {
      alert(`Error downloading PDF: ${error.message}`);
    },
  });

  const sendEmailMutation = trpc.statementExport.sendViaEmail.useMutation({
    onSuccess: () => {
      alert('Statement sent successfully!');
    },
    onError: (error) => {
      alert(`Error sending email: ${error.message}`);
    },
  });

  const handleDownloadPDF = async (statement: any) => {
    try {
      await downloadPDFMutation.mutateAsync({
        statementId: statement.id,
        fundName: statement.fundName,
        investorName: statement.investorName,
        statementDate: new Date(statement.statementDate),
        statementPeriodStart: new Date(statement.statementPeriodStart),
        statementPeriodEnd: new Date(statement.statementPeriodEnd),
        capitalContributed: statement.capitalContributed,
        capitalDistributed: statement.capitalDistributed,
        currentNAV: statement.currentNAV,
        totalReturn: statement.totalReturn,
        irr: statement.irr,
      });
    } catch (error) {
      console.error('Error downloading PDF:', error);
    }
  };

  const handleEmailStatement = async (statement: any) => {
    try {
      await sendEmailMutation.mutateAsync({
        statementId: statement.id,
        investorEmail: user?.email || '',
        investorName: statement.investorName,
        fundName: statement.fundName,
        statementDate: new Date(statement.statementDate),
        statementPeriodStart: new Date(statement.statementPeriodStart),
        statementPeriodEnd: new Date(statement.statementPeriodEnd),
        capitalContributed: statement.capitalContributed,
        capitalDistributed: statement.capitalDistributed,
        currentNAV: statement.currentNAV,
        totalReturn: statement.totalReturn,
        irr: statement.irr,
      });
    } catch (error) {
      console.error('Error sending email:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-96 mt-2" />
          </CardHeader>
          <CardContent className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-red-900">Error Loading Statements</CardTitle>
          <CardDescription className="text-red-700">
            {error.message || 'Failed to load your investment statements'}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Investment Statements</h1>
          <p className="text-gray-600 mt-2">
            View and manage your investment statements from {funds.length} fund{funds.length !== 1 ? 's' : ''}
          </p>
        </div>
        <HelpModal
          title={HELP_CONTENT.investorStatements.title}
          content={HELP_CONTENT.investorStatements.content}
        />
      </div>

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filter & Search
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Search</label>
              <Input
                placeholder="Search by fund or date..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Fund Filter */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Fund</label>
              <Select value={filterFund} onValueChange={setFilterFund}>
                <SelectTrigger>
                  <SelectValue placeholder="All Funds" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Funds</SelectItem>
                  {funds.map((fund: any) => (
                    <SelectItem key={fund.id} value={fund.id}>
                      {fund.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Status</label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="viewed">Viewed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Sort */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Sort By</label>
              <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sort by..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date-desc">Newest First</SelectItem>
                  <SelectItem value="date-asc">Oldest First</SelectItem>
                  <SelectItem value="nav-desc">NAV (High to Low)</SelectItem>
                  <SelectItem value="nav-asc">NAV (Low to High)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statements List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Statements ({filteredStatements.length})
          </CardTitle>
          <CardDescription>
            {filteredStatements.length === 0
              ? 'No statements match your filters'
              : `Showing ${filteredStatements.length} statement${filteredStatements.length !== 1 ? 's' : ''}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredStatements.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">No statements found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Date</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Fund</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Period</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">NAV</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Return</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-700">Status</th>
                    <th className="text-center py-3 px-4 font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStatements.map((statement: any) => (
                    <tr
                      key={statement.id}
                      className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                    >
                      <td className="py-3 px-4 text-sm">
                        {format(parseISO(statement.statementDate), 'MMM dd, yyyy')}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium">
                        {statement.fundName || `Fund ${statement.fundId.slice(0, 8)}`}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {format(parseISO(statement.statementPeriodStart), 'MMM yyyy')} -{' '}
                        {format(parseISO(statement.statementPeriodEnd), 'MMM yyyy')}
                      </td>
                      <td className="py-3 px-4 text-sm text-right font-medium">
                        ${(statement.currentNAV || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td className="py-3 px-4 text-sm text-right">
                        <span
                          className={
                            (statement.totalReturn || 0) >= 0
                              ? 'text-green-600 font-medium'
                              : 'text-red-600 font-medium'
                          }
                        >
                          {(statement.totalReturn || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={
                            statement.status === 'viewed'
                              ? 'default'
                              : statement.status === 'sent'
                                ? 'secondary'
                                : 'outline'
                          }
                        >
                          {statement.status || 'Draft'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(statement)}
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownloadPDF(statement)}
                            title="Download PDF"
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEmailStatement(statement)}
                            title="Email Statement"
                          >
                            <Mail className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal */}
      <StatementDetailModal
        statement={selectedStatement}
        open={showDetailModal}
        onOpenChange={setShowDetailModal}
        onDownload={handleDownloadPDF}
        onEmail={handleEmailStatement}
      />
    </div>
  );
}

/**
 * StatementDetailModal Component
 * 
 * Displays detailed information about a single statement including
 * distributions and capital calls.
 */
interface StatementDetailModalProps {
  statement: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDownload: (statement: any) => void;
  onEmail: (statement: any) => void;
}

function StatementDetailModal({
  statement,
  open,
  onOpenChange,
  onDownload,
  onEmail,
}: StatementDetailModalProps) {
  if (!statement) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Statement Details</DialogTitle>
          <DialogDescription>
            {statement.fundName || `Fund ${statement.fundId.slice(0, 8)}`} -{' '}
            {format(parseISO(statement.statementDate), 'MMMM dd, yyyy')}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="summary" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="distributions">Distributions</TabsTrigger>
            <TabsTrigger value="capital-calls">Capital Calls</TabsTrigger>
          </TabsList>

          {/* Summary Tab */}
          <TabsContent value="summary" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Capital Contributed</p>
                <p className="text-2xl font-bold">
                  ${(statement.capitalContributed || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Capital Distributed</p>
                <p className="text-2xl font-bold">
                  ${(statement.capitalDistributed || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Current NAV</p>
                <p className="text-2xl font-bold">
                  ${(statement.currentNAV || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Total Return</p>
                <p
                  className={`text-2xl font-bold ${
                    (statement.totalReturn || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {(statement.totalReturn || 0).toFixed(1)}%
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">IRR</p>
                <p
                  className={`text-2xl font-bold ${
                    (statement.irr || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {(statement.irr || 0).toFixed(1)}%
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Period</p>
                <p className="text-lg font-bold">
                  {format(parseISO(statement.statementPeriodStart), 'MMM dd')} -{' '}
                  {format(parseISO(statement.statementPeriodEnd), 'MMM dd, yyyy')}
                </p>
              </div>
            </div>

            {/* Tax Information */}
            {(statement.taxableIncome || statement.capitalGains || statement.capitalLosses) && (
              <div className="border-t pt-4">
                <h3 className="font-semibold mb-3">Tax Information</h3>
                <div className="grid grid-cols-3 gap-4">
                  {statement.taxableIncome && (
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Taxable Income</p>
                      <p className="text-lg font-bold">
                        ${statement.taxableIncome.toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                  )}
                  {statement.capitalGains && (
                    <div className="bg-green-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Capital Gains</p>
                      <p className="text-lg font-bold text-green-600">
                        +${statement.capitalGains.toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                  )}
                  {statement.capitalLosses && (
                    <div className="bg-red-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Capital Losses</p>
                      <p className="text-lg font-bold text-red-600">
                        -${statement.capitalLosses.toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Distributions Tab */}
          <TabsContent value="distributions" className="space-y-4">
            {statement.distributionAmount ? (
              <div className="space-y-3">
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-sm text-gray-600">Distribution Type</p>
                      <p className="font-semibold capitalize">{statement.distributionType}</p>
                    </div>
                    <Badge variant="default">
                      ${statement.distributionAmount.toLocaleString('en-US', {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      })}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600">
                    Distributed on {format(parseISO(statement.distributionDate), 'MMMM dd, yyyy')}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No distributions in this period</p>
            )}
          </TabsContent>

          {/* Capital Calls Tab */}
          <TabsContent value="capital-calls" className="space-y-4">
            {statement.capitalCallAmount ? (
              <div className="space-y-3">
                <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-sm text-gray-600">Capital Call Amount</p>
                      <p className="font-semibold">
                        ${statement.capitalCallAmount.toLocaleString('en-US', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                    <Badge
                      variant={
                        statement.capitalCallStatus === 'paid'
                          ? 'default'
                          : statement.capitalCallStatus === 'pending'
                            ? 'secondary'
                            : 'destructive'
                      }
                    >
                      {statement.capitalCallStatus || 'Pending'}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600">
                    Due on {format(parseISO(statement.capitalCallDueDate), 'MMMM dd, yyyy')}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No capital calls in this period</p>
            )}
          </TabsContent>
        </Tabs>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="outline" onClick={() => onEmail(statement)}>
            <Mail className="w-4 h-4 mr-2" />
            Email
          </Button>
          <Button onClick={() => onDownload(statement)}>
            <Download className="w-4 h-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
