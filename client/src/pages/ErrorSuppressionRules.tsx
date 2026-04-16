import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Plus, Trash2, Edit2, Save, X, ToggleRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface SuppressionRule {
  id: number;
  name: string;
  type: 'error_message' | 'error_type' | 'page' | 'user_id';
  pattern: string;
  isRegex: boolean;
  enabled: boolean;
  createdAt: Date;
  reason?: string;
  suppressionCount: number;
}

export default function ErrorSuppressionRules() {
  const { localUser: user } = useLocalAuth();
  const [rules, setRules] = useState<SuppressionRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'error_message' as const,
    pattern: '',
    isRegex: false,
    reason: '',
  });

  // Verify user is authenticated
  if (!user) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You must be authenticated to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  useEffect(() => {
    // Simulate loading suppression rules
    setIsLoading(true);
    setTimeout(() => {
      setRules([
        {
          id: 1,
          name: 'Ignore localStorage quota errors',
          type: 'error_message',
          pattern: 'QuotaExceededError',
          isRegex: false,
          enabled: true,
          createdAt: new Date(Date.now() - 86400000),
          reason: 'Known browser limitation - not actionable',
          suppressionCount: 234,
        },
        {
          id: 2,
          name: 'Suppress test page errors',
          type: 'page',
          pattern: '/test',
          isRegex: false,
          enabled: true,
          createdAt: new Date(Date.now() - 172800000),
          reason: 'Test environment - errors expected',
          suppressionCount: 89,
        },
        {
          id: 3,
          name: 'Ignore network timeouts',
          type: 'error_type',
          pattern: 'NetworkError|TimeoutError',
          isRegex: true,
          enabled: false,
          createdAt: new Date(Date.now() - 259200000),
          reason: 'Temporary infrastructure issues',
          suppressionCount: 0,
        },
      ]);
      setIsLoading(false);
    }, 500);
  }, []);

  const handleAddRule = () => {
    if (!formData.name || !formData.pattern) {
      alert('Please fill in all required fields');
      return;
    }

    const newRule: SuppressionRule = {
      id: Math.max(...rules.map(r => r.id), 0) + 1,
      ...formData,
      enabled: true,
      createdAt: new Date(),
      suppressionCount: 0,
    };

    setRules([...rules, newRule]);
    setFormData({
      name: '',
      type: 'error_message',
      pattern: '',
      isRegex: false,
      reason: '',
    });
    setIsCreating(false);
  };

  const handleUpdateRule = (id: number) => {
    setRules(
      rules.map((rule) =>
        rule.id === id
          ? {
              ...rule,
              ...formData,
            }
          : rule
      )
    );
    setEditingId(null);
    setFormData({
      name: '',
      type: 'error_message',
      pattern: '',
      isRegex: false,
      reason: '',
    });
  };

  const handleDeleteRule = (id: number) => {
    setRules(rules.filter((rule) => rule.id !== id));
  };

  const handleToggleRule = (id: number) => {
    setRules(
      rules.map((rule) =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  };

  const handleEditRule = (rule: SuppressionRule) => {
    setEditingId(rule.id);
    setFormData({
      name: rule.name,
      type: rule.type,
      pattern: rule.pattern,
      isRegex: rule.isRegex,
      reason: rule.reason || '',
    });
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'error_message':
        return 'bg-blue-100 text-blue-800';
      case 'error_type':
        return 'bg-purple-100 text-purple-800';
      case 'page':
        return 'bg-green-100 text-green-800';
      case 'user_id':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const totalSuppressed = rules.reduce((sum, r) => sum + (r.enabled ? r.suppressionCount : 0), 0);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Error Suppression Rules</h1>
        <p className="text-gray-600 mt-2">Define patterns to suppress known non-critical errors and reduce noise</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active Rules</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{rules.filter(r => r.enabled).length}</div>
            <p className="text-xs text-gray-500 mt-1">suppression rules enabled</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Suppressed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalSuppressed}</div>
            <p className="text-xs text-gray-500 mt-1">errors filtered</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Efficiency</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{rules.length > 0 ? Math.round((totalSuppressed / (totalSuppressed + 120)) * 100) : 0}%</div>
            <p className="text-xs text-gray-500 mt-1">noise reduction</p>
          </CardContent>
        </Card>
      </div>

      {/* Create New Rule Button */}
      {!isCreating && !editingId && (
        <Button onClick={() => setIsCreating(true)} className="w-full">
          <Plus className="w-4 h-4 mr-2" />
          Create New Suppression Rule
        </Button>
      )}

      {/* Create/Edit Form */}
      {(isCreating || editingId) && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle>{editingId ? 'Edit Suppression Rule' : 'Create New Suppression Rule'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-semibold">Rule Name *</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Ignore localStorage quota errors"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold">Rule Type *</label>
                <Select value={formData.type} onValueChange={(value: any) => setFormData({ ...formData, type: value })}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="error_message">Error Message</SelectItem>
                    <SelectItem value="error_type">Error Type</SelectItem>
                    <SelectItem value="page">Page/URL</SelectItem>
                    <SelectItem value="user_id">User ID</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isRegex}
                    onChange={(e) => setFormData({ ...formData, isRegex: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-semibold">Use Regex</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold">Pattern *</label>
              <Input
                value={formData.pattern}
                onChange={(e) => setFormData({ ...formData, pattern: e.target.value })}
                placeholder={formData.isRegex ? 'e.g., NetworkError|TimeoutError' : 'e.g., QuotaExceededError'}
                className="mt-1 font-mono text-xs"
              />
              <p className="text-xs text-gray-600 mt-1">
                {formData.isRegex
                  ? 'Enter a regular expression pattern'
                  : 'Enter a literal string to match'}
              </p>
            </div>

            <div>
              <label className="text-sm font-semibold">Reason (Optional)</label>
              <Textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Why is this error being suppressed?"
                className="mt-1 min-h-20"
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={() => (editingId ? handleUpdateRule(editingId) : handleAddRule())}
                className="flex-1"
              >
                <Save className="w-4 h-4 mr-2" />
                {editingId ? 'Update Rule' : 'Create Rule'}
              </Button>
              <Button
                onClick={() => {
                  setIsCreating(false);
                  setEditingId(null);
                  setFormData({
                    name: '',
                    type: 'error_message',
                    pattern: '',
                    isRegex: false,
                    reason: '',
                  });
                }}
                variant="outline"
                className="flex-1"
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rules List */}
      {isLoading ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-gray-500">Loading suppression rules...</p>
          </CardContent>
        </Card>
      ) : rules.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600">No suppression rules created yet</p>
              <p className="text-sm text-gray-500 mt-1">Create your first rule to start filtering errors</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => (
            <Card key={rule.id} className={!rule.enabled ? 'opacity-60' : ''}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold">{rule.name}</h3>
                      <Badge className={getTypeColor(rule.type)}>{rule.type.replace(/_/g, ' ')}</Badge>
                      {rule.isRegex && <Badge variant="outline">Regex</Badge>}
                      {!rule.enabled && <Badge variant="outline" className="bg-gray-100">Disabled</Badge>}
                    </div>
                    <p className="text-sm text-gray-600 font-mono">{rule.pattern}</p>
                    {rule.reason && <p className="text-sm text-gray-500 mt-2">{rule.reason}</p>}
                    <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">
                      <span>Created: {rule.createdAt.toLocaleDateString()}</span>
                      <span>Suppressed: {rule.suppressionCount} errors</span>
                    </div>
                  </div>

                  <div className="flex gap-2 ml-4">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleToggleRule(rule.id)}
                      title={rule.enabled ? 'Disable rule' : 'Enable rule'}
                    >
                      <ToggleRight className={`w-4 h-4 ${rule.enabled ? 'text-green-600' : 'text-gray-400'}`} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEditRule(rule)}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteRule(rule.id)}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Info Box */}
      <Card className="bg-amber-50 border-amber-200">
        <CardHeader>
          <CardTitle className="text-amber-900">Best Practices</CardTitle>
        </CardHeader>
        <CardContent className="text-amber-800 space-y-2 text-sm">
          <p>• Use suppression rules for known, non-actionable errors only</p>
          <p>• Document the reason for each suppression to help future debugging</p>
          <p>• Regularly review suppression rules to ensure they're still needed</p>
          <p>• Monitor suppression counts - high counts may indicate a pattern worth fixing</p>
          <p>• Test regex patterns carefully to avoid suppressing important errors</p>
        </CardContent>
      </Card>
    </div>
  );
}
