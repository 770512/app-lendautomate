import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, TrendingUp, Users, BookOpen, Video } from 'lucide-react';

interface AnalyticsData {
  totalUsers: number;
  usersCompletedOnboarding: number;
  averageTimeToCompletion: number; // in minutes
  tourCompletionRate: number; // percentage
  helpArticleViews: number;
  videoTutorialViews: number;
  mostViewedArticles: Array<{ name: string; views: number }>;
  mostSearchedTerms: Array<{ term: string; count: number }>;
  tourStepCompletion: Array<{ step: string; completion: number }>;
  userEngagementByDay: Array<{ date: string; engagement: number }>;
  documentationGaps: string[];
}

interface OnboardingAnalyticsDashboardProps {
  data?: AnalyticsData;
  isLoading?: boolean;
}

// Mock data for demonstration
const MOCK_DATA: AnalyticsData = {
  totalUsers: 150,
  usersCompletedOnboarding: 127,
  averageTimeToCompletion: 24,
  tourCompletionRate: 84.67,
  helpArticleViews: 2450,
  videoTutorialViews: 1820,
  mostViewedArticles: [
    { name: 'LTV Calculation', views: 450 },
    { name: 'DSCR Guide', views: 380 },
    { name: 'Deal Structuring', views: 320 },
    { name: 'Loan Terms', views: 280 },
    { name: 'Risk Analysis', views: 220 },
  ],
  mostSearchedTerms: [
    { term: 'LTV', count: 156 },
    { term: 'DSCR', count: 142 },
    { term: 'Default probability', count: 98 },
    { term: 'Approval odds', count: 87 },
    { term: 'Loan structuring', count: 76 },
  ],
  tourStepCompletion: [
    { step: 'Dashboard Overview', completion: 95 },
    { step: 'Lead Creation', completion: 88 },
    { step: 'Deal Structuring', completion: 82 },
    { step: 'Risk Analysis', completion: 75 },
    { step: 'Document Upload', completion: 68 },
    { step: 'Conditions Management', completion: 62 },
  ],
  userEngagementByDay: [
    { date: 'Mon', engagement: 65 },
    { date: 'Tue', engagement: 72 },
    { date: 'Wed', engagement: 78 },
    { date: 'Thu', engagement: 85 },
    { date: 'Fri', engagement: 92 },
    { date: 'Sat', engagement: 45 },
    { date: 'Sun', engagement: 38 },
  ],
  documentationGaps: [
    'Low tour completion rate on Deal Structuring step - consider adding video tutorial',
    'High search volume for "DSCR" - add dedicated help article with examples',
    'Users spending 15+ minutes on LTV calculation - simplify form or add calculator',
  ],
};

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export const OnboardingAnalyticsDashboard: React.FC<OnboardingAnalyticsDashboardProps> = ({
  data = MOCK_DATA,
  isLoading = false,
}) => {
  const completionRate = (data.usersCompletedOnboarding / data.totalUsers) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Onboarding Analytics</h2>
        <p className="text-muted-foreground mt-1">Track user engagement and identify documentation gaps</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.totalUsers}</div>
            <p className="text-xs text-muted-foreground mt-1">Registered users</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Onboarding Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completionRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">{data.usersCompletedOnboarding} of {data.totalUsers} users</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg. Time to Complete</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.averageTimeToCompletion}m</div>
            <p className="text-xs text-muted-foreground mt-1">Average duration</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Help Engagement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(data.helpArticleViews + data.videoTutorialViews).toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">Total help views</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tour Step Completion */}
        <Card>
          <CardHeader>
            <CardTitle>Tour Step Completion Rate</CardTitle>
            <CardDescription>Percentage of users completing each tour step</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data.tourStepCompletion}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="step" angle={-45} textAnchor="end" height={80} interval={0} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="completion" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* User Engagement Trend */}
        <Card>
          <CardHeader>
            <CardTitle>User Engagement Trend</CardTitle>
            <CardDescription>Daily active users over the past week</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data.userEngagementByDay}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="engagement" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6' }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Most Viewed Articles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Most Viewed Articles
            </CardTitle>
            <CardDescription>Top help articles by view count</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.mostViewedArticles.map((article, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{article.name}</p>
                    <div className="w-full bg-muted rounded-full h-2 mt-1">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{
                          width: `${(article.views / data.mostViewedArticles[0].views) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-semibold ml-4 text-muted-foreground">{article.views}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Most Searched Terms */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Most Searched Terms
            </CardTitle>
            <CardDescription>Top help search queries</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.mostSearchedTerms.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {index + 1}
                    </Badge>
                    <p className="text-sm font-medium">{item.term}</p>
                  </div>
                  <span className="text-sm font-semibold text-muted-foreground">{item.count} searches</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Documentation Gaps */}
      {data.documentationGaps.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <AlertCircle className="w-5 h-5" />
              Documentation Gaps & Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {data.documentationGaps.map((gap, index) => (
                <li key={index} className="flex gap-3 text-sm text-amber-900">
                  <span className="font-semibold">•</span>
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Summary Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Help Article Views</p>
              <p className="text-2xl font-bold">{data.helpArticleViews.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Video Tutorial Views</p>
              <p className="text-2xl font-bold">{data.videoTutorialViews.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tour Completion Rate</p>
              <p className="text-2xl font-bold">{data.tourCompletionRate.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Unique Search Terms</p>
              <p className="text-2xl font-bold">{data.mostSearchedTerms.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
