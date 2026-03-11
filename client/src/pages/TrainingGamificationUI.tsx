'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Flame, Star, Award, TrendingUp } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function TrainingGamificationUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Training Gamification</h1>
        <p className="text-gray-600 mt-2">Points, badges, and leaderboards to increase staff engagement</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
          <TabsTrigger value="badges">Badges</TabsTrigger>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            {/* User Stats */}
            <div className="grid grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Total Points</p>
                    <p className="text-2xl font-bold">2,450</p>
                    <p className="text-xs text-gray-600">Level 8</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">This Month</p>
                    <p className="text-2xl font-bold">380</p>
                    <p className="text-xs text-green-600">+15% vs last month</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Badges Earned</p>
                    <p className="text-2xl font-bold">4</p>
                    <p className="text-xs text-gray-600">2 more available</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">Current Streak</p>
                    <p className="text-2xl font-bold">
                      <Flame className="h-6 w-6 text-orange-500 inline" />
                    </p>
                    <p className="text-xs text-gray-600">12 days</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Progress to Next Level */}
            <Card>
              <CardHeader>
                <CardTitle>Progress to Level 9</CardTitle>
                <CardDescription>550 points needed to reach next level</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div className="bg-blue-600 h-4 rounded-full" style={{ width: '81.7%' }} />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <p>2,450 / 3,000 points</p>
                    <p className="text-gray-600">81.7%</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Points */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Points Earned</CardTitle>
                <CardDescription>Latest activities and rewards</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    activity: 'Completed Fair Lending Training',
                    points: 100,
                    date: '2 days ago',
                  },
                  {
                    activity: 'Passed Compliance Quiz',
                    points: 50,
                    date: '4 days ago',
                  },
                  {
                    activity: 'Reviewed 10 Loans',
                    points: 75,
                    date: '6 days ago',
                  },
                ].map((item) => (
                  <div key={item.activity} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{item.activity}</p>
                      <p className="text-xs text-gray-600">{item.date}</p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">+{item.points}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Leaderboard Tab */}
        <TabsContent value="leaderboard">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Global Leaderboard</CardTitle>
                <CardDescription>Top performers across the organization</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    {
                      rank: 1,
                      name: 'John Smith',
                      department: 'Origination',
                      points: 3850,
                      level: 12,
                      badges: 8,
                      streak: 45,
                    },
                    {
                      rank: 2,
                      name: 'Sarah Johnson',
                      department: 'Compliance',
                      points: 3620,
                      level: 11,
                      badges: 7,
                      streak: 38,
                    },
                    {
                      rank: 3,
                      name: 'Mike Davis',
                      department: 'Underwriting',
                      points: 3450,
                      level: 11,
                      badges: 6,
                      streak: 32,
                    },
                    {
                      rank: 4,
                      name: 'Lisa Anderson',
                      department: 'Compliance',
                      points: 3280,
                      level: 10,
                      badges: 5,
                      streak: 28,
                    },
                    {
                      rank: 5,
                      name: 'David Wilson',
                      department: 'Origination',
                      points: 3120,
                      level: 10,
                      badges: 5,
                      streak: 25,
                    },
                  ].map((user) => (
                    <div key={user.rank} className="p-3 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center font-bold">
                            {user.rank === 1 ? '🥇' : user.rank === 2 ? '🥈' : user.rank === 3 ? '🥉' : user.rank}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{user.name}</p>
                            <p className="text-xs text-gray-600">{user.department}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">{user.points}</p>
                          <p className="text-xs text-gray-600">Level {user.level}</p>
                        </div>
                      </div>
                      <div className="flex gap-2 text-xs">
                        <Badge className="bg-purple-100 text-purple-800">
                          <Star className="h-3 w-3 mr-1" />
                          {user.badges} badges
                        </Badge>
                        <Badge className="bg-orange-100 text-orange-800">
                          <Flame className="h-3 w-3 mr-1" />
                          {user.streak} day streak
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Department Leaderboard</CardTitle>
                <CardDescription>Compliance Department Rankings</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    {
                      rank: 1,
                      name: 'Sarah Johnson',
                      points: 3620,
                      level: 11,
                    },
                    {
                      rank: 2,
                      name: 'Lisa Anderson',
                      points: 3280,
                      level: 10,
                    },
                  ].map((user) => (
                    <div key={user.rank} className="p-3 border rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{user.rank}</span>
                        <div>
                          <p className="font-medium text-sm">{user.name}</p>
                          <p className="text-xs text-gray-600">Level {user.level}</p>
                        </div>
                      </div>
                      <p className="font-bold">{user.points}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Badges Tab */}
        <TabsContent value="badges">
          <Card>
            <CardHeader>
              <CardTitle>Badges & Achievements</CardTitle>
              <CardDescription>Earned and available badges</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-medium mb-3">Earned Badges</h3>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    {
                      icon: '🏆',
                      name: 'Compliance Champion',
                      earned: true,
                    },
                    {
                      icon: '⚖️',
                      name: 'Fair Lending Expert',
                      earned: true,
                    },
                    {
                      icon: '⚡',
                      name: 'Quick Learner',
                      earned: true,
                    },
                    {
                      icon: '💯',
                      name: 'Perfect Score',
                      earned: true,
                    },
                  ].map((badge) => (
                    <div key={badge.name} className="p-4 border rounded-lg text-center">
                      <p className="text-4xl mb-2">{badge.icon}</p>
                      <p className="text-xs font-medium">{badge.name}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-3">Available Badges</h3>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    {
                      icon: '🔥',
                      name: 'Streak Master',
                      requirement: 'Maintain 30-day streak',
                      progress: '12/30 days',
                    },
                    {
                      icon: '🎓',
                      name: 'Master Trainer',
                      requirement: 'Complete 20 trainings',
                      progress: '15/20',
                    },
                  ].map((badge) => (
                    <div key={badge.name} className="p-4 border rounded-lg text-center opacity-60">
                      <p className="text-4xl mb-2">{badge.icon}</p>
                      <p className="text-xs font-medium mb-1">{badge.name}</p>
                      <p className="text-xs text-gray-600 mb-2">{badge.requirement}</p>
                      <p className="text-xs font-medium text-blue-600">{badge.progress}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Achievements Tab */}
        <TabsContent value="achievements">
          <Card>
            <CardHeader>
              <CardTitle>Achievements</CardTitle>
              <CardDescription>Long-term goals and milestones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'Compliance Certification',
                  description: 'Earn certification in all compliance areas',
                  progress: 80,
                  reward: 1000,
                },
                {
                  name: 'Training Marathon',
                  description: 'Complete 50 training modules',
                  progress: 42,
                  reward: 500,
                },
                {
                  name: 'Quiz Master',
                  description: 'Achieve 95%+ on 10 quizzes',
                  progress: 7,
                  reward: 300,
                },
              ].map((achievement) => (
                <div key={achievement.name} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{achievement.name}</p>
                      <p className="text-sm text-gray-600">{achievement.description}</p>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">+{achievement.reward} pts</Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full"
                        style={{ width: `${achievement.progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-600">{achievement.progress}% complete</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Gamification Settings</CardTitle>
              <CardDescription>Configure points and engagement mechanics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: 'Points per Training', value: '100' },
                { label: 'Points per Quiz', value: '50' },
                { label: 'Points per Badge', value: '300' },
                { label: 'Streak Bonus Multiplier', value: '1.5x' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-3 border rounded-lg">
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="font-medium">{item.value}</p>
                </div>
              ))}

              <div className="space-y-2 mt-4">
                <label className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked />
                  <span className="text-sm">Enable Leaderboard</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked />
                  <span className="text-sm">Enable Badges</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked />
                  <span className="text-sm">Enable Streaks</span>
                </label>
              </div>

              <Button className="w-full mt-4">Save Settings</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
