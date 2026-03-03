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
import { AlertCircle, Plus, Calendar, DollarSign, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Restructuring Plans Component
 * 
 * Features:
 * - View all restructuring plans (forbearance, deferment, payment plans)
 * - Create new restructuring plans with flexible terms
 * - Track payment schedule and status
 * - Add individual payments to plans
 * - View payment history and performance
 * - Manage restructuring documents
 */

interface RestructuringFormData {
  loanId: string;
  planType: string;
  startDate: string;
  endDate: string;
  deferredAmount: number;
  monthlyPaymentAmount: number;
  numberOfPayments: number;
  balloonPaymentAmount: number;
  reason: string;
}

export default function RestructuringPlans() {
  const { user } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [formData, setFormData] = useState<RestructuringFormData>({
    loanId: '',
    planType: 'forbearance',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    deferredAmount: 0,
    monthlyPaymentAmount: 0,
    numberOfPayments: 0,
    balloonPaymentAmount: 0,
    reason: '',
  });

  // tRPC queries
  const { data: plans = [], isLoading, refetch } = trpc.loanModifications.getRestructuringPlans.useQuery();
  const { data: payments = [] } = selectedPlan ? trpc.loanModifications.getRestructuringPayments.useQuery({ planId: selectedPlan.id }) : { data: [] };

  // tRPC mutations
  const createPlan = trpc.loanModifications.createRestructuringPlan.useMutation({
    onSuccess: () => {
      setShowCreateDialog(false);
      setFormData({
        loanId: '',
        planType: 'forbearance',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        deferredAmount: 0,
        monthlyPaymentAmount: 0,
        numberOfPayments: 0,
        balloonPaymentAmount: 0,
        reason: '',
      });
      refetch();
    },
  });

  const addPayment = trpc.loanModifications.addRestructuringPayment.useMutation({
    onSuccess: () => {
      setShowPaymentDialog(false);
      setNewPaymentAmount('');
      setPaymentDate(new Date().toISOString().split('T')[0]);
      refetch();
    },
  });

  // Filter plans
  const filteredPlans = useMemo(() => {
    return plans.filter((plan: any) => {
      if (statusFilter && plan.status !== statusFilter) return false;
      if (typeFilter && plan.planType !== typeFilter) return false;
      return true;
    });
  }, [plans, statusFilter, typeFilter]);

  const handleCreatePlan = async () => {
    if (!formData.loanId || !formData.endDate) {
      alert('Please fill in all required fields');
      return;
    }

    await createPlan.mutateAsync({
      loanId: formData.loanId,
      planType: formData.planType as any,
      startDate: new Date(formData.startDate),
      endDate: new Date(formData.endDate),
      deferredAmount: formData.deferredAmount,
      monthlyPaymentAmount: formData.monthlyPaymentAmount,
      numberOfPayments: formData.numberOfPayments,
      balloonPaymentAmount: formData.balloonPaymentAmount,
      reason: formData.reason,
    });
  };

  const handleAddPayment = async () => {
    if (!selectedPlan || !newPaymentAmount) {
      alert('Please enter payment amount');
      return;
    }

    await addPayment.mutateAsync({
      planId: selectedPlan.id,
      paymentAmount: parseFloat(newPaymentAmount),
      paymentDate: new Date(paymentDate),
      paymentType: 'regular',
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { color: string; icon: any }> = {
      active: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
      completed: { color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
      pending: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
      cancelled: { color: 'bg-gray-100 text-gray-800', icon: AlertTriangle },
    };

    const config = statusConfig[status] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {status.toUpperCase()}
      </Badge>
    );
  };

  const getPlanTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      forbearance: 'Forbearance',
      deferment: 'Deferment',
      payment_plan: 'Payment Plan',
      loan_modification: 'Loan Modification',
    };
    return labels[type] || type;
  };

  const calculatePaymentProgress = (plan: any) => {
    if (!payments || payments.length === 0) return 0;
    return Math.round((payments.length / plan.numberOfPayments) * 100);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Restructuring Plans</h1>
          <p className="text-gray-600 mt-1">Manage forbearance, deferment, and payment plans</p>
        </div>
        {user?.role === 'admin' && (
          <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Plan
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-sm">Plan Type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All types</SelectItem>
                  <SelectItem value="forbearance">Forbearance</SelectItem>
                  <SelectItem value="deferment">Deferment</SelectItem>
                  <SelectItem value="payment_plan">Payment Plan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-sm">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Restructuring Plans List */}
      <Card>
        <CardHeader>
          <CardTitle>Plans ({filteredPlans.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading plans...</div>
          ) : filteredPlans.length === 0 ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                No restructuring plans found. {user?.role === 'admin' && 'Create a new plan to get started.'}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {filteredPlans.map((plan: any) => (
                <div
                  key={plan.id}
                  className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => setSelectedPlan(plan)}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">{plan.loanId}</h3>
                      <p className="text-sm text-gray-600">
                        {getPlanTypeLabel(plan.planType)} • {new Date(plan.startDate).toLocaleDateString()} to{' '}
                        {new Date(plan.endDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div>{getStatusBadge(plan.status)}</div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <Label className="text-xs text-gray-600">Deferred Amount</Label>
                      <p className="font-semibold">${plan.deferredAmount.toLocaleString()}</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">Monthly Payment</Label>
                      <p className="font-semibold">${plan.monthlyPaymentAmount.toLocaleString()}</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">Total Payments</Label>
                      <p className="font-semibold">{plan.numberOfPayments}</p>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600">Balloon Payment</Label>
                      <p className="font-semibold">${(plan.balloonPaymentAmount || 0).toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Payment Progress */}
                  <div className="mb-3">
                    <div className="flex justify-between items-center mb-1">
                      <Label className="text-xs text-gray-600">Payment Progress</Label>
                      <span className="text-xs font-semibold">{calculatePaymentProgress(plan)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{ width: `${calculatePaymentProgress(plan)}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlan(plan);
                        setShowPaymentDialog(true);
                      }}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Payment
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlan(plan);
                      }}
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Plan Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Restructuring Plan</DialogTitle>
            <DialogDescription>
              Create a new forbearance, deferment, or payment plan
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
                <Label htmlFor="planType">Plan Type *</Label>
                <Select
                  value={formData.planType}
                  onValueChange={(value) => setFormData({ ...formData, planType: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="forbearance">Forbearance</SelectItem>
                    <SelectItem value="deferment">Deferment</SelectItem>
                    <SelectItem value="payment_plan">Payment Plan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="endDate">End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="deferredAmount">Deferred Amount ($)</Label>
                <Input
                  id="deferredAmount"
                  type="number"
                  step="0.01"
                  value={formData.deferredAmount}
                  onChange={(e) => setFormData({ ...formData, deferredAmount: parseFloat(e.target.value) })}
                  placeholder="5000"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="monthlyPayment">Monthly Payment Amount ($)</Label>
                <Input
                  id="monthlyPayment"
                  type="number"
                  step="0.01"
                  value={formData.monthlyPaymentAmount}
                  onChange={(e) => setFormData({ ...formData, monthlyPaymentAmount: parseFloat(e.target.value) })}
                  placeholder="1200"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="numberOfPayments">Number of Payments *</Label>
                <Input
                  id="numberOfPayments"
                  type="number"
                  value={formData.numberOfPayments}
                  onChange={(e) => setFormData({ ...formData, numberOfPayments: parseInt(e.target.value) })}
                  placeholder="12"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="balloonPayment">Balloon Payment Amount ($)</Label>
                <Input
                  id="balloonPayment"
                  type="number"
                  step="0.01"
                  value={formData.balloonPaymentAmount}
                  onChange={(e) => setFormData({ ...formData, balloonPaymentAmount: parseFloat(e.target.value) })}
                  placeholder="0"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="reason">Reason for Restructuring *</Label>
              <Textarea
                id="reason"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Provide detailed reason for restructuring"
                rows={3}
                className="mt-1"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreatePlan}
                disabled={createPlan.isPending}
              >
                {createPlan.isPending ? 'Creating...' : 'Create Plan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      {selectedPlan && (
        <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add Payment</DialogTitle>
              <DialogDescription>
                Add a payment to the restructuring plan for {selectedPlan.loanId}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="paymentAmount">Payment Amount ($) *</Label>
                <Input
                  id="paymentAmount"
                  type="number"
                  step="0.01"
                  value={newPaymentAmount}
                  onChange={(e) => setNewPaymentAmount(e.target.value)}
                  placeholder={selectedPlan.monthlyPaymentAmount.toString()}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="paymentDateInput">Payment Date *</Label>
                <Input
                  id="paymentDateInput"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowPaymentDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleAddPayment}
                  disabled={addPayment.isPending}
                >
                  {addPayment.isPending ? 'Adding...' : 'Add Payment'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
