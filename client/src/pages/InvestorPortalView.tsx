import React, { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Download, Eye, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { HelpModal } from '@/components/HelpModal';
import { HELP_CONTENT } from '@/const/helpContent';

/**
 * InvestorPortalView Component
 * 
 * Read-only view for investors to access their statements.
 * This is a simplified version of InvestorStatementPortal without generation/scheduling controls.
 */
export default function InvestorPortalView() {
  const { user } = useAuth();
  const [selectedStatement, setSelectedStatement] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [filterFund, setFilterFund] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc'>('date-desc');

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
        default:
          return 0;
      }
    });

    return filtered;
  }, [statements, filterFund, searchTerm, sortBy]);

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
          <h1 className="text-3xl font-bold tracking-tight">My Statements</h1>
          <p className="text-gray-600 mt-2">
            View your investment statements from {funds.length} fund{funds.length !== 1 ? 's' : ''}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
              ? 'No statements found matching your filters'
              : `Showing ${filteredStatements.length} statement${filteredStatements.length !== 1 ? 's' : ''}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredStatements.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No statements available</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredStatements.map((statement: any) => (
                <div
                  key={statement.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => handleViewDetails(statement)}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="font-medium text-gray-900">{statement.fundName}</p>
                        <p className="text-sm text-gray-600">
                          {format(parseISO(statement.statementDate), 'MMM dd, yyyy')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <Badge variant="outline">{statement.status}</Badge>
                    <div className="text-right">
                      <p className="font-medium text-gray-900">
                        ${statement.currentNAV?.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                      </p>
                      <p className="text-sm text-gray-600">
                        {statement.totalReturn >= 0 ? '+' : ''}{statement.totalReturn?.toFixed(2)}%
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadPDF(statement);
                      }}
                      disabled={downloadPDFMutation.isPending}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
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
            <DialogTitle>Statement Details</DialogTitle>
            <DialogDescription>
              {selectedStatement?.fundName} - {selectedStatement?.statementDate && format(parseISO(selectedStatement.statementDate), 'MMMM dd, yyyy')}
            </DialogDescription>
          </DialogHeader>

          {selectedStatement && (
            <div className="space-y-6">
              {/* Period Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Statement Period</p>
                  <p className="font-medium">
                    {selectedStatement.statementPeriodStart && format(parseISO(selectedStatement.statementPeriodStart), 'MMM dd, yyyy')} -{' '}
                    {selectedStatement.statementPeriodEnd && format(parseISO(selectedStatement.statementPeriodEnd), 'MMM dd, yyyy')}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Status</p>
                  <Badge>{selectedStatement.status}</Badge>
                </div>
              </div>

              {/* Financial Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Capital Contributed</p>
                  <p className="font-medium text-lg">
                    ${selectedStatement.capitalContributed?.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Distributions</p>
                  <p className="font-medium text-lg">
                    ${selectedStatement.capitalDistributed?.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Current NAV</p>
                  <p className="font-medium text-lg">
                    ${selectedStatement.currentNAV?.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              {/* Performance Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Total Return</p>
                  <p className={`font-medium text-lg ${selectedStatement.totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {selectedStatement.totalReturn >= 0 ? '+' : ''}{selectedStatement.totalReturn?.toFixed(2)}%
                  </p>
                </div>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">IRR</p>
                  <p className={`font-medium text-lg ${selectedStatement.irr >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {selectedStatement.irr >= 0 ? '+' : ''}{selectedStatement.irr?.toFixed(2)}%
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t">
                <Button
                  onClick={() => handleDownloadPDF(selectedStatement)}
                  disabled={downloadPDFMutation.isPending}
                  className="flex-1"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download PDF
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowDetailModal(false)}
                  className="flex-1"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
