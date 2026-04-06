import React, { ReactNode } from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary specifically for the Login page
 * Provides recovery options and helpful debugging information
 */
export class LoginErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.setState({ error });

    if (process.env.NODE_ENV === 'development') {
      console.error('Login Error Boundary caught an error:', error);
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      const isContextError = this.state.error?.message?.includes('must be used within');

      return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-background to-muted p-4">
          <Card className="w-full max-w-md border-destructive shadow-lg">
            <CardHeader className="space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-destructive" />
                <CardTitle>Login Error</CardTitle>
              </div>
              <CardDescription>
                {isContextError
                  ? 'A required component is not properly configured.'
                  : 'An error occurred while loading the login page.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground">Error Details:</p>
                  <p className="text-sm font-mono text-destructive bg-destructive/10 p-3 rounded overflow-auto max-h-24">
                    {this.state.error.message}
                  </p>
                </div>
              )}

              {isContextError && (
                <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded p-3 text-sm space-y-2">
                  <p className="font-semibold text-amber-900 dark:text-amber-100">
                    This is usually caused by:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-amber-200 text-xs">
                    <li>Missing provider wrapper in main.tsx</li>
                    <li>Incorrect provider initialization order</li>
                    <li>Browser cache with old code</li>
                  </ul>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Button
                  onClick={this.handleReload}
                  className="w-full"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Reload Page
                </Button>
                <Button
                  onClick={this.handleGoHome}
                  variant="outline"
                  className="w-full"
                >
                  <Home className="w-4 h-4 mr-2" />
                  Go to Home
                </Button>
              </div>

              {process.env.NODE_ENV === 'development' && (
                <p className="text-xs text-muted-foreground text-center">
                  Check the browser console for more details
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
