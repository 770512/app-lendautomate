import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ContextualHelp } from '@/components/help/ContextualHelp';
import { Plus, Edit2, Trash2, Eye, EyeOff, Search, Shield, AlertCircle } from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  status: 'active' | 'inactive';
  createdAt: string;
  lastLogin?: string;
  permissions: string[];
}

interface Permission {
  id: string;
  name: string;
  description: string;
  category: 'rules' | 'deployments' | 'alerts' | 'users' | 'system';
}

/**
 * Admin User Management Page
 * Manage users, roles, permissions, and audit logging
 */
export default function AdminUserManagement() {
  const [users, setUsers] = useState<User[]>([
    {
      id: '1',
      email: 'admin@example.com',
      name: 'John Admin',
      role: 'admin',
      status: 'active',
      createdAt: '2025-01-01',
      lastLogin: '2026-03-03',
      permissions: ['all'],
    },
    {
      id: '2',
      email: 'user@example.com',
      name: 'Jane User',
      role: 'user',
      status: 'active',
      createdAt: '2025-02-01',
      lastLogin: '2026-03-02',
      permissions: ['view_rules', 'view_deployments'],
    },
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const permissions: Permission[] = [
    { id: 'create_rules', name: 'Create Rules', description: 'Create new underwriting rules', category: 'rules' },
    { id: 'edit_rules', name: 'Edit Rules', description: 'Modify existing rules', category: 'rules' },
    { id: 'delete_rules', name: 'Delete Rules', description: 'Delete underwriting rules', category: 'rules' },
    { id: 'deploy_rules', name: 'Deploy Rules', description: 'Deploy rules to production', category: 'deployments' },
    { id: 'rollback_deployments', name: 'Rollback Deployments', description: 'Rollback rule deployments', category: 'deployments' },
    { id: 'manage_alerts', name: 'Manage Alerts', description: 'Configure alert thresholds', category: 'alerts' },
    { id: 'manage_users', name: 'Manage Users', description: 'Create and manage user accounts', category: 'users' },
    { id: 'view_audit_log', name: 'View Audit Log', description: 'View system audit logs', category: 'system' },
  ];

  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDeleteUser = (userId: string) => {
    setUsers(users.filter(u => u.id !== userId));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="text-gray-600 mt-1">Manage admin users, roles, and permissions</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>Add a new admin user to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="user@example.com" />
              </div>
              <div>
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" placeholder="John Doe" />
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => setIsCreateDialogOpen(false)} className="w-full">
                Create User
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="users" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles & Permissions</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* Users Tab */}
        <TabsContent value="users" className="space-y-4">
          {/* Search */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search users by email or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Users Table */}
          <Card>
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-semibold">Email</th>
                      <th className="text-left py-3 px-4 font-semibold">Name</th>
                      <th className="text-left py-3 px-4 font-semibold">Role</th>
                      <th className="text-left py-3 px-4 font-semibold">Status</th>
                      <th className="text-left py-3 px-4 font-semibold">Last Login</th>
                      <th className="text-left py-3 px-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <tr key={user.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4">{user.email}</td>
                        <td className="py-3 px-4">{user.name}</td>
                        <td className="py-3 px-4">
                          <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                            {user.role}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={user.status === 'active' ? 'outline' : 'secondary'}>
                            {user.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-gray-600">{user.lastLogin || 'Never'}</td>
                        <td className="py-3 px-4">
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedUser(user);
                                setIsEditDialogOpen(true);
                              }}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteUser(user.id)}
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Roles & Permissions Tab */}
        <TabsContent value="roles" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Permission Matrix
              </CardTitle>
              <CardDescription>Define what each role can do</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {['rules', 'deployments', 'alerts', 'users', 'system'].map(category => (
                  <div key={category}>
                    <h4 className="font-semibold text-sm mb-2 capitalize">{category}</h4>
                    <div className="space-y-2 ml-4">
                      {permissions
                        .filter(p => p.category === category)
                        .map(permission => (
                          <div key={permission.id} className="flex items-start gap-3 p-2 rounded hover:bg-gray-50">
                            <input
                              type="checkbox"
                              id={permission.id}
                              className="mt-1"
                              defaultChecked={Math.random() > 0.5}
                            />
                            <label htmlFor={permission.id} className="flex-1 cursor-pointer">
                              <p className="font-medium text-sm">{permission.name}</p>
                              <p className="text-xs text-gray-600">{permission.description}</p>
                            </label>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Admin Activity Log</CardTitle>
              <CardDescription>Track all admin user actions and changes</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { action: 'User Created', user: 'John Admin', timestamp: '2026-03-03 10:30 AM', details: 'Created user: jane@example.com' },
                  { action: 'Rule Deployed', user: 'John Admin', timestamp: '2026-03-03 09:15 AM', details: 'Deployed rule: Conservative Rule v2' },
                  { action: 'Permission Changed', user: 'Jane User', timestamp: '2026-03-02 03:45 PM', details: 'Updated permissions for: user@example.com' },
                  { action: 'Settings Updated', user: 'John Admin', timestamp: '2026-03-02 02:20 PM', details: 'Updated alert thresholds' },
                ].map((log, idx) => (
                  <div key={idx} className="flex items-start gap-4 p-3 border rounded-lg hover:bg-gray-50">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{log.action}</p>
                      <p className="text-xs text-gray-600 mt-1">{log.details}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-gray-700">{log.user}</p>
                      <p className="text-xs text-gray-500 mt-1">{log.timestamp}</p>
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
