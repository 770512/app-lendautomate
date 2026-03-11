'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Camera,
  MapPin,
  CheckCircle,
  AlertCircle,
  Download,
  Share2,
  Trash2,
  Eye,
  Clock,
  FileText,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function FieldInspectionModeUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('session');
  const [sessionActive, setSessionActive] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Camera className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Field Inspection Mode</h1>
            </div>
            {sessionActive && <Badge className="bg-green-600">Session Active</Badge>}
          </div>
          <p className="text-gray-600">
            Capture photos, verify location, and complete compliance checks in the field
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="session">Session</TabsTrigger>
            <TabsTrigger value="photos">Photos</TabsTrigger>
            <TabsTrigger value="checklist">Checklist</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Session Tab */}
          <TabsContent value="session" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Active Inspection Session</CardTitle>
                <CardDescription>Loan LOAN-2024-001</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Borrower</p>
                    <p className="text-lg font-semibold">John Smith</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Property Address</p>
                    <p className="text-lg font-semibold">123 Main St, New York, NY</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Loan Amount</p>
                    <p className="text-lg font-semibold">$350,000</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-2">Session Duration</p>
                    <p className="text-lg font-semibold">45 minutes</p>
                  </div>
                </div>

                <div className="border rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold">Current Location</h3>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm">
                      <strong>Coordinates:</strong> 40.7128°N, 74.0060°W
                    </p>
                    <p className="text-sm">
                      <strong>Accuracy:</strong> ±5 meters
                    </p>
                    <p className="text-sm">
                      <strong>Last Updated:</strong> Just now
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                    onClick={() => setSessionActive(false)}
                  >
                    End Session
                  </Button>
                  <Button variant="outline" className="flex-1">
                    Pause Session
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Location-Based Compliance Checks</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'check-001',
                    type: 'Property Inspection',
                    status: 'pending',
                    priority: 'high',
                  },
                  {
                    id: 'check-002',
                    type: 'Disclosure Delivery',
                    status: 'pending',
                    priority: 'critical',
                  },
                  {
                    id: 'check-003',
                    type: 'Document Verification',
                    status: 'pending',
                    priority: 'high',
                  },
                  {
                    id: 'check-004',
                    type: 'Title Inspection',
                    status: 'pending',
                    priority: 'medium',
                  },
                ].map((check) => (
                  <div key={check.id} className="border rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{check.type}</p>
                      <p className="text-sm text-gray-600">
                        {check.status === 'pending' ? 'Awaiting completion' : 'Completed'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        className={
                          check.priority === 'critical'
                            ? 'bg-red-600'
                            : check.priority === 'high'
                              ? 'bg-yellow-600'
                              : 'bg-blue-600'
                        }
                      >
                        {check.priority}
                      </Badge>
                      <Button size="sm" variant="outline">
                        Complete
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Photos Tab */}
          <TabsContent value="photos" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Inspection Photos</CardTitle>
                <CardDescription>3 photos captured</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    id: 'photo-001',
                    type: 'Exterior',
                    caption: 'Front of property',
                    timestamp: '2:30 PM',
                    status: 'uploaded',
                  },
                  {
                    id: 'photo-002',
                    type: 'Violation',
                    caption: 'Missing disclosure document',
                    timestamp: '2:35 PM',
                    status: 'pending',
                  },
                  {
                    id: 'photo-003',
                    type: 'Document',
                    caption: 'Loan agreement signature',
                    timestamp: '2:40 PM',
                    status: 'uploading',
                  },
                ].map((photo) => (
                  <div key={photo.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{photo.type}</p>
                        <p className="text-sm text-gray-600">{photo.caption}</p>
                        <p className="text-xs text-gray-500 mt-1">{photo.timestamp}</p>
                      </div>
                      <Badge
                        className={
                          photo.status === 'uploaded'
                            ? 'bg-green-600'
                            : photo.status === 'uploading'
                              ? 'bg-blue-600'
                              : 'bg-yellow-600'
                        }
                      >
                        {photo.status}
                      </Badge>
                    </div>
                    <div className="bg-gray-200 rounded-lg h-40 mb-3 flex items-center justify-center">
                      <Camera className="h-12 w-12 text-gray-400" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <Eye className="h-4 w-4 mr-2" />
                        View
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Share2 className="h-4 w-4 mr-2" />
                        Share
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  <Camera className="h-4 w-4 mr-2" />
                  Capture New Photo
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Checklist Tab */}
          <TabsContent value="checklist" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Inspection Checklist</CardTitle>
                <CardDescription>0 of 8 items completed</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  {[
                    { category: 'Property', title: 'Property Condition', completed: false },
                    { category: 'Property', title: 'Address Verification', completed: false },
                    { category: 'Disclosure', title: 'TRID Disclosure', completed: false },
                    { category: 'Disclosure', title: 'ECOA Notice', completed: false },
                    { category: 'Documents', title: 'Loan Agreement', completed: false },
                    { category: 'Documents', title: 'Promissory Note', completed: false },
                    { category: 'Verification', title: 'Income Verification', completed: false },
                    { category: 'Verification', title: 'Employment Verification', completed: false },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="border rounded-lg p-4 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          className="w-5 h-5 rounded"
                        />
                        <div>
                          <p className="font-semibold">{item.title}</p>
                          <p className="text-xs text-gray-600">{item.category}</p>
                        </div>
                      </div>
                      {item.completed ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-yellow-600" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold">Completion Progress</span>
                    <span className="text-sm font-semibold">0%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Inspection History</CardTitle>
                <CardDescription>Previous field inspections</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'insp-001',
                    loan: 'LOAN-2024-001',
                    borrower: 'John Smith',
                    date: 'Today, 2:30 PM',
                    photos: 8,
                    violations: 1,
                    duration: 45,
                  },
                  {
                    id: 'insp-002',
                    loan: 'LOAN-2024-002',
                    borrower: 'Jane Doe',
                    date: 'Yesterday, 10:15 AM',
                    photos: 5,
                    violations: 0,
                    duration: 30,
                  },
                  {
                    id: 'insp-003',
                    loan: 'LOAN-2024-003',
                    borrower: 'Michael Johnson',
                    date: '3 days ago, 3:45 PM',
                    photos: 12,
                    violations: 2,
                    duration: 60,
                  },
                ].map((inspection) => (
                  <div key={inspection.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{inspection.loan}</p>
                        <p className="text-sm text-gray-600">{inspection.borrower}</p>
                        <p className="text-xs text-gray-500 mt-1">{inspection.date}</p>
                      </div>
                      <Badge className="bg-green-600">Completed</Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Photos</p>
                        <p className="text-lg font-bold">{inspection.photos}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Violations</p>
                        <p className="text-lg font-bold">{inspection.violations}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Duration</p>
                        <p className="text-lg font-bold">{inspection.duration}m</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="w-full">
                      <FileText className="h-4 w-4 mr-2" />
                      View Report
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
