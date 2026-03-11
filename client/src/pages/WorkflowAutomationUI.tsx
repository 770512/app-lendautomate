'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Edit2, Trash2, Play, Copy, Download } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function WorkflowAutomationUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('workflows');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Workflow Automation</h1>
        <p className="text-gray-600 mt-2">Create automated workflows triggered by compliance events</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">12</p>
              <p className="text-sm text-gray-600">Active Workflows</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">156</p>
              <p className="text-sm text-gray-600">Total Executions</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">94.2%</p>
              <p className="text-sm text-gray-600">Success Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">2.4s</p>
              <p className="text-sm text-gray-600">Avg Execution Time</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="workflows">Workflows</TabsTrigger>
          <TabsTrigger value="builder">Builder</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* Workflows Tab */}
        <TabsContent value="workflows">
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Create Workflow
              </Button>
            </div>

            {[
              {
                id: 'workflow-001',
                name: 'Fair Lending Violation Response',
                trigger: 'Fair Lending Issue Detected',
                actions: 4,
                enabled: true,
                executions: 12,
              },
              {
                id: 'workflow-002',
                name: 'Missing Disclosure Auto-Remediation',
                trigger: 'Missing Disclosure Detected',
                actions: 3,
                enabled: true,
                executions: 28,
              },
              {
                id: 'workflow-003',
                name: 'Pricing Disparity Escalation',
                trigger: 'Pricing Disparity Detected',
                actions: 5,
                enabled: true,
                executions: 15,
              },
              {
                id: 'workflow-004',
                name: 'Training Expiration Reminder',
                trigger: 'Training Certification Expires',
                actions: 2,
                enabled: true,
                executions: 8,
              },
            ].map((workflow) => (
              <Card key={workflow.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{workflow.name}</p>
                        <Badge className="bg-green-100 text-green-800">Active</Badge>
                      </div>
                      <p className="text-sm text-gray-600">Trigger: {workflow.trigger}</p>
                      <p className="text-sm text-gray-600">
                        {workflow.actions} actions • {workflow.executions} executions
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        <Play className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline">
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Builder Tab */}
        <TabsContent value="builder">
          <Card>
            <CardHeader>
              <CardTitle>Visual Workflow Builder</CardTitle>
              <CardDescription>Create workflows by selecting triggers and actions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Trigger Selection */}
              <div className="p-4 border rounded-lg bg-blue-50">
                <p className="text-sm font-medium mb-3">1. Select Trigger Event</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'Violation Detected',
                    'Loan Created',
                    'Missing Disclosure',
                    'Pricing Disparity',
                    'Fair Lending Issue',
                    'Documentation Incomplete',
                  ].map((trigger) => (
                    <Button key={trigger} variant="outline" className="justify-start">
                      {trigger}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Conditions */}
              <div className="p-4 border rounded-lg">
                <p className="text-sm font-medium mb-3">2. Add Conditions (Optional)</p>
                <Button variant="outline" className="w-full">
                  + Add Condition
                </Button>
              </div>

              {/* Actions */}
              <div className="p-4 border rounded-lg bg-green-50">
                <p className="text-sm font-medium mb-3">3. Select Actions</p>
                <div className="space-y-2">
                  {[
                    'Send Notification',
                    'Create Task',
                    'Update Loan Status',
                    'Escalate Violation',
                    'Auto-Remediate',
                    'Trigger Webhook',
                  ].map((action) => (
                    <div key={action} className="p-3 border rounded-lg flex items-center justify-between">
                      <p className="text-sm">{action}</p>
                      <Button size="sm" variant="outline">
                        Add
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button className="flex-1">Save Workflow</Button>
                <Button variant="outline" className="flex-1">
                  Test Workflow
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Execution History</CardTitle>
              <CardDescription>Recent workflow executions and results</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'exec-001',
                  workflow: 'Fair Lending Violation Response',
                  loanId: 'LOAN-001',
                  status: 'completed',
                  actions: 4,
                  time: '1 hour ago',
                },
                {
                  id: 'exec-002',
                  workflow: 'Missing Disclosure Auto-Remediation',
                  loanId: 'LOAN-002',
                  status: 'completed',
                  actions: 3,
                  time: '3 hours ago',
                },
                {
                  id: 'exec-003',
                  workflow: 'Pricing Disparity Escalation',
                  loanId: 'LOAN-003',
                  status: 'failed',
                  actions: 2,
                  time: '5 hours ago',
                },
                {
                  id: 'exec-004',
                  workflow: 'Training Expiration Reminder',
                  loanId: 'LOAN-004',
                  status: 'completed',
                  actions: 2,
                  time: '1 day ago',
                },
              ].map((execution) => (
                <div key={execution.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{execution.workflow}</p>
                      <p className="text-xs text-gray-600">Loan: {execution.loanId}</p>
                      <p className="text-xs text-gray-600">{execution.actions} actions executed • {execution.time}</p>
                    </div>
                    <Badge className={execution.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                      {execution.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Workflow Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    trigger: 'Fair Lending Issue',
                    executions: 45,
                    successRate: 95.6,
                    avgTime: 2100,
                  },
                  {
                    trigger: 'Missing Disclosure',
                    executions: 38,
                    successRate: 92.1,
                    avgTime: 1800,
                  },
                  {
                    trigger: 'Pricing Disparity',
                    executions: 35,
                    successRate: 91.4,
                    avgTime: 2300,
                  },
                  {
                    trigger: 'Training Expiration',
                    executions: 28,
                    successRate: 96.4,
                    avgTime: 1200,
                  },
                ].map((item) => (
                  <div key={item.trigger} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-sm">{item.trigger}</p>
                      <Badge className="bg-blue-100 text-blue-800">{item.executions} executions</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Success Rate</p>
                        <p className="font-bold">{item.successRate}%</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Avg Time</p>
                        <p className="font-bold">{(item.avgTime / 1000).toFixed(1)}s</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Action Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { action: 'Send Notification', executions: 85, successRate: 98.2 },
                  { action: 'Create Task', executions: 72, successRate: 96.5 },
                  { action: 'Update Loan Status', executions: 64, successRate: 94.1 },
                  { action: 'Escalate Violation', executions: 58, successRate: 91.3 },
                ].map((item) => (
                  <div key={item.action} className="p-3 border rounded-lg flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{item.action}</p>
                      <p className="text-xs text-gray-600">{item.executions} executions</p>
                    </div>
                    <p className="text-sm font-bold">{item.successRate}%</p>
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
