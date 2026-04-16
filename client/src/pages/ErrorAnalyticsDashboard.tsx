import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorRecord {
  id: number;
  errorType: string;
  errorMessage: string;
  affectedPage?: string;
  frequency: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  lastOccurredAt: Date;
  resolved: boolean;
}

export default function ErrorAnalyticsDashboard() {
  const { localUser: user } = useLocalAuth();
  const [errors, setErrors] = useState<ErrorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'critical'>('unresolved');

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
    // Simulate loading error analytics
    // In production, this would call a tRPC procedure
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

  const filteredErrors = errors.filter((error) => {
    if (filter === 'all') return true;
    if (filter === 'unresolved') return !error.resolved;
    if (filter === 'critical') return error.severity === 'critical' || error.severity === 'high';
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

  const totalErrors = errors.reduce((sum, e) => sum + e.frequency, 0);
  const unresolvedCount = errors.filter((e) => !e.resolved).length;
  const criticalCount = errors.filter((e) => e.severity === 'critical' || e.severity === 'high').length;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Error Analytics Dashboard</h1>
        <p className="text-gray-600 mt-2">Track and analyze application errors by type, frequency, and impact</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalErrors}</div>
            <p className="text-xs text-gray-500 mt-1">across {errors.length} unique types</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Unresolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">{unresolvedCount}</div>
            <p className="text-xs text-gray-500 mt-1">requiring attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Critical/High</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{criticalCount}</div>
            <p className="text-xs text-gray-500 mt-1">severity errors</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Resolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{errors.filter((e) => e.resolved).length}</div>
            <p className="text-xs text-gray-500 mt-1">fixed issues</p>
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
          variant={filter === 'critical' ? 'default' : 'outline'}
          onClick={() => setFilter('critical')}
          size="sm"
        >
          Critical/High
        </Button>
      </div>

      {/* Error List */}
      <div className="space-y-3">
        {isLoading ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-gray-500">Loading error analytics...</p>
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
            <Card key={error.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <CardTitle className="text-base">{error.errorType}</CardTitle>
                      <Badge className={getSeverityColor(error.severity)}>
                        {error.severity}
                      </Badge>
                      {error.resolved && (
                        <Badge variant="outline" className="bg-green-50">
                          Resolved
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-sm">{error.errorMessage}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-600">
                      <strong>{error.frequency}</strong> occurrences
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-600">
                      Page: <strong>{error.affectedPage || 'Unknown'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-600">
                      Last: <strong>{error.lastOccurredAt.toLocaleString()}</strong>
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
