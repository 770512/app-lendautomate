'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { TrendingUp, AlertTriangle, Users, Award, Clock } from 'lucide-react';

export default function TrainingAnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  // Completion trends data
  const completionTrends = [
    { month: 'Jan', completionRate: 78, targetRate: 85 },
    { month: 'Feb', completionRate: 82, targetRate: 85 },
    { month: 'Mar', completionRate: 88, targetRate: 85 },
    { month: 'Apr', completionRate: 91, targetRate: 85 },
    { month: 'May', completionRate: 94, targetRate: 85 },
    { month: 'Jun', completionRate: 97, targetRate: 85 },
  ];

  // Certification expiry forecast
  const expiryForecast = [
    { month: 'Jun', expiring: 2, expired: 0 },
    { month: 'Jul', expiring: 5, expired: 0 },
    { month: 'Aug', expiring: 8, expired: 2 },
    { month: 'Sep', expiring: 6, expired: 3 },
    { month: 'Oct', expiring: 4, expired: 5 },
    { month: 'Nov', expiring: 3, expired: 6 },
  ];

  // Risk scoring by department
  const departmentRiskScores = [
    { department: 'Origination', riskScore: 25, compliance: 95, trainingHours: 42 },
    { department: 'Underwriting', riskScore: 15, compliance: 98, trainingHours: 48 },
    { department: 'Servicing', riskScore: 35, compliance: 92, trainingHours: 38 },
    { department: 'Compliance', riskScore: 5, compliance: 100, trainingHours: 56 },
    { department: 'Operations', riskScore: 20, compliance: 96, trainingHours: 40 },
  ];

  // Staff risk matrix
  const staffRiskMatrix = [
    { name: 'John Smith', role: 'Loan Officer', riskScore: 35, completionRate: 85, trainingHours: 28 },
    { name: 'Sarah Johnson', role: 'Compliance Officer', riskScore: 5, completionRate: 100, trainingHours: 56 },
    { name: 'Mike Davis', role: 'Underwriter', riskScore: 15, completionRate: 95, trainingHours: 48 },
    { name: 'Lisa Anderson', role: 'Loan Officer', riskScore: 55, completionRate: 70, trainingHours: 18 },
    { name: 'Tom Wilson', role: 'Processor', riskScore: 40, completionRate: 80, trainingHours: 32 },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Training Analytics & Risk Scoring</h1>
        <p className="text-gray-600 mt-2">Advanced analytics on training completion, certification expiry, and compliance risk</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Avg Completion Rate</p>
              <p className="text-2xl font-bold">97%</p>
              <p className="text-xs text-green-600 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> +6% from Jan
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Avg Risk Score</p>
              <p className="text-2xl font-bold">24</p>
              <p className="text-xs text-green-600">Low risk overall</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Expiring Soon</p>
              <p className="text-2xl font-bold">5</p>
              <p className="text-xs text-yellow-600">Next 30 days</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">High Risk Staff</p>
              <p className="text-2xl font-bold">2</p>
              <p className="text-xs text-red-600">Require attention</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Avg Training Hours</p>
              <p className="text-2xl font-bold">40.5</p>
              <p className="text-xs text-gray-600">Per staff member</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="departments">By Department</TabsTrigger>
          <TabsTrigger value="staff">Staff Risk Matrix</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="grid grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Certification Expiry Forecast</CardTitle>
                <CardDescription>Predicted certification expirations over next 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={expiryForecast}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="expiring" fill="#fbbf24" name="Expiring" />
                    <Bar dataKey="expired" fill="#ef4444" name="Expired" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>High Risk Staff</CardTitle>
                <CardDescription>Staff requiring immediate attention</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {staffRiskMatrix
                  .filter((s) => s.riskScore > 40)
                  .map((staff) => (
                    <div key={staff.name} className="p-3 border rounded-lg bg-red-50">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium text-sm">{staff.name}</p>
                          <p className="text-xs text-gray-600">{staff.role}</p>
                        </div>
                        <Badge className="bg-red-100 text-red-800">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Risk: {staff.riskScore}
                        </Badge>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1">
                        <p>Completion: {staff.completionRate}% | Training: {staff.trainingHours}h</p>
                        <Button variant="outline" size="sm" className="w-full mt-2">
                          View Details
                        </Button>
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Trends Tab */}
        <TabsContent value="trends">
          <Card>
            <CardHeader>
              <CardTitle>Completion Rate Trends</CardTitle>
              <CardDescription>Training completion rate vs target (85%)</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={completionTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="completionRate" stroke="#3b82f6" name="Actual Rate" strokeWidth={2} />
                  <Line type="monotone" dataKey="targetRate" stroke="#10b981" name="Target Rate" strokeDasharray="5 5" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Department Tab */}
        <TabsContent value="departments">
          <Card>
            <CardHeader>
              <CardTitle>Risk Scoring by Department</CardTitle>
              <CardDescription>Compliance risk assessment across departments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {departmentRiskScores.map((dept) => (
                <div key={dept.department} className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-medium">{dept.department}</p>
                      <p className="text-sm text-gray-600">Compliance: {dept.compliance}% | Training: {dept.trainingHours}h</p>
                    </div>
                    <Badge
                      className={
                        dept.riskScore < 20
                          ? 'bg-green-100 text-green-800'
                          : dept.riskScore < 40
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                      }
                    >
                      Risk: {dept.riskScore}
                    </Badge>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={
                        dept.riskScore < 20
                          ? 'bg-green-600'
                          : dept.riskScore < 40
                            ? 'bg-yellow-600'
                            : 'bg-red-600'
                      }
                      style={{ width: `${100 - dept.riskScore}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Staff Risk Matrix Tab */}
        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle>Staff Risk Matrix</CardTitle>
              <CardDescription>Individual staff risk scores and training status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Name</th>
                      <th className="text-left py-2 px-3">Role</th>
                      <th className="text-center py-2 px-3">Risk Score</th>
                      <th className="text-center py-2 px-3">Completion %</th>
                      <th className="text-center py-2 px-3">Training Hours</th>
                      <th className="text-center py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffRiskMatrix.map((staff) => (
                      <tr key={staff.name} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-3">
                          <p className="font-medium">{staff.name}</p>
                        </td>
                        <td className="py-3 px-3 text-gray-600">{staff.role}</td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            className={
                              staff.riskScore < 20
                                ? 'bg-green-100 text-green-800'
                                : staff.riskScore < 40
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                            }
                          >
                            {staff.riskScore}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-16 bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{ width: `${staff.completionRate}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium">{staff.completionRate}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">{staff.trainingHours}h</td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            className={
                              staff.riskScore < 20
                                ? 'bg-green-100 text-green-800'
                                : staff.riskScore < 40
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                            }
                          >
                            {staff.riskScore < 20 ? 'Low' : staff.riskScore < 40 ? 'Medium' : 'High'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Risk Scoring Methodology */}
      <Card>
        <CardHeader>
          <CardTitle>Risk Scoring Methodology</CardTitle>
          <CardDescription>How compliance risk scores are calculated</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 border rounded-lg">
              <h4 className="font-medium mb-2">Training Completion</h4>
              <p className="text-sm text-gray-600">
                Lower completion rates increase risk. Target: 85%+. Penalty: 1 point per 1% below target.
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <h4 className="font-medium mb-2">Certification Status</h4>
              <p className="text-sm text-gray-600">
                Expired or expiring certifications increase risk. Penalty: 10 points for expired, 5 points for expiring within 30 days.
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <h4 className="font-medium mb-2">Training Hours</h4>
              <p className="text-sm text-gray-600">
                Insufficient training hours increase risk. Target: 40h/year. Penalty: 1 point per 5 hours below target.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
