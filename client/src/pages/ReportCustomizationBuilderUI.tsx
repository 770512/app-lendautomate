'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Trash2, Eye, Download, Upload } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ReportCustomizationBuilderUI() {
  const helpTemplate = useHelpTemplate('reports');
  const [activeTab, setActiveTab] = useState('templates');
  const [selectedTemplate, setSelectedTemplate] = useState('custom-001');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Report Customization Builder</h1>
          <p className="text-gray-600">Create and manage custom report templates</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="builder">Builder</TabsTrigger>
            <TabsTrigger value="components">Components</TabsTrigger>
          </TabsList>

          {/* Templates Tab */}
          <TabsContent value="templates" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Custom Templates</h2>
              <Button className="bg-blue-600 hover:bg-blue-700">Create New Template</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  id: 'custom-001',
                  name: 'Executive Dashboard Report',
                  desc: 'Customized for executive team',
                  sections: 4,
                  metrics: 6,
                  usage: 12,
                },
                {
                  id: 'custom-002',
                  name: 'Regulatory Submission Report',
                  desc: 'CFPB and OCC regulatory format',
                  sections: 7,
                  metrics: 8,
                  usage: 5,
                },
                {
                  id: 'custom-003',
                  name: 'Officer Performance Report',
                  desc: 'Individual officer metrics',
                  sections: 5,
                  metrics: 5,
                  usage: 8,
                },
              ].map((template) => (
                <Card
                  key={template.id}
                  className={`cursor-pointer transition ${
                    selectedTemplate === template.id ? 'border-blue-600 bg-blue-50' : ''
                  }`}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <CardHeader>
                    <CardTitle className="text-lg">{template.name}</CardTitle>
                    <CardDescription>{template.desc}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
                      <div>
                        <p className="text-gray-600">Sections</p>
                        <p className="font-bold">{template.sections}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Metrics</p>
                        <p className="font-bold">{template.metrics}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Usage</p>
                        <p className="font-bold">{template.usage}x</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs flex-1">
                        <Eye className="h-3 w-3 mr-1" />
                        Preview
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs flex-1">
                        <Copy className="h-3 w-3 mr-1" />
                        Clone
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs text-red-600">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Builder Tab */}
          <TabsContent value="builder" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Template Builder</CardTitle>
                <CardDescription>Drag and drop to customize your report template</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Template Name */}
                <div>
                  <label className="block text-sm font-semibold mb-2">Template Name</label>
                  <input
                    type="text"
                    placeholder="Enter template name"
                    className="w-full px-3 py-2 border rounded-lg"
                    defaultValue="Executive Dashboard Report"
                  />
                </div>

                {/* Header Configuration */}
                <div>
                  <label className="block text-sm font-semibold mb-3">Header</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { id: 'h1', name: 'Standard Header', preview: 'Company Logo | Title' },
                      { id: 'h2', name: 'Minimal Header', preview: 'Title Only' },
                      { id: 'h3', name: 'Executive Header', preview: 'Logo | Confidential' },
                    ].map((header) => (
                      <button
                        key={header.id}
                        className="p-3 border rounded-lg hover:bg-blue-50 text-left"
                      >
                        <p className="font-semibold text-sm">{header.name}</p>
                        <p className="text-xs text-gray-600 mt-1">{header.preview}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sections */}
                <div>
                  <label className="block text-sm font-semibold mb-3">Report Sections</label>
                  <div className="space-y-2 mb-3">
                    {[
                      { name: 'Executive Summary', required: true },
                      { name: 'Key Metrics', required: true },
                      { name: 'Violations Analysis', required: false },
                      { name: 'Officer Performance', required: false },
                      { name: 'Geographic Analysis', required: false },
                    ].map((section, idx) => (
                      <label key={idx} className="flex items-center gap-3 p-2 border rounded-lg">
                        <input type="checkbox" defaultChecked className="w-4 h-4" />
                        <span className="text-sm">{section.name}</span>
                        {section.required && <Badge className="text-xs">Required</Badge>}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Metrics */}
                <div>
                  <label className="block text-sm font-semibold mb-3">Metrics to Include</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {[
                      'Compliance Score',
                      'Total Violations',
                      'Remediation Rate',
                      'Training Completion',
                      'Fair Lending Score',
                      'TRID Compliance',
                    ].map((metric, idx) => (
                      <label key={idx} className="flex items-center gap-3">
                        <input type="checkbox" defaultChecked className="w-4 h-4" />
                        <span className="text-sm">{metric}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Color Scheme */}
                <div>
                  <label className="block text-sm font-semibold mb-3">Color Scheme</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { name: 'Professional Blue', colors: ['#003366', '#0066CC', '#CCCCCC'] },
                      { name: 'Green Compliance', colors: ['#006633', '#00CC66', '#CCFFCC'] },
                      { name: 'Corporate Gray', colors: ['#333333', '#666666', '#CCCCCC'] },
                    ].map((scheme, idx) => (
                      <button
                        key={idx}
                        className="p-3 border rounded-lg hover:bg-gray-50 text-left"
                      >
                        <p className="font-semibold text-sm mb-2">{scheme.name}</p>
                        <div className="flex gap-1">
                          {scheme.colors.map((color, cidx) => (
                            <div
                              key={cidx}
                              className="w-6 h-6 rounded border"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button className="bg-blue-600 hover:bg-blue-700">
                    <Eye className="h-4 w-4 mr-2" />
                    Preview
                  </Button>
                  <Button className="bg-green-600 hover:bg-green-700">Save Template</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Components Tab */}
          <TabsContent value="components" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Headers */}
              <Card>
                <CardHeader>
                  <CardTitle>Headers</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { id: 'h1', name: 'Standard Header' },
                    { id: 'h2', name: 'Minimal Header' },
                    { id: 'h3', name: 'Executive Header' },
                  ].map((header) => (
                    <div key={header.id} className="p-3 border rounded-lg hover:bg-gray-50">
                      <p className="font-semibold text-sm">{header.name}</p>
                      <Button variant="ghost" size="sm" className="text-xs mt-2">
                        <Copy className="h-3 w-3 mr-1" />
                        Use
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Footers */}
              <Card>
                <CardHeader>
                  <CardTitle>Footers</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { id: 'f1', name: 'Standard Footer' },
                    { id: 'f2', name: 'Legal Footer' },
                    { id: 'f3', name: 'Minimal Footer' },
                  ].map((footer) => (
                    <div key={footer.id} className="p-3 border rounded-lg hover:bg-gray-50">
                      <p className="font-semibold text-sm">{footer.name}</p>
                      <Button variant="ghost" size="sm" className="text-xs mt-2">
                        <Copy className="h-3 w-3 mr-1" />
                        Use
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Import/Export */}
            <Card>
              <CardHeader>
                <CardTitle>Import/Export</CardTitle>
              </CardHeader>
              <CardContent className="flex gap-3">
                <Button variant="outline" className="flex-1">
                  <Upload className="h-4 w-4 mr-2" />
                  Import Template
                </Button>
                <Button variant="outline" className="flex-1">
                  <Download className="h-4 w-4 mr-2" />
                  Export Template
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
