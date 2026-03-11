'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Eye,
  Menu,
  Bell,
  Settings,
  Share2,
  MessageSquare,
  TrendingUp,
  Smartphone,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function MobileComplianceDashboard() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('alerts');
  const [selectedAlert, setSelectedAlert] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-gray-50">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      {/* Mobile Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
              CO
            </div>
            <div>
              <p className="font-semibold text-sm">Sarah Johnson</p>
              <p className="text-xs text-gray-600">Compliance Officer</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="relative">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </Button>
            <Button size="sm" variant="ghost">
              <Settings className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Stats - Mobile Optimized */}
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
            <CardContent className="pt-4">
              <p className="text-2xl font-bold text-red-700">5</p>
              <p className="text-xs text-red-600 font-medium">Critical Alerts</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
            <CardContent className="pt-4">
              <p className="text-2xl font-bold text-yellow-700">12</p>
              <p className="text-xs text-yellow-600 font-medium">Pending Review</p>
            </CardContent>
          </Card>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="pt-4">
              <p className="text-2xl font-bold text-green-700">8</p>
              <p className="text-xs text-green-600 font-medium">Resolved Today</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="pt-4">
              <p className="text-2xl font-bold text-blue-700">94.5%</p>
              <p className="text-xs text-blue-600 font-medium">Compliance Score</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tabs - Mobile Optimized */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full grid grid-cols-3 rounded-none border-b bg-white">
          <TabsTrigger value="alerts" className="rounded-none">
            <AlertCircle className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Alerts</span>
          </TabsTrigger>
          <TabsTrigger value="violations" className="rounded-none">
            <Eye className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Violations</span>
          </TabsTrigger>
          <TabsTrigger value="stats" className="rounded-none">
            <TrendingUp className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Stats</span>
          </TabsTrigger>
        </TabsList>

        {/* Alerts Tab */}
        <TabsContent value="alerts" className="p-0">
          <div className="space-y-2 p-4">
            {[
              {
                id: 'alert-001',
                severity: 'critical',
                title: 'Fair Lending Violation',
                description: 'Pricing disparity in LOAN-2024-001',
                borrower: 'John Smith',
                time: '5 min ago',
              },
              {
                id: 'alert-002',
                severity: 'high',
                title: 'Missing TRID Disclosure',
                description: 'LOAN-2024-002 missing disclosure',
                borrower: 'Jane Doe',
                time: '10 min ago',
              },
              {
                id: 'alert-003',
                severity: 'high',
                title: 'Regulatory Filing Deadline',
                description: 'CFPB quarterly report due in 2 days',
                borrower: 'System',
                time: '15 min ago',
              },
              {
                id: 'alert-004',
                severity: 'medium',
                title: 'Certification Expiring',
                description: 'Fair Lending cert expires in 30 days',
                borrower: 'System',
                time: '20 min ago',
              },
              {
                id: 'alert-005',
                severity: 'medium',
                title: 'Documentation Incomplete',
                description: 'LOAN-2024-003 missing documents',
                borrower: 'Michael Johnson',
                time: '25 min ago',
              },
            ].map((alert) => (
              <Card
                key={alert.id}
                className={`cursor-pointer transition-all ${
                  selectedAlert === alert.id ? 'ring-2 ring-blue-500' : ''
                } ${
                  alert.severity === 'critical'
                    ? 'border-red-300 bg-red-50'
                    : alert.severity === 'high'
                      ? 'border-yellow-300 bg-yellow-50'
                      : 'border-gray-300 bg-gray-50'
                }`}
                onClick={() => setSelectedAlert(selectedAlert === alert.id ? null : alert.id)}
              >
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      {alert.severity === 'critical' ? (
                        <AlertCircle className="h-5 w-5 text-red-600" />
                      ) : alert.severity === 'high' ? (
                        <AlertCircle className="h-5 w-5 text-yellow-600" />
                      ) : (
                        <Clock className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{alert.title}</p>
                      <p className="text-xs text-gray-600 mt-1">{alert.description}</p>
                      <p className="text-xs text-gray-500 mt-1">{alert.borrower} • {alert.time}</p>
                    </div>
                    <Badge
                      className={
                        alert.severity === 'critical'
                          ? 'bg-red-600'
                          : alert.severity === 'high'
                            ? 'bg-yellow-600'
                            : 'bg-blue-600'
                      }
                    >
                      {alert.severity}
                    </Badge>
                  </div>

                  {/* Expanded Actions */}
                  {selectedAlert === alert.id && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-2">
                      <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                        <Eye className="h-4 w-4 mr-2" />
                        Review
                      </Button>
                      <Button size="sm" className="w-full bg-green-600 hover:bg-green-700 text-white">
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Remediate
                      </Button>
                      <Button size="sm" variant="outline" className="w-full">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Add Notes
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Violations Tab */}
        <TabsContent value="violations" className="p-0">
          <div className="space-y-2 p-4">
            {[
              {
                id: 'viol-001',
                type: 'Fair Lending',
                status: 'pending-review',
                loan: 'LOAN-2024-001',
                borrower: 'John Smith',
                detected: '5 min ago',
              },
              {
                id: 'viol-002',
                type: 'Disclosure Error',
                status: 'pending-remediation',
                loan: 'LOAN-2024-002',
                borrower: 'Jane Doe',
                detected: '10 min ago',
              },
              {
                id: 'viol-003',
                type: 'Documentation',
                status: 'pending-review',
                loan: 'LOAN-2024-003',
                borrower: 'Michael Johnson',
                detected: '25 min ago',
              },
            ].map((violation) => (
              <Card key={violation.id} className="border-l-4 border-l-red-500">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{violation.type}</p>
                      <p className="text-xs text-gray-600 mt-1">{violation.loan}</p>
                      <p className="text-xs text-gray-600">{violation.borrower}</p>
                      <p className="text-xs text-gray-500 mt-1">{violation.detected}</p>
                    </div>
                    <Badge
                      className={
                        violation.status === 'pending-review'
                          ? 'bg-yellow-600'
                          : 'bg-blue-600'
                      }
                    >
                      {violation.status === 'pending-review' ? 'Review' : 'Remediate'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs h-8">
                      View
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1 text-xs h-8">
                      <Share2 className="h-3 w-3 mr-1" />
                      Share
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats" className="p-0">
          <div className="p-4 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Today's Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Violations Detected</span>
                  <span className="text-lg font-bold">3</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Violations Resolved</span>
                  <span className="text-lg font-bold text-green-600">8</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Loans Reviewed</span>
                  <span className="text-lg font-bold">12</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Compliance Score</span>
                  <span className="text-lg font-bold text-blue-600">94.5%</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">This Week</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Violations Detected</span>
                  <span className="text-lg font-bold">18</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Violations Resolved</span>
                  <span className="text-lg font-bold text-green-600">42</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Avg Resolution Time</span>
                  <span className="text-lg font-bold">2.5h</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Your Workload</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Assigned Violations</span>
                  <span className="text-lg font-bold">8</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Pending Review</span>
                  <span className="text-lg font-bold text-yellow-600">5</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">In Progress</span>
                  <span className="text-lg font-bold text-blue-600">3</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6">
        <Button className="w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg flex items-center justify-center">
          <Smartphone className="h-6 w-6" />
        </Button>
      </div>

      {/* Bottom Safe Area */}
      <div className="h-20"></div>
    </div>
  );
}
