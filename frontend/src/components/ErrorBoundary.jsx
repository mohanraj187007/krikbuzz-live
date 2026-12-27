import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReload = this.handleReload.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught a render error:", error, errorInfo);
  }

  handleReload() {
    window.location.reload();
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        role="alert"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "var(--bg, #0b1224)",
          color: "var(--text, #f8fafc)",
          fontFamily: "var(--font-sans, system-ui, -apple-system, sans-serif)",
        }}
      >
        <div
          className="card"
          style={{
            maxWidth: "420px",
            width: "100%",
            padding: "28px 24px",
            textAlign: "center",
            borderRadius: "16px",
            border: "1px solid var(--border, #263650)",
            background: "var(--surface, #111d32)",
          }}
        >
          <h1 style={{ margin: "0 0 10px", fontSize: "1.35rem", fontWeight: 800 }}>
            Something went wrong
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "0.9rem",
              lineHeight: 1.5,
              color: "var(--text-muted, #94a3b8)",
            }}
          >
            The page ran into an unexpected error. Please reload the page — you will need to sign
            in again after reloading.
          </p>
          <button
            type="button"
            className="btn-primary-broadcast"
            onClick={this.handleReload}
          >
            Reload
          </button>
        </div>
      </main>
    );
  }
}
