'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, AlertTriangle, TrendingUp } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function LoanComplianceCheckUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedLoan, setSelectedLoan] = useState('LOAN-001');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Loan Compliance Integration</h1>
        <p className="text-gray-600 mt-2">Real-time compliance checking during loan origination</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="flags">Compliance Flags</TabsTrigger>
          <TabsTrigger value="officers">By Officer</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            {/* Loan Selection */}
            <Card>
              <CardHeader>
                <CardTitle>Select Loan for Compliance Check</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'LOAN-001', applicant: 'John Smith', amount: '$350,000', status: 'flagged' },
                    { id: 'LOAN-002', applicant: 'Jane Doe', amount: '$425,000', status: 'blocked' },
                    { id: 'LOAN-003', applicant: 'Mike Wilson', amount: '$280,000', status: 'approved' },
                  ].map((loan) => (
                    <button
                      key={loan.id}
                      onClick={() => setSelectedLoan(loan.id)}
                      className={`p-3 border rounded-lg text-left transition ${
                        selectedLoan === loan.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                      }`}
                    >
                      <p className="font-medium text-sm">{loan.id}</p>
                      <p className="text-xs text-gray-600">{loan.applicant}</p>
                      <p className="text-xs text-gray-600">{loan.amount}</p>
                      <Badge
                        className={
                          loan.status === 'approved'
                            ? 'bg-green-100 text-green-800 mt-2'
                            : loan.status === 'flagged'
                              ? 'bg-yellow-100 text-yellow-800 mt-2'
                              : 'bg-red-100 text-red-800 mt-2'
                        }
                      >
                        {loan.status}
                      </Badge>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Compliance Status */}
            <Card>
              <CardHeader>
                <CardTitle>Compliance Status for {selectedLoan}</CardTitle>
                <CardDescription>Real-time compliance assessment</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-4 gap-4">
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600 mb-1">Overall Risk Score</p>
                    <p className="text-2xl font-bold">28</p>
                    <Badge className="bg-yellow-100 text-yellow-800 mt-2">Medium Risk</Badge>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600 mb-1">Compliance Flags</p>
                    <p className="text-2xl font-bold">2</p>
                    <p className="text-xs text-gray-600 mt-2">1 high, 1 medium</p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600 mb-1">Status</p>
                    <p className="text-2xl font-bold">Flagged</p>
                    <p className="text-xs text-gray-600 mt-2">Review Required</p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-gray-600 mb-1">Can Proceed</p>
                    <p className="text-2xl font-bold">Yes</p>
                    <p className="text-xs text-gray-600 mt-2">With mitigation</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">Compliance Flags</h4>
                  {[
                    {
                      id: 'flag-001',
                      type: 'Pricing Disparity',
                      severity: 'high',
                      description: 'APR 0.5% higher than comparable applicants',
                      action: 'Review pricing justification or adjust rate',
                    },
                    {
                      id: 'flag-002',
                      type: 'Documentation Missing',
                      severity: 'medium',
                      description: 'Employment verification document not provided',
                      action: 'Request employment verification letter',
                    },
                  ].map((flag) => (
                    <div key={flag.id} className="p-3 border rounded-lg">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium text-sm">{flag.type}</p>
                          <p className="text-xs text-gray-600">{flag.description}</p>
                        </div>
                        <Badge
                          className={
                            flag.severity === 'high'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }
                        >
                          {flag.severity}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-600 mb-2">
                        <strong>Action:</strong> {flag.action}
                      </p>
                      <Button variant="outline" size="sm">
                        Resolve Flag
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Flags Tab */}
        <TabsContent value="flags">
          <Card>
            <CardHeader>
              <CardTitle>Loans with Compliance Flags</CardTitle>
              <CardDescription>All loans currently flagged for compliance review</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Loan ID</th>
                      <th className="text-left py-2 px-3">Applicant</th>
                      <th className="text-center py-2 px-3">Amount</th>
                      <th className="text-center py-2 px-3">Risk Score</th>
                      <th className="text-center py-2 px-3">Flags</th>
                      <th className="text-center py-2 px-3">Status</th>
                      <th className="text-center py-2 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        loanId: 'LOAN-001',
                        applicant: 'John Smith',
                        amount: '$350,000',
                        riskScore: 28,
                        flags: 2,
                        status: 'flagged',
                      },
                      {
                        loanId: 'LOAN-002',
                        applicant: 'Jane Doe',
                        amount: '$425,000',
                        riskScore: 65,
                        flags: 3,
                        status: 'blocked',
                      },
                      {
                        loanId: 'LOAN-004',
                        applicant: 'Lisa Anderson',
                        amount: '$310,000',
                        riskScore: 35,
                        flags: 1,
                        status: 'flagged',
                      },
                    ].map((loan) => (
                      <tr key={loan.loanId} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-3 font-medium">{loan.loanId}</td>
                        <td className="py-3 px-3">{loan.applicant}</td>
                        <td className="py-3 px-3 text-center">{loan.amount}</td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            className={
                              loan.riskScore < 30
                                ? 'bg-green-100 text-green-800'
                                : loan.riskScore < 60
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                            }
                          >
                            {loan.riskScore}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center">{loan.flags}</td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            className={
                              loan.status === 'flagged'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                            }
                          >
                            {loan.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Button variant="outline" size="sm">
                            Review
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Officers Tab */}
        <TabsContent value="officers">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Metrics by Loan Officer</CardTitle>
              <CardDescription>Officer compliance performance and risk profiles</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  name: 'John Smith',
                  loansProcessed: 24,
                  loansWithFlags: 2,
                  flagResolutionRate: 95,
                  averageRiskScore: 22,
                  complianceScore: 96.5,
                },
                {
                  name: 'Sarah Johnson',
                  loansProcessed: 18,
                  loansWithFlags: 4,
                  flagResolutionRate: 88,
                  averageRiskScore: 35,
                  complianceScore: 91.2,
                },
                {
                  name: 'Mike Davis',
                  loansProcessed: 21,
                  loansWithFlags: 3,
                  flagResolutionRate: 92,
                  averageRiskScore: 28,
                  complianceScore: 93.8,
                },
              ].map((officer) => (
                <div key={officer.name} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{officer.name}</p>
                      <p className="text-sm text-gray-600">
                        {officer.loansProcessed} loans processed
                      </p>
                    </div>
                    <Badge
                      className={
                        officer.complianceScore > 95
                          ? 'bg-green-100 text-green-800'
                          : officer.complianceScore > 90
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {officer.complianceScore}%
                    </Badge>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-sm">
                    <div>
                      <p className="text-gray-600">Flags</p>
                      <p className="font-medium">{officer.loansWithFlags}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Resolution Rate</p>
                      <p className="font-medium">{officer.flagResolutionRate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Avg Risk Score</p>
                      <p className="font-medium">{officer.averageRiskScore}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Compliance</p>
                      <p className="font-medium">{officer.complianceScore}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics">
          <div className="grid grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Loans Processed</p>
                  <p className="text-2xl font-bold">63</p>
                  <p className="text-xs text-gray-600">This month</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Flagged Loans</p>
                  <p className="text-2xl font-bold">9</p>
                  <p className="text-xs text-gray-600">14.3% rate</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Avg Risk Score</p>
                  <p className="text-2xl font-bold">26</p>
                  <p className="text-xs text-green-600">Improving</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Resolution Rate</p>
                  <p className="text-2xl font-bold">92%</p>
                  <p className="text-xs text-gray-600">Avg across team</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Compliance Rules Configuration</CardTitle>
              <CardDescription>Configure automatic compliance check thresholds</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { rule: 'Pricing Threshold', value: '0.5%', description: 'Max APR disparity' },
                { rule: 'Fair Lending Threshold', value: '15%', description: 'Max denial rate difference' },
                { rule: 'Usury Threshold', value: '0%', description: 'Zero tolerance' },
                {
                  rule: 'Auto Block Critical',
                  value: 'Enabled',
                  description: 'Block loans with critical flags',
                },
              ].map((item) => (
                <div key={item.rule} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium text-sm">{item.rule}</p>
                    <p className="text-xs text-gray-600">{item.description}</p>
                  </div>
                  <p className="font-medium">{item.value}</p>
                </div>
              ))}
              <Button className="w-full">Update Rules</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
