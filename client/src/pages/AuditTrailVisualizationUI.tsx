'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, Eye, Shield, CheckCircle } from 'lucide-react';

export default function AuditTrailVisualizationUI() {
  const [activeTab, setActiveTab] = useState('timeline');

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Compliance Audit Trail</h1>
        <p className="text-gray-600 mt-2">Interactive timeline of all compliance events with tamper-proof verification</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">45</p>
              <p className="text-sm text-gray-600">Total Events</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">2</p>
              <p className="text-sm text-gray-600">Violations</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">18h</p>
              <p className="text-sm text-gray-600">Avg Resolution</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1">
                <Shield className="h-5 w-5 text-green-600" />
                <p className="text-lg font-bold">Verified</p>
              </div>
              <p className="text-sm text-gray-600">Tamper-Proof</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="remediation">Remediation</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
        </TabsList>

        {/* Timeline Tab */}
        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Event Timeline</CardTitle>
              <CardDescription>Complete chronological record of all compliance activities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {[
                  {
                    date: 'Jan 15, 2026',
                    milestone: 'Application Submitted',
                    status: 'completed',
                    events: 1,
                  },
                  {
                    date: 'Jan 20, 2026',
                    milestone: 'Initial Compliance Check',
                    status: 'completed',
                    events: 3,
                  },
                  {
                    date: 'Feb 15, 2026',
                    milestone: 'Disclosure Sent',
                    status: 'completed',
                    events: 2,
                  },
                  {
                    date: 'Feb 20, 2026',
                    milestone: 'Violation Detected',
                    status: 'warning',
                    events: 1,
                  },
                  {
                    date: 'Feb 22, 2026',
                    milestone: 'Remediation Applied',
                    status: 'completed',
                    events: 3,
                  },
                  {
                    date: 'Mar 1, 2026',
                    milestone: 'Final Compliance Check',
                    status: 'completed',
                    events: 2,
                  },
                  {
                    date: 'Mar 3, 2026',
                    milestone: 'Loan Closed',
                    status: 'completed',
                    events: 1,
                  },
                ].map((item, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          item.status === 'completed'
                            ? 'bg-green-600 border-green-600'
                            : 'bg-yellow-600 border-yellow-600'
                        }`}
                      ></div>
                      {index < 6 && <div className="w-0.5 h-16 bg-gray-200"></div>}
                    </div>
                    <div className="pb-4 flex-1">
                      <p className="font-medium text-sm">{item.milestone}</p>
                      <p className="text-xs text-gray-600">{item.date}</p>
                      <p className="text-xs text-gray-600 mt-1">{item.events} event(s)</p>
                      <Button size="sm" variant="outline" className="mt-2">
                        View Details
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Events Tab */}
        <TabsContent value="events">
          <div className="space-y-3">
            {[
              {
                id: 'event-001',
                type: 'Compliance Check',
                category: 'Compliance',
                actor: 'System',
                time: '1 hour ago',
                status: 'success',
                details: 'Fair Lending check passed with score 98.5',
              },
              {
                id: 'event-002',
                type: 'Disclosure Sent',
                category: 'Document',
                actor: 'Sarah Johnson',
                time: '2 days ago',
                status: 'success',
                details: 'Loan Estimate sent to borrower@email.com',
              },
              {
                id: 'event-003',
                type: 'Violation Detected',
                category: 'Compliance',
                actor: 'System',
                time: '3 days ago',
                status: 'warning',
                details: 'Missing TRID disclosure detected',
              },
              {
                id: 'event-004',
                type: 'Remediation Applied',
                category: 'Remediation',
                actor: 'System',
                time: '3 days ago',
                status: 'success',
                details: 'Auto-remediation: Disclosure sent automatically',
              },
              {
                id: 'event-005',
                type: 'Regulatory Filing',
                category: 'Regulatory',
                actor: 'Compliance Officer',
                time: '7 days ago',
                status: 'success',
                details: 'CFPB quarterly report submitted',
              },
            ].map((event) => (
              <Card key={event.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <p className="font-medium text-sm">{event.type}</p>
                        <Badge className="bg-gray-100 text-gray-800 text-xs">{event.category}</Badge>
                      </div>
                      <p className="text-xs text-gray-600">By {event.actor} • {event.time}</p>
                      <p className="text-sm text-gray-700 mt-2">{event.details}</p>
                    </div>
                    <Button size="sm" variant="outline" className="gap-1">
                      <Eye className="h-3 w-3" />
                      View
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Remediation Tab */}
        <TabsContent value="remediation">
          <Card>
            <CardHeader>
              <CardTitle>Remediation Audit Trail</CardTitle>
              <CardDescription>Complete remediation workflow and resolution history</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  violation: 'Missing TRID Disclosure',
                  detected: 'Feb 20, 2026',
                  remediation: 'Auto-Send Disclosure',
                  status: 'Resolved',
                  timeline: [
                    { event: 'Violation Detected', time: 'Feb 20, 10:00 AM' },
                    { event: 'Remediation Initiated', time: 'Feb 20, 10:05 AM' },
                    { event: 'Disclosure Sent', time: 'Feb 20, 10:10 AM' },
                    { event: 'Borrower Acknowledged', time: 'Feb 20, 02:30 PM' },
                    { event: 'Remediation Verified', time: 'Feb 20, 03:00 PM' },
                  ],
                },
              ].map((item, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">{item.violation}</p>
                      <p className="text-xs text-gray-600">Detected: {item.detected}</p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">{item.status}</Badge>
                  </div>
                  <div className="bg-blue-50 p-3 rounded">
                    <p className="text-sm font-medium mb-2">Remediation Steps:</p>
                    {item.timeline.map((step, stepIndex) => (
                      <div key={stepIndex} className="flex gap-2 text-xs mb-2">
                        <div className="w-2 h-2 bg-blue-600 rounded-full mt-1.5 flex-shrink-0"></div>
                        <div>
                          <p className="font-medium">{step.event}</p>
                          <p className="text-gray-600">{step.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Verification Tab */}
        <TabsContent value="verification">
          <Card>
            <CardHeader>
              <CardTitle>Audit Trail Verification</CardTitle>
              <CardDescription>Tamper-proof verification and integrity confirmation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 border-2 border-green-200 bg-green-50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-green-600" />
                  <p className="font-bold text-green-800">Audit Trail Verified</p>
                </div>
                <p className="text-sm text-green-700">All events have been verified and are tamper-proof</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 border rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Total Events</p>
                  <p className="text-2xl font-bold">45</p>
                </div>
                <div className="p-3 border rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Verified Events</p>
                  <p className="text-2xl font-bold">45</p>
                </div>
                <div className="p-3 border rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Integrity Score</p>
                  <p className="text-2xl font-bold">100%</p>
                </div>
                <div className="p-3 border rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Last Verified</p>
                  <p className="text-sm font-bold">Just now</p>
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-lg space-y-2">
                <p className="font-medium text-sm">Verification Details</p>
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span>No modifications detected</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span>No deleted events</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span>Chronological order maintained</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span>All signatures valid</span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-100 rounded-lg">
                <p className="text-xs text-gray-600 mb-2">Audit Signature</p>
                <code className="text-xs break-all font-mono">SHA256:abc123def456ghi789jkl012mno345pqr678stu901vwx234yz</code>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex gap-2">
        <Button className="flex-1 gap-2">
          <Download className="h-4 w-4" />
          Export Audit Trail
        </Button>
        <Button variant="outline" className="flex-1">
          Verify Integrity
        </Button>
      </div>
    </div>
  );
}
