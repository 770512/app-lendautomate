import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';

export function TrainingRecommendationsUI() {
  const helpTemplate = useHelpTemplate('training-recommendations');
  const [selectedRecommendation, setSelectedRecommendation] = useState<string | null>(null);

  const recommendations = [
    {
      id: 'rec_001',
      title: 'Documentation Completeness',
      description: 'Improve documentation review and completeness verification',
      priority: 'high',
      weaknessArea: 'Documentation',
      currentScore: 85,
      targetScore: 95,
      estimatedHours: 4,
      courses: [
        { id: 'course_001', title: 'Complete Documentation Review Guide', duration: 2, difficulty: 'intermediate' },
        { id: 'course_002', title: 'Document Verification Checklist', duration: 1.5, difficulty: 'beginner' },
      ],
    },
    {
      id: 'rec_002',
      title: 'Accuracy and Calculation Verification',
      description: 'Strengthen calculation verification and accuracy checks',
      priority: 'medium',
      weaknessArea: 'Accuracy',
      currentScore: 92,
      targetScore: 98,
      estimatedHours: 3,
      courses: [
        { id: 'course_003', title: 'Loan Calculation Verification', duration: 2, difficulty: 'intermediate' },
        { id: 'course_004', title: 'Error Detection Techniques', duration: 1, difficulty: 'beginner' },
      ],
    },
    {
      id: 'rec_003',
      title: 'Approval Process Efficiency',
      description: 'Improve approval speed without sacrificing quality',
      priority: 'medium',
      weaknessArea: 'Speed',
      currentScore: 70,
      targetScore: 85,
      estimatedHours: 2,
      courses: [
        { id: 'course_005', title: 'Efficient Approval Workflows', duration: 1.5, difficulty: 'beginner' },
      ],
    },
  ];

  const trainingProgress = [
    { courseId: 'course_001', title: 'Complete Documentation Review Guide', status: 'in_progress', progress: 65 },
    { courseId: 'course_002', title: 'Document Verification Checklist', status: 'not_started', progress: 0 },
    { courseId: 'course_003', title: 'Loan Calculation Verification', status: 'completed', progress: 100 },
  ];

  const weaknesses = [
    {
      area: 'Documentation',
      score: 85,
      targetScore: 95,
      gap: 10,
      impactOnQuality: 'high',
      commonIssues: ['Missing borrower income verification', 'Incomplete property documentation', 'Missing disclosure signatures'],
    },
    {
      area: 'Completeness',
      score: 88,
      targetScore: 95,
      gap: 7,
      impactOnQuality: 'medium',
      commonIssues: ['Incomplete approval notes', 'Missing risk assessment'],
    },
    {
      area: 'Speed',
      score: 70,
      targetScore: 85,
      gap: 15,
      impactOnQuality: 'medium',
      commonIssues: ['Excessive review time', 'Inefficient workflow'],
    },
  ];

  return (
    <div className="space-y-6">
      <HelpSection template={helpTemplate} />
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Training Recommendations</h1>
        <div className="flex gap-2">
          <Button variant="outline">Download Plan</Button>
          <Button>Enroll in Courses</Button>
        </div>
      </div>

      <Tabs defaultValue="recommendations" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
          <TabsTrigger value="weaknesses">Weaknesses</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="impact">Impact</TabsTrigger>
        </TabsList>

        <TabsContent value="recommendations" className="space-y-4">
          <div className="grid gap-4">
            {recommendations.map((rec) => (
              <Card key={rec.id} className="cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setSelectedRecommendation(rec.id)}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {rec.priority === 'high' && <AlertCircle className="w-5 h-5 text-red-500" />}
                        {rec.title}
                      </CardTitle>
                      <p className="text-sm text-gray-600 mt-1">{rec.description}</p>
                    </div>
                    <Badge variant={rec.priority === 'high' ? 'destructive' : 'secondary'}>{rec.priority}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-gray-600">Current Score</p>
                      <p className="text-2xl font-bold">{rec.currentScore}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Target Score</p>
                      <p className="text-2xl font-bold text-green-600">{rec.targetScore}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Gap</p>
                      <p className="text-2xl font-bold text-orange-600">{rec.targetScore - rec.currentScore}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Est. Hours</p>
                      <p className="text-2xl font-bold">{rec.estimatedHours}h</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold mb-2">Recommended Courses</p>
                    <div className="space-y-2">
                      {rec.courses.map((course) => (
                        <div key={course.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div>
                            <p className="text-sm font-medium">{course.title}</p>
                            <p className="text-xs text-gray-600">{course.difficulty}</p>
                          </div>
                          <Badge variant="outline">{course.duration}h</Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full">Enroll in Courses</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="weaknesses" className="space-y-4">
          <div className="grid gap-4">
            {weaknesses.map((weakness) => (
              <Card key={weakness.area}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    {weakness.area}
                    <Badge variant={weakness.impactOnQuality === 'high' ? 'destructive' : 'secondary'}>
                      {weakness.impactOnQuality} impact
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Current Score: {weakness.score}</span>
                      <span className="text-sm font-medium">Target: {weakness.targetScore}</span>
                    </div>
                    <Progress value={(weakness.score / weakness.targetScore) * 100} />
                    <p className="text-xs text-gray-600">Gap: {weakness.gap} points</p>
                  </div>

                  <div>
                    <p className="text-sm font-semibold mb-2">Common Issues</p>
                    <ul className="space-y-1">
                      {weakness.commonIssues.map((issue, idx) => (
                        <li key={idx} className="text-sm text-gray-600 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                          {issue}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="progress" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Training Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {trainingProgress.map((course) => (
                <div key={course.courseId} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {course.status === 'completed' && <CheckCircle className="w-5 h-5 text-green-500" />}
                      {course.status === 'in_progress' && <Clock className="w-5 h-5 text-blue-500" />}
                      <span className="font-medium">{course.title}</span>
                    </div>
                    <Badge variant={course.status === 'completed' ? 'default' : 'outline'}>{course.progress}%</Badge>
                  </div>
                  <Progress value={course.progress} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-600">Total Enrolled</p>
                <p className="text-2xl font-bold">3</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-green-600">1</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">In Progress</p>
                <p className="text-2xl font-bold text-blue-600">1</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Overall Progress</p>
                <p className="text-2xl font-bold">55%</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="impact" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Training Impact Analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-red-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Before Training</p>
                  <p className="text-2xl font-bold">85.2</p>
                  <p className="text-xs text-gray-600">Quality Score</p>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">After Training</p>
                  <p className="text-2xl font-bold text-green-600">89.1</p>
                  <p className="text-xs text-gray-600">Quality Score</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Improvement</p>
                  <p className="text-2xl font-bold text-blue-600">+3.9</p>
                  <p className="text-xs text-gray-600">Points</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="font-semibold">Approval Speed</p>
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Before: 3.5 hrs</span>
                    <span className="text-sm">→</span>
                    <span className="text-sm text-green-600">After: 2.8 hrs</span>
                  </div>
                  <p className="text-sm text-gray-600">Improvement: -0.7 hrs (20%)</p>
                </div>
                <div className="space-y-2">
                  <p className="font-semibold">Rework Rate</p>
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Before: 8.5%</span>
                    <span className="text-sm">→</span>
                    <span className="text-sm text-green-600">After: 5.2%</span>
                  </div>
                  <p className="text-sm text-gray-600">Improvement: -3.3% (39%)</p>
                </div>
              </div>

              <div className="p-4 bg-yellow-50 rounded-lg border-2 border-yellow-200">
                <p className="font-semibold mb-1">Estimated Bonus Increase</p>
                <p className="text-3xl font-bold text-yellow-600">+$125</p>
                <p className="text-sm text-gray-600 mt-2">Based on improved quality and speed metrics</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
