'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Play,
  Pause,
  Trash2,
  Eye,
  Settings,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ReportSchedulingDashboardUI() {
  const helpTemplate = useHelpTemplate('reports');
  const [activeTab, setActiveTab] = useState('calendar');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Report Scheduling Dashboard</h1>
          <p className="text-gray-600">Manage scheduled reports and execution history</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Schedules', value: '12', icon: '📅', color: 'bg-blue-100' },
            { label: 'Active Schedules', value: '10', icon: '✅', color: 'bg-green-100' },
            { label: 'Upcoming Reports', value: '5', icon: '⏰', color: 'bg-yellow-100' },
            { label: 'Success Rate', value: '98.6%', icon: '📊', color: 'bg-purple-100' },
          ].map((stat, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className={`${stat.color} p-3 rounded-lg mb-3 w-fit text-2xl`}>{stat.icon}</div>
                <p className="text-sm text-gray-600">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="calendar">Calendar View</TabsTrigger>
            <TabsTrigger value="schedules">All Schedules</TabsTrigger>
            <TabsTrigger value="history">Execution History</TabsTrigger>
          </TabsList>

          {/* Calendar Tab */}
          <TabsContent value="calendar" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Report Calendar - March 2026</CardTitle>
                <CardDescription>View all scheduled reports for the month</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2 mb-4">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                    <div key={day} className="text-center font-semibold text-sm text-gray-600 py-2">
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: 31 }).map((_, idx) => {
                    const day = idx + 1;
                    const hasReports = [1, 4, 10, 15, 20, 25].includes(day);
                    return (
                      <div
                        key={day}
                        className={`p-3 border rounded-lg text-center cursor-pointer transition ${
                          hasReports
                            ? 'bg-blue-50 border-blue-300 hover:bg-blue-100'
                            : 'bg-white hover:bg-gray-50'
                        }`}
                      >
                        <p className="font-semibold text-sm">{day}</p>
                        {hasReports && <p className="text-xs text-blue-600 mt-1">📊 Report</p>}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Upcoming Reports */}
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Reports (Next 7 Days)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    date: 'Mar 4, 2026 8:00 AM',
                    report: 'Executive Summary',
                    recipients: 5,
                    status: 'scheduled',
                  },
                  {
                    date: 'Mar 5, 2026 2:00 PM',
                    report: 'Violation Analysis',
                    recipients: 3,
                    status: 'scheduled',
                  },
                  {
                    date: 'Mar 10, 2026 9:00 AM',
                    report: 'Full Compliance Report',
                    recipients: 8,
                    status: 'scheduled',
                  },
                ].map((report, idx) => (
                  <div key={idx} className="p-4 border rounded-lg hover:bg-gray-50">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{report.report}</p>
                        <p className="text-sm text-gray-600">{report.date}</p>
                      </div>
                      <Badge className="bg-blue-600">{report.recipients} recipients</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        <Eye className="h-3 w-3 mr-1" />
                        Preview
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Play className="h-3 w-3 mr-1" />
                        Run Now
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedules Tab */}
          <TabsContent value="schedules" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>All Scheduled Reports</CardTitle>
                    <CardDescription>Manage report schedules</CardDescription>
                  </div>
                  <Button className="bg-blue-600 hover:bg-blue-700">Create Schedule</Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'sched-001',
                    report: 'Executive Summary',
                    frequency: 'Daily at 8:00 AM',
                    recipients: 5,
                    status: 'active',
                    lastRun: '2026-03-03 8:00 AM',
                    nextRun: '2026-03-04 8:00 AM',
                  },
                  {
                    id: 'sched-002',
                    report: 'Full Compliance Report',
                    frequency: 'Weekly on Monday',
                    recipients: 8,
                    status: 'active',
                    lastRun: '2026-03-03 9:00 AM',
                    nextRun: '2026-03-10 9:00 AM',
                  },
                  {
                    id: 'sched-003',
                    report: 'Regulatory Compliance',
                    frequency: 'Monthly on 1st',
                    recipients: 3,
                    status: 'active',
                    lastRun: '2026-02-01 10:00 AM',
                    nextRun: '2026-04-01 10:00 AM',
                  },
                ].map((schedule) => (
                  <div key={schedule.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <p className="font-semibold">{schedule.report}</p>
                        <p className="text-sm text-gray-600">{schedule.frequency}</p>
                        <div className="flex gap-4 mt-2 text-xs text-gray-600">
                          <span>📧 {schedule.recipients} recipients</span>
                          <span>Last: {schedule.lastRun}</span>
                          <span>Next: {schedule.nextRun}</span>
                        </div>
                      </div>
                      <Badge className="bg-green-600">Active</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        <Play className="h-3 w-3 mr-1" />
                        Run Now
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Pause className="h-3 w-3 mr-1" />
                        Pause
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Settings className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs text-red-600">
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Execution History</CardTitle>
                <CardDescription>Recent report executions and delivery status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'exec-001',
                    report: 'Executive Summary',
                    time: '2026-03-03 8:00 AM',
                    duration: '2.3 seconds',
                    recipients: 5,
                    delivered: 5,
                    failed: 0,
                    status: 'success',
                  },
                  {
                    id: 'exec-002',
                    report: 'Full Compliance Report',
                    time: '2026-03-03 9:00 AM',
                    duration: '4.1 seconds',
                    recipients: 8,
                    delivered: 8,
                    failed: 0,
                    status: 'success',
                  },
                  {
                    id: 'exec-003',
                    report: 'Executive Summary',
                    time: '2026-03-02 8:00 AM',
                    duration: '2.1 seconds',
                    recipients: 5,
                    delivered: 4,
                    failed: 1,
                    status: 'partial',
                  },
                ].map((execution) => (
                  <div key={execution.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{execution.report}</p>
                        <p className="text-sm text-gray-600">{execution.time}</p>
                      </div>
                      <Badge
                        className={
                          execution.status === 'success'
                            ? 'bg-green-600'
                            : execution.status === 'partial'
                              ? 'bg-yellow-600'
                              : 'bg-red-600'
                        }
                      >
                        {execution.status === 'success' ? '✓ Success' : '⚠ Partial'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-4 text-sm mb-3">
                      <div>
                        <p className="text-gray-600">Duration</p>
                        <p className="font-semibold">{execution.duration}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Recipients</p>
                        <p className="font-semibold">{execution.recipients}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Delivered</p>
                        <p className="font-semibold text-green-600">{execution.delivered}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Failed</p>
                        <p className="font-semibold text-red-600">{execution.failed}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="text-xs">
                      View Details
                    </Button>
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
