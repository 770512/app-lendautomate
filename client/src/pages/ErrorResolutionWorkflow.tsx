import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, CheckCircle2, Clock, Trash2, Edit2, Save, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface ErrorRecord {
  id: number;
  errorType: string;
  errorMessage: string;
  affectedPage?: string;
  frequency: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  lastOccurredAt: Date;
  resolved: boolean;
  resolutionNotes?: string;
  resolvedAt?: Date;
  resolutionTime?: number; // in minutes
}

export default function ErrorResolutionWorkflow() {
  const { localUser: user } = useLocalAuth();
  const [errors, setErrors] = useState<ErrorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingNotes, setEditingNotes] = useState('');
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'resolved'>('unresolved');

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
    // Simulate loading error data
    setIsLoading(true);
    setTimeout(() => {
      setErrors([
        {
          id: 1,
          errorType: 'ContextError',
          errorMessage: 'useHelp must be used within HelpProvider',
          affectedPage: '/login',
          frequency: 42,
          severity: 'high',
          lastOccurredAt: new Date(Date.now() - 3600000),
          resolved: true,
          resolutionNotes: 'Added HelpProvider wrapper to main.tsx',
          resolvedAt: new Date(Date.now() - 1800000),
          resolutionTime: 30,
        },
        {
          id: 2,
          errorType: 'NetworkError',
          errorMessage: 'Failed to fetch provider health status',
          affectedPage: '/admin/provider-health',
          frequency: 15,
          severity: 'medium',
          lastOccurredAt: new Date(Date.now() - 7200000),
          resolved: false,
        },
        {
          id: 3,
          errorType: 'ValidationError',
          errorMessage: 'Invalid form submission data',
          affectedPage: '/dashboard',
          frequency: 8,
          severity: 'low',
          lastOccurredAt: new Date(Date.now() - 86400000),
          resolved: false,
        },
      ]);
      setIsLoading(false);
    }, 500);
  }, []);

  const handleResolveError = (errorId: number) => {
    setErrors((prev) =>
      prev.map((error) =>
        error.id === errorId
          ? {
              ...error,
              resolved: true,
              resolvedAt: new Date(),
              resolutionTime: Math.round(
                (new Date().getTime() - error.lastOccurredAt.getTime()) / 60000
              ),
            }
          : error
      )
    );
    setEditingId(null);
  };

  const handleUnresolveError = (errorId: number) => {
    setErrors((prev) =>
      prev.map((error) =>
        error.id === errorId
          ? {
              ...error,
              resolved: false,
              resolvedAt: undefined,
              resolutionTime: undefined,
              resolutionNotes: undefined,
            }
          : error
      )
    );
  };

  const handleDeleteError = (errorId: number) => {
    setErrors((prev) => prev.filter((error) => error.id !== errorId));
  };

  const handleSaveNotes = (errorId: number) => {
    setErrors((prev) =>
      prev.map((error) =>
        error.id === errorId
          ? { ...error, resolutionNotes: editingNotes }
          : error
      )
    );
    setEditingId(null);
  };

  const filteredErrors = errors.filter((error) => {
    if (filter === 'all') return true;
    if (filter === 'unresolved') return !error.resolved;
    if (filter === 'resolved') return error.resolved;
    return true;
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const stats = {
    total: errors.length,
    unresolved: errors.filter((e) => !e.resolved).length,
    resolved: errors.filter((e) => e.resolved).length,
    avgResolutionTime:
      errors.filter((e) => e.resolutionTime).length > 0
        ? Math.round(
            errors
              .filter((e) => e.resolutionTime)
              .reduce((sum, e) => sum + (e.resolutionTime || 0), 0) /
              errors.filter((e) => e.resolutionTime).length
          )
        : 0,
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Error Resolution Workflow</h1>
        <p className="text-gray-600 mt-2">Track, resolve, and document error fixes with resolution time metrics</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Unresolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">{stats.unresolved}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Resolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.resolved}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avg Resolution Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.avgResolutionTime}m</div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Buttons */}
      <div className="flex gap-2">
        <Button
          variant={filter === 'all' ? 'default' : 'outline'}
          onClick={() => setFilter('all')}
          size="sm"
        >
          All Errors
        </Button>
        <Button
          variant={filter === 'unresolved' ? 'default' : 'outline'}
          onClick={() => setFilter('unresolved')}
          size="sm"
        >
          Unresolved
        </Button>
        <Button
          variant={filter === 'resolved' ? 'default' : 'outline'}
          onClick={() => setFilter('resolved')}
          size="sm"
        >
          Resolved
        </Button>
      </div>

      {/* Error List */}
      <div className="space-y-3">
        {isLoading ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-gray-500">Loading errors...</p>
            </CardContent>
          </Card>
        ) : filteredErrors.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-2" />
                <p className="text-gray-600">No errors found</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredErrors.map((error) => (
            <Card key={error.id} className={error.resolved ? 'opacity-75' : ''}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <CardTitle className="text-base">{error.errorType}</CardTitle>
                      <Badge className={getSeverityColor(error.severity)}>
                        {error.severity}
                      </Badge>
                      {error.resolved ? (
                        <Badge variant="outline" className="bg-green-50">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Resolved
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-orange-50">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          Open
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-sm">{error.errorMessage}</CardDescription>
                  </div>
                  <div className="flex gap-1 ml-4">
                    {!error.resolved && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(error.id);
                          setEditingNotes(error.resolutionNotes || '');
                        }}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteError(error.id)}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Frequency</p>
                    <p className="font-semibold">{error.frequency} times</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Page</p>
                    <p className="font-semibold">{error.affectedPage || 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Last Occurred</p>
                    <p className="font-semibold">{error.lastOccurredAt.toLocaleString()}</p>
                  </div>
                  {error.resolutionTime && (
                    <div>
                      <p className="text-gray-500">Resolution Time</p>
                      <p className="font-semibold flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {error.resolutionTime}m
                      </p>
                    </div>
                  )}
                </div>

                {/* Resolution Notes Section */}
                {editingId === error.id ? (
                  <div className="space-y-2 bg-gray-50 p-3 rounded">
                    <p className="text-sm font-semibold">Resolution Notes</p>
                    <Textarea
                      value={editingNotes}
                      onChange={(e) => setEditingNotes(e.target.value)}
                      placeholder="Document the fix applied, changes made, or investigation notes..."
                      className="min-h-24"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleSaveNotes(error.id)}
                        className="flex-1"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        Save Notes & Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="w-4 h-4 mr-2" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : error.resolutionNotes ? (
                  <div className="bg-green-50 border border-green-200 rounded p-3">
                    <p className="text-sm font-semibold text-green-900 mb-1">Resolution Notes</p>
                    <p className="text-sm text-green-800">{error.resolutionNotes}</p>
                    {error.resolved && !editingId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleUnresolveError(error.id)}
                        className="mt-2"
                      >
                        Reopen Issue
                      </Button>
                    )}
                  </div>
                ) : !error.resolved ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingId(error.id);
                      setEditingNotes('');
                    }}
                    className="w-full"
                  >
                    <Edit2 className="w-4 h-4 mr-2" />
                    Add Resolution Notes
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
