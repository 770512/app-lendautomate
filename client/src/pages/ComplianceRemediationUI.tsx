'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, AlertTriangle, Clock, Zap } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceRemediationUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('pending');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Automated Compliance Remediation</h1>
        <p className="text-gray-600 mt-2">Auto-correction workflows with comprehensive audit logging</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="in-progress">In Progress</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        {/* Pending Tab */}
        <TabsContent value="pending">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Pending Remediations</CardTitle>
                <CardDescription>Errors waiting for action</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'rem-001',
                    loanId: 'LOAN-001',
                    errorType: 'Missing Disclosure',
                    description: 'TRID disclosure not provided to borrower',
                    level: 'semi-auto',
                    detectedAt: '2 days ago',
                    estimatedTime: '5 minutes',
                  },
                  {
                    id: 'rem-002',
                    loanId: 'LOAN-002',
                    errorType: 'Incorrect APR Calculation',
                    description: 'APR calculated incorrectly - off by 0.15%',
                    level: 'auto',
                    detectedAt: '4 days ago',
                    estimatedTime: '2 minutes',
                  },
                  {
                    id: 'rem-003',
                    loanId: 'LOAN-003',
                    errorType: 'Missing Document',
                    description: 'Employment verification letter not on file',
                    level: 'manual',
                    detectedAt: '6 days ago',
                    estimatedTime: '24 hours',
                  },
                ].map((item) => (
                  <div key={item.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{item.loanId} - {item.errorType}</p>
                        <p className="text-sm text-gray-600">{item.description}</p>
                      </div>
                      <Badge
                        className={
                          item.level === 'auto'
                            ? 'bg-green-100 text-green-800'
                            : item.level === 'semi-auto'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                        }
                      >
                        {item.level}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm mb-3">
                      <div>
                        <p className="text-gray-600">Detected</p>
                        <p className="font-medium">{item.detectedAt}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Est. Time</p>
                        <p className="font-medium">{item.estimatedTime}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Status</p>
                        <p className="font-medium">Pending</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="gap-1">
                        <Zap className="h-4 w-4" />
                        Auto-Remediate
                      </Button>
                      <Button size="sm" variant="outline">
                        Review
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Batch Remediation</CardTitle>
                <CardDescription>Remediate multiple errors at once</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-2">Error Type</label>
                  <select className="w-full px-3 py-2 border rounded-lg">
                    <option>All Types</option>
                    <option>Missing Disclosure</option>
                    <option>Incorrect APR</option>
                    <option>Missing Document</option>
                  </select>
                </div>
                <Button className="w-full gap-2">
                  <Zap className="h-4 w-4" />
                  Batch Remediate
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* In Progress Tab */}
        <TabsContent value="in-progress">
          <Card>
            <CardHeader>
              <CardTitle>In Progress Remediations</CardTitle>
              <CardDescription>Currently being remediated</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'rem-004',
                  loanId: 'LOAN-004',
                  errorType: 'Missing Disclosure',
                  progress: 60,
                  currentStep: 'Generating TRID disclosure',
                  startedAt: '30 minutes ago',
                },
                {
                  id: 'rem-005',
                  loanId: 'LOAN-005',
                  errorType: 'Incorrect APR',
                  progress: 90,
                  currentStep: 'Updating loan record',
                  startedAt: '5 minutes ago',
                },
              ].map((item) => (
                <div key={item.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{item.loanId} - {item.errorType}</p>
                      <p className="text-sm text-gray-600">{item.currentStep}</p>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">
                      <Clock className="h-3 w-3 mr-1" />
                      In Progress
                    </Badge>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-600">Started {item.startedAt}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Completed Tab */}
        <TabsContent value="completed">
          <Card>
            <CardHeader>
              <CardTitle>Completed Remediations</CardTitle>
              <CardDescription>Successfully remediated errors</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'rem-hist-001',
                  loanId: 'LOAN-001',
                  errorType: 'Missing Disclosure',
                  completedAt: '2 days ago',
                  timeToRemediate: '15 minutes',
                  appliedBy: 'admin@mortgageautomator.com',
                },
                {
                  id: 'rem-hist-002',
                  loanId: 'LOAN-002',
                  errorType: 'Incorrect APR',
                  completedAt: '4 days ago',
                  timeToRemediate: '3 minutes',
                  appliedBy: 'system',
                },
                {
                  id: 'rem-hist-003',
                  loanId: 'LOAN-003',
                  errorType: 'Missing Document',
                  completedAt: '6 days ago',
                  timeToRemediate: '2 hours',
                  appliedBy: 'john.smith@mortgageautomator.com',
                },
              ].map((item) => (
                <div key={item.id} className="p-4 border rounded-lg bg-green-50">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        {item.loanId} - {item.errorType}
                      </p>
                      <p className="text-sm text-gray-600 mt-1">Completed {item.completedAt}</p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">Completed</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Time to Remediate</p>
                      <p className="font-medium">{item.timeToRemediate}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Applied By</p>
                      <p className="font-medium text-xs">{item.appliedBy}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="mt-2">
                    View Audit Trail
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle>Remediation Templates</CardTitle>
              <CardDescription>Pre-configured remediation workflows</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'Missing TRID Disclosure',
                  level: 'semi-auto',
                  steps: 4,
                  time: '5 minutes',
                  success: 94,
                },
                {
                  name: 'Incorrect APR Calculation',
                  level: 'auto',
                  steps: 4,
                  time: '2 minutes',
                  success: 99,
                },
                {
                  name: 'Missing Compliance Attestation',
                  level: 'semi-auto',
                  steps: 4,
                  time: '30 minutes',
                  success: 87,
                },
                {
                  name: 'Pricing Disparity Documentation',
                  level: 'semi-auto',
                  steps: 4,
                  time: '45 minutes',
                  success: 82,
                },
              ].map((item) => (
                <div key={item.name} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-gray-600">{item.steps} steps</p>
                    </div>
                    <Badge
                      className={
                        item.level === 'auto'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {item.level}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm mb-3">
                    <div>
                      <p className="text-gray-600">Est. Time</p>
                      <p className="font-medium">{item.time}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Success Rate</p>
                      <p className="font-medium">{item.success}%</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Details
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="stats">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Remediation Statistics</CardTitle>
                <CardDescription>Overall remediation performance</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-4 gap-4">
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">245</p>
                  <p className="text-xs text-gray-600">Total Errors</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">198</p>
                  <p className="text-xs text-gray-600">Remediated</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">80.8%</p>
                  <p className="text-xs text-gray-600">Remediation Rate</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">45 min</p>
                  <p className="text-xs text-gray-600">Avg Time</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Errors by Type</CardTitle>
                <CardDescription>Remediation success rates</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { type: 'Missing Disclosure', count: 45, remediated: 42, rate: 93.3 },
                  { type: 'Incorrect APR', count: 38, remediated: 38, rate: 100 },
                  { type: 'Missing Document', count: 52, remediated: 38, rate: 73.1 },
                  { type: 'Pricing Disparity', count: 65, remediated: 52, rate: 80 },
                  { type: 'Fair Lending Issue', count: 45, remediated: 28, rate: 62.2 },
                ].map((item) => (
                  <div key={item.type} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-sm">{item.type}</p>
                      <Badge className="bg-blue-100 text-blue-800">{item.rate}%</Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${item.rate}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-600">
                      {item.remediated} of {item.count} remediated
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Automation Breakdown</CardTitle>
                <CardDescription>Remediation by automation level</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { level: 'Fully Automated', count: 142, percentage: 71.7 },
                  { level: 'Semi-Automated', count: 38, percentage: 19.2 },
                  { level: 'Manual', count: 18, percentage: 9.1 },
                ].map((item) => (
                  <div key={item.level} className="flex items-center justify-between p-2 border rounded">
                    <p className="text-sm">{item.level}</p>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{item.count}</p>
                      <Badge className="bg-gray-100 text-gray-800">{item.percentage}%</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
