import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Copy, Eye, EyeOff, Trash2, Plus, RotateCcw, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface APIKey {
  id: string;
  name: string;
  service: 'stripe' | 'freddie-mac' | 'fannie-mae' | 'custom';
  key: string;
  maskedKey: string;
  createdAt: Date;
  lastUsed?: Date;
  isActive: boolean;
}

export default function APIKeyManagement() {
  const [keys, setKeys] = useState<APIKey[]>([
    {
      id: '1',
      name: 'Stripe Production',
      service: 'stripe',
      key: 'sk_live_51234567890abcdef',
      maskedKey: 'sk_live_****...cdef',
      createdAt: new Date('2025-01-15'),
      lastUsed: new Date(),
      isActive: true,
    },
    {
      id: '2',
      name: 'Freddie Mac API',
      service: 'freddie-mac',
      key: 'fmac_prod_1234567890',
      maskedKey: 'fmac_prod_****...890',
      createdAt: new Date('2025-02-01'),
      lastUsed: new Date(Date.now() - 86400000),
      isActive: true,
    },
  ]);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showKey, setShowKey] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', service: 'custom', key: '' });

  const handleAddKey = () => {
    if (!formData.name || !formData.key) {
      toast.error('Please fill in all fields');
      return;
    }

    const newKey: APIKey = {
      id: Date.now().toString(),
      name: formData.name,
      service: formData.service as any,
      key: formData.key,
      maskedKey: `${formData.key.substring(0, 10)}****...${formData.key.substring(formData.key.length - 4)}`,
      createdAt: new Date(),
      isActive: true,
    };

    setKeys([...keys, newKey]);
    setFormData({ name: '', service: 'custom', key: '' });
    setIsDialogOpen(false);
    toast.success('API key added successfully');
  };

  const handleDeleteKey = (id: string) => {
    if (confirm('Are you sure you want to delete this API key? This action cannot be undone.')) {
      setKeys(keys.filter((k) => k.id !== id));
      toast.success('API key deleted successfully');
    }
  };

  const handleRotateKey = (id: string) => {
    if (confirm('Generate a new API key? The old key will be deactivated.')) {
      setKeys(
        keys.map((k) =>
          k.id === id
            ? {
                ...k,
                key: `${k.service}_new_${Math.random().toString(36).substring(7)}`,
                maskedKey: `${k.service}_****...${Math.random().toString(36).substring(7)}`,
                lastUsed: new Date(),
              }
            : k
        )
      );
      toast.success('API key rotated successfully');
    }
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toast.success('API key copied to clipboard');
  };

  const handleToggleKey = (id: string) => {
    setKeys(keys.map((k) => (k.id === id ? { ...k, isActive: !k.isActive } : k)));
  };

  const serviceLabels = {
    stripe: 'Stripe',
    'freddie-mac': 'Freddie Mac',
    'fannie-mae': 'Fannie Mae',
    custom: 'Custom',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">API Key Management</h1>
          <p className="text-gray-600 mt-1">Manage external service credentials and API keys securely</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Add API Key
        </Button>
      </div>

      {/* Security Alert */}
      <Alert className="border-amber-200 bg-amber-50">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800">
          API keys are sensitive credentials. Never share them publicly or commit them to version control. Keys are
          encrypted at rest and masked in logs.
        </AlertDescription>
      </Alert>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Keys</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{keys.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{keys.filter((k) => k.isActive).length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Services</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{new Set(keys.map((k) => k.service)).size}</div>
          </CardContent>
        </Card>
      </div>

      {/* API Keys Table */}
      <Card>
        <CardHeader>
          <CardTitle>API Keys</CardTitle>
          <CardDescription>Manage credentials for external services</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Key</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last Used</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((apiKey) => (
                  <TableRow key={apiKey.id}>
                    <TableCell className="font-medium">{apiKey.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{serviceLabels[apiKey.service]}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                          {showKey === apiKey.id ? apiKey.key : apiKey.maskedKey}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowKey(showKey === apiKey.id ? null : apiKey.id)}
                          className="h-6 w-6 p-0"
                        >
                          {showKey === apiKey.id ? (
                            <EyeOff className="w-3 h-3" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCopyKey(apiKey.key)}
                          className="h-6 w-6 p-0"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{apiKey.createdAt.toLocaleDateString()}</TableCell>
                    <TableCell className="text-sm">
                      {apiKey.lastUsed?.toLocaleDateString() || 'Never'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={apiKey.isActive ? 'default' : 'secondary'}>
                        {apiKey.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleKey(apiKey.id)}
                          className="gap-1"
                        >
                          {apiKey.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRotateKey(apiKey.id)}
                          className="gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Rotate
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteKey(apiKey.id)}
                          className="gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add API Key Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add API Key</DialogTitle>
            <DialogDescription>Add a new API key for external service integration</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Key Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Stripe Production"
              />
            </div>
            <div>
              <Label htmlFor="service">Service</Label>
              <select
                id="service"
                value={formData.service}
                onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="stripe">Stripe</option>
                <option value="freddie-mac">Freddie Mac</option>
                <option value="fannie-mae">Fannie Mae</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <Label htmlFor="key">API Key</Label>
              <Input
                id="key"
                type="password"
                value={formData.key}
                onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                placeholder="Paste your API key here"
              />
              <p className="text-xs text-gray-500 mt-1">Your key will be encrypted and stored securely</p>
            </div>
            <div className="flex gap-2 justify-end pt-4">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddKey}>Add Key</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
