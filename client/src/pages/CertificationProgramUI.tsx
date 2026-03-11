'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, Award, TrendingUp, Calendar } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function CertificationProgramUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Certification Program</h1>
        <p className="text-gray-600 mt-2">Tiered certification with public verification for loan officers</p>
      </div>

      {/* Current Certification Status */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Your Current Certification</p>
              <p className="text-2xl font-bold mt-1">Gold Certified</p>
              <p className="text-sm text-gray-600 mt-1">Valid until March 1, 2027</p>
            </div>
            <div className="text-right">
              <Award className="h-12 w-12 text-yellow-500 mb-2" />
              <p className="text-xs text-gray-600">CERT-2024-GOLD-12345</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="levels">Levels</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="verify">Verify</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Certification Overview</CardTitle>
                <CardDescription>Your certification details and public profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Certification Level</p>
                    <p className="text-xl font-bold mt-1">Gold</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Status</p>
                    <p className="text-xl font-bold mt-1 text-green-600">Active</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Issued Date</p>
                    <p className="text-xl font-bold mt-1">Mar 1, 2024</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-gray-600">Expiry Date</p>
                    <p className="text-xl font-bold mt-1">Mar 1, 2027</p>
                  </div>
                </div>

                <div className="p-4 border rounded-lg bg-gray-50">
                  <p className="text-sm font-medium mb-2">Public Verification URL</p>
                  <p className="text-sm text-blue-600 break-all">
                    https://app.mortgageautomator.com/verify/cert-001
                  </p>
                  <Button size="sm" className="mt-3">
                    Copy Link
                  </Button>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Endorsements</p>
                  <div className="flex gap-2 flex-wrap">
                    <Badge>Fair Lending Expert</Badge>
                    <Badge>Disclosure Specialist</Badge>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button className="flex-1">Export Certificate</Button>
                  <Button variant="outline" className="flex-1">
                    Share Profile
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Continuing Education</CardTitle>
                <CardDescription>Hours required to maintain your certification</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium">Required Hours</p>
                    <p className="text-lg font-bold">15 hours</p>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '53%' }}></div>
                  </div>
                  <p className="text-sm text-gray-600 mt-2">8 of 15 hours completed (53%)</p>
                  <p className="text-sm text-gray-600">Deadline: January 1, 2027</p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Completed Courses</p>
                  {[
                    { name: 'Fair Lending Updates 2024', hours: 3 },
                    { name: 'Regulatory Changes', hours: 5 },
                  ].map((course) => (
                    <div key={course.name} className="p-3 border rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                        <p className="text-sm">{course.name}</p>
                      </div>
                      <p className="text-sm font-medium">{course.hours}h</p>
                    </div>
                  ))}
                </div>

                <Button className="w-full">Browse Available Courses</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Levels Tab */}
        <TabsContent value="levels">
          <div className="space-y-4">
            {[
              {
                id: 'bronze',
                name: 'Bronze Certified',
                tier: 1,
                requirements: { training: 20, exam: 70, experience: 0 },
                benefits: ['Basic compliance knowledge', 'Certificate of completion'],
              },
              {
                id: 'silver',
                name: 'Silver Certified',
                tier: 2,
                requirements: { training: 40, exam: 80, experience: 1 },
                benefits: ['Advanced compliance', 'Public verification', 'Digital badge'],
              },
              {
                id: 'gold',
                name: 'Gold Certified',
                tier: 3,
                current: true,
                requirements: { training: 60, exam: 85, experience: 2 },
                benefits: ['Expert-level compliance', 'Public verification', 'Premium badge', 'Quarterly webinars'],
              },
              {
                id: 'platinum',
                name: 'Platinum Certified',
                tier: 4,
                requirements: { training: 100, exam: 90, experience: 3 },
                benefits: ['Master-level expertise', 'Exclusive badge', 'Mentor access', 'Monthly forums'],
              },
            ].map((level) => (
              <Card key={level.id} className={level.current ? 'border-blue-500 bg-blue-50' : ''}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-lg font-bold">{level.name}</p>
                        {level.current && <Badge className="bg-blue-600">Current</Badge>}
                      </div>
                      <p className="text-sm text-gray-600 mt-1">Tier {level.tier}</p>
                    </div>
                    <Award className="h-8 w-8 text-gray-400" />
                  </div>

                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-600">Training Hours</p>
                      <p className="text-lg font-bold">{level.requirements.training}</p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-600">Exam Score</p>
                      <p className="text-lg font-bold">{level.requirements.exam}%</p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-600">Experience</p>
                      <p className="text-lg font-bold">{level.requirements.experience}y</p>
                    </div>
                  </div>

                  <div className="mb-3">
                    <p className="text-sm font-medium mb-2">Benefits</p>
                    <ul className="space-y-1">
                      {level.benefits.map((benefit) => (
                        <li key={benefit} className="text-sm text-gray-600 flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {!level.current && (
                    <Button className="w-full">Enroll in {level.name}</Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Progress Tab */}
        <TabsContent value="progress">
          <Card>
            <CardHeader>
              <CardTitle>Training Progress</CardTitle>
              <CardDescription>Your certification journey and completed modules</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium">Overall Progress</p>
                  <p className="text-lg font-bold">80%</p>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div className="bg-blue-600 h-3 rounded-full" style={{ width: '80%' }}></div>
                </div>
                <p className="text-sm text-gray-600 mt-2">12 of 15 modules completed</p>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Completed Modules</p>
                {[
                  { name: 'Fair Lending Compliance', score: 92 },
                  { name: 'Disclosure Requirements', score: 88 },
                  { name: 'Pricing Practices', score: 85 },
                ].map((module) => (
                  <div key={module.name} className="p-3 border rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <p className="text-sm">{module.name}</p>
                    </div>
                    <p className="text-sm font-medium">{module.score}%</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">In Progress</p>
                <div className="p-3 border rounded-lg">
                  <p className="text-sm font-medium">Pricing Practices</p>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '65%' }}></div>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">65% complete</p>
                </div>
              </div>

              <Button className="w-full">Continue Training</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Verify Tab */}
        <TabsContent value="verify">
          <Card>
            <CardHeader>
              <CardTitle>Verify Certification</CardTitle>
              <CardDescription>Verify someone's compliance certification</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Verification Code</label>
                <input
                  type="text"
                  placeholder="Enter certification code (e.g., CERT-2024-GOLD-12345)"
                  className="w-full px-4 py-2 border rounded-lg mt-2"
                />
              </div>

              <Button className="w-full">Verify Certification</Button>

              <div className="p-4 border rounded-lg bg-gray-50">
                <p className="text-sm font-medium mb-3">Verification Result</p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm">Name</p>
                    <p className="text-sm font-medium">John Smith</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm">Certification Level</p>
                    <p className="text-sm font-medium">Gold</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm">Status</p>
                    <Badge className="bg-green-100 text-green-800">Active</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm">Issued Date</p>
                    <p className="text-sm font-medium">Mar 1, 2024</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm">Expiry Date</p>
                    <p className="text-sm font-medium">Mar 1, 2027</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Staff Tab */}
        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle>Staff Certification Status</CardTitle>
              <CardDescription>Organization-wide certification overview</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-4 mb-4">
                <div className="p-4 border rounded-lg text-center">
                  <p className="text-3xl font-bold">145</p>
                  <p className="text-xs text-gray-600 mt-1">Total Certified</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <p className="text-3xl font-bold">78.5%</p>
                  <p className="text-xs text-gray-600 mt-1">Certification Rate</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <p className="text-3xl font-bold">3</p>
                  <p className="text-xs text-gray-600 mt-1">Expiring Soon</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <p className="text-3xl font-bold">4</p>
                  <p className="text-xs text-gray-600 mt-1">Expired</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">By Certification Level</p>
                {[
                  { level: 'Bronze', count: 45, percentage: 31 },
                  { level: 'Silver', count: 52, percentage: 36 },
                  { level: 'Gold', count: 35, percentage: 24 },
                  { level: 'Platinum', count: 13, percentage: 9 },
                ].map((item) => (
                  <div key={item.level} className="p-3 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium">{item.level}</p>
                      <p className="text-sm font-bold">{item.count}</p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${item.percentage}%` }}></div>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{item.percentage}%</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Expiring Soon (30 days)</p>
                {[
                  { name: 'John Smith', level: 'Gold', expiresIn: '7 days' },
                  { name: 'Sarah Johnson', level: 'Silver', expiresIn: '14 days' },
                  { name: 'Mike Davis', level: 'Bronze', expiresIn: '21 days' },
                ].map((officer) => (
                  <div key={officer.name} className="p-3 border rounded-lg flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{officer.name}</p>
                      <p className="text-xs text-gray-600">{officer.level} • Expires in {officer.expiresIn}</p>
                    </div>
                    <Button size="sm" variant="outline">
                      Remind
                    </Button>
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
