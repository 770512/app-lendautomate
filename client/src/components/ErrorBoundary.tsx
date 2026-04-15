import { cn } from "@/lib/utils";
import { AlertTriangle, RotateCcw, Home, AlertCircle } from "lucide-react";
import { Component, ReactNode, ErrorInfo } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorCount: number;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, errorCount: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState((prevState) => ({
      error,
      errorInfo,
      errorCount: prevState.errorCount + 1,
    }));

    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleRefresh = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isDevelopment = process.env.NODE_ENV === "development";

      return (
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
          <div className="max-w-md w-full space-y-6">
            <div className="flex justify-center">
              <div className="bg-red-100 dark:bg-red-900/20 p-4 rounded-full">
                <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
            </div>

            <div className="text-center space-y-2">
              <h1 className="text-2xl font-bold text-foreground">
                Oops! Something went wrong
              </h1>
              <p className="text-muted-foreground">
                We encountered an unexpected error. Please try refreshing the page or contact support if the problem persists.
              </p>
            </div>

            {isDevelopment && this.state.error && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-lg p-4 space-y-2">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                    Error Message:
                  </p>
                  <p className="text-sm text-red-800 dark:text-red-300 font-mono break-words">
                    {this.state.error.toString()}
                  </p>
                </div>

                {this.state.errorInfo && (
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                      Stack Trace:
                    </p>
                    <pre className="text-xs text-red-800 dark:text-red-300 overflow-auto max-h-40 bg-red-100 dark:bg-red-950 p-2 rounded">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </div>
                )}

                <div className="text-xs text-red-700 dark:text-red-400">
                  Error count: {this.state.errorCount}
                </div>
              </div>
            )}

            <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
              <p className="text-sm text-blue-900 dark:text-blue-200">
                <strong>What you can try:</strong>
              </p>
              <ul className="text-sm text-blue-800 dark:text-blue-300 mt-2 space-y-1 list-disc list-inside">
                <li>Refresh the page to reload the application</li>
                <li>Go back to the home page and try again</li>
                <li>Clear your browser cache and cookies</li>
                <li>Contact support if the problem continues</li>
              </ul>
            </div>

            <div className="flex gap-3">
              <button
                onClick={this.handleRefresh}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg",
                  "bg-primary text-primary-foreground",
                  "hover:opacity-90 cursor-pointer"
                )}
              >
                <RotateCcw size={16} />
                Refresh Page
              </button>
              <button
                onClick={this.handleGoHome}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg",
                  "border border-input bg-background",
                  "hover:bg-accent cursor-pointer"
                )}
              >
                <Home size={16} />
                Go Home
              </button>
            </div>

            <div className="text-center text-xs text-muted-foreground">
              <p>
                If you need help, contact{" "}
                <a
                  href="mailto:support@lendautomate.com"
                  className="text-primary hover:underline"
                >
                  support@lendautomate.com
                </a>
              </p>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
