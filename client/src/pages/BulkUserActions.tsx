'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Upload, Download, Users, CheckCircle, AlertCircle } from 'lucide-react';

export default function BulkUserActions() {
  const [activeTab, setActiveTab] = useState('import');
  const [csvContent, setCsvContent] = useState('');
  const [dryRunResult, setDryRunResult] = useState<any>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCsvContent(event.target?.result as string);
      };
      reader.readAsText(file);
    }
  };

  const handleDryRun = () => {
    // Mock dry run
    setDryRunResult({
      success: true,
      totalRecords: 50,
      validRecords: 48,
      errors: [
        'Row 2: Missing email or name',
        'Row 45: Invalid email format',
      ],
      message: 'Dry run: 48 users ready to import',
    });
  };

  const handleImport = () => {
    // Mock import
    alert('Importing 48 users...');
  };

  const handleExport = () => {
    // Mock export
    const csv = 'ID,Email,Name,Role,Created At,Status\n1,user1@example.com,User One,user,2024-01-01,active\n2,user2@example.com,User Two,admin,2024-01-02,active';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Bulk User Actions</h1>
        <p className="text-gray-600 mt-2">Import, export, and manage multiple users at once</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="import">Import Users</TabsTrigger>
          <TabsTrigger value="export">Export Users</TabsTrigger>
          <TabsTrigger value="batch">Batch Operations</TabsTrigger>
        </TabsList>

        {/* Import Tab */}
        <TabsContent value="import">
          <Card>
            <CardHeader>
              <CardTitle>Import Users from CSV</CardTitle>
              <CardDescription>Upload a CSV file to bulk import users</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <Upload className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                <p className="text-sm text-gray-600 mb-2">Drag and drop your CSV file here or click to select</p>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="csv-upload"
                />
                <label htmlFor="csv-upload">
                  <Button variant="outline" asChild>
                    <span>Select File</span>
                  </Button>
                </label>
              </div>

              {csvContent && (
                <div className="space-y-3">
                  <div className="bg-gray-50 p-3 rounded text-sm max-h-32 overflow-auto">
                    <pre>{csvContent.split('\n').slice(0, 5).join('\n')}</pre>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleDryRun} variant="outline">
                      Dry Run
                    </Button>
                    <Button onClick={handleImport}>Import</Button>
                  </div>
                </div>
              )}

              {dryRunResult && (
                <div className={`p-4 rounded-lg ${dryRunResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                  <div className="flex items-start gap-3">
                    {dryRunResult.success ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium">{dryRunResult.message}</p>
                      <p className="text-sm mt-1">
                        Total: {dryRunResult.totalRecords} | Valid: {dryRunResult.validRecords} | Errors: {dryRunResult.errors.length}
                      </p>
                      {dryRunResult.errors.length > 0 && (
                        <ul className="text-sm mt-2 space-y-1">
                          {dryRunResult.errors.map((err: string, idx: number) => (
                            <li key={idx} className="text-red-600">• {err}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 p-3 rounded text-sm">
                <p className="font-medium text-blue-900 mb-2">CSV Format:</p>
                <p className="text-blue-800 font-mono text-xs">email,name,role</p>
                <p className="text-blue-800 font-mono text-xs">user@example.com,John Doe,user</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Export Tab */}
        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle>Export Users to CSV</CardTitle>
              <CardDescription>Download user data in CSV format</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium">Filter by Role (optional)</label>
                  <select className="w-full mt-1 p-2 border rounded">
                    <option value="">All Roles</option>
                    <option value="admin">Admin</option>
                    <option value="user">User</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
              </div>

              <Button onClick={handleExport} className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Export Users
              </Button>

              <div className="bg-gray-50 p-4 rounded text-sm">
                <p className="font-medium mb-2">Export includes:</p>
                <ul className="space-y-1 text-gray-600">
                  <li>✓ User ID</li>
                  <li>✓ Email</li>
                  <li>✓ Name</li>
                  <li>✓ Role</li>
                  <li>✓ Created Date</li>
                  <li>✓ Status</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Batch Operations Tab */}
        <TabsContent value="batch">
          <Card>
            <CardHeader>
              <CardTitle>Batch Operations</CardTitle>
              <CardDescription>Perform actions on multiple users</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium">Select Action</label>
                  <select
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value)}
                    className="w-full mt-1 p-2 border rounded"
                  >
                    <option value="">-- Select Action --</option>
                    <option value="change_role">Change Role</option>
                    <option value="deactivate">Deactivate Users</option>
                    <option value="send_email">Send Email</option>
                  </select>
                </div>

                {bulkAction === 'change_role' && (
                  <div>
                    <label className="text-sm font-medium">New Role</label>
                    <select className="w-full mt-1 p-2 border rounded">
                      <option value="admin">Admin</option>
                      <option value="user">User</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                )}

                {bulkAction === 'deactivate' && (
                  <div>
                    <label className="text-sm font-medium">Reason (optional)</label>
                    <textarea
                      placeholder="Enter reason for deactivation"
                      className="w-full mt-1 p-2 border rounded text-sm"
                      rows={3}
                    />
                  </div>
                )}
              </div>

              <div className="bg-gray-50 p-3 rounded text-sm">
                <p className="font-medium mb-2">Selected Users: {selectedUsers.length}</p>
                <p className="text-gray-600">Select users from the user management page to perform batch operations</p>
              </div>

              <Button disabled={!bulkAction || selectedUsers.length === 0} className="w-full">
                <Users className="h-4 w-4 mr-2" />
                Execute Action
              </Button>
            </CardContent>
          </Card>

          {/* Operation History */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Operation History</CardTitle>
              <CardDescription>Recent bulk operations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { type: 'Import', status: 'Completed', items: 50, time: '2 hours ago' },
                  { type: 'Role Update', status: 'Completed', items: 25, time: '1 day ago' },
                  { type: 'Export', status: 'Completed', items: 100, time: '3 days ago' },
                ].map((op, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 border rounded">
                    <div>
                      <p className="font-medium">{op.type}</p>
                      <p className="text-sm text-gray-600">{op.items} items • {op.time}</p>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      {op.status}
                    </Badge>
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
