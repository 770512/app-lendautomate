'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Shield, Lock, CheckCircle, AlertTriangle, Download, Eye } from 'lucide-react';

export default function BlockchainAuditTrailUI() {
  const [activeTab, setActiveTab] = useState('trail');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold">Blockchain Audit Trail</h1>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
              <Button className="bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                <Eye className="h-4 w-4 mr-2" />
                Verify
              </Button>
            </div>
          </div>
          <p className="text-gray-600">Tamper-proof compliance verification with immutable regulatory proof</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Records</p>
                  <p className="text-2xl font-bold">15K</p>
                </div>
                <Lock className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Verified</p>
                  <p className="text-2xl font-bold">99.99%</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Tampering</p>
                  <p className="text-2xl font-bold">0</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Trust Level</p>
                  <p className="text-2xl font-bold">High</p>
                </div>
                <Shield className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="trail">Audit Trail</TabsTrigger>
            <TabsTrigger value="verification">Verification</TabsTrigger>
            <TabsTrigger value="integrity">Integrity</TabsTrigger>
            <TabsTrigger value="certificates">Certificates</TabsTrigger>
          </TabsList>

          {/* Audit Trail Tab */}
          <TabsContent value="trail" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Event Timeline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    id: 'event-001',
                    timestamp: '2026-03-03T10:30:00Z',
                    eventType: 'compliance_check',
                    description: 'TRID disclosure verification completed',
                    userId: 'user-001',
                    userName: 'Jane Doe',
                    severity: 'high',
                    blockchainId: 'block-abc123',
                    hash: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6',
                    verified: true,
                  },
                  {
                    id: 'event-002',
                    timestamp: '2026-03-02T14:15:00Z',
                    eventType: 'violation_recorded',
                    description: 'Fair lending violation flagged',
                    userId: 'user-002',
                    userName: 'John Smith',
                    severity: 'critical',
                    blockchainId: 'block-def456',
                    hash: 'b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7',
                    verified: true,
                  },
                  {
                    id: 'event-003',
                    timestamp: '2026-03-01T09:45:00Z',
                    eventType: 'remediation_applied',
                    description: 'Missing disclosure added to file',
                    userId: 'user-001',
                    userName: 'Jane Doe',
                    severity: 'medium',
                    blockchainId: 'block-ghi789',
                    hash: 'c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
                    verified: true,
                  },
                ].map((event) => (
                  <div key={event.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold">{event.description}</p>
                          <Badge
                            className={
                              event.severity === 'critical'
                                ? 'bg-red-600'
                                : event.severity === 'high'
                                  ? 'bg-orange-600'
                                  : 'bg-yellow-600'
                            }
                          >
                            {event.severity}
                          </Badge>
                          {event.verified && (
                            <Badge className="bg-green-600">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">By {event.userName}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3 text-xs text-gray-600">
                      <div>
                        <p className="font-semibold text-gray-700">Timestamp</p>
                        <p>{new Date(event.timestamp).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-700">Blockchain ID</p>
                        <p className="font-mono">{event.blockchainId}</p>
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded p-2 mb-3">
                      <p className="text-xs font-semibold text-gray-600 mb-1">Hash</p>
                      <p className="font-mono text-xs break-all">{event.hash}</p>
                    </div>

                    <Button variant="outline" size="sm" className="w-full">
                      View Details
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Verification Tab */}
          <TabsContent value="verification" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Audit Trail Verification Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    name: 'Hash Chain Integrity',
                    status: 'valid',
                    details: 'All hashes verified and linked correctly',
                  },
                  {
                    name: 'Timestamp Consistency',
                    status: 'valid',
                    details: 'All timestamps in correct chronological order',
                  },
                  {
                    name: 'Signature Verification',
                    status: 'valid',
                    details: 'All digital signatures verified and authentic',
                  },
                  {
                    name: 'Event Sequence',
                    status: 'valid',
                    details: 'Event sequence maintains logical integrity',
                  },
                  {
                    name: 'Data Consistency',
                    status: 'valid',
                    details: 'All data fields consistent and complete',
                  },
                ].map((check) => (
                  <div key={check.name} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{check.name}</p>
                      <Badge className="bg-green-600">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {check.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{check.details}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Overall Verification Result</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-6">
                  <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
                  <p className="text-2xl font-bold mb-2">Verification Passed</p>
                  <p className="text-gray-600 mb-4">All integrity checks completed successfully</p>
                  <Badge className="bg-green-600 text-lg px-4 py-2">Tamper-Proof Verified</Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Integrity Tab */}
          <TabsContent value="integrity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Integrity Report</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[
                    { label: 'Total Events', value: '24' },
                    { label: 'Verified Events', value: '24' },
                    { label: 'Tampered Events', value: '0' },
                    { label: 'Valid Hashes', value: '24' },
                    { label: 'Invalid Hashes', value: '0' },
                    { label: 'Integrity Score', value: '100%' },
                  ].map((metric) => (
                    <div key={metric.label} className="bg-gray-50 rounded-lg p-4 text-center">
                      <p className="text-sm text-gray-600 mb-1">{metric.label}</p>
                      <p className="text-2xl font-bold">{metric.value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Forensic Analysis</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tampering Indicators:</span>
                      <Badge className="bg-green-600">0</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Suspicious Activity:</span>
                      <Badge className="bg-green-600">0</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Unauthorized Access:</span>
                      <Badge className="bg-green-600">0</Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Certificates Tab */}
          <TabsContent value="certificates" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Compliance Certificates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { cert: 'ISO 27001', status: 'valid', expiryDate: '2027-03-03' },
                  { cert: 'SOC 2 Type II', status: 'valid', expiryDate: '2027-03-03' },
                  { cert: 'CFPB Compliant', status: 'valid', expiryDate: '2027-03-03' },
                  { cert: 'OCC Compliant', status: 'valid', expiryDate: '2027-03-03' },
                  { cert: 'State Banking Compliant', status: 'valid', expiryDate: '2027-03-03' },
                ].map((cert) => (
                  <div key={cert.cert} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold">{cert.cert}</p>
                      <Badge className="bg-green-600">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Valid
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">Expires: {cert.expiryDate}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Verification Certificate</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="font-semibold mb-2">Certificate ID</p>
                  <p className="font-mono text-sm break-all">cert-abc123def456ghi789jkl012mno345</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Issued Date</p>
                    <p className="font-semibold">2026-03-03</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Expiry Date</p>
                    <p className="font-semibold">2027-03-03</p>
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                  <Download className="h-4 w-4 mr-2" />
                  Download Certificate
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
