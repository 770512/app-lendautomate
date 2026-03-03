import { useState, useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Plus, TrendingDown, DollarSign, Percent, Calendar, ArrowRight } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Refinancing Interface Component
 * 
 * Features:
 * - View all refinancing transactions
 * - Create new refinancing requests
 * - Track refinancing status and progress
 * - Calculate interest savings and fees
 * - View refinancing statistics and metrics
 * - Manage refinancing documents
 */

interface RefinancingFormData {
  originalLoanId: string;
  newLoanAmount: number;
  newInterestRate: number;
  newMonthlyPayment: number;
  newMaturityDate: string;
  newLoanTerm: number;
  refinancingFees: number;
  closingCosts: number;
  cashOutAmount: number;
  refinancingDate: string;
}

export default function RefinancingInterface() {
  const { user } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [formData, setFormData] = useState<RefinancingFormData>({
    originalLoanId: '',
    newLoanAmount: 0,
    newInterestRate: 0,
    newMonthlyPayment: 0,
    newMaturityDate: '',
    newLoanTerm: 0,
    refinancingFees: 0,
    closingCosts: 0,
    cashOutAmount: 0,
    refinancingDate: new Date().toISOString().split('T')[0],
  });

  // tRPC queries
  const { data: transactions = [], isLoading, refetch } = trpc.loanModifications.getRefinancingTransactions.useQuery();
  const { data: stats } = trpc.loanModifications.getRefinancingStats.useQuery();

  // tRPC mutations
  const createRefinancing = trpc.loanModifications.createRefinancingTransaction.useMutation({
    onSuccess: () => {
      setShowCreateDialog(false);
      setFormData({
        originalLoanId: '',
        newLoanAmount: 0,
        newInterestRate: 0,
        newMonthlyPayment: 0,
        newMaturityDate: '',
        newLoanTerm: 0,
        refinancingFees: 0,
        closingCosts: 0,
        cashOutAmount: 0,
        refinancingDate: new Date().toISOString().split('T')[0],
      });
      refetch();
    },
  });

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx: any) => {
      if (statusFilter && tx.status !== statusFilter) return false;
      return true;
    });
  }, [transactions, statusFilter]);

  const handleCreateRefinancing = async () => {
    if (!formData.originalLoanId || !formData.newLoanAmount) {
      alert('Please fill in all required fields');
      return;
    }

    await createRefinancing.mutateAsync({
      originalLoanId: formData.originalLoanId,
      newLoanAmount: formData.newLoanAmount,
      newInterestRate: formData.newInterestRate,
      newMonthlyPayment: formData.newMonthlyPayment,
      newMaturityDate: new Date(formData.newMaturityDate),
      newLoanTerm: formData.newLoanTerm,
      refinancingFees: formData.refinancingFees,
      closingCosts: formData.closingCosts,
      cashOutAmount: formData.cashOutAmount,
      refinancingDate: new Date(formData.refinancingDate),
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      in_progress: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-gray-100 text-gray-800',
      failed: 'bg-red-100 text-red-800',
    };

    return (
      <Badge className={statusConfig[status] || statusConfig.pending}>
        {status.replace(/_/g, ' ').toUpperCase()}
      </Badge>
    );
  };

  const calculateNetSavings = (transaction: any) => {
    const totalCosts = (transaction.refinancingFees || 0) + (transaction.closingCosts || 0);
    return (transaction.totalInterestSavings || 0) - totalCosts;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Refinancing Management</h1>
          <p className="text-gray-600 mt-1">Manage loan refinancing transactions and track savings</p>
        </div>
        {user?.role === 'admin' && (
          <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Refinancing
          </Button>
        )}
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Total Transactions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTransactions}</div>
              <p className="text-xs text-gray-600 mt-1">All-time refinancing</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-green-600" />
                Interest Savings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                ${(stats.totalInterestSavings || 0).toLocaleString()}
              </div>
              <p className="text-xs text-gray-600 mt-1">Total savings</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Fees</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">
                ${(stats.totalFees || 0).toLocaleString()}
              </div>
              <p className="text-xs text-gray-600 mt-1">Refinancing costs</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.completedCount || 0}</div>
              <p className="text-xs text-gray-600 mt-1">Successful refinancing</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Label className="text-sm">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Refinancing Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Refinancing Transactions ({filteredTransactions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading transactions...</div>
          ) : filteredTransactions.length === 0 ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                No refinancing transactions found. {user?.role === 'admin' && 'Create a new refinancing to get started.'}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {filteredTransactions.map((transaction: any) => (
                <div
                  key={transaction.id}
                  className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => setSelectedTransaction(transaction)}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">
                        {transaction.originalLoanId}
                        <ArrowRight className="w-4 h-4 inline mx-2" />
                        {transaction.newLoanId || 'Pending'}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Refinancing Date: {new Date(transaction.refinancingDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div>{getStatusBadge(transaction.status)}</div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div>
                      <Label className="text-xs text-gray-600">New Loan Amount</Label>
                      <p className="font-semibold">${transaction.newLoanAmount.toLocaleString()}</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">New Rate</Label>
                      <p className="font-semibold">{transaction.newInterestRate}%</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">New Payment</Label>
                      <p className="font-semibold">${transaction.newMonthlyPayment.toLocaleString()}</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">Interest Savings</Label>
                      <p className="font-semibold text-green-600">
                        ${(transaction.totalInterestSavings || 0).toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">Net Savings</Label>
                      <p className={`font-semibold ${calculateNetSavings(transaction) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        ${calculateNetSavings(transaction).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mt-3 pt-3 border-t text-sm">
                    <div>
                      <span className="text-gray-600">Refinancing Fees:</span>
                      <p className="font-semibold">${(transaction.refinancingFees || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Closing Costs:</span>
                      <p className="font-semibold">${(transaction.closingCosts || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Cash Out:</span>
                      <p className="font-semibold">${(transaction.cashOutAmount || 0).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Refinancing Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Refinancing Transaction</DialogTitle>
            <DialogDescription>
              Create a new loan refinancing request with updated terms
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="originalLoanId">Original Loan ID *</Label>
                <Input
                  id="originalLoanId"
                  value={formData.originalLoanId}
                  onChange={(e) => setFormData({ ...formData, originalLoanId: e.target.value })}
                  placeholder="Enter original loan ID"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newLoanAmount">New Loan Amount ($) *</Label>
                <Input
                  id="newLoanAmount"
                  type="number"
                  step="0.01"
                  value={formData.newLoanAmount}
                  onChange={(e) => setFormData({ ...formData, newLoanAmount: parseFloat(e.target.value) })}
                  placeholder="150000"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newRate">New Interest Rate (%) *</Label>
                <Input
                  id="newRate"
                  type="number"
                  step="0.01"
                  value={formData.newInterestRate}
                  onChange={(e) => setFormData({ ...formData, newInterestRate: parseFloat(e.target.value) })}
                  placeholder="4.5"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newPayment">New Monthly Payment ($) *</Label>
                <Input
                  id="newPayment"
                  type="number"
                  step="0.01"
                  value={formData.newMonthlyPayment}
                  onChange={(e) => setFormData({ ...formData, newMonthlyPayment: parseFloat(e.target.value) })}
                  placeholder="1100"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newTerm">New Loan Term (months) *</Label>
                <Input
                  id="newTerm"
                  type="number"
                  value={formData.newLoanTerm}
                  onChange={(e) => setFormData({ ...formData, newLoanTerm: parseInt(e.target.value) })}
                  placeholder="360"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="maturityDate">New Maturity Date *</Label>
                <Input
                  id="maturityDate"
                  type="date"
                  value={formData.newMaturityDate}
                  onChange={(e) => setFormData({ ...formData, newMaturityDate: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="refinancingFees">Refinancing Fees ($)</Label>
                <Input
                  id="refinancingFees"
                  type="number"
                  step="0.01"
                  value={formData.refinancingFees}
                  onChange={(e) => setFormData({ ...formData, refinancingFees: parseFloat(e.target.value) })}
                  placeholder="3000"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="closingCosts">Closing Costs ($)</Label>
                <Input
                  id="closingCosts"
                  type="number"
                  step="0.01"
                  value={formData.closingCosts}
                  onChange={(e) => setFormData({ ...formData, closingCosts: parseFloat(e.target.value) })}
                  placeholder="2500"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="cashOut">Cash Out Amount ($)</Label>
                <Input
                  id="cashOut"
                  type="number"
                  step="0.01"
                  value={formData.cashOutAmount}
                  onChange={(e) => setFormData({ ...formData, cashOutAmount: parseFloat(e.target.value) })}
                  placeholder="0"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="refinancingDate">Refinancing Date *</Label>
                <Input
                  id="refinancingDate"
                  type="date"
                  value={formData.refinancingDate}
                  onChange={(e) => setFormData({ ...formData, refinancingDate: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateRefinancing}
                disabled={createRefinancing.isPending}
              >
                {createRefinancing.isPending ? 'Creating...' : 'Create Refinancing'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
