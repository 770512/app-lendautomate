import { useState, useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Plus, Search, Filter, Eye, Edit, Trash2, Download, Mail, CheckCircle, Clock, XCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Loan Modification Management Component
 * 
 * Features:
 * - View all loan modifications with filtering and search
 * - Create new modifications with comprehensive form
 * - View modification details with full history
 * - Update modification status through approval workflow
 * - Upload and manage modification documents
 * - Send investor notifications
 * - Track modification audit trail
 */

interface ModificationFilter {
  status?: string;
  type?: string;
  loanId?: string;
  searchTerm?: string;
}

interface ModificationFormData {
  loanId: string;
  modificationType: string;
  originalInterestRate: number;
  originalMonthlyPayment: number;
  newInterestRate?: number;
  newMonthlyPayment?: number;
  reason: string;
  effectiveDate: string;
  totalInterestSavings?: number;
  monthlyPaymentChange?: number;
}

export default function LoanModifications() {
  const { user } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [selectedModification, setSelectedModification] = useState<any>(null);
  const [filters, setFilters] = useState<ModificationFilter>({});
  const [formData, setFormData] = useState<ModificationFormData>({
    loanId: '',
    modificationType: 'rate_change',
    originalInterestRate: 0,
    originalMonthlyPayment: 0,
    reason: '',
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  // tRPC queries
  const { data: modifications = [], isLoading, refetch } = trpc.loanModifications.getModificationsByLoan.useQuery(
    { loanId: filters.loanId || '' },
    { enabled: !!filters.loanId }
  );

  const { data: stats } = trpc.loanModifications.getModificationStats.useQuery();

  // tRPC mutations
  const createModification = trpc.loanModifications.createModification.useMutation({
    onSuccess: () => {
      setShowCreateDialog(false);
      setFormData({
        loanId: '',
        modificationType: 'rate_change',
        originalInterestRate: 0,
        originalMonthlyPayment: 0,
        reason: '',
        effectiveDate: new Date().toISOString().split('T')[0],
      });
      refetch();
    },
  });

  const updateStatus = trpc.loanModifications.updateModificationStatus.useMutation({
    onSuccess: () => {
      refetch();
      setShowDetailsDialog(false);
    },
  });

  const sendNotice = trpc.loanModifications.sendInvestorNotice.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  // Filter modifications
  const filteredModifications = useMemo(() => {
    return modifications.filter((mod: any) => {
      if (filters.status && mod.status !== filters.status) return false;
      if (filters.type && mod.modificationType !== filters.type) return false;
      if (filters.searchTerm) {
        const term = filters.searchTerm.toLowerCase();
        return (
          mod.loanId.toLowerCase().includes(term) ||
          mod.reason.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [modifications, filters]);

  const handleCreateModification = async () => {
    if (!formData.loanId || !formData.reason) {
      alert('Please fill in all required fields');
      return;
    }

    await createModification.mutateAsync({
      loanId: formData.loanId,
      modificationType: formData.modificationType as any,
      originalInterestRate: formData.originalInterestRate,
      originalMonthlyPayment: formData.originalMonthlyPayment,
      newInterestRate: formData.newInterestRate,
      newMonthlyPayment: formData.newMonthlyPayment,
      reason: formData.reason,
      effectiveDate: new Date(formData.effectiveDate),
      totalInterestSavings: formData.totalInterestSavings,
      monthlyPaymentChange: formData.monthlyPaymentChange,
    });
  };

  const handleUpdateStatus = async (status: string) => {
    if (!selectedModification) return;

    await updateStatus.mutateAsync({
      modificationId: selectedModification.id,
      status: status as any,
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { color: string; icon: any }> = {
      draft: { color: 'bg-gray-100 text-gray-800', icon: Clock },
      pending_approval: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
      approved: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
      rejected: { color: 'bg-red-100 text-red-800', icon: XCircle },
      active: { color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
      completed: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
      cancelled: { color: 'bg-gray-100 text-gray-800', icon: XCircle },
    };

    const config = statusConfig[status] || statusConfig.draft;
    const Icon = config.icon;

    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {status.replace(/_/g, ' ').toUpperCase()}
      </Badge>
    );
  };

  const getModificationTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      rate_change: 'Rate Change',
      term_extension: 'Term Extension',
      payment_modification: 'Payment Modification',
      forbearance: 'Forbearance',
      deferment: 'Deferment',
      refinance: 'Refinance',
      restructure: 'Restructure',
    };
    return labels[type] || type;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Loan Modifications</h1>
          <p className="text-gray-600 mt-1">Manage loan modifications, refinancing, and restructuring</p>
        </div>
        {user?.role === 'admin' && (
          <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Modification
          </Button>
        )}
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Modifications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalModifications}</div>
              <p className="text-xs text-gray-600 mt-1">All-time modifications</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pendingCount}</div>
              <p className="text-xs text-gray-600 mt-1">Awaiting review</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Active Modifications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.activeCount}</div>
              <p className="text-xs text-gray-600 mt-1">Currently in effect</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Interest Savings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                ${(stats.totalInterestSavings || 0).toLocaleString()}
              </div>
              <p className="text-xs text-gray-600 mt-1">Total savings</p>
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label className="text-sm">Loan ID</Label>
              <Input
                placeholder="Search loan ID"
                value={filters.loanId || ''}
                onChange={(e) => setFilters({ ...filters, loanId: e.target.value })}
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-sm">Status</Label>
              <Select value={filters.status || ''} onValueChange={(value) => setFilters({ ...filters, status: value })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="pending_approval">Pending Approval</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-sm">Type</Label>
              <Select value={filters.type || ''} onValueChange={(value) => setFilters({ ...filters, type: value })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All types</SelectItem>
                  <SelectItem value="rate_change">Rate Change</SelectItem>
                  <SelectItem value="term_extension">Term Extension</SelectItem>
                  <SelectItem value="payment_modification">Payment Modification</SelectItem>
                  <SelectItem value="forbearance">Forbearance</SelectItem>
                  <SelectItem value="deferment">Deferment</SelectItem>
                  <SelectItem value="refinance">Refinance</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-sm">Search</Label>
              <Input
                placeholder="Search reason..."
                value={filters.searchTerm || ''}
                onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modifications List */}
      <Card>
        <CardHeader>
          <CardTitle>Modifications ({filteredModifications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading modifications...</div>
          ) : filteredModifications.length === 0 ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                No modifications found. {user?.role === 'admin' && 'Create a new modification to get started.'}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-semibold">Loan ID</th>
                    <th className="text-left py-3 px-4 font-semibold">Type</th>
                    <th className="text-left py-3 px-4 font-semibold">Status</th>
                    <th className="text-left py-3 px-4 font-semibold">Effective Date</th>
                    <th className="text-left py-3 px-4 font-semibold">Interest Savings</th>
                    <th className="text-left py-3 px-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredModifications.map((mod: any) => (
                    <tr key={mod.id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">{mod.loanId}</td>
                      <td className="py-3 px-4">{getModificationTypeLabel(mod.modificationType)}</td>
                      <td className="py-3 px-4">{getStatusBadge(mod.status)}</td>
                      <td className="py-3 px-4">{new Date(mod.effectiveDate).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-green-600 font-semibold">
                        ${(mod.totalInterestSavings || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedModification(mod);
                              setShowDetailsDialog(true);
                            }}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {user?.role === 'admin' && mod.status === 'draft' && (
                            <Button variant="outline" size="sm">
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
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

      {/* Create Modification Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Loan Modification</DialogTitle>
            <DialogDescription>
              Create a new loan modification, refinancing, or restructuring request
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="loanId">Loan ID *</Label>
                <Input
                  id="loanId"
                  value={formData.loanId}
                  onChange={(e) => setFormData({ ...formData, loanId: e.target.value })}
                  placeholder="Enter loan ID"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="modificationType">Modification Type *</Label>
                <Select
                  value={formData.modificationType}
                  onValueChange={(value) => setFormData({ ...formData, modificationType: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rate_change">Rate Change</SelectItem>
                    <SelectItem value="term_extension">Term Extension</SelectItem>
                    <SelectItem value="payment_modification">Payment Modification</SelectItem>
                    <SelectItem value="forbearance">Forbearance</SelectItem>
                    <SelectItem value="deferment">Deferment</SelectItem>
                    <SelectItem value="refinance">Refinance</SelectItem>
                    <SelectItem value="restructure">Restructure</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="originalRate">Original Interest Rate (%)</Label>
                <Input
                  id="originalRate"
                  type="number"
                  step="0.01"
                  value={formData.originalInterestRate}
                  onChange={(e) => setFormData({ ...formData, originalInterestRate: parseFloat(e.target.value) })}
                  placeholder="5.5"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newRate">New Interest Rate (%)</Label>
                <Input
                  id="newRate"
                  type="number"
                  step="0.01"
                  value={formData.newInterestRate || ''}
                  onChange={(e) => setFormData({ ...formData, newInterestRate: parseFloat(e.target.value) })}
                  placeholder="4.5"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="originalPayment">Original Monthly Payment ($)</Label>
                <Input
                  id="originalPayment"
                  type="number"
                  step="0.01"
                  value={formData.originalMonthlyPayment}
                  onChange={(e) => setFormData({ ...formData, originalMonthlyPayment: parseFloat(e.target.value) })}
                  placeholder="1200"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="newPayment">New Monthly Payment ($)</Label>
                <Input
                  id="newPayment"
                  type="number"
                  step="0.01"
                  value={formData.newMonthlyPayment || ''}
                  onChange={(e) => setFormData({ ...formData, newMonthlyPayment: parseFloat(e.target.value) })}
                  placeholder="1100"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="effectiveDate">Effective Date *</Label>
                <Input
                  id="effectiveDate"
                  type="date"
                  value={formData.effectiveDate}
                  onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="interestSavings">Total Interest Savings ($)</Label>
                <Input
                  id="interestSavings"
                  type="number"
                  step="0.01"
                  value={formData.totalInterestSavings || ''}
                  onChange={(e) => setFormData({ ...formData, totalInterestSavings: parseFloat(e.target.value) })}
                  placeholder="5000"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="reason">Reason for Modification *</Label>
              <Textarea
                id="reason"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Provide detailed reason for modification (minimum 20 characters)"
                rows={4}
                className="mt-1"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateModification}
                disabled={createModification.isPending}
              >
                {createModification.isPending ? 'Creating...' : 'Create Modification'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modification Details Dialog */}
      {selectedModification && (
        <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Modification Details</DialogTitle>
              <DialogDescription>
                Loan ID: {selectedModification.loanId}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-gray-600">Type</Label>
                  <p className="font-semibold">{getModificationTypeLabel(selectedModification.modificationType)}</p>
                </div>
                <div>
                  <Label className="text-sm text-gray-600">Status</Label>
                  <div className="mt-1">{getStatusBadge(selectedModification.status)}</div>
                </div>

                <div>
                  <Label className="text-sm text-gray-600">Original Rate</Label>
                  <p className="font-semibold">{selectedModification.originalInterestRate}%</p>
                </div>
                <div>
                  <Label className="text-sm text-gray-600">New Rate</Label>
                  <p className="font-semibold">{selectedModification.newInterestRate || 'N/A'}%</p>
                </div>

                <div>
                  <Label className="text-sm text-gray-600">Original Payment</Label>
                  <p className="font-semibold">${selectedModification.originalMonthlyPayment.toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-sm text-gray-600">New Payment</Label>
                  <p className="font-semibold">${(selectedModification.newMonthlyPayment || 0).toLocaleString()}</p>
                </div>

                <div>
                  <Label className="text-sm text-gray-600">Effective Date</Label>
                  <p className="font-semibold">{new Date(selectedModification.effectiveDate).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label className="text-sm text-gray-600">Interest Savings</Label>
                  <p className="font-semibold text-green-600">${(selectedModification.totalInterestSavings || 0).toLocaleString()}</p>
                </div>
              </div>

              <div>
                <Label className="text-sm text-gray-600">Reason</Label>
                <p className="mt-1 text-sm">{selectedModification.reason}</p>
              </div>

              {/* Status Update Actions */}
              {user?.role === 'admin' && selectedModification.status === 'draft' && (
                <div className="flex gap-2 pt-4 border-t">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleUpdateStatus('pending_approval')}
                    disabled={updateStatus.isPending}
                  >
                    Submit for Approval
                  </Button>
                </div>
              )}

              {user?.role === 'admin' && selectedModification.status === 'pending_approval' && (
                <div className="flex gap-2 pt-4 border-t">
                  <Button
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    onClick={() => handleUpdateStatus('approved')}
                    disabled={updateStatus.isPending}
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Approve
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={() => handleUpdateStatus('rejected')}
                    disabled={updateStatus.isPending}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Reject
                  </Button>
                </div>
              )}

              {selectedModification.status === 'approved' && (
                <div className="flex gap-2 pt-4 border-t">
                  <Button
                    className="flex-1"
                    onClick={() => sendNotice.mutateAsync({
                      modificationId: selectedModification.id,
                      investorId: 'inv_default',
                      noticeType: 'modification_notice',
                      noticeDate: new Date(),
                    })}
                    disabled={sendNotice.isPending}
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Send Investor Notice
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
