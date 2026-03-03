import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Clock, CheckCircle, TrendingUp, AlertCircle, Zap } from 'lucide-react';

/**
 * Approval Workflow Dashboard
 * 
 * Displays:
 * - Pending modifications with SLA status
 * - Approval rules and automation
 * - Escalation tracking
 * - Performance metrics
 */

interface WorkflowItem {
  id: string;
  modificationId: string;
  loanId: string;
  borrowerName: string;
  modificationType: string;
  status: string;
  slaStatus: 'on_track' | 'due_soon' | 'overdue';
  daysRemaining: number;
  slaDueDate: string;
  escalationLevel: string;
}

interface ApprovalRule {
  id: string;
  ruleName: string;
  modificationType: string;
  autoApprove: boolean;
  slaDays: number;
}

export default function ApprovalWorkflowDashboard() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([
    {
      id: 'wf_001',
      modificationId: 'mod_001',
      loanId: 'loan_001',
      borrowerName: 'John Smith',
      modificationType: 'rate_change',
      status: 'pending_review',
      slaStatus: 'on_track',
      daysRemaining: 2,
      slaDueDate: '2026-03-05',
      escalationLevel: 'none',
    },
    {
      id: 'wf_002',
      modificationId: 'mod_002',
      loanId: 'loan_002',
      borrowerName: 'Jane Doe',
      modificationType: 'refinance',
      status: 'pending_review',
      slaStatus: 'due_soon',
      daysRemaining: 0,
      slaDueDate: '2026-03-03',
      escalationLevel: 'manager',
    },
    {
      id: 'wf_003',
      modificationId: 'mod_003',
      loanId: 'loan_003',
      borrowerName: 'Robert Johnson',
      modificationType: 'term_extension',
      status: 'escalated',
      slaStatus: 'overdue',
      daysRemaining: -3,
      slaDueDate: '2026-02-28',
      escalationLevel: 'director',
    },
  ]);

  const [approvalRules, setApprovalRules] = useState<ApprovalRule[]>([
    {
      id: 'rule_001',
      ruleName: 'Auto-approve small rate changes',
      modificationType: 'rate_change',
      autoApprove: true,
      slaDays: 1,
    },
    {
      id: 'rule_002',
      ruleName: 'Manual review for refinancing',
      modificationType: 'refinance',
      autoApprove: false,
      slaDays: 3,
    },
    {
      id: 'rule_003',
      ruleName: 'Auto-approve forbearance requests',
      modificationType: 'forbearance',
      autoApprove: true,
      slaDays: 2,
    },
  ]);

  const metrics = {
    totalProcessed: 156,
    autoApprovedCount: 98,
    manualApprovedCount: 45,
    rejectedCount: 8,
    escalatedCount: 5,
    avgProcessingDays: 2.3,
    autoApprovalRate: 62.8,
  };

  const slaMetrics = {
    total: workflows.length,
    onTrack: workflows.filter((w) => w.slaStatus === 'on_track').length,
    dueSoon: workflows.filter((w) => w.slaStatus === 'due_soon').length,
    overdue: workflows.filter((w) => w.slaStatus === 'overdue').length,
    complianceRate: 85.5,
  };

  const getSLABadge = (status: string) => {
    switch (status) {
      case 'on_track':
        return <Badge className="bg-green-100 text-green-800">On Track</Badge>;
      case 'due_soon':
        return <Badge className="bg-orange-100 text-orange-800">Due Soon</Badge>;
      case 'overdue':
        return <Badge className="bg-red-100 text-red-800">Overdue</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_review':
        return <Badge className="bg-blue-100 text-blue-800">Pending Review</Badge>;
      case 'auto_approved':
        return <Badge className="bg-green-100 text-green-800">Auto-Approved</Badge>;
      case 'escalated':
        return <Badge className="bg-red-100 text-red-800">Escalated</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Approval Workflow Dashboard</h1>
        <p className="text-gray-600 mt-1">
          Manage modification approvals, track SLAs, and monitor workflow automation
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-600" />
              Auto-Approval Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{metrics.autoApprovalRate}%</div>
            <p className="text-xs text-gray-600 mt-1">{metrics.autoApprovedCount} auto-approved</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              Avg Processing Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{metrics.avgProcessingDays}</div>
            <p className="text-xs text-gray-600 mt-1">days to approval</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              SLA Compliance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{slaMetrics.complianceRate}%</div>
            <p className="text-xs text-gray-600 mt-1">{slaMetrics.onTrack} on track</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Escalated
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{slaMetrics.overdue}</div>
            <p className="text-xs text-gray-600 mt-1">overdue modifications</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="workflows" className="w-full">
        <TabsList>
          <TabsTrigger value="workflows">Pending Workflows</TabsTrigger>
          <TabsTrigger value="rules">Approval Rules</TabsTrigger>
          <TabsTrigger value="metrics">Performance Metrics</TabsTrigger>
        </TabsList>

        {/* Workflows Tab */}
        <TabsContent value="workflows" className="space-y-4">
          {/* SLA Summary */}
          <Card>
            <CardHeader>
              <CardTitle>SLA Status Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <div className="text-sm text-green-900 font-semibold mb-1">On Track</div>
                  <div className="text-2xl font-bold text-green-600">{slaMetrics.onTrack}</div>
                </div>

                <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                  <div className="text-sm text-orange-900 font-semibold mb-1">Due Soon</div>
                  <div className="text-2xl font-bold text-orange-600">{slaMetrics.dueSoon}</div>
                </div>

                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <div className="text-sm text-red-900 font-semibold mb-1">Overdue</div>
                  <div className="text-2xl font-bold text-red-600">{slaMetrics.overdue}</div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-blue-900 font-semibold mb-1">Total</div>
                  <div className="text-2xl font-bold text-blue-600">{slaMetrics.total}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Workflows List */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Modifications</CardTitle>
              <CardDescription>Modifications awaiting approval or action</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {workflows.map((workflow) => (
                  <div
                    key={workflow.id}
                    className={`border rounded-lg p-4 ${
                      workflow.slaStatus === 'overdue'
                        ? 'bg-red-50 border-red-200'
                        : workflow.slaStatus === 'due_soon'
                        ? 'bg-orange-50 border-orange-200'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="font-semibold text-gray-900">{workflow.borrowerName}</div>
                        <div className="text-sm text-gray-600 mt-1">
                          {workflow.modificationType.replace(/_/g, ' ').toUpperCase()} • Loan {workflow.loanId}
                        </div>
                        <div className="flex gap-2 mt-2">
                          {getStatusBadge(workflow.status)}
                          {getSLABadge(workflow.slaStatus)}
                          {workflow.escalationLevel !== 'none' && (
                            <Badge className="bg-purple-100 text-purple-800">
                              Escalated to {workflow.escalationLevel}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-semibold text-gray-900">
                          {workflow.daysRemaining > 0
                            ? `${workflow.daysRemaining} days left`
                            : `${Math.abs(workflow.daysRemaining)} days overdue`}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">Due: {workflow.slaDueDate}</div>
                        <Button size="sm" variant="outline" className="mt-2">
                          Review
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rules Tab */}
        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Approval Rules</CardTitle>
              <CardDescription>Automated rules for modification approval</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {approvalRules.map((rule) => (
                  <div key={rule.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-semibold text-gray-900">{rule.ruleName}</div>
                        <div className="text-sm text-gray-600 mt-1">
                          Type: {rule.modificationType.replace(/_/g, ' ').toUpperCase()}
                        </div>
                        <div className="text-sm text-gray-600">
                          SLA: {rule.slaDays} day{rule.slaDays > 1 ? 's' : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {rule.autoApprove ? (
                          <Badge className="bg-green-100 text-green-800">
                            <Zap className="w-3 h-3 mr-1" />
                            Auto-Approve
                          </Badge>
                        ) : (
                          <Badge variant="outline">Manual Review</Badge>
                        )}
                        <Button size="sm" variant="ghost">
                          Edit
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Button className="mt-4 w-full">Add New Rule</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Workflow Performance Metrics</CardTitle>
              <CardDescription>Overall approval workflow statistics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-4">Total Processed: {metrics.totalProcessed}</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">Auto-Approved</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-green-600 h-2 rounded-full"
                            style={{ width: `${(metrics.autoApprovedCount / metrics.totalProcessed) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold">{metrics.autoApprovedCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">Manual Approved</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{ width: `${(metrics.manualApprovedCount / metrics.totalProcessed) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold">{metrics.manualApprovedCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">Rejected</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-red-600 h-2 rounded-full"
                            style={{ width: `${(metrics.rejectedCount / metrics.totalProcessed) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold">{metrics.rejectedCount}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-4">Key Performance Indicators</h3>
                  <div className="space-y-3">
                    <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                      <div className="text-xs text-blue-600 font-semibold">Average Processing Time</div>
                      <div className="text-2xl font-bold text-blue-900 mt-1">{metrics.avgProcessingDays} days</div>
                    </div>

                    <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                      <div className="text-xs text-green-600 font-semibold">Auto-Approval Rate</div>
                      <div className="text-2xl font-bold text-green-900 mt-1">{metrics.autoApprovalRate}%</div>
                    </div>

                    <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
                      <div className="text-xs text-purple-600 font-semibold">Escalated Cases</div>
                      <div className="text-2xl font-bold text-purple-900 mt-1">{metrics.escalatedCount}</div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Information Alert */}
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Approval rules are automatically applied to new modifications. Overdue modifications are automatically escalated according to your escalation policy.
        </AlertDescription>
      </Alert>
    </div>
  );
}
