'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Layout,
  Settings,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
  Download,
  Grid3x3,
  BarChart3,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function DashboardWidgetsUI() {
  const helpTemplate = useHelpTemplate('admin');
  const [activeTab, setActiveTab] = useState('customize');
  const [widgets, setWidgets] = useState([
    { id: 'widget-compliance-metrics', name: 'Compliance Metrics', enabled: true, size: 'medium' },
    { id: 'widget-trending-violations', name: 'Trending Violations', enabled: true, size: 'small' },
    { id: 'widget-regulatory-deadlines', name: 'Regulatory Deadlines', enabled: true, size: 'medium' },
    { id: 'widget-risk-distribution', name: 'Risk Distribution', enabled: true, size: 'large' },
  ]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Layout className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Dashboard Customization</h1>
          </div>
          <p className="text-gray-600">
            Customize your dashboard with drag-and-drop widgets
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="customize">Customize</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="widgets">Available Widgets</TabsTrigger>
          </TabsList>

          {/* Customize Tab */}
          <TabsContent value="customize" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Dashboard Layout</CardTitle>
                    <CardDescription>Drag and drop to rearrange widgets</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Reset to Default
                    </Button>
                    <Button className="bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                      <Download className="h-4 w-4 mr-2" />
                      Save Layout
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Grid Layout Visualization */}
                <div className="border rounded-lg p-4 bg-gray-50">
                  <div className="grid grid-cols-3 gap-4">
                    {widgets.map((widget) => (
                      <div
                        key={widget.id}
                        className={`border-2 border-dashed border-blue-400 rounded-lg p-4 bg-white cursor-move hover:shadow-lg transition-shadow ${
                          !widget.enabled ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <p className="font-semibold text-sm">{widget.name}</p>
                          <Badge className="bg-blue-600">{widget.size}</Badge>
                        </div>
                        <div className="h-20 bg-gray-100 rounded flex items-center justify-center">
                          <BarChart3 className="h-8 w-8 text-gray-400" />
                        </div>
                        <div className="flex gap-2 mt-3">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-8"
                            onClick={() => {
                              setWidgets(
                                widgets.map((w) =>
                                  w.id === widget.id ? { ...w, enabled: !w.enabled } : w
                                )
                              );
                            }}
                          >
                            {widget.enabled ? (
                              <>
                                <EyeOff className="h-3 w-3 mr-1" />
                                Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3 mr-1" />
                                Show
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                            onClick={() => {
                              setWidgets(widgets.filter((w) => w.id !== widget.id));
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    {/* Add Widget Button */}
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 bg-gray-50 flex items-center justify-center cursor-pointer hover:bg-gray-100">
                      <Button variant="ghost" className="flex flex-col items-center">
                        <Plus className="h-8 w-8 mb-2" />
                        <span className="text-xs">Add Widget</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Layout Settings */}
                <div className="border rounded-lg p-4">
                  <p className="font-semibold mb-3">Layout Settings</p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-semibold">Columns</label>
                      <select className="w-full mt-1 px-3 py-2 border rounded-lg">
                        <option>2 Columns</option>
                        <option selected>3 Columns</option>
                        <option>4 Columns</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-sm font-semibold">Row Height</label>
                      <input
                        type="range"
                        min="200"
                        max="400"
                        defaultValue="300"
                        className="w-full"
                      />
                      <p className="text-xs text-gray-600 mt-1">300px</p>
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
                <CardTitle>Dashboard Templates</CardTitle>
                <CardDescription>Pre-configured layouts for different roles</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'Admin Dashboard',
                    description: 'Complete compliance overview',
                    role: 'Admin',
                    widgets: 6,
                  },
                  {
                    name: 'Compliance Officer Dashboard',
                    description: 'Focused view for compliance officers',
                    role: 'Compliance Officer',
                    widgets: 4,
                  },
                  {
                    name: 'Loan Officer Dashboard',
                    description: 'Risk and training focused',
                    role: 'Loan Officer',
                    widgets: 3,
                  },
                ].map((template) => (
                  <div key={template.name} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{template.name}</p>
                        <p className="text-sm text-gray-600">{template.description}</p>
                      </div>
                      <Badge className="bg-blue-600">{template.role}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">{template.widgets} widgets</span>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                        Apply Template
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Available Widgets Tab */}
          <TabsContent value="widgets" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Available Widgets</CardTitle>
                <CardDescription>Add these widgets to your dashboard</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'Compliance Metrics',
                    category: 'Compliance',
                    description: 'Real-time compliance violations',
                    size: 'Medium',
                  },
                  {
                    name: 'Trending Violations',
                    category: 'Compliance',
                    description: 'Top violations this month',
                    size: 'Small',
                  },
                  {
                    name: 'Regulatory Deadlines',
                    category: 'Regulatory',
                    description: 'Upcoming compliance deadlines',
                    size: 'Medium',
                  },
                  {
                    name: 'Officer Workload',
                    category: 'Team',
                    description: 'Task distribution',
                    size: 'Medium',
                  },
                  {
                    name: 'Risk Distribution',
                    category: 'Risk',
                    description: 'Portfolio risk distribution',
                    size: 'Large',
                  },
                  {
                    name: 'Recent Activity',
                    category: 'Activity',
                    description: 'Latest compliance activities',
                    size: 'Medium',
                  },
                  {
                    name: 'Training Progress',
                    category: 'Training',
                    description: 'Staff training completion',
                    size: 'Small',
                  },
                  {
                    name: 'Audit Trail',
                    category: 'Audit',
                    description: 'Recent audit events',
                    size: 'Medium',
                  },
                ].map((widget) => (
                  <div key={widget.name} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold">{widget.name}</p>
                        <p className="text-sm text-gray-600">{widget.description}</p>
                      </div>
                      <Badge className="bg-gray-600">{widget.category}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Size: {widget.size}</span>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Add
                      </Button>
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
