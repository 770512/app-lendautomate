'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Zap,
  Plus,
  Settings,
  Play,
  Pause,
  Trash2,
  TrendingUp,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function WorkflowTriggersUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('triggers');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Zap className="h-8 w-8 text-yellow-600" />
              <h1 className="text-3xl font-bold">Workflow Triggers</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              New Trigger
            </Button>
          </div>
          <p className="text-gray-600">Automate compliance actions with event-driven workflows</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Triggers</p>
                  <p className="text-2xl font-bold">15</p>
                </div>
                <Zap className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Active</p>
                  <p className="text-2xl font-bold">12</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Executions</p>
                  <p className="text-2xl font-bold">245</p>
                </div>
                <TrendingUp className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Success Rate</p>
                  <p className="text-2xl font-bold">97.1%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="triggers">Active Triggers</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="history">Execution History</TabsTrigger>
          </TabsList>

          {/* Active Triggers Tab */}
          <TabsContent value="triggers" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'trigger-001',
                  event: 'Violation Detected',
                  condition: 'severity = critical',
                  actions: ['Send Alert', 'Create Task', 'Update Loan Status'],
                  enabled: true,
                  executions: 45,
                },
                {
                  id: 'trigger-002',
                  event: 'Remediation Completed',
                  condition: 'status = resolved',
                  actions: ['Send Notification', 'Update Dashboard', 'Log Activity'],
                  enabled: true,
                  executions: 32,
                },
                {
                  id: 'trigger-003',
                  event: 'Training Expiry',
                  condition: 'expiryDate <= 30 days',
                  actions: ['Send Reminder', 'Create Task', 'Flag Officer'],
                  enabled: true,
                  executions: 8,
                },
              ].map((trigger) => (
                <Card key={trigger.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{trigger.event}</p>
                        <p className="text-sm text-gray-600">Condition: {trigger.condition}</p>
                      </div>
                      <Badge className={trigger.enabled ? 'bg-green-600' : 'bg-gray-600'}>
                        {trigger.enabled ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>

                    <div className="mb-4">
                      <p className="text-sm font-semibold mb-2">Actions:</p>
                      <div className="flex flex-wrap gap-2">
                        {trigger.actions.map((action) => (
                          <Badge key={action} className="bg-blue-100 text-blue-800">
                            {action}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Executions</p>
                        <p className="font-semibold">{trigger.executions}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Success Rate</p>
                        <p className="font-semibold">97%</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Avg Time</p>
                        <p className="font-semibold">1.2s</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <Play className="h-4 w-4 mr-2" />
                        Test
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <Settings className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button variant="outline" size="sm">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Templates Tab */}
          <TabsContent value="templates" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Workflow Templates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'Critical Violation Response',
                    description: 'Automatically respond to critical violations',
                    event: 'Violation Detected',
                    actions: 3,
                  },
                  {
                    name: 'Training Expiry Reminder',
                    description: 'Remind officers about expiring training',
                    event: 'Training Expiry',
                    actions: 3,
                  },
                  {
                    name: 'Remediation Completion',
                    description: 'Actions when remediation is completed',
                    event: 'Remediation Completed',
                    actions: 3,
                  },
                ].map((template) => (
                  <div key={template.name} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{template.name}</p>
                        <p className="text-sm text-gray-600">{template.description}</p>
                      </div>
                      <Badge className="bg-blue-600">{template.actions} actions</Badge>
                    </div>

                    <p className="text-sm text-gray-600 mb-3">Event: {template.event}</p>

                    <Button variant="outline" size="sm" className="w-full">
                      Use Template
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Execution History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Execution History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'exec-001',
                    trigger: 'Violation Detected',
                    status: 'completed',
                    time: '5 minutes ago',
                    actions: 3,
                  },
                  {
                    id: 'exec-002',
                    trigger: 'Remediation Completed',
                    status: 'completed',
                    time: '15 minutes ago',
                    actions: 3,
                  },
                  {
                    id: 'exec-003',
                    trigger: 'Training Expiry',
                    status: 'failed',
                    time: '1 hour ago',
                    actions: 1,
                  },
                ].map((execution) => (
                  <div key={execution.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-semibold">{execution.trigger}</p>
                        <p className="text-sm text-gray-600">{execution.time}</p>
                      </div>
                      <Badge className={execution.status === 'completed' ? 'bg-green-600' : 'bg-red-600'}>
                        {execution.status === 'completed' ? 'Success' : 'Failed'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Actions Executed</p>
                        <p className="font-semibold">{execution.actions}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Duration</p>
                        <p className="font-semibold">1.2s</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
