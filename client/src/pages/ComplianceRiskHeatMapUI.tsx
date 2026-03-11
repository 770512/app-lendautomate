'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingDown, AlertTriangle, MapPin } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceRiskHeatMapUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('map');
  const [selectedState, setSelectedState] = useState<string | null>(null);

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Risk Heat Map</h1>
        <p className="text-gray-600 mt-2">Geographic visualization of compliance violations with drill-down analysis</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="map">Heat Map</TabsTrigger>
          <TabsTrigger value="states">By State</TabsTrigger>
          <TabsTrigger value="regions">By Region</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
        </TabsList>

        {/* Heat Map Tab */}
        <TabsContent value="map">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>US Compliance Risk Map</CardTitle>
                <CardDescription>Click on states to view detailed analysis</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-gray-100 rounded-lg p-8 text-center min-h-96 flex items-center justify-center">
                  <div>
                    <MapPin className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 mb-4">Interactive US map visualization</p>
                    <p className="text-sm text-gray-500">
                      Color intensity indicates violation rate:
                      <br />
                      🟢 Low (0-1.5%) | 🟡 Medium (1.5-2.5%) | 🟠 High (2.5-3.5%) | 🔴 Critical (&gt;3.5%)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Risk Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Risk Summary</CardTitle>
                <CardDescription>Overall compliance metrics</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-4 gap-4">
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">148</p>
                  <p className="text-xs text-gray-600">Total Violations</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">2.36%</p>
                  <p className="text-xs text-gray-600">Avg Violation Rate</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">5</p>
                  <p className="text-xs text-gray-600">States Analyzed</p>
                </div>
                <div className="p-3 border rounded-lg text-center">
                  <p className="text-2xl font-bold">6,240</p>
                  <p className="text-xs text-gray-600">Loans Processed</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* By State Tab */}
        <TabsContent value="states">
          <Card>
            <CardHeader>
              <CardTitle>State-Level Analysis</CardTitle>
              <CardDescription>Compliance violations and risk levels by state</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  state: 'California',
                  violations: 45,
                  rate: 3.6,
                  risk: 'high',
                  loans: 1250,
                  trend: 'declining',
                },
                {
                  state: 'Texas',
                  violations: 28,
                  rate: 2.1,
                  risk: 'medium',
                  loans: 1320,
                  trend: 'stable',
                },
                {
                  state: 'Florida',
                  violations: 35,
                  rate: 2.8,
                  risk: 'high',
                  loans: 1250,
                  trend: 'improving',
                },
                {
                  state: 'New York',
                  violations: 18,
                  rate: 1.5,
                  risk: 'low',
                  loans: 1200,
                  trend: 'improving',
                },
                {
                  state: 'Illinois',
                  violations: 22,
                  rate: 1.8,
                  risk: 'medium',
                  loans: 1220,
                  trend: 'stable',
                },
              ].map((item) => (
                <div
                  key={item.state}
                  className="p-4 border rounded-lg cursor-pointer hover:bg-gray-50"
                  onClick={() => setSelectedState(item.state)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{item.state}</p>
                      <p className="text-sm text-gray-600">{item.loans} loans processed</p>
                    </div>
                    <Badge
                      className={
                        item.risk === 'high'
                          ? 'bg-red-100 text-red-800'
                          : item.risk === 'medium'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-green-100 text-green-800'
                      }
                    >
                      {item.risk}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Violations</p>
                      <p className="font-medium">{item.violations}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Rate</p>
                      <p className="font-medium">{item.rate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Trend</p>
                      <p className="font-medium flex items-center gap-1">
                        {item.trend === 'declining' ? (
                          <>
                            <TrendingDown className="h-4 w-4 text-green-600" />
                            Improving
                          </>
                        ) : (
                          item.trend
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Region Tab */}
        <TabsContent value="regions">
          <Card>
            <CardHeader>
              <CardTitle>Regional Analysis</CardTitle>
              <CardDescription>Compliance metrics by geographic region</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  region: 'West',
                  states: ['CA', 'WA', 'OR', 'NV', 'AZ'],
                  violations: 78,
                  rate: 2.78,
                  loans: 2800,
                  compliance: 97.2,
                },
                {
                  region: 'South',
                  states: ['TX', 'FL', 'GA', 'NC', 'SC'],
                  violations: 63,
                  rate: 2.41,
                  loans: 2620,
                  compliance: 97.6,
                },
                {
                  region: 'Midwest',
                  states: ['IL', 'OH', 'MI', 'IN', 'WI'],
                  violations: 40,
                  rate: 1.67,
                  loans: 2400,
                  compliance: 98.3,
                },
                {
                  region: 'Northeast',
                  states: ['NY', 'PA', 'NJ', 'MA', 'CT'],
                  violations: 35,
                  rate: 1.60,
                  loans: 2180,
                  compliance: 98.4,
                },
              ].map((item) => (
                <div key={item.region} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{item.region} Region</p>
                      <p className="text-sm text-gray-600">{item.states.join(', ')}</p>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">{item.compliance}% Compliance</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Violations</p>
                      <p className="font-medium">{item.violations}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Violation Rate</p>
                      <p className="font-medium">{item.rate}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Loans Processed</p>
                      <p className="font-medium">{item.loans}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analysis Tab */}
        <TabsContent value="analysis">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>High-Risk Areas</CardTitle>
                <CardDescription>Locations requiring immediate attention</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    location: 'Los Angeles County, CA',
                    rate: 3.6,
                    violations: 15,
                    issue: 'Pricing Disparity',
                    action: 'Immediate pricing audit required',
                  },
                  {
                    location: 'San Francisco County, CA',
                    rate: 3.2,
                    violations: 12,
                    issue: 'Fair Lending Concerns',
                    action: 'Fair lending training for all officers',
                  },
                  {
                    location: 'Fresno County, CA',
                    rate: 5.0,
                    violations: 10,
                    issue: 'Mixed violations',
                    action: 'Comprehensive compliance review',
                  },
                ].map((item) => (
                  <div key={item.location} className="p-4 border rounded-lg border-red-200 bg-red-50">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-red-600" />
                          {item.location}
                        </p>
                        <p className="text-sm text-gray-600 mt-1">{item.issue}</p>
                      </div>
                      <Badge className="bg-red-100 text-red-800">{item.rate}% rate</Badge>
                    </div>
                    <div className="text-sm text-gray-600 mb-2">
                      {item.violations} violations detected
                    </div>
                    <p className="text-sm font-medium text-red-700">{item.action}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Violation Patterns</CardTitle>
                <CardDescription>Common compliance issues by region</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    pattern: 'Pricing Disparities in High-Cost Areas',
                    frequency: 'High',
                    affected: 18,
                    recommendation: 'Implement pricing review process',
                  },
                  {
                    pattern: 'Fair Lending Issues with Minority Applicants',
                    frequency: 'Medium',
                    affected: 12,
                    recommendation: 'Enhanced fair lending training',
                  },
                  {
                    pattern: 'Missing Disclosures in Rush Closings',
                    frequency: 'Medium',
                    affected: 8,
                    recommendation: 'Mandatory disclosure checklist',
                  },
                ].map((item) => (
                  <div key={item.pattern} className="p-3 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <p className="font-medium text-sm">{item.pattern}</p>
                      <Badge className="bg-orange-100 text-orange-800">{item.frequency}</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{item.affected} loans affected</p>
                    <p className="text-sm font-medium text-blue-600">{item.recommendation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Improvement Trends</CardTitle>
                <CardDescription>States showing improvement</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { state: 'California', improvement: '-55%', months: 6 },
                  { state: 'Florida', improvement: '-42%', months: 6 },
                  { state: 'New York', improvement: '-38%', months: 6 },
                ].map((item) => (
                  <div key={item.state} className="p-3 border rounded-lg bg-green-50">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{item.state}</p>
                        <p className="text-sm text-gray-600">Last {item.months} months</p>
                      </div>
                      <Badge className="bg-green-100 text-green-800">
                        <TrendingDown className="h-3 w-3 mr-1" />
                        {item.improvement}
                      </Badge>
                    </div>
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
