'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileText, Download, Share2, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceReportGenerationUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('generate');
  const [selectedFormat, setSelectedFormat] = useState('summary');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateReport = () => {
    setIsGenerating(true);
    setTimeout(() => setIsGenerating(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <FileText className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Compliance Report Generation</h1>
          </div>
          <p className="text-gray-600">Automatically generate compliance summary reports from chatbot conversations</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="generate">Generate</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="schedule">Schedule</TabsTrigger>
          </TabsList>

          {/* Generate Tab */}
          <TabsContent value="generate" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Report Generation Form */}
              <div className="lg:col-span-2 space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Generate New Report</CardTitle>
                    <CardDescription>Create a compliance summary from conversation transcript</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Conversation Selection */}
                    <div>
                      <label className="block text-sm font-semibold mb-2">Select Conversation</label>
                      <select className="w-full border rounded-lg p-2">
                        <option>TRID Disclosure Questions (conv-001)</option>
                        <option>Fair Lending Best Practices (conv-002)</option>
                        <option>State-Specific Requirements (conv-003)</option>
                      </select>
                    </div>

                    {/* Report Format */}
                    <div>
                      <label className="block text-sm font-semibold mb-3">Report Format</label>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { id: 'summary', label: 'Summary', desc: '2-3 pages' },
                          { id: 'detailed', label: 'Detailed', desc: '5-10 pages' },
                          { id: 'executive', label: 'Executive', desc: '1-2 pages' },
                        ].map((format) => (
                          <button
                            key={format.id}
                            onClick={() => setSelectedFormat(format.id)}
                            className={`p-3 border rounded-lg text-center transition ${
                              selectedFormat === format.id
                                ? 'border-blue-600 bg-blue-50'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <p className="font-semibold text-sm">{format.label}</p>
                            <p className="text-xs text-gray-600">{format.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Options */}
                    <div className="space-y-2">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="w-4 h-4" />
                        <span className="text-sm">Include Recommendations</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="w-4 h-4" />
                        <span className="text-sm">Include Risk Assessment</span>
                      </label>
                    </div>

                    {/* Generate Button */}
                    <Button
                      onClick={handleGenerateReport}
                      disabled={isGenerating}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {isGenerating ? 'Generating...' : 'Generate Report'}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Report Preview */}
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Latest Report</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="bg-blue-50 rounded-lg p-3">
                      <p className="font-semibold text-sm mb-1">TRID Compliance Summary</p>
                      <p className="text-xs text-gray-600 mb-3">Generated 2 hours ago</p>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-gray-600">Compliance Score</span>
                          <Badge className="bg-green-600">92%</Badge>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-gray-600">Risk Level</span>
                          <Badge className="bg-green-600">Low</Badge>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-gray-600">Topics Found</span>
                          <Badge variant="outline">3</Badge>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Button variant="outline" className="w-full justify-start">
                        <Download className="h-4 w-4 mr-2" />
                        Download PDF
                      </Button>
                      <Button variant="outline" className="w-full justify-start">
                        <Download className="h-4 w-4 mr-2" />
                        Download Excel
                      </Button>
                      <Button variant="outline" className="w-full justify-start">
                        <Share2 className="h-4 w-4 mr-2" />
                        Share Report
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Report Content Preview */}
            <Card>
              <CardHeader>
                <CardTitle>Report Preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-white border rounded-lg p-6 space-y-4">
                  <div>
                    <h3 className="font-semibold mb-2">Key Compliance Topics</h3>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>TRID Disclosure Requirements</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Fair Lending Compliance</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Documentation Standards</span>
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-2">Identified Risks</h3>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-600 mt-0.5 flex-shrink-0" />
                        <span>Potential disclosure timing violation</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                        <span>Incomplete loan file documentation</span>
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-2">Top Recommendations</h3>
                    <ol className="space-y-2 text-sm list-decimal list-inside">
                      <li>Implement automated Loan Estimate delivery system</li>
                      <li>Establish fair lending monitoring program</li>
                      <li>Conduct staff compliance training</li>
                    </ol>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    title: 'TRID Compliance Summary',
                    date: '2026-03-03 10:00 AM',
                    score: 92,
                    format: 'Summary',
                  },
                  {
                    title: 'Fair Lending Analysis',
                    date: '2026-03-02 2:00 PM',
                    score: 88,
                    format: 'Detailed',
                  },
                  {
                    title: 'Documentation Review',
                    date: '2026-03-01 9:30 AM',
                    score: 85,
                    format: 'Executive',
                  },
                ].map((report, idx) => (
                  <div key={idx} className="border rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{report.title}</p>
                        <p className="text-sm text-gray-600">{report.date}</p>
                      </div>
                      <Badge className="bg-green-600">{report.score}%</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        <Download className="h-3 w-3 mr-1" />
                        PDF
                      </Button>
                      <Button size="sm" variant="outline">
                        <Share2 className="h-3 w-3 mr-1" />
                        Share
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Reports', value: '156' },
                { label: 'This Month', value: '42' },
                { label: 'Avg Score', value: '89.5%' },
                { label: 'High Risk', value: '12' },
              ].map((stat) => (
                <Card key={stat.label}>
                  <CardContent className="pt-6">
                    <p className="text-sm text-gray-600 mb-1">{stat.label}</p>
                    <p className="text-2xl font-bold">{stat.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Most Common Topics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { topic: 'TRID', mentions: 145 },
                  { topic: 'Fair Lending', mentions: 98 },
                  { topic: 'Documentation', mentions: 87 },
                ].map((item) => (
                  <div key={item.topic} className="flex justify-between items-center">
                    <span className="text-sm">{item.topic}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${(item.mentions / 145) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold">{item.mentions}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedule Tab */}
          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Schedule Automated Reports</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">Frequency</label>
                  <select className="w-full border rounded-lg p-2">
                    <option>Daily</option>
                    <option>Weekly</option>
                    <option>Monthly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">Report Format</label>
                  <select className="w-full border rounded-lg p-2">
                    <option>Summary</option>
                    <option>Detailed</option>
                    <option>Executive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">Recipients</label>
                  <input
                    type="email"
                    placeholder="Enter email addresses (comma separated)"
                    className="w-full border rounded-lg p-2"
                  />
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  Schedule Reports
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
