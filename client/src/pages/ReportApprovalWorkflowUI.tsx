'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CheckCircle,
  AlertCircle,
  Clock,
  User,
  FileCheck,
  Send,
  X,
  Edit,
  Eye,
  Download,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ReportApprovalWorkflowUI() {
  const helpTemplate = useHelpTemplate('reports');
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedApproval, setSelectedApproval] = useState('apr_001');
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Report Approval Workflow</h1>
          <p className="text-gray-600">Review and approve reports before regulatory distribution</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Pending Review', value: '12', icon: '⏳', color: 'bg-yellow-100' },
            { label: 'Approved', value: '156', icon: '✅', color: 'bg-green-100' },
            { label: 'Rejected', value: '8', icon: '❌', color: 'bg-red-100' },
            { label: 'Avg Time', value: '2.3d', icon: '📊', color: 'bg-blue-100' },
          ].map((stat, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className={`${stat.color} p-3 rounded-lg mb-3 w-fit text-2xl`}>{stat.icon}</div>
                <p className="text-sm text-gray-600">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">Pending (12)</TabsTrigger>
            <TabsTrigger value="approved">Approved (156)</TabsTrigger>
            <TabsTrigger value="rejected">Rejected (8)</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Pending Tab */}
          <TabsContent value="pending" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Pending List */}
              <div className="lg:col-span-1">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Pending Approvals</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      {
                        id: 'apr_001',
                        type: 'Regulatory',
                        priority: 'high',
                        daysLeft: 2,
                      },
                      {
                        id: 'apr_002',
                        type: 'Executive',
                        priority: 'medium',
                        daysLeft: 7,
                      },
                      {
                        id: 'apr_003',
                        type: 'Violations',
                        priority: 'high',
                        daysLeft: 1,
                      },
                    ].map((approval) => (
                      <button
                        key={approval.id}
                        onClick={() => setSelectedApproval(approval.id)}
                        className={`w-full p-3 border rounded-lg text-left transition ${
                          selectedApproval === approval.id
                            ? 'border-blue-600 bg-blue-50'
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <p className="font-semibold text-sm">{approval.type}</p>
                          <Badge
                            className={
                              approval.priority === 'high'
                                ? 'bg-red-600 text-xs'
                                : 'bg-yellow-600 text-xs'
                            }
                          >
                            {approval.priority}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-600">{approval.daysLeft} days left</p>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Approval Details */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>Regulatory Compliance Report</CardTitle>
                        <CardDescription>CFPB and OCC Submission</CardDescription>
                      </div>
                      <Badge className="bg-yellow-600">Pending Review</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Report Info */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Created</p>
                        <p className="font-semibold">Mar 3, 2026</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Deadline</p>
                        <p className="font-semibold text-red-600">Mar 5, 2026</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Priority</p>
                        <p className="font-semibold">High</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Recipients</p>
                        <p className="font-semibold">2 regulators</p>
                      </div>
                    </div>

                    {/* Approval Chain */}
                    <div>
                      <p className="font-semibold mb-3">Approval Chain</p>
                      <div className="space-y-3">
                        {[
                          {
                            step: 1,
                            role: 'Compliance Officer',
                            status: 'pending',
                            assignedTo: 'You',
                          },
                          {
                            step: 2,
                            role: 'Compliance Manager',
                            status: 'pending',
                            assignedTo: 'John Smith',
                          },
                          {
                            step: 3,
                            role: 'Admin',
                            status: 'pending',
                            assignedTo: 'Jane Doe',
                          },
                        ].map((step) => (
                          <div key={step.step} className="flex items-center gap-3 p-3 border rounded-lg">
                            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold">
                              {step.step}
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-sm">{step.role}</p>
                              <p className="text-xs text-gray-600">{step.assignedTo}</p>
                            </div>
                            <Badge
                              className={
                                step.status === 'pending'
                                  ? 'bg-yellow-600'
                                  : step.status === 'approved'
                                    ? 'bg-green-600'
                                    : 'bg-red-600'
                              }
                            >
                              {step.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Report Preview */}
                    <div>
                      <p className="font-semibold mb-2">Report Preview</p>
                      <div className="bg-gray-100 p-4 rounded-lg h-40 overflow-y-auto text-sm text-gray-600">
                        <p>CFPB Regulatory Compliance Report</p>
                        <p className="mt-2">Reporting Period: Q1 2026</p>
                        <p>Compliance Score: 94.2%</p>
                        <p>Total Violations: 12</p>
                        <p>Remediation Rate: 85%</p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t">
                      <Button
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        onClick={() => setShowSignatureModal(true)}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Approve
                      </Button>
                      <Button variant="outline" className="flex-1">
                        <Edit className="h-4 w-4 mr-2" />
                        Request Changes
                      </Button>
                      <Button variant="outline" className="flex-1 text-red-600">
                        <X className="h-4 w-4 mr-2" />
                        Reject
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Approved Tab */}
          <TabsContent value="approved" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approved Reports</CardTitle>
                <CardDescription>Reports that have completed all approval steps</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'apr_101',
                    type: 'Regulatory',
                    approvedAt: '2026-03-01',
                    approvedBy: 'Jane Doe',
                    recipients: 2,
                  },
                  {
                    id: 'apr_102',
                    type: 'Executive',
                    approvedAt: '2026-02-28',
                    approvedBy: 'John Smith',
                    recipients: 5,
                  },
                ].map((report) => (
                  <div key={report.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{report.type} Report</p>
                        <p className="text-sm text-gray-600">Approved on {report.approvedAt}</p>
                      </div>
                      <Badge className="bg-green-600">Approved</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">
                      Approved by {report.approvedBy} • {report.recipients} recipients
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        <Eye className="h-3 w-3 mr-1" />
                        View
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Download className="h-3 w-3 mr-1" />
                        Certificate
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Send className="h-3 w-3 mr-1" />
                        Distribute
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Rejected Tab */}
          <TabsContent value="rejected" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Rejected Reports</CardTitle>
                <CardDescription>Reports that require changes or resubmission</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'apr_201',
                    type: 'Violations',
                    rejectedAt: '2026-02-25',
                    rejectedBy: 'Sarah Wilson',
                    reason: 'Incomplete data',
                  },
                ].map((report) => (
                  <div key={report.id} className="p-4 border rounded-lg border-red-300 bg-red-50">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{report.type} Report</p>
                        <p className="text-sm text-gray-600">Rejected on {report.rejectedAt}</p>
                      </div>
                      <Badge className="bg-red-600">Rejected</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">
                      Reason: {report.reason} • Rejected by {report.rejectedBy}
                    </p>
                    <Button variant="outline" size="sm" className="text-xs">
                      Resubmit
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approval History</CardTitle>
                <CardDescription>Complete audit trail of all approvals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    date: '2026-03-01',
                    action: 'Approved',
                    actor: 'Jane Doe',
                    role: 'Admin',
                    report: 'Regulatory Report',
                  },
                  {
                    date: '2026-02-28',
                    action: 'Approved',
                    actor: 'John Smith',
                    role: 'Compliance Manager',
                    report: 'Executive Summary',
                  },
                ].map((entry, idx) => (
                  <div key={idx} className="p-4 border rounded-lg flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-sm">{entry.report}</p>
                      <p className="text-xs text-gray-600">{entry.date}</p>
                      <p className="text-xs text-gray-600">
                        {entry.action} by {entry.actor} ({entry.role})
                      </p>
                    </div>
                    <Badge className="bg-green-600">✓ {entry.action}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Signature Modal */}
        {showSignatureModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle>Digital Signature</CardTitle>
                <CardDescription>Sign to approve this report</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">Signature</label>
                  <div className="border-2 border-dashed rounded-lg p-8 text-center bg-gray-50">
                    <p className="text-sm text-gray-600">Draw your signature or type your name</p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Comments (Optional)</label>
                  <textarea
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    placeholder="Add any comments..."
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowSignatureModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button className="flex-1 bg-green-600 hover:bg-green-700">Sign & Approve</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
