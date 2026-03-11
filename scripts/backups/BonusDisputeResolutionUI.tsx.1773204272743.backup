import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle, Clock, FileText } from 'lucide-react';

export function BonusDisputeResolutionUI() {
  const [showDisputeForm, setShowDisputeForm] = useState(false);

  const pendingDisputes = [
    {
      disputeId: 'disp_001',
      approverId: 'user_003',
      approverName: 'Jane Doe',
      period: '2026-02',
      bonusAmount: 650,
      disputedAmount: 100,
      reason: 'Quality score calculation error',
      status: 'pending_review',
      submittedDate: '2026-03-01',
      dueDate: '2026-03-08',
      daysRemaining: 4,
    },
    {
      disputeId: 'disp_002',
      approverId: 'user_002',
      approverName: 'Mike Johnson',
      period: '2026-02',
      bonusAmount: 750,
      disputedAmount: 50,
      reason: 'Volume calculation discrepancy',
      status: 'pending_review',
      submittedDate: '2026-02-28',
      dueDate: '2026-03-07',
      daysRemaining: 3,
    },
  ];

  const disputeHistory = [
    {
      disputeId: 'disp_001',
      period: '2026-02',
      bonusAmount: 650,
      disputedAmount: 100,
      decision: 'approved',
      approvedAmount: 75,
      submittedDate: '2026-03-01',
      reviewedDate: '2026-03-05',
      status: 'resolved',
    },
    {
      disputeId: 'disp_002',
      period: '2026-01',
      bonusAmount: 800,
      disputedAmount: 50,
      decision: 'rejected',
      approvedAmount: 0,
      submittedDate: '2026-02-01',
      reviewedDate: '2026-02-05',
      status: 'resolved',
    },
  ];

  const disputeStats = {
    totalDisputes: 15,
    pending: 2,
    resolved: 13,
    approvalRate: 61.5,
    averageResolutionTime: 4.2,
    totalDisputedAmount: 850,
    totalApprovedAmount: 521,
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Bonus Dispute Resolution</h1>
        <Button onClick={() => setShowDisputeForm(!showDisputeForm)}>
          {showDisputeForm ? 'Cancel' : 'Submit Dispute'}
        </Button>
      </div>

      {showDisputeForm && (
        <Card className="border-2 border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle>Submit New Dispute</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Period</label>
                <input type="text" placeholder="2026-02" className="w-full mt-1 p-2 border rounded" />
              </div>
              <div>
                <label className="text-sm font-medium">Bonus Amount</label>
                <input type="number" placeholder="650" className="w-full mt-1 p-2 border rounded" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Disputed Amount</label>
              <input type="number" placeholder="100" className="w-full mt-1 p-2 border rounded" />
            </div>
            <div>
              <label className="text-sm font-medium">Reason</label>
              <select className="w-full mt-1 p-2 border rounded">
                <option>Quality score calculation error</option>
                <option>Volume calculation discrepancy</option>
                <option>Speed metric error</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Details</label>
              <textarea placeholder="Provide detailed explanation..." className="w-full mt-1 p-2 border rounded h-24" />
            </div>
            <div className="flex gap-2">
              <Button className="flex-1">Submit Dispute</Button>
              <Button variant="outline" className="flex-1" onClick={() => setShowDisputeForm(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="statistics">Statistics</TabsTrigger>
          <TabsTrigger value="guidelines">Guidelines</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4">
          {pendingDisputes.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-gray-600">No pending disputes</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingDisputes.map((dispute) => (
                <Card key={dispute.disputeId} className="border-l-4 border-l-orange-500">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Clock className="w-5 h-5 text-orange-500" />
                          {dispute.approverName} - {dispute.period}
                        </CardTitle>
                        <p className="text-sm text-gray-600 mt-1">{dispute.reason}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="bg-orange-50">
                          {dispute.daysRemaining} days left
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-3 bg-gray-50 rounded">
                        <p className="text-sm text-gray-600">Bonus Amount</p>
                        <p className="text-xl font-bold">${dispute.bonusAmount}</p>
                      </div>
                      <div className="p-3 bg-orange-50 rounded">
                        <p className="text-sm text-gray-600">Disputed Amount</p>
                        <p className="text-xl font-bold text-orange-600">${dispute.disputedAmount}</p>
                      </div>
                      <div className="p-3 bg-blue-50 rounded">
                        <p className="text-sm text-gray-600">Status</p>
                        <p className="text-xl font-bold text-blue-600">Under Review</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1">
                        <FileText className="w-4 h-4 mr-2" />
                        View Details
                      </Button>
                      <Button variant="outline" className="flex-1">
                        Add Evidence
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="space-y-4">
            {disputeHistory.map((dispute) => (
              <Card key={dispute.disputeId}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {dispute.decision === 'approved' ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-red-500" />
                        )}
                        {dispute.period} Dispute
                      </CardTitle>
                    </div>
                    <Badge variant={dispute.decision === 'approved' ? 'default' : 'destructive'}>
                      {dispute.decision}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-gray-600">Bonus Amount</p>
                      <p className="text-lg font-bold">${dispute.bonusAmount}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Disputed</p>
                      <p className="text-lg font-bold">${dispute.disputedAmount}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Approved</p>
                      <p className="text-lg font-bold text-green-600">${dispute.approvedAmount}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Resolution Time</p>
                      <p className="text-lg font-bold">4 days</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="statistics" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-gray-600">Total Disputes</p>
                <p className="text-3xl font-bold">{disputeStats.totalDisputes}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-gray-600">Pending</p>
                <p className="text-3xl font-bold text-orange-600">{disputeStats.pending}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-gray-600">Resolved</p>
                <p className="text-3xl font-bold text-green-600">{disputeStats.resolved}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-gray-600">Approval Rate</p>
                <p className="text-3xl font-bold">{disputeStats.approvalRate}%</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Financial Impact</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-orange-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Disputed</p>
                <p className="text-2xl font-bold text-orange-600">${disputeStats.totalDisputedAmount}</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Approved</p>
                <p className="text-2xl font-bold text-green-600">${disputeStats.totalApprovedAmount}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Average Resolution Time</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{disputeStats.averageResolutionTime} days</p>
              <p className="text-sm text-gray-600 mt-2">Average time from submission to resolution</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guidelines" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dispute Guidelines</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold mb-2">When to Submit a Dispute</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>You believe your bonus calculation contains an error</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>Your quality or speed metrics were incorrectly measured</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>You have evidence of system errors in calculation</span>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Dispute Process</h3>
                <ol className="space-y-2 text-sm">
                  <li className="flex gap-2">
                    <span className="text-blue-600">1.</span>
                    <span>Submit dispute with detailed explanation and supporting evidence</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">2.</span>
                    <span>Manager reviews dispute within 7 days</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">3.</span>
                    <span>Receive decision: Approved, Rejected, or Partial</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">4.</span>
                    <span>If rejected, you may appeal to admin</span>
                  </li>
                </ol>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Required Evidence</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>Screenshots or reports showing the discrepancy</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>Detailed explanation of the error</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-blue-600">•</span>
                    <span>Supporting documentation or audit trails</span>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
