import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ContextualHelp } from '@/components/help/ContextualHelp';
import { AlertCircle, HelpCircle } from 'lucide-react';


/**
 * Rule Management Dashboard with integrated help components
 * Provides comprehensive rule management with contextual guidance
 */
export default function RuleManagementDashboardWithHelp() {
  const [activeTab, setActiveTab] = useState('overview');

  const HELP_TOPICS = {
    ruleManagement: {
      id: 'rule-management',
      title: 'Rule Management',
      description: 'Manage underwriting rules and approval logic',
      content: 'Rules are evaluated in priority order to determine loan approvals.',
      tips: ['Rules are evaluated in priority order', 'Use templates for quick setup', 'Monitor performance metrics'],
    },
  };

  return (
    <div className="space-y-6">
      {/* Header with Help */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">Rule Management Dashboard</h1>
          <p className="text-gray-600 mt-1">Manage underwriting rules, monitor performance, and configure templates</p>
        </div>
        <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="button" />
      </div>

      {/* Alert for new users */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6 flex gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-blue-900 font-semibold">Getting Started?</p>
            <p className="text-sm text-blue-800 mt-1">
              Rules are evaluated in priority order. Use the help icons throughout this dashboard to learn best practices.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <span>Overview</span>
            <HelpCircle className="w-3 h-3 opacity-60" />
          </TabsTrigger>
          <TabsTrigger value="help" className="flex items-center gap-2">
            <span>Help & Guides</span>
            <HelpCircle className="w-3 h-3 opacity-60" />
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <span>Performance</span>
            <HelpCircle className="w-3 h-3 opacity-60" />
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <span>Templates</span>
            <HelpCircle className="w-3 h-3 opacity-60" />
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
                  <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="icon" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">12</div>
                <p className="text-xs text-gray-600 mt-1">Rules currently active</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">Avg Processing Time</CardTitle>
                  <ContextualHelp topic={HELP_TOPICS.rulePerformance} variant="icon" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">2.3s</div>
                <p className="text-xs text-gray-600 mt-1">Per application</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">Approval Rate</CardTitle>
                  <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="icon" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">82.5%</div>
                <p className="text-xs text-gray-600 mt-1">Last 30 days</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Quick Actions</CardTitle>
                <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="icon" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" className="w-full justify-start">
                Create New Rule
              </Button>
              <Button variant="outline" className="w-full justify-start">
                Test Rule Against Sample Data
              </Button>
              <Button variant="outline" className="w-full justify-start">
                View Recent Deployments
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Change History</h3>
              <p className="text-sm text-gray-600">Track all rule modifications and deployments</p>
            </div>
            <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="icon" />
          </div>
          <AuditLogViewer />
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Performance Metrics</h3>
              <p className="text-sm text-gray-600">Monitor rule effectiveness and optimization opportunities</p>
            </div>
            <ContextualHelp topic={HELP_TOPICS.rulePerformance} variant="icon" />
          </div>
          <PerformanceMetricsDashboard />
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Rule Templates</h3>
              <p className="text-sm text-gray-600">Quick-start rule configurations for common scenarios</p>
            </div>
            <ContextualHelp topic={HELP_TOPICS.ruleManagement} variant="icon" />
          </div>
          <TemplateManagementUI />
        </TabsContent>
      </Tabs>
    </div>
  );
}
