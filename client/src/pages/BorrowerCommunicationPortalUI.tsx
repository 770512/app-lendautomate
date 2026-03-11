'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Mail, FileText, Clock, CheckCircle, Download, Bell } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function BorrowerCommunicationPortalUI() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [activeTab, setActiveTab] = useState('notifications');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Borrower Communication Portal</h1>
        <p className="text-gray-600 mt-2">Transparent compliance communication with read receipts and acknowledgment tracking</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">5</p>
              <p className="text-sm text-gray-600">Total Notifications</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">4</p>
              <p className="text-sm text-gray-600">Read</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">3</p>
              <p className="text-sm text-gray-600">Acknowledged</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">92%</p>
              <p className="text-sm text-gray-600">Delivery Rate</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="compliance">Compliance Proof</TabsTrigger>
        </TabsList>

        {/* Notifications Tab */}
        <TabsContent value="notifications">
          <div className="space-y-3">
            {[
              {
                id: 'notif-001',
                type: 'Disclosure',
                subject: 'Your Loan Estimate is Ready',
                message: 'Your Loan Estimate has been prepared and is available for review',
                status: 'acknowledged',
                sentAt: '2 days ago',
                readAt: '2 days ago',
                acknowledgedAt: '2 days ago',
                icon: FileText,
              },
              {
                id: 'notif-002',
                type: 'Action Required',
                subject: 'Missing Document: Pay Stubs',
                message: 'We need recent pay stubs to complete your loan application',
                status: 'read',
                sentAt: '10 days ago',
                readAt: '10 days ago',
                acknowledgedAt: null,
                icon: Bell,
              },
              {
                id: 'notif-003',
                type: 'Disclosure',
                subject: 'Closing Disclosure Ready for Review',
                message: 'Your Closing Disclosure is ready. You must review it 3 days before closing',
                status: 'acknowledged',
                sentAt: '7 days ago',
                readAt: '7 days ago',
                acknowledgedAt: '7 days ago',
                icon: FileText,
              },
              {
                id: 'notif-004',
                type: 'Deadline',
                subject: 'Closing Scheduled in 3 Days',
                message: 'Your loan closing is scheduled for March 6, 2026 at 10:00 AM',
                status: 'delivered',
                sentAt: '3 days ago',
                readAt: null,
                acknowledgedAt: null,
                icon: Clock,
              },
              {
                id: 'notif-005',
                type: 'Compliance Status',
                subject: 'Your Loan Compliance Status',
                message: 'Your loan meets all regulatory requirements and is compliant',
                status: 'sent',
                sentAt: '1 day ago',
                readAt: null,
                acknowledgedAt: null,
                icon: CheckCircle,
              },
            ].map((notif) => (
              <Card key={notif.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className="bg-blue-100 text-blue-800 text-xs">{notif.type}</Badge>
                        <p className="font-medium text-sm">{notif.subject}</p>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{notif.message}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-600">
                        <span>Sent: {notif.sentAt}</span>
                        {notif.readAt && <span>Read: {notif.readAt}</span>}
                        {notif.acknowledgedAt && <span>Acknowledged: {notif.acknowledgedAt}</span>}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button size="sm" variant="outline">
                        View
                      </Button>
                      {notif.status !== 'acknowledged' && (
                        <Button size="sm" variant="outline">
                          Acknowledge
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents">
          <div className="space-y-3">
            {[
              {
                name: 'Loan Estimate',
                type: 'TRID Disclosure',
                sentAt: '2 days ago',
                status: 'Delivered & Read',
              },
              {
                name: 'Closing Disclosure',
                type: 'TRID Disclosure',
                sentAt: '7 days ago',
                status: 'Delivered & Read',
              },
              {
                name: 'Privacy Notice',
                type: 'Required Disclosure',
                sentAt: '15 days ago',
                status: 'Delivered & Read',
              },
              {
                name: 'Loan Program Details',
                type: 'Informational',
                sentAt: '20 days ago',
                status: 'Delivered',
              },
            ].map((doc, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="h-4 w-4 text-blue-600" />
                        <p className="font-medium text-sm">{doc.name}</p>
                      </div>
                      <p className="text-xs text-gray-600">{doc.type}</p>
                      <p className="text-xs text-gray-600 mt-1">Sent: {doc.sentAt}</p>
                      <Badge className="mt-2 bg-green-100 text-green-800 text-xs">{doc.status}</Badge>
                    </div>
                    <Button size="sm" className="gap-1">
                      <Download className="h-3 w-3" />
                      Download
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences">
          <Card>
            <CardHeader>
              <CardTitle>Communication Preferences</CardTitle>
              <CardDescription>Manage how you receive compliance communications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium text-sm">Email Notifications</p>
                    <p className="text-xs text-gray-600">Receive updates via email</p>
                  </div>
                  <input type="checkbox" defaultChecked className="h-4 w-4" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium text-sm">SMS Notifications</p>
                    <p className="text-xs text-gray-600">Receive updates via text message</p>
                  </div>
                  <input type="checkbox" className="h-4 w-4" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium text-sm">Push Notifications</p>
                    <p className="text-xs text-gray-600">Receive in-app notifications</p>
                  </div>
                  <input type="checkbox" defaultChecked className="h-4 w-4" />
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="font-medium text-sm mb-3">Notification Frequency</p>
                <div className="space-y-2">
                  {['Immediate', 'Daily Digest', 'Weekly Summary'].map((freq) => (
                    <div key={freq} className="flex items-center gap-2">
                      <input type="radio" name="frequency" defaultChecked={freq === 'Immediate'} className="h-4 w-4" />
                      <label className="text-sm">{freq}</label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="font-medium text-sm mb-3">Quiet Hours</p>
                <div className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked className="h-4 w-4" />
                  <label className="text-sm">Enable quiet hours (10 PM - 8 AM)</label>
                </div>
              </div>

              <Button className="w-full">Save Preferences</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Compliance Proof Tab */}
        <TabsContent value="compliance">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Proof & Delivery Verification</CardTitle>
              <CardDescription>Complete delivery and acknowledgment records for regulatory compliance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  document: 'Loan Estimate',
                  sentAt: '2 days ago',
                  deliveredAt: '2 days ago',
                  readAt: '2 days ago',
                  acknowledgedAt: '2 days ago',
                  recipientEmail: 'borrower@email.com',
                  tamperProof: true,
                },
                {
                  document: 'Closing Disclosure',
                  sentAt: '7 days ago',
                  deliveredAt: '7 days ago',
                  readAt: '7 days ago',
                  acknowledgedAt: '7 days ago',
                  recipientEmail: 'borrower@email.com',
                  tamperProof: true,
                },
              ].map((item, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-2">
                  <p className="font-medium text-sm">{item.document}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span>Sent: {item.sentAt}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span>Delivered: {item.deliveredAt}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span>Read: {item.readAt}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span>Acknowledged: {item.acknowledgedAt}</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t">
                    <p className="text-xs text-gray-600 mb-1">Recipient: {item.recipientEmail}</p>
                    <div className="flex items-center gap-1">
                      {item.tamperProof && (
                        <>
                          <CheckCircle className="h-3 w-3 text-green-600" />
                          <p className="text-xs text-green-600">Tamper-Proof Verified</p>
                        </>
                      )}
                    </div>
                  </div>
                  <Button size="sm" className="w-full mt-2 gap-1">
                    <Download className="h-3 w-3" />
                    Download Receipt
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
