'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Clock, AlertTriangle, CheckCircle, Download } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function RegulatoryDeadlineCalendarUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('calendar');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Calendar className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Regulatory Deadline Calendar</h1>
            </div>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
          <p className="text-gray-600">Track compliance deadlines and regulatory filing requirements</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Deadlines</p>
                  <p className="text-2xl font-bold">24</p>
                </div>
                <Calendar className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Upcoming</p>
                  <p className="text-2xl font-bold">8</p>
                </div>
                <Clock className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">At Risk</p>
                  <p className="text-2xl font-bold">2</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Compliance Rate</p>
                  <p className="text-2xl font-bold">95%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="regulators">By Regulator</TabsTrigger>
            <TabsTrigger value="history">Submission History</TabsTrigger>
          </TabsList>

          {/* Calendar Tab */}
          <TabsContent value="calendar" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { month: 'April 2026', deadlines: 5, critical: 2 },
                { month: 'May 2026', deadlines: 3, critical: 1 },
                { month: 'June 2026', deadlines: 4, critical: 1 },
              ].map((month) => (
                <Card key={month.month}>
                  <CardContent className="pt-6">
                    <p className="font-semibold mb-3">{month.month}</p>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Total Deadlines:</span>
                        <span className="font-semibold">{month.deadlines}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Critical:</span>
                        <Badge className="bg-red-600">{month.critical}</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Upcoming Tab */}
          <TabsContent value="upcoming" className="space-y-4">
            <div className="space-y-3">
              {[
                {
                  id: 'deadline-001',
                  title: 'CFPB Monthly Report',
                  dueDate: '2026-04-01',
                  daysRemaining: 29,
                  priority: 'high',
                  status: 'on-track',
                  preparedPercentage: 45,
                },
                {
                  id: 'deadline-002',
                  title: 'OCC Quarterly Report',
                  dueDate: '2026-04-15',
                  daysRemaining: 43,
                  priority: 'critical',
                  status: 'on-track',
                  preparedPercentage: 20,
                },
                {
                  id: 'deadline-003',
                  title: 'Training Certification Renewal',
                  dueDate: '2026-03-20',
                  daysRemaining: 17,
                  priority: 'high',
                  status: 'at-risk',
                  preparedPercentage: 60,
                },
              ].map((deadline) => (
                <Card key={deadline.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="font-semibold text-lg">{deadline.title}</p>
                        <p className="text-sm text-gray-600">Due: {deadline.dueDate}</p>
                      </div>
                      <div className="flex gap-2">
                        <Badge
                          className={
                            deadline.priority === 'critical'
                              ? 'bg-red-600'
                              : deadline.priority === 'high'
                                ? 'bg-orange-600'
                                : 'bg-yellow-600'
                          }
                        >
                          {deadline.priority}
                        </Badge>
                        <Badge className={deadline.status === 'at-risk' ? 'bg-red-600' : 'bg-green-600'}>
                          {deadline.status === 'at-risk' ? 'At Risk' : 'On Track'}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Days Remaining</p>
                        <p className="font-semibold">{deadline.daysRemaining}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Prepared</p>
                        <p className="font-semibold">{deadline.preparedPercentage}%</p>
                      </div>
                    </div>

                    <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${deadline.preparedPercentage}%` }}
                      ></div>
                    </div>

                    <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* By Regulator Tab */}
          <TabsContent value="regulators" className="space-y-4">
            <div className="space-y-3">
              {[
                { name: 'CFPB', color: 'red', deadlines: 12, nextDeadline: '2026-04-01' },
                { name: 'OCC', color: 'blue', deadlines: 8, nextDeadline: '2026-04-15' },
                { name: 'State Banking Commission', color: 'green', deadlines: 4, nextDeadline: '2026-05-01' },
              ].map((regulator) => (
                <Card key={regulator.name}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full bg-${regulator.color}-600`}></div>
                        <div>
                          <p className="font-semibold">{regulator.name}</p>
                          <p className="text-sm text-gray-600">{regulator.deadlines} deadlines</p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Total</p>
                        <p className="font-semibold">{regulator.deadlines}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <p className="text-xs text-gray-600">Next Due</p>
                        <p className="font-semibold text-sm">{regulator.nextDeadline}</p>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      View All
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Submission History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Submission History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    title: 'CFPB Monthly Report - March 2026',
                    submittedDate: '2026-04-01',
                    dueDate: '2026-04-01',
                    status: 'submitted',
                    confirmationNumber: 'CONF-2026-001234',
                  },
                  {
                    title: 'OCC Quarterly Report - Q4 2025',
                    submittedDate: '2026-01-15',
                    dueDate: '2026-01-15',
                    status: 'submitted',
                    confirmationNumber: 'CONF-2026-001233',
                  },
                  {
                    title: 'State Banking Report - Q1 2026',
                    submittedDate: '2026-02-28',
                    dueDate: '2026-03-01',
                    status: 'submitted',
                    confirmationNumber: 'CONF-2026-001232',
                  },
                ].map((submission) => (
                  <div key={submission.title} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <p className="font-semibold">{submission.title}</p>
                      <Badge className="bg-green-600">Submitted</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 mb-2">
                      <div>Submitted: {submission.submittedDate}</div>
                      <div className="text-right">Due: {submission.dueDate}</div>
                    </div>

                    <p className="text-xs text-gray-500">Confirmation: {submission.confirmationNumber}</p>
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
