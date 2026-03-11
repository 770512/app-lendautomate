'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Zap,
  CheckCircle,
  AlertCircle,
  Clock,
  TrendingUp,
  BarChart3,
  Play,
  FileText,
} from 'lucide-react';

export default function AutomatedRemediationUI() {
  const [activeTab, setActiveTab] = useState('pending');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Zap className="h-8 w-8 text-yellow-600" />
              <h1 className="text-3xl font-bold">Automated Remediation Workflows</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Play className="h-4 w-4 mr-2" />
              Run Remediation
            </Button>
          </div>
          <p className="text-gray-600">Self-healing workflows with comprehensive audit trails</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Remediations</p>
                  <p className="text-2xl font-bold">401</p>
                </div>
                <BarChart3 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Success Rate</p>
                  <p className="text-2xl font-bold">97%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Avg Time</p>
                  <p className="text-2xl font-bold">1.5s</p>
                </div>
                <Clock className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Cost Savings</p>
                  <p className="text-2xl font-bold">$125K</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="workflows">Workflows</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="audit">Audit Trail</TabsTrigger>
          </TabsList>

          {/* Pending Remediations Tab */}
          <TabsContent value="pending" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'remediation-001',
                  loanId: 'loan-12345',
                  borrower: 'John Doe',
                  errorType: 'Missing TRID Disclosure',
                  severity: 'high',
                  detectedDate: '2026-03-01',
                  estimatedTime: '2 minutes',
                },
                {
                  id: 'remediation-002',
                  loanId: 'loan-12346',
                  borrower: 'Jane Smith',
                  errorType: 'APR Calculation Error',
                  severity: 'medium',
                  detectedDate: '2026-03-02',
                  estimatedTime: '1 minute',
                },
              ].map((remediation) => (
                <Card key={remediation.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{remediation.errorType}</p>
                        <p className="text-sm text-gray-600">
                          {remediation.borrower} • {remediation.loanId}
                        </p>
                      </div>
                      <Badge className={remediation.severity === 'high' ? 'bg-red-600' : 'bg-yellow-600'}>
                        {remediation.severity === 'high' ? 'High' : 'Medium'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Detected</p>
                        <p className="font-semibold text-sm">{remediation.detectedDate}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Est. Time</p>
                        <p className="font-semibold text-sm">{remediation.estimatedTime}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Status</p>
                        <p className="font-semibold text-sm">Pending</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white">
                        <Zap className="h-4 w-4 mr-2" />
                        Auto-Fix
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        Review
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Workflows Tab */}
          <TabsContent value="workflows" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  name: 'Missing Disclosure Auto-Fix',
                  errorType: 'missing_disclosure',
                  enabled: true,
                  executions: 245,
                  successRate: 0.98,
                },
                {
                  name: 'Calculation Error Correction',
                  errorType: 'calculation_error',
                  enabled: true,
                  executions: 156,
                  successRate: 0.96,
                },
              ].map((workflow) => (
                <Card key={workflow.name}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{workflow.name}</p>
                        <p className="text-sm text-gray-600">Error Type: {workflow.errorType}</p>
                      </div>
                      <Badge className={workflow.enabled ? 'bg-green-600' : 'bg-gray-600'}>
                        {workflow.enabled ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Executions</p>
                        <p className="font-semibold">{workflow.executions}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Success Rate</p>
                        <p className="font-semibold">{(workflow.successRate * 100).toFixed(0)}%</p>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      Configure
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Remediation History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'hist-001',
                    errorType: 'Missing Disclosure',
                    status: 'completed',
                    executedDate: '2026-03-01',
                    time: '1.2s',
                  },
                  {
                    id: 'hist-002',
                    errorType: 'APR Calculation',
                    status: 'completed',
                    executedDate: '2026-03-02',
                    time: '0.8s',
                  },
                ].map((item) => (
                  <div key={item.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{item.errorType}</p>
                      <Badge className="bg-green-600">Success</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
                      <div>{item.executedDate}</div>
                      <div className="text-right">Execution time: {item.time}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Audit Trail Tab */}
          <TabsContent value="audit" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Audit Trail & Verification</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded-lg p-4">
                  <div className="flex items-start gap-4">
                    <FileText className="h-5 w-5 text-blue-600 mt-1" />
                    <div className="flex-1">
                      <p className="font-semibold mb-2">Remediation Audit Trail</p>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Timestamp:</span>
                          <span className="font-mono">2026-03-01T10:30:00Z</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Executed By:</span>
                          <span>System (Automated)</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Tamper-Proof Hash:</span>
                          <span className="font-mono text-xs">sha256:abc123...</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Digital Signature:</span>
                          <span className="font-mono text-xs">sig:xyz789...</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg p-4">
                  <p className="font-semibold mb-3">Changes Made</p>
                  <div className="space-y-2 text-sm">
                    <div className="bg-red-50 border border-red-200 rounded p-2">
                      <p className="text-red-600">- Original: trid_disclosure = null</p>
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded p-2">
                      <p className="text-green-600">+ Updated: trid_disclosure = TRID-2026-001</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
