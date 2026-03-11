'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, Award, BarChart3 } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceBenchmarkingUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Benchmarking Dashboard</h1>
        <p className="text-gray-600 mt-2">Compare your compliance metrics against industry averages and peers</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="peers">Peer Comparison</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="positioning">Positioning</TabsTrigger>
          <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Overall Performance</CardTitle>
                <CardDescription>Your compliance metrics vs industry benchmarks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-4 gap-4">
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">96.4%</p>
                    <p className="text-xs text-gray-600">Your Compliance Rate</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">94.2%</p>
                    <p className="text-xs text-gray-600">Industry Average</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-2xl font-bold">95.8%</p>
                    <p className="text-xs text-gray-600">Peer Average</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center bg-green-50">
                    <p className="text-2xl font-bold">72nd</p>
                    <p className="text-xs text-gray-600">Percentile Rank</p>
                  </div>
                </div>

                <div className="p-4 border rounded-lg bg-blue-50">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        <Award className="h-4 w-4 text-blue-600" />
                        Performance Rating
                      </p>
                      <p className="text-sm text-gray-600">Above Average</p>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">Improving</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Key Metrics Comparison</CardTitle>
                <CardDescription>Top metrics vs industry benchmarks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    metric: 'Overall Compliance Rate',
                    your: 96.4,
                    industry: 94.2,
                    peer: 95.8,
                    advantage: 2.2,
                  },
                  {
                    metric: 'Fair Lending Violations',
                    your: 0.8,
                    industry: 1.2,
                    peer: 1.0,
                    advantage: 0.4,
                  },
                  {
                    metric: 'Disclosure Errors',
                    your: 0.6,
                    industry: 0.9,
                    peer: 0.8,
                    advantage: 0.3,
                  },
                  {
                    metric: 'Documentation Completeness',
                    your: 98.2,
                    industry: 96.5,
                    peer: 97.1,
                    advantage: 1.7,
                  },
                ].map((item) => (
                  <div key={item.metric} className="p-3 border rounded-lg">
                    <p className="font-medium text-sm mb-2">{item.metric}</p>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Your Value</p>
                        <p className="font-bold">{item.your}%</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Industry Avg</p>
                        <p className="font-bold">{item.industry}%</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Advantage</p>
                        <p className="font-bold text-green-600">+{item.advantage}%</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Peer Comparison Tab */}
        <TabsContent value="peers">
          <Card>
            <CardHeader>
              <CardTitle>Peer Institution Comparison</CardTitle>
              <CardDescription>Ranked by compliance performance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  rank: 1,
                  name: 'Top Performer Inc',
                  compliance: 98.5,
                  fairLending: 99.2,
                  disclosure: 99.1,
                  documentation: 99.5,
                  gap: 2.1,
                },
                {
                  rank: 2,
                  name: 'Your Institution',
                  compliance: 96.4,
                  fairLending: 99.2,
                  disclosure: 99.4,
                  documentation: 98.2,
                  gap: 0,
                  highlight: true,
                },
                {
                  rank: 3,
                  name: 'Peer Bank A',
                  compliance: 95.8,
                  fairLending: 98.5,
                  disclosure: 98.9,
                  documentation: 97.8,
                  gap: -0.6,
                },
                {
                  rank: 4,
                  name: 'Peer Bank B',
                  compliance: 94.2,
                  fairLending: 97.8,
                  disclosure: 98.1,
                  documentation: 96.5,
                  gap: -2.2,
                },
              ].map((item) => (
                <div
                  key={item.rank}
                  className={`p-4 border rounded-lg ${item.highlight ? 'bg-blue-50 border-blue-200' : ''}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">#{item.rank} - {item.name}</p>
                      <p className="text-sm text-gray-600">Overall Compliance: {item.compliance}%</p>
                    </div>
                    {item.gap === 0 ? (
                      <Badge className="bg-blue-100 text-blue-800">You</Badge>
                    ) : (
                      <Badge className={item.gap > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}>
                        {item.gap > 0 ? '+' : ''}{item.gap}%
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Fair Lending</p>
                      <p className="font-medium">{item.fairLending}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Disclosure</p>
                      <p className="font-medium">{item.disclosure}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Documentation</p>
                      <p className="font-medium">{item.documentation}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Industry Benchmarks</CardTitle>
                <CardDescription>Statistical distribution of compliance metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    metric: 'Overall Compliance Rate',
                    avg: 94.2,
                    median: 94.5,
                    p25: 91.2,
                    p75: 96.8,
                    top: 97.5,
                  },
                  {
                    metric: 'Fair Lending Violations',
                    avg: 1.2,
                    median: 1.0,
                    p25: 0.5,
                    p75: 1.8,
                    top: 0.2,
                  },
                  {
                    metric: 'Disclosure Errors',
                    avg: 0.9,
                    median: 0.8,
                    p25: 0.3,
                    p75: 1.4,
                    top: 0.1,
                  },
                ].map((item) => (
                  <div key={item.metric} className="p-4 border rounded-lg">
                    <p className="font-medium mb-3">{item.metric}</p>
                    <div className="grid grid-cols-5 gap-2 text-sm">
                      <div>
                        <p className="text-gray-600 text-xs">25th %ile</p>
                        <p className="font-medium">{item.p25}</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">Median</p>
                        <p className="font-medium">{item.median}</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">Average</p>
                        <p className="font-medium">{item.avg}</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">75th %ile</p>
                        <p className="font-medium">{item.p75}</p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-xs">Top Quartile</p>
                        <p className="font-medium">{item.top}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cost Benchmarking</CardTitle>
                <CardDescription>Compliance spending comparison</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { category: 'Staffing', your: '$450K', industry: '$520K', savings: '-13%' },
                  { category: 'Technology', your: '$180K', industry: '$150K', savings: '+20%' },
                  { category: 'Training', your: '$75K', industry: '$85K', savings: '-12%' },
                  { category: 'Consulting', your: '$120K', industry: '$95K', savings: '+26%' },
                ].map((item) => (
                  <div key={item.category} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-sm">{item.category}</p>
                      <Badge className="bg-gray-100 text-gray-800">{item.savings}</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-2 text-sm">
                      <div>
                        <p className="text-gray-600">Your Spend</p>
                        <p className="font-medium">{item.your}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Industry Avg</p>
                        <p className="font-medium">{item.industry}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Positioning Tab */}
        <TabsContent value="positioning">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Competitive Positioning</CardTitle>
                <CardDescription>Your strengths and improvement areas</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 border rounded-lg bg-green-50">
                  <p className="font-medium mb-3 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    Strengths
                  </p>
                  <div className="space-y-2">
                    {[
                      {
                        area: 'Documentation Completeness',
                        your: 98.2,
                        industry: 96.5,
                        advantage: 1.7,
                      },
                      {
                        area: 'Disclosure Accuracy',
                        your: 99.4,
                        industry: 98.1,
                        advantage: 1.3,
                      },
                      {
                        area: 'APR Calculation Accuracy',
                        your: 99.8,
                        industry: 98.5,
                        advantage: 1.3,
                      },
                    ].map((item) => (
                      <div key={item.area} className="text-sm">
                        <p className="font-medium">{item.area}</p>
                        <p className="text-gray-600">
                          Your {item.your}% vs Industry {item.industry}% (+{item.advantage}%)
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 border rounded-lg bg-yellow-50">
                  <p className="font-medium mb-3">Improvement Opportunities</p>
                  <div className="space-y-2">
                    {[
                      {
                        area: 'Fair Lending Consistency',
                        your: 99.2,
                        industry: 99.8,
                        gap: -0.6,
                      },
                      {
                        area: 'Pricing Disparity Documentation',
                        your: 94.2,
                        industry: 95.5,
                        gap: -1.3,
                      },
                    ].map((item) => (
                      <div key={item.area} className="text-sm">
                        <p className="font-medium">{item.area}</p>
                        <p className="text-gray-600">
                          Your {item.your}% vs Industry {item.industry}% ({item.gap}%)
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Strategic Opportunities</CardTitle>
                <CardDescription>Recommended initiatives</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    opportunity: 'Implement automated fair lending checks',
                    impact: '2-3% improvement',
                    effort: 'Medium',
                  },
                  {
                    opportunity: 'Deploy AI-powered disclosure generation',
                    impact: '1-2% improvement',
                    effort: 'High',
                  },
                  {
                    opportunity: 'Create pricing justification dashboard',
                    impact: '3-5% improvement',
                    effort: 'Low',
                  },
                ].map((item) => (
                  <div key={item.opportunity} className="p-3 border rounded-lg">
                    <p className="font-medium text-sm mb-2">{item.opportunity}</p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Expected Impact: {item.impact}</span>
                      <Badge className="bg-blue-100 text-blue-800">{item.effort}</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Recommendations Tab */}
        <TabsContent value="recommendations">
          <Card>
            <CardHeader>
              <CardTitle>Best Practice Recommendations</CardTitle>
              <CardDescription>Implemented by top performers in your peer group</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  area: 'Fair Lending',
                  recommendation: 'Implement automated fair lending checks at loan origination',
                  implementedBy: 'Top Performers',
                  expectedImprovement: '2-3% compliance rate increase',
                  cost: 'Medium',
                  timeline: '3-6 months',
                },
                {
                  area: 'Disclosure Accuracy',
                  recommendation: 'Deploy AI-powered disclosure generation and validation',
                  implementedBy: 'Top Performers',
                  expectedImprovement: '1-2% accuracy increase',
                  cost: 'High',
                  timeline: '6-12 months',
                },
                {
                  area: 'Pricing Transparency',
                  recommendation: 'Create pricing justification dashboard for loan officers',
                  implementedBy: 'Above Average Performers',
                  expectedImprovement: '3-5% pricing disparity reduction',
                  cost: 'Low',
                  timeline: '1-3 months',
                },
                {
                  area: 'Training Effectiveness',
                  recommendation: 'Implement gamified compliance training with certification tracking',
                  implementedBy: 'Top Performers',
                  expectedImprovement: '15-20% training completion increase',
                  cost: 'Medium',
                  timeline: '2-4 months',
                },
              ].map((item) => (
                <div key={item.area} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-medium">{item.area}</p>
                    <Badge className="bg-purple-100 text-purple-800">{item.implementedBy}</Badge>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">{item.recommendation}</p>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Expected Impact</p>
                      <p className="font-medium">{item.expectedImprovement}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Implementation Cost</p>
                      <p className="font-medium">{item.cost}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Timeline</p>
                      <p className="font-medium">{item.timeline}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="mt-3">
                    Learn More
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
