'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  TrendingUp,
  Award,
  DollarSign,
  Target,
  BarChart3,
  Users,
  Download,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function OfficerScorecardIncentivesUI() {
  const helpTemplate = useHelpTemplate('admin');
  const [activeTab, setActiveTab] = useState('scorecards');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Award className="h-8 w-8 text-purple-600" />
              <h1 className="text-3xl font-bold">Officer Scorecard & Incentives</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          </div>
          <p className="text-gray-600">Performance-based incentive programs and bonus calculations</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Budget</p>
                  <p className="text-2xl font-bold">$150K</p>
                </div>
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Avg Bonus</p>
                  <p className="text-2xl font-bold">$10.4K</p>
                </div>
                <Award className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Participants</p>
                  <p className="text-2xl font-bold">12</p>
                </div>
                <Users className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">ROI</p>
                  <p className="text-2xl font-bold">2.8x</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="scorecards">Scorecards</TabsTrigger>
            <TabsTrigger value="rankings">Rankings</TabsTrigger>
            <TabsTrigger value="bonuses">Bonuses</TabsTrigger>
            <TabsTrigger value="program">Program</TabsTrigger>
          </TabsList>

          {/* Scorecards Tab */}
          <TabsContent value="scorecards" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  name: 'Jane Doe',
                  role: 'Senior Compliance Officer',
                  score: 96,
                  complianceScore: 95,
                  violationReduction: 25,
                  trainingCompletion: 100,
                  remediationTime: 92,
                  rank: 1,
                },
                {
                  name: 'John Smith',
                  role: 'Compliance Officer',
                  score: 92,
                  complianceScore: 90,
                  violationReduction: 18,
                  trainingCompletion: 95,
                  remediationTime: 88,
                  rank: 2,
                },
              ].map((officer) => (
                <Card key={officer.name}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{officer.name}</p>
                        <p className="text-sm text-gray-600">{officer.role}</p>
                      </div>
                      <Badge className="bg-blue-600">Rank #{officer.rank}</Badge>
                    </div>

                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold">Overall Score</span>
                        <span className="text-2xl font-bold">{officer.score}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="h-3 rounded-full bg-green-600"
                          style={{ width: `${officer.score}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Compliance</p>
                        <p className="font-semibold">{officer.complianceScore}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Violation Reduction</p>
                        <p className="font-semibold">{officer.violationReduction}%</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Training</p>
                        <p className="font-semibold">{officer.trainingCompletion}%</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Remediation</p>
                        <p className="font-semibold">{officer.remediationTime}</p>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Rankings Tab */}
          <TabsContent value="rankings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Officer Rankings - Q1 2026</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { rank: 1, name: 'Jane Doe', score: 96, violations: 5, bonus: '$11.5K', trend: 'up' },
                  { rank: 2, name: 'John Smith', score: 92, violations: 8, bonus: '$9.2K', trend: 'up' },
                  { rank: 3, name: 'Mike Johnson', score: 82, violations: 12, bonus: '$5.8K', trend: 'down' },
                ].map((officer) => (
                  <div key={officer.rank} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
                          #{officer.rank}
                        </div>
                        <div>
                          <p className="font-semibold">{officer.name}</p>
                          <p className="text-sm text-gray-600">Score: {officer.score}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-green-600">{officer.bonus}</p>
                        <p className="text-sm text-gray-600">{officer.violations} violations</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bonuses Tab */}
          <TabsContent value="bonuses" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Bonus History & Calculations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    period: 'Q1 2026',
                    baseBonus: '$5,000',
                    multiplier: '2.3x',
                    totalBonus: '$11,500',
                    status: 'paid',
                  },
                  {
                    period: 'Q4 2025',
                    baseBonus: '$5,000',
                    multiplier: '2.1x',
                    totalBonus: '$10,500',
                    status: 'paid',
                  },
                ].map((bonus) => (
                  <div key={bonus.period} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="font-semibold">{bonus.period}</p>
                      <Badge className={bonus.status === 'paid' ? 'bg-green-600' : 'bg-yellow-600'}>
                        {bonus.status === 'paid' ? 'Paid' : 'Pending'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Base</p>
                        <p className="font-semibold">{bonus.baseBonus}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Multiplier</p>
                        <p className="font-semibold">{bonus.multiplier}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Total</p>
                        <p className="font-semibold text-green-600">{bonus.totalBonus}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Program Tab */}
          <TabsContent value="program" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Incentive Program Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { metric: 'Compliance Score', weight: 40, target: 90, bonus: '$5,000' },
                  { metric: 'Violation Reduction', weight: 30, target: '20%', bonus: '$3,000' },
                  { metric: 'Training Completion', weight: 20, target: '100%', bonus: '$2,000' },
                  { metric: 'Remediation Efficiency', weight: 10, target: 90, bonus: '$1,000' },
                ].map((metric) => (
                  <div key={metric.metric} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="font-semibold">{metric.metric}</p>
                      <Badge className="bg-blue-100 text-blue-800">{metric.weight}%</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Target</p>
                        <p className="font-semibold">{metric.target}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Bonus</p>
                        <p className="font-semibold text-green-600">{metric.bonus}</p>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="border-t pt-4 mt-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">Total Program Budget</p>
                    <p className="text-2xl font-bold text-green-600">$150,000</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
