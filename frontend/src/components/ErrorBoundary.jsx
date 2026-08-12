import { Component } from "react";

/**
 * Class component is required here — React only supports error boundaries
 * via componentDidCatch/getDerivedStateFromError, no hook equivalent exists
 * (as of React 18). This catches errors thrown during rendering, in
 * lifecycle methods, and in constructors of the component tree below it —
 * NOT errors in event handlers or async code (those are handled by
 * try/catch + toast notifications elsewhere in the app), and not errors
 * inside the boundary itself.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // eslint-disable-next-line no-console
    console.error("Unhandled render error:", error, errorInfo);
    // Hook point for a real error-tracking provider (Sentry, etc.) — e.g.
    // window.Sentry?.captureException(error, { extra: errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = "/dashboard";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="center-screen" style={{ flexDirection: "column", padding: "2rem", textAlign: "center" }}>
          <div className="panel" style={{ maxWidth: "440px" }}>
            <div className="empty-icon">⚠️</div>
            <h2>Something went wrong</h2>
            <p className="muted">
              This part of the app hit an unexpected error. Your progress up to this point should be
              safe — try reloading, or head back to your dashboard.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", marginTop: "1.25rem" }}>
              <button className="primary-btn" onClick={this.handleReload}>
                Reload Page
              </button>
              <button className="ghost-btn" onClick={this.handleGoHome}>
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
