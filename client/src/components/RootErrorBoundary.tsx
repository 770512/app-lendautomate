import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Root-level error boundary.
 *
 * Catches any unhandled React render/lifecycle error that would otherwise
 * produce a blank white screen. Renders a visible, actionable crash UI so
 * users always know something went wrong and have a path to recovery.
 *
 * Place this as the outermost wrapper in main.tsx so it catches errors from
 * every provider and page component.
 */
export class RootErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    // Log to console so it appears in devserver/browser logs
    console.error("[RootErrorBoundary] Uncaught render error:", error, errorInfo);
  }

  handleReload = () => {
    // Clear state and let React try to re-render
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  handleClearAndReload = () => {
    // Nuclear option: clear SW caches + storage then reload
    if ("caches" in window) {
      caches.keys().then((names) => names.forEach((n) => caches.delete(n)));
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { error, errorInfo } = this.state;
    const isDev = import.meta.env.DEV;
    const stack = errorInfo?.componentStack ?? "";

    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f172a",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "2rem",
        }}
      >
        <div
          style={{
            maxWidth: 560,
            width: "100%",
            background: "#1e293b",
            borderRadius: 12,
            padding: "2rem",
            border: "1px solid #334155",
            color: "#e2e8f0",
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                background: "#7f1d1d",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                flexShrink: 0,
              }}
            >
              ⚠
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 600, color: "#f8fafc" }}>
                Something went wrong
              </h1>
              <p style={{ margin: 0, fontSize: "0.8125rem", color: "#94a3b8", marginTop: 2 }}>
                LendAutomate encountered an unexpected error
              </p>
            </div>
          </div>

          {/* Error message */}
          {error && (
            <div
              style={{
                background: "#0f172a",
                borderRadius: 6,
                padding: "0.75rem 1rem",
                marginBottom: "1.25rem",
                fontSize: "0.8125rem",
                color: "#fca5a5",
                fontFamily: "monospace",
                wordBreak: "break-word",
                border: "1px solid #7f1d1d",
              }}
            >
              {error.message || String(error)}
            </div>
          )}

          {/* Dev-only stack trace */}
          {isDev && stack && (
            <details style={{ marginBottom: "1.25rem" }}>
              <summary
                style={{
                  cursor: "pointer",
                  fontSize: "0.75rem",
                  color: "#64748b",
                  userSelect: "none",
                  marginBottom: "0.5rem",
                }}
              >
                Component stack (dev only)
              </summary>
              <pre
                style={{
                  background: "#0f172a",
                  borderRadius: 6,
                  padding: "0.75rem",
                  fontSize: "0.6875rem",
                  color: "#94a3b8",
                  overflow: "auto",
                  maxHeight: 200,
                  margin: 0,
                  border: "1px solid #1e293b",
                }}
              >
                {stack}
              </pre>
            </details>
          )}

          {/* Actions */}
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button
              onClick={this.handleReload}
              style={{
                flex: 1,
                minWidth: 120,
                padding: "0.625rem 1.25rem",
                borderRadius: 6,
                border: "none",
                background: "#2563eb",
                color: "#fff",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              Reload page
            </button>
            <button
              onClick={this.handleClearAndReload}
              style={{
                flex: 1,
                minWidth: 120,
                padding: "0.625rem 1.25rem",
                borderRadius: 6,
                border: "1px solid #334155",
                background: "transparent",
                color: "#94a3b8",
                fontWeight: 500,
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              Clear cache &amp; reload
            </button>
          </div>

          <p
            style={{
              marginTop: "1rem",
              fontSize: "0.75rem",
              color: "#475569",
              textAlign: "center",
              margin: "1rem 0 0",
            }}
          >
            If this keeps happening, please contact support.
          </p>
        </div>
      </div>
    );
  }
}
