import React, { ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorFeedbackButton } from './ErrorFeedbackButton';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

interface ErrorTrackingData {
  errorType: string;
  errorMessage: string;
  affectedPage: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  componentStack: string;
  timestamp: string;
  userId?: number;
}

/**
 * Error Boundary specifically designed to catch context-related errors
 * and display a user-friendly message with recovery options.
 * Automatically tracks errors for analytics.
 */
export class ContextErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    });

    // Call optional error handler
    this.props.onError?.(error, errorInfo);

    // Track error for analytics
    this.trackError(error, errorInfo);

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Context Error Boundary caught an error:', error, errorInfo);
    }
  }

  private trackError = (error: Error, errorInfo: React.ErrorInfo) => {
    try {
      // Determine error severity
      const isContextError = error.message?.includes('must be used within');
      const severity: 'low' | 'medium' | 'high' | 'critical' = isContextError ? 'high' : 'medium';

      // Extract affected page from component stack
      const componentStack = errorInfo.componentStack || '';
      const affectedPage = this.extractPageFromStack(componentStack);

      // Get user ID if available
      const userId = (window as any).__currentUserId;

      const errorData: ErrorTrackingData = {
        errorType: error.name || 'Error',
        errorMessage: error.message,
        affectedPage,
        severity,
        componentStack,
        timestamp: new Date().toISOString(),
        userId,
      };

      // Log error details
      console.log('[ErrorTracking]', errorData);

      // Store in localStorage for batch reporting
      this.storeErrorLocally(errorData);

      // Send to analytics endpoint if available
      this.sendToAnalytics(errorData);
    } catch (trackingError) {
      console.error('Failed to track error:', trackingError);
    }
  };

  private extractPageFromStack = (componentStack: string): string => {
    // Extract the first component name from the stack
    const match = componentStack.match(/in (\w+)/);
    if (match) {
      return match[1];
    }

    // Try to get from current URL
    try {
      return window.location.pathname;
    } catch {
      return 'Unknown';
    }
  };

  private storeErrorLocally = (errorData: ErrorTrackingData) => {
    try {
      const errors: ErrorTrackingData[] = JSON.parse(
        localStorage.getItem('__error_tracking__') || '[]'
      );
      errors.push(errorData);

      // Keep only last 50 errors to avoid localStorage quota issues
      if (errors.length > 50) {
        errors.shift();
      }

      localStorage.setItem('__error_tracking__', JSON.stringify(errors));
    } catch (e) {
      console.error('Failed to store error locally:', e);
    }
  };

  private sendToAnalytics = async (errorData: ErrorTrackingData) => {
    try {
      // Only send in production or if explicitly configured
      if (process.env.NODE_ENV !== 'production' && !process.env.VITE_ERROR_TRACKING_ENABLED) {
        return;
      }

      // Send to analytics endpoint (would be implemented in real scenario)
      const response = await fetch('/api/errors/track', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(errorData),
      }).catch(() => {
        // Silently fail - don't break the app if analytics fails
        return null;
      });

      if (response && !response.ok) {
        console.warn('Failed to send error to analytics:', response.statusText);
      }
    } catch (e) {
      console.error('Error sending to analytics:', e);
    }
  };

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const isContextError = this.state.error?.message?.includes('must be used within');

      return (
        this.props.fallback || (
          <div className="flex items-center justify-center min-h-screen bg-background p-4">
            <Card className="w-full max-w-md border-destructive">
              <CardHeader className="space-y-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-destructive" />
                  <CardTitle>
                    {isContextError ? 'Context Configuration Error' : 'Application Error'}
                  </CardTitle>
                </div>
                <CardDescription>
                  {isContextError
                    ? 'A required component provider is missing from the app initialization.'
                    : 'An unexpected error occurred. Please try again.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {process.env.NODE_ENV === 'development' && this.state.error && (
                  <div className="space-y-2">
                    <p className="text-sm font-mono text-destructive bg-destructive/10 p-3 rounded overflow-auto max-h-32">
                      {this.state.error.message}
                    </p>
                    {this.state.errorInfo?.componentStack && (
                      <details className="text-xs text-muted-foreground">
                        <summary className="cursor-pointer font-semibold hover:text-foreground">
                          Component Stack
                        </summary>
                        <pre className="mt-2 p-2 bg-muted rounded overflow-auto max-h-40 whitespace-pre-wrap break-words">
                          {this.state.errorInfo.componentStack}
                        </pre>
                      </details>
                    )}
                  </div>
                )}

                {isContextError && (
                  <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded p-3 text-sm">
                    <p className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
                      How to fix this:
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-blue-800 dark:text-blue-200">
                      <li>Check that all required providers are in main.tsx</li>
                      <li>Ensure providers wrap the entire app</li>
                      <li>Verify provider order in the component tree</li>
                      <li>Check browser console for more details</li>
                    </ul>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={this.handleReset}
                    variant="outline"
                    className="flex-1"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Try Again
                  </Button>
                  <Button
                    onClick={this.handleReload}
                    className="flex-1"
                  >
                    Reload Page
                  </Button>
                </div>

                {process.env.NODE_ENV === 'development' && (
                  <p className="text-xs text-muted-foreground text-center">
                    Error tracking is enabled. Check localStorage for error history.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
