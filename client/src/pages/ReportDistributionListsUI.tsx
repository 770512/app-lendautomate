'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Trash2, Mail, Users, Clock, CheckCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ReportDistributionListsUI() {
  const helpTemplate = useHelpTemplate('reports');
  const [activeTab, setActiveTab] = useState('lists');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Report Distribution Lists</h1>
          <p className="text-gray-600">Manage distribution groups for automated report delivery</p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="lists">Distribution Lists</TabsTrigger>
            <TabsTrigger value="schedules">Schedules</TabsTrigger>
            <TabsTrigger value="delivery">Delivery History</TabsTrigger>
          </TabsList>

          {/* Lists Tab */}
          <TabsContent value="lists" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">All Distribution Lists</h2>
              <Button className="bg-blue-600 hover:bg-blue-700">Create New List</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  id: 'list-001',
                  name: 'Executive Team',
                  desc: 'Senior leadership and executives',
                  members: 5,
                  schedules: 3,
                  status: 'active',
                },
                {
                  id: 'list-002',
                  name: 'Compliance Officers',
                  desc: 'All compliance and audit staff',
                  members: 12,
                  schedules: 5,
                  status: 'active',
                },
                {
                  id: 'list-003',
                  name: 'Regulatory Agencies',
                  desc: 'CFPB, OCC, and state regulators',
                  members: 8,
                  schedules: 2,
                  status: 'active',
                },
                {
                  id: 'list-004',
                  name: 'Loan Officers',
                  desc: 'All loan origination officers',
                  members: 25,
                  schedules: 1,
                  status: 'active',
                },
              ].map((list) => (
                <Card key={list.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{list.name}</CardTitle>
                        <CardDescription>{list.desc}</CardDescription>
                      </div>
                      <Badge className="bg-green-600">Active</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                      <div>
                        <p className="text-gray-600">Members</p>
                        <p className="font-bold text-lg">{list.members}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Schedules</p>
                        <p className="font-bold text-lg">{list.schedules}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs flex-1">
                        <Users className="h-3 w-3 mr-1" />
                        Members
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs flex-1">
                        <Mail className="h-3 w-3 mr-1" />
                        Test
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs text-red-600">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* List Details */}
            <Card>
              <CardHeader>
                <CardTitle>Executive Team - Members</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { email: 'jane.doe@company.com', name: 'Jane Doe', role: 'CEO' },
                  { email: 'john.smith@company.com', name: 'John Smith', role: 'CFO' },
                  { email: 'sarah.wilson@company.com', name: 'Sarah Wilson', role: 'COO' },
                  { email: 'mike.johnson@company.com', name: 'Mike Johnson', role: 'CRO' },
                  { email: 'lisa.anderson@company.com', name: 'Lisa Anderson', role: 'General Counsel' },
                ].map((member, idx) => (
                  <div key={idx} className="p-3 border rounded-lg flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-sm">{member.name}</p>
                      <p className="text-xs text-gray-600">{member.email}</p>
                      <p className="text-xs text-gray-600">{member.role}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="text-red-600">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
                <Button variant="outline" className="w-full mt-3">
                  Add Member
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedules Tab */}
          <TabsContent value="schedules" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>List Schedules</CardTitle>
                <CardDescription>Reports scheduled for distribution lists</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    list: 'Executive Team',
                    report: 'Executive Summary',
                    frequency: 'Daily at 8:00 AM',
                    members: 5,
                    status: 'active',
                    nextRun: '2026-03-04 8:00 AM',
                  },
                  {
                    list: 'Compliance Officers',
                    report: 'Full Compliance Report',
                    frequency: 'Weekly on Monday',
                    members: 12,
                    status: 'active',
                    nextRun: '2026-03-10 9:00 AM',
                  },
                  {
                    list: 'Regulatory Agencies',
                    report: 'Regulatory Compliance',
                    frequency: 'Monthly on 1st',
                    members: 8,
                    status: 'active',
                    nextRun: '2026-04-01 10:00 AM',
                  },
                ].map((schedule, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{schedule.list}</p>
                        <p className="text-sm text-gray-600">{schedule.report}</p>
                        <p className="text-sm text-gray-600">{schedule.frequency}</p>
                      </div>
                      <Badge className="bg-green-600">{schedule.members} members</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">Next run: {schedule.nextRun}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        Run Now
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs text-red-600">
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Delivery History Tab */}
          <TabsContent value="delivery" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Delivery History</CardTitle>
                <CardDescription>Recent report deliveries to distribution lists</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    list: 'Executive Team',
                    report: 'Executive Summary',
                    date: '2026-03-03 8:00 AM',
                    total: 5,
                    delivered: 5,
                    failed: 0,
                    status: 'success',
                  },
                  {
                    list: 'Compliance Officers',
                    report: 'Full Compliance Report',
                    date: '2026-03-03 9:00 AM',
                    total: 12,
                    delivered: 12,
                    failed: 0,
                    status: 'success',
                  },
                  {
                    list: 'Loan Officers',
                    report: 'Officer Performance',
                    date: '2026-03-02 10:00 AM',
                    total: 25,
                    delivered: 23,
                    failed: 2,
                    status: 'partial',
                  },
                ].map((delivery, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{delivery.list}</p>
                        <p className="text-sm text-gray-600">{delivery.report}</p>
                        <p className="text-xs text-gray-600">{delivery.date}</p>
                      </div>
                      <Badge
                        className={
                          delivery.status === 'success'
                            ? 'bg-green-600'
                            : 'bg-yellow-600'
                        }
                      >
                        {delivery.status === 'success' ? '✓ Success' : '⚠ Partial'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm mb-3">
                      <div>
                        <p className="text-gray-600">Total</p>
                        <p className="font-bold">{delivery.total}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Delivered</p>
                        <p className="font-bold text-green-600">{delivery.delivered}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Failed</p>
                        <p className="font-bold text-red-600">{delivery.failed}</p>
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
