import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, AlertCircle, Clock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useIsContextAvailable } from '@/hooks/useContextValidation';
import { HelpContext } from '@/contexts/HelpContext';
import { RealtimeNotificationContext } from '@/contexts/RealtimeNotificationContext';

interface ProviderStatus {
  name: string;
  available: boolean;
  description: string;
  critical: boolean;
}

export default function ProviderHealthCheck() {
  const [statuses, setStatuses] = useState<ProviderStatus[]>([]);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  // Check provider availability
  const helpAvailable = useIsContextAvailable(HelpContext);
  const realtimeAvailable = useIsContextAvailable(RealtimeNotificationContext);

  const checkProviders = () => {
    setIsChecking(true);
    
    // Simulate a brief delay for the refresh animation
    setTimeout(() => {
      const newStatuses: ProviderStatus[] = [
        {
          name: 'HelpProvider',
          available: helpAvailable,
          description: 'Provides in-app help system and help panel functionality',
          critical: true,
        },
        {
          name: 'RealtimeNotificationProvider',
          available: realtimeAvailable,
          description: 'Manages WebSocket connections for real-time notifications',
          critical: true,
        },
        {
          name: 'ThemeProvider',
          available: true, // Always available if page is rendering
          description: 'Manages dark/light theme switching',
          critical: false,
        },
        {
          name: 'AuthContext',
          available: true, // Always available if page is rendering
          description: 'Manages user authentication state',
          critical: true,
        },
      ];

      setStatuses(newStatuses);
      setLastChecked(new Date());
      setIsChecking(false);
    }, 500);
  };

  useEffect(() => {
    checkProviders();
  }, [helpAvailable, realtimeAvailable]);

  const allHealthy = statuses.every(s => s.available);
  const criticalIssues = statuses.filter(s => s.critical && !s.available);

  return (
    <div className="space-y-6 p-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Provider Health Check</h1>
        <p className="text-muted-foreground">
          Monitor the status of all React context providers in your application
        </p>
      </div>

      {/* Overall Status Card */}
      <Card className={criticalIssues.length > 0 ? 'border-destructive' : 'border-green-500'}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle>Overall Status</CardTitle>
              <CardDescription>
                {allHealthy ? 'All providers are healthy' : `${criticalIssues.length} critical issue(s) detected`}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {allHealthy ? (
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              ) : (
                <AlertCircle className="w-8 h-8 text-destructive" />
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Last checked: {lastChecked ? lastChecked.toLocaleTimeString() : 'Never'}
            </span>
            <Button
              onClick={checkProviders}
              disabled={isChecking}
              variant="outline"
              size="sm"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isChecking ? 'animate-spin' : ''}`} />
              {isChecking ? 'Checking...' : 'Refresh'}
            </Button>
          </div>

          {criticalIssues.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Critical Issues:</strong> {criticalIssues.length} provider(s) not available. 
                This may cause application errors.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Provider Status Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {statuses.map((status) => (
          <Card key={status.name} className={status.available ? '' : 'border-destructive'}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-base">{status.name}</CardTitle>
                  <CardDescription className="text-xs">
                    {status.description}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {status.critical && (
                    <Badge variant="outline" className="text-xs">
                      Critical
                    </Badge>
                  )}
                  <Badge
                    variant={status.available ? 'default' : 'destructive'}
                    className="gap-1"
                  >
                    {status.available ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3 h-3" />
                        Inactive
                      </>
                    )}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-xs space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>Status: {status.available ? 'Available' : 'Not Available'}</span>
                </div>
                {!status.available && (
                  <div className="bg-destructive/10 text-destructive p-2 rounded text-xs">
                    <p className="font-semibold mb-1">Troubleshooting:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Check main.tsx for provider wrapper</li>
                      <li>Verify provider initialization order</li>
                      <li>Clear browser cache and reload</li>
                      <li>Check browser console for errors</li>
                    </ul>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Debug Information */}
      {process.env.NODE_ENV === 'development' && (
        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-base">Debug Information</CardTitle>
            <CardDescription>Development mode only</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-xs font-mono">
              <div>
                <span className="text-muted-foreground">Environment:</span>
                <span className="ml-2">{process.env.NODE_ENV}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Total Providers:</span>
                <span className="ml-2">{statuses.length}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Available:</span>
                <span className="ml-2 text-green-600">
                  {statuses.filter(s => s.available).length}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Unavailable:</span>
                <span className="ml-2 text-destructive">
                  {statuses.filter(s => !s.available).length}
                </span>
              </div>
              <div className="pt-2 border-t">
                <p className="text-muted-foreground mb-2">Last Check Time:</p>
                <p className="text-foreground">
                  {lastChecked ? lastChecked.toISOString() : 'Not checked yet'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Help Text */}
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          <strong>What is this page?</strong> This page helps diagnose provider-related issues in your application. 
          If any critical providers show as inactive, the app may not function correctly. Check the browser console 
          for detailed error messages.
        </AlertDescription>
      </Alert>
    </div>
  );
}
