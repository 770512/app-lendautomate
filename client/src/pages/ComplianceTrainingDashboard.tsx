'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, BookOpen, Award } from 'lucide-react';

export default function ComplianceTrainingDashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Compliance Training & Certification</h1>
        <p className="text-gray-600 mt-2">Mandatory training tracking and certification management</p>
      </div>

      {/* Training Metrics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Total Staff</p>
              <p className="text-2xl font-bold">24</p>
              <p className="text-xs text-gray-500">Active employees</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Compliant</p>
              <p className="text-2xl font-bold">22</p>
              <p className="text-xs text-green-600">91.7% completion</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Expiring Soon</p>
              <p className="text-2xl font-bold">3</p>
              <p className="text-xs text-yellow-600">Within 30 days</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Non-Compliant</p>
              <p className="text-2xl font-bold">2</p>
              <p className="text-xs text-red-600">Action required</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="certificates">Certificates</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Mandatory Training Modules</CardTitle>
                <CardDescription>Required compliance training for all staff</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { name: 'Fair Lending Compliance', completionRate: 95, required: true, hours: 2 },
                  { name: 'TRID Disclosure Rules', completionRate: 92, required: true, hours: 1.5 },
                  { name: 'Anti-Money Laundering', completionRate: 88, required: true, hours: 2 },
                  { name: 'Data Privacy & Security', completionRate: 85, required: true, hours: 1 },
                ].map((module) => (
                  <div key={module.name} className="p-3 border rounded">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">{module.name}</p>
                        <p className="text-sm text-gray-600">{module.hours} hours • Mandatory</p>
                      </div>
                      <Badge className="bg-blue-100 text-blue-800">{module.completionRate}%</Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${module.completionRate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Expiring Certifications</CardTitle>
                <CardDescription>Certifications expiring within 30 days</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { staff: 'John Smith', certification: 'Fair Lending', expiresIn: 15 },
                  { staff: 'Sarah Johnson', certification: 'TRID Disclosure', expiresIn: 22 },
                  { staff: 'Mike Davis', certification: 'AML Compliance', expiresIn: 28 },
                ].map((item) => (
                  <div key={`${item.staff}-${item.certification}`} className="flex items-center justify-between p-3 border rounded bg-yellow-50">
                    <div>
                      <p className="font-medium text-sm">{item.staff}</p>
                      <p className="text-xs text-gray-600">{item.certification}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="bg-yellow-100 text-yellow-800">
                        {item.expiresIn} days
                      </Badge>
                      <Button variant="ghost" size="sm" className="mt-1">
                        Renew
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Courses Tab */}
        <TabsContent value="courses">
          <Card>
            <CardHeader>
              <CardTitle>Available Training Courses</CardTitle>
              <CardDescription>Enroll staff in compliance courses</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  id: 1,
                  name: 'Fair Lending Compliance',
                  duration: '2 hours',
                  provider: 'CFPB',
                  status: 'active',
                  enrolled: 22,
                },
                {
                  id: 2,
                  name: 'TRID Disclosure Rules',
                  duration: '1.5 hours',
                  provider: 'FHFA',
                  status: 'active',
                  enrolled: 21,
                },
                {
                  id: 3,
                  name: 'Anti-Money Laundering',
                  duration: '2 hours',
                  provider: 'FinCEN',
                  status: 'active',
                  enrolled: 21,
                },
                {
                  id: 4,
                  name: 'Data Privacy & Security',
                  duration: '1 hour',
                  provider: 'Internal',
                  status: 'active',
                  enrolled: 20,
                },
              ].map((course) => (
                <div key={course.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{course.name}</p>
                      <p className="text-sm text-gray-600">
                        {course.duration} • {course.provider}
                      </p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">Active</Badge>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-sm text-gray-600">{course.enrolled} staff enrolled</p>
                    <Button variant="outline" size="sm">
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Staff Tab */}
        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle>Staff Compliance Status</CardTitle>
              <CardDescription>Individual staff training and certification status</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'John Smith',
                  role: 'Loan Officer',
                  status: 'compliant',
                  certifications: 3,
                  expiringIn: 15,
                },
                {
                  name: 'Sarah Johnson',
                  role: 'Compliance Officer',
                  status: 'compliant',
                  certifications: 4,
                  expiringIn: 22,
                },
                {
                  name: 'Mike Davis',
                  role: 'Underwriter',
                  status: 'compliant',
                  certifications: 3,
                  expiringIn: 28,
                },
                {
                  name: 'Lisa Anderson',
                  role: 'Loan Officer',
                  status: 'non-compliant',
                  certifications: 2,
                  expiringIn: -5,
                },
              ].map((staff) => (
                <div key={staff.name} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">{staff.name}</p>
                      <p className="text-sm text-gray-600">{staff.role}</p>
                    </div>
                    <Badge
                      className={
                        staff.status === 'compliant'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }
                    >
                      {staff.status === 'compliant' ? (
                        <>
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Compliant
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Non-Compliant
                        </>
                      )}
                    </Badge>
                  </div>
                  <div className="mt-3 text-sm text-gray-600">
                    {staff.certifications} certifications • {staff.expiringIn > 0 ? `Expires in ${staff.expiringIn} days` : 'Expired'}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Certificates Tab */}
        <TabsContent value="certificates">
          <Card>
            <CardHeader>
              <CardTitle>Certification Management</CardTitle>
              <CardDescription>Issue and track staff certifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button className="w-full">Issue New Certificate</Button>

              <div className="space-y-3">
                {[
                  {
                    staff: 'John Smith',
                    certification: 'Fair Lending Compliance',
                    issuedDate: '2023-03-15',
                    expiryDate: '2025-03-15',
                    status: 'valid',
                  },
                  {
                    staff: 'Sarah Johnson',
                    certification: 'TRID Disclosure Rules',
                    issuedDate: '2023-04-20',
                    expiryDate: '2025-04-20',
                    status: 'valid',
                  },
                  {
                    staff: 'Mike Davis',
                    certification: 'Anti-Money Laundering',
                    issuedDate: '2022-06-10',
                    expiryDate: '2024-06-10',
                    status: 'expired',
                  },
                ].map((cert, idx) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{cert.staff}</p>
                        <p className="text-sm text-gray-600">{cert.certification}</p>
                        <p className="text-xs text-gray-500 mt-2">
                          Issued: {cert.issuedDate} • Expires: {cert.expiryDate}
                        </p>
                      </div>
                      <Badge
                        className={
                          cert.status === 'valid'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }
                      >
                        {cert.status === 'valid' ? (
                          <>
                            <Award className="h-3 w-3 mr-1" />
                            Valid
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3 w-3 mr-1" />
                            Expired
                          </>
                        )}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
