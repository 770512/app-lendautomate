'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GripVertical, Trash2, Settings, Plus } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function DashboardCustomizationUI() {
  const helpTemplate = useHelpTemplate('admin');
  const [activeTab, setActiveTab] = useState('customize');
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Dashboard Customization</h1>
        <p className="text-gray-600 mt-2">Create custom compliance dashboards with drag-and-drop widgets</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="customize">Customize</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="layouts">My Layouts</TabsTrigger>
          <TabsTrigger value="widgets">Widgets</TabsTrigger>
        </TabsList>

        {/* Customize Tab */}
        <TabsContent value="customize">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Current Dashboard Layout</CardTitle>
                <CardDescription>Drag to reorder, click settings to configure</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'widget-1',
                    title: 'Overall Compliance Rate',
                    type: 'metrics',
                    size: 'small',
                  },
                  {
                    id: 'widget-2',
                    title: 'Violations Trend',
                    type: 'charts',
                    size: 'large',
                  },
                  {
                    id: 'widget-3',
                    title: 'High-Risk Loans',
                    type: 'alerts',
                    size: 'medium',
                  },
                  {
                    id: 'widget-4',
                    title: 'Pending Remediations',
                    type: 'actions',
                    size: 'small',
                  },
                ].map((widget) => (
                  <div key={widget.id} className="p-4 border rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <GripVertical className="h-5 w-5 text-gray-400 cursor-grab" />
                      <div>
                        <p className="font-medium">{widget.title}</p>
                        <p className="text-sm text-gray-600">
                          {widget.type} • {widget.size}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        <Settings className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Add Widgets</CardTitle>
                <CardDescription>Select widgets to add to your dashboard</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { name: 'Officer Performance', type: 'metrics' },
                  { name: 'State Heat Map', type: 'maps' },
                  { name: 'Regulatory Deadlines', type: 'alerts' },
                  { name: 'Training Progress', type: 'metrics' },
                ].map((widget) => (
                  <div key={widget.name} className="p-3 border rounded-lg flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{widget.name}</p>
                      <p className="text-xs text-gray-600">{widget.type}</p>
                    </div>
                    <Button size="sm" className="gap-1">
                      <Plus className="h-4 w-4" />
                      Add
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button className="flex-1">Save Layout</Button>
              <Button variant="outline" className="flex-1">
                Reset to Default
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates">
          <div className="space-y-4">
            {[
              {
                id: 'template-compliance',
                name: 'Compliance Officer Dashboard',
                description: 'Focus on violations, remediations, and high-risk loans',
                widgets: 5,
              },
              {
                id: 'template-executive',
                name: 'Executive Dashboard',
                description: 'High-level metrics and trends for leadership',
                widgets: 5,
              },
              {
                id: 'template-training',
                name: 'Training Manager Dashboard',
                description: 'Focus on training progress and certifications',
                widgets: 4,
              },
              {
                id: 'template-regulatory',
                name: 'Regulatory Compliance Dashboard',
                description: 'Regulatory deadlines and filing status',
                widgets: 5,
              },
            ].map((template) => (
              <Card
                key={template.id}
                className={`cursor-pointer transition ${selectedTemplate === template.id ? 'border-blue-500 bg-blue-50' : ''}`}
                onClick={() => setSelectedTemplate(template.id)}
              >
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium">{template.name}</p>
                      <p className="text-sm text-gray-600 mt-1">{template.description}</p>
                      <p className="text-xs text-gray-500 mt-2">{template.widgets} widgets</p>
                    </div>
                    <Button
                      size="sm"
                      variant={selectedTemplate === template.id ? 'default' : 'outline'}
                    >
                      {selectedTemplate === template.id ? 'Selected' : 'Select'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            <Button className="w-full">Apply Selected Template</Button>
          </div>
        </TabsContent>

        {/* Layouts Tab */}
        <TabsContent value="layouts">
          <Card>
            <CardHeader>
              <CardTitle>Your Dashboard Layouts</CardTitle>
              <CardDescription>Manage your custom dashboard configurations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 'layout-001',
                  name: 'Default Compliance Dashboard',
                  isDefault: true,
                  widgets: 4,
                  createdAt: '30 days ago',
                },
                {
                  id: 'layout-002',
                  name: 'Executive Summary',
                  isDefault: false,
                  widgets: 5,
                  createdAt: '14 days ago',
                },
                {
                  id: 'layout-003',
                  name: 'Training Focus',
                  isDefault: false,
                  widgets: 4,
                  createdAt: '7 days ago',
                },
              ].map((layout) => (
                <div key={layout.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        {layout.name}
                        {layout.isDefault && <Badge className="bg-blue-100 text-blue-800">Default</Badge>}
                      </p>
                      <p className="text-sm text-gray-600">{layout.widgets} widgets • Created {layout.createdAt}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline">
                      Use Layout
                    </Button>
                    <Button size="sm" variant="outline">
                      Edit
                    </Button>
                    {!layout.isDefault && (
                      <Button size="sm" variant="outline" className="text-red-600">
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <Button className="w-full gap-2">
                <Plus className="h-4 w-4" />
                Create New Layout
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Widgets Tab */}
        <TabsContent value="widgets">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Available Widgets</CardTitle>
                <CardDescription>All widgets you can add to your dashboard</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'compliance-rate',
                    name: 'Compliance Rate',
                    category: 'metrics',
                    sizes: ['small', 'medium'],
                  },
                  {
                    id: 'violations-trend',
                    name: 'Violations Trend',
                    category: 'charts',
                    sizes: ['medium', 'large'],
                  },
                  {
                    id: 'high-risk-loans',
                    name: 'High-Risk Loans',
                    category: 'alerts',
                    sizes: ['medium', 'large'],
                  },
                  {
                    id: 'officer-performance',
                    name: 'Officer Performance',
                    category: 'metrics',
                    sizes: ['medium', 'large'],
                  },
                  {
                    id: 'state-heat-map',
                    name: 'State Heat Map',
                    category: 'maps',
                    sizes: ['large'],
                  },
                  {
                    id: 'regulatory-deadlines',
                    name: 'Regulatory Deadlines',
                    category: 'alerts',
                    sizes: ['medium'],
                  },
                ].map((widget) => (
                  <div key={widget.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{widget.name}</p>
                        <p className="text-sm text-gray-600">{widget.category}</p>
                      </div>
                      <Badge className="bg-gray-100 text-gray-800">{widget.sizes.join(', ')}</Badge>
                    </div>
                    <Button size="sm" className="w-full">
                      Preview
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Widget Configuration Tips</CardTitle>
                <CardDescription>Best practices for dashboard customization</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>• <strong>Small widgets</strong> are best for single metrics or KPIs</p>
                <p>• <strong>Medium widgets</strong> work well for detailed metrics or small charts</p>
                <p>• <strong>Large widgets</strong> are ideal for complex visualizations and maps</p>
                <p>• Drag widgets to reorder them on your dashboard</p>
                <p>• Click settings to customize widget parameters</p>
                <p>• Save multiple layouts for different roles or use cases</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
