'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, TrendingUp, Award, Users, Target } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function IncentiveLeaderboardsUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('monthly');
  const [selectedMetric, setSelectedMetric] = useState('overall');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Trophy className="h-8 w-8 text-yellow-600" />
            <h1 className="text-3xl font-bold">Incentive Leaderboards</h1>
          </div>
          <p className="text-gray-600">Real-time officer rankings and competitive performance tracking</p>
        </div>

        {/* Period Selector */}
        <div className="mb-6 flex gap-2">
          {['monthly', 'quarterly', 'annual'].map((period) => (
            <Button
              key={period}
              variant={activeTab === period ? 'default' : 'outline'}
              onClick={() => setActiveTab(period)}
              className="capitalize"
            >
              {period}
            </Button>
          ))}
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Top Score</p>
                  <p className="text-2xl font-bold">96</p>
                </div>
                <Trophy className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Avg Score</p>
                  <p className="text-2xl font-bold">89</p>
                </div>
                <Target className="h-8 w-8 text-blue-600" />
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
                <Users className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Bonuses</p>
                  <p className="text-2xl font-bold">$107K</p>
                </div>
                <Award className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Leaderboard */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Officer Rankings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                rank: 1,
                name: 'Jane Doe',
                score: 96,
                bonus: '$11,500',
                violations: 5,
                badges: ['Top Performer', 'Consistent Excellence'],
              },
              {
                rank: 2,
                name: 'John Smith',
                score: 92,
                bonus: '$9,200',
                violations: 8,
                badges: ['Rising Star'],
              },
              {
                rank: 3,
                name: 'Mike Johnson',
                score: 82,
                bonus: '$5,800',
                violations: 12,
                badges: [],
              },
            ].map((officer) => (
              <div key={officer.rank} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                        officer.rank === 1
                          ? 'bg-yellow-600'
                          : officer.rank === 2
                            ? 'bg-gray-400'
                            : 'bg-orange-600'
                      }`}
                    >
                      {officer.rank === 1 ? '🥇' : officer.rank === 2 ? '🥈' : '🥉'}
                    </div>
                    <div>
                      <p className="font-semibold text-lg">{officer.name}</p>
                      <p className="text-sm text-gray-600">Rank #{officer.rank}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{officer.score}</p>
                    <p className="text-sm text-green-600 font-semibold">{officer.bonus}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="bg-gray-50 rounded p-2 text-center">
                    <p className="text-xs text-gray-600">Compliance</p>
                    <p className="font-semibold">{officer.score}</p>
                  </div>
                  <div className="bg-gray-50 rounded p-2 text-center">
                    <p className="text-xs text-gray-600">Violations</p>
                    <p className="font-semibold">{officer.violations}</p>
                  </div>
                  <div className="bg-gray-50 rounded p-2 text-center">
                    <p className="text-xs text-gray-600">Trend</p>
                    <p className="font-semibold flex items-center justify-center gap-1">
                      <TrendingUp className="h-4 w-4 text-green-600" />
                      +5%
                    </p>
                  </div>
                </div>

                {officer.badges.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {officer.badges.map((badge) => (
                      <Badge key={badge} className="bg-blue-100 text-blue-800">
                        {badge}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Tabs for Different Views */}
        <Tabs defaultValue="metrics" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="metrics">By Metric</TabsTrigger>
            <TabsTrigger value="departments">By Department</TabsTrigger>
            <TabsTrigger value="achievements">Achievements</TabsTrigger>
          </TabsList>

          {/* By Metric Tab */}
          <TabsContent value="metrics" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { metric: 'Compliance Score', leaders: ['Jane Doe (96)', 'John Smith (92)', 'Mike Johnson (82)'] },
                { metric: 'Bonus Earned', leaders: ['Jane Doe ($11.5K)', 'John Smith ($9.2K)', 'Mike Johnson ($5.8K)'] },
                { metric: 'Violations Reduced', leaders: ['Jane Doe (25)', 'John Smith (18)', 'Mike Johnson (12)'] },
                { metric: 'Training Completion', leaders: ['Jane Doe (100%)', 'John Smith (95%)', 'Mike Johnson (85%)'] },
              ].map((item) => (
                <Card key={item.metric}>
                  <CardHeader>
                    <CardTitle className="text-lg">{item.metric}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {item.leaders.map((leader, idx) => (
                      <div key={leader} className="flex items-center justify-between">
                        <span className="text-sm">
                          #{idx + 1} {leader}
                        </span>
                        <Badge className="bg-blue-100 text-blue-800">Top</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* By Department Tab */}
          <TabsContent value="departments" className="space-y-4">
            {[
              {
                dept: 'Compliance',
                officers: 3,
                avgScore: 94,
                totalBonus: '$31,500',
                trend: 'up',
              },
              {
                dept: 'Underwriting',
                officers: 4,
                avgScore: 88,
                totalBonus: '$24,000',
                trend: 'stable',
              },
              {
                dept: 'Operations',
                officers: 3,
                avgScore: 85,
                totalBonus: '$18,000',
                trend: 'down',
              },
            ].map((dept) => (
              <Card key={dept.dept}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-semibold text-lg">{dept.dept}</p>
                      <p className="text-sm text-gray-600">{dept.officers} officers</p>
                    </div>
                    <Badge className={dept.trend === 'up' ? 'bg-green-600' : 'bg-gray-600'}>
                      {dept.trend === 'up' ? 'Improving' : 'Stable'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-gray-50 rounded p-2 text-center">
                      <p className="text-xs text-gray-600">Avg Score</p>
                      <p className="font-semibold">{dept.avgScore}</p>
                    </div>
                    <div className="bg-gray-50 rounded p-2 text-center">
                      <p className="text-xs text-gray-600">Total Bonus</p>
                      <p className="font-semibold text-green-600">{dept.totalBonus}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Achievements Tab */}
          <TabsContent value="achievements" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { badge: '🏆 Top Performer', desc: 'Ranked #1 in compliance score', earned: 3 },
                { badge: '📉 Violation Reducer', desc: 'Reduced violations by 20%+', earned: 8 },
                { badge: '📚 Training Master', desc: 'Completed all training modules', earned: 12 },
                { badge: '⭐ Consistency Champion', desc: 'Maintained high score for 3 months', earned: 5 },
              ].map((achievement) => (
                <Card key={achievement.badge}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-3">
                      <div className="text-4xl">{achievement.badge.split(' ')[0]}</div>
                      <div className="flex-1">
                        <p className="font-semibold">{achievement.badge.split(' ').slice(1).join(' ')}</p>
                        <p className="text-sm text-gray-600 mb-2">{achievement.desc}</p>
                        <Badge className="bg-green-100 text-green-800">{achievement.earned} earned</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
