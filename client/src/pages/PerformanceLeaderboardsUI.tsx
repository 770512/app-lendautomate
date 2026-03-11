import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';

export function PerformanceLeaderboardsUI() {
  const helpTemplate = useHelpTemplate('performance-leaderboards');
  const [period, setPeriod] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [metric, setMetric] = useState<'bonus' | 'quality' | 'speed' | 'volume'>('bonus');

  const leaderboardData = {
    bonus: [
      { rank: 1, name: 'John Smith', value: 900, change: 5, badge: '🥇' },
      { rank: 2, name: 'Mike Johnson', value: 750, change: -2, badge: '🥈' },
      { rank: 3, name: 'Jane Doe', value: 650, change: 3, badge: '🥉' },
    ],
    quality: [
      { rank: 1, name: 'John Smith', value: 95.7, change: 2, badge: '⭐' },
      { rank: 2, name: 'Mike Johnson', value: 92.1, change: 1, badge: '⭐' },
      { rank: 3, name: 'Jane Doe', value: 87.3, change: -1, badge: '⭐' },
    ],
    speed: [
      { rank: 1, name: 'Mike Johnson', value: 2.1, change: -0.3, badge: '⚡' },
      { rank: 2, name: 'John Smith', value: 2.3, change: 0.1, badge: '⚡' },
      { rank: 3, name: 'Jane Doe', value: 3.2, change: 0.5, badge: '⚡' },
    ],
    volume: [
      { rank: 1, name: 'Jane Doe', value: 52, change: 5, badge: '📊' },
      { rank: 2, name: 'John Smith', value: 45, change: 2, badge: '📊' },
      { rank: 3, name: 'Mike Johnson', value: 42, change: -1, badge: '📊' },
    ],
  };

  const fullLeaderboard = [
    {
      rank: 1,
      name: 'John Smith',
      bonusRank: 1,
      qualityRank: 1,
      speedRank: 2,
      volumeRank: 2,
      overallScore: 95,
      badge: '🏆',
    },
    {
      rank: 2,
      name: 'Mike Johnson',
      bonusRank: 2,
      qualityRank: 2,
      speedRank: 1,
      volumeRank: 3,
      overallScore: 88,
      badge: '🥈',
    },
    {
      rank: 3,
      name: 'Jane Doe',
      bonusRank: 3,
      qualityRank: 3,
      speedRank: 3,
      volumeRank: 1,
      overallScore: 82,
      badge: '🥉',
    },
  ];

  const chartData = [
    { name: 'John Smith', bonus: 900, quality: 95.7, speed: 2.3, volume: 45 },
    { name: 'Mike Johnson', bonus: 750, quality: 92.1, speed: 2.1, volume: 42 },
    { name: 'Jane Doe', bonus: 650, quality: 87.3, speed: 3.2, volume: 52 },
  ];

  const historyData = [
    { period: '2026-02', rank: 1, bonus: 900, quality: 95.7, speed: 2.3, volume: 45 },
    { period: '2026-01', rank: 2, bonus: 850, quality: 93.2, speed: 2.5, volume: 42 },
    { period: '2025-12', rank: 1, bonus: 920, quality: 96.1, speed: 2.2, volume: 48 },
  ];

  return (
    <div className="space-y-6">
      <HelpSection template={helpTemplate} />
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Performance Leaderboards</h1>
        <Button>Export Report</Button>
      </div>

      <Tabs defaultValue="metrics" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="metrics">By Metric</TabsTrigger>
          <TabsTrigger value="overall">Overall Ranking</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="badges">Badges</TabsTrigger>
        </TabsList>

        <TabsContent value="metrics" className="space-y-4">
          <div className="flex gap-4">
            <div className="flex gap-2">
              {(['bonus', 'quality', 'speed', 'volume'] as const).map((m) => (
                <Button
                  key={m}
                  variant={metric === m ? 'default' : 'outline'}
                  onClick={() => setMetric(m)}
                  className="capitalize"
                >
                  {m}
                </Button>
              ))}
            </div>
            <div className="flex gap-2 ml-auto">
              {(['monthly', 'quarterly', 'annual'] as const).map((p) => (
                <Button
                  key={p}
                  variant={period === p ? 'default' : 'outline'}
                  onClick={() => setPeriod(p)}
                  className="capitalize"
                >
                  {p}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="capitalize">{metric} Leaderboard</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {leaderboardData[metric].map((item) => (
                    <div key={item.rank} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{item.badge}</span>
                        <div>
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-sm text-gray-600">Rank #{item.rank}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold">{item.value}</p>
                        <p className={`text-sm ${item.change > 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {item.change > 0 ? '+' : ''}{item.change}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Performance Chart</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey={metric} fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="overall" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Overall Performance Ranking</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {fullLeaderboard.map((item) => (
                  <div key={item.rank} className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-transparent rounded-lg border">
                    <div className="flex items-center gap-4">
                      <span className="text-3xl">{item.badge}</span>
                      <div>
                        <p className="font-semibold text-lg">{item.name}</p>
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline">Bonus: #{item.bonusRank}</Badge>
                          <Badge variant="outline">Quality: #{item.qualityRank}</Badge>
                          <Badge variant="outline">Speed: #{item.speedRank}</Badge>
                          <Badge variant="outline">Volume: #{item.volumeRank}</Badge>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-bold text-blue-600">{item.overallScore}</p>
                      <p className="text-sm text-gray-600">Overall Score</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={historyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="bonus" stroke="#3b82f6" />
                  <Line yAxisId="left" type="monotone" dataKey="quality" stroke="#10b981" />
                  <Line yAxisId="right" type="monotone" dataKey="speed" stroke="#f59e0b" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="badges" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Achievement Badges</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { icon: '🏆', name: 'Top Performer', earned: true },
                  { icon: '⭐', name: 'Quality Champion', earned: true },
                  { icon: '⚡', name: 'Speed Demon', earned: false },
                  { icon: '📊', name: 'Volume Master', earned: false },
                ].map((badge) => (
                  <div
                    key={badge.name}
                    className={`p-4 rounded-lg text-center ${
                      badge.earned ? 'bg-yellow-50 border-2 border-yellow-300' : 'bg-gray-50 opacity-50'
                    }`}
                  >
                    <p className="text-4xl mb-2">{badge.icon}</p>
                    <p className="font-semibold text-sm">{badge.name}</p>
                    {badge.earned && <Badge className="mt-2">Earned</Badge>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
