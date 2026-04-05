import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Eye, EyeOff, RotateCw, Trash2, Plus, Check, AlertCircle, TrendingUp, Clock, Zap } from 'lucide-react';
import { toast } from 'sonner';

interface ApiKey {
  id: string;
  name: string;
  key: string;
  prefix: string;
  status: 'active' | 'revoked' | 'expired';
  createdAt: string;
  lastUsed?: string;
  expiresAt?: string;
  requestsPerHour: number;
  totalRequests: number;
  ipWhitelist?: string[];
}

interface AuditLog {
  id: string;
  action: 'created' | 'rotated' | 'revoked' | 'accessed';
  keyId: string;
  keyName: string;
  timestamp: string;
  performedBy: string;
  details?: string;
}

const mockApiKeys: ApiKey[] = [
  {
    id: 'key_1',
    name: 'Production API Key',
    key: 'sk_live_abc123def456ghi789jkl012',
    prefix: 'sk_live_abc123',
    status: 'active',
    createdAt: '2026-01-15T10:30:00Z',
    lastUsed: '2026-04-05T08:45:00Z',
    expiresAt: '2027-01-15T10:30:00Z',
    requestsPerHour: 245,
    totalRequests: 12450,
    ipWhitelist: ['192.168.1.1', '10.0.0.0/8'],
  },
  {
    id: 'key_2',
    name: 'Development API Key',
    key: 'sk_test_xyz789uvw456rst123opq',
    prefix: 'sk_test_xyz789',
    status: 'active',
    createdAt: '2026-02-20T14:15:00Z',
    lastUsed: '2026-04-04T16:30:00Z',
    expiresAt: '2027-02-20T14:15:00Z',
    requestsPerHour: 45,
    totalRequests: 2340,
  },
  {
    id: 'key_3',
    name: 'Old Integration Key',
    key: 'sk_test_old_key_deprecated',
    prefix: 'sk_test_old_',
    status: 'revoked',
    createdAt: '2025-06-10T09:00:00Z',
    lastUsed: '2026-03-15T11:20:00Z',
    requestsPerHour: 0,
    totalRequests: 5600,
  },
];

const mockAuditLog: AuditLog[] = [
  {
    id: 'log_1',
    action: 'accessed',
    keyId: 'key_1',
    keyName: 'Production API Key',
    timestamp: '2026-04-05T08:45:00Z',
    performedBy: 'System',
    details: 'API request from 192.168.1.1',
  },
  {
    id: 'log_2',
    action: 'created',
    keyId: 'key_2',
    keyName: 'Development API Key',
    timestamp: '2026-02-20T14:15:00Z',
    performedBy: 'admin@lendautomate.com',
  },
  {
    id: 'log_3',
    action: 'rotated',
    keyId: 'key_1',
    keyName: 'Production API Key',
    timestamp: '2026-03-20T10:00:00Z',
    performedBy: 'admin@lendautomate.com',
  },
  {
    id: 'log_4',
    action: 'revoked',
    keyId: 'key_3',
    keyName: 'Old Integration Key',
    timestamp: '2026-03-15T15:30:00Z',
    performedBy: 'admin@lendautomate.com',
  },
];

// Rate Limiting Dashboard Component
function RateLimitingDashboard() {
  const rateLimitData = {
    tier: 'Professional',
    requestsRemaining: 7550,
    requestsLimit: 10000,
    resetTime: '2026-04-06T00:00:00Z',
    avgResponseTime: 267,
    errorRate: 0.8,
    activeKeys: 3,
  };

  const usagePercentage = (rateLimitData.requestsLimit - rateLimitData.requestsRemaining) / rateLimitData.requestsLimit * 100;
  const resetDate = new Date(rateLimitData.resetTime);
  const hoursUntilReset = Math.ceil((resetDate.getTime() - Date.now()) / (1000 * 60 * 60));
  const isNearLimit = usagePercentage > 80;

  return (
    <Card className="mb-6 border-l-4" style={{ borderLeftColor: isNearLimit ? '#ef4444' : '#10b981' }}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Rate Limiting Status
            </h3>
            <p className="text-sm text-gray-500 mt-1">Plan: <span className="font-semibold text-gray-700">{rateLimitData.tier}</span></p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-gray-900">{rateLimitData.requestsRemaining.toLocaleString()}</div>
            <p className="text-sm text-gray-500">requests remaining</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Monthly Usage</span>
              <span className="text-sm font-semibold" style={{ color: isNearLimit ? '#ef4444' : '#10b981' }}>
                {usagePercentage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${Math.min(usagePercentage, 100)}%`,
                  backgroundColor: isNearLimit ? '#ef4444' : '#10b981',
                }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {(rateLimitData.requestsLimit - rateLimitData.requestsRemaining).toLocaleString()} / {rateLimitData.requestsLimit.toLocaleString()} requests used
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Clock className="w-4 h-4 text-blue-600" />
                <span className="text-2xl font-bold text-gray-900">{hoursUntilReset}h</span>
              </div>
              <p className="text-xs text-gray-600">Until reset</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <TrendingUp className="w-4 h-4 text-purple-600" />
                <span className="text-2xl font-bold text-gray-900">{rateLimitData.avgResponseTime}ms</span>
              </div>
              <p className="text-xs text-gray-600">Avg response</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <AlertCircle className="w-4 h-4 text-orange-600" />
                <span className="text-2xl font-bold text-gray-900">{rateLimitData.errorRate}%</span>
              </div>
              <p className="text-xs text-gray-600">Error rate</p>
            </div>
          </div>

          {isNearLimit && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mt-4">
              <p className="text-sm text-red-800">
                <span className="font-semibold">Approaching limit:</span> You're using {usagePercentage.toFixed(0)}% of your monthly quota. Consider upgrading.
              </p>
              <Button className="mt-2 w-full bg-red-600 hover:bg-red-700 text-white">Upgrade Plan</Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function ApiKeyManagement() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>(mockApiKeys);
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set());
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [selectedKey, setSelectedKey] = useState<ApiKey | null>(null);
  const [auditLog] = useState<AuditLog[]>(mockAuditLog);

  const toggleKeyVisibility = (keyId: string) => {
    const newVisible = new Set(visibleKeys);
    if (newVisible.has(keyId)) {
      newVisible.delete(keyId);
    } else {
      newVisible.add(keyId);
    }
    setVisibleKeys(newVisible);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const generateNewKey = () => {
    if (!newKeyName.trim()) {
      toast.error('Please enter a key name');
      return;
    }

    const newKey: ApiKey = {
      id: `key_${Date.now()}`,
      name: newKeyName,
      key: `sk_live_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`,
      prefix: `sk_live_${Math.random().toString(36).substring(2, 8)}`,
      status: 'active',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      requestsPerHour: 0,
      totalRequests: 0,
    };

    setApiKeys([newKey, ...apiKeys]);
    setNewKeyName('');
    setShowGenerateDialog(false);
    toast.success('API key generated successfully');
  };

  const rotateKey = (keyId: string) => {
    const key = apiKeys.find(k => k.id === keyId);
    if (!key) return;

    const updatedKey = {
      ...key,
      key: `sk_live_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`,
      prefix: `sk_live_${Math.random().toString(36).substring(2, 8)}`,
    };

    setApiKeys(apiKeys.map(k => k.id === keyId ? updatedKey : k));
    toast.success('API key rotated successfully');
  };

  const revokeKey = (keyId: string) => {
    setApiKeys(apiKeys.map(k => k.id === keyId ? { ...k, status: 'revoked' as const } : k));
    toast.success('API key revoked');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'revoked':
        return 'bg-red-100 text-red-800';
      case 'expired':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'created':
        return 'text-green-600';
      case 'rotated':
        return 'text-blue-600';
      case 'revoked':
        return 'text-red-600';
      case 'accessed':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">API Key Management</h1>
        <p className="text-muted-foreground">
          Generate, rotate, and manage your API keys with usage analytics and security controls
        </p>
      </div>

      <RateLimitingDashboard />

      <Tabs defaultValue="keys" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="keys">API Keys</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* API Keys Tab */}
        <TabsContent value="keys" className="space-y-4 mt-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Your API Keys</h2>
            <Button onClick={() => setShowGenerateDialog(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Generate New Key
            </Button>
          </div>

          {/* Generate Dialog */}
          {showGenerateDialog && (
            <Card className="p-6 bg-blue-50 border-blue-200">
              <h3 className="font-semibold mb-4">Generate New API Key</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium">Key Name</label>
                  <Input
                    placeholder="e.g., Production API Key, CRM Integration"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="flex gap-2">
                  <Button onClick={generateNewKey}>Generate</Button>
                  <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* API Keys List */}
          <div className="space-y-3">
            {apiKeys.map((key) => (
              <Card key={key.id} className="p-4">
                <div className="space-y-4">
                  {/* Key Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{key.name}</h3>
                        <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(key.status)}`}>
                          {key.status.charAt(0).toUpperCase() + key.status.slice(1)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Created {new Date(key.createdAt).toLocaleDateString()} • {key.prefix}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {key.status === 'active' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => rotateKey(key.id)}
                            title="Rotate this key to generate a new secret"
                          >
                            <RotateCw className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => revokeKey(key.id)}
                            title="Revoke this key"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Key Display */}
                  <div className="bg-slate-100 p-3 rounded-md flex items-center justify-between font-mono text-sm">
                    <span>
                      {visibleKeys.has(key.id) ? key.key : `${key.prefix}${'•'.repeat(20)}`}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleKeyVisibility(key.id)}
                      >
                        {visibleKeys.has(key.id) ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(key.key, 'API Key')}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Key Details Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-slate-50 p-3 rounded">
                      <p className="text-xs text-muted-foreground">Requests/Hour</p>
                      <p className="text-lg font-semibold">{key.requestsPerHour}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded">
                      <p className="text-xs text-muted-foreground">Total Requests</p>
                      <p className="text-lg font-semibold">{key.totalRequests.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded">
                      <p className="text-xs text-muted-foreground">Last Used</p>
                      <p className="text-sm font-semibold">
                        {key.lastUsed ? new Date(key.lastUsed).toLocaleDateString() : 'Never'}
                      </p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded">
                      <p className="text-xs text-muted-foreground">Expires</p>
                      <p className="text-sm font-semibold">
                        {key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : 'Never'}
                      </p>
                    </div>
                  </div>

                  {/* IP Whitelist */}
                  {key.ipWhitelist && key.ipWhitelist.length > 0 && (
                    <div className="bg-blue-50 p-3 rounded border border-blue-200">
                      <p className="text-xs font-semibold mb-2">IP Whitelist</p>
                      <div className="space-y-1">
                        {key.ipWhitelist.map((ip, idx) => (
                          <p key={idx} className="text-xs font-mono">{ip}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Expand Details Button */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedKey(selectedKey?.id === key.id ? null : key)}
                    className="w-full"
                  >
                    {selectedKey?.id === key.id ? 'Hide Details' : 'Show Details'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit" className="space-y-4 mt-6">
          <h2 className="text-xl font-semibold">Audit Log</h2>
          <Card className="p-4 bg-blue-50 border-blue-200">
            <div className="flex gap-2 items-start">
              <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-blue-800">
                All API key operations are logged for security and compliance. Export logs for your records.
              </p>
            </div>
          </Card>

          <div className="space-y-2">
            {auditLog.map((log) => (
              <div key={log.id} className="flex items-start gap-3 p-3 bg-slate-50 rounded-md border">
                <div className={`mt-1 ${getActionColor(log.action)}`}>
                  {log.action === 'created' && <Plus className="w-4 h-4" />}
                  {log.action === 'rotated' && <RotateCw className="w-4 h-4" />}
                  {log.action === 'revoked' && <Trash2 className="w-4 h-4" />}
                  {log.action === 'accessed' && <Check className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm">
                      {log.action.charAt(0).toUpperCase() + log.action.slice(1)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(log.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {log.keyName} by {log.performedBy}
                  </p>
                  {log.details && (
                    <p className="text-xs text-muted-foreground mt-1 font-mono">{log.details}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Button variant="outline" className="w-full">
            <Copy className="w-4 h-4 mr-2" />
            Export Audit Log (CSV)
          </Button>
        </TabsContent>
      </Tabs>

      {/* Security Best Practices */}
      <Card className="p-6 bg-amber-50 border-amber-200">
        <h3 className="font-semibold mb-3">Security Best Practices</h3>
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2">
            <Check className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>Never share your API keys in public repositories or client-side code</span>
          </li>
          <li className="flex gap-2">
            <Check className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>Rotate keys regularly (recommended every 90 days)</span>
          </li>
          <li className="flex gap-2">
            <Check className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>Use IP whitelisting to restrict key usage to known addresses</span>
          </li>
          <li className="flex gap-2">
            <Check className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>Revoke keys immediately if compromised</span>
          </li>
          <li className="flex gap-2">
            <Check className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>Monitor audit logs for suspicious activity</span>
          </li>
        </ul>
      </Card>
    </div>
  );
}
