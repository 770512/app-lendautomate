'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, Database, Download, Trash2, Plus } from 'lucide-react';

export default function SystemBackupRecovery() {
  const [activeTab, setActiveTab] = useState('backups');
  const [showCreateBackup, setShowCreateBackup] = useState(false);
  const [showScheduleBackup, setShowScheduleBackup] = useState(false);

  const backups = [
    {
      id: 'backup-1',
      name: 'Daily Backup - Mar 3',
      createdAt: new Date(Date.now() - 3600000),
      size: '2.5 GB',
      status: 'completed',
      type: 'full',
    },
    {
      id: 'backup-2',
      name: 'Daily Backup - Mar 2',
      createdAt: new Date(Date.now() - 86400000),
      size: '2.4 GB',
      status: 'completed',
      type: 'full',
    },
  ];

  const schedules = [
    {
      id: 'schedule-1',
      name: 'Daily Full Backup',
      schedule: 'daily',
      time: '02:00 AM',
      nextRun: new Date(Date.now() + 86400000),
      status: 'active',
    },
    {
      id: 'schedule-2',
      name: 'Hourly Incremental Backup',
      schedule: 'hourly',
      time: 'Every hour',
      nextRun: new Date(Date.now() + 3600000),
      status: 'active',
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">System Backup & Recovery</h1>
        <p className="text-gray-600 mt-2">Manage database backups and recovery operations</p>
      </div>

      {/* Backup Statistics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Total Backups</p>
              <p className="text-2xl font-bold">15</p>
              <p className="text-xs text-gray-500">35 GB total size</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Latest Backup</p>
              <p className="text-2xl font-bold">1h ago</p>
              <p className="text-xs text-gray-500">2.5 GB</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Success Rate</p>
              <p className="text-2xl font-bold">99.8%</p>
              <p className="text-xs text-gray-500">Last 30 days</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Storage Usage</p>
              <p className="text-2xl font-bold">35%</p>
              <p className="text-xs text-gray-500">35 GB / 100 GB</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="backups">Backups</TabsTrigger>
          <TabsTrigger value="schedules">Schedules</TabsTrigger>
          <TabsTrigger value="recovery">Recovery</TabsTrigger>
        </TabsList>

        {/* Backups Tab */}
        <TabsContent value="backups">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Available Backups</CardTitle>
                <CardDescription>View and manage system backups</CardDescription>
              </div>
              <Button onClick={() => setShowCreateBackup(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Backup
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {backups.map((backup) => (
                  <div key={backup.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <Database className="h-5 w-5 text-blue-500" />
                      <div>
                        <p className="font-medium">{backup.name}</p>
                        <p className="text-sm text-gray-600">
                          {backup.createdAt.toLocaleString()} • {backup.size} • {backup.type}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-100 text-green-800">{backup.status}</Badge>
                      <Button variant="ghost" size="sm">
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Schedules Tab */}
        <TabsContent value="schedules">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Backup Schedules</CardTitle>
                <CardDescription>Configure automatic backup schedules</CardDescription>
              </div>
              <Button onClick={() => setShowScheduleBackup(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Schedule
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {schedules.map((schedule) => (
                  <div key={schedule.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <Clock className="h-5 w-5 text-purple-500" />
                      <div>
                        <p className="font-medium">{schedule.name}</p>
                        <p className="text-sm text-gray-600">
                          {schedule.schedule.charAt(0).toUpperCase() + schedule.schedule.slice(1)} at {schedule.time}
                        </p>
                        <p className="text-xs text-gray-500">
                          Next run: {schedule.nextRun.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-100 text-green-800">{schedule.status}</Badge>
                      <Button variant="ghost" size="sm">Edit</Button>
                      <Button variant="ghost" size="sm">Delete</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Recovery Tab */}
        <TabsContent value="recovery">
          <Card>
            <CardHeader>
              <CardTitle>Recovery Operations</CardTitle>
              <CardDescription>Restore from backups to staging or production</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                <div className="flex gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-900">Restore from Backup</p>
                    <p className="text-sm text-blue-800 mt-1">
                      Select a backup and target environment to restore your system to a previous state.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium">Select Backup</label>
                  <select className="w-full mt-1 p-2 border rounded">
                    {backups.map((backup) => (
                      <option key={backup.id} value={backup.id}>
                        {backup.name} ({backup.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium">Target Environment</label>
                  <select className="w-full mt-1 p-2 border rounded">
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium">Restore Options</label>
                  <div className="mt-2 space-y-2">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" defaultChecked className="rounded" />
                      <span className="text-sm">Include Database</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" defaultChecked className="rounded" />
                      <span className="text-sm">Include Files</span>
                    </label>
                  </div>
                </div>
              </div>

              <Button className="w-full">Start Recovery</Button>

              {/* Recent Recoveries */}
              <div className="mt-6 pt-6 border-t">
                <h3 className="font-medium mb-3">Recent Recovery Operations</h3>
                <div className="space-y-2">
                  {[
                    { backup: 'Daily Backup - Mar 3', env: 'Staging', status: 'Completed', time: '2 hours ago' },
                    { backup: 'Daily Backup - Mar 2', env: 'Staging', status: 'Completed', time: '1 day ago' },
                  ].map((op, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                      <div>
                        <p className="text-sm font-medium">{op.backup} → {op.env}</p>
                        <p className="text-xs text-gray-600">{op.time}</p>
                      </div>
                      <Badge className="bg-green-100 text-green-800">{op.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
