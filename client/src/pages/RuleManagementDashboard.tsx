import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Activity,
  TrendingUp,
  Clock,
  DollarSign,
  AlertCircle,
  Download,
  Filter,
  Settings,
} from 'lucide-react';

/**
 * Rule Management Dashboard
 * 
 * Features:
 * - Overview of all rules and their performance
 * - Audit log viewer with filtering
 * - Performance metrics with charts
 * - Template management
 * - Real-time analytics
 */

// Mock data for demonstration
const mockPerformanceData = [
  { name: 'Auto-Approve Low Risk', approvalRate: 95, processingTime: 2, costSavings: 4750 },
  { name: 'Manual Review Medium Risk', approvalRate: 65, processingTime: 45, costSavings: 1500 },
  { name: 'Auto-Reject High Risk', approvalRate: 5, processingTime: 1, costSavings: 2000 },
];

const mockTrendData = [
  { date: 'Mar 1', applications: 45, approved: 32, rejected: 8, manual: 5 },
  { date: 'Mar 2', applications: 52, approved: 38, rejected: 9, manual: 5 },
  { date: 'Mar 3', applications: 48, approved: 35, rejected: 7, manual: 6 },
  { date: 'Mar 4', applications: 61, approved: 44, rejected: 10, manual: 7 },
  { date: 'Mar 5', applications: 55, approved: 40, rejected: 8, manual: 7 },
];

const mockAuditLogs = [
  {
    id: 1,
    timestamp: '2026-03-03 14:32:15',
    admin: 'John Smith',
    action: 'updated',
    rule: 'Auto-Approve Low Risk',
    description: 'Changed max risk score from 30 to 35',
  },
  {
    id: 2,
    timestamp: '2026-03-03 13:15:42',
    admin: 'Sarah Johnson',
    action: 'created',
    rule: 'New Rule - Refinance Eligible',
    description: 'Created new rule for refinancing opportunities',
  },
  {
    id: 3,
    timestamp: '2026-03-03 12:08:20',
    admin: 'Mike Davis',
    action: 'deleted',
    rule: 'Experimental Rule',
    description: 'Deleted inactive experimental rule',
  },
  {
    id: 4,
    timestamp: '2026-03-03 11:45:33',
    admin: 'John Smith',
    action: 'activated',
    rule: 'Manual Review Medium Risk',
    description: 'Reactivated previously inactive rule',
  },
];

const COLORS = ['#10b981', '#f59e0b', '#ef4444'];

export default function RuleManagementDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRule, setSelectedRule] = useState<string | null>(null);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Rule Management</h1>
          <p className="text-gray-600 mt-1">Monitor, analyze, and optimize underwriting rules</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Filters
          </Button>
          <Button variant="outline" className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Settings
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Total Rules</p>
                <p className="text-3xl font-bold text-gray-900">12</p>
              </div>
              <Activity className="w-8 h-8 text-blue-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Avg Approval Rate</p>
                <p className="text-3xl font-bold text-green-600">68.3%</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Avg Processing Time</p>
                <p className="text-3xl font-bold text-gray-900">16.2m</p>
              </div>
              <Clock className="w-8 h-8 text-orange-500 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600 mb-1">Total Cost Savings</p>
                <p className="text-3xl font-bold text-green-600">$8,250</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500 opacity-20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Application Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Application Trends</CardTitle>
                <CardDescription>Last 5 days</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={mockTrendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="applications" stroke="#3b82f6" />
                    <Line type="monotone" dataKey="approved" stroke="#10b981" />
                    <Line type="monotone" dataKey="rejected" stroke="#ef4444" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Decision Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Decision Distribution</CardTitle>
                <CardDescription>Current period</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-center">
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Approved', value: 65 },
                        { name: 'Rejected', value: 20 },
                        { name: 'Manual Review', value: 15 },
                      ]}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      <Cell fill="#10b981" />
                      <Cell fill="#ef4444" />
                      <Cell fill="#f59e0b" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Rule Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Rule Performance Summary</CardTitle>
              <CardDescription>Key metrics for each rule</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mockPerformanceData.map((rule, idx) => (
                  <div
                    key={idx}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition"
                    onClick={() => setSelectedRule(rule.name)}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-gray-900">{rule.name}</h3>
                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                        View Details
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Approval Rate</p>
                        <p className="text-lg font-semibold text-green-600">{rule.approvalRate}%</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Avg Processing Time</p>
                        <p className="text-lg font-semibold text-gray-900">{rule.processingTime}m</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Cost Savings</p>
                        <p className="text-lg font-semibold text-green-600">${rule.costSavings}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
              <CardDescription>All rule changes and admin actions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockAuditLogs.map((log) => (
                  <div key={log.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-mono text-gray-500">{log.timestamp}</span>
                          <span
                            className={`text-xs px-2 py-1 rounded font-semibold ${
                              log.action === 'created'
                                ? 'bg-green-100 text-green-800'
                                : log.action === 'updated'
                                ? 'bg-blue-100 text-blue-800'
                                : log.action === 'deleted'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}
                          >
                            {log.action.toUpperCase()}
                          </span>
                        </div>
                        <h3 className="font-semibold text-gray-900">{log.rule}</h3>
                        <p className="text-sm text-gray-600 mt-1">{log.description}</p>
                        <p className="text-xs text-gray-500 mt-2">By {log.admin}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Metrics</CardTitle>
              <CardDescription>Detailed analysis of rule effectiveness</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={mockPerformanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="approvalRate" fill="#10b981" name="Approval Rate %" />
                  <Bar yAxisId="right" dataKey="processingTime" fill="#3b82f6" name="Processing Time (min)" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle>Optimization Recommendations</CardTitle>
              <CardDescription>AI-powered suggestions for rule improvement</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="border-l-4 border-orange-400 bg-orange-50 p-4 rounded">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-orange-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-orange-900">High Approval Rate Detected</h4>
                      <p className="text-sm text-orange-800 mt-1">
                        "Auto-Approve Low Risk" rule has 95% approval rate. Consider tightening risk score thresholds.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-l-4 border-blue-400 bg-blue-50 p-4 rounded">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-blue-900">Processing Time Opportunity</h4>
                      <p className="text-sm text-blue-800 mt-1">
                        "Manual Review Medium Risk" takes 45 minutes. Automating 20% could save $300/week.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Rule Templates</CardTitle>
              <CardDescription>Quick-apply preset configurations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {[
                  {
                    name: 'Conservative',
                    description: 'Strict approval criteria',
                    rules: 3,
                    color: 'bg-red-50',
                    borderColor: 'border-red-200',
                  },
                  {
                    name: 'Balanced',
                    description: 'Moderate approval criteria',
                    rules: 3,
                    color: 'bg-blue-50',
                    borderColor: 'border-blue-200',
                  },
                  {
                    name: 'Aggressive',
                    description: 'Lenient approval criteria',
                    rules: 3,
                    color: 'bg-green-50',
                    borderColor: 'border-green-200',
                  },
                ].map((template) => (
                  <div
                    key={template.name}
                    className={`border-2 ${template.borderColor} ${template.color} rounded-lg p-6 text-center`}
                  >
                    <h3 className="font-semibold text-gray-900 mb-2">{template.name}</h3>
                    <p className="text-sm text-gray-600 mb-4">{template.description}</p>
                    <p className="text-xs text-gray-500 mb-4">{template.rules} rules</p>
                    <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                      Apply Template
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
