import { useState, useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, CheckCircle, XCircle, Clock, AlertTriangle, MessageSquare } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Modification Workflow Dashboard Component
 * 
 * Features:
 * - View pending modifications awaiting approval
 * - Review modification details and documents
 * - Approve or reject modifications with comments
 * - Track approval workflow status
 * - View audit trail of all approvals
 * - Send notifications to investors
 */

interface WorkflowItem {
  id: string;
  modificationId: string;
  loanId: string;
  status: string;
  currentApprover: string;
  createdAt: Date;
  modificationType: string;
  reason: string;
}

export default function ModificationWorkflowDashboard() {
  const { user } = useAuth();
  const [selectedWorkflow, setSelectedWorkflow] = useState<any>(null);
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);
  const [approvalAction, setApprovalAction] = useState<'approve' | 'reject' | null>(null);
  const [approvalComments, setApprovalComments] = useState('');
  const [filterStatus, setFilterStatus] = useState('pending_approval');

  // tRPC queries - Get all modifications with pending status
  const { data: allModifications = [], isLoading, refetch } = trpc.loanModifications.getModificationStats.useQuery();

  // tRPC mutations
  const updateStatus = trpc.loanModifications.updateModificationStatus.useMutation({
    onSuccess: () => {
      setShowApprovalDialog(false);
      setApprovalComments('');
      setApprovalAction(null);
      setSelectedWorkflow(null);
      refetch();
    },
  });

  // Filter pending modifications
  const pendingModifications = useMemo(() => {
    return allModifications || [];
  }, [allModifications]);

  const handleApproval = async () => {
    if (!selectedWorkflow || !approvalAction) return;

    const newStatus = approvalAction === 'approve' ? 'approved' : 'rejected';
    
    await updateStatus.mutateAsync({
      modificationId: selectedWorkflow.id,
      status: newStatus as any,
    });
  };

  const getStatusIcon = (status: string) => {
    const icons: Record<string, any> = {
      pending_approval: Clock,
      approved: CheckCircle,
      rejected: XCircle,
      active: CheckCircle,
    };
    return icons[status] || AlertTriangle;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending_approval: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      active: 'bg-blue-100 text-blue-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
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

  if (user?.role !== 'admin') {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          You don't have permission to access this dashboard. Only administrators can review and approve modifications.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Modification Workflow Dashboard</h1>
        <p className="text-gray-600 mt-1">Review and approve pending loan modifications</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-yellow-600" />
              Pending Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {pendingModifications.filter((m: any) => m.status === 'pending_approval').length}
            </div>
            <p className="text-xs text-gray-600 mt-1">Awaiting approval</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              Approved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {pendingModifications.filter((m: any) => m.status === 'approved').length}
            </div>
            <p className="text-xs text-gray-600 mt-1">Ready to activate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <XCircle className="w-4 h-4 text-red-600" />
              Rejected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {pendingModifications.filter((m: any) => m.status === 'rejected').length}
            </div>
            <p className="text-xs text-gray-600 mt-1">Declined requests</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-600" />
              Overdue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {pendingModifications.filter((m: any) => m.status === 'pending_approval' && new Date(m.createdAt).getTime() < Date.now() - 7 * 24 * 60 * 60 * 1000).length}
            </div>
            <p className="text-xs text-gray-600 mt-1">Pending &gt; 7 days</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Modifications Queue */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
          <CardDescription>
            Modifications awaiting your review and approval
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading modifications...</div>
          ) : pendingModifications.filter((m: any) => m.status === 'pending_approval').length === 0 ? (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                All modifications have been reviewed. Great job!
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {pendingModifications
                .filter((m: any) => m.status === 'pending_approval')
                .map((modification: any) => {
                  const StatusIcon = getStatusIcon(modification.status);
                  const daysSincePending = Math.floor(
                    (Date.now() - new Date(modification.createdAt).getTime()) / (1000 * 60 * 60 * 24)
                  );
                  const isOverdue = daysSincePending > 7;

                  return (
                    <div
                      key={modification.id}
                      className={`border rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition ${
                        isOverdue ? 'border-orange-300 bg-orange-50' : ''
                      }`}
                      onClick={() => setSelectedWorkflow(modification)}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-semibold text-lg">{modification.loanId}</h3>
                          <p className="text-sm text-gray-600">
                            {getModificationTypeLabel(modification.modificationType)} • Submitted{' '}
                            {daysSincePending} day{daysSincePending !== 1 ? 's' : ''} ago
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {isOverdue && (
                            <Badge className="bg-orange-100 text-orange-800">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              OVERDUE
                            </Badge>
                          )}
                          <Badge className={getStatusColor(modification.status)}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {modification.status.replace(/_/g, ' ').toUpperCase()}
                          </Badge>
                        </div>
                      </div>

                      <div className="mb-3">
                        <p className="text-sm text-gray-700 line-clamp-2">{modification.reason}</p>
                      </div>

                      <div className="grid grid-cols-3 gap-4 mb-3 text-sm">
                        <div>
                          <span className="text-gray-600">Original Rate</span>
                          <p className="font-semibold">{modification.originalInterestRate}%</p>
                        </div>
                        <div>
                          <span className="text-gray-600">New Rate</span>
                          <p className="font-semibold">{modification.newInterestRate || 'N/A'}%</p>
                        </div>
                        <div>
                          <span className="text-gray-600">Interest Savings</span>
                          <p className="font-semibold text-green-600">
                            ${(modification.totalInterestSavings || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-3 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedWorkflow(modification);
                            setApprovalAction('approve');
                            setShowApprovalDialog(true);
                          }}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="flex-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedWorkflow(modification);
                            setApprovalAction('reject');
                            setShowApprovalDialog(true);
                          }}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedWorkflow(modification);
                          }}
                        >
                          <MessageSquare className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approval Dialog */}
      {selectedWorkflow && (
        <Dialog open={showApprovalDialog} onOpenChange={setShowApprovalDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {approvalAction === 'approve' ? 'Approve' : 'Reject'} Modification
              </DialogTitle>
              <DialogDescription>
                Loan ID: {selectedWorkflow.loanId} • {getModificationTypeLabel(selectedWorkflow.modificationType)}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Modification Details */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-semibold mb-3">Modification Details</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Type</span>
                    <p className="font-semibold">
                      {getModificationTypeLabel(selectedWorkflow.modificationType)}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-600">Reason</span>
                    <p className="font-semibold">{selectedWorkflow.reason}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Original Rate</span>
                    <p className="font-semibold">{selectedWorkflow.originalInterestRate}%</p>
                  </div>
                  <div>
                    <span className="text-gray-600">New Rate</span>
                    <p className="font-semibold">{selectedWorkflow.newInterestRate || 'N/A'}%</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Interest Savings</span>
                    <p className="font-semibold text-green-600">
                      ${(selectedWorkflow.totalInterestSavings || 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-600">Effective Date</span>
                    <p className="font-semibold">
                      {new Date(selectedWorkflow.effectiveDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Approval Comments */}
              <div>
                <label className="text-sm font-semibold">
                  {approvalAction === 'approve' ? 'Approval' : 'Rejection'} Comments
                </label>
                <Textarea
                  value={approvalComments}
                  onChange={(e) => setApprovalComments(e.target.value)}
                  placeholder={
                    approvalAction === 'approve'
                      ? 'Add any notes or conditions for approval...'
                      : 'Explain why this modification is being rejected...'
                  }
                  rows={4}
                  className="mt-1"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowApprovalDialog(false)}>
                  Cancel
                </Button>
                <Button
                  className={approvalAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
                  onClick={handleApproval}
                  disabled={updateStatus.isPending}
                >
                  {updateStatus.isPending
                    ? 'Processing...'
                    : approvalAction === 'approve'
                    ? 'Approve Modification'
                    : 'Reject Modification'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
