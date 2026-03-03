'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  MapPin,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  BarChart3,
  Download,
  Drill,
} from 'lucide-react';

export default function ComplianceRiskHeatmapUI() {
  const [activeTab, setActiveTab] = useState('map');
  const [selectedState, setSelectedState] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <MapPin className="h-8 w-8 text-red-600" />
              <h1 className="text-3xl font-bold">Compliance Risk Heatmap</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Download className="h-4 w-4 mr-2" />
              Export Map
            </Button>
          </div>
          <p className="text-gray-600">Geographic compliance violation analysis and risk scoring</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="map">Heatmap</TabsTrigger>
            <TabsTrigger value="states">By State</TabsTrigger>
            <TabsTrigger value="regions">By Region</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          {/* Heatmap Tab */}
          <TabsContent value="map" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>US Compliance Risk Map</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Map Visualization Placeholder */}
                <div className="bg-gray-100 rounded-lg h-96 flex items-center justify-center border-2 border-dashed border-gray-300">
                  <div className="text-center">
                    <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600">Interactive US Map Visualization</p>
                    <p className="text-sm text-gray-500">Red = High Risk, Orange = Medium Risk, Green = Low Risk</p>
                  </div>
                </div>

                {/* Legend */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="flex items-center gap-2 p-2 bg-red-50 rounded">
                    <div className="w-4 h-4 bg-red-600 rounded"></div>
                    <span className="text-sm font-semibold">High Risk (80-100)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-orange-50 rounded">
                    <div className="w-4 h-4 bg-orange-600 rounded"></div>
                    <span className="text-sm font-semibold">Medium Risk (60-79)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-yellow-50 rounded">
                    <div className="w-4 h-4 bg-yellow-600 rounded"></div>
                    <span className="text-sm font-semibold">Low Risk (40-59)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-green-50 rounded">
                    <div className="w-4 h-4 bg-green-600 rounded"></div>
                    <span className="text-sm font-semibold">Very Low Risk (0-39)</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* High-Risk Areas */}
            <Card>
              <CardHeader>
                <CardTitle>Highest Risk Areas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    rank: 1,
                    area: 'Los Angeles County, CA',
                    riskScore: 92,
                    violations: 18,
                    trend: 'increasing',
                  },
                  {
                    rank: 2,
                    area: 'Miami-Dade County, FL',
                    riskScore: 88,
                    violations: 16,
                    trend: 'stable',
                  },
                  {
                    rank: 3,
                    area: 'Harris County, TX',
                    riskScore: 82,
                    violations: 14,
                    trend: 'decreasing',
                  },
                ].map((area) => (
                  <div key={area.rank} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-sm">
                          {area.rank}
                        </div>
                        <div>
                          <p className="font-semibold">{area.area}</p>
                          <p className="text-sm text-gray-600">{area.violations} violations</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-red-600">{area.riskScore}</p>
                        <div className="flex items-center gap-1">
                          {area.trend === 'increasing' && (
                            <>
                              <TrendingUp className="h-4 w-4 text-red-600" />
                              <span className="text-xs text-red-600">Increasing</span>
                            </>
                          )}
                          {area.trend === 'stable' && (
                            <span className="text-xs text-gray-600">Stable</span>
                          )}
                          {area.trend === 'decreasing' && (
                            <>
                              <TrendingDown className="h-4 w-4 text-green-600" />
                              <span className="text-xs text-green-600">Decreasing</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* By State Tab */}
          <TabsContent value="states" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  state: 'CA',
                  name: 'California',
                  violations: 45,
                  rate: 0.08,
                  risk: 'high',
                  loans: 560,
                },
                {
                  state: 'TX',
                  name: 'Texas',
                  violations: 28,
                  rate: 0.05,
                  risk: 'medium',
                  loans: 560,
                },
                {
                  state: 'NY',
                  name: 'New York',
                  violations: 12,
                  rate: 0.02,
                  risk: 'low',
                  loans: 600,
                },
                {
                  state: 'FL',
                  name: 'Florida',
                  violations: 35,
                  rate: 0.07,
                  risk: 'high',
                  loans: 500,
                },
              ].map((state) => (
                <Card key={state.state}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{state.name}</p>
                        <p className="text-sm text-gray-600">{state.loans} loans</p>
                      </div>
                      <Badge
                        className={
                          state.risk === 'high'
                            ? 'bg-red-600'
                            : state.risk === 'medium'
                              ? 'bg-orange-600'
                              : 'bg-green-600'
                        }
                      >
                        {state.risk === 'high'
                          ? 'High Risk'
                          : state.risk === 'medium'
                            ? 'Medium Risk'
                            : 'Low Risk'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Violations</p>
                        <p className="font-semibold">{state.violations}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Violation Rate</p>
                        <p className="font-semibold">{(state.rate * 100).toFixed(1)}%</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Avg Remediation</p>
                        <p className="font-semibold">11 days</p>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedState(state.state)}
                    >
                      <Drill className="h-4 w-4 mr-2" />
                      Drill Down
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* By Region Tab */}
          <TabsContent value="regions" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  region: 'West',
                  states: ['CA', 'OR', 'WA'],
                  violations: 78,
                  risk: 'high',
                },
                {
                  region: 'South',
                  states: ['TX', 'FL', 'GA'],
                  violations: 65,
                  risk: 'medium',
                },
                {
                  region: 'Northeast',
                  states: ['NY', 'PA', 'MA'],
                  violations: 28,
                  risk: 'low',
                },
              ].map((region) => (
                <Card key={region.region}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold text-lg">{region.region}</p>
                        <p className="text-sm text-gray-600">{region.states.join(', ')}</p>
                      </div>
                      <Badge
                        className={
                          region.risk === 'high'
                            ? 'bg-red-600'
                            : region.risk === 'medium'
                              ? 'bg-orange-600'
                              : 'bg-green-600'
                        }
                      >
                        {region.violations} violations
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Trends Tab */}
          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Trends by Geography</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    state: 'California',
                    trend: 'increasing',
                    change: '+15%',
                    status: 'concerning',
                  },
                  {
                    state: 'Texas',
                    trend: 'stable',
                    change: '+2%',
                    status: 'stable',
                  },
                  {
                    state: 'New York',
                    trend: 'decreasing',
                    change: '-8%',
                    status: 'improving',
                  },
                ].map((item) => (
                  <div key={item.state} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold">{item.state}</p>
                        <p className="text-sm text-gray-600">Violation trend: {item.trend}</p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 justify-end">
                          {item.trend === 'increasing' && (
                            <>
                              <TrendingUp className="h-5 w-5 text-red-600" />
                              <span className="font-semibold text-red-600">{item.change}</span>
                            </>
                          )}
                          {item.trend === 'stable' && (
                            <span className="font-semibold text-gray-600">{item.change}</span>
                          )}
                          {item.trend === 'decreasing' && (
                            <>
                              <TrendingDown className="h-5 w-5 text-green-600" />
                              <span className="font-semibold text-green-600">{item.change}</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-gray-600 mt-1">{item.status}</p>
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
