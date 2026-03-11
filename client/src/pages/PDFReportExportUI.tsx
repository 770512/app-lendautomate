'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  FileText,
  Download,
  Mail,
  Clock,
  CheckCircle,
  AlertCircle,
  BarChart3,
  Settings,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function PDFReportExportUI() {
  const helpTemplate = useHelpTemplate('reports');
  const [activeTab, setActiveTab] = useState('generate');
  const [selectedTemplate, setSelectedTemplate] = useState('template-full');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">PDF Report Export</h1>
          <p className="text-gray-600">Generate and export compliance metrics reports</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="generate">Generate</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Generate Tab */}
          <TabsContent value="generate" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Quick Generate */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Quick Generate</CardTitle>
                  <CardDescription>Create a compliance report instantly</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold mb-3">Report Type</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        { id: 'full', label: 'Full Report', icon: '📊' },
                        { id: 'executive', label: 'Executive Summary', icon: '📋' },
                        { id: 'violations', label: 'Violation Analysis', icon: '⚠️' },
                        { id: 'officer', label: 'Officer Performance', icon: '👤' },
                        { id: 'trends', label: 'Trend Analysis', icon: '📈' },
                        { id: 'regulatory', label: 'Regulatory Compliance', icon: '🏛️' },
                      ].map((type) => (
                        <button
                          key={type.id}
                          className="p-3 border rounded-lg hover:bg-blue-50 hover:border-blue-300 transition text-left"
                        >
                          <div className="text-2xl mb-1">{type.icon}</div>
                          <p className="font-semibold text-sm">{type.label}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-3">Date Range</label>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                      {['Today', 'Week', 'Month', 'Quarter', 'Year'].map((range) => (
                        <button
                          key={range}
                          className="p-2 border rounded-lg hover:bg-blue-50 text-sm font-medium"
                        >
                          {range}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="flex items-center gap-3">
                      <input type="checkbox" defaultChecked className="w-4 h-4" />
                      <span className="text-sm">Include charts and visualizations</span>
                    </label>
                    <label className="flex items-center gap-3">
                      <input type="checkbox" defaultChecked className="w-4 h-4" />
                      <span className="text-sm">Include detailed analysis</span>
                    </label>
                    <label className="flex items-center gap-3">
                      <input type="checkbox" defaultChecked className="w-4 h-4" />
                      <span className="text-sm">Include trend forecasts</span>
                    </label>
                    <label className="flex items-center gap-3">
                      <input type="checkbox" className="w-4 h-4" />
                      <span className="text-sm">Digital signature</span>
                    </label>
                  </div>

                  <Button
                    onClick={handleGenerateReport}
                    disabled={isGenerating}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isGenerating ? (
                      <>
                        <Clock className="h-4 w-4 mr-2 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <FileText className="h-4 w-4 mr-2" />
                        Generate Report
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Recent Reports */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Recent Reports</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    {
                      name: 'Compliance Metrics',
                      date: 'Mar 3, 2026',
                      size: '3.2 MB',
                      status: 'ready',
                    },
                    {
                      name: 'Executive Summary',
                      date: 'Mar 2, 2026',
                      size: '1.1 MB',
                      status: 'ready',
                    },
                    {
                      name: 'Violation Analysis',
                      date: 'Mar 1, 2026',
                      size: '3.4 MB',
                      status: 'ready',
                    },
                  ].map((report, idx) => (
                    <div key={idx} className="p-2 border rounded-lg hover:bg-gray-50">
                      <div className="flex justify-between items-start mb-1">
                        <p className="text-sm font-semibold">{report.name}</p>
                        <Badge className="bg-green-600 text-xs">Ready</Badge>
                      </div>
                      <p className="text-xs text-gray-600">{report.date}</p>
                      <p className="text-xs text-gray-600">{report.size}</p>
                      <Button variant="ghost" size="sm" className="w-full mt-2 text-xs">
                        <Download className="h-3 w-3 mr-1" />
                        Download
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Templates Tab */}
          <TabsContent value="templates" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Templates</CardTitle>
                <CardDescription>Choose from pre-designed report templates</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'template-full',
                    name: 'Full Compliance Report',
                    description: 'Comprehensive report with all metrics and analysis',
                    sections: 8,
                    pages: 10,
                    size: '3-4 MB',
                  },
                  {
                    id: 'template-executive',
                    name: 'Executive Summary',
                    description: 'High-level overview for management',
                    sections: 4,
                    pages: 2,
                    size: '1-1.5 MB',
                  },
                  {
                    id: 'template-violations',
                    name: 'Violation Analysis',
                    description: 'Detailed violation breakdown and analysis',
                    sections: 8,
                    pages: 8,
                    size: '3-3.5 MB',
                  },
                  {
                    id: 'template-officer',
                    name: 'Officer Performance',
                    description: 'Individual or team performance analysis',
                    sections: 6,
                    pages: 5,
                    size: '2-2.5 MB',
                  },
                  {
                    id: 'template-trends',
                    name: 'Trend Analysis',
                    description: 'Historical trends and forecasts',
                    sections: 6,
                    pages: 6,
                    size: '2.5-3 MB',
                  },
                ].map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template.id)}
                    className={`w-full p-4 border rounded-lg text-left transition ${
                      selectedTemplate === template.id
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{template.name}</p>
                        <p className="text-sm text-gray-600">{template.description}</p>
                      </div>
                      {selectedTemplate === template.id && (
                        <CheckCircle className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    <div className="flex gap-4 text-xs text-gray-600">
                      <span>{template.sections} sections</span>
                      <span>{template.pages} pages</span>
                      <span>{template.size}</span>
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Scheduled Tab */}
          <TabsContent value="scheduled" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Scheduled Reports</CardTitle>
                <CardDescription>Manage automated report generation schedules</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    schedule: 'Daily at 8:00 AM',
                    reportType: 'Executive Summary',
                    recipients: 5,
                    status: 'active',
                  },
                  {
                    schedule: 'Weekly on Monday',
                    reportType: 'Full Compliance Report',
                    recipients: 8,
                    status: 'active',
                  },
                  {
                    schedule: 'Monthly on 1st',
                    reportType: 'Regulatory Compliance',
                    recipients: 3,
                    status: 'active',
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold text-sm">{item.schedule}</p>
                        <p className="text-sm text-gray-600">{item.reportType}</p>
                      </div>
                      <Badge className="bg-green-600">Active</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">{item.recipients} recipients</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        Pause
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  <Clock className="h-4 w-4 mr-2" />
                  Create Schedule
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report History</CardTitle>
                <CardDescription>View all generated reports</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    name: 'compliance-metrics-2026-03-03.pdf',
                    type: 'Full Report',
                    date: 'Mar 3, 2026 10:00 AM',
                    size: '3.2 MB',
                    downloads: 5,
                  },
                  {
                    name: 'executive-summary-2026-03-02.pdf',
                    type: 'Executive Summary',
                    date: 'Mar 2, 2026 2:00 PM',
                    size: '1.1 MB',
                    downloads: 8,
                  },
                  {
                    name: 'violation-analysis-2026-03-01.pdf',
                    type: 'Violation Analysis',
                    date: 'Mar 1, 2026 9:00 AM',
                    size: '3.4 MB',
                    downloads: 3,
                  },
                ].map((report, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold text-sm">{report.name}</p>
                        <p className="text-xs text-gray-600">{report.type}</p>
                      </div>
                      <Badge variant="outline">{report.downloads} downloads</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">{report.date}</p>
                    <p className="text-xs text-gray-600 mb-3">{report.size}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        <Download className="h-3 w-3 mr-1" />
                        Download
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Mail className="h-3 w-3 mr-1" />
                        Email
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        Delete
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
