import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Users, Calendar, Star, TrendingUp, Award } from 'lucide-react';
// import { useAuth } from '@/lib/auth';

export function MentorshipProgram() {
  // const { user } = useAuth();
  const [selectedProgram, setSelectedProgram] = useState<number | null>(null);

  // Mock data for mentorship programs
  const programs = [
    {
      id: 1,
      mentorId: 101,
      mentorName: 'Mike Johnson',
      menteeId: 102,
      menteeName: 'Jane Doe',
      focusArea: 'Quality Improvement',
      status: 'active',
      startDate: '2026-01-15',
      expectedDuration: 90,
      knowledgeTransferScore: 78,
      sessions: [
        {
          id: 1,
          sessionDate: '2026-02-01',
          duration: 60,
          topic: 'Documentation Review Best Practices',
          knowledgeTransferScore: 85,
        },
        {
          id: 2,
          sessionDate: '2026-02-15',
          duration: 45,
          topic: 'Quality Checklist Implementation',
          knowledgeTransferScore: 72,
        },
      ],
    },
    {
      id: 2,
      mentorId: 103,
      mentorName: 'Sarah Smith',
      menteeId: 104,
      menteeName: 'Tom Wilson',
      focusArea: 'Approval Speed Optimization',
      status: 'active',
      startDate: '2026-02-01',
      expectedDuration: 60,
      knowledgeTransferScore: 82,
      sessions: [
        {
          id: 3,
          sessionDate: '2026-02-10',
          duration: 60,
          topic: 'Workflow Optimization Techniques',
          knowledgeTransferScore: 80,
        },
      ],
    },
  ];

  const matchingRecommendations = [
    {
      mentorId: 101,
      mentorName: 'Mike Johnson',
      specialization: 'Quality Improvement',
      matchScore: 0.92,
    },
    {
      mentorId: 103,
      mentorName: 'Sarah Smith',
      specialization: 'Approval Speed',
      matchScore: 0.88,
    },
    {
      mentorId: 105,
      mentorName: 'David Brown',
      specialization: 'Compliance',
      matchScore: 0.85,
    },
  ];

  const mentorshipMetrics = {
    totalPrograms: 12,
    activePrograms: 8,
    completedPrograms: 4,
    totalSessions: 24,
    totalDuration: 1440, // minutes
    averageSessionDuration: 60,
    averageKnowledgeTransfer: 81,
    mentorshipROI: {
      estimatedProductivityGain: 20, // 5% per program
      estimatedCostSavings: 8000,
    },
  };

  const sessionFeedback = [
    { id: 1, rating: 5, feedbackType: 'mentor_to_mentee', comments: 'Great progress on documentation review' },
    { id: 2, rating: 4, feedbackType: 'mentee_to_mentor', comments: 'Very helpful session, clear explanations' },
    { id: 3, rating: 5, feedbackType: 'manager_review', comments: 'Excellent mentorship engagement' },
  ];

  const programTimeline = [
    { week: 'Week 1', progress: 15 },
    { week: 'Week 2', progress: 25 },
    { week: 'Week 3', progress: 40 },
    { week: 'Week 4', progress: 55 },
    { week: 'Week 5', progress: 70 },
    { week: 'Week 6', progress: 78 },
  ];

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Peer Learning & Mentorship Program</h1>
          <p className="text-muted-foreground mt-2">
            Structured mentorship matching with session tracking and knowledge transfer metrics
          </p>
        </div>
        <Button>Create New Program</Button>
      </div>

      <Tabs defaultValue="programs" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="matching">Matching</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
        </TabsList>

        {/* Programs Tab */}
        <TabsContent value="programs" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">{mentorshipMetrics.totalPrograms}</div>
                  <div className="text-sm text-muted-foreground mt-1">Total Programs</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600">{mentorshipMetrics.activePrograms}</div>
                  <div className="text-sm text-muted-foreground mt-1">Active Programs</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-600">{mentorshipMetrics.completedPrograms}</div>
                  <div className="text-sm text-muted-foreground mt-1">Completed Programs</div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-3">
            {programs.map((program) => (
              <Card key={program.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedProgram(program.id)}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2">
                        <Users className="w-5 h-5" />
                        {program.mentorName} → {program.menteeName}
                      </CardTitle>
                      <CardDescription>{program.focusArea}</CardDescription>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      program.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {program.status.toUpperCase()}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <div className="text-muted-foreground">Start Date</div>
                      <div className="font-medium">{program.startDate}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Duration</div>
                      <div className="font-medium">{program.expectedDuration} days</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Sessions</div>
                      <div className="font-medium">{program.sessions.length}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Knowledge Transfer</div>
                      <div className="font-medium flex items-center gap-1">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        {program.knowledgeTransferScore}%
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Matching Tab */}
        <TabsContent value="matching" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Mentorship Matching Recommendations</CardTitle>
              <CardDescription>AI-powered mentor recommendations for new mentees</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {matchingRecommendations.map((rec) => (
                <div key={rec.mentorId} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold">{rec.mentorName}</h3>
                      <p className="text-sm text-muted-foreground">{rec.specialization}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-blue-600">{(rec.matchScore * 100).toFixed(0)}%</div>
                      <div className="text-xs text-muted-foreground">Match Score</div>
                    </div>
                  </div>
                  <div className="bg-gray-100 rounded-full h-2 mb-3">
                    <div className="bg-blue-500 h-2 rounded-full" style={{width: `${rec.matchScore * 100}%`}}></div>
                  </div>
                  <Button size="sm">Create Program</Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recommended Focus Areas</CardTitle>
              <CardDescription>Based on performance gaps identified</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 bg-blue-50 rounded">
                  <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                  <span>Quality Improvement - Documentation Review</span>
                </div>
                <div className="flex items-center gap-2 p-2 bg-green-50 rounded">
                  <div className="w-2 h-2 bg-green-600 rounded-full"></div>
                  <span>Approval Speed - Workflow Optimization</span>
                </div>
                <div className="flex items-center gap-2 p-2 bg-yellow-50 rounded">
                  <div className="w-2 h-2 bg-yellow-600 rounded-full"></div>
                  <span>Compliance - Regulatory Requirements</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Key Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>Key Mentorship Metrics</CardTitle>
                <CardDescription>Overall program performance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Total Sessions</div>
                  <div className="text-2xl font-bold">{mentorshipMetrics.totalSessions}</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Total Duration</div>
                  <div className="text-2xl font-bold">{Math.round(mentorshipMetrics.totalDuration / 60)} hours</div>
                </div>
                <div className="border rounded-lg p-3">
                  <div className="text-sm text-muted-foreground">Avg Session Duration</div>
                  <div className="text-2xl font-bold">{mentorshipMetrics.averageSessionDuration} min</div>
                </div>
                <div className="border rounded-lg p-3 bg-green-50">
                  <div className="text-sm text-muted-foreground">Avg Knowledge Transfer</div>
                  <div className="text-2xl font-bold text-green-600">{mentorshipMetrics.averageKnowledgeTransfer}%</div>
                </div>
              </CardContent>
            </Card>

            {/* ROI Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>Mentorship ROI</CardTitle>
                <CardDescription>Business impact of mentorship programs</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded-lg p-3 bg-blue-50">
                  <div className="text-sm text-muted-foreground">Est. Productivity Gain</div>
                  <div className="text-2xl font-bold text-blue-600">+{mentorshipMetrics.mentorshipROI.estimatedProductivityGain}%</div>
                  <div className="text-xs text-blue-600 mt-1">5% improvement per completed program</div>
                </div>
                <div className="border rounded-lg p-3 bg-green-50">
                  <div className="text-sm text-muted-foreground">Est. Cost Savings</div>
                  <div className="text-2xl font-bold text-green-600">${mentorshipMetrics.mentorshipROI.estimatedCostSavings.toLocaleString()}</div>
                  <div className="text-xs text-green-600 mt-1">Reduced training costs and rework</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Program Progress Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Program Progress Over Time</CardTitle>
              <CardDescription>Knowledge transfer progression</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={programTimeline}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="week" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="progress" stroke="#3b82f6" strokeWidth={2} name="Progress %" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sessions Tab */}
        <TabsContent value="sessions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Mentorship Sessions</CardTitle>
              <CardDescription>Recent and upcoming mentorship sessions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {programs[0]?.sessions.map((session) => (
                <div key={session.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        {session.topic}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{session.sessionDate}</p>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-blue-600">{session.duration} min</div>
                      <div className="text-xs text-muted-foreground">Duration</div>
                    </div>
                  </div>

                  <div className="bg-blue-50 rounded p-2 mb-3">
                    <div className="text-sm font-medium text-blue-900">Knowledge Transfer Score</div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div className="bg-blue-600 h-2 rounded-full" style={{width: `${session.knowledgeTransferScore}%`}}></div>
                      </div>
                      <span className="text-sm font-medium text-blue-600">{session.knowledgeTransferScore}%</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button size="sm" variant="outline">View Feedback</Button>
                    <Button size="sm" variant="outline">Schedule Follow-up</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Session Feedback */}
          <Card>
            <CardHeader>
              <CardTitle>Session Feedback</CardTitle>
              <CardDescription>Feedback from recent sessions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {sessionFeedback.map((fb) => (
                <div key={fb.id} className="border rounded-lg p-3">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {[...Array(fb.rating)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded capitalize">
                      {fb.feedbackType.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{fb.comments}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
